/**
 * reading-depth 插件入口：数据文件接线、三处渲染上色
 * （阅读模式/编辑模式 Live Preview/大纲）、切换命令、迁移命令、设置页。
 */
import type { Editor } from "obsidian";
import { MarkdownView, Modal, Notice, Plugin, TFile } from "obsidian";
import type { EditorView } from "@codemirror/view";
import { rdDataVersionEffect, rdInvalidatePathEffect, readingDepthExtension } from "./cm-extension";
import { DATA_FILE, DepthStore } from "./data-store";
import type { Depth } from "./core";
import { asDepth, diffScanAgainstData, normalizeHeadingKey, normalizeWhitespace } from "./core";
import { computeMigrationKeyRemaps, scanAtxLines } from "./markdown-scan";
import { removeTagsWithBackup, scanVaultForMigration } from "./migration";
import type { MigrationApplyResult, MigrationScan } from "./migration";
import { OutlineColorer } from "./outline";
import type { ColorVariableHandle, ReadingDepthSettings } from "./settings";
import {
	DEFAULT_SETTINGS,
	installColorVariables,
	ReadingDepthSettingTab,
} from "./settings";

const DEPTH_LABEL: Record<Depth, string> = { intensive: "精读", skim: "略读" };

interface EditorWithCm extends Editor {
	cm?: EditorView;
}

/**
 * 标题元素的 occurrence 解析：优先 data-line ↔ metadataCache 行号表（无状态精确值），
 * 缺失时退化到 chunk 内计数。
 */
function resolveOccurrence(
	heading: HTMLElement,
	occurrenceByLine: Map<number, number> | null,
	fallback: Map<HTMLElement, number>,
): number {
	const rawLine = heading.getAttribute("data-line");
	if (rawLine !== null) {
		const line = parseInt(rawLine, 10);
		if (!Number.isNaN(line) && occurrenceByLine?.has(line)) {
			return occurrenceByLine.get(line) ?? 1;
		}
	}
	return fallback.get(heading) ?? 1;
}

/** 无 data-line / 无缓存环境（嵌入块/hover 预览）的退化方案：chunk 内按 DOM 序计数。 */
function chunkLocalOccurrences(el: HTMLElement): Map<HTMLElement, number> {
	const occurrenceOf = new Map<HTMLElement, number>();
	const counts = new Map<string, number>();
	for (const h of el.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")) {
		const text = normalizeWhitespace(h.textContent ?? "");
		const n = (counts.get(text) ?? 0) + 1;
		counts.set(text, n);
		occurrenceOf.set(h, n);
	}
	return occurrenceOf;
}

/**
 * 定位「光标所在章节」的标题：全文扫描后取光标行之前（含）的最后一个 ATX 标题，
 * occurrence 按全文计数（光标后面可能还有同文本标题）。
 */
function locateSectionHeading(
	content: string,
	cursorLine: number,
): { target: ReturnType<typeof scanAtxLines>[number]; occurrence: number } | null {
	const lines = content.split("\n");
	const all = scanAtxLines(lines.length, (i) => lines[i]);
	let target: (typeof all)[number] | null = null;
	for (const h of all) {
		if (h.line > cursorLine) break;
		target = h;
	}
	if (!target) return null;
	let occurrence = 0;
	for (const h of all) {
		if (h.normalized === target.normalized) occurrence++;
		if (h === target) break;
	}
	return { target, occurrence: Math.max(occurrence, 1) };
}


export default class ReadingDepthPlugin extends Plugin {
	settings: ReadingDepthSettings = { ...DEFAULT_SETTINGS };
	readonly store = new DepthStore(this.app);
	private readonly outline = new OutlineColorer();
	private colorVariables: ColorVariableHandle | null = null;
	private reloadTimer: ReturnType<typeof setTimeout> | null = null;

	notify(message: string): void {
		new Notice(message);
	}

