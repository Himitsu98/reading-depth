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
import { asDepth, diffScanAgainstData, normalizeWhitespace } from "./core";
import { computeMigrationKeyRemaps, scanAtxLines, scanMarkdownHeadings } from "./markdown-scan";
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
 * 阅读模式 occurrence 簿记（reviewer 实测证伪 data-line 方案后的替换设计）：
 * Obsidian 分段懒渲染——跳到中段时首个 chunk 不含前面的同名标题，
 * 纯 chunk 内计数必然错位。这里是跨 chunk 的分配器：
 * 同一文件内、同一文本的标题按到达顺序分配全文件唯一序号（1 起递增），
 * 序号通过 dataset.rdOcc 写在元素上；元素重渲染时重新分配。
 * 正确性依赖：postprocessor 按文件顺序被调用（chunks 顺序渲染）。
 * 中途跳转时前面的标题不会出现 → 第一处可见的同文本标题拿到序号 1，
 * 可能错色；随滚动到顶部重渲染后自愈。这是无源行号可用时的最好近似，
 * 比「每个 chunk 都从 1 数」严格更好（顺序滚动场景完全正确）。
 */
interface PreviewFileState {
	/** 元素序号簿：已分配过的元素（用于区分重渲染与重复处理）。 */
	assigned: Set<HTMLElement>;
	/** 文本 → 已分配的最大序号。 */
	counts: Map<string, number>;
}

/** 各文件独立簿记：path → 状态。元素随 DOM 销毁由 prune 清理。 */
class PreviewOccurrenceLedger {
	private readonly files = new Map<string, PreviewFileState>();

	/** 给 chunk 内全部标题分配/确认序号。 */
	assign(path: string, headings: HTMLElement[]): Map<HTMLElement, number> {
		let state = this.files.get(path);
		if (!state) {
			state = { assigned: new Set(), counts: new Map() };
			this.files.set(path, state);
		}
		// 清理已脱离文档的元素条目（渲染替换后旧元素不再出现）。
		for (const el of state.assigned) {
			if (!el.isConnected) state.assigned.delete(el);
		}
		const result = new Map<HTMLElement, number>();
		for (const heading of headings) {
			const existing = heading.dataset.rdOcc;
			if (existing !== undefined && state.assigned.has(heading)) {
				// 同一元素重复处理（嵌入块逐块回调）：沿用它已有的序号。
				const n = parseInt(existing, 10);
				if (!Number.isNaN(n)) {
					result.set(heading, n);
					continue;
				}
			}
			const text = normalizeWhitespace(heading.textContent ?? "");
			const n = (state.counts.get(text) ?? 0) + 1;
			state.counts.set(text, n);
			heading.dataset.rdOcc = String(n);
			state.assigned.add(heading);
			result.set(heading, n);
		}
		return result;
	}

	/** 文件内容变化后重置：序号空间随文本世界作废。 */
	invalidate(path: string): void {
		this.files.delete(path);
	}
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
	private readonly previewLedger = new PreviewOccurrenceLedger();
	private colorVariables: ColorVariableHandle | null = null;
	private reloadTimer: ReturnType<typeof setTimeout> | null = null;
	/** metadata 修订号：与 store.version 合成 CM 重建信号，保证 effect 值单调变化。 */
	private metaRevision = 0;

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
				this.previewLedger.invalidate(oldPath);
				this.previewLedger.invalidate(file.path);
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
				// 标题文本变化后序号空间作废：重渲染时从头分配。
				this.previewLedger.invalidate(file.path);
				// 标题文本变化会改变键解析（#N 后缀依据），正在显示的装饰
				// 与阅读模式着色都要重建；docChanged 本身会触发 CM 重建，
				// 这里主要覆盖「撤销/外部修改」等不经编辑器的路径。
				// 计数器单调递增：store.version 不变时 effect 值也必须变化，
				// 否则 CM 的 StateField 收到同值不触发重建。
				this.metaRevision++;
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

