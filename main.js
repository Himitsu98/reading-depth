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
function decodeHtmlEntities(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => {
    const code = parseInt(n, 10);
    return code >= 0 && code <= 1114111 ? String.fromCodePoint(code) : _;
  }).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function stripInlineMarkdown(s) {
  let out = s;
  for (let pass = 0; pass < 4; pass++) {
    const prev = out;
    out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]*)\]\[[^\]]*\]/g, "$1").replace(/`+([^`]*?)`+/g, "$1").replace(/\*\*\*([^*]+)\*\*\*/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1").replace(/___([^_]+)___/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/(?<![\w])_([^_]+)_(?![\w])/g, "$1").replace(/==([^=]+)==/g, "$1").replace(/~~([^~]+)~~/g, "$1");
    if (out === prev) break;
  }
  return out;
}
function normalizeHeadingKey(s) {
  return normalizeWhitespace(decodeHtmlEntities(stripInlineMarkdown(s)));
}
function emptyRecord() {
  return /* @__PURE__ */ Object.create(null);
}
function cloneDepthData(data) {
  const out = emptyRecord();
  for (const [path, entries] of Object.entries(data)) {
    const copy = emptyRecord();
    for (const [key, depth] of Object.entries(entries)) copy[key] = depth;
    out[path] = copy;
  }
  return out;
}
var OCC_SUFFIX = /^(.*?)(?:#(\d+))$/;
function resolveEntryKey(key, knownNorms) {
  const norm = normalizeWhitespace(key);
  const m = OCC_SUFFIX.exec(norm);
  if (m) {
    const base = normalizeWhitespace(m[1]);
    const n = parseInt(m[2], 10);
    if (base.length > 0 && n >= 2 && knownNorms.has(base)) {
      return { text: base, occurrence: n };
    }
  }
  if (knownNorms.has(norm)) {
    return { text: norm, occurrence: 1 };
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
    return { data: {}, error: `JSON \u8BED\u6CD5\u9519\u8BEF\uFF1A${e.message}`, invalidDepthKeys: [] };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { data: {}, error: "\u6839\u8282\u70B9\u5FC5\u987B\u662F\u5BF9\u8C61\uFF1A\u7B14\u8BB0\u8DEF\u5F84 \u2192 \u6807\u9898\u6E05\u5355", invalidDepthKeys: [] };
  }
  const data = emptyRecord();
  const invalidDepthKeys = [];
  for (const [path, entries] of Object.entries(parsed)) {
    if (typeof entries !== "object" || entries === null || Array.isArray(entries)) {
      return {
        data: {},
        error: `\u300C${path}\u300D\u7684\u503C\u5FC5\u987B\u662F\u5BF9\u8C61\uFF1A\u6807\u9898\u6587\u672C \u2192 intensive/skim`,
        invalidDepthKeys: []
      };
    }
    const cleanEntries = emptyRecord();
    const seenNorms = /* @__PURE__ */ new Map();
    for (const key of Object.keys(entries)) {
      const depth = entries[key];
      cleanEntries[key] = depth;
      if (!asDepth(depth)) invalidDepthKeys.push(`${path} :: ${key}`);
      const norm = normalizeWhitespace(key);
      const prior = seenNorms.get(norm);
      if (prior !== void 0 && prior !== key) {
        invalidDepthKeys.push(`${path} :: ${key}\uFF08\u4E0E\u300C${prior}\u300D\u89C4\u8303\u5316\u51B2\u7A81\uFF0C\u540E\u8005\u751F\u6548\uFF09`);
      } else {
        seenNorms.set(norm, key);
      }
    }
    data[path] = cleanEntries;
  }
  return { data, error: null, invalidDepthKeys };
}
function compareStrings(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
function serializeDepthData(data) {
  const sorted = emptyRecord();
  for (const path of Object.keys(data).sort(compareStrings)) {
    const entries = data[path];
    const sortedEntries = emptyRecord();
    for (const key of Object.keys(entries).sort(compareStrings)) {
      sortedEntries[key] = entries[key];
    }
    sorted[path] = sortedEntries;
  }
  return JSON.stringify(sorted, null, 2) + "\n";
}
function applyEdits(base, edits) {
  for (const edit of edits) {
    if (edit.depth !== null) continue;
    const entries = base[edit.path];
    if (!entries) continue;
    delete entries[edit.key];
    if (Object.keys(entries).length === 0) delete base[edit.path];
  }
  for (const edit of edits) {
    if (edit.depth === null) continue;
    if (!base[edit.path]) base[edit.path] = emptyRecord();
    base[edit.path][edit.key] = edit.depth;
  }
}
function remapPath(data, oldPath, newPath) {
  const prefix = `${oldPath}/`;
  const isMoved = (path) => path === oldPath || path.startsWith(prefix);
  if (!Object.keys(data).some(isMoved)) return data;
  const movedTargets = /* @__PURE__ */ new Map();
  for (const path of Object.keys(data)) {
    if (path === oldPath) movedTargets.set(path, newPath);
    else if (path.startsWith(prefix)) movedTargets.set(path, newPath + path.slice(oldPath.length));
  }
  const out = emptyRecord();
  for (const [path, entries] of Object.entries(data)) {
    if (!movedTargets.has(path)) out[path] = entries;
  }
  for (const [path, target] of movedTargets) {
    if (!out[target]) out[target] = emptyRecord();
    for (const [key, depth] of Object.entries(data[path])) {
      out[target][key] = depth;
    }
  }
  return out;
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
  const pairKey = (path, key) => JSON.stringify([path, key]);
  const scannedKeys = /* @__PURE__ */ new Map();
  for (const m of scan) scannedKeys.set(pairKey(m.path, m.key), m.depth);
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
      if (!scannedKeys.has(pairKey(path, key))) {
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
var FENCE_OPEN = /^ {0,7}(`{3,}|~{3,})/;
var FENCE_CLOSE = /^ {0,7}(`+|~+)[ \t]*$/;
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
function scanCleanHeadings(content) {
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
      cleanNormalized: normalizeHeadingKey(cleanText)
    };
  });
  return assignOccurrences(
    rows.map((row) => ({ ...row, key: row.cleanNormalized }))
  ).map(({ key: _key, occurrence, ...rest }) => ({ ...rest, occurrence }));
}
function scanMigrationTags(content, path) {
  const hits = [];
  for (const row of scanCleanHeadings(content)) {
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
      keyFromOccurrence: row.occurrence >= 2,
      rawLine: row.heading.rawLine,
      lineWithoutTag: row.heading.rawLine.replace(/[ \t]+#(?:精读|略读)[ \t]*$/, "")
    });
  }
  return hits;
}
function computeMigrationKeyRemaps(content, existingKeys, migrationWrites) {
  const pre = scanMarkdownHeadings(content);
  const preNorms = new Set(pre.map((h) => h.normalized));
  const post = scanCleanHeadings(content);
  const remaps = [];
  for (const oldKey of existingKeys) {
    const { text, occurrence } = resolveEntryKey(oldKey, preNorms);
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
    if (targetLine < 0) continue;
    const writeLine = migrationWrites.get(oldKey);
    const isWriteKey = writeLine !== void 0;
    if (isWriteKey && writeLine === targetLine) continue;
    const postRow = post.find((row) => row.heading.line === targetLine);
    if (!postRow) continue;
    const newKey = entryKeyFor(postRow.cleanNormalized, postRow.occurrence);
    if (migrationWrites.has(newKey)) continue;
    if (newKey === oldKey && !isWriteKey) continue;
    if (newKey === oldKey) continue;
    remaps.push({ oldKey, newKey, rescue: isWriteKey });
  }
  return remaps;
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
  for (const [key, rawDepth] of Object.entries(entries)) {
    const depth = asDepth(rawDepth);
    if (!depth) continue;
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
    /** 深度值非法的条目（path :: key），设置页提示用户修复。 */
    this.invalidDepthKeys = [];
    /** 文件当前是否存在。 */
    this.existsOnDisk = false;
    /** 每次内存快照变化（含出错）都 +1，供渲染层比对脏标记。 */
    this.version = 0;
    this.listeners = /* @__PURE__ */ new Set();
    /** IO 串行化队列：reload 与写事务共用，任何时刻最多一个在途 IO。 */
    this.ioChain = Promise.resolve();
    /** 单调修订号：快照提交只能前进，晚到的旧 IO 结果不能覆盖新状态。 */
    this.revision = 0;
    this.committedRevision = 0;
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
  enqueueIO(task) {
    const run = this.ioChain.then(task, task);
    this.ioChain = run.catch(() => void 0);
    return run;
  }
  /**
   * 单调提交快照：rev 是 IO 启动时的修订号，若期间已有更新的提交，
   * 本次读取结果直接作废——晚到的旧数据永远不能覆盖新快照。
   */
  commitSnapshot(rev, snapshot) {
    if (rev < this.committedRevision) return false;
    const changed = serializeDepthData(snapshot.data) !== serializeDepthData(this.data) || snapshot.loadError !== this.loadError || snapshot.existsOnDisk !== this.existsOnDisk || snapshot.invalidDepthKeys.join("\n") !== this.invalidDepthKeys.join("\n");
    this.committedRevision = rev;
    if (!changed) return false;
    this.data = snapshot.data;
    this.loadError = snapshot.loadError;
    this.invalidDepthKeys = snapshot.invalidDepthKeys;
    this.existsOnDisk = snapshot.existsOnDisk;
    this.version++;
    this.rebuildLookupCache();
    this.notify();
    return true;
  }
  /** 读取磁盘当前内容（不存在返回 null）；IO 错误向上抛。 */
  async readRaw() {
    const adapter = this.adapter();
    if (!await adapter.exists(DATA_FILE)) return null;
    return adapter.read(DATA_FILE);
  }
  snapshotFromRaw(raw) {
    if (raw === null) {
      return { data: {}, loadError: null, invalidDepthKeys: [], existsOnDisk: false };
    }
    const parsed = parseDepthFile(raw);
    return {
      data: parsed.data,
      loadError: parsed.error,
      invalidDepthKeys: parsed.invalidDepthKeys,
      existsOnDisk: true
    };
  }
  /** 从磁盘重读并更新内存快照；与写事务共用串行队列。 */
  reload() {
    return this.enqueueIO(async () => {
      const rev = ++this.revision;
      let raw = null;
      let ioError = null;
      try {
        raw = await this.readRaw();
      } catch (e) {
        ioError = `\u8BFB\u53D6\u5931\u8D25\uFF1A${e.message}`;
      }
      if (ioError) {
        this.commitSnapshot(rev, {
          data: {},
          loadError: ioError,
          invalidDepthKeys: [],
          existsOnDisk: false
        });
        return;
      }
      this.commitSnapshot(rev, this.snapshotFromRaw(raw));
    });
  }
  rebuildLookupCache() {
    this.lookupCache = /* @__PURE__ */ new Map();
    this.lookupCacheVersion = this.version;
  }
  /** 文件内标题的规范化文本集合（行内 Markdown 已剥离）；file 不存在或无法读取时为空集合。 */
  normsForPath(path) {
    var _a;
    const cached = this.normCache.get(path);
    if (cached) return cached;
    const norms = /* @__PURE__ */ new Set();
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file) {
      const cache = this.app.metadataCache.getFileCache(file);
      for (const h of (_a = cache == null ? void 0 : cache.headings) != null ? _a : []) {
        norms.add(normalizeHeadingKey(h.heading));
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
    const byOccurrence = lookup.get(normalizeHeadingKey(text));
    if (!byOccurrence) return null;
    return (_a = byOccurrence.get(occurrence)) != null ? _a : null;
  }
  /**
   * 该文件中与 heading 文本 + occurrence 对应的**实际存储键**。
   * 清单里可能躺着非规范形式的键（如手写 `a  b`），写入编辑时必须
   * 打回同一个键——否则更新会新增一个平行键而旧键静默失效。
   * 找不到时返回规范形式（新条目）。
   */
  canonicalKey(path, normalizedText, occurrence) {
    const entries = this.data[path];
    const norm = normalizeHeadingKey(normalizedText);
    if (entries) {
      const norms = this.normsForPath(path);
      for (const key of Object.keys(entries).sort()) {
        const resolved = resolveEntryKey(key, norms);
        if (resolved.text === norm && resolved.occurrence === occurrence) {
          return key;
        }
      }
    }
    return entryKeyFor(norm, occurrence);
  }
  /**
   * 读-改-写合并事务（串行）：
   *  1. 重读磁盘最新内容并解析；
   *  2. JSON 损坏 → 拒绝写入（绝不用空清单覆盖原文件）；
   *  3. 应用 edits；结果与磁盘一致时不写盘；
   *  4. 写盘后直接以最新内容提交快照。
   */
  mutate(edits) {
    return this.enqueueIO(async () => {
      const rev = ++this.revision;
      const raw = await this.readRaw();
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
        base = cloneDepthData(parsed.data);
      } else {
        base = emptyRecord();
      }
      applyEdits(base, edits);
      const serialized = serializeDepthData(base);
      if (raw !== null && serialized === raw) {
        this.commitSnapshot(rev, this.snapshotFromRaw(raw));
        return { ok: true, changed: false };
      }
      await this.adapter().write(DATA_FILE, serialized);
      this.commitSnapshot(rev, this.snapshotFromRaw(serialized));
      return { ok: true, changed: true };
    });
  }
  /** 文件/文件夹重命名：同步更新清单中的路径键。 */
  renamePath(oldPath, newPath) {
    return this.enqueueIO(async () => {
      const rev = ++this.revision;
      const raw = await this.readRaw();
      if (raw === null) {
        return { ok: true, changed: false };
      }
      const parsed = parseDepthFile(raw);
      if (parsed.error) {
        return { ok: false, changed: false, error: parsed.error };
      }
      const remapped = remapPath(parsed.data, oldPath, newPath);
      if (remapped === parsed.data) {
        return { ok: true, changed: false };
      }
      const serialized = serializeDepthData(remapped);
      await this.adapter().write(DATA_FILE, serialized);
      this.normCache.delete(oldPath);
      this.commitSnapshot(rev, this.snapshotFromRaw(serialized));
      return { ok: true, changed: true };
    });
  }
  /**
   * 失效条目：JSON 里有记录，但文件不存在，或文件内找不到对应标题。
   * 依赖 metadataCache；缓存未就绪的文件不判死刑——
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
      const norms = new Set(headings.map((h) => normalizeHeadingKey(h.heading)));
      const maxOccurrence = /* @__PURE__ */ new Map();
      for (const h of headings) {
        const norm = normalizeHeadingKey(h.heading);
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
var BACKUP_ROOT = "reading-depth-backup";
async function scanVaultForMigration(app) {
  const hits = [];
  const files = /* @__PURE__ */ new Set();
  const contentsByPath = /* @__PURE__ */ new Map();
  for (const file of app.vault.getMarkdownFiles()) {
    if (file.path === BACKUP_ROOT || file.path.startsWith(`${BACKUP_ROOT}/`)) {
      continue;
    }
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
      contentsByPath.set(file.path, content);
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
  const collisions = [];
  const suffixRe = /^(.*)#(\d+)$/;
  for (const filePath of files) {
    const fileHits = hits.filter((h) => h.path === filePath);
    const content = contentsByPath.get(filePath);
    if (typeof content !== "string") continue;
    const literalNorms = new Set(
      scanCleanHeadings(content).map((row) => row.cleanNormalized)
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
          occurrence: parseInt(m[2], 10)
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
    collisions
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
function sameHit(a, b) {
  return a.line === b.line && a.depth === b.depth && a.key === b.key && a.rawLine === b.rawLine;
}
async function removeTagsWithBackup(app, hits) {
  var _a;
  const adapter = app.vault.adapter;
  const backupDir = `${BACKUP_ROOT}/${timestamp()}`;
  const result = {
    backupDir,
    backedUpFiles: 0,
    modifiedFiles: 0,
    removedTags: 0,
    removedKeys: /* @__PURE__ */ new Set(),
    appliedHits: [],
    freshContents: /* @__PURE__ */ new Map(),
    finalContents: /* @__PURE__ */ new Map(),
    staleSkipped: 0,
    errors: []
  };
  const byPath = /* @__PURE__ */ new Map();
  for (const hit of hits) {
    if (!byPath.has(hit.path)) byPath.set(hit.path, []);
    (_a = byPath.get(hit.path)) == null ? void 0 : _a.push(hit);
  }
  for (const [path, fileHits] of byPath) {
    await applyToFile(app, adapter, backupDir, path, fileHits, result);
  }
  return result;
}
async function applyToFile(app, adapter, backupDir, path, fileHits, result) {
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) {
    result.errors.push(`${path}\uFF1A\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u8DF3\u8FC7`);
    return;
  }
  let content;
  try {
    content = await app.vault.read(file);
  } catch (e) {
    result.errors.push(`${path}\uFF1A\u8BFB\u53D6\u5931\u8D25\uFF08${e.message}\uFF09\uFF0C\u8DF3\u8FC7`);
    return;
  }
  const freshHits = scanMigrationTags(content, path);
  const usable = [];
  for (const stale of fileHits) {
    const fresh = freshHits.find((h) => sameHit(h, stale));
    if (fresh) {
      usable.push(fresh);
    } else {
      result.staleSkipped++;
      result.errors.push(
        `${path}:${stale.line + 1} \u626B\u63CF\u540E\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BE5\u6761\u8DF3\u8FC7\uFF08\u53EF\u91CD\u65B0\u8FD0\u884C\u8FC1\u79FB\uFF09`
      );
    }
  }
  if (usable.length === 0) return;
  result.freshContents.set(path, content);
  try {
    const backupPath = `${backupDir}/${path}`;
    const parent = backupPath.slice(0, backupPath.lastIndexOf("/"));
    await ensureDir(adapter, parent);
    await adapter.write(backupPath, content);
    result.backedUpFiles++;
  } catch (e) {
    result.errors.push(`${path}\uFF1A\u5907\u4EFD\u5931\u8D25\uFF08${e.message}\uFF09\uFF0C\u8BE5\u6587\u4EF6\u8DF3\u8FC7\u4E0D\u6539`);
    return;
  }
  try {
    const lines = content.split("\n");
    const pending = [];
    for (const fresh of usable) {
      const originalLine = lines[fresh.line];
      const trailingCr = originalLine.endsWith("\r") ? "\r" : "";
      if (originalLine.replace(/\r+$/, "") !== fresh.rawLine) {
        result.errors.push(`${path}:${fresh.line + 1} \u884C\u5185\u5BB9\u5F02\u5E38\uFF0C\u8BE5\u6807\u7B7E\u672A\u5220\u9664`);
        continue;
      }
      lines[fresh.line] = fresh.lineWithoutTag + trailingCr;
      pending.push(fresh);
    }
    if (pending.length === 0) return;
    const finalContent = lines.join("\n");
    await app.vault.modify(file, finalContent);
    result.modifiedFiles++;
    for (const fresh of pending) {
      result.removedTags++;
      result.removedKeys.add(`${path}:${fresh.line}`);
      result.appliedHits.push(fresh);
    }
    result.finalContents.set(path, finalContent);
  } catch (e) {
    result.errors.push(`${path}\uFF1A\u6539\u5199\u5931\u8D25\uFF08${e.message}\uFF09`);
  }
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
    var _a, _b, _c;
    const app = this.app;
    const store = this.store;
    if (!app || !store) return;
    const path = (_a = app.workspace.getActiveFile()) == null ? void 0 : _a.path;
    const items = container.querySelectorAll(".tree-item-inner");
    if (items.length === 0) return;
    const counts = /* @__PURE__ */ new Map();
    for (const inner of items) {
      const host = inner.closest(".tree-item-self");
      if (!host) continue;
      host.classList.remove("rd-intensive", "rd-skim");
      if (!path || !store.data[path]) continue;
      const text = (_b = inner.textContent) != null ? _b : "";
      const normalized = normalizeHeadingKey(text);
      if (normalized.length === 0) continue;
      const occurrence = ((_c = counts.get(normalized)) != null ? _c : 0) + 1;
      counts.set(normalized, occurrence);
      const depth = store.lookupDepth(path, normalized, occurrence);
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
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (v.length === 0 || v.length > 64) return false;
  if (/["';<>{}\\]/.test(v)) return false;
  if (/\/\*|\*\//.test(v)) return false;
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return true;
  if (/^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([\d\s.,%()a-zA-Z-]+\)$/i.test(v)) {
    return balancedParens(v);
  }
  if (/^var\(--[\w-]+(\s*,\s*[^)]+)?\)$/.test(v)) return true;
  if (CSS_COLOR_KEYWORDS.has(v.toLowerCase())) return true;
  return false;
}
function balancedParens(v) {
  let depth = 0;
  for (const ch of v) {
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}
var CSS_COLOR_KEYWORDS = /* @__PURE__ */ new Set([
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "brown",
  "black",
  "white",
  "gray",
  "grey",
  "cyan",
  "magenta",
  "lime",
  "olive",
  "navy",
  "teal",
  "maroon",
  "silver",
  "gold",
  "coral",
  "salmon",
  "tomato",
  "orchid",
  "violet",
  "indigo",
  "crimson",
  "azure",
  "beige",
  "ivory",
  "khaki",
  "lavender",
  "plum",
  "tan",
  "transparent",
  "rebeccapurple",
  "darkred",
  "darkgreen",
  "darkblue",
  "darkorange",
  "darkviolet",
  "darkcyan",
  "darkgray",
  "lightgray",
  "lightgrey",
  "lightpink",
  "hotpink",
  "deeppink",
  "skyblue",
  "steelblue",
  "royalblue",
  "seagreen",
  "forestgreen",
  "firebrick"
]);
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
    const invalidDepth = this.plugin.store.invalidDepthKeys;
    if (invalidDepth.length > 0) {
      const warn = containerEl.createDiv({ cls: "rd-settings-error" });
      warn.setText(
        `\u4EE5\u4E0B\u6761\u76EE\u7684\u6DF1\u5EA6\u503C\u4E0D\u662F intensive/skim\uFF08\u6E32\u67D3\u4E2D\u88AB\u5FFD\u7565\uFF0C\u4FEE\u590D\u62FC\u5199\u540E\u81EA\u52A8\u751F\u6548\uFF09\uFF1A
` + invalidDepth.slice(0, 10).join("\n") + (invalidDepth.length > 10 ? `
\u2026\u2026 \u5171 ${invalidDepth.length} \u6761` : "")
      );
    }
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
      const raw = getColor();
      const value = typeof raw === "string" ? raw.trim() : "";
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
var PreviewOccurrenceLedger = class {
  constructor() {
    this.files = /* @__PURE__ */ new Map();
  }
  /** 给 chunk 内全部标题分配/确认序号。 */
  assign(path, headings) {
    var _a, _b;
    let state = this.files.get(path);
    if (!state) {
      state = { assigned: /* @__PURE__ */ new Set(), counts: /* @__PURE__ */ new Map() };
      this.files.set(path, state);
    }
    for (const el of state.assigned) {
      if (!el.isConnected) state.assigned.delete(el);
    }
    const result = /* @__PURE__ */ new Map();
    for (const heading of headings) {
      const existing = heading.dataset.rdOcc;
      if (existing !== void 0 && state.assigned.has(heading)) {
        const n2 = parseInt(existing, 10);
        if (!Number.isNaN(n2)) {
          result.set(heading, n2);
          continue;
        }
      }
      const text = normalizeWhitespace((_a = heading.textContent) != null ? _a : "");
      const n = ((_b = state.counts.get(text)) != null ? _b : 0) + 1;
      state.counts.set(text, n);
      heading.dataset.rdOcc = String(n);
      state.assigned.add(heading);
      result.set(heading, n);
    }
    return result;
  }
  /** 文件内容变化后重置：序号空间随文本世界作废。 */
  invalidate(path) {
    this.files.delete(path);
  }
};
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
    this.previewLedger = new PreviewOccurrenceLedger();
    this.colorVariables = null;
    this.reloadTimer = null;
    /** metadata 修订号：与 store.version 合成 CM 重建信号，保证 effect 值单调变化。 */
    this.metaRevision = 0;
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
        this.previewLedger.invalidate(oldPath);
        this.previewLedger.invalidate(file.path);
        this.invalidateCmPaths();
        void this.store.renamePath(oldPath, file.path).then(
          (result) => {
            if (!result.ok && result.error) {
              this.notify(`\u6E05\u5355\u8DEF\u5F84\u952E\u66F4\u65B0\u5931\u8D25\uFF1A${result.error}`);
            }
          },
          (e) => {
            this.notify(`\u6E05\u5355\u8DEF\u5F84\u952E\u66F4\u65B0\u5931\u8D25\uFF1A${e.message}`);
          }
        );
      })
    );
    this.registerEvent(
      this.app.vault.on("create", (file) => {
        if (file.path === DATA_FILE) this.scheduleReload();
      })
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        if (!(file instanceof import_obsidian2.TFile)) return;
        this.store.invalidateNorms(file.path);
        this.previewLedger.invalidate(file.path);
        this.metaRevision++;
        this.refreshEditors();
        this.rerenderPreviews();
        this.outline.scanPanels();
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
  /** CM 装饰重建：版本×大质数+metadata 修订号合成 effect 值，保证任何刷新源都触发重建。 */
  refreshEditors() {
    const signal = this.store.version * 1000003 + this.metaRevision;
    this.iterateMarkdownViews((view) => {
      var _a;
      const cm = (_a = view.editor) == null ? void 0 : _a.cm;
      cm == null ? void 0 : cm.dispatch({ effects: rdDataVersionEffect.of(signal) });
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
   * occurrence 由 PreviewOccurrenceLedger 跨 chunk 分配（Obsidian 1.15.0 实测
   * 标题元素没有 data-line，行号方案不可行）。顺序滚动场景完全正确；
   * 中途跳转到同文本标题之后时第一处可见的会错拿序号 1——滚动回顶部
   * 重渲染后自愈，且文件内容变化时 ledger 作废重计。
   */
  colorPreviewHeadings(el, sourcePath) {
    var _a, _b;
    if (!this.store.data[sourcePath]) return;
    const headings = [];
    for (const h of el.querySelectorAll("h1, h2, h3, h4, h5, h6")) headings.push(h);
    if (headings.length === 0) return;
    const occurrences = this.previewLedger.assign(sourcePath, headings);
    for (const heading of headings) {
      const text = normalizeWhitespace((_a = heading.textContent) != null ? _a : "");
      if (text.length === 0) continue;
      heading.classList.remove("rd-intensive", "rd-skim");
      const occurrence = (_b = occurrences.get(heading)) != null ? _b : 1;
      const depth = this.store.lookupDepth(sourcePath, text, occurrence);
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
    const key = this.store.canonicalKey(file.path, target.normalized, occurrence);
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
    if (this.scan.collisions.length > 0) {
      lines.push("");
      lines.push(`\u26A0 ${this.scan.collisions.length} \u6761\u4E0E\u5B57\u9762\u6807\u9898\u649E\u952E\uFF0C\u5C06\u88AB\u8DF3\u8FC7\uFF08\u4E0D\u5199\u5165\u6E05\u5355\uFF09\uFF1A`);
      for (const c of this.scan.collisions.slice(0, 5)) {
        lines.push(`  ${c.path} :: ${c.key}\uFF08\u5B57\u9762\u6807\u9898\u4E0E\u300C${c.base}\u300D\u7B2C ${c.occurrence} \u6B21\u65E0\u6CD5\u533A\u5206\uFF09`);
      }
      lines.push("  \u5982\u9700\u5212\u5206\u8FD9\u4E9B\u7AE0\u8282\uFF0C\u8BF7\u5148\u7ED9\u91CD\u590D\u6807\u9898\u6539\u540D\u4EE5\u6D88\u9664\u6B67\u4E49\u3002");
    }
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
    var _a, _b;
    const lines = [];
    const probe = await this.plugin.store.mutate([]);
    if (!probe.ok) {
      lines.push(`\u26A0 \u8FC1\u79FB\u4E2D\u6B62\uFF1A${(_a = probe.error) != null ? _a : "reading-depth.json \u5F53\u524D\u4E0D\u53EF\u5199"}`);
      lines.push("\u672A\u5220\u9664\u4EFB\u4F55\u6807\u7B7E\u3002\u4FEE\u590D\u6E05\u5355\u540E\u91CD\u65B0\u8FD0\u884C\u8FC1\u79FB\u5373\u53EF\u3002");
      return lines.join("\n");
    }
    const apply = await removeTagsWithBackup(this.app, this.scan.hits);
    lines.push(
      `\u5907\u4EFD ${apply.backedUpFiles} \u4E2A\u6587\u4EF6 \u2192 ${apply.backupDir}/
\u5220\u9664\u6807\u7B7E ${apply.removedTags} \u5904\uFF08\u6539\u5199 ${apply.modifiedFiles} \u4E2A\u6587\u4EF6\uFF09`
    );
    if (apply.staleSkipped > 0) {
      lines.push(`\u26A0 ${apply.staleSkipped} \u6761\u56E0\u626B\u63CF\u540E\u6587\u4EF6\u88AB\u7F16\u8F91\u800C\u8DF3\u8FC7\uFF08\u6807\u7B7E\u4ECD\u5728\uFF0C\u53EF\u91CD\u65B0\u8FD0\u884C\u8FC1\u79FB\uFF09`);
    }
    if (apply.errors.length > 0) {
      lines.push(`\u26A0 ${apply.errors.length} \u4E2A\u9519\u8BEF\uFF1A`);
      lines.push(apply.errors.slice(0, 10).join("\n"));
    }
    if (apply.appliedHits.length === 0) {
      lines.push("\u6CA1\u6709\u6210\u529F\u5220\u9664\u7684\u6807\u7B7E\uFF0C\u6E05\u5355\u672A\u6539\u52A8\u3002");
      return lines.join("\n");
    }
    const built = this.buildMergeEdits(apply);
    if (built.skippedCollisions.length > 0) {
      lines.push(
        `\u26A0 ${built.skippedCollisions.length} \u6761\u649E\u952E\u8DF3\u8FC7\u672A\u5199\u5165\uFF08\u6807\u7B7E\u5DF2\u5220\uFF0C\u9700\u624B\u5DE5\u5904\u7406\uFF09\uFF1A`
      );
      lines.push(built.skippedCollisions.slice(0, 5).join("\n"));
    }
    const edits = built.edits;
    let merged = await this.plugin.store.mutate(edits);
    if (!merged.ok) merged = await this.plugin.store.mutate(edits);
    if (!merged.ok) {
      lines.push(`\u26A0 \u6E05\u5355\u5408\u5E76\u5931\u8D25\uFF08${(_b = merged.error) != null ? _b : "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF1A\u6807\u7B7E\u5DF2\u5220\u9664\u4F46\u6761\u76EE\u672A\u5199\u5165\u3002`);
      lines.push(`\u539F\u59CB\u7B14\u8BB0\u5907\u4EFD\u5728 ${apply.backupDir}/\uFF0C\u53EF\u4ECE\u4E2D\u6062\u590D\u6807\u7B7E\uFF1B`);
      lines.push("\u6216\u624B\u52A8\u628A\u4EE5\u4E0B\u6761\u76EE\u5199\u5165 reading-depth.json\uFF1A");
      lines.push(
        edits.filter((e) => e.depth !== null).slice(0, 30).map((e) => `  "${e.path}" :: "${e.key}": "${e.depth}"`).join("\n")
      );
      return lines.join("\n");
    }
    lines.push(merged.changed ? "\u6E05\u5355\u5408\u5E76\uFF1A\u5DF2\u5199\u5165 \u2713" : "\u6E05\u5355\u5408\u5E76\uFF1A\u5185\u5BB9\u672A\u53D8\u5316 \u2713");
    if (built.rescueCount > 0) {
      lines.push(`\u8986\u76D6\u6551\u63F4\uFF1A${built.rescueCount} \u6761\u65E2\u6709\u5212\u5206\u5DF2\u642C\u5230\u6B63\u786E\u952E \u2713`);
    }
    if (built.remapCount > 0) {
      lines.push(`\u952E\u91CD\u6620\u5C04\uFF1A${built.remapCount} \u6761\u65E2\u6709\u5212\u5206\u5DF2\u8DDF\u968F\u65B0\u6587\u672C \u2713`);
    }
    return lines.join("\n");
  }
  /**
   * 构建一次性原子合并的全部编辑：
   * 迁移写入（按最终文件状态重算键）+ 覆盖救援 + 既有键重映射。
   * 撞键命中对象级过滤——不写进清单（写了也绑错标题）。
   */
  buildMergeEdits(apply) {
    const collidedLines = new Set(
      this.scan.collisions.map((c) => {
        const hit = this.scan.hits.find((h) => h.path === c.path && h.key === c.key);
        return hit ? `${c.path}:${hit.line}` : "";
      })
    );
    const edits = [];
    const skippedCollisions = [];
    for (const hit of apply.appliedHits) {
      if (collidedLines.has(`${hit.path}:${hit.line}`)) {
        skippedCollisions.push(`${hit.path} :: ${hit.key}`);
        continue;
      }
      const finalContent = apply.finalContents.get(hit.path);
      if (finalContent === void 0) continue;
      const finalRow = scanMarkdownHeadings(finalContent).find((h) => h.line === hit.line);
      if (!finalRow) continue;
      edits.push({
        path: hit.path,
        key: this.plugin.store.canonicalKey(hit.path, finalRow.normalized, finalRow.occurrence),
        depth: hit.depth
      });
    }
    let rescueCount = 0;
    let remapCount = 0;
    for (const [path, preContent] of apply.freshContents) {
      const existing = this.plugin.store.data[path];
      if (!existing) continue;
      const writes = new Map(
        this.scan.hits.filter((h) => h.path === path).map((h) => [h.key, h.line])
      );
      const remaps = computeMigrationKeyRemaps(preContent, Object.keys(existing), writes);
      for (const remap of remaps) {
        const depth = asDepth(existing[remap.oldKey]);
        if (!depth) continue;
        edits.push({ path, key: remap.oldKey, depth: null });
        edits.push({ path, key: remap.newKey, depth });
        if (remap.rescue) rescueCount++;
        else remapCount++;
      }
    }
    return { edits, skippedCollisions, rescueCount, remapCount };
  }
  onClose() {
    this.contentEl.empty();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIE1vZGFsLCBOb3RpY2UsIFBsdWdpbiwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyByZERhdGFWZXJzaW9uRWZmZWN0LCByZEludmFsaWRhdGVQYXRoRWZmZWN0LCByZWFkaW5nRGVwdGhFeHRlbnNpb24gfSBmcm9tIFwiLi9jbS1leHRlbnNpb25cIjtcbmltcG9ydCB7IERBVEFfRklMRSwgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBhc0RlcHRoLCBkaWZmU2NhbkFnYWluc3REYXRhLCBub3JtYWxpemVXaGl0ZXNwYWNlIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgY29tcHV0ZU1pZ3JhdGlvbktleVJlbWFwcywgc2NhbkF0eExpbmVzLCBzY2FuTWFya2Rvd25IZWFkaW5ncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB7IHJlbW92ZVRhZ3NXaXRoQmFja3VwLCBzY2FuVmF1bHRGb3JNaWdyYXRpb24gfSBmcm9tIFwiLi9taWdyYXRpb25cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uQXBwbHlSZXN1bHQsIE1pZ3JhdGlvblNjYW4gfSBmcm9tIFwiLi9taWdyYXRpb25cIjtcbmltcG9ydCB7IE91dGxpbmVDb2xvcmVyIH0gZnJvbSBcIi4vb3V0bGluZVwiO1xuaW1wb3J0IHR5cGUgeyBDb2xvclZhcmlhYmxlSGFuZGxlLCBSZWFkaW5nRGVwdGhTZXR0aW5ncyB9IGZyb20gXCIuL3NldHRpbmdzXCI7XG5pbXBvcnQge1xuXHRERUZBVUxUX1NFVFRJTkdTLFxuXHRpbnN0YWxsQ29sb3JWYXJpYWJsZXMsXG5cdFJlYWRpbmdEZXB0aFNldHRpbmdUYWIsXG59IGZyb20gXCIuL3NldHRpbmdzXCI7XG5cbmNvbnN0IERFUFRIX0xBQkVMOiBSZWNvcmQ8RGVwdGgsIHN0cmluZz4gPSB7IGludGVuc2l2ZTogXCJcdTdDQkVcdThCRkJcIiwgc2tpbTogXCJcdTc1NjVcdThCRkJcIiB9O1xuXG5pbnRlcmZhY2UgRWRpdG9yV2l0aENtIGV4dGVuZHMgRWRpdG9yIHtcblx0Y20/OiBFZGl0b3JWaWV3O1xufVxuXG4vKipcbiAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBvY2N1cnJlbmNlIFx1N0MzRlx1OEJCMFx1RkYwOHJldmlld2VyIFx1NUI5RVx1NkQ0Qlx1OEJDMVx1NEYyQSBkYXRhLWxpbmUgXHU2NUI5XHU2ODQ4XHU1NDBFXHU3Njg0XHU2NkZGXHU2MzYyXHU4QkJFXHU4QkExXHVGRjA5XHVGRjFBXG4gKiBPYnNpZGlhbiBcdTUyMDZcdTZCQjVcdTYxRDJcdTZFMzJcdTY3RDNcdTIwMTRcdTIwMTRcdThERjNcdTUyMzBcdTRFMkRcdTZCQjVcdTY1RjZcdTk5OTZcdTRFMkEgY2h1bmsgXHU0RTBEXHU1NDJCXHU1MjREXHU5NzYyXHU3Njg0XHU1NDBDXHU1NDBEXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBcdTdFQUYgY2h1bmsgXHU1MTg1XHU4QkExXHU2NTcwXHU1RkM1XHU3MTM2XHU5NTE5XHU0RjREXHUzMDAyXHU4RkQ5XHU5MUNDXHU2NjJGXHU4REU4IGNodW5rIFx1NzY4NFx1NTIwNlx1OTE0RFx1NTY2OFx1RkYxQVxuICogXHU1NDBDXHU0RTAwXHU2NTg3XHU0RUY2XHU1MTg1XHUzMDAxXHU1NDBDXHU0RTAwXHU2NTg3XHU2NzJDXHU3Njg0XHU2ODA3XHU5ODk4XHU2MzA5XHU1MjMwXHU4RkJFXHU5ODdBXHU1RThGXHU1MjA2XHU5MTREXHU1MTY4XHU2NTg3XHU0RUY2XHU1NTJGXHU0RTAwXHU1RThGXHU1M0Y3XHVGRjA4MSBcdThENzdcdTkwMTJcdTU4OUVcdUZGMDlcdUZGMENcbiAqIFx1NUU4Rlx1NTNGN1x1OTAxQVx1OEZDNyBkYXRhc2V0LnJkT2NjIFx1NTE5OVx1NTcyOFx1NTE0M1x1N0QyMFx1NEUwQVx1RkYxQlx1NTE0M1x1N0QyMFx1OTFDRFx1NkUzMlx1NjdEM1x1NjVGNlx1OTFDRFx1NjVCMFx1NTIwNlx1OTE0RFx1MzAwMlxuICogXHU2QjYzXHU3ODZFXHU2MDI3XHU0RjlEXHU4RDU2XHVGRjFBcG9zdHByb2Nlc3NvciBcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTg4QUJcdThDMDNcdTc1MjhcdUZGMDhjaHVua3MgXHU5ODdBXHU1RThGXHU2RTMyXHU2N0QzXHVGRjA5XHUzMDAyXG4gKiBcdTRFMkRcdTkwMTRcdThERjNcdThGNkNcdTY1RjZcdTUyNERcdTk3NjJcdTc2ODRcdTY4MDdcdTk4OThcdTRFMERcdTRGMUFcdTUxRkFcdTczQjAgXHUyMTkyIFx1N0IyQ1x1NEUwMFx1NTkwNFx1NTNFRlx1ODlDMVx1NzY4NFx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1NjJGRlx1NTIzMFx1NUU4Rlx1NTNGNyAxXHVGRjBDXG4gKiBcdTUzRUZcdTgwRkRcdTk1MTlcdTgyNzJcdUZGMUJcdTk2OEZcdTZFREFcdTUyQThcdTUyMzBcdTk4NzZcdTkwRThcdTkxQ0RcdTZFMzJcdTY3RDNcdTU0MEVcdTgxRUFcdTYxMDhcdTMwMDJcdThGRDlcdTY2MkZcdTY1RTBcdTZFOTBcdTg4NENcdTUzRjdcdTUzRUZcdTc1MjhcdTY1RjZcdTc2ODRcdTY3MDBcdTU5N0RcdThGRDFcdTRGM0NcdUZGMENcbiAqIFx1NkJENFx1MzAwQ1x1NkJDRlx1NEUyQSBjaHVuayBcdTkwRkRcdTRFQ0UgMSBcdTY1NzBcdTMwMERcdTRFMjVcdTY4M0NcdTY2RjRcdTU5N0RcdUZGMDhcdTk4N0FcdTVFOEZcdTZFREFcdTUyQThcdTU3M0FcdTY2NkZcdTVCOENcdTUxNjhcdTZCNjNcdTc4NkVcdUZGMDlcdTMwMDJcbiAqL1xuaW50ZXJmYWNlIFByZXZpZXdGaWxlU3RhdGUge1xuXHQvKiogXHU1MTQzXHU3RDIwXHU1RThGXHU1M0Y3XHU3QzNGXHVGRjFBXHU1REYyXHU1MjA2XHU5MTREXHU4RkM3XHU3Njg0XHU1MTQzXHU3RDIwXHVGRjA4XHU3NTI4XHU0RThFXHU1MzNBXHU1MjA2XHU5MUNEXHU2RTMyXHU2N0QzXHU0RTBFXHU5MUNEXHU1OTBEXHU1OTA0XHU3NDA2XHVGRjA5XHUzMDAyICovXG5cdGFzc2lnbmVkOiBTZXQ8SFRNTEVsZW1lbnQ+O1xuXHQvKiogXHU2NTg3XHU2NzJDIFx1MjE5MiBcdTVERjJcdTUyMDZcdTkxNERcdTc2ODRcdTY3MDBcdTU5MjdcdTVFOEZcdTUzRjdcdTMwMDIgKi9cblx0Y291bnRzOiBNYXA8c3RyaW5nLCBudW1iZXI+O1xufVxuXG4vKiogXHU1NDA0XHU2NTg3XHU0RUY2XHU3MkVDXHU3QUNCXHU3QzNGXHU4QkIwXHVGRjFBcGF0aCBcdTIxOTIgXHU3MkI2XHU2MDAxXHUzMDAyXHU1MTQzXHU3RDIwXHU5NjhGIERPTSBcdTk1MDBcdTZCQzFcdTc1MzEgcHJ1bmUgXHU2RTA1XHU3NDA2XHUzMDAyICovXG5jbGFzcyBQcmV2aWV3T2NjdXJyZW5jZUxlZGdlciB7XG5cdHByaXZhdGUgcmVhZG9ubHkgZmlsZXMgPSBuZXcgTWFwPHN0cmluZywgUHJldmlld0ZpbGVTdGF0ZT4oKTtcblxuXHQvKiogXHU3RUQ5IGNodW5rIFx1NTE4NVx1NTE2OFx1OTBFOFx1NjgwN1x1OTg5OFx1NTIwNlx1OTE0RC9cdTc4NkVcdThCQTRcdTVFOEZcdTUzRjdcdTMwMDIgKi9cblx0YXNzaWduKHBhdGg6IHN0cmluZywgaGVhZGluZ3M6IEhUTUxFbGVtZW50W10pOiBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4ge1xuXHRcdGxldCBzdGF0ZSA9IHRoaXMuZmlsZXMuZ2V0KHBhdGgpO1xuXHRcdGlmICghc3RhdGUpIHtcblx0XHRcdHN0YXRlID0geyBhc3NpZ25lZDogbmV3IFNldCgpLCBjb3VudHM6IG5ldyBNYXAoKSB9O1xuXHRcdFx0dGhpcy5maWxlcy5zZXQocGF0aCwgc3RhdGUpO1xuXHRcdH1cblx0XHQvLyBcdTZFMDVcdTc0MDZcdTVERjJcdTgxMzFcdTc5QkJcdTY1ODdcdTY4NjNcdTc2ODRcdTUxNDNcdTdEMjBcdTY3NjFcdTc2RUVcdUZGMDhcdTZFMzJcdTY3RDNcdTY2RkZcdTYzNjJcdTU0MEVcdTY1RTdcdTUxNDNcdTdEMjBcdTRFMERcdTUxOERcdTUxRkFcdTczQjBcdUZGMDlcdTMwMDJcblx0XHRmb3IgKGNvbnN0IGVsIG9mIHN0YXRlLmFzc2lnbmVkKSB7XG5cdFx0XHRpZiAoIWVsLmlzQ29ubmVjdGVkKSBzdGF0ZS5hc3NpZ25lZC5kZWxldGUoZWwpO1xuXHRcdH1cblx0XHRjb25zdCByZXN1bHQgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBoZWFkaW5nIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRjb25zdCBleGlzdGluZyA9IGhlYWRpbmcuZGF0YXNldC5yZE9jYztcblx0XHRcdGlmIChleGlzdGluZyAhPT0gdW5kZWZpbmVkICYmIHN0YXRlLmFzc2lnbmVkLmhhcyhoZWFkaW5nKSkge1xuXHRcdFx0XHQvLyBcdTU0MENcdTRFMDBcdTUxNDNcdTdEMjBcdTkxQ0RcdTU5MERcdTU5MDRcdTc0MDZcdUZGMDhcdTVENENcdTUxNjVcdTU3NTdcdTkwMTBcdTU3NTdcdTU2REVcdThDMDNcdUZGMDlcdUZGMUFcdTZDQkZcdTc1MjhcdTVCODNcdTVERjJcdTY3MDlcdTc2ODRcdTVFOEZcdTUzRjdcdTMwMDJcblx0XHRcdFx0Y29uc3QgbiA9IHBhcnNlSW50KGV4aXN0aW5nLCAxMCk7XG5cdFx0XHRcdGlmICghTnVtYmVyLmlzTmFOKG4pKSB7XG5cdFx0XHRcdFx0cmVzdWx0LnNldChoZWFkaW5nLCBuKTtcblx0XHRcdFx0XHRjb250aW51ZTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdFx0Y29uc3QgdGV4dCA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UoaGVhZGluZy50ZXh0Q29udGVudCA/PyBcIlwiKTtcblx0XHRcdGNvbnN0IG4gPSAoc3RhdGUuY291bnRzLmdldCh0ZXh0KSA/PyAwKSArIDE7XG5cdFx0XHRzdGF0ZS5jb3VudHMuc2V0KHRleHQsIG4pO1xuXHRcdFx0aGVhZGluZy5kYXRhc2V0LnJkT2NjID0gU3RyaW5nKG4pO1xuXHRcdFx0c3RhdGUuYXNzaWduZWQuYWRkKGhlYWRpbmcpO1xuXHRcdFx0cmVzdWx0LnNldChoZWFkaW5nLCBuKTtcblx0XHR9XG5cdFx0cmV0dXJuIHJlc3VsdDtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTdGNkVcdUZGMUFcdTVFOEZcdTUzRjdcdTdBN0FcdTk1RjRcdTk2OEZcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdTRGNUNcdTVFOUZcdTMwMDIgKi9cblx0aW52YWxpZGF0ZShwYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHR0aGlzLmZpbGVzLmRlbGV0ZShwYXRoKTtcblx0fVxufVxuXG4vKipcbiAqIFx1NUI5QVx1NEY0RFx1MzAwQ1x1NTE0OVx1NjgwN1x1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1RkYxQVx1NTE2OFx1NjU4N1x1NjI2Qlx1NjNDRlx1NTQwRVx1NTNENlx1NTE0OVx1NjgwN1x1ODg0Q1x1NEU0Qlx1NTI0RFx1RkYwOFx1NTQyQlx1RkYwOVx1NzY4NFx1NjcwMFx1NTQwRVx1NEUwMFx1NEUyQSBBVFggXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1NTE2OFx1NjU4N1x1OEJBMVx1NjU3MFx1RkYwOFx1NTE0OVx1NjgwN1x1NTQwRVx1OTc2Mlx1NTNFRlx1ODBGRFx1OEZEOFx1NjcwOVx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuICovXG5mdW5jdGlvbiBsb2NhdGVTZWN0aW9uSGVhZGluZyhcblx0Y29udGVudDogc3RyaW5nLFxuXHRjdXJzb3JMaW5lOiBudW1iZXIsXG4pOiB7IHRhcmdldDogUmV0dXJuVHlwZTx0eXBlb2Ygc2NhbkF0eExpbmVzPltudW1iZXJdOyBvY2N1cnJlbmNlOiBudW1iZXIgfSB8IG51bGwge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IGFsbCA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdGxldCB0YXJnZXQ6ICh0eXBlb2YgYWxsKVtudW1iZXJdIHwgbnVsbCA9IG51bGw7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5saW5lID4gY3Vyc29yTGluZSkgYnJlYWs7XG5cdFx0dGFyZ2V0ID0gaDtcblx0fVxuXHRpZiAoIXRhcmdldCkgcmV0dXJuIG51bGw7XG5cdGxldCBvY2N1cnJlbmNlID0gMDtcblx0Zm9yIChjb25zdCBoIG9mIGFsbCkge1xuXHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRhcmdldC5ub3JtYWxpemVkKSBvY2N1cnJlbmNlKys7XG5cdFx0aWYgKGggPT09IHRhcmdldCkgYnJlYWs7XG5cdH1cblx0cmV0dXJuIHsgdGFyZ2V0LCBvY2N1cnJlbmNlOiBNYXRoLm1heChvY2N1cnJlbmNlLCAxKSB9O1xufVxuXG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFJlYWRpbmdEZXB0aFBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG5cdHNldHRpbmdzOiBSZWFkaW5nRGVwdGhTZXR0aW5ncyA9IHsgLi4uREVGQVVMVF9TRVRUSU5HUyB9O1xuXHRyZWFkb25seSBzdG9yZSA9IG5ldyBEZXB0aFN0b3JlKHRoaXMuYXBwKTtcblx0cHJpdmF0ZSByZWFkb25seSBvdXRsaW5lID0gbmV3IE91dGxpbmVDb2xvcmVyKCk7XG5cdHByaXZhdGUgcmVhZG9ubHkgcHJldmlld0xlZGdlciA9IG5ldyBQcmV2aWV3T2NjdXJyZW5jZUxlZGdlcigpO1xuXHRwcml2YXRlIGNvbG9yVmFyaWFibGVzOiBDb2xvclZhcmlhYmxlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgcmVsb2FkVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cdC8qKiBtZXRhZGF0YSBcdTRGRUVcdThCQTJcdTUzRjdcdUZGMUFcdTRFMEUgc3RvcmUudmVyc2lvbiBcdTU0MDhcdTYyMTAgQ00gXHU5MUNEXHU1RUZBXHU0RkUxXHU1M0Y3XHVGRjBDXHU0RkREXHU4QkMxIGVmZmVjdCBcdTUwM0NcdTUzNTVcdThDMDNcdTUzRDhcdTUzMTZcdTMwMDIgKi9cblx0cHJpdmF0ZSBtZXRhUmV2aXNpb24gPSAwO1xuXG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRuZXcgTm90aWNlKG1lc3NhZ2UpO1xuXHR9XG5cblx0YXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcyA9IGluc3RhbGxDb2xvclZhcmlhYmxlcygoKSA9PiB0aGlzLnNldHRpbmdzKTtcblxuXHRcdGF3YWl0IHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0dGhpcy5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlZnJlc2hBbGwoKSk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuXHRcdFx0cmVhZGluZ0RlcHRoRXh0ZW5zaW9uKHtcblx0XHRcdFx0bG9va3VwRGVwdGg6IChwYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKSA9PiB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpLFxuXHRcdFx0XHRwYXRoRm9yVmlldzogKHZpZXcpID0+IHRoaXMucGF0aEZvclZpZXcodmlldyksXG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3Rlck1hcmtkb3duUG9zdFByb2Nlc3NvcigoZWwsIGN0eCkgPT4gdGhpcy5jb2xvclByZXZpZXdIZWFkaW5ncyhlbCwgY3R4LnNvdXJjZVBhdGgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwibW9kaWZ5XCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRlbHNlIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiZGVsZXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcInJlbmFtZVwiLCAoZmlsZSwgb2xkUGF0aCkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUgfHwgb2xkUGF0aCA9PT0gREFUQV9GSUxFKSB7XG5cdFx0XHRcdFx0dGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRcdHJldHVybjtcblx0XHRcdFx0fVxuXHRcdFx0XHR0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhvbGRQYXRoKTtcblx0XHRcdFx0dGhpcy5wcmV2aWV3TGVkZ2VyLmludmFsaWRhdGUob2xkUGF0aCk7XG5cdFx0XHRcdHRoaXMucHJldmlld0xlZGdlci5pbnZhbGlkYXRlKGZpbGUucGF0aCk7XG5cdFx0XHRcdHRoaXMuaW52YWxpZGF0ZUNtUGF0aHMoKTtcblx0XHRcdFx0dm9pZCB0aGlzLnN0b3JlLnJlbmFtZVBhdGgob2xkUGF0aCwgZmlsZS5wYXRoKS50aGVuKFxuXHRcdFx0XHRcdChyZXN1bHQpID0+IHtcblx0XHRcdFx0XHRcdGlmICghcmVzdWx0Lm9rICYmIHJlc3VsdC5lcnJvcikge1xuXHRcdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHtyZXN1bHQuZXJyb3J9YCk7XG5cdFx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0fSxcblx0XHRcdFx0XHQoZSkgPT4ge1xuXHRcdFx0XHRcdFx0Ly8gSU8gXHU1QzQyXHU1RjAyXHU1RTM4XHVGRjA4ZXhpc3RzL3JlYWQvd3JpdGUgXHU2MkQyXHU3RUREXHVGRjA5XHU0RTVGXHU4OTgxXHU4NDNEXHU1MjMwXHU3NTI4XHU2MjM3XHU1M0VGXHU4OUMxXHU3Njg0XHU5MDFBXHU3N0U1XHVGRjBDXG5cdFx0XHRcdFx0XHQvLyBcdTRFMERcdTgwRkRcdTYyMTBcdTRFM0FcdTY3MkFcdTU5MDRcdTc0MDZcdTc2ODQgUHJvbWlzZSByZWplY3Rpb25cdTMwMDJcblx0XHRcdFx0XHRcdHRoaXMubm90aWZ5KGBcdTZFMDVcdTUzNTVcdThERUZcdTVGODRcdTk1MkVcdTY2RjRcdTY1QjBcdTU5MzFcdThEMjVcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWApO1xuXHRcdFx0XHRcdH0sXG5cdFx0XHRcdCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiY3JlYXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLm9uKFwiY2hhbmdlZFwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm47XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHRcdC8vIFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NTNEOFx1NTMxNlx1NTQwRVx1NUU4Rlx1NTNGN1x1N0E3QVx1OTVGNFx1NEY1Q1x1NUU5Rlx1RkYxQVx1OTFDRFx1NkUzMlx1NjdEM1x1NjVGNlx1NEVDRVx1NTkzNFx1NTIwNlx1OTE0RFx1MzAwMlxuXHRcdFx0XHR0aGlzLnByZXZpZXdMZWRnZXIuaW52YWxpZGF0ZShmaWxlLnBhdGgpO1xuXHRcdFx0XHQvLyBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTUzRDhcdTUzMTZcdTRGMUFcdTY1MzlcdTUzRDhcdTk1MkVcdTg5RTNcdTY3OTBcdUZGMDgjTiBcdTU0MEVcdTdGMDBcdTRGOURcdTYzNkVcdUZGMDlcdUZGMENcdTZCNjNcdTU3MjhcdTY2M0VcdTc5M0FcdTc2ODRcdTg4QzVcdTk5NzBcblx0XHRcdFx0Ly8gXHU0RTBFXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU3NzQwXHU4MjcyXHU5MEZEXHU4OTgxXHU5MUNEXHU1RUZBXHVGRjFCZG9jQ2hhbmdlZCBcdTY3MkNcdThFQUJcdTRGMUFcdTg5RTZcdTUzRDEgQ00gXHU5MUNEXHU1RUZBXHVGRjBDXG5cdFx0XHRcdC8vIFx1OEZEOVx1OTFDQ1x1NEUzQlx1ODk4MVx1ODk4Nlx1NzZENlx1MzAwQ1x1NjRBNFx1OTUwMC9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTMwMERcdTdCNDlcdTRFMERcdTdFQ0ZcdTdGMTZcdThGOTFcdTU2NjhcdTc2ODRcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdFx0Ly8gXHU4QkExXHU2NTcwXHU1NjY4XHU1MzU1XHU4QzAzXHU5MDEyXHU1ODlFXHVGRjFBc3RvcmUudmVyc2lvbiBcdTRFMERcdTUzRDhcdTY1RjYgZWZmZWN0IFx1NTAzQ1x1NEU1Rlx1NUZDNVx1OTg3Qlx1NTNEOFx1NTMxNlx1RkYwQ1xuXHRcdFx0XHQvLyBcdTU0MjZcdTUyMTkgQ00gXHU3Njg0IFN0YXRlRmllbGQgXHU2NTM2XHU1MjMwXHU1NDBDXHU1MDNDXHU0RTBEXHU4OUU2XHU1M0QxXHU5MUNEXHU1RUZBXHUzMDAyXG5cdFx0XHRcdHRoaXMubWV0YVJldmlzaW9uKys7XG5cdFx0XHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHRcdFx0dGhpcy5yZXJlbmRlclByZXZpZXdzKCk7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAud29ya3NwYWNlLm9uKFwiYWN0aXZlLWxlYWYtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJsYXlvdXQtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJmaWxlLW9wZW5cIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcInRvZ2dsZS1yZWFkaW5nLWRlcHRoXCIsXG5cdFx0XHRuYW1lOiBcIlx1NTIwN1x1NjM2Mlx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiLFxuXHRcdFx0Y2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpO1xuXHRcdFx0XHRpZiAoIXZpZXcpIHJldHVybiBmYWxzZTtcblx0XHRcdFx0aWYgKCFjaGVja2luZykgdm9pZCB0aGlzLnRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXcpO1xuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHRcdH0sXG5cdFx0fSk7XG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcIm1pZ3JhdGUtaGVhZGluZy10YWdzXCIsXG5cdFx0XHRuYW1lOiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU1MjMwXHU2RTA1XHU1MzU1XCIsXG5cdFx0XHRjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJ1bk1pZ3JhdGlvbigpLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cblx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG5cdFx0XHR0aGlzLm91dGxpbmUuYXR0YWNoKHRoaXMuYXBwLCB0aGlzLnN0b3JlKTtcblx0XHRcdHRoaXMucmVmcmVzaEFsbCgpO1xuXHRcdH0pO1xuXHR9XG5cblx0b251bmxvYWQoKTogdm9pZCB7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8uZGlzcG9zZSgpO1xuXHRcdHRoaXMub3V0bGluZS5kZXRhY2goKTtcblx0XHRpZiAodGhpcy5yZWxvYWRUaW1lciAhPT0gbnVsbCkgY2xlYXJUaW1lb3V0KHRoaXMucmVsb2FkVGltZXIpO1xuXHR9XG5cblx0YXN5bmMgbG9hZFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHRoaXMuc2V0dGluZ3MgPSB7XG5cdFx0XHQuLi5ERUZBVUxUX1NFVFRJTkdTLFxuXHRcdFx0Li4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UmVhZGluZ0RlcHRoU2V0dGluZ3M+IHwgbnVsbCksXG5cdFx0fTtcblx0fVxuXG5cdGFzeW5jIHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuXHRcdHRoaXMuY29sb3JWYXJpYWJsZXM/LnJlZnJlc2goKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTUxOTlcdTUxNjVcdTVGODhcdTVGRUJcdUZGMENcdTk2MzJcdTYyOTZcdTU0MDhcdTVFNzZcdTU0MENcdTZCNjVcdTkwMjBcdTYyMTBcdTc2ODRcdThGREVcdTdFRUQgbW9kaWZ5IFx1NEU4Qlx1NEVGNlx1MzAwMiAqL1xuXHRwcml2YXRlIHNjaGVkdWxlUmVsb2FkKCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdFx0dGhpcy5yZWxvYWRUaW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0dGhpcy5yZWxvYWRUaW1lciA9IG51bGw7XG5cdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0fSwgMzAwKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdTU0MEVcdTc2ODRcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUyMzdcdTY1QjBcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoQWxsKCk6IHZvaWQge1xuXHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHR9XG5cblx0cHJpdmF0ZSBpdGVyYXRlTWFya2Rvd25WaWV3cyhmbjogKHZpZXc6IE1hcmtkb3duVmlldykgPT4gdm9pZCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwibWFya2Rvd25cIikpIHtcblx0XHRcdGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgTWFya2Rvd25WaWV3O1xuXHRcdFx0aWYgKHZpZXcpIGZuKHZpZXcpO1xuXHRcdH1cblx0fVxuXG5cdC8qKiBDTSBcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdUZGMUFcdTcyNDhcdTY3MkNcdTAwRDdcdTU5MjdcdThEMjhcdTY1NzArbWV0YWRhdGEgXHU0RkVFXHU4QkEyXHU1M0Y3XHU1NDA4XHU2MjEwIGVmZmVjdCBcdTUwM0NcdUZGMENcdTRGRERcdThCQzFcdTRFRkJcdTRGNTVcdTUyMzdcdTY1QjBcdTZFOTBcdTkwRkRcdTg5RTZcdTUzRDFcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoRWRpdG9ycygpOiB2b2lkIHtcblx0XHRjb25zdCBzaWduYWwgPSB0aGlzLnN0b3JlLnZlcnNpb24gKiAxMDAwMDAzICsgdGhpcy5tZXRhUmV2aXNpb247XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZERhdGFWZXJzaW9uRWZmZWN0Lm9mKHNpZ25hbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU1MjA3XHU2MzYyXHU3QjE0XHU4QkIwL1x1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1OEJBOSBDTSBcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTgxRUFcdTVERjFcdTVCRjlcdTVFOTRcdTc2ODRcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTMwMDIgKi9cblx0cHJpdmF0ZSBpbnZhbGlkYXRlQ21QYXRocygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRjb25zdCBjbSA9ICh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbTtcblx0XHRcdGNtPy5kaXNwYXRjaCh7IGVmZmVjdHM6IHJkSW52YWxpZGF0ZVBhdGhFZmZlY3Qub2YobnVsbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogRWRpdG9yVmlldyBcdTIxOTIgXHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyXHU0RTBEXHU3RjEzXHU1QjU4XHVGRjFBXHU2NTg3XHU0RUY2XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFIHZpZXcuZmlsZS5wYXRoIFx1NTNEOFx1NTMxNlx1RkYwQ1xuXHQgKiBcdTdGMTNcdTVCNThcdTRGMUFcdTdFRDlcdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTc2ODRcdTdCMTRcdThCQjBcdTdFRTdcdTdFRURcdTc1MjhcdTY1RTdcdThERUZcdTVGODRcdTY3RTVcdTZFMDVcdTUzNTVcdUZGMUJcdTUzRjZcdTY1NzBcdTkxQ0ZcdTdFQTdcdTVGODhcdTVDMEZcdUZGMENcdTZCQ0ZcdTZCMjFcdTkxQ0RcdTVFRkFcdTg4QzVcdTk5NzBcblx0ICogXHU2NUY2XHU5MDREXHU1Mzg2XHU0RTAwXHU5MDREXHU3Njg0XHU2MjEwXHU2NzJDXHU1M0VGXHU1RkZEXHU3NTY1XHVGRjA4XHU5MUNEXHU1RUZBXHU2NzJDXHU4RUFCXHU2NjJGXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIHBhdGhGb3JWaWV3KGNtOiBFZGl0b3JWaWV3KTogc3RyaW5nIHwgbnVsbCB7XG5cdFx0bGV0IGZvdW5kOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRpZiAoZm91bmQpIHJldHVybjtcblx0XHRcdGlmICgodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY20gPT09IGNtICYmIHZpZXcuZmlsZSkge1xuXHRcdFx0XHRmb3VuZCA9IHZpZXcuZmlsZS5wYXRoO1xuXHRcdFx0fVxuXHRcdH0pO1xuXHRcdHJldHVybiBmb3VuZDtcblx0fVxuXG5cdC8qKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTkxQ0RcdTZFMzJcdTY3RDNcdUZGMUFcdTRGMThcdTUxNDhcdTVCOThcdTY1QjkgcmVyZW5kZXIoKVx1RkYwOE9ic2lkaWFuIDEuOStcdUZGMDlcdUZGMENcdTkwMDBcdTUzMTZcdTUyMzAgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyXHUzMDAyICovXG5cdHByaXZhdGUgcmVyZW5kZXJQcmV2aWV3cygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHQvLyBTQUZFVFk6IE1hcmtkb3duUHJldmlld1ZpZXcgXHU3QzdCXHU1NzhCXHU1OEYwXHU2NjBFXHU2RURFXHU1NDBFXHU0RThFXHU1QjlFXHU3M0IwXHUyMDE0XHUyMDE0cmVyZW5kZXIoKSBcdTVCOThcdTY1QjlcdTY1QjlcdTZDRDVcblx0XHRcdC8vIFx1NEUwRSBsZWdhY3kgcmVuZGVyZXIucmVyZW5kZXIgXHU5MEZEXHU1NzI4XHU4RkQwXHU4ODRDXHU2NUY2XHU0RjdGXHU3NTI4XHU1OTFBXHU1RTc0XHVGRjFCXHU0RTI0XHU4MDA1XHU5MEZEXHU3RjNBXHU1OTMxXHU2NUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHUzMDAyXG5cdFx0XHRjb25zdCBwcmV2aWV3ID0gdmlldy5wcmV2aWV3TW9kZSBhcyB1bmtub3duIGFzIHtcblx0XHRcdFx0cmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkO1xuXHRcdFx0XHRyZW5kZXJlcj86IHsgcmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkIH07XG5cdFx0XHR9O1xuXHRcdFx0aWYgKHR5cGVvZiBwcmV2aWV3Py5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlcmVuZGVyKHRydWUpO1xuXHRcdFx0ZWxzZSBpZiAodHlwZW9mIHByZXZpZXc/LnJlbmRlcmVyPy5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlbmRlcmVyLnJlcmVuZGVyKHRydWUpO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBwb3N0cHJvY2Vzc29yXHVGRjFBXHU3RUQ5XHU1NDdEXHU0RTJEXHU2RTA1XHU1MzU1XHU3Njg0XHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU1MkEwXHU3QzdCXHUzMDAyXG5cdCAqIG9jY3VycmVuY2UgXHU3NTMxIFByZXZpZXdPY2N1cnJlbmNlTGVkZ2VyIFx1OERFOCBjaHVuayBcdTUyMDZcdTkxNERcdUZGMDhPYnNpZGlhbiAxLjE1LjAgXHU1QjlFXHU2RDRCXG5cdCAqIFx1NjgwN1x1OTg5OFx1NTE0M1x1N0QyMFx1NkNBMVx1NjcwOSBkYXRhLWxpbmVcdUZGMENcdTg4NENcdTUzRjdcdTY1QjlcdTY4NDhcdTRFMERcdTUzRUZcdTg4NENcdUZGMDlcdTMwMDJcdTk4N0FcdTVFOEZcdTZFREFcdTUyQThcdTU3M0FcdTY2NkZcdTVCOENcdTUxNjhcdTZCNjNcdTc4NkVcdUZGMUJcblx0ICogXHU0RTJEXHU5MDE0XHU4REYzXHU4RjZDXHU1MjMwXHU1NDBDXHU2NTg3XHU2NzJDXHU2ODA3XHU5ODk4XHU0RTRCXHU1NDBFXHU2NUY2XHU3QjJDXHU0RTAwXHU1OTA0XHU1M0VGXHU4OUMxXHU3Njg0XHU0RjFBXHU5NTE5XHU2MkZGXHU1RThGXHU1M0Y3IDFcdTIwMTRcdTIwMTRcdTZFREFcdTUyQThcdTU2REVcdTk4NzZcdTkwRThcblx0ICogXHU5MUNEXHU2RTMyXHU2N0QzXHU1NDBFXHU4MUVBXHU2MTA4XHVGRjBDXHU0RTE0XHU2NTg3XHU0RUY2XHU1MTg1XHU1QkI5XHU1M0Q4XHU1MzE2XHU2NUY2IGxlZGdlciBcdTRGNUNcdTVFOUZcdTkxQ0RcdThCQTFcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29sb3JQcmV2aWV3SGVhZGluZ3MoZWw6IEhUTUxFbGVtZW50LCBzb3VyY2VQYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRpZiAoIXRoaXMuc3RvcmUuZGF0YVtzb3VyY2VQYXRoXSkgcmV0dXJuO1xuXHRcdGNvbnN0IGhlYWRpbmdzOiBIVE1MRWxlbWVudFtdID0gW107XG5cdFx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkgaGVhZGluZ3MucHVzaChoKTtcblx0XHRpZiAoaGVhZGluZ3MubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3Qgb2NjdXJyZW5jZXMgPSB0aGlzLnByZXZpZXdMZWRnZXIuYXNzaWduKHNvdXJjZVBhdGgsIGhlYWRpbmdzKTtcblx0XHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGhlYWRpbmcudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0XHRpZiAodGV4dC5sZW5ndGggPT09IDApIGNvbnRpbnVlO1xuXHRcdFx0aGVhZGluZy5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSBvY2N1cnJlbmNlcy5nZXQoaGVhZGluZykgPz8gMTtcblx0XHRcdGNvbnN0IGRlcHRoID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChzb3VyY2VQYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaGVhZGluZy5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdUZGMUFcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTg4NENcdTU0MTFcdTUyNERcdTYyN0VcdTY3MDBcdThGRDFcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwOFx1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1OEJFRFx1NEU0OVx1RkYwOVx1RkYwQ1xuXHQgKiBcdTYzMDkgXHU2NUUwIFx1MjE5MiBcdTdDQkVcdThCRkIgXHUyMTkyIFx1NzU2NVx1OEJGQiBcdTIxOTIgXHU2NUUwIFx1NUZBQVx1NzNBRlx1NTE5OVx1NTZERVx1NkUwNVx1NTM1NVx1MzAwMlx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NEUwQlx1NkNBMVx1NjcwOVx1NTE0OVx1NjgwN1x1RkYwQ1xuXHQgKiBcdTkwMDBcdTU2REVcdTY1ODdcdTRFRjZcdTdCMkNcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdTRFQ0RcdTcxMzZcdTRFMERcdTdCMjZcdTU0MDhcdTc2RjRcdTg5QzlcdTIwMTRcdTIwMTRcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYzRDBcdTc5M0FcdTUzQkJcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTYyNjdcdTg4NENcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgYXN5bmMgdG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldzogTWFya2Rvd25WaWV3KTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgZmlsZSA9IHZpZXcuZmlsZTtcblx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1RjUzXHU1MjREXHU2Q0ExXHU2NzA5XHU2MjUzXHU1RjAwXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodGhpcy5zdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwicmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHZpZXcuZ2V0TW9kZSgpID09PSBcInByZXZpZXdcIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdThCRjdcdTU3MjhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDhcdTUxNDlcdTY4MDdcdTU3MjhcdTY3RDBcdTRFMkFcdTdBRTBcdTgyODJcdTUxODVcdUZGMDlcdTYyNjdcdTg4NENcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGVkaXRvciA9IHZpZXcuZWRpdG9yO1xuXHRcdGlmICghZWRpdG9yIHx8IHR5cGVvZiBlZGl0b3IuZ2V0VmFsdWUgIT09IFwiZnVuY3Rpb25cIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTdGMTZcdThGOTFcdTU2NjhcdTRFMERcdTUzRUZcdTc1MjhcdUZGMENcdTY1RTBcdTZDRDVcdTVCOUFcdTRGNERcdTVGNTNcdTUyNERcdTY4MDdcdTk4OThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxvY2F0ZWQgPSBsb2NhdGVTZWN0aW9uSGVhZGluZyhlZGl0b3IuZ2V0VmFsdWUoKSwgZWRpdG9yLmdldEN1cnNvcigpLmxpbmUpO1xuXHRcdGlmICghbG9jYXRlZCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTUxNDlcdTY4MDdcdTRFNEJcdTUyNERcdTZDQTFcdTY3MDlcdTY4MDdcdTk4OThcdUZGMENcdTY1RTBcdTZDRDVcdTc4NkVcdTVCOUFcdTdBRTBcdTgyODJcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IHsgdGFyZ2V0LCBvY2N1cnJlbmNlIH0gPSBsb2NhdGVkO1xuXHRcdC8vIGNhbm9uaWNhbEtleVx1RkYxQVx1NkUwNVx1NTM1NVx1OTFDQ1x1ODJFNVx1NURGMlx1NjcwOVx1OEJFNVx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOVx1RkYwQ1xuXHRcdC8vIFx1NjZGNFx1NjVCMFx1NUZDNVx1OTg3Qlx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1RkYwQ1x1NEUwRFx1ODBGRFx1NTIzNlx1OTAyMFx1NUU3M1x1ODg0Q1x1OTUyRVx1MzAwMlxuXHRcdGNvbnN0IGtleSA9IHRoaXMuc3RvcmUuY2Fub25pY2FsS2V5KGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGN1cnJlbnQgPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGxldCBuZXh0OiBEZXB0aCB8IG51bGwgPSBudWxsO1xuXHRcdGlmIChjdXJyZW50ID09PSBudWxsKSBuZXh0ID0gXCJpbnRlbnNpdmVcIjtcblx0XHRlbHNlIGlmIChjdXJyZW50ID09PSBcImludGVuc2l2ZVwiKSBuZXh0ID0gXCJza2ltXCI7XG5cdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5zdG9yZS5tdXRhdGUoW3sgcGF0aDogZmlsZS5wYXRoLCBrZXksIGRlcHRoOiBuZXh0IH1dKTtcblx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0dGhpcy5ub3RpZnkocmVzdWx0LmVycm9yID8/IFwiXHU1MTk5XHU1MTY1XHU1OTMxXHU4RDI1XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBsYWJlbCA9IG5leHQgPT09IG51bGwgPyBcIlx1NjVFMFwiIDogREVQVEhfTEFCRUxbbmV4dF07XG5cdFx0dGhpcy5ub3RpZnkoYFx1MzAwQyR7dGFyZ2V0LnJhd1RleHR9XHUzMDBEXHUyMTkyICR7bGFiZWx9YCk7XG5cdH1cblxuXHQvKiogXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU1MTY1XHU1M0UzXHVGRjFBXHU1MTQ4XHU2MjZCXHU2M0NGXHVGRjBDXHU1MThEXHU3NTI4XHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHUzMDAyICovXG5cdHByaXZhdGUgYXN5bmMgcnVuTWlncmF0aW9uKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGNvbnN0IHNjYW4gPSBhd2FpdCBzY2FuVmF1bHRGb3JNaWdyYXRpb24odGhpcy5hcHApO1xuXHRcdGlmIChzY2FuLmhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NkNBMVx1NjcwOVx1NjI3RVx1NTIzMFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NEUwMFx1ODFGNFx1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdTMwMDJcblx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHtcblx0XHRcdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRcdFx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdFx0fTtcblx0XHRjb25zdCBjdXJyZW50UmF3ID0gKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpID8gYXdhaXQgYWRhcHRlci5yZWFkKERBVEFfRklMRSkgOiBudWxsO1xuXHRcdGNvbnN0IGRpZmYgPSBkaWZmU2NhbkFnYWluc3REYXRhKHNjYW4ubWF0Y2hlcywgY3VycmVudFJhdyk7XG5cdFx0bmV3IE1pZ3JhdGlvbk1vZGFsKHRoaXMuYXBwLCB0aGlzLCBzY2FuLCBkaWZmKS5vcGVuKCk7XG5cdH1cbn1cblxuLyoqXG4gKiBcdThGQzFcdTc5RkJcdTc4NkVcdThCQTRcdTVGMzlcdTdBOTdcdUZGMUFcdTVDNTVcdTc5M0EgZHJ5LXJ1biBcdTYyQTVcdTU0NEFcdUZGMDhcdThCQTFcdTY1NzBcdTMwMDFcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDFcdTVERUVcdTVGMDJcdTY2MEVcdTdFQzZcdUZGMDlcdUZGMENcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NjI2N1x1ODg0Q1x1MzAwQ1x1NTkwN1x1NEVGRCBcdTIxOTIgXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFIFx1MjE5MiBcdTU0MDhcdTVFNzZcdThGREJcdTZFMDVcdTUzNTVcdTMwMERcdTMwMDJcdTYyNjdcdTg4NENcdTdFRDNcdTY3OUNcdTUzOUZcdTU3MzBcdTVDNTVcdTc5M0FcdUZGMENcdTRFMERcdTgxRUFcdTUyQThcdTUxNzNcdTdBOTdcdTMwMDJcbiAqL1xuY2xhc3MgTWlncmF0aW9uTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG5cdHByaXZhdGUgcnVubmluZyA9IGZhbHNlO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogaW1wb3J0KFwib2JzaWRpYW5cIikuQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhQbHVnaW4sXG5cdFx0cHJpdmF0ZSByZWFkb25seSBzY2FuOiBNaWdyYXRpb25TY2FuLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgZGlmZjogUmV0dXJuVHlwZTx0eXBlb2YgZGlmZlNjYW5BZ2FpbnN0RGF0YT4sXG5cdCkge1xuXHRcdHN1cGVyKGFwcCk7XG5cdH1cblxuXHRvbk9wZW4oKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG5cdFx0Y29udGVudEVsLmVtcHR5KCk7XG5cdFx0Y29udGVudEVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXCIgfSk7XG5cblx0XHRjb25zdCByZXBvcnQgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1RkYxQSR7dGhpcy5zY2FuLmZpbGVDb3VudH0gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjBDXHU3Q0JFXHU4QkZCICR7dGhpcy5zY2FuLmludGVuc2l2ZUNvdW50fSBcdTgyODJcdUZGMENcdTc1NjVcdThCRkIgJHt0aGlzLnNjYW4uc2tpbUNvdW50fSBcdTgyODJcdUZGMDhcdTUxNzEgJHt0aGlzLnNjYW4uaGl0cy5sZW5ndGh9IFx1Njc2MVx1RkYwOWAsXG5cdFx0KTtcblx0XHRpZiAodGhpcy5kaWZmLnBhcnNlRXJyb3IpIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTczQjBcdTY3MDkgcmVhZGluZy1kZXB0aC5qc29uIFx1NjM1Rlx1NTc0Rlx1RkYxQSR7dGhpcy5kaWZmLnBhcnNlRXJyb3J9YCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiICBcdThGQzFcdTc5RkJcdTRFMERcdTRGMUFcdTUxOTlcdTUxNjVcdTZFMDVcdTUzNTVcdUZGMENcdThCRjdcdTUxNDhcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJcIik7XG5cdFx0fSBlbHNlIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdHRoaXMuZGlmZi5tYXRjaGVzRXhpc3Rpbmdcblx0XHRcdFx0XHQ/IFwiXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1REYyXHU1MTY4XHU5MEU4XHU1MzA1XHU1NDJCIFx1MjcxM1wiXG5cdFx0XHRcdFx0OiBgXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MVx1N0YzQVx1NTkzMVx1NjIxNlx1NEUwRFx1NEUwMFx1ODFGNFx1RkYwQ1x1NUMwNlx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NWAsXG5cdFx0XHQpO1xuXHRcdFx0aWYgKHRoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGggPiAwKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYCAgXHU2RTA1XHU1MzU1XHU0RTJEXHU1M0U2XHU2NzA5ICR7dGhpcy5kaWZmLmV4dHJhSW5Kc29uLmxlbmd0aH0gXHU2NzYxXHU2NUUwXHU1QkY5XHU1RTk0XHU2ODA3XHU3QjdFXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4XHU0RkREXHU3NTU5XHU0RTBEXHU1MkE4XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGxpbmVzLnB1c2goXCJcIik7XG5cdFx0bGluZXMucHVzaChcIlx1Nzg2RVx1OEJBNFx1NTQwRVx1NUMwNlx1RkYxQVx1MjQ2MCBcdTU5MDdcdTRFRkRcdTg4QUJcdTY1MzlcdTY1ODdcdTRFRjZcdTUyMzAgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vXCIpO1xuXHRcdGxpbmVzLnB1c2goXCIgICAgICAgICAgIFx1MjQ2MSBcdTUyMjBcdTk2NjRcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjIgXHU2MjhBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblwiKTtcblx0XHRpZiAodGhpcy5zY2FuLmNvbGxpc2lvbnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChcIlwiKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke3RoaXMuc2Nhbi5jb2xsaXNpb25zLmxlbmd0aH0gXHU2NzYxXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHU2NDlFXHU5NTJFXHVGRjBDXHU1QzA2XHU4OEFCXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MTk5XHU1MTY1XHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFBYCk7XG5cdFx0XHRmb3IgKGNvbnN0IGMgb2YgdGhpcy5zY2FuLmNvbGxpc2lvbnMuc2xpY2UoMCwgNSkpIHtcblx0XHRcdFx0bGluZXMucHVzaChgICAke2MucGF0aH0gOjogJHtjLmtleX1cdUZGMDhcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTRFMEVcdTMwMEMke2MuYmFzZX1cdTMwMERcdTdCMkMgJHtjLm9jY3VycmVuY2V9IFx1NkIyMVx1NjVFMFx1NkNENVx1NTMzQVx1NTIwNlx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdFx0bGluZXMucHVzaChcIiAgXHU1OTgyXHU5NzAwXHU1MjEyXHU1MjA2XHU4RkQ5XHU0RTlCXHU3QUUwXHU4MjgyXHVGRjBDXHU4QkY3XHU1MTQ4XHU3RUQ5XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU2NTM5XHU1NDBEXHU0RUU1XHU2RDg4XHU5NjY0XHU2QjY3XHU0RTQ5XHUzMDAyXCIpO1xuXHRcdH1cblx0XHRyZXBvcnQuc2V0VGV4dChsaW5lcy5qb2luKFwiXFxuXCIpKTtcblxuXHRcdGlmICh0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPiAwKSB7XG5cdFx0XHRjb25zdCBkZXRhaWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRcdGRldGFpbC5zZXRUZXh0KFxuXHRcdFx0XHR0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZFxuXHRcdFx0XHRcdC5zbGljZSgwLCAyMClcblx0XHRcdFx0XHQubWFwKChtKSA9PiBgJHttLnBhdGh9IDo6ICR7bS5rZXl9XHVGRjA4XHU2MjZCXHU2M0NGPSR7bS5zY2FubmVkfVx1RkYwQ1x1NzNCMFx1NjcwOT0ke20uZXhpc3RpbmcgPz8gXCJcdTY1RTBcIn1cdUZGMDlgKVxuXHRcdFx0XHRcdC5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMjBcblx0XHRcdFx0XHRcdD8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MWBcblx0XHRcdFx0XHRcdDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblxuXHRcdGNvbnN0IHJvdyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtY29uZmlybS1idXR0b25zXCIgfSk7XG5cdFx0Y29uc3QgY29uZmlybSA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU3ODZFXHU4QkE0XHU4RkMxXHU3OUZCXCIsIGNsczogXCJtb2Qtd2FybmluZ1wiIH0pO1xuXHRcdGNvbnN0IGNhbmNlbCA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU1M0Q2XHU2RDg4XCIgfSk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHR9XG5cdFx0Y2FuY2VsLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB0aGlzLmNsb3NlKCkpO1xuXHRcdGNvbmZpcm0uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsICgpID0+IHtcblx0XHRcdGlmICh0aGlzLnJ1bm5pbmcpIHJldHVybjtcblx0XHRcdHRoaXMucnVubmluZyA9IHRydWU7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHRcdGNvbmZpcm0uc2V0VGV4dChcIlx1OEZDMVx1NzlGQlx1NEUyRFx1MjAyNlwiKTtcblx0XHRcdHZvaWQgdGhpcy5leGVjdXRlKCkudGhlbigoc3VtbWFyeSkgPT4ge1xuXHRcdFx0XHRjb25maXJtLnNldFRleHQoXCJcdTVERjJcdTVCOENcdTYyMTBcIik7XG5cdFx0XHRcdGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pLnNldFRleHQoc3VtbWFyeSk7XG5cdFx0XHR9KTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgYXN5bmMgZXhlY3V0ZSgpOiBQcm9taXNlPHN0cmluZz4ge1xuXHRcdGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXG5cdFx0Ly8gXHU5ODdBXHU1RThGXHVGRjA4XHU1OTBEXHU5QThDXHU3RUEwXHU2QjYzXHU1NDBFXHU3Njg0XHU4QkJFXHU4QkExXHVGRjA5XHVGRjFBXG5cdFx0Ly8gIDEuIFx1NTE0OFx1OUE4Q1x1OEJDMVx1NkUwNVx1NTM1NVx1NUY1M1x1NTI0RFx1NTNFRlx1NTE5OVx1MjAxNFx1MjAxNFx1NEUwRFx1NTNFRlx1NTE5OVx1NUMzMVx1NEUyRFx1NkI2Mlx1RkYwQ1x1NEUwRFx1NTJBOFx1NEVGQlx1NEY1NVx1NjU4N1x1NEVGNlx1RkYxQlxuXHRcdC8vICAyLiBcdTU5MDdcdTRFRkRcdTVFNzZcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdUZGMUJcdTYyNkJcdTYzQ0ZcdTU0MEVcdTg4QUJcdTdGMTZcdThGOTFcdThGQzdcdTc2ODRcdTY3NjFcdTc2RUVcdTgxRUFcdTUyQThcdThERjNcdThGQzdcdUZGMUJcblx0XHQvLyAgMy4gXHU2MzA5XHUzMDBDXHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHUzMDBEXHU5MUNEXHU3Qjk3XHU1NDA4XHU1RTc2XHU5NTJFXHUyMDE0XHUyMDE0XHU4RkM3XHU2NzFGXHU2QjhCXHU3NTU5XHU3Njg0XHU1RTI2XHU2ODA3XHU3QjdFXHU4ODRDXHU0RTVGXHU0RjFBXHU4QkExXHU1MTY1XG5cdFx0Ly8gICAgIG9jY3VycmVuY2UgXHU3RjE2XHU1M0Y3XHVGRjBDXHU5NTJFXHU2QzM4XHU4RkRDXHU2MzA3XHU1NDExXHU3NzFGXHU1QjlFXHU0RjREXHU3RjZFXHVGRjFCXG5cdFx0Ly8gIDQuIFx1NEUwMFx1NkIyMVx1NjAyN1x1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYxQVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NSArIFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNCArIFx1NjVFMlx1NjcwOVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOFx1NTE0OFx1NTIyMFx1NTQwRVx1NTE5OVx1RkYwOVx1MzAwMlxuXHRcdC8vIFx1N0IyQyA0IFx1NkI2NVx1NTE5OVx1NEUwRFx1OEZEQlx1NjVGNlx1N0VEOVx1NTFGQVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1NTE2NVx1Njc2MVx1NzZFRVx1NzY4NFx1NjYwRVx1N0VDNiArIFx1NTkwN1x1NEVGRFx1NEY0RFx1N0Y2RVx1RkYwQ1x1NEY5Qlx1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGNvbnN0IHByb2JlID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKFtdKTtcblx0XHRpZiAoIXByb2JlLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU4RkMxXHU3OUZCXHU0RTJEXHU2QjYyXHVGRjFBJHtwcm9iZS5lcnJvciA/PyBcInJlYWRpbmctZGVwdGguanNvbiBcdTVGNTNcdTUyNERcdTRFMERcdTUzRUZcdTUxOTlcIn1gKTtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTY3MkFcdTUyMjBcdTk2NjRcdTRFRkJcdTRGNTVcdTY4MDdcdTdCN0VcdTMwMDJcdTRGRUVcdTU5MERcdTZFMDVcdTUzNTVcdTU0MEVcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdTUzNzNcdTUzRUZcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cblx0XHRjb25zdCBhcHBseSA9IGF3YWl0IHJlbW92ZVRhZ3NXaXRoQmFja3VwKHRoaXMuYXBwLCB0aGlzLnNjYW4uaGl0cyk7XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTU5MDdcdTRFRkQgJHthcHBseS5iYWNrZWRVcEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjYgXHUyMTkyICR7YXBwbHkuYmFja3VwRGlyfS9cXG5cdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgJHthcHBseS5yZW1vdmVkVGFnc30gXHU1OTA0XHVGRjA4XHU2NTM5XHU1MTk5ICR7YXBwbHkubW9kaWZpZWRGaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmIChhcHBseS5zdGFsZVNraXBwZWQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgJHthcHBseS5zdGFsZVNraXBwZWR9IFx1Njc2MVx1NTZFMFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1N0YxNlx1OEY5MVx1ODAwQ1x1OERGM1x1OEZDN1x1RkYwOFx1NjgwN1x1N0I3RVx1NEVDRFx1NTcyOFx1RkYwQ1x1NTNFRlx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1RkYwOWApO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuZXJyb3JzLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LmVycm9ycy5sZW5ndGh9IFx1NEUyQVx1OTUxOVx1OEJFRlx1RkYxQWApO1xuXHRcdFx0bGluZXMucHVzaChhcHBseS5lcnJvcnMuc2xpY2UoMCwgMTApLmpvaW4oXCJcXG5cIikpO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuYXBwbGllZEhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2Q0ExXHU2NzA5XHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU2ODA3XHU3QjdFXHVGRjBDXHU2RTA1XHU1MzU1XHU2NzJBXHU2NTM5XHU1MkE4XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdFx0fVxuXG5cdFx0Y29uc3QgYnVpbHQgPSB0aGlzLmJ1aWxkTWVyZ2VFZGl0cyhhcHBseSk7XG5cdFx0aWYgKGJ1aWx0LnNraXBwZWRDb2xsaXNpb25zLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGBcdTI2QTAgJHtidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5sZW5ndGh9IFx1Njc2MVx1NjQ5RVx1OTUyRVx1OERGM1x1OEZDN1x1NjcyQVx1NTE5OVx1NTE2NVx1RkYwOFx1NjgwN1x1N0I3RVx1NURGMlx1NTIyMFx1RkYwQ1x1OTcwMFx1NjI0Qlx1NURFNVx1NTkwNFx1NzQwNlx1RkYwOVx1RkYxQWAsXG5cdFx0XHQpO1xuXHRcdFx0bGluZXMucHVzaChidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5zbGljZSgwLCA1KS5qb2luKFwiXFxuXCIpKTtcblx0XHR9XG5cdFx0Y29uc3QgZWRpdHMgPSBidWlsdC5lZGl0cztcblxuXHRcdC8vIFx1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYwQ1x1NTkzMVx1OEQyNVx1OTFDRFx1OEJENVx1NEUwMFx1NkIyMVx1RkYxQlx1NEVDRFx1NTkzMVx1OEQyNVx1NTIxOVx1NjI4QVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1Njc2MVx1NzZFRVx1NjYwRVx1N0VDNlx1NEVBNFx1N0VEOVx1NzUyOFx1NjIzN1x1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGxldCBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU1OTMxXHU4RDI1XHVGRjA4JHttZXJnZWQuZXJyb3IgPz8gXCJcdTY3MkFcdTc3RTVcdTk1MTlcdThCRUZcIn1cdUZGMDlcdUZGMUFcdTY4MDdcdTdCN0VcdTVERjJcdTUyMjBcdTk2NjRcdTRGNDZcdTY3NjFcdTc2RUVcdTY3MkFcdTUxOTlcdTUxNjVcdTMwMDJgKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1NTM5Rlx1NTlDQlx1N0IxNFx1OEJCMFx1NTkwN1x1NEVGRFx1NTcyOCAke2FwcGx5LmJhY2t1cERpcn0vXHVGRjBDXHU1M0VGXHU0RUNFXHU0RTJEXHU2MDYyXHU1OTBEXHU2ODA3XHU3QjdFXHVGRjFCYCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2MjE2XHU2MjRCXHU1MkE4XHU2MjhBXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU1MTk5XHU1MTY1IHJlYWRpbmctZGVwdGguanNvblx1RkYxQVwiKTtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGVkaXRzXG5cdFx0XHRcdFx0LmZpbHRlcigoZSkgPT4gZS5kZXB0aCAhPT0gbnVsbClcblx0XHRcdFx0XHQuc2xpY2UoMCwgMzApXG5cdFx0XHRcdFx0Lm1hcCgoZSkgPT4gYCAgXCIke2UucGF0aH1cIiA6OiBcIiR7ZS5rZXl9XCI6IFwiJHtlLmRlcHRofVwiYClcblx0XHRcdFx0XHQuam9pbihcIlxcblwiKSxcblx0XHRcdCk7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cdFx0bGluZXMucHVzaChtZXJnZWQuY2hhbmdlZCA/IFwiXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHVGRjFBXHU1REYyXHU1MTk5XHU1MTY1IFx1MjcxM1wiIDogXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTUxODVcdTVCQjlcdTY3MkFcdTUzRDhcdTUzMTYgXHUyNzEzXCIpO1xuXHRcdGlmIChidWlsdC5yZXNjdWVDb3VudCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNFx1RkYxQSR7YnVpbHQucmVzY3VlQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1NjQyQ1x1NTIzMFx1NkI2M1x1Nzg2RVx1OTUyRSBcdTI3MTNgKTtcblx0XHR9XG5cdFx0aWYgKGJ1aWx0LnJlbWFwQ291bnQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUEke2J1aWx0LnJlbWFwQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1OERERlx1OTY4Rlx1NjVCMFx1NjU4N1x1NjcyQyBcdTI3MTNgKTtcblx0XHR9XG5cdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdH1cblxuXHQvKipcblx0ICogXHU2Nzg0XHU1RUZBXHU0RTAwXHU2QjIxXHU2MDI3XHU1MzlGXHU1QjUwXHU1NDA4XHU1RTc2XHU3Njg0XHU1MTY4XHU5MEU4XHU3RjE2XHU4RjkxXHVGRjFBXG5cdCAqIFx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1RkYwOFx1NjMwOVx1NjcwMFx1N0VDOFx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1OTFDRFx1N0I5N1x1OTUyRVx1RkYwOSsgXHU4OTg2XHU3NkQ2XHU2NTUxXHU2M0Y0ICsgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyXG5cdCAqIFx1NjQ5RVx1OTUyRVx1NTQ3RFx1NEUyRFx1NUJGOVx1OEM2MVx1N0VBN1x1OEZDN1x1NkVFNFx1MjAxNFx1MjAxNFx1NEUwRFx1NTE5OVx1OEZEQlx1NkUwNVx1NTM1NVx1RkYwOFx1NTE5OVx1NEU4Nlx1NEU1Rlx1N0VEMVx1OTUxOVx1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBidWlsZE1lcmdlRWRpdHMoYXBwbHk6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0KToge1xuXHRcdGVkaXRzOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT47XG5cdFx0c2tpcHBlZENvbGxpc2lvbnM6IHN0cmluZ1tdO1xuXHRcdHJlc2N1ZUNvdW50OiBudW1iZXI7XG5cdFx0cmVtYXBDb3VudDogbnVtYmVyO1xuXHR9IHtcblx0XHQvLyBcdTYzMDkgcGF0aCtsaW5lIFx1NTMzOVx1OTE0RFx1ODAwQ1x1NEUwRFx1NjYyRlx1NUJGOVx1OEM2MSBpZGVudGl0eVx1RkYxQWFwcGxpZWRIaXRzIFx1NjYyRlx1NjI2N1x1ODg0Q1x1NjVGNlx1OTFDRFx1NjI2Qlx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1RkYwQ1xuXHRcdFx0Ly8gXHU0RTBFXHU2MjZCXHU2M0NGXHU2NzFGXHU1QkY5XHU4QzYxXHU2QzM4XHU0RTBEXHU3NkY4XHU1NDBDXHUzMDAyXG5cdFx0XHRjb25zdCBjb2xsaWRlZExpbmVzID0gbmV3IFNldChcblx0XHRcdFx0dGhpcy5zY2FuLmNvbGxpc2lvbnMubWFwKChjKSA9PiB7XG5cdFx0XHRcdFx0Y29uc3QgaGl0ID0gdGhpcy5zY2FuLmhpdHMuZmluZCgoaCkgPT4gaC5wYXRoID09PSBjLnBhdGggJiYgaC5rZXkgPT09IGMua2V5KTtcblx0XHRcdFx0XHRyZXR1cm4gaGl0ID8gYCR7Yy5wYXRofToke2hpdC5saW5lfWAgOiBcIlwiO1xuXHRcdFx0XHR9KSxcblx0XHRcdCk7XG5cdFx0XHRjb25zdCBlZGl0czogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+ID0gW107XG5cdFx0XHRjb25zdCBza2lwcGVkQ29sbGlzaW9uczogc3RyaW5nW10gPSBbXTtcblx0XHRcdGZvciAoY29uc3QgaGl0IG9mIGFwcGx5LmFwcGxpZWRIaXRzKSB7XG5cdFx0XHRcdGlmIChjb2xsaWRlZExpbmVzLmhhcyhgJHtoaXQucGF0aH06JHtoaXQubGluZX1gKSkge1xuXHRcdFx0XHRcdHNraXBwZWRDb2xsaXNpb25zLnB1c2goYCR7aGl0LnBhdGh9IDo6ICR7aGl0LmtleX1gKTtcblx0XHRcdFx0XHRjb250aW51ZTtcblx0XHRcdFx0fVxuXHRcdFx0Ly8gXHU2MzA5XHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU5MUNEXHU3Qjk3XHU5NTJFXHVGRjFBXHU5NjQ4XHU2NUU3XHU4ODRDXHVGRjA4XHU2ODA3XHU3QjdFXHU2Q0ExXHU1MjIwXHU2Mzg5XHVGRjA5XHU0RjlEXHU3MTM2XHU1MzYwXHU3NTI4IG9jY3VycmVuY2VcdUZGMENcblx0XHRcdC8vIFx1OTUyRVx1NEUwRVx1NUI5RVx1OTY0NVx1NkUzMlx1NjdEM1x1NEY0RFx1N0Y2RVx1NEUwMFx1ODFGNFx1MzAwMlxuXHRcdFx0Y29uc3QgZmluYWxDb250ZW50ID0gYXBwbHkuZmluYWxDb250ZW50cy5nZXQoaGl0LnBhdGgpO1xuXHRcdFx0aWYgKGZpbmFsQ29udGVudCA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IGZpbmFsUm93ID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoZmluYWxDb250ZW50KS5maW5kKChoKSA9PiBoLmxpbmUgPT09IGhpdC5saW5lKTtcblx0XHRcdGlmICghZmluYWxSb3cpIGNvbnRpbnVlO1xuXHRcdFx0ZWRpdHMucHVzaCh7XG5cdFx0XHRcdHBhdGg6IGhpdC5wYXRoLFxuXHRcdFx0XHRrZXk6IHRoaXMucGx1Z2luLnN0b3JlLmNhbm9uaWNhbEtleShoaXQucGF0aCwgZmluYWxSb3cubm9ybWFsaXplZCwgZmluYWxSb3cub2NjdXJyZW5jZSksXG5cdFx0XHRcdGRlcHRoOiBoaXQuZGVwdGgsXG5cdFx0XHR9KTtcblx0XHR9XG5cblx0XHQvLyBcdTg5ODZcdTc2RDZcdTY1NTFcdTYzRjQgKyBcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUFcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTU0MENcdTRFMDBcdTZCMjEgbXV0YXRlIFx1NTM5Rlx1NUI1MFx1NjNEMFx1NEVBNFx1RkYwQ1x1NEUyRFx1OTVGNFx1NjAwMVx1NEUwRFx1ODQzRFx1NTczMFx1MzAwMlxuXHRcdGxldCByZXNjdWVDb3VudCA9IDA7XG5cdFx0bGV0IHJlbWFwQ291bnQgPSAwO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIHByZUNvbnRlbnRdIG9mIGFwcGx5LmZyZXNoQ29udGVudHMpIHtcblx0XHRcdGNvbnN0IGV4aXN0aW5nID0gdGhpcy5wbHVnaW4uc3RvcmUuZGF0YVtwYXRoXTtcblx0XHRcdGlmICghZXhpc3RpbmcpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3Qgd3JpdGVzID0gbmV3IE1hcChcblx0XHRcdFx0dGhpcy5zY2FuLmhpdHNcblx0XHRcdFx0XHQuZmlsdGVyKChoKSA9PiBoLnBhdGggPT09IHBhdGgpXG5cdFx0XHRcdFx0Lm1hcCgoaCkgPT4gW2gua2V5LCBoLmxpbmVdIGFzIFtzdHJpbmcsIG51bWJlcl0pLFxuXHRcdFx0KTtcblx0XHRcdGNvbnN0IHJlbWFwcyA9IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMocHJlQ29udGVudCwgT2JqZWN0LmtleXMoZXhpc3RpbmcpLCB3cml0ZXMpO1xuXHRcdFx0Zm9yIChjb25zdCByZW1hcCBvZiByZW1hcHMpIHtcblx0XHRcdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKGV4aXN0aW5nW3JlbWFwLm9sZEtleV0pO1xuXHRcdFx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRcdFx0ZWRpdHMucHVzaCh7IHBhdGgsIGtleTogcmVtYXAub2xkS2V5LCBkZXB0aDogbnVsbCB9KTtcblx0XHRcdFx0Ly8gcmVtYXAubmV3S2V5IFx1NzUzMVx1NjI2Qlx1NjNDRlx1N0JBMVx1N0VCRlx1NEVBN1x1NTFGQVx1RkYwQ1x1NjcyQ1x1NUMzMVx1NjYyRlx1ODlDNFx1ODMwM1x1NTMxNlx1ODlDNFx1ODMwM1x1OTUyRVx1RkYwQ1x1NzZGNFx1NjNBNVx1NTE5OVx1NTE2NVx1RkYxQlxuXHRcdFx0XHQvLyBcdTY1RTdcdTk1MkVcdTgyRTVcdTY2MkZcdTYyNEJcdTUxOTlcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDhhICBiXHVGRjA5XHVGRjBDXHU4RkQ5XHU0RTAwXHU2QjY1XHU1NDBDXHU2NUY2XHU1QjhDXHU2MjEwXHU5NTJFXHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHUzMDAyXG5cdFx0XHRcdGVkaXRzLnB1c2goeyBwYXRoLCBrZXk6IHJlbWFwLm5ld0tleSwgZGVwdGggfSk7XG5cdFx0XHRcdGlmIChyZW1hcC5yZXNjdWUpIHJlc2N1ZUNvdW50Kys7XG5cdFx0XHRcdGVsc2UgcmVtYXBDb3VudCsrO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4geyBlZGl0cywgc2tpcHBlZENvbGxpc2lvbnMsIHJlc2N1ZUNvdW50LCByZW1hcENvdW50IH07XG5cdH1cblxuXHRvbkNsb3NlKCk6IHZvaWQge1xuXHRcdHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIExpdmUgUHJldmlld1x1RkYwOFx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1RkYwOVx1NEUwQVx1ODI3Mlx1RkYxQUNvZGVNaXJyb3IgNiBWaWV3UGx1Z2luXHVGRjBDXHU2MzA5IEFUWCBcdTY4MDdcdTk4OThcdTg4NENcbiAqIFx1NzY4NFx1ODg0Q1x1N0VBNyBkZWNvcmF0aW9uIFx1NEUwQVx1ODI3Mlx1MzAwMlx1NTE2OFx1NjU4N1x1Njg2M1x1NjI2Qlx1NjNDRlx1NEUwMFx1NkIyMVx1NEVFNVx1NkI2M1x1Nzg2RVx1NTkwNFx1NzQwNiBmcm9udG1hdHRlci9cdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcbiAqIFx1NEUwRVx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1NzY4NFx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1RkYxQlx1NjI2Qlx1NjNDRlx1OTAzQlx1OEY5MVx1NEUwRSBtYXJrZG93bi1zY2FuLnRzIFx1NTQwQ1x1NkU5MFx1NEY0Nlx1NEUwRFx1NEY5RFx1OEQ1Nlx1NjU4N1x1NEVGNiBJT1x1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEV4dGVuc2lvbiB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHsgUmFuZ2VTZXRCdWlsZGVyLCBTdGF0ZUVmZmVjdCwgU3RhdGVGaWVsZCB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHR5cGUgeyBEZWNvcmF0aW9uU2V0LCBQbHVnaW5WYWx1ZSwgVmlld1VwZGF0ZSB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyBEZWNvcmF0aW9uLCBFZGl0b3JWaWV3LCBWaWV3UGx1Z2luIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuQXR4TGluZXMgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5cbi8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTcyNDhcdTY3MkNcdUZGMUFcdTUxOTlcdTUxNjUvXHU1OTE2XHU5MEU4XHU0RkVFXHU2NTM5XHU1NDBFXHU5MDEyXHU1ODlFXHVGRjBDXHU5QTcxXHU1MkE4XHU4OEM1XHU5OTcwXHU5MUNEXHU1RUZBXHUzMDAyICovXG5leHBvcnQgY29uc3QgcmREYXRhVmVyc2lvbkVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudW1iZXI+KCk7XG5cbi8qKiBcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTg5RTNcdTY3OTBcdTdGMTNcdTVCNThcdTU5MzFcdTY1NDhcdTRGRTFcdTUzRjdcdUZGMUFcdTUyMDdcdTYzNjJcdTdCMTRcdThCQjAvXHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU4OUU2XHU1M0QxXHU5MUNEXHU2NUIwXHU4OUUzXHU2NzkwXHU1RjUzXHU1MjREXHU2NTg3XHU0RUY2XHUzMDAyICovXG5leHBvcnQgY29uc3QgcmRJbnZhbGlkYXRlUGF0aEVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudWxsPigpO1xuXG5leHBvcnQgdHlwZSBMb29rdXBEZXB0aEZuID0gKHBhdGg6IHN0cmluZywgbm9ybWFsaXplZFRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKSA9PiBEZXB0aCB8IG51bGw7XG5leHBvcnQgdHlwZSBQYXRoRm9yVmlld0ZuID0gKHZpZXc6IEVkaXRvclZpZXcpID0+IHN0cmluZyB8IG51bGw7XG5cbmludGVyZmFjZSBTY2FuQ29uZmlnIHtcblx0bG9va3VwRGVwdGg6IExvb2t1cERlcHRoRm47XG5cdHBhdGhGb3JWaWV3OiBQYXRoRm9yVmlld0ZuO1xufVxuXG5jb25zdCB2ZXJzaW9uRmllbGQgPSBTdGF0ZUZpZWxkLmRlZmluZTxudW1iZXI+KHtcblx0Y3JlYXRlOiAoKSA9PiAwLFxuXHR1cGRhdGUodmFsdWUsIHRyKSB7XG5cdFx0Zm9yIChjb25zdCBlZmZlY3Qgb2YgdHIuZWZmZWN0cykge1xuXHRcdFx0aWYgKGVmZmVjdC5pcyhyZERhdGFWZXJzaW9uRWZmZWN0KSkgcmV0dXJuIGVmZmVjdC52YWx1ZTtcblx0XHR9XG5cdFx0cmV0dXJuIHZhbHVlO1xuXHR9LFxufSk7XG5cbmNvbnN0IGludmFsaWRhdGVGaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkSW52YWxpZGF0ZVBhdGhFZmZlY3QpKSByZXR1cm4gdmFsdWUgKyAxO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuY29uc3QgaW50ZW5zaXZlTGluZSA9IERlY29yYXRpb24ubGluZSh7IGNsYXNzOiBcInJkLWludGVuc2l2ZVwiIH0pO1xuY29uc3Qgc2tpbUxpbmUgPSBEZWNvcmF0aW9uLmxpbmUoeyBjbGFzczogXCJyZC1za2ltXCIgfSk7XG5cbi8qKlxuICogXHU3NTI4XHU1MTcxXHU0RUFCXHU3Njg0IHNjYW5BdHhMaW5lcyBcdTYyNkJcdTYzQ0YgQ00gVGV4dCBcdTVFNzZcdTRFQTdcdTUxRkFcdTY4MDdcdTk4OThcdTg4NENcdTg4QzVcdTk5NzBcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU1RkM1XHU5ODdCXHU2MzA5XHU1MTY4XHU2NTg3XHU4QkExXHU2NTcwXHVGRjBDXHU1NkUwXHU2QjY0XHU2MjZCXHU2M0NGXHU4MzAzXHU1NkY0XHU2NjJGXHU2NTc0XHU0RTJBXHU2NTg3XHU2ODYzXHU4MDBDXHU5NzVFXHU1M0VGXHU4OUM2XHU1MzNBXHVGRjFCXG4gKiBcdTY4MDdcdTk4OThcdTg4NENcdTUzRUFcdTY3MDlcdTg4QzVcdTk5NzBcdThGOTNcdTUxRkFcdTc2ODRcdTg4NENcdTY1NzBcdTY2MkZcdTY4MDdcdTk4OThcdTkxQ0ZcdTdFQTdcdUZGMENcdTU5MjdcdTY1ODdcdTY4NjNcdTYyMTBcdTY3MkNcdTUzRUZcdTYzQTVcdTUzRDdcdTMwMDJcbiAqL1xuZnVuY3Rpb24gYnVpbGREZWNvcmF0aW9ucyh2aWV3OiBFZGl0b3JWaWV3LCBjb25maWc6IFNjYW5Db25maWcpOiBEZWNvcmF0aW9uU2V0IHtcblx0Y29uc3QgZG9jID0gdmlldy5zdGF0ZS5kb2M7XG5cdGNvbnN0IHBhdGggPSBjb25maWcucGF0aEZvclZpZXcodmlldyk7XG5cdGNvbnN0IGJ1aWxkZXIgPSBuZXcgUmFuZ2VTZXRCdWlsZGVyPERlY29yYXRpb24+KCk7XG5cdGlmICghcGF0aCkgcmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG5cblx0Y29uc3QgaGVhZGluZ3MgPSBzY2FuQXR4TGluZXMoZG9jLmxpbmVzLCAoaSkgPT4gZG9jLmxpbmUoaSArIDEpLnRleHQpO1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQoaGVhZGluZy5ub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChoZWFkaW5nLm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGRlcHRoID0gY29uZmlnLmxvb2t1cERlcHRoKHBhdGgsIGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0aWYgKGRlcHRoICE9PSBcImludGVuc2l2ZVwiICYmIGRlcHRoICE9PSBcInNraW1cIikgY29udGludWU7XG5cdFx0Ly8gQ00gXHU4ODRDXHU1M0Y3IDEtYmFzZWRcdUZGMENcdTYyNkJcdTYzQ0ZcdTdEMjJcdTVGMTUgMC1iYXNlZFx1MzAwMlxuXHRcdGNvbnN0IGxpbmUgPSBkb2MubGluZShoZWFkaW5nLmxpbmUgKyAxKTtcblx0XHRidWlsZGVyLmFkZChsaW5lLmZyb20sIGxpbmUuZnJvbSwgZGVwdGggPT09IFwiaW50ZW5zaXZlXCIgPyBpbnRlbnNpdmVMaW5lIDogc2tpbUxpbmUpO1xuXHR9XG5cdHJldHVybiBidWlsZGVyLmZpbmlzaCgpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVhZGluZ0RlcHRoRXh0ZW5zaW9uKGNvbmZpZzogU2NhbkNvbmZpZyk6IEV4dGVuc2lvbiB7XG5cdGNvbnN0IHBsdWdpbiA9IFZpZXdQbHVnaW4uZnJvbUNsYXNzKFxuXHRcdGNsYXNzIGltcGxlbWVudHMgUGx1Z2luVmFsdWUge1xuXHRcdFx0ZGVjb3JhdGlvbnM6IERlY29yYXRpb25TZXQ7XG5cdFx0XHRwcml2YXRlIGJ1aWx0VmVyc2lvbiA9IC0xO1xuXHRcdFx0cHJpdmF0ZSBidWlsdEludmFsaWRhdGlvbiA9IC0xO1xuXG5cdFx0XHRjb25zdHJ1Y3Rvcih2aWV3OiBFZGl0b3JWaWV3KSB7XG5cdFx0XHRcdHRoaXMuZGVjb3JhdGlvbnMgPSB0aGlzLnJlYnVpbGQodmlldyk7XG5cdFx0XHR9XG5cblx0XHRcdHVwZGF0ZSh1cGRhdGU6IFZpZXdVcGRhdGUpOiB2b2lkIHtcblx0XHRcdFx0Y29uc3QgdmVyc2lvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZCh2ZXJzaW9uRmllbGQpO1xuXHRcdFx0XHRjb25zdCBpbnZhbGlkYXRpb24gPSB1cGRhdGUuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0aWYgKFxuXHRcdFx0XHRcdHVwZGF0ZS5kb2NDaGFuZ2VkIHx8XG5cdFx0XHRcdFx0dmVyc2lvbiAhPT0gdGhpcy5idWlsdFZlcnNpb24gfHxcblx0XHRcdFx0XHRpbnZhbGlkYXRpb24gIT09IHRoaXMuYnVpbHRJbnZhbGlkYXRpb25cblx0XHRcdFx0KSB7XG5cdFx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh1cGRhdGUudmlldyk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblxuXHRcdFx0cHJpdmF0ZSByZWJ1aWxkKHZpZXc6IEVkaXRvclZpZXcpOiBEZWNvcmF0aW9uU2V0IHtcblx0XHRcdFx0dGhpcy5idWlsdFZlcnNpb24gPSB2aWV3LnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdHRoaXMuYnVpbHRJbnZhbGlkYXRpb24gPSB2aWV3LnN0YXRlLmZpZWxkKGludmFsaWRhdGVGaWVsZCk7XG5cdFx0XHRcdHJldHVybiBidWlsZERlY29yYXRpb25zKHZpZXcsIGNvbmZpZyk7XG5cdFx0XHR9XG5cdFx0fSxcblx0XHR7IGRlY29yYXRpb25zOiAodikgPT4gdi5kZWNvcmF0aW9ucyB9LFxuXHQpO1xuXHRyZXR1cm4gW3ZlcnNpb25GaWVsZCwgaW52YWxpZGF0ZUZpZWxkLCBwbHVnaW5dO1xufVxuIiwgIi8qKlxuICogcmVhZGluZy1kZXB0aCBcdTdFQUZcdTkwM0JcdThGOTFcdTY4MzhcdTVGQzNcdUZGMUFcdTY1NzBcdTYzNkVcdTZBMjFcdTU3OEJcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTMwMDFcdTk1MkVcdTg5RTNcdTY3OTBcdTMwMDFcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMVxuICogXHU4RkMxXHU3OUZCXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU3Njg0XHU1QkY5XHU2QkQ0XHUzMDAyXHU0RTBEXHU0RjlEXHU4RDU2IE9ic2lkaWFuIC8gRE9NXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cblxuZXhwb3J0IHR5cGUgRGVwdGggPSBcImludGVuc2l2ZVwiIHwgXCJza2ltXCI7XG5cbi8qKlxuICogXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiAoXHU2ODA3XHU5ODk4XHU5NTJFIFx1MjE5MiBcdTZERjFcdTVFQTYpXHUzMDAyXHU2ODA3XHU5ODk4XHU5NTJFXHU0RTNBXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHVGRjBDXHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU3QjJDIE4gXHU2QjIxXHU1MUZBXHU3M0IwXHU1RTI2IGAjTmAgXHU1NDBFXHU3RjAwXHUzMDAyXG4gKiBcdTUwM0NcdTdDN0JcdTU3OEJcdTY2MkYgdW5rbm93biBcdTgwMENcdTRFMERcdTY2MkYgRGVwdGhcdUZGMUFcdTU5MTZcdTkwRThcdTYyNEJcdTUxOTlcdTc2ODRcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTU3MjhcdTUxODVcdTVCNThcdTRFMEVcdTUxOTlcdTU2REVcdTRFMkRcdUZGMENcbiAqIFx1NEUwRFx1ODhBQlx1OTc1OVx1OUVEOFx1NEUyMlx1NUYwM1x1RkYwOFx1NEUyMlx1NTkzMVx1N0I0OVx1NEU4RVx1NjNEMlx1NEVGNlx1NjZGRlx1NzUyOFx1NjIzN1x1NTIyMFx1NjU3MFx1NjM2RVx1RkYwOVx1RkYxQlx1OEJGQlx1NTNENi9cdTZFMzJcdTY3RDNcdThGQjlcdTc1NENcdTc1MjggYXNEZXB0aCBcdTY4MjFcdTlBOENcdTMwMDJcbiAqL1xuZXhwb3J0IHR5cGUgRGVwdGhEYXRhID0gUmVjb3JkPHN0cmluZywgUmVjb3JkPHN0cmluZywgdW5rbm93bj4+O1xuXG5leHBvcnQgY29uc3QgREVQVEhfQ1lDTEU6IChEZXB0aCB8IG51bGwpW10gPSBbbnVsbCwgXCJpbnRlbnNpdmVcIiwgXCJza2ltXCJdO1xuXG4vKiogXHU4OUM0XHU4MzAzXHU1MzE2XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHVGRjFBXHU1MzhCXHU3RjI5XHU2MjQwXHU2NzA5XHU4RkRFXHU3RUVEXHU3QTdBXHU3NjdEXHU0RTNBXHU1MzU1XHU0RTJBXHU3QTdBXHU2ODNDXHU1RTc2XHU1M0JCXHU5OTk2XHU1QzNFXHU3QTdBXHU3NjdEXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplV2hpdGVzcGFjZShzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRyZXR1cm4gcy5yZXBsYWNlKC9cXHMrL2csIFwiIFwiKS50cmltKCk7XG59XG5cbi8qKlxuICogSFRNTCBcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDFcdUZGMUFcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgdGV4dENvbnRlbnQgXHU5MUNDIGAmYW1wO2AgXHU2NjJGIGAmYFx1RkYwQ1xuICogXHU4MDBDXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGL21ldGFkYXRhQ2FjaGUgXHU2NjJGXHU2RTkwXHU2NTg3XHU2NzJDXHUyMDE0XHUyMDE0XHU5NTJFXHU3QTdBXHU5NUY0XHU1RkM1XHU5ODdCXHU3RURGXHU0RTAwXHUzMDAyXG4gKiBcdTUzRUFcdTg5ODZcdTc2RDZcdTdCMTRcdThCQjBcdTY4MDdcdTk4OThcdTkxQ0NcdTVCOUVcdTk2NDVcdTUxRkFcdTczQjBcdTc2ODRcdTVFMzhcdTg5QzFcdTU0N0RcdTU0MERcdTVCOUVcdTRGNTNcdTRFMEVcdTY1NzBcdTUwM0NcdTVCOUVcdTRGNTNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGRlY29kZUh0bWxFbnRpdGllcyhzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHQvLyAmYW1wOyBcdTVGQzVcdTk4N0JcdTY3MDBcdTU0MEVcdTg5RTNcdTc4MDFcdUZGMUFcdTU0MjZcdTUyMTkgYCZhbXA7bHQ7YFx1RkYwOFx1NkU5MFx1NjU4N1x1NjcyQ1x1OTFDQ1x1ODg2OFx1NzkzQVx1NUI1N1x1OTc2MiBcIiZsdDtcIlx1RkYwOVxuXHQvLyBcdTRGMUFcdTg4QUJcdThGREVcdTczQUZcdTg5RTNcdTc4MDFcdTYyMTAgXCI8XCJcdTIwMTRcdTIwMTRcdTUzNTVcdTkwNERcdThCRURcdTRFNDlcdTRFMEJcdTVCODNcdTVFOTRcdThCRTVcdTUwNUNcdTU3MjggXCImbHQ7XCJcdTMwMDJcblx0cmV0dXJuIHNcblx0XHQucmVwbGFjZSgvJmx0Oy9nLCBcIjxcIilcblx0XHQucmVwbGFjZSgvJmd0Oy9nLCBcIj5cIilcblx0XHQucmVwbGFjZSgvJnF1b3Q7L2csICdcIicpXG5cdFx0LnJlcGxhY2UoLyYjMzk7fCZhcG9zOy9nLCBcIidcIilcblx0XHQucmVwbGFjZSgvJiMoXFxkKyk7L2csIChfLCBuKSA9PiB7XG5cdFx0XHRjb25zdCBjb2RlID0gcGFyc2VJbnQobiwgMTApO1xuXHRcdFx0cmV0dXJuIGNvZGUgPj0gMCAmJiBjb2RlIDw9IDB4MTBmZmZmID8gU3RyaW5nLmZyb21Db2RlUG9pbnQoY29kZSkgOiBfO1xuXHRcdH0pXG5cdFx0LnJlcGxhY2UoLyZuYnNwOy9nLCBcIiBcIilcblx0XHQucmVwbGFjZSgvJmFtcDsvZywgXCImXCIpO1xufVxuXG4vKipcbiAqIFx1NTI2NVx1NzlCQlx1ODg0Q1x1NTE4NSBNYXJrZG93biBcdTY4MDdcdThCQjBcdUZGMENcdTkwM0NcdThGRDFcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgRE9NIFx1NzY4NCB0ZXh0Q29udGVudFx1MjAxNFx1MjAxNFxuICogXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGL1x1NTIwN1x1NjM2Mlx1NTQ3RFx1NEVFNFx1NjJGRlx1NTIzMFx1NzY4NFx1NjYyRlx1NTM5Rlx1NTlDQlx1NkU5MFx1NzgwMVx1NjU4N1x1NjcyQ1x1RkYwQ1x1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NjJGRlx1NTIzMFx1NzY4NFx1NjYyRlx1NkUzMlx1NjdEM1x1NTQwRVx1NjU4N1x1NjcyQ1x1RkYwQ1xuICogXHU0RTI0XHU4RkI5XHU1RkM1XHU5ODdCXHU2NTM2XHU2NTVCXHU1MjMwXHU1NDBDXHU0RTAwXHU0RTJBXHU5NTJFXHVGRjBDXHU1NDI2XHU1MjE5IGAjIyAqKkEqKmAgXHU4RkQ5XHU3QzdCXHU2ODA3XHU5ODk4XHU4REU4XHU2QTIxXHU1RjBGXHU1MzM5XHU5MTREXHU0RTBEXHU0RTBBXHUzMDAyXG4gKiBcdTUzRUFcdTg5ODZcdTc2RDZcdTVFMzhcdTg5QzFcdTVGM0FcdThDMDMvXHU5NEZFXHU2M0E1L1x1NEVFM1x1NzgwMS9cdTlBRDhcdTRFQUUvXHU1MjIwXHU5NjY0XHU3RUJGXHVGRjFCSFRNTCBcdTY4MDdcdTdCN0VcdTdCNDlcdTY3ODFcdTdBRUZcdThGOTNcdTUxNjVcdTYzMDlcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0cmlwSW5saW5lTWFya2Rvd24oczogc3RyaW5nKTogc3RyaW5nIHtcblx0bGV0IG91dCA9IHM7XG5cdGZvciAobGV0IHBhc3MgPSAwOyBwYXNzIDwgNDsgcGFzcysrKSB7XG5cdFx0Y29uc3QgcHJldiA9IG91dDtcblx0XHRvdXQgPSBvdXRcblx0XHRcdC8vIFx1NTZGRVx1NzI0N1x1NEUwRVx1OTRGRVx1NjNBNVx1RkYxQSFbYWx0XSh1cmwpIFx1MjE5MiBhbHRcdUZGMUJbdGV4dF0odXJsKSBcdTIxOTIgdGV4dFxuXHRcdFx0LnJlcGxhY2UoLyFcXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvXFxbKFteXFxdXSopXFxdXFwoW14pXSpcXCkvZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU1RjE1XHU3NTI4XHU1RjBGXHU5NEZFXHU2M0E1XHVGRjFBW3RleHRdW3JlZl0gXHUyMTkyIHRleHRcblx0XHRcdC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXFtbXlxcXV0qXFxdL2csIFwiJDFcIilcblx0XHRcdC8vIFx1ODg0Q1x1NTE4NVx1NEVFM1x1NzgwMVx1RkYwOFx1NEVGQlx1NjEwRlx1OTU3Rlx1NUVBNlx1NTNDRFx1NUYxNVx1NTNGN1x1NEUzMlx1RkYwOVxuXHRcdFx0LnJlcGxhY2UoL2ArKFteYF0qPylgKy9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTVGM0FcdThDMDNcdUZGMUFcdTY3MDBcdTUxODVcdTVDNDJcdTUxNDhcdTUyNjVcdUZGMENcdTVGQUFcdTczQUZcdTU5MDRcdTc0MDZcdTVENENcdTU5NTdcblx0XHRcdC5yZXBsYWNlKC9cXCpcXCpcXCooW14qXSspXFwqXFwqXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXCpcXCooW14qXSspXFwqXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXCooW14qXSspXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9fX18oW15fXSspX19fL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9fXyhbXl9dKylfXy9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvKD88IVtcXHddKV8oW15fXSspXyg/IVtcXHddKS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTlBRDhcdTRFQUVcdTRFMEVcdTUyMjBcdTk2NjRcdTdFQkZcblx0XHRcdC5yZXBsYWNlKC89PShbXj1dKyk9PS9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvfn4oW15+XSspfn4vZywgXCIkMVwiKTtcblx0XHRpZiAob3V0ID09PSBwcmV2KSBicmVhaztcblx0fVxuXHRyZXR1cm4gb3V0O1xufVxuXG4vKiogXHU4OUM0XHU4MzAzXHU1MzE2ICsgXHU1MjY1XHU4ODRDXHU1MTg1XHU2ODA3XHU4QkIwICsgXHU1QjlFXHU0RjUzXHU4OUUzXHU3ODAxXHU3Njg0XHU1QjhDXHU2NTc0XHU5NTJFXHU3QkExXHU3RUJGXHVGRjFBXHU2MjQwXHU2NzA5XHU1MzM5XHU5MTREL1x1NTE5OVx1NTE2NVx1OERFRlx1NUY4NFx1NTE3MVx1NzUyOFx1OEZEOVx1NEUwMFx1NEUyQVx1NTFGRFx1NjU3MFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZUhlYWRpbmdLZXkoczogc3RyaW5nKTogc3RyaW5nIHtcblx0cmV0dXJuIG5vcm1hbGl6ZVdoaXRlc3BhY2UoZGVjb2RlSHRtbEVudGl0aWVzKHN0cmlwSW5saW5lTWFya2Rvd24ocykpKTtcbn1cblxuLyoqICBudWxsLVx1NTM5Rlx1NTc4Qlx1NUJGOVx1OEM2MVx1RkYxQVx1NkUwNVx1NTM1NVx1OTUyRVx1NTNFRlx1NEVFNVx1NjYyRlx1NEVGQlx1NjEwRlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwOFx1NTQyQiBfX3Byb3RvX19cdUZGMDlcdUZGMENcdTY2NkVcdTkwMUFcdTVCRjlcdThDNjFcdTVCNTdcdTk3NjJcdTkxQ0ZcdTRGMUFcdTg4QUJcdTU0MUVcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbXB0eVJlY29yZDxWPigpOiBSZWNvcmQ8c3RyaW5nLCBWPiB7XG5cdHJldHVybiBPYmplY3QuY3JlYXRlKG51bGwpIGFzIFJlY29yZDxzdHJpbmcsIFY+O1xufVxuXG4vKiogXHU2REYxXHU2MkY3XHU4RDFEIERlcHRoRGF0YSBcdTRFM0EgbnVsbC1cdTUzOUZcdTU3OEJcdTVCQjlcdTU2NjhcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBjbG9uZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBEZXB0aERhdGEge1xuXHRjb25zdCBvdXQ6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIERlcHRoPj4oKTtcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSkpIHtcblx0XHRjb25zdCBjb3B5ID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkgY29weVtrZXldID0gZGVwdGg7XG5cdFx0b3V0W3BhdGhdID0gY29weTtcblx0fVxuXHRyZXR1cm4gb3V0O1xufVxuXG5jb25zdCBPQ0NfU1VGRklYID0gL14oLio/KSg/OiMoXFxkKykpJC87XG5cbi8qKlxuICogXHU2MjhBXHU2RTA1XHU1MzU1XHU5NTJFXHU4OUUzXHU2NzkwXHU0RTNBIHsgdGV4dCwgb2NjdXJyZW5jZSB9XHUzMDAyXG4gKiBrbm93bk5vcm1zXHVGRjFBXHU4QkU1XHU2NTg3XHU0RUY2XHU2MjQwXHU2NzA5XHU2ODA3XHU5ODk4XHVGRjA4XHU4OUM0XHU4MzAzXHU1MzE2XHU1NDBFXHVGRjA5XHU3Njg0XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHUzMDAyXG4gKiBcdTg5QzRcdTUyMTlcdUZGMUFcbiAqICAxLiBcdTk1MkVcdTY1NzRcdTRGNTNcdTgwRkRcdTc2RjRcdTYzQTVcdTUzMzlcdTkxNERcdTY3RDBcdTRFMkFcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTY1RjZcdUZGMENcdTYzMDlcdTVCNTdcdTk3NjJcdTk1MkVcdTU5MDRcdTc0MDZcdUZGMDhvY2N1cnJlbmNlIDFcdUZGMDlcdTIwMTRcdTIwMTRcbiAqICAgICBcdTdCMTRcdThCQjBcdTkxQ0NcdTc3MUZcdTc2ODRcdTVCNThcdTU3MjhcdTMwMEN4eCMyXHUzMDBEXHU4RkQ5XHU2ODM3XHU3Njg0XHU2ODA3XHU5ODk4XHU2NUY2XHU0RjE4XHU1MTQ4XHU1QjU3XHU5NzYyXHU1MzM5XHU5MTREXHVGRjFCXG4gKiAgMi4gXHU1NDI2XHU1MjE5XHU4MkU1XHU5NTJFXHU0RUU1IGAjPFx1NjU3MFx1NUI1Nz5gIFx1N0VEM1x1NUMzRVx1RkYwQ1x1NTI2NVx1NjM4OVx1NTQwRVx1N0YwMFx1RkYwQ1x1NjU3MFx1NUI1N1x1NTM3M1x1N0IyQ1x1NTFFMFx1NkIyMVx1NTFGQVx1NzNCMFx1RkYxQlxuICogIDMuIFx1NTQyNlx1NTIxOVx1NjMwOVx1ODhGOFx1NjU4N1x1NjcyQ1x1NTkwNFx1NzQwNlx1RkYwQ29jY3VycmVuY2UgMVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVzb2x2ZUVudHJ5S2V5KFxuXHRrZXk6IHN0cmluZyxcblx0a25vd25Ob3JtczogUmVhZG9ubHlTZXQ8c3RyaW5nPixcbik6IHsgdGV4dDogc3RyaW5nOyBvY2N1cnJlbmNlOiBudW1iZXIgfSB7XG5cdGNvbnN0IG5vcm0gPSBub3JtYWxpemVXaGl0ZXNwYWNlKGtleSk7XG5cdGNvbnN0IG0gPSBPQ0NfU1VGRklYLmV4ZWMobm9ybSk7XG5cdGlmIChtKSB7XG5cdFx0Y29uc3QgYmFzZSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UobVsxXSk7XG5cdFx0Y29uc3QgbiA9IHBhcnNlSW50KG1bMl0sIDEwKTtcblx0XHQvLyBcdTZEODhcdTZCNjdcdTg5QzRcdTUyMTlcdUZGMDhyZXZpZXdlciBCbG9ja2VyXHVGRjFBXHU5NzU5XHU5RUQ4XHU5NTE5XHU3RUQxXHU0RTBEXHU1M0VGXHU2M0E1XHU1M0Q3XHVGRjA5XHVGRjFBXG5cdFx0Ly8gXHU1NDBFXHU3RjAwXHU1N0ZBXHU2NTcwXHU1NzI4XHU2NTg3XHU0RUY2XHU0RTJEXHU1QjU4XHU1NzI4XHU2NUY2XHVGRjBDYHgjTmAgXHU2QzM4XHU4RkRDXHU2MzA5XHUzMDBDeCBcdTc2ODRcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTMwMERcdTg5RTNcdTY3OTBcdTIwMTRcdTIwMTRcblx0XHQvLyBcdTUzNzNcdTRGN0ZcdTY1ODdcdTRFRjZcdTkxQ0NcdTYwNzBcdTU5N0RcdTY3MDlcdTY4MDdcdTk4OThcdTVCNTdcdTk3NjJcdTUzRUIgeCNOXHUzMDAyXHU4RkQ5XHU0RkREXHU4QkMxXHU4RkMxXHU3OUZCL1x1NTQ3RFx1NEVFNFx1NTE5OVx1NTE2NVx1NzY4NFx1OTUyRVxuXHRcdC8vIFx1NkMzOFx1NEUwRFx1N0VEMVx1OTUxOVx1NUJGOVx1OEM2MVx1RkYxQlx1NEVFM1x1NEVGN1x1NjYyRlx1MzAwQ1x1NUI1N1x1OTc2MiB4I04gXHU2ODA3XHU5ODk4XHU0RTBFXHU5MUNEXHU1OTBEIHggXHU1MTcxXHU1QjU4XHUzMDBEXHU2NUY2XHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XG5cdFx0Ly8gXHU2NUUwXHU2Q0Q1XHU3NTI4XHU5NTJFXHU4ODY4XHU3OTNBXHVGRjA4XHU4RkMxXHU3OUZCXHU1QzQyXHU2OEMwXHU2RDRCXHU1RTc2XHU4QjY2XHU1NDRBXHVGRjBDXHU3NTI4XHU2MjM3XHU5NzAwXHU2NTM5XHU2ODA3XHU5ODk4XHU5MDdGXHU1RjAwXHVGRjA5XHUzMDAyXG5cdFx0aWYgKGJhc2UubGVuZ3RoID4gMCAmJiBuID49IDIgJiYga25vd25Ob3Jtcy5oYXMoYmFzZSkpIHtcblx0XHRcdHJldHVybiB7IHRleHQ6IGJhc2UsIG9jY3VycmVuY2U6IG4gfTtcblx0XHR9XG5cdH1cblx0aWYgKGtub3duTm9ybXMuaGFzKG5vcm0pKSB7XG5cdFx0cmV0dXJuIHsgdGV4dDogbm9ybSwgb2NjdXJyZW5jZTogMSB9O1xuXHR9XG5cdHJldHVybiB7IHRleHQ6IG5vcm0sIG9jY3VycmVuY2U6IDEgfTtcbn1cblxuLyoqIFx1NzUxRlx1NjIxMFx1NUI1OFx1NTBBOFx1OTUyRVx1RkYxQVx1N0IyQyAxIFx1NkIyMVx1NTFGQVx1NzNCMFx1NEUwRFx1NUUyNlx1NTQwRVx1N0YwMFx1RkYwQ1x1N0IyQyBOIFx1NkIyMVx1RkYwOE5cdTIyNjUyXHVGRjA5XHU1RTI2IGAjTmBcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBlbnRyeUtleUZvcih0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IHN0cmluZyB7XG5cdGNvbnN0IG5vcm0gPSBub3JtYWxpemVXaGl0ZXNwYWNlKHRleHQpO1xuXHRyZXR1cm4gb2NjdXJyZW5jZSA+PSAyID8gYCR7bm9ybX0jJHtvY2N1cnJlbmNlfWAgOiBub3JtO1xufVxuXG4vKiogXHU2REYxXHU1RUE2XHU1MDNDXHU1NDA4XHU2Q0Q1XHU2NUY2XHU4RkQ0XHU1NkRFXHU1QjgzXHVGRjBDXHU1NDI2XHU1MjE5IG51bGxcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBhc0RlcHRoKHY6IHVua25vd24pOiBEZXB0aCB8IG51bGwge1xuXHRyZXR1cm4gdiA9PT0gXCJpbnRlbnNpdmVcIiB8fCB2ID09PSBcInNraW1cIiA/IHYgOiBudWxsO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBhcnNlZERlcHRoRmlsZSB7XG5cdC8qKiBcdTg5RTNcdTY3OTBcdTUxRkFcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMUJcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTYzMDkgaW50ZW5zaXZlIFx1NTM2MFx1NEY0RFx1NEZERFx1NzU1OVx1RkYwOFx1OTUyRVx1NEUwRFx1NEUyMlx1RkYwOVx1RkYwQ1x1NkUzMlx1NjdEM1x1NUM0Mlx1NUZGRFx1NzU2NVx1MzAwMiAqL1xuXHRkYXRhOiBEZXB0aERhdGE7XG5cdC8qKiBKU09OIFx1OEJFRFx1NkNENVx1OTUxOVx1OEJFRlx1NjIxNlx1NjgzOVx1N0VEM1x1Njc4NFx1OTUxOVx1OEJFRlx1NEZFMVx1NjA2Rlx1RkYxQm51bGwgXHU4ODY4XHU3OTNBXHU4OUUzXHU2NzkwXHU2MjEwXHU1MjlGXHUzMDAyICovXG5cdGVycm9yOiBzdHJpbmcgfCBudWxsO1xuXHQvKiogXHU2REYxXHU1RUE2XHU1MDNDXHU5NzVFXHU2Q0Q1XHU3Njg0XHU2NzYxXHU3NkVFXHU2RTA1XHU1MzU1XHVGRjA4cGF0aCA6OiBrZXlcdUZGMDlcdUZGMENcdThCQkVcdTdGNkVcdTk4NzVcdTc1MjhcdTRFOEVcdTYzRDBcdTc5M0FcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTMwMDIgKi9cblx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW107XG59XG5cbi8qKiBcdTVCQkRcdTVCQjlcdTg5RTNcdTY3OTAgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXHU0RUZCXHU0RjU1XHU1RjAyXHU1RTM4XHU5MEZEXHU4NDNEXHU1MTY1IGVycm9yXHVGRjBDXHU3RUREXHU0RTBEXHU2MjlCXHU1MUZBXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gcGFyc2VEZXB0aEZpbGUocmF3OiBzdHJpbmcpOiBQYXJzZWREZXB0aEZpbGUge1xuXHRsZXQgcGFyc2VkOiB1bmtub3duO1xuXHR0cnkge1xuXHRcdHBhcnNlZCA9IEpTT04ucGFyc2UocmF3KTtcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJldHVybiB7IGRhdGE6IHt9LCBlcnJvcjogYEpTT04gXHU4QkVEXHU2Q0Q1XHU5NTE5XHU4QkVGXHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSB9O1xuXHR9XG5cdGlmICh0eXBlb2YgcGFyc2VkICE9PSBcIm9iamVjdFwiIHx8IHBhcnNlZCA9PT0gbnVsbCB8fCBBcnJheS5pc0FycmF5KHBhcnNlZCkpIHtcblx0XHRyZXR1cm4geyBkYXRhOiB7fSwgZXJyb3I6IFwiXHU2ODM5XHU4MjgyXHU3MEI5XHU1RkM1XHU5ODdCXHU2NjJGXHU1QkY5XHU4QzYxXHVGRjFBXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiBcdTY4MDdcdTk4OThcdTZFMDVcdTUzNTVcIiwgaW52YWxpZERlcHRoS2V5czogW10gfTtcblx0fVxuXHRjb25zdCBkYXRhOiBEZXB0aERhdGEgPSBlbXB0eVJlY29yZDxSZWNvcmQ8c3RyaW5nLCBEZXB0aD4+KCk7XG5cdGNvbnN0IGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKHBhcnNlZCBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRpZiAodHlwZW9mIGVudHJpZXMgIT09IFwib2JqZWN0XCIgfHwgZW50cmllcyA9PT0gbnVsbCB8fCBBcnJheS5pc0FycmF5KGVudHJpZXMpKSB7XG5cdFx0XHRyZXR1cm4ge1xuXHRcdFx0XHRkYXRhOiB7fSxcblx0XHRcdFx0ZXJyb3I6IGBcdTMwMEMke3BhdGh9XHUzMDBEXHU3Njg0XHU1MDNDXHU1RkM1XHU5ODdCXHU2NjJGXHU1QkY5XHU4QzYxXHVGRjFBXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDIFx1MjE5MiBpbnRlbnNpdmUvc2tpbWAsXG5cdFx0XHRcdGludmFsaWREZXB0aEtleXM6IFtdLFxuXHRcdFx0fTtcblx0XHR9XG5cdFx0Ly8gbnVsbCBcdTUzOUZcdTU3OEJcdTVCQjlcdTU2NjhcdUZGMUFcdTk1MkVcdTUzRUZcdTRFRTVcdTY2MkZcdTRFRkJcdTYxMEZcdTc1MjhcdTYyMzdcdTY1ODdcdTY3MkNcdUZGMDhcdTU0MkIgX19wcm90b19fXHVGRjA5XHVGRjBDXG5cdFx0Ly8gXHU2NjZFXHU5MDFBXHU1QkY5XHU4QzYxXHU1QjU3XHU5NzYyXHU5MUNGXHU4RDRCXHU1MDNDXHU0RjFBXHU4OEFCXHU1MzlGXHU1NzhCXHU5NEZFXHU1NDFFXHU2Mzg5XHUzMDAyXG5cdFx0Y29uc3QgY2xlYW5FbnRyaWVzID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRjb25zdCBzZWVuTm9ybXMgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuXHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG5cdFx0XHRjb25zdCBkZXB0aCA9IChlbnRyaWVzIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVtrZXldO1xuXHRcdFx0Ly8gXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHU1MzlGXHU2ODM3XHU0RkREXHU3NTU5XHVGRjFBXHU2RTMyXHU2N0QzXHU1QzQyXHU1RkZEXHU3NTY1XHU1QjgzXHVGRjA4YXNEZXB0aCBcdTRFM0EgbnVsbFx1RkYwOVx1RkYwQ1xuXHRcdFx0Ly8gXHU0RjQ2XHU5NTJFXHU0RTBFXHU1MzlGXHU1MDNDXHU0RTBEXHU0RTIyXHVGRjBDXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHU2MkZDXHU1MTk5XHU1NDBFXHU1MjEyXHU1MjA2XHU4MUVBXHU1MkE4XHU2MDYyXHU1OTBEXHUzMDAyXG5cdFx0XHRjbGVhbkVudHJpZXNba2V5XSA9IGRlcHRoO1xuXHRcdFx0aWYgKCFhc0RlcHRoKGRlcHRoKSkgaW52YWxpZERlcHRoS2V5cy5wdXNoKGAke3BhdGh9IDo6ICR7a2V5fWApO1xuXHRcdFx0Ly8gXHU4OUM0XHU4MzAzXHU1MzE2XHU1MUIyXHU3QTgxXHU2OEMwXHU2RDRCXHVGRjFBYSBcdTRFMEUgYVx1MjQyM1x1MjQyMyBcdTk1MkVcdTVFOEZcdTRFMERcdTU0MENcdTRGNDZcdTY3RTVcdTU0MENcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdUZGMENcblx0XHRcdC8vIFx1NzUxRlx1NjU0OFx1NzY4NFx1NjYyRlx1NTQwRVx1ODAwNVx1NEUxNFx1NjM5Mlx1NUU4Rlx1NUU4Rlx1NTIxN1x1NTMxNlx1NEYxQVx1NjNBOVx1NzZENlx1NzBFRFx1NjZGNFx1NjVCMFx1MjAxNFx1MjAxNFx1NUZDNVx1OTg3Qlx1NjNEMFx1NzkzQVx1NEZFRVx1NTkwRFx1MzAwMlxuXHRcdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uoa2V5KTtcblx0XHRcdGNvbnN0IHByaW9yID0gc2Vlbk5vcm1zLmdldChub3JtKTtcblx0XHRcdGlmIChwcmlvciAhPT0gdW5kZWZpbmVkICYmIHByaW9yICE9PSBrZXkpIHtcblx0XHRcdFx0aW52YWxpZERlcHRoS2V5cy5wdXNoKGAke3BhdGh9IDo6ICR7a2V5fVx1RkYwOFx1NEUwRVx1MzAwQyR7cHJpb3J9XHUzMDBEXHU4OUM0XHU4MzAzXHU1MzE2XHU1MUIyXHU3QTgxXHVGRjBDXHU1NDBFXHU4MDA1XHU3NTFGXHU2NTQ4XHVGRjA5YCk7XG5cdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRzZWVuTm9ybXMuc2V0KG5vcm0sIGtleSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGRhdGFbcGF0aF0gPSBjbGVhbkVudHJpZXM7XG5cdH1cblx0cmV0dXJuIHsgZGF0YSwgZXJyb3I6IG51bGwsIGludmFsaWREZXB0aEtleXMgfTtcbn1cblxuLyoqIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NEUzQVx1N0EzM1x1NUI5QVx1NjgzQ1x1NUYwRlx1RkYxQVx1OTUyRVx1NjM5Mlx1NUU4Rlx1MzAwMVx1NEUyNFx1N0E3QVx1NjgzQ1x1N0YyOVx1OEZEQlx1MzAwMVx1NjcyQlx1NUMzRVx1NjM2Mlx1ODg0Q1x1RkYwQ1x1NTFDRlx1NUMxMVx1NTQwQ1x1NkI2NVx1NTFCMlx1N0E4MVx1NTY2QVx1OTdGM1x1MzAwMiAqL1xuLyoqIFx1NUI1N1x1N0IyNlx1NEUzMlx1NUI1N1x1NTE3OFx1NUU4Rlx1NkJENFx1OEY4M1x1NTY2OFx1RkYxQVx1NUU4Rlx1NTIxN1x1NTMxNlx1NjM5Mlx1NUU4Rlx1NTNFQVx1NTkwNFx1NzQwNlx1NUI1N1x1N0IyNlx1NEUzMlx1OTUyRVx1RkYwQ1x1NUI1N1x1NTE3OFx1NUU4Rlx1NTM3M1x1OTg4NFx1NjcxRlx1OTg3QVx1NUU4Rlx1MzAwMiAqL1xuZnVuY3Rpb24gY29tcGFyZVN0cmluZ3MoYTogc3RyaW5nLCBiOiBzdHJpbmcpOiBudW1iZXIge1xuXHRpZiAoYSA8IGIpIHJldHVybiAtMTtcblx0aWYgKGEgPiBiKSByZXR1cm4gMTtcblx0cmV0dXJuIDA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBzZXJpYWxpemVEZXB0aERhdGEoZGF0YTogRGVwdGhEYXRhKTogc3RyaW5nIHtcblx0Ly8gbnVsbCBcdTUzOUZcdTU3OEJcdTVCQjlcdTU2NjhcdUZGMUFfX3Byb3RvX18gXHU0RjVDXHU0RTNBXHU4REVGXHU1Rjg0XHU5NTJFL1x1NjgwN1x1OTg5OFx1OTUyRVx1NjVGNlx1NjY2RVx1OTAxQVx1NUJGOVx1OEM2MVx1NEYxQVx1NTQxRVx1OTUyRVx1MzAwMlxuXHRjb25zdCBzb3J0ZWQ6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIHVua25vd24+PigpO1xuXHRmb3IgKGNvbnN0IHBhdGggb2YgT2JqZWN0LmtleXMoZGF0YSkuc29ydChjb21wYXJlU3RyaW5ncykpIHtcblx0XHRjb25zdCBlbnRyaWVzID0gZGF0YVtwYXRoXTtcblx0XHRjb25zdCBzb3J0ZWRFbnRyaWVzID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhlbnRyaWVzKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdFx0c29ydGVkRW50cmllc1trZXldID0gZW50cmllc1trZXldO1xuXHRcdH1cblx0XHRzb3J0ZWRbcGF0aF0gPSBzb3J0ZWRFbnRyaWVzO1xuXHR9XG5cdHJldHVybiBKU09OLnN0cmluZ2lmeShzb3J0ZWQsIG51bGwsIDIpICsgXCJcXG5cIjtcbn1cblxuLyoqXG4gKiBcdTU3MjggYmFzZSBcdTRFMEFcdTUzOUZcdTU3MzBcdTVFOTRcdTc1MjggZWRpdHNcdUZGMUFcbiAqICAtIGRlcHRoIFx1NEUzQSBudWxsIFx1NjVGNlx1NTIyMFx1OTY2NFx1OEJFNVx1OTUyRVx1RkYwQ1x1N0E3QVx1NjU4N1x1NEVGNlx1NzY4NFx1Njc2MVx1NzZFRVx1ODg2OFx1NEUwMFx1NUU3Nlx1NTIyMFx1OTY2NFx1RkYxQlxuICogIC0gZGVwdGggXHU5NzVFXHU3QTdBXHU2NUY2XHU1MTk5XHU1MTY1XHVGRjA4XHU4OTg2XHU3NkQ2XHU2NUU3XHU1MDNDXHVGRjA5XHUzMDAyXG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL1x1NTQwQ1x1NkI2NVx1RkYwOVx1NTE5OVx1NTE2NVx1NzY4NFx1MzAwMVx1NEUwRFx1NTcyOCBlZGl0cyBcdTkxQ0NcdTc2ODRcdTY3NjFcdTc2RUVcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFwcGx5RWRpdHMoXG5cdGJhc2U6IERlcHRoRGF0YSxcblx0ZWRpdHM6IFJlYWRvbmx5QXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+LFxuKTogdm9pZCB7XG5cdC8vIFx1NEUyNFx1OTYzNlx1NkJCNVx1NUU5NFx1NzUyOFx1RkYxQVx1NTE0OFx1NTE2OFx1OTBFOFx1NTIyMFx1OTY2NFx1MzAwMVx1NTE4RFx1NTE2OFx1OTBFOFx1NTE5OVx1NTE2NVx1MzAwMlxuXHQvLyBcdTRFQTRcdTY2RkZcdTYyNjdcdTg4NENcdTRGMUFcdTU3MjhcdTkxQ0RcdTY2MjBcdTVDMDRcdTk0RkVcdUZGMDh4IzJcdTIxOTJ4IzNcdTMwMDF4IzNcdTIxOTJ4IzRcdUZGMDlcdTkxQ0NcdTYyOEFcdTUyMUFcdTUxOTlcdTUxNjVcdTc2ODRcdTUwM0NcdTUzQzhcdTUyMjBcdTYzODlcdTMwMDJcblx0Zm9yIChjb25zdCBlZGl0IG9mIGVkaXRzKSB7XG5cdFx0aWYgKGVkaXQuZGVwdGggIT09IG51bGwpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGVudHJpZXMgPSBiYXNlW2VkaXQucGF0aF07XG5cdFx0aWYgKCFlbnRyaWVzKSBjb250aW51ZTtcblx0XHRkZWxldGUgZW50cmllc1tlZGl0LmtleV07XG5cdFx0aWYgKE9iamVjdC5rZXlzKGVudHJpZXMpLmxlbmd0aCA9PT0gMCkgZGVsZXRlIGJhc2VbZWRpdC5wYXRoXTtcblx0fVxuXHRmb3IgKGNvbnN0IGVkaXQgb2YgZWRpdHMpIHtcblx0XHRpZiAoZWRpdC5kZXB0aCA9PT0gbnVsbCkgY29udGludWU7XG5cdFx0aWYgKCFiYXNlW2VkaXQucGF0aF0pIGJhc2VbZWRpdC5wYXRoXSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0YmFzZVtlZGl0LnBhdGhdW2VkaXQua2V5XSA9IGVkaXQuZGVwdGg7XG5cdH1cbn1cblxuLyoqXG4gKiBcdThERUZcdTVGODRcdTkxQ0RcdTU0N0RcdTU0MERcdUZGMDhcdTY1ODdcdTRFRjZcdTYyMTZcdTY1ODdcdTRFRjZcdTU5MzlcdUZGMDlcdUZGMUFcdThGRDRcdTU2REVcdTkxQ0RcdTY2MjBcdTVDMDRcdTU0MEVcdTc2ODRcdTY1QjBcdTVCRjlcdThDNjFcdTMwMDJcbiAqICAtIFx1N0NCRVx1Nzg2RVx1NTQ3RFx1NEUyRCBvbGRQYXRoIFx1NzY4NFx1OTUyRVx1NjUzOVx1NEUzQSBuZXdQYXRoXHVGRjFCXG4gKiAgLSBvbGRQYXRoIFx1NjYyRlx1NjU4N1x1NEVGNlx1NTkzOVx1NjVGNlx1RkYwOFx1OTUyRVx1NEVFNSBgb2xkUGF0aC9gIFx1NUYwMFx1NTkzNFx1RkYwOVx1RkYwQ1x1NjU3NFx1NjhGNVx1NUI1MFx1NjgxMVx1NUU3M1x1NzlGQlx1MzAwMlxuICogXHU3NkVFXHU2ODA3XHU5NTJFXHU1MUIyXHU3QTgxXHU2NUY2KipcdTU0MDhcdTVFNzZcdTgwMENcdTRFMERcdTY2MkZcdTg5ODZcdTc2RDYqKlx1RkYxQVx1NEUwRFx1NTJBOFx1NzY4NFx1Njc2MVx1NzZFRVx1NEUwRVx1NzlGQlx1NTE2NVx1NzY4NFx1Njc2MVx1NzZFRVx1OTBGRFx1NEZERFx1NzU1OVx1RkYwQ1xuICogXHU1NDBDXHU0RTAwXHU2ODA3XHU5ODk4XHU5NTJFXHU1MUIyXHU3QTgxXHU2NUY2XHU3OUZCXHU1MTY1XHU3Njg0XHVGRjA4XHU2NTg3XHU0RUY2XHU2NzAwXHU2NUIwXHU1RjUyXHU1QzVFXHVGRjA5XHU0RjE4XHU1MTQ4XHUzMDAyXHU0RTI0XHU5MDREXHU2MjZCXHU2M0NGXHU0RkREXHU4QkMxXHU0RTBFXHU4RjkzXHU1MTY1XHU5NTJFXHU1RThGXHU2NUUwXHU1MTczXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZW1hcFBhdGgoZGF0YTogRGVwdGhEYXRhLCBvbGRQYXRoOiBzdHJpbmcsIG5ld1BhdGg6IHN0cmluZyk6IERlcHRoRGF0YSB7XG5cdGNvbnN0IHByZWZpeCA9IGAke29sZFBhdGh9L2A7XG5cdGNvbnN0IGlzTW92ZWQgPSAocGF0aDogc3RyaW5nKTogYm9vbGVhbiA9PiBwYXRoID09PSBvbGRQYXRoIHx8IHBhdGguc3RhcnRzV2l0aChwcmVmaXgpO1xuXHRpZiAoIU9iamVjdC5rZXlzKGRhdGEpLnNvbWUoaXNNb3ZlZCkpIHJldHVybiBkYXRhO1xuXG5cdGNvbnN0IG1vdmVkVGFyZ2V0cyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyhkYXRhKSkge1xuXHRcdGlmIChwYXRoID09PSBvbGRQYXRoKSBtb3ZlZFRhcmdldHMuc2V0KHBhdGgsIG5ld1BhdGgpO1xuXHRcdGVsc2UgaWYgKHBhdGguc3RhcnRzV2l0aChwcmVmaXgpKSBtb3ZlZFRhcmdldHMuc2V0KHBhdGgsIG5ld1BhdGggKyBwYXRoLnNsaWNlKG9sZFBhdGgubGVuZ3RoKSk7XG5cdH1cblxuXHRjb25zdCBvdXQ6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIHVua25vd24+PigpO1xuXHQvLyBcdTdCMkNcdTRFMDBcdTkwNERcdUZGMUFcdTY3MkFcdTc5RkJcdTUyQThcdTc2ODRcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSkpIHtcblx0XHRpZiAoIW1vdmVkVGFyZ2V0cy5oYXMocGF0aCkpIG91dFtwYXRoXSA9IGVudHJpZXM7XG5cdH1cblx0Ly8gXHU3QjJDXHU0RThDXHU5MDREXHVGRjFBXHU3OUZCXHU1MTY1XHU3Njg0XHU1NDA4XHU1RTc2XHU1MjMwXHU3NkVFXHU2ODA3XHVGRjBDXHU1NDBDXHU5NTJFXHU4OTg2XHU3NkQ2XHVGRjA4XHU2NTg3XHU0RUY2XHU2NzAwXHU2NUIwXHU1RjUyXHU1QzVFXHU0RjE4XHU1MTQ4XHVGRjA5XHVGRjBDXHU0RjQ2XHU3RUREXHU0RTBEXHU0RTIyXHU0RTBEXHU1MkE4XHU3Njg0XHU5NTJFXHUzMDAyXG5cdGZvciAoY29uc3QgW3BhdGgsIHRhcmdldF0gb2YgbW92ZWRUYXJnZXRzKSB7XG5cdFx0aWYgKCFvdXRbdGFyZ2V0XSkgb3V0W3RhcmdldF0gPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGFbcGF0aF0pKSB7XG5cdFx0XHRvdXRbdGFyZ2V0XVtrZXldID0gZGVwdGg7XG5cdFx0fVxuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2Nhbk1hdGNoIHtcblx0cGF0aDogc3RyaW5nO1xuXHRrZXk6IHN0cmluZztcblx0ZGVwdGg6IERlcHRoO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkRpZmYge1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1Rjk3XHU1MjMwXHVGRjA4XHU2ODA3XHU5ODk4XHU1RTI2XHU2ODA3XHU3QjdFXHVGRjA5XHU3Njg0XHU2MDNCXHU2NTcwXHUzMDAyICovXG5cdHNjYW5uZWQ6IG51bWJlcjtcblx0c2Nhbm5lZEludGVuc2l2ZTogbnVtYmVyO1xuXHRzY2FubmVkU2tpbTogbnVtYmVyO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU3Njg0XHU2NzYxXHU3NkVFXHU1NzI4XHU3M0IwXHU2NzA5IEpTT04gXHU0RTJEXHU1NzQ3XHU1REYyXHU1MzA1XHU1NDJCXHU0RTE0XHU2REYxXHU1RUE2XHU0RTAwXHU4MUY0XHVGRjA4XHU0RTBEXHU2MzkyXHU2NUE1IEpTT04gXHU2NzA5XHU5ODlEXHU1OTE2XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyICovXG5cdG1hdGNoZXNFeGlzdGluZzogYm9vbGVhbjtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NTIzMFx1NEY0NiBKU09OIFx1N0YzQVx1NTkzMVx1NjIxNlx1NkRGMVx1NUVBNlx1NEUwRFx1NEUwMFx1ODFGNFx1NzY4NFx1Njc2MVx1NzZFRVx1MzAwMiAqL1xuXHRtaXNzaW5nT3JNaXNtYXRjaGVkOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IHNjYW5uZWQ6IERlcHRoOyBleGlzdGluZzogRGVwdGggfCBudWxsIH0+O1xuXHQvKiogSlNPTiBcdTkxQ0NcdTY3MDlcdTRGNDZcdTYyNkJcdTYzQ0ZcdTZDQTFcdTg5ODZcdTc2RDZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhcdTUzRUZcdTgwRkRcdTY2MkZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTYyMTZcdTYyNEJcdTUxOTlcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0ZXh0cmFJbkpzb246IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgZXhpc3Rpbmc6IHVua25vd24gfT47XG5cdC8qKiBKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NzY4NFx1OTUxOVx1OEJFRlx1NEZFMVx1NjA2Rlx1RkYwOFx1NkI2NFx1NjVGNlx1NzNCMFx1NjcwOVx1NTE4NVx1NUJCOVx1ODlDNlx1NEUzQVx1N0E3QVx1RkYwOVx1MzAwMiAqL1xuXHRwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsO1xufVxuXG4vKiogXHU1QkY5XHU2QkQ0XHU4RkMxXHU3OUZCXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU0RTBFXHU3M0IwXHU2NzA5IEpTT04gXHU1MTg1XHU1QkI5XHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gZGlmZlNjYW5BZ2FpbnN0RGF0YShcblx0c2NhbjogU2Nhbk1hdGNoW10sXG5cdGN1cnJlbnRSYXc6IHN0cmluZyB8IG51bGwsXG4pOiBNaWdyYXRpb25EaWZmIHtcblx0bGV0IGN1cnJlbnQ6IERlcHRoRGF0YSA9IHt9O1xuXHRsZXQgcGFyc2VFcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdGlmIChjdXJyZW50UmF3ICE9PSBudWxsKSB7XG5cdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUoY3VycmVudFJhdyk7XG5cdFx0Y3VycmVudCA9IHBhcnNlZC5kYXRhO1xuXHRcdHBhcnNlRXJyb3IgPSBwYXJzZWQuZXJyb3I7XG5cdH1cblx0Ly8gSlNPTiBcdTVFOEZcdTUyMTdcdTUzMTZcdTYyRkNcdTk1MkVcdUZGMUFcdThERUZcdTVGODRcdTRFMEVcdTY4MDdcdTk4OThcdTkwRkRcdTU0MkJcdTc1MjhcdTYyMzdcdTY1ODdcdTY3MkNcdUZGMENcdTdBN0FcdTY4M0NcdTYyRkNcdTYzQTVcdTRGMUFcdTRFQTdcdTc1MUZcdThERThcdTk1MkVcdTZCNjdcdTRFNDlcdTMwMDJcblx0Y29uc3QgcGFpcktleSA9IChwYXRoOiBzdHJpbmcsIGtleTogc3RyaW5nKTogc3RyaW5nID0+IEpTT04uc3RyaW5naWZ5KFtwYXRoLCBrZXldKTtcblx0Y29uc3Qgc2Nhbm5lZEtleXMgPSBuZXcgTWFwPHN0cmluZywgRGVwdGg+KCk7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSBzY2FubmVkS2V5cy5zZXQocGFpcktleShtLnBhdGgsIG0ua2V5KSwgbS5kZXB0aCk7XG5cblx0Y29uc3QgbWlzc2luZ09yTWlzbWF0Y2hlZDogTWlncmF0aW9uRGlmZltcIm1pc3NpbmdPck1pc21hdGNoZWRcIl0gPSBbXTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHtcblx0XHRjb25zdCBleGlzdGluZyA9IGN1cnJlbnRbbS5wYXRoXT8uW20ua2V5XTtcblx0XHRjb25zdCBleCA9IGV4aXN0aW5nICE9PSB1bmRlZmluZWQgPyBhc0RlcHRoKGV4aXN0aW5nKSA6IG51bGw7XG5cdFx0aWYgKGV4ICE9PSBtLmRlcHRoKSB7XG5cdFx0XHRtaXNzaW5nT3JNaXNtYXRjaGVkLnB1c2goeyBwYXRoOiBtLnBhdGgsIGtleTogbS5rZXksIHNjYW5uZWQ6IG0uZGVwdGgsIGV4aXN0aW5nOiBleCB9KTtcblx0XHR9XG5cdH1cblx0Y29uc3QgZXh0cmFJbkpzb246IE1pZ3JhdGlvbkRpZmZbXCJleHRyYUluSnNvblwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhjdXJyZW50KSkge1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0XHRpZiAoIXNjYW5uZWRLZXlzLmhhcyhwYWlyS2V5KHBhdGgsIGtleSkpKSB7XG5cdFx0XHRcdGV4dHJhSW5Kc29uLnB1c2goeyBwYXRoLCBrZXksIGV4aXN0aW5nOiBkZXB0aCB9KTtcblx0XHRcdH1cblx0XHR9XG5cdH1cblx0bGV0IHNjYW5uZWRJbnRlbnNpdmUgPSAwO1xuXHRsZXQgc2Nhbm5lZFNraW0gPSAwO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGlmIChtLmRlcHRoID09PSBcImludGVuc2l2ZVwiKSBzY2FubmVkSW50ZW5zaXZlKys7XG5cdFx0ZWxzZSBzY2FubmVkU2tpbSsrO1xuXHR9XG5cdHJldHVybiB7XG5cdFx0c2Nhbm5lZDogc2Nhbi5sZW5ndGgsXG5cdFx0c2Nhbm5lZEludGVuc2l2ZSxcblx0XHRzY2FubmVkU2tpbSxcblx0XHRtYXRjaGVzRXhpc3Rpbmc6IG1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID09PSAwLFxuXHRcdG1pc3NpbmdPck1pc21hdGNoZWQsXG5cdFx0ZXh0cmFJbkpzb24sXG5cdFx0cGFyc2VFcnJvcixcblx0fTtcbn1cbiIsICIvKipcbiAqIE1hcmtkb3duIFx1NjgwN1x1OTg5OFx1NjI2Qlx1NjNDRlx1RkYxQUFUWCBcdTY4MDdcdTk4OThcdThCQzZcdTUyMkJcdUZGMDhcdThERjNcdThGQzcgZnJvbnRtYXR0ZXIgXHU0RTBFXHU0RUUzXHU3ODAxXHU1NkY0XHU2ODBGXHVGRjA5XHUzMDAxXG4gKiBcdTk1RURcdTU0MDggIyBcdTVFOEZcdTUyMTdcdTUyNjVcdTc5QkJcdTMwMDFcdTUxRkFcdTczQjBcdTZCMjFcdTVFOEZcdTdGMTZcdTUzRjdcdTMwMDFcdTg4NENcdTVDM0UgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NjNEMFx1NTNENlx1MzAwMlx1N0VBRlx1OTAzQlx1OEY5MVx1RkYwQ1x1NTNFRlx1NTM1NVx1NkQ0Qlx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IERlcHRoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgZW50cnlLZXlGb3IsIG5vcm1hbGl6ZUhlYWRpbmdLZXksIHJlc29sdmVFbnRyeUtleSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGludGVyZmFjZSBTY2FubmVkSGVhZGluZyB7XG5cdC8qKiAwLWJhc2VkIFx1ODg0Q1x1NTNGN1x1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdC8qKiBcdTUzQkJcdTYzODkgIyBcdTUzRjdcdTRFMEVcdTk1RURcdTU0MDhcdTVFOEZcdTUyMTdcdTU0MEVcdTc2ODRcdTY4MDdcdTk4OThcdTUzOUZcdTY1ODdcdUZGMDhcdTVERjIgdHJpbVx1RkYwOVx1MzAwMiAqL1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0LyoqIFx1NTQwQ1x1NEUwMFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1NTcyOFx1NjU4N1x1NEVGNlx1NTE4NVx1N0IyQ1x1NTFFMFx1NkIyMVx1NTFGQVx1NzNCMFx1RkYwODEgXHU4RDc3XHVGRjA5XHVGRjBDXHU2MzA5XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU3RjE2XHU1M0Y3XHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG5jb25zdCBBVFggPSAvXiB7MCwzfSgjezEsNn0pWyBcXHRdKyguKj8pWyBcXHRdKiQvO1xuLy8gXHU1NkY0XHU2ODBGXHU4QkM2XHU1MjJCXHU2NzA5XHU2MTBGXHU2NTNFXHU1QkJEXHU1MjMwIDcgXHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHVGRjFBQ29tbW9uTWFyayBcdTkxQ0NcdTUyMTdcdTg4NjhcdTk4NzlcdTUxODVcdTVCQjlcdTc2ODRcdTdGMjlcdThGREJcdTY2MkZcdTc2RjhcdTVCRjlcdTc2ODRcdUZGMENcbi8vIFx1NTIxN1x1ODg2OFx1OTg3OVx1NTE4NSA0KyBcdTdBN0FcdTY4M0NcdTdGMjlcdThGREJcdTc2ODRcdTU2RjRcdTY4MEZcdTRGOURcdTcxMzZcdTY2MkZcdTU2RjRcdTY4MEZcdTMwMDJcdThCRUZcdThCQzZcdTUyMkJcdTc2ODRcdTRFRTNcdTRFRjdcdTUzRUFcdTY2MkZcdThERjNcdThGQzdcdTYyNkJcdTYzQ0Zcbi8vIFx1RkYwOFx1NEUwRFx1NEUwQVx1ODI3Mi9cdTRFMERcdThGQzFcdTc5RkJcdUZGMENkcnktcnVuIFx1NTNFRlx1ODlDMVx1RkYwOVx1RkYwQ1x1ODAwQ1x1NkYwRlx1OEJDNlx1NTIyQlx1NzY4NFx1NEVFM1x1NEVGN1x1NjYyRlx1OEZDMVx1NzlGQlx1OTc1OVx1OUVEOFx1NTIyMFx1NjM4OVx1NEVFM1x1NzgwMVx1NTc1N1x1OTFDQ1xuLy8gXHU3Njg0ICNcdTdDQkVcdThCRkIgXHU2ODA3XHU3QjdFXHUyMDE0XHUyMDE0XHU3ODM0XHU1NzRGXHU0RjE4XHU1MTQ4XHU5NjMyXHUzMDAyXHU1MjE3XHU1MTg1XHU2ODA3XHU5ODk4XHU3Njg0XHU3Q0JFXHU3ODZFXHU3NkY4XHU1QkY5XHU3RjI5XHU4RkRCXHU0RTBEXHU1QjlFXHU3M0IwXHVGRjA4XHU2NTU5XHU3OUQxXHU3QjE0XHU4QkIwXG4vLyBcdTY4MDdcdTk4OThcdTYyNDFcdTVFNzNcdUZGMDlcdUZGMENcdTU3MjggUkVBRE1FIFx1OEJCMFx1NEUzQVx1NURGMlx1NzdFNVx1OTY1MFx1NTIzNlx1MzAwMlxuY29uc3QgRkVOQ0VfT1BFTiA9IC9eIHswLDd9KGB7Myx9fH57Myx9KS87XG5jb25zdCBGRU5DRV9DTE9TRSA9IC9eIHswLDd9KGArfH4rKVsgXFx0XSokLztcbmNvbnN0IEZNX0RFTElNID0gL14oLS0tfFxcLlxcLlxcLilcXHMqJC87XG5jb25zdCBGTV9PUEVOID0gL14tLS1cXHMqJC87XG5cbi8qKiBcdTUyNjVcdTc5QkIgQVRYIFx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1RkYxQVx1ODg0Q1x1NUMzRVx1N0E3QVx1NzY3RCArIFx1N0VBRiAjIFx1NEUzMlx1RkYwOCMgXHU1MjREXHU1RkM1XHU5ODdCXHU2NzA5XHU3QTdBXHU3NjdEXHVGRjA5XHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBDbG9zaW5nU2VxdWVuY2UodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcblx0Y29uc3QgbSA9IC9eKC4qPylbIFxcdF0rIytbIFxcdF0qJC8uZXhlYyh0ZXh0KTtcblx0aWYgKCFtKSByZXR1cm4gdGV4dDtcblx0cmV0dXJuIG1bMV0ucmVwbGFjZSgvWyBcXHRdKyQvLCBcIlwiKTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSYXdBdHhIZWFkaW5nIHtcblx0LyoqIFx1OEMwM1x1NzUyOFx1NjVCOVx1N0VEOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NTM5Rlx1NjgzN1x1OTAwRlx1NEYyMFx1RkYwOFx1NUI1N1x1N0IyNlx1NEUzMlx1NjI2Qlx1NjNDRlx1NEUzQSAwLWJhc2VkXHVGRjBDQ00gXHU0RTNBIDEtYmFzZWRcdUZGMDlcdTMwMDIgKi9cblx0bGluZTogbnVtYmVyO1xuXHRsZXZlbDogbnVtYmVyO1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG4vKipcbiAqIFx1OTAxMFx1ODg0Q1x1NjI2Qlx1NjNDRiBBVFggXHU2ODA3XHU5ODk4XHU3Njg0XHU1NTJGXHU0RTAwXHU1QjlFXHU3M0IwXHVGRjBDXHU0RjlCXHU1QjU3XHU3QjI2XHU0RTMyXHU1MTg1XHU1QkI5XHU0RTBFIENvZGVNaXJyb3IgVGV4dCBcdTUxNzFcdTc1MjhcdTMwMDJcbiAqIFx1OERGM1x1OEZDN1x1NjU4N1x1NEVGNlx1NUYwMFx1NTkzNFx1NzY4NCBZQU1MIGZyb250bWF0dGVyIFx1NEUwRSBmZW5jZWQgY29kZSBibG9jayBcdTUxODVcdTkwRThcdUZGMUJcbiAqIFNldGV4dCBcdTY4MDdcdTk4OThcdUZGMDg9PT0gLyAtLS0gXHU0RTBCXHU1MjEyXHU3RUJGXHU1RjBGXHVGRjA5XHU0RTBEXHU1OTA0XHU3NDA2XHUyMDE0XHUyMDE0XHU2NTU5XHU2NzUwXHU3QjE0XHU4QkIwXHU3NTI4IEFUWFx1MzAwMlxuICogbGluZU51bWJlck9mXHVGRjFBXHU2MjhBXHU4ODRDXHU1RThGXHU1M0Y3XHVGRjA4MCBcdThENzdcdUZGMDlcdTY2MjBcdTVDMDRcdTRFM0FcdThDMDNcdTc1MjhcdTY1QjlcdTc2ODRcdTg4NENcdTUzRjdcdTRGNTNcdTdDRkJcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5BdHhMaW5lcyhcblx0bGluZUNvdW50OiBudW1iZXIsXG5cdGxpbmVUZXh0OiAoaW5kZXg6IG51bWJlcikgPT4gc3RyaW5nLFxuKTogUmF3QXR4SGVhZGluZ1tdIHtcblx0Y29uc3QgaGVhZGluZ3M6IFJhd0F0eEhlYWRpbmdbXSA9IFtdO1xuXHRsZXQgaW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRsZXQgZnJvbnRtYXR0ZXJEb25lID0gZmFsc2U7XG5cdGxldCBmZW5jZUNoYXIgPSBcIlwiO1xuXHRsZXQgZmVuY2VMZW4gPSAwO1xuXG5cdGZvciAobGV0IGkgPSAwOyBpIDwgbGluZUNvdW50OyBpKyspIHtcblx0XHQvLyBcdTUzQkJcdTYzODlcdTg4NENcdTVDM0UgXFxyXHVGRjFBdmF1bHQvXHU3RjE2XHU4RjkxXHU1NjY4XHU1QzQyXHU5MDFBXHU1RTM4XHU1REYyXHU2MzYyXHU4ODRDXHU4OUM0XHU4MzAzXHU1MzE2XHVGRjBDXHU5NjMyXHU1RkExXHU2MjRCXHU1REU1XHU2Nzg0XHU5MDIwXHU3Njg0IENSTEYgXHU1MTg1XHU1QkI5XHUzMDAyXG5cdFx0Y29uc3QgbGluZSA9IGxpbmVUZXh0KGkpLnJlcGxhY2UoL1xcciskLywgXCJcIik7XG5cdFx0aWYgKCFmcm9udG1hdHRlckRvbmUpIHtcblx0XHRcdGlmIChpID09PSAwICYmIEZNX09QRU4udGVzdChsaW5lKSkge1xuXHRcdFx0XHRpbkZyb250bWF0dGVyID0gdHJ1ZTtcblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRpZiAoaW5Gcm9udG1hdHRlcikge1xuXHRcdFx0XHRpZiAoRk1fREVMSU0udGVzdChsaW5lKSkge1xuXHRcdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSBmYWxzZTtcblx0XHRcdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0ZnJvbnRtYXR0ZXJEb25lID0gdHJ1ZTtcblx0XHR9XG5cdFx0aWYgKGZlbmNlTGVuID4gMCkge1xuXHRcdFx0Ly8gXHU1NkY0XHU2ODBGXHU1MTg1XHVGRjFBXHU1M0VBXHU4QkE0XHU1NDBDXHU1QjU3XHU3QjI2XHUzMDAxXHU5NTdGXHU1RUE2XHU0RTBEXHU3RjI5XHU2QzM0XHU3Njg0XHU5NUVEXHU1NDA4XHU1NkY0XHU2ODBGXHUzMDAyXG5cdFx0XHRjb25zdCBjbG9zZVJ1biA9IEZFTkNFX0NMT1NFLmV4ZWMobGluZSk7XG5cdFx0XHRpZiAoY2xvc2VSdW4gJiYgY2xvc2VSdW5bMV1bMF0gPT09IGZlbmNlQ2hhciAmJiBjbG9zZVJ1blsxXS5sZW5ndGggPj0gZmVuY2VMZW4pIHtcblx0XHRcdFx0ZmVuY2VMZW4gPSAwO1xuXHRcdFx0XHRmZW5jZUNoYXIgPSBcIlwiO1xuXHRcdFx0fVxuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZlbmNlID0gRkVOQ0VfT1BFTi5leGVjKGxpbmUpO1xuXHRcdGlmIChmZW5jZSkge1xuXHRcdFx0ZmVuY2VDaGFyID0gZmVuY2VbMV1bMF07XG5cdFx0XHRmZW5jZUxlbiA9IGZlbmNlWzFdLmxlbmd0aDtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRjb25zdCBtID0gQVRYLmV4ZWMobGluZSk7XG5cdFx0aWYgKCFtKSBjb250aW51ZTtcblx0XHRjb25zdCByYXdUZXh0ID0gc3RyaXBDbG9zaW5nU2VxdWVuY2UobVsyXSkudHJpbSgpO1xuXHRcdGhlYWRpbmdzLnB1c2goe1xuXHRcdFx0bGluZTogaSxcblx0XHRcdGxldmVsOiBtWzFdLmxlbmd0aCxcblx0XHRcdHJhd1RleHQsXG5cdFx0XHRub3JtYWxpemVkOiBub3JtYWxpemVIZWFkaW5nS2V5KHJhd1RleHQpLFxuXHRcdFx0cmF3TGluZTogbGluZSxcblx0XHR9KTtcblx0fVxuXHRyZXR1cm4gaGVhZGluZ3M7XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwODAtYmFzZWQgXHU4ODRDXHU1M0Y3XHVGRjA5XHVGRjBDXHU1RTc2XHU4QkExXHU3Qjk3IG9jY3VycmVuY2VcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWFya2Rvd25IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBTY2FubmVkSGVhZGluZ1tdIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCByYXcgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRyZXR1cm4gYXNzaWduT2NjdXJyZW5jZXMocmF3Lm1hcCgoaCkgPT4gKHsgLi4uaCwga2V5OiBoLm5vcm1hbGl6ZWQgfSkpKS5tYXAoXG5cdFx0KHsga2V5OiBfa2V5LCAuLi5yZXN0IH0pID0+IHJlc3QsXG5cdCk7XG59XG5cbi8qKiBcdTYzMDkga2V5IFx1NUI1N1x1NkJCNVx1NTcyOFx1NjU4N1x1NEVGNlx1OTg3QVx1NUU4Rlx1NEUwQlx1N0YxNlx1NTNGNyBvY2N1cnJlbmNlXHVGRjA4MSBcdThENzdcdUZGMDlcdTMwMDJcdThGOTNcdTUxNjVcdTk4N0JcdTVERjJcdTYzMDlcdTg4NENcdTUzRjdcdTUzNDdcdTVFOEZcdTMwMDIgKi9cbmZ1bmN0aW9uIGFzc2lnbk9jY3VycmVuY2VzPFQgZXh0ZW5kcyB7IGtleTogc3RyaW5nIH0+KFxuXHRpdGVtczogVFtdLFxuKTogKFQgJiB7IG9jY3VycmVuY2U6IG51bWJlciB9KVtdIHtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0cmV0dXJuIGl0ZW1zLm1hcCgoaXRlbSkgPT4ge1xuXHRcdGNvbnN0IG4gPSAoY291bnRzLmdldChpdGVtLmtleSkgPz8gMCkgKyAxO1xuXHRcdGNvdW50cy5zZXQoaXRlbS5rZXksIG4pO1xuXHRcdHJldHVybiB7IC4uLml0ZW0sIG9jY3VycmVuY2U6IG4gfTtcblx0fSk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uVGFnSGl0IHtcblx0cGF0aDogc3RyaW5nO1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdGRlcHRoOiBEZXB0aDtcblx0LyoqIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRVx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1RkYwOHRyaW0gXHU1NDBFXHUzMDAxXHU4OUM0XHU4MzAzXHU1MzE2XHU1MjREXHVGRjA5XHUzMDAyICovXG5cdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRjbGVhbk5vcm1hbGl6ZWQ6IHN0cmluZztcblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHQvKiogXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjA4XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU1RTI2ICNOIFx1NTQwRVx1N0YwMFx1RkYwOVx1MzAwMiAqL1xuXHRrZXk6IHN0cmluZztcblx0LyoqIHRydWUgPSBcdTk1MkVcdTc2ODQgI04gXHU1NDBFXHU3RjAwXHU2NzY1XHU4MUVBXHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHVGRjFCZmFsc2UgPSBcdTk1MkVcdTVDMzFcdTY2MkZcdTY4MDdcdTk4OThcdTVCNTdcdTk3NjJcdTY1ODdcdTY3MkNcdTMwMDJcblx0ICogXHU2NDlFXHU5NTJFXHU2OEMwXHU2RDRCXHU1M0VBXHU1MTczXHU1RkMzXHU1MjREXHU4MDA1XHVGRjFBXHU1QjU3XHU5NzYyXHU5NTJFXHU0RTBEXHU1QjU4XHU1NzI4XHU2QjY3XHU0RTQ5XHUzMDAyICovXG5cdGtleUZyb21PY2N1cnJlbmNlOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU2NUY2XHU3Njg0XHU1MzlGXHU2NTg3XHU2NTc0XHU4ODRDXHVGRjA4XHU1NDJCXHU2ODA3XHU3QjdFXHVGRjA5XHVGRjBDXHU3NTI4XHU0RThFXHU2NTM5XHU1MTk5XHU1MjREXHU0RTAwXHU4MUY0XHU2MDI3XHU2ODIxXHU5QThDXHUzMDAyICovXG5cdHJhd0xpbmU6IHN0cmluZztcblx0LyoqIFx1NTIyMFx1OTY2NFx1ODg0Q1x1NUMzRVx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NjU3NFx1ODg0Q1x1NTE4NVx1NUJCOVx1MzAwMiAqL1xuXHRsaW5lV2l0aG91dFRhZzogc3RyaW5nO1xufVxuXG5jb25zdCBUUkFJTElOR19UQUcgPSAvXiggezAsM30jezEsNn1bIFxcdF0rLis/KVsgXFx0XSsjKFx1N0NCRVx1OEJGQnxcdTc1NjVcdThCRkIpWyBcXHRdKiQvO1xuXG5leHBvcnQgaW50ZXJmYWNlIENsZWFuSGVhZGluZ1JvdyB7XG5cdGhlYWRpbmc6IFNjYW5uZWRIZWFkaW5nO1xuXHQvKiogXHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1MzM5XHU5MTREXHVGRjA4XHU2NUUwXHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU0RTNBIG51bGxcdUZGMDlcdTMwMDIgKi9cblx0dGFnTWF0Y2g6IFJlZ0V4cEV4ZWNBcnJheSB8IG51bGw7XG5cdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRjbGVhbk5vcm1hbGl6ZWQ6IHN0cmluZztcblx0LyoqIFx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NjU4N1x1NjcyQ1x1NEUxNlx1NzU0Q1x1NEUyRFx1NzY4NFx1NTFGQVx1NzNCMFx1NkIyMVx1NjU3MFx1MzAwMiAqL1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG59XG5cbi8qKlxuICogXHU2MjZCXHU2M0NGXHU1MTY4XHU5MEU4XHU2ODA3XHU5ODk4XHU3Njg0XHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU1RjYyXHU2MDAxXHVGRjFBXHU2NUUwXHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU1MzlGXHU2ODM3XHUzMDAxXHU1RTI2XHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU1M0JCXHU2ODA3XHU3QjdFXHVGRjBDXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NEUxNlx1NzU0Q1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1OEZDMVx1NzlGQlx1OTUyRVx1MzAwMVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OTBGRFx1NEVFNVx1NkI2NFx1NEUzQVx1NTFDNlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkNsZWFuSGVhZGluZ3MoY29udGVudDogc3RyaW5nKTogQ2xlYW5IZWFkaW5nUm93W10ge1xuXHRjb25zdCBoZWFkaW5ncyA9IHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQpO1xuXHRjb25zdCByb3dzID0gaGVhZGluZ3MubWFwKChoZWFkaW5nKSA9PiB7XG5cdFx0Y29uc3QgdGFnTWF0Y2ggPSBUUkFJTElOR19UQUcuZXhlYyhoZWFkaW5nLnJhd0xpbmUpO1xuXHRcdGNvbnN0IGNsZWFuVGV4dCA9IHRhZ01hdGNoXG5cdFx0XHQ/IHN0cmlwQ2xvc2luZ1NlcXVlbmNlKFxuXHRcdFx0XHRcdHRhZ01hdGNoWzFdLnJlcGxhY2UoL14gezAsM30jezEsNn1bIFxcdF0rLywgXCJcIiksXG5cdFx0XHRcdCkudHJpbSgpXG5cdFx0XHQ6IGhlYWRpbmcucmF3VGV4dDtcblx0XHRyZXR1cm4ge1xuXHRcdFx0aGVhZGluZyxcblx0XHRcdHRhZ01hdGNoLFxuXHRcdFx0Y2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiBub3JtYWxpemVIZWFkaW5nS2V5KGNsZWFuVGV4dCksXG5cdFx0fTtcblx0fSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhcblx0XHRyb3dzLm1hcCgocm93KSA9PiAoeyAuLi5yb3csIGtleTogcm93LmNsZWFuTm9ybWFsaXplZCB9KSksXG5cdCkubWFwKCh7IGtleTogX2tleSwgb2NjdXJyZW5jZSwgLi4ucmVzdCB9KSA9PiAoeyAuLi5yZXN0LCBvY2N1cnJlbmNlIH0pKTtcbn1cblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTRFMDBcdTdCQzdcdTdCMTRcdThCQjBcdTRFMkRcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHUzMDAyXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1NEUwRVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NkUzMlx1NjdEM1x1OEJBMVx1NjU3MFx1NEUwMFx1ODFGNFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudDogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBNaWdyYXRpb25UYWdIaXRbXSB7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgcm93IG9mIHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpKSB7XG5cdFx0aWYgKCFyb3cudGFnTWF0Y2gpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGRlcHRoOiBEZXB0aCA9IHJvdy50YWdNYXRjaFsyXSA9PT0gXCJcdTdDQkVcdThCRkJcIiA/IFwiaW50ZW5zaXZlXCIgOiBcInNraW1cIjtcblx0XHRoaXRzLnB1c2goe1xuXHRcdFx0cGF0aCxcblx0XHRcdGxpbmU6IHJvdy5oZWFkaW5nLmxpbmUsXG5cdFx0XHRsZXZlbDogcm93LmhlYWRpbmcubGV2ZWwsXG5cdFx0XHRkZXB0aCxcblx0XHRcdGNsZWFuVGV4dDogcm93LmNsZWFuVGV4dCxcblx0XHRcdGNsZWFuTm9ybWFsaXplZDogcm93LmNsZWFuTm9ybWFsaXplZCxcblx0XHRcdG9jY3VycmVuY2U6IHJvdy5vY2N1cnJlbmNlLFxuXHRcdFx0a2V5OiBlbnRyeUtleUZvcihyb3cuY2xlYW5Ob3JtYWxpemVkLCByb3cub2NjdXJyZW5jZSksXG5cdFx0XHRrZXlGcm9tT2NjdXJyZW5jZTogcm93Lm9jY3VycmVuY2UgPj0gMixcblx0XHRcdHJhd0xpbmU6IHJvdy5oZWFkaW5nLnJhd0xpbmUsXG5cdFx0XHRsaW5lV2l0aG91dFRhZzogcm93LmhlYWRpbmcucmF3TGluZS5yZXBsYWNlKC9bIFxcdF0rIyg/Olx1N0NCRVx1OEJGQnxcdTc1NjVcdThCRkIpWyBcXHRdKiQvLCBcIlwiKSxcblx0XHR9KTtcblx0fVxuXHRyZXR1cm4gaGl0cztcbn1cblxuLyoqXG4gKiBcdTY1RTJcdTY3MDlcdTZFMDVcdTUzNTVcdTk1MkVcdTU3MjhcdThGQzFcdTc5RkJcdTU0MEVcdTc2ODRcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMDhyZXZpZXdlciBCbG9ja2VyXHVGRjFBXHU4RkMxXHU3OUZCXHU4OTg2XHU3NkQ2L1x1OTUxOVx1NEY0RFx1NjVFMlx1NjcwOVx1NjI0Qlx1NURFNVx1NTIxMlx1NTIwNlx1RkYwOVx1MzAwMlxuICogXHU4RjkzXHU1MTY1XHVGRjFBXHU2NTg3XHU0RUY2XHU1MTg1XHU1QkI5XHVGRjA4XHU4RkMxXHU3OUZCXHU1MjREXHVGRjA5XHUzMDAxXHU4QkU1XHU2NTg3XHU0RUY2XHU1NzI4XHU2RTA1XHU1MzU1XHU0RTJEXHU1REYyXHU2NzA5XHU3Njg0XHU5NTJFXHUzMDAyXG4gKiBcdTkwM0JcdThGOTFcdUZGMUFcdTYzMDlcdTMwMENcdThGQzFcdTc5RkJcdTUyNERcdTRFMTZcdTc1NENcdTMwMERcdUZGMDhcdTVFMjZcdTY4MDdcdTdCN0VcdTY1ODdcdTY3MkNcdUZGMDlcdTg5RTNcdTY3OTBcdTY1RTJcdTY3MDlcdTk1MkVcdTYzMDdcdTU0MTFcdTU0RUFcdTRFMDBcdTg4NENcdTY4MDdcdTk4OThcdUZGMENcbiAqIFx1NTE4RFx1NjdFNVx1OEJFNVx1ODg0Q1x1NTcyOFx1MzAwQ1x1OEZDMVx1NzlGQlx1NTQwRVx1NEUxNlx1NzU0Q1x1MzAwRFx1NzY4NFx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1RkYwQ1x1NEVBN1x1NTFGQSBcdTY1RTdcdTk1MkVcdTIxOTJcdTY1QjBcdTk1MkUgXHU2NjIwXHU1QzA0XHVGRjFCXG4gKiBcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTUxQjJcdTdBODFcdTc2ODRcdTY1RTJcdTY3MDlcdTk1MkVcdThCQTlcdTRGNERcdUZGMDhcdThGQzFcdTc5RkJcdTRFRTVcdTY4MDdcdTdCN0VcdTRFM0FcdTUxQzZcdUZGMDlcdUZGMENcdTY1RTBcdTVCRjlcdTVFOTRcdTY4MDdcdTk4OThcdTc2ODRcdTk1MkVcdTRFMERcdTUyQThcdUZGMDhcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDJcbiAqL1xuZXhwb3J0IGludGVyZmFjZSBLZXlSZW1hcCB7XG5cdG9sZEtleTogc3RyaW5nO1xuXHRuZXdLZXk6IHN0cmluZztcblx0LyoqIHRydWUgPSBcdThCRTVcdTk1MkVcdTg4QUJcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTg5ODZcdTc2RDZcdTMwMDFcdTUwM0NcdTk3MDBcdTg5ODFcdTY1NTFcdTYzRjRcdUZGMUJmYWxzZSA9IFx1NjY2RVx1OTAxQVx1OERERlx1OTY4Rlx1OTFDRFx1NjYyMFx1NUMwNFx1MzAwMiAqL1xuXHRyZXNjdWU6IGJvb2xlYW47XG59XG5cbi8qKlxuICogXHU2NUUyXHU2NzA5XHU2RTA1XHU1MzU1XHU5NTJFXHU1NzI4XHU4RkMxXHU3OUZCXHU1NDBFXHU3Njg0XHU5MUNEXHU2NjIwXHU1QzA0XHVGRjA4cmV2aWV3ZXIgQmxvY2tlclx1RkYxQVx1OEZDMVx1NzlGQlx1ODk4Nlx1NzZENi9cdTk1MTlcdTRGNERcdTY1RTJcdTY3MDlcdTYyNEJcdTVERTVcdTUyMTJcdTUyMDZcdUZGMDlcdTMwMDJcbiAqIFx1OEY5M1x1NTE2NVx1RkYxQVx1NjU4N1x1NEVGNlx1NTE4NVx1NUJCOVx1RkYwOFx1OEZDMVx1NzlGQlx1NTI0RFx1NUZFQlx1NzE2N1x1RkYwOVx1MzAwMVx1OEJFNVx1NjU4N1x1NEVGNlx1NTcyOFx1NkUwNVx1NTM1NVx1NEUyRFx1NURGMlx1NjcwOVx1NzY4NFx1OTUyRVx1MzAwMVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRVx1NTNDQVx1NTE3Nlx1ODg0Q1x1NTNGN1x1MzAwMlxuICogXHU5MDNCXHU4RjkxXHVGRjFBXHU2MzA5XHUzMDBDXHU4RkMxXHU3OUZCXHU1MjREXHU0RTE2XHU3NTRDXHUzMDBEXHVGRjA4XHU1RTI2XHU2ODA3XHU3QjdFXHU2NTg3XHU2NzJDXHVGRjA5XHU4OUUzXHU2NzkwXHU2NUUyXHU2NzA5XHU5NTJFXHU2MzA3XHU1NDExXHU1NEVBXHU0RTAwXHU4ODRDXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBcdTUxOERcdTY3RTVcdThCRTVcdTg4NENcdTU3MjhcdTMwMENcdTUyMjBcdTk2NjRcdTUxNjhcdTkwRThcdTY4MDdcdTdCN0VcdTU0MEVcdTc2ODRcdTRFMTZcdTc1NENcdTMwMERcdTc2ODRcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdUZGMENcdTRFQTdcdTUxRkEgXHU2NUU3XHU5NTJFXHUyMTkyXHU2NUIwXHU5NTJFIFx1NjYyMFx1NUMwNFx1MzAwMlxuICogXHU0RTBFXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFXHU1NDBDXHU1NDBEXHU0RjQ2XHU2MzA3XHU1NDExXHU1MjJCXHU1OTA0XHU3Njg0XHU2NUUyXHU2NzA5XHU5NTJFXHU2ODA3XHU4QkIwIHJlc2N1ZVx1MjAxNFx1MjAxNFx1NUI4M1x1NzY4NFx1NTAzQ1x1NEYxQVx1ODhBQlx1ODk4Nlx1NzZENlx1RkYwQ1x1NUZDNVx1OTg3Qlx1NjQyQ1x1OEQ3MFx1RkYxQlxuICogXHU2MzA3XHU1NDExXHU1NDBDXHU0RTAwXHU4ODRDXHU3Njg0XHU0RTBEXHU3Qjk3IHJlc2N1ZVx1RkYwOFx1ODk4Nlx1NzZENlx1OEJFRFx1NEU0OVx1NjcyQ1x1NUMzMVx1NkI2M1x1Nzg2RVx1RkYwOVx1MzAwMlxuICogXHU3NkVFXHU2ODA3XHU5NTJFXHU2NzJDXHU4RUFCXHU0RTVGXHU2NjJGXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFXHU2NUY2XHU0RTBEXHU0RUE3XHU1MUZBXHVGRjA4XHU4QkE5XHU0RjREXHVGRjFBXHU2ODA3XHU3QjdFXHU2NjJGXHU4RkMxXHU3OUZCXHU3NzFGXHU1MDNDXHU2RTkwXHVGRjA5XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTWlncmF0aW9uS2V5UmVtYXBzKFxuXHRjb250ZW50OiBzdHJpbmcsXG5cdGV4aXN0aW5nS2V5czogcmVhZG9ubHkgc3RyaW5nW10sXG5cdG1pZ3JhdGlvbldyaXRlczogUmVhZG9ubHlNYXA8c3RyaW5nLCBudW1iZXI+LFxuKTogS2V5UmVtYXBbXSB7XG5cdGNvbnN0IHByZSA9IHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQpO1xuXHRjb25zdCBwcmVOb3JtcyA9IG5ldyBTZXQocHJlLm1hcCgoaCkgPT4gaC5ub3JtYWxpemVkKSk7XG5cdGNvbnN0IHBvc3QgPSBzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50KTtcblx0Y29uc3QgcmVtYXBzOiBLZXlSZW1hcFtdID0gW107XG5cdGZvciAoY29uc3Qgb2xkS2V5IG9mIGV4aXN0aW5nS2V5cykge1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KG9sZEtleSwgcHJlTm9ybXMpO1xuXHRcdC8vIFx1NTcyOFx1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1NEUyRFx1NUI5QVx1NEY0RFx1OEJFNVx1OTUyRVx1NjMwN1x1NTQxMVx1NzY4NFx1NjgwN1x1OTg5OFx1ODg0Q1x1MzAwMlxuXHRcdGxldCBzZWVuID0gMDtcblx0XHRsZXQgdGFyZ2V0TGluZSA9IC0xO1xuXHRcdGZvciAoY29uc3QgaCBvZiBwcmUpIHtcblx0XHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRleHQpIHtcblx0XHRcdFx0c2VlbisrO1xuXHRcdFx0XHRpZiAoc2VlbiA9PT0gb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdHRhcmdldExpbmUgPSBoLmxpbmU7XG5cdFx0XHRcdFx0YnJlYWs7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0aWYgKHRhcmdldExpbmUgPCAwKSBjb250aW51ZTsgLy8gXHU1REYyXHU3MTM2XHU1OTMxXHU2NTQ4XHU3Njg0XHU5NTJFXHU0RTBEXHU1MkE4XG5cdFx0Y29uc3Qgd3JpdGVMaW5lID0gbWlncmF0aW9uV3JpdGVzLmdldChvbGRLZXkpO1xuXHRcdGNvbnN0IGlzV3JpdGVLZXkgPSB3cml0ZUxpbmUgIT09IHVuZGVmaW5lZDtcblx0XHRpZiAoaXNXcml0ZUtleSAmJiB3cml0ZUxpbmUgPT09IHRhcmdldExpbmUpIGNvbnRpbnVlOyAvLyBcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTg4NENcdUZGMUFcdTg5ODZcdTc2RDZcdThCRURcdTRFNDlcdTZCNjNcdTc4NkVcblx0XHRjb25zdCBwb3N0Um93ID0gcG9zdC5maW5kKChyb3cpID0+IHJvdy5oZWFkaW5nLmxpbmUgPT09IHRhcmdldExpbmUpO1xuXHRcdGlmICghcG9zdFJvdykgY29udGludWU7XG5cdFx0Y29uc3QgbmV3S2V5ID0gZW50cnlLZXlGb3IocG9zdFJvdy5jbGVhbk5vcm1hbGl6ZWQsIHBvc3RSb3cub2NjdXJyZW5jZSk7XG5cdFx0aWYgKG1pZ3JhdGlvbldyaXRlcy5oYXMobmV3S2V5KSkgY29udGludWU7IC8vIFx1OEJBOVx1NEY0RFx1RkYxQVx1NEUwRFx1ODk4Nlx1NzZENlx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVxuXHRcdGlmIChuZXdLZXkgPT09IG9sZEtleSAmJiAhaXNXcml0ZUtleSkgY29udGludWU7XG5cdFx0aWYgKG5ld0tleSA9PT0gb2xkS2V5KSBjb250aW51ZTsgLy8gcmVzY3VlIFx1NEY0Nlx1NEY0RFx1N0Y2RVx1NEUwRFx1NTNEOFx1RkYxQVx1NjVFMFx1OTcwMFx1NTJBOFx1NEY1Q1xuXHRcdHJlbWFwcy5wdXNoKHsgb2xkS2V5LCBuZXdLZXksIHJlc2N1ZTogaXNXcml0ZUtleSB9KTtcblx0fVxuXHRyZXR1cm4gcmVtYXBzO1xufVxuIiwgIi8qKlxuICogXHU2NTcwXHU2MzZFXHU1QzQyXHVGRjFBcmVhZGluZy1kZXB0aC5qc29uIFx1NzY4NFx1OEJGQlx1NTNENlx1MzAwMVx1NzBFRFx1NjZGNFx1NjVCMFx1NEUwRVx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHUzMDAyXG4gKiBcdTUzNTVcdTRFMDBcdTY3NDNcdTVBMDFcdTY2MkYgdmF1bHQgXHU2ODM5XHU3NkVFXHU1RjU1XHU3Njg0IHJlYWRpbmctZGVwdGguanNvblx1RkYxQlx1NjcyQ1x1NkEyMVx1NTc1N1x1NTE4NVx1NUI1OFx1NEUyRFx1NzY4NFxuICogZGF0YSBcdTUzRUFcdTY2MkZcdTVCODNcdTc2ODRcdTg5RTNcdTY3OTBcdTVGRUJcdTcxNjdcdUZGMENcdTYyNDBcdTY3MDlcdTUxOTlcdTUxNjVcdTkwRkRcdTUxNDhcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTUxOERcdTU0MDhcdTVFNzZcdUZGMENcdTkwN0ZcdTUxNERcdTg5ODZcdTc2RDZcbiAqIFx1NTkxNlx1OTBFOFx1RkYwOE11c2UvT2JzaWRpYW4gU3luY1x1RkYwOVx1NTIxQVx1NTE5OVx1NTE2NVx1NzY4NFx1NTIxMlx1NTIwNlx1MzAwMlxuICpcbiAqIFx1NUU3Nlx1NTNEMVx1NkEyMVx1NTc4Qlx1RkYxQVx1NjI0MFx1NjcwOSBJT1x1RkYwOFx1NEU4Qlx1NEVGNlx1ODlFNlx1NTNEMVx1NzY4NCByZWxvYWQgXHU0RTBFXHU2M0QyXHU0RUY2XHU1MTk5XHU1MTY1XHVGRjA5XHU5MEZEXHU3RUNGXHU4RkM3XHU1NDBDXHU0RTAwXHU2NzYxXG4gKiBcdTRFMzJcdTg4NENcdTk2MUZcdTUyMTdcdUZGMUJcdTVGRUJcdTcxNjdcdTYzRDBcdTRFQTRcdTVFMjZcdTUzNTVcdThDMDNcdTRGRUVcdThCQTJcdTUzRjdcdUZGMENcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTdcdThCRkJcdTUzRDZcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTVGRUJcdTcxNjdcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAsIEhlYWRpbmdDYWNoZSwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGgsIERlcHRoRGF0YSB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7XG5cdGFwcGx5RWRpdHMsXG5cdGFzRGVwdGgsXG5cdGNsb25lRGVwdGhEYXRhLFxuXHRlbXB0eVJlY29yZCxcblx0ZW50cnlLZXlGb3IsXG5cdG5vcm1hbGl6ZUhlYWRpbmdLZXksXG5cdHBhcnNlRGVwdGhGaWxlLFxuXHRyZW1hcFBhdGgsXG5cdHJlc29sdmVFbnRyeUtleSxcblx0c2VyaWFsaXplRGVwdGhEYXRhLFxufSBmcm9tIFwiLi9jb3JlXCI7XG5cbmV4cG9ydCBjb25zdCBEQVRBX0ZJTEUgPSBcInJlYWRpbmctZGVwdGguanNvblwiO1xuXG5pbnRlcmZhY2UgQWRhcHRlcldpdGhJTyB7XG5cdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0d3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG4vKiogXHU0RTAwXHU0RTJBXHU2NTg3XHU0RUY2XHU1MTg1XHUzMDBDXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDIFx1MjE5MiAoXHU1MUZBXHU3M0IwXHU2QjIxXHU2NTcwIFx1MjE5MiBcdTZERjFcdTVFQTYpXHUzMDBEXHU3Njg0XHU2N0U1XHU2MjdFXHU3RDIyXHU1RjE1XHUzMDAyICovXG5leHBvcnQgdHlwZSBGaWxlTG9va3VwID0gTWFwPHN0cmluZywgTWFwPG51bWJlciwgRGVwdGg+PjtcblxuZnVuY3Rpb24gYnVpbGRMb29rdXAoXG5cdGVudHJpZXM6IFJlY29yZDxzdHJpbmcsIHVua25vd24+LFxuXHRub3JtczogUmVhZG9ubHlTZXQ8c3RyaW5nPixcbik6IEZpbGVMb29rdXAge1xuXHRjb25zdCBsb29rdXA6IEZpbGVMb29rdXAgPSBuZXcgTWFwKCk7XG5cdGZvciAoY29uc3QgW2tleSwgcmF3RGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0Ly8gXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHVGRjA4XHU1OTE2XHU5MEU4XHU2MjRCXHU1MTk5XHU3QjE0XHU4QkVGXHVGRjA5XHU0RkREXHU3NTU5XHU1NzI4XHU2NTcwXHU2MzZFXHU0RTJEXHU0RjQ2XHU0RTBEXHU1M0MyXHU0RTBFXHU2RTMyXHU2N0QzXHUzMDAyXG5cdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKHJhd0RlcHRoKTtcblx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRpZiAoIWxvb2t1cC5oYXModGV4dCkpIGxvb2t1cC5zZXQodGV4dCwgbmV3IE1hcCgpKTtcblx0XHRsb29rdXAuZ2V0KHRleHQpPy5zZXQob2NjdXJyZW5jZSwgZGVwdGgpO1xuXHR9XG5cdHJldHVybiBsb29rdXA7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSW52YWxpZEVudHJ5IHtcblx0cGF0aDogc3RyaW5nO1xuXHRrZXk6IHN0cmluZztcblx0ZGVwdGg6IHVua25vd247XG5cdHJlYXNvbjogXCJtaXNzaW5nLWZpbGVcIiB8IFwibWlzc2luZy1oZWFkaW5nXCI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTXV0YXRlUmVzdWx0IHtcblx0b2s6IGJvb2xlYW47XG5cdGNoYW5nZWQ6IGJvb2xlYW47XG5cdGVycm9yPzogc3RyaW5nO1xufVxuXG4vKipcbiAqIFx1NkUwNVx1NTM1NVx1NzY4NFx1OEJGQlx1NTNENi9cdTUxOTlcdTUxNjUvXHU2N0U1XHU4QkUyXHU0RTJEXHU1RkMzXHUzMDAyXHU3NTFGXHU1NDdEXHU1NDY4XHU2NzFGXHVGRjFBXG4gKiAgcmVsb2FkKCkgXHU0RUNFXHU3OEMxXHU3NkQ4XHU5MUNEXHU1RUZBXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3IFx1MjE5MiBub3RpZnkoKSBcdTkwMUFcdTc3RTVcdTZFMzJcdTY3RDNcdTVDNDJcdTUyMzdcdTY1QjBcdTMwMDJcbiAqICBtdXRhdGUoKS9yZW5hbWVQYXRoKCkgXHU0RTMyXHU4ODRDXHU2MjY3XHU4ODRDXHVGRjBDXHU2QkNGXHU2QjIxXHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHU1MTk5XHU1MTY1XHUzMDAyXG4gKi9cbmV4cG9ydCBjbGFzcyBEZXB0aFN0b3JlIHtcblx0LyoqIFx1NjcwMFx1OEZEMVx1NEUwMFx1NkIyMVx1NjIxMFx1NTI5Rlx1ODlFM1x1Njc5MFx1NzY4NFx1NjU3MFx1NjM2RVx1RkYwOEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU0RTNBIHt9IFx1NEUxNCBsb2FkRXJyb3IgXHU5NzVFXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdGRhdGE6IERlcHRoRGF0YSA9IHt9O1xuXHQvKiogXHU3OEMxXHU3NkQ4XHU2NTg3XHU0RUY2IEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjFCbnVsbCBcdTg4NjhcdTc5M0FcdTY3MDBcdThGRDFcdTRFMDBcdTZCMjFcdThCRkJcdTUzRDZcdTZCNjNcdTVFMzhcdTYyMTZcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdTMwMDIgKi9cblx0bG9hZEVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0LyoqIFx1NkRGMVx1NUVBNlx1NTAzQ1x1OTc1RVx1NkNENVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOHBhdGggOjoga2V5XHVGRjA5XHVGRjBDXHU4QkJFXHU3RjZFXHU5ODc1XHU2M0QwXHU3OTNBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHUzMDAyICovXG5cdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdID0gW107XG5cdC8qKiBcdTY1ODdcdTRFRjZcdTVGNTNcdTUyNERcdTY2MkZcdTU0MjZcdTVCNThcdTU3MjhcdTMwMDIgKi9cblx0ZXhpc3RzT25EaXNrID0gZmFsc2U7XG5cdC8qKiBcdTZCQ0ZcdTZCMjFcdTUxODVcdTVCNThcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdUZGMDhcdTU0MkJcdTUxRkFcdTk1MTlcdUZGMDlcdTkwRkQgKzFcdUZGMENcdTRGOUJcdTZFMzJcdTY3RDNcdTVDNDJcdTZCRDRcdTVCRjlcdTgxMEZcdTY4MDdcdThCQjBcdTMwMDIgKi9cblx0dmVyc2lvbiA9IDA7XG5cblx0cHJpdmF0ZSByZWFkb25seSBsaXN0ZW5lcnMgPSBuZXcgU2V0PCgpID0+IHZvaWQ+KCk7XG5cdC8qKiBJTyBcdTRFMzJcdTg4NENcdTUzMTZcdTk2MUZcdTUyMTdcdUZGMUFyZWxvYWQgXHU0RTBFXHU1MTk5XHU0RThCXHU1MkExXHU1MTcxXHU3NTI4XHVGRjBDXHU0RUZCXHU0RjU1XHU2NUY2XHU1MjNCXHU2NzAwXHU1OTFBXHU0RTAwXHU0RTJBXHU1NzI4XHU5MDE0IElPXHUzMDAyICovXG5cdHByaXZhdGUgaW9DaGFpbjogUHJvbWlzZTx1bmtub3duPiA9IFByb21pc2UucmVzb2x2ZSgpO1xuXHQvKiogXHU1MzU1XHU4QzAzXHU0RkVFXHU4QkEyXHU1M0Y3XHVGRjFBXHU1RkVCXHU3MTY3XHU2M0QwXHU0RUE0XHU1M0VBXHU4MEZEXHU1MjREXHU4RkRCXHVGRjBDXHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3IElPIFx1N0VEM1x1Njc5Q1x1NEUwRFx1ODBGRFx1ODk4Nlx1NzZENlx1NjVCMFx1NzJCNlx1NjAwMVx1MzAwMiAqL1xuXHRwcml2YXRlIHJldmlzaW9uID0gMDtcblx0cHJpdmF0ZSBjb21taXR0ZWRSZXZpc2lvbiA9IDA7XG5cdC8qKiBcdThERUZcdTVGODQgXHUyMTkyIFx1OEJFNVx1NjU4N1x1NEVGNlx1NjgwN1x1OTg5OFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1OTZDNlx1NTQwOFx1RkYwOG1ldGFkYXRhQ2FjaGUgXHU5QTcxXHU1MkE4XHVGRjBDXHU2MzA5XHU5NzAwXHU1OTMxXHU2NTQ4XHVGRjA5XHUzMDAyICovXG5cdHByaXZhdGUgcmVhZG9ubHkgbm9ybUNhY2hlID0gbmV3IE1hcDxzdHJpbmcsIFNldDxzdHJpbmc+PigpO1xuXHQvKiogXHU4REVGXHU1Rjg0IFx1MjE5MiBcdThCRTVcdTY1ODdcdTRFRjZcdTY3NjFcdTc2RUVcdTc2ODRcdTY3RTVcdTYyN0VcdTdEMjJcdTVGMTVcdUZGMDhcdTk2OEYgZGF0YSBcdTVGRUJcdTcxNjdcdTkxQ0RcdTVFRkFcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSBsb29rdXBDYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBGaWxlTG9va3VwPigpO1xuXHRwcml2YXRlIGxvb2t1cENhY2hlVmVyc2lvbiA9IC0xO1xuXG5cdGNvbnN0cnVjdG9yKHByaXZhdGUgcmVhZG9ubHkgYXBwOiBBcHApIHt9XG5cblx0cHJpdmF0ZSBhZGFwdGVyKCk6IEFkYXB0ZXJXaXRoSU8ge1xuXHRcdC8vIFNBRkVUWTogb2JzaWRpYW4gXHU3QzdCXHU1NzhCXHU1OEYwXHU2NjBFXHU5MUNDIEZpbGVTeXN0ZW1BZGFwdGVyIFx1NTNFQVx1NjZCNFx1OTczMlx1OTBFOFx1NTIwNlx1NjVCOVx1NkNENVx1RkYwQ1xuXHRcdC8vIFx1NEY0NiBleGlzdHMvcmVhZC93cml0ZSBcdTY2MkZcdTVCOThcdTY1QjlcdTY1ODdcdTY4NjNcdTUzMTZcdTc2ODRcdTUxNkNcdTVGMDAgQVBJXHVGRjBDXHU4RkQwXHU4ODRDXHU2NUY2XHU1RkM1XHU3MTM2XHU1QjU4XHU1NzI4XHVGRjFCXG5cdFx0Ly8gXHU4RkQ5XHU5MUNDXHU1M0VBXHU2NjJGXHU2MjhBXHU1OEYwXHU2NjBFXHU2NTM2XHU3QTg0XHU1MjMwXHU2NzJDXHU2M0QyXHU0RUY2XHU1QjlFXHU5NjQ1XHU0RjdGXHU3NTI4XHU3Njg0XHU0RTA5XHU0RTJBXHU2NUI5XHU2Q0Q1XHUzMDAyXG5cdFx0cmV0dXJuIHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyBBZGFwdGVyV2l0aElPO1xuXHR9XG5cblx0b25DaGFuZ2UobGlzdGVuZXI6ICgpID0+IHZvaWQpOiAoKSA9PiB2b2lkIHtcblx0XHR0aGlzLmxpc3RlbmVycy5hZGQobGlzdGVuZXIpO1xuXHRcdHJldHVybiAoKSA9PiB0aGlzLmxpc3RlbmVycy5kZWxldGUobGlzdGVuZXIpO1xuXHR9XG5cblx0cHJpdmF0ZSBub3RpZnkoKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBsaXN0ZW5lciBvZiB0aGlzLmxpc3RlbmVycykgbGlzdGVuZXIoKTtcblx0fVxuXG5cdHByaXZhdGUgZW5xdWV1ZUlPPFQ+KHRhc2s6ICgpID0+IFByb21pc2U8VD4pOiBQcm9taXNlPFQ+IHtcblx0XHRjb25zdCBydW4gPSB0aGlzLmlvQ2hhaW4udGhlbih0YXNrLCB0YXNrKTtcblx0XHR0aGlzLmlvQ2hhaW4gPSBydW4uY2F0Y2goKCkgPT4gdW5kZWZpbmVkKTtcblx0XHRyZXR1cm4gcnVuO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NTM1NVx1OEMwM1x1NjNEMFx1NEVBNFx1NUZFQlx1NzE2N1x1RkYxQXJldiBcdTY2MkYgSU8gXHU1NDJGXHU1MkE4XHU2NUY2XHU3Njg0XHU0RkVFXHU4QkEyXHU1M0Y3XHVGRjBDXHU4MkU1XHU2NzFGXHU5NUY0XHU1REYyXHU2NzA5XHU2NkY0XHU2NUIwXHU3Njg0XHU2M0QwXHU0RUE0XHVGRjBDXG5cdCAqIFx1NjcyQ1x1NkIyMVx1OEJGQlx1NTNENlx1N0VEM1x1Njc5Q1x1NzZGNFx1NjNBNVx1NEY1Q1x1NUU5Rlx1MjAxNFx1MjAxNFx1NjY1QVx1NTIzMFx1NzY4NFx1NjVFN1x1NjU3MFx1NjM2RVx1NkMzOFx1OEZEQ1x1NEUwRFx1ODBGRFx1ODk4Nlx1NzZENlx1NjVCMFx1NUZFQlx1NzE2N1x1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBjb21taXRTbmFwc2hvdChcblx0XHRyZXY6IG51bWJlcixcblx0XHRzbmFwc2hvdDoge1xuXHRcdFx0ZGF0YTogRGVwdGhEYXRhO1xuXHRcdFx0bG9hZEVycm9yOiBzdHJpbmcgfCBudWxsO1xuXHRcdFx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW107XG5cdFx0XHRleGlzdHNPbkRpc2s6IGJvb2xlYW47XG5cdFx0fSxcblx0KTogYm9vbGVhbiB7XG5cdFx0aWYgKHJldiA8IHRoaXMuY29tbWl0dGVkUmV2aXNpb24pIHJldHVybiBmYWxzZTtcblx0XHRjb25zdCBjaGFuZ2VkID1cblx0XHRcdHNlcmlhbGl6ZURlcHRoRGF0YShzbmFwc2hvdC5kYXRhKSAhPT0gc2VyaWFsaXplRGVwdGhEYXRhKHRoaXMuZGF0YSkgfHxcblx0XHRcdHNuYXBzaG90LmxvYWRFcnJvciAhPT0gdGhpcy5sb2FkRXJyb3IgfHxcblx0XHRcdHNuYXBzaG90LmV4aXN0c09uRGlzayAhPT0gdGhpcy5leGlzdHNPbkRpc2sgfHxcblx0XHRcdHNuYXBzaG90LmludmFsaWREZXB0aEtleXMuam9pbihcIlxcblwiKSAhPT0gdGhpcy5pbnZhbGlkRGVwdGhLZXlzLmpvaW4oXCJcXG5cIik7XG5cdFx0dGhpcy5jb21taXR0ZWRSZXZpc2lvbiA9IHJldjtcblx0XHRpZiAoIWNoYW5nZWQpIHJldHVybiBmYWxzZTtcblx0XHR0aGlzLmRhdGEgPSBzbmFwc2hvdC5kYXRhO1xuXHRcdHRoaXMubG9hZEVycm9yID0gc25hcHNob3QubG9hZEVycm9yO1xuXHRcdHRoaXMuaW52YWxpZERlcHRoS2V5cyA9IHNuYXBzaG90LmludmFsaWREZXB0aEtleXM7XG5cdFx0dGhpcy5leGlzdHNPbkRpc2sgPSBzbmFwc2hvdC5leGlzdHNPbkRpc2s7XG5cdFx0dGhpcy52ZXJzaW9uKys7XG5cdFx0dGhpcy5yZWJ1aWxkTG9va3VwQ2FjaGUoKTtcblx0XHR0aGlzLm5vdGlmeSgpO1xuXHRcdHJldHVybiB0cnVlO1xuXHR9XG5cblx0LyoqIFx1OEJGQlx1NTNENlx1NzhDMVx1NzZEOFx1NUY1M1x1NTI0RFx1NTE4NVx1NUJCOVx1RkYwOFx1NEUwRFx1NUI1OFx1NTcyOFx1OEZENFx1NTZERSBudWxsXHVGRjA5XHVGRjFCSU8gXHU5NTE5XHU4QkVGXHU1NDExXHU0RTBBXHU2MjlCXHUzMDAyICovXG5cdHByaXZhdGUgYXN5bmMgcmVhZFJhdygpOiBQcm9taXNlPHN0cmluZyB8IG51bGw+IHtcblx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hZGFwdGVyKCk7XG5cdFx0aWYgKCEoYXdhaXQgYWRhcHRlci5leGlzdHMoREFUQV9GSUxFKSkpIHJldHVybiBudWxsO1xuXHRcdHJldHVybiBhZGFwdGVyLnJlYWQoREFUQV9GSUxFKTtcblx0fVxuXG5cdHByaXZhdGUgc25hcHNob3RGcm9tUmF3KHJhdzogc3RyaW5nIHwgbnVsbCk6IHtcblx0XHRkYXRhOiBEZXB0aERhdGE7XG5cdFx0bG9hZEVycm9yOiBzdHJpbmcgfCBudWxsO1xuXHRcdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xuXHRcdGV4aXN0c09uRGlzazogYm9vbGVhbjtcblx0fSB7XG5cdFx0aWYgKHJhdyA9PT0gbnVsbCkge1xuXHRcdFx0cmV0dXJuIHsgZGF0YToge30sIGxvYWRFcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5czogW10sIGV4aXN0c09uRGlzazogZmFsc2UgfTtcblx0XHR9XG5cdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRyZXR1cm4ge1xuXHRcdFx0ZGF0YTogcGFyc2VkLmRhdGEsXG5cdFx0XHRsb2FkRXJyb3I6IHBhcnNlZC5lcnJvcixcblx0XHRcdGludmFsaWREZXB0aEtleXM6IHBhcnNlZC5pbnZhbGlkRGVwdGhLZXlzLFxuXHRcdFx0ZXhpc3RzT25EaXNrOiB0cnVlLFxuXHRcdH07XG5cdH1cblxuXHQvKiogXHU0RUNFXHU3OEMxXHU3NkQ4XHU5MUNEXHU4QkZCXHU1RTc2XHU2NkY0XHU2NUIwXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3XHVGRjFCXHU0RTBFXHU1MTk5XHU0RThCXHU1MkExXHU1MTcxXHU3NTI4XHU0RTMyXHU4ODRDXHU5NjFGXHU1MjE3XHUzMDAyICovXG5cdHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRyZXR1cm4gdGhpcy5lbnF1ZXVlSU8oYXN5bmMgKCkgPT4ge1xuXHRcdFx0Y29uc3QgcmV2ID0gKyt0aGlzLnJldmlzaW9uO1xuXHRcdFx0bGV0IHJhdzogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdFx0XHRsZXQgaW9FcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdFx0XHR0cnkge1xuXHRcdFx0XHRyYXcgPSBhd2FpdCB0aGlzLnJlYWRSYXcoKTtcblx0XHRcdH0gY2F0Y2ggKGUpIHtcblx0XHRcdFx0aW9FcnJvciA9IGBcdThCRkJcdTUzRDZcdTU5MzFcdThEMjVcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWA7XG5cdFx0XHR9XG5cdFx0XHRpZiAoaW9FcnJvcikge1xuXHRcdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwge1xuXHRcdFx0XHRcdGRhdGE6IHt9LFxuXHRcdFx0XHRcdGxvYWRFcnJvcjogaW9FcnJvcixcblx0XHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBbXSxcblx0XHRcdFx0XHRleGlzdHNPbkRpc2s6IGZhbHNlLFxuXHRcdFx0XHR9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHJhdykpO1xuXHRcdH0pO1xuXHR9XG5cblx0cHJpdmF0ZSByZWJ1aWxkTG9va3VwQ2FjaGUoKTogdm9pZCB7XG5cdFx0dGhpcy5sb29rdXBDYWNoZSA9IG5ldyBNYXAoKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlVmVyc2lvbiA9IHRoaXMudmVyc2lvbjtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjZcdTUxODVcdTY4MDdcdTk4OThcdTc2ODRcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdUZGMDhcdTg4NENcdTUxODUgTWFya2Rvd24gXHU1REYyXHU1MjY1XHU3OUJCXHVGRjA5XHVGRjFCZmlsZSBcdTRFMERcdTVCNThcdTU3MjhcdTYyMTZcdTY1RTBcdTZDRDVcdThCRkJcdTUzRDZcdTY1RjZcdTRFM0FcdTdBN0FcdTk2QzZcdTU0MDhcdTMwMDIgKi9cblx0bm9ybXNGb3JQYXRoKHBhdGg6IHN0cmluZyk6IFJlYWRvbmx5U2V0PHN0cmluZz4ge1xuXHRcdGNvbnN0IGNhY2hlZCA9IHRoaXMubm9ybUNhY2hlLmdldChwYXRoKTtcblx0XHRpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuXHRcdGNvbnN0IG5vcm1zID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cdFx0Y29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0XHRpZiAoZmlsZSkge1xuXHRcdFx0Y29uc3QgY2FjaGUgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlIGFzIFRGaWxlKTtcblx0XHRcdGZvciAoY29uc3QgaCBvZiBjYWNoZT8uaGVhZGluZ3MgPz8gW10pIHtcblx0XHRcdFx0bm9ybXMuYWRkKG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHRoaXMubm9ybUNhY2hlLnNldChwYXRoLCBub3Jtcyk7XG5cdFx0cmV0dXJuIG5vcm1zO1xuXHR9XG5cblx0LyoqIFx1N0IxNFx1OEJCMFx1NTE4NVx1NUJCOS9cdTdGMTNcdTVCNThcdTUzRDhcdTUzMTZcdTU0MEVcdThDMDNcdTc1MjhcdUZGMENcdTRGN0ZcdThCRTVcdTY1ODdcdTRFRjZcdTc2ODRcdTY4MDdcdTk4OThcdTk2QzZcdTU0MDhcdTU5MzFcdTY1NDhcdTMwMDIgKi9cblx0aW52YWxpZGF0ZU5vcm1zKHBhdGg6IHN0cmluZyk6IHZvaWQge1xuXHRcdHRoaXMubm9ybUNhY2hlLmRlbGV0ZShwYXRoKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlVmVyc2lvbiA9IC0xO1xuXHR9XG5cblx0cHJpdmF0ZSBsb29rdXBGb3JQYXRoKHBhdGg6IHN0cmluZyk6IEZpbGVMb29rdXAgfCBudWxsIHtcblx0XHRpZiAodGhpcy5sb29rdXBDYWNoZVZlcnNpb24gIT09IHRoaXMudmVyc2lvbikgdGhpcy5yZWJ1aWxkTG9va3VwQ2FjaGUoKTtcblx0XHRsZXQgbG9va3VwID0gdGhpcy5sb29rdXBDYWNoZS5nZXQocGF0aCk7XG5cdFx0aWYgKGxvb2t1cCkgcmV0dXJuIGxvb2t1cDtcblx0XHRjb25zdCBlbnRyaWVzID0gdGhpcy5kYXRhW3BhdGhdO1xuXHRcdGlmICghZW50cmllcykgcmV0dXJuIG51bGw7XG5cdFx0bG9va3VwID0gYnVpbGRMb29rdXAoZW50cmllcywgdGhpcy5ub3Jtc0ZvclBhdGgocGF0aCkpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGUuc2V0KHBhdGgsIGxvb2t1cCk7XG5cdFx0cmV0dXJuIGxvb2t1cDtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTZFMzJcdTY3RDNcdTVDNDJcdTY3RTVcdThCRTJcdUZGMUFcdTY3RDBcdTY1ODdcdTRFRjZcdTRFMkRcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkMgdGV4dCBcdTc2ODRcdTdCMkMgb2NjdXJyZW5jZSBcdTZCMjFcdTUxRkFcdTczQjBcdTc2ODRcdTZERjFcdTVFQTZcdTMwMDJcblx0ICogXHU0RTI1XHU2ODNDXHU2MzA5IG9jY3VycmVuY2UgXHU1MzM5XHU5MTREXHUyMDE0XHUyMDE0djIgXHU1OTUxXHU3RUE2XHU2NjJGXHUzMDBDXHU2NUUwXHU1NDBFXHU3RjAwXHU5NTJFXHU1M0VBXHU2MzA3XHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHUzMDBEXHVGRjBDXG5cdCAqIFx1N0VERFx1NEUwRFx1ODBGRFx1NTE1Q1x1NUU5NVx1NjdEM1x1ODI3Mlx1NTQwQ1x1NjU4N1x1NjcyQ1x1NzY4NFx1NTE3Nlx1NEVENlx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKi9cblx0bG9va3VwRGVwdGgocGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IERlcHRoIHwgbnVsbCB7XG5cdFx0Y29uc3QgbG9va3VwID0gdGhpcy5sb29rdXBGb3JQYXRoKHBhdGgpO1xuXHRcdGlmICghbG9va3VwKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KG5vcm1hbGl6ZUhlYWRpbmdLZXkodGV4dCkpO1xuXHRcdGlmICghYnlPY2N1cnJlbmNlKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYnlPY2N1cnJlbmNlLmdldChvY2N1cnJlbmNlKSA/PyBudWxsO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJFNVx1NjU4N1x1NEVGNlx1NEUyRFx1NEUwRSBoZWFkaW5nIFx1NjU4N1x1NjcyQyArIG9jY3VycmVuY2UgXHU1QkY5XHU1RTk0XHU3Njg0KipcdTVCOUVcdTk2NDVcdTVCNThcdTUwQThcdTk1MkUqKlx1MzAwMlxuXHQgKiBcdTZFMDVcdTUzNTVcdTkxQ0NcdTUzRUZcdTgwRkRcdThFQkFcdTc3NDBcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdTc2ODRcdTk1MkVcdUZGMDhcdTU5ODJcdTYyNEJcdTUxOTkgYGEgIGJgXHVGRjA5XHVGRjBDXHU1MTk5XHU1MTY1XHU3RjE2XHU4RjkxXHU2NUY2XHU1RkM1XHU5ODdCXG5cdCAqIFx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1MjAxNFx1MjAxNFx1NTQyNlx1NTIxOVx1NjZGNFx1NjVCMFx1NEYxQVx1NjVCMFx1NTg5RVx1NEUwMFx1NEUyQVx1NUU3M1x1ODg0Q1x1OTUyRVx1ODAwQ1x1NjVFN1x1OTUyRVx1OTc1OVx1OUVEOFx1NTkzMVx1NjU0OFx1MzAwMlxuXHQgKiBcdTYyN0VcdTRFMERcdTUyMzBcdTY1RjZcdThGRDRcdTU2REVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDhcdTY1QjBcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDJcblx0ICovXG5cdGNhbm9uaWNhbEtleShwYXRoOiBzdHJpbmcsIG5vcm1hbGl6ZWRUZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IHN0cmluZyB7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplSGVhZGluZ0tleShub3JtYWxpemVkVGV4dCk7XG5cdFx0aWYgKGVudHJpZXMpIHtcblx0XHRcdGNvbnN0IG5vcm1zID0gdGhpcy5ub3Jtc0ZvclBhdGgocGF0aCk7XG5cdFx0XHQvLyBcdTYzOTJcdTVFOEZcdTU0MEVcdTkwNERcdTUzODZcdUZGMUFcdTU5MUFcdTRFMkFcdTk1MkVcdTg5QzRcdTgzMDNcdTUzMTZcdTUyMzBcdTU0MENcdTRFMDBcdTc2RUVcdTY4MDdcdTY1RjZcdTdFRDNcdTY3OUNcdTc4NkVcdTVCOUFcdTYwMjdcdUZGMENcblx0XHRcdC8vIFx1NEUwRFx1NEY5RFx1OEQ1Nlx1NUJGOVx1OEM2MVx1OTUyRVx1NjNEMlx1NTE2NVx1OTg3QVx1NUU4Rlx1RkYwOFx1NTFCN1x1NzBFRFx1NTJBMFx1OEY3RFx1OERFRlx1NUY4NFx1NEUwMFx1ODFGNFx1RkYwOVx1MzAwMlxuXHRcdFx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcykuc29ydCgpKSB7XG5cdFx0XHRcdGNvbnN0IHJlc29sdmVkID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdFx0XHRpZiAocmVzb2x2ZWQudGV4dCA9PT0gbm9ybSAmJiByZXNvbHZlZC5vY2N1cnJlbmNlID09PSBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0cmV0dXJuIGtleTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4gZW50cnlLZXlGb3Iobm9ybSwgb2NjdXJyZW5jZSk7XG5cdH1cblxuXHQvKipcblx0ICogXHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdTRFOEJcdTUyQTFcdUZGMDhcdTRFMzJcdTg4NENcdUZGMDlcdUZGMUFcblx0ICogIDEuIFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NjcwMFx1NjVCMFx1NTE4NVx1NUJCOVx1NUU3Nlx1ODlFM1x1Njc5MFx1RkYxQlxuXHQgKiAgMi4gSlNPTiBcdTYzNUZcdTU3NEYgXHUyMTkyIFx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1RkYwOFx1N0VERFx1NEUwRFx1NzUyOFx1N0E3QVx1NkUwNVx1NTM1NVx1ODk4Nlx1NzZENlx1NTM5Rlx1NjU4N1x1NEVGNlx1RkYwOVx1RkYxQlxuXHQgKiAgMy4gXHU1RTk0XHU3NTI4IGVkaXRzXHVGRjFCXHU3RUQzXHU2NzlDXHU0RTBFXHU3OEMxXHU3NkQ4XHU0RTAwXHU4MUY0XHU2NUY2XHU0RTBEXHU1MTk5XHU3NkQ4XHVGRjFCXG5cdCAqICA0LiBcdTUxOTlcdTc2RDhcdTU0MEVcdTc2RjRcdTYzQTVcdTRFRTVcdTY3MDBcdTY1QjBcdTUxODVcdTVCQjlcdTYzRDBcdTRFQTRcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdG11dGF0ZShcblx0XHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG5cdCk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGNvbnN0IHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0bGV0IGJhc2U6IERlcHRoRGF0YSA9IHt9O1xuXHRcdFx0aWYgKHJhdyAhPT0gbnVsbCkge1xuXHRcdFx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdFx0XHRpZiAocGFyc2VkLmVycm9yKSB7XG5cdFx0XHRcdFx0cmV0dXJuIHtcblx0XHRcdFx0XHRcdG9rOiBmYWxzZSxcblx0XHRcdFx0XHRcdGNoYW5nZWQ6IGZhbHNlLFxuXHRcdFx0XHRcdFx0ZXJyb3I6IGByZWFkaW5nLWRlcHRoLmpzb24gXHU1REYyXHU2MzVGXHU1NzRGXHVGRjA4JHtwYXJzZWQuZXJyb3J9XHVGRjA5XHVGRjBDXHU1REYyXHU2MkQyXHU3RUREXHU1MTk5XHU1MTY1XHU0RUU1XHU1MTREXHU4OTg2XHU3NkQ2XHU1MzlGXHU1OUNCXHU1MTg1XHU1QkI5XHUzMDAyXHU4QkY3XHU1MTQ4XHU2MjRCXHU1REU1XHU0RkVFXHU1OTBEXHU2MjE2XHU1MjIwXHU5NjY0XHU4QkU1XHU2NTg3XHU0RUY2XHUzMDAyYCxcblx0XHRcdFx0XHR9O1xuXHRcdFx0XHR9XG5cdFx0XHRcdGJhc2UgPSBjbG9uZURlcHRoRGF0YShwYXJzZWQuZGF0YSk7XG5cdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRiYXNlID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdFx0XHR9XG5cdFx0XHRhcHBseUVkaXRzKGJhc2UsIGVkaXRzKTtcblx0XHRcdGNvbnN0IHNlcmlhbGl6ZWQgPSBzZXJpYWxpemVEZXB0aERhdGEoYmFzZSk7XG5cdFx0XHRpZiAocmF3ICE9PSBudWxsICYmIHNlcmlhbGl6ZWQgPT09IHJhdykge1xuXHRcdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcocmF3KSk7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0YXdhaXQgdGhpcy5hZGFwdGVyKCkud3JpdGUoREFUQV9GSUxFLCBzZXJpYWxpemVkKTtcblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhzZXJpYWxpemVkKSk7XG5cdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogdHJ1ZSB9O1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqIFx1NjU4N1x1NEVGNi9cdTY1ODdcdTRFRjZcdTU5MzlcdTkxQ0RcdTU0N0RcdTU0MERcdUZGMUFcdTU0MENcdTZCNjVcdTY2RjRcdTY1QjBcdTZFMDVcdTUzNTVcdTRFMkRcdTc2ODRcdThERUZcdTVGODRcdTk1MkVcdTMwMDIgKi9cblx0cmVuYW1lUGF0aChvbGRQYXRoOiBzdHJpbmcsIG5ld1BhdGg6IHN0cmluZyk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGNvbnN0IHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0aWYgKHJhdyA9PT0gbnVsbCkge1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0XHRpZiAocGFyc2VkLmVycm9yKSB7XG5cdFx0XHRcdC8vIFx1NjM1Rlx1NTc0Rlx1NjU4N1x1NEVGNlx1NEUwRFx1NzhCMFx1RkYxQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1NTQwRVx1Njc2MVx1NzZFRVx1NEVDRFx1NTcyOFx1NjVFN1x1OERFRlx1NUY4NFx1RkYwQ1x1NjIxMFx1NEUzQVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTNFRlx1NkUwNVx1NzQwNlx1MzAwMlxuXHRcdFx0XHRyZXR1cm4geyBvazogZmFsc2UsIGNoYW5nZWQ6IGZhbHNlLCBlcnJvcjogcGFyc2VkLmVycm9yIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCByZW1hcHBlZCA9IHJlbWFwUGF0aChwYXJzZWQuZGF0YSwgb2xkUGF0aCwgbmV3UGF0aCk7XG5cdFx0XHRpZiAocmVtYXBwZWQgPT09IHBhcnNlZC5kYXRhKSB7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3Qgc2VyaWFsaXplZCA9IHNlcmlhbGl6ZURlcHRoRGF0YShyZW1hcHBlZCk7XG5cdFx0XHRhd2FpdCB0aGlzLmFkYXB0ZXIoKS53cml0ZShEQVRBX0ZJTEUsIHNlcmlhbGl6ZWQpO1xuXHRcdFx0dGhpcy5ub3JtQ2FjaGUuZGVsZXRlKG9sZFBhdGgpO1xuXHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHNlcmlhbGl6ZWQpKTtcblx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiB0cnVlIH07XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjFBSlNPTiBcdTkxQ0NcdTY3MDlcdThCQjBcdTVGNTVcdUZGMENcdTRGNDZcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdUZGMENcdTYyMTZcdTY1ODdcdTRFRjZcdTUxODVcdTYyN0VcdTRFMERcdTUyMzBcdTVCRjlcdTVFOTRcdTY4MDdcdTk4OThcdTMwMDJcblx0ICogXHU0RjlEXHU4RDU2IG1ldGFkYXRhQ2FjaGVcdUZGMUJcdTdGMTNcdTVCNThcdTY3MkFcdTVDMzFcdTdFRUFcdTc2ODRcdTY1ODdcdTRFRjZcdTRFMERcdTUyMjRcdTZCN0JcdTUyMTFcdTIwMTRcdTIwMTRcblx0ICogXHU1M0VBXHU2NzA5XHU3ODZFXHU1QjlBXHU2MjZCXHU0RTBEXHU1MjMwXHU2ODA3XHU5ODk4XHU2MjREXHU3Qjk3IG1pc3NpbmctaGVhZGluZ1x1MzAwMlxuXHQgKi9cblx0Y29sbGVjdEludmFsaWRFbnRyaWVzKCk6IEludmFsaWRFbnRyeVtdIHtcblx0XHRjb25zdCBvdXQ6IEludmFsaWRFbnRyeVtdID0gW107XG5cdFx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXModGhpcy5kYXRhKSkge1xuXHRcdFx0Y29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0XHRcdGlmICghZmlsZSkge1xuXHRcdFx0XHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdFx0XHRcdG91dC5wdXNoKHsgcGF0aCwga2V5LCBkZXB0aCwgcmVhc29uOiBcIm1pc3NpbmctZmlsZVwiIH0pO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgY2FjaGUgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlIGFzIFRGaWxlKTtcblx0XHRcdGlmICghY2FjaGUpIGNvbnRpbnVlOyAvLyBcdTdGMTNcdTVCNThcdTY3MkFcdTVDMzFcdTdFRUFcdUZGMUFcdTRFMEJcdTZCMjFcdTYyNTNcdTVGMDBcdThCQkVcdTdGNkVcdTk4NzVcdTUxOERcdTc3MEJcdTMwMDJcblx0XHRcdGNvbnN0IGhlYWRpbmdzID0gKGNhY2hlLmhlYWRpbmdzID8/IFtdKSBhcyBIZWFkaW5nQ2FjaGVbXTtcblx0XHRcdGNvbnN0IG5vcm1zID0gbmV3IFNldChoZWFkaW5ncy5tYXAoKGgpID0+IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKSkpO1xuXHRcdFx0Y29uc3QgbWF4T2NjdXJyZW5jZSA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0XHRmb3IgKGNvbnN0IGggb2YgaGVhZGluZ3MpIHtcblx0XHRcdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKTtcblx0XHRcdFx0bWF4T2NjdXJyZW5jZS5zZXQobm9ybSwgKG1heE9jY3VycmVuY2UuZ2V0KG5vcm0pID8/IDApICsgMSk7XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdFx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRcdFx0Y29uc3QgYXZhaWxhYmxlID0gbWF4T2NjdXJyZW5jZS5nZXQodGV4dCkgPz8gMDtcblx0XHRcdFx0aWYgKGF2YWlsYWJsZSA8IG9jY3VycmVuY2UpIHtcblx0XHRcdFx0XHRvdXQucHVzaCh7IHBhdGgsIGtleSwgZGVwdGgsIHJlYXNvbjogXCJtaXNzaW5nLWhlYWRpbmdcIiB9KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4gb3V0O1xuXHR9XG5cblx0LyoqIFx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYxQVx1OEQ3MCBtdXRhdGUgXHU1NDA4XHU1RTc2XHU2RDQxXHU3QTBCXHVGRjBDXHU1M0VBXHU1MjIwXHU5NjY0XHU3ODZFXHU4QkE0XHU3Njg0XHU1OTMxXHU2NTQ4XHU5NTJFXHUzMDAyICovXG5cdGNsZWFudXBJbnZhbGlkRW50cmllcygpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdGNvbnN0IGludmFsaWQgPSB0aGlzLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdGlmIChpbnZhbGlkLmxlbmd0aCA9PT0gMCkgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9KTtcblx0XHRyZXR1cm4gdGhpcy5tdXRhdGUoXG5cdFx0XHRpbnZhbGlkLm1hcCgoZW50cnkpID0+ICh7IHBhdGg6IGVudHJ5LnBhdGgsIGtleTogZW50cnkua2V5LCBkZXB0aDogbnVsbCB9KSksXG5cdFx0KTtcblx0fVxufVxuIiwgIi8qKlxuICogXHU4RkMxXHU3OUZCXHVGRjFBXHU2MjZCXHU2M0NGXHU1MTY4IHZhdWx0IFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NzY4NCAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHVGRjBDXHU3NTFGXHU2MjEwXHU2RTA1XHU1MzU1XHU2NzYxXHU3NkVFXHVGRjFCXG4gKiBcdTc4NkVcdThCQTRcdTU0MEVcdTU5MDdcdTRFRkRcdTUzOUZcdTY1ODdcdTRFRjZcdTMwMDFcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTMwMDFcdTYyOEFcdTY3NjFcdTc2RUVcdTU0MDhcdTVFNzZcdThGREIgcmVhZGluZy1kZXB0aC5qc29uXHUzMDAyXG4gKiBcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTU3MjggdmF1bHQgXHU2ODM5XHU3NkVFXHU1RjU1IHJlYWRpbmctZGVwdGgtYmFja3VwLzxcdTY1RjZcdTk1RjRcdTYyMzM+LyBcdTRFMEJcdUZGMENcdTRGRERcdTc1NTlcdTUzOUZcdThERUZcdTVGODRcdTdFRDNcdTY3ODRcdTMwMDJcbiAqXG4gKiBcdTUxNzNcdTk1MkVcdTZCNjNcdTc4NkVcdTYwMjdcdTdFQTZcdTY3NUZcdUZGMDhyZXZpZXdlciBcdTU5MERcdTczQjBcdTU0MEVcdTRGRUVcdTU5MERcdUZGMDlcdUZGMUFcbiAqICAtIFx1NTkwN1x1NEVGRFx1NEUwRVx1NjUzOVx1NTE5OVx1NUZDNVx1OTg3Qlx1OEJGQlx1NTQwQ1x1NEUwMFx1NEVGRFx1NTE4NVx1NUJCOVx1RkYwOFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1RkYwOVx1RkYwQ1x1NTQyNlx1NTIxOVx1NTkwN1x1NEVGRFx1NEUwRFx1NjYyRlx1ODhBQlx1NjUzOVx1NTI0RFx1NzY4NFx1NzcxRlx1OEVBQlx1RkYxQlxuICogIC0gcmVtb3ZlZEtleXMgXHU1M0VBXHU1NzI4IHZhdWx0Lm1vZGlmeSBcdTYyMTBcdTUyOUZcdTU0MEVcdThCQjBcdTVGNTVcdUZGMENcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY3NjFcdTc2RUVcdTdFRERcdTRFMERcdThGREJcdTZFMDVcdTUzNTVcdUZGMUJcbiAqICAtIFx1NjI2Qlx1NjNDRlx1RkYwOGRyeS1ydW5cdUZGMDlcdTRFMEVcdTYyNjdcdTg4NENcdTRFNEJcdTk1RjRcdTY1ODdcdTRFRjZcdTUzRUZcdTgwRkRcdTg4QUJcdTdGMTZcdThGOTFcdUZGMUFcdTYyNjdcdTg4NENcdTY1RjZcdTVCRjlcdTZCQ0ZcdTRFMkFcdTY1ODdcdTRFRjZcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdUZGMENcbiAqICAgIFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1NEUwRSBkcnktcnVuIFx1NTQ3RFx1NEUyRFx1NEUwRFx1NEUwMFx1ODFGNFx1NzY4NFx1Njc2MVx1NzZFRVx1OERGM1x1OEZDN1x1NUU3Nlx1NjJBNVx1NTQ0QVx1RkYxQlxuICogIC0gXHU2MjZCXHU2M0NGXHU1RkM1XHU5ODdCXHU2MzkyXHU5NjY0XHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU4MUVBXHU4RUFCXHVGRjBDXHU1NDI2XHU1MjE5XHU0RThDXHU2QjIxXHU4RkMxXHU3OUZCXHU0RjFBXHU2NTM5XHU1MTk5XHU2NUU3XHU1OTA3XHU0RUZEXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBURmlsZSB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBTY2FuTWF0Y2ggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuQ2xlYW5IZWFkaW5ncywgc2Nhbk1pZ3JhdGlvblRhZ3MgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5leHBvcnQgeyBzY2FuTWlncmF0aW9uVGFncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uVGFnSGl0IH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuXG5leHBvcnQgY29uc3QgQkFDS1VQX1JPT1QgPSBcInJlYWRpbmctZGVwdGgtYmFja3VwXCI7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uQ29sbGlzaW9uIHtcblx0cGF0aDogc3RyaW5nO1xuXHRrZXk6IHN0cmluZztcblx0LyoqIFx1OEJFNVx1OTUyRVx1NjMwOVx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1OEJFRFx1NEU0OVx1NEYxQVx1N0VEMVx1NTIzMFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1MzAwMiAqL1xuXHRiYXNlOiBzdHJpbmc7XG5cdG9jY3VycmVuY2U6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25TY2FuIHtcblx0aGl0czogTWlncmF0aW9uVGFnSGl0W107XG5cdC8qKiBcdTY3MDlcdTU0N0RcdTRFMkRcdTY4MDdcdTdCN0VcdTc2ODRcdTY1ODdcdTRFRjZcdTY1NzBcdTMwMDIgKi9cblx0ZmlsZUNvdW50OiBudW1iZXI7XG5cdGludGVuc2l2ZUNvdW50OiBudW1iZXI7XG5cdHNraW1Db3VudDogbnVtYmVyO1xuXHRtYXRjaGVzOiBTY2FuTWF0Y2hbXTtcblx0LyoqIFx1NEYxQVx1NEUwRVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1NjQ5RVx1OTUyRVx1NzY4NFx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1RkYwOHgjTiBcdTU0MENcdTY1RjZcdTY2MkYgeCBcdTc2ODRcdTdCMkMgTiBcdTZCMjFcdTRFMEVcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdUZGMDlcdTIwMTRcdTIwMTRcdTU0MDhcdTVFNzZcdTY1RjZcdThERjNcdThGQzdcdTMwMDIgKi9cblx0Y29sbGlzaW9uczogTWlncmF0aW9uQ29sbGlzaW9uW107XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTUxNjggdmF1bHQgXHU3Njg0XHU4RkMxXHU3OUZCXHU1MDE5XHU5MDA5XHUzMDAyXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHU3Njg0XHU2NTg3XHU0RUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHVGRjFCXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU2QzM4XHU0RTBEXHU2MjZCXHU2M0NGXHUzMDAyICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2NhblZhdWx0Rm9yTWlncmF0aW9uKGFwcDogQXBwKTogUHJvbWlzZTxNaWdyYXRpb25TY2FuPiB7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGNvbnN0IGZpbGVzID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cdC8vIFx1NjI2Qlx1NjNDRlx1OTYzNlx1NkJCNVx1NUMzMVx1N0YxM1x1NUI1OFx1NTE4NVx1NUJCOVx1RkYxQVx1NjQ5RVx1OTUyRVx1NjhDMFx1NkQ0Qlx1NEUwRVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OTBGRFx1ODk4MVx1NzUyOFx1RkYwQ1x1OTA3Rlx1NTE0RFx1NEU4Q1x1NkIyMVx1OEJGQlx1NTNENlx1MzAwMlxuXHRjb25zdCBjb250ZW50c0J5UGF0aCA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdGZvciAoY29uc3QgZmlsZSBvZiBhcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpKSB7XG5cdFx0aWYgKGZpbGUucGF0aCA9PT0gQkFDS1VQX1JPT1QgfHwgZmlsZS5wYXRoLnN0YXJ0c1dpdGgoYCR7QkFDS1VQX1JPT1R9L2ApKSB7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0bGV0IGNvbnRlbnQ6IHN0cmluZztcblx0XHR0cnkge1xuXHRcdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUpO1xuXHRcdH0gY2F0Y2gge1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZpbGVIaXRzID0gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudCwgZmlsZS5wYXRoKTtcblx0XHRpZiAoZmlsZUhpdHMubGVuZ3RoID4gMCkge1xuXHRcdFx0aGl0cy5wdXNoKC4uLmZpbGVIaXRzKTtcblx0XHRcdGZpbGVzLmFkZChmaWxlLnBhdGgpO1xuXHRcdFx0Y29udGVudHNCeVBhdGguc2V0KGZpbGUucGF0aCwgY29udGVudCk7XG5cdFx0fVxuXHR9XG5cdGxldCBpbnRlbnNpdmVDb3VudCA9IDA7XG5cdGxldCBza2ltQ291bnQgPSAwO1xuXHRjb25zdCBtYXRjaGVzOiBTY2FuTWF0Y2hbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKGhpdC5kZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaW50ZW5zaXZlQ291bnQrKztcblx0XHRlbHNlIHNraW1Db3VudCsrO1xuXHRcdG1hdGNoZXMucHVzaCh7IHBhdGg6IGhpdC5wYXRoLCBrZXk6IGhpdC5rZXksIGRlcHRoOiBoaXQuZGVwdGggfSk7XG5cdH1cblx0Ly8gXHU2NDlFXHU5NTJFXHU2OEMwXHU2RDRCXHVGRjFBXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFIHgjTiBcdTc2ODQgI04gXHU2NzY1XHU4MUVBXHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHUzMDAxXHU0RTE0XHU2NTg3XHU0RUY2XHU0RTJEXHU4RkQ4XHU1QjU4XHU1NzI4XHU1QjU3XHU5NzYyXHU1NDBDXHU1NDBEXHU2ODA3XHU5ODk4XHU2NUY2XHVGRjBDXG5cdC8vIFx1NkQ4OFx1NkI2N1x1ODlDNFx1NTIxOVx1RkYwOFx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1NEYxOFx1NTE0OFx1RkYwOVx1OEJBOVx1NUI4M1x1NkMzOFx1OEZEQ1x1N0VEMVx1NTIzMCB4XHUyMDE0XHUyMDE0XHU1MTk5XHU1MTY1XHU1MzczXHU5NTE5XHU3RUQxXHVGRjBDXHU1RkM1XHU5ODdCXHU4REYzXHU4RkM3XHUzMDAyXG5cdC8vIFx1NTQ3RFx1NEUyRFx1NjcyQ1x1OEVBQlx1NUMzMVx1NjYyRlx1OTBBM1x1NEUyQVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1RkYwOGtleUZyb21PY2N1cnJlbmNlPWZhbHNlXHVGRjA5XHU2NUY2XHU2NUUwXHU2QjY3XHU0RTQ5XHVGRjBDXHU0RTBEXHU3Qjk3XHU2NDlFXHU5NTJFXHUzMDAyXG5cdGNvbnN0IGNvbGxpc2lvbnM6IE1pZ3JhdGlvbkNvbGxpc2lvbltdID0gW107XG5cdGNvbnN0IHN1ZmZpeFJlID0gL14oLiopIyhcXGQrKSQvO1xuXHRmb3IgKGNvbnN0IGZpbGVQYXRoIG9mIGZpbGVzKSB7XG5cdFx0Y29uc3QgZmlsZUhpdHMgPSBoaXRzLmZpbHRlcigoaCkgPT4gaC5wYXRoID09PSBmaWxlUGF0aCk7XG5cdFx0Y29uc3QgY29udGVudCA9IGNvbnRlbnRzQnlQYXRoLmdldChmaWxlUGF0aCk7XG5cdFx0aWYgKHR5cGVvZiBjb250ZW50ICE9PSBcInN0cmluZ1wiKSBjb250aW51ZTtcblx0XHRjb25zdCBsaXRlcmFsTm9ybXMgPSBuZXcgU2V0KFxuXHRcdFx0c2NhbkNsZWFuSGVhZGluZ3MoY29udGVudCkubWFwKChyb3cpID0+IHJvdy5jbGVhbk5vcm1hbGl6ZWQpLFxuXHRcdCk7XG5cdFx0Zm9yIChjb25zdCBoaXQgb2YgZmlsZUhpdHMpIHtcblx0XHRcdGlmICghaGl0LmtleUZyb21PY2N1cnJlbmNlKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IG0gPSBzdWZmaXhSZS5leGVjKGhpdC5rZXkpO1xuXHRcdFx0aWYgKCFtKSBjb250aW51ZTtcblx0XHRcdGlmIChsaXRlcmFsTm9ybXMuaGFzKGhpdC5rZXkpKSB7XG5cdFx0XHRcdGNvbGxpc2lvbnMucHVzaCh7XG5cdFx0XHRcdFx0cGF0aDogaGl0LnBhdGgsXG5cdFx0XHRcdFx0a2V5OiBoaXQua2V5LFxuXHRcdFx0XHRcdGJhc2U6IG1bMV0sXG5cdFx0XHRcdFx0b2NjdXJyZW5jZTogcGFyc2VJbnQobVsyXSwgMTApLFxuXHRcdFx0XHR9KTtcblx0XHRcdH1cblx0XHR9XG5cdH1cblx0cmV0dXJuIHtcblx0XHRoaXRzLFxuXHRcdGZpbGVDb3VudDogZmlsZXMuc2l6ZSxcblx0XHRpbnRlbnNpdmVDb3VudCxcblx0XHRza2ltQ291bnQsXG5cdFx0bWF0Y2hlcyxcblx0XHRjb2xsaXNpb25zLFxuXHR9O1xufVxuXG5mdW5jdGlvbiB0aW1lc3RhbXAoKTogc3RyaW5nIHtcblx0Y29uc3QgZCA9IG5ldyBEYXRlKCk7XG5cdGNvbnN0IHBhZCA9IChuOiBudW1iZXIpOiBzdHJpbmcgPT4gU3RyaW5nKG4pLnBhZFN0YXJ0KDIsIFwiMFwiKTtcblx0cmV0dXJuIChcblx0XHRgJHtkLmdldEZ1bGxZZWFyKCl9JHtwYWQoZC5nZXRNb250aCgpICsgMSl9JHtwYWQoZC5nZXREYXRlKCkpfWAgK1xuXHRcdGAtJHtwYWQoZC5nZXRIb3VycygpKX0ke3BhZChkLmdldE1pbnV0ZXMoKSl9JHtwYWQoZC5nZXRTZWNvbmRzKCkpfWBcblx0KTtcbn1cblxuaW50ZXJmYWNlIEFkYXB0ZXJXaXRoSU8ge1xuXHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdHdyaXRlKHBhdGg6IHN0cmluZywgZGF0YTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcblx0bWtkaXIocGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25BcHBseVJlc3VsdCB7XG5cdGJhY2t1cERpcjogc3RyaW5nO1xuXHRiYWNrZWRVcEZpbGVzOiBudW1iZXI7XG5cdG1vZGlmaWVkRmlsZXM6IG51bWJlcjtcblx0cmVtb3ZlZFRhZ3M6IG51bWJlcjtcblx0LyoqIFx1NjgwN1x1N0I3RVx1NjIxMFx1NTI5Rlx1NTIyMFx1OTY2NFx1NzY4NFx1ODg0Q1x1RkYxQWAke3BhdGh9OiR7bGluZX1gXHVGRjBDXHU0RjlCXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU3Q0JFXHU3ODZFXHU4RkM3XHU2RUU0XHUzMDAyICovXG5cdHJlbW92ZWRLZXlzOiBTZXQ8c3RyaW5nPjtcblx0LyoqIFx1NTIyMFx1OTY2NFx1NjIxMFx1NTI5Rlx1NzY4NFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1RkYwOFx1NzUyOFx1NEU4RVx1NTQwOFx1NUU3Nlx1NkUwNVx1NTM1NVx1RkYxQlx1ODg0Q1x1NTNGN1x1NEUwRVx1OTUyRVx1NjMwOVx1NjI2N1x1ODg0Q1x1NjVGNlx1NzY4NFx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1OEJBMVx1N0I5N1x1RkYwOVx1MzAwMiAqL1xuXHRhcHBsaWVkSGl0czogTWlncmF0aW9uVGFnSGl0W107XG5cdC8qKiBcdTYyNjdcdTg4NENcdTY1RjZcdTU0MDRcdTY1ODdcdTRFRjZcdTc2ODRcdTY1QjBcdTlDOUNcdTUxODVcdTVCQjlcdUZGMDhcdThGQzFcdTc5RkJcdTUyNERcdTVGRUJcdTcxNjdcdUZGMENcdTc1MjhcdTRFOEVcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdThCQTFcdTdCOTdcdUZGMUJcdTRFQzVcdTU0MkJcdTVCOUVcdTk2NDVcdTUzQzJcdTRFMEVcdTU5MDRcdTc0MDZcdTc2ODRcdTY1ODdcdTRFRjZcdUZGMDlcdTMwMDIgKi9cblx0ZnJlc2hDb250ZW50czogTWFwPHN0cmluZywgc3RyaW5nPjtcblx0LyoqIFx1NjUzOVx1NTE5OVx1NjIxMFx1NTI5Rlx1NTQwRVx1NTQwNFx1NjU4N1x1NEVGNlx1NzY4NFx1NjcwMFx1N0VDOFx1NTE4NVx1NUJCOVx1RkYwOFx1NzUyOFx1NEU4RVx1NjMwOVx1NjcwMFx1N0VDOFx1NjU4N1x1NjcyQ1x1NEUxNlx1NzU0Q1x1OEJBMVx1N0I5N1x1NTQwOFx1NUU3Nlx1OTUyRVx1RkYwOVx1MzAwMiAqL1xuXHRmaW5hbENvbnRlbnRzOiBNYXA8c3RyaW5nLCBzdHJpbmc+O1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1NDBFXHU2NTg3XHU0RUY2XHU4OEFCXHU2NTM5XHU1MkE4XHU1QkZDXHU4MUY0XHU4REYzXHU4RkM3XHU3Njg0XHU2NzYxXHU3NkVFXHU2NTcwXHUzMDAyICovXG5cdHN0YWxlU2tpcHBlZDogbnVtYmVyO1xuXHRlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG4vKiogXHU5MDEwXHU3RUE3XHU1MjFCXHU1RUZBXHU3NkVFXHU1RjU1XHVGRjFBXHU0RTBEXHU0RjlEXHU4RDU2IGFkYXB0ZXIubWtkaXIgXHU2NjJGXHU1NDI2XHU5MDEyXHU1RjUyXHU3Njg0XHU1QjlFXHU3M0IwXHU3RUM2XHU4MjgyXHUzMDAyICovXG5hc3luYyBmdW5jdGlvbiBlbnN1cmVEaXIoYWRhcHRlcjogQWRhcHRlcldpdGhJTywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG5cdGNvbnN0IHBhcnRzID0gcGF0aC5zcGxpdChcIi9cIikuZmlsdGVyKChwKSA9PiBwLmxlbmd0aCA+IDApO1xuXHRsZXQgY3VycmVudCA9IFwiXCI7XG5cdGZvciAoY29uc3QgcGFydCBvZiBwYXJ0cykge1xuXHRcdGN1cnJlbnQgPSBjdXJyZW50Lmxlbmd0aCA9PT0gMCA/IHBhcnQgOiBgJHtjdXJyZW50fS8ke3BhcnR9YDtcblx0XHRpZiAoIShhd2FpdCBhZGFwdGVyLmV4aXN0cyhjdXJyZW50KSkpIHtcblx0XHRcdGF3YWl0IGFkYXB0ZXIubWtkaXIoY3VycmVudCk7XG5cdFx0fVxuXHR9XG59XG5cbi8qKiBcdTRFMjRcdTRFMkFcdTU0N0RcdTRFMkRcdTY2MkZcdTU0MjZcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTY3NjFcdThGQzFcdTc5RkJcdTY3NjFcdTc2RUVcdUZGMDhcdTg4NENcdTUzRjcgKyBcdTZERjFcdTVFQTYgKyBcdTk1MkVcdUZGMDlcdTMwMDIgKi9cbmZ1bmN0aW9uIHNhbWVIaXQoYTogTWlncmF0aW9uVGFnSGl0LCBiOiBNaWdyYXRpb25UYWdIaXQpOiBib29sZWFuIHtcblx0cmV0dXJuIGEubGluZSA9PT0gYi5saW5lICYmIGEuZGVwdGggPT09IGIuZGVwdGggJiYgYS5rZXkgPT09IGIua2V5ICYmIGEucmF3TGluZSA9PT0gYi5yYXdMaW5lO1xufVxuXG4vKipcbiAqIFx1NjI2N1x1ODg0Q1x1OEZDMVx1NzlGQlx1NzY4NFx1NjU4N1x1NEVGNlx1NEZBN1x1NjRDRFx1NEY1Q1x1RkYxQVx1NTkwN1x1NEVGRCBcdTIxOTIgXHU5MDEwXHU2NTg3XHU0RUY2XHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU4ODRDXHU1QzNFXHUzMDAyXG4gKiBcdTZCQ0ZcdTRFMkFcdTY1ODdcdTRFRjZcdTUzRUFcdThCRkJcdTRFMDBcdTZCMjFcdUZGMUFcdTU5MDdcdTRFRkRcdTc2ODRcdTVGRUJcdTcxNjdcdTRFMEVcdTY1MzlcdTUxOTlcdTc2ODRcdTVFOTVcdTY3MkNcdTY2MkZcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdUZGMENcbiAqIFx1NEUwRFx1NUI1OFx1NTcyOFx1MzAwQ1x1NTkwN1x1NEVGRCBBIFx1NzI0OFx1NjcyQ1x1MzAwMVx1NTE5OVx1NTE2NSBCIFx1NzI0OFx1NjcyQ1x1MzAwRFx1NzY4NFx1N0E5N1x1NTNFM1x1MzAwMlxuICogXHU4RkQ0XHU1NkRFXHU5NTE5XHU4QkVGXHU1MjE3XHU4ODY4XHU4MDBDXHU0RTBEXHU2NjJGXHU2MjlCXHU1MUZBXHUyMDE0XHUyMDE0XHU5MEU4XHU1MjA2XHU2NTg3XHU0RUY2XHU1OTMxXHU4RDI1XHU2NUY2XHU1MTc2XHU0RjU5XHU2NTg3XHU0RUY2XHU3RUU3XHU3RUVEXHVGRjFCXG4gKiBcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTc1MzEgbWFpbi50cyBcdTc1MjggYXBwbGllZEhpdHMgXHU2MjY3XHU4ODRDXHUzMDAyXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZW1vdmVUYWdzV2l0aEJhY2t1cChcblx0YXBwOiBBcHAsXG5cdGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdLFxuKTogUHJvbWlzZTxNaWdyYXRpb25BcHBseVJlc3VsdD4ge1xuXHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NzZGOFx1NTQwQ1x1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkL3dyaXRlL21rZGlyIFx1NjYyRlxuXHQvLyBcdTVCOThcdTY1QjlcdTY1ODdcdTY4NjNcdTUzMTYgQVBJXHVGRjFCbWtkaXIgXHU3NTI4XHU0RThFXHU1MjFCXHU1RUZBXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHUzMDAyXG5cdGNvbnN0IGFkYXB0ZXIgPSBhcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIEFkYXB0ZXJXaXRoSU87XG5cdGNvbnN0IGJhY2t1cERpciA9IGAke0JBQ0tVUF9ST09UfS8ke3RpbWVzdGFtcCgpfWA7XG5cdGNvbnN0IHJlc3VsdDogTWlncmF0aW9uQXBwbHlSZXN1bHQgPSB7XG5cdFx0YmFja3VwRGlyLFxuXHRcdGJhY2tlZFVwRmlsZXM6IDAsXG5cdFx0bW9kaWZpZWRGaWxlczogMCxcblx0XHRyZW1vdmVkVGFnczogMCxcblx0XHRyZW1vdmVkS2V5czogbmV3IFNldDxzdHJpbmc+KCksXG5cdFx0YXBwbGllZEhpdHM6IFtdLFxuXHRcdGZyZXNoQ29udGVudHM6IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCksXG5cdFx0ZmluYWxDb250ZW50czogbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKSxcblx0XHRzdGFsZVNraXBwZWQ6IDAsXG5cdFx0ZXJyb3JzOiBbXSxcblx0fTtcblxuXHRjb25zdCBieVBhdGggPSBuZXcgTWFwPHN0cmluZywgTWlncmF0aW9uVGFnSGl0W10+KCk7XG5cdGZvciAoY29uc3QgaGl0IG9mIGhpdHMpIHtcblx0XHRpZiAoIWJ5UGF0aC5oYXMoaGl0LnBhdGgpKSBieVBhdGguc2V0KGhpdC5wYXRoLCBbXSk7XG5cdFx0YnlQYXRoLmdldChoaXQucGF0aCk/LnB1c2goaGl0KTtcblx0fVxuXG5cdGZvciAoY29uc3QgW3BhdGgsIGZpbGVIaXRzXSBvZiBieVBhdGgpIHtcblx0XHRhd2FpdCBhcHBseVRvRmlsZShhcHAsIGFkYXB0ZXIsIGJhY2t1cERpciwgcGF0aCwgZmlsZUhpdHMsIHJlc3VsdCk7XG5cdH1cblx0cmV0dXJuIHJlc3VsdDtcbn1cblxuLyoqIFx1NTkwNFx1NzQwNlx1NTM1NVx1NEUyQVx1NjU4N1x1NEVGNlx1RkYxQVx1OEJGQlx1NTNENlx1NEUwMFx1NkIyMSBcdTIxOTIgXHU5MUNEXHU2MjZCXHU2ODIxXHU5QThDIFx1MjE5MiBcdTU5MDdcdTRFRkQgXHUyMTkyIFx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1MzAwMlx1OTUxOVx1OEJFRlx1NTNFQVx1NTE2NSByZXN1bHRcdUZGMENcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmFzeW5jIGZ1bmN0aW9uIGFwcGx5VG9GaWxlKFxuXHRhcHA6IEFwcCxcblx0YWRhcHRlcjogQWRhcHRlcldpdGhJTyxcblx0YmFja3VwRGlyOiBzdHJpbmcsXG5cdHBhdGg6IHN0cmluZyxcblx0ZmlsZUhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdLFxuXHRyZXN1bHQ6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0LFxuKTogUHJvbWlzZTx2b2lkPiB7XG5cdGNvbnN0IGZpbGUgPSBhcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRpZiAoIWZpbGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdUZGMENcdThERjNcdThGQzdgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHQvLyBcdTUzNTVcdTZCMjFcdThCRkJcdTUzRDZcdUZGMUFcdTU5MDdcdTRFRkRcdTRFMEVcdTY1MzlcdTUxOTlcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdTVGRUJcdTcxNjdcdTMwMDJcblx0bGV0IGNvbnRlbnQ6IHN0cmluZztcblx0dHJ5IHtcblx0XHRjb250ZW50ID0gYXdhaXQgYXBwLnZhdWx0LnJlYWQoZmlsZSBhcyBURmlsZSk7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdThCRkJcdTUzRDZcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOVx1RkYwQ1x1OERGM1x1OEZDN2ApO1xuXHRcdHJldHVybjtcblx0fVxuXG5cdC8vIGRyeS1ydW4gXHU0RTRCXHU1NDBFXHU2NTg3XHU0RUY2XHU1M0VGXHU4MEZEXHU4OEFCXHU3RjE2XHU4RjkxXHU4RkM3XHVGRjFBXHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHVGRjBDXHU5MDEwXHU2NzYxXHU2QkQ0XHU1QkY5XHUzMDAyXG5cdC8vIFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1N0YzQS9cdTUzRDhcdTc2ODRcdTY3NjFcdTc2RUVcdThERjNcdThGQzdcdUZGMDhcdTRFMERcdTUyMjBcdTY4MDdcdTdCN0VcdTRFNUZcdTRFMERcdThGREJcdTZFMDVcdTUzNTVcdUZGMDlcdUZGMUJcblx0Ly8gXHU0RTAwXHU4MUY0XHU2NzYxXHU3NkVFXHU3Njg0XHU4ODRDXHU1M0Y3XHUzMDAxXHU5NTJFXHUzMDAxb2NjdXJyZW5jZSBcdTRFRTVcdTY1QjBcdTlDOUNcdTYyNkJcdTYzQ0ZcdTRFM0FcdTUxQzZcdTMwMDJcblx0Y29uc3QgZnJlc2hIaXRzID0gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudCwgcGF0aCk7XG5cdGNvbnN0IHVzYWJsZTogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Zm9yIChjb25zdCBzdGFsZSBvZiBmaWxlSGl0cykge1xuXHRcdGNvbnN0IGZyZXNoID0gZnJlc2hIaXRzLmZpbmQoKGgpID0+IHNhbWVIaXQoaCwgc3RhbGUpKTtcblx0XHRpZiAoZnJlc2gpIHtcblx0XHRcdHVzYWJsZS5wdXNoKGZyZXNoKTtcblx0XHR9IGVsc2Uge1xuXHRcdFx0cmVzdWx0LnN0YWxlU2tpcHBlZCsrO1xuXHRcdFx0cmVzdWx0LmVycm9ycy5wdXNoKFxuXHRcdFx0XHRgJHtwYXRofToke3N0YWxlLmxpbmUgKyAxfSBcdTYyNkJcdTYzQ0ZcdTU0MEVcdTUxODVcdTVCQjlcdTVERjJcdTUzRDhcdTUzMTZcdUZGMENcdThCRTVcdTY3NjFcdThERjNcdThGQzdcdUZGMDhcdTUzRUZcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdUZGMDlgLFxuXHRcdFx0KTtcblx0XHR9XG5cdH1cblx0aWYgKHVzYWJsZS5sZW5ndGggPT09IDApIHJldHVybjtcblx0cmVzdWx0LmZyZXNoQ29udGVudHMuc2V0KHBhdGgsIGNvbnRlbnQpO1xuXG5cdHRyeSB7XG5cdFx0Ly8gXHU1OTA3XHU0RUZEXHU0RkREXHU3NTU5XHU1MzlGXHU3NkVFXHU1RjU1XHU3RUQzXHU2Nzg0XHVGRjFCXHU1RkVCXHU3MTY3XHU1QzMxXHU2NjJGXHU1MzczXHU1QzA2XHU4OEFCXHU2NTM5XHU1MTk5XHU3Njg0XHU1MTg1XHU1QkI5XHU2NzJDXHU4RUFCXHUzMDAyXG5cdFx0Y29uc3QgYmFja3VwUGF0aCA9IGAke2JhY2t1cERpcn0vJHtwYXRofWA7XG5cdFx0Y29uc3QgcGFyZW50ID0gYmFja3VwUGF0aC5zbGljZSgwLCBiYWNrdXBQYXRoLmxhc3RJbmRleE9mKFwiL1wiKSk7XG5cdFx0YXdhaXQgZW5zdXJlRGlyKGFkYXB0ZXIsIHBhcmVudCk7XG5cdFx0YXdhaXQgYWRhcHRlci53cml0ZShiYWNrdXBQYXRoLCBjb250ZW50KTtcblx0XHRyZXN1bHQuYmFja2VkVXBGaWxlcysrO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU1OTA3XHU0RUZEXHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlcdUZGMENcdThCRTVcdTY1ODdcdTRFRjZcdThERjNcdThGQzdcdTRFMERcdTY1MzlgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHR0cnkge1xuXHRcdGNvbnN0IGxpbmVzID0gY29udGVudC5zcGxpdChcIlxcblwiKTtcblx0XHRjb25zdCBwZW5kaW5nOiBNaWdyYXRpb25UYWdIaXRbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgZnJlc2ggb2YgdXNhYmxlKSB7XG5cdFx0XHQvLyBcdTYyNkJcdTYzQ0ZcdTVDNDJcdTc2ODQgcmF3TGluZS9saW5lV2l0aG91dFRhZyBcdTVERjJcdTUzQkIgXFxyXHVGRjFCc3BsaXQgXHU1NDBFXHU3Njg0XHU1MzlGXHU1OUNCXHU4ODRDXHU1M0VGXHU4MEZEXHU1RTI2IFxcclx1RkYwOENSTEYgXHU2NTg3XHU0RUY2XHVGRjA5XHVGRjBDXG5cdFx0XHQvLyBcdTZCRDRcdTVCRjlcdTRFMEVcdTY2RkZcdTYzNjJcdTkwRkRcdTYzMDlcdTUzQkIgXFxyIFx1NTNFM1x1NUY4NFx1MzAwMVx1NTE5OVx1NTZERVx1NjVGNlx1NjI4QVx1NTM5Rlx1ODg0Q1x1NzY4NCBcXHIgXHU4ODY1XHU1NkRFXHU1M0JCXHVGRjBDXHU0RTBEXHU5ODdBXHU0RkJGXHU2NTM5XHU1M0Q4XHU2NTg3XHU0RUY2XHU2MzYyXHU4ODRDXHU5OENFXHU2ODNDXHUzMDAyXG5cdFx0XHRjb25zdCBvcmlnaW5hbExpbmUgPSBsaW5lc1tmcmVzaC5saW5lXTtcblx0XHRcdGNvbnN0IHRyYWlsaW5nQ3IgPSBvcmlnaW5hbExpbmUuZW5kc1dpdGgoXCJcXHJcIikgPyBcIlxcclwiIDogXCJcIjtcblx0XHRcdGlmIChvcmlnaW5hbExpbmUucmVwbGFjZSgvXFxyKyQvLCBcIlwiKSAhPT0gZnJlc2gucmF3TGluZSkge1xuXHRcdFx0XHQvLyBcdTUzNTVcdTZCMjFcdThCRkJcdTUzRDZcdTc2ODRcdTUxODVcdTVCQjlcdTRFMERcdTVFOTRcdTUxOERcdTUzRDhcdTUzMTZcdUZGMUJcdTk2MzJcdTVGQTFcdTYwMjdcdTRGRERcdTc1NTlcdTY4MjFcdTlBOENcdUZGMENcdTU5MzFcdThEMjVcdTUzRUFcdTVGNzFcdTU0Q0RcdThCRTVcdTg4NENcdTMwMDJcblx0XHRcdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9OiR7ZnJlc2gubGluZSArIDF9IFx1ODg0Q1x1NTE4NVx1NUJCOVx1NUYwMlx1NUUzOFx1RkYwQ1x1OEJFNVx1NjgwN1x1N0I3RVx1NjcyQVx1NTIyMFx1OTY2NGApO1xuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGxpbmVzW2ZyZXNoLmxpbmVdID0gZnJlc2gubGluZVdpdGhvdXRUYWcgKyB0cmFpbGluZ0NyO1xuXHRcdFx0cGVuZGluZy5wdXNoKGZyZXNoKTtcblx0XHR9XG5cdFx0aWYgKHBlbmRpbmcubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3QgZmluYWxDb250ZW50ID0gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHRhd2FpdCBhcHAudmF1bHQubW9kaWZ5KGZpbGUgYXMgVEZpbGUsIGZpbmFsQ29udGVudCk7XG5cdFx0cmVzdWx0Lm1vZGlmaWVkRmlsZXMrKztcblx0XHQvLyBcdTUzRUFcdTY3MDkgbW9kaWZ5IFx1NjIxMFx1NTI5Rlx1NTQwRVx1NjI0RFx1OEJCMFx1OEQyNlx1MjAxNFx1MjAxNFx1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1NzY4NFx1Njc2MVx1NzZFRVx1N0VERFx1NEUwRFx1OEZEQlx1NTE2NVx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1MzAwMlxuXHRcdGZvciAoY29uc3QgZnJlc2ggb2YgcGVuZGluZykge1xuXHRcdFx0cmVzdWx0LnJlbW92ZWRUYWdzKys7XG5cdFx0XHRyZXN1bHQucmVtb3ZlZEtleXMuYWRkKGAke3BhdGh9OiR7ZnJlc2gubGluZX1gKTtcblx0XHRcdHJlc3VsdC5hcHBsaWVkSGl0cy5wdXNoKGZyZXNoKTtcblx0XHR9XG5cdFx0cmVzdWx0LmZpbmFsQ29udGVudHMuc2V0KHBhdGgsIGZpbmFsQ29udGVudCk7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOWApO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBcdTU5MjdcdTdFQjJcdUZGMDhPdXRsaW5lXHVGRjA5XHU5NzYyXHU2NzdGXHU0RTBBXHU4MjcyXHVGRjFBXHU5NzVFXHU1Qjk4XHU2NUI5IERPTSBcdTk2QzZcdTYyMTBcdUZGMENcdTVDM0RcdTUyOUJcdTgwMENcdTRFM0FcdTMwMDJcbiAqIFx1N0VEM1x1Njc4NFx1NTA0N1x1OEJCRVx1RkYxQS5vdXRsaW5lL3RyZWUtaXRlbS1pbm5lciBcdTYyN0ZcdThGN0RcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTMwMDFcdTk4N0FcdTVFOEZcdTRFMEVcdTY1ODdcdTRFRjZcdTRFMDBcdTgxRjRcdTMwMDJcbiAqIFx1NEVGQlx1NEY1NVx1NEUwMFx1NzNBRlx1NUJGOVx1NEUwRFx1NEUwQVx1NUMzMVx1OERGM1x1OEZDN1x1OEJFNVx1OTc2Mlx1Njc3Rlx1MjAxNFx1MjAxNFx1NEUwRFx1NUY5N1x1NjJBNVx1OTUxOVx1NTIzN1x1NUM0Rlx1RkYwQ1x1NTI5Rlx1ODBGRFx1OTY0RFx1N0VBN1x1NEUzQVx1NEUwRFx1NEUwQVx1ODI3Mlx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aFN0b3JlIH0gZnJvbSBcIi4vZGF0YS1zdG9yZVwiO1xuaW1wb3J0IHsgbm9ybWFsaXplSGVhZGluZ0tleSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGNsYXNzIE91dGxpbmVDb2xvcmVyIHtcblx0cHJpdmF0ZSByZWFkb25seSBvYnNlcnZlcnMgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBNdXRhdGlvbk9ic2VydmVyPigpO1xuXHRwcml2YXRlIGFwcDogQXBwIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgc3RvcmU6IERlcHRoU3RvcmUgfCBudWxsID0gbnVsbDtcblxuXHRhdHRhY2goYXBwOiBBcHAsIHN0b3JlOiBEZXB0aFN0b3JlKTogdm9pZCB7XG5cdFx0dGhpcy5hcHAgPSBhcHA7XG5cdFx0dGhpcy5zdG9yZSA9IHN0b3JlO1xuXHRcdHRoaXMuc2NhblBhbmVscygpO1xuXHR9XG5cblx0ZGV0YWNoKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3Qgb2JzZXJ2ZXIgb2YgdGhpcy5vYnNlcnZlcnMudmFsdWVzKCkpIG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHR0aGlzLm9ic2VydmVycy5jbGVhcigpO1xuXHRcdHRoaXMuYXBwID0gbnVsbDtcblx0XHR0aGlzLnN0b3JlID0gbnVsbDtcblx0fVxuXG5cdC8qKiBcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdTYyNDBcdTY3MDkgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdUZGMDhcdTUyMDdcdTYzNjJcdTY1ODdcdTRFRjYvXHU1RTAzXHU1QzQwXHU1M0Q4XHU1MzE2L1x1NjU3MFx1NjM2RVx1NTNEOFx1NTMxNlx1NjVGNlx1OEMwM1x1NzUyOFx1RkYwOVx1MzAwMiAqL1xuXHRzY2FuUGFuZWxzKCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGlmICghYXBwKSByZXR1cm47XG5cdFx0Zm9yIChjb25zdCBsZWFmIG9mIGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwib3V0bGluZVwiKSkge1xuXHRcdFx0Y29uc3QgY29udGFpbmVyID0gbGVhZi52aWV3Py5jb250YWluZXJFbDtcblx0XHRcdGlmICghY29udGFpbmVyKSBjb250aW51ZTtcblx0XHRcdHRoaXMuZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyKTtcblx0XHRcdHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdH1cblx0XHR0aGlzLnN3ZWVwRGV0YWNoZWQoKTtcblx0fVxuXG5cdHByaXZhdGUgZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLm9ic2VydmVycy5oYXMoY29udGFpbmVyKSkgcmV0dXJuO1xuXHRcdGxldCBzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRjb25zdCBvYnNlcnZlciA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKCgpID0+IHtcblx0XHRcdC8vIFx1NTQwOFx1NUU3Nlx1NEUwMFx1OEY2RSBET00gXHU2Mjk2XHU1MkE4XHU0RTNBXHU0RTAwXHU2QjIxXHU5MUNEXHU2MjZCXHUzMDAyXG5cdFx0XHRpZiAoc2NoZWR1bGVkKSByZXR1cm47XG5cdFx0XHRzY2hlZHVsZWQgPSB0cnVlO1xuXHRcdFx0c2V0VGltZW91dCgoKSA9PiB7XG5cdFx0XHRcdHNjaGVkdWxlZCA9IGZhbHNlO1xuXHRcdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkICE9PSBmYWxzZSkgdGhpcy5jb2xvclBhbmVsKGNvbnRhaW5lcik7XG5cdFx0XHR9LCAxNTApO1xuXHRcdH0pO1xuXHRcdG9ic2VydmVyLm9ic2VydmUoY29udGFpbmVyLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KTtcblx0XHR0aGlzLm9ic2VydmVycy5zZXQoY29udGFpbmVyLCBvYnNlcnZlcik7XG5cdH1cblxuXHRwcml2YXRlIHN3ZWVwRGV0YWNoZWQoKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBbY29udGFpbmVyLCBvYnNlcnZlcl0gb2YgdGhpcy5vYnNlcnZlcnMpIHtcblx0XHRcdGlmIChjb250YWluZXIuaXNDb25uZWN0ZWQgPT09IGZhbHNlKSB7XG5cdFx0XHRcdG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHRcdFx0dGhpcy5vYnNlcnZlcnMuZGVsZXRlKGNvbnRhaW5lcik7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cblx0LyoqIFx1N0VEOVx1NTM1NVx1NEUyQSBvdXRsaW5lIFx1OTc2Mlx1Njc3Rlx1NzY4NFx1Njc2MVx1NzZFRVx1NEUwQVx1ODI3Mlx1MzAwMlx1NjI0MFx1NjcwOSBET00gXHU2N0U1XHU4QkUyXHU5MEZEXHU1MDVBXHU0RTg2XHU3RUQzXHU2Nzg0XHU5NjMyXHU1RkExXHUzMDAyICovXG5cdHByaXZhdGUgY29sb3JQYW5lbChjb250YWluZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG5cdFx0Y29uc3QgYXBwID0gdGhpcy5hcHA7XG5cdFx0Y29uc3Qgc3RvcmUgPSB0aGlzLnN0b3JlO1xuXHRcdGlmICghYXBwIHx8ICFzdG9yZSkgcmV0dXJuO1xuXHRcdGNvbnN0IHBhdGggPSBhcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKT8ucGF0aDtcblxuXHRcdGNvbnN0IGl0ZW1zID0gY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiLnRyZWUtaXRlbS1pbm5lclwiKTtcblx0XHRpZiAoaXRlbXMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRmb3IgKGNvbnN0IGlubmVyIG9mIGl0ZW1zKSB7XG5cdFx0XHQvLyBcdTRFMEFcdTgyNzJcdTc2RUVcdTY4MDdcdTkwMDkgaW5uZXIgXHU3Njg0XHU2NzAwXHU4RkQxXHU1M0VGXHU3NzQwXHU4MjcyXHU3OTU2XHU1MTQ4XHVGRjA4dHJlZS1pdGVtLXNlbGYgXHU0RjE4XHU1MTQ4XHVGRjA5XHUzMDAyXG5cdFx0XHQvLyBcdTRFMERcdTkwMDkgLnRyZWUtaXRlbVx1MjAxNFx1MjAxNFx1NUI4M1x1NjYyRlx1NUQ0Q1x1NTk1N1x1NUJCOVx1NTY2OFx1RkYwQ1x1NjdEM1x1ODI3Mlx1NEYxQVx1NkNFMlx1NTNDQVx1NUI1MFx1OTg3OVx1RkYxQlxuXHRcdFx0Ly8gXHU0RTVGXHU0RTBEXHU3RUQ5IGlubmVyIFx1NzZGNFx1NjNBNVx1NTJBMFx1N0M3Qlx1MjAxNFx1MjAxNENTUyBcdTUzRUFcdTVCOUFcdTRFNDlcdTRFODZcdTc5NTZcdTUxNDhcdTRFMjRcdTY3NjFcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdGNvbnN0IGhvc3QgPSBpbm5lci5jbG9zZXN0PEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0tc2VsZlwiKTtcblx0XHRcdGlmICghaG9zdCkgY29udGludWU7XG5cdFx0XHQvLyBcdTY1RTBcdTY3NjFcdTRFRjZcdTUxNDhcdTZFMDVcdTk2NjRcdTY1RTdcdTdDN0JcdUZGMUFcdTZFMDVcdTUzNTVcdTUyMjBcdTk2NjQvXHU2MzVGXHU1NzRGL1x1NTIwN1x1NjM2Mlx1NjU4N1x1NEVGNlx1NTQwRVx1RkYwQ1x1NjVFOVx1OTAwMFx1NEYxQVx1NzU1OVx1NEUwQlx1NkI4Qlx1NzU1OVx1OTg5Q1x1ODI3Mlx1MzAwMlxuXHRcdFx0aG9zdC5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGlmICghcGF0aCB8fCAhc3RvcmUuZGF0YVtwYXRoXSkgY29udGludWU7XG5cdFx0XHRjb25zdCB0ZXh0ID0gaW5uZXIudGV4dENvbnRlbnQgPz8gXCJcIjtcblx0XHRcdGNvbnN0IG5vcm1hbGl6ZWQgPSBub3JtYWxpemVIZWFkaW5nS2V5KHRleHQpO1xuXHRcdFx0aWYgKG5vcm1hbGl6ZWQubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0XHRjb3VudHMuc2V0KG5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdFx0Y29uc3QgZGVwdGggPSBzdG9yZS5sb29rdXBEZXB0aChwYXRoLCBub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBob3N0LmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxufVxuIiwgIi8qKlxuICogXHU4QkJFXHU3RjZFXHVGRjFBXHU3Q0JFXHU4QkZCL1x1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NS9cdTZERjFcdTRFM0JcdTk4OThcdTUyMDZcdTUyMkJcdUZGMDlcdUZGMENcdTRFRTUgQ1NTIFx1NTNEOFx1OTFDRlx1NkNFOFx1NTE2NSBib2R5XHVGRjBDXG4gKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTMwMDFcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTMwMDFcdTU5MjdcdTdFQjJcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTdFQzRcdTUzRDhcdTkxQ0ZcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcblxuLyoqIFx1OEJCRVx1N0Y2RVx1OTg3NVx1NEY5RFx1OEQ1Nlx1NzY4NFx1NjNEMlx1NEVGNlx1NTk1MVx1N0VBNlx1RkYxQW1haW4udHMgXHU3Njg0XHU2M0QyXHU0RUY2XHU3QzdCXHU1QjlFXHU3M0IwXHU1QjgzXHVGRjA4XHU5MDdGXHU1MTREXHU1RkFBXHU3M0FGXHU1QkZDXHU1MTY1XHVGRjA5XHUzMDAyICovXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aEhvc3Qge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3M7XG5cdHJlYWRvbmx5IHN0b3JlOiBEZXB0aFN0b3JlO1xuXHRzYXZlU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPjtcblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0RlcHRoU2V0dGluZ3Mge1xuXHRpbnRlbnNpdmVMaWdodDogc3RyaW5nO1xuXHRpbnRlbnNpdmVEYXJrOiBzdHJpbmc7XG5cdHNraW1MaWdodDogc3RyaW5nO1xuXHRza2ltRGFyazogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7XG5cdGludGVuc2l2ZUxpZ2h0OiBcIiNjOTJhMmFcIixcblx0aW50ZW5zaXZlRGFyazogXCIjZmY4Nzg3XCIsXG5cdHNraW1MaWdodDogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxuXHRza2ltRGFyazogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxufTtcblxuLyoqXG4gKiBcdTRGRERcdTVCODhcdTc2ODRcdTk4OUNcdTgyNzJcdTUwM0NcdTY4MjFcdTlBOENcdUZGMUFoZXhcdTMwMDFyZ2IoKS9oc2woKVx1MzAwMXZhcigtLXgpXHUzMDAxXHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHUzMDAyXG4gKiBcdTYyRDJcdTdFRERcdTVGMTVcdTUzRjcvXHU1MjA2XHU1M0Y3L1x1NUMxNlx1NjJFQ1x1NTNGNy9cdTgyQjFcdTYyRUNcdTUzRjcvXHU1M0NEXHU2NTlDXHU2NzYwXHU0RTBFXHU2Q0U4XHU5MUNBXHU3QjI2XHVGRjBDXHU5NjMyXHU2QjYyIENTUyBcdTZDRThcdTUxNjVcdTkwMDNcdTUxRkFcdTUzRDhcdTkxQ0ZcdTUwM0NcdTRFMEFcdTRFMEJcdTY1ODdcdTIwMTRcdTIwMTRcbiAqIGAvKmAgXHU0RjFBXHU2MjhBXHU2Q0U4XHU1MTY1XHU2ODM3XHU1RjBGXHU1NDBFXHU5NzYyXHU3Njg0XHU1OEYwXHU2NjBFXHU1NDFFXHU4RkRCXHU2Q0U4XHU5MUNBXHVGRjBDYG5vdC1hLWNvbG9yYCBcdThGRDlcdTdDN0JcdTU3ODNcdTU3M0VcdTUwM0NcdTRFNUZcdTRGMUFcdThGREJcdTY1ODdcdTRFRjZcdUZGMENcbiAqIFx1NEUyNFx1ODAwNVx1OTBGRFx1NjJFNlx1NEUwQlx1MzAwMlx1OTc1RVx1NUI1N1x1N0IyNlx1NEUzMlx1OEY5M1x1NTE2NVx1RkYwOFx1NjM1Rlx1NTc0Rlx1NzY4NCBkYXRhLmpzb25cdUZGMDlcdTc2RjRcdTYzQTVcdTYyRDJcdTdFRERcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUNvbG9yVmFsdWUodmFsdWU6IHVua25vd24pOiBib29sZWFuIHtcblx0aWYgKHR5cGVvZiB2YWx1ZSAhPT0gXCJzdHJpbmdcIikgcmV0dXJuIGZhbHNlO1xuXHRjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuXHRpZiAodi5sZW5ndGggPT09IDAgfHwgdi5sZW5ndGggPiA2NCkgcmV0dXJuIGZhbHNlO1xuXHRpZiAoL1tcIic7PD57fVxcXFxdLy50ZXN0KHYpKSByZXR1cm4gZmFsc2U7XG5cdGlmICgvXFwvXFwqfFxcKlxcLy8udGVzdCh2KSkgcmV0dXJuIGZhbHNlO1xuXHQvLyBcdTU0MDhcdTZDRDVcdTVGNjJcdTYwMDFcdTc2N0RcdTU0MERcdTUzNTVcdUZGMUEjaGV4XHUzMDAxcmdiKCkvaHNsKCkgXHU3QjQ5XHU1MUZEXHU2NTcwXHVGRjA4XHU2MkVDXHU1M0Y3XHU5MTREXHU1RTczXHVGRjA5XHUzMDAxdmFyKClcdTMwMDFcdTVERjJcdTc3RTVcdTk4OUNcdTgyNzJcdTUxNzNcdTk1MkVcdTVCNTdcdTMwMDJcblx0aWYgKC9eI1swLTlhLWZBLUZdezMsOH0kLy50ZXN0KHYpKSByZXR1cm4gdHJ1ZTtcblx0aWYgKC9eKHJnYnxyZ2JhfGhzbHxoc2xhfGh3YnxsYWJ8bGNofG9rbGFifG9rbGNofGNvbG9yKVxcKFtcXGRcXHMuLCUoKWEtekEtWi1dK1xcKSQvaS50ZXN0KHYpKSB7XG5cdFx0cmV0dXJuIGJhbGFuY2VkUGFyZW5zKHYpO1xuXHR9XG5cdGlmICgvXnZhclxcKC0tW1xcdy1dKyhcXHMqLFxccypbXildKyk/XFwpJC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmIChDU1NfQ09MT1JfS0VZV09SRFMuaGFzKHYudG9Mb3dlckNhc2UoKSkpIHJldHVybiB0cnVlO1xuXHRyZXR1cm4gZmFsc2U7XG59XG5cbi8qKiBcdTYyRUNcdTUzRjdcdTkxNERcdTVFNzNcdTY4QzBcdTY3RTVcdUZGMUFyZ2IoKDEpIFx1OEZEOVx1N0M3Qlx1NEUwRFx1NUU3M1x1ODg2MVx1NTAzQ1x1NTM3M1x1NEY3Rlx1NUI1N1x1N0IyNlx1NTQwOFx1NkNENVx1NEU1Rlx1NjJEMlx1N0VERFx1MzAwMiAqL1xuZnVuY3Rpb24gYmFsYW5jZWRQYXJlbnModjogc3RyaW5nKTogYm9vbGVhbiB7XG5cdGxldCBkZXB0aCA9IDA7XG5cdGZvciAoY29uc3QgY2ggb2Ygdikge1xuXHRcdGlmIChjaCA9PT0gXCIoXCIpIGRlcHRoKys7XG5cdFx0ZWxzZSBpZiAoY2ggPT09IFwiKVwiKSB7XG5cdFx0XHRkZXB0aC0tO1xuXHRcdFx0aWYgKGRlcHRoIDwgMCkgcmV0dXJuIGZhbHNlO1xuXHRcdH1cblx0fVxuXHRyZXR1cm4gZGVwdGggPT09IDA7XG59XG5cbi8qKiBDU1MgXHU1NDdEXHU1NDBEXHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHVGRjA4XHU1RTM4XHU4OUMxXHU5NkM2XHVGRjFCXHU1QjhDXHU2NTc0XHU1MjE3XHU4ODY4XHU1OTJBXHU5NTdGXHVGRjBDXHU2NzJBXHU4OTg2XHU3NkQ2XHU3Njg0XHU1MTczXHU5NTJFXHU1QjU3XHU0RjFBXHU1NkRFXHU5MDAwXHU5RUQ4XHU4QkE0XHU4MjcyXHVGRjA5XHUzMDAyICovXG5jb25zdCBDU1NfQ09MT1JfS0VZV09SRFMgPSBuZXcgU2V0KFtcblx0XCJyZWRcIiwgXCJvcmFuZ2VcIiwgXCJ5ZWxsb3dcIiwgXCJncmVlblwiLCBcImJsdWVcIiwgXCJwdXJwbGVcIiwgXCJwaW5rXCIsIFwiYnJvd25cIiwgXCJibGFja1wiLCBcIndoaXRlXCIsXG5cdFwiZ3JheVwiLCBcImdyZXlcIiwgXCJjeWFuXCIsIFwibWFnZW50YVwiLCBcImxpbWVcIiwgXCJvbGl2ZVwiLCBcIm5hdnlcIiwgXCJ0ZWFsXCIsIFwibWFyb29uXCIsIFwic2lsdmVyXCIsXG5cdFwiZ29sZFwiLCBcImNvcmFsXCIsIFwic2FsbW9uXCIsIFwidG9tYXRvXCIsIFwib3JjaGlkXCIsIFwidmlvbGV0XCIsIFwiaW5kaWdvXCIsIFwiY3JpbXNvblwiLCBcImF6dXJlXCIsXG5cdFwiYmVpZ2VcIiwgXCJpdm9yeVwiLCBcImtoYWtpXCIsIFwibGF2ZW5kZXJcIiwgXCJwbHVtXCIsIFwidGFuXCIsIFwidHJhbnNwYXJlbnRcIiwgXCJyZWJlY2NhcHVycGxlXCIsXG5cdFwiZGFya3JlZFwiLCBcImRhcmtncmVlblwiLCBcImRhcmtibHVlXCIsIFwiZGFya29yYW5nZVwiLCBcImRhcmt2aW9sZXRcIiwgXCJkYXJrY3lhblwiLCBcImRhcmtncmF5XCIsXG5cdFwibGlnaHRncmF5XCIsIFwibGlnaHRncmV5XCIsIFwibGlnaHRwaW5rXCIsIFwiaG90cGlua1wiLCBcImRlZXBwaW5rXCIsIFwic2t5Ymx1ZVwiLCBcInN0ZWVsYmx1ZVwiLFxuXHRcInJveWFsYmx1ZVwiLCBcInNlYWdyZWVuXCIsIFwiZm9yZXN0Z3JlZW5cIiwgXCJmaXJlYnJpY2tcIixcbl0pO1xuXG5leHBvcnQgaW50ZXJmYWNlIENvbG9yVmFyaWFibGVIYW5kbGUge1xuXHQvKiogXHU4QkJFXHU3RjZFXHU1M0Q4XHU1MzE2XHU1NDBFXHU5MUNEXHU2RTMyXHU2N0QzXHU1M0Q4XHU5MUNGXHVGRjA4XHU0RTBEXHU5MUNEXHU2MzAyIDxzdHlsZT4gXHU1MTQzXHU3RDIwXHVGRjA5XHUzMDAyICovXG5cdHJlZnJlc2goKTogdm9pZDtcblx0LyoqIFx1NTM3OFx1OEY3RFx1NjVGNlx1NzlGQlx1OTY2NCA8c3R5bGU+IFx1NTE0M1x1N0QyMFx1MzAwMiAqL1xuXHRkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbi8qKlxuICogXHU2Q0U4XHU1MTY1IGJvZHkgXHU0RjVDXHU3NTI4XHU1N0RGXHU3Njg0IENTUyBcdTUzRDhcdTkxQ0ZcdTVFNzZcdThGRDRcdTU2REVcdTYzQTdcdTUyMzZcdTUzRTVcdTY3QzRcdTMwMDJcbiAqIFx1OEJCRVx1N0Y2RVx1OTc1RVx1NkNENVx1NTAzQ1x1NjVGNlx1OEJFNVx1OTg3OVx1NTZERVx1OTAwMFx1OUVEOFx1OEJBNFx1ODI3Mlx1RkYwQ1x1NEUwRFx1OEJBOVx1OTUxOVx1OEJFRlx1NzY4NCBDU1MgXHU4RkRCXHU1MTY1XHU2NTg3XHU2ODYzXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpbnN0YWxsQ29sb3JWYXJpYWJsZXMoXG5cdGdldFNldHRpbmdzOiAoKSA9PiBSZWFkaW5nRGVwdGhTZXR0aW5ncyxcbik6IENvbG9yVmFyaWFibGVIYW5kbGUge1xuXHRjb25zdCBzdHlsZUVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudChcInN0eWxlXCIpO1xuXHRzdHlsZUVsLmlkID0gXCJyZWFkaW5nLWRlcHRoLWNvbG9yc1wiO1xuXHRkb2N1bWVudC5oZWFkLmFwcGVuZENoaWxkKHN0eWxlRWwpO1xuXG5cdGNvbnN0IHJlbmRlciA9ICgpOiB2b2lkID0+IHtcblx0XHRjb25zdCBzID0gZ2V0U2V0dGluZ3MoKTtcblx0XHRjb25zdCBwaWNrID0gKHZhbHVlOiBzdHJpbmcsIGZhbGxiYWNrOiBzdHJpbmcpOiBzdHJpbmcgPT5cblx0XHRcdGlzU2FmZUNvbG9yVmFsdWUodmFsdWUpID8gdmFsdWUudHJpbSgpIDogZmFsbGJhY2s7XG5cdFx0c3R5bGVFbC50ZXh0Q29udGVudCA9IFtcblx0XHRcdGBib2R5LnRoZW1lLWxpZ2h0IHsgLS1yZC1pbnRlbnNpdmU6ICR7cGljayhzLmludGVuc2l2ZUxpZ2h0LCBERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZUxpZ2h0KX07YCxcblx0XHRcdGAgIC0tcmQtc2tpbTogJHtwaWNrKHMuc2tpbUxpZ2h0LCBERUZBVUxUX1NFVFRJTkdTLnNraW1MaWdodCl9OyB9YCxcblx0XHRcdGBib2R5LnRoZW1lLWRhcmsgeyAtLXJkLWludGVuc2l2ZTogJHtwaWNrKHMuaW50ZW5zaXZlRGFyaywgREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVEYXJrKX07YCxcblx0XHRcdGAgIC0tcmQtc2tpbTogJHtwaWNrKHMuc2tpbURhcmssIERFRkFVTFRfU0VUVElOR1Muc2tpbURhcmspfTsgfWAsXG5cdFx0XS5qb2luKFwiXFxuXCIpO1xuXHR9O1xuXHRyZW5kZXIoKTtcblxuXHRyZXR1cm4ge1xuXHRcdHJlZnJlc2g6IHJlbmRlcixcblx0XHRkaXNwb3NlOiAoKSA9PiB7XG5cdFx0XHRzdHlsZUVsLnJlbW92ZSgpO1xuXHRcdH0sXG5cdH07XG59XG5cbmV4cG9ydCBjbGFzcyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG5cdHByaXZhdGUgaW52YWxpZExpc3RFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSBkYXRhU3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgdW5zdWJzY3JpYmU6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhIb3N0LFxuXHQpIHtcblx0XHQvLyBQbHVnaW5TZXR0aW5nVGFiIFx1OTcwMFx1ODk4MVx1NzcxRlx1NUI5RVx1NzY4NFx1NjNEMlx1NEVGNlx1NUI5RVx1NEY4Qlx1NTA1QVx1NkNFOFx1NTE4Q1x1OTUyRVx1RkYxQlx1NUJCRlx1NEUzQlx1NTk1MVx1N0VBNlx1ODk4Nlx1NzZENlx1NUI4M1x1NzY4NFx1NTE2OFx1OTBFOFx1NUI1N1x1NkJCNVx1MzAwMlxuXHRcdC8vIFNBRkVUWTogUmVhZGluZ0RlcHRoUGx1Z2luIFx1N0VEM1x1Njc4NFx1NEUwQVx1NTQwQ1x1NjVGNlx1NkVFMVx1OERCM1x1NEUyNFx1ODAwNVx1RkYwQ1x1NkI2NFx1NTkwNFx1NEVDNVx1NTcyOFx1N0YxNlx1OEJEMVx1NjcxRlx1NjI1M1x1OTAxQVx1N0M3Qlx1NTc4Qlx1RkYxQlxuXHRcdC8vIFx1OEZEMFx1ODg0Q1x1NjVGNlx1NEYyMFx1NTE2NVx1NzY4NFx1NkMzOFx1OEZEQ1x1NjYyRlx1NjNEMlx1NEVGNlx1NjcyQ1x1NEY1M1x1RkYwQ1x1NEUwRFx1NTNFRlx1ODBGRFx1NjYyRlx1NTNFQVx1NUI5RVx1NzNCMFx1NUJCRlx1NEUzQlx1NTk1MVx1N0VBNlx1NzY4NFx1NTE3Nlx1NEVENlx1NUJGOVx1OEM2MVx1MzAwMlxuXHRcdHN1cGVyKGFwcCwgcGx1Z2luIGFzIG5ldmVyKTtcblx0fVxuXG5cdGRpc3BsYXkoKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcblx0XHRjb250YWluZXJFbC5lbXB0eSgpO1xuXHRcdHRoaXMudW5zdWJzY3JpYmU/LigpO1xuXHRcdHRoaXMudW5zdWJzY3JpYmUgPSB0aGlzLnBsdWdpbi5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlbmRlckRhdGFTZWN0aW9uKCkpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoMlwiLCB7IHRleHQ6IFwiUmVhZGluZyBEZXB0aCBcdTk2MDVcdThCRkJcdTZERjFcdTVFQTZcIiB9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTdDQkVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZENDVcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0ICNjOTJhMmFcdTMwMDJcdTY1MkZcdTYzMDEgaGV4XHUzMDAxcmdiKClcdTMwMDF2YXIoLS14KSBcdTdCNDkgQ1NTIFx1OTg5Q1x1ODI3Mlx1NTAzQ1x1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZUxpZ2h0KVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodClcblx0XHRcdFx0XHQub25DaGFuZ2UoYXN5bmMgKHZhbHVlKSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIWlzU2FmZUNvbG9yVmFsdWUodmFsdWUpKSByZXR1cm47XG5cdFx0XHRcdFx0XHR0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodCA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlTGlnaHQpO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3Q0JFXHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2REYxXHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCAjZmY4Nzg3XHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlRGFyaylcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlRGFyaylcblx0XHRcdFx0XHQub25DaGFuZ2UoYXN5bmMgKHZhbHVlKSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIWlzU2FmZUNvbG9yVmFsdWUodmFsdWUpKSByZXR1cm47XG5cdFx0XHRcdFx0XHR0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrKTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgdmFyKC0tdGV4dC1mYWludClcdUZGMENcdThEREZcdTk2OEZcdTRFM0JcdTk4OThcdTc2ODRcdTVGMzFcdTUzMTZcdTY1ODdcdTY3MkNcdTgyNzJcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5za2ltTGlnaHQpXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodClcblx0XHRcdFx0XHQub25DaGFuZ2UoYXN5bmMgKHZhbHVlKSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIWlzU2FmZUNvbG9yVmFsdWUodmFsdWUpKSByZXR1cm47XG5cdFx0XHRcdFx0XHR0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltTGlnaHQgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodCk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0IHZhcigtLXRleHQtZmFpbnQpXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1Muc2tpbURhcmspXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrKVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltRGFyayk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTYwNjJcdTU5MERcdTlFRDhcdThCQTRcdTk4OUNcdTgyNzJcIilcblx0XHRcdC5zZXREZXNjKFwiXHU1NkRCXHU5ODc5XHU5ODlDXHU4MjcyXHU1MTY4XHU5MEU4XHU5MUNEXHU3RjZFXHU0RTNBXHU5RUQ4XHU4QkE0XHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRcdGJ1dHRvbi5zZXRCdXR0b25UZXh0KFwiXHU5MUNEXHU3RjZFXCIpLm9uQ2xpY2soYXN5bmMgKCkgPT4ge1xuXHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzID0geyAuLi5ERUZBVUxUX1NFVFRJTkdTIH07XG5cdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0dGhpcy5kaXNwbGF5KCk7XG5cdFx0XHRcdH0pLFxuXHRcdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlwiIH0pO1xuXHRcdHRoaXMuZGF0YVN0YXR1c0VsID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0Y29uc3QgaW52YWxpZERlcHRoID0gdGhpcy5wbHVnaW4uc3RvcmUuaW52YWxpZERlcHRoS2V5cztcblx0XHRpZiAoaW52YWxpZERlcHRoLmxlbmd0aCA+IDApIHtcblx0XHRcdGNvbnN0IHdhcm4gPSBjb250YWluZXJFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtc2V0dGluZ3MtZXJyb3JcIiB9KTtcblx0XHRcdHdhcm4uc2V0VGV4dChcblx0XHRcdFx0YFx1NEVFNVx1NEUwQlx1Njc2MVx1NzZFRVx1NzY4NFx1NkRGMVx1NUVBNlx1NTAzQ1x1NEUwRFx1NjYyRiBpbnRlbnNpdmUvc2tpbVx1RkYwOFx1NkUzMlx1NjdEM1x1NEUyRFx1ODhBQlx1NUZGRFx1NzU2NVx1RkYwQ1x1NEZFRVx1NTkwRFx1NjJGQ1x1NTE5OVx1NTQwRVx1ODFFQVx1NTJBOFx1NzUxRlx1NjU0OFx1RkYwOVx1RkYxQVxcbmAgK1xuXHRcdFx0XHRcdGludmFsaWREZXB0aC5zbGljZSgwLCAxMCkuam9pbihcIlxcblwiKSArXG5cdFx0XHRcdFx0KGludmFsaWREZXB0aC5sZW5ndGggPiAxMCA/IGBcXG5cdTIwMjZcdTIwMjYgXHU1MTcxICR7aW52YWxpZERlcHRoLmxlbmd0aH0gXHU2NzYxYCA6IFwiXCIpLFxuXHRcdFx0KTtcblx0XHR9XG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXCIgfSk7XG5cdFx0dGhpcy5pbnZhbGlkTGlzdEVsID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0Y29uc3QgY2xlYW51cFJvdyA9IG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTRFMDBcdTk1MkVcdTZFMDVcdTc0MDZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIilcblx0XHRcdC5zZXREZXNjKFwiXHU0RUNFIHJlYWRpbmctZGVwdGguanNvbiBcdTRFMkRcdTUyMjBcdTk2NjRcdTRFMEFcdTk3NjJcdTUyMTdcdTUxRkFcdTc2ODRcdTUxNjhcdTkwRThcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDhcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1RkYwQ1x1NEUwRFx1NUY3MVx1NTRDRFx1NTE3Nlx1NEVENlx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlwiKTtcblx0XHRjbGVhbnVwUm93LmFkZEJ1dHRvbigoYnV0dG9uKSA9PlxuXHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTZFMDVcdTc0MDZcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlLmNsZWFudXBJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0XHRcdHRoaXMucGx1Z2luLm5vdGlmeShyZXN1bHQuZXJyb3IgPz8gXCJcdTZFMDVcdTc0MDZcdTU5MzFcdThEMjVcIik7XG5cdFx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5jaGFuZ2VkID8gXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTVERjJcdTZFMDVcdTc0MDZcdTMwMDJcIiA6IFwiXHU2Q0ExXHU2NzA5XHU5NzAwXHU4OTgxXHU2RTA1XHU3NDA2XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyXCIpO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdThCRjRcdTY2MEVcIiB9KTtcblx0XHRjb25zdCBoZWxwID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0aGVscC5jcmVhdGVFbChcInBcIiwge1xuXHRcdFx0dGV4dDogXCJcdTZFMDVcdTUzNTVcdTRGRERcdTVCNThcdTU3MjggdmF1bHQgXHU2ODM5XHU3NkVFXHU1RjU1IHJlYWRpbmctZGVwdGguanNvblx1RkYxQVx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDIFx1MjE5MiBpbnRlbnNpdmVcdUZGMDhcdTdDQkVcdThCRkJcdUZGMDkvIHNraW1cdUZGMDhcdTc1NjVcdThCRkJcdUZGMDlcdTMwMDJcdTY4MDdcdTk4OThcdTY1MzlcdTU0MERcdTU0MEVcdTY3NjFcdTc2RUVcdTgxRUFcdTUyQThcdTU5MzFcdTY1NDhcdTVFNzZcdTUxRkFcdTczQjBcdTU3MjhcdTRFMEFcdTY1QjlcdTUyMTdcdTg4NjhcdUZGMUJcdTdCMTRcdThCQjBcdTY1ODdcdTRFRjZcdTY1MzlcdTU0MEQvXHU3OUZCXHU1MkE4XHU2NUY2XHU4REVGXHU1Rjg0XHU5NTJFXHU0RjFBXHU4MUVBXHU1MkE4XHU4RERGXHU5NjhGXHUzMDAyXCIsXG5cdFx0fSk7XG5cblx0XHR0aGlzLnJlbmRlckRhdGFTZWN0aW9uKCk7XG5cdH1cblxuXHRwcml2YXRlIGFkZFN3YXRjaChpbnB1dDogSFRNTElucHV0RWxlbWVudCwgZ2V0Q29sb3I6ICgpID0+IHN0cmluZyk6IHZvaWQge1xuXHRcdGNvbnN0IHN3YXRjaCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJzcGFuXCIpO1xuXHRcdHN3YXRjaC5jbGFzc05hbWUgPSBcInJkLWNvbG9yLXByZXZpZXdcIjtcblx0XHRjb25zdCBwYWludCA9ICgpOiB2b2lkID0+IHtcblx0XHRcdC8vIGdldENvbG9yIFx1NTNFRlx1ODBGRFx1OEZENFx1NTZERVx1NjM1Rlx1NTc0RiBkYXRhLmpzb24gXHU5MUNDXHU3Njg0XHU5NzVFXHU1QjU3XHU3QjI2XHU0RTMyXHUyMDE0XHUyMDE0XHU1MTQ4XHU1Qjg4XHU1MzZCXHU1MThEIHRyaW1cdTMwMDJcblx0XHRcdGNvbnN0IHJhdzogdW5rbm93biA9IGdldENvbG9yKCk7XG5cdFx0XHRjb25zdCB2YWx1ZSA9IHR5cGVvZiByYXcgPT09IFwic3RyaW5nXCIgPyByYXcudHJpbSgpIDogXCJcIjtcblx0XHRcdHN3YXRjaC5zdHlsZS5iYWNrZ3JvdW5kID0gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgJiYgdmFsdWUuc3RhcnRzV2l0aChcIiNcIikgPyB2YWx1ZSA6IFwidHJhbnNwYXJlbnRcIjtcblx0XHR9O1xuXHRcdHBhaW50KCk7XG5cdFx0aW5wdXQuYWRkRXZlbnRMaXN0ZW5lcihcImlucHV0XCIsIHBhaW50KTtcblx0XHRpbnB1dC5pbnNlcnRBZGphY2VudEVsZW1lbnQoXCJhZnRlcmVuZFwiLCBzd2F0Y2gpO1xuXHR9XG5cblx0LyoqIFx1NkUzMlx1NjdEM1x1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1NEUwRVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTIxN1x1ODg2OFx1RkYwOFx1OTY4RiBzdG9yZSBcdTUzRDhcdTUzMTZcdTgxRUFcdTUyQThcdTUyMzdcdTY1QjBcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZW5kZXJEYXRhU2VjdGlvbigpOiB2b2lkIHtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMucGx1Z2luLnN0b3JlO1xuXHRcdGlmICh0aGlzLmRhdGFTdGF0dXNFbCkge1xuXHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0Y29uc3QgZXJyID0gdGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHRcdGVyci5zZXRUZXh0KFxuXHRcdFx0XHRcdGByZWFkaW5nLWRlcHRoLmpzb24gXHU2NUUwXHU2Q0Q1XHU4OUUzXHU2NzkwXHVGRjFBJHtzdG9yZS5sb2FkRXJyb3J9XFxuYCArXG5cdFx0XHRcdFx0XHRcIlx1NjNEMlx1NEVGNlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1OEJFNVx1NjU4N1x1NEVGNlx1RkYwQ1x1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NTQwRVx1OTFDRFx1NjVCMFx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1MzAwMlwiLFxuXHRcdFx0XHQpO1xuXHRcdFx0fSBlbHNlIGlmICghc3RvcmUuZXhpc3RzT25EaXNrKSB7XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1QzFBXHU0RTBEXHU1QjU4XHU1NzI4XHUyMDE0XHUyMDE0XHU5OTk2XHU2QjIxXHU0RjdGXHU3NTI4XHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MjE2XHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU2NUY2XHU0RjFBXHU4MUVBXHU1MkE4XHU1MjFCXHU1RUZBXHUzMDAyXCIsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGV0IGZpbGVzID0gMDtcblx0XHRcdFx0bGV0IGVudHJpZXMgPSAwO1xuXHRcdFx0XHRmb3IgKGNvbnN0IHZhbHVlIG9mIE9iamVjdC52YWx1ZXMoc3RvcmUuZGF0YSkgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5bXSkge1xuXHRcdFx0XHRcdGZpbGVzKys7XG5cdFx0XHRcdFx0ZW50cmllcyArPSBPYmplY3Qua2V5cyh2YWx1ZSkubGVuZ3RoO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogYFx1NURGMlx1NTJBMFx1OEY3RFx1RkYxQSR7ZmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNlx1MzAwMSR7ZW50cmllc30gXHU2NzYxXHU1MjEyXHU1MjA2XHUzMDAyYCxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0aGlzLmludmFsaWRMaXN0RWwpIHtcblx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdUZGMDhcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTYzNUZcdTU3NEZcdTY3MUZcdTk1RjRcdTRFMERcdTUyMjRcdTVCOUFcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgaW52YWxpZCA9IHN0b3JlLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1NkNBMVx1NjcwOVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1MzAwMlwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IGVudHJ5IG9mIGludmFsaWQpIHtcblx0XHRcdFx0Y29uc3Qgcm93ID0gdGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1pbnZhbGlkLWVudHJ5XCIgfSk7XG5cdFx0XHRcdGNvbnN0IHJlYXNvbiA9IGVudHJ5LnJlYXNvbiA9PT0gXCJtaXNzaW5nLWZpbGVcIiA/IFwiXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XCIgOiBcIlx1NjgwN1x1OTg5OFx1NEUwRFx1NUI1OFx1NTcyOFwiO1xuXHRcdFx0XHRyb3cuc2V0VGV4dChgJHtlbnRyeS5wYXRofSA6OiAke2VudHJ5LmtleX1cdUZGMDgke2VudHJ5LmRlcHRofVx1RkYwQyR7cmVhc29ufVx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdGhpZGUoKTogdm9pZCB7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IG51bGw7XG5cdH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBS0EsSUFBQUEsbUJBQTJEOzs7QUNDM0QsbUJBQXlEO0FBRXpELGtCQUFtRDs7O0FDUzVDLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELFNBQU8sRUFBRSxRQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUs7QUFDcEM7QUFPTyxTQUFTLG1CQUFtQixHQUFtQjtBQUdyRCxTQUFPLEVBQ0wsUUFBUSxTQUFTLEdBQUcsRUFDcEIsUUFBUSxTQUFTLEdBQUcsRUFDcEIsUUFBUSxXQUFXLEdBQUcsRUFDdEIsUUFBUSxpQkFBaUIsR0FBRyxFQUM1QixRQUFRLGFBQWEsQ0FBQyxHQUFHLE1BQU07QUFDL0IsVUFBTSxPQUFPLFNBQVMsR0FBRyxFQUFFO0FBQzNCLFdBQU8sUUFBUSxLQUFLLFFBQVEsVUFBVyxPQUFPLGNBQWMsSUFBSSxJQUFJO0FBQUEsRUFDckUsQ0FBQyxFQUNBLFFBQVEsV0FBVyxHQUFHLEVBQ3RCLFFBQVEsVUFBVSxHQUFHO0FBQ3hCO0FBUU8sU0FBUyxvQkFBb0Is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
