var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ReadingDepthPlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian2 = require("obsidian");

// src/cm-extension.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");

// src/core.ts
function normalizeWhitespace(s) {
  return s.replace(/\s+/g, " ").trim();
}
var OCC_SUFFIX = /^(.*?)(?:#(\d+))$/;
function resolveEntryKey(key, knownNorms) {
  const norm = normalizeWhitespace(key);
  if (knownNorms.has(norm)) {
    return { text: norm, occurrence: 1 };
  }
  const m = OCC_SUFFIX.exec(norm);
  if (m) {
    const base = m[1];
    const n = parseInt(m[2], 10);
    if (base.length > 0 && n >= 2) {
      return { text: normalizeWhitespace(base), occurrence: n };
    }
  }
  return { text: norm, occurrence: 1 };
}
function entryKeyFor(text, occurrence) {
  const norm = normalizeWhitespace(text);
  return occurrence >= 2 ? `${norm}#${occurrence}` : norm;
}
function asDepth(v) {
  return v === "intensive" || v === "skim" ? v : null;
}
function parseDepthFile(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return { data: {}, error: `JSON \u8BED\u6CD5\u9519\u8BEF\uFF1A${e.message}` };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { data: {}, error: "\u6839\u8282\u70B9\u5FC5\u987B\u662F\u5BF9\u8C61\uFF1A\u7B14\u8BB0\u8DEF\u5F84 \u2192 \u6807\u9898\u6E05\u5355" };
  }
  const data = {};
  for (const [path, entries] of Object.entries(parsed)) {
    if (typeof entries !== "object" || entries === null || Array.isArray(entries)) {
      return {
        data: {},
        error: `\u300C${path}\u300D\u7684\u503C\u5FC5\u987B\u662F\u5BF9\u8C61\uFF1A\u6807\u9898\u6587\u672C \u2192 intensive/skim`
      };
    }
    const cleanEntries = {};
    for (const [key, depth] of Object.entries(entries)) {
      const d = asDepth(depth);
      if (d) cleanEntries[key] = d;
    }
    data[path] = cleanEntries;
  }
  return { data, error: null };
}
function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
function serializeDepthData(data) {
  const sorted = {};
  for (const path of Object.keys(data).sort(compareStrings)) {
    const entries = data[path];
    const sortedEntries = {};
    for (const key of Object.keys(entries).sort(compareStrings)) {
      sortedEntries[key] = entries[key];
    }
    sorted[path] = sortedEntries;
  }
  return JSON.stringify(sorted, null, 2) + "\n";
}
function applyEdits(base, edits) {
  for (const edit of edits) {
    if (edit.depth === null) {
      const entries = base[edit.path];
      if (!entries) continue;
      delete entries[edit.key];
      if (Object.keys(entries).length === 0) delete base[edit.path];
    } else {
      if (!base[edit.path]) base[edit.path] = {};
      base[edit.path][edit.key] = edit.depth;
    }
  }
}
function remapPath(data, oldPath, newPath) {
  const prefix = `${oldPath}/`;
  const out = {};
  let hit = false;
  for (const [path, entries] of Object.entries(data)) {
    if (path === oldPath) {
      out[newPath] = entries;
      hit = true;
    } else if (path.startsWith(prefix)) {
      out[newPath + path.slice(oldPath.length)] = entries;
      hit = true;
    } else {
      out[path] = entries;
    }
  }
  return hit ? out : data;
}
function diffScanAgainstData(scan, currentRaw) {
  var _a;
  let current = {};
  let parseError = null;
  if (currentRaw !== null) {
    const parsed = parseDepthFile(currentRaw);
    current = parsed.data;
    parseError = parsed.error;
  }
  const scannedKeys = /* @__PURE__ */ new Map();
  for (const m of scan) scannedKeys.set(`${m.path}${m.key}`, m.depth);
  const missingOrMismatched = [];
  for (const m of scan) {
    const existing = (_a = current[m.path]) == null ? void 0 : _a[m.key];
    const ex = existing !== void 0 ? asDepth(existing) : null;
    if (ex !== m.depth) {
      missingOrMismatched.push({ path: m.path, key: m.key, scanned: m.depth, existing: ex });
    }
  }
  const extraInJson = [];
  for (const [path, entries] of Object.entries(current)) {
    for (const [key, depth] of Object.entries(entries)) {
      if (!scannedKeys.has(`${path}${key}`)) {
        extraInJson.push({ path, key, existing: depth });
      }
    }
  }
  let scannedIntensive = 0;
  let scannedSkim = 0;
  for (const m of scan) {
    if (m.depth === "intensive") scannedIntensive++;
    else scannedSkim++;
  }
  return {
    scanned: scan.length,
    scannedIntensive,
    scannedSkim,
    matchesExisting: missingOrMismatched.length === 0,
    missingOrMismatched,
    extraInJson,
    parseError
  };
}