	async onload(): Promise<void> {
		await this.loadSettings();
		this.colorVariables = installColorVariables(() => this.settings);

		await this.store.reload();
		this.store.onChange(() => this.refreshAll());

		this.registerEditorExtension(
			readingDepthExtension({
				lookupDepth: (path, text, occurrence) => this.store.lookupDepth(path, text, occurrence),
				pathForView: (view) => this.pathForView(view),
			}),
		);

		this.registerMarkdownPostProcessor((el, ctx) => this.colorPreviewHeadings(el, ctx.sourcePath));

		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				if (file.path === DATA_FILE) this.scheduleReload();
				else if (file instanceof TFile) this.store.invalidateNorms(file.path);
			}),
		);
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				if (file.path === DATA_FILE) this.scheduleReload();
			}),
		);
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				if (file.path === DATA_FILE || oldPath === DATA_FILE) {
					this.scheduleReload();
					return;
				}
				this.store.invalidateNorms(oldPath);
				this.invalidateCmPaths();
				void this.store.renamePath(oldPath, file.path).then(
					(result) => {
						if (!result.ok && result.error) {
							this.notify(`清单路径键更新失败：${result.error}`);
						}
					},
					(e) => {
						// IO 层异常（exists/read/write 拒绝）也要落到用户可见的通知，
						// 不能成为未处理的 Promise rejection。
						this.notify(`清单路径键更新失败：${(e as Error).message}`);
					},
				);
			}),
		);
		this.registerEvent(
			this.app.vault.on("create", (file) => {
				if (file.path === DATA_FILE) this.scheduleReload();
			}),
		);
		this.registerEvent(
			this.app.metadataCache.on("changed", (file) => {
				if (!(file instanceof TFile)) return;
				this.store.invalidateNorms(file.path);
				// 标题文本变化会改变键解析（#N 后缀依据），正在显示的装饰
				// 与阅读模式着色都要重建；docChanged 本身会触发 CM 重建，
				// 这里主要覆盖「撤销/外部修改」等不经编辑器的路径。
				this.refreshEditors();
				this.rerenderPreviews();
				this.outline.scanPanels();
			}),
		);

		this.registerEvent(
			this.app.workspace.on("active-leaf-change", () => {
				this.outline.scanPanels();
				this.invalidateCmPaths();
			}),
		);
		this.registerEvent(
			this.app.workspace.on("layout-change", () => {
				this.outline.scanPanels();
				this.invalidateCmPaths();
			}),
		);
		this.registerEvent(
			this.app.workspace.on("file-open", () => {
				this.outline.scanPanels();
				this.invalidateCmPaths();
			}),
		);

		this.addCommand({
			id: "toggle-reading-depth",
			name: "切换当前标题阅读深度",
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(MarkdownView);
				if (!view) return false;
				if (!checking) void this.toggleCurrentHeading(view);
				return true;
			},
		});
		this.addCommand({
			id: "migrate-heading-tags",
			name: "迁移 #精读/#略读 标签到清单",
			callback: () => void this.runMigration(),
		});

		this.addSettingTab(new ReadingDepthSettingTab(this.app, this));

		this.app.workspace.onLayoutReady(() => {
			this.outline.attach(this.app, this.store);
			this.refreshAll();
		});
	}

	onunload(): void {
		this.colorVariables?.dispose();
		this.outline.detach();
		if (this.reloadTimer !== null) clearTimeout(this.reloadTimer);
	}

	async loadSettings(): Promise<void> {
		this.settings = {
			...DEFAULT_SETTINGS,
			...((await this.loadData()) as Partial<ReadingDepthSettings> | null),
		};
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.colorVariables?.refresh();
	}

	/** 数据文件写入很快，防抖合并同步造成的连续 modify 事件。 */
	private scheduleReload(): void {
		if (this.reloadTimer !== null) clearTimeout(this.reloadTimer);
		this.reloadTimer = setTimeout(() => {
			this.reloadTimer = null;
			void this.store.reload();
		}, 300);
	}

	/** 数据快照变化后的三处渲染刷新。 */
	private refreshAll(): void {
		this.refreshEditors();
		this.rerenderPreviews();
		this.outline.scanPanels();
	}

	private iterateMarkdownViews(fn: (view: MarkdownView) => void): void {
		for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
			const view = leaf.view as MarkdownView;
			if (view) fn(view);
		}
	}

	/** CM 装饰重建：数据版本 effect 驱动。 */
	private refreshEditors(): void {
		this.iterateMarkdownViews((view) => {
			const cm = (view.editor as EditorWithCm | undefined)?.cm;
			cm?.dispatch({ effects: rdDataVersionEffect.of(this.store.version) });
		});
	}

	/** 切换笔记/重命名后让 CM 重新解析自己对应的文件路径。 */
	private invalidateCmPaths(): void {
		this.iterateMarkdownViews((view) => {
			const cm = (view.editor as EditorWithCm | undefined)?.cm;
			cm?.dispatch({ effects: rdInvalidatePathEffect.of(null) });
		});
	}

	/**
	 * EditorView → 文件路径。不缓存：文件重命名后 view.file.path 变化，
	 * 缓存会给重命名后的笔记继续用旧路径查清单；叶数量级很小，每次重建装饰
	 * 时遍历一遍的成本可忽略（重建本身是全文档扫描）。
	 */
	private pathForView(cm: EditorView): string | null {
		let found: string | null = null;
		this.iterateMarkdownViews((view) => {
			if (found) return;
			if ((view.editor as EditorWithCm | undefined)?.cm === cm && view.file) {
				found = view.file.path;
			}
		});
		return found;
	}

	/** 阅读模式重渲染：优先官方 rerender()（Obsidian 1.9+），退化到 legacy renderer.rerender。 */
	private rerenderPreviews(): void {
		this.iterateMarkdownViews((view) => {
			// SAFETY: MarkdownPreviewView 类型声明滞后于实现——rerender() 官方方法
			// 与 legacy renderer.rerender 都在运行时使用多年；两者都缺失时静默跳过。
			const preview = view.previewMode as unknown as {
				rerender?: (force?: boolean) => void;
				renderer?: { rerender?: (force?: boolean) => void };
			};
			if (typeof preview?.rerender === "function") preview.rerender(true);
			else if (typeof preview?.renderer?.rerender === "function") preview.renderer.rerender(true);
		});
	}

	/**
	 * 阅读模式 postprocessor：给命中清单的标题元素加类。
	 * occurrence 优先用 data-line（源行号）跨 chunk 精确计数——
	 * DOM-order 方案在跳到文件中段时首个 chunk 不含前面的同名标题，
	 * occurrence 会错位且不重跑修正；行号回退/换文件即新一轮渲染，计数重置。
	 * 无 data-line（嵌入块/hover 预览）退化为 chunk 内计数——重复标题可能错色，
	 * 但该场景下本来就没有可靠的全局序号来源。
	 */
	private colorPreviewHeadings(el: HTMLElement, sourcePath: string): void {
		if (!this.store.data[sourcePath]) return;
		const headings: HTMLElement[] = [];
		for (const h of el.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")) headings.push(h);
		if (headings.length === 0) return;
		const fallback = chunkLocalOccurrences(el);
		const occurrenceByLine = this.occurrenceTableForFile(sourcePath);
		for (const heading of headings) {
			const text = normalizeWhitespace(heading.textContent ?? "");
			if (text.length === 0) continue;
			heading.classList.remove("rd-intensive", "rd-skim");
			const occurrence = resolveOccurrence(heading, occurrenceByLine, fallback);
			const depth = this.store.lookupDepth(sourcePath, text, occurrence);
			if (depth === "intensive") heading.classList.add("rd-intensive");
			else if (depth === "skim") heading.classList.add("rd-skim");
		}
	}

	/**
	 * 文件的「源行号 → 同文本标题序号」表，来自 metadataCache 的标题数组
	 * （含精确位置，按文件顺序）。缓存缺失时返回 null，调用方退化到 chunk 内计数。
	 */
	private occurrenceTableForFile(sourcePath: string): Map<number, number> | null {
		const file = this.app.vault.getAbstractFileByPath(sourcePath);
		if (!(file instanceof TFile)) return null;
		const cache = this.app.metadataCache.getFileCache(file);
		const headings = cache?.headings;
		if (!headings || headings.length === 0) return null;
		const counts = new Map<string, number>();
		const table = new Map<number, number>();
		for (const h of headings) {
			const norm = normalizeHeadingKey(h.heading);
			const n = (counts.get(norm) ?? 0) + 1;
			counts.set(norm, n);
			table.set(h.position.start.line, n);
		}
		return table;
	}

	/**
	 * 切换命令：光标所在行向前找最近的 ATX 标题（所在章节语义），
	 * 按 无 → 精读 → 略读 → 无 循环写回清单。阅读模式下没有光标，
	 * 退回文件第一个标题仍然不符合直觉——阅读模式提示去编辑模式执行。
	 */
	private async toggleCurrentHeading(view: MarkdownView): Promise<void> {
		const file = view.file;
		if (!file) {
			this.notify("当前没有打开的笔记。");
			return;
		}
		if (this.store.loadError) {
			this.notify("reading-depth.json 已损坏，已拒绝写入。请先手工修复。");
			return;
		}
		if (view.getMode() === "preview") {
			this.notify("请在编辑模式（光标在某个章节内）执行切换命令。");
			return;
		}
		const editor = view.editor;
		if (!editor || typeof editor.getValue !== "function") {
			this.notify("编辑器不可用，无法定位当前标题。");
			return;
		}
		const located = locateSectionHeading(editor.getValue(), editor.getCursor().line);
		if (!located) {
			this.notify("光标之前没有标题，无法确定章节。");
			return;
		}
		const { target, occurrence } = located;
		// canonicalKey：清单里若已有该标题的键（可能是手写的非规范形式），
		// 更新必须打回同一个键，不能制造平行键。
		const key = this.store.canonicalKey(file.path, target.normalized, occurrence);
		const current = this.store.lookupDepth(file.path, target.normalized, occurrence);
		let next: Depth | null = null;
		if (current === null) next = "intensive";
		else if (current === "intensive") next = "skim";
		const result = await this.store.mutate([{ path: file.path, key, depth: next }]);
		if (!result.ok) {
			this.notify(result.error ?? "写入失败。");
			return;
		}
		const label = next === null ? "无" : DEPTH_LABEL[next];
		this.notify(`「${target.rawText}」→ ${label}`);
	}

	/** 迁移命令入口：先扫描，再用确认弹窗展示 dry-run 报告。 */
	private async runMigration(): Promise<void> {
		const scan = await scanVaultForMigration(this.app);
		if (scan.hits.length === 0) {
			this.notify("没有找到标题行尾带 #精读/#略读 标签的笔记。");
			return;
		}
		// SAFETY: 与 data-store 一致，adapter 的 exists/read 是官方文档化 API。
		const adapter = this.app.vault.adapter as unknown as {
			exists(path: string): Promise<boolean>;
			read(path: string): Promise<string>;
		};
		const currentRaw = (await adapter.exists(DATA_FILE)) ? await adapter.read(DATA_FILE) : null;
		const diff = diffScanAgainstData(scan.matches, currentRaw);
		new MigrationModal(this.app, this, scan, diff).open();
	}
}

