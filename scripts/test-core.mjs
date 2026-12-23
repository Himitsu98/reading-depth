// reading-depth 纯逻辑测试：core/markdown-scan/migration 扫描路径。
// 契约来源：阅读深度插件需求-v2.md（空白规范化、#N 后缀、精读 18/略读 35、
// JSON 损坏不覆盖、重命名路径跟随、迁移行尾标签语义）。
// 无 Obsidian 运行时依赖：core 与 markdown-scan 是纯模块。
import esbuild from "esbuild";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;
const buildDir = mkdtempSync(join(tmpdir(), "reading-depth-test-"));

await esbuild.build({
	entryPoints: [join(ROOT, "src/core.ts")],
	bundle: true, format: "esm", platform: "node", target: "es2018",
	outfile: join(buildDir, "core.mjs"),
});
await esbuild.build({
	entryPoints: [join(ROOT, "src/markdown-scan.ts")],
	bundle: true, format: "esm", platform: "node", target: "es2018",
	outfile: join(buildDir, "markdown-scan.mjs"),
});

const core = await import(pathToFileURL(join(buildDir, "core.mjs")).href);
const scan = await import(pathToFileURL(join(buildDir, "markdown-scan.mjs")).href);

const {
	normalizeWhitespace, normalizeHeadingKey, stripInlineMarkdown, resolveEntryKey, entryKeyFor, parseDepthFile,
	serializeDepthData, applyEdits, remapPath, diffScanAgainstData,
} = core;
const { scanMarkdownHeadings, scanMigrationTags } = scan;

let failures = 0;
function check(name, cond, detail = "") {
	if (cond) console.log("  PASS", name);
	else { failures++; console.log("  FAIL", name, detail); }
}

// ── normalizeWhitespace（v2：匹配时规范化空白）──
check("连续空白压缩为单空格", normalizeWhitespace("a  b\t c") === "a b c");
check("首尾空白去除", normalizeWhitespace("  x  ") === "x");
// JS 的 \s 匹配 U+3000 全角空格——规范化将其一并压缩，这是实现契约。
check("全角空格按 \s 语义压缩为半角单空格", normalizeWhitespace("a　b") === "a b");

// ── stripInlineMarkdown（reviewer Blocker：跨模式键一致性）──
check("粗体剥除", stripInlineMarkdown("**A**") === "A");
check("斜体剥除", stripInlineMarkdown("*A*") === "A");
check("粗斜体嵌套剥除", stripInlineMarkdown("***A***") === "A");
check("下划线粗体剥除", stripInlineMarkdown("__A__") === "A");
check("行内代码剥除", stripInlineMarkdown("`x = 1`") === "x = 1");
check("链接保留文字", stripInlineMarkdown("[文字](http://x)") === "文字");
check("高亮剥除", stripInlineMarkdown("==H==") === "H");
check("删除线剥除", stripInlineMarkdown("~~S~~") === "S");
check("嵌套粗斜混合", stripInlineMarkdown("**A *B* C**") === "A B C");
check("普通文本不受影响", stripInlineMarkdown("2.1. 常见的蛋白质氨基酸") === "2.1. 常见的蛋白质氨基酸");
check("normalizeHeadingKey 合并管线", normalizeHeadingKey("  **A**  B ") === "A B");

// ── entryKeyFor / resolveEntryKey（v2：重复标题第 N 次用 #N 后缀）──
check("首次出现无后缀", entryKeyFor("foo", 1) === "foo");
check("第二次出现带 #2", entryKeyFor("foo", 2) === "foo#2");
check("键含多余空白时规范化", entryKeyFor("  foo  bar ", 1) === "foo bar");
check("无后缀键解析 occurrence 1", resolveEntryKey("foo", new Set(["foo"])).occurrence === 1);
check("#2 键解析 occurrence 2", (() => {
	const r = resolveEntryKey("foo#2", new Set(["foo"]));
	return r.text === "foo" && r.occurrence === 2;
})());
check("标题本身叫 foo#2 时字面优先（无重复 foo 共存）", (() => {
	const r = resolveEntryKey("foo#2", new Set(["foo#2"]));
	return r.text === "foo#2" && r.occurrence === 1;
})());
check("基数存在时 #N 永远按出现序号解析（防静默错绑）", (() => {
	// 文件里同时有 foo 和字面 foo#2：foo#2 键按出现序号绑到 foo 的第 2 次。
	const r = resolveEntryKey("foo#2", new Set(["foo", "foo#2"]));
	return r.text === "foo" && r.occurrence === 2;
})());
check("#1 后缀不作 occurrence 解析（语义上等同裸文本）", (() => {
	const r = resolveEntryKey("foo#1", new Set(["foo"]));
	return r.occurrence === 1;
})());

