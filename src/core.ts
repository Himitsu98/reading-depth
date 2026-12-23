/**
 * reading-depth 纯逻辑核心：数据模型、规范化、键解析、读-改-写合并、
 * 迁移扫描结果与现有清单的对比。不依赖 Obsidian / DOM，可单测。
 */

export type Depth = "intensive" | "skim";

/**
 * 笔记路径 → (标题键 → 深度)。标题键为规范化文本，重复标题第 N 次出现带 `#N` 后缀。
 * 值类型是 unknown 而不是 Depth：外部手写的非法深度值原样保留在内存与写回中，
 * 不被静默丢弃（丢失等于插件替用户删数据）；读取/渲染边界用 asDepth 校验。
 */
export type DepthData = Record<string, Record<string, unknown>>;

export const DEPTH_CYCLE: (Depth | null)[] = [null, "intensive", "skim"];

/** 规范化标题文本：压缩所有连续空白为单个空格并去首尾空白。 */
export function normalizeWhitespace(s: string): string {
	return s.replace(/\s+/g, " ").trim();
}

/**
 * HTML 实体解码：阅读模式 textContent 里 `&amp;` 是 `&`，
 * 而编辑模式/metadataCache 是源文本——键空间必须统一。
 * 只覆盖笔记标题里实际出现的常见命名实体与数值实体。
 */
export function decodeHtmlEntities(s: string): string {
	// &amp; 必须最后解码：否则 `&amp;lt;`（源文本里表示字面 "&lt;"）
	// 会被连环解码成 "<"——单遍语义下它应该停在 "&lt;"。
	return s
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&#(\d+);/g, (_, n) => {
			const code = parseInt(n, 10);
			return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : _;
		})
		.replace(/&nbsp;/g, " ")
		.replace(/&amp;/g, "&");
}

/**
 * 剥离行内 Markdown 标记，逼近阅读模式 DOM 的 textContent——
 * 编辑模式/切换命令拿到的是原始源码文本，阅读模式拿到的是渲染后文本，
 * 两边必须收敛到同一个键，否则 `## **A**` 这类标题跨模式匹配不上。
 * 只覆盖常见强调/链接/代码/高亮/删除线；HTML 标签等极端输入按原样保留。
 */