	/** CM 装饰重建：版本×大质数+metadata 修订号合成 effect 值，保证任何刷新源都触发重建。 */
	private refreshEditors(): void {
		const signal = this.store.version * 1000003 + this.metaRevision;
		this.iterateMarkdownViews((view) => {
			const cm = (view.editor as EditorWithCm | undefined)?.cm;
			cm?.dispatch({ effects: rdDataVersionEffect.of(signal) });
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
	 * occurrence 由 PreviewOccurrenceLedger 跨 chunk 分配（Obsidian 1.15.0 实测
	 * 标题元素没有 data-line，行号方案不可行）。顺序滚动场景完全正确；
	 * 中途跳转到同文本标题之后时第一处可见的会错拿序号 1——滚动回顶部
	 * 重渲染后自愈，且文件内容变化时 ledger 作废重计。
	 */
	private colorPreviewHeadings(el: HTMLElement, sourcePath: string): void {
		if (!this.store.data[sourcePath]) return;
		const headings: HTMLElement[] = [];
		for (const h of el.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")) headings.push(h);
		if (headings.length === 0) return;
		const occurrences = this.previewLedger.assign(sourcePath, headings);
		for (const heading of headings) {
			const text = normalizeWhitespace(heading.textContent ?? "");
			if (text.length === 0) continue;
			heading.classList.remove("rd-intensive", "rd-skim");
			const occurrence = occurrences.get(heading) ?? 1;
			const depth = this.store.lookupDepth(sourcePath, text, occurrence);
			if (depth === "intensive") heading.classList.add("rd-intensive");
			else if (depth === "skim") heading.classList.add("rd-skim");
		}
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

		// 顺序（复验纠正后的设计）：
		//  1. 先验证清单当前可写——不可写就中止，不动任何文件；
		//  2. 备份并删除标签；扫描后被编辑过的条目自动跳过；
		//  3. 按「最终文件状态」重算合并键——过期残留的带标签行也会计入
		//     occurrence 编号，键永远指向真实位置；
		//  4. 一次性原子合并：迁移写入 + 覆盖救援 + 既有键重映射（先删后写）。
		// 第 4 步写不进时给出全部待写入条目的明细 + 备份位置，供手动恢复。
		const probe = await this.plugin.store.mutate([]);
		if (!probe.ok) {
			lines.push(`⚠ 迁移中止：${probe.error ?? "reading-depth.json 当前不可写"}`);
			lines.push("未删除任何标签。修复清单后重新运行迁移即可。");
			return lines.join("\n");
		}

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
		if (apply.appliedHits.length === 0) {
			lines.push("没有成功删除的标签，清单未改动。");
			return lines.join("\n");
		}

		const built = this.buildMergeEdits(apply);
		if (built.skippedCollisions.length > 0) {
			lines.push(
				`⚠ ${built.skippedCollisions.length} 条撞键跳过未写入（标签已删，需手工处理）：`,
			);
			lines.push(built.skippedCollisions.slice(0, 5).join("\n"));
		}
		const edits = built.edits;

		// 原子合并，失败重试一次；仍失败则把全部待写条目明细交给用户手动恢复。
		let merged = await this.plugin.store.mutate(edits);
		if (!merged.ok) merged = await this.plugin.store.mutate(edits);
		if (!merged.ok) {
			lines.push(`⚠ 清单合并失败（${merged.error ?? "未知错误"}）：标签已删除但条目未写入。`);
			lines.push(`原始笔记备份在 ${apply.backupDir}/，可从中恢复标签；`);
			lines.push("或手动把以下条目写入 reading-depth.json：");
			lines.push(
				edits
					.filter((e) => e.depth !== null)
					.slice(0, 30)
					.map((e) => `  "${e.path}" :: "${e.key}": "${e.depth}"`)
					.join("\n"),
			);
			return lines.join("\n");
		}
		lines.push(merged.changed ? "清单合并：已写入 ✓" : "清单合并：内容未变化 ✓");
		if (built.rescueCount > 0) {
			lines.push(`覆盖救援：${built.rescueCount} 条既有划分已搬到正确键 ✓`);
		}
		if (built.remapCount > 0) {
			lines.push(`键重映射：${built.remapCount} 条既有划分已跟随新文本 ✓`);
		}
		return lines.join("\n");
	}

	/**
	 * 构建一次性原子合并的全部编辑：
	 * 迁移写入（按最终文件状态重算键）+ 覆盖救援 + 既有键重映射。
	 * 撞键命中对象级过滤——不写进清单（写了也绑错标题）。
	 */
	private buildMergeEdits(apply: MigrationApplyResult): {
		edits: Array<{ path: string; key: string; depth: Depth | null }>;
		skippedCollisions: string[];
		rescueCount: number;
		remapCount: number;
	} {
		// 按 path+line 匹配而不是对象 identity：appliedHits 是执行时重扫的新对象，
			// 与扫描期对象永不相同。
			const collidedLines = new Set(
				this.scan.collisions.map((c) => {
					const hit = this.scan.hits.find((h) => h.path === c.path && h.key === c.key);
					return hit ? `${c.path}:${hit.line}` : "";
				}),
			);
			const edits: Array<{ path: string; key: string; depth: Depth | null }> = [];
			const skippedCollisions: string[] = [];
			for (const hit of apply.appliedHits) {
				if (collidedLines.has(`${hit.path}:${hit.line}`)) {
					skippedCollisions.push(`${hit.path} :: ${hit.key}`);
					continue;
				}
			// 按最终文件状态重算键：陈旧行（标签没删掉）依然占用 occurrence，
			// 键与实际渲染位置一致。
			const finalContent = apply.finalContents.get(hit.path);
			if (finalContent === undefined) continue;
			const finalRow = scanMarkdownHeadings(finalContent).find((h) => h.line === hit.line);
			if (!finalRow) continue;
			edits.push({
				path: hit.path,
				key: this.plugin.store.canonicalKey(hit.path, finalRow.normalized, finalRow.occurrence),
				depth: hit.depth,
			});
		}

		// 覆盖救援 + 重映射：与迁移写入同一次 mutate 原子提交，中间态不落地。
		let rescueCount = 0;
		let remapCount = 0;
		for (const [path, preContent] of apply.freshContents) {
			const existing = this.plugin.store.data[path];
			if (!existing) continue;
			const writes = new Map(
				this.scan.hits
					.filter((h) => h.path === path)
					.map((h) => [h.key, h.line] as [string, number]),
			);
			const remaps = computeMigrationKeyRemaps(preContent, Object.keys(existing), writes);
			for (const remap of remaps) {
				const depth = asDepth(existing[remap.oldKey]);
				if (!depth) continue;
				edits.push({ path, key: remap.oldKey, depth: null });
				// remap.newKey 由扫描管线产出，本就是规范化规范键，直接写入；
				// 旧键若是手写非规范形式（a  b），这一步同时完成键的规范化。
				edits.push({ path, key: remap.newKey, depth });
				if (remap.rescue) rescueCount++;
				else remapCount++;
			}
		}
		return { edits, skippedCollisions, rescueCount, remapCount };
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
