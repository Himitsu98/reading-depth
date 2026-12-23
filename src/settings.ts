/**
 * 设置：精读/略读颜色（浅/深主题分别），以 CSS 变量注入 body，
 * 阅读模式、编辑模式、大纲三处渲染共用同一组变量。
 */
import type { App } from "obsidian";
import { PluginSettingTab, Setting } from "obsidian";
import type { DepthStore } from "./data-store";

/** 设置页依赖的插件契约：main.ts 的插件类实现它（避免循环导入）。 */
export interface ReadingDepthHost {
	settings: ReadingDepthSettings;
	readonly store: DepthStore;
	saveSettings(): Promise<void>;
	notify(message: string): void;
}

export interface ReadingDepthSettings {
	intensiveLight: string;
	intensiveDark: string;
	skimLight: string;
	skimDark: string;
}

/**
 * 颜色槽的「跟随主题」哨兵值（用户裁决 2026-12-23）：
 * 精读默认遵循主题各级标题色（--hN-accent-color 彩虹链，CSS fallback 实现），
 * 略读默认 --text-faint——两者都不需要注入变量，CSS 里 fallback 链兜住。
 * 用户在设置页填入合法 CSS 颜色即覆盖整条链。
 */
export const THEME_SENTINEL = "theme";

export const DEFAULT_SETTINGS: ReadingDepthSettings = {
	intensiveLight: THEME_SENTINEL,
	intensiveDark: THEME_SENTINEL,
	skimLight: THEME_SENTINEL,
	skimDark: THEME_SENTINEL,
};

/**
 * 旧版本设置的值迁移：v0.1 的固定红与 var(--text-faint) 显式值
 * 在新语义下都等于「跟随主题」，归一为哨兵；用户真改过的自定义色保留。
 */
export function migrateColorSettings(s: ReadingDepthSettings): boolean {
	const legacyThemeValues = new Set(["#c92a2a", "#ff8787", "var(--text-faint)", "theme"]);
	let changed = false;
	for (const key of ["intensiveLight", "intensiveDark", "skimLight", "skimDark"] as const) {
		if (typeof s[key] !== "string" || legacyThemeValues.has(s[key].trim())) {
			if (s[key] !== THEME_SENTINEL) {
				s[key] = THEME_SENTINEL;
				changed = true;
			}
		}
	}
	return changed;
}

/**
 * 保守的颜色值校验：hex、rgb()/hsl()、var(--x)、颜色关键字。
 * 拒绝引号/分号/尖括号/花括号/反斜杠与注释符，防止 CSS 注入逃出变量值上下文——
 * `/*` 会把注入样式后面的声明吞进注释，`not-a-color` 这类垃圾值也会进文件，
 * 两者都拦下。非字符串输入（损坏的 data.json）直接拒绝。
 */
