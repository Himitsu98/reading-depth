/**
 * 迁移：扫描全 vault 标题行尾的 #精读/#略读 标签，生成清单条目；
 * 确认后备份原文件、删除标签、把条目合并进 reading-depth.json。
 * 备份目录在 vault 根目录 reading-depth-backup/<时间戳>/ 下，保留原路径结构。
 */
import type { App, TFile } from "obsidian";
import type { ScanMatch } from "./core";
import { scanMigrationTags } from "./markdown-scan";
import type { MigrationTagHit } from "./markdown-scan";

export interface MigrationScan {
	hits: MigrationTagHit[];
	/** 有命中标签的文件数。 */
	fileCount: number;
	intensiveCount: number;
	skimCount: number;
	matches: ScanMatch[];
}

/** 扫描全 vault 的迁移候选。读取失败（非 markdown 等）的文件静默跳过。 */
export async function scanVaultForMigration(app: App): Promise<MigrationScan> {
	const hits: MigrationTagHit[] = [];
	const files = new Set<string>();
	for (const file of app.vault.getMarkdownFiles()) {
		let content: string;
		try {
			content = await app.vault.read(file);
		} catch {
			continue;
		}
		const fileHits = scanMigrationTags(content, file.path);
		if (fileHits.length > 0) {
			hits.push(...fileHits);
			files.add(file.path);
		}
	}
	let intensiveCount = 0;
	let skimCount = 0;
	const matches: ScanMatch[] = [];
	for (const hit of hits) {
		if (hit.depth === "intensive") intensiveCount++;
		else skimCount++;
		matches.push({ path: hit.path, key: hit.key, depth: hit.depth });
	}
	return {
		hits,
		fileCount: files.size,
		intensiveCount,
		skimCount,
		matches,
	};
}

function timestamp(): string {
	const d = new Date();
	const pad = (n: number): string => String(n).padStart(2, "0");
	return (
		`${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
		`-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
	);
}

interface AdapterWithIO {
	exists(path: string): Promise<boolean>;
	read(path: string): Promise<string>;
	write(path: string, data: string): Promise<void>;
	mkdir(path: string): Promise<void>;
}

export interface MigrationApplyResult {
	backupDir: string;
	backedUpFiles: number;
	modifiedFiles: number;
	removedTags: number;
	/** 标签成功删除的行：`${path}:${line}`，供清单合并精确过滤。 */
	removedKeys: Set<string>;
	errors: string[];
}

/** 逐级创建目录：不依赖 adapter.mkdir 是否递归的实现细节。 */
async function ensureDir(adapter: AdapterWithIO, path: string): Promise<void> {
	const parts = path.split("/").filter((p) => p.length > 0);
	let current = "";
	for (const part of parts) {
		current = current.length === 0 ? part : `${current}/${part}`;
		if (!(await adapter.exists(current))) {
			await adapter.mkdir(current);
		}
	}
}

/**
 * 执行迁移的文件侧操作：备份 → 逐文件删除标签行尾。
 * 返回错误列表而不是抛出——部分文件失败时其余文件继续，
 * 调用方（命令）负责把错误提示给用户；清单合并由 main.ts 在成功后执行。
 */
export async function removeTagsWithBackup(
	app: App,
	hits: MigrationTagHit[],
): Promise<MigrationApplyResult> {
	// SAFETY: 与 data-store 相同，adapter 的 exists/read/write/mkdir 是
	// 官方文档化 API；mkdir 用于创建备份目录。
	const adapter = app.vault.adapter as unknown as AdapterWithIO;
	const backupDir = `reading-depth-backup/${timestamp()}`;
	const result: MigrationApplyResult = {
		backupDir,
		backedUpFiles: 0,
		modifiedFiles: 0,
		removedTags: 0,
		removedKeys: new Set<string>(),
		errors: [],
	};

	const byPath = new Map<string, MigrationTagHit[]>();
	for (const hit of hits) {
		if (!byPath.has(hit.path)) byPath.set(hit.path, []);
		byPath.get(hit.path)?.push(hit);
	}

	for (const [path, fileHits] of byPath) {
		const file = app.vault.getAbstractFileByPath(path);
		if (!file) {
			result.errors.push(`${path}：文件不存在，跳过`);
			continue;
		}
		try {
			// 备份保留原目录结构，直接落地对应文件夹。
			const backupPath = `${backupDir}/${path}`;
			const parent = backupPath.slice(0, backupPath.lastIndexOf("/"));
			await ensureDir(adapter, parent);
			const original = await adapter.read(path);
			await adapter.write(backupPath, original);
			result.backedUpFiles++;
		} catch (e) {
			result.errors.push(`${path}：备份失败（${(e as Error).message}），该文件跳过不改`);
			continue;
		}

		try {
			const content = await app.vault.read(file as TFile);
			const lines = content.split("\n");
			let dirty = false;
			for (const hit of fileHits) {
				const current = lines[hit.line];
				if (current === undefined) {
					result.errors.push(`${path}:${hit.line + 1} 行号越界，未处理`);
					continue;
				}
				if (current !== hit.rawLine) {
					result.errors.push(
						`${path}:${hit.line + 1} 内容与扫描时不一致（文件已被修改？），该标签未删除`,
					);
					continue;
				}
				lines[hit.line] = hit.lineWithoutTag;
				dirty = true;
				result.removedTags++;
				result.removedKeys.add(`${path}:${hit.line}`);
			}
			if (dirty) {
				await app.vault.modify(file as TFile, lines.join("\n"));
				result.modifiedFiles++;
			}
		} catch (e) {
			result.errors.push(`${path}：改写失败（${(e as Error).message}）`);
		}
	}
	return result;
}
