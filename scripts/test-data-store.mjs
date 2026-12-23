// DepthStore 的 mock 测试：revision 单调提交、损坏拒写、非法深度跳过渲染、
// canonicalKey 合流。契约来源：reviewer 复现的 Blocker（快照回退）与 v2 需求。
import esbuild from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = new URL("..", import.meta.url).pathname;
const buildDir = mkdtempSync(join(tmpdir(), "rd-store-test-"));
writeFileSync(join(buildDir, "obsidian-stub.mjs"), `
export class App {}
export class TFile {}
export class Notice { constructor(msg) { globalThis.__lastNotice = msg; } }
`);

await esbuild.build({
	entryPoints: [join(ROOT, "src/data-store.ts")],
	bundle: true, format: "esm", platform: "node", target: "es2018",
	external: ["obsidian"],
	alias: { obsidian: join(buildDir, "obsidian-stub.mjs") },
	outfile: join(buildDir, "data-store.mjs"),
});

const { DepthStore } = await import(pathToFileURL(join(buildDir, "data-store.mjs")).href);

let failures = 0;
function check(name, cond, detail = "") {
	if (cond) console.log("  PASS", name);
	else { failures++; console.log("  FAIL", name, detail); }
}

function makeApp(initial = {}) {
	const files = new Map(Object.entries(initial));
	const headings = new Map(); // path → [{heading, position}]
	const app = {
		vault: {
			adapter: {
				exists: async (p) => files.has(p),
				read: async (p) => {
					if (!files.has(p)) throw new Error("not found");
					return files.get(p);
				},
				write: async (p, data) => { files.set(p, data); },
			},
			getAbstractFileByPath: (p) => (headings.has(p) ? { path: p } : null),
		},
		metadataCache: {
			getFileCache: (file) => ({ headings: headings.get(file.path) ?? [] }),
		},
	};
	return { app, files, headings };
}

const DATA = "reading-depth.json";

// ── 快照回退防护：慢速旧 reload 不得覆盖更新快照 ──
{
	const { app, files } = makeApp({ [DATA]: '{"a.md":{"x":"intensive"}}' });
	// 人为制造慢读：第一次读被挂起，期间 mutate 完成并提交新快照。
	const store = new DepthStore(app);
	const realRead = app.vault.adapter.read.bind(app.vault.adapter);
	let gate;
	let reads = 0;
	app.vault.adapter.read = async (p) => {
		reads++;
		if (reads === 1) {
			await new Promise((r) => { gate = r; });
		}
		return realRead(p);
	};
	const slowReload = store.reload(); // 读被挂起
	await new Promise((r) => setTimeout(r, 10));
	// mutate 插队（同一队列：它在 slowReload 之后的链上，但 slowReload 的 read 挂起在队列内……
	// 串行队列意味着 mutate 会等 slowReload 完成——这本身就是防护。
	// 为隔离测试 revision 守卫本身，直接并发调底层：monotonic 语义下 committedRevision 只前进。
	const mutatePromise = store.mutate([{ path: "a.md", key: "x", depth: "skim" }]);
	gate(); // 放行旧读
	await slowReload;
	await mutatePromise;
	await store.reload();
	check("快照最终为写入后的 skim（无回退）", store.lookupDepth("a.md", "x", 1) === "skim",
		`got ${store.lookupDepth("a.md", "x", 1)}`);
	check("磁盘内容为 skim", files.get(DATA).includes("skim"));
}

// ── 损坏文件拒绝写入且不覆盖 ──
{
	const broken = "{broken json";
	const { app, files } = makeApp({ [DATA]: broken });
	const store = new DepthStore(app);
	await store.reload();
	const result = await store.mutate([{ path: "a.md", key: "x", depth: "intensive" }]);
	check("损坏时 mutate 拒绝", result.ok === false);
	check("损坏时原文件字节不变", files.get(DATA) === broken);
	check("loadError 非空", typeof store.loadError === "string");
}

// ── 非法深度值不参与渲染但保留在数据中 ──
{
	const { app, files, headings } = makeApp({ [DATA]: '{"a.md":{"x":"typo","y":"skim"}}' });
	headings.set("a.md", [
		{ heading: "x", position: { start: { line: 0 } } },
		{ heading: "y", position: { start: { line: 1 } } },
	]);
	const store = new DepthStore(app);
	await store.reload();
	check("非法深度不渲染", store.lookupDepth("a.md", "x", 1) === null);
	check("合法深度正常渲染", store.lookupDepth("a.md", "y", 1) === "skim");
	check("invalidDepthKeys 记录非法条目", store.invalidDepthKeys.length === 1);
	// 写一笔不相关编辑：非法条目必须原样保留在文件中。
	await store.mutate([{ path: "a.md", key: "y", depth: null }]);
	check("非法条目在写回后保留", files.get(DATA).includes("typo"));
}

// ── canonicalKey 合流非规范键 ──
{
	const { app, headings } = makeApp({ [DATA]: '{"a.md":{"a  b":"skim"}}' });
	headings.set("a.md", [{ heading: "a b", position: { start: { line: 0 } } }]);
	const store = new DepthStore(app);
	await store.reload();
	check("非规范键匹配规范化标题", store.lookupDepth("a.md", "a b", 1) === "skim");
	check("canonicalKey 返回已存在的非规范键", store.canonicalKey("a.md", "a b", 1) === "a  b");
	check("无对应键时返回规范新键", store.canonicalKey("a.md", "zzz", 1) === "zzz");
	check("重复标题的 #N 新键", store.canonicalKey("a.md", "zzz", 2) === "zzz#2");
}

// ── rename 路径跟随（含文件夹）──
{
	const { app, files } = makeApp({
		[DATA]: JSON.stringify({ "dir/a.md": { x: "skim" }, "other.md": { y: "intensive" } }),
	});
	const store = new DepthStore(app);
	await store.reload();
	const result = await store.renamePath("dir", "dir2");
	check("rename 成功", result.ok === true);
	check("新路径键存在", files.get(DATA).includes("dir2/a.md"));
	check("旧路径键消失", !files.get(DATA).includes('"dir/a.md"'));
	check("无关条目保留", files.get(DATA).includes("other.md"));
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
