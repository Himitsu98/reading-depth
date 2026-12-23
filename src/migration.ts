/**
 * 迁移：扫描全 vault 标题行尾的 #精读/#略读 标签，生成清单条目；
 * 确认后备份原文件、删除标签、把条目合并进 reading-depth.json。
 * 备份目录在 vault 根目录 reading-depth-backup/<时间戳>/ 下，保留原路径结构。
 *
 * 关键正确性约束（reviewer 复现后修复）：
 *  - 备份与改写必须读同一份内容（单次读取），否则备份不是被改前的真身；
 *  - removedKeys 只在 vault.modify 成功后记录，改写失败的条目绝不进清单；
 *  - 扫描（dry-run）与执行之间文件可能被编辑：执行时对每个文件重新扫描，
 *    新鲜命中与 dry-run 命中不一致的条目跳过并报告；
 *  - 扫描必须排除备份目录自身，否则二次迁移会改写旧备份。
 */
import type { App, TFile } from "obsidian";
import type { ScanMatch } from "./core";
import { scanCleanHeadings, scanMigrationTags } from "./markdown-scan";
export { scanMigrationTags } from "./markdown-scan";
import type { MigrationTagHit } from "./markdown-scan";

export const BACKUP_ROOT = "reading-depth-backup";

export interface MigrationCollision {
	path: string;
	key: string;
	/** 该键按出现序号语义会绑到的标题文本。 */
	base: string;
	occurrence: number;
}

export interface MigrationScan {
	hits: MigrationTagHit[];
	/** 有命中标签的文件数。 */
	fileCount: number;
	intensiveCount: number;
	skimCount: number;
	matches: ScanMatch[];
	/** 会与字面标题撞键的迁移写入（x#N 同时是 x 的第 N 次与字面标题）——合并时跳过。 */
	collisions: MigrationCollision[];
}

