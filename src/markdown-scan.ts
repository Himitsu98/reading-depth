/**
 * Markdown 标题扫描：ATX 标题识别（跳过 frontmatter 与代码围栏）、
 * 闭合 # 序列剥离、出现次序编号、行尾 #精读/#略读 标签提取。纯逻辑，可单测。
 */
import type { Depth } from "./core";
import { entryKeyFor, normalizeHeadingKey, resolveEntryKey } from "./core";

export interface ScannedHeading {
	/** 0-based 行号。 */
	line: number;
	level: number;
	/** 去掉 # 号与闭合序列后的标题原文（已 trim）。 */
	rawText: string;
	normalized: string;
	/** 同一规范化文本在文件内第几次出现（1 起），按文件顺序编号。 */
	occurrence: number;
	rawLine: string;
}

const ATX = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*$/;
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const FENCE_CLOSE = /^ {0,3}(`+|~+)[ \t]*$/;
const FM_DELIM = /^(---|\.\.\.)\s*$/;
const FM_OPEN = /^---\s*$/;

/** 剥离 ATX 闭合序列：行尾空白 + 纯 # 串（# 前必须有空白）。 */
export function stripClosingSequence(text: string): string {
	const m = /^(.*?)[ \t]+#+[ \t]*$/.exec(text);
	if (!m) return text;
	return m[1].replace(/[ \t]+$/, "");
}

export interface RawAtxHeading {
	/** 调用方给的行号原样透传（字符串扫描为 0-based，CM 为 1-based）。 */
	line: number;
	level: number;
	rawText: string;
	normalized: string;
	rawLine: string;
}

/**
 * 逐行扫描 ATX 标题的唯一实现，供字符串内容与 CodeMirror Text 共用。
 * 跳过文件开头的 YAML frontmatter 与 fenced code block 内部；
 * Setext 标题（=== / --- 下划线式）不处理——教材笔记用 ATX。
 * lineNumberOf：把行序号（0 起）映射为调用方的行号体系。
 */
export function scanAtxLines(
	lineCount: number,
	lineText: (index: number) => string,
): RawAtxHeading[] {
	const headings: RawAtxHeading[] = [];
	let inFrontmatter = false;
	let frontmatterDone = false;
	let fenceChar = "";
	let fenceLen = 0;

	for (let i = 0; i < lineCount; i++) {
		// 去掉行尾 \r：vault/编辑器层通常已换行规范化，防御手工构造的 CRLF 内容。
		const line = lineText(i).replace(/\r+$/, "");
		if (!frontmatterDone) {
			if (i === 0 && FM_OPEN.test(line)) {
				inFrontmatter = true;
				continue;
			}
			if (inFrontmatter) {
				if (FM_DELIM.test(line)) {
					inFrontmatter = false;
					frontmatterDone = true;
				}
				continue;
			}
			frontmatterDone = true;
		}
		if (fenceLen > 0) {
			// 围栏内：只认同字符、长度不缩水的闭合围栏。
			const closeRun = FENCE_CLOSE.exec(line);
			if (closeRun && closeRun[1][0] === fenceChar && closeRun[1].length >= fenceLen) {
				fenceLen = 0;
				fenceChar = "";
			}
			continue;
		}
		const fence = FENCE_OPEN.exec(line);
		if (fence) {
			fenceChar = fence[1][0];
			fenceLen = fence[1].length;
			continue;
		}
		const m = ATX.exec(line);
		if (!m) continue;
		const rawText = stripClosingSequence(m[2]).trim();
		headings.push({
			line: i,
			level: m[1].length,
			rawText,
			normalized: normalizeHeadingKey(rawText),
			rawLine: line,
		});
	}
	return headings;
}

/** 扫描字符串内容的 ATX 标题（0-based 行号），并计算 occurrence。 */
export function scanMarkdownHeadings(content: string): ScannedHeading[] {
	const lines = content.split("\n");
	const raw = scanAtxLines(lines.length, (i) => lines[i]);
	return assignOccurrences(raw.map((h) => ({ ...h, key: h.normalized }))).map(
		({ key: _key, ...rest }) => rest,
	);
}

/** 按 key 字段在文件顺序下编号 occurrence（1 起）。输入须已按行号升序。 */
function assignOccurrences<T extends { key: string }>(
	items: T[],
): (T & { occurrence: number })[] {
	const counts = new Map<string, number>();
	return items.map((item) => {
		const n = (counts.get(item.key) ?? 0) + 1;
		counts.set(item.key, n);
		return { ...item, occurrence: n };
	});
}

export interface MigrationTagHit {
	path: string;
	line: number;
	level: number;
	depth: Depth;
	/** 去掉行尾标签后的标题文本（trim 后、规范化前）。 */
	cleanText: string;
	cleanNormalized: string;
	occurrence: number;
	/** 存储键（重复标题带 #N 后缀）。 */
	key: string;
	/** 扫描时的原文整行（含标签），用于改写前一致性校验。 */
	rawLine: string;
	/** 删除行尾标签后的整行内容。 */
	lineWithoutTag: string;
}

const TRAILING_TAG = /^( {0,3}#{1,6}[ \t]+.+?)[ \t]+#(精读|略读)[ \t]*$/;

export interface CleanHeadingRow {
	heading: ScannedHeading;
	/** 行尾标签匹配（无标签标题为 null）。 */
	tagMatch: RegExpExecArray | null;
	cleanText: string;
	cleanNormalized: string;
	/** 「删除标签后」文本世界中的出现次数。 */
	occurrence: number;
}

/**
 * 扫描全部标题的「删除标签后」形态：无标签标题原样、带标签标题去标签，
 * occurrence 按迁移完成后的世界编号——迁移键、键重映射都以此为准。
 */
export function scanCleanHeadings(content: string): CleanHeadingRow[] {
	const headings = scanMarkdownHeadings(content);
	const rows = headings.map((heading) => {
		const tagMatch = TRAILING_TAG.exec(heading.rawLine);
		const cleanText = tagMatch
			? stripClosingSequence(
					tagMatch[1].replace(/^ {0,3}#{1,6}[ \t]+/, ""),
				).trim()
			: heading.rawText;
		return {
			heading,
			tagMatch,
			cleanText,
			cleanNormalized: normalizeHeadingKey(cleanText),
		};
	});
	return assignOccurrences(
		rows.map((row) => ({ ...row, key: row.cleanNormalized })),
	).map(({ key: _key, occurrence, ...rest }) => ({ ...rest, occurrence }));
}

/**
 * 扫描一篇笔记中行尾带 #精读/#略读 标签的 ATX 标题。
 * occurrence 按「删除标签后」的标题文本编号——与迁移完成后的渲染计数一致。
 */
export function scanMigrationTags(content: string, path: string): MigrationTagHit[] {
	const hits: MigrationTagHit[] = [];
	for (const row of scanCleanHeadings(content)) {
		if (!row.tagMatch) continue;
		const depth: Depth = row.tagMatch[2] === "精读" ? "intensive" : "skim";
		hits.push({
			path,
			line: row.heading.line,
			level: row.heading.level,
			depth,
			cleanText: row.cleanText,
			cleanNormalized: row.cleanNormalized,
			occurrence: row.occurrence,
			key: entryKeyFor(row.cleanNormalized, row.occurrence),
			rawLine: row.heading.rawLine,
			lineWithoutTag: row.heading.rawLine.replace(/[ \t]+#(?:精读|略读)[ \t]*$/, ""),
		});
	}
	return hits;
}

/**
 * 既有清单键在迁移后的重映射（reviewer Blocker：迁移覆盖/错位既有手工划分）。
 * 输入：文件内容（迁移前）、该文件在清单中已有的键。
 * 逻辑：按「迁移前世界」（带标签文本）解析既有键指向哪一行标题，
 * 再查该行在「迁移后世界」的出现序号，产出 旧键→新键 映射；
 * 与迁移写入键冲突的既有键让位（迁移以标签为准），无对应标题的键不动（失效条目）。
 */
export function computeMigrationKeyRemaps(
	content: string,
	existingKeys: readonly string[],
	migrationWriteKeys: ReadonlySet<string>,
): Array<{ oldKey: string; newKey: string }> {
	const pre = scanMarkdownHeadings(content);
	const preNorms = new Set(pre.map((h) => h.normalized));
	const post = scanCleanHeadings(content);
	const remaps: Array<{ oldKey: string; newKey: string }> = [];
	for (const oldKey of existingKeys) {
		if (migrationWriteKeys.has(oldKey)) continue; // 迁移写入键以标签为准，不重映射
		const { text, occurrence } = resolveEntryKey(oldKey, preNorms);
		// 在迁移前世界中定位该键指向的标题行。
		let seen = 0;
		let targetLine = -1;
		for (const h of pre) {
			if (h.normalized === text) {
				seen++;
				if (seen === occurrence) {
					targetLine = h.line;
					break;
				}
			}
		}
		if (targetLine < 0) continue; // 已然失效的键不动
		const postRow = post.find((row) => row.heading.line === targetLine);
		if (!postRow) continue;
		const newKey = entryKeyFor(postRow.cleanNormalized, postRow.occurrence);
		if (newKey !== oldKey) remaps.push({ oldKey, newKey });
	}
	return remaps;
}