// ── parseDepthFile（v2：损坏不崩溃）──
check("合法文件解析", parseDepthFile('{"a.md":{"t":"intensive"}}').error === null);
check("语法错误落入 error 而不抛出", typeof parseDepthFile("{oops").error === "string");
check("根不是对象时报错", parseDepthFile('["x"]').error !== null);
check("文件值不是对象时报错", parseDepthFile('{"a.md":3}').error !== null);
check("非法深度值原样保留且记入 invalidDepthKeys", (() => {
	const p = parseDepthFile('{"a.md":{"x":"deep","y":"skim"}}');
	return p.error === null &&
		Object.keys(p.data["a.md"]).length === 2 &&
		p.data["a.md"]["x"] === "deep" &&
		p.invalidDepthKeys.length === 1;
})());
check("__proto__ 键不被对象原型吞掉", (() => {
	const p = parseDepthFile('{"a.md":{"__proto__":"skim","x":"intensive"}}');
	if (p.error) return false;
	// 序列化往返后键必须还在（普通对象赋值会被原型链吞掉）。
	const roundtrip = serializeDepthData(p.data);
	return roundtrip.includes("__proto__") && roundtrip.includes('"x"');
})());

// ── serialize/applyEdits（v2：读-改-写合并，不覆盖外部条目）──
check("序列化键排序且末尾换行", serializeDepthData({ "b.md": {}, "a.md": {} }).startsWith('{\n  "a.md"'));
check("applyEdits 保留未触及的外部条目", (() => {
	const base = { "a.md": { "外部新增": "intensive", "x": "skim" } };
	applyEdits(base, [{ path: "a.md", key: "x", depth: "intensive" }]);
	return base["a.md"]["外部新增"] === "intensive" && base["a.md"]["x"] === "intensive";
})());
check("applyEdits depth null 删除键", (() => {
	const base = { "a.md": { "x": "skim", "y": "skim" } };
	applyEdits(base, [{ path: "a.md", key: "x", depth: null }]);
	return !("x" in base["a.md"]) && base["a.md"]["y"] === "skim";
})());
check("applyEdits 清空文件后整键删除", (() => {
	const base = { "a.md": { "x": "skim" } };
	applyEdits(base, [{ path: "a.md", key: "x", depth: null }]);
	return !("a.md" in base);
})());

// ── remapPath（v2：笔记改名/移动路径键跟随）──
check("文件重命名精确命中", (() => {
	const out = remapPath({ "a.md": { x: "skim" } }, "a.md", "b.md");
	return !!out["b.md"] && !out["a.md"];
})());
check("文件夹重命名整棵子树平移", (() => {
	const out = remapPath({ "dir/a.md": { x: "skim" }, "dir/sub/b.md": { y: "intensive" } }, "dir", "dir2");
	return !!out["dir2/a.md"] && !!out["dir2/sub/b.md"];
})());
check("无命中返回原对象", remapPath({ "a.md": {} }, "zzz.md", "q.md")["a.md"] !== undefined);
check("rename 目标冲突时合并且移入优先", (() => {
	// z.md → a.md：a.md 原有的 external 键必须保留，同键冲突时 z.md 的优先。
	const out = remapPath(
		{ "a.md": { external: "skim", shared: "skim" }, "z.md": { old: "intensive", shared: "intensive" } },
		"z.md", "a.md",
	);
	const a = out["a.md"];
	return a && a.external === "skim" && a.old === "intensive" && a.shared === "intensive" && !out["z.md"];
})());

