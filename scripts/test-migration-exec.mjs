// 迁移执行层（removeTagsWithBackup / scanVaultForMigration）的 mock 测试。
// 契约来源：reviewer 复现的 Blocker 清单——
//  ①改写失败的条目不得记入 removedKeys/appliedHits；
//  ②备份与改写必须读同一份内容（备份是被改前的真身）；
//  ③dry-run 后文件被编辑时条目跳过且不删标签；
//  ④备份目录永不进入扫描结果（二次迁移不改写旧备份）。
// mock 只模拟 vault/adapter 的最小表面，不涉及 Obsidian 运行时。
import esbuild from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;
const buildDir = mkdtempSync(join(tmpdir(), "rd-migration-test-"));
writeFileSync(join(buildDir, "obsidian-stub.mjs"), `
export class App {}
export class TFile {}
`);

await esbuild.build({
	entryPoints: [join(ROOT, "src/migration.ts")],
	bundle: true, format: "esm", platform: "node", target: "es2018",
	external: ["obsidian"],
	alias: { obsidian: join(buildDir, "obsidian-stub.mjs") },
	outfile: join(buildDir, "migration.mjs"),
});

const { removeTagsWithBackup, scanVaultForMigration, scanMigrationTags } = await import(
	pathToFileURL(join(buildDir, "migration.mjs")).href
);

let failures = 0;
function check(name, cond, detail = "") {
	if (cond) console.log("  PASS", name);
	else { failures++; console.log("  FAIL", name, detail); }
}

/** 构造内存 vault：files = { path: content }；failModifyOn 集合内路径的 modify 抛错。 */
function makeVault(files, { failModifyOn = new Set(), mutateBeforeModify = null } = {}) {
	const written = new Map(files);
	const backups = [];
	const adapter = {
		exists: async (p) => written.has(p) || p.split("/").some((_, i, arr) =>
			[...written.keys()].some((k) => k.startsWith(arr.slice(0, i + 1).join("/") + "/")),
		),
		read: async (p) => {
			if (!written.has(p)) throw new Error("not found: " + p);
			return written.get(p);
		},
		write: async (p, data) => { written.set(p, data); backups.push(p); },
		mkdir: async () => {},
	};
	const fileObjs = new Map();
	for (const p of files.keys()) fileObjs.set(p, { path: p });
	const vault = {
		adapter,
		getAbstractFileByPath: (p) => fileObjs.get(p) ?? null,
		getMarkdownFiles: () => [...fileObjs.values()].filter((f) => f.path.endsWith(".md")),
		read: async (file) => {
			if (!written.has(file.path)) throw new Error("not found: " + file.path);
			return written.get(file.path);
		},
		modify: async (file, content) => {
			if (mutateBeforeModify) mutateBeforeModify();
			if (failModifyOn.has(file.path)) throw new Error("simulated modify failure");
			written.set(file.path, content);
		},
	};
	return { app: { vault }, written, backups };
}

const ONE_TAG = "## x #精读\n正文\n";

// ── ① 改写失败不记账 ──
{
	const { app, written } = makeVault(
		new Map([["a.md", ONE_TAG]]),
		{ failModifyOn: new Set(["a.md"]) },
	);
	const scan = await scanVaultForMigration(app);
	const result = await removeTagsWithBackup(app, scan.hits);
	check("改写失败时 removedTags 为 0", result.removedTags === 0, `got ${result.removedTags}`);
	check("改写失败时 appliedHits 为空", result.appliedHits.length === 0);
	check("改写失败时 removedKeys 为空", result.removedKeys.size === 0);
	check("改写失败保留原文", written.get("a.md") === ONE_TAG);
	check("改写失败有错误记录", result.errors.length > 0);
}

// ── ② 备份内容是改写前真身（单次读取）──
{
	const { app, written } = makeVault(new Map([["a.md", ONE_TAG]]));
	const scan = await scanVaultForMigration(app);
	const result = await removeTagsWithBackup(app, scan.hits);
	check("备份文件被创建", result.backedUpFiles === 1);
	const backupPath = [...written.keys()].find((k) => k.startsWith("reading-depth-backup/"));
	check("备份路径在 reading-depth-backup 下", !!backupPath, JSON.stringify([...written.keys()]));
	check("备份内容与改写前一致", backupPath ? written.get(backupPath) === ONE_TAG : false);
	check("改写后标签已删除", written.get("a.md") === "## x\n正文\n");
	check("成功时 appliedHits 含键 x", result.appliedHits.some((h) => h.key === "x" && h.depth === "intensive"));
}

// ── ③ dry-run 后文件被编辑 → 跳过且不删标签 ──
{
	const files = new Map([["a.md", ONE_TAG]]);
	const { app, written } = makeVault(files);
	const scan = await scanVaultForMigration(app);
	// 扫描后、执行前编辑文件：标题行改名。
	written.set("a.md", "## renamed #精读\n正文\n");
	const result = await removeTagsWithBackup(app, scan.hits);
	check("过期命中被跳过", result.staleSkipped === 1, `got ${result.staleSkipped}`);
	check("过期命中不删标签", written.get("a.md") === "## renamed #精读\n正文\n");
	check("过期命中不进 appliedHits", result.appliedHits.length === 0);
}

// ── ④ 备份目录不进入扫描 ──
{
	const files = new Map([
		["a.md", ONE_TAG],
		["reading-depth-backup/20261223-120000/a.md", ONE_TAG],
	]);
	const { app } = makeVault(files);
	const scan = await scanVaultForMigration(app);
	check("扫描只命中非备份文件", scan.hits.length === 1 && scan.hits[0].path === "a.md",
		JSON.stringify(scan.hits.map((h) => h.path)));
	check("fileCount 不含备份", scan.fileCount === 1);
}

// ── 附加：多文件部分失败互不影响 ──
{
	const files = new Map([
		["ok.md", "## a #略读\n"],
		["bad.md", "## b #精读\n"],
	]);
	const { app, written } = makeVault(files, { failModifyOn: new Set(["bad.md"]) });
	const scan = await scanVaultForMigration(app);
	const result = await removeTagsWithBackup(app, scan.hits);
	check("成功文件的标签已删", written.get("ok.md") === "## a\n");
	check("失败文件保持原样", written.get("bad.md") === "## b #精读\n");
	check("appliedHits 只含成功文件", result.appliedHits.length === 1 && result.appliedHits[0].path === "ok.md");
}


// CRLF 文件：行比对按去 \r 口径，写回保留原换行风格（不自作主张改格式）。
{
	const crlfContent = "## a #精读\r\nbody\r\n";
	const files = new Map([["crlf.md", crlfContent]]);
	const { app, written } = makeVault(files);
	const hit = scanMigrationTags(crlfContent, "crlf.md")[0];
	const r = await removeTagsWithBackup(app, [hit]);
	check("CRLF 文件标签正常删除", r.removedTags === 1);
	const after = written.get("crlf.md");
	check("CRLF 文件换行风格保留", typeof after === "string" && after.includes("\r") && !after.includes("#精读"), String(after).replace(/\r/g, "<CR>"));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