export function stripInlineMarkdown(s: string): string {
	let out = s;
	for (let pass = 0; pass < 4; pass++) {
		const prev = out;
		out = out
			// 图片与链接：![alt](url) → alt；[text](url) → text
			.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
			.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
			// 引用式链接：[text][ref] → text
			.replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1")
			// 行内代码（任意长度反引号串）
			.replace(/`+([^`]*?)`+/g, "$1")
			// 强调：最内层先剥，循环处理嵌套
			.replace(/\*\*\*([^*]+)\*\*\*/g, "$1")
			.replace(/\*\*([^*]+)\*\*/g, "$1")
			.replace(/\*([^*]+)\*/g, "$1")
			.replace(/___([^_]+)___/g, "$1")
			.replace(/__([^_]+)__/g, "$1")
			.replace(/(?<![\w])_([^_]+)_(?![\w])/g, "$1")
			// 高亮与删除线
			.replace(/==([^=]+)==/g, "$1")
			.replace(/~~([^~]+)~~/g, "$1");
		if (out === prev) break;
	}
	return out;
}

/** 规范化 + 剥行内标记 + 实体解码的完整键管线：所有匹配/写入路径共用这一个函数。 */
export function normalizeHeadingKey(s: string): string {
	return normalizeWhitespace(decodeHtmlEntities(stripInlineMarkdown(s)));
}

/**  null-原型对象：清单键可以是任意用户文本（含 __proto__），普通对象字面量会被吞。 */
export function emptyRecord<V>(): Record<string, V> {
	return Object.create(null) as Record<string, V>;
}

/** 深拷贝 DepthData 为 null-原型容器。 */
export function cloneDepthData(data: DepthData): DepthData {
	const out: DepthData = emptyRecord<Record<string, Depth>>();
	for (const [path, entries] of Object.entries(data)) {
		const copy = emptyRecord<unknown>();
		for (const [key, depth] of Object.entries(entries)) copy[key] = depth;
		out[path] = copy;
	}
	return out;
}

const OCC_SUFFIX = /^(.*?)(?:#(\d+))$/;

/**
 * 把清单键解析为 { text, occurrence }。
 * knownNorms：该文件所有标题（规范化后）的文本集合。
 * 规则：
 *  1. 键整体能直接匹配某个标题文本时，按字面键处理（occurrence 1）——
 *     笔记里真的存在「xx#2」这样的标题时优先字面匹配；
 *  2. 否则若键以 `#<数字>` 结尾，剥掉后缀，数字即第几次出现；
 *  3. 否则按裸文本处理，occurrence 1。
 */
export function resolveEntryKey(
	key: string,
	knownNorms: ReadonlySet<string>,
): { text: string; occurrence: number } {
	const norm = normalizeWhitespace(key);
	const m = OCC_SUFFIX.exec(norm);
	if (m) {
		const base = normalizeWhitespace(m[1]);
		const n = parseInt(m[2], 10);
		// 消歧规则（reviewer Blocker：静默错绑不可接受）：
		// 后缀基数在文件中存在时，`x#N` 永远按「x 的第 N 次出现」解析——
		// 即使文件里恰好有标题字面叫 x#N。这保证迁移/命令写入的键
		// 永不绑错对象；代价是「字面 x#N 标题与重复 x 共存」时字面标题
		// 无法用键表示（迁移层检测并警告，用户需改标题避开）。
		if (base.length > 0 && n >= 2 && knownNorms.has(base)) {
			return { text: base, occurrence: n };
		}
	}
	if (knownNorms.has(norm)) {
		return { text: norm, occurrence: 1 };
	}
	return { text: norm, occurrence: 1 };
}

/** 生成存储键：第 1 次出现不带后缀，第 N 次（N≥2）带 `#N`。 */
export function entryKeyFor(text: string, occurrence: number): string {
	const norm = normalizeWhitespace(text);
	return occurrence >= 2 ? `${norm}#${occurrence}` : norm;
}

/** 深度值合法时返回它，否则 null。 */
export function asDepth(v: unknown): Depth | null {
	return v === "intensive" || v === "skim" ? v : null;
}

export interface ParsedDepthFile {
	/** 解析出的条目；非法深度值按 intensive 占位保留（键不丢），渲染层忽略。 */
	data: DepthData;
	/** JSON 语法错误或根结构错误信息；null 表示解析成功。 */
	error: string | null;
	/** 深度值非法的条目清单（path :: key），设置页用于提示用户修复。 */
	invalidDepthKeys: string[];
}

/** 宽容解析 reading-depth.json：任何异常都落入 error，绝不抛出。 */
export function parseDepthFile(raw: string): ParsedDepthFile {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (e) {
		return { data: {}, error: `JSON 语法错误：${(e as Error).message}`, invalidDepthKeys: [] };
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		return { data: {}, error: "根节点必须是对象：笔记路径 → 标题清单", invalidDepthKeys: [] };
	}
	const data: DepthData = emptyRecord<Record<string, Depth>>();
	const invalidDepthKeys: string[] = [];
	for (const [path, entries] of Object.entries(parsed as Record<string, unknown>)) {
		if (typeof entries !== "object" || entries === null || Array.isArray(entries)) {
			return {
				data: {},
				error: `「${path}」的值必须是对象：标题文本 → intensive/skim`,
				invalidDepthKeys: [],
			};
		}
		// null 原型容器：键可以是任意用户文本（含 __proto__），
		// 普通对象字面量赋值会被原型链吞掉。
		const cleanEntries = emptyRecord<unknown>();
		const seenNorms = new Map<string, string>();
		for (const key of Object.keys(entries as Record<string, unknown>)) {
			const depth = (entries as Record<string, unknown>)[key];
			// 非法深度值原样保留：渲染层忽略它（asDepth 为 null），
			// 但键与原值不丢，用户修复拼写后划分自动恢复。
			cleanEntries[key] = depth;
			if (!asDepth(depth)) invalidDepthKeys.push(`${path} :: ${key}`);
			// 规范化冲突检测：a 与 a␣␣ 键序不同但查同一个标题，
			// 生效的是后者且排序序列化会掩盖热更新——必须提示修复。
			const norm = normalizeWhitespace(key);
			const prior = seenNorms.get(norm);
			if (prior !== undefined && prior !== key) {
				invalidDepthKeys.push(`${path} :: ${key}（与「${prior}」规范化冲突，后者生效）`);
			} else {
				seenNorms.set(norm, key);
			}
		}
		data[path] = cleanEntries;
	}
	return { data, error: null, invalidDepthKeys };
}

/** 序列化为稳定格式：键排序、两空格缩进、末尾换行，减少同步冲突噪音。 */
/** 字符串字典序比较器：序列化排序只处理字符串键，字典序即预期顺序。 */
function compareStrings(a: string, b: string): number {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
}

export function serializeDepthData(data: DepthData): string {
	// null 原型容器：__proto__ 作为路径键/标题键时普通对象会吞键。
	const sorted: DepthData = emptyRecord<Record<string, unknown>>();
	for (const path of Object.keys(data).sort(compareStrings)) {
		const entries = data[path];
		const sortedEntries = emptyRecord<unknown>();
		for (const key of Object.keys(entries).sort(compareStrings)) {
			sortedEntries[key] = entries[key];
		}
		sorted[path] = sortedEntries;
	}
	return JSON.stringify(sorted, null, 2) + "\n";
}

/**
 * 在 base 上原地应用 edits：
 *  - depth 为 null 时删除该键，空文件的条目表一并删除；
 *  - depth 非空时写入（覆盖旧值）。
 * 外部（Muse/同步）写入的、不在 edits 里的条目原样保留。
 */
export function applyEdits(
	base: DepthData,
	edits: ReadonlyArray<{ path: string; key: string; depth: Depth | null }>,
): void {
	// 两阶段应用：先全部删除、再全部写入。
	// 交替执行会在重映射链（x#2→x#3、x#3→x#4）里把刚写入的值又删掉。
	for (const edit of edits) {
		if (edit.depth !== null) continue;
		const entries = base[edit.path];
		if (!entries) continue;
		delete entries[edit.key];
		if (Object.keys(entries).length === 0) delete base[edit.path];
	}
	for (const edit of edits) {
		if (edit.depth === null) continue;
		if (!base[edit.path]) base[edit.path] = emptyRecord<unknown>();
		base[edit.path][edit.key] = edit.depth;
	}
}

/**
 * 路径重命名（文件或文件夹）：返回重映射后的新对象。
 *  - 精确命中 oldPath 的键改为 newPath；
 *  - oldPath 是文件夹时（键以 `oldPath/` 开头），整棵子树平移。
 * 目标键冲突时**合并而不是覆盖**：不动的条目与移入的条目都保留，
 * 同一标题键冲突时移入的（文件最新归属）优先。两遍扫描保证与输入键序无关。
 */
export function remapPath(data: DepthData, oldPath: string, newPath: string): DepthData {
	const prefix = `${oldPath}/`;
	const isMoved = (path: string): boolean => path === oldPath || path.startsWith(prefix);
	if (!Object.keys(data).some(isMoved)) return data;

	const movedTargets = new Map<string, string>();
	for (const path of Object.keys(data)) {
		if (path === oldPath) movedTargets.set(path, newPath);
		else if (path.startsWith(prefix)) movedTargets.set(path, newPath + path.slice(oldPath.length));
	}

	const out: DepthData = emptyRecord<Record<string, unknown>>();
	// 第一遍：未移动的原样保留。
	for (const [path, entries] of Object.entries(data)) {
		if (!movedTargets.has(path)) out[path] = entries;
	}
	// 第二遍：移入的合并到目标，同键覆盖（文件最新归属优先），但绝不丢不动的键。
	for (const [path, target] of movedTargets) {
		if (!out[target]) out[target] = emptyRecord<unknown>();
		for (const [key, depth] of Object.entries(data[path])) {
			out[target][key] = depth;
		}
	}
	return out;
}

export interface ScanMatch {
	path: string;
	key: string;
	depth: Depth;
}

export interface MigrationDiff {
	/** 扫描得到（标题带标签）的总数。 */
	scanned: number;
	scannedIntensive: number;
	scannedSkim: number;
	/** 扫描到的条目在现有 JSON 中均已包含且深度一致（不排斥 JSON 有额外条目）。 */
	matchesExisting: boolean;
	/** 扫描到但 JSON 缺失或深度不一致的条目。 */
	missingOrMismatched: Array<{ path: string; key: string; scanned: Depth; existing: Depth | null }>;
	/** JSON 里有但扫描没覆盖到的条目（可能是失效条目或手写条目）。 */
	extraInJson: Array<{ path: string; key: string; existing: unknown }>;
	/** JSON 损坏时的错误信息（此时现有内容视为空）。 */
	parseError: string | null;
}

/** 对比迁移扫描结果与现有 JSON 内容。 */
export function diffScanAgainstData(
	scan: ScanMatch[],
	currentRaw: string | null,
): MigrationDiff {
	let current: DepthData = {};
	let parseError: string | null = null;
	if (currentRaw !== null) {
		const parsed = parseDepthFile(currentRaw);
		current = parsed.data;
		parseError = parsed.error;
	}
	// JSON 序列化拼键：路径与标题都含用户文本，空格拼接会产生跨键歧义。
	const pairKey = (path: string, key: string): string => JSON.stringify([path, key]);
	const scannedKeys = new Map<string, Depth>();
	for (const m of scan) scannedKeys.set(pairKey(m.path, m.key), m.depth);

	const missingOrMismatched: MigrationDiff["missingOrMismatched"] = [];
	for (const m of scan) {
		const existing = current[m.path]?.[m.key];
		const ex = existing !== undefined ? asDepth(existing) : null;
		if (ex !== m.depth) {
			missingOrMismatched.push({ path: m.path, key: m.key, scanned: m.depth, existing: ex });
		}
	}
	const extraInJson: MigrationDiff["extraInJson"] = [];
	for (const [path, entries] of Object.entries(current)) {
		for (const [key, depth] of Object.entries(entries)) {
			if (!scannedKeys.has(pairKey(path, key))) {
				extraInJson.push({ path, key, existing: depth });
			}
		}
	}
	let scannedIntensive = 0;
	let scannedSkim = 0;
	for (const m of scan) {
		if (m.depth === "intensive") scannedIntensive++;
		else scannedSkim++;
	}
	return {
		scanned: scan.length,
		scannedIntensive,
		scannedSkim,
		matchesExisting: missingOrMismatched.length === 0,
		missingOrMismatched,
		extraInJson,
		parseError,
	};
}
