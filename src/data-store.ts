/**
 * 数据层：reading-depth.json 的读取、热更新与读-改-写合并。
 * 单一权威是 vault 根目录的 reading-depth.json；本模块内存中的
 * data 只是它的解析快照，所有写入都先重读磁盘再合并，避免覆盖
 * 外部（Muse/Obsidian Sync）刚写入的划分。
 */
import type { App, HeadingCache, TFile } from "obsidian";
import type { Depth, DepthData } from "./core";
import {
	applyEdits,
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
	entries: Record<string, Depth>,
	norms: ReadonlySet<string>,
): FileLookup {
	const lookup: FileLookup = new Map();
	for (const [key, depth] of Object.entries(entries)) {
		const { text, occurrence } = resolveEntryKey(key, norms);
		if (!lookup.has(text)) lookup.set(text, new Map());
		lookup.get(text)?.set(occurrence, depth);
	}
	return lookup;
}

export interface InvalidEntry {
	path: string;
	key: string;
	depth: Depth;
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
	/** 文件当前是否存在。 */
	existsOnDisk = false;
	/** 每次内存快照变化（含出错）都 +1，供渲染层比对脏标记。 */
	version = 0;

	private readonly listeners = new Set<() => void>();
	/** 写入串行化队列：任何时刻最多一个在途写事务。 */
	private writeChain: Promise<unknown> = Promise.resolve();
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

	/** 从磁盘重读并更新内存快照；内容无变化时不打扰渲染层。 */
	async reload(): Promise<void> {
		const adapter = this.adapter();
		let raw: string | null = null;
		try {
			if (await adapter.exists(DATA_FILE)) {
				raw = await adapter.read(DATA_FILE);
			}
		} catch (e) {
			this.loadError = `读取失败：${(e as Error).message}`;
			this.existsOnDisk = false;
			this.data = {};
			this.version++;
			this.rebuildLookupCache();
			this.notify();
			return;
		}
		const previouslyErrored = this.loadError !== null;
		const previousExists = this.existsOnDisk;
		if (raw === null) {
			const empty = Object.keys(this.data).length === 0;
			this.existsOnDisk = false;
			this.loadError = null;
			if (!empty || previouslyErrored || previousExists) {
				this.data = {};
				this.version++;
				this.rebuildLookupCache();
				this.notify();
			}
			return;
		}
		const parsed = parseDepthFile(raw);
		const changed =
			serializeDepthData(parsed.data) !== serializeDepthData(this.data) ||
			parsed.error !== this.loadError ||
			!this.existsOnDisk;
		this.existsOnDisk = true;
		this.data = parsed.data;
		this.loadError = parsed.error;
		if (changed) {
			this.version++;
			this.rebuildLookupCache();
			this.notify();
		}
	}

	private rebuildLookupCache(): void {
		this.lookupCache = new Map();
		this.lookupCacheVersion = this.version;
	}

	/** 文件内标题的规范化文本集合；file 不存在或无法读取时为空集合。 */
	normsForPath(path: string): ReadonlySet<string> {
		const cached = this.normCache.get(path);
		if (cached) return cached;
		const norms = new Set<string>();
		const file = this.app.vault.getAbstractFileByPath(path);
		if (file) {
			const cache = this.app.metadataCache.getFileCache(file as TFile);
			for (const h of cache?.headings ?? []) {
				norms.add(normalizeWhitespace(h.heading));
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
	 * 读-改-写合并事务（串行）：
	 *  1. 重读磁盘最新内容并解析；
	 *  2. JSON 损坏 → 拒绝写入（绝不用空清单覆盖原文件）；
	 *  3. 应用 edits；结果与磁盘一致时不写盘；
	 *  4. 写盘后 reload 刷新内存快照。
	 */
	mutate(
		edits: ReadonlyArray<{ path: string; key: string; depth: Depth | null }>,
	): Promise<MutateResult> {
		return this.enqueueWrite(async () => {
			const adapter = this.adapter();
			let raw: string | null = null;
			if (await adapter.exists(DATA_FILE)) {
				raw = await adapter.read(DATA_FILE);
			}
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
				base = parsed.data;
			}
			applyEdits(base, edits);
			const serialized = serializeDepthData(base);
			if (raw !== null && serialized === raw) {
				await this.reload();
				return { ok: true, changed: false };
			}
			await adapter.write(DATA_FILE, serialized);
			await this.reload();
			return { ok: true, changed: true };
		});
	}

	/** 文件/文件夹重命名：同步更新清单中的路径键。 */
	renamePath(oldPath: string, newPath: string): Promise<MutateResult> {
		return this.enqueueWrite(async () => {
			const adapter = this.adapter();
			if (!(await adapter.exists(DATA_FILE))) {
				return { ok: true, changed: false };
			}
			const raw = await adapter.read(DATA_FILE);
			const parsed = parseDepthFile(raw);
			if (parsed.error) {
				// 损坏文件不碰：用户修复后条目仍在旧路径，成为失效条目可清理。
				return { ok: false, changed: false, error: parsed.error };
			}
			const remapped = remapPath(parsed.data, oldPath, newPath);
			if (remapped === parsed.data) {
				return { ok: true, changed: false };
			}
			await adapter.write(DATA_FILE, serializeDepthData(remapped));
			// 内存快照里的旧键也要失效，reload 前渲染层可能还在读。
			this.normCache.delete(oldPath);
			await this.reload();
			return { ok: true, changed: true };
		});
	}

	private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
		const run = this.writeChain.then(task, task);
		this.writeChain = run.catch(() => undefined);
		return run;
	}

	/**
	 * 失效条目：JSON 里有记录，但文件不存在，或文件内找不到对应标题。
	 * 依赖 metadataCache；缓存未就绪的文件按「文件缺失」之外不误判——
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
			if (!cache) continue; // 缓存未就绪：不判死刑，下次打开设置页再看。
			const headings = (cache.headings ?? []) as HeadingCache[];
			const norms = new Set(headings.map((h) => normalizeWhitespace(h.heading)));
			const maxOccurrence = new Map<string, number>();
			for (const h of headings) {
				const norm = normalizeWhitespace(h.heading);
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