export function isSafeColorValue(value: unknown): boolean {
	if (typeof value !== "string") return false;
	const v = value.trim();
	if (v.length === 0 || v.length > 64) return false;
	if (/["';<>{}\\]/.test(v)) return false;
	if (/\/\*|\*\//.test(v)) return false;
	// 合法形态白名单：#hex、rgb()/hsl() 等函数（括号配平 + 分量数）、var()、已知颜色关键字。
	if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return true;
	const fnMatch = /^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(([\d\s.,%()a-zA-Z-]+)\)$/i.exec(v);
	if (fnMatch) {
		if (!balancedParens(v)) return false;
		// 颜色函数至少需要 3 个分量——rgb(1) 这种不是颜色。
		const components = fnMatch[2].split(/[\s,/]+/).filter((part) => part.length > 0);
		return components.length >= 3;
	}
	if (/^var\(--[\w-]+(\s*,\s*[^)]+)?\)$/.test(v)) return balancedParens(v);
	if (CSS_COLOR_KEYWORDS.has(v.toLowerCase())) return true;
	return false;
}

/** 括号配平检查：rgb((1) 这类不平衡值即使字符合法也拒绝。 */
function balancedParens(v: string): boolean {
	let depth = 0;
	for (const ch of v) {
		if (ch === "(") depth++;
		else if (ch === ")") {
			depth--;
			if (depth < 0) return false;
		}
	}
	return depth === 0;
}

/** CSS 命名颜色关键字（常见集；完整列表太长，未覆盖的关键字会回退默认色）。 */
const CSS_COLOR_KEYWORDS = new Set([
	"red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "black", "white",
	"gray", "grey", "cyan", "magenta", "lime", "olive", "navy", "teal", "maroon", "silver",
	"gold", "coral", "salmon", "tomato", "orchid", "violet", "indigo", "crimson", "azure",
	"beige", "ivory", "khaki", "lavender", "plum", "tan", "transparent", "rebeccapurple",
	"darkred", "darkgreen", "darkblue", "darkorange", "darkviolet", "darkcyan", "darkgray",
	"lightgray", "lightgrey", "lightpink", "hotpink", "deeppink", "skyblue", "steelblue",
	"royalblue", "seagreen", "forestgreen", "firebrick",
]);

export interface ColorVariableHandle {
	/** 设置变化后重渲染变量（不重挂 <style> 元素）。 */
	refresh(): void;
	/** 卸载时移除 <style> 元素。 */
	dispose(): void;
}

/**
 * 注入 body 作用域的 CSS 变量并返回控制句柄。
 * 哨兵值（跟随主题）的槽位不注入变量——CSS 里的 fallback 链自动生效；
 * 只有用户填写了合法自定义色的槽位才注入 --rd-intensive/--rd-skim 覆盖全链。
 * 非法值（损坏的 data.json）按哨兵处理，不让错误的 CSS 进入文档。
 */
export function installColorVariables(
	getSettings: () => ReadingDepthSettings,
): ColorVariableHandle {
	const styleEl = document.createElement("style");
	styleEl.id = "reading-depth-colors";
	document.head.appendChild(styleEl);

	/** 该槽位是否需要注入覆盖变量；哨兵/非法值不注入。 */
	const override = (value: unknown): string | null => {
		if (typeof value !== "string") return null;
		const trimmed = value.trim();
		if (trimmed === THEME_SENTINEL || trimmed.length === 0) return null;
		return isSafeColorValue(trimmed) ? trimmed : null;
	};

	const render = (): void => {
		const s = getSettings();
		const lightI = override(s.intensiveLight);
		const lightS = override(s.skimLight);
		const darkI = override(s.intensiveDark);
		const darkS = override(s.skimDark);
		const lightRules = [
			lightI ? `--rd-intensive: ${lightI};` : "",
			lightS ? `--rd-skim: ${lightS};` : "",
		].filter((r) => r.length > 0);
		const darkRules = [
			darkI ? `--rd-intensive: ${darkI};` : "",
			darkS ? `--rd-skim: ${darkS};` : "",
		].filter((r) => r.length > 0);
		const blocks: string[] = [];
		if (lightRules.length > 0) blocks.push(`body.theme-light { ${lightRules.join(" ")} }`);
		if (darkRules.length > 0) blocks.push(`body.theme-dark { ${darkRules.join(" ")} }`);
		styleEl.textContent = blocks.join("\n");
	};
	render();

	return {
		refresh: render,
		dispose: () => {
			styleEl.remove();
		},
	};
}

export class ReadingDepthSettingTab extends PluginSettingTab {
	private invalidListEl: HTMLElement | null = null;
	private dataStatusEl: HTMLElement | null = null;
	private unsubscribe: (() => void) | null = null;

	constructor(
		app: App,
		private readonly plugin: ReadingDepthHost,
	) {
		// PluginSettingTab 需要真实的插件实例做注册键；宿主契约覆盖它的全部字段。
		// SAFETY: ReadingDepthPlugin 结构上同时满足两者，此处仅在编译期打通类型；
		// 运行时传入的永远是插件本体，不可能是只实现宿主契约的其他对象。
		super(app, plugin as never);
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.unsubscribe?.();
		this.unsubscribe = this.plugin.store.onChange(() => this.renderDataSection());

		containerEl.createEl("h2", { text: "Reading Depth 阅读深度" });

		const colorSetting = (
			name: string,
			desc: string,
			key: keyof ReadingDepthSettings,
		): void => {
			new Setting(containerEl)
				.setName(name)
				.setDesc(desc)
				.addText((text) => {
					text.setPlaceholder(DEFAULT_SETTINGS[key])
						.setValue(this.plugin.settings[key])
						.onChange(async (value) => {
							const trimmed = value.trim();
							// 留空或 theme = 跟随主题（哨兵）；其他输入必须通过安全校验，
							// 非法值不落盘（保持原值，下一次输入重新判定）。
							if (trimmed.length === 0 || trimmed === THEME_SENTINEL) {
								this.plugin.settings[key] = THEME_SENTINEL;
								await this.plugin.saveSettings();
								return;
							}
							if (!isSafeColorValue(trimmed)) return;
							this.plugin.settings[key] = trimmed;
							await this.plugin.saveSettings();
						});
					this.addSwatch(text.inputEl, () => this.plugin.settings[key]);
				});
		};

		colorSetting(
			"精读颜色（浅色主题）",
			"留空或 theme = 跟随主题各级标题色（--hN-accent-color 彩虹链）。填 hex、rgb()、var(--x) 等则全级别统一覆盖。",
			"intensiveLight",
		);
		colorSetting("精读颜色（深色主题）", "留空或 theme = 跟随主题各级标题色。", "intensiveDark");
		colorSetting(
			"略读颜色（浅色主题）",
			"留空或 theme = 跟随主题弱化文本色（--text-faint）。",
			"skimLight",
		);
		colorSetting(
			"略读颜色（深色主题）",
			"留空或 theme = 跟随主题弱化文本色（--text-faint）。",
			"skimDark",
		);

		new Setting(containerEl)
			.setName("恢复默认颜色")
			.setDesc("四项颜色全部重置为默认值。")
			.addButton((button) =>
				button.setButtonText("重置").onClick(async () => {
					this.plugin.settings = { ...DEFAULT_SETTINGS };
					await this.plugin.saveSettings();
					this.display();
				}),
			);

		containerEl.createEl("h3", { text: "数据文件" });
		this.dataStatusEl = containerEl.createDiv();
		const invalidDepth = this.plugin.store.invalidDepthKeys;
		if (invalidDepth.length > 0) {
			const warn = containerEl.createDiv({ cls: "rd-settings-error" });
			warn.setText(
				`以下条目的深度值不是 intensive/skim（渲染中被忽略，修复拼写后自动生效）：\n` +
					invalidDepth.slice(0, 10).join("\n") +
					(invalidDepth.length > 10 ? `\n…… 共 ${invalidDepth.length} 条` : ""),
			);
		}
		containerEl.createEl("h3", { text: "失效条目" });
		this.invalidListEl = containerEl.createDiv();
		const cleanupRow = new Setting(containerEl)
			.setName("一键清理失效条目")
			.setDesc("从 reading-depth.json 中删除上面列出的全部失效条目（读-改-写合并，不影响其他条目）。");
		cleanupRow.addButton((button) =>
			button.setButtonText("清理").onClick(async () => {
				const result = await this.plugin.store.cleanupInvalidEntries();
				if (!result.ok) {
					this.plugin.notify(result.error ?? "清理失败");
				} else {
					this.plugin.notify(result.changed ? "失效条目已清理。" : "没有需要清理的条目。");
				}
				this.renderDataSection();
			}),
		);

		containerEl.createEl("h3", { text: "说明" });
		const help = containerEl.createDiv();
		help.createEl("p", {
			text: "清单保存在 vault 根目录 reading-depth.json：笔记路径 → 标题文本 → intensive（精读）/ skim（略读）。标题改名后条目自动失效并出现在上方列表；笔记文件改名/移动时路径键会自动跟随。",
		});

		this.renderDataSection();
	}

	private addSwatch(input: HTMLInputElement, getColor: () => string): void {
		const swatch = document.createElement("span");
		swatch.className = "rd-color-preview";
		const paint = (): void => {
			// getColor 可能返回损坏 data.json 里的非字符串——先守卫再 trim。
			const raw: unknown = getColor();
			const value = typeof raw === "string" ? raw.trim() : "";
			swatch.style.background = isSafeColorValue(value) && value.startsWith("#") ? value : "transparent";
		};
		paint();
		input.addEventListener("input", paint);
		input.insertAdjacentElement("afterend", swatch);
	}

	/** 渲染数据文件状态与失效条目列表（随 store 变化自动刷新）。 */
	private renderDataSection(): void {
		const store = this.plugin.store;
		if (this.dataStatusEl) {
			this.dataStatusEl.empty();
			if (store.loadError) {
				const err = this.dataStatusEl.createDiv({ cls: "rd-settings-error" });
				err.setText(
					`reading-depth.json 无法解析：${store.loadError}\n` +
						"插件不会写入该文件，以免覆盖原始内容。请手工修复后重新打开设置页。",
				);
			} else if (!store.existsOnDisk) {
				this.dataStatusEl.createEl("p", {
					text: "reading-depth.json 尚不存在——首次使用切换命令或迁移命令时会自动创建。",
				});
			} else {
				let files = 0;
				let entries = 0;
				for (const value of Object.values(store.data) as Record<string, unknown>[]) {
					files++;
					entries += Object.keys(value).length;
				}
				this.dataStatusEl.createEl("p", {
					text: `已加载：${files} 个文件、${entries} 条划分。`,
				});
			}
		}
		if (this.invalidListEl) {
			this.invalidListEl.empty();
			if (store.loadError) {
				this.invalidListEl.createEl("p", { text: "（数据文件损坏期间不判定失效条目）" });
				return;
			}
			const invalid = store.collectInvalidEntries();
			if (invalid.length === 0) {
				this.invalidListEl.createEl("p", { text: "没有失效条目。" });
				return;
			}
			for (const entry of invalid) {
				const row = this.invalidListEl.createDiv({ cls: "rd-invalid-entry" });
				const reason = entry.reason === "missing-file" ? "文件不存在" : "标题不存在";
				row.setText(`${entry.path} :: ${entry.key}（${entry.depth}，${reason}）`);
			}
		}
	}

	hide(): void {
		this.unsubscribe?.();
		this.unsubscribe = null;
	}
}