// ── scanMarkdownHeadings ──
check("基本 ATX 扫描", scanMarkdownHeadings("# A\n## B").length === 2);
check("无空格 #tag 不算标题", scanMarkdownHeadings("#tag\n# real").length === 1);
check("7 个 # 不算标题", scanMarkdownHeadings("####### x").length === 0);
check("4 空格缩进是代码不算标题", scanMarkdownHeadings("    # x").length === 0);
check("闭合序列被剥离", scanMarkdownHeadings("# Title ##")[0].rawText === "Title");
check("行尾无空格井号串不剥离", scanMarkdownHeadings("# C#sharp")[0].rawText === "C#sharp");
check("frontmatter 中的 # 行跳过", scanMarkdownHeadings("---\ntags: x\n# not heading\n---\n# real")[0].rawText === "real");
check("代码围栏中的 # 行跳过", scanMarkdownHeadings("```\n# not heading\n```\n# real").length === 1);
check("更长围栏闭合也识别", scanMarkdownHeadings("````\n# skip\n````\n# real").length === 1);
check("行内 markdown 标题扫描后文本已剥除", scanMarkdownHeadings("## **A**")[0].normalized === "A");
check("粗体重复标题 occurrence 按剥后文本编", (() => {
	const hs = scanMarkdownHeadings("## **A**\n## A");
	return hs[0].occurrence === 1 && hs[1].occurrence === 2;
})());
check("CRLF 内容标题正常扫描", scanMarkdownHeadings("# A\r\n## B\r")[1].rawText === "B");
check("重复标题 occurrence 递增", (() => {
	const hs = scanMarkdownHeadings("# x\n# x\n# x");
	return hs[1].occurrence === 2 && hs[2].occurrence === 3;
})());
check("空白差异的标题 occurrence 各自独立前相同", (() => {
	const hs = scanMarkdownHeadings("# a  b\n# a b");
	// 规范化后同文本 → 第二个是 occurrence 2
	return hs[0].occurrence === 1 && hs[1].occurrence === 2;
})());

// ── scanMigrationTags（v2：行尾 #精读/#略读）──
check("精读标签识别为 intensive", scanMigrationTags("## 2.1. 氨基酸 #精读", "a.md")[0].depth === "intensive");
check("略读标签识别为 skim", scanMigrationTags("## x #略读", "a.md")[0].depth === "skim");
check("去标签后的键文本正确", scanMigrationTags("## 2.1. 氨基酸 #精读", "a.md")[0].key === "2.1. 氨基酸");
check("标签与文本间空白≥1 即可", scanMigrationTags("## x  #精读", "a.md").length === 1);
check("行中部的标签不迁移", scanMigrationTags("## 含 #精读 的标题", "a.md").length === 0);
check("无空格井号标签不迁移", scanMigrationTags("## x#精读", "a.md").length === 0);
check("代码围栏内标签不迁移", scanMigrationTags("```\n## x #精读\n```", "a.md").length === 0);
check("删除标签后的整行正确", scanMigrationTags("## x #精读", "a.md")[0].lineWithoutTag === "## x");
check("重复标题迁移键带 #N 后缀", (() => {
	const hits = scanMigrationTags("## x #精读\n## x #略读", "a.md");
	return hits[0].key === "x" && hits[1].key === "x#2";
})());
check("扫描自带的 rawLine 保留原文", scanMigrationTags("## x #精读", "a.md")[0].rawLine === "## x #精读");

// ── 迁移计数契约：种子数据的 18/35 结构 ──
check("混合文件计数正确", (() => {
	const content = ["# a #精读", "# b #略读", "# c #精读", "# d"].join("\n");
	const hits = scanMigrationTags(content, "a.md");
	const i = hits.filter((h) => h.depth === "intensive").length;
	const s = hits.filter((h) => h.depth === "skim").length;
	return i === 2 && s === 1;
})());