/** 扫描全 vault 的迁移候选。读取失败的文件静默跳过；备份目录永不扫描。 */
export async function scanVaultForMigration(app: App): Promise<MigrationScan> {
	const hits: MigrationTagHit[] = [];
	const files = new Set<string>();
	// 扫描阶段就缓存内容：撞键检测与键重映射都要用，避免二次读取。
	const contentsByPath = new Map<string, string>();
	for (const file of app.vault.getMarkdownFiles()) {
		if (file.path === BACKUP_ROOT || file.path.startsWith(`${BACKUP_ROOT}/`)) {
			continue;
		}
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
			contentsByPath.set(file.path, content);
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
	// 撞键检测：迁移写入键 x#N 的 #N 来自出现序号、且文件中还存在字面同名标题时，
	// 消歧规则（出现序号优先）让它永远绑到 x——写入即错绑，必须跳过。
	// 命中本身就是那个字面标题（keyFromOccurrence=false）时无歧义，不算撞键。
	const collisions: MigrationCollision[] = [];
	const suffixRe = /^(.*)#(\d+)$/;
	for (const filePath of files) {
		const fileHits = hits.filter((h) => h.path === filePath);
		const content = contentsByPath.get(filePath);
		if (typeof content !== "string") continue;
		const literalNorms = new Set(
			scanCleanHeadings(content).map((row) => row.cleanNormalized),
		);
		for (const hit of fileHits) {
			if (!hit.keyFromOccurrence) continue;
			const m = suffixRe.exec(hit.key);
			if (!m) continue;
			if (literalNorms.has(hit.key)) {
				collisions.push({
					path: hit.path,
					key: hit.key,
					base: m[1],
					occurrence: parseInt(m[2], 10),
				});
			}
		}
	}
	return {
		hits,
		fileCount: files.size,
		intensiveCount,
		skimCount,
		matches,
		collisions,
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
	/** 删除成功的新鲜命中（用于合并清单；行号与键按执行时的文件状态计算）。 */
	appliedHits: MigrationTagHit[];
	/** 执行时各文件的新鲜内容（迁移前快照，用于键重映射计算；仅含实际参与处理的文件）。 */
	freshContents: Map<string, string>;
	/** 改写成功后各文件的最终内容（用于按最终文本世界计算合并键）。 */
	finalContents: Map<string, string>;
	/** 扫描后文件被改动导致跳过的条目数。 */
	staleSkipped: number;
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

/** 两个命中是否指向同一条迁移条目（行号 + 深度 + 键）。 */
function sameHit(a: MigrationTagHit, b: MigrationTagHit): boolean {
	return a.line === b.line && a.depth === b.depth && a.key === b.key && a.rawLine === b.rawLine;
}

/**
 * 执行迁移的文件侧操作：备份 → 逐文件删除标签行尾。
 * 每个文件只读一次：备份的快照与改写的底本是同一份内容，
 * 不存在「备份 A 版本、写入 B 版本」的窗口。
 * 返回错误列表而不是抛出——部分文件失败时其余文件继续；
 * 清单合并由 main.ts 用 appliedHits 执行。
 */
export async function removeTagsWithBackup(
	app: App,
	hits: MigrationTagHit[],
): Promise<MigrationApplyResult> {
	// SAFETY: 与 data-store 相同，adapter 的 exists/read/write/mkdir 是
	// 官方文档化 API；mkdir 用于创建备份目录。
	const adapter = app.vault.adapter as unknown as AdapterWithIO;
	const backupDir = `${BACKUP_ROOT}/${timestamp()}`;
	const result: MigrationApplyResult = {
		backupDir,
		backedUpFiles: 0,
		modifiedFiles: 0,
		removedTags: 0,
		removedKeys: new Set<string>(),
		appliedHits: [],
		freshContents: new Map<string, string>(),
		finalContents: new Map<string, string>(),
		staleSkipped: 0,
		errors: [],
	};

	const byPath = new Map<string, MigrationTagHit[]>();
	for (const hit of hits) {
		if (!byPath.has(hit.path)) byPath.set(hit.path, []);
		byPath.get(hit.path)?.push(hit);
	}

	for (const [path, fileHits] of byPath) {
		await applyToFile(app, adapter, backupDir, path, fileHits, result);
	}
	return result;
}

/** 处理单个文件：读取一次 → 重扫校验 → 备份 → 删除标签。错误只入 result，不抛出。 */
async function applyToFile(
	app: App,
	adapter: AdapterWithIO,
	backupDir: string,
	path: string,
	fileHits: MigrationTagHit[],
	result: MigrationApplyResult,
): Promise<void> {
	const file = app.vault.getAbstractFileByPath(path);
	if (!file) {
		result.errors.push(`${path}：文件不存在，跳过`);
		return;
	}

	// 单次读取：备份与改写共用同一份内容快照。
	let content: string;
	try {
		content = await app.vault.read(file as TFile);
	} catch (e) {
		result.errors.push(`${path}：读取失败（${(e as Error).message}），跳过`);
		return;
	}

	// dry-run 之后文件可能被编辑过：重新扫描，逐条比对。
	// 新鲜命中缺/变的条目跳过（不删标签也不进清单）；
	// 一致条目的行号、键、occurrence 以新鲜扫描为准。
	const freshHits = scanMigrationTags(content, path);
	const usable: MigrationTagHit[] = [];
	for (const stale of fileHits) {
		const fresh = freshHits.find((h) => sameHit(h, stale));
		if (fresh) {
			usable.push(fresh);
		} else {
			result.staleSkipped++;
			result.errors.push(
				`${path}:${stale.line + 1} 扫描后内容已变化，该条跳过（可重新运行迁移）`,
			);
		}
	}
	if (usable.length === 0) return;
	result.freshContents.set(path, content);

	try {
		// 备份保留原目录结构；快照就是即将被改写的内容本身。
		const backupPath = `${backupDir}/${path}`;
		const parent = backupPath.slice(0, backupPath.lastIndexOf("/"));
		await ensureDir(adapter, parent);
		await adapter.write(backupPath, content);
		result.backedUpFiles++;
	} catch (e) {
		result.errors.push(`${path}：备份失败（${(e as Error).message}），该文件跳过不改`);
		return;
	}

	try {
		const lines = content.split("\n");
		const pending: MigrationTagHit[] = [];
		for (const fresh of usable) {
			// 扫描层的 rawLine/lineWithoutTag 已去 \r；split 后的原始行可能带 \r（CRLF 文件），
			// 比对与替换都按去 \r 口径、写回时把原行的 \r 补回去，不顺便改变文件换行风格。
			const originalLine = lines[fresh.line];
			const trailingCr = originalLine.endsWith("\r") ? "\r" : "";
			if (originalLine.replace(/\r+$/, "") !== fresh.rawLine) {
				// 单次读取的内容不应再变化；防御性保留校验，失败只影响该行。
				result.errors.push(`${path}:${fresh.line + 1} 行内容异常，该标签未删除`);
				continue;
			}
			lines[fresh.line] = fresh.lineWithoutTag + trailingCr;
			pending.push(fresh);
		}
		if (pending.length === 0) return;
		const finalContent = lines.join("\n");
		await app.vault.modify(file as TFile, finalContent);
		result.modifiedFiles++;
		// 只有 modify 成功后才记账——改写失败的条目绝不进入清单合并。
		for (const fresh of pending) {
			result.removedTags++;
			result.removedKeys.add(`${path}:${fresh.line}`);
			result.appliedHits.push(fresh);
		}
		result.finalContents.set(path, finalContent);
	} catch (e) {
		result.errors.push(`${path}：改写失败（${(e as Error).message}）`);
	}
}
