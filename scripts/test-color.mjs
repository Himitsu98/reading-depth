import esbuild from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "rd-color-"));
writeFileSync(join(dir, "obsidian-stub.mjs"), `
export class App {}
export class Plugin {}
export class Setting {}
export class Modal {}
export class Notice {}
export class PluginSettingTab {}
export const TFile = class {};
`);
writeFileSync(join(dir, "dom-stub.mjs"), "");
await esbuild.build({
	entryPoints: [join(ROOT, "src/settings.ts")],
	bundle: true, format: "esm", platform: "node",
	external: ["obsidian"],
	alias: { obsidian: join(dir, "obsidian-stub.mjs") },
	outfile: join(dir, "settings.mjs"),
});
const { isSafeColorValue, migrateColorSettings, THEME_SENTINEL, DEFAULT_SETTINGS } = await import(pathToFileURL(join(dir, "settings.mjs")).href);
let failures = 0;
const check = (name, cond) => { if (!cond) { failures++; console.log("FAIL", name); } else console.log("PASS", name); };
check("hex 接受", isSafeColorValue("#c04000"));
check("rgb 三分量接受", isSafeColorValue("rgb(1, 2, 3)"));
check("rgb(1) 单分量拒绝", !isSafeColorValue("rgb(1)"));
check("rgb((1) 不平衡拒绝", !isSafeColorValue("rgb((1)"));
check("var() 接受", isSafeColorValue("var(--text-faint)"));
check("var 不平衡拒绝", !isSafeColorValue("var(--x, ()"));
check("banana 拒绝", !isSafeColorValue("banana"));
check("red 关键字接受", isSafeColorValue("red"));
check("not-a-color 拒绝", !isSafeColorValue("not-a-color"));
check("注释符拒绝", !isSafeColorValue("red;/*"));
check("非字符串拒绝", !isSafeColorValue(null));

// ── 主题跟随哨兵与旧值迁移（用户裁决 2026-12-23）──
check("默认设置全部是主题哨兵", Object.values(DEFAULT_SETTINGS).every((v) => v === THEME_SENTINEL));
check("旧固定红迁移为哨兵", (() => {
	const s = { intensiveLight: "#c92a2a", intensiveDark: "#ff8787", skimLight: "var(--text-faint)", skimDark: "var(--text-faint)" };
	const changed = migrateColorSettings(s);
	return changed && Object.values(s).every((v) => v === THEME_SENTINEL);
})());
check("用户自定义色保留不被迁移", (() => {
	const s = { intensiveLight: "#123456", intensiveDark: "#abcdef", skimLight: "var(--text-muted)", skimDark: "theme" };
	const changed = migrateColorSettings(s);
	return !changed && s.intensiveLight === "#123456" && s.intensiveDark === "#abcdef" && s.skimLight === "var(--text-muted)";
})());

console.log(failures === 0 ? "ALL PASS" : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
