/**
 * 大纲（Outline）面板上色：非官方 DOM 集成，尽力而为。
 * 结构假设：.outline/tree-item-inner 承载标题文本、顺序与文件一致。
 * 任何一环对不上就跳过该面板——不得报错刷屏，功能降级为不上色。
 */
import type { App } from "obsidian";
import type { DepthStore } from "./data-store";
import { normalizeHeadingKey } from "./core";

export class OutlineColorer {
	private readonly observers = new Map<HTMLElement, MutationObserver>();
	private app: App | null = null;
	private store: DepthStore | null = null;

	attach(app: App, store: DepthStore): void {
		this.app = app;
		this.store = store;
		this.scanPanels();
	}

	detach(): void {
		for (const observer of this.observers.values()) observer.disconnect();
		this.observers.clear();
		this.app = null;
		this.store = null;
	}

	/** 重新扫描所有 outline 面板（切换文件/布局变化/数据变化时调用）。 */
	scanPanels(): void {
		const app = this.app;
		if (!app) return;
		for (const leaf of app.workspace.getLeavesOfType("outline")) {
			const container = leaf.view?.containerEl;
			if (!container) continue;
			this.ensureObserver(container);
			this.colorPanel(container);
		}
		this.sweepDetached();
	}

	private ensureObserver(container: HTMLElement): void {
		if (this.observers.has(container)) return;
		let scheduled = false;
		const observer = new MutationObserver(() => {
			// 合并一轮 DOM 抖动为一次重扫。
			if (scheduled) return;
			scheduled = true;
			setTimeout(() => {
				scheduled = false;
				if (container.isConnected !== false) this.colorPanel(container);
			}, 150);
		});
		observer.observe(container, { childList: true, subtree: true, characterData: true });
		this.observers.set(container, observer);
	}

	private sweepDetached(): void {
		for (const [container, observer] of this.observers) {
			if (container.isConnected === false) {
				observer.disconnect();
				this.observers.delete(container);
			}
		}
	}

	/** 给单个 outline 面板的条目上色。所有 DOM 查询都做了结构防御。 */
	private colorPanel(container: HTMLElement): void {
		const app = this.app;
		const store = this.store;
		if (!app || !store) return;
		const path = app.workspace.getActiveFile()?.path;

		const items = container.querySelectorAll<HTMLElement>(".tree-item-inner");
		if (items.length === 0) return;
		const counts = new Map<string, number>();
		for (const inner of items) {
			// 上色目标选 inner 的最近可着色祖先（tree-item-self 优先）。
			// 不选 .tree-item——它是嵌套容器，染色会波及子项；
			// 也不给 inner 直接加类——CSS 只定义了祖先两条路径。
			const host = inner.closest<HTMLElement>(".tree-item-self");
			if (!host) continue;
			// 无条件先清除旧类：清单删除/损坏/切换文件后，早退会留下残留颜色。
			host.classList.remove("rd-intensive", "rd-skim");
			if (!path || !store.data[path]) continue;
			const text = inner.textContent ?? "";
			const normalized = normalizeHeadingKey(text);
			if (normalized.length === 0) continue;
			const occurrence = (counts.get(normalized) ?? 0) + 1;
			counts.set(normalized, occurrence);
			const depth = store.lookupDepth(path, normalized, occurrence);
			if (depth === "intensive") host.classList.add("rd-intensive");
			else if (depth === "skim") host.classList.add("rd-skim");
		}
	}
}