// ── computeMigrationKeyRemaps（复验 Blocker：覆盖救援 + 跟随重映射）──
// writes 是 Map<迁移写入键, 行号>：既有键同名但指向别处时要救援。
const { computeMigrationKeyRemaps } = scan;
// 新签名：(preContent, finalContent, keys, writes)——post 用真实最终世界。
const PRE = "## x #精读\n## x";
const POST = "## x\n## x";
check("覆盖救援：既有 x 指向无标签行时救援为 x#2", (() => {
	const writes = new Map([["x", 0]]);
	const remaps = computeMigrationKeyRemaps(PRE, POST, ["x"], writes);
	return remaps.length === 1 && remaps[0].oldKey === "x" && remaps[0].newKey === "x#2" && remaps[0].rescue === true;
})(), JSON.stringify(computeMigrationKeyRemaps(PRE, POST, ["x"], new Map([["x", 0]]))));
check("位置不变的键不产出 remap", (() => {
	const writes = new Map([["x", 0]]);
	const remaps = computeMigrationKeyRemaps(PRE, POST, ["x#2"], writes);
	return remaps.length === 0;
})());
check("目标键与迁移写入冲突时让位不产出", (() => {
	const writes = new Map([["x", 0], ["x#2", 1]]);
	const remaps = computeMigrationKeyRemaps("## x #精读\n## x #略读\n## x", "## x\n## x\n## x", ["x#2"], writes);
	return remaps.every((r) => r.newKey !== "x" && r.newKey !== "x#2");
})());
check("失效键（无对应标题）保持不动", (() => {
	const remaps = computeMigrationKeyRemaps("## x #精读", "## x", ["zzz"], new Map([["x", 0]]));
	return remaps.length === 0;
})());
check("stale 场景：最终世界保留带标签行，救援按真实行表计算", (() => {
	// 行0 标签没删掉（stale）：最终世界行0=`x #精读`、行1=`x`。
	// 既有 x 指向行1，最终世界里行1 是 x 的第 1 次（行0文本不同）——新键是 x 而非 x#2。
	const writes = new Map([["x", 1]]);
	const remaps = computeMigrationKeyRemaps("## x #精读\n## x #略读", "## x #精读\n## x", ["x"], writes);
	return remaps.length === 0 || remaps[0].newKey === "x";
})(), JSON.stringify(computeMigrationKeyRemaps("## x #精读\n## x #略读", "## x #精读\n## x", ["x"], new Map([["x", 1]]))));

// ── applyEdits 两阶段应用（复验：重映射链不被交替删写破坏）──
check("重映射链 x#2→x#3、x#3→x#4 两阶段应用不互删", (() => {
	const data = { "a.md": { "x#2": "skim", "x#3": "intensive" } };
	applyEdits(data, [
		{ path: "a.md", key: "x#2", depth: null },
		{ path: "a.md", key: "x#3", depth: "skim" },
		{ path: "a.md", key: "x#3", depth: null },
		{ path: "a.md", key: "x#4", depth: "intensive" },
	]);
	// 先删后写：x#2 与 x#3 都删，再写 x#3:skim 与 x#4:intensive。
	return data["a.md"]["x#2"] === undefined
		&& data["a.md"]["x#3"] === "skim"
		&& data["a.md"]["x#4"] === "intensive";
})());

// ── 实体解码（reviewer：textContent 的 & 与源文本 &amp; 统一）──
check("normalizeHeadingKey 解码 &amp;", normalizeHeadingKey("A &amp; B") === "A & B");
check("normalizeHeadingKey 解码 &#39;", normalizeHeadingKey("it&#39;s") === "it's");

// ── 列表内围栏（复验 Blocker：列表项缩进围栏内代码不被迁移）──
check("列表项内缩进围栏中的 #精读 不迁移", (() => {
	const content = "- item\n    ```\n  # x #精读\n    ```\n# y #精读";
	const hits = scanMigrationTags(content, "a.md");
	// 围栏放宽到 7 空格缩进：`  # x #精读` 在围栏内不迁移；# y 正常。
	return hits.length === 1 && hits[0].cleanText === "y";
})(), JSON.stringify(scanMigrationTags("- item\n    ```\n  # x #精读\n    ```\n# y #精读", "a.md").length));
check("keyFromOccurrence 标记：字面 foo#2 不算出现序号", (() => {
	const hits = scanMigrationTags("## foo#2 #略读", "a.md");
	return hits.length === 1 && hits[0].key === "foo#2" && hits[0].keyFromOccurrence === false;
})());
check("keyFromOccurrence 标记：重复标题第 2 次算出现序号", (() => {
	const hits = scanMigrationTags("## foo\n## foo #略读", "a.md");
	return hits.length === 1 && hits[0].key === "foo#2" && hits[0].keyFromOccurrence === true;
})());


