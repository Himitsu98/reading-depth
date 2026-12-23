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
    const collidedHits = new Set(
      this.scan.hits.filter(
        (hit) => hit.keyFromOccurrence && this.scan.collisions.some((c) => c.path === hit.path && c.key === hit.key)
      )
    );
    const edits = [];
    const skippedCollisions = [];
    for (const hit of apply.appliedHits) {
      if (collidedHits.has(hit)) {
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
        edits.push({
          path,
          key: this.plugin.store.canonicalKey(path, remap.newKey, 1),
          depth
        });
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIE1vZGFsLCBOb3RpY2UsIFBsdWdpbiwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyByZERhdGFWZXJzaW9uRWZmZWN0LCByZEludmFsaWRhdGVQYXRoRWZmZWN0LCByZWFkaW5nRGVwdGhFeHRlbnNpb24gfSBmcm9tIFwiLi9jbS1leHRlbnNpb25cIjtcbmltcG9ydCB7IERBVEFfRklMRSwgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBhc0RlcHRoLCBkaWZmU2NhbkFnYWluc3REYXRhLCBub3JtYWxpemVXaGl0ZXNwYWNlIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgY29tcHV0ZU1pZ3JhdGlvbktleVJlbWFwcywgc2NhbkF0eExpbmVzLCBzY2FuTWFya2Rvd25IZWFkaW5ncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB7IHJlbW92ZVRhZ3NXaXRoQmFja3VwLCBzY2FuVmF1bHRGb3JNaWdyYXRpb24gfSBmcm9tIFwiLi9taWdyYXRpb25cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uQXBwbHlSZXN1bHQsIE1pZ3JhdGlvblNjYW4gfSBmcm9tIFwiLi9taWdyYXRpb25cIjtcbmltcG9ydCB7IE91dGxpbmVDb2xvcmVyIH0gZnJvbSBcIi4vb3V0bGluZVwiO1xuaW1wb3J0IHR5cGUgeyBDb2xvclZhcmlhYmxlSGFuZGxlLCBSZWFkaW5nRGVwdGhTZXR0aW5ncyB9IGZyb20gXCIuL3NldHRpbmdzXCI7XG5pbXBvcnQge1xuXHRERUZBVUxUX1NFVFRJTkdTLFxuXHRpbnN0YWxsQ29sb3JWYXJpYWJsZXMsXG5cdFJlYWRpbmdEZXB0aFNldHRpbmdUYWIsXG59IGZyb20gXCIuL3NldHRpbmdzXCI7XG5cbmNvbnN0IERFUFRIX0xBQkVMOiBSZWNvcmQ8RGVwdGgsIHN0cmluZz4gPSB7IGludGVuc2l2ZTogXCJcdTdDQkVcdThCRkJcIiwgc2tpbTogXCJcdTc1NjVcdThCRkJcIiB9O1xuXG5pbnRlcmZhY2UgRWRpdG9yV2l0aENtIGV4dGVuZHMgRWRpdG9yIHtcblx0Y20/OiBFZGl0b3JWaWV3O1xufVxuXG4vKipcbiAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBvY2N1cnJlbmNlIFx1N0MzRlx1OEJCMFx1RkYwOHJldmlld2VyIFx1NUI5RVx1NkQ0Qlx1OEJDMVx1NEYyQSBkYXRhLWxpbmUgXHU2NUI5XHU2ODQ4XHU1NDBFXHU3Njg0XHU2NkZGXHU2MzYyXHU4QkJFXHU4QkExXHVGRjA5XHVGRjFBXG4gKiBPYnNpZGlhbiBcdTUyMDZcdTZCQjVcdTYxRDJcdTZFMzJcdTY3RDNcdTIwMTRcdTIwMTRcdThERjNcdTUyMzBcdTRFMkRcdTZCQjVcdTY1RjZcdTk5OTZcdTRFMkEgY2h1bmsgXHU0RTBEXHU1NDJCXHU1MjREXHU5NzYyXHU3Njg0XHU1NDBDXHU1NDBEXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBcdTdFQUYgY2h1bmsgXHU1MTg1XHU4QkExXHU2NTcwXHU1RkM1XHU3MTM2XHU5NTE5XHU0RjREXHUzMDAyXHU4RkQ5XHU5MUNDXHU2NjJGXHU4REU4IGNodW5rIFx1NzY4NFx1NTIwNlx1OTE0RFx1NTY2OFx1RkYxQVxuICogXHU1NDBDXHU0RTAwXHU2NTg3XHU0RUY2XHU1MTg1XHUzMDAxXHU1NDBDXHU0RTAwXHU2NTg3XHU2NzJDXHU3Njg0XHU2ODA3XHU5ODk4XHU2MzA5XHU1MjMwXHU4RkJFXHU5ODdBXHU1RThGXHU1MjA2XHU5MTREXHU1MTY4XHU2NTg3XHU0RUY2XHU1NTJGXHU0RTAwXHU1RThGXHU1M0Y3XHVGRjA4MSBcdThENzdcdTkwMTJcdTU4OUVcdUZGMDlcdUZGMENcbiAqIFx1NUU4Rlx1NTNGN1x1OTAxQVx1OEZDNyBkYXRhc2V0LnJkT2NjIFx1NTE5OVx1NTcyOFx1NTE0M1x1N0QyMFx1NEUwQVx1RkYxQlx1NTE0M1x1N0QyMFx1OTFDRFx1NkUzMlx1NjdEM1x1NjVGNlx1OTFDRFx1NjVCMFx1NTIwNlx1OTE0RFx1MzAwMlxuICogXHU2QjYzXHU3ODZFXHU2MDI3XHU0RjlEXHU4RDU2XHVGRjFBcG9zdHByb2Nlc3NvciBcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTg4QUJcdThDMDNcdTc1MjhcdUZGMDhjaHVua3MgXHU5ODdBXHU1RThGXHU2RTMyXHU2N0QzXHVGRjA5XHUzMDAyXG4gKiBcdTRFMkRcdTkwMTRcdThERjNcdThGNkNcdTY1RjZcdTUyNERcdTk3NjJcdTc2ODRcdTY4MDdcdTk4OThcdTRFMERcdTRGMUFcdTUxRkFcdTczQjAgXHUyMTkyIFx1N0IyQ1x1NEUwMFx1NTkwNFx1NTNFRlx1ODlDMVx1NzY4NFx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1NjJGRlx1NTIzMFx1NUU4Rlx1NTNGNyAxXHVGRjBDXG4gKiBcdTUzRUZcdTgwRkRcdTk1MTlcdTgyNzJcdUZGMUJcdTk2OEZcdTZFREFcdTUyQThcdTUyMzBcdTk4NzZcdTkwRThcdTkxQ0RcdTZFMzJcdTY3RDNcdTU0MEVcdTgxRUFcdTYxMDhcdTMwMDJcdThGRDlcdTY2MkZcdTY1RTBcdTZFOTBcdTg4NENcdTUzRjdcdTUzRUZcdTc1MjhcdTY1RjZcdTc2ODRcdTY3MDBcdTU5N0RcdThGRDFcdTRGM0NcdUZGMENcbiAqIFx1NkJENFx1MzAwQ1x1NkJDRlx1NEUyQSBjaHVuayBcdTkwRkRcdTRFQ0UgMSBcdTY1NzBcdTMwMERcdTRFMjVcdTY4M0NcdTY2RjRcdTU5N0RcdUZGMDhcdTk4N0FcdTVFOEZcdTZFREFcdTUyQThcdTU3M0FcdTY2NkZcdTVCOENcdTUxNjhcdTZCNjNcdTc4NkVcdUZGMDlcdTMwMDJcbiAqL1xuaW50ZXJmYWNlIFByZXZpZXdGaWxlU3RhdGUge1xuXHQvKiogXHU1MTQzXHU3RDIwXHU1RThGXHU1M0Y3XHU3QzNGXHVGRjFBXHU1REYyXHU1MjA2XHU5MTREXHU4RkM3XHU3Njg0XHU1MTQzXHU3RDIwXHVGRjA4XHU3NTI4XHU0RThFXHU1MzNBXHU1MjA2XHU5MUNEXHU2RTMyXHU2N0QzXHU0RTBFXHU5MUNEXHU1OTBEXHU1OTA0XHU3NDA2XHVGRjA5XHUzMDAyICovXG5cdGFzc2lnbmVkOiBTZXQ8SFRNTEVsZW1lbnQ+O1xuXHQvKiogXHU2NTg3XHU2NzJDIFx1MjE5MiBcdTVERjJcdTUyMDZcdTkxNERcdTc2ODRcdTY3MDBcdTU5MjdcdTVFOEZcdTUzRjdcdTMwMDIgKi9cblx0Y291bnRzOiBNYXA8c3RyaW5nLCBudW1iZXI+O1xufVxuXG4vKiogXHU1NDA0XHU2NTg3XHU0RUY2XHU3MkVDXHU3QUNCXHU3QzNGXHU4QkIwXHVGRjFBcGF0aCBcdTIxOTIgXHU3MkI2XHU2MDAxXHUzMDAyXHU1MTQzXHU3RDIwXHU5NjhGIERPTSBcdTk1MDBcdTZCQzFcdTc1MzEgcHJ1bmUgXHU2RTA1XHU3NDA2XHUzMDAyICovXG5jbGFzcyBQcmV2aWV3T2NjdXJyZW5jZUxlZGdlciB7XG5cdHByaXZhdGUgcmVhZG9ubHkgZmlsZXMgPSBuZXcgTWFwPHN0cmluZywgUHJldmlld0ZpbGVTdGF0ZT4oKTtcblxuXHQvKiogXHU3RUQ5IGNodW5rIFx1NTE4NVx1NTE2OFx1OTBFOFx1NjgwN1x1OTg5OFx1NTIwNlx1OTE0RC9cdTc4NkVcdThCQTRcdTVFOEZcdTUzRjdcdTMwMDIgKi9cblx0YXNzaWduKHBhdGg6IHN0cmluZywgaGVhZGluZ3M6IEhUTUxFbGVtZW50W10pOiBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4ge1xuXHRcdGxldCBzdGF0ZSA9IHRoaXMuZmlsZXMuZ2V0KHBhdGgpO1xuXHRcdGlmICghc3RhdGUpIHtcblx0XHRcdHN0YXRlID0geyBhc3NpZ25lZDogbmV3IFNldCgpLCBjb3VudHM6IG5ldyBNYXAoKSB9O1xuXHRcdFx0dGhpcy5maWxlcy5zZXQocGF0aCwgc3RhdGUpO1xuXHRcdH1cblx0XHQvLyBcdTZFMDVcdTc0MDZcdTVERjJcdTgxMzFcdTc5QkJcdTY1ODdcdTY4NjNcdTc2ODRcdTUxNDNcdTdEMjBcdTY3NjFcdTc2RUVcdUZGMDhcdTZFMzJcdTY3RDNcdTY2RkZcdTYzNjJcdTU0MEVcdTY1RTdcdTUxNDNcdTdEMjBcdTRFMERcdTUxOERcdTUxRkFcdTczQjBcdUZGMDlcdTMwMDJcblx0XHRmb3IgKGNvbnN0IGVsIG9mIHN0YXRlLmFzc2lnbmVkKSB7XG5cdFx0XHRpZiAoIWVsLmlzQ29ubmVjdGVkKSBzdGF0ZS5hc3NpZ25lZC5kZWxldGUoZWwpO1xuXHRcdH1cblx0XHRjb25zdCByZXN1bHQgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBoZWFkaW5nIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRjb25zdCBleGlzdGluZyA9IGhlYWRpbmcuZGF0YXNldC5yZE9jYztcblx0XHRcdGlmIChleGlzdGluZyAhPT0gdW5kZWZpbmVkICYmIHN0YXRlLmFzc2lnbmVkLmhhcyhoZWFkaW5nKSkge1xuXHRcdFx0XHQvLyBcdTU0MENcdTRFMDBcdTUxNDNcdTdEMjBcdTkxQ0RcdTU5MERcdTU5MDRcdTc0MDZcdUZGMDhcdTVENENcdTUxNjVcdTU3NTdcdTkwMTBcdTU3NTdcdTU2REVcdThDMDNcdUZGMDlcdUZGMUFcdTZDQkZcdTc1MjhcdTVCODNcdTVERjJcdTY3MDlcdTc2ODRcdTVFOEZcdTUzRjdcdTMwMDJcblx0XHRcdFx0Y29uc3QgbiA9IHBhcnNlSW50KGV4aXN0aW5nLCAxMCk7XG5cdFx0XHRcdGlmICghTnVtYmVyLmlzTmFOKG4pKSB7XG5cdFx0XHRcdFx0cmVzdWx0LnNldChoZWFkaW5nLCBuKTtcblx0XHRcdFx0XHRjb250aW51ZTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdFx0Y29uc3QgdGV4dCA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UoaGVhZGluZy50ZXh0Q29udGVudCA/PyBcIlwiKTtcblx0XHRcdGNvbnN0IG4gPSAoc3RhdGUuY291bnRzLmdldCh0ZXh0KSA/PyAwKSArIDE7XG5cdFx0XHRzdGF0ZS5jb3VudHMuc2V0KHRleHQsIG4pO1xuXHRcdFx0aGVhZGluZy5kYXRhc2V0LnJkT2NjID0gU3RyaW5nKG4pO1xuXHRcdFx0c3RhdGUuYXNzaWduZWQuYWRkKGhlYWRpbmcpO1xuXHRcdFx0cmVzdWx0LnNldChoZWFkaW5nLCBuKTtcblx0XHR9XG5cdFx0cmV0dXJuIHJlc3VsdDtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTdGNkVcdUZGMUFcdTVFOEZcdTUzRjdcdTdBN0FcdTk1RjRcdTk2OEZcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdTRGNUNcdTVFOUZcdTMwMDIgKi9cblx0aW52YWxpZGF0ZShwYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHR0aGlzLmZpbGVzLmRlbGV0ZShwYXRoKTtcblx0fVxufVxuXG4vKipcbiAqIFx1NUI5QVx1NEY0RFx1MzAwQ1x1NTE0OVx1NjgwN1x1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1RkYxQVx1NTE2OFx1NjU4N1x1NjI2Qlx1NjNDRlx1NTQwRVx1NTNENlx1NTE0OVx1NjgwN1x1ODg0Q1x1NEU0Qlx1NTI0RFx1RkYwOFx1NTQyQlx1RkYwOVx1NzY4NFx1NjcwMFx1NTQwRVx1NEUwMFx1NEUyQSBBVFggXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1NTE2OFx1NjU4N1x1OEJBMVx1NjU3MFx1RkYwOFx1NTE0OVx1NjgwN1x1NTQwRVx1OTc2Mlx1NTNFRlx1ODBGRFx1OEZEOFx1NjcwOVx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuICovXG5mdW5jdGlvbiBsb2NhdGVTZWN0aW9uSGVhZGluZyhcblx0Y29udGVudDogc3RyaW5nLFxuXHRjdXJzb3JMaW5lOiBudW1iZXIsXG4pOiB7IHRhcmdldDogUmV0dXJuVHlwZTx0eXBlb2Ygc2NhbkF0eExpbmVzPltudW1iZXJdOyBvY2N1cnJlbmNlOiBudW1iZXIgfSB8IG51bGwge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IGFsbCA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdGxldCB0YXJnZXQ6ICh0eXBlb2YgYWxsKVtudW1iZXJdIHwgbnVsbCA9IG51bGw7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5saW5lID4gY3Vyc29yTGluZSkgYnJlYWs7XG5cdFx0dGFyZ2V0ID0gaDtcblx0fVxuXHRpZiAoIXRhcmdldCkgcmV0dXJuIG51bGw7XG5cdGxldCBvY2N1cnJlbmNlID0gMDtcblx0Zm9yIChjb25zdCBoIG9mIGFsbCkge1xuXHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRhcmdldC5ub3JtYWxpemVkKSBvY2N1cnJlbmNlKys7XG5cdFx0aWYgKGggPT09IHRhcmdldCkgYnJlYWs7XG5cdH1cblx0cmV0dXJuIHsgdGFyZ2V0LCBvY2N1cnJlbmNlOiBNYXRoLm1heChvY2N1cnJlbmNlLCAxKSB9O1xufVxuXG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFJlYWRpbmdEZXB0aFBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG5cdHNldHRpbmdzOiBSZWFkaW5nRGVwdGhTZXR0aW5ncyA9IHsgLi4uREVGQVVMVF9TRVRUSU5HUyB9O1xuXHRyZWFkb25seSBzdG9yZSA9IG5ldyBEZXB0aFN0b3JlKHRoaXMuYXBwKTtcblx0cHJpdmF0ZSByZWFkb25seSBvdXRsaW5lID0gbmV3IE91dGxpbmVDb2xvcmVyKCk7XG5cdHByaXZhdGUgcmVhZG9ubHkgcHJldmlld0xlZGdlciA9IG5ldyBQcmV2aWV3T2NjdXJyZW5jZUxlZGdlcigpO1xuXHRwcml2YXRlIGNvbG9yVmFyaWFibGVzOiBDb2xvclZhcmlhYmxlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgcmVsb2FkVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cdC8qKiBtZXRhZGF0YSBcdTRGRUVcdThCQTJcdTUzRjdcdUZGMUFcdTRFMEUgc3RvcmUudmVyc2lvbiBcdTU0MDhcdTYyMTAgQ00gXHU5MUNEXHU1RUZBXHU0RkUxXHU1M0Y3XHVGRjBDXHU0RkREXHU4QkMxIGVmZmVjdCBcdTUwM0NcdTUzNTVcdThDMDNcdTUzRDhcdTUzMTZcdTMwMDIgKi9cblx0cHJpdmF0ZSBtZXRhUmV2aXNpb24gPSAwO1xuXG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRuZXcgTm90aWNlKG1lc3NhZ2UpO1xuXHR9XG5cblx0YXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcyA9IGluc3RhbGxDb2xvclZhcmlhYmxlcygoKSA9PiB0aGlzLnNldHRpbmdzKTtcblxuXHRcdGF3YWl0IHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0dGhpcy5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlZnJlc2hBbGwoKSk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuXHRcdFx0cmVhZGluZ0RlcHRoRXh0ZW5zaW9uKHtcblx0XHRcdFx0bG9va3VwRGVwdGg6IChwYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKSA9PiB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpLFxuXHRcdFx0XHRwYXRoRm9yVmlldzogKHZpZXcpID0+IHRoaXMucGF0aEZvclZpZXcodmlldyksXG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3Rlck1hcmtkb3duUG9zdFByb2Nlc3NvcigoZWwsIGN0eCkgPT4gdGhpcy5jb2xvclByZXZpZXdIZWFkaW5ncyhlbCwgY3R4LnNvdXJjZVBhdGgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwibW9kaWZ5XCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRlbHNlIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiZGVsZXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcInJlbmFtZVwiLCAoZmlsZSwgb2xkUGF0aCkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUgfHwgb2xkUGF0aCA9PT0gREFUQV9GSUxFKSB7XG5cdFx0XHRcdFx0dGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRcdHJldHVybjtcblx0XHRcdFx0fVxuXHRcdFx0XHR0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhvbGRQYXRoKTtcblx0XHRcdFx0dGhpcy5wcmV2aWV3TGVkZ2VyLmludmFsaWRhdGUob2xkUGF0aCk7XG5cdFx0XHRcdHRoaXMucHJldmlld0xlZGdlci5pbnZhbGlkYXRlKGZpbGUucGF0aCk7XG5cdFx0XHRcdHRoaXMuaW52YWxpZGF0ZUNtUGF0aHMoKTtcblx0XHRcdFx0dm9pZCB0aGlzLnN0b3JlLnJlbmFtZVBhdGgob2xkUGF0aCwgZmlsZS5wYXRoKS50aGVuKFxuXHRcdFx0XHRcdChyZXN1bHQpID0+IHtcblx0XHRcdFx0XHRcdGlmICghcmVzdWx0Lm9rICYmIHJlc3VsdC5lcnJvcikge1xuXHRcdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHtyZXN1bHQuZXJyb3J9YCk7XG5cdFx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0fSxcblx0XHRcdFx0XHQoZSkgPT4ge1xuXHRcdFx0XHRcdFx0Ly8gSU8gXHU1QzQyXHU1RjAyXHU1RTM4XHVGRjA4ZXhpc3RzL3JlYWQvd3JpdGUgXHU2MkQyXHU3RUREXHVGRjA5XHU0RTVGXHU4OTgxXHU4NDNEXHU1MjMwXHU3NTI4XHU2MjM3XHU1M0VGXHU4OUMxXHU3Njg0XHU5MDFBXHU3N0U1XHVGRjBDXG5cdFx0XHRcdFx0XHQvLyBcdTRFMERcdTgwRkRcdTYyMTBcdTRFM0FcdTY3MkFcdTU5MDRcdTc0MDZcdTc2ODQgUHJvbWlzZSByZWplY3Rpb25cdTMwMDJcblx0XHRcdFx0XHRcdHRoaXMubm90aWZ5KGBcdTZFMDVcdTUzNTVcdThERUZcdTVGODRcdTk1MkVcdTY2RjRcdTY1QjBcdTU5MzFcdThEMjVcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWApO1xuXHRcdFx0XHRcdH0sXG5cdFx0XHRcdCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiY3JlYXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLm9uKFwiY2hhbmdlZFwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm47XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHRcdC8vIFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NTNEOFx1NTMxNlx1NTQwRVx1NUU4Rlx1NTNGN1x1N0E3QVx1OTVGNFx1NEY1Q1x1NUU5Rlx1RkYxQVx1OTFDRFx1NkUzMlx1NjdEM1x1NjVGNlx1NEVDRVx1NTkzNFx1NTIwNlx1OTE0RFx1MzAwMlxuXHRcdFx0XHR0aGlzLnByZXZpZXdMZWRnZXIuaW52YWxpZGF0ZShmaWxlLnBhdGgpO1xuXHRcdFx0XHQvLyBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTUzRDhcdTUzMTZcdTRGMUFcdTY1MzlcdTUzRDhcdTk1MkVcdTg5RTNcdTY3OTBcdUZGMDgjTiBcdTU0MEVcdTdGMDBcdTRGOURcdTYzNkVcdUZGMDlcdUZGMENcdTZCNjNcdTU3MjhcdTY2M0VcdTc5M0FcdTc2ODRcdTg4QzVcdTk5NzBcblx0XHRcdFx0Ly8gXHU0RTBFXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU3NzQwXHU4MjcyXHU5MEZEXHU4OTgxXHU5MUNEXHU1RUZBXHVGRjFCZG9jQ2hhbmdlZCBcdTY3MkNcdThFQUJcdTRGMUFcdTg5RTZcdTUzRDEgQ00gXHU5MUNEXHU1RUZBXHVGRjBDXG5cdFx0XHRcdC8vIFx1OEZEOVx1OTFDQ1x1NEUzQlx1ODk4MVx1ODk4Nlx1NzZENlx1MzAwQ1x1NjRBNFx1OTUwMC9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTMwMERcdTdCNDlcdTRFMERcdTdFQ0ZcdTdGMTZcdThGOTFcdTU2NjhcdTc2ODRcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdFx0Ly8gXHU4QkExXHU2NTcwXHU1NjY4XHU1MzU1XHU4QzAzXHU5MDEyXHU1ODlFXHVGRjFBc3RvcmUudmVyc2lvbiBcdTRFMERcdTUzRDhcdTY1RjYgZWZmZWN0IFx1NTAzQ1x1NEU1Rlx1NUZDNVx1OTg3Qlx1NTNEOFx1NTMxNlx1RkYwQ1xuXHRcdFx0XHQvLyBcdTU0MjZcdTUyMTkgQ00gXHU3Njg0IFN0YXRlRmllbGQgXHU2NTM2XHU1MjMwXHU1NDBDXHU1MDNDXHU0RTBEXHU4OUU2XHU1M0QxXHU5MUNEXHU1RUZBXHUzMDAyXG5cdFx0XHRcdHRoaXMubWV0YVJldmlzaW9uKys7XG5cdFx0XHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHRcdFx0dGhpcy5yZXJlbmRlclByZXZpZXdzKCk7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAud29ya3NwYWNlLm9uKFwiYWN0aXZlLWxlYWYtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJsYXlvdXQtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJmaWxlLW9wZW5cIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcInRvZ2dsZS1yZWFkaW5nLWRlcHRoXCIsXG5cdFx0XHRuYW1lOiBcIlx1NTIwN1x1NjM2Mlx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiLFxuXHRcdFx0Y2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpO1xuXHRcdFx0XHRpZiAoIXZpZXcpIHJldHVybiBmYWxzZTtcblx0XHRcdFx0aWYgKCFjaGVja2luZykgdm9pZCB0aGlzLnRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXcpO1xuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHRcdH0sXG5cdFx0fSk7XG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcIm1pZ3JhdGUtaGVhZGluZy10YWdzXCIsXG5cdFx0XHRuYW1lOiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU1MjMwXHU2RTA1XHU1MzU1XCIsXG5cdFx0XHRjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJ1bk1pZ3JhdGlvbigpLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cblx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG5cdFx0XHR0aGlzLm91dGxpbmUuYXR0YWNoKHRoaXMuYXBwLCB0aGlzLnN0b3JlKTtcblx0XHRcdHRoaXMucmVmcmVzaEFsbCgpO1xuXHRcdH0pO1xuXHR9XG5cblx0b251bmxvYWQoKTogdm9pZCB7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8uZGlzcG9zZSgpO1xuXHRcdHRoaXMub3V0bGluZS5kZXRhY2goKTtcblx0XHRpZiAodGhpcy5yZWxvYWRUaW1lciAhPT0gbnVsbCkgY2xlYXJUaW1lb3V0KHRoaXMucmVsb2FkVGltZXIpO1xuXHR9XG5cblx0YXN5bmMgbG9hZFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHRoaXMuc2V0dGluZ3MgPSB7XG5cdFx0XHQuLi5ERUZBVUxUX1NFVFRJTkdTLFxuXHRcdFx0Li4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UmVhZGluZ0RlcHRoU2V0dGluZ3M+IHwgbnVsbCksXG5cdFx0fTtcblx0fVxuXG5cdGFzeW5jIHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuXHRcdHRoaXMuY29sb3JWYXJpYWJsZXM/LnJlZnJlc2goKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTUxOTlcdTUxNjVcdTVGODhcdTVGRUJcdUZGMENcdTk2MzJcdTYyOTZcdTU0MDhcdTVFNzZcdTU0MENcdTZCNjVcdTkwMjBcdTYyMTBcdTc2ODRcdThGREVcdTdFRUQgbW9kaWZ5IFx1NEU4Qlx1NEVGNlx1MzAwMiAqL1xuXHRwcml2YXRlIHNjaGVkdWxlUmVsb2FkKCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdFx0dGhpcy5yZWxvYWRUaW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0dGhpcy5yZWxvYWRUaW1lciA9IG51bGw7XG5cdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0fSwgMzAwKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdTU0MEVcdTc2ODRcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUyMzdcdTY1QjBcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoQWxsKCk6IHZvaWQge1xuXHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHR9XG5cblx0cHJpdmF0ZSBpdGVyYXRlTWFya2Rvd25WaWV3cyhmbjogKHZpZXc6IE1hcmtkb3duVmlldykgPT4gdm9pZCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwibWFya2Rvd25cIikpIHtcblx0XHRcdGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgTWFya2Rvd25WaWV3O1xuXHRcdFx0aWYgKHZpZXcpIGZuKHZpZXcpO1xuXHRcdH1cblx0fVxuXG5cdC8qKiBDTSBcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdUZGMUFcdTcyNDhcdTY3MkNcdTAwRDdcdTU5MjdcdThEMjhcdTY1NzArbWV0YWRhdGEgXHU0RkVFXHU4QkEyXHU1M0Y3XHU1NDA4XHU2MjEwIGVmZmVjdCBcdTUwM0NcdUZGMENcdTRGRERcdThCQzFcdTRFRkJcdTRGNTVcdTUyMzdcdTY1QjBcdTZFOTBcdTkwRkRcdTg5RTZcdTUzRDFcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoRWRpdG9ycygpOiB2b2lkIHtcblx0XHRjb25zdCBzaWduYWwgPSB0aGlzLnN0b3JlLnZlcnNpb24gKiAxMDAwMDAzICsgdGhpcy5tZXRhUmV2aXNpb247XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZERhdGFWZXJzaW9uRWZmZWN0Lm9mKHNpZ25hbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU1MjA3XHU2MzYyXHU3QjE0XHU4QkIwL1x1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1OEJBOSBDTSBcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTgxRUFcdTVERjFcdTVCRjlcdTVFOTRcdTc2ODRcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTMwMDIgKi9cblx0cHJpdmF0ZSBpbnZhbGlkYXRlQ21QYXRocygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRjb25zdCBjbSA9ICh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbTtcblx0XHRcdGNtPy5kaXNwYXRjaCh7IGVmZmVjdHM6IHJkSW52YWxpZGF0ZVBhdGhFZmZlY3Qub2YobnVsbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogRWRpdG9yVmlldyBcdTIxOTIgXHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyXHU0RTBEXHU3RjEzXHU1QjU4XHVGRjFBXHU2NTg3XHU0RUY2XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFIHZpZXcuZmlsZS5wYXRoIFx1NTNEOFx1NTMxNlx1RkYwQ1xuXHQgKiBcdTdGMTNcdTVCNThcdTRGMUFcdTdFRDlcdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTc2ODRcdTdCMTRcdThCQjBcdTdFRTdcdTdFRURcdTc1MjhcdTY1RTdcdThERUZcdTVGODRcdTY3RTVcdTZFMDVcdTUzNTVcdUZGMUJcdTUzRjZcdTY1NzBcdTkxQ0ZcdTdFQTdcdTVGODhcdTVDMEZcdUZGMENcdTZCQ0ZcdTZCMjFcdTkxQ0RcdTVFRkFcdTg4QzVcdTk5NzBcblx0ICogXHU2NUY2XHU5MDREXHU1Mzg2XHU0RTAwXHU5MDREXHU3Njg0XHU2MjEwXHU2NzJDXHU1M0VGXHU1RkZEXHU3NTY1XHVGRjA4XHU5MUNEXHU1RUZBXHU2NzJDXHU4RUFCXHU2NjJGXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIHBhdGhGb3JWaWV3KGNtOiBFZGl0b3JWaWV3KTogc3RyaW5nIHwgbnVsbCB7XG5cdFx0bGV0IGZvdW5kOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRpZiAoZm91bmQpIHJldHVybjtcblx0XHRcdGlmICgodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY20gPT09IGNtICYmIHZpZXcuZmlsZSkge1xuXHRcdFx0XHRmb3VuZCA9IHZpZXcuZmlsZS5wYXRoO1xuXHRcdFx0fVxuXHRcdH0pO1xuXHRcdHJldHVybiBmb3VuZDtcblx0fVxuXG5cdC8qKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTkxQ0RcdTZFMzJcdTY3RDNcdUZGMUFcdTRGMThcdTUxNDhcdTVCOThcdTY1QjkgcmVyZW5kZXIoKVx1RkYwOE9ic2lkaWFuIDEuOStcdUZGMDlcdUZGMENcdTkwMDBcdTUzMTZcdTUyMzAgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyXHUzMDAyICovXG5cdHByaXZhdGUgcmVyZW5kZXJQcmV2aWV3cygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHQvLyBTQUZFVFk6IE1hcmtkb3duUHJldmlld1ZpZXcgXHU3QzdCXHU1NzhCXHU1OEYwXHU2NjBFXHU2RURFXHU1NDBFXHU0RThFXHU1QjlFXHU3M0IwXHUyMDE0XHUyMDE0cmVyZW5kZXIoKSBcdTVCOThcdTY1QjlcdTY1QjlcdTZDRDVcblx0XHRcdC8vIFx1NEUwRSBsZWdhY3kgcmVuZGVyZXIucmVyZW5kZXIgXHU5MEZEXHU1NzI4XHU4RkQwXHU4ODRDXHU2NUY2XHU0RjdGXHU3NTI4XHU1OTFBXHU1RTc0XHVGRjFCXHU0RTI0XHU4MDA1XHU5MEZEXHU3RjNBXHU1OTMxXHU2NUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHUzMDAyXG5cdFx0XHRjb25zdCBwcmV2aWV3ID0gdmlldy5wcmV2aWV3TW9kZSBhcyB1bmtub3duIGFzIHtcblx0XHRcdFx0cmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkO1xuXHRcdFx0XHRyZW5kZXJlcj86IHsgcmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkIH07XG5cdFx0XHR9O1xuXHRcdFx0aWYgKHR5cGVvZiBwcmV2aWV3Py5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlcmVuZGVyKHRydWUpO1xuXHRcdFx0ZWxzZSBpZiAodHlwZW9mIHByZXZpZXc/LnJlbmRlcmVyPy5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlbmRlcmVyLnJlcmVuZGVyKHRydWUpO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBwb3N0cHJvY2Vzc29yXHVGRjFBXHU3RUQ5XHU1NDdEXHU0RTJEXHU2RTA1XHU1MzU1XHU3Njg0XHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU1MkEwXHU3QzdCXHUzMDAyXG5cdCAqIG9jY3VycmVuY2UgXHU3NTMxIFByZXZpZXdPY2N1cnJlbmNlTGVkZ2VyIFx1OERFOCBjaHVuayBcdTUyMDZcdTkxNERcdUZGMDhPYnNpZGlhbiAxLjE1LjAgXHU1QjlFXHU2RDRCXG5cdCAqIFx1NjgwN1x1OTg5OFx1NTE0M1x1N0QyMFx1NkNBMVx1NjcwOSBkYXRhLWxpbmVcdUZGMENcdTg4NENcdTUzRjdcdTY1QjlcdTY4NDhcdTRFMERcdTUzRUZcdTg4NENcdUZGMDlcdTMwMDJcdTk4N0FcdTVFOEZcdTZFREFcdTUyQThcdTU3M0FcdTY2NkZcdTVCOENcdTUxNjhcdTZCNjNcdTc4NkVcdUZGMUJcblx0ICogXHU0RTJEXHU5MDE0XHU4REYzXHU4RjZDXHU1MjMwXHU1NDBDXHU2NTg3XHU2NzJDXHU2ODA3XHU5ODk4XHU0RTRCXHU1NDBFXHU2NUY2XHU3QjJDXHU0RTAwXHU1OTA0XHU1M0VGXHU4OUMxXHU3Njg0XHU0RjFBXHU5NTE5XHU2MkZGXHU1RThGXHU1M0Y3IDFcdTIwMTRcdTIwMTRcdTZFREFcdTUyQThcdTU2REVcdTk4NzZcdTkwRThcblx0ICogXHU5MUNEXHU2RTMyXHU2N0QzXHU1NDBFXHU4MUVBXHU2MTA4XHVGRjBDXHU0RTE0XHU2NTg3XHU0RUY2XHU1MTg1XHU1QkI5XHU1M0Q4XHU1MzE2XHU2NUY2IGxlZGdlciBcdTRGNUNcdTVFOUZcdTkxQ0RcdThCQTFcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29sb3JQcmV2aWV3SGVhZGluZ3MoZWw6IEhUTUxFbGVtZW50LCBzb3VyY2VQYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRpZiAoIXRoaXMuc3RvcmUuZGF0YVtzb3VyY2VQYXRoXSkgcmV0dXJuO1xuXHRcdGNvbnN0IGhlYWRpbmdzOiBIVE1MRWxlbWVudFtdID0gW107XG5cdFx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkgaGVhZGluZ3MucHVzaChoKTtcblx0XHRpZiAoaGVhZGluZ3MubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3Qgb2NjdXJyZW5jZXMgPSB0aGlzLnByZXZpZXdMZWRnZXIuYXNzaWduKHNvdXJjZVBhdGgsIGhlYWRpbmdzKTtcblx0XHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGhlYWRpbmcudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0XHRpZiAodGV4dC5sZW5ndGggPT09IDApIGNvbnRpbnVlO1xuXHRcdFx0aGVhZGluZy5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSBvY2N1cnJlbmNlcy5nZXQoaGVhZGluZykgPz8gMTtcblx0XHRcdGNvbnN0IGRlcHRoID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChzb3VyY2VQYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaGVhZGluZy5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdUZGMUFcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTg4NENcdTU0MTFcdTUyNERcdTYyN0VcdTY3MDBcdThGRDFcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwOFx1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1OEJFRFx1NEU0OVx1RkYwOVx1RkYwQ1xuXHQgKiBcdTYzMDkgXHU2NUUwIFx1MjE5MiBcdTdDQkVcdThCRkIgXHUyMTkyIFx1NzU2NVx1OEJGQiBcdTIxOTIgXHU2NUUwIFx1NUZBQVx1NzNBRlx1NTE5OVx1NTZERVx1NkUwNVx1NTM1NVx1MzAwMlx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NEUwQlx1NkNBMVx1NjcwOVx1NTE0OVx1NjgwN1x1RkYwQ1xuXHQgKiBcdTkwMDBcdTU2REVcdTY1ODdcdTRFRjZcdTdCMkNcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdTRFQ0RcdTcxMzZcdTRFMERcdTdCMjZcdTU0MDhcdTc2RjRcdTg5QzlcdTIwMTRcdTIwMTRcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYzRDBcdTc5M0FcdTUzQkJcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTYyNjdcdTg4NENcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgYXN5bmMgdG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldzogTWFya2Rvd25WaWV3KTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgZmlsZSA9IHZpZXcuZmlsZTtcblx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1RjUzXHU1MjREXHU2Q0ExXHU2NzA5XHU2MjUzXHU1RjAwXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodGhpcy5zdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwicmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHZpZXcuZ2V0TW9kZSgpID09PSBcInByZXZpZXdcIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdThCRjdcdTU3MjhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDhcdTUxNDlcdTY4MDdcdTU3MjhcdTY3RDBcdTRFMkFcdTdBRTBcdTgyODJcdTUxODVcdUZGMDlcdTYyNjdcdTg4NENcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGVkaXRvciA9IHZpZXcuZWRpdG9yO1xuXHRcdGlmICghZWRpdG9yIHx8IHR5cGVvZiBlZGl0b3IuZ2V0VmFsdWUgIT09IFwiZnVuY3Rpb25cIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTdGMTZcdThGOTFcdTU2NjhcdTRFMERcdTUzRUZcdTc1MjhcdUZGMENcdTY1RTBcdTZDRDVcdTVCOUFcdTRGNERcdTVGNTNcdTUyNERcdTY4MDdcdTk4OThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxvY2F0ZWQgPSBsb2NhdGVTZWN0aW9uSGVhZGluZyhlZGl0b3IuZ2V0VmFsdWUoKSwgZWRpdG9yLmdldEN1cnNvcigpLmxpbmUpO1xuXHRcdGlmICghbG9jYXRlZCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTUxNDlcdTY4MDdcdTRFNEJcdTUyNERcdTZDQTFcdTY3MDlcdTY4MDdcdTk4OThcdUZGMENcdTY1RTBcdTZDRDVcdTc4NkVcdTVCOUFcdTdBRTBcdTgyODJcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IHsgdGFyZ2V0LCBvY2N1cnJlbmNlIH0gPSBsb2NhdGVkO1xuXHRcdC8vIGNhbm9uaWNhbEtleVx1RkYxQVx1NkUwNVx1NTM1NVx1OTFDQ1x1ODJFNVx1NURGMlx1NjcwOVx1OEJFNVx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOVx1RkYwQ1xuXHRcdC8vIFx1NjZGNFx1NjVCMFx1NUZDNVx1OTg3Qlx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1RkYwQ1x1NEUwRFx1ODBGRFx1NTIzNlx1OTAyMFx1NUU3M1x1ODg0Q1x1OTUyRVx1MzAwMlxuXHRcdGNvbnN0IGtleSA9IHRoaXMuc3RvcmUuY2Fub25pY2FsS2V5KGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGN1cnJlbnQgPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGxldCBuZXh0OiBEZXB0aCB8IG51bGwgPSBudWxsO1xuXHRcdGlmIChjdXJyZW50ID09PSBudWxsKSBuZXh0ID0gXCJpbnRlbnNpdmVcIjtcblx0XHRlbHNlIGlmIChjdXJyZW50ID09PSBcImludGVuc2l2ZVwiKSBuZXh0ID0gXCJza2ltXCI7XG5cdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5zdG9yZS5tdXRhdGUoW3sgcGF0aDogZmlsZS5wYXRoLCBrZXksIGRlcHRoOiBuZXh0IH1dKTtcblx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0dGhpcy5ub3RpZnkocmVzdWx0LmVycm9yID8/IFwiXHU1MTk5XHU1MTY1XHU1OTMxXHU4RDI1XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBsYWJlbCA9IG5leHQgPT09IG51bGwgPyBcIlx1NjVFMFwiIDogREVQVEhfTEFCRUxbbmV4dF07XG5cdFx0dGhpcy5ub3RpZnkoYFx1MzAwQyR7dGFyZ2V0LnJhd1RleHR9XHUzMDBEXHUyMTkyICR7bGFiZWx9YCk7XG5cdH1cblxuXHQvKiogXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU1MTY1XHU1M0UzXHVGRjFBXHU1MTQ4XHU2MjZCXHU2M0NGXHVGRjBDXHU1MThEXHU3NTI4XHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHUzMDAyICovXG5cdHByaXZhdGUgYXN5bmMgcnVuTWlncmF0aW9uKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGNvbnN0IHNjYW4gPSBhd2FpdCBzY2FuVmF1bHRGb3JNaWdyYXRpb24odGhpcy5hcHApO1xuXHRcdGlmIChzY2FuLmhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NkNBMVx1NjcwOVx1NjI3RVx1NTIzMFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NEUwMFx1ODFGNFx1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdTMwMDJcblx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHtcblx0XHRcdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRcdFx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdFx0fTtcblx0XHRjb25zdCBjdXJyZW50UmF3ID0gKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpID8gYXdhaXQgYWRhcHRlci5yZWFkKERBVEFfRklMRSkgOiBudWxsO1xuXHRcdGNvbnN0IGRpZmYgPSBkaWZmU2NhbkFnYWluc3REYXRhKHNjYW4ubWF0Y2hlcywgY3VycmVudFJhdyk7XG5cdFx0bmV3IE1pZ3JhdGlvbk1vZGFsKHRoaXMuYXBwLCB0aGlzLCBzY2FuLCBkaWZmKS5vcGVuKCk7XG5cdH1cbn1cblxuLyoqXG4gKiBcdThGQzFcdTc5RkJcdTc4NkVcdThCQTRcdTVGMzlcdTdBOTdcdUZGMUFcdTVDNTVcdTc5M0EgZHJ5LXJ1biBcdTYyQTVcdTU0NEFcdUZGMDhcdThCQTFcdTY1NzBcdTMwMDFcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDFcdTVERUVcdTVGMDJcdTY2MEVcdTdFQzZcdUZGMDlcdUZGMENcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NjI2N1x1ODg0Q1x1MzAwQ1x1NTkwN1x1NEVGRCBcdTIxOTIgXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFIFx1MjE5MiBcdTU0MDhcdTVFNzZcdThGREJcdTZFMDVcdTUzNTVcdTMwMERcdTMwMDJcdTYyNjdcdTg4NENcdTdFRDNcdTY3OUNcdTUzOUZcdTU3MzBcdTVDNTVcdTc5M0FcdUZGMENcdTRFMERcdTgxRUFcdTUyQThcdTUxNzNcdTdBOTdcdTMwMDJcbiAqL1xuY2xhc3MgTWlncmF0aW9uTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG5cdHByaXZhdGUgcnVubmluZyA9IGZhbHNlO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogaW1wb3J0KFwib2JzaWRpYW5cIikuQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhQbHVnaW4sXG5cdFx0cHJpdmF0ZSByZWFkb25seSBzY2FuOiBNaWdyYXRpb25TY2FuLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgZGlmZjogUmV0dXJuVHlwZTx0eXBlb2YgZGlmZlNjYW5BZ2FpbnN0RGF0YT4sXG5cdCkge1xuXHRcdHN1cGVyKGFwcCk7XG5cdH1cblxuXHRvbk9wZW4oKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG5cdFx0Y29udGVudEVsLmVtcHR5KCk7XG5cdFx0Y29udGVudEVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXCIgfSk7XG5cblx0XHRjb25zdCByZXBvcnQgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1RkYxQSR7dGhpcy5zY2FuLmZpbGVDb3VudH0gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjBDXHU3Q0JFXHU4QkZCICR7dGhpcy5zY2FuLmludGVuc2l2ZUNvdW50fSBcdTgyODJcdUZGMENcdTc1NjVcdThCRkIgJHt0aGlzLnNjYW4uc2tpbUNvdW50fSBcdTgyODJcdUZGMDhcdTUxNzEgJHt0aGlzLnNjYW4uaGl0cy5sZW5ndGh9IFx1Njc2MVx1RkYwOWAsXG5cdFx0KTtcblx0XHRpZiAodGhpcy5kaWZmLnBhcnNlRXJyb3IpIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTczQjBcdTY3MDkgcmVhZGluZy1kZXB0aC5qc29uIFx1NjM1Rlx1NTc0Rlx1RkYxQSR7dGhpcy5kaWZmLnBhcnNlRXJyb3J9YCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiICBcdThGQzFcdTc5RkJcdTRFMERcdTRGMUFcdTUxOTlcdTUxNjVcdTZFMDVcdTUzNTVcdUZGMENcdThCRjdcdTUxNDhcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJcIik7XG5cdFx0fSBlbHNlIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdHRoaXMuZGlmZi5tYXRjaGVzRXhpc3Rpbmdcblx0XHRcdFx0XHQ/IFwiXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1REYyXHU1MTY4XHU5MEU4XHU1MzA1XHU1NDJCIFx1MjcxM1wiXG5cdFx0XHRcdFx0OiBgXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MVx1N0YzQVx1NTkzMVx1NjIxNlx1NEUwRFx1NEUwMFx1ODFGNFx1RkYwQ1x1NUMwNlx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NWAsXG5cdFx0XHQpO1xuXHRcdFx0aWYgKHRoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGggPiAwKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYCAgXHU2RTA1XHU1MzU1XHU0RTJEXHU1M0U2XHU2NzA5ICR7dGhpcy5kaWZmLmV4dHJhSW5Kc29uLmxlbmd0aH0gXHU2NzYxXHU2NUUwXHU1QkY5XHU1RTk0XHU2ODA3XHU3QjdFXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4XHU0RkREXHU3NTU5XHU0RTBEXHU1MkE4XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGxpbmVzLnB1c2goXCJcIik7XG5cdFx0bGluZXMucHVzaChcIlx1Nzg2RVx1OEJBNFx1NTQwRVx1NUMwNlx1RkYxQVx1MjQ2MCBcdTU5MDdcdTRFRkRcdTg4QUJcdTY1MzlcdTY1ODdcdTRFRjZcdTUyMzAgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vXCIpO1xuXHRcdGxpbmVzLnB1c2goXCIgICAgICAgICAgIFx1MjQ2MSBcdTUyMjBcdTk2NjRcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjIgXHU2MjhBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblwiKTtcblx0XHRpZiAodGhpcy5zY2FuLmNvbGxpc2lvbnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChcIlwiKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke3RoaXMuc2Nhbi5jb2xsaXNpb25zLmxlbmd0aH0gXHU2NzYxXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHU2NDlFXHU5NTJFXHVGRjBDXHU1QzA2XHU4OEFCXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MTk5XHU1MTY1XHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFBYCk7XG5cdFx0XHRmb3IgKGNvbnN0IGMgb2YgdGhpcy5zY2FuLmNvbGxpc2lvbnMuc2xpY2UoMCwgNSkpIHtcblx0XHRcdFx0bGluZXMucHVzaChgICAke2MucGF0aH0gOjogJHtjLmtleX1cdUZGMDhcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTRFMEVcdTMwMEMke2MuYmFzZX1cdTMwMERcdTdCMkMgJHtjLm9jY3VycmVuY2V9IFx1NkIyMVx1NjVFMFx1NkNENVx1NTMzQVx1NTIwNlx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdFx0bGluZXMucHVzaChcIiAgXHU1OTgyXHU5NzAwXHU1MjEyXHU1MjA2XHU4RkQ5XHU0RTlCXHU3QUUwXHU4MjgyXHVGRjBDXHU4QkY3XHU1MTQ4XHU3RUQ5XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU2NTM5XHU1NDBEXHU0RUU1XHU2RDg4XHU5NjY0XHU2QjY3XHU0RTQ5XHUzMDAyXCIpO1xuXHRcdH1cblx0XHRyZXBvcnQuc2V0VGV4dChsaW5lcy5qb2luKFwiXFxuXCIpKTtcblxuXHRcdGlmICh0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPiAwKSB7XG5cdFx0XHRjb25zdCBkZXRhaWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRcdGRldGFpbC5zZXRUZXh0KFxuXHRcdFx0XHR0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZFxuXHRcdFx0XHRcdC5zbGljZSgwLCAyMClcblx0XHRcdFx0XHQubWFwKChtKSA9PiBgJHttLnBhdGh9IDo6ICR7bS5rZXl9XHVGRjA4XHU2MjZCXHU2M0NGPSR7bS5zY2FubmVkfVx1RkYwQ1x1NzNCMFx1NjcwOT0ke20uZXhpc3RpbmcgPz8gXCJcdTY1RTBcIn1cdUZGMDlgKVxuXHRcdFx0XHRcdC5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMjBcblx0XHRcdFx0XHRcdD8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MWBcblx0XHRcdFx0XHRcdDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblxuXHRcdGNvbnN0IHJvdyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtY29uZmlybS1idXR0b25zXCIgfSk7XG5cdFx0Y29uc3QgY29uZmlybSA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU3ODZFXHU4QkE0XHU4RkMxXHU3OUZCXCIsIGNsczogXCJtb2Qtd2FybmluZ1wiIH0pO1xuXHRcdGNvbnN0IGNhbmNlbCA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU1M0Q2XHU2RDg4XCIgfSk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHR9XG5cdFx0Y2FuY2VsLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB0aGlzLmNsb3NlKCkpO1xuXHRcdGNvbmZpcm0uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsICgpID0+IHtcblx0XHRcdGlmICh0aGlzLnJ1bm5pbmcpIHJldHVybjtcblx0XHRcdHRoaXMucnVubmluZyA9IHRydWU7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHRcdGNvbmZpcm0uc2V0VGV4dChcIlx1OEZDMVx1NzlGQlx1NEUyRFx1MjAyNlwiKTtcblx0XHRcdHZvaWQgdGhpcy5leGVjdXRlKCkudGhlbigoc3VtbWFyeSkgPT4ge1xuXHRcdFx0XHRjb25maXJtLnNldFRleHQoXCJcdTVERjJcdTVCOENcdTYyMTBcIik7XG5cdFx0XHRcdGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pLnNldFRleHQoc3VtbWFyeSk7XG5cdFx0XHR9KTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgYXN5bmMgZXhlY3V0ZSgpOiBQcm9taXNlPHN0cmluZz4ge1xuXHRcdGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXG5cdFx0Ly8gXHU5ODdBXHU1RThGXHVGRjA4XHU1OTBEXHU5QThDXHU3RUEwXHU2QjYzXHU1NDBFXHU3Njg0XHU4QkJFXHU4QkExXHVGRjA5XHVGRjFBXG5cdFx0Ly8gIDEuIFx1NTE0OFx1OUE4Q1x1OEJDMVx1NkUwNVx1NTM1NVx1NUY1M1x1NTI0RFx1NTNFRlx1NTE5OVx1MjAxNFx1MjAxNFx1NEUwRFx1NTNFRlx1NTE5OVx1NUMzMVx1NEUyRFx1NkI2Mlx1RkYwQ1x1NEUwRFx1NTJBOFx1NEVGQlx1NEY1NVx1NjU4N1x1NEVGNlx1RkYxQlxuXHRcdC8vICAyLiBcdTU5MDdcdTRFRkRcdTVFNzZcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdUZGMUJcdTYyNkJcdTYzQ0ZcdTU0MEVcdTg4QUJcdTdGMTZcdThGOTFcdThGQzdcdTc2ODRcdTY3NjFcdTc2RUVcdTgxRUFcdTUyQThcdThERjNcdThGQzdcdUZGMUJcblx0XHQvLyAgMy4gXHU2MzA5XHUzMDBDXHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHUzMDBEXHU5MUNEXHU3Qjk3XHU1NDA4XHU1RTc2XHU5NTJFXHUyMDE0XHUyMDE0XHU4RkM3XHU2NzFGXHU2QjhCXHU3NTU5XHU3Njg0XHU1RTI2XHU2ODA3XHU3QjdFXHU4ODRDXHU0RTVGXHU0RjFBXHU4QkExXHU1MTY1XG5cdFx0Ly8gICAgIG9jY3VycmVuY2UgXHU3RjE2XHU1M0Y3XHVGRjBDXHU5NTJFXHU2QzM4XHU4RkRDXHU2MzA3XHU1NDExXHU3NzFGXHU1QjlFXHU0RjREXHU3RjZFXHVGRjFCXG5cdFx0Ly8gIDQuIFx1NEUwMFx1NkIyMVx1NjAyN1x1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYxQVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NSArIFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNCArIFx1NjVFMlx1NjcwOVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOFx1NTE0OFx1NTIyMFx1NTQwRVx1NTE5OVx1RkYwOVx1MzAwMlxuXHRcdC8vIFx1N0IyQyA0IFx1NkI2NVx1NTE5OVx1NEUwRFx1OEZEQlx1NjVGNlx1N0VEOVx1NTFGQVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1NTE2NVx1Njc2MVx1NzZFRVx1NzY4NFx1NjYwRVx1N0VDNiArIFx1NTkwN1x1NEVGRFx1NEY0RFx1N0Y2RVx1RkYwQ1x1NEY5Qlx1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGNvbnN0IHByb2JlID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKFtdKTtcblx0XHRpZiAoIXByb2JlLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU4RkMxXHU3OUZCXHU0RTJEXHU2QjYyXHVGRjFBJHtwcm9iZS5lcnJvciA/PyBcInJlYWRpbmctZGVwdGguanNvbiBcdTVGNTNcdTUyNERcdTRFMERcdTUzRUZcdTUxOTlcIn1gKTtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTY3MkFcdTUyMjBcdTk2NjRcdTRFRkJcdTRGNTVcdTY4MDdcdTdCN0VcdTMwMDJcdTRGRUVcdTU5MERcdTZFMDVcdTUzNTVcdTU0MEVcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdTUzNzNcdTUzRUZcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cblx0XHRjb25zdCBhcHBseSA9IGF3YWl0IHJlbW92ZVRhZ3NXaXRoQmFja3VwKHRoaXMuYXBwLCB0aGlzLnNjYW4uaGl0cyk7XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTU5MDdcdTRFRkQgJHthcHBseS5iYWNrZWRVcEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjYgXHUyMTkyICR7YXBwbHkuYmFja3VwRGlyfS9cXG5cdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgJHthcHBseS5yZW1vdmVkVGFnc30gXHU1OTA0XHVGRjA4XHU2NTM5XHU1MTk5ICR7YXBwbHkubW9kaWZpZWRGaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmIChhcHBseS5zdGFsZVNraXBwZWQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgJHthcHBseS5zdGFsZVNraXBwZWR9IFx1Njc2MVx1NTZFMFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1N0YxNlx1OEY5MVx1ODAwQ1x1OERGM1x1OEZDN1x1RkYwOFx1NjgwN1x1N0I3RVx1NEVDRFx1NTcyOFx1RkYwQ1x1NTNFRlx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1RkYwOWApO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuZXJyb3JzLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LmVycm9ycy5sZW5ndGh9IFx1NEUyQVx1OTUxOVx1OEJFRlx1RkYxQWApO1xuXHRcdFx0bGluZXMucHVzaChhcHBseS5lcnJvcnMuc2xpY2UoMCwgMTApLmpvaW4oXCJcXG5cIikpO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuYXBwbGllZEhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2Q0ExXHU2NzA5XHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU2ODA3XHU3QjdFXHVGRjBDXHU2RTA1XHU1MzU1XHU2NzJBXHU2NTM5XHU1MkE4XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdFx0fVxuXG5cdFx0Y29uc3QgYnVpbHQgPSB0aGlzLmJ1aWxkTWVyZ2VFZGl0cyhhcHBseSk7XG5cdFx0aWYgKGJ1aWx0LnNraXBwZWRDb2xsaXNpb25zLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGBcdTI2QTAgJHtidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5sZW5ndGh9IFx1Njc2MVx1NjQ5RVx1OTUyRVx1OERGM1x1OEZDN1x1NjcyQVx1NTE5OVx1NTE2NVx1RkYwOFx1NjgwN1x1N0I3RVx1NURGMlx1NTIyMFx1RkYwQ1x1OTcwMFx1NjI0Qlx1NURFNVx1NTkwNFx1NzQwNlx1RkYwOVx1RkYxQWAsXG5cdFx0XHQpO1xuXHRcdFx0bGluZXMucHVzaChidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5zbGljZSgwLCA1KS5qb2luKFwiXFxuXCIpKTtcblx0XHR9XG5cdFx0Y29uc3QgZWRpdHMgPSBidWlsdC5lZGl0cztcblxuXHRcdC8vIFx1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYwQ1x1NTkzMVx1OEQyNVx1OTFDRFx1OEJENVx1NEUwMFx1NkIyMVx1RkYxQlx1NEVDRFx1NTkzMVx1OEQyNVx1NTIxOVx1NjI4QVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1Njc2MVx1NzZFRVx1NjYwRVx1N0VDNlx1NEVBNFx1N0VEOVx1NzUyOFx1NjIzN1x1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGxldCBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU1OTMxXHU4RDI1XHVGRjA4JHttZXJnZWQuZXJyb3IgPz8gXCJcdTY3MkFcdTc3RTVcdTk1MTlcdThCRUZcIn1cdUZGMDlcdUZGMUFcdTY4MDdcdTdCN0VcdTVERjJcdTUyMjBcdTk2NjRcdTRGNDZcdTY3NjFcdTc2RUVcdTY3MkFcdTUxOTlcdTUxNjVcdTMwMDJgKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1NTM5Rlx1NTlDQlx1N0IxNFx1OEJCMFx1NTkwN1x1NEVGRFx1NTcyOCAke2FwcGx5LmJhY2t1cERpcn0vXHVGRjBDXHU1M0VGXHU0RUNFXHU0RTJEXHU2MDYyXHU1OTBEXHU2ODA3XHU3QjdFXHVGRjFCYCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2MjE2XHU2MjRCXHU1MkE4XHU2MjhBXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU1MTk5XHU1MTY1IHJlYWRpbmctZGVwdGguanNvblx1RkYxQVwiKTtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGVkaXRzXG5cdFx0XHRcdFx0LmZpbHRlcigoZSkgPT4gZS5kZXB0aCAhPT0gbnVsbClcblx0XHRcdFx0XHQuc2xpY2UoMCwgMzApXG5cdFx0XHRcdFx0Lm1hcCgoZSkgPT4gYCAgXCIke2UucGF0aH1cIiA6OiBcIiR7ZS5rZXl9XCI6IFwiJHtlLmRlcHRofVwiYClcblx0XHRcdFx0XHQuam9pbihcIlxcblwiKSxcblx0XHRcdCk7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cdFx0bGluZXMucHVzaChtZXJnZWQuY2hhbmdlZCA/IFwiXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHVGRjFBXHU1REYyXHU1MTk5XHU1MTY1IFx1MjcxM1wiIDogXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTUxODVcdTVCQjlcdTY3MkFcdTUzRDhcdTUzMTYgXHUyNzEzXCIpO1xuXHRcdGlmIChidWlsdC5yZXNjdWVDb3VudCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNFx1RkYxQSR7YnVpbHQucmVzY3VlQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1NjQyQ1x1NTIzMFx1NkI2M1x1Nzg2RVx1OTUyRSBcdTI3MTNgKTtcblx0XHR9XG5cdFx0aWYgKGJ1aWx0LnJlbWFwQ291bnQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUEke2J1aWx0LnJlbWFwQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1OERERlx1OTY4Rlx1NjVCMFx1NjU4N1x1NjcyQyBcdTI3MTNgKTtcblx0XHR9XG5cdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdH1cblxuXHQvKipcblx0ICogXHU2Nzg0XHU1RUZBXHU0RTAwXHU2QjIxXHU2MDI3XHU1MzlGXHU1QjUwXHU1NDA4XHU1RTc2XHU3Njg0XHU1MTY4XHU5MEU4XHU3RjE2XHU4RjkxXHVGRjFBXG5cdCAqIFx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1RkYwOFx1NjMwOVx1NjcwMFx1N0VDOFx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1OTFDRFx1N0I5N1x1OTUyRVx1RkYwOSsgXHU4OTg2XHU3NkQ2XHU2NTUxXHU2M0Y0ICsgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyXG5cdCAqIFx1NjQ5RVx1OTUyRVx1NTQ3RFx1NEUyRFx1NUJGOVx1OEM2MVx1N0VBN1x1OEZDN1x1NkVFNFx1MjAxNFx1MjAxNFx1NEUwRFx1NTE5OVx1OEZEQlx1NkUwNVx1NTM1NVx1RkYwOFx1NTE5OVx1NEU4Nlx1NEU1Rlx1N0VEMVx1OTUxOVx1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBidWlsZE1lcmdlRWRpdHMoYXBwbHk6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0KToge1xuXHRcdGVkaXRzOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT47XG5cdFx0c2tpcHBlZENvbGxpc2lvbnM6IHN0cmluZ1tdO1xuXHRcdHJlc2N1ZUNvdW50OiBudW1iZXI7XG5cdFx0cmVtYXBDb3VudDogbnVtYmVyO1xuXHR9IHtcblx0XHRjb25zdCBjb2xsaWRlZEhpdHMgPSBuZXcgU2V0KFxuXHRcdFx0dGhpcy5zY2FuLmhpdHMuZmlsdGVyKFxuXHRcdFx0XHQoaGl0KSA9PlxuXHRcdFx0XHRcdGhpdC5rZXlGcm9tT2NjdXJyZW5jZSAmJlxuXHRcdFx0XHRcdHRoaXMuc2Nhbi5jb2xsaXNpb25zLnNvbWUoKGMpID0+IGMucGF0aCA9PT0gaGl0LnBhdGggJiYgYy5rZXkgPT09IGhpdC5rZXkpLFxuXHRcdFx0KSxcblx0XHQpO1xuXHRcdGNvbnN0IGVkaXRzOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4gPSBbXTtcblx0XHRjb25zdCBza2lwcGVkQ29sbGlzaW9uczogc3RyaW5nW10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGhpdCBvZiBhcHBseS5hcHBsaWVkSGl0cykge1xuXHRcdFx0aWYgKGNvbGxpZGVkSGl0cy5oYXMoaGl0KSkge1xuXHRcdFx0XHRza2lwcGVkQ29sbGlzaW9ucy5wdXNoKGAke2hpdC5wYXRofSA6OiAke2hpdC5rZXl9YCk7XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0Ly8gXHU2MzA5XHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU5MUNEXHU3Qjk3XHU5NTJFXHVGRjFBXHU5NjQ4XHU2NUU3XHU4ODRDXHVGRjA4XHU2ODA3XHU3QjdFXHU2Q0ExXHU1MjIwXHU2Mzg5XHVGRjA5XHU0RjlEXHU3MTM2XHU1MzYwXHU3NTI4IG9jY3VycmVuY2VcdUZGMENcblx0XHRcdC8vIFx1OTUyRVx1NEUwRVx1NUI5RVx1OTY0NVx1NkUzMlx1NjdEM1x1NEY0RFx1N0Y2RVx1NEUwMFx1ODFGNFx1MzAwMlxuXHRcdFx0Y29uc3QgZmluYWxDb250ZW50ID0gYXBwbHkuZmluYWxDb250ZW50cy5nZXQoaGl0LnBhdGgpO1xuXHRcdFx0aWYgKGZpbmFsQ29udGVudCA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IGZpbmFsUm93ID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoZmluYWxDb250ZW50KS5maW5kKChoKSA9PiBoLmxpbmUgPT09IGhpdC5saW5lKTtcblx0XHRcdGlmICghZmluYWxSb3cpIGNvbnRpbnVlO1xuXHRcdFx0ZWRpdHMucHVzaCh7XG5cdFx0XHRcdHBhdGg6IGhpdC5wYXRoLFxuXHRcdFx0XHRrZXk6IHRoaXMucGx1Z2luLnN0b3JlLmNhbm9uaWNhbEtleShoaXQucGF0aCwgZmluYWxSb3cubm9ybWFsaXplZCwgZmluYWxSb3cub2NjdXJyZW5jZSksXG5cdFx0XHRcdGRlcHRoOiBoaXQuZGVwdGgsXG5cdFx0XHR9KTtcblx0XHR9XG5cblx0XHQvLyBcdTg5ODZcdTc2RDZcdTY1NTFcdTYzRjQgKyBcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUFcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTU0MENcdTRFMDBcdTZCMjEgbXV0YXRlIFx1NTM5Rlx1NUI1MFx1NjNEMFx1NEVBNFx1RkYwQ1x1NEUyRFx1OTVGNFx1NjAwMVx1NEUwRFx1ODQzRFx1NTczMFx1MzAwMlxuXHRcdGxldCByZXNjdWVDb3VudCA9IDA7XG5cdFx0bGV0IHJlbWFwQ291bnQgPSAwO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIHByZUNvbnRlbnRdIG9mIGFwcGx5LmZyZXNoQ29udGVudHMpIHtcblx0XHRcdGNvbnN0IGV4aXN0aW5nID0gdGhpcy5wbHVnaW4uc3RvcmUuZGF0YVtwYXRoXTtcblx0XHRcdGlmICghZXhpc3RpbmcpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3Qgd3JpdGVzID0gbmV3IE1hcChcblx0XHRcdFx0dGhpcy5zY2FuLmhpdHNcblx0XHRcdFx0XHQuZmlsdGVyKChoKSA9PiBoLnBhdGggPT09IHBhdGgpXG5cdFx0XHRcdFx0Lm1hcCgoaCkgPT4gW2gua2V5LCBoLmxpbmVdIGFzIFtzdHJpbmcsIG51bWJlcl0pLFxuXHRcdFx0KTtcblx0XHRcdGNvbnN0IHJlbWFwcyA9IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMocHJlQ29udGVudCwgT2JqZWN0LmtleXMoZXhpc3RpbmcpLCB3cml0ZXMpO1xuXHRcdFx0Zm9yIChjb25zdCByZW1hcCBvZiByZW1hcHMpIHtcblx0XHRcdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKGV4aXN0aW5nW3JlbWFwLm9sZEtleV0pO1xuXHRcdFx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRcdFx0ZWRpdHMucHVzaCh7IHBhdGgsIGtleTogcmVtYXAub2xkS2V5LCBkZXB0aDogbnVsbCB9KTtcblx0XHRcdFx0ZWRpdHMucHVzaCh7XG5cdFx0XHRcdFx0cGF0aCxcblx0XHRcdFx0XHRrZXk6IHRoaXMucGx1Z2luLnN0b3JlLmNhbm9uaWNhbEtleShwYXRoLCByZW1hcC5uZXdLZXksIDEpLFxuXHRcdFx0XHRcdGRlcHRoLFxuXHRcdFx0XHR9KTtcblx0XHRcdFx0aWYgKHJlbWFwLnJlc2N1ZSkgcmVzY3VlQ291bnQrKztcblx0XHRcdFx0ZWxzZSByZW1hcENvdW50Kys7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiB7IGVkaXRzLCBza2lwcGVkQ29sbGlzaW9ucywgcmVzY3VlQ291bnQsIHJlbWFwQ291bnQgfTtcblx0fVxuXG5cdG9uQ2xvc2UoKTogdm9pZCB7XG5cdFx0dGhpcy5jb250ZW50RWwuZW1wdHkoKTtcblx0fVxufVxuIiwgIi8qKlxuICogTGl2ZSBQcmV2aWV3XHVGRjA4XHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHVGRjA5XHU0RTBBXHU4MjcyXHVGRjFBQ29kZU1pcnJvciA2IFZpZXdQbHVnaW5cdUZGMENcdTYzMDkgQVRYIFx1NjgwN1x1OTg5OFx1ODg0Q1xuICogXHU3Njg0XHU4ODRDXHU3RUE3IGRlY29yYXRpb24gXHU0RTBBXHU4MjcyXHUzMDAyXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHU0RTAwXHU2QjIxXHU0RUU1XHU2QjYzXHU3ODZFXHU1OTA0XHU3NDA2IGZyb250bWF0dGVyL1x1NEVFM1x1NzgwMVx1NTZGNFx1NjgwRlxuICogXHU0RTBFXHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU1RThGXHVGRjFCXHU2MjZCXHU2M0NGXHU5MDNCXHU4RjkxXHU0RTBFIG1hcmtkb3duLXNjYW4udHMgXHU1NDBDXHU2RTkwXHU0RjQ2XHU0RTBEXHU0RjlEXHU4RDU2XHU2NTg3XHU0RUY2IElPXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgeyBSYW5nZVNldEJ1aWxkZXIsIFN0YXRlRWZmZWN0LCBTdGF0ZUZpZWxkIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgdHlwZSB7IERlY29yYXRpb25TZXQsIFBsdWdpblZhbHVlLCBWaWV3VXBkYXRlIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB7IERlY29yYXRpb24sIEVkaXRvclZpZXcsIFZpZXdQbHVnaW4gfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aCB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5BdHhMaW5lcyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcblxuLyoqIFx1NjU3MFx1NjM2RVx1NUZFQlx1NzE2N1x1NzI0OFx1NjcyQ1x1RkYxQVx1NTE5OVx1NTE2NS9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTU0MEVcdTkwMTJcdTU4OUVcdUZGMENcdTlBNzFcdTUyQThcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZERhdGFWZXJzaW9uRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bWJlcj4oKTtcblxuLyoqIFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1ODlFM1x1Njc5MFx1N0YxM1x1NUI1OFx1NTkzMVx1NjU0OFx1NEZFMVx1NTNGN1x1RkYxQVx1NTIwN1x1NjM2Mlx1N0IxNFx1OEJCMC9cdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTg5RTZcdTUzRDFcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTVGNTNcdTUyNERcdTY1ODdcdTRFRjZcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZEludmFsaWRhdGVQYXRoRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bGw+KCk7XG5cbmV4cG9ydCB0eXBlIExvb2t1cERlcHRoRm4gPSAocGF0aDogc3RyaW5nLCBub3JtYWxpemVkVGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpID0+IERlcHRoIHwgbnVsbDtcbmV4cG9ydCB0eXBlIFBhdGhGb3JWaWV3Rm4gPSAodmlldzogRWRpdG9yVmlldykgPT4gc3RyaW5nIHwgbnVsbDtcblxuaW50ZXJmYWNlIFNjYW5Db25maWcge1xuXHRsb29rdXBEZXB0aDogTG9va3VwRGVwdGhGbjtcblx0cGF0aEZvclZpZXc6IFBhdGhGb3JWaWV3Rm47XG59XG5cbmNvbnN0IHZlcnNpb25GaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkRGF0YVZlcnNpb25FZmZlY3QpKSByZXR1cm4gZWZmZWN0LnZhbHVlO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuY29uc3QgaW52YWxpZGF0ZUZpZWxkID0gU3RhdGVGaWVsZC5kZWZpbmU8bnVtYmVyPih7XG5cdGNyZWF0ZTogKCkgPT4gMCxcblx0dXBkYXRlKHZhbHVlLCB0cikge1xuXHRcdGZvciAoY29uc3QgZWZmZWN0IG9mIHRyLmVmZmVjdHMpIHtcblx0XHRcdGlmIChlZmZlY3QuaXMocmRJbnZhbGlkYXRlUGF0aEVmZmVjdCkpIHJldHVybiB2YWx1ZSArIDE7XG5cdFx0fVxuXHRcdHJldHVybiB2YWx1ZTtcblx0fSxcbn0pO1xuXG5jb25zdCBpbnRlbnNpdmVMaW5lID0gRGVjb3JhdGlvbi5saW5lKHsgY2xhc3M6IFwicmQtaW50ZW5zaXZlXCIgfSk7XG5jb25zdCBza2ltTGluZSA9IERlY29yYXRpb24ubGluZSh7IGNsYXNzOiBcInJkLXNraW1cIiB9KTtcblxuLyoqXG4gKiBcdTc1MjhcdTUxNzFcdTRFQUJcdTc2ODQgc2NhbkF0eExpbmVzIFx1NjI2Qlx1NjNDRiBDTSBUZXh0IFx1NUU3Nlx1NEVBN1x1NTFGQVx1NjgwN1x1OTg5OFx1ODg0Q1x1ODhDNVx1OTk3MFx1MzAwMlxuICogb2NjdXJyZW5jZSBcdTVGQzVcdTk4N0JcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMENcdTU2RTBcdTZCNjRcdTYyNkJcdTYzQ0ZcdTgzMDNcdTU2RjRcdTY2MkZcdTY1NzRcdTRFMkFcdTY1ODdcdTY4NjNcdTgwMENcdTk3NUVcdTUzRUZcdTg5QzZcdTUzM0FcdUZGMUJcbiAqIFx1NjgwN1x1OTg5OFx1ODg0Q1x1NTNFQVx1NjcwOVx1ODhDNVx1OTk3MFx1OEY5M1x1NTFGQVx1NzY4NFx1ODg0Q1x1NjU3MFx1NjYyRlx1NjgwN1x1OTg5OFx1OTFDRlx1N0VBN1x1RkYwQ1x1NTkyN1x1NjU4N1x1Njg2M1x1NjIxMFx1NjcyQ1x1NTNFRlx1NjNBNVx1NTNEN1x1MzAwMlxuICovXG5mdW5jdGlvbiBidWlsZERlY29yYXRpb25zKHZpZXc6IEVkaXRvclZpZXcsIGNvbmZpZzogU2NhbkNvbmZpZyk6IERlY29yYXRpb25TZXQge1xuXHRjb25zdCBkb2MgPSB2aWV3LnN0YXRlLmRvYztcblx0Y29uc3QgcGF0aCA9IGNvbmZpZy5wYXRoRm9yVmlldyh2aWV3KTtcblx0Y29uc3QgYnVpbGRlciA9IG5ldyBSYW5nZVNldEJ1aWxkZXI8RGVjb3JhdGlvbj4oKTtcblx0aWYgKCFwYXRoKSByZXR1cm4gYnVpbGRlci5maW5pc2goKTtcblxuXHRjb25zdCBoZWFkaW5ncyA9IHNjYW5BdHhMaW5lcyhkb2MubGluZXMsIChpKSA9PiBkb2MubGluZShpICsgMSkudGV4dCk7XG5cdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdGZvciAoY29uc3QgaGVhZGluZyBvZiBoZWFkaW5ncykge1xuXHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChoZWFkaW5nLm5vcm1hbGl6ZWQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0Y29uc3QgZGVwdGggPSBjb25maWcubG9va3VwRGVwdGgocGF0aCwgaGVhZGluZy5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRpZiAoZGVwdGggIT09IFwiaW50ZW5zaXZlXCIgJiYgZGVwdGggIT09IFwic2tpbVwiKSBjb250aW51ZTtcblx0XHQvLyBDTSBcdTg4NENcdTUzRjcgMS1iYXNlZFx1RkYwQ1x1NjI2Qlx1NjNDRlx1N0QyMlx1NUYxNSAwLWJhc2VkXHUzMDAyXG5cdFx0Y29uc3QgbGluZSA9IGRvYy5saW5lKGhlYWRpbmcubGluZSArIDEpO1xuXHRcdGJ1aWxkZXIuYWRkKGxpbmUuZnJvbSwgbGluZS5mcm9tLCBkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIiA/IGludGVuc2l2ZUxpbmUgOiBza2ltTGluZSk7XG5cdH1cblx0cmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkaW5nRGVwdGhFeHRlbnNpb24oY29uZmlnOiBTY2FuQ29uZmlnKTogRXh0ZW5zaW9uIHtcblx0Y29uc3QgcGx1Z2luID0gVmlld1BsdWdpbi5mcm9tQ2xhc3MoXG5cdFx0Y2xhc3MgaW1wbGVtZW50cyBQbHVnaW5WYWx1ZSB7XG5cdFx0XHRkZWNvcmF0aW9uczogRGVjb3JhdGlvblNldDtcblx0XHRcdHByaXZhdGUgYnVpbHRWZXJzaW9uID0gLTE7XG5cdFx0XHRwcml2YXRlIGJ1aWx0SW52YWxpZGF0aW9uID0gLTE7XG5cblx0XHRcdGNvbnN0cnVjdG9yKHZpZXc6IEVkaXRvclZpZXcpIHtcblx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh2aWV3KTtcblx0XHRcdH1cblxuXHRcdFx0dXBkYXRlKHVwZGF0ZTogVmlld1VwZGF0ZSk6IHZvaWQge1xuXHRcdFx0XHRjb25zdCB2ZXJzaW9uID0gdXBkYXRlLnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdGNvbnN0IGludmFsaWRhdGlvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZChpbnZhbGlkYXRlRmllbGQpO1xuXHRcdFx0XHRpZiAoXG5cdFx0XHRcdFx0dXBkYXRlLmRvY0NoYW5nZWQgfHxcblx0XHRcdFx0XHR2ZXJzaW9uICE9PSB0aGlzLmJ1aWx0VmVyc2lvbiB8fFxuXHRcdFx0XHRcdGludmFsaWRhdGlvbiAhPT0gdGhpcy5idWlsdEludmFsaWRhdGlvblxuXHRcdFx0XHQpIHtcblx0XHRcdFx0XHR0aGlzLmRlY29yYXRpb25zID0gdGhpcy5yZWJ1aWxkKHVwZGF0ZS52aWV3KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXG5cdFx0XHRwcml2YXRlIHJlYnVpbGQodmlldzogRWRpdG9yVmlldyk6IERlY29yYXRpb25TZXQge1xuXHRcdFx0XHR0aGlzLmJ1aWx0VmVyc2lvbiA9IHZpZXcuc3RhdGUuZmllbGQodmVyc2lvbkZpZWxkKTtcblx0XHRcdFx0dGhpcy5idWlsdEludmFsaWRhdGlvbiA9IHZpZXcuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0cmV0dXJuIGJ1aWxkRGVjb3JhdGlvbnModmlldywgY29uZmlnKTtcblx0XHRcdH1cblx0XHR9LFxuXHRcdHsgZGVjb3JhdGlvbnM6ICh2KSA9PiB2LmRlY29yYXRpb25zIH0sXG5cdCk7XG5cdHJldHVybiBbdmVyc2lvbkZpZWxkLCBpbnZhbGlkYXRlRmllbGQsIHBsdWdpbl07XG59XG4iLCAiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1N0VBRlx1OTAzQlx1OEY5MVx1NjgzOFx1NUZDM1x1RkYxQVx1NjU3MFx1NjM2RVx1NkEyMVx1NTc4Qlx1MzAwMVx1ODlDNFx1ODMwM1x1NTMxNlx1MzAwMVx1OTUyRVx1ODlFM1x1Njc5MFx1MzAwMVx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHUzMDAxXG4gKiBcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDJcdTRFMERcdTRGOURcdThENTYgT2JzaWRpYW4gLyBET01cdUZGMENcdTUzRUZcdTUzNTVcdTZENEJcdTMwMDJcbiAqL1xuXG5leHBvcnQgdHlwZSBEZXB0aCA9IFwiaW50ZW5zaXZlXCIgfCBcInNraW1cIjtcblxuLyoqXG4gKiBcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIChcdTY4MDdcdTk4OThcdTk1MkUgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMDJcdTY4MDdcdTk4OThcdTk1MkVcdTRFM0FcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdUZGMENcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTVFMjYgYCNOYCBcdTU0MEVcdTdGMDBcdTMwMDJcbiAqIFx1NTAzQ1x1N0M3Qlx1NTc4Qlx1NjYyRiB1bmtub3duIFx1ODAwQ1x1NEUwRFx1NjYyRiBEZXB0aFx1RkYxQVx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1NTcyOFx1NTE4NVx1NUI1OFx1NEUwRVx1NTE5OVx1NTZERVx1NEUyRFx1RkYwQ1xuICogXHU0RTBEXHU4OEFCXHU5NzU5XHU5RUQ4XHU0RTIyXHU1RjAzXHVGRjA4XHU0RTIyXHU1OTMxXHU3QjQ5XHU0RThFXHU2M0QyXHU0RUY2XHU2NkZGXHU3NTI4XHU2MjM3XHU1MjIwXHU2NTcwXHU2MzZFXHVGRjA5XHVGRjFCXHU4QkZCXHU1M0Q2L1x1NkUzMlx1NjdEM1x1OEZCOVx1NzU0Q1x1NzUyOCBhc0RlcHRoIFx1NjgyMVx1OUE4Q1x1MzAwMlxuICovXG5leHBvcnQgdHlwZSBEZXB0aERhdGEgPSBSZWNvcmQ8c3RyaW5nLCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj47XG5cbmV4cG9ydCBjb25zdCBERVBUSF9DWUNMRTogKERlcHRoIHwgbnVsbClbXSA9IFtudWxsLCBcImludGVuc2l2ZVwiLCBcInNraW1cIl07XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTZcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdUZGMUFcdTUzOEJcdTdGMjlcdTYyNDBcdTY3MDlcdThGREVcdTdFRURcdTdBN0FcdTc2N0RcdTRFM0FcdTUzNTVcdTRFMkFcdTdBN0FcdTY4M0NcdTVFNzZcdTUzQkJcdTk5OTZcdTVDM0VcdTdBN0FcdTc2N0RcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVXaGl0ZXNwYWNlKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBzLnJlcGxhY2UoL1xccysvZywgXCIgXCIpLnRyaW0oKTtcbn1cblxuLyoqXG4gKiBIVE1MIFx1NUI5RVx1NEY1M1x1ODlFM1x1NzgwMVx1RkYxQVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiB0ZXh0Q29udGVudCBcdTkxQ0MgYCZhbXA7YCBcdTY2MkYgYCZgXHVGRjBDXG4gKiBcdTgwMENcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvbWV0YWRhdGFDYWNoZSBcdTY2MkZcdTZFOTBcdTY1ODdcdTY3MkNcdTIwMTRcdTIwMTRcdTk1MkVcdTdBN0FcdTk1RjRcdTVGQzVcdTk4N0JcdTdFREZcdTRFMDBcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1N0IxNFx1OEJCMFx1NjgwN1x1OTg5OFx1OTFDQ1x1NUI5RVx1OTY0NVx1NTFGQVx1NzNCMFx1NzY4NFx1NUUzOFx1ODlDMVx1NTQ3RFx1NTQwRFx1NUI5RVx1NEY1M1x1NEUwRVx1NjU3MFx1NTAzQ1x1NUI5RVx1NEY1M1x1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gZGVjb2RlSHRtbEVudGl0aWVzKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdC8vICZhbXA7IFx1NUZDNVx1OTg3Qlx1NjcwMFx1NTQwRVx1ODlFM1x1NzgwMVx1RkYxQVx1NTQyNlx1NTIxOSBgJmFtcDtsdDtgXHVGRjA4XHU2RTkwXHU2NTg3XHU2NzJDXHU5MUNDXHU4ODY4XHU3OTNBXHU1QjU3XHU5NzYyIFwiJmx0O1wiXHVGRjA5XG5cdC8vIFx1NEYxQVx1ODhBQlx1OEZERVx1NzNBRlx1ODlFM1x1NzgwMVx1NjIxMCBcIjxcIlx1MjAxNFx1MjAxNFx1NTM1NVx1OTA0RFx1OEJFRFx1NEU0OVx1NEUwQlx1NUI4M1x1NUU5NFx1OEJFNVx1NTA1Q1x1NTcyOCBcIiZsdDtcIlx1MzAwMlxuXHRyZXR1cm4gc1xuXHRcdC5yZXBsYWNlKC8mbHQ7L2csIFwiPFwiKVxuXHRcdC5yZXBsYWNlKC8mZ3Q7L2csIFwiPlwiKVxuXHRcdC5yZXBsYWNlKC8mcXVvdDsvZywgJ1wiJylcblx0XHQucmVwbGFjZSgvJiMzOTt8JmFwb3M7L2csIFwiJ1wiKVxuXHRcdC5yZXBsYWNlKC8mIyhcXGQrKTsvZywgKF8sIG4pID0+IHtcblx0XHRcdGNvbnN0IGNvZGUgPSBwYXJzZUludChuLCAxMCk7XG5cdFx0XHRyZXR1cm4gY29kZSA+PSAwICYmIGNvZGUgPD0gMHgxMGZmZmYgPyBTdHJpbmcuZnJvbUNvZGVQb2ludChjb2RlKSA6IF87XG5cdFx0fSlcblx0XHQucmVwbGFjZSgvJm5ic3A7L2csIFwiIFwiKVxuXHRcdC5yZXBsYWNlKC8mYW1wOy9nLCBcIiZcIik7XG59XG5cbi8qKlxuICogXHU1MjY1XHU3OUJCXHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NjgwN1x1OEJCMFx1RkYwQ1x1OTAzQ1x1OEZEMVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBET00gXHU3Njg0IHRleHRDb250ZW50XHUyMDE0XHUyMDE0XG4gKiBcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU1MzlGXHU1OUNCXHU2RTkwXHU3ODAxXHU2NTg3XHU2NzJDXHVGRjBDXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU2RTMyXHU2N0QzXHU1NDBFXHU2NTg3XHU2NzJDXHVGRjBDXG4gKiBcdTRFMjRcdThGQjlcdTVGQzVcdTk4N0JcdTY1MzZcdTY1NUJcdTUyMzBcdTU0MENcdTRFMDBcdTRFMkFcdTk1MkVcdUZGMENcdTU0MjZcdTUyMTkgYCMjICoqQSoqYCBcdThGRDlcdTdDN0JcdTY4MDdcdTk4OThcdThERThcdTZBMjFcdTVGMEZcdTUzMzlcdTkxNERcdTRFMERcdTRFMEFcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1NUUzOFx1ODlDMVx1NUYzQVx1OEMwMy9cdTk0RkVcdTYzQTUvXHU0RUUzXHU3ODAxL1x1OUFEOFx1NEVBRS9cdTUyMjBcdTk2NjRcdTdFQkZcdUZGMUJIVE1MIFx1NjgwN1x1N0I3RVx1N0I0OVx1Njc4MVx1N0FFRlx1OEY5M1x1NTE2NVx1NjMwOVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBJbmxpbmVNYXJrZG93bihzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRsZXQgb3V0ID0gcztcblx0Zm9yIChsZXQgcGFzcyA9IDA7IHBhc3MgPCA0OyBwYXNzKyspIHtcblx0XHRjb25zdCBwcmV2ID0gb3V0O1xuXHRcdG91dCA9IG91dFxuXHRcdFx0Ly8gXHU1NkZFXHU3MjQ3XHU0RTBFXHU5NEZFXHU2M0E1XHVGRjFBIVthbHRdKHVybCkgXHUyMTkyIGFsdFx1RkYxQlt0ZXh0XSh1cmwpIFx1MjE5MiB0ZXh0XG5cdFx0XHQucmVwbGFjZSgvIVxcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTVGMTVcdTc1MjhcdTVGMEZcdTk0RkVcdTYzQTVcdUZGMUFbdGV4dF1bcmVmXSBcdTIxOTIgdGV4dFxuXHRcdFx0LnJlcGxhY2UoL1xcWyhbXlxcXV0qKVxcXVxcW1teXFxdXSpcXF0vZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU4ODRDXHU1MTg1XHU0RUUzXHU3ODAxXHVGRjA4XHU0RUZCXHU2MTBGXHU5NTdGXHU1RUE2XHU1M0NEXHU1RjE1XHU1M0Y3XHU0RTMyXHVGRjA5XG5cdFx0XHQucmVwbGFjZSgvYCsoW15gXSo/KWArL2csIFwiJDFcIilcblx0XHRcdC8vIFx1NUYzQVx1OEMwM1x1RkYxQVx1NjcwMFx1NTE4NVx1NUM0Mlx1NTE0OFx1NTI2NVx1RkYwQ1x1NUZBQVx1NzNBRlx1NTkwNFx1NzQwNlx1NUQ0Q1x1NTk1N1xuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKlxcKihbXipdKylcXCpcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKihbXipdKylcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKihbXipdKylcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fXyhbXl9dKylfX18vZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fKFteX10rKV9fL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC8oPzwhW1xcd10pXyhbXl9dKylfKD8hW1xcd10pL2csIFwiJDFcIilcblx0XHRcdC8vIFx1OUFEOFx1NEVBRVx1NEUwRVx1NTIyMFx1OTY2NFx1N0VCRlxuXHRcdFx0LnJlcGxhY2UoLz09KFtePV0rKT09L2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9+fihbXn5dKyl+fi9nLCBcIiQxXCIpO1xuXHRcdGlmIChvdXQgPT09IHByZXYpIGJyZWFrO1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTYgKyBcdTUyNjVcdTg4NENcdTUxODVcdTY4MDdcdThCQjAgKyBcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDFcdTc2ODRcdTVCOENcdTY1NzRcdTk1MkVcdTdCQTFcdTdFQkZcdUZGMUFcdTYyNDBcdTY3MDlcdTUzMzlcdTkxNEQvXHU1MTk5XHU1MTY1XHU4REVGXHU1Rjg0XHU1MTcxXHU3NTI4XHU4RkQ5XHU0RTAwXHU0RTJBXHU1MUZEXHU2NTcwXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplSGVhZGluZ0tleShzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRyZXR1cm4gbm9ybWFsaXplV2hpdGVzcGFjZShkZWNvZGVIdG1sRW50aXRpZXMoc3RyaXBJbmxpbmVNYXJrZG93bihzKSkpO1xufVxuXG4vKiogIG51bGwtXHU1MzlGXHU1NzhCXHU1QkY5XHU4QzYxXHVGRjFBXHU2RTA1XHU1MzU1XHU5NTJFXHU1M0VGXHU0RUU1XHU2NjJGXHU0RUZCXHU2MTBGXHU3NTI4XHU2MjM3XHU2NTg3XHU2NzJDXHVGRjA4XHU1NDJCIF9fcHJvdG9fX1x1RkYwOVx1RkYwQ1x1NjY2RVx1OTAxQVx1NUJGOVx1OEM2MVx1NUI1N1x1OTc2Mlx1OTFDRlx1NEYxQVx1ODhBQlx1NTQxRVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVtcHR5UmVjb3JkPFY+KCk6IFJlY29yZDxzdHJpbmcsIFY+IHtcblx0cmV0dXJuIE9iamVjdC5jcmVhdGUobnVsbCkgYXMgUmVjb3JkPHN0cmluZywgVj47XG59XG5cbi8qKiBcdTZERjFcdTYyRjdcdThEMUQgRGVwdGhEYXRhIFx1NEUzQSBudWxsLVx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsb25lRGVwdGhEYXRhKGRhdGE6IERlcHRoRGF0YSk6IERlcHRoRGF0YSB7XG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGNvbnN0IGNvcHkgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSBjb3B5W2tleV0gPSBkZXB0aDtcblx0XHRvdXRbcGF0aF0gPSBjb3B5O1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IE9DQ19TVUZGSVggPSAvXiguKj8pKD86IyhcXGQrKSkkLztcblxuLyoqXG4gKiBcdTYyOEFcdTZFMDVcdTUzNTVcdTk1MkVcdTg5RTNcdTY3OTBcdTRFM0EgeyB0ZXh0LCBvY2N1cnJlbmNlIH1cdTMwMDJcbiAqIGtub3duTm9ybXNcdUZGMUFcdThCRTVcdTY1ODdcdTRFRjZcdTYyNDBcdTY3MDlcdTY4MDdcdTk4OThcdUZGMDhcdTg5QzRcdTgzMDNcdTUzMTZcdTU0MEVcdUZGMDlcdTc2ODRcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdTMwMDJcbiAqIFx1ODlDNFx1NTIxOVx1RkYxQVxuICogIDEuIFx1OTUyRVx1NjU3NFx1NEY1M1x1ODBGRFx1NzZGNFx1NjNBNVx1NTMzOVx1OTE0RFx1NjdEMFx1NEUyQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NjVGNlx1RkYwQ1x1NjMwOVx1NUI1N1x1OTc2Mlx1OTUyRVx1NTkwNFx1NzQwNlx1RkYwOG9jY3VycmVuY2UgMVx1RkYwOVx1MjAxNFx1MjAxNFxuICogICAgIFx1N0IxNFx1OEJCMFx1OTFDQ1x1NzcxRlx1NzY4NFx1NUI1OFx1NTcyOFx1MzAwQ3h4IzJcdTMwMERcdThGRDlcdTY4MzdcdTc2ODRcdTY4MDdcdTk4OThcdTY1RjZcdTRGMThcdTUxNDhcdTVCNTdcdTk3NjJcdTUzMzlcdTkxNERcdUZGMUJcbiAqICAyLiBcdTU0MjZcdTUyMTlcdTgyRTVcdTk1MkVcdTRFRTUgYCM8XHU2NTcwXHU1QjU3PmAgXHU3RUQzXHU1QzNFXHVGRjBDXHU1MjY1XHU2Mzg5XHU1NDBFXHU3RjAwXHVGRjBDXHU2NTcwXHU1QjU3XHU1MzczXHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjFCXG4gKiAgMy4gXHU1NDI2XHU1MjE5XHU2MzA5XHU4OEY4XHU2NTg3XHU2NzJDXHU1OTA0XHU3NDA2XHVGRjBDb2NjdXJyZW5jZSAxXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlRW50cnlLZXkoXG5cdGtleTogc3RyaW5nLFxuXHRrbm93bk5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogeyB0ZXh0OiBzdHJpbmc7IG9jY3VycmVuY2U6IG51bWJlciB9IHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uoa2V5KTtcblx0Y29uc3QgbSA9IE9DQ19TVUZGSVguZXhlYyhub3JtKTtcblx0aWYgKG0pIHtcblx0XHRjb25zdCBiYXNlID0gbm9ybWFsaXplV2hpdGVzcGFjZShtWzFdKTtcblx0XHRjb25zdCBuID0gcGFyc2VJbnQobVsyXSwgMTApO1xuXHRcdC8vIFx1NkQ4OFx1NkI2N1x1ODlDNFx1NTIxOVx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdTk3NTlcdTlFRDhcdTk1MTlcdTdFRDFcdTRFMERcdTUzRUZcdTYzQTVcdTUzRDdcdUZGMDlcdUZGMUFcblx0XHQvLyBcdTU0MEVcdTdGMDBcdTU3RkFcdTY1NzBcdTU3MjhcdTY1ODdcdTRFRjZcdTRFMkRcdTVCNThcdTU3MjhcdTY1RjZcdUZGMENgeCNOYCBcdTZDMzhcdThGRENcdTYzMDlcdTMwMEN4IFx1NzY4NFx1N0IyQyBOIFx1NkIyMVx1NTFGQVx1NzNCMFx1MzAwRFx1ODlFM1x1Njc5MFx1MjAxNFx1MjAxNFxuXHRcdC8vIFx1NTM3M1x1NEY3Rlx1NjU4N1x1NEVGNlx1OTFDQ1x1NjA3MFx1NTk3RFx1NjcwOVx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NTNFQiB4I05cdTMwMDJcdThGRDlcdTRGRERcdThCQzFcdThGQzFcdTc5RkIvXHU1NDdEXHU0RUU0XHU1MTk5XHU1MTY1XHU3Njg0XHU5NTJFXG5cdFx0Ly8gXHU2QzM4XHU0RTBEXHU3RUQxXHU5NTE5XHU1QkY5XHU4QzYxXHVGRjFCXHU0RUUzXHU0RUY3XHU2NjJGXHUzMDBDXHU1QjU3XHU5NzYyIHgjTiBcdTY4MDdcdTk4OThcdTRFMEVcdTkxQ0RcdTU5MEQgeCBcdTUxNzFcdTVCNThcdTMwMERcdTY1RjZcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcblx0XHQvLyBcdTY1RTBcdTZDRDVcdTc1MjhcdTk1MkVcdTg4NjhcdTc5M0FcdUZGMDhcdThGQzFcdTc5RkJcdTVDNDJcdTY4QzBcdTZENEJcdTVFNzZcdThCNjZcdTU0NEFcdUZGMENcdTc1MjhcdTYyMzdcdTk3MDBcdTY1MzlcdTY4MDdcdTk4OThcdTkwN0ZcdTVGMDBcdUZGMDlcdTMwMDJcblx0XHRpZiAoYmFzZS5sZW5ndGggPiAwICYmIG4gPj0gMiAmJiBrbm93bk5vcm1zLmhhcyhiYXNlKSkge1xuXHRcdFx0cmV0dXJuIHsgdGV4dDogYmFzZSwgb2NjdXJyZW5jZTogbiB9O1xuXHRcdH1cblx0fVxuXHRpZiAoa25vd25Ob3Jtcy5oYXMobm9ybSkpIHtcblx0XHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG5cdH1cblx0cmV0dXJuIHsgdGV4dDogbm9ybSwgb2NjdXJyZW5jZTogMSB9O1xufVxuXG4vKiogXHU3NTFGXHU2MjEwXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjFBXHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHU0RTBEXHU1RTI2XHU1NDBFXHU3RjAwXHVGRjBDXHU3QjJDIE4gXHU2QjIxXHVGRjA4Tlx1MjI2NTJcdUZGMDlcdTVFMjYgYCNOYFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5S2V5Rm9yKHRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogc3RyaW5nIHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCk7XG5cdHJldHVybiBvY2N1cnJlbmNlID49IDIgPyBgJHtub3JtfSMke29jY3VycmVuY2V9YCA6IG5vcm07XG59XG5cbi8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTU0MDhcdTZDRDVcdTY1RjZcdThGRDRcdTU2REVcdTVCODNcdUZGMENcdTU0MjZcdTUyMTkgbnVsbFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFzRGVwdGgodjogdW5rbm93bik6IERlcHRoIHwgbnVsbCB7XG5cdHJldHVybiB2ID09PSBcImludGVuc2l2ZVwiIHx8IHYgPT09IFwic2tpbVwiID8gdiA6IG51bGw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFyc2VkRGVwdGhGaWxlIHtcblx0LyoqIFx1ODlFM1x1Njc5MFx1NTFGQVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYxQlx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NjMwOSBpbnRlbnNpdmUgXHU1MzYwXHU0RjREXHU0RkREXHU3NTU5XHVGRjA4XHU5NTJFXHU0RTBEXHU0RTIyXHVGRjA5XHVGRjBDXHU2RTMyXHU2N0QzXHU1QzQyXHU1RkZEXHU3NTY1XHUzMDAyICovXG5cdGRhdGE6IERlcHRoRGF0YTtcblx0LyoqIEpTT04gXHU4QkVEXHU2Q0Q1XHU5NTE5XHU4QkVGXHU2MjE2XHU2ODM5XHU3RUQzXHU2Nzg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjFCbnVsbCBcdTg4NjhcdTc5M0FcdTg5RTNcdTY3OTBcdTYyMTBcdTUyOUZcdTMwMDIgKi9cblx0ZXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdTZFMDVcdTUzNTVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NzUyOFx1NEU4RVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1NUJCRFx1NUJCOVx1ODlFM1x1Njc5MCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUFcdTRFRkJcdTRGNTVcdTVGMDJcdTVFMzhcdTkwRkRcdTg0M0RcdTUxNjUgZXJyb3JcdUZGMENcdTdFRERcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZURlcHRoRmlsZShyYXc6IHN0cmluZyk6IFBhcnNlZERlcHRoRmlsZSB7XG5cdGxldCBwYXJzZWQ6IHVua25vd247XG5cdHRyeSB7XG5cdFx0cGFyc2VkID0gSlNPTi5wYXJzZShyYXcpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBgSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWAsIGludmFsaWREZXB0aEtleXM6IFtdIH07XG5cdH1cblx0aWYgKHR5cGVvZiBwYXJzZWQgIT09IFwib2JqZWN0XCIgfHwgcGFyc2VkID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkocGFyc2VkKSkge1xuXHRcdHJldHVybiB7IGRhdGE6IHt9LCBlcnJvcjogXCJcdTY4MzlcdTgyODJcdTcwQjlcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIFx1NjgwN1x1OTg5OFx1NkUwNVx1NTM1NVwiLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSB9O1xuXHR9XG5cdGNvbnN0IGRhdGE6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIERlcHRoPj4oKTtcblx0Y29uc3QgaW52YWxpZERlcHRoS2V5czogc3RyaW5nW10gPSBbXTtcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMocGFyc2VkIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuXHRcdGlmICh0eXBlb2YgZW50cmllcyAhPT0gXCJvYmplY3RcIiB8fCBlbnRyaWVzID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkoZW50cmllcykpIHtcblx0XHRcdHJldHVybiB7XG5cdFx0XHRcdGRhdGE6IHt9LFxuXHRcdFx0XHRlcnJvcjogYFx1MzAwQyR7cGF0aH1cdTMwMERcdTc2ODRcdTUwM0NcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZS9za2ltYCxcblx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHR9O1xuXHRcdH1cblx0XHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQVx1OTUyRVx1NTNFRlx1NEVFNVx1NjYyRlx1NEVGQlx1NjEwRlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwOFx1NTQyQiBfX3Byb3RvX19cdUZGMDlcdUZGMENcblx0XHQvLyBcdTY2NkVcdTkwMUFcdTVCRjlcdThDNjFcdTVCNTdcdTk3NjJcdTkxQ0ZcdThENEJcdTUwM0NcdTRGMUFcdTg4QUJcdTUzOUZcdTU3OEJcdTk0RkVcdTU0MUVcdTYzODlcdTMwMDJcblx0XHRjb25zdCBjbGVhbkVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGNvbnN0IHNlZW5Ob3JtcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdFx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdGNvbnN0IGRlcHRoID0gKGVudHJpZXMgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tleV07XG5cdFx0XHQvLyBcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdUZGMUFcdTZFMzJcdTY3RDNcdTVDNDJcdTVGRkRcdTc1NjVcdTVCODNcdUZGMDhhc0RlcHRoIFx1NEUzQSBudWxsXHVGRjA5XHVGRjBDXG5cdFx0XHQvLyBcdTRGNDZcdTk1MkVcdTRFMEVcdTUzOUZcdTUwM0NcdTRFMERcdTRFMjJcdUZGMENcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTYyRkNcdTUxOTlcdTU0MEVcdTUyMTJcdTUyMDZcdTgxRUFcdTUyQThcdTYwNjJcdTU5MERcdTMwMDJcblx0XHRcdGNsZWFuRW50cmllc1trZXldID0gZGVwdGg7XG5cdFx0XHRpZiAoIWFzRGVwdGgoZGVwdGgpKSBpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9YCk7XG5cdFx0XHQvLyBcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdTY4QzBcdTZENEJcdUZGMUFhIFx1NEUwRSBhXHUyNDIzXHUyNDIzIFx1OTUyRVx1NUU4Rlx1NEUwRFx1NTQwQ1x1NEY0Nlx1NjdFNVx1NTQwQ1x1NEUwMFx1NEUyQVx1NjgwN1x1OTg5OFx1RkYwQ1xuXHRcdFx0Ly8gXHU3NTFGXHU2NTQ4XHU3Njg0XHU2NjJGXHU1NDBFXHU4MDA1XHU0RTE0XHU2MzkyXHU1RThGXHU1RThGXHU1MjE3XHU1MzE2XHU0RjFBXHU2M0E5XHU3NkQ2XHU3MEVEXHU2NkY0XHU2NUIwXHUyMDE0XHUyMDE0XHU1RkM1XHU5ODdCXHU2M0QwXHU3OTNBXHU0RkVFXHU1OTBEXHUzMDAyXG5cdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZShrZXkpO1xuXHRcdFx0Y29uc3QgcHJpb3IgPSBzZWVuTm9ybXMuZ2V0KG5vcm0pO1xuXHRcdFx0aWYgKHByaW9yICE9PSB1bmRlZmluZWQgJiYgcHJpb3IgIT09IGtleSkge1xuXHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9XHVGRjA4XHU0RTBFXHUzMDBDJHtwcmlvcn1cdTMwMERcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdUZGMENcdTU0MEVcdTgwMDVcdTc1MUZcdTY1NDhcdUZGMDlgKTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdHNlZW5Ob3Jtcy5zZXQobm9ybSwga2V5KTtcblx0XHRcdH1cblx0XHR9XG5cdFx0ZGF0YVtwYXRoXSA9IGNsZWFuRW50cmllcztcblx0fVxuXHRyZXR1cm4geyBkYXRhLCBlcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5cyB9O1xufVxuXG4vKiogXHU1RThGXHU1MjE3XHU1MzE2XHU0RTNBXHU3QTMzXHU1QjlBXHU2ODNDXHU1RjBGXHVGRjFBXHU5NTJFXHU2MzkyXHU1RThGXHUzMDAxXHU0RTI0XHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHUzMDAxXHU2NzJCXHU1QzNFXHU2MzYyXHU4ODRDXHVGRjBDXHU1MUNGXHU1QzExXHU1NDBDXHU2QjY1XHU1MUIyXHU3QTgxXHU1NjZBXHU5N0YzXHUzMDAyICovXG4vKiogXHU1QjU3XHU3QjI2XHU0RTMyXHU1QjU3XHU1MTc4XHU1RThGXHU2QkQ0XHU4RjgzXHU1NjY4XHVGRjFBXHU1RThGXHU1MjE3XHU1MzE2XHU2MzkyXHU1RThGXHU1M0VBXHU1OTA0XHU3NDA2XHU1QjU3XHU3QjI2XHU0RTMyXHU5NTJFXHVGRjBDXHU1QjU3XHU1MTc4XHU1RThGXHU1MzczXHU5ODg0XHU2NzFGXHU5ODdBXHU1RThGXHUzMDAyICovXG5mdW5jdGlvbiBjb21wYXJlU3RyaW5ncyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG5cdGlmIChhIDwgYikgcmV0dXJuIC0xO1xuXHRpZiAoYSA+IGIpIHJldHVybiAxO1xuXHRyZXR1cm4gMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNlcmlhbGl6ZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBzdHJpbmcge1xuXHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQV9fcHJvdG9fXyBcdTRGNUNcdTRFM0FcdThERUZcdTVGODRcdTk1MkUvXHU2ODA3XHU5ODk4XHU5NTJFXHU2NUY2XHU2NjZFXHU5MDFBXHU1QkY5XHU4QzYxXHU0RjFBXHU1NDFFXHU5NTJFXHUzMDAyXG5cdGNvbnN0IHNvcnRlZDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyhkYXRhKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdGNvbnN0IGVudHJpZXMgPSBkYXRhW3BhdGhdO1xuXHRcdGNvbnN0IHNvcnRlZEVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoY29tcGFyZVN0cmluZ3MpKSB7XG5cdFx0XHRzb3J0ZWRFbnRyaWVzW2tleV0gPSBlbnRyaWVzW2tleV07XG5cdFx0fVxuXHRcdHNvcnRlZFtwYXRoXSA9IHNvcnRlZEVudHJpZXM7XG5cdH1cblx0cmV0dXJuIEpTT04uc3RyaW5naWZ5KHNvcnRlZCwgbnVsbCwgMikgKyBcIlxcblwiO1xufVxuXG4vKipcbiAqIFx1NTcyOCBiYXNlIFx1NEUwQVx1NTM5Rlx1NTczMFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQVxuICogIC0gZGVwdGggXHU0RTNBIG51bGwgXHU2NUY2XHU1MjIwXHU5NjY0XHU4QkU1XHU5NTJFXHVGRjBDXHU3QTdBXHU2NTg3XHU0RUY2XHU3Njg0XHU2NzYxXHU3NkVFXHU4ODY4XHU0RTAwXHU1RTc2XHU1MjIwXHU5NjY0XHVGRjFCXG4gKiAgLSBkZXB0aCBcdTk3NUVcdTdBN0FcdTY1RjZcdTUxOTlcdTUxNjVcdUZGMDhcdTg5ODZcdTc2RDZcdTY1RTdcdTUwM0NcdUZGMDlcdTMwMDJcbiAqIFx1NTkxNlx1OTBFOFx1RkYwOE11c2UvXHU1NDBDXHU2QjY1XHVGRjA5XHU1MTk5XHU1MTY1XHU3Njg0XHUzMDAxXHU0RTBEXHU1NzI4IGVkaXRzIFx1OTFDQ1x1NzY4NFx1Njc2MVx1NzZFRVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gYXBwbHlFZGl0cyhcblx0YmFzZTogRGVwdGhEYXRhLFxuXHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG4pOiB2b2lkIHtcblx0Ly8gXHU0RTI0XHU5NjM2XHU2QkI1XHU1RTk0XHU3NTI4XHVGRjFBXHU1MTQ4XHU1MTY4XHU5MEU4XHU1MjIwXHU5NjY0XHUzMDAxXHU1MThEXHU1MTY4XHU5MEU4XHU1MTk5XHU1MTY1XHUzMDAyXG5cdC8vIFx1NEVBNFx1NjZGRlx1NjI2N1x1ODg0Q1x1NEYxQVx1NTcyOFx1OTFDRFx1NjYyMFx1NUMwNFx1OTRGRVx1RkYwOHgjMlx1MjE5MngjM1x1MzAwMXgjM1x1MjE5MngjNFx1RkYwOVx1OTFDQ1x1NjI4QVx1NTIxQVx1NTE5OVx1NTE2NVx1NzY4NFx1NTAzQ1x1NTNDOFx1NTIyMFx1NjM4OVx1MzAwMlxuXHRmb3IgKGNvbnN0IGVkaXQgb2YgZWRpdHMpIHtcblx0XHRpZiAoZWRpdC5kZXB0aCAhPT0gbnVsbCkgY29udGludWU7XG5cdFx0Y29uc3QgZW50cmllcyA9IGJhc2VbZWRpdC5wYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIGNvbnRpbnVlO1xuXHRcdGRlbGV0ZSBlbnRyaWVzW2VkaXQua2V5XTtcblx0XHRpZiAoT2JqZWN0LmtleXMoZW50cmllcykubGVuZ3RoID09PSAwKSBkZWxldGUgYmFzZVtlZGl0LnBhdGhdO1xuXHR9XG5cdGZvciAoY29uc3QgZWRpdCBvZiBlZGl0cykge1xuXHRcdGlmIChlZGl0LmRlcHRoID09PSBudWxsKSBjb250aW51ZTtcblx0XHRpZiAoIWJhc2VbZWRpdC5wYXRoXSkgYmFzZVtlZGl0LnBhdGhdID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRiYXNlW2VkaXQucGF0aF1bZWRpdC5rZXldID0gZWRpdC5kZXB0aDtcblx0fVxufVxuXG4vKipcbiAqIFx1OERFRlx1NUY4NFx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYwOFx1NjU4N1x1NEVGNlx1NjIxNlx1NjU4N1x1NEVGNlx1NTkzOVx1RkYwOVx1RkYxQVx1OEZENFx1NTZERVx1OTFDRFx1NjYyMFx1NUMwNFx1NTQwRVx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1MzAwMlxuICogIC0gXHU3Q0JFXHU3ODZFXHU1NDdEXHU0RTJEIG9sZFBhdGggXHU3Njg0XHU5NTJFXHU2NTM5XHU0RTNBIG5ld1BhdGhcdUZGMUJcbiAqICAtIG9sZFBhdGggXHU2NjJGXHU2NTg3XHU0RUY2XHU1OTM5XHU2NUY2XHVGRjA4XHU5NTJFXHU0RUU1IGBvbGRQYXRoL2AgXHU1RjAwXHU1OTM0XHVGRjA5XHVGRjBDXHU2NTc0XHU2OEY1XHU1QjUwXHU2ODExXHU1RTczXHU3OUZCXHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjYqKlx1NTQwOFx1NUU3Nlx1ODAwQ1x1NEUwRFx1NjYyRlx1ODk4Nlx1NzZENioqXHVGRjFBXHU0RTBEXHU1MkE4XHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBFXHU3OUZCXHU1MTY1XHU3Njg0XHU2NzYxXHU3NkVFXHU5MEZEXHU0RkREXHU3NTU5XHVGRjBDXG4gKiBcdTU0MENcdTRFMDBcdTY4MDdcdTk4OThcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjZcdTc5RkJcdTUxNjVcdTc2ODRcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdUZGMDlcdTRGMThcdTUxNDhcdTMwMDJcdTRFMjRcdTkwNERcdTYyNkJcdTYzQ0ZcdTRGRERcdThCQzFcdTRFMEVcdThGOTNcdTUxNjVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbWFwUGF0aChkYXRhOiBEZXB0aERhdGEsIG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogRGVwdGhEYXRhIHtcblx0Y29uc3QgcHJlZml4ID0gYCR7b2xkUGF0aH0vYDtcblx0Y29uc3QgaXNNb3ZlZCA9IChwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IHBhdGggPT09IG9sZFBhdGggfHwgcGF0aC5zdGFydHNXaXRoKHByZWZpeCk7XG5cdGlmICghT2JqZWN0LmtleXMoZGF0YSkuc29tZShpc01vdmVkKSkgcmV0dXJuIGRhdGE7XG5cblx0Y29uc3QgbW92ZWRUYXJnZXRzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBwYXRoIG9mIE9iamVjdC5rZXlzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCk7XG5cdFx0ZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCArIHBhdGguc2xpY2Uob2xkUGF0aC5sZW5ndGgpKTtcblx0fVxuXG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdC8vIFx1N0IyQ1x1NEUwMFx1OTA0RFx1RkYxQVx1NjcyQVx1NzlGQlx1NTJBOFx1NzY4NFx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGlmICghbW92ZWRUYXJnZXRzLmhhcyhwYXRoKSkgb3V0W3BhdGhdID0gZW50cmllcztcblx0fVxuXHQvLyBcdTdCMkNcdTRFOENcdTkwNERcdUZGMUFcdTc5RkJcdTUxNjVcdTc2ODRcdTU0MDhcdTVFNzZcdTUyMzBcdTc2RUVcdTY4MDdcdUZGMENcdTU0MENcdTk1MkVcdTg5ODZcdTc2RDZcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdTRGMThcdTUxNDhcdUZGMDlcdUZGMENcdTRGNDZcdTdFRERcdTRFMERcdTRFMjJcdTRFMERcdTUyQThcdTc2ODRcdTk1MkVcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgdGFyZ2V0XSBvZiBtb3ZlZFRhcmdldHMpIHtcblx0XHRpZiAoIW91dFt0YXJnZXRdKSBvdXRbdGFyZ2V0XSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YVtwYXRoXSkpIHtcblx0XHRcdG91dFt0YXJnZXRdW2tleV0gPSBkZXB0aDtcblx0XHR9XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTY2FuTWF0Y2gge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uRGlmZiB7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTVGOTdcdTUyMzBcdUZGMDhcdTY4MDdcdTk4OThcdTVFMjZcdTY4MDdcdTdCN0VcdUZGMDlcdTc2ODRcdTYwM0JcdTY1NzBcdTMwMDIgKi9cblx0c2Nhbm5lZDogbnVtYmVyO1xuXHRzY2FubmVkSW50ZW5zaXZlOiBudW1iZXI7XG5cdHNjYW5uZWRTa2ltOiBudW1iZXI7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdTU3MjhcdTczQjBcdTY3MDkgSlNPTiBcdTRFMkRcdTU3NDdcdTVERjJcdTUzMDVcdTU0MkJcdTRFMTRcdTZERjFcdTVFQTZcdTRFMDBcdTgxRjRcdUZGMDhcdTRFMERcdTYzOTJcdTY1QTUgSlNPTiBcdTY3MDlcdTk4OURcdTU5MTZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0bWF0Y2hlc0V4aXN0aW5nOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU0RjQ2IEpTT04gXHU3RjNBXHU1OTMxXHU2MjE2XHU2REYxXHU1RUE2XHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyICovXG5cdG1pc3NpbmdPck1pc21hdGNoZWQ6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgc2Nhbm5lZDogRGVwdGg7IGV4aXN0aW5nOiBEZXB0aCB8IG51bGwgfT47XG5cdC8qKiBKU09OIFx1OTFDQ1x1NjcwOVx1NEY0Nlx1NjI2Qlx1NjNDRlx1NkNBMVx1ODk4Nlx1NzZENlx1NTIzMFx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NjIxNlx1NjI0Qlx1NTE5OVx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMiAqL1xuXHRleHRyYUluSnNvbjogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBleGlzdGluZzogdW5rbm93biB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHQvLyBKU09OIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NjJGQ1x1OTUyRVx1RkYxQVx1OERFRlx1NUY4NFx1NEUwRVx1NjgwN1x1OTg5OFx1OTBGRFx1NTQyQlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwQ1x1N0E3QVx1NjgzQ1x1NjJGQ1x1NjNBNVx1NEYxQVx1NEVBN1x1NzUxRlx1OERFOFx1OTUyRVx1NkI2N1x1NEU0OVx1MzAwMlxuXHRjb25zdCBwYWlyS2V5ID0gKHBhdGg6IHN0cmluZywga2V5OiBzdHJpbmcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoW3BhdGgsIGtleV0pO1xuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChwYWlyS2V5KG0ucGF0aCwgbS5rZXkpLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKHBhaXJLZXkocGF0aCwga2V5KSkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplSGVhZGluZ0tleSwgcmVzb2x2ZUVudHJ5S2V5IH0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjYW5uZWRIZWFkaW5nIHtcblx0LyoqIDAtYmFzZWQgXHU4ODRDXHU1M0Y3XHUzMDAyICovXG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0LyoqIFx1NTNCQlx1NjM4OSAjIFx1NTNGN1x1NEUwRVx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NTM5Rlx1NjU4N1x1RkYwOFx1NURGMiB0cmltXHVGRjA5XHUzMDAyICovXG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHU1NDBDXHU0RTAwXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU1NzI4XHU2NTg3XHU0RUY2XHU1MTg1XHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjA4MSBcdThENzdcdUZGMDlcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTdGMTZcdTUzRjdcdTMwMDIgKi9cblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbmNvbnN0IEFUWCA9IC9eIHswLDN9KCN7MSw2fSlbIFxcdF0rKC4qPylbIFxcdF0qJC87XG4vLyBcdTU2RjRcdTY4MEZcdThCQzZcdTUyMkJcdTY3MDlcdTYxMEZcdTY1M0VcdTVCQkRcdTUyMzAgNyBcdTdBN0FcdTY4M0NcdTdGMjlcdThGREJcdUZGMUFDb21tb25NYXJrIFx1OTFDQ1x1NTIxN1x1ODg2OFx1OTg3OVx1NTE4NVx1NUJCOVx1NzY4NFx1N0YyOVx1OEZEQlx1NjYyRlx1NzZGOFx1NUJGOVx1NzY4NFx1RkYwQ1xuLy8gXHU1MjE3XHU4ODY4XHU5ODc5XHU1MTg1IDQrIFx1N0E3QVx1NjgzQ1x1N0YyOVx1OEZEQlx1NzY4NFx1NTZGNFx1NjgwRlx1NEY5RFx1NzEzNlx1NjYyRlx1NTZGNFx1NjgwRlx1MzAwMlx1OEJFRlx1OEJDNlx1NTIyQlx1NzY4NFx1NEVFM1x1NEVGN1x1NTNFQVx1NjYyRlx1OERGM1x1OEZDN1x1NjI2Qlx1NjNDRlxuLy8gXHVGRjA4XHU0RTBEXHU0RTBBXHU4MjcyL1x1NEUwRFx1OEZDMVx1NzlGQlx1RkYwQ2RyeS1ydW4gXHU1M0VGXHU4OUMxXHVGRjA5XHVGRjBDXHU4MDBDXHU2RjBGXHU4QkM2XHU1MjJCXHU3Njg0XHU0RUUzXHU0RUY3XHU2NjJGXHU4RkMxXHU3OUZCXHU5NzU5XHU5RUQ4XHU1MjIwXHU2Mzg5XHU0RUUzXHU3ODAxXHU1NzU3XHU5MUNDXG4vLyBcdTc2ODQgI1x1N0NCRVx1OEJGQiBcdTY4MDdcdTdCN0VcdTIwMTRcdTIwMTRcdTc4MzRcdTU3NEZcdTRGMThcdTUxNDhcdTk2MzJcdTMwMDJcdTUyMTdcdTUxODVcdTY4MDdcdTk4OThcdTc2ODRcdTdDQkVcdTc4NkVcdTc2RjhcdTVCRjlcdTdGMjlcdThGREJcdTRFMERcdTVCOUVcdTczQjBcdUZGMDhcdTY1NTlcdTc5RDFcdTdCMTRcdThCQjBcbi8vIFx1NjgwN1x1OTg5OFx1NjI0MVx1NUU3M1x1RkYwOVx1RkYwQ1x1NTcyOCBSRUFETUUgXHU4QkIwXHU0RTNBXHU1REYyXHU3N0U1XHU5NjUwXHU1MjM2XHUzMDAyXG5jb25zdCBGRU5DRV9PUEVOID0gL14gezAsN30oYHszLH18fnszLH0pLztcbmNvbnN0IEZFTkNFX0NMT1NFID0gL14gezAsN30oYCt8fispWyBcXHRdKiQvO1xuY29uc3QgRk1fREVMSU0gPSAvXigtLS18XFwuXFwuXFwuKVxccyokLztcbmNvbnN0IEZNX09QRU4gPSAvXi0tLVxccyokLztcblxuLyoqIFx1NTI2NVx1NzlCQiBBVFggXHU5NUVEXHU1NDA4XHU1RThGXHU1MjE3XHVGRjFBXHU4ODRDXHU1QzNFXHU3QTdBXHU3NjdEICsgXHU3RUFGICMgXHU0RTMyXHVGRjA4IyBcdTUyNERcdTVGQzVcdTk4N0JcdTY3MDlcdTdBN0FcdTc2N0RcdUZGMDlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzdHJpcENsb3NpbmdTZXF1ZW5jZSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuXHRjb25zdCBtID0gL14oLio/KVsgXFx0XSsjK1sgXFx0XSokLy5leGVjKHRleHQpO1xuXHRpZiAoIW0pIHJldHVybiB0ZXh0O1xuXHRyZXR1cm4gbVsxXS5yZXBsYWNlKC9bIFxcdF0rJC8sIFwiXCIpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJhd0F0eEhlYWRpbmcge1xuXHQvKiogXHU4QzAzXHU3NTI4XHU2NUI5XHU3RUQ5XHU3Njg0XHU4ODRDXHU1M0Y3XHU1MzlGXHU2ODM3XHU5MDBGXHU0RjIwXHVGRjA4XHU1QjU3XHU3QjI2XHU0RTMyXHU2MjZCXHU2M0NGXHU0RTNBIDAtYmFzZWRcdUZGMENDTSBcdTRFM0EgMS1iYXNlZFx1RkYwOVx1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU5MDEwXHU4ODRDXHU2MjZCXHU2M0NGIEFUWCBcdTY4MDdcdTk4OThcdTc2ODRcdTU1MkZcdTRFMDBcdTVCOUVcdTczQjBcdUZGMENcdTRGOUJcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTRFMEUgQ29kZU1pcnJvciBUZXh0IFx1NTE3MVx1NzUyOFx1MzAwMlxuICogXHU4REYzXHU4RkM3XHU2NTg3XHU0RUY2XHU1RjAwXHU1OTM0XHU3Njg0IFlBTUwgZnJvbnRtYXR0ZXIgXHU0RTBFIGZlbmNlZCBjb2RlIGJsb2NrIFx1NTE4NVx1OTBFOFx1RkYxQlxuICogU2V0ZXh0IFx1NjgwN1x1OTg5OFx1RkYwOD09PSAvIC0tLSBcdTRFMEJcdTUyMTJcdTdFQkZcdTVGMEZcdUZGMDlcdTRFMERcdTU5MDRcdTc0MDZcdTIwMTRcdTIwMTRcdTY1NTlcdTY3NTBcdTdCMTRcdThCQjBcdTc1MjggQVRYXHUzMDAyXG4gKiBsaW5lTnVtYmVyT2ZcdUZGMUFcdTYyOEFcdTg4NENcdTVFOEZcdTUzRjdcdUZGMDgwIFx1OEQ3N1x1RkYwOVx1NjYyMFx1NUMwNFx1NEUzQVx1OEMwM1x1NzUyOFx1NjVCOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NEY1M1x1N0NGQlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkF0eExpbmVzKFxuXHRsaW5lQ291bnQ6IG51bWJlcixcblx0bGluZVRleHQ6IChpbmRleDogbnVtYmVyKSA9PiBzdHJpbmcsXG4pOiBSYXdBdHhIZWFkaW5nW10ge1xuXHRjb25zdCBoZWFkaW5nczogUmF3QXR4SGVhZGluZ1tdID0gW107XG5cdGxldCBpbkZyb250bWF0dGVyID0gZmFsc2U7XG5cdGxldCBmcm9udG1hdHRlckRvbmUgPSBmYWxzZTtcblx0bGV0IGZlbmNlQ2hhciA9IFwiXCI7XG5cdGxldCBmZW5jZUxlbiA9IDA7XG5cblx0Zm9yIChsZXQgaSA9IDA7IGkgPCBsaW5lQ291bnQ7IGkrKykge1xuXHRcdC8vIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRSBcXHJcdUZGMUF2YXVsdC9cdTdGMTZcdThGOTFcdTU2NjhcdTVDNDJcdTkwMUFcdTVFMzhcdTVERjJcdTYzNjJcdTg4NENcdTg5QzRcdTgzMDNcdTUzMTZcdUZGMENcdTk2MzJcdTVGQTFcdTYyNEJcdTVERTVcdTY3ODRcdTkwMjBcdTc2ODQgQ1JMRiBcdTUxODVcdTVCQjlcdTMwMDJcblx0XHRjb25zdCBsaW5lID0gbGluZVRleHQoaSkucmVwbGFjZSgvXFxyKyQvLCBcIlwiKTtcblx0XHRpZiAoIWZyb250bWF0dGVyRG9uZSkge1xuXHRcdFx0aWYgKGkgPT09IDAgJiYgRk1fT1BFTi50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSB0cnVlO1xuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGlmIChpbkZyb250bWF0dGVyKSB7XG5cdFx0XHRcdGlmIChGTV9ERUxJTS50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdFx0aW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRcdFx0XHRcdGZyb250bWF0dGVyRG9uZSA9IHRydWU7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdH1cblx0XHRpZiAoZmVuY2VMZW4gPiAwKSB7XG5cdFx0XHQvLyBcdTU2RjRcdTY4MEZcdTUxODVcdUZGMUFcdTUzRUFcdThCQTRcdTU0MENcdTVCNTdcdTdCMjZcdTMwMDFcdTk1N0ZcdTVFQTZcdTRFMERcdTdGMjlcdTZDMzRcdTc2ODRcdTk1RURcdTU0MDhcdTU2RjRcdTY4MEZcdTMwMDJcblx0XHRcdGNvbnN0IGNsb3NlUnVuID0gRkVOQ0VfQ0xPU0UuZXhlYyhsaW5lKTtcblx0XHRcdGlmIChjbG9zZVJ1biAmJiBjbG9zZVJ1blsxXVswXSA9PT0gZmVuY2VDaGFyICYmIGNsb3NlUnVuWzFdLmxlbmd0aCA+PSBmZW5jZUxlbikge1xuXHRcdFx0XHRmZW5jZUxlbiA9IDA7XG5cdFx0XHRcdGZlbmNlQ2hhciA9IFwiXCI7XG5cdFx0XHR9XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmVuY2UgPSBGRU5DRV9PUEVOLmV4ZWMobGluZSk7XG5cdFx0aWYgKGZlbmNlKSB7XG5cdFx0XHRmZW5jZUNoYXIgPSBmZW5jZVsxXVswXTtcblx0XHRcdGZlbmNlTGVuID0gZmVuY2VbMV0ubGVuZ3RoO1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IG0gPSBBVFguZXhlYyhsaW5lKTtcblx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHJhd1RleHQgPSBzdHJpcENsb3NpbmdTZXF1ZW5jZShtWzJdKS50cmltKCk7XG5cdFx0aGVhZGluZ3MucHVzaCh7XG5cdFx0XHRsaW5lOiBpLFxuXHRcdFx0bGV2ZWw6IG1bMV0ubGVuZ3RoLFxuXHRcdFx0cmF3VGV4dCxcblx0XHRcdG5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkocmF3VGV4dCksXG5cdFx0XHRyYXdMaW5lOiBsaW5lLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoZWFkaW5ncztcbn1cblxuLyoqIFx1NjI2Qlx1NjNDRlx1NUI1N1x1N0IyNlx1NEUzMlx1NTE4NVx1NUJCOVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHVGRjA4MC1iYXNlZCBcdTg4NENcdTUzRjdcdUZGMDlcdUZGMENcdTVFNzZcdThCQTFcdTdCOTcgb2NjdXJyZW5jZVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQ6IHN0cmluZyk6IFNjYW5uZWRIZWFkaW5nW10ge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IHJhdyA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhyYXcubWFwKChoKSA9PiAoeyAuLi5oLCBrZXk6IGgubm9ybWFsaXplZCB9KSkpLm1hcChcblx0XHQoeyBrZXk6IF9rZXksIC4uLnJlc3QgfSkgPT4gcmVzdCxcblx0KTtcbn1cblxuLyoqIFx1NjMwOSBrZXkgXHU1QjU3XHU2QkI1XHU1NzI4XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU0RTBCXHU3RjE2XHU1M0Y3IG9jY3VycmVuY2VcdUZGMDgxIFx1OEQ3N1x1RkYwOVx1MzAwMlx1OEY5M1x1NTE2NVx1OTg3Qlx1NURGMlx1NjMwOVx1ODg0Q1x1NTNGN1x1NTM0N1x1NUU4Rlx1MzAwMiAqL1xuZnVuY3Rpb24gYXNzaWduT2NjdXJyZW5jZXM8VCBleHRlbmRzIHsga2V5OiBzdHJpbmcgfT4oXG5cdGl0ZW1zOiBUW10sXG4pOiAoVCAmIHsgb2NjdXJyZW5jZTogbnVtYmVyIH0pW10ge1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRyZXR1cm4gaXRlbXMubWFwKChpdGVtKSA9PiB7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KGl0ZW0ua2V5KSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChpdGVtLmtleSwgbik7XG5cdFx0cmV0dXJuIHsgLi4uaXRlbSwgb2NjdXJyZW5jZTogbiB9O1xuXHR9KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25UYWdIaXQge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0ZGVwdGg6IERlcHRoO1xuXHQvKiogXHU1M0JCXHU2Mzg5XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHVGRjA4dHJpbSBcdTU0MEVcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTUyNERcdUZGMDlcdTMwMDIgKi9cblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG5cdC8qKiBcdTVCNThcdTUwQThcdTk1MkVcdUZGMDhcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTVFMjYgI04gXHU1NDBFXHU3RjAwXHVGRjA5XHUzMDAyICovXG5cdGtleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OTUyRVx1NzY4NCAjTiBcdTU0MEVcdTdGMDBcdTY3NjVcdTgxRUFcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdUZGMUJmYWxzZSA9IFx1OTUyRVx1NUMzMVx1NjYyRlx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NjU4N1x1NjcyQ1x1MzAwMlxuXHQgKiBcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdTUzRUFcdTUxNzNcdTVGQzNcdTUyNERcdTgwMDVcdUZGMUFcdTVCNTdcdTk3NjJcdTk1MkVcdTRFMERcdTVCNThcdTU3MjhcdTZCNjdcdTRFNDlcdTMwMDIgKi9cblx0a2V5RnJvbU9jY3VycmVuY2U6IGJvb2xlYW47XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTY1RjZcdTc2ODRcdTUzOUZcdTY1ODdcdTY1NzRcdTg4NENcdUZGMDhcdTU0MkJcdTY4MDdcdTdCN0VcdUZGMDlcdUZGMENcdTc1MjhcdTRFOEVcdTY1MzlcdTUxOTlcdTUyNERcdTRFMDBcdTgxRjRcdTYwMjdcdTY4MjFcdTlBOENcdTMwMDIgKi9cblx0cmF3TGluZTogc3RyaW5nO1xuXHQvKiogXHU1MjIwXHU5NjY0XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2NTc0XHU4ODRDXHU1MTg1XHU1QkI5XHUzMDAyICovXG5cdGxpbmVXaXRob3V0VGFnOiBzdHJpbmc7XG59XG5cbmNvbnN0IFRSQUlMSU5HX1RBRyA9IC9eKCB7MCwzfSN7MSw2fVsgXFx0XSsuKz8pWyBcXHRdKyMoXHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC87XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2xlYW5IZWFkaW5nUm93IHtcblx0aGVhZGluZzogU2Nhbm5lZEhlYWRpbmc7XG5cdC8qKiBcdTg4NENcdTVDM0VcdTY4MDdcdTdCN0VcdTUzMzlcdTkxNERcdUZGMDhcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTRFM0EgbnVsbFx1RkYwOVx1MzAwMiAqL1xuXHR0YWdNYXRjaDogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU2NTg3XHU2NzJDXHU0RTE2XHU3NTRDXHU0RTJEXHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU2NTcwXHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTUxNjhcdTkwRThcdTY4MDdcdTk4OThcdTc2ODRcdTMwMENcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTU0MEVcdTMwMERcdTVGNjJcdTYwMDFcdUZGMUFcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzOUZcdTY4MzdcdTMwMDFcdTVFMjZcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzQkJcdTY4MDdcdTdCN0VcdUZGMENcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU0RTE2XHU3NTRDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU4RkMxXHU3OUZCXHU5NTJFXHUzMDAxXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU5MEZEXHU0RUU1XHU2QjY0XHU0RTNBXHU1MUM2XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBDbGVhbkhlYWRpbmdSb3dbXSB7XG5cdGNvbnN0IGhlYWRpbmdzID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGNvbnN0IHJvd3MgPSBoZWFkaW5ncy5tYXAoKGhlYWRpbmcpID0+IHtcblx0XHRjb25zdCB0YWdNYXRjaCA9IFRSQUlMSU5HX1RBRy5leGVjKGhlYWRpbmcucmF3TGluZSk7XG5cdFx0Y29uc3QgY2xlYW5UZXh0ID0gdGFnTWF0Y2hcblx0XHRcdD8gc3RyaXBDbG9zaW5nU2VxdWVuY2UoXG5cdFx0XHRcdFx0dGFnTWF0Y2hbMV0ucmVwbGFjZSgvXiB7MCwzfSN7MSw2fVsgXFx0XSsvLCBcIlwiKSxcblx0XHRcdFx0KS50cmltKClcblx0XHRcdDogaGVhZGluZy5yYXdUZXh0O1xuXHRcdHJldHVybiB7XG5cdFx0XHRoZWFkaW5nLFxuXHRcdFx0dGFnTWF0Y2gsXG5cdFx0XHRjbGVhblRleHQsXG5cdFx0XHRjbGVhbk5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkoY2xlYW5UZXh0KSxcblx0XHR9O1xuXHR9KTtcblx0cmV0dXJuIGFzc2lnbk9jY3VycmVuY2VzKFxuXHRcdHJvd3MubWFwKChyb3cpID0+ICh7IC4uLnJvdywga2V5OiByb3cuY2xlYW5Ob3JtYWxpemVkIH0pKSxcblx0KS5tYXAoKHsga2V5OiBfa2V5LCBvY2N1cnJlbmNlLCAuLi5yZXN0IH0pID0+ICh7IC4uLnJlc3QsIG9jY3VycmVuY2UgfSkpO1xufVxuXG4vKipcbiAqIFx1NjI2Qlx1NjNDRlx1NEUwMFx1N0JDN1x1N0IxNFx1OEJCMFx1NEUyRFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0IEFUWCBcdTY4MDdcdTk4OThcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU0RTBFXHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU2RTMyXHU2N0QzXHU4QkExXHU2NTcwXHU0RTAwXHU4MUY0XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50OiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IE1pZ3JhdGlvblRhZ0hpdFtdIHtcblx0Y29uc3QgaGl0czogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Zm9yIChjb25zdCByb3cgb2Ygc2NhbkNsZWFuSGVhZGluZ3MoY29udGVudCkpIHtcblx0XHRpZiAoIXJvdy50YWdNYXRjaCkgY29udGludWU7XG5cdFx0Y29uc3QgZGVwdGg6IERlcHRoID0gcm93LnRhZ01hdGNoWzJdID09PSBcIlx1N0NCRVx1OEJGQlwiID8gXCJpbnRlbnNpdmVcIiA6IFwic2tpbVwiO1xuXHRcdGhpdHMucHVzaCh7XG5cdFx0XHRwYXRoLFxuXHRcdFx0bGluZTogcm93LmhlYWRpbmcubGluZSxcblx0XHRcdGxldmVsOiByb3cuaGVhZGluZy5sZXZlbCxcblx0XHRcdGRlcHRoLFxuXHRcdFx0Y2xlYW5UZXh0OiByb3cuY2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiByb3cuY2xlYW5Ob3JtYWxpemVkLFxuXHRcdFx0b2NjdXJyZW5jZTogcm93Lm9jY3VycmVuY2UsXG5cdFx0XHRrZXk6IGVudHJ5S2V5Rm9yKHJvdy5jbGVhbk5vcm1hbGl6ZWQsIHJvdy5vY2N1cnJlbmNlKSxcblx0XHRcdGtleUZyb21PY2N1cnJlbmNlOiByb3cub2NjdXJyZW5jZSA+PSAyLFxuXHRcdFx0cmF3TGluZTogcm93LmhlYWRpbmcucmF3TGluZSxcblx0XHRcdGxpbmVXaXRob3V0VGFnOiByb3cuaGVhZGluZy5yYXdMaW5lLnJlcGxhY2UoL1sgXFx0XSsjKD86XHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC8sIFwiXCIpLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoaXRzO1xufVxuXG4vKipcbiAqIFx1NjVFMlx1NjcwOVx1NkUwNVx1NTM1NVx1OTUyRVx1NTcyOFx1OEZDMVx1NzlGQlx1NTQwRVx1NzY4NFx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdThGQzFcdTc5RkJcdTg5ODZcdTc2RDYvXHU5NTE5XHU0RjREXHU2NUUyXHU2NzA5XHU2MjRCXHU1REU1XHU1MjEyXHU1MjA2XHVGRjA5XHUzMDAyXG4gKiBcdThGOTNcdTUxNjVcdUZGMUFcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdUZGMDhcdThGQzFcdTc5RkJcdTUyNERcdUZGMDlcdTMwMDFcdThCRTVcdTY1ODdcdTRFRjZcdTU3MjhcdTZFMDVcdTUzNTVcdTRFMkRcdTVERjJcdTY3MDlcdTc2ODRcdTk1MkVcdTMwMDJcbiAqIFx1OTAzQlx1OEY5MVx1RkYxQVx1NjMwOVx1MzAwQ1x1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1MzAwRFx1RkYwOFx1NUUyNlx1NjgwN1x1N0I3RVx1NjU4N1x1NjcyQ1x1RkYwOVx1ODlFM1x1Njc5MFx1NjVFMlx1NjcwOVx1OTUyRVx1NjMwN1x1NTQxMVx1NTRFQVx1NEUwMFx1ODg0Q1x1NjgwN1x1OTg5OFx1RkYwQ1xuICogXHU1MThEXHU2N0U1XHU4QkU1XHU4ODRDXHU1NzI4XHUzMDBDXHU4RkMxXHU3OUZCXHU1NDBFXHU0RTE2XHU3NTRDXHUzMDBEXHU3Njg0XHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHVGRjBDXHU0RUE3XHU1MUZBIFx1NjVFN1x1OTUyRVx1MjE5Mlx1NjVCMFx1OTUyRSBcdTY2MjBcdTVDMDRcdUZGMUJcbiAqIFx1NEUwRVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRVx1NTFCMlx1N0E4MVx1NzY4NFx1NjVFMlx1NjcwOVx1OTUyRVx1OEJBOVx1NEY0RFx1RkYwOFx1OEZDMVx1NzlGQlx1NEVFNVx1NjgwN1x1N0I3RVx1NEUzQVx1NTFDNlx1RkYwOVx1RkYwQ1x1NjVFMFx1NUJGOVx1NUU5NFx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1NEUwRFx1NTJBOFx1RkYwOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEtleVJlbWFwIHtcblx0b2xkS2V5OiBzdHJpbmc7XG5cdG5ld0tleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OEJFNVx1OTUyRVx1ODhBQlx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1ODk4Nlx1NzZENlx1MzAwMVx1NTAzQ1x1OTcwMFx1ODk4MVx1NjU1MVx1NjNGNFx1RkYxQmZhbHNlID0gXHU2NjZFXHU5MDFBXHU4RERGXHU5NjhGXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyICovXG5cdHJlc2N1ZTogYm9vbGVhbjtcbn1cblxuLyoqXG4gKiBcdTY1RTJcdTY3MDlcdTZFMDVcdTUzNTVcdTk1MkVcdTU3MjhcdThGQzFcdTc5RkJcdTU0MEVcdTc2ODRcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMDhyZXZpZXdlciBCbG9ja2VyXHVGRjFBXHU4RkMxXHU3OUZCXHU4OTg2XHU3NkQ2L1x1OTUxOVx1NEY0RFx1NjVFMlx1NjcwOVx1NjI0Qlx1NURFNVx1NTIxMlx1NTIwNlx1RkYwOVx1MzAwMlxuICogXHU4RjkzXHU1MTY1XHVGRjFBXHU2NTg3XHU0RUY2XHU1MTg1XHU1QkI5XHVGRjA4XHU4RkMxXHU3OUZCXHU1MjREXHU1RkVCXHU3MTY3XHVGRjA5XHUzMDAxXHU4QkU1XHU2NTg3XHU0RUY2XHU1NzI4XHU2RTA1XHU1MzU1XHU0RTJEXHU1REYyXHU2NzA5XHU3Njg0XHU5NTJFXHUzMDAxXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFXHU1M0NBXHU1MTc2XHU4ODRDXHU1M0Y3XHUzMDAyXG4gKiBcdTkwM0JcdThGOTFcdUZGMUFcdTYzMDlcdTMwMENcdThGQzFcdTc5RkJcdTUyNERcdTRFMTZcdTc1NENcdTMwMERcdUZGMDhcdTVFMjZcdTY4MDdcdTdCN0VcdTY1ODdcdTY3MkNcdUZGMDlcdTg5RTNcdTY3OTBcdTY1RTJcdTY3MDlcdTk1MkVcdTYzMDdcdTU0MTFcdTU0RUFcdTRFMDBcdTg4NENcdTY4MDdcdTk4OThcdUZGMENcbiAqIFx1NTE4RFx1NjdFNVx1OEJFNVx1ODg0Q1x1NTcyOFx1MzAwQ1x1NTIyMFx1OTY2NFx1NTE2OFx1OTBFOFx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NEUxNlx1NzU0Q1x1MzAwRFx1NzY4NFx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1RkYwQ1x1NEVBN1x1NTFGQSBcdTY1RTdcdTk1MkVcdTIxOTJcdTY1QjBcdTk1MkUgXHU2NjIwXHU1QzA0XHUzMDAyXG4gKiBcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTU0MENcdTU0MERcdTRGNDZcdTYzMDdcdTU0MTFcdTUyMkJcdTU5MDRcdTc2ODRcdTY1RTJcdTY3MDlcdTk1MkVcdTY4MDdcdThCQjAgcmVzY3VlXHUyMDE0XHUyMDE0XHU1QjgzXHU3Njg0XHU1MDNDXHU0RjFBXHU4OEFCXHU4OTg2XHU3NkQ2XHVGRjBDXHU1RkM1XHU5ODdCXHU2NDJDXHU4RDcwXHVGRjFCXG4gKiBcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTg4NENcdTc2ODRcdTRFMERcdTdCOTcgcmVzY3VlXHVGRjA4XHU4OTg2XHU3NkQ2XHU4QkVEXHU0RTQ5XHU2NzJDXHU1QzMxXHU2QjYzXHU3ODZFXHVGRjA5XHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTY3MkNcdThFQUJcdTRFNUZcdTY2MkZcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTY1RjZcdTRFMERcdTRFQTdcdTUxRkFcdUZGMDhcdThCQTlcdTRGNERcdUZGMUFcdTY4MDdcdTdCN0VcdTY2MkZcdThGQzFcdTc5RkJcdTc3MUZcdTUwM0NcdTZFOTBcdUZGMDlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMoXG5cdGNvbnRlbnQ6IHN0cmluZyxcblx0ZXhpc3RpbmdLZXlzOiByZWFkb25seSBzdHJpbmdbXSxcblx0bWlncmF0aW9uV3JpdGVzOiBSZWFkb25seU1hcDxzdHJpbmcsIG51bWJlcj4sXG4pOiBLZXlSZW1hcFtdIHtcblx0Y29uc3QgcHJlID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGNvbnN0IHByZU5vcm1zID0gbmV3IFNldChwcmUubWFwKChoKSA9PiBoLm5vcm1hbGl6ZWQpKTtcblx0Y29uc3QgcG9zdCA9IHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpO1xuXHRjb25zdCByZW1hcHM6IEtleVJlbWFwW10gPSBbXTtcblx0Zm9yIChjb25zdCBvbGRLZXkgb2YgZXhpc3RpbmdLZXlzKSB7XG5cdFx0Y29uc3QgeyB0ZXh0LCBvY2N1cnJlbmNlIH0gPSByZXNvbHZlRW50cnlLZXkob2xkS2V5LCBwcmVOb3Jtcyk7XG5cdFx0Ly8gXHU1NzI4XHU4RkMxXHU3OUZCXHU1MjREXHU0RTE2XHU3NTRDXHU0RTJEXHU1QjlBXHU0RjREXHU4QkU1XHU5NTJFXHU2MzA3XHU1NDExXHU3Njg0XHU2ODA3XHU5ODk4XHU4ODRDXHUzMDAyXG5cdFx0bGV0IHNlZW4gPSAwO1xuXHRcdGxldCB0YXJnZXRMaW5lID0gLTE7XG5cdFx0Zm9yIChjb25zdCBoIG9mIHByZSkge1xuXHRcdFx0aWYgKGgubm9ybWFsaXplZCA9PT0gdGV4dCkge1xuXHRcdFx0XHRzZWVuKys7XG5cdFx0XHRcdGlmIChzZWVuID09PSBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0dGFyZ2V0TGluZSA9IGgubGluZTtcblx0XHRcdFx0XHRicmVhaztcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdH1cblx0XHRpZiAodGFyZ2V0TGluZSA8IDApIGNvbnRpbnVlOyAvLyBcdTVERjJcdTcxMzZcdTU5MzFcdTY1NDhcdTc2ODRcdTk1MkVcdTRFMERcdTUyQThcblx0XHRjb25zdCB3cml0ZUxpbmUgPSBtaWdyYXRpb25Xcml0ZXMuZ2V0KG9sZEtleSk7XG5cdFx0Y29uc3QgaXNXcml0ZUtleSA9IHdyaXRlTGluZSAhPT0gdW5kZWZpbmVkO1xuXHRcdGlmIChpc1dyaXRlS2V5ICYmIHdyaXRlTGluZSA9PT0gdGFyZ2V0TGluZSkgY29udGludWU7IC8vIFx1NjMwN1x1NTQxMVx1NTQwQ1x1NEUwMFx1ODg0Q1x1RkYxQVx1ODk4Nlx1NzZENlx1OEJFRFx1NEU0OVx1NkI2M1x1Nzg2RVxuXHRcdGNvbnN0IHBvc3RSb3cgPSBwb3N0LmZpbmQoKHJvdykgPT4gcm93LmhlYWRpbmcubGluZSA9PT0gdGFyZ2V0TGluZSk7XG5cdFx0aWYgKCFwb3N0Um93KSBjb250aW51ZTtcblx0XHRjb25zdCBuZXdLZXkgPSBlbnRyeUtleUZvcihwb3N0Um93LmNsZWFuTm9ybWFsaXplZCwgcG9zdFJvdy5vY2N1cnJlbmNlKTtcblx0XHRpZiAobWlncmF0aW9uV3JpdGVzLmhhcyhuZXdLZXkpKSBjb250aW51ZTsgLy8gXHU4QkE5XHU0RjREXHVGRjFBXHU0RTBEXHU4OTg2XHU3NkQ2XHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XG5cdFx0aWYgKG5ld0tleSA9PT0gb2xkS2V5ICYmICFpc1dyaXRlS2V5KSBjb250aW51ZTtcblx0XHRpZiAobmV3S2V5ID09PSBvbGRLZXkpIGNvbnRpbnVlOyAvLyByZXNjdWUgXHU0RjQ2XHU0RjREXHU3RjZFXHU0RTBEXHU1M0Q4XHVGRjFBXHU2NUUwXHU5NzAwXHU1MkE4XHU0RjVDXG5cdFx0cmVtYXBzLnB1c2goeyBvbGRLZXksIG5ld0tleSwgcmVzY3VlOiBpc1dyaXRlS2V5IH0pO1xuXHR9XG5cdHJldHVybiByZW1hcHM7XG59XG4iLCAiLyoqXG4gKiBcdTY1NzBcdTYzNkVcdTVDNDJcdUZGMUFyZWFkaW5nLWRlcHRoLmpzb24gXHU3Njg0XHU4QkZCXHU1M0Q2XHUzMDAxXHU3MEVEXHU2NkY0XHU2NUIwXHU0RTBFXHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdTMwMDJcbiAqIFx1NTM1NVx1NEUwMFx1Njc0M1x1NUEwMVx1NjYyRiB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTVcdTc2ODQgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFCXHU2NzJDXHU2QTIxXHU1NzU3XHU1MTg1XHU1QjU4XHU0RTJEXHU3Njg0XG4gKiBkYXRhIFx1NTNFQVx1NjYyRlx1NUI4M1x1NzY4NFx1ODlFM1x1Njc5MFx1NUZFQlx1NzE2N1x1RkYwQ1x1NjI0MFx1NjcwOVx1NTE5OVx1NTE2NVx1OTBGRFx1NTE0OFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NTE4RFx1NTQwOFx1NUU3Nlx1RkYwQ1x1OTA3Rlx1NTE0RFx1ODk4Nlx1NzZENlxuICogXHU1OTE2XHU5MEU4XHVGRjA4TXVzZS9PYnNpZGlhbiBTeW5jXHVGRjA5XHU1MjFBXHU1MTk5XHU1MTY1XHU3Njg0XHU1MjEyXHU1MjA2XHUzMDAyXG4gKlxuICogXHU1RTc2XHU1M0QxXHU2QTIxXHU1NzhCXHVGRjFBXHU2MjQwXHU2NzA5IElPXHVGRjA4XHU0RThCXHU0RUY2XHU4OUU2XHU1M0QxXHU3Njg0IHJlbG9hZCBcdTRFMEVcdTYzRDJcdTRFRjZcdTUxOTlcdTUxNjVcdUZGMDlcdTkwRkRcdTdFQ0ZcdThGQzdcdTU0MENcdTRFMDBcdTY3NjFcbiAqIFx1NEUzMlx1ODg0Q1x1OTYxRlx1NTIxN1x1RkYxQlx1NUZFQlx1NzE2N1x1NjNEMFx1NEVBNFx1NUUyNlx1NTM1NVx1OEMwM1x1NEZFRVx1OEJBMlx1NTNGN1x1RkYwQ1x1NjY1QVx1NTIzMFx1NzY4NFx1NjVFN1x1OEJGQlx1NTNENlx1NEUwRFx1ODBGRFx1ODk4Nlx1NzZENlx1NjVCMFx1NUZFQlx1NzE2N1x1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCwgSGVhZGluZ0NhY2hlLCBURmlsZSB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aCwgRGVwdGhEYXRhIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHtcblx0YXBwbHlFZGl0cyxcblx0YXNEZXB0aCxcblx0Y2xvbmVEZXB0aERhdGEsXG5cdGVtcHR5UmVjb3JkLFxuXHRlbnRyeUtleUZvcixcblx0bm9ybWFsaXplSGVhZGluZ0tleSxcblx0cGFyc2VEZXB0aEZpbGUsXG5cdHJlbWFwUGF0aCxcblx0cmVzb2x2ZUVudHJ5S2V5LFxuXHRzZXJpYWxpemVEZXB0aERhdGEsXG59IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGNvbnN0IERBVEFfRklMRSA9IFwicmVhZGluZy1kZXB0aC5qc29uXCI7XG5cbmludGVyZmFjZSBBZGFwdGVyV2l0aElPIHtcblx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHR3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbi8qKiBcdTRFMDBcdTRFMkFcdTY1ODdcdTRFRjZcdTUxODVcdTMwMENcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkMgXHUyMTkyIChcdTUxRkFcdTczQjBcdTZCMjFcdTY1NzAgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMERcdTc2ODRcdTY3RTVcdTYyN0VcdTdEMjJcdTVGMTVcdTMwMDIgKi9cbmV4cG9ydCB0eXBlIEZpbGVMb29rdXAgPSBNYXA8c3RyaW5nLCBNYXA8bnVtYmVyLCBEZXB0aD4+O1xuXG5mdW5jdGlvbiBidWlsZExvb2t1cChcblx0ZW50cmllczogUmVjb3JkPHN0cmluZywgdW5rbm93bj4sXG5cdG5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogRmlsZUxvb2t1cCB7XG5cdGNvbnN0IGxvb2t1cDogRmlsZUxvb2t1cCA9IG5ldyBNYXAoKTtcblx0Zm9yIChjb25zdCBba2V5LCByYXdEZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHQvLyBcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdUZGMDhcdTU5MTZcdTkwRThcdTYyNEJcdTUxOTlcdTdCMTRcdThCRUZcdUZGMDlcdTRGRERcdTc1NTlcdTU3MjhcdTY1NzBcdTYzNkVcdTRFMkRcdTRGNDZcdTRFMERcdTUzQzJcdTRFMEVcdTZFMzJcdTY3RDNcdTMwMDJcblx0XHRjb25zdCBkZXB0aCA9IGFzRGVwdGgocmF3RGVwdGgpO1xuXHRcdGlmICghZGVwdGgpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdGlmICghbG9va3VwLmhhcyh0ZXh0KSkgbG9va3VwLnNldCh0ZXh0LCBuZXcgTWFwKCkpO1xuXHRcdGxvb2t1cC5nZXQodGV4dCk/LnNldChvY2N1cnJlbmNlLCBkZXB0aCk7XG5cdH1cblx0cmV0dXJuIGxvb2t1cDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBJbnZhbGlkRW50cnkge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogdW5rbm93bjtcblx0cmVhc29uOiBcIm1pc3NpbmctZmlsZVwiIHwgXCJtaXNzaW5nLWhlYWRpbmdcIjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNdXRhdGVSZXN1bHQge1xuXHRvazogYm9vbGVhbjtcblx0Y2hhbmdlZDogYm9vbGVhbjtcblx0ZXJyb3I/OiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU2RTA1XHU1MzU1XHU3Njg0XHU4QkZCXHU1M0Q2L1x1NTE5OVx1NTE2NS9cdTY3RTVcdThCRTJcdTRFMkRcdTVGQzNcdTMwMDJcdTc1MUZcdTU0N0RcdTU0NjhcdTY3MUZcdUZGMUFcbiAqICByZWxvYWQoKSBcdTRFQ0VcdTc4QzFcdTc2RDhcdTkxQ0RcdTVFRkFcdTUxODVcdTVCNThcdTVGRUJcdTcxNjcgXHUyMTkyIG5vdGlmeSgpIFx1OTAxQVx1NzdFNVx1NkUzMlx1NjdEM1x1NUM0Mlx1NTIzN1x1NjVCMFx1MzAwMlxuICogIG11dGF0ZSgpL3JlbmFtZVBhdGgoKSBcdTRFMzJcdTg4NENcdTYyNjdcdTg4NENcdUZGMENcdTZCQ0ZcdTZCMjFcdTkwRkRcdTUxNDhcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTUxOERcdTU0MDhcdTVFNzZcdTUxOTlcdTUxNjVcdTMwMDJcbiAqL1xuZXhwb3J0IGNsYXNzIERlcHRoU3RvcmUge1xuXHQvKiogXHU2NzAwXHU4RkQxXHU0RTAwXHU2QjIxXHU2MjEwXHU1MjlGXHU4OUUzXHU2NzkwXHU3Njg0XHU2NTcwXHU2MzZFXHVGRjA4SlNPTiBcdTYzNUZcdTU3NEZcdTY1RjZcdTRFM0Ege30gXHU0RTE0IGxvYWRFcnJvciBcdTk3NUVcdTdBN0FcdUZGMDlcdTMwMDIgKi9cblx0ZGF0YTogRGVwdGhEYXRhID0ge307XG5cdC8qKiBcdTc4QzFcdTc2RDhcdTY1ODdcdTRFRjYgSlNPTiBcdTYzNUZcdTU3NEZcdTY1RjZcdTc2ODRcdTk1MTlcdThCRUZcdTRGRTFcdTYwNkZcdUZGMUJudWxsIFx1ODg2OFx1NzkzQVx1NjcwMFx1OEZEMVx1NEUwMFx1NkIyMVx1OEJGQlx1NTNENlx1NkI2M1x1NUUzOFx1NjIxNlx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFx1MzAwMiAqL1xuXHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHQvKiogXHU2REYxXHU1RUE2XHU1MDNDXHU5NzVFXHU2Q0Q1XHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4cGF0aCA6OiBrZXlcdUZGMDlcdUZGMENcdThCQkVcdTdGNkVcdTk4NzVcdTYzRDBcdTc5M0FcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTMwMDIgKi9cblx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW10gPSBbXTtcblx0LyoqIFx1NjU4N1x1NEVGNlx1NUY1M1x1NTI0RFx1NjYyRlx1NTQyNlx1NUI1OFx1NTcyOFx1MzAwMiAqL1xuXHRleGlzdHNPbkRpc2sgPSBmYWxzZTtcblx0LyoqIFx1NkJDRlx1NkIyMVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1NTNEOFx1NTMxNlx1RkYwOFx1NTQyQlx1NTFGQVx1OTUxOVx1RkYwOVx1OTBGRCArMVx1RkYwQ1x1NEY5Qlx1NkUzMlx1NjdEM1x1NUM0Mlx1NkJENFx1NUJGOVx1ODEwRlx1NjgwN1x1OEJCMFx1MzAwMiAqL1xuXHR2ZXJzaW9uID0gMDtcblxuXHRwcml2YXRlIHJlYWRvbmx5IGxpc3RlbmVycyA9IG5ldyBTZXQ8KCkgPT4gdm9pZD4oKTtcblx0LyoqIElPIFx1NEUzMlx1ODg0Q1x1NTMxNlx1OTYxRlx1NTIxN1x1RkYxQXJlbG9hZCBcdTRFMEVcdTUxOTlcdTRFOEJcdTUyQTFcdTUxNzFcdTc1MjhcdUZGMENcdTRFRkJcdTRGNTVcdTY1RjZcdTUyM0JcdTY3MDBcdTU5MUFcdTRFMDBcdTRFMkFcdTU3MjhcdTkwMTQgSU9cdTMwMDIgKi9cblx0cHJpdmF0ZSBpb0NoYWluOiBQcm9taXNlPHVua25vd24+ID0gUHJvbWlzZS5yZXNvbHZlKCk7XG5cdC8qKiBcdTUzNTVcdThDMDNcdTRGRUVcdThCQTJcdTUzRjdcdUZGMUFcdTVGRUJcdTcxNjdcdTYzRDBcdTRFQTRcdTUzRUFcdTgwRkRcdTUyNERcdThGREJcdUZGMENcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTcgSU8gXHU3RUQzXHU2NzlDXHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU3MkI2XHU2MDAxXHUzMDAyICovXG5cdHByaXZhdGUgcmV2aXNpb24gPSAwO1xuXHRwcml2YXRlIGNvbW1pdHRlZFJldmlzaW9uID0gMDtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2ODA3XHU5ODk4XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4bWV0YWRhdGFDYWNoZSBcdTlBNzFcdTUyQThcdUZGMENcdTYzMDlcdTk3MDBcdTU5MzFcdTY1NDhcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWFkb25seSBub3JtQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG5cdC8qKiBcdThERUZcdTVGODQgXHUyMTkyIFx1OEJFNVx1NjU4N1x1NEVGNlx1Njc2MVx1NzZFRVx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1RkYwOFx1OTY4RiBkYXRhIFx1NUZFQlx1NzE2N1x1OTFDRFx1NUVGQVx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIGxvb2t1cENhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEZpbGVMb29rdXA+KCk7XG5cdHByaXZhdGUgbG9va3VwQ2FjaGVWZXJzaW9uID0gLTE7XG5cblx0Y29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBhcHA6IEFwcCkge31cblxuXHRwcml2YXRlIGFkYXB0ZXIoKTogQWRhcHRlcldpdGhJTyB7XG5cdFx0Ly8gU0FGRVRZOiBvYnNpZGlhbiBcdTdDN0JcdTU3OEJcdTU4RjBcdTY2MEVcdTkxQ0MgRmlsZVN5c3RlbUFkYXB0ZXIgXHU1M0VBXHU2NkI0XHU5NzMyXHU5MEU4XHU1MjA2XHU2NUI5XHU2Q0Q1XHVGRjBDXG5cdFx0Ly8gXHU0RjQ2IGV4aXN0cy9yZWFkL3dyaXRlIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNlx1NzY4NFx1NTE2Q1x1NUYwMCBBUElcdUZGMENcdThGRDBcdTg4NENcdTY1RjZcdTVGQzVcdTcxMzZcdTVCNThcdTU3MjhcdUZGMUJcblx0XHQvLyBcdThGRDlcdTkxQ0NcdTUzRUFcdTY2MkZcdTYyOEFcdTU4RjBcdTY2MEVcdTY1MzZcdTdBODRcdTUyMzBcdTY3MkNcdTYzRDJcdTRFRjZcdTVCOUVcdTk2NDVcdTRGN0ZcdTc1MjhcdTc2ODRcdTRFMDlcdTRFMkFcdTY1QjlcdTZDRDVcdTMwMDJcblx0XHRyZXR1cm4gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIEFkYXB0ZXJXaXRoSU87XG5cdH1cblxuXHRvbkNoYW5nZShsaXN0ZW5lcjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQge1xuXHRcdHRoaXMubGlzdGVuZXJzLmFkZChsaXN0ZW5lcik7XG5cdFx0cmV0dXJuICgpID0+IHRoaXMubGlzdGVuZXJzLmRlbGV0ZShsaXN0ZW5lcik7XG5cdH1cblxuXHRwcml2YXRlIG5vdGlmeSgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IGxpc3RlbmVyIG9mIHRoaXMubGlzdGVuZXJzKSBsaXN0ZW5lcigpO1xuXHR9XG5cblx0cHJpdmF0ZSBlbnF1ZXVlSU88VD4odGFzazogKCkgPT4gUHJvbWlzZTxUPik6IFByb21pc2U8VD4ge1xuXHRcdGNvbnN0IHJ1biA9IHRoaXMuaW9DaGFpbi50aGVuKHRhc2ssIHRhc2spO1xuXHRcdHRoaXMuaW9DaGFpbiA9IHJ1bi5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuXHRcdHJldHVybiBydW47XG5cdH1cblxuXHQvKipcblx0ICogXHU1MzU1XHU4QzAzXHU2M0QwXHU0RUE0XHU1RkVCXHU3MTY3XHVGRjFBcmV2IFx1NjYyRiBJTyBcdTU0MkZcdTUyQThcdTY1RjZcdTc2ODRcdTRGRUVcdThCQTJcdTUzRjdcdUZGMENcdTgyRTVcdTY3MUZcdTk1RjRcdTVERjJcdTY3MDlcdTY2RjRcdTY1QjBcdTc2ODRcdTYzRDBcdTRFQTRcdUZGMENcblx0ICogXHU2NzJDXHU2QjIxXHU4QkZCXHU1M0Q2XHU3RUQzXHU2NzlDXHU3NkY0XHU2M0E1XHU0RjVDXHU1RTlGXHUyMDE0XHUyMDE0XHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3XHU2NTcwXHU2MzZFXHU2QzM4XHU4RkRDXHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU1RkVCXHU3MTY3XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGNvbW1pdFNuYXBzaG90KFxuXHRcdHJldjogbnVtYmVyLFxuXHRcdHNuYXBzaG90OiB7XG5cdFx0XHRkYXRhOiBEZXB0aERhdGE7XG5cdFx0XHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcblx0XHRcdGV4aXN0c09uRGlzazogYm9vbGVhbjtcblx0XHR9LFxuXHQpOiBib29sZWFuIHtcblx0XHRpZiAocmV2IDwgdGhpcy5jb21taXR0ZWRSZXZpc2lvbikgcmV0dXJuIGZhbHNlO1xuXHRcdGNvbnN0IGNoYW5nZWQgPVxuXHRcdFx0c2VyaWFsaXplRGVwdGhEYXRhKHNuYXBzaG90LmRhdGEpICE9PSBzZXJpYWxpemVEZXB0aERhdGEodGhpcy5kYXRhKSB8fFxuXHRcdFx0c25hcHNob3QubG9hZEVycm9yICE9PSB0aGlzLmxvYWRFcnJvciB8fFxuXHRcdFx0c25hcHNob3QuZXhpc3RzT25EaXNrICE9PSB0aGlzLmV4aXN0c09uRGlzayB8fFxuXHRcdFx0c25hcHNob3QuaW52YWxpZERlcHRoS2V5cy5qb2luKFwiXFxuXCIpICE9PSB0aGlzLmludmFsaWREZXB0aEtleXMuam9pbihcIlxcblwiKTtcblx0XHR0aGlzLmNvbW1pdHRlZFJldmlzaW9uID0gcmV2O1xuXHRcdGlmICghY2hhbmdlZCkgcmV0dXJuIGZhbHNlO1xuXHRcdHRoaXMuZGF0YSA9IHNuYXBzaG90LmRhdGE7XG5cdFx0dGhpcy5sb2FkRXJyb3IgPSBzbmFwc2hvdC5sb2FkRXJyb3I7XG5cdFx0dGhpcy5pbnZhbGlkRGVwdGhLZXlzID0gc25hcHNob3QuaW52YWxpZERlcHRoS2V5cztcblx0XHR0aGlzLmV4aXN0c09uRGlzayA9IHNuYXBzaG90LmV4aXN0c09uRGlzaztcblx0XHR0aGlzLnZlcnNpb24rKztcblx0XHR0aGlzLnJlYnVpbGRMb29rdXBDYWNoZSgpO1xuXHRcdHRoaXMubm90aWZ5KCk7XG5cdFx0cmV0dXJuIHRydWU7XG5cdH1cblxuXHQvKiogXHU4QkZCXHU1M0Q2XHU3OEMxXHU3NkQ4XHU1RjUzXHU1MjREXHU1MTg1XHU1QkI5XHVGRjA4XHU0RTBEXHU1QjU4XHU1NzI4XHU4RkQ0XHU1NkRFIG51bGxcdUZGMDlcdUZGMUJJTyBcdTk1MTlcdThCRUZcdTU0MTFcdTRFMEFcdTYyOUJcdTMwMDIgKi9cblx0cHJpdmF0ZSBhc3luYyByZWFkUmF3KCk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuXHRcdGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFkYXB0ZXIoKTtcblx0XHRpZiAoIShhd2FpdCBhZGFwdGVyLmV4aXN0cyhEQVRBX0ZJTEUpKSkgcmV0dXJuIG51bGw7XG5cdFx0cmV0dXJuIGFkYXB0ZXIucmVhZChEQVRBX0ZJTEUpO1xuXHR9XG5cblx0cHJpdmF0ZSBzbmFwc2hvdEZyb21SYXcocmF3OiBzdHJpbmcgfCBudWxsKToge1xuXHRcdGRhdGE6IERlcHRoRGF0YTtcblx0XHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdFx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW107XG5cdFx0ZXhpc3RzT25EaXNrOiBib29sZWFuO1xuXHR9IHtcblx0XHRpZiAocmF3ID09PSBudWxsKSB7XG5cdFx0XHRyZXR1cm4geyBkYXRhOiB7fSwgbG9hZEVycm9yOiBudWxsLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSwgZXhpc3RzT25EaXNrOiBmYWxzZSB9O1xuXHRcdH1cblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdHJldHVybiB7XG5cdFx0XHRkYXRhOiBwYXJzZWQuZGF0YSxcblx0XHRcdGxvYWRFcnJvcjogcGFyc2VkLmVycm9yLFxuXHRcdFx0aW52YWxpZERlcHRoS2V5czogcGFyc2VkLmludmFsaWREZXB0aEtleXMsXG5cdFx0XHRleGlzdHNPbkRpc2s6IHRydWUsXG5cdFx0fTtcblx0fVxuXG5cdC8qKiBcdTRFQ0VcdTc4QzFcdTc2RDhcdTkxQ0RcdThCRkJcdTVFNzZcdTY2RjRcdTY1QjBcdTUxODVcdTVCNThcdTVGRUJcdTcxNjdcdUZGMUJcdTRFMEVcdTUxOTlcdTRFOEJcdTUyQTFcdTUxNzFcdTc1MjhcdTRFMzJcdTg4NENcdTk2MUZcdTUyMTdcdTMwMDIgKi9cblx0cmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRsZXQgcmF3OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHRcdGxldCBpb0Vycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHRcdHRyeSB7XG5cdFx0XHRcdHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0fSBjYXRjaCAoZSkge1xuXHRcdFx0XHRpb0Vycm9yID0gYFx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1RkYxQSR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9YDtcblx0XHRcdH1cblx0XHRcdGlmIChpb0Vycm9yKSB7XG5cdFx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB7XG5cdFx0XHRcdFx0ZGF0YToge30sXG5cdFx0XHRcdFx0bG9hZEVycm9yOiBpb0Vycm9yLFxuXHRcdFx0XHRcdGludmFsaWREZXB0aEtleXM6IFtdLFxuXHRcdFx0XHRcdGV4aXN0c09uRGlzazogZmFsc2UsXG5cdFx0XHRcdH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcocmF3KSk7XG5cdFx0fSk7XG5cdH1cblxuXHRwcml2YXRlIHJlYnVpbGRMb29rdXBDYWNoZSgpOiB2b2lkIHtcblx0XHR0aGlzLmxvb2t1cENhY2hlID0gbmV3IE1hcCgpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uID0gdGhpcy52ZXJzaW9uO1xuXHR9XG5cblx0LyoqIFx1NjU4N1x1NEVGNlx1NTE4NVx1NjgwN1x1OTg5OFx1NzY4NFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1OTZDNlx1NTQwOFx1RkYwOFx1ODg0Q1x1NTE4NSBNYXJrZG93biBcdTVERjJcdTUyNjVcdTc5QkJcdUZGMDlcdUZGMUJmaWxlIFx1NEUwRFx1NUI1OFx1NTcyOFx1NjIxNlx1NjVFMFx1NkNENVx1OEJGQlx1NTNENlx1NjVGNlx1NEUzQVx1N0E3QVx1OTZDNlx1NTQwOFx1MzAwMiAqL1xuXHRub3Jtc0ZvclBhdGgocGF0aDogc3RyaW5nKTogUmVhZG9ubHlTZXQ8c3RyaW5nPiB7XG5cdFx0Y29uc3QgY2FjaGVkID0gdGhpcy5ub3JtQ2FjaGUuZ2V0KHBhdGgpO1xuXHRcdGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG5cdFx0Y29uc3Qgbm9ybXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcblx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRcdGlmIChmaWxlKSB7XG5cdFx0XHRjb25zdCBjYWNoZSA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUgYXMgVEZpbGUpO1xuXHRcdFx0Zm9yIChjb25zdCBoIG9mIGNhY2hlPy5oZWFkaW5ncyA/PyBbXSkge1xuXHRcdFx0XHRub3Jtcy5hZGQobm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpKTtcblx0XHRcdH1cblx0XHR9XG5cdFx0dGhpcy5ub3JtQ2FjaGUuc2V0KHBhdGgsIG5vcm1zKTtcblx0XHRyZXR1cm4gbm9ybXM7XG5cdH1cblxuXHQvKiogXHU3QjE0XHU4QkIwXHU1MTg1XHU1QkI5L1x1N0YxM1x1NUI1OFx1NTNEOFx1NTMxNlx1NTQwRVx1OEMwM1x1NzUyOFx1RkYwQ1x1NEY3Rlx1OEJFNVx1NjU4N1x1NEVGNlx1NzY4NFx1NjgwN1x1OTg5OFx1OTZDNlx1NTQwOFx1NTkzMVx1NjU0OFx1MzAwMiAqL1xuXHRpbnZhbGlkYXRlTm9ybXMocGF0aDogc3RyaW5nKTogdm9pZCB7XG5cdFx0dGhpcy5ub3JtQ2FjaGUuZGVsZXRlKHBhdGgpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uID0gLTE7XG5cdH1cblxuXHRwcml2YXRlIGxvb2t1cEZvclBhdGgocGF0aDogc3RyaW5nKTogRmlsZUxvb2t1cCB8IG51bGwge1xuXHRcdGlmICh0aGlzLmxvb2t1cENhY2hlVmVyc2lvbiAhPT0gdGhpcy52ZXJzaW9uKSB0aGlzLnJlYnVpbGRMb29rdXBDYWNoZSgpO1xuXHRcdGxldCBsb29rdXAgPSB0aGlzLmxvb2t1cENhY2hlLmdldChwYXRoKTtcblx0XHRpZiAobG9va3VwKSByZXR1cm4gbG9va3VwO1xuXHRcdGNvbnN0IGVudHJpZXMgPSB0aGlzLmRhdGFbcGF0aF07XG5cdFx0aWYgKCFlbnRyaWVzKSByZXR1cm4gbnVsbDtcblx0XHRsb29rdXAgPSBidWlsZExvb2t1cChlbnRyaWVzLCB0aGlzLm5vcm1zRm9yUGF0aChwYXRoKSk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZS5zZXQocGF0aCwgbG9va3VwKTtcblx0XHRyZXR1cm4gbG9va3VwO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NkUzMlx1NjdEM1x1NUM0Mlx1NjdFNVx1OEJFMlx1RkYxQVx1NjdEMFx1NjU4N1x1NEVGNlx1NEUyRFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQyB0ZXh0IFx1NzY4NFx1N0IyQyBvY2N1cnJlbmNlIFx1NkIyMVx1NTFGQVx1NzNCMFx1NzY4NFx1NkRGMVx1NUVBNlx1MzAwMlxuXHQgKiBcdTRFMjVcdTY4M0NcdTYzMDkgb2NjdXJyZW5jZSBcdTUzMzlcdTkxNERcdTIwMTRcdTIwMTR2MiBcdTU5NTFcdTdFQTZcdTY2MkZcdTMwMENcdTY1RTBcdTU0MEVcdTdGMDBcdTk1MkVcdTUzRUFcdTYzMDdcdTdCMkMgMSBcdTZCMjFcdTUxRkFcdTczQjBcdTMwMERcdUZGMENcblx0ICogXHU3RUREXHU0RTBEXHU4MEZEXHU1MTVDXHU1RTk1XHU2N0QzXHU4MjcyXHU1NDBDXHU2NTg3XHU2NzJDXHU3Njg0XHU1MTc2XHU0RUQ2XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqL1xuXHRsb29rdXBEZXB0aChwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogRGVwdGggfCBudWxsIHtcblx0XHRjb25zdCBsb29rdXAgPSB0aGlzLmxvb2t1cEZvclBhdGgocGF0aCk7XG5cdFx0aWYgKCFsb29rdXApIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGJ5T2NjdXJyZW5jZSA9IGxvb2t1cC5nZXQobm9ybWFsaXplSGVhZGluZ0tleSh0ZXh0KSk7XG5cdFx0aWYgKCFieU9jY3VycmVuY2UpIHJldHVybiBudWxsO1xuXHRcdHJldHVybiBieU9jY3VycmVuY2UuZ2V0KG9jY3VycmVuY2UpID8/IG51bGw7XG5cdH1cblxuXHQvKipcblx0ICogXHU4QkU1XHU2NTg3XHU0RUY2XHU0RTJEXHU0RTBFIGhlYWRpbmcgXHU2NTg3XHU2NzJDICsgb2NjdXJyZW5jZSBcdTVCRjlcdTVFOTRcdTc2ODQqKlx1NUI5RVx1OTY0NVx1NUI1OFx1NTBBOFx1OTUyRSoqXHUzMDAyXG5cdCAqIFx1NkUwNVx1NTM1NVx1OTFDQ1x1NTNFRlx1ODBGRFx1OEVCQVx1Nzc0MFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1NzY4NFx1OTUyRVx1RkYwOFx1NTk4Mlx1NjI0Qlx1NTE5OSBgYSAgYmBcdUZGMDlcdUZGMENcdTUxOTlcdTUxNjVcdTdGMTZcdThGOTFcdTY1RjZcdTVGQzVcdTk4N0Jcblx0ICogXHU2MjUzXHU1NkRFXHU1NDBDXHU0RTAwXHU0RTJBXHU5NTJFXHUyMDE0XHUyMDE0XHU1NDI2XHU1MjE5XHU2NkY0XHU2NUIwXHU0RjFBXHU2NUIwXHU1ODlFXHU0RTAwXHU0RTJBXHU1RTczXHU4ODRDXHU5NTJFXHU4MDBDXHU2NUU3XHU5NTJFXHU5NzU5XHU5RUQ4XHU1OTMxXHU2NTQ4XHUzMDAyXG5cdCAqIFx1NjI3RVx1NEUwRFx1NTIzMFx1NjVGNlx1OEZENFx1NTZERVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOFx1NjVCMFx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlxuXHQgKi9cblx0Y2Fub25pY2FsS2V5KHBhdGg6IHN0cmluZywgbm9ybWFsaXplZFRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogc3RyaW5nIHtcblx0XHRjb25zdCBlbnRyaWVzID0gdGhpcy5kYXRhW3BhdGhdO1xuXHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVIZWFkaW5nS2V5KG5vcm1hbGl6ZWRUZXh0KTtcblx0XHRpZiAoZW50cmllcykge1xuXHRcdFx0Y29uc3Qgbm9ybXMgPSB0aGlzLm5vcm1zRm9yUGF0aChwYXRoKTtcblx0XHRcdC8vIFx1NjM5Mlx1NUU4Rlx1NTQwRVx1OTA0RFx1NTM4Nlx1RkYxQVx1NTkxQVx1NEUyQVx1OTUyRVx1ODlDNFx1ODMwM1x1NTMxNlx1NTIzMFx1NTQwQ1x1NEUwMFx1NzZFRVx1NjgwN1x1NjVGNlx1N0VEM1x1Njc5Q1x1Nzg2RVx1NUI5QVx1NjAyN1x1RkYwQ1xuXHRcdFx0Ly8gXHU0RTBEXHU0RjlEXHU4RDU2XHU1QkY5XHU4QzYxXHU5NTJFXHU2M0QyXHU1MTY1XHU5ODdBXHU1RThGXHVGRjA4XHU1MUI3XHU3MEVEXHU1MkEwXHU4RjdEXHU4REVGXHU1Rjg0XHU0RTAwXHU4MUY0XHVGRjA5XHUzMDAyXG5cdFx0XHRmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhlbnRyaWVzKS5zb3J0KCkpIHtcblx0XHRcdFx0Y29uc3QgcmVzb2x2ZWQgPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0XHRcdGlmIChyZXNvbHZlZC50ZXh0ID09PSBub3JtICYmIHJlc29sdmVkLm9jY3VycmVuY2UgPT09IG9jY3VycmVuY2UpIHtcblx0XHRcdFx0XHRyZXR1cm4ga2V5O1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiBlbnRyeUtleUZvcihub3JtLCBvY2N1cnJlbmNlKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1NEU4Qlx1NTJBMVx1RkYwOFx1NEUzMlx1ODg0Q1x1RkYwOVx1RkYxQVxuXHQgKiAgMS4gXHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU2NzAwXHU2NUIwXHU1MTg1XHU1QkI5XHU1RTc2XHU4OUUzXHU2NzkwXHVGRjFCXG5cdCAqICAyLiBKU09OIFx1NjM1Rlx1NTc0RiBcdTIxOTIgXHU2MkQyXHU3RUREXHU1MTk5XHU1MTY1XHVGRjA4XHU3RUREXHU0RTBEXHU3NTI4XHU3QTdBXHU2RTA1XHU1MzU1XHU4OTg2XHU3NkQ2XHU1MzlGXHU2NTg3XHU0RUY2XHVGRjA5XHVGRjFCXG5cdCAqICAzLiBcdTVFOTRcdTc1MjggZWRpdHNcdUZGMUJcdTdFRDNcdTY3OUNcdTRFMEVcdTc4QzFcdTc2RDhcdTRFMDBcdTgxRjRcdTY1RjZcdTRFMERcdTUxOTlcdTc2RDhcdUZGMUJcblx0ICogIDQuIFx1NTE5OVx1NzZEOFx1NTQwRVx1NzZGNFx1NjNBNVx1NEVFNVx1NjcwMFx1NjVCMFx1NTE4NVx1NUJCOVx1NjNEMFx1NEVBNFx1NUZFQlx1NzE2N1x1MzAwMlxuXHQgKi9cblx0bXV0YXRlKFxuXHRcdGVkaXRzOiBSZWFkb25seUFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgZGVwdGg6IERlcHRoIHwgbnVsbCB9Pixcblx0KTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRyZXR1cm4gdGhpcy5lbnF1ZXVlSU8oYXN5bmMgKCkgPT4ge1xuXHRcdFx0Y29uc3QgcmV2ID0gKyt0aGlzLnJldmlzaW9uO1xuXHRcdFx0Y29uc3QgcmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHRsZXQgYmFzZTogRGVwdGhEYXRhID0ge307XG5cdFx0XHRpZiAocmF3ICE9PSBudWxsKSB7XG5cdFx0XHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0XHRyZXR1cm4ge1xuXHRcdFx0XHRcdFx0b2s6IGZhbHNlLFxuXHRcdFx0XHRcdFx0Y2hhbmdlZDogZmFsc2UsXG5cdFx0XHRcdFx0XHRlcnJvcjogYHJlYWRpbmctZGVwdGguanNvbiBcdTVERjJcdTYzNUZcdTU3NEZcdUZGMDgke3BhcnNlZC5lcnJvcn1cdUZGMDlcdUZGMENcdTVERjJcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdTRFRTVcdTUxNERcdTg5ODZcdTc2RDZcdTUzOUZcdTU5Q0JcdTUxODVcdTVCQjlcdTMwMDJcdThCRjdcdTUxNDhcdTYyNEJcdTVERTVcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJgLFxuXHRcdFx0XHRcdH07XG5cdFx0XHRcdH1cblx0XHRcdFx0YmFzZSA9IGNsb25lRGVwdGhEYXRhKHBhcnNlZC5kYXRhKTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdGJhc2UgPSBlbXB0eVJlY29yZDxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4oKTtcblx0XHRcdH1cblx0XHRcdGFwcGx5RWRpdHMoYmFzZSwgZWRpdHMpO1xuXHRcdFx0Y29uc3Qgc2VyaWFsaXplZCA9IHNlcmlhbGl6ZURlcHRoRGF0YShiYXNlKTtcblx0XHRcdGlmIChyYXcgIT09IG51bGwgJiYgc2VyaWFsaXplZCA9PT0gcmF3KSB7XG5cdFx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhyYXcpKTtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRhd2FpdCB0aGlzLmFkYXB0ZXIoKS53cml0ZShEQVRBX0ZJTEUsIHNlcmlhbGl6ZWQpO1xuXHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHNlcmlhbGl6ZWQpKTtcblx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiB0cnVlIH07XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2L1x1NjU4N1x1NEVGNlx1NTkzOVx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYxQVx1NTQwQ1x1NkI2NVx1NjZGNFx1NjVCMFx1NkUwNVx1NTM1NVx1NEUyRFx1NzY4NFx1OERFRlx1NUY4NFx1OTUyRVx1MzAwMiAqL1xuXHRyZW5hbWVQYXRoKG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRyZXR1cm4gdGhpcy5lbnF1ZXVlSU8oYXN5bmMgKCkgPT4ge1xuXHRcdFx0Y29uc3QgcmV2ID0gKyt0aGlzLnJldmlzaW9uO1xuXHRcdFx0Y29uc3QgcmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHRpZiAocmF3ID09PSBudWxsKSB7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0Ly8gXHU2MzVGXHU1NzRGXHU2NTg3XHU0RUY2XHU0RTBEXHU3OEIwXHVGRjFBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHU1NDBFXHU2NzYxXHU3NkVFXHU0RUNEXHU1NzI4XHU2NUU3XHU4REVGXHU1Rjg0XHVGRjBDXHU2MjEwXHU0RTNBXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU1M0VGXHU2RTA1XHU3NDA2XHUzMDAyXG5cdFx0XHRcdHJldHVybiB7IG9rOiBmYWxzZSwgY2hhbmdlZDogZmFsc2UsIGVycm9yOiBwYXJzZWQuZXJyb3IgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHJlbWFwcGVkID0gcmVtYXBQYXRoKHBhcnNlZC5kYXRhLCBvbGRQYXRoLCBuZXdQYXRoKTtcblx0XHRcdGlmIChyZW1hcHBlZCA9PT0gcGFyc2VkLmRhdGEpIHtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBzZXJpYWxpemVkID0gc2VyaWFsaXplRGVwdGhEYXRhKHJlbWFwcGVkKTtcblx0XHRcdGF3YWl0IHRoaXMuYWRhcHRlcigpLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplZCk7XG5cdFx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUob2xkUGF0aCk7XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcoc2VyaWFsaXplZCkpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMUFKU09OIFx1OTFDQ1x1NjcwOVx1OEJCMFx1NUY1NVx1RkYwQ1x1NEY0Nlx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFx1RkYwQ1x1NjIxNlx1NjU4N1x1NEVGNlx1NTE4NVx1NjI3RVx1NEUwRFx1NTIzMFx1NUJGOVx1NUU5NFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKiBcdTRGOURcdThENTYgbWV0YWRhdGFDYWNoZVx1RkYxQlx1N0YxM1x1NUI1OFx1NjcyQVx1NUMzMVx1N0VFQVx1NzY4NFx1NjU4N1x1NEVGNlx1NEUwRFx1NTIyNFx1NkI3Qlx1NTIxMVx1MjAxNFx1MjAxNFxuXHQgKiBcdTUzRUFcdTY3MDlcdTc4NkVcdTVCOUFcdTYyNkJcdTRFMERcdTUyMzBcdTY4MDdcdTk4OThcdTYyNERcdTdCOTcgbWlzc2luZy1oZWFkaW5nXHUzMDAyXG5cdCAqL1xuXHRjb2xsZWN0SW52YWxpZEVudHJpZXMoKTogSW52YWxpZEVudHJ5W10ge1xuXHRcdGNvbnN0IG91dDogSW52YWxpZEVudHJ5W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyh0aGlzLmRhdGEpKSB7XG5cdFx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRcdFx0aWYgKCFmaWxlKSB7XG5cdFx0XHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0XHRcdFx0b3V0LnB1c2goeyBwYXRoLCBrZXksIGRlcHRoLCByZWFzb246IFwibWlzc2luZy1maWxlXCIgfSk7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBjYWNoZSA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUgYXMgVEZpbGUpO1xuXHRcdFx0aWYgKCFjYWNoZSkgY29udGludWU7IC8vIFx1N0YxM1x1NUI1OFx1NjcyQVx1NUMzMVx1N0VFQVx1RkYxQVx1NEUwQlx1NkIyMVx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1NTE4RFx1NzcwQlx1MzAwMlxuXHRcdFx0Y29uc3QgaGVhZGluZ3MgPSAoY2FjaGUuaGVhZGluZ3MgPz8gW10pIGFzIEhlYWRpbmdDYWNoZVtdO1xuXHRcdFx0Y29uc3Qgbm9ybXMgPSBuZXcgU2V0KGhlYWRpbmdzLm1hcCgoaCkgPT4gbm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpKSk7XG5cdFx0XHRjb25zdCBtYXhPY2N1cnJlbmNlID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRcdGZvciAoY29uc3QgaCBvZiBoZWFkaW5ncykge1xuXHRcdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpO1xuXHRcdFx0XHRtYXhPY2N1cnJlbmNlLnNldChub3JtLCAobWF4T2NjdXJyZW5jZS5nZXQobm9ybSkgPz8gMCkgKyAxKTtcblx0XHRcdH1cblx0XHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0XHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdFx0XHRjb25zdCBhdmFpbGFibGUgPSBtYXhPY2N1cnJlbmNlLmdldCh0ZXh0KSA/PyAwO1xuXHRcdFx0XHRpZiAoYXZhaWxhYmxlIDwgb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdG91dC5wdXNoKHsgcGF0aCwga2V5LCBkZXB0aCwgcmVhc29uOiBcIm1pc3NpbmctaGVhZGluZ1wiIH0pO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiBvdXQ7XG5cdH1cblxuXHQvKiogXHU0RTAwXHU5NTJFXHU2RTA1XHU3NDA2XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjFBXHU4RDcwIG11dGF0ZSBcdTU0MDhcdTVFNzZcdTZENDFcdTdBMEJcdUZGMENcdTUzRUFcdTUyMjBcdTk2NjRcdTc4NkVcdThCQTRcdTc2ODRcdTU5MzFcdTY1NDhcdTk1MkVcdTMwMDIgKi9cblx0Y2xlYW51cEludmFsaWRFbnRyaWVzKCk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0Y29uc3QgaW52YWxpZCA9IHRoaXMuY29sbGVjdEludmFsaWRFbnRyaWVzKCk7XG5cdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH0pO1xuXHRcdHJldHVybiB0aGlzLm11dGF0ZShcblx0XHRcdGludmFsaWQubWFwKChlbnRyeSkgPT4gKHsgcGF0aDogZW50cnkucGF0aCwga2V5OiBlbnRyeS5rZXksIGRlcHRoOiBudWxsIH0pKSxcblx0XHQpO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBcdThGQzFcdTc5RkJcdUZGMUFcdTYyNkJcdTYzQ0ZcdTUxNjggdmF1bHQgXHU2ODA3XHU5ODk4XHU4ODRDXHU1QzNFXHU3Njg0ICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcdUZGMENcdTc1MUZcdTYyMTBcdTZFMDVcdTUzNTVcdTY3NjFcdTc2RUVcdUZGMUJcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NTkwN1x1NEVGRFx1NTM5Rlx1NjU4N1x1NEVGNlx1MzAwMVx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1MzAwMVx1NjI4QVx1Njc2MVx1NzZFRVx1NTQwOFx1NUU3Nlx1OEZEQiByZWFkaW5nLWRlcHRoLmpzb25cdTMwMDJcbiAqIFx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vIFx1NEUwQlx1RkYwQ1x1NEZERFx1NzU1OVx1NTM5Rlx1OERFRlx1NUY4NFx1N0VEM1x1Njc4NFx1MzAwMlxuICpcbiAqIFx1NTE3M1x1OTUyRVx1NkI2M1x1Nzg2RVx1NjAyN1x1N0VBNlx1Njc1Rlx1RkYwOHJldmlld2VyIFx1NTkwRFx1NzNCMFx1NTQwRVx1NEZFRVx1NTkwRFx1RkYwOVx1RkYxQVxuICogIC0gXHU1OTA3XHU0RUZEXHU0RTBFXHU2NTM5XHU1MTk5XHU1RkM1XHU5ODdCXHU4QkZCXHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHVGRjA4XHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHVGRjA5XHVGRjBDXHU1NDI2XHU1MjE5XHU1OTA3XHU0RUZEXHU0RTBEXHU2NjJGXHU4OEFCXHU2NTM5XHU1MjREXHU3Njg0XHU3NzFGXHU4RUFCXHVGRjFCXG4gKiAgLSByZW1vdmVkS2V5cyBcdTUzRUFcdTU3MjggdmF1bHQubW9kaWZ5IFx1NjIxMFx1NTI5Rlx1NTQwRVx1OEJCMFx1NUY1NVx1RkYwQ1x1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1NzY4NFx1Njc2MVx1NzZFRVx1N0VERFx1NEUwRFx1OEZEQlx1NkUwNVx1NTM1NVx1RkYxQlxuICogIC0gXHU2MjZCXHU2M0NGXHVGRjA4ZHJ5LXJ1blx1RkYwOVx1NEUwRVx1NjI2N1x1ODg0Q1x1NEU0Qlx1OTVGNFx1NjU4N1x1NEVGNlx1NTNFRlx1ODBGRFx1ODhBQlx1N0YxNlx1OEY5MVx1RkYxQVx1NjI2N1x1ODg0Q1x1NjVGNlx1NUJGOVx1NkJDRlx1NEUyQVx1NjU4N1x1NEVGNlx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1RkYwQ1xuICogICAgXHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHU0RTBFIGRyeS1ydW4gXHU1NDdEXHU0RTJEXHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHU4REYzXHU4RkM3XHU1RTc2XHU2MkE1XHU1NDRBXHVGRjFCXG4gKiAgLSBcdTYyNkJcdTYzQ0ZcdTVGQzVcdTk4N0JcdTYzOTJcdTk2NjRcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTgxRUFcdThFQUJcdUZGMENcdTU0MjZcdTUyMTlcdTRFOENcdTZCMjFcdThGQzFcdTc5RkJcdTRGMUFcdTY1MzlcdTUxOTlcdTY1RTdcdTU5MDdcdTRFRkRcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAsIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IFNjYW5NYXRjaCB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5DbGVhbkhlYWRpbmdzLCBzY2FuTWlncmF0aW9uVGFncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmV4cG9ydCB7IHNjYW5NaWdyYXRpb25UYWdzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuaW1wb3J0IHR5cGUgeyBNaWdyYXRpb25UYWdIaXQgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5cbmV4cG9ydCBjb25zdCBCQUNLVVBfUk9PVCA9IFwicmVhZGluZy1kZXB0aC1iYWNrdXBcIjtcblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25Db2xsaXNpb24ge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHQvKiogXHU4QkU1XHU5NTJFXHU2MzA5XHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHU4QkVEXHU0RTQ5XHU0RjFBXHU3RUQxXHU1MjMwXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHUzMDAyICovXG5cdGJhc2U6IHN0cmluZztcblx0b2NjdXJyZW5jZTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvblNjYW4ge1xuXHRoaXRzOiBNaWdyYXRpb25UYWdIaXRbXTtcblx0LyoqIFx1NjcwOVx1NTQ3RFx1NEUyRFx1NjgwN1x1N0I3RVx1NzY4NFx1NjU4N1x1NEVGNlx1NjU3MFx1MzAwMiAqL1xuXHRmaWxlQ291bnQ6IG51bWJlcjtcblx0aW50ZW5zaXZlQ291bnQ6IG51bWJlcjtcblx0c2tpbUNvdW50OiBudW1iZXI7XG5cdG1hdGNoZXM6IFNjYW5NYXRjaFtdO1xuXHQvKiogXHU0RjFBXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHU2NDlFXHU5NTJFXHU3Njg0XHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHVGRjA4eCNOIFx1NTQwQ1x1NjVGNlx1NjYyRiB4IFx1NzY4NFx1N0IyQyBOIFx1NkIyMVx1NEUwRVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1RkYwOVx1MjAxNFx1MjAxNFx1NTQwOFx1NUU3Nlx1NjVGNlx1OERGM1x1OEZDN1x1MzAwMiAqL1xuXHRjb2xsaXNpb25zOiBNaWdyYXRpb25Db2xsaXNpb25bXTtcbn1cblxuLyoqIFx1NjI2Qlx1NjNDRlx1NTE2OCB2YXVsdCBcdTc2ODRcdThGQzFcdTc5RkJcdTUwMTlcdTkwMDlcdTMwMDJcdThCRkJcdTUzRDZcdTU5MzFcdThEMjVcdTc2ODRcdTY1ODdcdTRFRjZcdTk3NTlcdTlFRDhcdThERjNcdThGQzdcdUZGMUJcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTZDMzhcdTRFMERcdTYyNkJcdTYzQ0ZcdTMwMDIgKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzY2FuVmF1bHRGb3JNaWdyYXRpb24oYXBwOiBBcHApOiBQcm9taXNlPE1pZ3JhdGlvblNjYW4+IHtcblx0Y29uc3QgaGl0czogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Y29uc3QgZmlsZXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcblx0Ly8gXHU2MjZCXHU2M0NGXHU5NjM2XHU2QkI1XHU1QzMxXHU3RjEzXHU1QjU4XHU1MTg1XHU1QkI5XHVGRjFBXHU2NDlFXHU5NTJFXHU2OEMwXHU2RDRCXHU0RTBFXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU5MEZEXHU4OTgxXHU3NTI4XHVGRjBDXHU5MDdGXHU1MTREXHU0RThDXHU2QjIxXHU4QkZCXHU1M0Q2XHUzMDAyXG5cdGNvbnN0IGNvbnRlbnRzQnlQYXRoID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBmaWxlIG9mIGFwcC52YXVsdC5nZXRNYXJrZG93bkZpbGVzKCkpIHtcblx0XHRpZiAoZmlsZS5wYXRoID09PSBCQUNLVVBfUk9PVCB8fCBmaWxlLnBhdGguc3RhcnRzV2l0aChgJHtCQUNLVVBfUk9PVH0vYCkpIHtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRsZXQgY29udGVudDogc3RyaW5nO1xuXHRcdHRyeSB7XG5cdFx0XHRjb250ZW50ID0gYXdhaXQgYXBwLnZhdWx0LnJlYWQoZmlsZSk7XG5cdFx0fSBjYXRjaCB7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmlsZUhpdHMgPSBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50LCBmaWxlLnBhdGgpO1xuXHRcdGlmIChmaWxlSGl0cy5sZW5ndGggPiAwKSB7XG5cdFx0XHRoaXRzLnB1c2goLi4uZmlsZUhpdHMpO1xuXHRcdFx0ZmlsZXMuYWRkKGZpbGUucGF0aCk7XG5cdFx0XHRjb250ZW50c0J5UGF0aC5zZXQoZmlsZS5wYXRoLCBjb250ZW50KTtcblx0XHR9XG5cdH1cblx0bGV0IGludGVuc2l2ZUNvdW50ID0gMDtcblx0bGV0IHNraW1Db3VudCA9IDA7XG5cdGNvbnN0IG1hdGNoZXM6IFNjYW5NYXRjaFtdID0gW107XG5cdGZvciAoY29uc3QgaGl0IG9mIGhpdHMpIHtcblx0XHRpZiAoaGl0LmRlcHRoID09PSBcImludGVuc2l2ZVwiKSBpbnRlbnNpdmVDb3VudCsrO1xuXHRcdGVsc2Ugc2tpbUNvdW50Kys7XG5cdFx0bWF0Y2hlcy5wdXNoKHsgcGF0aDogaGl0LnBhdGgsIGtleTogaGl0LmtleSwgZGVwdGg6IGhpdC5kZXB0aCB9KTtcblx0fVxuXHQvLyBcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdUZGMUFcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkUgeCNOIFx1NzY4NCAjTiBcdTY3NjVcdTgxRUFcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdTMwMDFcdTRFMTRcdTY1ODdcdTRFRjZcdTRFMkRcdThGRDhcdTVCNThcdTU3MjhcdTVCNTdcdTk3NjJcdTU0MENcdTU0MERcdTY4MDdcdTk4OThcdTY1RjZcdUZGMENcblx0Ly8gXHU2RDg4XHU2QjY3XHU4OUM0XHU1MjE5XHVGRjA4XHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHU0RjE4XHU1MTQ4XHVGRjA5XHU4QkE5XHU1QjgzXHU2QzM4XHU4RkRDXHU3RUQxXHU1MjMwIHhcdTIwMTRcdTIwMTRcdTUxOTlcdTUxNjVcdTUzNzNcdTk1MTlcdTdFRDFcdUZGMENcdTVGQzVcdTk4N0JcdThERjNcdThGQzdcdTMwMDJcblx0Ly8gXHU1NDdEXHU0RTJEXHU2NzJDXHU4RUFCXHU1QzMxXHU2NjJGXHU5MEEzXHU0RTJBXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHVGRjA4a2V5RnJvbU9jY3VycmVuY2U9ZmFsc2VcdUZGMDlcdTY1RjZcdTY1RTBcdTZCNjdcdTRFNDlcdUZGMENcdTRFMERcdTdCOTdcdTY0OUVcdTk1MkVcdTMwMDJcblx0Y29uc3QgY29sbGlzaW9uczogTWlncmF0aW9uQ29sbGlzaW9uW10gPSBbXTtcblx0Y29uc3Qgc3VmZml4UmUgPSAvXiguKikjKFxcZCspJC87XG5cdGZvciAoY29uc3QgZmlsZVBhdGggb2YgZmlsZXMpIHtcblx0XHRjb25zdCBmaWxlSGl0cyA9IGhpdHMuZmlsdGVyKChoKSA9PiBoLnBhdGggPT09IGZpbGVQYXRoKTtcblx0XHRjb25zdCBjb250ZW50ID0gY29udGVudHNCeVBhdGguZ2V0KGZpbGVQYXRoKTtcblx0XHRpZiAodHlwZW9mIGNvbnRlbnQgIT09IFwic3RyaW5nXCIpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGxpdGVyYWxOb3JtcyA9IG5ldyBTZXQoXG5cdFx0XHRzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50KS5tYXAoKHJvdykgPT4gcm93LmNsZWFuTm9ybWFsaXplZCksXG5cdFx0KTtcblx0XHRmb3IgKGNvbnN0IGhpdCBvZiBmaWxlSGl0cykge1xuXHRcdFx0aWYgKCFoaXQua2V5RnJvbU9jY3VycmVuY2UpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3QgbSA9IHN1ZmZpeFJlLmV4ZWMoaGl0LmtleSk7XG5cdFx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdFx0aWYgKGxpdGVyYWxOb3Jtcy5oYXMoaGl0LmtleSkpIHtcblx0XHRcdFx0Y29sbGlzaW9ucy5wdXNoKHtcblx0XHRcdFx0XHRwYXRoOiBoaXQucGF0aCxcblx0XHRcdFx0XHRrZXk6IGhpdC5rZXksXG5cdFx0XHRcdFx0YmFzZTogbVsxXSxcblx0XHRcdFx0XHRvY2N1cnJlbmNlOiBwYXJzZUludChtWzJdLCAxMCksXG5cdFx0XHRcdH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRyZXR1cm4ge1xuXHRcdGhpdHMsXG5cdFx0ZmlsZUNvdW50OiBmaWxlcy5zaXplLFxuXHRcdGludGVuc2l2ZUNvdW50LFxuXHRcdHNraW1Db3VudCxcblx0XHRtYXRjaGVzLFxuXHRcdGNvbGxpc2lvbnMsXG5cdH07XG59XG5cbmZ1bmN0aW9uIHRpbWVzdGFtcCgpOiBzdHJpbmcge1xuXHRjb25zdCBkID0gbmV3IERhdGUoKTtcblx0Y29uc3QgcGFkID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgXCIwXCIpO1xuXHRyZXR1cm4gKFxuXHRcdGAke2QuZ2V0RnVsbFllYXIoKX0ke3BhZChkLmdldE1vbnRoKCkgKyAxKX0ke3BhZChkLmdldERhdGUoKSl9YCArXG5cdFx0YC0ke3BhZChkLmdldEhvdXJzKCkpfSR7cGFkKGQuZ2V0TWludXRlcygpKX0ke3BhZChkLmdldFNlY29uZHMoKSl9YFxuXHQpO1xufVxuXG5pbnRlcmZhY2UgQWRhcHRlcldpdGhJTyB7XG5cdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0d3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuXHRta2RpcihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkFwcGx5UmVzdWx0IHtcblx0YmFja3VwRGlyOiBzdHJpbmc7XG5cdGJhY2tlZFVwRmlsZXM6IG51bWJlcjtcblx0bW9kaWZpZWRGaWxlczogbnVtYmVyO1xuXHRyZW1vdmVkVGFnczogbnVtYmVyO1xuXHQvKiogXHU2ODA3XHU3QjdFXHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU4ODRDXHVGRjFBYCR7cGF0aH06JHtsaW5lfWBcdUZGMENcdTRGOUJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTdDQkVcdTc4NkVcdThGQzdcdTZFRTRcdTMwMDIgKi9cblx0cmVtb3ZlZEtleXM6IFNldDxzdHJpbmc+O1xuXHQvKiogXHU1MjIwXHU5NjY0XHU2MjEwXHU1MjlGXHU3Njg0XHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHVGRjA4XHU3NTI4XHU0RThFXHU1NDA4XHU1RTc2XHU2RTA1XHU1MzU1XHVGRjFCXHU4ODRDXHU1M0Y3XHU0RTBFXHU5NTJFXHU2MzA5XHU2MjY3XHU4ODRDXHU2NUY2XHU3Njg0XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU4QkExXHU3Qjk3XHVGRjA5XHUzMDAyICovXG5cdGFwcGxpZWRIaXRzOiBNaWdyYXRpb25UYWdIaXRbXTtcblx0LyoqIFx1NjI2N1x1ODg0Q1x1NjVGNlx1NTQwNFx1NjU4N1x1NEVGNlx1NzY4NFx1NjVCMFx1OUM5Q1x1NTE4NVx1NUJCOVx1RkYwOFx1OEZDMVx1NzlGQlx1NTI0RFx1NUZFQlx1NzE2N1x1RkYwQ1x1NzUyOFx1NEU4RVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OEJBMVx1N0I5N1x1RkYxQlx1NEVDNVx1NTQyQlx1NUI5RVx1OTY0NVx1NTNDMlx1NEUwRVx1NTkwNFx1NzQwNlx1NzY4NFx1NjU4N1x1NEVGNlx1RkYwOVx1MzAwMiAqL1xuXHRmcmVzaENvbnRlbnRzOiBNYXA8c3RyaW5nLCBzdHJpbmc+O1xuXHQvKiogXHU2NTM5XHU1MTk5XHU2MjEwXHU1MjlGXHU1NDBFXHU1NDA0XHU2NTg3XHU0RUY2XHU3Njg0XHU2NzAwXHU3RUM4XHU1MTg1XHU1QkI5XHVGRjA4XHU3NTI4XHU0RThFXHU2MzA5XHU2NzAwXHU3RUM4XHU2NTg3XHU2NzJDXHU0RTE2XHU3NTRDXHU4QkExXHU3Qjk3XHU1NDA4XHU1RTc2XHU5NTJFXHVGRjA5XHUzMDAyICovXG5cdGZpbmFsQ29udGVudHM6IE1hcDxzdHJpbmcsIHN0cmluZz47XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTU0MEVcdTY1ODdcdTRFRjZcdTg4QUJcdTY1MzlcdTUyQThcdTVCRkNcdTgxRjRcdThERjNcdThGQzdcdTc2ODRcdTY3NjFcdTc2RUVcdTY1NzBcdTMwMDIgKi9cblx0c3RhbGVTa2lwcGVkOiBudW1iZXI7XG5cdGVycm9yczogc3RyaW5nW107XG59XG5cbi8qKiBcdTkwMTBcdTdFQTdcdTUyMUJcdTVFRkFcdTc2RUVcdTVGNTVcdUZGMUFcdTRFMERcdTRGOURcdThENTYgYWRhcHRlci5ta2RpciBcdTY2MkZcdTU0MjZcdTkwMTJcdTVGNTJcdTc2ODRcdTVCOUVcdTczQjBcdTdFQzZcdTgyODJcdTMwMDIgKi9cbmFzeW5jIGZ1bmN0aW9uIGVuc3VyZURpcihhZGFwdGVyOiBBZGFwdGVyV2l0aElPLCBwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcblx0Y29uc3QgcGFydHMgPSBwYXRoLnNwbGl0KFwiL1wiKS5maWx0ZXIoKHApID0+IHAubGVuZ3RoID4gMCk7XG5cdGxldCBjdXJyZW50ID0gXCJcIjtcblx0Zm9yIChjb25zdCBwYXJ0IG9mIHBhcnRzKSB7XG5cdFx0Y3VycmVudCA9IGN1cnJlbnQubGVuZ3RoID09PSAwID8gcGFydCA6IGAke2N1cnJlbnR9LyR7cGFydH1gO1xuXHRcdGlmICghKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKGN1cnJlbnQpKSkge1xuXHRcdFx0YXdhaXQgYWRhcHRlci5ta2RpcihjdXJyZW50KTtcblx0XHR9XG5cdH1cbn1cblxuLyoqIFx1NEUyNFx1NEUyQVx1NTQ3RFx1NEUyRFx1NjYyRlx1NTQyNlx1NjMwN1x1NTQxMVx1NTQwQ1x1NEUwMFx1Njc2MVx1OEZDMVx1NzlGQlx1Njc2MVx1NzZFRVx1RkYwOFx1ODg0Q1x1NTNGNyArIFx1NkRGMVx1NUVBNiArIFx1OTUyRVx1RkYwOVx1MzAwMiAqL1xuZnVuY3Rpb24gc2FtZUhpdChhOiBNaWdyYXRpb25UYWdIaXQsIGI6IE1pZ3JhdGlvblRhZ0hpdCk6IGJvb2xlYW4ge1xuXHRyZXR1cm4gYS5saW5lID09PSBiLmxpbmUgJiYgYS5kZXB0aCA9PT0gYi5kZXB0aCAmJiBhLmtleSA9PT0gYi5rZXkgJiYgYS5yYXdMaW5lID09PSBiLnJhd0xpbmU7XG59XG5cbi8qKlxuICogXHU2MjY3XHU4ODRDXHU4RkMxXHU3OUZCXHU3Njg0XHU2NTg3XHU0RUY2XHU0RkE3XHU2NENEXHU0RjVDXHVGRjFBXHU1OTA3XHU0RUZEIFx1MjE5MiBcdTkwMTBcdTY1ODdcdTRFRjZcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTg4NENcdTVDM0VcdTMwMDJcbiAqIFx1NkJDRlx1NEUyQVx1NjU4N1x1NEVGNlx1NTNFQVx1OEJGQlx1NEUwMFx1NkIyMVx1RkYxQVx1NTkwN1x1NEVGRFx1NzY4NFx1NUZFQlx1NzE2N1x1NEUwRVx1NjUzOVx1NTE5OVx1NzY4NFx1NUU5NVx1NjcyQ1x1NjYyRlx1NTQwQ1x1NEUwMFx1NEVGRFx1NTE4NVx1NUJCOVx1RkYwQ1xuICogXHU0RTBEXHU1QjU4XHU1NzI4XHUzMDBDXHU1OTA3XHU0RUZEIEEgXHU3MjQ4XHU2NzJDXHUzMDAxXHU1MTk5XHU1MTY1IEIgXHU3MjQ4XHU2NzJDXHUzMDBEXHU3Njg0XHU3QTk3XHU1M0UzXHUzMDAyXG4gKiBcdThGRDRcdTU2REVcdTk1MTlcdThCRUZcdTUyMTdcdTg4NjhcdTgwMENcdTRFMERcdTY2MkZcdTYyOUJcdTUxRkFcdTIwMTRcdTIwMTRcdTkwRThcdTUyMDZcdTY1ODdcdTRFRjZcdTU5MzFcdThEMjVcdTY1RjZcdTUxNzZcdTRGNTlcdTY1ODdcdTRFRjZcdTdFRTdcdTdFRURcdUZGMUJcbiAqIFx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1NzUzMSBtYWluLnRzIFx1NzUyOCBhcHBsaWVkSGl0cyBcdTYyNjdcdTg4NENcdTMwMDJcbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlbW92ZVRhZ3NXaXRoQmFja3VwKFxuXHRhcHA6IEFwcCxcblx0aGl0czogTWlncmF0aW9uVGFnSGl0W10sXG4pOiBQcm9taXNlPE1pZ3JhdGlvbkFwcGx5UmVzdWx0PiB7XG5cdC8vIFNBRkVUWTogXHU0RTBFIGRhdGEtc3RvcmUgXHU3NkY4XHU1NDBDXHVGRjBDYWRhcHRlciBcdTc2ODQgZXhpc3RzL3JlYWQvd3JpdGUvbWtkaXIgXHU2NjJGXG5cdC8vIFx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdUZGMUJta2RpciBcdTc1MjhcdTRFOEVcdTUyMUJcdTVFRkFcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTMwMDJcblx0Y29uc3QgYWRhcHRlciA9IGFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgQWRhcHRlcldpdGhJTztcblx0Y29uc3QgYmFja3VwRGlyID0gYCR7QkFDS1VQX1JPT1R9LyR7dGltZXN0YW1wKCl9YDtcblx0Y29uc3QgcmVzdWx0OiBNaWdyYXRpb25BcHBseVJlc3VsdCA9IHtcblx0XHRiYWNrdXBEaXIsXG5cdFx0YmFja2VkVXBGaWxlczogMCxcblx0XHRtb2RpZmllZEZpbGVzOiAwLFxuXHRcdHJlbW92ZWRUYWdzOiAwLFxuXHRcdHJlbW92ZWRLZXlzOiBuZXcgU2V0PHN0cmluZz4oKSxcblx0XHRhcHBsaWVkSGl0czogW10sXG5cdFx0ZnJlc2hDb250ZW50czogbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKSxcblx0XHRmaW5hbENvbnRlbnRzOiBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpLFxuXHRcdHN0YWxlU2tpcHBlZDogMCxcblx0XHRlcnJvcnM6IFtdLFxuXHR9O1xuXG5cdGNvbnN0IGJ5UGF0aCA9IG5ldyBNYXA8c3RyaW5nLCBNaWdyYXRpb25UYWdIaXRbXT4oKTtcblx0Zm9yIChjb25zdCBoaXQgb2YgaGl0cykge1xuXHRcdGlmICghYnlQYXRoLmhhcyhoaXQucGF0aCkpIGJ5UGF0aC5zZXQoaGl0LnBhdGgsIFtdKTtcblx0XHRieVBhdGguZ2V0KGhpdC5wYXRoKT8ucHVzaChoaXQpO1xuXHR9XG5cblx0Zm9yIChjb25zdCBbcGF0aCwgZmlsZUhpdHNdIG9mIGJ5UGF0aCkge1xuXHRcdGF3YWl0IGFwcGx5VG9GaWxlKGFwcCwgYWRhcHRlciwgYmFja3VwRGlyLCBwYXRoLCBmaWxlSGl0cywgcmVzdWx0KTtcblx0fVxuXHRyZXR1cm4gcmVzdWx0O1xufVxuXG4vKiogXHU1OTA0XHU3NDA2XHU1MzU1XHU0RTJBXHU2NTg3XHU0RUY2XHVGRjFBXHU4QkZCXHU1M0Q2XHU0RTAwXHU2QjIxIFx1MjE5MiBcdTkxQ0RcdTYyNkJcdTY4MjFcdTlBOEMgXHUyMTkyIFx1NTkwN1x1NEVGRCBcdTIxOTIgXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHUzMDAyXHU5NTE5XHU4QkVGXHU1M0VBXHU1MTY1IHJlc3VsdFx1RkYwQ1x1NEUwRFx1NjI5Qlx1NTFGQVx1MzAwMiAqL1xuYXN5bmMgZnVuY3Rpb24gYXBwbHlUb0ZpbGUoXG5cdGFwcDogQXBwLFxuXHRhZGFwdGVyOiBBZGFwdGVyV2l0aElPLFxuXHRiYWNrdXBEaXI6IHN0cmluZyxcblx0cGF0aDogc3RyaW5nLFxuXHRmaWxlSGl0czogTWlncmF0aW9uVGFnSGl0W10sXG5cdHJlc3VsdDogTWlncmF0aW9uQXBwbHlSZXN1bHQsXG4pOiBQcm9taXNlPHZvaWQ+IHtcblx0Y29uc3QgZmlsZSA9IGFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdGlmICghZmlsZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFx1RkYwQ1x1OERGM1x1OEZDN2ApO1xuXHRcdHJldHVybjtcblx0fVxuXG5cdC8vIFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1RkYxQVx1NTkwN1x1NEVGRFx1NEUwRVx1NjUzOVx1NTE5OVx1NTE3MVx1NzUyOFx1NTQwQ1x1NEUwMFx1NEVGRFx1NTE4NVx1NUJCOVx1NUZFQlx1NzE2N1x1MzAwMlxuXHRsZXQgY29udGVudDogc3RyaW5nO1xuXHR0cnkge1xuXHRcdGNvbnRlbnQgPSBhd2FpdCBhcHAudmF1bHQucmVhZChmaWxlIGFzIFRGaWxlKTtcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5XHVGRjBDXHU4REYzXHU4RkM3YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0Ly8gZHJ5LXJ1biBcdTRFNEJcdTU0MEVcdTY1ODdcdTRFRjZcdTUzRUZcdTgwRkRcdTg4QUJcdTdGMTZcdThGOTFcdThGQzdcdUZGMUFcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdUZGMENcdTkwMTBcdTY3NjFcdTZCRDRcdTVCRjlcdTMwMDJcblx0Ly8gXHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHU3RjNBL1x1NTNEOFx1NzY4NFx1Njc2MVx1NzZFRVx1OERGM1x1OEZDN1x1RkYwOFx1NEUwRFx1NTIyMFx1NjgwN1x1N0I3RVx1NEU1Rlx1NEUwRFx1OEZEQlx1NkUwNVx1NTM1NVx1RkYwOVx1RkYxQlxuXHQvLyBcdTRFMDBcdTgxRjRcdTY3NjFcdTc2RUVcdTc2ODRcdTg4NENcdTUzRjdcdTMwMDFcdTk1MkVcdTMwMDFvY2N1cnJlbmNlIFx1NEVFNVx1NjVCMFx1OUM5Q1x1NjI2Qlx1NjNDRlx1NEUzQVx1NTFDNlx1MzAwMlxuXHRjb25zdCBmcmVzaEhpdHMgPSBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50LCBwYXRoKTtcblx0Y29uc3QgdXNhYmxlOiBNaWdyYXRpb25UYWdIaXRbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IHN0YWxlIG9mIGZpbGVIaXRzKSB7XG5cdFx0Y29uc3QgZnJlc2ggPSBmcmVzaEhpdHMuZmluZCgoaCkgPT4gc2FtZUhpdChoLCBzdGFsZSkpO1xuXHRcdGlmIChmcmVzaCkge1xuXHRcdFx0dXNhYmxlLnB1c2goZnJlc2gpO1xuXHRcdH0gZWxzZSB7XG5cdFx0XHRyZXN1bHQuc3RhbGVTa2lwcGVkKys7XG5cdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goXG5cdFx0XHRcdGAke3BhdGh9OiR7c3RhbGUubGluZSArIDF9IFx1NjI2Qlx1NjNDRlx1NTQwRVx1NTE4NVx1NUJCOVx1NURGMlx1NTNEOFx1NTMxNlx1RkYwQ1x1OEJFNVx1Njc2MVx1OERGM1x1OEZDN1x1RkYwOFx1NTNFRlx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1RkYwOWAsXG5cdFx0XHQpO1xuXHRcdH1cblx0fVxuXHRpZiAodXNhYmxlLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRyZXN1bHQuZnJlc2hDb250ZW50cy5zZXQocGF0aCwgY29udGVudCk7XG5cblx0dHJ5IHtcblx0XHQvLyBcdTU5MDdcdTRFRkRcdTRGRERcdTc1NTlcdTUzOUZcdTc2RUVcdTVGNTVcdTdFRDNcdTY3ODRcdUZGMUJcdTVGRUJcdTcxNjdcdTVDMzFcdTY2MkZcdTUzNzNcdTVDMDZcdTg4QUJcdTY1MzlcdTUxOTlcdTc2ODRcdTUxODVcdTVCQjlcdTY3MkNcdThFQUJcdTMwMDJcblx0XHRjb25zdCBiYWNrdXBQYXRoID0gYCR7YmFja3VwRGlyfS8ke3BhdGh9YDtcblx0XHRjb25zdCBwYXJlbnQgPSBiYWNrdXBQYXRoLnNsaWNlKDAsIGJhY2t1cFBhdGgubGFzdEluZGV4T2YoXCIvXCIpKTtcblx0XHRhd2FpdCBlbnN1cmVEaXIoYWRhcHRlciwgcGFyZW50KTtcblx0XHRhd2FpdCBhZGFwdGVyLndyaXRlKGJhY2t1cFBhdGgsIGNvbnRlbnQpO1xuXHRcdHJlc3VsdC5iYWNrZWRVcEZpbGVzKys7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTU5MDdcdTRFRkRcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOVx1RkYwQ1x1OEJFNVx1NjU4N1x1NEVGNlx1OERGM1x1OEZDN1x1NEUwRFx1NjUzOWApO1xuXHRcdHJldHVybjtcblx0fVxuXG5cdHRyeSB7XG5cdFx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRcdGNvbnN0IHBlbmRpbmc6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdFx0Zm9yIChjb25zdCBmcmVzaCBvZiB1c2FibGUpIHtcblx0XHRcdC8vIFx1NjI2Qlx1NjNDRlx1NUM0Mlx1NzY4NCByYXdMaW5lL2xpbmVXaXRob3V0VGFnIFx1NURGMlx1NTNCQiBcXHJcdUZGMUJzcGxpdCBcdTU0MEVcdTc2ODRcdTUzOUZcdTU5Q0JcdTg4NENcdTUzRUZcdTgwRkRcdTVFMjYgXFxyXHVGRjA4Q1JMRiBcdTY1ODdcdTRFRjZcdUZGMDlcdUZGMENcblx0XHRcdC8vIFx1NkJENFx1NUJGOVx1NEUwRVx1NjZGRlx1NjM2Mlx1OTBGRFx1NjMwOVx1NTNCQiBcXHIgXHU1M0UzXHU1Rjg0XHUzMDAxXHU1MTk5XHU1NkRFXHU2NUY2XHU2MjhBXHU1MzlGXHU4ODRDXHU3Njg0IFxcciBcdTg4NjVcdTU2REVcdTUzQkJcdUZGMENcdTRFMERcdTk4N0FcdTRGQkZcdTY1MzlcdTUzRDhcdTY1ODdcdTRFRjZcdTYzNjJcdTg4NENcdTk4Q0VcdTY4M0NcdTMwMDJcblx0XHRcdGNvbnN0IG9yaWdpbmFsTGluZSA9IGxpbmVzW2ZyZXNoLmxpbmVdO1xuXHRcdFx0Y29uc3QgdHJhaWxpbmdDciA9IG9yaWdpbmFsTGluZS5lbmRzV2l0aChcIlxcclwiKSA/IFwiXFxyXCIgOiBcIlwiO1xuXHRcdFx0aWYgKG9yaWdpbmFsTGluZS5yZXBsYWNlKC9cXHIrJC8sIFwiXCIpICE9PSBmcmVzaC5yYXdMaW5lKSB7XG5cdFx0XHRcdC8vIFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1NzY4NFx1NTE4NVx1NUJCOVx1NEUwRFx1NUU5NFx1NTE4RFx1NTNEOFx1NTMxNlx1RkYxQlx1OTYzMlx1NUZBMVx1NjAyN1x1NEZERFx1NzU1OVx1NjgyMVx1OUE4Q1x1RkYwQ1x1NTkzMVx1OEQyNVx1NTNFQVx1NUY3MVx1NTRDRFx1OEJFNVx1ODg0Q1x1MzAwMlxuXHRcdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH06JHtmcmVzaC5saW5lICsgMX0gXHU4ODRDXHU1MTg1XHU1QkI5XHU1RjAyXHU1RTM4XHVGRjBDXHU4QkU1XHU2ODA3XHU3QjdFXHU2NzJBXHU1MjIwXHU5NjY0YCk7XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0bGluZXNbZnJlc2gubGluZV0gPSBmcmVzaC5saW5lV2l0aG91dFRhZyArIHRyYWlsaW5nQ3I7XG5cdFx0XHRwZW5kaW5nLnB1c2goZnJlc2gpO1xuXHRcdH1cblx0XHRpZiAocGVuZGluZy5sZW5ndGggPT09IDApIHJldHVybjtcblx0XHRjb25zdCBmaW5hbENvbnRlbnQgPSBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHRcdGF3YWl0IGFwcC52YXVsdC5tb2RpZnkoZmlsZSBhcyBURmlsZSwgZmluYWxDb250ZW50KTtcblx0XHRyZXN1bHQubW9kaWZpZWRGaWxlcysrO1xuXHRcdC8vIFx1NTNFQVx1NjcwOSBtb2RpZnkgXHU2MjEwXHU1MjlGXHU1NDBFXHU2MjREXHU4QkIwXHU4RDI2XHUyMDE0XHUyMDE0XHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHU3Njg0XHU2NzYxXHU3NkVFXHU3RUREXHU0RTBEXHU4RkRCXHU1MTY1XHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHUzMDAyXG5cdFx0Zm9yIChjb25zdCBmcmVzaCBvZiBwZW5kaW5nKSB7XG5cdFx0XHRyZXN1bHQucmVtb3ZlZFRhZ3MrKztcblx0XHRcdHJlc3VsdC5yZW1vdmVkS2V5cy5hZGQoYCR7cGF0aH06JHtmcmVzaC5saW5lfWApO1xuXHRcdFx0cmVzdWx0LmFwcGxpZWRIaXRzLnB1c2goZnJlc2gpO1xuXHRcdH1cblx0XHRyZXN1bHQuZmluYWxDb250ZW50cy5zZXQocGF0aCwgZmluYWxDb250ZW50KTtcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5YCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1NTkyN1x1N0VCMlx1RkYwOE91dGxpbmVcdUZGMDlcdTk3NjJcdTY3N0ZcdTRFMEFcdTgyNzJcdUZGMUFcdTk3NUVcdTVCOThcdTY1QjkgRE9NIFx1OTZDNlx1NjIxMFx1RkYwQ1x1NUMzRFx1NTI5Qlx1ODAwQ1x1NEUzQVx1MzAwMlxuICogXHU3RUQzXHU2Nzg0XHU1MDQ3XHU4QkJFXHVGRjFBLm91dGxpbmUvdHJlZS1pdGVtLWlubmVyIFx1NjI3Rlx1OEY3RFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1MzAwMVx1OTg3QVx1NUU4Rlx1NEUwRVx1NjU4N1x1NEVGNlx1NEUwMFx1ODFGNFx1MzAwMlxuICogXHU0RUZCXHU0RjU1XHU0RTAwXHU3M0FGXHU1QkY5XHU0RTBEXHU0RTBBXHU1QzMxXHU4REYzXHU4RkM3XHU4QkU1XHU5NzYyXHU2NzdGXHUyMDE0XHUyMDE0XHU0RTBEXHU1Rjk3XHU2MkE1XHU5NTE5XHU1MjM3XHU1QzRGXHVGRjBDXHU1MjlGXHU4MEZEXHU5NjREXHU3RUE3XHU0RTNBXHU0RTBEXHU0RTBBXHU4MjcyXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoU3RvcmUgfSBmcm9tIFwiLi9kYXRhLXN0b3JlXCI7XG5pbXBvcnQgeyBub3JtYWxpemVIZWFkaW5nS2V5IH0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgY2xhc3MgT3V0bGluZUNvbG9yZXIge1xuXHRwcml2YXRlIHJlYWRvbmx5IG9ic2VydmVycyA9IG5ldyBNYXA8SFRNTEVsZW1lbnQsIE11dGF0aW9uT2JzZXJ2ZXI+KCk7XG5cdHByaXZhdGUgYXBwOiBBcHAgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSBzdG9yZTogRGVwdGhTdG9yZSB8IG51bGwgPSBudWxsO1xuXG5cdGF0dGFjaChhcHA6IEFwcCwgc3RvcmU6IERlcHRoU3RvcmUpOiB2b2lkIHtcblx0XHR0aGlzLmFwcCA9IGFwcDtcblx0XHR0aGlzLnN0b3JlID0gc3RvcmU7XG5cdFx0dGhpcy5zY2FuUGFuZWxzKCk7XG5cdH1cblxuXHRkZXRhY2goKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBvYnNlcnZlciBvZiB0aGlzLm9ic2VydmVycy52YWx1ZXMoKSkgb2JzZXJ2ZXIuZGlzY29ubmVjdCgpO1xuXHRcdHRoaXMub2JzZXJ2ZXJzLmNsZWFyKCk7XG5cdFx0dGhpcy5hcHAgPSBudWxsO1xuXHRcdHRoaXMuc3RvcmUgPSBudWxsO1xuXHR9XG5cblx0LyoqIFx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1NjI0MFx1NjcwOSBvdXRsaW5lIFx1OTc2Mlx1Njc3Rlx1RkYwOFx1NTIwN1x1NjM2Mlx1NjU4N1x1NEVGNi9cdTVFMDNcdTVDNDBcdTUzRDhcdTUzMTYvXHU2NTcwXHU2MzZFXHU1M0Q4XHU1MzE2XHU2NUY2XHU4QzAzXHU3NTI4XHVGRjA5XHUzMDAyICovXG5cdHNjYW5QYW5lbHMoKTogdm9pZCB7XG5cdFx0Y29uc3QgYXBwID0gdGhpcy5hcHA7XG5cdFx0aWYgKCFhcHApIHJldHVybjtcblx0XHRmb3IgKGNvbnN0IGxlYWYgb2YgYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoXCJvdXRsaW5lXCIpKSB7XG5cdFx0XHRjb25zdCBjb250YWluZXIgPSBsZWFmLnZpZXc/LmNvbnRhaW5lckVsO1xuXHRcdFx0aWYgKCFjb250YWluZXIpIGNvbnRpbnVlO1xuXHRcdFx0dGhpcy5lbnN1cmVPYnNlcnZlcihjb250YWluZXIpO1xuXHRcdFx0dGhpcy5jb2xvclBhbmVsKGNvbnRhaW5lcik7XG5cdFx0fVxuXHRcdHRoaXMuc3dlZXBEZXRhY2hlZCgpO1xuXHR9XG5cblx0cHJpdmF0ZSBlbnN1cmVPYnNlcnZlcihjb250YWluZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG5cdFx0aWYgKHRoaXMub2JzZXJ2ZXJzLmhhcyhjb250YWluZXIpKSByZXR1cm47XG5cdFx0bGV0IHNjaGVkdWxlZCA9IGZhbHNlO1xuXHRcdGNvbnN0IG9ic2VydmVyID0gbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKCkgPT4ge1xuXHRcdFx0Ly8gXHU1NDA4XHU1RTc2XHU0RTAwXHU4RjZFIERPTSBcdTYyOTZcdTUyQThcdTRFM0FcdTRFMDBcdTZCMjFcdTkxQ0RcdTYyNkJcdTMwMDJcblx0XHRcdGlmIChzY2hlZHVsZWQpIHJldHVybjtcblx0XHRcdHNjaGVkdWxlZCA9IHRydWU7XG5cdFx0XHRzZXRUaW1lb3V0KCgpID0+IHtcblx0XHRcdFx0c2NoZWR1bGVkID0gZmFsc2U7XG5cdFx0XHRcdGlmIChjb250YWluZXIuaXNDb25uZWN0ZWQgIT09IGZhbHNlKSB0aGlzLmNvbG9yUGFuZWwoY29udGFpbmVyKTtcblx0XHRcdH0sIDE1MCk7XG5cdFx0fSk7XG5cdFx0b2JzZXJ2ZXIub2JzZXJ2ZShjb250YWluZXIsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlLCBjaGFyYWN0ZXJEYXRhOiB0cnVlIH0pO1xuXHRcdHRoaXMub2JzZXJ2ZXJzLnNldChjb250YWluZXIsIG9ic2VydmVyKTtcblx0fVxuXG5cdHByaXZhdGUgc3dlZXBEZXRhY2hlZCgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IFtjb250YWluZXIsIG9ic2VydmVyXSBvZiB0aGlzLm9ic2VydmVycykge1xuXHRcdFx0aWYgKGNvbnRhaW5lci5pc0Nvbm5lY3RlZCA9PT0gZmFsc2UpIHtcblx0XHRcdFx0b2JzZXJ2ZXIuZGlzY29ubmVjdCgpO1xuXHRcdFx0XHR0aGlzLm9ic2VydmVycy5kZWxldGUoY29udGFpbmVyKTtcblx0XHRcdH1cblx0XHR9XG5cdH1cblxuXHQvKiogXHU3RUQ5XHU1MzU1XHU0RTJBIG91dGxpbmUgXHU5NzYyXHU2NzdGXHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBBXHU4MjcyXHUzMDAyXHU2MjQwXHU2NzA5IERPTSBcdTY3RTVcdThCRTJcdTkwRkRcdTUwNUFcdTRFODZcdTdFRDNcdTY3ODRcdTk2MzJcdTVGQTFcdTMwMDIgKi9cblx0cHJpdmF0ZSBjb2xvclBhbmVsKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcblx0XHRjb25zdCBhcHAgPSB0aGlzLmFwcDtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMuc3RvcmU7XG5cdFx0aWYgKCFhcHAgfHwgIXN0b3JlKSByZXR1cm47XG5cdFx0Y29uc3QgcGF0aCA9IGFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlRmlsZSgpPy5wYXRoO1xuXG5cdFx0Y29uc3QgaXRlbXMgPSBjb250YWluZXIucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oXCIudHJlZS1pdGVtLWlubmVyXCIpO1xuXHRcdGlmIChpdGVtcy5sZW5ndGggPT09IDApIHJldHVybjtcblx0XHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdGZvciAoY29uc3QgaW5uZXIgb2YgaXRlbXMpIHtcblx0XHRcdC8vIFx1NEUwQVx1ODI3Mlx1NzZFRVx1NjgwN1x1OTAwOSBpbm5lciBcdTc2ODRcdTY3MDBcdThGRDFcdTUzRUZcdTc3NDBcdTgyNzJcdTc5NTZcdTUxNDhcdUZGMDh0cmVlLWl0ZW0tc2VsZiBcdTRGMThcdTUxNDhcdUZGMDlcdTMwMDJcblx0XHRcdC8vIFx1NEUwRFx1OTAwOSAudHJlZS1pdGVtXHUyMDE0XHUyMDE0XHU1QjgzXHU2NjJGXHU1RDRDXHU1OTU3XHU1QkI5XHU1NjY4XHVGRjBDXHU2N0QzXHU4MjcyXHU0RjFBXHU2Q0UyXHU1M0NBXHU1QjUwXHU5ODc5XHVGRjFCXG5cdFx0XHQvLyBcdTRFNUZcdTRFMERcdTdFRDkgaW5uZXIgXHU3NkY0XHU2M0E1XHU1MkEwXHU3QzdCXHUyMDE0XHUyMDE0Q1NTIFx1NTNFQVx1NUI5QVx1NEU0OVx1NEU4Nlx1Nzk1Nlx1NTE0OFx1NEUyNFx1Njc2MVx1OERFRlx1NUY4NFx1MzAwMlxuXHRcdFx0Y29uc3QgaG9zdCA9IGlubmVyLmNsb3Nlc3Q8SFRNTEVsZW1lbnQ+KFwiLnRyZWUtaXRlbS1zZWxmXCIpO1xuXHRcdFx0aWYgKCFob3N0KSBjb250aW51ZTtcblx0XHRcdC8vIFx1NjVFMFx1Njc2MVx1NEVGNlx1NTE0OFx1NkUwNVx1OTY2NFx1NjVFN1x1N0M3Qlx1RkYxQVx1NkUwNVx1NTM1NVx1NTIyMFx1OTY2NC9cdTYzNUZcdTU3NEYvXHU1MjA3XHU2MzYyXHU2NTg3XHU0RUY2XHU1NDBFXHVGRjBDXHU2NUU5XHU5MDAwXHU0RjFBXHU3NTU5XHU0RTBCXHU2QjhCXHU3NTU5XHU5ODlDXHU4MjcyXHUzMDAyXG5cdFx0XHRob3N0LmNsYXNzTGlzdC5yZW1vdmUoXCJyZC1pbnRlbnNpdmVcIiwgXCJyZC1za2ltXCIpO1xuXHRcdFx0aWYgKCFwYXRoIHx8ICFzdG9yZS5kYXRhW3BhdGhdKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IHRleHQgPSBpbm5lci50ZXh0Q29udGVudCA/PyBcIlwiO1xuXHRcdFx0Y29uc3Qgbm9ybWFsaXplZCA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkodGV4dCk7XG5cdFx0XHRpZiAobm9ybWFsaXplZC5sZW5ndGggPT09IDApIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3Qgb2NjdXJyZW5jZSA9IChjb3VudHMuZ2V0KG5vcm1hbGl6ZWQpID8/IDApICsgMTtcblx0XHRcdGNvdW50cy5zZXQobm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0XHRjb25zdCBkZXB0aCA9IHN0b3JlLmxvb2t1cERlcHRoKHBhdGgsIG5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdFx0aWYgKGRlcHRoID09PSBcImludGVuc2l2ZVwiKSBob3N0LmNsYXNzTGlzdC5hZGQoXCJyZC1pbnRlbnNpdmVcIik7XG5cdFx0XHRlbHNlIGlmIChkZXB0aCA9PT0gXCJza2ltXCIpIGhvc3QuY2xhc3NMaXN0LmFkZChcInJkLXNraW1cIik7XG5cdFx0fVxuXHR9XG59XG4iLCAiLyoqXG4gKiBcdThCQkVcdTdGNkVcdUZGMUFcdTdDQkVcdThCRkIvXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1L1x1NkRGMVx1NEUzQlx1OTg5OFx1NTIwNlx1NTIyQlx1RkYwOVx1RkYwQ1x1NEVFNSBDU1MgXHU1M0Q4XHU5MUNGXHU2Q0U4XHU1MTY1IGJvZHlcdUZGMENcbiAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1MzAwMVx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1MzAwMVx1NTkyN1x1N0VCMlx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NTE3MVx1NzUyOFx1NTQwQ1x1NEUwMFx1N0VDNFx1NTNEOFx1OTFDRlx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHsgUGx1Z2luU2V0dGluZ1RhYiwgU2V0dGluZyB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aFN0b3JlIH0gZnJvbSBcIi4vZGF0YS1zdG9yZVwiO1xuXG4vKiogXHU4QkJFXHU3RjZFXHU5ODc1XHU0RjlEXHU4RDU2XHU3Njg0XHU2M0QyXHU0RUY2XHU1OTUxXHU3RUE2XHVGRjFBbWFpbi50cyBcdTc2ODRcdTYzRDJcdTRFRjZcdTdDN0JcdTVCOUVcdTczQjBcdTVCODNcdUZGMDhcdTkwN0ZcdTUxNERcdTVGQUFcdTczQUZcdTVCRkNcdTUxNjVcdUZGMDlcdTMwMDIgKi9cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0RlcHRoSG9zdCB7XG5cdHNldHRpbmdzOiBSZWFkaW5nRGVwdGhTZXR0aW5ncztcblx0cmVhZG9ubHkgc3RvcmU6IERlcHRoU3RvcmU7XG5cdHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+O1xuXHRub3RpZnkobWVzc2FnZTogc3RyaW5nKTogdm9pZDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZWFkaW5nRGVwdGhTZXR0aW5ncyB7XG5cdGludGVuc2l2ZUxpZ2h0OiBzdHJpbmc7XG5cdGludGVuc2l2ZURhcms6IHN0cmluZztcblx0c2tpbUxpZ2h0OiBzdHJpbmc7XG5cdHNraW1EYXJrOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NFVFRJTkdTOiBSZWFkaW5nRGVwdGhTZXR0aW5ncyA9IHtcblx0aW50ZW5zaXZlTGlnaHQ6IFwiI2M5MmEyYVwiLFxuXHRpbnRlbnNpdmVEYXJrOiBcIiNmZjg3ODdcIixcblx0c2tpbUxpZ2h0OiBcInZhcigtLXRleHQtZmFpbnQpXCIsXG5cdHNraW1EYXJrOiBcInZhcigtLXRleHQtZmFpbnQpXCIsXG59O1xuXG4vKipcbiAqIFx1NEZERFx1NUI4OFx1NzY4NFx1OTg5Q1x1ODI3Mlx1NTAzQ1x1NjgyMVx1OUE4Q1x1RkYxQWhleFx1MzAwMXJnYigpL2hzbCgpXHUzMDAxdmFyKC0teClcdTMwMDFcdTk4OUNcdTgyNzJcdTUxNzNcdTk1MkVcdTVCNTdcdTMwMDJcbiAqIFx1NjJEMlx1N0VERFx1NUYxNVx1NTNGNy9cdTUyMDZcdTUzRjcvXHU1QzE2XHU2MkVDXHU1M0Y3L1x1ODJCMVx1NjJFQ1x1NTNGNy9cdTUzQ0RcdTY1OUNcdTY3NjBcdTRFMEVcdTZDRThcdTkxQ0FcdTdCMjZcdUZGMENcdTk2MzJcdTZCNjIgQ1NTIFx1NkNFOFx1NTE2NVx1OTAwM1x1NTFGQVx1NTNEOFx1OTFDRlx1NTAzQ1x1NEUwQVx1NEUwQlx1NjU4N1x1MjAxNFx1MjAxNFxuICogYC8qYCBcdTRGMUFcdTYyOEFcdTZDRThcdTUxNjVcdTY4MzdcdTVGMEZcdTU0MEVcdTk3NjJcdTc2ODRcdTU4RjBcdTY2MEVcdTU0MUVcdThGREJcdTZDRThcdTkxQ0FcdUZGMENgbm90LWEtY29sb3JgIFx1OEZEOVx1N0M3Qlx1NTc4M1x1NTczRVx1NTAzQ1x1NEU1Rlx1NEYxQVx1OEZEQlx1NjU4N1x1NEVGNlx1RkYwQ1xuICogXHU0RTI0XHU4MDA1XHU5MEZEXHU2MkU2XHU0RTBCXHUzMDAyXHU5NzVFXHU1QjU3XHU3QjI2XHU0RTMyXHU4RjkzXHU1MTY1XHVGRjA4XHU2MzVGXHU1NzRGXHU3Njg0IGRhdGEuanNvblx1RkYwOVx1NzZGNFx1NjNBNVx1NjJEMlx1N0VERFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZTogdW5rbm93bik6IGJvb2xlYW4ge1xuXHRpZiAodHlwZW9mIHZhbHVlICE9PSBcInN0cmluZ1wiKSByZXR1cm4gZmFsc2U7XG5cdGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG5cdGlmICh2Lmxlbmd0aCA9PT0gMCB8fCB2Lmxlbmd0aCA+IDY0KSByZXR1cm4gZmFsc2U7XG5cdGlmICgvW1wiJzs8Pnt9XFxcXF0vLnRlc3QodikpIHJldHVybiBmYWxzZTtcblx0aWYgKC9cXC9cXCp8XFwqXFwvLy50ZXN0KHYpKSByZXR1cm4gZmFsc2U7XG5cdC8vIFx1NTQwOFx1NkNENVx1NUY2Mlx1NjAwMVx1NzY3RFx1NTQwRFx1NTM1NVx1RkYxQSNoZXhcdTMwMDFyZ2IoKS9oc2woKSBcdTdCNDlcdTUxRkRcdTY1NzBcdUZGMDhcdTYyRUNcdTUzRjdcdTkxNERcdTVFNzNcdUZGMDlcdTMwMDF2YXIoKVx1MzAwMVx1NURGMlx1NzdFNVx1OTg5Q1x1ODI3Mlx1NTE3M1x1OTUyRVx1NUI1N1x1MzAwMlxuXHRpZiAoL14jWzAtOWEtZkEtRl17Myw4fSQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuXHRpZiAoL14ocmdifHJnYmF8aHNsfGhzbGF8aHdifGxhYnxsY2h8b2tsYWJ8b2tsY2h8Y29sb3IpXFwoW1xcZFxccy4sJSgpYS16QS1aLV0rXFwpJC9pLnRlc3QodikpIHtcblx0XHRyZXR1cm4gYmFsYW5jZWRQYXJlbnModik7XG5cdH1cblx0aWYgKC9edmFyXFwoLS1bXFx3LV0rKFxccyosXFxzKlteKV0rKT9cXCkkLy50ZXN0KHYpKSByZXR1cm4gdHJ1ZTtcblx0aWYgKENTU19DT0xPUl9LRVlXT1JEUy5oYXModi50b0xvd2VyQ2FzZSgpKSkgcmV0dXJuIHRydWU7XG5cdHJldHVybiBmYWxzZTtcbn1cblxuLyoqIFx1NjJFQ1x1NTNGN1x1OTE0RFx1NUU3M1x1NjhDMFx1NjdFNVx1RkYxQXJnYigoMSkgXHU4RkQ5XHU3QzdCXHU0RTBEXHU1RTczXHU4ODYxXHU1MDNDXHU1MzczXHU0RjdGXHU1QjU3XHU3QjI2XHU1NDA4XHU2Q0Q1XHU0RTVGXHU2MkQyXHU3RUREXHUzMDAyICovXG5mdW5jdGlvbiBiYWxhbmNlZFBhcmVucyh2OiBzdHJpbmcpOiBib29sZWFuIHtcblx0bGV0IGRlcHRoID0gMDtcblx0Zm9yIChjb25zdCBjaCBvZiB2KSB7XG5cdFx0aWYgKGNoID09PSBcIihcIikgZGVwdGgrKztcblx0XHRlbHNlIGlmIChjaCA9PT0gXCIpXCIpIHtcblx0XHRcdGRlcHRoLS07XG5cdFx0XHRpZiAoZGVwdGggPCAwKSByZXR1cm4gZmFsc2U7XG5cdFx0fVxuXHR9XG5cdHJldHVybiBkZXB0aCA9PT0gMDtcbn1cblxuLyoqIENTUyBcdTU0N0RcdTU0MERcdTk4OUNcdTgyNzJcdTUxNzNcdTk1MkVcdTVCNTdcdUZGMDhcdTVFMzhcdTg5QzFcdTk2QzZcdUZGMUJcdTVCOENcdTY1NzRcdTUyMTdcdTg4NjhcdTU5MkFcdTk1N0ZcdUZGMENcdTY3MkFcdTg5ODZcdTc2RDZcdTc2ODRcdTUxNzNcdTk1MkVcdTVCNTdcdTRGMUFcdTU2REVcdTkwMDBcdTlFRDhcdThCQTRcdTgyNzJcdUZGMDlcdTMwMDIgKi9cbmNvbnN0IENTU19DT0xPUl9LRVlXT1JEUyA9IG5ldyBTZXQoW1xuXHRcInJlZFwiLCBcIm9yYW5nZVwiLCBcInllbGxvd1wiLCBcImdyZWVuXCIsIFwiYmx1ZVwiLCBcInB1cnBsZVwiLCBcInBpbmtcIiwgXCJicm93blwiLCBcImJsYWNrXCIsIFwid2hpdGVcIixcblx0XCJncmF5XCIsIFwiZ3JleVwiLCBcImN5YW5cIiwgXCJtYWdlbnRhXCIsIFwibGltZVwiLCBcIm9saXZlXCIsIFwibmF2eVwiLCBcInRlYWxcIiwgXCJtYXJvb25cIiwgXCJzaWx2ZXJcIixcblx0XCJnb2xkXCIsIFwiY29yYWxcIiwgXCJzYWxtb25cIiwgXCJ0b21hdG9cIiwgXCJvcmNoaWRcIiwgXCJ2aW9sZXRcIiwgXCJpbmRpZ29cIiwgXCJjcmltc29uXCIsIFwiYXp1cmVcIixcblx0XCJiZWlnZVwiLCBcIml2b3J5XCIsIFwia2hha2lcIiwgXCJsYXZlbmRlclwiLCBcInBsdW1cIiwgXCJ0YW5cIiwgXCJ0cmFuc3BhcmVudFwiLCBcInJlYmVjY2FwdXJwbGVcIixcblx0XCJkYXJrcmVkXCIsIFwiZGFya2dyZWVuXCIsIFwiZGFya2JsdWVcIiwgXCJkYXJrb3JhbmdlXCIsIFwiZGFya3Zpb2xldFwiLCBcImRhcmtjeWFuXCIsIFwiZGFya2dyYXlcIixcblx0XCJsaWdodGdyYXlcIiwgXCJsaWdodGdyZXlcIiwgXCJsaWdodHBpbmtcIiwgXCJob3RwaW5rXCIsIFwiZGVlcHBpbmtcIiwgXCJza3libHVlXCIsIFwic3RlZWxibHVlXCIsXG5cdFwicm95YWxibHVlXCIsIFwic2VhZ3JlZW5cIiwgXCJmb3Jlc3RncmVlblwiLCBcImZpcmVicmlja1wiLFxuXSk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdC8qKiBcdThCQkVcdTdGNkVcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTZFMzJcdTY3RDNcdTUzRDhcdTkxQ0ZcdUZGMDhcdTRFMERcdTkxQ0RcdTYzMDIgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdUZGMDlcdTMwMDIgKi9cblx0cmVmcmVzaCgpOiB2b2lkO1xuXHQvKiogXHU1Mzc4XHU4RjdEXHU2NUY2XHU3OUZCXHU5NjY0IDxzdHlsZT4gXHU1MTQzXHU3RDIwXHUzMDAyICovXG5cdGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuLyoqXG4gKiBcdTZDRThcdTUxNjUgYm9keSBcdTRGNUNcdTc1MjhcdTU3REZcdTc2ODQgQ1NTIFx1NTNEOFx1OTFDRlx1NUU3Nlx1OEZENFx1NTZERVx1NjNBN1x1NTIzNlx1NTNFNVx1NjdDNFx1MzAwMlxuICogXHU4QkJFXHU3RjZFXHU5NzVFXHU2Q0Q1XHU1MDNDXHU2NUY2XHU4QkU1XHU5ODc5XHU1NkRFXHU5MDAwXHU5RUQ4XHU4QkE0XHU4MjcyXHVGRjBDXHU0RTBEXHU4QkE5XHU5NTE5XHU4QkVGXHU3Njg0IENTUyBcdThGREJcdTUxNjVcdTY1ODdcdTY4NjNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb2xvclZhcmlhYmxlcyhcblx0Z2V0U2V0dGluZ3M6ICgpID0+IFJlYWRpbmdEZXB0aFNldHRpbmdzLFxuKTogQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdGNvbnN0IHN0eWxlRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3R5bGVcIik7XG5cdHN0eWxlRWwuaWQgPSBcInJlYWRpbmctZGVwdGgtY29sb3JzXCI7XG5cdGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGVFbCk7XG5cblx0Y29uc3QgcmVuZGVyID0gKCk6IHZvaWQgPT4ge1xuXHRcdGNvbnN0IHMgPSBnZXRTZXR0aW5ncygpO1xuXHRcdGNvbnN0IHBpY2sgPSAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IHN0cmluZyk6IHN0cmluZyA9PlxuXHRcdFx0aXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgPyB2YWx1ZS50cmltKCkgOiBmYWxsYmFjaztcblx0XHRzdHlsZUVsLnRleHRDb250ZW50ID0gW1xuXHRcdFx0YGJvZHkudGhlbWUtbGlnaHQgeyAtLXJkLWludGVuc2l2ZTogJHtwaWNrKHMuaW50ZW5zaXZlTGlnaHQsIERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltTGlnaHQsIERFRkFVTFRfU0VUVElOR1Muc2tpbUxpZ2h0KX07IH1gLFxuXHRcdFx0YGJvZHkudGhlbWUtZGFyayB7IC0tcmQtaW50ZW5zaXZlOiAke3BpY2socy5pbnRlbnNpdmVEYXJrLCBERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZURhcmspfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltRGFyaywgREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyayl9OyB9YCxcblx0XHRdLmpvaW4oXCJcXG5cIik7XG5cdH07XG5cdHJlbmRlcigpO1xuXG5cdHJldHVybiB7XG5cdFx0cmVmcmVzaDogcmVuZGVyLFxuXHRcdGRpc3Bvc2U6ICgpID0+IHtcblx0XHRcdHN0eWxlRWwucmVtb3ZlKCk7XG5cdFx0fSxcblx0fTtcbn1cblxuZXhwb3J0IGNsYXNzIFJlYWRpbmdEZXB0aFNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcblx0cHJpdmF0ZSBpbnZhbGlkTGlzdEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIGRhdGFTdGF0dXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSB1bnN1YnNjcmliZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cblx0Y29uc3RydWN0b3IoXG5cdFx0YXBwOiBBcHAsXG5cdFx0cHJpdmF0ZSByZWFkb25seSBwbHVnaW46IFJlYWRpbmdEZXB0aEhvc3QsXG5cdCkge1xuXHRcdC8vIFBsdWdpblNldHRpbmdUYWIgXHU5NzAwXHU4OTgxXHU3NzFGXHU1QjlFXHU3Njg0XHU2M0QyXHU0RUY2XHU1QjlFXHU0RjhCXHU1MDVBXHU2Q0U4XHU1MThDXHU5NTJFXHVGRjFCXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU4OTg2XHU3NkQ2XHU1QjgzXHU3Njg0XHU1MTY4XHU5MEU4XHU1QjU3XHU2QkI1XHUzMDAyXG5cdFx0Ly8gU0FGRVRZOiBSZWFkaW5nRGVwdGhQbHVnaW4gXHU3RUQzXHU2Nzg0XHU0RTBBXHU1NDBDXHU2NUY2XHU2RUUxXHU4REIzXHU0RTI0XHU4MDA1XHVGRjBDXHU2QjY0XHU1OTA0XHU0RUM1XHU1NzI4XHU3RjE2XHU4QkQxXHU2NzFGXHU2MjUzXHU5MDFBXHU3QzdCXHU1NzhCXHVGRjFCXG5cdFx0Ly8gXHU4RkQwXHU4ODRDXHU2NUY2XHU0RjIwXHU1MTY1XHU3Njg0XHU2QzM4XHU4RkRDXHU2NjJGXHU2M0QyXHU0RUY2XHU2NzJDXHU0RjUzXHVGRjBDXHU0RTBEXHU1M0VGXHU4MEZEXHU2NjJGXHU1M0VBXHU1QjlFXHU3M0IwXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU3Njg0XHU1MTc2XHU0RUQ2XHU1QkY5XHU4QzYxXHUzMDAyXG5cdFx0c3VwZXIoYXBwLCBwbHVnaW4gYXMgbmV2ZXIpO1xuXHR9XG5cblx0ZGlzcGxheSgpOiB2b2lkIHtcblx0XHRjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuXHRcdGNvbnRhaW5lckVsLmVtcHR5KCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IHRoaXMucGx1Z2luLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKSk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgyXCIsIHsgdGV4dDogXCJSZWFkaW5nIERlcHRoIFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiIH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgI2M5MmEyYVx1MzAwMlx1NjUyRlx1NjMwMSBoZXhcdTMwMDFyZ2IoKVx1MzAwMXZhcigtLXgpIFx1N0I0OSBDU1MgXHU5ODlDXHU4MjcyXHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0ID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodCk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTdDQkVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0ICNmZjg3ODdcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmspO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1XHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCB2YXIoLS10ZXh0LWZhaW50KVx1RkYwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1NzY4NFx1NUYzMVx1NTMxNlx1NjU4N1x1NjcyQ1x1ODI3Mlx1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLnNraW1MaWdodClcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodCA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgdmFyKC0tdGV4dC1mYWludClcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyaylcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmspXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrKTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NjA2Mlx1NTkwRFx1OUVEOFx1OEJBNFx1OTg5Q1x1ODI3MlwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTU2REJcdTk4NzlcdTk4OUNcdTgyNzJcdTUxNjhcdTkwRThcdTkxQ0RcdTdGNkVcdTRFM0FcdTlFRDhcdThCQTRcdTUwM0NcdTMwMDJcIilcblx0XHRcdC5hZGRCdXR0b24oKGJ1dHRvbikgPT5cblx0XHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTkxQ0RcdTdGNkVcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR0aGlzLmRpc3BsYXkoKTtcblx0XHRcdFx0fSksXG5cdFx0XHQpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XCIgfSk7XG5cdFx0dGhpcy5kYXRhU3RhdHVzRWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBpbnZhbGlkRGVwdGggPSB0aGlzLnBsdWdpbi5zdG9yZS5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdGlmIChpbnZhbGlkRGVwdGgubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3Qgd2FybiA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1zZXR0aW5ncy1lcnJvclwiIH0pO1xuXHRcdFx0d2Fybi5zZXRUZXh0KFxuXHRcdFx0XHRgXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU3Njg0XHU2REYxXHU1RUE2XHU1MDNDXHU0RTBEXHU2NjJGIGludGVuc2l2ZS9za2ltXHVGRjA4XHU2RTMyXHU2N0QzXHU0RTJEXHU4OEFCXHU1RkZEXHU3NTY1XHVGRjBDXHU0RkVFXHU1OTBEXHU2MkZDXHU1MTk5XHU1NDBFXHU4MUVBXHU1MkE4XHU3NTFGXHU2NTQ4XHVGRjA5XHVGRjFBXFxuYCArXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoLnNsaWNlKDAsIDEwKS5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQoaW52YWxpZERlcHRoLmxlbmd0aCA+IDEwID8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHtpbnZhbGlkRGVwdGgubGVuZ3RofSBcdTY3NjFgIDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIiB9KTtcblx0XHR0aGlzLmludmFsaWRMaXN0RWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBjbGVhbnVwUm93ID0gbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTRFQ0UgcmVhZGluZy1kZXB0aC5qc29uIFx1NEUyRFx1NTIyMFx1OTY2NFx1NEUwQVx1OTc2Mlx1NTIxN1x1NTFGQVx1NzY4NFx1NTE2OFx1OTBFOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHVGRjBDXHU0RTBEXHU1RjcxXHU1NENEXHU1MTc2XHU0RUQ2XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXCIpO1xuXHRcdGNsZWFudXBSb3cuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRidXR0b24uc2V0QnV0dG9uVGV4dChcIlx1NkUwNVx1NzQwNlwiKS5vbkNsaWNrKGFzeW5jICgpID0+IHtcblx0XHRcdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUuY2xlYW51cEludmFsaWRFbnRyaWVzKCk7XG5cdFx0XHRcdGlmICghcmVzdWx0Lm9rKSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NkUwNVx1NzQwNlx1NTkzMVx1OEQyNVwiKTtcblx0XHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5ub3RpZnkocmVzdWx0LmNoYW5nZWQgPyBcIlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NURGMlx1NkUwNVx1NzQwNlx1MzAwMlwiIDogXCJcdTZDQTFcdTY3MDlcdTk3MDBcdTg5ODFcdTZFMDVcdTc0MDZcdTc2ODRcdTY3NjFcdTc2RUVcdTMwMDJcIik7XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpO1xuXHRcdFx0fSksXG5cdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEJGNFx1NjYwRVwiIH0pO1xuXHRcdGNvbnN0IGhlbHAgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRoZWxwLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHR0ZXh0OiBcIlx1NkUwNVx1NTM1NVx1NEZERFx1NUI1OFx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZVx1RkYwOFx1N0NCRVx1OEJGQlx1RkYwOS8gc2tpbVx1RkYwOFx1NzU2NVx1OEJGQlx1RkYwOVx1MzAwMlx1NjgwN1x1OTg5OFx1NjUzOVx1NTQwRFx1NTQwRVx1Njc2MVx1NzZFRVx1ODFFQVx1NTJBOFx1NTkzMVx1NjU0OFx1NUU3Nlx1NTFGQVx1NzNCMFx1NTcyOFx1NEUwQVx1NjVCOVx1NTIxN1x1ODg2OFx1RkYxQlx1N0IxNFx1OEJCMFx1NjU4N1x1NEVGNlx1NjUzOVx1NTQwRC9cdTc5RkJcdTUyQThcdTY1RjZcdThERUZcdTVGODRcdTk1MkVcdTRGMUFcdTgxRUFcdTUyQThcdThEREZcdTk2OEZcdTMwMDJcIixcblx0XHR9KTtcblxuXHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0fVxuXG5cdHByaXZhdGUgYWRkU3dhdGNoKGlucHV0OiBIVE1MSW5wdXRFbGVtZW50LCBnZXRDb2xvcjogKCkgPT4gc3RyaW5nKTogdm9pZCB7XG5cdFx0Y29uc3Qgc3dhdGNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudChcInNwYW5cIik7XG5cdFx0c3dhdGNoLmNsYXNzTmFtZSA9IFwicmQtY29sb3ItcHJldmlld1wiO1xuXHRcdGNvbnN0IHBhaW50ID0gKCk6IHZvaWQgPT4ge1xuXHRcdFx0Ly8gZ2V0Q29sb3IgXHU1M0VGXHU4MEZEXHU4RkQ0XHU1NkRFXHU2MzVGXHU1NzRGIGRhdGEuanNvbiBcdTkxQ0NcdTc2ODRcdTk3NUVcdTVCNTdcdTdCMjZcdTRFMzJcdTIwMTRcdTIwMTRcdTUxNDhcdTVCODhcdTUzNkJcdTUxOEQgdHJpbVx1MzAwMlxuXHRcdFx0Y29uc3QgcmF3OiB1bmtub3duID0gZ2V0Q29sb3IoKTtcblx0XHRcdGNvbnN0IHZhbHVlID0gdHlwZW9mIHJhdyA9PT0gXCJzdHJpbmdcIiA/IHJhdy50cmltKCkgOiBcIlwiO1xuXHRcdFx0c3dhdGNoLnN0eWxlLmJhY2tncm91bmQgPSBpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSAmJiB2YWx1ZS5zdGFydHNXaXRoKFwiI1wiKSA/IHZhbHVlIDogXCJ0cmFuc3BhcmVudFwiO1xuXHRcdH07XG5cdFx0cGFpbnQoKTtcblx0XHRpbnB1dC5hZGRFdmVudExpc3RlbmVyKFwiaW5wdXRcIiwgcGFpbnQpO1xuXHRcdGlucHV0Lmluc2VydEFkamFjZW50RWxlbWVudChcImFmdGVyZW5kXCIsIHN3YXRjaCk7XG5cdH1cblxuXHQvKiogXHU2RTMyXHU2N0QzXHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU0RTBFXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU1MjE3XHU4ODY4XHVGRjA4XHU5NjhGIHN0b3JlIFx1NTNEOFx1NTMxNlx1ODFFQVx1NTJBOFx1NTIzN1x1NjVCMFx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIHJlbmRlckRhdGFTZWN0aW9uKCk6IHZvaWQge1xuXHRcdGNvbnN0IHN0b3JlID0gdGhpcy5wbHVnaW4uc3RvcmU7XG5cdFx0aWYgKHRoaXMuZGF0YVN0YXR1c0VsKSB7XG5cdFx0XHR0aGlzLmRhdGFTdGF0dXNFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHRjb25zdCBlcnIgPSB0aGlzLmRhdGFTdGF0dXNFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtc2V0dGluZ3MtZXJyb3JcIiB9KTtcblx0XHRcdFx0ZXJyLnNldFRleHQoXG5cdFx0XHRcdFx0YHJlYWRpbmctZGVwdGguanNvbiBcdTY1RTBcdTZDRDVcdTg5RTNcdTY3OTBcdUZGMUEke3N0b3JlLmxvYWRFcnJvcn1cXG5gICtcblx0XHRcdFx0XHRcdFwiXHU2M0QyXHU0RUY2XHU0RTBEXHU0RjFBXHU1MTk5XHU1MTY1XHU4QkU1XHU2NTg3XHU0RUY2XHVGRjBDXHU0RUU1XHU1MTREXHU4OTg2XHU3NkQ2XHU1MzlGXHU1OUNCXHU1MTg1XHU1QkI5XHUzMDAyXHU4QkY3XHU2MjRCXHU1REU1XHU0RkVFXHU1OTBEXHU1NDBFXHU5MUNEXHU2NUIwXHU2MjUzXHU1RjAwXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXCIsXG5cdFx0XHRcdCk7XG5cdFx0XHR9IGVsc2UgaWYgKCFzdG9yZS5leGlzdHNPbkRpc2spIHtcblx0XHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRWwoXCJwXCIsIHtcblx0XHRcdFx0XHR0ZXh0OiBcInJlYWRpbmctZGVwdGguanNvbiBcdTVDMUFcdTRFMERcdTVCNThcdTU3MjhcdTIwMTRcdTIwMTRcdTk5OTZcdTZCMjFcdTRGN0ZcdTc1MjhcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTYyMTZcdThGQzFcdTc5RkJcdTU0N0RcdTRFRTRcdTY1RjZcdTRGMUFcdTgxRUFcdTUyQThcdTUyMUJcdTVFRkFcdTMwMDJcIixcblx0XHRcdFx0fSk7XG5cdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRsZXQgZmlsZXMgPSAwO1xuXHRcdFx0XHRsZXQgZW50cmllcyA9IDA7XG5cdFx0XHRcdGZvciAoY29uc3QgdmFsdWUgb2YgT2JqZWN0LnZhbHVlcyhzdG9yZS5kYXRhKSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPltdKSB7XG5cdFx0XHRcdFx0ZmlsZXMrKztcblx0XHRcdFx0XHRlbnRyaWVzICs9IE9iamVjdC5rZXlzKHZhbHVlKS5sZW5ndGg7XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRWwoXCJwXCIsIHtcblx0XHRcdFx0XHR0ZXh0OiBgXHU1REYyXHU1MkEwXHU4RjdEXHVGRjFBJHtmaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHUzMDAxJHtlbnRyaWVzfSBcdTY3NjFcdTUyMTJcdTUyMDZcdTMwMDJgLFxuXHRcdFx0XHR9KTtcblx0XHRcdH1cblx0XHR9XG5cdFx0aWYgKHRoaXMuaW52YWxpZExpc3RFbCkge1xuXHRcdFx0dGhpcy5pbnZhbGlkTGlzdEVsLmVtcHR5KCk7XG5cdFx0XHRpZiAoc3RvcmUubG9hZEVycm9yKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1RkYwOFx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjM1Rlx1NTc0Rlx1NjcxRlx1OTVGNFx1NEUwRFx1NTIyNFx1NUI5QVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOVwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBpbnZhbGlkID0gc3RvcmUuY29sbGVjdEludmFsaWRFbnRyaWVzKCk7XG5cdFx0XHRpZiAoaW52YWxpZC5sZW5ndGggPT09IDApIHtcblx0XHRcdFx0dGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZUVsKFwicFwiLCB7IHRleHQ6IFwiXHU2Q0ExXHU2NzA5XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHUzMDAyXCIgfSk7XG5cdFx0XHRcdHJldHVybjtcblx0XHRcdH1cblx0XHRcdGZvciAoY29uc3QgZW50cnkgb2YgaW52YWxpZCkge1xuXHRcdFx0XHRjb25zdCByb3cgPSB0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLWludmFsaWQtZW50cnlcIiB9KTtcblx0XHRcdFx0Y29uc3QgcmVhc29uID0gZW50cnkucmVhc29uID09PSBcIm1pc3NpbmctZmlsZVwiID8gXCJcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcIiA6IFwiXHU2ODA3XHU5ODk4XHU0RTBEXHU1QjU4XHU1NzI4XCI7XG5cdFx0XHRcdHJvdy5zZXRUZXh0KGAke2VudHJ5LnBhdGh9IDo6ICR7ZW50cnkua2V5fVx1RkYwOCR7ZW50cnkuZGVwdGh9XHVGRjBDJHtyZWFzb259XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cblx0aGlkZSgpOiB2b2lkIHtcblx0XHR0aGlzLnVuc3Vic2NyaWJlPy4oKTtcblx0XHR0aGlzLnVuc3Vic2NyaWJlID0gbnVsbDtcblx0fVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFLQSxJQUFBQSxtQkFBMkQ7OztBQ0MzRCxtQkFBeUQ7QUFFekQsa0JBQW1EOzs7QUNTNUMsU0FBUyxvQkFBb0IsR0FBbUI7QUFDdEQsU0FBTyxFQUFFLFFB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QW1FLENBQUM7QUFDMUUsVUFBTSxvQkFBOEIsQ0FBQztBQUNyQyxlQUFXLE9BQU8sTUFBTSxhQUFhO0FBQ3BDLFVBQUksYUFBYSxJQUFJLEdBQUcsR0FBRztBQUMxQiwwQkFBa0IsS0FBSyxHQUFHLElBQUksSUFBSSxPQUFPLElBQUksR0FBRyxFQUFFO0FBQ2xEO0FBQUEsTUFDRDtBQUdBLFlBQU0sZUFBZSxNQUFNLGNBQWMsSUFBSSxJQUFJLElBQUk7QUFDckQsVUFBSSxpQkFBaUIsT0FBVztBQUNoQyxZQUFNLFdBQVcscUJBQXFCLFlBQVksRUFBRSxLQUFLLENBQUMsTUFBTSxFQUFFLFNBQVMsSUFBSSxJQUFJO0FBQ25GLFVBQUksQ0FBQyxTQUFVO0FBQ2YsWUFBTSxLQUFLO0FBQUEsUUFDVixNQUFNLElBQUk7QUFBQSxRQUNWLEtBQUssS0FBSyxPQUFPLE1BQU0sYUFBYSxJQUFJLE1BQU0sU0FBUyxZQUFZLFNBQVMsVUFBVTtBQUFBLFFBQ3RGLE9BQU8sSUFBSTtBQUFBLE1BQ1osQ0FBQztBQUFBLElBQ0Y7QUFHQSxRQUFJLGNBQWM7QUFDbEIsUUFBSSxhQUFhO0FBQ2pCLGVBQVcsQ0FBQyxNQUFNLFVBQVUsS0FBSyxNQUFNLGVBQWU7QUFDckQsWUFBTSxXQUFXLEtBQUssT0FBTyxNQUFNLEtBQUssSUFBSTtBQUM1QyxVQUFJLENBQUMsU0FBVTtBQUNmLFlBQU0sU0FBUyxJQUFJO0FBQUEsUUFDbEIsS0FBSyxLQUFLLEtBQ1IsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLElBQUksRUFDN0IsSUFBSSxDQUFDLE1BQU0sQ0FBQyxFQUFFLEtBQUssRUFBRSxJQUFJLENBQXFCO0FBQUEsTUFDakQ7QUFDQSxZQUFNLFNBQVMsMEJBQTBCLFlBQVksT0FBTyxLQUFLLFFBQVEsR0FBRyxNQUFNO0FBQ2xGLGlCQUFXLFNBQVMsUUFBUTtBQUMzQixjQUFNLFFBQVEsUUFBUSxTQUFTLE1BQU0sTUFBTSxDQUFDO0FBQzVDLFlBQUksQ0FBQyxNQUFPO0FBQ1osY0FBTSxLQUFLLEVBQUUsTUFBTSxLQUFLLE1BQU0sUUFBUSxPQUFPLEtBQUssQ0FBQztBQUNuRCxjQUFNLEtBQUs7QUFBQSxVQUNWO0FBQUEsVUFDQSxLQUFLLEtBQUssT0FBTyxNQUFNLGFBQWEsTUFBTSxNQUFNLFFBQVEsQ0FBQztBQUFBLFVBQ3pEO0FBQUEsUUFDRCxDQUFDO0FBQ0QsWUFBSSxNQUFNLE9BQVE7QUFBQSxZQUNiO0FBQUEsTUFDTjtBQUFBLElBQ0Q7QUFDQSxXQUFPLEVBQUUsT0FBTyxtQkFBbUIsYUFBYSxXQUFXO0FBQUEsRUFDNUQ7QUFBQSxFQUVBLFVBQWdCO0FBQ2YsU0FBSyxVQUFVLE1BQU07QUFBQSxFQUN0QjtBQUNEOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfb2JzaWRpYW4iLCAiX2EiLCAibiJdCn0K