/**
 * 迁移确认弹窗：展示 dry-run 报告（计数、与现有清单的对比、差异明细），
 * 确认后执行「备份 → 删除标签 → 合并进清单」。执行结果原地展示，不自动关窗。
 */
class MigrationModal extends Modal {
	private running = false;

	constructor(
		app: import("obsidian").App,
		private readonly plugin: ReadingDepthPlugin,
		private readonly scan: MigrationScan,
		private readonly diff: ReturnType<typeof diffScanAgainstData>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.createEl("h3", { text: "迁移 #精读/#略读 标签" });

		const report = contentEl.createDiv({ cls: "rd-migration-report" });
		const lines: string[] = [];
		lines.push(
			`扫描结果：${this.scan.fileCount} 个文件，精读 ${this.scan.intensiveCount} 节，略读 ${this.scan.skimCount} 节（共 ${this.scan.hits.length} 条）`,
		);
		if (this.diff.parseError) {
			lines.push(`⚠ 现有 reading-depth.json 损坏：${this.diff.parseError}`);
			lines.push("  迁移不会写入清单，请先修复或删除该文件。");
		} else {
			lines.push(
				this.diff.matchesExisting
					? "与现有清单对比：扫描结果已全部包含 ✓"
					: `与现有清单对比：${this.diff.missingOrMismatched.length} 条缺失或不一致，将合并写入`,
			);
			if (this.diff.extraInJson.length > 0) {
				lines.push(`  清单中另有 ${this.diff.extraInJson.length} 条无对应标签的条目（保留不动）`);
			}
		}
		lines.push("");
		lines.push("确认后将：① 备份被改文件到 reading-depth-backup/<时间戳>/");
		lines.push("           ② 删除标题行尾的 #精读/#略读 标签");
		lines.push("           ③ 把扫描结果合并进 reading-depth.json");
		if (this.scan.collisions.length > 0) {
			lines.push("");
			lines.push(`⚠ ${this.scan.collisions.length} 条与字面标题撞键，将被跳过（不写入清单）：`);
			for (const c of this.scan.collisions.slice(0, 5)) {
				lines.push(`  ${c.path} :: ${c.key}（字面标题与「${c.base}」第 ${c.occurrence} 次无法区分）`);
			}
			lines.push("  如需划分这些章节，请先给重复标题改名以消除歧义。");
		}
		report.setText(lines.join("\n"));

		if (this.diff.missingOrMismatched.length > 0) {
			const detail = contentEl.createDiv({ cls: "rd-migration-report" });
			detail.setText(
				this.diff.missingOrMismatched
					.slice(0, 20)
					.map((m) => `${m.path} :: ${m.key}（扫描=${m.scanned}，现有=${m.existing ?? "无"}）`)
					.join("\n") +
					(this.diff.missingOrMismatched.length > 20
						? `\n…… 共 ${this.diff.missingOrMismatched.length} 条`
						: ""),
			);
		}

		const row = contentEl.createDiv({ cls: "rd-confirm-buttons" });
		const confirm = row.createEl("button", { text: "确认迁移", cls: "mod-warning" });
		const cancel = row.createEl("button", { text: "取消" });
		if (this.diff.parseError) {
			confirm.disabled = true;
		}
		cancel.addEventListener("click", () => this.close());
		confirm.addEventListener("click", () => {
			if (this.running) return;
			this.running = true;
			confirm.disabled = true;
			confirm.setText("迁移中…");
			void this.execute().then((summary) => {
				confirm.setText("已完成");
				contentEl.createDiv({ cls: "rd-migration-report" }).setText(summary);
			});
		});
	}