// ── 实体键不坍缩（终验项：decodeHtmlEntities 单遍语义）──
check("&amp;lt; 与 &lt; 源扫描不坍缩", normalizeHeadingKey("&amp;lt;") !== normalizeHeadingKey("&lt;"));
check("&lt; 解码为 <", normalizeHeadingKey("&lt;") === "<");
check("&amp;lt; 停在 &lt;（不连环解码）", normalizeHeadingKey("&amp;lt;") === "&lt;");

// ── diffScanAgainstData ──
check("扫描与清单一致时 matchesExisting", (() => {
	const diff = diffScanAgainstData(
		[{ path: "a.md", key: "x", depth: "intensive" }],
		'{"a.md":{"x":"intensive"}}',
	);
	return diff.matchesExisting && diff.missingOrMismatched.length === 0;
})());
check("清单缺失条目进入 missingOrMismatched", (() => {
	const diff = diffScanAgainstData(
		[{ path: "a.md", key: "x", depth: "intensive" }],
		"{}",
	);
	return !diff.matchesExisting && diff.missingOrMismatched.length === 1;
})());
check("清单多出的条目进入 extraInJson", (() => {
	const diff = diffScanAgainstData([], '{"a.md":{"y":"skim"}}');
	return diff.extraInJson.length === 1;
})());
check("损坏 JSON 时 parseError 非空且不崩溃", (() => {
	const diff = diffScanAgainstData([], "{broken");
	return typeof diff.parseError === "string";
})());
check("深度不一致算 mismatch", (() => {
	const diff = diffScanAgainstData(
		[{ path: "a.md", key: "x", depth: "intensive" }],
		'{"a.md":{"x":"skim"}}',
	);
	return diff.missingOrMismatched.length === 1 && diff.missingOrMismatched[0].existing === "skim";
})());