// src/markdown-scan.ts
var ATX = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*$/;
var FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
var FENCE_CLOSE = /^ {0,3}(`+|~+)[ \t]*$/;
var FM_DELIM = /^(---|\.\.\.)\s*$/;
var FM_OPEN = /^---\s*$/;
function stripClosingSequence(text) {
  const m = /^(.*?)[ \t]+#+[ \t]*$/.exec(text);
  if (!m) return text;
  return m[1].replace(/[ \t]+$/, "");
}
function scanAtxLines(lineCount, lineText) {
  const headings = [];
  let inFrontmatter = false;
  let frontmatterDone = false;
  let fenceChar = "";
  let fenceLen = 0;
  for (let i = 0; i < lineCount; i++) {
    const line = lineText(i);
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
      normalized: normalizeWhitespace(rawText),
      rawLine: line
    });
  }
  return headings;
}
function scanMarkdownHeadings(content) {
  const lines = content.split("\n");
  const raw = scanAtxLines(lines.length, (i) => lines[i]);
  return assignOccurrences(raw.map((h) => ({ ...h, key: h.normalized }))).map(
    ({ key: _key, ...rest }) => rest
  );
}
function assignOccurrences(items) {
  const counts = /* @__PURE__ */ new Map();
  return items.map((item) => {
    var _a;
    const n = ((_a = counts.get(item.key)) != null ? _a : 0) + 1;
    counts.set(item.key, n);
    return { ...item, occurrence: n };
  });
}
var TRAILING_TAG = /^( {0,3}#{1,6}[ \t]+.+?)[ \t]+#(精读|略读)[ \t]*$/;
function scanMigrationTags(content, path) {
  const headings = scanMarkdownHeadings(content);
  const rows = headings.map((heading) => {
    const tagMatch = TRAILING_TAG.exec(heading.rawLine);
    const cleanText = tagMatch ? stripClosingSequence(
      tagMatch[1].replace(/^ {0,3}#{1,6}[ \t]+/, "")
    ).trim() : heading.rawText;
    return {
      heading,
      tagMatch,
      cleanText,
      cleanNormalized: normalizeWhitespace(cleanText)
    };
  });
  const counted = assignOccurrences(
    rows.map((row) => ({ ...row, key: row.cleanNormalized }))
  );
  const hits = [];
  for (const row of counted) {
    if (!row.tagMatch) continue;
    const depth = row.tagMatch[2] === "\u7CBE\u8BFB" ? "intensive" : "skim";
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
      lineWithoutTag: row.heading.rawLine.replace(/[ \t]+#(?:精读|略读)[ \t]*$/, "")
    });
  }
  return hits;
}

// src/cm-extension.ts
var rdDataVersionEffect = import_state.StateEffect.define();
var rdInvalidatePathEffect = import_state.StateEffect.define();
var versionField = import_state.StateField.define({
  create: () => 0,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(rdDataVersionEffect)) return effect.value;
    }
    return value;
  }
});
var invalidateField = import_state.StateField.define({
  create: () => 0,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(rdInvalidatePathEffect)) return value + 1;
    }
    return value;
  }
});
var intensiveLine = import_view.Decoration.line({ class: "rd-intensive" });
var skimLine = import_view.Decoration.line({ class: "rd-skim" });
function buildDecorations(view, config) {
  var _a;
  const doc = view.state.doc;
  const path = config.pathForView(view);
  const builder = new import_state.RangeSetBuilder();
  if (!path) return builder.finish();
  const headings = scanAtxLines(doc.lines, (i) => doc.line(i + 1).text);
  const counts = /* @__PURE__ */ new Map();
  for (const heading of headings) {
    const occurrence = ((_a = counts.get(heading.normalized)) != null ? _a : 0) + 1;
    counts.set(heading.normalized, occurrence);
    const depth = config.lookupDepth(path, heading.normalized, occurrence);
    if (depth !== "intensive" && depth !== "skim") continue;
    const line = doc.line(heading.line + 1);
    builder.add(line.from, line.from, depth === "intensive" ? intensiveLine : skimLine);
  }
  return builder.finish();
}
function readingDepthExtension(config) {
  const plugin = import_view.ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.builtVersion = -1;
        this.builtInvalidation = -1;
        this.decorations = this.rebuild(view);
      }
      update(update) {
        const version = update.state.field(versionField);
        const invalidation = update.state.field(invalidateField);
        if (update.docChanged || version !== this.builtVersion || invalidation !== this.builtInvalidation) {
          this.decorations = this.rebuild(update.view);
        }
      }
      rebuild(view) {
        this.builtVersion = view.state.field(versionField);
        this.builtInvalidation = view.state.field(invalidateField);
        return buildDecorations(view, config);
      }
    },
    { decorations: (v) => v.decorations }
  );
  return [versionField, invalidateField, plugin];
}

// src/data-store.ts
var DATA_FILE = "reading-depth.json";
function buildLookup(entries, norms) {
  var _a;
  const lookup = /* @__PURE__ */ new Map();
  for (const [key, depth] of Object.entries(entries)) {
    const { text, occurrence } = resolveEntryKey(key, norms);
    if (!lookup.has(text)) lookup.set(text, /* @__PURE__ */ new Map());
    (_a = lookup.get(text)) == null ? void 0 : _a.set(occurrence, depth);
  }
  return lookup;
}
var DepthStore = class {
  constructor(app) {
    this.app = app;
    /** 最近一次成功解析的数据（JSON 损坏时为 {} 且 loadError 非空）。 */
    this.data = {};
    /** 磁盘文件 JSON 损坏时的错误信息；null 表示最近一次读取正常或文件不存在。 */
    this.loadError = null;
    /** 文件当前是否存在。 */
    this.existsOnDisk = false;
    /** 每次内存快照变化（含出错）都 +1，供渲染层比对脏标记。 */
    this.version = 0;
    this.listeners = /* @__PURE__ */ new Set();
    /** 写入串行化队列：任何时刻最多一个在途写事务。 */
    this.writeChain = Promise.resolve();
    /** 路径 → 该文件标题规范化文本集合（metadataCache 驱动，按需失效）。 */
    this.normCache = /* @__PURE__ */ new Map();
    /** 路径 → 该文件条目的查找索引（随 data 快照重建）。 */
    this.lookupCache = /* @__PURE__ */ new Map();
    this.lookupCacheVersion = -1;
  }
  adapter() {
    return this.app.vault.adapter;
  }
  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  notify() {
    for (const listener of this.listeners) listener();
  }
  /** 从磁盘重读并更新内存快照；内容无变化时不打扰渲染层。 */
  async reload() {
    const adapter = this.adapter();
    let raw = null;
    try {
      if (await adapter.exists(DATA_FILE)) {
        raw = await adapter.read(DATA_FILE);
      }
    } catch (e) {
      this.loadError = `\u8BFB\u53D6\u5931\u8D25\uFF1A${e.message}`;
      this.existsOnDisk = false;
      this.data = {};
      this.version++;
      this.rebuildLookupCache();
      this.notify();
      return;
    }
    const previouslyErrored = this.loadError !== null;
    const previousExists = this.existsOnDisk;
    if (raw === null) {
      const empty = Object.keys(this.data).length === 0;
      this.existsOnDisk = false;
      this.loadError = null;
      if (!empty || previouslyErrored || previousExists) {
        this.data = {};
        this.version++;
        this.rebuildLookupCache();
        this.notify();
      }
      return;
    }
    const parsed = parseDepthFile(raw);
    const changed = serializeDepthData(parsed.data) !== serializeDepthData(this.data) || parsed.error !== this.loadError || !this.existsOnDisk;
    this.existsOnDisk = true;
    this.data = parsed.data;
    this.loadError = parsed.error;
    if (changed) {
      this.version++;
      this.rebuildLookupCache();
      this.notify();
    }
  }
  rebuildLookupCache() {
    this.lookupCache = /* @__PURE__ */ new Map();
    this.lookupCacheVersion = this.version;
  }
  /** 文件内标题的规范化文本集合；file 不存在或无法读取时为空集合。 */
  normsForPath(path) {
    var _a;
    const cached = this.normCache.get(path);
    if (cached) return cached;
    const norms = /* @__PURE__ */ new Set();
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) {
      const cache = this.app.metadataCache.getFileCache(file);
      for (const h of (_a = cache == null ? void 0 : cache.headings) != null ? _a : []) {
        norms.add(normalizeWhitespace(h.heading));
      }
    }
    this.normCache.set(path, norms);
    return norms;
  }
  /** 笔记内容/缓存变化后调用，使该文件的标题集合失效。 */
  invalidateNorms(path) {
    this.normCache.delete(path);
    this.lookupCacheVersion = -1;
  }
  lookupForPath(path) {
    if (this.lookupCacheVersion !== this.version) this.rebuildLookupCache();
    let lookup = this.lookupCache.get(path);
    if (lookup) return lookup;
    const entries = this.data[path];
    if (!entries) return null;
    lookup = buildLookup(entries, this.normsForPath(path));
    this.lookupCache.set(path, lookup);
    return lookup;
  }
  /**
   * 渲染层查询：某文件中规范化文本 text 的第 occurrence 次出现的深度。
   * 严格按 occurrence 匹配——v2 契约是「无后缀键只指第 1 次出现」，
   * 绝不能兜底染色同文本的其他重复标题。
   */
  lookupDepth(path, text, occurrence) {
    var _a;
    const lookup = this.lookupForPath(path);
    if (!lookup) return null;
    const byOccurrence = lookup.get(normalizeWhitespace(text));
    if (!byOccurrence) return null;
    return (_a = byOccurrence.get(occurrence)) != null ? _a : null;
  }
  /**
   * 读-改-写合并事务（串行）：
   *  1. 重读磁盘最新内容并解析；
   *  2. JSON 损坏 → 拒绝写入（绝不用空清单覆盖原文件）；
   *  3. 应用 edits；结果与磁盘一致时不写盘；
   *  4. 写盘后 reload 刷新内存快照。
   */
  mutate(edits) {
    return this.enqueueWrite(async () => {
      const adapter = this.adapter();
      let raw = null;
      if (await adapter.exists(DATA_FILE)) {
        raw = await adapter.read(DATA_FILE);
      }
      let base = {};
      if (raw !== null) {
        const parsed = parseDepthFile(raw);
        if (parsed.error) {
          return {
            ok: false,
            changed: false,
            error: `reading-depth.json \u5DF2\u635F\u574F\uFF08${parsed.error}\uFF09\uFF0C\u5DF2\u62D2\u7EDD\u5199\u5165\u4EE5\u514D\u8986\u76D6\u539F\u59CB\u5185\u5BB9\u3002\u8BF7\u5148\u624B\u5DE5\u4FEE\u590D\u6216\u5220\u9664\u8BE5\u6587\u4EF6\u3002`
          };
        }
        base = parsed.data;
      }
      applyEdits(base, edits);
      const serialized = serializeDepthData(base);
      if (raw !== null && serialized === raw) {
        await this.reload();
        return { ok: true, changed: false };
      }
      await adapter.write(DATA_FILE, serialized);
      await this.reload();
      return { ok: true, changed: true };
    });
  }
  /** 文件/文件夹重命名：同步更新清单中的路径键。 */
  renamePath(oldPath, newPath) {
    return this.enqueueWrite(async () => {
      const adapter = this.adapter();
      if (!await adapter.exists(DATA_FILE)) {
        return { ok: true, changed: false };
      }
      const raw = await adapter.read(DATA_FILE);
      const parsed = parseDepthFile(raw);
      if (parsed.error) {
        return { ok: false, changed: false, error: parsed.error };
      }
      const remapped = remapPath(parsed.data, oldPath, newPath);
      if (remapped === parsed.data) {
        return { ok: true, changed: false };
      }
      await adapter.write(DATA_FILE, serializeDepthData(remapped));
      this.normCache.delete(oldPath);
      await this.reload();
      return { ok: true, changed: true };
    });
  }
  enqueueWrite(task) {
    const run = this.writeChain.then(task, task);
    this.writeChain = run.catch(() => void 0);
    return run;
  }
  /**
   * 失效条目：JSON 里有记录，但文件不存在，或文件内找不到对应标题。
   * 依赖 metadataCache；缓存未就绪的文件按「文件缺失」之外不误判——
   * 只有确定扫不到标题才算 missing-heading。
   */
  collectInvalidEntries() {
    var _a, _b, _c;
    const out = [];
    for (const [path, entries] of Object.entries(this.data)) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (!file) {
        for (const [key, depth] of Object.entries(entries)) {
          out.push({ path, key, depth, reason: "missing-file" });
        }
        continue;
      }
      const cache = this.app.metadataCache.getFileCache(file);
      if (!cache) continue;
      const headings = (_a = cache.headings) != null ? _a : [];
      const norms = new Set(headings.map((h) => normalizeWhitespace(h.heading)));
      const maxOccurrence = /* @__PURE__ */ new Map();
      for (const h of headings) {
        const norm = normalizeWhitespace(h.heading);
        maxOccurrence.set(norm, ((_b = maxOccurrence.get(norm)) != null ? _b : 0) + 1);
      }
      for (const [key, depth] of Object.entries(entries)) {
        const { text, occurrence } = resolveEntryKey(key, norms);
        const available = (_c = maxOccurrence.get(text)) != null ? _c : 0;
        if (available < occurrence) {
          out.push({ path, key, depth, reason: "missing-heading" });
        }
      }
    }
    return out;
  }
  /** 一键清理失效条目：走 mutate 合并流程，只删除确认的失效键。 */
  cleanupInvalidEntries() {
    const invalid = this.collectInvalidEntries();
    if (invalid.length === 0) return Promise.resolve({ ok: true, changed: false });
    return this.mutate(
      invalid.map((entry) => ({ path: entry.path, key: entry.key, depth: null }))
    );
  }
};

// src/migration.ts
async function scanVaultForMigration(app) {
  const hits = [];
  const files = /* @__PURE__ */ new Set();
  for (const file of app.vault.getMarkdownFiles()) {
    let content;
    try {
      content = await app.vault.read(file);
    } catch (e) {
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
  const matches = [];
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
    matches
  };
}
function timestamp() {
  const d = /* @__PURE__ */ new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
async function ensureDir(adapter, path) {
  const parts = path.split("/").filter((p) => p.length > 0);
  let current = "";
  for (const part of parts) {
    current = current.length === 0 ? part : `${current}/${part}`;
    if (!await adapter.exists(current)) {
      await adapter.mkdir(current);
    }
  }
}
async function removeTagsWithBackup(app, hits) {
  var _a;
  const adapter = app.vault.adapter;
  const backupDir = `reading-depth-backup/${timestamp()}`;
  const result = {
    backupDir,
    backedUpFiles: 0,
    modifiedFiles: 0,
    removedTags: 0,
    removedKeys: /* @__PURE__ */ new Set(),
    errors: []
  };
  const byPath = /* @__PURE__ */ new Map();
  for (const hit of hits) {
    if (!byPath.has(hit.path)) byPath.set(hit.path, []);
    (_a = byPath.get(hit.path)) == null ? void 0 : _a.push(hit);
  }
  for (const [path, fileHits] of byPath) {
    const file = app.vault.getAbstractFileByPath(path);
    if (!file) {
      result.errors.push(`${path}\uFF1A\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u8DF3\u8FC7`);
      continue;
    }
    try {
      const backupPath = `${backupDir}/${path}`;
      const parent = backupPath.slice(0, backupPath.lastIndexOf("/"));
      await ensureDir(adapter, parent);
      const original = await adapter.read(path);
      await adapter.write(backupPath, original);
      result.backedUpFiles++;
    } catch (e) {
      result.errors.push(`${path}\uFF1A\u5907\u4EFD\u5931\u8D25\uFF08${e.message}\uFF09\uFF0C\u8BE5\u6587\u4EF6\u8DF3\u8FC7\u4E0D\u6539`);
      continue;
    }
    try {
      const content = await app.vault.read(file);
      const lines = content.split("\n");
      let dirty = false;
      for (const hit of fileHits) {
        const current = lines[hit.line];
        if (current === void 0) {
          result.errors.push(`${path}:${hit.line + 1} \u884C\u53F7\u8D8A\u754C\uFF0C\u672A\u5904\u7406`);
          continue;
        }
        if (current !== hit.rawLine) {
          result.errors.push(
            `${path}:${hit.line + 1} \u5185\u5BB9\u4E0E\u626B\u63CF\u65F6\u4E0D\u4E00\u81F4\uFF08\u6587\u4EF6\u5DF2\u88AB\u4FEE\u6539\uFF1F\uFF09\uFF0C\u8BE5\u6807\u7B7E\u672A\u5220\u9664`
          );
          continue;
        }
        lines[hit.line] = hit.lineWithoutTag;
        dirty = true;
        result.removedTags++;
        result.removedKeys.add(`${path}:${hit.line}`);
      }
      if (dirty) {
        await app.vault.modify(file, lines.join("\n"));
        result.modifiedFiles++;
      }
    } catch (e) {
      result.errors.push(`${path}\uFF1A\u6539\u5199\u5931\u8D25\uFF08${e.message}\uFF09`);
    }
  }
  return result;
}

// src/outline.ts
var OutlineColorer = class {
  constructor() {
    this.observers = /* @__PURE__ */ new Map();
    this.app = null;
    this.store = null;
  }
  attach(app, store) {
    this.app = app;
    this.store = store;
    this.scanPanels();
  }
  detach() {
    for (const observer of this.observers.values()) observer.disconnect();
    this.observers.clear();
    this.app = null;
    this.store = null;
  }
  /** 重新扫描所有 outline 面板（切换文件/布局变化/数据变化时调用）。 */
  scanPanels() {
    var _a;
    const app = this.app;
    if (!app) return;
    for (const leaf of app.workspace.getLeavesOfType("outline")) {
      const container = (_a = leaf.view) == null ? void 0 : _a.containerEl;
      if (!container) continue;
      this.ensureObserver(container);
      this.colorPanel(container);
    }
    this.sweepDetached();
  }
  ensureObserver(container) {
    if (this.observers.has(container)) return;
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => {
        scheduled = false;
        if (container.isConnected !== false) this.colorPanel(container);
      }, 150);
    });
    observer.observe(container, { childList: true, subtree: true, characterData: true });
    this.observers.set(container, observer);
  }
  sweepDetached() {
    for (const [container, observer] of this.observers) {
      if (container.isConnected === false) {
        observer.disconnect();
        this.observers.delete(container);
      }
    }
  }
  /** 给单个 outline 面板的条目上色。所有 DOM 查询都做了结构防御。 */
  colorPanel(container) {
    var _a, _b, _c, _d, _e;
    const app = this.app;
    const store = this.store;
    if (!app || !store) return;
    const path = (_a = app.workspace.getActiveFile()) == null ? void 0 : _a.path;
    if (!path || !store.data[path]) return;
    const items = container.querySelectorAll(".tree-item-inner");
    if (items.length === 0) return;
    const counts = /* @__PURE__ */ new Map();
    for (const inner of items) {
      const text = (_b = inner.textContent) != null ? _b : "";
      const normalized = normalizeWhitespace(text);
      if (normalized.length === 0) continue;
      const occurrence = ((_c = counts.get(normalized)) != null ? _c : 0) + 1;
      counts.set(normalized, occurrence);
      const depth = store.lookupDepth(path, normalized, occurrence);
      const host = (_e = (_d = inner.closest(".tree-item-self")) != null ? _d : inner.closest(".tree-item")) != null ? _e : inner;
      host.classList.remove("rd-intensive", "rd-skim");
      if (depth === "intensive") host.classList.add("rd-intensive");
      else if (depth === "skim") host.classList.add("rd-skim");
    }
  }
};

// src/settings.ts
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  intensiveLight: "#c92a2a",
  intensiveDark: "#ff8787",
  skimLight: "var(--text-faint)",
  skimDark: "var(--text-faint)"
};
function isSafeColorValue(value) {
  const v = value.trim();
  if (v.length === 0 || v.length > 64) return false;
  if (/["';<>{}\\]/.test(v)) return false;
  return true;
}
function installColorVariables(getSettings) {
  const styleEl = document.createElement("style");
  styleEl.id = "reading-depth-colors";
  document.head.appendChild(styleEl);
  const render = () => {
    const s = getSettings();
    const pick = (value, fallback) => isSafeColorValue(value) ? value.trim() : fallback;
    styleEl.textContent = [
      `body.theme-light { --rd-intensive: ${pick(s.intensiveLight, DEFAULT_SETTINGS.intensiveLight)};`,
      `  --rd-skim: ${pick(s.skimLight, DEFAULT_SETTINGS.skimLight)}; }`,
      `body.theme-dark { --rd-intensive: ${pick(s.intensiveDark, DEFAULT_SETTINGS.intensiveDark)};`,
      `  --rd-skim: ${pick(s.skimDark, DEFAULT_SETTINGS.skimDark)}; }`
    ].join("\n");
  };
  render();
  return {
    refresh: render,
    dispose: () => {
      styleEl.remove();
    }
  };
}
var ReadingDepthSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.invalidListEl = null;
    this.dataStatusEl = null;
    this.unsubscribe = null;
  }
  display() {
    var _a;
    const { containerEl } = this;
    containerEl.empty();
    (_a = this.unsubscribe) == null ? void 0 : _a.call(this);
    this.unsubscribe = this.plugin.store.onChange(() => this.renderDataSection());
    containerEl.createEl("h2", { text: "Reading Depth \u9605\u8BFB\u6DF1\u5EA6" });
    new import_obsidian.Setting(containerEl).setName("\u7CBE\u8BFB\u989C\u8272\uFF08\u6D45\u8272\u4E3B\u9898\uFF09").setDesc("\u9ED8\u8BA4 #c92a2a\u3002\u652F\u6301 hex\u3001rgb()\u3001var(--x) \u7B49 CSS \u989C\u8272\u503C\u3002").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.intensiveLight).setValue(this.plugin.settings.intensiveLight).onChange(async (value) => {
        if (!isSafeColorValue(value)) return;
        this.plugin.settings.intensiveLight = value;
        await this.plugin.saveSettings();
      });
      this.addSwatch(text.inputEl, () => this.plugin.settings.intensiveLight);
    });
    new import_obsidian.Setting(containerEl).setName("\u7CBE\u8BFB\u989C\u8272\uFF08\u6DF1\u8272\u4E3B\u9898\uFF09").setDesc("\u9ED8\u8BA4 #ff8787\u3002").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.intensiveDark).setValue(this.plugin.settings.intensiveDark).onChange(async (value) => {
        if (!isSafeColorValue(value)) return;
        this.plugin.settings.intensiveDark = value;
        await this.plugin.saveSettings();
      });
      this.addSwatch(text.inputEl, () => this.plugin.settings.intensiveDark);
    });
    new import_obsidian.Setting(containerEl).setName("\u7565\u8BFB\u989C\u8272\uFF08\u6D45\u8272\u4E3B\u9898\uFF09").setDesc("\u9ED8\u8BA4 var(--text-faint)\uFF0C\u8DDF\u968F\u4E3B\u9898\u7684\u5F31\u5316\u6587\u672C\u8272\u3002").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.skimLight).setValue(this.plugin.settings.skimLight).onChange(async (value) => {
        if (!isSafeColorValue(value)) return;
        this.plugin.settings.skimLight = value;
        await this.plugin.saveSettings();
      });
      this.addSwatch(text.inputEl, () => this.plugin.settings.skimLight);
    });
    new import_obsidian.Setting(containerEl).setName("\u7565\u8BFB\u989C\u8272\uFF08\u6DF1\u8272\u4E3B\u9898\uFF09").setDesc("\u9ED8\u8BA4 var(--text-faint)\u3002").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.skimDark).setValue(this.plugin.settings.skimDark).onChange(async (value) => {
        if (!isSafeColorValue(value)) return;
        this.plugin.settings.skimDark = value;
        await this.plugin.saveSettings();
      });
      this.addSwatch(text.inputEl, () => this.plugin.settings.skimDark);
    });
    new import_obsidian.Setting(containerEl).setName("\u6062\u590D\u9ED8\u8BA4\u989C\u8272").setDesc("\u56DB\u9879\u989C\u8272\u5168\u90E8\u91CD\u7F6E\u4E3A\u9ED8\u8BA4\u503C\u3002").addButton(
      (button) => button.setButtonText("\u91CD\u7F6E").onClick(async () => {
        this.plugin.settings = { ...DEFAULT_SETTINGS };
        await this.plugin.saveSettings();
        this.display();
      })
    );
    containerEl.createEl("h3", { text: "\u6570\u636E\u6587\u4EF6" });
    this.dataStatusEl = containerEl.createDiv();
    containerEl.createEl("h3", { text: "\u5931\u6548\u6761\u76EE" });
    this.invalidListEl = containerEl.createDiv();
    const cleanupRow = new import_obsidian.Setting(containerEl).setName("\u4E00\u952E\u6E05\u7406\u5931\u6548\u6761\u76EE").setDesc("\u4ECE reading-depth.json \u4E2D\u5220\u9664\u4E0A\u9762\u5217\u51FA\u7684\u5168\u90E8\u5931\u6548\u6761\u76EE\uFF08\u8BFB-\u6539-\u5199\u5408\u5E76\uFF0C\u4E0D\u5F71\u54CD\u5176\u4ED6\u6761\u76EE\uFF09\u3002");
    cleanupRow.addButton(
      (button) => button.setButtonText("\u6E05\u7406").onClick(async () => {
        var _a2;
        const result = await this.plugin.store.cleanupInvalidEntries();
        if (!result.ok) {
          this.plugin.notify((_a2 = result.error) != null ? _a2 : "\u6E05\u7406\u5931\u8D25");
        } else {
          this.plugin.notify(result.changed ? "\u5931\u6548\u6761\u76EE\u5DF2\u6E05\u7406\u3002" : "\u6CA1\u6709\u9700\u8981\u6E05\u7406\u7684\u6761\u76EE\u3002");
        }
        this.renderDataSection();
      })
    );
    containerEl.createEl("h3", { text: "\u8BF4\u660E" });
    const help = containerEl.createDiv();
    help.createEl("p", {
      text: "\u6E05\u5355\u4FDD\u5B58\u5728 vault \u6839\u76EE\u5F55 reading-depth.json\uFF1A\u7B14\u8BB0\u8DEF\u5F84 \u2192 \u6807\u9898\u6587\u672C \u2192 intensive\uFF08\u7CBE\u8BFB\uFF09/ skim\uFF08\u7565\u8BFB\uFF09\u3002\u6807\u9898\u6539\u540D\u540E\u6761\u76EE\u81EA\u52A8\u5931\u6548\u5E76\u51FA\u73B0\u5728\u4E0A\u65B9\u5217\u8868\uFF1B\u7B14\u8BB0\u6587\u4EF6\u6539\u540D/\u79FB\u52A8\u65F6\u8DEF\u5F84\u952E\u4F1A\u81EA\u52A8\u8DDF\u968F\u3002"
    });
    this.renderDataSection();
  }
  addSwatch(input, getColor) {
    const swatch = document.createElement("span");
    swatch.className = "rd-color-preview";
    const paint = () => {
      const value = getColor().trim();
      swatch.style.background = isSafeColorValue(value) && value.startsWith("#") ? value : "transparent";
    };
    paint();
    input.addEventListener("input", paint);
    input.insertAdjacentElement("afterend", swatch);
  }
  /** 渲染数据文件状态与失效条目列表（随 store 变化自动刷新）。 */
  renderDataSection() {
    const store = this.plugin.store;
    if (this.dataStatusEl) {
      this.dataStatusEl.empty();
      if (store.loadError) {
        const err = this.dataStatusEl.createDiv({ cls: "rd-settings-error" });
        err.setText(
          `reading-depth.json \u65E0\u6CD5\u89E3\u6790\uFF1A${store.loadError}
\u63D2\u4EF6\u4E0D\u4F1A\u5199\u5165\u8BE5\u6587\u4EF6\uFF0C\u4EE5\u514D\u8986\u76D6\u539F\u59CB\u5185\u5BB9\u3002\u8BF7\u624B\u5DE5\u4FEE\u590D\u540E\u91CD\u65B0\u6253\u5F00\u8BBE\u7F6E\u9875\u3002`
        );
      } else if (!store.existsOnDisk) {
        this.dataStatusEl.createEl("p", {
          text: "reading-depth.json \u5C1A\u4E0D\u5B58\u5728\u2014\u2014\u9996\u6B21\u4F7F\u7528\u5207\u6362\u547D\u4EE4\u6216\u8FC1\u79FB\u547D\u4EE4\u65F6\u4F1A\u81EA\u52A8\u521B\u5EFA\u3002"
        });
      } else {
        let files = 0;
        let entries = 0;
        for (const value of Object.values(store.data)) {
          files++;
          entries += Object.keys(value).length;
        }
        this.dataStatusEl.createEl("p", {
          text: `\u5DF2\u52A0\u8F7D\uFF1A${files} \u4E2A\u6587\u4EF6\u3001${entries} \u6761\u5212\u5206\u3002`
        });
      }
    }
    if (this.invalidListEl) {
      this.invalidListEl.empty();
      if (store.loadError) {
        this.invalidListEl.createEl("p", { text: "\uFF08\u6570\u636E\u6587\u4EF6\u635F\u574F\u671F\u95F4\u4E0D\u5224\u5B9A\u5931\u6548\u6761\u76EE\uFF09" });
        return;
      }
      const invalid = store.collectInvalidEntries();
      if (invalid.length === 0) {
        this.invalidListEl.createEl("p", { text: "\u6CA1\u6709\u5931\u6548\u6761\u76EE\u3002" });
        return;
      }
      for (const entry of invalid) {
        const row = this.invalidListEl.createDiv({ cls: "rd-invalid-entry" });
        const reason = entry.reason === "missing-file" ? "\u6587\u4EF6\u4E0D\u5B58\u5728" : "\u6807\u9898\u4E0D\u5B58\u5728";
        row.setText(`${entry.path} :: ${entry.key}\uFF08${entry.depth}\uFF0C${reason}\uFF09`);
      }
    }
  }
  hide() {
    var _a;
    (_a = this.unsubscribe) == null ? void 0 : _a.call(this);
    this.unsubscribe = null;
  }
};

// src/main.ts
var DEPTH_LABEL = { intensive: "\u7CBE\u8BFB", skim: "\u7565\u8BFB" };
function headingOccurrenceIndex(root) {
  var _a, _b;
  const all = [];
  for (const h of root.querySelectorAll("h1, h2, h3, h4, h5, h6")) all.push(h);
  all.sort((a, b) => {
    const pos = a.compareDocumentPosition(b);
    if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    return 0;
  });
  const occurrenceOf = /* @__PURE__ */ new Map();
  const counts = /* @__PURE__ */ new Map();
  for (const h of all) {
    const text = normalizeWhitespace((_a = h.textContent) != null ? _a : "");
    const n = ((_b = counts.get(text)) != null ? _b : 0) + 1;
    counts.set(text, n);
    occurrenceOf.set(h, n);
  }
  return occurrenceOf;
}
function locateSectionHeading(content, cursorLine) {
  const lines = content.split("\n");
  const all = scanAtxLines(lines.length, (i) => lines[i]);
  let target = null;
  for (const h of all) {
    if (h.line > cursorLine) break;
    target = h;
  }
  if (!target) return null;
  let occurrence = 0;
  for (const h of all) {
    if (h.normalized === target.normalized) occurrence++;
    if (h === target) break;
  }
  return { target, occurrence: Math.max(occurrence, 1) };
}
var ReadingDepthPlugin = class extends import_obsidian2.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.store = new DepthStore(this.app);
    this.outline = new OutlineColorer();
    this.colorVariables = null;
    this.reloadTimer = null;
  }
  notify(message) {
    new import_obsidian2.Notice(message);
  }
  async onload() {
    await this.loadSettings();
    this.colorVariables = installColorVariables(() => this.settings);
    await this.store.reload();
    this.store.onChange(() => this.refreshAll());
    this.registerEditorExtension(
      readingDepthExtension({
        lookupDepth: (path, text, occurrence) => this.store.lookupDepth(path, text, occurrence),
        pathForView: (view) => this.pathForView(view)
      })
    );
    this.registerMarkdownPostProcessor((el, ctx) => this.colorPreviewHeadings(el, ctx.sourcePath));
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (file.path === DATA_FILE) this.scheduleReload();
        else if (file instanceof import_obsidian2.TFile) this.store.invalidateNorms(file.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (file.path === DATA_FILE) this.scheduleReload();
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        if (file.path === DATA_FILE || oldPath === DATA_FILE) {
          this.scheduleReload();
          return;
        }
        this.store.invalidateNorms(oldPath);
        this.invalidateCmPaths();
        void this.store.renamePath(oldPath, file.path).then((result) => {
          if (!result.ok && result.error) {
            this.notify(`\u6E05\u5355\u8DEF\u5F84\u952E\u66F4\u65B0\u5931\u8D25\uFF1A${result.error}`);
          }
        });
      })
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file.path === DATA_FILE) this.scheduleReload();
      })
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (file instanceof import_obsidian2.TFile) this.store.invalidateNorms(file.path);
      })
    );
    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        this.outline.scanPanels();
        this.invalidateCmPaths();
      })
    );
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.outline.scanPanels();
        this.invalidateCmPaths();
      })
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => {
        this.outline.scanPanels();
        this.invalidateCmPaths();
      })
    );
    this.addCommand({
      id: "toggle-reading-depth",
      name: "\u5207\u6362\u5F53\u524D\u6807\u9898\u9605\u8BFB\u6DF1\u5EA6",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(import_obsidian2.MarkdownView);
        if (!view) return false;
        if (!checking) void this.toggleCurrentHeading(view);
        return true;
      }
    });
    this.addCommand({
      id: "migrate-heading-tags",
      name: "\u8FC1\u79FB #\u7CBE\u8BFB/#\u7565\u8BFB \u6807\u7B7E\u5230\u6E05\u5355",
      callback: () => void this.runMigration()
    });
    this.addSettingTab(new ReadingDepthSettingTab(this.app, this));
    this.app.workspace.onLayoutReady(() => {
      this.outline.attach(this.app, this.store);
      this.refreshAll();
    });
  }
  onunload() {
    var _a;
    (_a = this.colorVariables) == null ? void 0 : _a.dispose();
    this.outline.detach();
    if (this.reloadTimer !== null) clearTimeout(this.reloadTimer);
  }
  async loadSettings() {
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...await this.loadData()
    };
  }
  async saveSettings() {
    var _a;
    await this.saveData(this.settings);
    (_a = this.colorVariables) == null ? void 0 : _a.refresh();
  }
  /** 数据文件写入很快，防抖合并同步造成的连续 modify 事件。 */
  scheduleReload() {
    if (this.reloadTimer !== null) clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reloadTimer = null;
      void this.store.reload();
    }, 300);
  }
  /** 数据快照变化后的三处渲染刷新。 */
  refreshAll() {
    this.refreshEditors();
    this.rerenderPreviews();
    this.outline.scanPanels();
  }
  iterateMarkdownViews(fn) {
    for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
      const view = leaf.view;
      if (view) fn(view);
    }
  }
  /** CM 装饰重建：数据版本 effect 驱动。 */
  refreshEditors() {
    this.iterateMarkdownViews((view) => {
      var _a;
      const cm = (_a = view.editor) == null ? void 0 : _a.cm;
      cm == null ? void 0 : cm.dispatch({ effects: rdDataVersionEffect.of(this.store.version) });
    });
  }
  /** 切换笔记/重命名后让 CM 重新解析自己对应的文件路径。 */
  invalidateCmPaths() {
    this.iterateMarkdownViews((view) => {
      var _a;
      const cm = (_a = view.editor) == null ? void 0 : _a.cm;
      cm == null ? void 0 : cm.dispatch({ effects: rdInvalidatePathEffect.of(null) });
    });
  }
  /**
   * EditorView → 文件路径。不缓存：文件重命名后 view.file.path 变化，
   * 缓存会给重命名后的笔记继续用旧路径查清单；叶数量级很小，每次重建装饰
   * 时遍历一遍的成本可忽略（重建本身是全文档扫描）。
   */
  pathForView(cm) {
    let found = null;
    this.iterateMarkdownViews((view) => {
      var _a;
      if (found) return;
      if (((_a = view.editor) == null ? void 0 : _a.cm) === cm && view.file) {
        found = view.file.path;
      }
    });
    return found;
  }
  /** 阅读模式重渲染：优先官方 rerender()（Obsidian 1.9+），退化到 legacy renderer.rerender。 */
  rerenderPreviews() {
    this.iterateMarkdownViews((view) => {
      var _a;
      const preview = view.previewMode;
      if (typeof (preview == null ? void 0 : preview.rerender) === "function") preview.rerender(true);
      else if (typeof ((_a = preview == null ? void 0 : preview.renderer) == null ? void 0 : _a.rerender) === "function") preview.renderer.rerender(true);
    });
  }
  /**
   * 阅读模式 postprocessor：给命中清单的标题元素加类。
   * occurrence 不能依赖 chunk 间的计数状态（重渲染后残留会错位），
   * 因此每次都按 DOM 顺序索引同一渲染根容器内的全部标题再计算——
   * 幂等，与 chunk 边界和重渲染时机无关。
   */
  colorPreviewHeadings(el, sourcePath) {
    var _a, _b, _c;
    if (!this.store.data[sourcePath]) return;
    const headings = [];
    for (const h of el.querySelectorAll("h1, h2, h3, h4, h5, h6")) headings.push(h);
    if (headings.length === 0) return;
    const root = (_a = el.closest(".markdown-preview-view")) != null ? _a : el;
    const occurrenceOf = headingOccurrenceIndex(root);
    for (const heading of headings) {
      const text = normalizeWhitespace((_b = heading.textContent) != null ? _b : "");
      if (text.length === 0) continue;
      const occurrence = (_c = occurrenceOf.get(heading)) != null ? _c : 1;
      const depth = this.store.lookupDepth(sourcePath, text, occurrence);
      heading.classList.remove("rd-intensive", "rd-skim");
      if (depth === "intensive") heading.classList.add("rd-intensive");
      else if (depth === "skim") heading.classList.add("rd-skim");
    }
  }
  /**
   * 切换命令：光标所在行向前找最近的 ATX 标题（所在章节语义），
   * 按 无 → 精读 → 略读 → 无 循环写回清单。阅读模式下没有光标，
   * 退回文件第一个标题仍然不符合直觉——阅读模式提示去编辑模式执行。
   */
  async toggleCurrentHeading(view) {
    var _a;
    const file = view.file;
    if (!file) {
      this.notify("\u5F53\u524D\u6CA1\u6709\u6253\u5F00\u7684\u7B14\u8BB0\u3002");
      return;
    }
    if (this.store.loadError) {
      this.notify("reading-depth.json \u5DF2\u635F\u574F\uFF0C\u5DF2\u62D2\u7EDD\u5199\u5165\u3002\u8BF7\u5148\u624B\u5DE5\u4FEE\u590D\u3002");
      return;
    }
    if (view.getMode() === "preview") {
      this.notify("\u8BF7\u5728\u7F16\u8F91\u6A21\u5F0F\uFF08\u5149\u6807\u5728\u67D0\u4E2A\u7AE0\u8282\u5185\uFF09\u6267\u884C\u5207\u6362\u547D\u4EE4\u3002");
      return;
    }
    const editor = view.editor;
    if (!editor || typeof editor.getValue !== "function") {
      this.notify("\u7F16\u8F91\u5668\u4E0D\u53EF\u7528\uFF0C\u65E0\u6CD5\u5B9A\u4F4D\u5F53\u524D\u6807\u9898\u3002");
      return;
    }
    const located = locateSectionHeading(editor.getValue(), editor.getCursor().line);
    if (!located) {
      this.notify("\u5149\u6807\u4E4B\u524D\u6CA1\u6709\u6807\u9898\uFF0C\u65E0\u6CD5\u786E\u5B9A\u7AE0\u8282\u3002");
      return;
    }
    const { target, occurrence } = located;
    const key = entryKeyFor(target.normalized, occurrence);
    const current = this.store.lookupDepth(file.path, target.normalized, occurrence);
    let next = null;
    if (current === null) next = "intensive";
    else if (current === "intensive") next = "skim";
    const result = await this.store.mutate([{ path: file.path, key, depth: next }]);
    if (!result.ok) {
      this.notify((_a = result.error) != null ? _a : "\u5199\u5165\u5931\u8D25\u3002");
      return;
    }
    const label = next === null ? "\u65E0" : DEPTH_LABEL[next];
    this.notify(`\u300C${target.rawText}\u300D\u2192 ${label}`);
  }
  /** 迁移命令入口：先扫描，再用确认弹窗展示 dry-run 报告。 */
  async runMigration() {
    const scan = await scanVaultForMigration(this.app);
    if (scan.hits.length === 0) {
      this.notify("\u6CA1\u6709\u627E\u5230\u6807\u9898\u884C\u5C3E\u5E26 #\u7CBE\u8BFB/#\u7565\u8BFB \u6807\u7B7E\u7684\u7B14\u8BB0\u3002");
      return;
    }
    const adapter = this.app.vault.adapter;
    const currentRaw = await adapter.exists(DATA_FILE) ? await adapter.read(DATA_FILE) : null;
    const diff = diffScanAgainstData(scan.matches, currentRaw);
    new MigrationModal(this.app, this, scan, diff).open();
  }
};
var MigrationModal = class extends import_obsidian2.Modal {
  constructor(app, plugin, scan, diff) {
    super(app);
    this.plugin = plugin;
    this.scan = scan;
    this.diff = diff;
    this.running = false;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h3", { text: "\u8FC1\u79FB #\u7CBE\u8BFB/#\u7565\u8BFB \u6807\u7B7E" });
    const report = contentEl.createDiv({ cls: "rd-migration-report" });
    const lines = [];
    lines.push(
      `\u626B\u63CF\u7ED3\u679C\uFF1A${this.scan.fileCount} \u4E2A\u6587\u4EF6\uFF0C\u7CBE\u8BFB ${this.scan.intensiveCount} \u8282\uFF0C\u7565\u8BFB ${this.scan.skimCount} \u8282\uFF08\u5171 ${this.scan.hits.length} \u6761\uFF09`
    );
    if (this.diff.parseError) {
      lines.push(`\u26A0 \u73B0\u6709 reading-depth.json \u635F\u574F\uFF1A${this.diff.parseError}`);
      lines.push("  \u8FC1\u79FB\u4E0D\u4F1A\u5199\u5165\u6E05\u5355\uFF0C\u8BF7\u5148\u4FEE\u590D\u6216\u5220\u9664\u8BE5\u6587\u4EF6\u3002");
    } else {
      lines.push(
        this.diff.matchesExisting ? "\u4E0E\u73B0\u6709\u6E05\u5355\u5BF9\u6BD4\uFF1A\u626B\u63CF\u7ED3\u679C\u5DF2\u5168\u90E8\u5305\u542B \u2713" : `\u4E0E\u73B0\u6709\u6E05\u5355\u5BF9\u6BD4\uFF1A${this.diff.missingOrMismatched.length} \u6761\u7F3A\u5931\u6216\u4E0D\u4E00\u81F4\uFF0C\u5C06\u5408\u5E76\u5199\u5165`
      );
      if (this.diff.extraInJson.length > 0) {
        lines.push(`  \u6E05\u5355\u4E2D\u53E6\u6709 ${this.diff.extraInJson.length} \u6761\u65E0\u5BF9\u5E94\u6807\u7B7E\u7684\u6761\u76EE\uFF08\u4FDD\u7559\u4E0D\u52A8\uFF09`);
      }
    }
    lines.push("");
    lines.push("\u786E\u8BA4\u540E\u5C06\uFF1A\u2460 \u5907\u4EFD\u88AB\u6539\u6587\u4EF6\u5230 reading-depth-backup/<\u65F6\u95F4\u6233>/");
    lines.push("           \u2461 \u5220\u9664\u6807\u9898\u884C\u5C3E\u7684 #\u7CBE\u8BFB/#\u7565\u8BFB \u6807\u7B7E");
    lines.push("           \u2462 \u628A\u626B\u63CF\u7ED3\u679C\u5408\u5E76\u8FDB reading-depth.json");
    report.setText(lines.join("\n"));
    if (this.diff.missingOrMismatched.length > 0) {
      const detail = contentEl.createDiv({ cls: "rd-migration-report" });
      detail.setText(
        this.diff.missingOrMismatched.slice(0, 20).map((m) => {
          var _a;
          return `${m.path} :: ${m.key}\uFF08\u626B\u63CF=${m.scanned}\uFF0C\u73B0\u6709=${(_a = m.existing) != null ? _a : "\u65E0"}\uFF09`;
        }).join("\n") + (this.diff.missingOrMismatched.length > 20 ? `
\u2026\u2026 \u5171 ${this.diff.missingOrMismatched.length} \u6761` : "")
      );
    }
    const row = contentEl.createDiv({ cls: "rd-confirm-buttons" });
    const confirm = row.createEl("button", { text: "\u786E\u8BA4\u8FC1\u79FB", cls: "mod-warning" });
    const cancel = row.createEl("button", { text: "\u53D6\u6D88" });
    if (this.diff.parseError) {
      confirm.disabled = true;
    }
    cancel.addEventListener("click", () => this.close());
    confirm.addEventListener("click", () => {
      if (this.running) return;
      this.running = true;
      confirm.disabled = true;
      confirm.setText("\u8FC1\u79FB\u4E2D\u2026");
      void this.execute().then((summary) => {
        confirm.setText("\u5DF2\u5B8C\u6210");
        contentEl.createDiv({ cls: "rd-migration-report" }).setText(summary);
      });
    });
  }
  async execute() {
    var _a;
    const apply = await removeTagsWithBackup(this.app, this.scan.hits);
    const lines = [];
    lines.push(
      `\u5907\u4EFD ${apply.backedUpFiles} \u4E2A\u6587\u4EF6 \u2192 ${apply.backupDir}/
\u5220\u9664\u6807\u7B7E ${apply.removedTags} \u5904\uFF08\u6539\u5199 ${apply.modifiedFiles} \u4E2A\u6587\u4EF6\uFF09`
    );
    if (apply.errors.length > 0) {
      lines.push(`\u26A0 ${apply.errors.length} \u4E2A\u9519\u8BEF\uFF1A`);
      lines.push(apply.errors.slice(0, 10).join("\n"));
    }
    const edits = this.scan.hits.filter((hit) => apply.removedKeys.has(`${hit.path}:${hit.line}`)).map((hit) => ({ path: hit.path, key: hit.key, depth: hit.depth }));
    if (edits.length > 0) {
      const merged = await this.plugin.store.mutate(edits);
      if (!merged.ok) {
        lines.push(`\u26A0 \u6E05\u5355\u5408\u5E76\u5931\u8D25\uFF1A${(_a = merged.error) != null ? _a : "\u672A\u77E5\u9519\u8BEF"}`);
      } else if (merged.changed) {
        lines.push("\u6E05\u5355\u5408\u5E76\uFF1A\u5DF2\u5199\u5165");
      } else {
        lines.push("\u6E05\u5355\u5408\u5E76\uFF1A\u5185\u5BB9\u672A\u53D8\u5316\uFF08\u672C\u5C31\u4E00\u81F4\uFF09");
      }
    }
    return lines.join("\n");
  }
  onClose() {
    this.contentEl.empty();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIE1vZGFsLCBOb3RpY2UsIFBsdWdpbiwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyByZERhdGFWZXJzaW9uRWZmZWN0LCByZEludmFsaWRhdGVQYXRoRWZmZWN0LCByZWFkaW5nRGVwdGhFeHRlbnNpb24gfSBmcm9tIFwiLi9jbS1leHRlbnNpb25cIjtcbmltcG9ydCB7IERBVEFfRklMRSwgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBkaWZmU2NhbkFnYWluc3REYXRhLCBlbnRyeUtleUZvciwgbm9ybWFsaXplV2hpdGVzcGFjZSB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5BdHhMaW5lcyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB7IHJlbW92ZVRhZ3NXaXRoQmFja3VwLCBzY2FuVmF1bHRGb3JNaWdyYXRpb24gfSBmcm9tIFwiLi9taWdyYXRpb25cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uU2NhbiB9IGZyb20gXCIuL21pZ3JhdGlvblwiO1xuaW1wb3J0IHsgT3V0bGluZUNvbG9yZXIgfSBmcm9tIFwiLi9vdXRsaW5lXCI7XG5pbXBvcnQgdHlwZSB7IENvbG9yVmFyaWFibGVIYW5kbGUsIFJlYWRpbmdEZXB0aFNldHRpbmdzIH0gZnJvbSBcIi4vc2V0dGluZ3NcIjtcbmltcG9ydCB7XG5cdERFRkFVTFRfU0VUVElOR1MsXG5cdGluc3RhbGxDb2xvclZhcmlhYmxlcyxcblx0UmVhZGluZ0RlcHRoU2V0dGluZ1RhYixcbn0gZnJvbSBcIi4vc2V0dGluZ3NcIjtcblxuY29uc3QgREVQVEhfTEFCRUw6IFJlY29yZDxEZXB0aCwgc3RyaW5nPiA9IHsgaW50ZW5zaXZlOiBcIlx1N0NCRVx1OEJGQlwiLCBza2ltOiBcIlx1NzU2NVx1OEJGQlwiIH07XG5cbmludGVyZmFjZSBFZGl0b3JXaXRoQ20gZXh0ZW5kcyBFZGl0b3Ige1xuXHRjbT86IEVkaXRvclZpZXc7XG59XG5cbi8qKlxuICogXHU2MzA5IERPTSBcdTk4N0FcdTVFOEZcdTdEMjJcdTVGMTVcdTVCQjlcdTU2NjhcdTUxODVcdTUxNjhcdTkwRThcdTY4MDdcdTk4OThcdUZGMENcdThGRDRcdTU2REVcdTZCQ0ZcdTRFMkFcdTY4MDdcdTk4OThcdTUxNDNcdTdEMjBcdTc2ODRcdTUxRkFcdTczQjBcdTZCMjFcdTVFOEZcdUZGMDhcdTU0MENcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdTdCMkNcdTUxRTBcdTZCMjFcdUZGMDlcdTMwMDJcbiAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NzY4NCBvY2N1cnJlbmNlIFx1NzUzMVx1NkI2NFx1OEJBMVx1N0I5N1x1RkYxQVx1NEUwRSBjaHVuayBcdThGQjlcdTc1NENcdTMwMDFcdTkxQ0RcdTZFMzJcdTY3RDNcdTY1RjZcdTY3M0FcdTVCOENcdTUxNjhcdTY1RTBcdTUxNzNcdUZGMENcdTVFNDJcdTdCNDlcdTMwMDJcbiAqL1xuZnVuY3Rpb24gaGVhZGluZ09jY3VycmVuY2VJbmRleChyb290OiBIVE1MRWxlbWVudCk6IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPiB7XG5cdGNvbnN0IGFsbDogSFRNTEVsZW1lbnRbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IGggb2Ygcm9vdC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcImgxLCBoMiwgaDMsIGg0LCBoNSwgaDZcIikpIGFsbC5wdXNoKGgpO1xuXHRhbGwuc29ydCgoYSwgYikgPT4ge1xuXHRcdGNvbnN0IHBvcyA9IGEuY29tcGFyZURvY3VtZW50UG9zaXRpb24oYik7XG5cdFx0aWYgKHBvcyAmIE5vZGUuRE9DVU1FTlRfUE9TSVRJT05fUFJFQ0VESU5HKSByZXR1cm4gMTtcblx0XHRpZiAocG9zICYgTm9kZS5ET0NVTUVOVF9QT1NJVElPTl9GT0xMT1dJTkcpIHJldHVybiAtMTtcblx0XHRyZXR1cm4gMDtcblx0fSk7XG5cdGNvbnN0IG9jY3VycmVuY2VPZiA9IG5ldyBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4oKTtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0Zm9yIChjb25zdCBoIG9mIGFsbCkge1xuXHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGgudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KHRleHQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KHRleHQsIG4pO1xuXHRcdG9jY3VycmVuY2VPZi5zZXQoaCwgbik7XG5cdH1cblx0cmV0dXJuIG9jY3VycmVuY2VPZjtcbn1cblxuLyoqXG4gKiBcdTVCOUFcdTRGNERcdTMwMENcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTdBRTBcdTgyODJcdTMwMERcdTc2ODRcdTY4MDdcdTk4OThcdUZGMUFcdTUxNjhcdTY1ODdcdTYyNkJcdTYzQ0ZcdTU0MEVcdTUzRDZcdTUxNDlcdTY4MDdcdTg4NENcdTRFNEJcdTUyNERcdUZGMDhcdTU0MkJcdUZGMDlcdTc2ODRcdTY3MDBcdTU0MEVcdTRFMDBcdTRFMkEgQVRYIFx1NjgwN1x1OTg5OFx1RkYwQ1xuICogb2NjdXJyZW5jZSBcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMDhcdTUxNDlcdTY4MDdcdTU0MEVcdTk3NjJcdTUzRUZcdTgwRkRcdThGRDhcdTY3MDlcdTU0MENcdTY1ODdcdTY3MkNcdTY4MDdcdTk4OThcdUZGMDlcdTMwMDJcbiAqL1xuZnVuY3Rpb24gbG9jYXRlU2VjdGlvbkhlYWRpbmcoXG5cdGNvbnRlbnQ6IHN0cmluZyxcblx0Y3Vyc29yTGluZTogbnVtYmVyLFxuKTogeyB0YXJnZXQ6IFJldHVyblR5cGU8dHlwZW9mIHNjYW5BdHhMaW5lcz5bbnVtYmVyXTsgb2NjdXJyZW5jZTogbnVtYmVyIH0gfCBudWxsIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCBhbGwgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRsZXQgdGFyZ2V0OiAodHlwZW9mIGFsbClbbnVtYmVyXSB8IG51bGwgPSBudWxsO1xuXHRmb3IgKGNvbnN0IGggb2YgYWxsKSB7XG5cdFx0aWYgKGgubGluZSA+IGN1cnNvckxpbmUpIGJyZWFrO1xuXHRcdHRhcmdldCA9IGg7XG5cdH1cblx0aWYgKCF0YXJnZXQpIHJldHVybiBudWxsO1xuXHRsZXQgb2NjdXJyZW5jZSA9IDA7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5ub3JtYWxpemVkID09PSB0YXJnZXQubm9ybWFsaXplZCkgb2NjdXJyZW5jZSsrO1xuXHRcdGlmIChoID09PSB0YXJnZXQpIGJyZWFrO1xuXHR9XG5cdHJldHVybiB7IHRhcmdldCwgb2NjdXJyZW5jZTogTWF0aC5tYXgob2NjdXJyZW5jZSwgMSkgfTtcbn1cblxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBSZWFkaW5nRGVwdGhQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0cmVhZG9ubHkgc3RvcmUgPSBuZXcgRGVwdGhTdG9yZSh0aGlzLmFwcCk7XG5cdHByaXZhdGUgcmVhZG9ubHkgb3V0bGluZSA9IG5ldyBPdXRsaW5lQ29sb3JlcigpO1xuXHRwcml2YXRlIGNvbG9yVmFyaWFibGVzOiBDb2xvclZhcmlhYmxlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgcmVsb2FkVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQge1xuXHRcdG5ldyBOb3RpY2UobWVzc2FnZSk7XG5cdH1cblxuXHRhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0YXdhaXQgdGhpcy5sb2FkU2V0dGluZ3MoKTtcblx0XHR0aGlzLmNvbG9yVmFyaWFibGVzID0gaW5zdGFsbENvbG9yVmFyaWFibGVzKCgpID0+IHRoaXMuc2V0dGluZ3MpO1xuXG5cdFx0YXdhaXQgdGhpcy5zdG9yZS5yZWxvYWQoKTtcblx0XHR0aGlzLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVmcmVzaEFsbCgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFZGl0b3JFeHRlbnNpb24oXG5cdFx0XHRyZWFkaW5nRGVwdGhFeHRlbnNpb24oe1xuXHRcdFx0XHRsb29rdXBEZXB0aDogKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpID0+IHRoaXMuc3RvcmUubG9va3VwRGVwdGgocGF0aCwgdGV4dCwgb2NjdXJyZW5jZSksXG5cdFx0XHRcdHBhdGhGb3JWaWV3OiAodmlldykgPT4gdGhpcy5wYXRoRm9yVmlldyh2aWV3KSxcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiB0aGlzLmNvbG9yUHJldmlld0hlYWRpbmdzKGVsLCBjdHguc291cmNlUGF0aCkpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJtb2RpZnlcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdGVsc2UgaWYgKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgdGhpcy5zdG9yZS5pbnZhbGlkYXRlTm9ybXMoZmlsZS5wYXRoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJkZWxldGVcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwicmVuYW1lXCIsIChmaWxlLCBvbGRQYXRoKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSB8fCBvbGRQYXRoID09PSBEQVRBX0ZJTEUpIHtcblx0XHRcdFx0XHR0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKG9sZFBhdGgpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHRcdHZvaWQgdGhpcy5zdG9yZS5yZW5hbWVQYXRoKG9sZFBhdGgsIGZpbGUucGF0aCkudGhlbigocmVzdWx0KSA9PiB7XG5cdFx0XHRcdFx0aWYgKCFyZXN1bHQub2sgJiYgcmVzdWx0LmVycm9yKSB7XG5cdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHtyZXN1bHQuZXJyb3J9YCk7XG5cdFx0XHRcdFx0fVxuXHRcdFx0XHR9KTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJjcmVhdGVcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUub24oXCJjaGFuZ2VkXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAud29ya3NwYWNlLm9uKFwiYWN0aXZlLWxlYWYtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJsYXlvdXQtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJmaWxlLW9wZW5cIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcInRvZ2dsZS1yZWFkaW5nLWRlcHRoXCIsXG5cdFx0XHRuYW1lOiBcIlx1NTIwN1x1NjM2Mlx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiLFxuXHRcdFx0Y2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpO1xuXHRcdFx0XHRpZiAoIXZpZXcpIHJldHVybiBmYWxzZTtcblx0XHRcdFx0aWYgKCFjaGVja2luZykgdm9pZCB0aGlzLnRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXcpO1xuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHRcdH0sXG5cdFx0fSk7XG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcIm1pZ3JhdGUtaGVhZGluZy10YWdzXCIsXG5cdFx0XHRuYW1lOiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU1MjMwXHU2RTA1XHU1MzU1XCIsXG5cdFx0XHRjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJ1bk1pZ3JhdGlvbigpLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cblx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG5cdFx0XHR0aGlzLm91dGxpbmUuYXR0YWNoKHRoaXMuYXBwLCB0aGlzLnN0b3JlKTtcblx0XHRcdHRoaXMucmVmcmVzaEFsbCgpO1xuXHRcdH0pO1xuXHR9XG5cblx0b251bmxvYWQoKTogdm9pZCB7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8uZGlzcG9zZSgpO1xuXHRcdHRoaXMub3V0bGluZS5kZXRhY2goKTtcblx0XHRpZiAodGhpcy5yZWxvYWRUaW1lciAhPT0gbnVsbCkgY2xlYXJUaW1lb3V0KHRoaXMucmVsb2FkVGltZXIpO1xuXHR9XG5cblx0YXN5bmMgbG9hZFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHRoaXMuc2V0dGluZ3MgPSB7XG5cdFx0XHQuLi5ERUZBVUxUX1NFVFRJTkdTLFxuXHRcdFx0Li4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UmVhZGluZ0RlcHRoU2V0dGluZ3M+IHwgbnVsbCksXG5cdFx0fTtcblx0fVxuXG5cdGFzeW5jIHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuXHRcdHRoaXMuY29sb3JWYXJpYWJsZXM/LnJlZnJlc2goKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTUxOTlcdTUxNjVcdTVGODhcdTVGRUJcdUZGMENcdTk2MzJcdTYyOTZcdTU0MDhcdTVFNzZcdTU0MENcdTZCNjVcdTkwMjBcdTYyMTBcdTc2ODRcdThGREVcdTdFRUQgbW9kaWZ5IFx1NEU4Qlx1NEVGNlx1MzAwMiAqL1xuXHRwcml2YXRlIHNjaGVkdWxlUmVsb2FkKCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdFx0dGhpcy5yZWxvYWRUaW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0dGhpcy5yZWxvYWRUaW1lciA9IG51bGw7XG5cdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0fSwgMzAwKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdTU0MEVcdTc2ODRcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUyMzdcdTY1QjBcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoQWxsKCk6IHZvaWQge1xuXHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHR9XG5cblx0cHJpdmF0ZSBpdGVyYXRlTWFya2Rvd25WaWV3cyhmbjogKHZpZXc6IE1hcmtkb3duVmlldykgPT4gdm9pZCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwibWFya2Rvd25cIikpIHtcblx0XHRcdGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgTWFya2Rvd25WaWV3O1xuXHRcdFx0aWYgKHZpZXcpIGZuKHZpZXcpO1xuXHRcdH1cblx0fVxuXG5cdC8qKiBDTSBcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdUZGMUFcdTY1NzBcdTYzNkVcdTcyNDhcdTY3MkMgZWZmZWN0IFx1OUE3MVx1NTJBOFx1MzAwMiAqL1xuXHRwcml2YXRlIHJlZnJlc2hFZGl0b3JzKCk6IHZvaWQge1xuXHRcdHRoaXMuaXRlcmF0ZU1hcmtkb3duVmlld3MoKHZpZXcpID0+IHtcblx0XHRcdGNvbnN0IGNtID0gKHZpZXcuZWRpdG9yIGFzIEVkaXRvcldpdGhDbSB8IHVuZGVmaW5lZCk/LmNtO1xuXHRcdFx0Y20/LmRpc3BhdGNoKHsgZWZmZWN0czogcmREYXRhVmVyc2lvbkVmZmVjdC5vZih0aGlzLnN0b3JlLnZlcnNpb24pIH0pO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqIFx1NTIwN1x1NjM2Mlx1N0IxNFx1OEJCMC9cdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdThCQTkgQ00gXHU5MUNEXHU2NUIwXHU4OUUzXHU2NzkwXHU4MUVBXHU1REYxXHU1QkY5XHU1RTk0XHU3Njg0XHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyICovXG5cdHByaXZhdGUgaW52YWxpZGF0ZUNtUGF0aHMoKTogdm9pZCB7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZEludmFsaWRhdGVQYXRoRWZmZWN0Lm9mKG51bGwpIH0pO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIEVkaXRvclZpZXcgXHUyMTkyIFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1MzAwMlx1NEUwRFx1N0YxM1x1NUI1OFx1RkYxQVx1NjU4N1x1NEVGNlx1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRSB2aWV3LmZpbGUucGF0aCBcdTUzRDhcdTUzMTZcdUZGMENcblx0ICogXHU3RjEzXHU1QjU4XHU0RjFBXHU3RUQ5XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU3Njg0XHU3QjE0XHU4QkIwXHU3RUU3XHU3RUVEXHU3NTI4XHU2NUU3XHU4REVGXHU1Rjg0XHU2N0U1XHU2RTA1XHU1MzU1XHVGRjFCXHU1M0Y2XHU2NTcwXHU5MUNGXHU3RUE3XHU1Rjg4XHU1QzBGXHVGRjBDXHU2QkNGXHU2QjIxXHU5MUNEXHU1RUZBXHU4OEM1XHU5OTcwXG5cdCAqIFx1NjVGNlx1OTA0RFx1NTM4Nlx1NEUwMFx1OTA0RFx1NzY4NFx1NjIxMFx1NjcyQ1x1NTNFRlx1NUZGRFx1NzU2NVx1RkYwOFx1OTFDRFx1NUVGQVx1NjcyQ1x1OEVBQlx1NjYyRlx1NTE2OFx1NjU4N1x1Njg2M1x1NjI2Qlx1NjNDRlx1RkYwOVx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBwYXRoRm9yVmlldyhjbTogRWRpdG9yVmlldyk6IHN0cmluZyB8IG51bGwge1xuXHRcdGxldCBmb3VuZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0aWYgKGZvdW5kKSByZXR1cm47XG5cdFx0XHRpZiAoKHZpZXcuZWRpdG9yIGFzIEVkaXRvcldpdGhDbSB8IHVuZGVmaW5lZCk/LmNtID09PSBjbSAmJiB2aWV3LmZpbGUpIHtcblx0XHRcdFx0Zm91bmQgPSB2aWV3LmZpbGUucGF0aDtcblx0XHRcdH1cblx0XHR9KTtcblx0XHRyZXR1cm4gZm91bmQ7XG5cdH1cblxuXHQvKiogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU5MUNEXHU2RTMyXHU2N0QzXHVGRjFBXHU0RjE4XHU1MTQ4XHU1Qjk4XHU2NUI5IHJlcmVuZGVyKClcdUZGMDhPYnNpZGlhbiAxLjkrXHVGRjA5XHVGRjBDXHU5MDAwXHU1MzE2XHU1MjMwIGxlZ2FjeSByZW5kZXJlci5yZXJlbmRlclx1MzAwMiAqL1xuXHRwcml2YXRlIHJlcmVuZGVyUHJldmlld3MoKTogdm9pZCB7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Ly8gU0FGRVRZOiBNYXJrZG93blByZXZpZXdWaWV3IFx1N0M3Qlx1NTc4Qlx1NThGMFx1NjYwRVx1NkVERVx1NTQwRVx1NEU4RVx1NUI5RVx1NzNCMFx1MjAxNFx1MjAxNHJlcmVuZGVyKCkgXHU1Qjk4XHU2NUI5XHU2NUI5XHU2Q0Q1XG5cdFx0XHQvLyBcdTRFMEUgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyIFx1OTBGRFx1NTcyOFx1OEZEMFx1ODg0Q1x1NjVGNlx1NEY3Rlx1NzUyOFx1NTkxQVx1NUU3NFx1RkYxQlx1NEUyNFx1ODAwNVx1OTBGRFx1N0YzQVx1NTkzMVx1NjVGNlx1OTc1OVx1OUVEOFx1OERGM1x1OEZDN1x1MzAwMlxuXHRcdFx0Y29uc3QgcHJldmlldyA9IHZpZXcucHJldmlld01vZGUgYXMgdW5rbm93biBhcyB7XG5cdFx0XHRcdHJlcmVuZGVyPzogKGZvcmNlPzogYm9vbGVhbikgPT4gdm9pZDtcblx0XHRcdFx0cmVuZGVyZXI/OiB7IHJlcmVuZGVyPzogKGZvcmNlPzogYm9vbGVhbikgPT4gdm9pZCB9O1xuXHRcdFx0fTtcblx0XHRcdGlmICh0eXBlb2YgcHJldmlldz8ucmVyZW5kZXIgPT09IFwiZnVuY3Rpb25cIikgcHJldmlldy5yZXJlbmRlcih0cnVlKTtcblx0XHRcdGVsc2UgaWYgKHR5cGVvZiBwcmV2aWV3Py5yZW5kZXJlcj8ucmVyZW5kZXIgPT09IFwiZnVuY3Rpb25cIikgcHJldmlldy5yZW5kZXJlci5yZXJlbmRlcih0cnVlKTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgcG9zdHByb2Nlc3Nvclx1RkYxQVx1N0VEOVx1NTQ3RFx1NEUyRFx1NkUwNVx1NTM1NVx1NzY4NFx1NjgwN1x1OTg5OFx1NTE0M1x1N0QyMFx1NTJBMFx1N0M3Qlx1MzAwMlxuXHQgKiBvY2N1cnJlbmNlIFx1NEUwRFx1ODBGRFx1NEY5RFx1OEQ1NiBjaHVuayBcdTk1RjRcdTc2ODRcdThCQTFcdTY1NzBcdTcyQjZcdTYwMDFcdUZGMDhcdTkxQ0RcdTZFMzJcdTY3RDNcdTU0MEVcdTZCOEJcdTc1NTlcdTRGMUFcdTk1MTlcdTRGNERcdUZGMDlcdUZGMENcblx0ICogXHU1NkUwXHU2QjY0XHU2QkNGXHU2QjIxXHU5MEZEXHU2MzA5IERPTSBcdTk4N0FcdTVFOEZcdTdEMjJcdTVGMTVcdTU0MENcdTRFMDBcdTZFMzJcdTY3RDNcdTY4MzlcdTVCQjlcdTU2NjhcdTUxODVcdTc2ODRcdTUxNjhcdTkwRThcdTY4MDdcdTk4OThcdTUxOERcdThCQTFcdTdCOTdcdTIwMTRcdTIwMTRcblx0ICogXHU1RTQyXHU3QjQ5XHVGRjBDXHU0RTBFIGNodW5rIFx1OEZCOVx1NzU0Q1x1NTQ4Q1x1OTFDRFx1NkUzMlx1NjdEM1x1NjVGNlx1NjczQVx1NjVFMFx1NTE3M1x1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBjb2xvclByZXZpZXdIZWFkaW5ncyhlbDogSFRNTEVsZW1lbnQsIHNvdXJjZVBhdGg6IHN0cmluZyk6IHZvaWQge1xuXHRcdGlmICghdGhpcy5zdG9yZS5kYXRhW3NvdXJjZVBhdGhdKSByZXR1cm47XG5cdFx0Y29uc3QgaGVhZGluZ3M6IEhUTUxFbGVtZW50W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGggb2YgZWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oXCJoMSwgaDIsIGgzLCBoNCwgaDUsIGg2XCIpKSBoZWFkaW5ncy5wdXNoKGgpO1xuXHRcdGlmIChoZWFkaW5ncy5sZW5ndGggPT09IDApIHJldHVybjtcblx0XHRjb25zdCByb290ID0gKGVsLmNsb3Nlc3QoXCIubWFya2Rvd24tcHJldmlldy12aWV3XCIpID8/IGVsKSBhcyBIVE1MRWxlbWVudDtcblx0XHRjb25zdCBvY2N1cnJlbmNlT2YgPSBoZWFkaW5nT2NjdXJyZW5jZUluZGV4KHJvb3QpO1xuXHRcdGZvciAoY29uc3QgaGVhZGluZyBvZiBoZWFkaW5ncykge1xuXHRcdFx0Y29uc3QgdGV4dCA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UoaGVhZGluZy50ZXh0Q29udGVudCA/PyBcIlwiKTtcblx0XHRcdGlmICh0ZXh0Lmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gb2NjdXJyZW5jZU9mLmdldChoZWFkaW5nKSA/PyAxO1xuXHRcdFx0Y29uc3QgZGVwdGggPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHNvdXJjZVBhdGgsIHRleHQsIG9jY3VycmVuY2UpO1xuXHRcdFx0aGVhZGluZy5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaGVhZGluZy5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdUZGMUFcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTg4NENcdTU0MTFcdTUyNERcdTYyN0VcdTY3MDBcdThGRDFcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwOFx1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1OEJFRFx1NEU0OVx1RkYwOVx1RkYwQ1xuXHQgKiBcdTYzMDkgXHU2NUUwIFx1MjE5MiBcdTdDQkVcdThCRkIgXHUyMTkyIFx1NzU2NVx1OEJGQiBcdTIxOTIgXHU2NUUwIFx1NUZBQVx1NzNBRlx1NTE5OVx1NTZERVx1NkUwNVx1NTM1NVx1MzAwMlx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NEUwQlx1NkNBMVx1NjcwOVx1NTE0OVx1NjgwN1x1RkYwQ1xuXHQgKiBcdTkwMDBcdTU2REVcdTY1ODdcdTRFRjZcdTdCMkNcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdTRFQ0RcdTcxMzZcdTRFMERcdTdCMjZcdTU0MDhcdTc2RjRcdTg5QzlcdTIwMTRcdTIwMTRcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYzRDBcdTc5M0FcdTUzQkJcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTYyNjdcdTg4NENcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgYXN5bmMgdG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldzogTWFya2Rvd25WaWV3KTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgZmlsZSA9IHZpZXcuZmlsZTtcblx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1RjUzXHU1MjREXHU2Q0ExXHU2NzA5XHU2MjUzXHU1RjAwXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodGhpcy5zdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwicmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHZpZXcuZ2V0TW9kZSgpID09PSBcInByZXZpZXdcIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdThCRjdcdTU3MjhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDhcdTUxNDlcdTY4MDdcdTU3MjhcdTY3RDBcdTRFMkFcdTdBRTBcdTgyODJcdTUxODVcdUZGMDlcdTYyNjdcdTg4NENcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGVkaXRvciA9IHZpZXcuZWRpdG9yO1xuXHRcdGlmICghZWRpdG9yIHx8IHR5cGVvZiBlZGl0b3IuZ2V0VmFsdWUgIT09IFwiZnVuY3Rpb25cIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTdGMTZcdThGOTFcdTU2NjhcdTRFMERcdTUzRUZcdTc1MjhcdUZGMENcdTY1RTBcdTZDRDVcdTVCOUFcdTRGNERcdTVGNTNcdTUyNERcdTY4MDdcdTk4OThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxvY2F0ZWQgPSBsb2NhdGVTZWN0aW9uSGVhZGluZyhlZGl0b3IuZ2V0VmFsdWUoKSwgZWRpdG9yLmdldEN1cnNvcigpLmxpbmUpO1xuXHRcdGlmICghbG9jYXRlZCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTUxNDlcdTY4MDdcdTRFNEJcdTUyNERcdTZDQTFcdTY3MDlcdTY4MDdcdTk4OThcdUZGMENcdTY1RTBcdTZDRDVcdTc4NkVcdTVCOUFcdTdBRTBcdTgyODJcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IHsgdGFyZ2V0LCBvY2N1cnJlbmNlIH0gPSBsb2NhdGVkO1xuXHRcdGNvbnN0IGtleSA9IGVudHJ5S2V5Rm9yKHRhcmdldC5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRjb25zdCBjdXJyZW50ID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChmaWxlLnBhdGgsIHRhcmdldC5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRsZXQgbmV4dDogRGVwdGggfCBudWxsID0gbnVsbDtcblx0XHRpZiAoY3VycmVudCA9PT0gbnVsbCkgbmV4dCA9IFwiaW50ZW5zaXZlXCI7XG5cdFx0ZWxzZSBpZiAoY3VycmVudCA9PT0gXCJpbnRlbnNpdmVcIikgbmV4dCA9IFwic2tpbVwiO1xuXHRcdGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMuc3RvcmUubXV0YXRlKFt7IHBhdGg6IGZpbGUucGF0aCwga2V5LCBkZXB0aDogbmV4dCB9XSk7XG5cdFx0aWYgKCFyZXN1bHQub2spIHtcblx0XHRcdHRoaXMubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NTE5OVx1NTE2NVx1NTkzMVx1OEQyNVx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgbGFiZWwgPSBuZXh0ID09PSBudWxsID8gXCJcdTY1RTBcIiA6IERFUFRIX0xBQkVMW25leHRdO1xuXHRcdHRoaXMubm90aWZ5KGBcdTMwMEMke3RhcmdldC5yYXdUZXh0fVx1MzAwRFx1MjE5MiAke2xhYmVsfWApO1xuXHR9XG5cblx0LyoqIFx1OEZDMVx1NzlGQlx1NTQ3RFx1NEVFNFx1NTE2NVx1NTNFM1x1RkYxQVx1NTE0OFx1NjI2Qlx1NjNDRlx1RkYwQ1x1NTE4RFx1NzUyOFx1Nzg2RVx1OEJBNFx1NUYzOVx1N0E5N1x1NUM1NVx1NzkzQSBkcnktcnVuIFx1NjJBNVx1NTQ0QVx1MzAwMiAqL1xuXHRwcml2YXRlIGFzeW5jIHJ1bk1pZ3JhdGlvbigpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRjb25zdCBzY2FuID0gYXdhaXQgc2NhblZhdWx0Rm9yTWlncmF0aW9uKHRoaXMuYXBwKTtcblx0XHRpZiAoc2Nhbi5oaXRzLmxlbmd0aCA9PT0gMCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTZDQTFcdTY3MDlcdTYyN0VcdTUyMzBcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NFx1N0IxNFx1OEJCMFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Ly8gU0FGRVRZOiBcdTRFMEUgZGF0YS1zdG9yZSBcdTRFMDBcdTgxRjRcdUZGMENhZGFwdGVyIFx1NzY4NCBleGlzdHMvcmVhZCBcdTY2MkZcdTVCOThcdTY1QjlcdTY1ODdcdTY4NjNcdTUzMTYgQVBJXHUzMDAyXG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyB7XG5cdFx0XHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0XHRcdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHRcdH07XG5cdFx0Y29uc3QgY3VycmVudFJhdyA9IChhd2FpdCBhZGFwdGVyLmV4aXN0cyhEQVRBX0ZJTEUpKSA/IGF3YWl0IGFkYXB0ZXIucmVhZChEQVRBX0ZJTEUpIDogbnVsbDtcblx0XHRjb25zdCBkaWZmID0gZGlmZlNjYW5BZ2FpbnN0RGF0YShzY2FuLm1hdGNoZXMsIGN1cnJlbnRSYXcpO1xuXHRcdG5ldyBNaWdyYXRpb25Nb2RhbCh0aGlzLmFwcCwgdGhpcywgc2NhbiwgZGlmZikub3BlbigpO1xuXHR9XG59XG5cbi8qKlxuICogXHU4RkMxXHU3OUZCXHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHVGRjFBXHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHVGRjA4XHU4QkExXHU2NTcwXHUzMDAxXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU3Njg0XHU1QkY5XHU2QkQ0XHUzMDAxXHU1REVFXHU1RjAyXHU2NjBFXHU3RUM2XHVGRjA5XHVGRjBDXG4gKiBcdTc4NkVcdThCQTRcdTU0MEVcdTYyNjdcdTg4NENcdTMwMENcdTU5MDdcdTRFRkQgXHUyMTkyIFx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RSBcdTIxOTIgXHU1NDA4XHU1RTc2XHU4RkRCXHU2RTA1XHU1MzU1XHUzMDBEXHUzMDAyXHU2MjY3XHU4ODRDXHU3RUQzXHU2NzlDXHU1MzlGXHU1NzMwXHU1QzU1XHU3OTNBXHVGRjBDXHU0RTBEXHU4MUVBXHU1MkE4XHU1MTczXHU3QTk3XHUzMDAyXG4gKi9cbmNsYXNzIE1pZ3JhdGlvbk1vZGFsIGV4dGVuZHMgTW9kYWwge1xuXHRwcml2YXRlIHJ1bm5pbmcgPSBmYWxzZTtcblxuXHRjb25zdHJ1Y3Rvcihcblx0XHRhcHA6IGltcG9ydChcIm9ic2lkaWFuXCIpLkFwcCxcblx0XHRwcml2YXRlIHJlYWRvbmx5IHBsdWdpbjogUmVhZGluZ0RlcHRoUGx1Z2luLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgc2NhbjogTWlncmF0aW9uU2Nhbixcblx0XHRwcml2YXRlIHJlYWRvbmx5IGRpZmY6IFJldHVyblR5cGU8dHlwZW9mIGRpZmZTY2FuQWdhaW5zdERhdGE+LFxuXHQpIHtcblx0XHRzdXBlcihhcHApO1xuXHR9XG5cblx0b25PcGVuKCk6IHZvaWQge1xuXHRcdGNvbnN0IHsgY29udGVudEVsIH0gPSB0aGlzO1xuXHRcdGNvbnRlbnRFbC5lbXB0eSgpO1xuXHRcdGNvbnRlbnRFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdThGQzFcdTc5RkIgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiIH0pO1xuXG5cdFx0Y29uc3QgcmVwb3J0ID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1taWdyYXRpb24tcmVwb3J0XCIgfSk7XG5cdFx0Y29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdUZGMUEke3RoaXMuc2Nhbi5maWxlQ291bnR9IFx1NEUyQVx1NjU4N1x1NEVGNlx1RkYwQ1x1N0NCRVx1OEJGQiAke3RoaXMuc2Nhbi5pbnRlbnNpdmVDb3VudH0gXHU4MjgyXHVGRjBDXHU3NTY1XHU4QkZCICR7dGhpcy5zY2FuLnNraW1Db3VudH0gXHU4MjgyXHVGRjA4XHU1MTcxICR7dGhpcy5zY2FuLmhpdHMubGVuZ3RofSBcdTY3NjFcdUZGMDlgLFxuXHRcdCk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU3M0IwXHU2NzA5IHJlYWRpbmctZGVwdGguanNvbiBcdTYzNUZcdTU3NEZcdUZGMUEke3RoaXMuZGlmZi5wYXJzZUVycm9yfWApO1xuXHRcdFx0bGluZXMucHVzaChcIiAgXHU4RkMxXHU3OUZCXHU0RTBEXHU0RjFBXHU1MTk5XHU1MTY1XHU2RTA1XHU1MzU1XHVGRjBDXHU4QkY3XHU1MTQ4XHU0RkVFXHU1OTBEXHU2MjE2XHU1MjIwXHU5NjY0XHU4QkU1XHU2NTg3XHU0RUY2XHUzMDAyXCIpO1xuXHRcdH0gZWxzZSB7XG5cdFx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0XHR0aGlzLmRpZmYubWF0Y2hlc0V4aXN0aW5nXG5cdFx0XHRcdFx0PyBcIlx1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NUJGOVx1NkJENFx1RkYxQVx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1NURGMlx1NTE2OFx1OTBFOFx1NTMwNVx1NTQyQiBcdTI3MTNcIlxuXHRcdFx0XHRcdDogYFx1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NUJGOVx1NkJENFx1RkYxQSR7dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RofSBcdTY3NjFcdTdGM0FcdTU5MzFcdTYyMTZcdTRFMERcdTRFMDBcdTgxRjRcdUZGMENcdTVDMDZcdTU0MDhcdTVFNzZcdTUxOTlcdTUxNjVgLFxuXHRcdFx0KTtcblx0XHRcdGlmICh0aGlzLmRpZmYuZXh0cmFJbkpzb24ubGVuZ3RoID4gMCkge1xuXHRcdFx0XHRsaW5lcy5wdXNoKGAgIFx1NkUwNVx1NTM1NVx1NEUyRFx1NTNFNlx1NjcwOSAke3RoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGh9IFx1Njc2MVx1NjVFMFx1NUJGOVx1NUU5NFx1NjgwN1x1N0I3RVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NEZERFx1NzU1OVx1NEUwRFx1NTJBOFx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRsaW5lcy5wdXNoKFwiXCIpO1xuXHRcdGxpbmVzLnB1c2goXCJcdTc4NkVcdThCQTRcdTU0MEVcdTVDMDZcdUZGMUFcdTI0NjAgXHU1OTA3XHU0RUZEXHU4OEFCXHU2NTM5XHU2NTg3XHU0RUY2XHU1MjMwIHJlYWRpbmctZGVwdGgtYmFja3VwLzxcdTY1RjZcdTk1RjRcdTYyMzM+L1wiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjEgXHU1MjIwXHU5NjY0XHU2ODA3XHU5ODk4XHU4ODRDXHU1QzNFXHU3Njg0ICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcIik7XG5cdFx0bGluZXMucHVzaChcIiAgICAgICAgICAgXHUyNDYyIFx1NjI4QVx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1NTQwOFx1NUU3Nlx1OEZEQiByZWFkaW5nLWRlcHRoLmpzb25cIik7XG5cdFx0cmVwb3J0LnNldFRleHQobGluZXMuam9pbihcIlxcblwiKSk7XG5cblx0XHRpZiAodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3QgZGV0YWlsID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1taWdyYXRpb24tcmVwb3J0XCIgfSk7XG5cdFx0XHRkZXRhaWwuc2V0VGV4dChcblx0XHRcdFx0dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWRcblx0XHRcdFx0XHQuc2xpY2UoMCwgMjApXG5cdFx0XHRcdFx0Lm1hcCgobSkgPT4gYCR7bS5wYXRofSA6OiAke20ua2V5fVx1RkYwOFx1NjI2Qlx1NjNDRj0ke20uc2Nhbm5lZH1cdUZGMENcdTczQjBcdTY3MDk9JHttLmV4aXN0aW5nID8/IFwiXHU2NUUwXCJ9XHVGRjA5YClcblx0XHRcdFx0XHQuam9pbihcIlxcblwiKSArXG5cdFx0XHRcdFx0KHRoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkLmxlbmd0aCA+IDIwXG5cdFx0XHRcdFx0XHQ/IGBcXG5cdTIwMjZcdTIwMjYgXHU1MTcxICR7dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RofSBcdTY3NjFgXG5cdFx0XHRcdFx0XHQ6IFwiXCIpLFxuXHRcdFx0KTtcblx0XHR9XG5cblx0XHRjb25zdCByb3cgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLWNvbmZpcm0tYnV0dG9uc1wiIH0pO1xuXHRcdGNvbnN0IGNvbmZpcm0gPSByb3cuY3JlYXRlRWwoXCJidXR0b25cIiwgeyB0ZXh0OiBcIlx1Nzg2RVx1OEJBNFx1OEZDMVx1NzlGQlwiLCBjbHM6IFwibW9kLXdhcm5pbmdcIiB9KTtcblx0XHRjb25zdCBjYW5jZWwgPSByb3cuY3JlYXRlRWwoXCJidXR0b25cIiwgeyB0ZXh0OiBcIlx1NTNENlx1NkQ4OFwiIH0pO1xuXHRcdGlmICh0aGlzLmRpZmYucGFyc2VFcnJvcikge1xuXHRcdFx0Y29uZmlybS5kaXNhYmxlZCA9IHRydWU7XG5cdFx0fVxuXHRcdGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4gdGhpcy5jbG9zZSgpKTtcblx0XHRjb25maXJtLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB7XG5cdFx0XHRpZiAodGhpcy5ydW5uaW5nKSByZXR1cm47XG5cdFx0XHR0aGlzLnJ1bm5pbmcgPSB0cnVlO1xuXHRcdFx0Y29uZmlybS5kaXNhYmxlZCA9IHRydWU7XG5cdFx0XHRjb25maXJtLnNldFRleHQoXCJcdThGQzFcdTc5RkJcdTRFMkRcdTIwMjZcIik7XG5cdFx0XHR2b2lkIHRoaXMuZXhlY3V0ZSgpLnRoZW4oKHN1bW1hcnkpID0+IHtcblx0XHRcdFx0Y29uZmlybS5zZXRUZXh0KFwiXHU1REYyXHU1QjhDXHU2MjEwXCIpO1xuXHRcdFx0XHRjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KS5zZXRUZXh0KHN1bW1hcnkpO1xuXHRcdFx0fSk7XG5cdFx0fSk7XG5cdH1cblxuXHRwcml2YXRlIGFzeW5jIGV4ZWN1dGUoKTogUHJvbWlzZTxzdHJpbmc+IHtcblx0XHRjb25zdCBhcHBseSA9IGF3YWl0IHJlbW92ZVRhZ3NXaXRoQmFja3VwKHRoaXMuYXBwLCB0aGlzLnNjYW4uaGl0cyk7XG5cdFx0Y29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTU5MDdcdTRFRkQgJHthcHBseS5iYWNrZWRVcEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjYgXHUyMTkyICR7YXBwbHkuYmFja3VwRGlyfS9cXG5cdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgJHthcHBseS5yZW1vdmVkVGFnc30gXHU1OTA0XHVGRjA4XHU2NTM5XHU1MTk5ICR7YXBwbHkubW9kaWZpZWRGaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmIChhcHBseS5lcnJvcnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwICR7YXBwbHkuZXJyb3JzLmxlbmd0aH0gXHU0RTJBXHU5NTE5XHU4QkVGXHVGRjFBYCk7XG5cdFx0XHRsaW5lcy5wdXNoKGFwcGx5LmVycm9ycy5zbGljZSgwLCAxMCkuam9pbihcIlxcblwiKSk7XG5cdFx0fVxuXHRcdC8vIFx1NTNFQVx1NjcwOVx1NjIxMFx1NTI5Rlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NzY4NFx1Njc2MVx1NzZFRVx1NjI0RFx1NTQwOFx1NUU3Nlx1OEZEQlx1NkUwNVx1NTM1NVx1RkYwQ1x1OTA3Rlx1NTE0RFx1NkUwNVx1NTM1NVx1NjMwN1x1NTQxMVx1NEVDRFx1NjcwOVx1NjgwN1x1N0I3RVx1NzY4NFx1NjgwN1x1OTg5OFx1MzAwMlxuXHRcdC8vIHJlbW92ZWRLZXlzIFx1NzUzMVx1OEZDMVx1NzlGQlx1NjI2N1x1ODg0Q1x1OEZDN1x1N0EwQlx1N0NCRVx1Nzg2RVx1OEJCMFx1NUY1NVx1RkYwOHBhdGg6bGluZVx1RkYwOVx1RkYwQ1x1NEUwRFx1OTc2MFx1ODlFM1x1Njc5MFx1OTUxOVx1OEJFRlx1NjU4N1x1NjcyQ1x1NTNDRFx1NjNBOFx1MzAwMlxuXHRcdGNvbnN0IGVkaXRzID0gdGhpcy5zY2FuLmhpdHNcblx0XHRcdC5maWx0ZXIoKGhpdCkgPT4gYXBwbHkucmVtb3ZlZEtleXMuaGFzKGAke2hpdC5wYXRofToke2hpdC5saW5lfWApKVxuXHRcdFx0Lm1hcCgoaGl0KSA9PiAoeyBwYXRoOiBoaXQucGF0aCwga2V5OiBoaXQua2V5LCBkZXB0aDogaGl0LmRlcHRoIGFzIERlcHRoIH0pKTtcblx0XHRpZiAoZWRpdHMubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3QgbWVyZ2VkID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKGVkaXRzKTtcblx0XHRcdGlmICghbWVyZ2VkLm9rKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTU5MzFcdThEMjVcdUZGMUEke21lcmdlZC5lcnJvciA/PyBcIlx1NjcyQVx1NzdFNVx1OTUxOVx1OEJFRlwifWApO1xuXHRcdFx0fSBlbHNlIGlmIChtZXJnZWQuY2hhbmdlZCkge1xuXHRcdFx0XHRsaW5lcy5wdXNoKFwiXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHVGRjFBXHU1REYyXHU1MTk5XHU1MTY1XCIpO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGluZXMucHVzaChcIlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1RkYxQVx1NTE4NVx1NUJCOVx1NjcyQVx1NTNEOFx1NTMxNlx1RkYwOFx1NjcyQ1x1NUMzMVx1NEUwMFx1ODFGNFx1RkYwOVwiKTtcblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdH1cblxuXHRvbkNsb3NlKCk6IHZvaWQge1xuXHRcdHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIExpdmUgUHJldmlld1x1RkYwOFx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1RkYwOVx1NEUwQVx1ODI3Mlx1RkYxQUNvZGVNaXJyb3IgNiBWaWV3UGx1Z2luXHVGRjBDXHU2MzA5IEFUWCBcdTY4MDdcdTk4OThcdTg4NENcbiAqIFx1NzY4NFx1ODg0Q1x1N0VBNyBkZWNvcmF0aW9uIFx1NEUwQVx1ODI3Mlx1MzAwMlx1NTE2OFx1NjU4N1x1Njg2M1x1NjI2Qlx1NjNDRlx1NEUwMFx1NkIyMVx1NEVFNVx1NkI2M1x1Nzg2RVx1NTkwNFx1NzQwNiBmcm9udG1hdHRlci9cdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcbiAqIFx1NEUwRVx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1NzY4NFx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1RkYxQlx1NjI2Qlx1NjNDRlx1OTAzQlx1OEY5MVx1NEUwRSBtYXJrZG93bi1zY2FuLnRzIFx1NTQwQ1x1NkU5MFx1NEY0Nlx1NEUwRFx1NEY5RFx1OEQ1Nlx1NjU4N1x1NEVGNiBJT1x1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEV4dGVuc2lvbiB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHsgUmFuZ2VTZXRCdWlsZGVyLCBTdGF0ZUVmZmVjdCwgU3RhdGVGaWVsZCB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHR5cGUgeyBEZWNvcmF0aW9uU2V0LCBQbHVnaW5WYWx1ZSwgVmlld1VwZGF0ZSB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyBEZWNvcmF0aW9uLCBFZGl0b3JWaWV3LCBWaWV3UGx1Z2luIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuQXR4TGluZXMgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5cbi8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTcyNDhcdTY3MkNcdUZGMUFcdTUxOTlcdTUxNjUvXHU1OTE2XHU5MEU4XHU0RkVFXHU2NTM5XHU1NDBFXHU5MDEyXHU1ODlFXHVGRjBDXHU5QTcxXHU1MkE4XHU4OEM1XHU5OTcwXHU5MUNEXHU1RUZBXHUzMDAyICovXG5leHBvcnQgY29uc3QgcmREYXRhVmVyc2lvbkVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudW1iZXI+KCk7XG5cbi8qKiBcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTg5RTNcdTY3OTBcdTdGMTNcdTVCNThcdTU5MzFcdTY1NDhcdTRGRTFcdTUzRjdcdUZGMUFcdTUyMDdcdTYzNjJcdTdCMTRcdThCQjAvXHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU4OUU2XHU1M0QxXHU5MUNEXHU2NUIwXHU4OUUzXHU2NzkwXHU1RjUzXHU1MjREXHU2NTg3XHU0RUY2XHUzMDAyICovXG5leHBvcnQgY29uc3QgcmRJbnZhbGlkYXRlUGF0aEVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudWxsPigpO1xuXG5leHBvcnQgdHlwZSBMb29rdXBEZXB0aEZuID0gKHBhdGg6IHN0cmluZywgbm9ybWFsaXplZFRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKSA9PiBEZXB0aCB8IG51bGw7XG5leHBvcnQgdHlwZSBQYXRoRm9yVmlld0ZuID0gKHZpZXc6IEVkaXRvclZpZXcpID0+IHN0cmluZyB8IG51bGw7XG5cbmludGVyZmFjZSBTY2FuQ29uZmlnIHtcblx0bG9va3VwRGVwdGg6IExvb2t1cERlcHRoRm47XG5cdHBhdGhGb3JWaWV3OiBQYXRoRm9yVmlld0ZuO1xufVxuXG5jb25zdCB2ZXJzaW9uRmllbGQgPSBTdGF0ZUZpZWxkLmRlZmluZTxudW1iZXI+KHtcblx0Y3JlYXRlOiAoKSA9PiAwLFxuXHR1cGRhdGUodmFsdWUsIHRyKSB7XG5cdFx0Zm9yIChjb25zdCBlZmZlY3Qgb2YgdHIuZWZmZWN0cykge1xuXHRcdFx0aWYgKGVmZmVjdC5pcyhyZERhdGFWZXJzaW9uRWZmZWN0KSkgcmV0dXJuIGVmZmVjdC52YWx1ZTtcblx0XHR9XG5cdFx0cmV0dXJuIHZhbHVlO1xuXHR9LFxufSk7XG5cbmNvbnN0IGludmFsaWRhdGVGaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkSW52YWxpZGF0ZVBhdGhFZmZlY3QpKSByZXR1cm4gdmFsdWUgKyAxO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuY29uc3QgaW50ZW5zaXZlTGluZSA9IERlY29yYXRpb24ubGluZSh7IGNsYXNzOiBcInJkLWludGVuc2l2ZVwiIH0pO1xuY29uc3Qgc2tpbUxpbmUgPSBEZWNvcmF0aW9uLmxpbmUoeyBjbGFzczogXCJyZC1za2ltXCIgfSk7XG5cbi8qKlxuICogXHU3NTI4XHU1MTcxXHU0RUFCXHU3Njg0IHNjYW5BdHhMaW5lcyBcdTYyNkJcdTYzQ0YgQ00gVGV4dCBcdTVFNzZcdTRFQTdcdTUxRkFcdTY4MDdcdTk4OThcdTg4NENcdTg4QzVcdTk5NzBcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU1RkM1XHU5ODdCXHU2MzA5XHU1MTY4XHU2NTg3XHU4QkExXHU2NTcwXHVGRjBDXHU1NkUwXHU2QjY0XHU2MjZCXHU2M0NGXHU4MzAzXHU1NkY0XHU2NjJGXHU2NTc0XHU0RTJBXHU2NTg3XHU2ODYzXHU4MDBDXHU5NzVFXHU1M0VGXHU4OUM2XHU1MzNBXHVGRjFCXG4gKiBcdTY4MDdcdTk4OThcdTg4NENcdTUzRUFcdTY3MDlcdTg4QzVcdTk5NzBcdThGOTNcdTUxRkFcdTc2ODRcdTg4NENcdTY1NzBcdTY2MkZcdTY4MDdcdTk4OThcdTkxQ0ZcdTdFQTdcdUZGMENcdTU5MjdcdTY1ODdcdTY4NjNcdTYyMTBcdTY3MkNcdTUzRUZcdTYzQTVcdTUzRDdcdTMwMDJcbiAqL1xuZnVuY3Rpb24gYnVpbGREZWNvcmF0aW9ucyh2aWV3OiBFZGl0b3JWaWV3LCBjb25maWc6IFNjYW5Db25maWcpOiBEZWNvcmF0aW9uU2V0IHtcblx0Y29uc3QgZG9jID0gdmlldy5zdGF0ZS5kb2M7XG5cdGNvbnN0IHBhdGggPSBjb25maWcucGF0aEZvclZpZXcodmlldyk7XG5cdGNvbnN0IGJ1aWxkZXIgPSBuZXcgUmFuZ2VTZXRCdWlsZGVyPERlY29yYXRpb24+KCk7XG5cdGlmICghcGF0aCkgcmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG5cblx0Y29uc3QgaGVhZGluZ3MgPSBzY2FuQXR4TGluZXMoZG9jLmxpbmVzLCAoaSkgPT4gZG9jLmxpbmUoaSArIDEpLnRleHQpO1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQoaGVhZGluZy5ub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChoZWFkaW5nLm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGRlcHRoID0gY29uZmlnLmxvb2t1cERlcHRoKHBhdGgsIGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0aWYgKGRlcHRoICE9PSBcImludGVuc2l2ZVwiICYmIGRlcHRoICE9PSBcInNraW1cIikgY29udGludWU7XG5cdFx0Ly8gQ00gXHU4ODRDXHU1M0Y3IDEtYmFzZWRcdUZGMENcdTYyNkJcdTYzQ0ZcdTdEMjJcdTVGMTUgMC1iYXNlZFx1MzAwMlxuXHRcdGNvbnN0IGxpbmUgPSBkb2MubGluZShoZWFkaW5nLmxpbmUgKyAxKTtcblx0XHRidWlsZGVyLmFkZChsaW5lLmZyb20sIGxpbmUuZnJvbSwgZGVwdGggPT09IFwiaW50ZW5zaXZlXCIgPyBpbnRlbnNpdmVMaW5lIDogc2tpbUxpbmUpO1xuXHR9XG5cdHJldHVybiBidWlsZGVyLmZpbmlzaCgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVhZGluZ0RlcHRoRXh0ZW5zaW9uKGNvbmZpZzogU2NhbkNvbmZpZyk6IEV4dGVuc2lvbiB7XG5cdGNvbnN0IHBsdWdpbiA9IFZpZXdQbHVnaW4uZnJvbUNsYXNzKFxuXHRcdGNsYXNzIGltcGxlbWVudHMgUGx1Z2luVmFsdWUge1xuXHRcdFx0ZGVjb3JhdGlvbnM6IERlY29yYXRpb25TZXQ7XG5cdFx0XHRwcml2YXRlIGJ1aWx0VmVyc2lvbiA9IC0xO1xuXHRcdFx0cHJpdmF0ZSBidWlsdEludmFsaWRhdGlvbiA9IC0xO1xuXG5cdFx0XHRjb25zdHJ1Y3Rvcih2aWV3OiBFZGl0b3JWaWV3KSB7XG5cdFx0XHRcdHRoaXMuZGVjb3JhdGlvbnMgPSB0aGlzLnJlYnVpbGQodmlldyk7XG5cdFx0XHR9XG5cblx0XHRcdHVwZGF0ZSh1cGRhdGU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcblx0XHRcdFx0Y29uc3QgdmVyc2lvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZCh2ZXJzaW9uRmllbGQpO1xuXHRcdFx0XHRjb25zdCBpbnZhbGlkYXRpb24gPSB1cGRhdGUuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0aWYgKFxuXHRcdFx0XHRcdHVwZGF0ZS5kb2NDaGFuZ2VkIHx8XG5cdFx0XHRcdFx0dmVyc2lvbiAhPT0gdGhpcy5idWlsdFZlcnNpb24gfHxcblx0XHRcdFx0XHRpbnZhbGlkYXRpb24gIT09IHRoaXMuYnVpbHRJbnZhbGlkYXRpb25cblx0XHRcdFx0KSB7XG5cdFx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh1cGRhdGUudmlldyk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblxuXHRcdFx0cHJpdmF0ZSByZWJ1aWxkKHZpZXc6IEVkaXRvclZpZXcpOiBEZWNvcmF0aW9uU2V0IHtcblx0XHRcdFx0dGhpcy5idWlsdFZlcnNpb24gPSB2aWV3LnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdHRoaXMuYnVpbHRJbnZhbGlkYXRpb24gPSB2aWV3LnN0YXRlLmZpZWxkKGludmFsaWRhdGVGaWVsZCk7XG5cdFx0XHRcdHJldHVybiBidWlsZERlY29yYXRpb25zKHZpZXcsIGNvbmZpZyk7XG5cdFx0XHR9XG5cdFx0fSxcblx0XHR7IGRlY29yYXRpb25zOiAodikgPT4gdi5kZWNvcmF0aW9ucyB9LFxuXHQpO1xuXHRyZXR1cm4gW3ZlcnNpb25GaWVsZCwgaW52YWxpZGF0ZUZpZWxkLCBwbHVnaW5dO1xufVxuIiwgIi8qKlxuICogcmVhZGluZy1kZXB0aCBcdTdFQUZcdTkwM0JcdThGOTFcdTY4MzhcdTVGQzNcdUZGMUFcdTY1NzBcdTYzNkVcdTZBMjFcdTU3OEJcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTMwMDFcdTk1MkVcdTg5RTNcdTY3OTBcdTMwMDFcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMVxuICogXHU4RkMxXHU3OUZCXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU3Njg0XHU1QkY5XHU2QkQ0XHUzMDAyXHU0RTBEXHU0RjlEXHU4RDU2IE9ic2lkaWFuIC8gRE9NXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cblxuZXhwb3J0IHR5cGUgRGVwdGggPSBcImludGVuc2l2ZVwiIHwgXCJza2ltXCI7XG5cbi8qKiBcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIChcdTY4MDdcdTk4OThcdTk1MkUgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMDJcdTY4MDdcdTk4OThcdTk1MkVcdTRFM0FcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdUZGMENcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTVFMjYgYCNOYCBcdTU0MEVcdTdGMDBcdTMwMDIgKi9cbmV4cG9ydCB0eXBlIERlcHRoRGF0YSA9IFJlY29yZDxzdHJpbmcsIFJlY29yZDxzdHJpbmcsIERlcHRoPj47XG5cbmV4cG9ydCBjb25zdCBERVBUSF9DWUNMRTogKERlcHRoIHwgbnVsbClbXSA9IFtudWxsLCBcImludGVuc2l2ZVwiLCBcInNraW1cIl07XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTZcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdUZGMUFcdTUzOEJcdTdGMjlcdTYyNDBcdTY3MDlcdThGREVcdTdFRURcdTdBN0FcdTc2N0RcdTRFM0FcdTUzNTVcdTRFMkFcdTdBN0FcdTY4M0NcdTVFNzZcdTUzQkJcdTk5OTZcdTVDM0VcdTdBN0FcdTc2N0RcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVXaGl0ZXNwYWNlKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBzLnJlcGxhY2UoL1xccysvZywgXCIgXCIpLnRyaW0oKTtcbn1cblxuY29uc3QgT0NDX1NVRkZJWCA9IC9eKC4qPykoPzojKFxcZCspKSQvO1xuXG4vKipcbiAqIFx1NjI4QVx1NkUwNVx1NTM1NVx1OTUyRVx1ODlFM1x1Njc5MFx1NEUzQSB7IHRleHQsIG9jY3VycmVuY2UgfVx1MzAwMlxuICoga25vd25Ob3Jtc1x1RkYxQVx1OEJFNVx1NjU4N1x1NEVGNlx1NjI0MFx1NjcwOVx1NjgwN1x1OTg5OFx1RkYwOFx1ODlDNFx1ODMwM1x1NTMxNlx1NTQwRVx1RkYwOVx1NzY4NFx1NjU4N1x1NjcyQ1x1OTZDNlx1NTQwOFx1MzAwMlxuICogXHU4OUM0XHU1MjE5XHVGRjFBXG4gKiAgMS4gXHU5NTJFXHU2NTc0XHU0RjUzXHU4MEZEXHU3NkY0XHU2M0E1XHU1MzM5XHU5MTREXHU2N0QwXHU0RTJBXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU2NUY2XHVGRjBDXHU2MzA5XHU1QjU3XHU5NzYyXHU5NTJFXHU1OTA0XHU3NDA2XHVGRjA4b2NjdXJyZW5jZSAxXHVGRjA5XHUyMDE0XHUyMDE0XG4gKiAgICAgXHU3QjE0XHU4QkIwXHU5MUNDXHU3NzFGXHU3Njg0XHU1QjU4XHU1NzI4XHUzMDBDeHgjMlx1MzAwRFx1OEZEOVx1NjgzN1x1NzY4NFx1NjgwN1x1OTg5OFx1NjVGNlx1NEYxOFx1NTE0OFx1NUI1N1x1OTc2Mlx1NTMzOVx1OTE0RFx1RkYxQlxuICogIDIuIFx1NTQyNlx1NTIxOVx1ODJFNVx1OTUyRVx1NEVFNSBgIzxcdTY1NzBcdTVCNTc+YCBcdTdFRDNcdTVDM0VcdUZGMENcdTUyNjVcdTYzODlcdTU0MEVcdTdGMDBcdUZGMENcdTY1NzBcdTVCNTdcdTUzNzNcdTdCMkNcdTUxRTBcdTZCMjFcdTUxRkFcdTczQjBcdUZGMUJcbiAqICAzLiBcdTU0MjZcdTUyMTlcdTYzMDlcdTg4RjhcdTY1ODdcdTY3MkNcdTU5MDRcdTc0MDZcdUZGMENvY2N1cnJlbmNlIDFcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlc29sdmVFbnRyeUtleShcblx0a2V5OiBzdHJpbmcsXG5cdGtub3duTm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiB7IHRleHQ6IHN0cmluZzsgb2NjdXJyZW5jZTogbnVtYmVyIH0ge1xuXHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZShrZXkpO1xuXHRpZiAoa25vd25Ob3Jtcy5oYXMobm9ybSkpIHtcblx0XHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG5cdH1cblx0Y29uc3QgbSA9IE9DQ19TVUZGSVguZXhlYyhub3JtKTtcblx0aWYgKG0pIHtcblx0XHRjb25zdCBiYXNlID0gbVsxXTtcblx0XHRjb25zdCBuID0gcGFyc2VJbnQobVsyXSwgMTApO1xuXHRcdGlmIChiYXNlLmxlbmd0aCA+IDAgJiYgbiA+PSAyKSB7XG5cdFx0XHRyZXR1cm4geyB0ZXh0OiBub3JtYWxpemVXaGl0ZXNwYWNlKGJhc2UpLCBvY2N1cnJlbmNlOiBuIH07XG5cdFx0fVxuXHR9XG5cdHJldHVybiB7IHRleHQ6IG5vcm0sIG9jY3VycmVuY2U6IDEgfTtcbn1cblxuLyoqIFx1NzUxRlx1NjIxMFx1NUI1OFx1NTBBOFx1OTUyRVx1RkYxQVx1N0IyQyAxIFx1NkIyMVx1NTFGQVx1NzNCMFx1NEUwRFx1NUUyNlx1NTQwRVx1N0YwMFx1RkYwQ1x1N0IyQyBOIFx1NkIyMVx1RkYwOE5cdTIyNjUyXHVGRjA5XHU1RTI2IGAjTmBcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbnRyeUtleUZvcih0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IHN0cmluZyB7XG5cdGNvbnN0IG5vcm0gPSBub3JtYWxpemVXaGl0ZXNwYWNlKHRleHQpO1xuXHRyZXR1cm4gb2NjdXJyZW5jZSA+PSAyID8gYCR7bm9ybX0jJHtvY2N1cnJlbmNlfWAgOiBub3JtO1xufVxuXG4vKiogXHU2REYxXHU1RUE2XHU1MDNDXHU1NDA4XHU2Q0Q1XHU2NUY2XHU4RkQ0XHU1NkRFXHU1QjgzXHVGRjBDXHU1NDI2XHU1MjE5IG51bGxcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBhc0RlcHRoKHY6IHVua25vd24pOiBEZXB0aCB8IG51bGwge1xuXHRyZXR1cm4gdiA9PT0gXCJpbnRlbnNpdmVcIiB8fCB2ID09PSBcInNraW1cIiA/IHYgOiBudWxsO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBhcnNlZERlcHRoRmlsZSB7XG5cdC8qKiBcdTdFRDNcdTY3ODRcdTU0MDhcdTZDRDVcdTMwMDFcdTZERjFcdTVFQTZcdTUwM0NcdTU0MDhcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTc2ODRcdTY3NjFcdTc2RUVcdTg4QUJcdTRFMjJcdTVGMDNcdUZGMDlcdTMwMDIgKi9cblx0ZGF0YTogRGVwdGhEYXRhO1xuXHQvKiogSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdTYyMTZcdTY4MzlcdTdFRDNcdTY3ODRcdTk1MTlcdThCRUZcdTRGRTFcdTYwNkZcdUZGMUJudWxsIFx1ODg2OFx1NzkzQVx1ODlFM1x1Njc5MFx1NjIxMFx1NTI5Rlx1MzAwMiAqL1xuXHRlcnJvcjogc3RyaW5nIHwgbnVsbDtcbn1cblxuLyoqIFx1NUJCRFx1NUJCOVx1ODlFM1x1Njc5MCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUFcdTRFRkJcdTRGNTVcdTVGMDJcdTVFMzhcdTkwRkRcdTg0M0RcdTUxNjUgZXJyb3JcdUZGMENcdTdFRERcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZURlcHRoRmlsZShyYXc6IHN0cmluZyk6IFBhcnNlZERlcHRoRmlsZSB7XG5cdGxldCBwYXJzZWQ6IHVua25vd247XG5cdHRyeSB7XG5cdFx0cGFyc2VkID0gSlNPTi5wYXJzZShyYXcpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBgSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWAgfTtcblx0fVxuXHRpZiAodHlwZW9mIHBhcnNlZCAhPT0gXCJvYmplY3RcIiB8fCBwYXJzZWQgPT09IG51bGwgfHwgQXJyYXkuaXNBcnJheShwYXJzZWQpKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBcIlx1NjgzOVx1ODI4Mlx1NzBCOVx1NUZDNVx1OTg3Qlx1NjYyRlx1NUJGOVx1OEM2MVx1RkYxQVx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgXHU2ODA3XHU5ODk4XHU2RTA1XHU1MzU1XCIgfTtcblx0fVxuXHRjb25zdCBkYXRhOiBEZXB0aERhdGEgPSB7fTtcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMocGFyc2VkIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuXHRcdGlmICh0eXBlb2YgZW50cmllcyAhPT0gXCJvYmplY3RcIiB8fCBlbnRyaWVzID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkoZW50cmllcykpIHtcblx0XHRcdHJldHVybiB7XG5cdFx0XHRcdGRhdGE6IHt9LFxuXHRcdFx0XHRlcnJvcjogYFx1MzAwQyR7cGF0aH1cdTMwMERcdTc2ODRcdTUwM0NcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZS9za2ltYCxcblx0XHRcdH07XG5cdFx0fVxuXHRcdGNvbnN0IGNsZWFuRW50cmllczogUmVjb3JkPHN0cmluZywgRGVwdGg+ID0ge307XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdGNvbnN0IGQgPSBhc0RlcHRoKGRlcHRoKTtcblx0XHRcdC8vIFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1OTc1OVx1OUVEOFx1NEUyMlx1NUYwM1x1ODAwQ1x1NEUwRFx1NjYyRlx1NjU3NFx1NEVGRFx1NjJBNVx1OTUxOVx1MjAxNFx1MjAxNFx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1NkUwNVx1NTM1NVx1NEUwMFx1NTkwNFx1N0IxNFx1OEJFRlxuXHRcdFx0Ly8gXHU0RTBEXHU1RTk0XHU4QkE5XHU1MTY4XHU5MEU4XHU1MjEyXHU1MjA2XHU1OTMxXHU2NTQ4XHUzMDAyXG5cdFx0XHRpZiAoZCkgY2xlYW5FbnRyaWVzW2tleV0gPSBkO1xuXHRcdH1cblx0XHRkYXRhW3BhdGhdID0gY2xlYW5FbnRyaWVzO1xuXHR9XG5cdHJldHVybiB7IGRhdGEsIGVycm9yOiBudWxsIH07XG59XG5cbi8qKiBcdTVFOEZcdTUyMTdcdTUzMTZcdTRFM0FcdTdBMzNcdTVCOUFcdTY4M0NcdTVGMEZcdUZGMUFcdTk1MkVcdTYzOTJcdTVFOEZcdTMwMDFcdTRFMjRcdTdBN0FcdTY4M0NcdTdGMjlcdThGREJcdTMwMDFcdTY3MkJcdTVDM0VcdTYzNjJcdTg4NENcdUZGMENcdTUxQ0ZcdTVDMTFcdTU0MENcdTZCNjVcdTUxQjJcdTdBODFcdTU2NkFcdTk3RjNcdTMwMDIgKi9cbi8qKiBcdTVCNTdcdTdCMjZcdTRFMzJcdTVCNTdcdTUxNzhcdTVFOEZcdTZCRDRcdThGODNcdTU2NjhcdUZGMUFcdTVFOEZcdTUyMTdcdTUzMTZcdTYzOTJcdTVFOEZcdTUzRUFcdTU5MDRcdTc0MDZcdTVCNTdcdTdCMjZcdTRFMzJcdTk1MkVcdUZGMENcdTVCNTdcdTUxNzhcdTVFOEZcdTUzNzNcdTk4ODRcdTY3MUZcdTk4N0FcdTVFOEZcdTMwMDIgKi9cbmZ1bmN0aW9uIGNvbXBhcmVTdHJpbmdzKGE6IHN0cmluZywgYjogc3RyaW5nKTogbnVtYmVyIHtcblx0aWYgKGEgPCBiKSByZXR1cm4gLTE7XG5cdGlmIChhID4gYikgcmV0dXJuIDE7XG5cdHJldHVybiAwO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2VyaWFsaXplRGVwdGhEYXRhKGRhdGE6IERlcHRoRGF0YSk6IHN0cmluZyB7XG5cdGNvbnN0IHNvcnRlZDogRGVwdGhEYXRhID0ge307XG5cdGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyhkYXRhKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdGNvbnN0IGVudHJpZXMgPSBkYXRhW3BhdGhdO1xuXHRcdGNvbnN0IHNvcnRlZEVudHJpZXM6IFJlY29yZDxzdHJpbmcsIERlcHRoPiA9IHt9O1xuXHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoY29tcGFyZVN0cmluZ3MpKSB7XG5cdFx0XHRzb3J0ZWRFbnRyaWVzW2tleV0gPSBlbnRyaWVzW2tleV07XG5cdFx0fVxuXHRcdHNvcnRlZFtwYXRoXSA9IHNvcnRlZEVudHJpZXM7XG5cdH1cblx0cmV0dXJuIEpTT04uc3RyaW5naWZ5KHNvcnRlZCwgbnVsbCwgMikgKyBcIlxcblwiO1xufVxuXG4vKipcbiAqIFx1NTcyOCBiYXNlIFx1NEUwQVx1NTM5Rlx1NTczMFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQVxuICogIC0gZGVwdGggXHU0RTNBIG51bGwgXHU2NUY2XHU1MjIwXHU5NjY0XHU4QkU1XHU5NTJFXHVGRjBDXHU3QTdBXHU2NTg3XHU0RUY2XHU3Njg0XHU2NzYxXHU3NkVFXHU4ODY4XHU0RTAwXHU1RTc2XHU1MjIwXHU5NjY0XHVGRjFCXG4gKiAgLSBkZXB0aCBcdTk3NUVcdTdBN0FcdTY1RjZcdTUxOTlcdTUxNjVcdUZGMDhcdTg5ODZcdTc2RDZcdTY1RTdcdTUwM0NcdUZGMDlcdTMwMDJcbiAqIFx1NTkxNlx1OTBFOFx1RkYwOE11c2UvXHU1NDBDXHU2QjY1XHVGRjA5XHU1MTk5XHU1MTY1XHU3Njg0XHUzMDAxXHU0RTBEXHU1NzI4IGVkaXRzIFx1OTFDQ1x1NzY4NFx1Njc2MVx1NzZFRVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gYXBwbHlFZGl0cyhcblx0YmFzZTogRGVwdGhEYXRhLFxuXHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG4pOiB2b2lkIHtcblx0Zm9yIChjb25zdCBlZGl0IG9mIGVkaXRzKSB7XG5cdFx0aWYgKGVkaXQuZGVwdGggPT09IG51bGwpIHtcblx0XHRcdGNvbnN0IGVudHJpZXMgPSBiYXNlW2VkaXQucGF0aF07XG5cdFx0XHRpZiAoIWVudHJpZXMpIGNvbnRpbnVlO1xuXHRcdFx0ZGVsZXRlIGVudHJpZXNbZWRpdC5rZXldO1xuXHRcdFx0aWYgKE9iamVjdC5rZXlzKGVudHJpZXMpLmxlbmd0aCA9PT0gMCkgZGVsZXRlIGJhc2VbZWRpdC5wYXRoXTtcblx0XHR9IGVsc2Uge1xuXHRcdFx0aWYgKCFiYXNlW2VkaXQucGF0aF0pIGJhc2VbZWRpdC5wYXRoXSA9IHt9O1xuXHRcdFx0YmFzZVtlZGl0LnBhdGhdW2VkaXQua2V5XSA9IGVkaXQuZGVwdGg7XG5cdFx0fVxuXHR9XG59XG5cbi8qKlxuICogXHU4REVGXHU1Rjg0XHU5MUNEXHU1NDdEXHU1NDBEXHVGRjA4XHU2NTg3XHU0RUY2XHU2MjE2XHU2NTg3XHU0RUY2XHU1OTM5XHVGRjA5XHVGRjFBXHU4RkQ0XHU1NkRFXHU5MUNEXHU2NjIwXHU1QzA0XHU1NDBFXHU3Njg0XHU2NUIwXHU1QkY5XHU4QzYxXHUzMDAyXG4gKiAgLSBcdTdDQkVcdTc4NkVcdTU0N0RcdTRFMkQgb2xkUGF0aCBcdTc2ODRcdTk1MkVcdTY1MzlcdTRFM0EgbmV3UGF0aFx1RkYxQlxuICogIC0gb2xkUGF0aCBcdTY2MkZcdTY1ODdcdTRFRjZcdTU5MzlcdTY1RjZcdUZGMDhcdTk1MkVcdTRFRTUgYG9sZFBhdGgvYCBcdTVGMDBcdTU5MzRcdUZGMDlcdUZGMENcdTY1NzRcdTY4RjVcdTVCNTBcdTY4MTFcdTVFNzNcdTc5RkJcdTMwMDJcbiAqIFx1NzZFRVx1NjgwN1x1OTUyRVx1NURGMlx1NUI1OFx1NTcyOFx1NjVGNlx1NjVFN1x1OTUyRVx1OEJBOVx1NEY0RFx1RkYwOFx1NjVCMFx1NEY0RFx1N0Y2RVx1NzY4NFx1Njc2MVx1NzZFRVx1NEVFM1x1ODg2OFx1NjU4N1x1NEVGNlx1NzY4NFx1NjcwMFx1NjVCMFx1NUY1Mlx1NUM1RVx1RkYwOVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVtYXBQYXRoKGRhdGE6IERlcHRoRGF0YSwgb2xkUGF0aDogc3RyaW5nLCBuZXdQYXRoOiBzdHJpbmcpOiBEZXB0aERhdGEge1xuXHRjb25zdCBwcmVmaXggPSBgJHtvbGRQYXRofS9gO1xuXHRjb25zdCBvdXQ6IERlcHRoRGF0YSA9IHt9O1xuXHRsZXQgaGl0ID0gZmFsc2U7XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIHtcblx0XHRcdG91dFtuZXdQYXRoXSA9IGVudHJpZXM7XG5cdFx0XHRoaXQgPSB0cnVlO1xuXHRcdH0gZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIHtcblx0XHRcdG91dFtuZXdQYXRoICsgcGF0aC5zbGljZShvbGRQYXRoLmxlbmd0aCldID0gZW50cmllcztcblx0XHRcdGhpdCA9IHRydWU7XG5cdFx0fSBlbHNlIHtcblx0XHRcdG91dFtwYXRoXSA9IGVudHJpZXM7XG5cdFx0fVxuXHR9XG5cdHJldHVybiBoaXQgPyBvdXQgOiBkYXRhO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNjYW5NYXRjaCB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdGRlcHRoOiBEZXB0aDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25EaWZmIHtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NUY5N1x1NTIzMFx1RkYwOFx1NjgwN1x1OTg5OFx1NUUyNlx1NjgwN1x1N0I3RVx1RkYwOVx1NzY4NFx1NjAzQlx1NjU3MFx1MzAwMiAqL1xuXHRzY2FubmVkOiBudW1iZXI7XG5cdHNjYW5uZWRJbnRlbnNpdmU6IG51bWJlcjtcblx0c2Nhbm5lZFNraW06IG51bWJlcjtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NEUwRVx1NzNCMFx1NjcwOSBKU09OIFx1NUI4Q1x1NTE2OFx1NEUwMFx1ODFGNFx1RkYwOFx1OTAxMFx1OTUyRVx1OTAxMFx1NTAzQ1x1RkYwOVx1MzAwMiAqL1xuXHRtYXRjaGVzRXhpc3Rpbmc6IGJvb2xlYW47XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTRGNDYgSlNPTiBcdTdGM0FcdTU5MzFcdTYyMTZcdTZERjFcdTVFQTZcdTRFMERcdTRFMDBcdTgxRjRcdTc2ODRcdTY3NjFcdTc2RUVcdTMwMDIgKi9cblx0bWlzc2luZ09yTWlzbWF0Y2hlZDogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBzY2FubmVkOiBEZXB0aDsgZXhpc3Rpbmc6IERlcHRoIHwgbnVsbCB9Pjtcblx0LyoqIEpTT04gXHU5MUNDXHU2NzA5XHU0RjQ2XHU2MjZCXHU2M0NGXHU2Q0ExXHU4OTg2XHU3NkQ2XHU1MjMwXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4XHU1M0VGXHU4MEZEXHU2NjJGXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU2MjE2XHU2MjRCXHU1MTk5XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyICovXG5cdGV4dHJhSW5Kc29uOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGV4aXN0aW5nOiBEZXB0aCB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChgJHttLnBhdGh9JHttLmtleX1gLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKGAke3BhdGh9JHtrZXl9YCkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplV2hpdGVzcGFjZSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGludGVyZmFjZSBTY2FubmVkSGVhZGluZyB7XG5cdC8qKiAwLWJhc2VkIFx1ODg0Q1x1NTNGN1x1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdC8qKiBcdTUzQkJcdTYzODkgIyBcdTUzRjdcdTRFMEVcdTk1RURcdTU0MDhcdTVFOEZcdTUyMTdcdTU0MEVcdTc2ODRcdTY4MDdcdTk4OThcdTUzOUZcdTY1ODdcdUZGMDhcdTVERjIgdHJpbVx1RkYwOVx1MzAwMiAqL1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0LyoqIFx1NTQwQ1x1NEUwMFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1NTcyOFx1NjU4N1x1NEVGNlx1NTE4NVx1N0IyQ1x1NTFFMFx1NkIyMVx1NTFGQVx1NzNCMFx1RkYwODEgXHU4RDc3XHVGRjA5XHVGRjBDXHU2MzA5XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU3RjE2XHU1M0Y3XHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG5jb25zdCBBVFggPSAvXiB7MCwzfSgjezEsNn0pWyBcXHRdKyguKj8pWyBcXHRdKiQvO1xuY29uc3QgRkVOQ0VfT1BFTiA9IC9eIHswLDN9KGB7Myx9fH57Myx9KS87XG5jb25zdCBGRU5DRV9DTE9TRSA9IC9eIHswLDN9KGArfH4rKVsgXFx0XSokLztcbmNvbnN0IEZNX0RFTElNID0gL14oLS0tfFxcLlxcLlxcLilcXHMqJC87XG5jb25zdCBGTV9PUEVOID0gL14tLS1cXHMqJC87XG5cbi8qKiBcdTUyNjVcdTc5QkIgQVRYIFx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1RkYxQVx1ODg0Q1x1NUMzRVx1N0E3QVx1NzY3RCArIFx1N0VBRiAjIFx1NEUzMlx1RkYwOCMgXHU1MjREXHU1RkM1XHU5ODdCXHU2NzA5XHU3QTdBXHU3NjdEXHVGRjA5XHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBDbG9zaW5nU2VxdWVuY2UodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcblx0Y29uc3QgbSA9IC9eKC4qPylbIFxcdF0rIytbIFxcdF0qJC8uZXhlYyh0ZXh0KTtcblx0aWYgKCFtKSByZXR1cm4gdGV4dDtcblx0cmV0dXJuIG1bMV0ucmVwbGFjZSgvWyBcXHRdKyQvLCBcIlwiKTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSYXdBdHhIZWFkaW5nIHtcblx0LyoqIFx1OEMwM1x1NzUyOFx1NjVCOVx1N0VEOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NTM5Rlx1NjgzN1x1OTAwRlx1NEYyMFx1RkYwOFx1NUI1N1x1N0IyNlx1NEUzMlx1NjI2Qlx1NjNDRlx1NEUzQSAwLWJhc2VkXHVGRjBDQ00gXHU0RTNBIDEtYmFzZWRcdUZGMDlcdTMwMDIgKi9cblx0bGluZTogbnVtYmVyO1xuXHRsZXZlbDogbnVtYmVyO1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG4vKipcbiAqIFx1OTAxMFx1ODg0Q1x1NjI2Qlx1NjNDRiBBVFggXHU2ODA3XHU5ODk4XHU3Njg0XHU1NTJGXHU0RTAwXHU1QjlFXHU3M0IwXHVGRjBDXHU0RjlCXHU1QjU3XHU3QjI2XHU0RTMyXHU1MTg1XHU1QkI5XHU0RTBFIENvZGVNaXJyb3IgVGV4dCBcdTUxNzFcdTc1MjhcdTMwMDJcbiAqIFx1OERGM1x1OEZDN1x1NjU4N1x1NEVGNlx1NUYwMFx1NTkzNFx1NzY4NCBZQU1MIGZyb250bWF0dGVyIFx1NEUwRSBmZW5jZWQgY29kZSBibG9jayBcdTUxODVcdTkwRThcdUZGMUJcbiAqIFNldGV4dCBcdTY4MDdcdTk4OThcdUZGMDg9PT0gLyAtLS0gXHU0RTBCXHU1MjEyXHU3RUJGXHU1RjBGXHVGRjA5XHU0RTBEXHU1OTA0XHU3NDA2XHUyMDE0XHUyMDE0XHU2NTU5XHU2NzUwXHU3QjE0XHU4QkIwXHU3NTI4IEFUWFx1MzAwMlxuICogbGluZU51bWJlck9mXHVGRjFBXHU2MjhBXHU4ODRDXHU1RThGXHU1M0Y3XHVGRjA4MCBcdThENzdcdUZGMDlcdTY2MjBcdTVDMDRcdTRFM0FcdThDMDNcdTc1MjhcdTY1QjlcdTc2ODRcdTg4NENcdTUzRjdcdTRGNTNcdTdDRkJcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5BdHhMaW5lcyhcblx0bGluZUNvdW50OiBudW1iZXIsXG5cdGxpbmVUZXh0OiAoaW5kZXg6IG51bWJlcikgPT4gc3RyaW5nLFxuKTogUmF3QXR4SGVhZGluZ1tdIHtcblx0Y29uc3QgaGVhZGluZ3M6IFJhd0F0eEhlYWRpbmdbXSA9IFtdO1xuXHRsZXQgaW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRsZXQgZnJvbnRtYXR0ZXJEb25lID0gZmFsc2U7XG5cdGxldCBmZW5jZUNoYXIgPSBcIlwiO1xuXHRsZXQgZmVuY2VMZW4gPSAwO1xuXG5cdGZvciAobGV0IGkgPSAwOyBpIDwgbGluZUNvdW50OyBpKyspIHtcblx0XHRjb25zdCBsaW5lID0gbGluZVRleHQoaSk7XG5cdFx0aWYgKCFmcm9udG1hdHRlckRvbmUpIHtcblx0XHRcdGlmIChpID09PSAwICYmIEZNX09QRU4udGVzdChsaW5lKSkge1xuXHRcdFx0XHRpbkZyb250bWF0dGVyID0gdHJ1ZTtcblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRpZiAoaW5Gcm9udG1hdHRlcikge1xuXHRcdFx0XHRpZiAoRk1fREVMSU0udGVzdChsaW5lKSkge1xuXHRcdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSBmYWxzZTtcblx0XHRcdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0ZnJvbnRtYXR0ZXJEb25lID0gdHJ1ZTtcblx0XHR9XG5cdFx0aWYgKGZlbmNlTGVuID4gMCkge1xuXHRcdFx0Ly8gXHU1NkY0XHU2ODBGXHU1MTg1XHVGRjFBXHU1M0VBXHU4QkE0XHU1NDBDXHU1QjU3XHU3QjI2XHUzMDAxXHU5NTdGXHU1RUE2XHU0RTBEXHU3RjI5XHU2QzM0XHU3Njg0XHU5NUVEXHU1NDA4XHU1NkY0XHU2ODBGXHUzMDAyXG5cdFx0XHRjb25zdCBjbG9zZVJ1biA9IEZFTkNFX0NMT1NFLmV4ZWMobGluZSk7XG5cdFx0XHRpZiAoY2xvc2VSdW4gJiYgY2xvc2VSdW5bMV1bMF0gPT09IGZlbmNlQ2hhciAmJiBjbG9zZVJ1blsxXS5sZW5ndGggPj0gZmVuY2VMZW4pIHtcblx0XHRcdFx0ZmVuY2VMZW4gPSAwO1xuXHRcdFx0XHRmZW5jZUNoYXIgPSBcIlwiO1xuXHRcdFx0fVxuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZlbmNlID0gRkVOQ0VfT1BFTi5leGVjKGxpbmUpO1xuXHRcdGlmIChmZW5jZSkge1xuXHRcdFx0ZmVuY2VDaGFyID0gZmVuY2VbMV1bMF07XG5cdFx0XHRmZW5jZUxlbiA9IGZlbmNlWzFdLmxlbmd0aDtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRjb25zdCBtID0gQVRYLmV4ZWMobGluZSk7XG5cdFx0aWYgKCFtKSBjb250aW51ZTtcblx0XHRjb25zdCByYXdUZXh0ID0gc3RyaXBDbG9zaW5nU2VxdWVuY2UobVsyXSkudHJpbSgpO1xuXHRcdGhlYWRpbmdzLnB1c2goe1xuXHRcdFx0bGluZTogaSxcblx0XHRcdGxldmVsOiBtWzFdLmxlbmd0aCxcblx0XHRcdHJhd1RleHQsXG5cdFx0XHRub3JtYWxpemVkOiBub3JtYWxpemVXaGl0ZXNwYWNlKHJhd1RleHQpLFxuXHRcdFx0cmF3TGluZTogbGluZSxcblx0XHR9KTtcblx0fVxuXHRyZXR1cm4gaGVhZGluZ3M7XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwODAtYmFzZWQgXHU4ODRDXHU1M0Y3XHVGRjA5XHVGRjBDXHU1RTc2XHU4QkExXHU3Qjk3IG9jY3VycmVuY2VcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWFya2Rvd25IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBTY2FubmVkSGVhZGluZ1tdIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCByYXcgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRyZXR1cm4gYXNzaWduT2NjdXJyZW5jZXMocmF3Lm1hcCgoaCkgPT4gKHsgLi4uaCwga2V5OiBoLm5vcm1hbGl6ZWQgfSkpKS5tYXAoXG5cdFx0KHsga2V5OiBfa2V5LCAuLi5yZXN0IH0pID0+IHJlc3QsXG5cdCk7XG59XG5cbi8qKiBcdTYzMDkga2V5IFx1NUI1N1x1NkJCNVx1NTcyOFx1NjU4N1x1NEVGNlx1OTg3QVx1NUU4Rlx1NEUwQlx1N0YxNlx1NTNGNyBvY2N1cnJlbmNlXHVGRjA4MSBcdThENzdcdUZGMDlcdTMwMDJcdThGOTNcdTUxNjVcdTk4N0JcdTVERjJcdTYzMDlcdTg4NENcdTUzRjdcdTUzNDdcdTVFOEZcdTMwMDIgKi9cbmZ1bmN0aW9uIGFzc2lnbk9jY3VycmVuY2VzPFQgZXh0ZW5kcyB7IGtleTogc3RyaW5nIH0+KFxuXHRpdGVtczogVFtdLFxuKTogKFQgJiB7IG9jY3VycmVuY2U6IG51bWJlciB9KVtdIHtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0cmV0dXJuIGl0ZW1zLm1hcCgoaXRlbSkgPT4ge1xuXHRcdGNvbnN0IG4gPSAoY291bnRzLmdldChpdGVtLmtleSkgPz8gMCkgKyAxO1xuXHRcdGNvdW50cy5zZXQoaXRlbS5rZXksIG4pO1xuXHRcdHJldHVybiB7IC4uLml0ZW0sIG9jY3VycmVuY2U6IG4gfTtcblx0fSk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uVGFnSGl0IHtcblx0cGF0aDogc3RyaW5nO1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdGRlcHRoOiBEZXB0aDtcblx0LyoqIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRVx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1RkYwOHRyaW0gXHU1NDBFXHUzMDAxXHU4OUM0XHU4MzAzXHU1MzE2XHU1MjREXHVGRjA5XHUzMDAyICovXG5cdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRjbGVhbk5vcm1hbGl6ZWQ6IHN0cmluZztcblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHQvKiogXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjA4XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU1RTI2ICNOIFx1NTQwRVx1N0YwMFx1RkYwOVx1MzAwMiAqL1xuXHRrZXk6IHN0cmluZztcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NjVGNlx1NzY4NFx1NTM5Rlx1NjU4N1x1NjU3NFx1ODg0Q1x1RkYwOFx1NTQyQlx1NjgwN1x1N0I3RVx1RkYwOVx1RkYwQ1x1NzUyOFx1NEU4RVx1NjUzOVx1NTE5OVx1NTI0RFx1NEUwMFx1ODFGNFx1NjAyN1x1NjgyMVx1OUE4Q1x1MzAwMiAqL1xuXHRyYXdMaW5lOiBzdHJpbmc7XG5cdC8qKiBcdTUyMjBcdTk2NjRcdTg4NENcdTVDM0VcdTY4MDdcdTdCN0VcdTU0MEVcdTc2ODRcdTY1NzRcdTg4NENcdTUxODVcdTVCQjlcdTMwMDIgKi9cblx0bGluZVdpdGhvdXRUYWc6IHN0cmluZztcbn1cblxuY29uc3QgVFJBSUxJTkdfVEFHID0gL14oIHswLDN9I3sxLDZ9WyBcXHRdKy4rPylbIFxcdF0rIyhcdTdDQkVcdThCRkJ8XHU3NTY1XHU4QkZCKVsgXFx0XSokLztcblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTRFMDBcdTdCQzdcdTdCMTRcdThCQjBcdTRFMkRcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHUzMDAyXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1NEUwRVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NkUzMlx1NjdEM1x1OEJBMVx1NjU3MFx1NEUwMFx1ODFGNFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudDogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBNaWdyYXRpb25UYWdIaXRbXSB7XG5cdGNvbnN0IGhlYWRpbmdzID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGludGVyZmFjZSBSb3cge1xuXHRcdGhlYWRpbmc6IFNjYW5uZWRIZWFkaW5nO1xuXHRcdHRhZ01hdGNoOiBSZWdFeHBFeGVjQXJyYXkgfCBudWxsO1xuXHRcdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRcdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHR9XG5cdGNvbnN0IHJvd3M6IFJvd1tdID0gaGVhZGluZ3MubWFwKChoZWFkaW5nKSA9PiB7XG5cdFx0Y29uc3QgdGFnTWF0Y2ggPSBUUkFJTElOR19UQUcuZXhlYyhoZWFkaW5nLnJhd0xpbmUpO1xuXHRcdGNvbnN0IGNsZWFuVGV4dCA9IHRhZ01hdGNoXG5cdFx0XHQ/IHN0cmlwQ2xvc2luZ1NlcXVlbmNlKFxuXHRcdFx0XHRcdHRhZ01hdGNoWzFdLnJlcGxhY2UoL14gezAsM30jezEsNn1bIFxcdF0rLywgXCJcIiksXG5cdFx0XHRcdCkudHJpbSgpXG5cdFx0XHQ6IGhlYWRpbmcucmF3VGV4dDtcblx0XHRyZXR1cm4ge1xuXHRcdFx0aGVhZGluZyxcblx0XHRcdHRhZ01hdGNoLFxuXHRcdFx0Y2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiBub3JtYWxpemVXaGl0ZXNwYWNlKGNsZWFuVGV4dCksXG5cdFx0fTtcblx0fSk7XG5cdGNvbnN0IGNvdW50ZWQgPSBhc3NpZ25PY2N1cnJlbmNlcyhcblx0XHRyb3dzLm1hcCgocm93KSA9PiAoeyAuLi5yb3csIGtleTogcm93LmNsZWFuTm9ybWFsaXplZCB9KSksXG5cdCk7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgcm93IG9mIGNvdW50ZWQpIHtcblx0XHRpZiAoIXJvdy50YWdNYXRjaCkgY29udGludWU7XG5cdFx0Y29uc3QgZGVwdGg6IERlcHRoID0gcm93LnRhZ01hdGNoWzJdID09PSBcIlx1N0NCRVx1OEJGQlwiID8gXCJpbnRlbnNpdmVcIiA6IFwic2tpbVwiO1xuXHRcdGhpdHMucHVzaCh7XG5cdFx0XHRwYXRoLFxuXHRcdFx0bGluZTogcm93LmhlYWRpbmcubGluZSxcblx0XHRcdGxldmVsOiByb3cuaGVhZGluZy5sZXZlbCxcblx0XHRcdGRlcHRoLFxuXHRcdFx0Y2xlYW5UZXh0OiByb3cuY2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiByb3cuY2xlYW5Ob3JtYWxpemVkLFxuXHRcdFx0b2NjdXJyZW5jZTogcm93Lm9jY3VycmVuY2UsXG5cdFx0XHRrZXk6IGVudHJ5S2V5Rm9yKHJvdy5jbGVhbk5vcm1hbGl6ZWQsIHJvdy5vY2N1cnJlbmNlKSxcblx0XHRcdHJhd0xpbmU6IHJvdy5oZWFkaW5nLnJhd0xpbmUsXG5cdFx0XHRsaW5lV2l0aG91dFRhZzogcm93LmhlYWRpbmcucmF3TGluZS5yZXBsYWNlKC9bIFxcdF0rIyg/Olx1N0NCRVx1OEJGQnxcdTc1NjVcdThCRkIpWyBcXHRdKiQvLCBcIlwiKSxcblx0XHR9KTtcblx0fVxuXHRyZXR1cm4gaGl0cztcbn1cbiIsICIvKipcbiAqIFx1NjU3MFx1NjM2RVx1NUM0Mlx1RkYxQXJlYWRpbmctZGVwdGguanNvbiBcdTc2ODRcdThCRkJcdTUzRDZcdTMwMDFcdTcwRURcdTY2RjRcdTY1QjBcdTRFMEVcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMlxuICogXHU1MzU1XHU0RTAwXHU2NzQzXHU1QTAxXHU2NjJGIHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NVx1NzY4NCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUJcdTY3MkNcdTZBMjFcdTU3NTdcdTUxODVcdTVCNThcdTRFMkRcdTc2ODRcbiAqIGRhdGEgXHU1M0VBXHU2NjJGXHU1QjgzXHU3Njg0XHU4OUUzXHU2NzkwXHU1RkVCXHU3MTY3XHVGRjBDXHU2MjQwXHU2NzA5XHU1MTk5XHU1MTY1XHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHVGRjBDXHU5MDdGXHU1MTREXHU4OTg2XHU3NkQ2XG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL09ic2lkaWFuIFN5bmNcdUZGMDlcdTUyMUFcdTUxOTlcdTUxNjVcdTc2ODRcdTUyMTJcdTUyMDZcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAsIEhlYWRpbmdDYWNoZSwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGgsIERlcHRoRGF0YSB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7XG5cdGFwcGx5RWRpdHMsXG5cdG5vcm1hbGl6ZVdoaXRlc3BhY2UsXG5cdHBhcnNlRGVwdGhGaWxlLFxuXHRyZW1hcFBhdGgsXG5cdHJlc29sdmVFbnRyeUtleSxcblx0c2VyaWFsaXplRGVwdGhEYXRhLFxufSBmcm9tIFwiLi9jb3JlXCI7XG5cbmV4cG9ydCBjb25zdCBEQVRBX0ZJTEUgPSBcInJlYWRpbmctZGVwdGguanNvblwiO1xuXG5pbnRlcmZhY2UgQWRhcHRlcldpdGhJTyB7XG5cdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0d3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG4vKiogXHU0RTAwXHU0RTJBXHU2NTg3XHU0RUY2XHU1MTg1XHUzMDBDXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDIFx1MjE5MiAoXHU1MUZBXHU3M0IwXHU2QjIxXHU2NTcwIFx1MjE5MiBcdTZERjFcdTVFQTYpXHUzMDBEXHU3Njg0XHU2N0U1XHU2MjdFXHU3RDIyXHU1RjE1XHUzMDAyICovXG5leHBvcnQgdHlwZSBGaWxlTG9va3VwID0gTWFwPHN0cmluZywgTWFwPG51bWJlciwgRGVwdGg+PjtcblxuZnVuY3Rpb24gYnVpbGRMb29rdXAoXG5cdGVudHJpZXM6IFJlY29yZDxzdHJpbmcsIERlcHRoPixcblx0bm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiBGaWxlTG9va3VwIHtcblx0Y29uc3QgbG9va3VwOiBGaWxlTG9va3VwID0gbmV3IE1hcCgpO1xuXHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdGlmICghbG9va3VwLmhhcyh0ZXh0KSkgbG9va3VwLnNldCh0ZXh0LCBuZXcgTWFwKCkpO1xuXHRcdGxvb2t1cC5nZXQodGV4dCk/LnNldChvY2N1cnJlbmNlLCBkZXB0aCk7XG5cdH1cblx0cmV0dXJuIGxvb2t1cDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBJbnZhbGlkRW50cnkge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG5cdHJlYXNvbjogXCJtaXNzaW5nLWZpbGVcIiB8IFwibWlzc2luZy1oZWFkaW5nXCI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTXV0YXRlUmVzdWx0IHtcblx0b2s6IGJvb2xlYW47XG5cdGNoYW5nZWQ6IGJvb2xlYW47XG5cdGVycm9yPzogc3RyaW5nO1xufVxuXG4vKipcbiAqIFx1NkUwNVx1NTM1NVx1NzY4NFx1OEJGQlx1NTNENi9cdTUxOTlcdTUxNjUvXHU2N0U1XHU4QkUyXHU0RTJEXHU1RkMzXHUzMDAyXHU3NTFGXHU1NDdEXHU1NDY4XHU2NzFGXHVGRjFBXG4gKiAgcmVsb2FkKCkgXHU0RUNFXHU3OEMxXHU3NkQ4XHU5MUNEXHU1RUZBXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3IFx1MjE5MiBub3RpZnkoKSBcdTkwMUFcdTc3RTVcdTZFMzJcdTY3RDNcdTVDNDJcdTUyMzdcdTY1QjBcdTMwMDJcbiAqICBtdXRhdGUoKS9yZW5hbWVQYXRoKCkgXHU0RTMyXHU4ODRDXHU2MjY3XHU4ODRDXHVGRjBDXHU2QkNGXHU2QjIxXHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHU1MTk5XHU1MTY1XHUzMDAyXG4gKi9cbmV4cG9ydCBjbGFzcyBEZXB0aFN0b3JlIHtcblx0LyoqIFx1NjcwMFx1OEZEMVx1NEUwMFx1NkIyMVx1NjIxMFx1NTI5Rlx1ODlFM1x1Njc5MFx1NzY4NFx1NjU3MFx1NjM2RVx1RkYwOEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU0RTNBIHt9IFx1NEUxNCBsb2FkRXJyb3IgXHU5NzVFXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdGRhdGE6IERlcHRoRGF0YSA9IHt9O1xuXHQvKiogXHU3OEMxXHU3NkQ4XHU2NTg3XHU0RUY2IEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjFCbnVsbCBcdTg4NjhcdTc5M0FcdTY3MDBcdThGRDFcdTRFMDBcdTZCMjFcdThCRkJcdTUzRDZcdTZCNjNcdTVFMzhcdTYyMTZcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdTMwMDIgKi9cblx0bG9hZEVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0LyoqIFx1NjU4N1x1NEVGNlx1NUY1M1x1NTI0RFx1NjYyRlx1NTQyNlx1NUI1OFx1NTcyOFx1MzAwMiAqL1xuXHRleGlzdHNPbkRpc2sgPSBmYWxzZTtcblx0LyoqIFx1NkJDRlx1NkIyMVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1NTNEOFx1NTMxNlx1RkYwOFx1NTQyQlx1NTFGQVx1OTUxOVx1RkYwOVx1OTBGRCArMVx1RkYwQ1x1NEY5Qlx1NkUzMlx1NjdEM1x1NUM0Mlx1NkJENFx1NUJGOVx1ODEwRlx1NjgwN1x1OEJCMFx1MzAwMiAqL1xuXHR2ZXJzaW9uID0gMDtcblxuXHRwcml2YXRlIHJlYWRvbmx5IGxpc3RlbmVycyA9IG5ldyBTZXQ8KCkgPT4gdm9pZD4oKTtcblx0LyoqIFx1NTE5OVx1NTE2NVx1NEUzMlx1ODg0Q1x1NTMxNlx1OTYxRlx1NTIxN1x1RkYxQVx1NEVGQlx1NEY1NVx1NjVGNlx1NTIzQlx1NjcwMFx1NTkxQVx1NEUwMFx1NEUyQVx1NTcyOFx1OTAxNFx1NTE5OVx1NEU4Qlx1NTJBMVx1MzAwMiAqL1xuXHRwcml2YXRlIHdyaXRlQ2hhaW46IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2ODA3XHU5ODk4XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4bWV0YWRhdGFDYWNoZSBcdTlBNzFcdTUyQThcdUZGMENcdTYzMDlcdTk3MDBcdTU5MzFcdTY1NDhcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWFkb25seSBub3JtQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG5cdC8qKiBcdThERUZcdTVGODQgXHUyMTkyIFx1OEJFNVx1NjU4N1x1NEVGNlx1Njc2MVx1NzZFRVx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1RkYwOFx1OTY4RiBkYXRhIFx1NUZFQlx1NzE2N1x1OTFDRFx1NUVGQVx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIGxvb2t1cENhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEZpbGVMb29rdXA+KCk7XG5cdHByaXZhdGUgbG9va3VwQ2FjaGVWZXJzaW9uID0gLTE7XG5cblx0Y29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBhcHA6IEFwcCkge31cblxuXHRwcml2YXRlIGFkYXB0ZXIoKTogQWRhcHRlcldpdGhJTyB7XG5cdFx0Ly8gU0FGRVRZOiBvYnNpZGlhbiBcdTdDN0JcdTU3OEJcdTU4RjBcdTY2MEVcdTkxQ0MgRmlsZVN5c3RlbUFkYXB0ZXIgXHU1M0VBXHU2NkI0XHU5NzMyXHU5MEU4XHU1MjA2XHU2NUI5XHU2Q0Q1XHVGRjBDXG5cdFx0Ly8gXHU0RjQ2IGV4aXN0cy9yZWFkL3dyaXRlIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNlx1NzY4NFx1NTE2Q1x1NUYwMCBBUElcdUZGMENcdThGRDBcdTg4NENcdTY1RjZcdTVGQzVcdTcxMzZcdTVCNThcdTU3MjhcdUZGMUJcblx0XHQvLyBcdThGRDlcdTkxQ0NcdTUzRUFcdTY2MkZcdTYyOEFcdTU4RjBcdTY2MEVcdTY1MzZcdTdBODRcdTUyMzBcdTY3MkNcdTYzRDJcdTRFRjZcdTVCOUVcdTk2NDVcdTRGN0ZcdTc1MjhcdTc2ODRcdTRFMDlcdTRFMkFcdTY1QjlcdTZDRDVcdTMwMDJcblx0XHRyZXR1cm4gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIEFkYXB0ZXJXaXRoSU87XG5cdH1cblxuXHRvbkNoYW5nZShsaXN0ZW5lcjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQge1xuXHRcdHRoaXMubGlzdGVuZXJzLmFkZChsaXN0ZW5lcik7XG5cdFx0cmV0dXJuICgpID0+IHRoaXMubGlzdGVuZXJzLmRlbGV0ZShsaXN0ZW5lcik7XG5cdH1cblxuXHRwcml2YXRlIG5vdGlmeSgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IGxpc3RlbmVyIG9mIHRoaXMubGlzdGVuZXJzKSBsaXN0ZW5lcigpO1xuXHR9XG5cblx0LyoqIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1OEJGQlx1NUU3Nlx1NjZGNFx1NjVCMFx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1RkYxQlx1NTE4NVx1NUJCOVx1NjVFMFx1NTNEOFx1NTMxNlx1NjVGNlx1NEUwRFx1NjI1M1x1NjI3MFx1NkUzMlx1NjdEM1x1NUM0Mlx1MzAwMiAqL1xuXHRhc3luYyByZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYWRhcHRlcigpO1xuXHRcdGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdHRyeSB7XG5cdFx0XHRpZiAoYXdhaXQgYWRhcHRlci5leGlzdHMoREFUQV9GSUxFKSkge1xuXHRcdFx0XHRyYXcgPSBhd2FpdCBhZGFwdGVyLnJlYWQoREFUQV9GSUxFKTtcblx0XHRcdH1cblx0XHR9IGNhdGNoIChlKSB7XG5cdFx0XHR0aGlzLmxvYWRFcnJvciA9IGBcdThCRkJcdTUzRDZcdTU5MzFcdThEMjVcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWA7XG5cdFx0XHR0aGlzLmV4aXN0c09uRGlzayA9IGZhbHNlO1xuXHRcdFx0dGhpcy5kYXRhID0ge307XG5cdFx0XHR0aGlzLnZlcnNpb24rKztcblx0XHRcdHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0XHR0aGlzLm5vdGlmeSgpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBwcmV2aW91c2x5RXJyb3JlZCA9IHRoaXMubG9hZEVycm9yICE9PSBudWxsO1xuXHRcdGNvbnN0IHByZXZpb3VzRXhpc3RzID0gdGhpcy5leGlzdHNPbkRpc2s7XG5cdFx0aWYgKHJhdyA9PT0gbnVsbCkge1xuXHRcdFx0Y29uc3QgZW1wdHkgPSBPYmplY3Qua2V5cyh0aGlzLmRhdGEpLmxlbmd0aCA9PT0gMDtcblx0XHRcdHRoaXMuZXhpc3RzT25EaXNrID0gZmFsc2U7XG5cdFx0XHR0aGlzLmxvYWRFcnJvciA9IG51bGw7XG5cdFx0XHRpZiAoIWVtcHR5IHx8IHByZXZpb3VzbHlFcnJvcmVkIHx8IHByZXZpb3VzRXhpc3RzKSB7XG5cdFx0XHRcdHRoaXMuZGF0YSA9IHt9O1xuXHRcdFx0XHR0aGlzLnZlcnNpb24rKztcblx0XHRcdFx0dGhpcy5yZWJ1aWxkTG9va3VwQ2FjaGUoKTtcblx0XHRcdFx0dGhpcy5ub3RpZnkoKTtcblx0XHRcdH1cblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRjb25zdCBjaGFuZ2VkID1cblx0XHRcdHNlcmlhbGl6ZURlcHRoRGF0YShwYXJzZWQuZGF0YSkgIT09IHNlcmlhbGl6ZURlcHRoRGF0YSh0aGlzLmRhdGEpIHx8XG5cdFx0XHRwYXJzZWQuZXJyb3IgIT09IHRoaXMubG9hZEVycm9yIHx8XG5cdFx0XHQhdGhpcy5leGlzdHNPbkRpc2s7XG5cdFx0dGhpcy5leGlzdHNPbkRpc2sgPSB0cnVlO1xuXHRcdHRoaXMuZGF0YSA9IHBhcnNlZC5kYXRhO1xuXHRcdHRoaXMubG9hZEVycm9yID0gcGFyc2VkLmVycm9yO1xuXHRcdGlmIChjaGFuZ2VkKSB7XG5cdFx0XHR0aGlzLnZlcnNpb24rKztcblx0XHRcdHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0XHR0aGlzLm5vdGlmeSgpO1xuXHRcdH1cblx0fVxuXG5cdHByaXZhdGUgcmVidWlsZExvb2t1cENhY2hlKCk6IHZvaWQge1xuXHRcdHRoaXMubG9va3VwQ2FjaGUgPSBuZXcgTWFwKCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSB0aGlzLnZlcnNpb247XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2XHU1MTg1XHU2ODA3XHU5ODk4XHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjFCZmlsZSBcdTRFMERcdTVCNThcdTU3MjhcdTYyMTZcdTY1RTBcdTZDRDVcdThCRkJcdTUzRDZcdTY1RjZcdTRFM0FcdTdBN0FcdTk2QzZcdTU0MDhcdTMwMDIgKi9cblx0bm9ybXNGb3JQYXRoKHBhdGg6IHN0cmluZyk6IFJlYWRvbmx5U2V0PHN0cmluZz4ge1xuXHRcdGNvbnN0IGNhY2hlZCA9IHRoaXMubm9ybUNhY2hlLmdldChwYXRoKTtcblx0XHRpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuXHRcdGNvbnN0IG5vcm1zID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cdFx0Y29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0XHRpZiAoZmlsZSkge1xuXHRcdFx0Y29uc3QgY2FjaGUgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlIGFzIFRGaWxlKTtcblx0XHRcdGZvciAoY29uc3QgaCBvZiBjYWNoZT8uaGVhZGluZ3MgPz8gW10pIHtcblx0XHRcdFx0bm9ybXMuYWRkKG5vcm1hbGl6ZVdoaXRlc3BhY2UoaC5oZWFkaW5nKSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHRoaXMubm9ybUNhY2hlLnNldChwYXRoLCBub3Jtcyk7XG5cdFx0cmV0dXJuIG5vcm1zO1xuXHR9XG5cblx0LyoqIFx1N0IxNFx1OEJCMFx1NTE4NVx1NUJCOS9cdTdGMTNcdTVCNThcdTUzRDhcdTUzMTZcdTU0MEVcdThDMDNcdTc1MjhcdUZGMENcdTRGN0ZcdThCRTVcdTY1ODdcdTRFRjZcdTc2ODRcdTY4MDdcdTk4OThcdTk2QzZcdTU0MDhcdTU5MzFcdTY1NDhcdTMwMDIgKi9cblx0aW52YWxpZGF0ZU5vcm1zKHBhdGg6IHN0cmluZyk6IHZvaWQge1xuXHRcdHRoaXMubm9ybUNhY2hlLmRlbGV0ZShwYXRoKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlVmVyc2lvbiA9IC0xO1xuXHR9XG5cblx0cHJpdmF0ZSBsb29rdXBGb3JQYXRoKHBhdGg6IHN0cmluZyk6IEZpbGVMb29rdXAgfCBudWxsIHtcblx0XHRpZiAodGhpcy5sb29rdXBDYWNoZVZlcnNpb24gIT09IHRoaXMudmVyc2lvbikgdGhpcy5yZWJ1aWxkTG9va3VwQ2FjaGUoKTtcblx0XHRsZXQgbG9va3VwID0gdGhpcy5sb29rdXBDYWNoZS5nZXQocGF0aCk7XG5cdFx0aWYgKGxvb2t1cCkgcmV0dXJuIGxvb2t1cDtcblx0XHRjb25zdCBlbnRyaWVzID0gdGhpcy5kYXRhW3BhdGhdO1xuXHRcdGlmICghZW50cmllcykgcmV0dXJuIG51bGw7XG5cdFx0bG9va3VwID0gYnVpbGRMb29rdXAoZW50cmllcywgdGhpcy5ub3Jtc0ZvclBhdGgocGF0aCkpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGUuc2V0KHBhdGgsIGxvb2t1cCk7XG5cdFx0cmV0dXJuIGxvb2t1cDtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTZFMzJcdTY3RDNcdTVDNDJcdTY3RTVcdThCRTJcdUZGMUFcdTY3RDBcdTY1ODdcdTRFRjZcdTRFMkRcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkMgdGV4dCBcdTc2ODRcdTdCMkMgb2NjdXJyZW5jZSBcdTZCMjFcdTUxRkFcdTczQjBcdTc2ODRcdTZERjFcdTVFQTZcdTMwMDJcblx0ICogXHU0RTI1XHU2ODNDXHU2MzA5IG9jY3VycmVuY2UgXHU1MzM5XHU5MTREXHUyMDE0XHUyMDE0djIgXHU1OTUxXHU3RUE2XHU2NjJGXHUzMDBDXHU2NUUwXHU1NDBFXHU3RjAwXHU5NTJFXHU1M0VBXHU2MzA3XHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHUzMDBEXHVGRjBDXG5cdCAqIFx1N0VERFx1NEUwRFx1ODBGRFx1NTE1Q1x1NUU5NVx1NjdEM1x1ODI3Mlx1NTQwQ1x1NjU4N1x1NjcyQ1x1NzY4NFx1NTE3Nlx1NEVENlx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKi9cblx0bG9va3VwRGVwdGgocGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IERlcHRoIHwgbnVsbCB7XG5cdFx0Y29uc3QgbG9va3VwID0gdGhpcy5sb29rdXBGb3JQYXRoKHBhdGgpO1xuXHRcdGlmICghbG9va3VwKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCkpO1xuXHRcdGlmICghYnlPY2N1cnJlbmNlKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYnlPY2N1cnJlbmNlLmdldChvY2N1cnJlbmNlKSA/PyBudWxsO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHU0RThCXHU1MkExXHVGRjA4XHU0RTMyXHU4ODRDXHVGRjA5XHVGRjFBXG5cdCAqICAxLiBcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTY3MDBcdTY1QjBcdTUxODVcdTVCQjlcdTVFNzZcdTg5RTNcdTY3OTBcdUZGMUJcblx0ICogIDIuIEpTT04gXHU2MzVGXHU1NzRGIFx1MjE5MiBcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdUZGMDhcdTdFRERcdTRFMERcdTc1MjhcdTdBN0FcdTZFMDVcdTUzNTVcdTg5ODZcdTc2RDZcdTUzOUZcdTY1ODdcdTRFRjZcdUZGMDlcdUZGMUJcblx0ICogIDMuIFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQlx1N0VEM1x1Njc5Q1x1NEUwRVx1NzhDMVx1NzZEOFx1NEUwMFx1ODFGNFx1NjVGNlx1NEUwRFx1NTE5OVx1NzZEOFx1RkYxQlxuXHQgKiAgNC4gXHU1MTk5XHU3NkQ4XHU1NDBFIHJlbG9hZCBcdTUyMzdcdTY1QjBcdTUxODVcdTVCNThcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdG11dGF0ZShcblx0XHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG5cdCk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZVdyaXRlKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFkYXB0ZXIoKTtcblx0XHRcdGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0aWYgKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpIHtcblx0XHRcdFx0cmF3ID0gYXdhaXQgYWRhcHRlci5yZWFkKERBVEFfRklMRSk7XG5cdFx0XHR9XG5cdFx0XHRsZXQgYmFzZTogRGVwdGhEYXRhID0ge307XG5cdFx0XHRpZiAocmF3ICE9PSBudWxsKSB7XG5cdFx0XHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0XHRyZXR1cm4ge1xuXHRcdFx0XHRcdFx0b2s6IGZhbHNlLFxuXHRcdFx0XHRcdFx0Y2hhbmdlZDogZmFsc2UsXG5cdFx0XHRcdFx0XHRlcnJvcjogYHJlYWRpbmctZGVwdGguanNvbiBcdTVERjJcdTYzNUZcdTU3NEZcdUZGMDgke3BhcnNlZC5lcnJvcn1cdUZGMDlcdUZGMENcdTVERjJcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdTRFRTVcdTUxNERcdTg5ODZcdTc2RDZcdTUzOUZcdTU5Q0JcdTUxODVcdTVCQjlcdTMwMDJcdThCRjdcdTUxNDhcdTYyNEJcdTVERTVcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJgLFxuXHRcdFx0XHRcdH07XG5cdFx0XHRcdH1cblx0XHRcdFx0YmFzZSA9IHBhcnNlZC5kYXRhO1xuXHRcdFx0fVxuXHRcdFx0YXBwbHlFZGl0cyhiYXNlLCBlZGl0cyk7XG5cdFx0XHRjb25zdCBzZXJpYWxpemVkID0gc2VyaWFsaXplRGVwdGhEYXRhKGJhc2UpO1xuXHRcdFx0aWYgKHJhdyAhPT0gbnVsbCAmJiBzZXJpYWxpemVkID09PSByYXcpIHtcblx0XHRcdFx0YXdhaXQgdGhpcy5yZWxvYWQoKTtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRhd2FpdCBhZGFwdGVyLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplZCk7XG5cdFx0XHRhd2FpdCB0aGlzLnJlbG9hZCgpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjYvXHU2NTg3XHU0RUY2XHU1OTM5XHU5MUNEXHU1NDdEXHU1NDBEXHVGRjFBXHU1NDBDXHU2QjY1XHU2NkY0XHU2NUIwXHU2RTA1XHU1MzU1XHU0RTJEXHU3Njg0XHU4REVGXHU1Rjg0XHU5NTJFXHUzMDAyICovXG5cdHJlbmFtZVBhdGgob2xkUGF0aDogc3RyaW5nLCBuZXdQYXRoOiBzdHJpbmcpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVXcml0ZShhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hZGFwdGVyKCk7XG5cdFx0XHRpZiAoIShhd2FpdCBhZGFwdGVyLmV4aXN0cyhEQVRBX0ZJTEUpKSkge1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHJhdyA9IGF3YWl0IGFkYXB0ZXIucmVhZChEQVRBX0ZJTEUpO1xuXHRcdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0Ly8gXHU2MzVGXHU1NzRGXHU2NTg3XHU0RUY2XHU0RTBEXHU3OEIwXHVGRjFBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHU1NDBFXHU2NzYxXHU3NkVFXHU0RUNEXHU1NzI4XHU2NUU3XHU4REVGXHU1Rjg0XHVGRjBDXHU2MjEwXHU0RTNBXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU1M0VGXHU2RTA1XHU3NDA2XHUzMDAyXG5cdFx0XHRcdHJldHVybiB7IG9rOiBmYWxzZSwgY2hhbmdlZDogZmFsc2UsIGVycm9yOiBwYXJzZWQuZXJyb3IgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHJlbWFwcGVkID0gcmVtYXBQYXRoKHBhcnNlZC5kYXRhLCBvbGRQYXRoLCBuZXdQYXRoKTtcblx0XHRcdGlmIChyZW1hcHBlZCA9PT0gcGFyc2VkLmRhdGEpIHtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRhd2FpdCBhZGFwdGVyLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplRGVwdGhEYXRhKHJlbWFwcGVkKSk7XG5cdFx0XHQvLyBcdTUxODVcdTVCNThcdTVGRUJcdTcxNjdcdTkxQ0NcdTc2ODRcdTY1RTdcdTk1MkVcdTRFNUZcdTg5ODFcdTU5MzFcdTY1NDhcdUZGMENyZWxvYWQgXHU1MjREXHU2RTMyXHU2N0QzXHU1QzQyXHU1M0VGXHU4MEZEXHU4RkQ4XHU1NzI4XHU4QkZCXHUzMDAyXG5cdFx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUob2xkUGF0aCk7XG5cdFx0XHRhd2FpdCB0aGlzLnJlbG9hZCgpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgZW5xdWV1ZVdyaXRlPFQ+KHRhc2s6ICgpID0+IFByb21pc2U8VD4pOiBQcm9taXNlPFQ+IHtcblx0XHRjb25zdCBydW4gPSB0aGlzLndyaXRlQ2hhaW4udGhlbih0YXNrLCB0YXNrKTtcblx0XHR0aGlzLndyaXRlQ2hhaW4gPSBydW4uY2F0Y2goKCkgPT4gdW5kZWZpbmVkKTtcblx0XHRyZXR1cm4gcnVuO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYxQUpTT04gXHU5MUNDXHU2NzA5XHU4QkIwXHU1RjU1XHVGRjBDXHU0RjQ2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU2MjE2XHU2NTg3XHU0RUY2XHU1MTg1XHU2MjdFXHU0RTBEXHU1MjMwXHU1QkY5XHU1RTk0XHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqIFx1NEY5RFx1OEQ1NiBtZXRhZGF0YUNhY2hlXHVGRjFCXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHU3Njg0XHU2NTg3XHU0RUY2XHU2MzA5XHUzMDBDXHU2NTg3XHU0RUY2XHU3RjNBXHU1OTMxXHUzMDBEXHU0RTRCXHU1OTE2XHU0RTBEXHU4QkVGXHU1MjI0XHUyMDE0XHUyMDE0XG5cdCAqIFx1NTNFQVx1NjcwOVx1Nzg2RVx1NUI5QVx1NjI2Qlx1NEUwRFx1NTIzMFx1NjgwN1x1OTg5OFx1NjI0RFx1N0I5NyBtaXNzaW5nLWhlYWRpbmdcdTMwMDJcblx0ICovXG5cdGNvbGxlY3RJbnZhbGlkRW50cmllcygpOiBJbnZhbGlkRW50cnlbXSB7XG5cdFx0Y29uc3Qgb3V0OiBJbnZhbGlkRW50cnlbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKHRoaXMuZGF0YSkpIHtcblx0XHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0XHRvdXQucHVzaCh7IHBhdGgsIGtleSwgZGVwdGgsIHJlYXNvbjogXCJtaXNzaW5nLWZpbGVcIiB9KTtcblx0XHRcdFx0fVxuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRpZiAoIWNhY2hlKSBjb250aW51ZTsgLy8gXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHVGRjFBXHU0RTBEXHU1MjI0XHU2QjdCXHU1MjExXHVGRjBDXHU0RTBCXHU2QjIxXHU2MjUzXHU1RjAwXHU4QkJFXHU3RjZFXHU5ODc1XHU1MThEXHU3NzBCXHUzMDAyXG5cdFx0XHRjb25zdCBoZWFkaW5ncyA9IChjYWNoZS5oZWFkaW5ncyA/PyBbXSkgYXMgSGVhZGluZ0NhY2hlW107XG5cdFx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQoaGVhZGluZ3MubWFwKChoKSA9PiBub3JtYWxpemVXaGl0ZXNwYWNlKGguaGVhZGluZykpKTtcblx0XHRcdGNvbnN0IG1heE9jY3VycmVuY2UgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdFx0Zm9yIChjb25zdCBoIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVXaGl0ZXNwYWNlKGguaGVhZGluZyk7XG5cdFx0XHRcdG1heE9jY3VycmVuY2Uuc2V0KG5vcm0sIChtYXhPY2N1cnJlbmNlLmdldChub3JtKSA/PyAwKSArIDEpO1xuXHRcdFx0fVxuXHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0Y29uc3QgeyB0ZXh0LCBvY2N1cnJlbmNlIH0gPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0XHRcdGNvbnN0IGF2YWlsYWJsZSA9IG1heE9jY3VycmVuY2UuZ2V0KHRleHQpID8/IDA7XG5cdFx0XHRcdGlmIChhdmFpbGFibGUgPCBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0b3V0LnB1c2goeyBwYXRoLCBrZXksIGRlcHRoLCByZWFzb246IFwibWlzc2luZy1oZWFkaW5nXCIgfSk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIG91dDtcblx0fVxuXG5cdC8qKiBcdTRFMDBcdTk1MkVcdTZFMDVcdTc0MDZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMUFcdThENzAgbXV0YXRlIFx1NTQwOFx1NUU3Nlx1NkQ0MVx1N0EwQlx1RkYwQ1x1NTNFQVx1NTIyMFx1OTY2NFx1Nzg2RVx1OEJBNFx1NzY4NFx1NTkzMVx1NjU0OFx1OTUyRVx1MzAwMiAqL1xuXHRjbGVhbnVwSW52YWxpZEVudHJpZXMoKTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRjb25zdCBpbnZhbGlkID0gdGhpcy5jb2xsZWN0SW52YWxpZEVudHJpZXMoKTtcblx0XHRpZiAoaW52YWxpZC5sZW5ndGggPT09IDApIHJldHVybiBQcm9taXNlLnJlc29sdmUoeyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfSk7XG5cdFx0cmV0dXJuIHRoaXMubXV0YXRlKFxuXHRcdFx0aW52YWxpZC5tYXAoKGVudHJ5KSA9PiAoeyBwYXRoOiBlbnRyeS5wYXRoLCBrZXk6IGVudHJ5LmtleSwgZGVwdGg6IG51bGwgfSkpLFxuXHRcdCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1OEZDMVx1NzlGQlx1RkYxQVx1NjI2Qlx1NjNDRlx1NTE2OCB2YXVsdCBcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1RkYwQ1x1NzUxRlx1NjIxMFx1NkUwNVx1NTM1NVx1Njc2MVx1NzZFRVx1RkYxQlxuICogXHU3ODZFXHU4QkE0XHU1NDBFXHU1OTA3XHU0RUZEXHU1MzlGXHU2NTg3XHU0RUY2XHUzMDAxXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHUzMDAxXHU2MjhBXHU2NzYxXHU3NkVFXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblx1MzAwMlxuICogXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU1NzI4IHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NSByZWFkaW5nLWRlcHRoLWJhY2t1cC88XHU2NUY2XHU5NUY0XHU2MjMzPi8gXHU0RTBCXHVGRjBDXHU0RkREXHU3NTU5XHU1MzlGXHU4REVGXHU1Rjg0XHU3RUQzXHU2Nzg0XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBURmlsZSB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBTY2FuTWF0Y2ggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuTWlncmF0aW9uVGFncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uVGFnSGl0IH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvblNjYW4ge1xuXHRoaXRzOiBNaWdyYXRpb25UYWdIaXRbXTtcblx0LyoqIFx1NjcwOVx1NTQ3RFx1NEUyRFx1NjgwN1x1N0I3RVx1NzY4NFx1NjU4N1x1NEVGNlx1NjU3MFx1MzAwMiAqL1xuXHRmaWxlQ291bnQ6IG51bWJlcjtcblx0aW50ZW5zaXZlQ291bnQ6IG51bWJlcjtcblx0c2tpbUNvdW50OiBudW1iZXI7XG5cdG1hdGNoZXM6IFNjYW5NYXRjaFtdO1xufVxuXG4vKiogXHU2MjZCXHU2M0NGXHU1MTY4IHZhdWx0IFx1NzY4NFx1OEZDMVx1NzlGQlx1NTAxOVx1OTAwOVx1MzAwMlx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1RkYwOFx1OTc1RSBtYXJrZG93biBcdTdCNDlcdUZGMDlcdTc2ODRcdTY1ODdcdTRFRjZcdTk3NTlcdTlFRDhcdThERjNcdThGQzdcdTMwMDIgKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzY2FuVmF1bHRGb3JNaWdyYXRpb24oYXBwOiBBcHApOiBQcm9taXNlPE1pZ3JhdGlvblNjYW4+IHtcblx0Y29uc3QgaGl0czogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Y29uc3QgZmlsZXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBmaWxlIG9mIGFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkpIHtcblx0XHRsZXQgY29udGVudDogc3RyaW5nO1xuXHRcdHRyeSB7XG5cdFx0XHRjb250ZW50ID0gYXdhaXQgYXBwLnZhdWx0LnJlYWQoZmlsZSk7XG5cdFx0fSBjYXRjaCB7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmlsZUhpdHMgPSBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50LCBmaWxlLnBhdGgpO1xuXHRcdGlmIChmaWxlSGl0cy5sZW5ndGggPiAwKSB7XG5cdFx0XHRoaXRzLnB1c2goLi4uZmlsZUhpdHMpO1xuXHRcdFx0ZmlsZXMuYWRkKGZpbGUucGF0aCk7XG5cdFx0fVxuXHR9XG5cdGxldCBpbnRlbnNpdmVDb3VudCA9IDA7XG5cdGxldCBza2ltQ291bnQgPSAwO1xuXHRjb25zdCBtYXRjaGVzOiBTY2FuTWF0Y2hbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKGhpdC5kZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaW50ZW5zaXZlQ291bnQrKztcblx0XHRlbHNlIHNraW1Db3VudCsrO1xuXHRcdG1hdGNoZXMucHVzaCh7IHBhdGg6IGhpdC5wYXRoLCBrZXk6IGhpdC5rZXksIGRlcHRoOiBoaXQuZGVwdGggfSk7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRoaXRzLFxuXHRcdGZpbGVDb3VudDogZmlsZXMuc2l6ZSxcblx0XHRpbnRlbnNpdmVDb3VudCxcblx0XHRza2ltQ291bnQsXG5cdFx0bWF0Y2hlcyxcblx0fTtcbn1cblxuZnVuY3Rpb24gdGltZXN0YW1wKCk6IHN0cmluZyB7XG5cdGNvbnN0IGQgPSBuZXcgRGF0ZSgpO1xuXHRjb25zdCBwYWQgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCBcIjBcIik7XG5cdHJldHVybiAoXG5cdFx0YCR7ZC5nZXRGdWxsWWVhcigpfSR7cGFkKGQuZ2V0TW9udGgoKSArIDEpfSR7cGFkKGQuZ2V0RGF0ZSgpKX1gICtcblx0XHRgLSR7cGFkKGQuZ2V0SG91cnMoKSl9JHtwYWQoZC5nZXRNaW51dGVzKCkpfSR7cGFkKGQuZ2V0U2Vjb25kcygpKX1gXG5cdCk7XG59XG5cbmludGVyZmFjZSBBZGFwdGVyV2l0aElPIHtcblx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHR3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG5cdG1rZGlyKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uQXBwbHlSZXN1bHQge1xuXHRiYWNrdXBEaXI6IHN0cmluZztcblx0YmFja2VkVXBGaWxlczogbnVtYmVyO1xuXHRtb2RpZmllZEZpbGVzOiBudW1iZXI7XG5cdHJlbW92ZWRUYWdzOiBudW1iZXI7XG5cdC8qKiBcdTY4MDdcdTdCN0VcdTYyMTBcdTUyOUZcdTUyMjBcdTk2NjRcdTc2ODRcdTg4NENcdUZGMUFgJHtwYXRofToke2xpbmV9YFx1RkYwQ1x1NEY5Qlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1N0NCRVx1Nzg2RVx1OEZDN1x1NkVFNFx1MzAwMiAqL1xuXHRyZW1vdmVkS2V5czogU2V0PHN0cmluZz47XG5cdGVycm9yczogc3RyaW5nW107XG59XG5cbi8qKiBcdTkwMTBcdTdFQTdcdTUyMUJcdTVFRkFcdTc2RUVcdTVGNTVcdUZGMUFcdTRFMERcdTRGOURcdThENTYgYWRhcHRlci5ta2RpciBcdTY2MkZcdTU0MjZcdTkwMTJcdTVGNTJcdTc2ODRcdTVCOUVcdTczQjBcdTdFQzZcdTgyODJcdTMwMDIgKi9cbmFzeW5jIGZ1bmN0aW9uIGVuc3VyZURpcihhZGFwdGVyOiBBZGFwdGVyV2l0aElPLCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcblx0Y29uc3QgcGFydHMgPSBwYXRoLnNwbGl0KFwiL1wiKS5maWx0ZXIoKHApID0+IHAubGVuZ3RoID4gMCk7XG5cdGxldCBjdXJyZW50ID0gXCJcIjtcblx0Zm9yIChjb25zdCBwYXJ0IG9mIHBhcnRzKSB7XG5cdFx0Y3VycmVudCA9IGN1cnJlbnQubGVuZ3RoID09PSAwID8gcGFydCA6IGAke2N1cnJlbnR9LyR7cGFydH1gO1xuXHRcdGlmICghKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKGN1cnJlbnQpKSkge1xuXHRcdFx0YXdhaXQgYWRhcHRlci5ta2RpcihjdXJyZW50KTtcblx0XHR9XG5cdH1cbn1cblxuLyoqXG4gKiBcdTYyNjdcdTg4NENcdThGQzFcdTc5RkJcdTc2ODRcdTY1ODdcdTRFRjZcdTRGQTdcdTY0Q0RcdTRGNUNcdUZGMUFcdTU5MDdcdTRFRkQgXHUyMTkyIFx1OTAxMFx1NjU4N1x1NEVGNlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1ODg0Q1x1NUMzRVx1MzAwMlxuICogXHU4RkQ0XHU1NkRFXHU5NTE5XHU4QkVGXHU1MjE3XHU4ODY4XHU4MDBDXHU0RTBEXHU2NjJGXHU2MjlCXHU1MUZBXHUyMDE0XHUyMDE0XHU5MEU4XHU1MjA2XHU2NTg3XHU0RUY2XHU1OTMxXHU4RDI1XHU2NUY2XHU1MTc2XHU0RjU5XHU2NTg3XHU0RUY2XHU3RUU3XHU3RUVEXHVGRjBDXG4gKiBcdThDMDNcdTc1MjhcdTY1QjlcdUZGMDhcdTU0N0RcdTRFRTRcdUZGMDlcdThEMUZcdThEMjNcdTYyOEFcdTk1MTlcdThCRUZcdTYzRDBcdTc5M0FcdTdFRDlcdTc1MjhcdTYyMzdcdUZGMUJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTc1MzEgbWFpbi50cyBcdTU3MjhcdTYyMTBcdTUyOUZcdTU0MEVcdTYyNjdcdTg4NENcdTMwMDJcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlbW92ZVRhZ3NXaXRoQmFja3VwKFxuXHRhcHA6IEFwcCxcblx0aGl0czogTWlncmF0aW9uVGFnSGl0W10sXG4pOiBQcm9taXNlPE1pZ3JhdGlvbkFwcGx5UmVzdWx0PiB7XG5cdC8vIFNBRkVUWTogXHU0RTBFIGRhdGEtc3RvcmUgXHU3NkY4XHU1NDBDXHVGRjBDYWRhcHRlciBcdTc2ODQgZXhpc3RzL3JlYWQvd3JpdGUvbWtkaXIgXHU2NjJGXG5cdC8vIFx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdUZGMUJta2RpciBcdTc1MjhcdTRFOEVcdTUyMUJcdTVFRkFcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTMwMDJcblx0Y29uc3QgYWRhcHRlciA9IGFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgQWRhcHRlcldpdGhJTztcblx0Y29uc3QgYmFja3VwRGlyID0gYHJlYWRpbmctZGVwdGgtYmFja3VwLyR7dGltZXN0YW1wKCl9YDtcblx0Y29uc3QgcmVzdWx0OiBNaWdyYXRpb25BcHBseVJlc3VsdCA9IHtcblx0XHRiYWNrdXBEaXIsXG5cdFx0YmFja2VkVXBGaWxlczogMCxcblx0XHRtb2RpZmllZEZpbGVzOiAwLFxuXHRcdHJlbW92ZWRUYWdzOiAwLFxuXHRcdHJlbW92ZWRLZXlzOiBuZXcgU2V0PHN0cmluZz4oKSxcblx0XHRlcnJvcnM6IFtdLFxuXHR9O1xuXG5cdGNvbnN0IGJ5UGF0aCA9IG5ldyBNYXA8c3RyaW5nLCBNaWdyYXRpb25UYWdIaXRbXT4oKTtcblx0Zm9yIChjb25zdCBoaXQgb2YgaGl0cykge1xuXHRcdGlmICghYnlQYXRoLmhhcyhoaXQucGF0aCkpIGJ5UGF0aC5zZXQoaGl0LnBhdGgsIFtdKTtcblx0XHRieVBhdGguZ2V0KGhpdC5wYXRoKT8ucHVzaChoaXQpO1xuXHR9XG5cblx0Zm9yIChjb25zdCBbcGF0aCwgZmlsZUhpdHNdIG9mIGJ5UGF0aCkge1xuXHRcdGNvbnN0IGZpbGUgPSBhcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRcdGlmICghZmlsZSkge1xuXHRcdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU4REYzXHU4RkM3YCk7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0dHJ5IHtcblx0XHRcdC8vIFx1NTkwN1x1NEVGRFx1NEZERFx1NzU1OVx1NTM5Rlx1NzZFRVx1NUY1NVx1N0VEM1x1Njc4NFx1RkYwQ1x1NzZGNFx1NjNBNVx1ODQzRFx1NTczMFx1NUJGOVx1NUU5NFx1NjU4N1x1NEVGNlx1NTkzOVx1MzAwMlxuXHRcdFx0Y29uc3QgYmFja3VwUGF0aCA9IGAke2JhY2t1cERpcn0vJHtwYXRofWA7XG5cdFx0XHRjb25zdCBwYXJlbnQgPSBiYWNrdXBQYXRoLnNsaWNlKDAsIGJhY2t1cFBhdGgubGFzdEluZGV4T2YoXCIvXCIpKTtcblx0XHRcdGF3YWl0IGVuc3VyZURpcihhZGFwdGVyLCBwYXJlbnQpO1xuXHRcdFx0Y29uc3Qgb3JpZ2luYWwgPSBhd2FpdCBhZGFwdGVyLnJlYWQocGF0aCk7XG5cdFx0XHRhd2FpdCBhZGFwdGVyLndyaXRlKGJhY2t1cFBhdGgsIG9yaWdpbmFsKTtcblx0XHRcdHJlc3VsdC5iYWNrZWRVcEZpbGVzKys7XG5cdFx0fSBjYXRjaCAoZSkge1xuXHRcdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU1OTA3XHU0RUZEXHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlcdUZGMENcdThCRTVcdTY1ODdcdTRFRjZcdThERjNcdThGQzdcdTRFMERcdTY1MzlgKTtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblxuXHRcdHRyeSB7XG5cdFx0XHRjb25zdCBjb250ZW50ID0gYXdhaXQgYXBwLnZhdWx0LnJlYWQoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdFx0XHRsZXQgZGlydHkgPSBmYWxzZTtcblx0XHRcdGZvciAoY29uc3QgaGl0IG9mIGZpbGVIaXRzKSB7XG5cdFx0XHRcdGNvbnN0IGN1cnJlbnQgPSBsaW5lc1toaXQubGluZV07XG5cdFx0XHRcdGlmIChjdXJyZW50ID09PSB1bmRlZmluZWQpIHtcblx0XHRcdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH06JHtoaXQubGluZSArIDF9IFx1ODg0Q1x1NTNGN1x1OEQ4QVx1NzU0Q1x1RkYwQ1x1NjcyQVx1NTkwNFx1NzQwNmApO1xuXHRcdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGlmIChjdXJyZW50ICE9PSBoaXQucmF3TGluZSkge1xuXHRcdFx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChcblx0XHRcdFx0XHRcdGAke3BhdGh9OiR7aGl0LmxpbmUgKyAxfSBcdTUxODVcdTVCQjlcdTRFMEVcdTYyNkJcdTYzQ0ZcdTY1RjZcdTRFMERcdTRFMDBcdTgxRjRcdUZGMDhcdTY1ODdcdTRFRjZcdTVERjJcdTg4QUJcdTRGRUVcdTY1MzlcdUZGMUZcdUZGMDlcdUZGMENcdThCRTVcdTY4MDdcdTdCN0VcdTY3MkFcdTUyMjBcdTk2NjRgLFxuXHRcdFx0XHRcdCk7XG5cdFx0XHRcdFx0Y29udGludWU7XG5cdFx0XHRcdH1cblx0XHRcdFx0bGluZXNbaGl0LmxpbmVdID0gaGl0LmxpbmVXaXRob3V0VGFnO1xuXHRcdFx0XHRkaXJ0eSA9IHRydWU7XG5cdFx0XHRcdHJlc3VsdC5yZW1vdmVkVGFncysrO1xuXHRcdFx0XHRyZXN1bHQucmVtb3ZlZEtleXMuYWRkKGAke3BhdGh9OiR7aGl0LmxpbmV9YCk7XG5cdFx0XHR9XG5cdFx0XHRpZiAoZGlydHkpIHtcblx0XHRcdFx0YXdhaXQgYXBwLnZhdWx0Lm1vZGlmeShmaWxlIGFzIFRGaWxlLCBsaW5lcy5qb2luKFwiXFxuXCIpKTtcblx0XHRcdFx0cmVzdWx0Lm1vZGlmaWVkRmlsZXMrKztcblx0XHRcdH1cblx0XHR9IGNhdGNoIChlKSB7XG5cdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOWApO1xuXHRcdH1cblx0fVxuXHRyZXR1cm4gcmVzdWx0O1xufVxuIiwgIi8qKlxuICogXHU1OTI3XHU3RUIyXHVGRjA4T3V0bGluZVx1RkYwOVx1OTc2Mlx1Njc3Rlx1NEUwQVx1ODI3Mlx1RkYxQVx1OTc1RVx1NUI5OFx1NjVCOSBET00gXHU5NkM2XHU2MjEwXHVGRjBDXHU1QzNEXHU1MjlCXHU4MDBDXHU0RTNBXHUzMDAyXG4gKiBcdTdFRDNcdTY3ODRcdTUwNDdcdThCQkVcdUZGMUEub3V0bGluZS90cmVlLWl0ZW0taW5uZXIgXHU2MjdGXHU4RjdEXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHUzMDAxXHU5ODdBXHU1RThGXHU0RTBFXHU2NTg3XHU0RUY2XHU0RTAwXHU4MUY0XHUzMDAyXG4gKiBcdTRFRkJcdTRGNTVcdTRFMDBcdTczQUZcdTVCRjlcdTRFMERcdTRFMEFcdTVDMzFcdThERjNcdThGQzdcdThCRTVcdTk3NjJcdTY3N0ZcdTIwMTRcdTIwMTRcdTRFMERcdTVGOTdcdTYyQTVcdTk1MTlcdTUyMzdcdTVDNEZcdUZGMENcdTUyOUZcdTgwRkRcdTk2NERcdTdFQTdcdTRFM0FcdTRFMERcdTRFMEFcdTgyNzJcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB7IG5vcm1hbGl6ZVdoaXRlc3BhY2UgfSBmcm9tIFwiLi9jb3JlXCI7XG5cbmV4cG9ydCBjbGFzcyBPdXRsaW5lQ29sb3JlciB7XG5cdHByaXZhdGUgcmVhZG9ubHkgb2JzZXJ2ZXJzID0gbmV3IE1hcDxIVE1MRWxlbWVudCwgTXV0YXRpb25PYnNlcnZlcj4oKTtcblx0cHJpdmF0ZSBhcHA6IEFwcCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIHN0b3JlOiBEZXB0aFN0b3JlIHwgbnVsbCA9IG51bGw7XG5cblx0YXR0YWNoKGFwcDogQXBwLCBzdG9yZTogRGVwdGhTdG9yZSk6IHZvaWQge1xuXHRcdHRoaXMuYXBwID0gYXBwO1xuXHRcdHRoaXMuc3RvcmUgPSBzdG9yZTtcblx0XHR0aGlzLnNjYW5QYW5lbHMoKTtcblx0fVxuXG5cdGRldGFjaCgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IG9ic2VydmVyIG9mIHRoaXMub2JzZXJ2ZXJzLnZhbHVlcygpKSBvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuY2xlYXIoKTtcblx0XHR0aGlzLmFwcCA9IG51bGw7XG5cdFx0dGhpcy5zdG9yZSA9IG51bGw7XG5cdH1cblxuXHQvKiogXHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHU2MjQwXHU2NzA5IG91dGxpbmUgXHU5NzYyXHU2NzdGXHVGRjA4XHU1MjA3XHU2MzYyXHU2NTg3XHU0RUY2L1x1NUUwM1x1NUM0MFx1NTNEOFx1NTMxNi9cdTY1NzBcdTYzNkVcdTUzRDhcdTUzMTZcdTY1RjZcdThDMDNcdTc1MjhcdUZGMDlcdTMwMDIgKi9cblx0c2NhblBhbmVscygpOiB2b2lkIHtcblx0XHRjb25zdCBhcHAgPSB0aGlzLmFwcDtcblx0XHRpZiAoIWFwcCkgcmV0dXJuO1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiBhcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShcIm91dGxpbmVcIikpIHtcblx0XHRcdGNvbnN0IGNvbnRhaW5lciA9IGxlYWYudmlldz8uY29udGFpbmVyRWw7XG5cdFx0XHRpZiAoIWNvbnRhaW5lcikgY29udGludWU7XG5cdFx0XHR0aGlzLmVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcik7XG5cdFx0XHR0aGlzLmNvbG9yUGFuZWwoY29udGFpbmVyKTtcblx0XHR9XG5cdFx0dGhpcy5zd2VlcERldGFjaGVkKCk7XG5cdH1cblxuXHRwcml2YXRlIGVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcblx0XHRpZiAodGhpcy5vYnNlcnZlcnMuaGFzKGNvbnRhaW5lcikpIHJldHVybjtcblx0XHRsZXQgc2NoZWR1bGVkID0gZmFsc2U7XG5cdFx0Y29uc3Qgb2JzZXJ2ZXIgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigoKSA9PiB7XG5cdFx0XHQvLyBcdTU0MDhcdTVFNzZcdTRFMDBcdThGNkUgRE9NIFx1NjI5Nlx1NTJBOFx1NEUzQVx1NEUwMFx1NkIyMVx1OTFDRFx1NjI2Qlx1MzAwMlxuXHRcdFx0aWYgKHNjaGVkdWxlZCkgcmV0dXJuO1xuXHRcdFx0c2NoZWR1bGVkID0gdHJ1ZTtcblx0XHRcdHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0XHRzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRcdFx0aWYgKGNvbnRhaW5lci5pc0Nvbm5lY3RlZCAhPT0gZmFsc2UpIHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdFx0fSwgMTUwKTtcblx0XHR9KTtcblx0XHRvYnNlcnZlci5vYnNlcnZlKGNvbnRhaW5lciwgeyBjaGlsZExpc3Q6IHRydWUsIHN1YnRyZWU6IHRydWUsIGNoYXJhY3RlckRhdGE6IHRydWUgfSk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuc2V0KGNvbnRhaW5lciwgb2JzZXJ2ZXIpO1xuXHR9XG5cblx0cHJpdmF0ZSBzd2VlcERldGFjaGVkKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgW2NvbnRhaW5lciwgb2JzZXJ2ZXJdIG9mIHRoaXMub2JzZXJ2ZXJzKSB7XG5cdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkID09PSBmYWxzZSkge1xuXHRcdFx0XHRvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0XHRcdHRoaXMub2JzZXJ2ZXJzLmRlbGV0ZShjb250YWluZXIpO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdC8qKiBcdTdFRDlcdTUzNTVcdTRFMkEgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdTc2ODRcdTY3NjFcdTc2RUVcdTRFMEFcdTgyNzJcdTMwMDJcdTYyNDBcdTY3MDkgRE9NIFx1NjdFNVx1OEJFMlx1OTBGRFx1NTA1QVx1NEU4Nlx1N0VEM1x1Njc4NFx1OTYzMlx1NUZBMVx1MzAwMiAqL1xuXHRwcml2YXRlIGNvbG9yUGFuZWwoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGNvbnN0IHN0b3JlID0gdGhpcy5zdG9yZTtcblx0XHRpZiAoIWFwcCB8fCAhc3RvcmUpIHJldHVybjtcblx0XHRjb25zdCBwYXRoID0gYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhdGg7XG5cdFx0aWYgKCFwYXRoIHx8ICFzdG9yZS5kYXRhW3BhdGhdKSByZXR1cm47XG5cblx0XHRjb25zdCBpdGVtcyA9IGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0taW5uZXJcIik7XG5cdFx0aWYgKGl0ZW1zLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBpbm5lciBvZiBpdGVtcykge1xuXHRcdFx0Y29uc3QgdGV4dCA9IGlubmVyLnRleHRDb250ZW50ID8/IFwiXCI7XG5cdFx0XHRjb25zdCBub3JtYWxpemVkID0gbm9ybWFsaXplV2hpdGVzcGFjZSh0ZXh0KTtcblx0XHRcdGlmIChub3JtYWxpemVkLmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQobm9ybWFsaXplZCkgPz8gMCkgKyAxO1xuXHRcdFx0Y291bnRzLnNldChub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGNvbnN0IGRlcHRoID0gc3RvcmUubG9va3VwRGVwdGgocGF0aCwgbm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0XHQvLyBcdTRFMEFcdTgyNzJcdTc2RUVcdTY4MDdcdTkwMDkgaW5uZXIgXHU3Njg0XHU2NzAwXHU4RkQxXHU1M0VGXHU3NzQwXHU4MjcyXHU3OTU2XHU1MTQ4XHVGRjA4dHJlZS1pdGVtLXNlbGYgXHU0RjE4XHU1MTQ4XHVGRjA5XHVGRjBDXG5cdFx0XHQvLyBcdTYyN0VcdTRFMERcdTUyMzBcdTVDMzFcdTc2RjRcdTYzQTVcdTdFRDkgaW5uZXIgXHU0RTBBXHU4MjcyXHUyMDE0XHUyMDE0XHU3RUQzXHU2Nzg0XHU1REVFXHU1RjAyXHU1M0VBXHU1RjcxXHU1NENEXHU2NTQ4XHU2NzlDXHVGRjBDXHU0RTBEXHU1RjcxXHU1NENEXHU2QjYzXHU3ODZFXHU2MDI3XHUzMDAyXG5cdFx0XHRjb25zdCBob3N0ID1cblx0XHRcdFx0aW5uZXIuY2xvc2VzdDxIVE1MRWxlbWVudD4oXCIudHJlZS1pdGVtLXNlbGZcIikgPz9cblx0XHRcdFx0aW5uZXIuY2xvc2VzdDxIVE1MRWxlbWVudD4oXCIudHJlZS1pdGVtXCIpID8/XG5cdFx0XHRcdGlubmVyO1xuXHRcdFx0aG9zdC5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBob3N0LmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxufVxuIiwgIi8qKlxuICogXHU4QkJFXHU3RjZFXHVGRjFBXHU3Q0JFXHU4QkZCL1x1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NS9cdTZERjFcdTRFM0JcdTk4OThcdTUyMDZcdTUyMkJcdUZGMDlcdUZGMENcdTRFRTUgQ1NTIFx1NTNEOFx1OTFDRlx1NkNFOFx1NTE2NSBib2R5XHVGRjBDXG4gKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTMwMDFcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTMwMDFcdTU5MjdcdTdFQjJcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTdFQzRcdTUzRDhcdTkxQ0ZcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcblxuLyoqIFx1OEJCRVx1N0Y2RVx1OTg3NVx1NEY5RFx1OEQ1Nlx1NzY4NFx1NjNEMlx1NEVGNlx1NTk1MVx1N0VBNlx1RkYxQW1haW4udHMgXHU3Njg0XHU2M0QyXHU0RUY2XHU3QzdCXHU1QjlFXHU3M0IwXHU1QjgzXHVGRjA4XHU5MDdGXHU1MTREXHU1RkFBXHU3M0FGXHU1QkZDXHU1MTY1XHVGRjA5XHUzMDAyICovXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aEhvc3Qge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3M7XG5cdHJlYWRvbmx5IHN0b3JlOiBEZXB0aFN0b3JlO1xuXHRzYXZlU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPjtcblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0RlcHRoU2V0dGluZ3Mge1xuXHRpbnRlbnNpdmVMaWdodDogc3RyaW5nO1xuXHRpbnRlbnNpdmVEYXJrOiBzdHJpbmc7XG5cdHNraW1MaWdodDogc3RyaW5nO1xuXHRza2ltRGFyazogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7XG5cdGludGVuc2l2ZUxpZ2h0OiBcIiNjOTJhMmFcIixcblx0aW50ZW5zaXZlRGFyazogXCIjZmY4Nzg3XCIsXG5cdHNraW1MaWdodDogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxuXHRza2ltRGFyazogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxufTtcblxuLyoqXG4gKiBcdTRGRERcdTVCODhcdTc2ODRcdTk4OUNcdTgyNzJcdTUwM0NcdTY4MjFcdTlBOENcdUZGMUFoZXhcdTMwMDFyZ2IoKS9oc2woKVx1MzAwMXZhcigtLXgpXHUzMDAxXHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHUzMDAyXG4gKiBcdTYyRDJcdTdFRERcdTVGMTVcdTUzRjcvXHU1MjA2XHU1M0Y3L1x1NUMxNlx1NjJFQ1x1NTNGNy9cdTgyQjFcdTYyRUNcdTUzRjdcdUZGMENcdTk2MzJcdTZCNjIgQ1NTIFx1NkNFOFx1NTE2NVx1OTAwM1x1NTFGQVx1NTNEOFx1OTFDRlx1NTAzQ1x1NEUwQVx1NEUwQlx1NjU4N1x1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZTogc3RyaW5nKTogYm9vbGVhbiB7XG5cdGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG5cdGlmICh2Lmxlbmd0aCA9PT0gMCB8fCB2Lmxlbmd0aCA+IDY0KSByZXR1cm4gZmFsc2U7XG5cdGlmICgvW1wiJzs8Pnt9XFxcXF0vLnRlc3QodikpIHJldHVybiBmYWxzZTtcblx0cmV0dXJuIHRydWU7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdC8qKiBcdThCQkVcdTdGNkVcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTZFMzJcdTY3RDNcdTUzRDhcdTkxQ0ZcdUZGMDhcdTRFMERcdTkxQ0RcdTYzMDIgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdUZGMDlcdTMwMDIgKi9cblx0cmVmcmVzaCgpOiB2b2lkO1xuXHQvKiogXHU1Mzc4XHU4RjdEXHU2NUY2XHU3OUZCXHU5NjY0IDxzdHlsZT4gXHU1MTQzXHU3RDIwXHUzMDAyICovXG5cdGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuLyoqXG4gKiBcdTZDRThcdTUxNjUgYm9keSBcdTRGNUNcdTc1MjhcdTU3REZcdTc2ODQgQ1NTIFx1NTNEOFx1OTFDRlx1NUU3Nlx1OEZENFx1NTZERVx1NjNBN1x1NTIzNlx1NTNFNVx1NjdDNFx1MzAwMlxuICogXHU4QkJFXHU3RjZFXHU5NzVFXHU2Q0Q1XHU1MDNDXHU2NUY2XHU4QkU1XHU5ODc5XHU1NkRFXHU5MDAwXHU5RUQ4XHU4QkE0XHU4MjcyXHVGRjBDXHU0RTBEXHU4QkE5XHU5NTE5XHU4QkVGXHU3Njg0IENTUyBcdThGREJcdTUxNjVcdTY1ODdcdTY4NjNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb2xvclZhcmlhYmxlcyhcblx0Z2V0U2V0dGluZ3M6ICgpID0+IFJlYWRpbmdEZXB0aFNldHRpbmdzLFxuKTogQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdGNvbnN0IHN0eWxlRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3R5bGVcIik7XG5cdHN0eWxlRWwuaWQgPSBcInJlYWRpbmctZGVwdGgtY29sb3JzXCI7XG5cdGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGVFbCk7XG5cblx0Y29uc3QgcmVuZGVyID0gKCk6IHZvaWQgPT4ge1xuXHRcdGNvbnN0IHMgPSBnZXRTZXR0aW5ncygpO1xuXHRcdGNvbnN0IHBpY2sgPSAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IHN0cmluZyk6IHN0cmluZyA9PlxuXHRcdFx0aXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgPyB2YWx1ZS50cmltKCkgOiBmYWxsYmFjaztcblx0XHRzdHlsZUVsLnRleHRDb250ZW50ID0gW1xuXHRcdFx0YGJvZHkudGhlbWUtbGlnaHQgeyAtLXJkLWludGVuc2l2ZTogJHtwaWNrKHMuaW50ZW5zaXZlTGlnaHQsIERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltTGlnaHQsIERFRkFVTFRfU0VUVElOR1Muc2tpbUxpZ2h0KX07IH1gLFxuXHRcdFx0YGJvZHkudGhlbWUtZGFyayB7IC0tcmQtaW50ZW5zaXZlOiAke3BpY2socy5pbnRlbnNpdmVEYXJrLCBERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZURhcmspfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltRGFyaywgREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyayl9OyB9YCxcblx0XHRdLmpvaW4oXCJcXG5cIik7XG5cdH07XG5cdHJlbmRlcigpO1xuXG5cdHJldHVybiB7XG5cdFx0cmVmcmVzaDogcmVuZGVyLFxuXHRcdGRpc3Bvc2U6ICgpID0+IHtcblx0XHRcdHN0eWxlRWwucmVtb3ZlKCk7XG5cdFx0fSxcblx0fTtcbn1cblxuZXhwb3J0IGNsYXNzIFJlYWRpbmdEZXB0aFNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcblx0cHJpdmF0ZSBpbnZhbGlkTGlzdEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIGRhdGFTdGF0dXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSB1bnN1YnNjcmliZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cblx0Y29uc3RydWN0b3IoXG5cdFx0YXBwOiBBcHAsXG5cdFx0cHJpdmF0ZSByZWFkb25seSBwbHVnaW46IFJlYWRpbmdEZXB0aEhvc3QsXG5cdCkge1xuXHRcdC8vIFBsdWdpblNldHRpbmdUYWIgXHU5NzAwXHU4OTgxXHU3NzFGXHU1QjlFXHU3Njg0XHU2M0QyXHU0RUY2XHU1QjlFXHU0RjhCXHU1MDVBXHU2Q0U4XHU1MThDXHU5NTJFXHVGRjFCXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU4OTg2XHU3NkQ2XHU1QjgzXHU3Njg0XHU1MTY4XHU5MEU4XHU1QjU3XHU2QkI1XHUzMDAyXG5cdFx0Ly8gU0FGRVRZOiBSZWFkaW5nRGVwdGhQbHVnaW4gXHU3RUQzXHU2Nzg0XHU0RTBBXHU1NDBDXHU2NUY2XHU2RUUxXHU4REIzXHU0RTI0XHU4MDA1XHVGRjBDXHU2QjY0XHU1OTA0XHU0RUM1XHU1NzI4XHU3RjE2XHU4QkQxXHU2NzFGXHU2MjUzXHU5MDFBXHU3QzdCXHU1NzhCXHVGRjFCXG5cdFx0Ly8gXHU4RkQwXHU4ODRDXHU2NUY2XHU0RjIwXHU1MTY1XHU3Njg0XHU2QzM4XHU4RkRDXHU2NjJGXHU2M0QyXHU0RUY2XHU2NzJDXHU0RjUzXHVGRjBDXHU0RTBEXHU1M0VGXHU4MEZEXHU2NjJGXHU1M0VBXHU1QjlFXHU3M0IwXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU3Njg0XHU1MTc2XHU0RUQ2XHU1QkY5XHU4QzYxXHUzMDAyXG5cdFx0c3VwZXIoYXBwLCBwbHVnaW4gYXMgbmV2ZXIpO1xuXHR9XG5cblx0ZGlzcGxheSgpOiB2b2lkIHtcblx0XHRjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuXHRcdGNvbnRhaW5lckVsLmVtcHR5KCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IHRoaXMucGx1Z2luLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKSk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgyXCIsIHsgdGV4dDogXCJSZWFkaW5nIERlcHRoIFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiIH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgI2M5MmEyYVx1MzAwMlx1NjUyRlx1NjMwMSBoZXhcdTMwMDFyZ2IoKVx1MzAwMXZhcigtLXgpIFx1N0I0OSBDU1MgXHU5ODlDXHU4MjcyXHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0ID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodCk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTdDQkVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0ICNmZjg3ODdcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmspO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1XHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCB2YXIoLS10ZXh0LWZhaW50KVx1RkYwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1NzY4NFx1NUYzMVx1NTMxNlx1NjU4N1x1NjcyQ1x1ODI3Mlx1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLnNraW1MaWdodClcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodCA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgdmFyKC0tdGV4dC1mYWludClcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyaylcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmspXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrKTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NjA2Mlx1NTkwRFx1OUVEOFx1OEJBNFx1OTg5Q1x1ODI3MlwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTU2REJcdTk4NzlcdTk4OUNcdTgyNzJcdTUxNjhcdTkwRThcdTkxQ0RcdTdGNkVcdTRFM0FcdTlFRDhcdThCQTRcdTUwM0NcdTMwMDJcIilcblx0XHRcdC5hZGRCdXR0b24oKGJ1dHRvbikgPT5cblx0XHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTkxQ0RcdTdGNkVcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR0aGlzLmRpc3BsYXkoKTtcblx0XHRcdFx0fSksXG5cdFx0XHQpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XCIgfSk7XG5cdFx0dGhpcy5kYXRhU3RhdHVzRWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIiB9KTtcblx0XHR0aGlzLmludmFsaWRMaXN0RWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBjbGVhbnVwUm93ID0gbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTRFQ0UgcmVhZGluZy1kZXB0aC5qc29uIFx1NEUyRFx1NTIyMFx1OTY2NFx1NEUwQVx1OTc2Mlx1NTIxN1x1NTFGQVx1NzY4NFx1NTE2OFx1OTBFOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHVGRjBDXHU0RTBEXHU1RjcxXHU1NENEXHU1MTc2XHU0RUQ2XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXCIpO1xuXHRcdGNsZWFudXBSb3cuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRidXR0b24uc2V0QnV0dG9uVGV4dChcIlx1NkUwNVx1NzQwNlwiKS5vbkNsaWNrKGFzeW5jICgpID0+IHtcblx0XHRcdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUuY2xlYW51cEludmFsaWRFbnRyaWVzKCk7XG5cdFx0XHRcdGlmICghcmVzdWx0Lm9rKSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NkUwNVx1NzQwNlx1NTkzMVx1OEQyNVwiKTtcblx0XHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5ub3RpZnkocmVzdWx0LmNoYW5nZWQgPyBcIlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NURGMlx1NkUwNVx1NzQwNlx1MzAwMlwiIDogXCJcdTZDQTFcdTY3MDlcdTk3MDBcdTg5ODFcdTZFMDVcdTc0MDZcdTc2ODRcdTY3NjFcdTc2RUVcdTMwMDJcIik7XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpO1xuXHRcdFx0fSksXG5cdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEJGNFx1NjYwRVwiIH0pO1xuXHRcdGNvbnN0IGhlbHAgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRoZWxwLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHR0ZXh0OiBcIlx1NkUwNVx1NTM1NVx1NEZERFx1NUI1OFx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZVx1RkYwOFx1N0NCRVx1OEJGQlx1RkYwOS8gc2tpbVx1RkYwOFx1NzU2NVx1OEJGQlx1RkYwOVx1MzAwMlx1NjgwN1x1OTg5OFx1NjUzOVx1NTQwRFx1NTQwRVx1Njc2MVx1NzZFRVx1ODFFQVx1NTJBOFx1NTkzMVx1NjU0OFx1NUU3Nlx1NTFGQVx1NzNCMFx1NTcyOFx1NEUwQVx1NjVCOVx1NTIxN1x1ODg2OFx1RkYxQlx1N0IxNFx1OEJCMFx1NjU4N1x1NEVGNlx1NjUzOVx1NTQwRC9cdTc5RkJcdTUyQThcdTY1RjZcdThERUZcdTVGODRcdTk1MkVcdTRGMUFcdTgxRUFcdTUyQThcdThEREZcdTk2OEZcdTMwMDJcIixcblx0XHR9KTtcblxuXHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0fVxuXG5cdHByaXZhdGUgYWRkU3dhdGNoKGlucHV0OiBIVE1MSW5wdXRFbGVtZW50LCBnZXRDb2xvcjogKCkgPT4gc3RyaW5nKTogdm9pZCB7XG5cdFx0Y29uc3Qgc3dhdGNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudChcInNwYW5cIik7XG5cdFx0c3dhdGNoLmNsYXNzTmFtZSA9IFwicmQtY29sb3ItcHJldmlld1wiO1xuXHRcdGNvbnN0IHBhaW50ID0gKCk6IHZvaWQgPT4ge1xuXHRcdFx0Y29uc3QgdmFsdWUgPSBnZXRDb2xvcigpLnRyaW0oKTtcblx0XHRcdHN3YXRjaC5zdHlsZS5iYWNrZ3JvdW5kID0gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgJiYgdmFsdWUuc3RhcnRzV2l0aChcIiNcIikgPyB2YWx1ZSA6IFwidHJhbnNwYXJlbnRcIjtcblx0XHR9O1xuXHRcdHBhaW50KCk7XG5cdFx0aW5wdXQuYWRkRXZlbnRMaXN0ZW5lcihcImlucHV0XCIsIHBhaW50KTtcblx0XHRpbnB1dC5pbnNlcnRBZGphY2VudEVsZW1lbnQoXCJhZnRlcmVuZFwiLCBzd2F0Y2gpO1xuXHR9XG5cblx0LyoqIFx1NkUzMlx1NjdEM1x1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1NEUwRVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTIxN1x1ODg2OFx1RkYwOFx1OTY4RiBzdG9yZSBcdTUzRDhcdTUzMTZcdTgxRUFcdTUyQThcdTUyMzdcdTY1QjBcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZW5kZXJEYXRhU2VjdGlvbigpOiB2b2lkIHtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMucGx1Z2luLnN0b3JlO1xuXHRcdGlmICh0aGlzLmRhdGFTdGF0dXNFbCkge1xuXHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0Y29uc3QgZXJyID0gdGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHRcdGVyci5zZXRUZXh0KFxuXHRcdFx0XHRcdGByZWFkaW5nLWRlcHRoLmpzb24gXHU2NUUwXHU2Q0Q1XHU4OUUzXHU2NzkwXHVGRjFBJHtzdG9yZS5sb2FkRXJyb3J9XFxuYCArXG5cdFx0XHRcdFx0XHRcIlx1NjNEMlx1NEVGNlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1OEJFNVx1NjU4N1x1NEVGNlx1RkYwQ1x1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NTQwRVx1OTFDRFx1NjVCMFx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1MzAwMlwiLFxuXHRcdFx0XHQpO1xuXHRcdFx0fSBlbHNlIGlmICghc3RvcmUuZXhpc3RzT25EaXNrKSB7XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1QzFBXHU0RTBEXHU1QjU4XHU1NzI4XHUyMDE0XHUyMDE0XHU5OTk2XHU2QjIxXHU0RjdGXHU3NTI4XHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MjE2XHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU2NUY2XHU0RjFBXHU4MUVBXHU1MkE4XHU1MjFCXHU1RUZBXHUzMDAyXCIsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGV0IGZpbGVzID0gMDtcblx0XHRcdFx0bGV0IGVudHJpZXMgPSAwO1xuXHRcdFx0XHRmb3IgKGNvbnN0IHZhbHVlIG9mIE9iamVjdC52YWx1ZXMoc3RvcmUuZGF0YSkgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5bXSkge1xuXHRcdFx0XHRcdGZpbGVzKys7XG5cdFx0XHRcdFx0ZW50cmllcyArPSBPYmplY3Qua2V5cyh2YWx1ZSkubGVuZ3RoO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogYFx1NURGMlx1NTJBMFx1OEY3RFx1RkYxQSR7ZmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNlx1MzAwMSR7ZW50cmllc30gXHU2NzYxXHU1MjEyXHU1MjA2XHUzMDAyYCxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0aGlzLmludmFsaWRMaXN0RWwpIHtcblx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdUZGMDhcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTYzNUZcdTU3NEZcdTY3MUZcdTk1RjRcdTRFMERcdTUyMjRcdTVCOUFcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgaW52YWxpZCA9IHN0b3JlLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1NkNBMVx1NjcwOVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1MzAwMlwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IGVudHJ5IG9mIGludmFsaWQpIHtcblx0XHRcdFx0Y29uc3Qgcm93ID0gdGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1pbnZhbGlkLWVudHJ5XCIgfSk7XG5cdFx0XHRcdGNvbnN0IHJlYXNvbiA9IGVudHJ5LnJlYXNvbiA9PT0gXCJtaXNzaW5nLWZpbGVcIiA/IFwiXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XCIgOiBcIlx1NjgwN1x1OTg5OFx1NEUwRFx1NUI1OFx1NTcyOFwiO1xuXHRcdFx0XHRyb3cuc2V0VGV4dChgJHtlbnRyeS5wYXRofSA6OiAke2VudHJ5LmtleX1cdUZGMDgke2VudHJ5LmRlcHRofVx1RkYwQyR7cmVhc29ufVx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdGhpZGUoKTogdm9pZCB7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IG51bGw7XG5cdH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBS0EsSUFBQUEsbUJBQTJEOzs7QUNDM0QsbUJBQXlEO0FBRXpELGtCQUFtRDs7O0FDSzVDLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELFNBQU8sRUFBRSxRQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUs7QUFDcEM7QUFFQSxJQUFNLGFBQWE7QUFXWixTQUFTLGdCQUNmLEtBQ0EsWUFDdUM7QUFDdkMsUUFBTSxPQUFPLG9CQUFvQixHQUFHO0FBQ3BDLE1BQUksV0FBVyxJQUFJLElBQUksR0FBRztBQUN6QixXQUFPLEVBQUUsTUFBTSxNQUFNLFlBQVksRUFBRTtBQUFBLEVBQ3BDO0FBQ0EsUUFBTSxJQUFJLFdBQVcsS0FBSyxJQUFJO0FBQzlCLE1BQUksR0FBRztBQUNOLFVBQU0sT0FBTyxFQUFFLENBQUM7QUFDaEIsVUFBTSxJQUFJLFNBQVMsRUFBRSxDQUFDLEdBQUcsRUFBRTtBQUMzQixRQUFJLEtBQUssU0FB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aUJBQWlCLFNBQVMsTUFBTTtBQUN2QyxVQUFJLEtBQUssUUFBUztBQUNsQixXQUFLLFVBQVU7QUFDZixjQUFRLFdBQVc7QUFDbkIsY0FBUSxRQUFRLDBCQUFNO0FBQ3RCLFdBQUssS0FBSyxRQUFRLEVBQUUsS0FBSyxDQUFDLFlBQVk7QUFDckMsZ0JBQVEsUUFBUSxvQkFBSztBQUNyQixrQkFBVSxVQUFVLEVBQUUsS0FBSyxzQkFBc0IsQ0FBQyxFQUFFLFFBQVEsT0FBTztBQUFBLE1BQ3BFLENBQUM7QUFBQSxJQUNGLENBQUM7QUFBQSxFQUNGO0FBQUEsRUFFQSxNQUFjLFVBQTJCO0FBbGIxQztBQW1iRSxVQUFNLFFBQVEsTUFBTSxxQkFBcUIsS0FBSyxLQUFLLEtBQUssS0FBSyxJQUFJO0FBQ2pFLFVBQU0sUUFBa0IsQ0FBQztBQUN6QixVQUFNO0FBQUEsTUFDTCxnQkFBTSxNQUFNLGFBQWEsOEJBQVUsTUFBTSxTQUFTO0FBQUEsMkJBQVcsTUFBTSxXQUFXLDZCQUFTLE1BQU0sYUFBYTtBQUFBLElBQzNHO0FBQ0EsUUFBSSxNQUFNLE9BQU8sU0FBUyxHQUFHO0FBQzVCLFlBQU0sS0FBSyxVQUFLLE1BQU0sT0FBTyxNQUFNLDJCQUFPO0FBQzFDLFlBQU0sS0FBSyxNQUFNLE9BQU8sTUFBTSxHQUFHLEVBQUUsRUFBRSxLQUFLLElBQUksQ0FBQztBQUFBLElBQ2hEO0FBR0EsVUFBTSxRQUFRLEtBQUssS0FBSyxLQUN0QixPQUFPLENBQUMsUUFBUSxNQUFNLFlBQVksSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLENBQUMsRUFDaEUsSUFBSSxDQUFDLFNBQVMsRUFBRSxNQUFNLElBQUksTUFBTSxLQUFLLElBQUksS0FBSyxPQUFPLElBQUksTUFBZSxFQUFFO0FBQzVFLFFBQUksTUFBTSxTQUFTLEdBQUc7QUFDckIsWUFBTSxTQUFTLE1BQU0sS0FBSyxPQUFPLE1BQU0sT0FBTyxLQUFLO0FBQ25ELFVBQUksQ0FBQyxPQUFPLElBQUk7QUFDZixjQUFNLEtBQUsscURBQVksWUFBTyxVQUFQLFlBQWdCLDBCQUFNLEVBQUU7QUFBQSxNQUNoRCxXQUFXLE9BQU8sU0FBUztBQUMxQixjQUFNLEtBQUssa0RBQVU7QUFBQSxNQUN0QixPQUFPO0FBQ04sY0FBTSxLQUFLLGtHQUFrQjtBQUFBLE1BQzlCO0FBQUEsSUFDRDtBQUNBLFdBQU8sTUFBTSxLQUFLLElBQUk7QUFBQSxFQUN2QjtBQUFBLEVBRUEsVUFBZ0I7QUFDZixTQUFLLFVBQVUsTUFBTTtBQUFBLEVBQ3RCO0FBQ0Q7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJfYSJdCn0K