	private async execute(): Promise<string> {
		const lines: string[] = [];

		// 顺序是有意设计的（reviewer 复现的逆序灾难：先删标签后合并失败，
		// 标签已丢、清单没写，重跑迁移也找不回候选）：
		//  1. 先验证清单当前可写（dry-run 之后可能被人改坏）；
		//  2. 用执行时的新鲜命中先合并进清单——键按「删除标签后」文本计算，
		//     文件尚未改写时暂失配属预期；
		//  3. 再删除标签，着色立即恢复。
		// 任何一步失败都不会落入「标签没了且清单没有」的不可恢复状态。
		const probe = await this.plugin.store.mutate([]);
		if (!probe.ok) {
			lines.push(`⚠ 迁移中止：${probe.error ?? "reading-depth.json 当前不可写"}`);
			lines.push("未删除任何标签。修复清单后重新运行迁移即可。");
			return lines.join("\n");
		}

		// 撞键条目跳过：写进去也会绑到错误的标题（消歧规则：出现序号优先）。
		const collisionKeys = new Set(
			this.scan.collisions.map((c) => `${c.path}${c.key}`),
		);
		const migratable = this.scan.hits.filter(
			(hit) => !collisionKeys.has(`${hit.path}${hit.key}`),
		);
		// 合并用 dry-run 的命中：键由扫描时唯一确定，执行层重扫只为校验一致性。
		// canonicalKey 保证与清单中可能存在的非规范键合流，不制造平行键。
		// 改写失败的文件不会产出 appliedHits，其条目在删除前已写入也无妨——
		// 删标签失败时它们是失效条目，重跑迁移会重新扫描并修正。
		const preEdits = migratable.map((hit) => ({
			path: hit.path,
			key: this.plugin.store.canonicalKey(hit.path, hit.cleanNormalized, hit.occurrence),
			depth: hit.depth as Depth,
		}));
		const merged = await this.plugin.store.mutate(preEdits);
		if (!merged.ok) {
			lines.push(`⚠ 迁移中止：清单合并失败（${merged.error ?? "未知错误"}），未删除任何标签。`);
			return lines.join("\n");
		}
		lines.push(merged.changed ? "清单合并：已写入 ✓" : "清单合并：内容未变化（本就一致）✓");

		const apply = await removeTagsWithBackup(this.app, this.scan.hits);
		lines.push(
			`备份 ${apply.backedUpFiles} 个文件 → ${apply.backupDir}/\n删除标签 ${apply.removedTags} 处（改写 ${apply.modifiedFiles} 个文件）`,
		);
		if (apply.staleSkipped > 0) {
			lines.push(`⚠ ${apply.staleSkipped} 条因扫描后文件被编辑而跳过（标签仍在，可重新运行迁移）`);
		}
		if (apply.errors.length > 0) {
			lines.push(`⚠ ${apply.errors.length} 个错误：`);
			lines.push(apply.errors.slice(0, 10).join("\n"));
		}

		const remapSummary = await this.remapExistingKeys(apply);
		if (remapSummary) lines.push(remapSummary);
		return lines.join("\n");
	}