// ── 种子契约（验收清单：迁移扫描应与种子完全一致，精读 18 / 略读 35）──
// 种子内容逐字嵌入作金标；若 vault 中的笔记可读，另做集成核对。
const SEED = {
	"1.1. 蛋白质的水解": "skim", "1.2. α- 氨基酸的一般结构": "intensive",
	"2.1. 常见的蛋白质氨基酸": "intensive", "2.1.1. 非极性脂肪族 R 基氨基酸": "intensive",
	"2.1.2. 芳香族 R 基氨基酸": "intensive", "2.1.3. 极性、不带电荷的 R 基氨基酸": "intensive",
	"2.1.4. 带正电荷的（碱性）R 基氨基酸": "intensive", "2.1.5. 带负电荷的（酸性）R 基氨基酸": "intensive",
	"2.2. 不常见的蛋白质氨基酸": "skim", "2.3. 非蛋白质氨基酸": "skim",
	"3. 氨基酸的酸碱性质": "intensive", "3.1. 氨基酸的解离": "intensive", "3.2. 氨基酸的等电点": "intensive",
	"4. 氨基酸的化学反应": "skim", "4.1. α- 羧基参加的反应": "skim", "4.2. α- 氨基参加的反应": "skim",
	"4.3. α- 羧基和 α- 氨基共同参加的反应": "skim", "4.3.1. 成肽反应": "intensive", "4.3.2. 与茚三酮反应": "skim",
	"4.4. 侧链官能团参加的反应": "skim", "5. 氨基酸的旋光性和光谱性质": "skim",
	"5.1. 氨基酸的旋光性和立体化学": "skim", "5.2. 氨基酸的光谱性质": "skim",
	"6. 氨基酸混合物的分析和分离": "skim", "6.1. 分配层析": "skim", "6.1.1. 分配层析的基本原理": "skim",
	"6.1.2. 分配层析的主要种类": "skim", "6.2. 离子交换层析": "skim",
	"7.1. 肽和肽键的结构": "intensive", "7.2. 肽的物理和化学性质": "skim", "7.3. 天然存在的活性肽": "skim",
	"8.1. 蛋白质的化学组成和分类": "skim", "8.2. 蛋白质分子的形状和大小": "skim", "8.3. 蛋白质分子结构的组织层次": "intensive",
	"9.1. 蛋白质的氨基酸 [残基] 序列决定蛋白质的功能": "intensive", "9.2. 蛋白质一级结构的举例": "skim",
	"9.3. 蛋白质序列数据库": "skim", "9.4. 蛋白质化学测序的策略": "skim",
	"10.1. 末端残基分析": "skim", "10.2. 二硫键的断裂": "intensive", "10.3. 氨基酸组成的分析": "skim",
	"10.4. 多肽链的部分裂解": "skim", "10.5. 肽段氨基酸序列的测定": "skim", "10.5.1. Edman 化学降解法": "skim",
	"10.5.2. 质谱法": "skim", "10.5.3. 根据基因的核苷酸序列推定多肽的氨基酸序列": "skim",
	"10.6. 肽段在原多肽链中的次序的确定（氨基酸全序列的重建）": "skim", "10.7. 二硫键位置的确定": "intensive",
	"11.1. 序列的同源性、同源蛋白质和蛋白质家族": "intensive", "11.2. 同源蛋白质氨基酸序列的物种差异": "skim",
	"11.3. 同源蛋白质具有共同的进化起源": "skim", "12. 肽和蛋白质的化学合成：固相肽合成": "skim",
	"13. 提要": "intensive",
};

check("种子金标本身计数为 18/35", (() => {
	const vals = Object.values(SEED);
	return vals.filter((v) => v === "intensive").length === 18 &&
		vals.filter((v) => v === "skim").length === 35;
})());

check("种子键全部是无后缀形式且能被解析回 occurrence 1", (() => {
	const norms = new Set(Object.keys(SEED));
	return Object.keys(SEED).every((k) => {
		const r = resolveEntryKey(k, norms);
		return r.text === k && r.occurrence === 1;
	});
})());

// 集成核对：真实笔记还在用 #精读/#略读 标签时，扫描结果应与种子完全一致。
const NOTE = "/Users/yiming/Files/Vault/03 领域/生命科学/生物化学/第二章 氨基酸、肽和蛋白质.md";
const NOTE_PATH_KEY = "03 领域/生命科学/生物化学/第二章 氨基酸、肽和蛋白质.md";
const { existsSync, readFileSync } = await import("node:fs");
if (existsSync(NOTE)) {
	const content = readFileSync(NOTE, "utf8");
	const hits = scanMigrationTags(content, NOTE_PATH_KEY);
	const intensive = hits.filter((h) => h.depth === "intensive").length;
	const skim = hits.filter((h) => h.depth === "skim").length;
	if (hits.length === 0) {
		console.log("  SKIP 笔记中已无迁移标签（可能已完成迁移），集成核对跳过");
	} else {
		check("真实笔记扫描计数为 18/35", intensive === 18 && skim === 35,
			`实际 intensive=${intensive} skim=${skim}`);
		check("真实笔记扫描键与种子逐条一致", (() => {
			if (hits.length !== Object.keys(SEED).length) return false;
			return hits.every((h) => SEED[h.key] === h.depth);
		})(), (() => {
			const bad = hits.filter((h) => SEED[h.key] !== h.depth).slice(0, 3);
			return JSON.stringify(bad.map((b) => [b.key, b.depth]));
		})());
		check("种子条目全部被扫描覆盖", (() => {
			const hitKeys = new Set(hits.map((h) => h.key));
			return Object.keys(SEED).every((k) => hitKeys.has(k));
		})());
	}
} else {
	console.log("  SKIP 真实笔记不可读，集成核对跳过（单元契约仍全部生效）");
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
