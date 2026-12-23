/**
 * 数据层：reading-depth.json 的读取、热更新与读-改-写合并。
 * 单一权威是 vault 根目录的 reading-depth.json；本模块内存中的
 * data 只是它的解析快照，所有写入都先重读磁盘再合并，避免覆盖
 * 外部（Muse/Obsidian Sync）刚写入的划分。
 *
 * 并发模型：所有 IO（事件触发的 reload 与插件写入）都经过同一条
 * 串行队列；快照提交带单调修订号，晚到的旧读取不能覆盖新快照。
 */
import type { App, HeadingCache, TFile } from "obsidian";
import type { Depth, DepthData } from "./core";
import {
	applyEdits,
	asDepth,
	cloneDepthData,
	emptyRecord,
	entryKeyFor,
	normalizeHeadingKey,
	normalizeWhitespace,
	parseDepthFile,
	remapPath,
	resolveEntryKey,
	serializeDepthData,
} from "./core";

export const DATA_FILE = "reading-depth.json";

interface AdapterWithIO {
	exists(path: string): Promise<boolean>;
	read(path: string): Promise<string>;
	write(path: string, data: string): Promise<void>;
}

/** 一个文件内「规范化文本 → (出现次数 → 深度)」的查找索引。 */
export type FileLookup = Map<string, Map<number, Depth>>;

function buildLookup(
	entries: Record<string, unknown>,
	norms: ReadonlySet<string>,
): FileLookup {
	const lookup: FileLookup = new Map();
	// 排序遍历 + 先到者胜：多个键解析到同一 (text, occurrence) 时
	// 胜者与键序无关——冷热加载路径表现一致（终验项）。
	for (const key of Object.keys(entries).sort()) {
		const rawDepth = entries[key];
		// 非法深度值（外部手写笔误）保留在数据中但不参与渲染。
		const depth = asDepth(rawDepth);
		if (!depth) continue;
		const { text, occurrence } = resolveEntryKey(key, norms);
		if (!lookup.has(text)) lookup.set(text, new Map());
		const byOccurrence = lookup.get(text);
		if (byOccurrence && !byOccurrence.has(occurrence)) {
			byOccurrence.set(occurrence, depth);
		}
	}
	return lookup;
}

export interface InvalidEntry {
	path: string;
	key: string;
	depth: unknown;
	reason: "missing-file" | "missing-heading";
}

export interface MutateResult {
	ok: boolean;
	changed: boolean;
	error?: string;
}

/**
 * 清单的读取/写入/查询中心。生命周期：
 *  reload() 从磁盘重建内存快照 → notify() 通知渲染层刷新。
 *  mutate()/renamePath() 串行执行，每次都先重读磁盘再合并写入。
 */
export class DepthStore {
	/** 最近一次成功解析的数据（JSON 损坏时为 {} 且 loadError 非空）。 */
	data: DepthData = {};
	/** 磁盘文件 JSON 损坏时的错误信息；null 表示最近一次读取正常或文件不存在。 */
	loadError: string | null = null;
	/** 深度值非法的条目（path :: key），设置页提示用户修复。 */
	invalidDepthKeys: string[] = [];
	/** 文件当前是否存在。 */
	existsOnDisk = false;
	/** 每次内存快照变化（含出错）都 +1，供渲染层比对脏标记。 */
	version = 0;

	private readonly listeners = new Set<() => void>();
	/** IO 串行化队列：reload 与写事务共用，任何时刻最多一个在途 IO。 */
	private ioChain: Promise<unknown> = Promise.resolve();
	/** 单调修订号：快照提交只能前进，晚到的旧 IO 结果不能覆盖新状态。 */
	private revision = 0;
	private committedRevision = 0;
	/** 路径 → 该文件标题规范化文本集合（metadataCache 驱动，按需失效）。 */
	private readonly normCache = new Map<string, Set<string>>();
	/** 路径 → 该文件条目的查找索引（随 data 快照重建）。 */
	private lookupCache = new Map<string, FileLookup>();
	private lookupCacheVersion = -1;

	constructor(private readonly app: App) {}

	private adapter(): AdapterWithIO {
		// SAFETY: obsidian 类型声明里 FileSystemAdapter 只暴露部分方法，
		// 但 exists/read/write 是官方文档化的公开 API，运行时必然存在；
		// 这里只是把声明收窄到本插件实际使用的三个方法。
		return this.app.vault.adapter as unknown as AdapterWithIO;
	}