	/**
	 * 键重映射（reviewer Blocker：迁移改变文本世界后，既有手工键会错位）。
	 * 标签删除完成后，按执行时的新鲜内容把受影响的既有键改指正确标题。
	 */
	private async remapExistingKeys(apply: MigrationApplyResult): Promise<string | null> {
		const remapEdits: Array<{ path: string; key: string; depth: Depth | null }> = [];
		for (const [path, content] of apply.freshContents) {
			const existing = this.plugin.store.data[path];
			if (!existing) continue;
			const writeKeys = new Set(
				this.scan.hits.filter((h) => h.path === path).map((h) => h.key),
			);
			const remaps = computeMigrationKeyRemaps(content, Object.keys(existing), writeKeys);
			for (const remap of remaps) {
				const depth = asDepth(existing[remap.oldKey]);
				if (!depth) continue;
				// 目标键与迁移写入键冲突时让位：标签是迁移的真值源，
				// 重映射绝不能覆盖它；让位的旧键成为失效条目可清理。
				if (writeKeys.has(remap.newKey)) continue;
				remapEdits.push({ path, key: remap.oldKey, depth: null });
				remapEdits.push({ path, key: remap.newKey, depth });
			}
		}
		if (remapEdits.length === 0) return null;
		const remapped = await this.plugin.store.mutate(remapEdits);
		if (!remapped.ok) {
			return `⚠ 既有键重映射失败：${remapped.error ?? "未知错误"}（不影响迁移本体）`;
		}
		return `既有键重映射：${remapEdits.length / 2} 条已跟随新文本 ✓`;
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
