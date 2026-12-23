import esbuild from "esbuild";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const isWatch = process.argv.includes("--watch");
const vaultPluginDir = "/Users/yiming/Files/Vault/.obsidian/plugins/reading-depth";

function syncToVault() {
	mkdirSync(vaultPluginDir, { recursive: true });
	for (const file of ["main.js", "manifest.json", "styles.css"]) {
		const src = join(process.cwd(), file);
		if (existsSync(src)) {
			copyFileSync(src, join(vaultPluginDir, file));
		}
	}
	console.log(`[reading-depth] synced build artifacts -> ${vaultPluginDir}`);
}

const vaultSync = {
	name: "vault-sync",
	setup(build) {
		build.onEnd(() => syncToVault());
	},
};

const buildOptions = {
	entryPoints: ["src/main.ts"],
	bundle: true,
	format: "cjs",
	platform: "browser",
	target: "es2018",
	external: [
		"obsidian",
		"electron",
		"@codemirror/autocomplete",
		"@codemirror/collab",
		"@codemirror/commands",
		"@codemirror/language",
		"@codemirror/lint",
		"@codemirror/search",
		"@codemirror/state",
		"@codemirror/view",
		"@lezer/common",
		"@lezer/highlight",
		"@lezer/lr",
	],
	outfile: "main.js",
	sourcemap: "inline",
	treeShaking: true,
	plugins: [vaultSync],
};

if (isWatch) {
	const ctx = await esbuild.context(buildOptions);
	await ctx.watch();
	console.log("[reading-depth] watching for changes...");
} else {
	await esbuild.build(buildOptions);
}
