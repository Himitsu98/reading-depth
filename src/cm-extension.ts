/**
 * Live Preview（编辑模式）上色：CodeMirror 6 ViewPlugin，按 ATX 标题行
 * 的行级 decoration 上色。全文档扫描一次以正确处理 frontmatter/代码围栏
 * 与重复标题的出现次序；扫描逻辑与 markdown-scan.ts 同源但不依赖文件 IO。
 */
import type { Extension } from "@codemirror/state";
import { RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import type { DecorationSet, PluginValue, ViewUpdate } from "@codemirror/view";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";
import type { Depth } from "./core";
import { scanAtxLines } from "./markdown-scan";

/** 数据快照版本：写入/外部修改后递增，驱动装饰重建。 */
export const rdDataVersionEffect = StateEffect.define<number>();

/** 文件路径解析缓存失效信号：切换笔记/重命名后触发重新解析当前文件。 */
export const rdInvalidatePathEffect = StateEffect.define<null>();

export type LookupDepthFn = (path: string, normalizedText: string, occurrence: number) => Depth | null;
export type PathForViewFn = (view: EditorView) => string | null;

interface ScanConfig {
	lookupDepth: LookupDepthFn;
	pathForView: PathForViewFn;
}

const versionField = StateField.define<number>({
	create: () => 0,
	update(value, tr) {
		for (const effect of tr.effects) {
			if (effect.is(rdDataVersionEffect)) return effect.value;
		}
		return value;
	},
});

const invalidateField = StateField.define<number>({
	create: () => 0,
	update(value, tr) {
		for (const effect of tr.effects) {
			if (effect.is(rdInvalidatePathEffect)) return value + 1;
		}
		return value;
	},
});

// 精读按标题级别发类（rd-intensive rd-hN）：用户裁决精读遵循主题各级
// 标题颜色（--hN-accent-color 彩虹级色），编辑模式行装饰必须带级别。
const intensiveLines = new Map<number, ReturnType<typeof Decoration.line>>();
function intensiveLineFor(level: number): ReturnType<typeof Decoration.line> {
	let deco = intensiveLines.get(level);
	if (!deco) {
		deco = Decoration.line({ class: `rd-intensive rd-h${level}` });
		intensiveLines.set(level, deco);
	}
	return deco;
}
const skimLine = Decoration.line({ class: "rd-skim" });

/**
 * 用共享的 scanAtxLines 扫描 CM Text 并产出标题行装饰。
 * occurrence 必须按全文计数，因此扫描范围是整个文档而非可视区；
 * 标题行只有装饰输出的行数是标题量级，大文档成本可接受。
 */
function buildDecorations(view: EditorView, config: ScanConfig): DecorationSet {
	const doc = view.state.doc;
	const path = config.pathForView(view);
	const builder = new RangeSetBuilder<Decoration>();
	if (!path) return builder.finish();

	const headings = scanAtxLines(doc.lines, (i) => doc.line(i + 1).text);
	const counts = new Map<string, number>();
	for (const heading of headings) {
		const occurrence = (counts.get(heading.normalized) ?? 0) + 1;
		counts.set(heading.normalized, occurrence);
		const depth = config.lookupDepth(path, heading.normalized, occurrence);
		if (depth !== "intensive" && depth !== "skim") continue;
		// CM 行号 1-based，扫描索引 0-based。
		const line = doc.line(heading.line + 1);
		builder.add(
			line.from,
			line.from,
			depth === "intensive" ? intensiveLineFor(heading.level) : skimLine,
		);
	}
	return builder.finish();
}

export function readingDepthExtension(config: ScanConfig): Extension {
	const plugin = ViewPlugin.fromClass(
		class implements PluginValue {
			decorations: DecorationSet;
			private builtVersion = -1;
			private builtInvalidation = -1;

			constructor(view: EditorView) {
				this.decorations = this.rebuild(view);
			}

			update(update: ViewUpdate): void {
				const version = update.state.field(versionField);
				const invalidation = update.state.field(invalidateField);
				if (
					update.docChanged ||
					version !== this.builtVersion ||
					invalidation !== this.builtInvalidation
				) {
					this.decorations = this.rebuild(update.view);
				}
			}

			private rebuild(view: EditorView): DecorationSet {
				this.builtVersion = view.state.field(versionField);
				this.builtInvalidation = view.state.field(invalidateField);
				return buildDecorations(view, config);
			}
		},
		{ decorations: (v) => v.decorations },
	);
	return [versionField, invalidateField, plugin];
}