	onChange(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private notify(): void {
		for (const listener of this.listeners) listener();
	}

	private enqueueIO<T>(task: () => Promise<T>): Promise<T> {
		const run = this.ioChain.then(task, task);
		this.ioChain = run.catch(() => undefined);
		return run;
	}

	/**
	 * 单调提交快照：rev 是 IO 启动时的修订号，若期间已有更新的提交，
	 * 本次读取结果直接作废——晚到的旧数据永远不能覆盖新快照。
	 */
	private commitSnapshot(
		rev: number,
		snapshot: {
			data: DepthData;
			loadError: string | null;
			invalidDepthKeys: string[];
			existsOnDisk: boolean;
		},
	): boolean {
		if (rev < this.committedRevision) return false;
		const changed =
			serializeDepthData(snapshot.data) !== serializeDepthData(this.data) ||
			snapshot.loadError !== this.loadError ||
			snapshot.existsOnDisk !== this.existsOnDisk ||
			snapshot.invalidDepthKeys.join("\n") !== this.invalidDepthKeys.join("\n");
		this.committedRevision = rev;
		if (!changed) return false;
		this.data = snapshot.data;
		this.loadError = snapshot.loadError;
		this.invalidDepthKeys = snapshot.invalidDepthKeys;
		this.existsOnDisk = snapshot.existsOnDisk;
		this.version++;
		this.rebuildLookupCache();
		this.notify();
		return true;
	}

	/** 读取磁盘当前内容（不存在返回 null）；IO 错误向上抛。 */
	private async readRaw(): Promise<string | null> {
		const adapter = this.adapter();
		if (!(await adapter.exists(DATA_FILE))) return null;
		return adapter.read(DATA_FILE);
	}

	private snapshotFromRaw(raw: string | null): {
		data: DepthData;
		loadError: string | null;
		invalidDepthKeys: string[];
		existsOnDisk: boolean;
	} {
		if (raw === null) {
			return { data: {}, loadError: null, invalidDepthKeys: [], existsOnDisk: false };
		}
		const parsed = parseDepthFile(raw);
		return {
			data: parsed.data,
			loadError: parsed.error,
			invalidDepthKeys: parsed.invalidDepthKeys,
			existsOnDisk: true,
		};
	}

	/** 从磁盘重读并更新内存快照；与写事务共用串行队列。 */
	reload(): Promise<void> {
		return this.enqueueIO(async () => {
			const rev = ++this.revision;
			let raw: string | null = null;
			let ioError: string | null = null;
			try {
				raw = await this.readRaw();
			} catch (e) {
				ioError = `读取失败：${(e as Error).message}`;
			}
			if (ioError) {
				this.commitSnapshot(rev, {
					data: {},
					loadError: ioError,
					invalidDepthKeys: [],
					existsOnDisk: false,
				});
				return;
			}
			this.commitSnapshot(rev, this.snapshotFromRaw(raw));
		});
	}

	private rebuildLookupCache(): void {
		this.lookupCache = new Map();
		this.lookupCacheVersion = this.version;
	}

	/** 文件内标题的规范化文本集合（行内 Markdown 已剥离）；file 不存在或无法读取时为空集合。 */
	normsForPath(path: string): ReadonlySet<string> {
		const cached = this.normCache.get(path);
		if (cached) return cached;
		const norms = new Set<string>();
		const file = this.app.vault.getAbstractFileByPath(path);
		if (file) {
			const cache = this.app.metadataCache.getFileCache(file as TFile);
			for (const h of cache?.headings ?? []) {
				norms.add(normalizeHeadingKey(h.heading));
			}
		}
		this.normCache.set(path, norms);
		return norms;
	}

	/** 笔记内容/缓存变化后调用，使该文件的标题集合失效。 */
	invalidateNorms(path: string): void {
		this.normCache.delete(path);
		this.lookupCacheVersion = -1;
	}

	private lookupForPath(path: string): FileLookup | null {
		if (this.lookupCacheVersion !== this.version) this.rebuildLookupCache();
		let lookup = this.lookupCache.get(path);
		if (lookup) return lookup;
		const entries = this.data[path];
		if (!entries) return null;
		lookup = buildLookup(entries, this.normsForPath(path));
		this.lookupCache.set(path, lookup);
		return lookup;
	}

	/**
	 * 渲染层查询：某文件中规范化文本 text 的第 occurrence 次出现的深度。
	 * **调用契约：text 必须是键空间终值**（扫描管线的 normalized 输出或
	 * 渲染 DOM 的 normalizeWhitespace(textContent)）——这里只做空白规范化，
	 * 不再跑实体解码/剥行内标记：decodeHtmlEntities 不是幂等函数，
	 * 对已解码文本再解一次会把 `&lt;` 渲染文本错误坍缩成 `<`（终验项）。
	 * 严格按 occurrence 匹配——v2 契约是「无后缀键只指第 1 次出现」，
	 * 绝不能兜底染色同文本的其他重复标题。
	 */
	lookupDepth(path: string, text: string, occurrence: number): Depth | null {
		const lookup = this.lookupForPath(path);
		if (!lookup) return null;
		const byOccurrence = lookup.get(normalizeWhitespace(text));
		if (!byOccurrence) return null;
		return byOccurrence.get(occurrence) ?? null;
	}

	/**
	 * 该文件中与 heading 文本 + occurrence 对应的**实际存储键**。
	 * 清单里可能躺着非规范形式的键（如手写 `a  b`），写入编辑时必须
	 * 打回同一个键——否则更新会新增一个平行键而旧键静默失效。
	 * 找不到时返回规范形式（新条目）。
	 */
	canonicalKey(path: string, normalizedText: string, occurrence: number): string {
		const entries = this.data[path];
		// 与 lookupDepth 同一契约：输入已是键空间终值，不再二次规范化。
		const norm = normalizeWhitespace(normalizedText);
		if (entries) {
			const norms = this.normsForPath(path);
			// 排序后遍历：多个键规范化到同一目标时结果确定性，
			// 不依赖对象键插入顺序（冷热加载路径一致）。
			for (const key of Object.keys(entries).sort()) {
				const resolved = resolveEntryKey(key, norms);
				if (resolved.text === norm && resolved.occurrence === occurrence) {
					return key;
				}
			}
		}
		return entryKeyFor(norm, occurrence);
	}

	/**
	 * 读-改-写合并事务（串行）：
	 *  1. 重读磁盘最新内容并解析；
	 *  2. JSON 损坏 → 拒绝写入（绝不用空清单覆盖原文件）；
	 *  3. 应用 edits；结果与磁盘一致时不写盘；
	 *  4. 写盘后直接以最新内容提交快照。
	 */
	mutate(
		edits: ReadonlyArray<{ path: string; key: string; depth: Depth | null }>,
	): Promise<MutateResult> {
		return this.enqueueIO(async () => {
			const rev = ++this.revision;
			const raw = await this.readRaw();
			let base: DepthData = {};
			if (raw !== null) {
				const parsed = parseDepthFile(raw);
				if (parsed.error) {
					return {
						ok: false,
						changed: false,
						error: `reading-depth.json 已损坏（${parsed.error}），已拒绝写入以免覆盖原始内容。请先手工修复或删除该文件。`,
					};
				}
				base = cloneDepthData(parsed.data);
			} else {
				base = emptyRecord<Record<string, unknown>>();
			}
			applyEdits(base, edits);
			const serialized = serializeDepthData(base);
			if (raw !== null && serialized === raw) {
				this.commitSnapshot(rev, this.snapshotFromRaw(raw));
				return { ok: true, changed: false };
			}
			await this.adapter().write(DATA_FILE, serialized);
			this.commitSnapshot(rev, this.snapshotFromRaw(serialized));
			return { ok: true, changed: true };
		});
	}

	/** 文件/文件夹重命名：同步更新清单中的路径键。 */
	renamePath(oldPath: string, newPath: string): Promise<MutateResult> {
		return this.enqueueIO(async () => {
			const rev = ++this.revision;
			const raw = await this.readRaw();
			if (raw === null) {
				return { ok: true, changed: false };
			}
			const parsed = parseDepthFile(raw);
			if (parsed.error) {
				// 损坏文件不碰：用户修复后条目仍在旧路径，成为失效条目可清理。
				return { ok: false, changed: false, error: parsed.error };
			}
			const remapped = remapPath(parsed.data, oldPath, newPath);
			if (remapped === parsed.data) {
				return { ok: true, changed: false };
			}
			const serialized = serializeDepthData(remapped);
			await this.adapter().write(DATA_FILE, serialized);
			this.normCache.delete(oldPath);
			this.commitSnapshot(rev, this.snapshotFromRaw(serialized));
			return { ok: true, changed: true };
		});
	}

	/**
	 * 失效条目：JSON 里有记录，但文件不存在，或文件内找不到对应标题。
	 * 依赖 metadataCache；缓存未就绪的文件不判死刑——
	 * 只有确定扫不到标题才算 missing-heading。
	 */
	collectInvalidEntries(): InvalidEntry[] {
		const out: InvalidEntry[] = [];
		for (const [path, entries] of Object.entries(this.data)) {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (!file) {
				for (const [key, depth] of Object.entries(entries)) {
					out.push({ path, key, depth, reason: "missing-file" });
				}
				continue;
			}
			const cache = this.app.metadataCache.getFileCache(file as TFile);
			if (!cache) continue; // 缓存未就绪：下次打开设置页再看。
			const headings = (cache.headings ?? []) as HeadingCache[];
			const norms = new Set(headings.map((h) => normalizeHeadingKey(h.heading)));
			const maxOccurrence = new Map<string, number>();
			for (const h of headings) {
				const norm = normalizeHeadingKey(h.heading);
				maxOccurrence.set(norm, (maxOccurrence.get(norm) ?? 0) + 1);
			}
			for (const [key, depth] of Object.entries(entries)) {
				const { text, occurrence } = resolveEntryKey(key, norms);
				const available = maxOccurrence.get(text) ?? 0;
				if (available < occurrence) {
					out.push({ path, key, depth, reason: "missing-heading" });
				}
			}
		}
		return out;
	}

	/** 一键清理失效条目：走 mutate 合并流程，只删除确认的失效键。 */
	cleanupInvalidEntries(): Promise<MutateResult> {
		const invalid = this.collectInvalidEntries();
		if (invalid.length === 0) return Promise.resolve({ ok: true, changed: false });
		return this.mutate(
			invalid.map((entry) => ({ path: entry.path, key: entry.key, depth: null })),
		);
	}
}
