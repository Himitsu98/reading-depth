/**
 * reading-depth 纯逻辑核心：数据模型、规范化、键解析、读-改-写合并、
 * 迁移扫描结果与现有清单的对比。不依赖 Obsidian / DOM，可单测。
 */

export type Depth = "intensive" | "skim";

/** 笔记路径 → (标题键 → 深度)。标题键为规范化文本，重复标题第 N 次出现带 `#N` 后缀。 */
export type DepthData = Record<string, Record<string, Depth>>;

export const DEPTH_CYCLE: (Depth | null)[] = [null, "intensive", "skim"];

/** 规范化标题文本：压缩所有连续空白为单个空格并去首尾空白。 */
export function normalizeWhitespace(s: string): string {
	return s.replace(/\s+/g, " ").trim();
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
	if (knownNorms.has(norm)) {
		return { text: norm, occurrence: 1 };
	}
	const m = OCC_SUFFIX.exec(norm);
	if (m) {
		const base = m[1];
		const n = parseInt(m[2], 10);
		if (base.length > 0 && n >= 2) {
			return { text: normalizeWhitespace(base), occurrence: n };
		}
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
	/** 结构合法、深度值合法的条目（非法深度值的条目被丢弃）。 */
	data: DepthData;
	/** JSON 语法错误或根结构错误信息；null 表示解析成功。 */
	error: string | null;
}

/** 宽容解析 reading-depth.json：任何异常都落入 error，绝不抛出。 */
export function parseDepthFile(raw: string): ParsedDepthFile {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch (e) {
		return { data: {}, error: `JSON 语法错误：${(e as Error).message}` };
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		return { data: {}, error: "根节点必须是对象：笔记路径 → 标题清单" };
	}
	const data: DepthData = {};
	for (const [path, entries] of Object.entries(parsed as Record<string, unknown>)) {
		if (typeof entries !== "object" || entries === null || Array.isArray(entries)) {
			return {
				data: {},
				error: `「${path}」的值必须是对象：标题文本 → intensive/skim`,
			};
		}
		const cleanEntries: Record<string, Depth> = {};
		for (const [key, depth] of Object.entries(entries as Record<string, unknown>)) {
			const d = asDepth(depth);
			// 非法深度值静默丢弃而不是整份报错——外部手写清单一处笔误
			// 不应让全部划分失效。
			if (d) cleanEntries[key] = d;
		}
		data[path] = cleanEntries;
	}
	return { data, error: null };
}

/** 序列化为稳定格式：键排序、两空格缩进、末尾换行，减少同步冲突噪音。 */
/** 字符串字典序比较器：序列化排序只处理字符串键，字典序即预期顺序。 */
function compareStrings(a: string, b: string): number {
	if (a < b) return -1;
	if (a > b) return 1;
	return 0;
}

export function serializeDepthData(data: DepthData): string {
	const sorted: DepthData = {};
	for (const path of Object.keys(data).sort(compareStrings)) {
		const entries = data[path];
		const sortedEntries: Record<string, Depth> = {};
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
	for (const edit of edits) {
		if (edit.depth === null) {
			const entries = base[edit.path];
			if (!entries) continue;
			delete entries[edit.key];
			if (Object.keys(entries).length === 0) delete base[edit.path];
		} else {
			if (!base[edit.path]) base[edit.path] = {};
			base[edit.path][edit.key] = edit.depth;
		}
	}
}

/**
 * 路径重命名（文件或文件夹）：返回重映射后的新对象。
 *  - 精确命中 oldPath 的键改为 newPath；
 *  - oldPath 是文件夹时（键以 `oldPath/` 开头），整棵子树平移。
 * 目标键已存在时旧键让位（新位置的条目代表文件的最新归属）。
 */
export function remapPath(data: DepthData, oldPath: string, newPath: string): DepthData {
	const prefix = `${oldPath}/`;
	const out: DepthData = {};
	let hit = false;
	for (const [path, entries] of Object.entries(data)) {
		if (path === oldPath) {
			out[newPath] = entries;
			hit = true;
		} else if (path.startsWith(prefix)) {
			out[newPath + path.slice(oldPath.length)] = entries;
			hit = true;
		} else {
			out[path] = entries;
		}
	}
	return hit ? out : data;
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
	/** 扫描与现有 JSON 完全一致（逐键逐值）。 */
	matchesExisting: boolean;
	/** 扫描到但 JSON 缺失或深度不一致的条目。 */
	missingOrMismatched: Array<{ path: string; key: string; scanned: Depth; existing: Depth | null }>;
	/** JSON 里有但扫描没覆盖到的条目（可能是失效条目或手写条目）。 */
	extraInJson: Array<{ path: string; key: string; existing: Depth }>;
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
	const scannedKeys = new Map<string, Depth>();
	for (const m of scan) scannedKeys.set(`${m.path}${m.key}`, m.depth);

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
			if (!scannedKeys.has(`${path}${key}`)) {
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
