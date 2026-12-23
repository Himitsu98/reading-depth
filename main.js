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
function computeMigrationKeyRemaps(preContent, finalContent, existingKeys, migrationWrites) {
  const pre = scanMarkdownHeadings(preContent);
  const preNorms = new Set(pre.map((h) => h.normalized));
  const post = scanMarkdownHeadings(finalContent);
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
    const postRow = post.find((h) => h.line === targetLine);
    if (!postRow) continue;
    const newKey = entryKeyFor(postRow.normalized, postRow.occurrence);
    if (migrationWrites.has(newKey)) continue;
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
  const lookup = /* @__PURE__ */ new Map();
  for (const key of Object.keys(entries).sort()) {
    const rawDepth = entries[key];
    const depth = asDepth(rawDepth);
    if (!depth) continue;
    const { text, occurrence } = resolveEntryKey(key, norms);
    if (!lookup.has(text)) lookup.set(text, /* @__PURE__ */ new Map());
    const byOccurrence = lookup.get(text);
    if (byOccurrence && !byOccurrence.has(occurrence)) {
      byOccurrence.set(occurrence, depth);
    }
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
   * **调用契约：text 必须是键空间终值**（扫描管线的 normalized 输出或
   * 渲染 DOM 的 normalizeWhitespace(textContent)）——这里只做空白规范化，
   * 不再跑实体解码/剥行内标记：decodeHtmlEntities 不是幂等函数，
   * 对已解码文本再解一次会把 `&lt;` 渲染文本错误坍缩成 `<`（终验项）。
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
   * 该文件中与 heading 文本 + occurrence 对应的**实际存储键**。
   * 清单里可能躺着非规范形式的键（如手写 `a  b`），写入编辑时必须
   * 打回同一个键——否则更新会新增一个平行键而旧键静默失效。
   * 找不到时返回规范形式（新条目）。
   */
  canonicalKey(path, normalizedText, occurrence) {
    const entries = this.data[path];
    const norm = normalizeWhitespace(normalizedText);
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
  const fnMatch = /^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(([\d\s.,%()a-zA-Z-]+)\)$/i.exec(v);
  if (fnMatch) {
    if (!balancedParens(v)) return false;
    const components = fnMatch[2].split(/[\s,/]+/).filter((part) => part.length > 0);
    return components.length >= 3;
  }
  if (/^var\(--[\w-]+(\s*,\s*[^)]+)?\)$/.test(v)) return balancedParens(v);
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
function chunkLocalOccurrences(el) {
  var _a, _b;
  const occurrenceOf = /* @__PURE__ */ new Map();
  const counts = /* @__PURE__ */ new Map();
  for (const h of el.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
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
    this.registerMarkdownPostProcessor(
      (el, ctx) => this.colorPreviewHeadings(el, ctx.sourcePath, ctx.getSectionInfo(el))
    );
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
   * occurrence 优先走 section info 精确路径：chunk 源文本扫描 → 绝对行号 →
   * metadataCache 全文件序号表；无 section info（嵌入/hover）退化 chunk 内计数。
   */
  colorPreviewHeadings(el, sourcePath, section) {
    var _a, _b, _c;
    if (!this.store.data[sourcePath]) return;
    const headings = [];
    for (const h of el.querySelectorAll("h1, h2, h3, h4, h5, h6")) headings.push(h);
    if (headings.length === 0) return;
    let occurrenceByElement = null;
    if (section) {
      const sectionLines = section.text.split("\n");
      const scanned = scanAtxLines(sectionLines.length, (i) => sectionLines[i]);
      if (scanned.length === headings.length) {
        const table = this.occurrenceTableForFile(sourcePath);
        if (table) {
          occurrenceByElement = /* @__PURE__ */ new Map();
          for (let i = 0; i < headings.length; i++) {
            const absoluteLine = section.lineStart + scanned[i].line;
            occurrenceByElement.set(headings[i], (_a = table.get(absoluteLine)) != null ? _a : 1);
          }
        }
      }
    }
    if (!occurrenceByElement) occurrenceByElement = chunkLocalOccurrences(el);
    for (const heading of headings) {
      const text = normalizeWhitespace((_b = heading.textContent) != null ? _b : "");
      if (text.length === 0) continue;
      heading.classList.remove("rd-intensive", "rd-skim");
      const occurrence = (_c = occurrenceByElement.get(heading)) != null ? _c : 1;
      const depth = this.store.lookupDepth(sourcePath, text, occurrence);
      if (depth === "intensive") heading.classList.add("rd-intensive");
      else if (depth === "skim") heading.classList.add("rd-skim");
    }
  }
  /**
   * 文件的「源行号 → 同文本标题序号」表，来自 metadataCache 的标题数组
   * （含精确位置，按文件顺序）。缓存缺失时返回 null。
   */
  occurrenceTableForFile(sourcePath) {
    var _a;
    const file = this.app.vault.getAbstractFileByPath(sourcePath);
    if (!(file instanceof import_obsidian2.TFile)) return null;
    const cache = this.app.metadataCache.getFileCache(file);
    const headings = cache == null ? void 0 : cache.headings;
    if (!headings || headings.length === 0) return null;
    const counts = /* @__PURE__ */ new Map();
    const table = /* @__PURE__ */ new Map();
    for (const h of headings) {
      const norm = normalizeHeadingKey(h.heading);
      const n = ((_a = counts.get(norm)) != null ? _a : 0) + 1;
      counts.set(norm, n);
      table.set(h.position.start.line, n);
    }
    return table;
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
    const writeKeyLines = [];
    for (const hit of apply.appliedHits) {
      if (collidedLines.has(`${hit.path}:${hit.line}`)) {
        skippedCollisions.push(`${hit.path} :: ${hit.key}`);
        continue;
      }
      const finalContent = apply.finalContents.get(hit.path);
      if (finalContent === void 0) continue;
      const finalRow = scanMarkdownHeadings(finalContent).find((h) => h.line === hit.line);
      if (!finalRow) continue;
      const writeKey = this.plugin.store.canonicalKey(hit.path, finalRow.normalized, finalRow.occurrence);
      edits.push({ path: hit.path, key: writeKey, depth: hit.depth });
      writeKeyLines.push({ path: hit.path, key: writeKey, line: hit.line });
    }
    let rescueCount = 0;
    let remapCount = 0;
    for (const [path, preContent] of apply.freshContents) {
      const finalContent = apply.finalContents.get(path);
      if (finalContent === void 0) continue;
      const existing = this.plugin.store.data[path];
      if (!existing) continue;
      const writes = /* @__PURE__ */ new Map();
      for (const w of writeKeyLines) {
        if (w.path === path) writes.set(w.key, w.line);
      }
      const remaps = computeMigrationKeyRemaps(preContent, finalContent, Object.keys(existing), writes);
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yLCBNYXJrZG93blNlY3Rpb25JbmZvcm1hdGlvbiB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHsgTWFya2Rvd25WaWV3LCBNb2RhbCwgTm90aWNlLCBQbHVnaW4sIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IEVkaXRvclZpZXcgfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHsgcmREYXRhVmVyc2lvbkVmZmVjdCwgcmRJbnZhbGlkYXRlUGF0aEVmZmVjdCwgcmVhZGluZ0RlcHRoRXh0ZW5zaW9uIH0gZnJvbSBcIi4vY20tZXh0ZW5zaW9uXCI7XG5pbXBvcnQgeyBEQVRBX0ZJTEUsIERlcHRoU3RvcmUgfSBmcm9tIFwiLi9kYXRhLXN0b3JlXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgYXNEZXB0aCwgZGlmZlNjYW5BZ2FpbnN0RGF0YSwgbm9ybWFsaXplSGVhZGluZ0tleSwgbm9ybWFsaXplV2hpdGVzcGFjZSB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMsIHNjYW5BdHhMaW5lcywgc2Nhbk1hcmtkb3duSGVhZGluZ3MgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5pbXBvcnQgeyByZW1vdmVUYWdzV2l0aEJhY2t1cCwgc2NhblZhdWx0Rm9yTWlncmF0aW9uIH0gZnJvbSBcIi4vbWlncmF0aW9uXCI7XG5pbXBvcnQgdHlwZSB7IE1pZ3JhdGlvbkFwcGx5UmVzdWx0LCBNaWdyYXRpb25TY2FuIH0gZnJvbSBcIi4vbWlncmF0aW9uXCI7XG5pbXBvcnQgeyBPdXRsaW5lQ29sb3JlciB9IGZyb20gXCIuL291dGxpbmVcIjtcbmltcG9ydCB0eXBlIHsgQ29sb3JWYXJpYWJsZUhhbmRsZSwgUmVhZGluZ0RlcHRoU2V0dGluZ3MgfSBmcm9tIFwiLi9zZXR0aW5nc1wiO1xuaW1wb3J0IHtcblx0REVGQVVMVF9TRVRUSU5HUyxcblx0aW5zdGFsbENvbG9yVmFyaWFibGVzLFxuXHRSZWFkaW5nRGVwdGhTZXR0aW5nVGFiLFxufSBmcm9tIFwiLi9zZXR0aW5nc1wiO1xuXG5jb25zdCBERVBUSF9MQUJFTDogUmVjb3JkPERlcHRoLCBzdHJpbmc+ID0geyBpbnRlbnNpdmU6IFwiXHU3Q0JFXHU4QkZCXCIsIHNraW06IFwiXHU3NTY1XHU4QkZCXCIgfTtcblxuaW50ZXJmYWNlIEVkaXRvcldpdGhDbSBleHRlbmRzIEVkaXRvciB7XG5cdGNtPzogRWRpdG9yVmlldztcbn1cblxuLyoqXG4gKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgb2NjdXJyZW5jZSBcdTc2ODRcdTY1RTBcdTcyQjZcdTYwMDFcdTdDQkVcdTc4NkVcdTg5RTNcdUZGMDhcdTdFQzhcdTlBOENcdTU0MEVcdTY2RkZcdTYzNjJcdTdDM0ZcdThCQjBcdTY1QjlcdTY4NDhcdUZGMDlcdUZGMUFcbiAqIGN0eC5nZXRTZWN0aW9uSW5mbyhlbCkgXHU3RUQ5XHU1MUZBXHU4QkU1XHU2RTMyXHU2N0QzIGNodW5rIFx1NzY4NFx1NkU5MFx1NjU4N1x1NjcyQ1x1NEUwRVx1OEQ3N1x1NTlDQlx1ODg0Q1x1NTNGN1x1RkYwOFx1NTE2Q1x1NUYwMCBBUElcdUZGMDlcdTMwMDJcbiAqIFx1NzUyOFx1NTE3MVx1NEVBQiBBVFggXHU2MjZCXHU2M0NGXHU1NjY4XHU2MjZCIGNodW5rIFx1NkU5MFx1NjU4N1x1NjcyQ1x1MzAwMVx1NEUwRSBET00gXHU0RTJEXHU3Njg0XHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU2MzA5XHU5ODdBXHU1RThGXHU5MTREXHU1QkY5XHVGRjBDXG4gKiBcdTVGOTdcdTUyMzBcdTZCQ0ZcdTRFMkFcdTY4MDdcdTk4OThcdTc2ODRcdTdFRERcdTVCRjlcdTZFOTBcdTg4NENcdTUzRjdcdUZGMENcdTUxOERcdTY3RTUgbWV0YWRhdGFDYWNoZSBcdTUxNjhcdTY1ODdcdTRFRjZcdTY4MDdcdTk4OThcdTVFOEZcdTUzRjdcdTg4NjhcdTMwMDJcbiAqIFx1NjFEMlx1NkUzMlx1NjdEMy9cdTRFMkRcdTkwMTRcdThERjNcdThGNkMvXHU5MUNEXHU2RTMyXHU2N0QzL3BvcG91dC9cdTVENENcdTUxNjVcdTU5MUFcdTY4MzlcdTUxNjhcdTkwRThcdTUxNERcdTc1QUJcdTIwMTRcdTIwMTRcdTZCQ0ZcdTZCMjFcdTkwRkRcdTRFQ0VcdTZFOTBcdTY1ODdcdTY3MkNcdTkxQ0RcdTdCOTdcdUZGMENcbiAqIFx1NkNBMVx1NjcwOVx1NEVGQlx1NEY1NVx1OERFOFx1OEMwM1x1NzUyOFx1NzY4NFx1N0QyRlx1NzlFRlx1NzJCNlx1NjAwMVx1MzAwMmdldFNlY3Rpb25JbmZvIFx1N0YzQVx1NTkzMVx1RkYwOFx1NUQ0Q1x1NTE2NS9ob3ZlciBcdTk4ODRcdTg5QzhcdUZGMDlcdTY1RjZcbiAqIFx1OTAwMFx1NTMxNlx1NEUzQSBjaHVuayBcdTUxODUgRE9NIFx1OEJBMVx1NjU3MFx1MzAwMlxuICovXG5mdW5jdGlvbiBjaHVua0xvY2FsT2NjdXJyZW5jZXMoZWw6IEhUTUxFbGVtZW50KTogTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+IHtcblx0Y29uc3Qgb2NjdXJyZW5jZU9mID0gbmV3IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPigpO1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRmb3IgKGNvbnN0IGggb2YgZWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oXCJoMSwgaDIsIGgzLCBoNCwgaDUsIGg2XCIpKSB7XG5cdFx0Y29uc3QgdGV4dCA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UoaC50ZXh0Q29udGVudCA/PyBcIlwiKTtcblx0XHRjb25zdCBuID0gKGNvdW50cy5nZXQodGV4dCkgPz8gMCkgKyAxO1xuXHRcdGNvdW50cy5zZXQodGV4dCwgbik7XG5cdFx0b2NjdXJyZW5jZU9mLnNldChoLCBuKTtcblx0fVxuXHRyZXR1cm4gb2NjdXJyZW5jZU9mO1xufVxuXG4vKipcbiAqIFx1NUI5QVx1NEY0RFx1MzAwQ1x1NTE0OVx1NjgwN1x1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1RkYxQVx1NTE2OFx1NjU4N1x1NjI2Qlx1NjNDRlx1NTQwRVx1NTNENlx1NTE0OVx1NjgwN1x1ODg0Q1x1NEU0Qlx1NTI0RFx1RkYwOFx1NTQyQlx1RkYwOVx1NzY4NFx1NjcwMFx1NTQwRVx1NEUwMFx1NEUyQSBBVFggXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1NTE2OFx1NjU4N1x1OEJBMVx1NjU3MFx1RkYwOFx1NTE0OVx1NjgwN1x1NTQwRVx1OTc2Mlx1NTNFRlx1ODBGRFx1OEZEOFx1NjcwOVx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuICovXG5mdW5jdGlvbiBsb2NhdGVTZWN0aW9uSGVhZGluZyhcblx0Y29udGVudDogc3RyaW5nLFxuXHRjdXJzb3JMaW5lOiBudW1iZXIsXG4pOiB7IHRhcmdldDogUmV0dXJuVHlwZTx0eXBlb2Ygc2NhbkF0eExpbmVzPltudW1iZXJdOyBvY2N1cnJlbmNlOiBudW1iZXIgfSB8IG51bGwge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IGFsbCA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdGxldCB0YXJnZXQ6ICh0eXBlb2YgYWxsKVtudW1iZXJdIHwgbnVsbCA9IG51bGw7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5saW5lID4gY3Vyc29yTGluZSkgYnJlYWs7XG5cdFx0dGFyZ2V0ID0gaDtcblx0fVxuXHRpZiAoIXRhcmdldCkgcmV0dXJuIG51bGw7XG5cdGxldCBvY2N1cnJlbmNlID0gMDtcblx0Zm9yIChjb25zdCBoIG9mIGFsbCkge1xuXHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRhcmdldC5ub3JtYWxpemVkKSBvY2N1cnJlbmNlKys7XG5cdFx0aWYgKGggPT09IHRhcmdldCkgYnJlYWs7XG5cdH1cblx0cmV0dXJuIHsgdGFyZ2V0LCBvY2N1cnJlbmNlOiBNYXRoLm1heChvY2N1cnJlbmNlLCAxKSB9O1xufVxuXG5cbmV4cG9ydCBkZWZhdWx0IGNsYXNzIFJlYWRpbmdEZXB0aFBsdWdpbiBleHRlbmRzIFBsdWdpbiB7XG5cdHNldHRpbmdzOiBSZWFkaW5nRGVwdGhTZXR0aW5ncyA9IHsgLi4uREVGQVVMVF9TRVRUSU5HUyB9O1xuXHRyZWFkb25seSBzdG9yZSA9IG5ldyBEZXB0aFN0b3JlKHRoaXMuYXBwKTtcblx0cHJpdmF0ZSByZWFkb25seSBvdXRsaW5lID0gbmV3IE91dGxpbmVDb2xvcmVyKCk7XG5cdHByaXZhdGUgY29sb3JWYXJpYWJsZXM6IENvbG9yVmFyaWFibGVIYW5kbGUgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSByZWxvYWRUaW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0VGltZW91dD4gfCBudWxsID0gbnVsbDtcblx0LyoqIG1ldGFkYXRhIFx1NEZFRVx1OEJBMlx1NTNGN1x1RkYxQVx1NEUwRSBzdG9yZS52ZXJzaW9uIFx1NTQwOFx1NjIxMCBDTSBcdTkxQ0RcdTVFRkFcdTRGRTFcdTUzRjdcdUZGMENcdTRGRERcdThCQzEgZWZmZWN0IFx1NTAzQ1x1NTM1NVx1OEMwM1x1NTNEOFx1NTMxNlx1MzAwMiAqL1xuXHRwcml2YXRlIG1ldGFSZXZpc2lvbiA9IDA7XG5cblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQge1xuXHRcdG5ldyBOb3RpY2UobWVzc2FnZSk7XG5cdH1cblxuXHRhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0YXdhaXQgdGhpcy5sb2FkU2V0dGluZ3MoKTtcblx0XHR0aGlzLmNvbG9yVmFyaWFibGVzID0gaW5zdGFsbENvbG9yVmFyaWFibGVzKCgpID0+IHRoaXMuc2V0dGluZ3MpO1xuXG5cdFx0YXdhaXQgdGhpcy5zdG9yZS5yZWxvYWQoKTtcblx0XHR0aGlzLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVmcmVzaEFsbCgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFZGl0b3JFeHRlbnNpb24oXG5cdFx0XHRyZWFkaW5nRGVwdGhFeHRlbnNpb24oe1xuXHRcdFx0XHRsb29rdXBEZXB0aDogKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpID0+IHRoaXMuc3RvcmUubG9va3VwRGVwdGgocGF0aCwgdGV4dCwgb2NjdXJyZW5jZSksXG5cdFx0XHRcdHBhdGhGb3JWaWV3OiAodmlldykgPT4gdGhpcy5wYXRoRm9yVmlldyh2aWV3KSxcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PlxuXHRcdFx0dGhpcy5jb2xvclByZXZpZXdIZWFkaW5ncyhlbCwgY3R4LnNvdXJjZVBhdGgsIGN0eC5nZXRTZWN0aW9uSW5mbyhlbCkpLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcIm1vZGlmeVwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUpIHRoaXMuc2NoZWR1bGVSZWxvYWQoKTtcblx0XHRcdFx0ZWxzZSBpZiAoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSB0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhmaWxlLnBhdGgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcImRlbGV0ZVwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUpIHRoaXMuc2NoZWR1bGVSZWxvYWQoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJyZW5hbWVcIiwgKGZpbGUsIG9sZFBhdGgpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFIHx8IG9sZFBhdGggPT09IERBVEFfRklMRSkge1xuXHRcdFx0XHRcdHRoaXMuc2NoZWR1bGVSZWxvYWQoKTtcblx0XHRcdFx0XHRyZXR1cm47XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5zdG9yZS5pbnZhbGlkYXRlTm9ybXMob2xkUGF0aCk7XG5cdFx0XHRcdHRoaXMuaW52YWxpZGF0ZUNtUGF0aHMoKTtcblx0XHRcdFx0dm9pZCB0aGlzLnN0b3JlLnJlbmFtZVBhdGgob2xkUGF0aCwgZmlsZS5wYXRoKS50aGVuKFxuXHRcdFx0XHRcdChyZXN1bHQpID0+IHtcblx0XHRcdFx0XHRcdGlmICghcmVzdWx0Lm9rICYmIHJlc3VsdC5lcnJvcikge1xuXHRcdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHtyZXN1bHQuZXJyb3J9YCk7XG5cdFx0XHRcdFx0XHR9XG5cdFx0XHRcdFx0fSxcblx0XHRcdFx0XHQoZSkgPT4ge1xuXHRcdFx0XHRcdFx0Ly8gSU8gXHU1QzQyXHU1RjAyXHU1RTM4XHVGRjA4ZXhpc3RzL3JlYWQvd3JpdGUgXHU2MkQyXHU3RUREXHVGRjA5XHU0RTVGXHU4OTgxXHU4NDNEXHU1MjMwXHU3NTI4XHU2MjM3XHU1M0VGXHU4OUMxXHU3Njg0XHU5MDFBXHU3N0U1XHVGRjBDXG5cdFx0XHRcdFx0XHQvLyBcdTRFMERcdTgwRkRcdTYyMTBcdTRFM0FcdTY3MkFcdTU5MDRcdTc0MDZcdTc2ODQgUHJvbWlzZSByZWplY3Rpb25cdTMwMDJcblx0XHRcdFx0XHRcdHRoaXMubm90aWZ5KGBcdTZFMDVcdTUzNTVcdThERUZcdTVGODRcdTk1MkVcdTY2RjRcdTY1QjBcdTU5MzFcdThEMjVcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWApO1xuXHRcdFx0XHRcdH0sXG5cdFx0XHRcdCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiY3JlYXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLm9uKFwiY2hhbmdlZFwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm47XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHRcdC8vIFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NTNEOFx1NTMxNlx1NEYxQVx1NjUzOVx1NTNEOFx1OTUyRVx1ODlFM1x1Njc5MFx1RkYwOCNOIFx1NTQwRVx1N0YwMFx1NEY5RFx1NjM2RVx1RkYwOVx1RkYwQ1x1NkI2M1x1NTcyOFx1NjYzRVx1NzkzQVx1NzY4NFx1ODhDNVx1OTk3MFxuXHRcdFx0XHQvLyBcdTRFMEVcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTc3NDBcdTgyNzJcdTkwRkRcdTg5ODFcdTkxQ0RcdTVFRkFcdUZGMUJkb2NDaGFuZ2VkIFx1NjcyQ1x1OEVBQlx1NEYxQVx1ODlFNlx1NTNEMSBDTSBcdTkxQ0RcdTVFRkFcdUZGMENcblx0XHRcdFx0Ly8gXHU4RkQ5XHU5MUNDXHU0RTNCXHU4OTgxXHU4OTg2XHU3NkQ2XHUzMDBDXHU2NEE0XHU5NTAwL1x1NTkxNlx1OTBFOFx1NEZFRVx1NjUzOVx1MzAwRFx1N0I0OVx1NEUwRFx1N0VDRlx1N0YxNlx1OEY5MVx1NTY2OFx1NzY4NFx1OERFRlx1NUY4NFx1MzAwMlxuXHRcdFx0XHQvLyBcdThCQTFcdTY1NzBcdTU2NjhcdTUzNTVcdThDMDNcdTkwMTJcdTU4OUVcdUZGMUFzdG9yZS52ZXJzaW9uIFx1NEUwRFx1NTNEOFx1NjVGNiBlZmZlY3QgXHU1MDNDXHU0RTVGXHU1RkM1XHU5ODdCXHU1M0Q4XHU1MzE2XHVGRjBDXG5cdFx0XHRcdC8vIFx1NTQyNlx1NTIxOSBDTSBcdTc2ODQgU3RhdGVGaWVsZCBcdTY1MzZcdTUyMzBcdTU0MENcdTUwM0NcdTRFMERcdTg5RTZcdTUzRDFcdTkxQ0RcdTVFRkFcdTMwMDJcblx0XHRcdFx0dGhpcy5tZXRhUmV2aXNpb24rKztcblx0XHRcdFx0dGhpcy5yZWZyZXNoRWRpdG9ycygpO1xuXHRcdFx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJhY3RpdmUtbGVhZi1jaGFuZ2VcIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbihcImxheW91dC1jaGFuZ2VcIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbihcImZpbGUtb3BlblwiLCAoKSA9PiB7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHRcdHRoaXMuaW52YWxpZGF0ZUNtUGF0aHMoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLmFkZENvbW1hbmQoe1xuXHRcdFx0aWQ6IFwidG9nZ2xlLXJlYWRpbmctZGVwdGhcIixcblx0XHRcdG5hbWU6IFwiXHU1MjA3XHU2MzYyXHU1RjUzXHU1MjREXHU2ODA3XHU5ODk4XHU5NjA1XHU4QkZCXHU2REYxXHU1RUE2XCIsXG5cdFx0XHRjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmcpID0+IHtcblx0XHRcdFx0Y29uc3QgdmlldyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVWaWV3T2ZUeXBlKE1hcmtkb3duVmlldyk7XG5cdFx0XHRcdGlmICghdmlldykgcmV0dXJuIGZhbHNlO1xuXHRcdFx0XHRpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMudG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldyk7XG5cdFx0XHRcdHJldHVybiB0cnVlO1xuXHRcdFx0fSxcblx0XHR9KTtcblx0XHR0aGlzLmFkZENvbW1hbmQoe1xuXHRcdFx0aWQ6IFwibWlncmF0ZS1oZWFkaW5nLXRhZ3NcIixcblx0XHRcdG5hbWU6IFwiXHU4RkMxXHU3OUZCICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcdTUyMzBcdTZFMDVcdTUzNTVcIixcblx0XHRcdGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMucnVuTWlncmF0aW9uKCksXG5cdFx0fSk7XG5cblx0XHR0aGlzLmFkZFNldHRpbmdUYWIobmV3IFJlYWRpbmdEZXB0aFNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcblxuXHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcblx0XHRcdHRoaXMub3V0bGluZS5hdHRhY2godGhpcy5hcHAsIHRoaXMuc3RvcmUpO1xuXHRcdFx0dGhpcy5yZWZyZXNoQWxsKCk7XG5cdFx0fSk7XG5cdH1cblxuXHRvbnVubG9hZCgpOiB2b2lkIHtcblx0XHR0aGlzLmNvbG9yVmFyaWFibGVzPy5kaXNwb3NlKCk7XG5cdFx0dGhpcy5vdXRsaW5lLmRldGFjaCgpO1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdH1cblxuXHRhc3luYyBsb2FkU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0dGhpcy5zZXR0aW5ncyA9IHtcblx0XHRcdC4uLkRFRkFVTFRfU0VUVElOR1MsXG5cdFx0XHQuLi4oKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgUGFydGlhbDxSZWFkaW5nRGVwdGhTZXR0aW5ncz4gfCBudWxsKSxcblx0XHR9O1xuXHR9XG5cblx0YXN5bmMgc2F2ZVNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8ucmVmcmVzaCgpO1xuXHR9XG5cblx0LyoqIFx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NTE5OVx1NTE2NVx1NUY4OFx1NUZFQlx1RkYwQ1x1OTYzMlx1NjI5Nlx1NTQwOFx1NUU3Nlx1NTQwQ1x1NkI2NVx1OTAyMFx1NjIxMFx1NzY4NFx1OEZERVx1N0VFRCBtb2RpZnkgXHU0RThCXHU0RUY2XHUzMDAyICovXG5cdHByaXZhdGUgc2NoZWR1bGVSZWxvYWQoKTogdm9pZCB7XG5cdFx0aWYgKHRoaXMucmVsb2FkVGltZXIgIT09IG51bGwpIGNsZWFyVGltZW91dCh0aGlzLnJlbG9hZFRpbWVyKTtcblx0XHR0aGlzLnJlbG9hZFRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG5cdFx0XHR0aGlzLnJlbG9hZFRpbWVyID0gbnVsbDtcblx0XHRcdHZvaWQgdGhpcy5zdG9yZS5yZWxvYWQoKTtcblx0XHR9LCAzMDApO1xuXHR9XG5cblx0LyoqIFx1NjU3MFx1NjM2RVx1NUZFQlx1NzE2N1x1NTNEOFx1NTMxNlx1NTQwRVx1NzY4NFx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NTIzN1x1NjVCMFx1MzAwMiAqL1xuXHRwcml2YXRlIHJlZnJlc2hBbGwoKTogdm9pZCB7XG5cdFx0dGhpcy5yZWZyZXNoRWRpdG9ycygpO1xuXHRcdHRoaXMucmVyZW5kZXJQcmV2aWV3cygpO1xuXHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdH1cblxuXHRwcml2YXRlIGl0ZXJhdGVNYXJrZG93blZpZXdzKGZuOiAodmlldzogTWFya2Rvd25WaWV3KSA9PiB2b2lkKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoXCJtYXJrZG93blwiKSkge1xuXHRcdFx0Y29uc3QgdmlldyA9IGxlYWYudmlldyBhcyBNYXJrZG93blZpZXc7XG5cdFx0XHRpZiAodmlldykgZm4odmlldyk7XG5cdFx0fVxuXHR9XG5cblx0LyoqIENNIFx1ODhDNVx1OTk3MFx1OTFDRFx1NUVGQVx1RkYxQVx1NzI0OFx1NjcyQ1x1MDBEN1x1NTkyN1x1OEQyOFx1NjU3MCttZXRhZGF0YSBcdTRGRUVcdThCQTJcdTUzRjdcdTU0MDhcdTYyMTAgZWZmZWN0IFx1NTAzQ1x1RkYwQ1x1NEZERFx1OEJDMVx1NEVGQlx1NEY1NVx1NTIzN1x1NjVCMFx1NkU5MFx1OTBGRFx1ODlFNlx1NTNEMVx1OTFDRFx1NUVGQVx1MzAwMiAqL1xuXHRwcml2YXRlIHJlZnJlc2hFZGl0b3JzKCk6IHZvaWQge1xuXHRcdGNvbnN0IHNpZ25hbCA9IHRoaXMuc3RvcmUudmVyc2lvbiAqIDEwMDAwMDMgKyB0aGlzLm1ldGFSZXZpc2lvbjtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRjb25zdCBjbSA9ICh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbTtcblx0XHRcdGNtPy5kaXNwYXRjaCh7IGVmZmVjdHM6IHJkRGF0YVZlcnNpb25FZmZlY3Qub2Yoc2lnbmFsKSB9KTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKiBcdTUyMDdcdTYzNjJcdTdCMTRcdThCQjAvXHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU4QkE5IENNIFx1OTFDRFx1NjVCMFx1ODlFM1x1Njc5MFx1ODFFQVx1NURGMVx1NUJGOVx1NUU5NFx1NzY4NFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1MzAwMiAqL1xuXHRwcml2YXRlIGludmFsaWRhdGVDbVBhdGhzKCk6IHZvaWQge1xuXHRcdHRoaXMuaXRlcmF0ZU1hcmtkb3duVmlld3MoKHZpZXcpID0+IHtcblx0XHRcdGNvbnN0IGNtID0gKHZpZXcuZWRpdG9yIGFzIEVkaXRvcldpdGhDbSB8IHVuZGVmaW5lZCk/LmNtO1xuXHRcdFx0Y20/LmRpc3BhdGNoKHsgZWZmZWN0czogcmRJbnZhbGlkYXRlUGF0aEVmZmVjdC5vZihudWxsKSB9KTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBFZGl0b3JWaWV3IFx1MjE5MiBcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTMwMDJcdTRFMERcdTdGMTNcdTVCNThcdUZGMUFcdTY1ODdcdTRFRjZcdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEUgdmlldy5maWxlLnBhdGggXHU1M0Q4XHU1MzE2XHVGRjBDXG5cdCAqIFx1N0YxM1x1NUI1OFx1NEYxQVx1N0VEOVx1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1NzY4NFx1N0IxNFx1OEJCMFx1N0VFN1x1N0VFRFx1NzUyOFx1NjVFN1x1OERFRlx1NUY4NFx1NjdFNVx1NkUwNVx1NTM1NVx1RkYxQlx1NTNGNlx1NjU3MFx1OTFDRlx1N0VBN1x1NUY4OFx1NUMwRlx1RkYwQ1x1NkJDRlx1NkIyMVx1OTFDRFx1NUVGQVx1ODhDNVx1OTk3MFxuXHQgKiBcdTY1RjZcdTkwNERcdTUzODZcdTRFMDBcdTkwNERcdTc2ODRcdTYyMTBcdTY3MkNcdTUzRUZcdTVGRkRcdTc1NjVcdUZGMDhcdTkxQ0RcdTVFRkFcdTY3MkNcdThFQUJcdTY2MkZcdTUxNjhcdTY1ODdcdTY4NjNcdTYyNkJcdTYzQ0ZcdUZGMDlcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgcGF0aEZvclZpZXcoY206IEVkaXRvclZpZXcpOiBzdHJpbmcgfCBudWxsIHtcblx0XHRsZXQgZm91bmQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdHRoaXMuaXRlcmF0ZU1hcmtkb3duVmlld3MoKHZpZXcpID0+IHtcblx0XHRcdGlmIChmb3VuZCkgcmV0dXJuO1xuXHRcdFx0aWYgKCh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbSA9PT0gY20gJiYgdmlldy5maWxlKSB7XG5cdFx0XHRcdGZvdW5kID0gdmlldy5maWxlLnBhdGg7XG5cdFx0XHR9XG5cdFx0fSk7XG5cdFx0cmV0dXJuIGZvdW5kO1xuXHR9XG5cblx0LyoqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1OTFDRFx1NkUzMlx1NjdEM1x1RkYxQVx1NEYxOFx1NTE0OFx1NUI5OFx1NjVCOSByZXJlbmRlcigpXHVGRjA4T2JzaWRpYW4gMS45K1x1RkYwOVx1RkYwQ1x1OTAwMFx1NTMxNlx1NTIzMCBsZWdhY3kgcmVuZGVyZXIucmVyZW5kZXJcdTMwMDIgKi9cblx0cHJpdmF0ZSByZXJlbmRlclByZXZpZXdzKCk6IHZvaWQge1xuXHRcdHRoaXMuaXRlcmF0ZU1hcmtkb3duVmlld3MoKHZpZXcpID0+IHtcblx0XHRcdC8vIFNBRkVUWTogTWFya2Rvd25QcmV2aWV3VmlldyBcdTdDN0JcdTU3OEJcdTU4RjBcdTY2MEVcdTZFREVcdTU0MEVcdTRFOEVcdTVCOUVcdTczQjBcdTIwMTRcdTIwMTRyZXJlbmRlcigpIFx1NUI5OFx1NjVCOVx1NjVCOVx1NkNENVxuXHRcdFx0Ly8gXHU0RTBFIGxlZ2FjeSByZW5kZXJlci5yZXJlbmRlciBcdTkwRkRcdTU3MjhcdThGRDBcdTg4NENcdTY1RjZcdTRGN0ZcdTc1MjhcdTU5MUFcdTVFNzRcdUZGMUJcdTRFMjRcdTgwMDVcdTkwRkRcdTdGM0FcdTU5MzFcdTY1RjZcdTk3NTlcdTlFRDhcdThERjNcdThGQzdcdTMwMDJcblx0XHRcdGNvbnN0IHByZXZpZXcgPSB2aWV3LnByZXZpZXdNb2RlIGFzIHVua25vd24gYXMge1xuXHRcdFx0XHRyZXJlbmRlcj86IChmb3JjZT86IGJvb2xlYW4pID0+IHZvaWQ7XG5cdFx0XHRcdHJlbmRlcmVyPzogeyByZXJlbmRlcj86IChmb3JjZT86IGJvb2xlYW4pID0+IHZvaWQgfTtcblx0XHRcdH07XG5cdFx0XHRpZiAodHlwZW9mIHByZXZpZXc/LnJlcmVuZGVyID09PSBcImZ1bmN0aW9uXCIpIHByZXZpZXcucmVyZW5kZXIodHJ1ZSk7XG5cdFx0XHRlbHNlIGlmICh0eXBlb2YgcHJldmlldz8ucmVuZGVyZXI/LnJlcmVuZGVyID09PSBcImZ1bmN0aW9uXCIpIHByZXZpZXcucmVuZGVyZXIucmVyZW5kZXIodHJ1ZSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGIHBvc3Rwcm9jZXNzb3JcdUZGMUFcdTdFRDlcdTU0N0RcdTRFMkRcdTZFMDVcdTUzNTVcdTc2ODRcdTY4MDdcdTk4OThcdTUxNDNcdTdEMjBcdTUyQTBcdTdDN0JcdTMwMDJcblx0ICogb2NjdXJyZW5jZSBcdTRGMThcdTUxNDhcdThENzAgc2VjdGlvbiBpbmZvIFx1N0NCRVx1Nzg2RVx1OERFRlx1NUY4NFx1RkYxQWNodW5rIFx1NkU5MFx1NjU4N1x1NjcyQ1x1NjI2Qlx1NjNDRiBcdTIxOTIgXHU3RUREXHU1QkY5XHU4ODRDXHU1M0Y3IFx1MjE5MlxuXHQgKiBtZXRhZGF0YUNhY2hlIFx1NTE2OFx1NjU4N1x1NEVGNlx1NUU4Rlx1NTNGN1x1ODg2OFx1RkYxQlx1NjVFMCBzZWN0aW9uIGluZm9cdUZGMDhcdTVENENcdTUxNjUvaG92ZXJcdUZGMDlcdTkwMDBcdTUzMTYgY2h1bmsgXHU1MTg1XHU4QkExXHU2NTcwXHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGNvbG9yUHJldmlld0hlYWRpbmdzKFxuXHRcdGVsOiBIVE1MRWxlbWVudCxcblx0XHRzb3VyY2VQYXRoOiBzdHJpbmcsXG5cdFx0c2VjdGlvbjogTWFya2Rvd25TZWN0aW9uSW5mb3JtYXRpb24gfCBudWxsLFxuXHQpOiB2b2lkIHtcblx0XHRpZiAoIXRoaXMuc3RvcmUuZGF0YVtzb3VyY2VQYXRoXSkgcmV0dXJuO1xuXHRcdGNvbnN0IGhlYWRpbmdzOiBIVE1MRWxlbWVudFtdID0gW107XG5cdFx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkgaGVhZGluZ3MucHVzaChoKTtcblx0XHRpZiAoaGVhZGluZ3MubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Ly8gXHU3RUREXHU1QkY5XHU4ODRDXHU1M0Y3XHU4REVGXHU1Rjg0XHVGRjFBY2h1bmsgXHU2RTkwXHU2NTg3XHU2NzJDXHU2MjZCXHU2M0NGXHU1MUZBXHU3Njg0XHU2ODA3XHU5ODk4XHU0RTBFIERPTSBcdTY4MDdcdTk4OThcdTYzMDlcdTk4N0FcdTVFOEZcdTkxNERcdTVCRjlcblx0XHQvLyBcdUZGMDhtYXJrZG93bi1pdCBcdThGOTNcdTUxRkFcdTk4N0FcdTVFOEZcdTRFMEVcdTZFOTBcdTk4N0FcdTVFOEZcdTRFMDBcdTgxRjRcdUZGMDlcdTMwMDJcdTkxNERcdTVCRjlcdTY1NzBcdTkxQ0ZcdTRFMERcdTdCMjZcdTY1RjZcdTY1M0VcdTVGMDNcdTdDQkVcdTc4NkVcdThERUZcdTVGODRcdTMwMDJcblx0XHRsZXQgb2NjdXJyZW5jZUJ5RWxlbWVudDogTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+IHwgbnVsbCA9IG51bGw7XG5cdFx0aWYgKHNlY3Rpb24pIHtcblx0XHRcdGNvbnN0IHNlY3Rpb25MaW5lcyA9IHNlY3Rpb24udGV4dC5zcGxpdChcIlxcblwiKTtcblx0XHRcdGNvbnN0IHNjYW5uZWQgPSBzY2FuQXR4TGluZXMoc2VjdGlvbkxpbmVzLmxlbmd0aCwgKGkpID0+IHNlY3Rpb25MaW5lc1tpXSk7XG5cdFx0XHRpZiAoc2Nhbm5lZC5sZW5ndGggPT09IGhlYWRpbmdzLmxlbmd0aCkge1xuXHRcdFx0XHRjb25zdCB0YWJsZSA9IHRoaXMub2NjdXJyZW5jZVRhYmxlRm9yRmlsZShzb3VyY2VQYXRoKTtcblx0XHRcdFx0aWYgKHRhYmxlKSB7XG5cdFx0XHRcdFx0b2NjdXJyZW5jZUJ5RWxlbWVudCA9IG5ldyBNYXAoKTtcblx0XHRcdFx0XHRmb3IgKGxldCBpID0gMDsgaSA8IGhlYWRpbmdzLmxlbmd0aDsgaSsrKSB7XG5cdFx0XHRcdFx0XHRjb25zdCBhYnNvbHV0ZUxpbmUgPSBzZWN0aW9uLmxpbmVTdGFydCArIHNjYW5uZWRbaV0ubGluZTtcblx0XHRcdFx0XHRcdG9jY3VycmVuY2VCeUVsZW1lbnQuc2V0KGhlYWRpbmdzW2ldLCB0YWJsZS5nZXQoYWJzb2x1dGVMaW5lKSA/PyAxKTtcblx0XHRcdFx0XHR9XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0aWYgKCFvY2N1cnJlbmNlQnlFbGVtZW50KSBvY2N1cnJlbmNlQnlFbGVtZW50ID0gY2h1bmtMb2NhbE9jY3VycmVuY2VzKGVsKTtcblx0XHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGhlYWRpbmcudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0XHRpZiAodGV4dC5sZW5ndGggPT09IDApIGNvbnRpbnVlO1xuXHRcdFx0aGVhZGluZy5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSBvY2N1cnJlbmNlQnlFbGVtZW50LmdldChoZWFkaW5nKSA/PyAxO1xuXHRcdFx0Y29uc3QgZGVwdGggPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHNvdXJjZVBhdGgsIHRleHQsIG9jY3VycmVuY2UpO1xuXHRcdFx0aWYgKGRlcHRoID09PSBcImludGVuc2l2ZVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1pbnRlbnNpdmVcIik7XG5cdFx0XHRlbHNlIGlmIChkZXB0aCA9PT0gXCJza2ltXCIpIGhlYWRpbmcuY2xhc3NMaXN0LmFkZChcInJkLXNraW1cIik7XG5cdFx0fVxuXHR9XG5cblx0LyoqXG5cdCAqIFx1NjU4N1x1NEVGNlx1NzY4NFx1MzAwQ1x1NkU5MFx1ODg0Q1x1NTNGNyBcdTIxOTIgXHU1NDBDXHU2NTg3XHU2NzJDXHU2ODA3XHU5ODk4XHU1RThGXHU1M0Y3XHUzMDBEXHU4ODY4XHVGRjBDXHU2NzY1XHU4MUVBIG1ldGFkYXRhQ2FjaGUgXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTcwXHU3RUM0XG5cdCAqIFx1RkYwOFx1NTQyQlx1N0NCRVx1Nzg2RVx1NEY0RFx1N0Y2RVx1RkYwQ1x1NjMwOVx1NjU4N1x1NEVGNlx1OTg3QVx1NUU4Rlx1RkYwOVx1MzAwMlx1N0YxM1x1NUI1OFx1N0YzQVx1NTkzMVx1NjVGNlx1OEZENFx1NTZERSBudWxsXHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIG9jY3VycmVuY2VUYWJsZUZvckZpbGUoc291cmNlUGF0aDogc3RyaW5nKTogTWFwPG51bWJlciwgbnVtYmVyPiB8IG51bGwge1xuXHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgoc291cmNlUGF0aCk7XG5cdFx0aWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuIG51bGw7XG5cdFx0Y29uc3QgY2FjaGUgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlKTtcblx0XHRjb25zdCBoZWFkaW5ncyA9IGNhY2hlPy5oZWFkaW5ncztcblx0XHRpZiAoIWhlYWRpbmdzIHx8IGhlYWRpbmdzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG5cdFx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRjb25zdCB0YWJsZSA9IG5ldyBNYXA8bnVtYmVyLCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBoIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpO1xuXHRcdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KG5vcm0pID8/IDApICsgMTtcblx0XHRcdGNvdW50cy5zZXQobm9ybSwgbik7XG5cdFx0XHR0YWJsZS5zZXQoaC5wb3NpdGlvbi5zdGFydC5saW5lLCBuKTtcblx0XHR9XG5cdFx0cmV0dXJuIHRhYmxlO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NTIwN1x1NjM2Mlx1NTQ3RFx1NEVFNFx1RkYxQVx1NTE0OVx1NjgwN1x1NjI0MFx1NTcyOFx1ODg0Q1x1NTQxMVx1NTI0RFx1NjI3RVx1NjcwMFx1OEZEMVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHVGRjA4XHU2MjQwXHU1NzI4XHU3QUUwXHU4MjgyXHU4QkVEXHU0RTQ5XHVGRjA5XHVGRjBDXG5cdCAqIFx1NjMwOSBcdTY1RTAgXHUyMTkyIFx1N0NCRVx1OEJGQiBcdTIxOTIgXHU3NTY1XHU4QkZCIFx1MjE5MiBcdTY1RTAgXHU1RkFBXHU3M0FGXHU1MTk5XHU1NkRFXHU2RTA1XHU1MzU1XHUzMDAyXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU0RTBCXHU2Q0ExXHU2NzA5XHU1MTQ5XHU2ODA3XHVGRjBDXG5cdCAqIFx1OTAwMFx1NTZERVx1NjU4N1x1NEVGNlx1N0IyQ1x1NEUwMFx1NEUyQVx1NjgwN1x1OTg5OFx1NEVDRFx1NzEzNlx1NEUwRFx1N0IyNlx1NTQwOFx1NzZGNFx1ODlDOVx1MjAxNFx1MjAxNFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NjNEMFx1NzkzQVx1NTNCQlx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1NjI2N1x1ODg0Q1x1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBhc3luYyB0b2dnbGVDdXJyZW50SGVhZGluZyh2aWV3OiBNYXJrZG93blZpZXcpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRjb25zdCBmaWxlID0gdmlldy5maWxlO1xuXHRcdGlmICghZmlsZSkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTVGNTNcdTUyNERcdTZDQTFcdTY3MDlcdTYyNTNcdTVGMDBcdTc2ODRcdTdCMTRcdThCQjBcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGlmICh0aGlzLnN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1REYyXHU2MzVGXHU1NzRGXHVGRjBDXHU1REYyXHU2MkQyXHU3RUREXHU1MTk5XHU1MTY1XHUzMDAyXHU4QkY3XHU1MTQ4XHU2MjRCXHU1REU1XHU0RkVFXHU1OTBEXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodmlldy5nZXRNb2RlKCkgPT09IFwicHJldmlld1wiKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1OEJGN1x1NTcyOFx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1RkYwOFx1NTE0OVx1NjgwN1x1NTcyOFx1NjdEMFx1NEUyQVx1N0FFMFx1ODI4Mlx1NTE4NVx1RkYwOVx1NjI2N1x1ODg0Q1x1NTIwN1x1NjM2Mlx1NTQ3RFx1NEVFNFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgZWRpdG9yID0gdmlldy5lZGl0b3I7XG5cdFx0aWYgKCFlZGl0b3IgfHwgdHlwZW9mIGVkaXRvci5nZXRWYWx1ZSAhPT0gXCJmdW5jdGlvblwiKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1N0YxNlx1OEY5MVx1NTY2OFx1NEUwRFx1NTNFRlx1NzUyOFx1RkYwQ1x1NjVFMFx1NkNENVx1NUI5QVx1NEY0RFx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgbG9jYXRlZCA9IGxvY2F0ZVNlY3Rpb25IZWFkaW5nKGVkaXRvci5nZXRWYWx1ZSgpLCBlZGl0b3IuZ2V0Q3Vyc29yKCkubGluZSk7XG5cdFx0aWYgKCFsb2NhdGVkKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NTE0OVx1NjgwN1x1NEU0Qlx1NTI0RFx1NkNBMVx1NjcwOVx1NjgwN1x1OTg5OFx1RkYwQ1x1NjVFMFx1NkNENVx1Nzg2RVx1NUI5QVx1N0FFMFx1ODI4Mlx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgeyB0YXJnZXQsIG9jY3VycmVuY2UgfSA9IGxvY2F0ZWQ7XG5cdFx0Ly8gY2Fub25pY2FsS2V5XHVGRjFBXHU2RTA1XHU1MzU1XHU5MUNDXHU4MkU1XHU1REYyXHU2NzA5XHU4QkU1XHU2ODA3XHU5ODk4XHU3Njg0XHU5NTJFXHVGRjA4XHU1M0VGXHU4MEZEXHU2NjJGXHU2MjRCXHU1MTk5XHU3Njg0XHU5NzVFXHU4OUM0XHU4MzAzXHU1RjYyXHU1RjBGXHVGRjA5XHVGRjBDXG5cdFx0Ly8gXHU2NkY0XHU2NUIwXHU1RkM1XHU5ODdCXHU2MjUzXHU1NkRFXHU1NDBDXHU0RTAwXHU0RTJBXHU5NTJFXHVGRjBDXHU0RTBEXHU4MEZEXHU1MjM2XHU5MDIwXHU1RTczXHU4ODRDXHU5NTJFXHUzMDAyXG5cdFx0Y29uc3Qga2V5ID0gdGhpcy5zdG9yZS5jYW5vbmljYWxLZXkoZmlsZS5wYXRoLCB0YXJnZXQubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0Y29uc3QgY3VycmVudCA9IHRoaXMuc3RvcmUubG9va3VwRGVwdGgoZmlsZS5wYXRoLCB0YXJnZXQubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0bGV0IG5leHQ6IERlcHRoIHwgbnVsbCA9IG51bGw7XG5cdFx0aWYgKGN1cnJlbnQgPT09IG51bGwpIG5leHQgPSBcImludGVuc2l2ZVwiO1xuXHRcdGVsc2UgaWYgKGN1cnJlbnQgPT09IFwiaW50ZW5zaXZlXCIpIG5leHQgPSBcInNraW1cIjtcblx0XHRjb25zdCByZXN1bHQgPSBhd2FpdCB0aGlzLnN0b3JlLm11dGF0ZShbeyBwYXRoOiBmaWxlLnBhdGgsIGtleSwgZGVwdGg6IG5leHQgfV0pO1xuXHRcdGlmICghcmVzdWx0Lm9rKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShyZXN1bHQuZXJyb3IgPz8gXCJcdTUxOTlcdTUxNjVcdTU5MzFcdThEMjVcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxhYmVsID0gbmV4dCA9PT0gbnVsbCA/IFwiXHU2NUUwXCIgOiBERVBUSF9MQUJFTFtuZXh0XTtcblx0XHR0aGlzLm5vdGlmeShgXHUzMDBDJHt0YXJnZXQucmF3VGV4dH1cdTMwMERcdTIxOTIgJHtsYWJlbH1gKTtcblx0fVxuXG5cdC8qKiBcdThGQzFcdTc5RkJcdTU0N0RcdTRFRTRcdTUxNjVcdTUzRTNcdUZGMUFcdTUxNDhcdTYyNkJcdTYzQ0ZcdUZGMENcdTUxOERcdTc1MjhcdTc4NkVcdThCQTRcdTVGMzlcdTdBOTdcdTVDNTVcdTc5M0EgZHJ5LXJ1biBcdTYyQTVcdTU0NEFcdTMwMDIgKi9cblx0cHJpdmF0ZSBhc3luYyBydW5NaWdyYXRpb24oKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3Qgc2NhbiA9IGF3YWl0IHNjYW5WYXVsdEZvck1pZ3JhdGlvbih0aGlzLmFwcCk7XG5cdFx0aWYgKHNjYW4uaGl0cy5sZW5ndGggPT09IDApIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU2Q0ExXHU2NzA5XHU2MjdFXHU1MjMwXHU2ODA3XHU5ODk4XHU4ODRDXHU1QzNFXHU1RTI2ICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcdTc2ODRcdTdCMTRcdThCQjBcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdC8vIFNBRkVUWTogXHU0RTBFIGRhdGEtc3RvcmUgXHU0RTAwXHU4MUY0XHVGRjBDYWRhcHRlciBcdTc2ODQgZXhpc3RzL3JlYWQgXHU2NjJGXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2IEFQSVx1MzAwMlxuXHRcdGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMge1xuXHRcdFx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdFx0XHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0XHR9O1xuXHRcdGNvbnN0IGN1cnJlbnRSYXcgPSAoYXdhaXQgYWRhcHRlci5leGlzdHMoREFUQV9GSUxFKSkgPyBhd2FpdCBhZGFwdGVyLnJlYWQoREFUQV9GSUxFKSA6IG51bGw7XG5cdFx0Y29uc3QgZGlmZiA9IGRpZmZTY2FuQWdhaW5zdERhdGEoc2Nhbi5tYXRjaGVzLCBjdXJyZW50UmF3KTtcblx0XHRuZXcgTWlncmF0aW9uTW9kYWwodGhpcy5hcHAsIHRoaXMsIHNjYW4sIGRpZmYpLm9wZW4oKTtcblx0fVxufVxuXG4vKipcbiAqIFx1OEZDMVx1NzlGQlx1Nzg2RVx1OEJBNFx1NUYzOVx1N0E5N1x1RkYxQVx1NUM1NVx1NzkzQSBkcnktcnVuIFx1NjJBNVx1NTQ0QVx1RkYwOFx1OEJBMVx1NjU3MFx1MzAwMVx1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NzY4NFx1NUJGOVx1NkJENFx1MzAwMVx1NURFRVx1NUYwMlx1NjYwRVx1N0VDNlx1RkYwOVx1RkYwQ1xuICogXHU3ODZFXHU4QkE0XHU1NDBFXHU2MjY3XHU4ODRDXHUzMDBDXHU1OTA3XHU0RUZEIFx1MjE5MiBcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgXHUyMTkyIFx1NTQwOFx1NUU3Nlx1OEZEQlx1NkUwNVx1NTM1NVx1MzAwRFx1MzAwMlx1NjI2N1x1ODg0Q1x1N0VEM1x1Njc5Q1x1NTM5Rlx1NTczMFx1NUM1NVx1NzkzQVx1RkYwQ1x1NEUwRFx1ODFFQVx1NTJBOFx1NTE3M1x1N0E5N1x1MzAwMlxuICovXG5jbGFzcyBNaWdyYXRpb25Nb2RhbCBleHRlbmRzIE1vZGFsIHtcblx0cHJpdmF0ZSBydW5uaW5nID0gZmFsc2U7XG5cblx0Y29uc3RydWN0b3IoXG5cdFx0YXBwOiBpbXBvcnQoXCJvYnNpZGlhblwiKS5BcHAsXG5cdFx0cHJpdmF0ZSByZWFkb25seSBwbHVnaW46IFJlYWRpbmdEZXB0aFBsdWdpbixcblx0XHRwcml2YXRlIHJlYWRvbmx5IHNjYW46IE1pZ3JhdGlvblNjYW4sXG5cdFx0cHJpdmF0ZSByZWFkb25seSBkaWZmOiBSZXR1cm5UeXBlPHR5cGVvZiBkaWZmU2NhbkFnYWluc3REYXRhPixcblx0KSB7XG5cdFx0c3VwZXIoYXBwKTtcblx0fVxuXG5cdG9uT3BlbigpOiB2b2lkIHtcblx0XHRjb25zdCB7IGNvbnRlbnRFbCB9ID0gdGhpcztcblx0XHRjb250ZW50RWwuZW1wdHkoKTtcblx0XHRjb250ZW50RWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU4RkMxXHU3OUZCICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcIiB9KTtcblxuXHRcdGNvbnN0IHJlcG9ydCA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pO1xuXHRcdGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXHRcdGxpbmVzLnB1c2goXG5cdFx0XHRgXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHVGRjFBJHt0aGlzLnNjYW4uZmlsZUNvdW50fSBcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMENcdTdDQkVcdThCRkIgJHt0aGlzLnNjYW4uaW50ZW5zaXZlQ291bnR9IFx1ODI4Mlx1RkYwQ1x1NzU2NVx1OEJGQiAke3RoaXMuc2Nhbi5za2ltQ291bnR9IFx1ODI4Mlx1RkYwOFx1NTE3MSAke3RoaXMuc2Nhbi5oaXRzLmxlbmd0aH0gXHU2NzYxXHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmICh0aGlzLmRpZmYucGFyc2VFcnJvcikge1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwIFx1NzNCMFx1NjcwOSByZWFkaW5nLWRlcHRoLmpzb24gXHU2MzVGXHU1NzRGXHVGRjFBJHt0aGlzLmRpZmYucGFyc2VFcnJvcn1gKTtcblx0XHRcdGxpbmVzLnB1c2goXCIgIFx1OEZDMVx1NzlGQlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1NkUwNVx1NTM1NVx1RkYwQ1x1OEJGN1x1NTE0OFx1NEZFRVx1NTkwRFx1NjIxNlx1NTIyMFx1OTY2NFx1OEJFNVx1NjU4N1x1NEVGNlx1MzAwMlwiKTtcblx0XHR9IGVsc2Uge1xuXHRcdFx0bGluZXMucHVzaChcblx0XHRcdFx0dGhpcy5kaWZmLm1hdGNoZXNFeGlzdGluZ1xuXHRcdFx0XHRcdD8gXCJcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTVCRjlcdTZCRDRcdUZGMUFcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTVERjJcdTUxNjhcdTkwRThcdTUzMDVcdTU0MkIgXHUyNzEzXCJcblx0XHRcdFx0XHQ6IGBcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTVCRjlcdTZCRDRcdUZGMUEke3RoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkLmxlbmd0aH0gXHU2NzYxXHU3RjNBXHU1OTMxXHU2MjE2XHU0RTBEXHU0RTAwXHU4MUY0XHVGRjBDXHU1QzA2XHU1NDA4XHU1RTc2XHU1MTk5XHU1MTY1YCxcblx0XHRcdCk7XG5cdFx0XHRpZiAodGhpcy5kaWZmLmV4dHJhSW5Kc29uLmxlbmd0aCA+IDApIHtcblx0XHRcdFx0bGluZXMucHVzaChgICBcdTZFMDVcdTUzNTVcdTRFMkRcdTUzRTZcdTY3MDkgJHt0aGlzLmRpZmYuZXh0cmFJbkpzb24ubGVuZ3RofSBcdTY3NjFcdTY1RTBcdTVCRjlcdTVFOTRcdTY4MDdcdTdCN0VcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhcdTRGRERcdTc1NTlcdTRFMERcdTUyQThcdUZGMDlgKTtcblx0XHRcdH1cblx0XHR9XG5cdFx0bGluZXMucHVzaChcIlwiKTtcblx0XHRsaW5lcy5wdXNoKFwiXHU3ODZFXHU4QkE0XHU1NDBFXHU1QzA2XHVGRjFBXHUyNDYwIFx1NTkwN1x1NEVGRFx1ODhBQlx1NjUzOVx1NjU4N1x1NEVGNlx1NTIzMCByZWFkaW5nLWRlcHRoLWJhY2t1cC88XHU2NUY2XHU5NUY0XHU2MjMzPi9cIik7XG5cdFx0bGluZXMucHVzaChcIiAgICAgICAgICAgXHUyNDYxIFx1NTIyMFx1OTY2NFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NzY4NCAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXCIpO1xuXHRcdGxpbmVzLnB1c2goXCIgICAgICAgICAgIFx1MjQ2MiBcdTYyOEFcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTU0MDhcdTVFNzZcdThGREIgcmVhZGluZy1kZXB0aC5qc29uXCIpO1xuXHRcdGlmICh0aGlzLnNjYW4uY29sbGlzaW9ucy5sZW5ndGggPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXCIpO1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwICR7dGhpcy5zY2FuLmNvbGxpc2lvbnMubGVuZ3RofSBcdTY3NjFcdTRFMEVcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTY0OUVcdTk1MkVcdUZGMENcdTVDMDZcdTg4QUJcdThERjNcdThGQzdcdUZGMDhcdTRFMERcdTUxOTlcdTUxNjVcdTZFMDVcdTUzNTVcdUZGMDlcdUZGMUFgKTtcblx0XHRcdGZvciAoY29uc3QgYyBvZiB0aGlzLnNjYW4uY29sbGlzaW9ucy5zbGljZSgwLCA1KSkge1xuXHRcdFx0XHRsaW5lcy5wdXNoKGAgICR7Yy5wYXRofSA6OiAke2Mua2V5fVx1RkYwOFx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1NEUwRVx1MzAwQyR7Yy5iYXNlfVx1MzAwRFx1N0IyQyAke2Mub2NjdXJyZW5jZX0gXHU2QjIxXHU2NUUwXHU2Q0Q1XHU1MzNBXHU1MjA2XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0XHRsaW5lcy5wdXNoKFwiICBcdTU5ODJcdTk3MDBcdTUyMTJcdTUyMDZcdThGRDlcdTRFOUJcdTdBRTBcdTgyODJcdUZGMENcdThCRjdcdTUxNDhcdTdFRDlcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTY1MzlcdTU0MERcdTRFRTVcdTZEODhcdTk2NjRcdTZCNjdcdTRFNDlcdTMwMDJcIik7XG5cdFx0fVxuXHRcdHJlcG9ydC5zZXRUZXh0KGxpbmVzLmpvaW4oXCJcXG5cIikpO1xuXG5cdFx0aWYgKHRoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkLmxlbmd0aCA+IDApIHtcblx0XHRcdGNvbnN0IGRldGFpbCA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pO1xuXHRcdFx0ZGV0YWlsLnNldFRleHQoXG5cdFx0XHRcdHRoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkXG5cdFx0XHRcdFx0LnNsaWNlKDAsIDIwKVxuXHRcdFx0XHRcdC5tYXAoKG0pID0+IGAke20ucGF0aH0gOjogJHttLmtleX1cdUZGMDhcdTYyNkJcdTYzQ0Y9JHttLnNjYW5uZWR9XHVGRjBDXHU3M0IwXHU2NzA5PSR7bS5leGlzdGluZyA/PyBcIlx1NjVFMFwifVx1RkYwOWApXG5cdFx0XHRcdFx0LmpvaW4oXCJcXG5cIikgK1xuXHRcdFx0XHRcdCh0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPiAyMFxuXHRcdFx0XHRcdFx0PyBgXFxuXHUyMDI2XHUyMDI2IFx1NTE3MSAke3RoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkLmxlbmd0aH0gXHU2NzYxYFxuXHRcdFx0XHRcdFx0OiBcIlwiKSxcblx0XHRcdCk7XG5cdFx0fVxuXG5cdFx0Y29uc3Qgcm93ID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1jb25maXJtLWJ1dHRvbnNcIiB9KTtcblx0XHRjb25zdCBjb25maXJtID0gcm93LmNyZWF0ZUVsKFwiYnV0dG9uXCIsIHsgdGV4dDogXCJcdTc4NkVcdThCQTRcdThGQzFcdTc5RkJcIiwgY2xzOiBcIm1vZC13YXJuaW5nXCIgfSk7XG5cdFx0Y29uc3QgY2FuY2VsID0gcm93LmNyZWF0ZUVsKFwiYnV0dG9uXCIsIHsgdGV4dDogXCJcdTUzRDZcdTZEODhcIiB9KTtcblx0XHRpZiAodGhpcy5kaWZmLnBhcnNlRXJyb3IpIHtcblx0XHRcdGNvbmZpcm0uZGlzYWJsZWQgPSB0cnVlO1xuXHRcdH1cblx0XHRjYW5jZWwuYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsICgpID0+IHRoaXMuY2xvc2UoKSk7XG5cdFx0Y29uZmlybS5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4ge1xuXHRcdFx0aWYgKHRoaXMucnVubmluZykgcmV0dXJuO1xuXHRcdFx0dGhpcy5ydW5uaW5nID0gdHJ1ZTtcblx0XHRcdGNvbmZpcm0uZGlzYWJsZWQgPSB0cnVlO1xuXHRcdFx0Y29uZmlybS5zZXRUZXh0KFwiXHU4RkMxXHU3OUZCXHU0RTJEXHUyMDI2XCIpO1xuXHRcdFx0dm9pZCB0aGlzLmV4ZWN1dGUoKS50aGVuKChzdW1tYXJ5KSA9PiB7XG5cdFx0XHRcdGNvbmZpcm0uc2V0VGV4dChcIlx1NURGMlx1NUI4Q1x1NjIxMFwiKTtcblx0XHRcdFx0Y29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1taWdyYXRpb24tcmVwb3J0XCIgfSkuc2V0VGV4dChzdW1tYXJ5KTtcblx0XHRcdH0pO1xuXHRcdH0pO1xuXHR9XG5cblx0cHJpdmF0ZSBhc3luYyBleGVjdXRlKCk6IFByb21pc2U8c3RyaW5nPiB7XG5cdFx0Y29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG5cblx0XHQvLyBcdTk4N0FcdTVFOEZcdUZGMDhcdTU5MERcdTlBOENcdTdFQTBcdTZCNjNcdTU0MEVcdTc2ODRcdThCQkVcdThCQTFcdUZGMDlcdUZGMUFcblx0XHQvLyAgMS4gXHU1MTQ4XHU5QThDXHU4QkMxXHU2RTA1XHU1MzU1XHU1RjUzXHU1MjREXHU1M0VGXHU1MTk5XHUyMDE0XHUyMDE0XHU0RTBEXHU1M0VGXHU1MTk5XHU1QzMxXHU0RTJEXHU2QjYyXHVGRjBDXHU0RTBEXHU1MkE4XHU0RUZCXHU0RjU1XHU2NTg3XHU0RUY2XHVGRjFCXG5cdFx0Ly8gIDIuIFx1NTkwN1x1NEVGRFx1NUU3Nlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1RkYxQlx1NjI2Qlx1NjNDRlx1NTQwRVx1ODhBQlx1N0YxNlx1OEY5MVx1OEZDN1x1NzY4NFx1Njc2MVx1NzZFRVx1ODFFQVx1NTJBOFx1OERGM1x1OEZDN1x1RkYxQlxuXHRcdC8vICAzLiBcdTYzMDlcdTMwMENcdTY3MDBcdTdFQzhcdTY1ODdcdTRFRjZcdTcyQjZcdTYwMDFcdTMwMERcdTkxQ0RcdTdCOTdcdTU0MDhcdTVFNzZcdTk1MkVcdTIwMTRcdTIwMTRcdThGQzdcdTY3MUZcdTZCOEJcdTc1NTlcdTc2ODRcdTVFMjZcdTY4MDdcdTdCN0VcdTg4NENcdTRFNUZcdTRGMUFcdThCQTFcdTUxNjVcblx0XHQvLyAgICAgb2NjdXJyZW5jZSBcdTdGMTZcdTUzRjdcdUZGMENcdTk1MkVcdTZDMzhcdThGRENcdTYzMDdcdTU0MTFcdTc3MUZcdTVCOUVcdTRGNERcdTdGNkVcdUZGMUJcblx0XHQvLyAgNC4gXHU0RTAwXHU2QjIxXHU2MDI3XHU1MzlGXHU1QjUwXHU1NDA4XHU1RTc2XHVGRjFBXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1ICsgXHU4OTg2XHU3NkQ2XHU2NTUxXHU2M0Y0ICsgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHVGRjA4XHU1MTQ4XHU1MjIwXHU1NDBFXHU1MTk5XHVGRjA5XHUzMDAyXG5cdFx0Ly8gXHU3QjJDIDQgXHU2QjY1XHU1MTk5XHU0RTBEXHU4RkRCXHU2NUY2XHU3RUQ5XHU1MUZBXHU1MTY4XHU5MEU4XHU1Rjg1XHU1MTk5XHU1MTY1XHU2NzYxXHU3NkVFXHU3Njg0XHU2NjBFXHU3RUM2ICsgXHU1OTA3XHU0RUZEXHU0RjREXHU3RjZFXHVGRjBDXHU0RjlCXHU2MjRCXHU1MkE4XHU2MDYyXHU1OTBEXHUzMDAyXG5cdFx0Y29uc3QgcHJvYmUgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoW10pO1xuXHRcdGlmICghcHJvYmUub2spIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdThGQzFcdTc5RkJcdTRFMkRcdTZCNjJcdUZGMUEke3Byb2JlLmVycm9yID8/IFwicmVhZGluZy1kZXB0aC5qc29uIFx1NUY1M1x1NTI0RFx1NEUwRFx1NTNFRlx1NTE5OVwifWApO1xuXHRcdFx0bGluZXMucHVzaChcIlx1NjcyQVx1NTIyMFx1OTY2NFx1NEVGQlx1NEY1NVx1NjgwN1x1N0I3RVx1MzAwMlx1NEZFRVx1NTkwRFx1NkUwNVx1NTM1NVx1NTQwRVx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1NTM3M1x1NTNFRlx1MzAwMlwiKTtcblx0XHRcdHJldHVybiBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHRcdH1cblxuXHRcdGNvbnN0IGFwcGx5ID0gYXdhaXQgcmVtb3ZlVGFnc1dpdGhCYWNrdXAodGhpcy5hcHAsIHRoaXMuc2Nhbi5oaXRzKTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NTkwN1x1NEVGRCAke2FwcGx5LmJhY2tlZFVwRmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNiBcdTIxOTIgJHthcHBseS5iYWNrdXBEaXJ9L1xcblx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RSAke2FwcGx5LnJlbW92ZWRUYWdzfSBcdTU5MDRcdUZGMDhcdTY1MzlcdTUxOTkgJHthcHBseS5tb2RpZmllZEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMDlgLFxuXHRcdCk7XG5cdFx0aWYgKGFwcGx5LnN0YWxlU2tpcHBlZCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LnN0YWxlU2tpcHBlZH0gXHU2NzYxXHU1NkUwXHU2MjZCXHU2M0NGXHU1NDBFXHU2NTg3XHU0RUY2XHU4OEFCXHU3RjE2XHU4RjkxXHU4MDBDXHU4REYzXHU4RkM3XHVGRjA4XHU2ODA3XHU3QjdFXHU0RUNEXHU1NzI4XHVGRjBDXHU1M0VGXHU5MUNEXHU2NUIwXHU4RkQwXHU4ODRDXHU4RkMxXHU3OUZCXHVGRjA5YCk7XG5cdFx0fVxuXHRcdGlmIChhcHBseS5lcnJvcnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwICR7YXBwbHkuZXJyb3JzLmxlbmd0aH0gXHU0RTJBXHU5NTE5XHU4QkVGXHVGRjFBYCk7XG5cdFx0XHRsaW5lcy5wdXNoKGFwcGx5LmVycm9ycy5zbGljZSgwLCAxMCkuam9pbihcIlxcblwiKSk7XG5cdFx0fVxuXHRcdGlmIChhcHBseS5hcHBsaWVkSGl0cy5sZW5ndGggPT09IDApIHtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTZDQTFcdTY3MDlcdTYyMTBcdTUyOUZcdTUyMjBcdTk2NjRcdTc2ODRcdTY4MDdcdTdCN0VcdUZGMENcdTZFMDVcdTUzNTVcdTY3MkFcdTY1MzlcdTUyQThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cblx0XHRjb25zdCBidWlsdCA9IHRoaXMuYnVpbGRNZXJnZUVkaXRzKGFwcGx5KTtcblx0XHRpZiAoYnVpbHQuc2tpcHBlZENvbGxpc2lvbnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChcblx0XHRcdFx0YFx1MjZBMCAke2J1aWx0LnNraXBwZWRDb2xsaXNpb25zLmxlbmd0aH0gXHU2NzYxXHU2NDlFXHU5NTJFXHU4REYzXHU4RkM3XHU2NzJBXHU1MTk5XHU1MTY1XHVGRjA4XHU2ODA3XHU3QjdFXHU1REYyXHU1MjIwXHVGRjBDXHU5NzAwXHU2MjRCXHU1REU1XHU1OTA0XHU3NDA2XHVGRjA5XHVGRjFBYCxcblx0XHRcdCk7XG5cdFx0XHRsaW5lcy5wdXNoKGJ1aWx0LnNraXBwZWRDb2xsaXNpb25zLnNsaWNlKDAsIDUpLmpvaW4oXCJcXG5cIikpO1xuXHRcdH1cblx0XHRjb25zdCBlZGl0cyA9IGJ1aWx0LmVkaXRzO1xuXG5cdFx0Ly8gXHU1MzlGXHU1QjUwXHU1NDA4XHU1RTc2XHVGRjBDXHU1OTMxXHU4RDI1XHU5MUNEXHU4QkQ1XHU0RTAwXHU2QjIxXHVGRjFCXHU0RUNEXHU1OTMxXHU4RDI1XHU1MjE5XHU2MjhBXHU1MTY4XHU5MEU4XHU1Rjg1XHU1MTk5XHU2NzYxXHU3NkVFXHU2NjBFXHU3RUM2XHU0RUE0XHU3RUQ5XHU3NTI4XHU2MjM3XHU2MjRCXHU1MkE4XHU2MDYyXHU1OTBEXHUzMDAyXG5cdFx0bGV0IG1lcmdlZCA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlLm11dGF0ZShlZGl0cyk7XG5cdFx0aWYgKCFtZXJnZWQub2spIG1lcmdlZCA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlLm11dGF0ZShlZGl0cyk7XG5cdFx0aWYgKCFtZXJnZWQub2spIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTU5MzFcdThEMjVcdUZGMDgke21lcmdlZC5lcnJvciA/PyBcIlx1NjcyQVx1NzdFNVx1OTUxOVx1OEJFRlwifVx1RkYwOVx1RkYxQVx1NjgwN1x1N0I3RVx1NURGMlx1NTIyMFx1OTY2NFx1NEY0Nlx1Njc2MVx1NzZFRVx1NjcyQVx1NTE5OVx1NTE2NVx1MzAwMmApO1xuXHRcdFx0bGluZXMucHVzaChgXHU1MzlGXHU1OUNCXHU3QjE0XHU4QkIwXHU1OTA3XHU0RUZEXHU1NzI4ICR7YXBwbHkuYmFja3VwRGlyfS9cdUZGMENcdTUzRUZcdTRFQ0VcdTRFMkRcdTYwNjJcdTU5MERcdTY4MDdcdTdCN0VcdUZGMUJgKTtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTYyMTZcdTYyNEJcdTUyQThcdTYyOEFcdTRFRTVcdTRFMEJcdTY3NjFcdTc2RUVcdTUxOTlcdTUxNjUgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXCIpO1xuXHRcdFx0bGluZXMucHVzaChcblx0XHRcdFx0ZWRpdHNcblx0XHRcdFx0XHQuZmlsdGVyKChlKSA9PiBlLmRlcHRoICE9PSBudWxsKVxuXHRcdFx0XHRcdC5zbGljZSgwLCAzMClcblx0XHRcdFx0XHQubWFwKChlKSA9PiBgICBcIiR7ZS5wYXRofVwiIDo6IFwiJHtlLmtleX1cIjogXCIke2UuZGVwdGh9XCJgKVxuXHRcdFx0XHRcdC5qb2luKFwiXFxuXCIpLFxuXHRcdFx0KTtcblx0XHRcdHJldHVybiBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHRcdH1cblx0XHRsaW5lcy5wdXNoKG1lcmdlZC5jaGFuZ2VkID8gXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTVERjJcdTUxOTlcdTUxNjUgXHUyNzEzXCIgOiBcIlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1RkYxQVx1NTE4NVx1NUJCOVx1NjcyQVx1NTNEOFx1NTMxNiBcdTI3MTNcIik7XG5cdFx0aWYgKGJ1aWx0LnJlc2N1ZUNvdW50ID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChgXHU4OTg2XHU3NkQ2XHU2NTUxXHU2M0Y0XHVGRjFBJHtidWlsdC5yZXNjdWVDb3VudH0gXHU2NzYxXHU2NUUyXHU2NzA5XHU1MjEyXHU1MjA2XHU1REYyXHU2NDJDXHU1MjMwXHU2QjYzXHU3ODZFXHU5NTJFIFx1MjcxM2ApO1xuXHRcdH1cblx0XHRpZiAoYnVpbHQucmVtYXBDb3VudCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1RkYxQSR7YnVpbHQucmVtYXBDb3VudH0gXHU2NzYxXHU2NUUyXHU2NzA5XHU1MjEyXHU1MjA2XHU1REYyXHU4RERGXHU5NjhGXHU2NUIwXHU2NTg3XHU2NzJDIFx1MjcxM2ApO1xuXHRcdH1cblx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTY3ODRcdTVFRkFcdTRFMDBcdTZCMjFcdTYwMjdcdTUzOUZcdTVCNTBcdTU0MDhcdTVFNzZcdTc2ODRcdTUxNjhcdTkwRThcdTdGMTZcdThGOTFcdUZGMUFcblx0ICogXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHVGRjA4XHU2MzA5XHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU5MUNEXHU3Qjk3XHU5NTJFXHVGRjA5KyBcdTg5ODZcdTc2RDZcdTY1NTFcdTYzRjQgKyBcdTY1RTJcdTY3MDlcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdTMwMDJcblx0ICogXHU2NDlFXHU5NTJFXHU1NDdEXHU0RTJEXHU1QkY5XHU4QzYxXHU3RUE3XHU4RkM3XHU2RUU0XHUyMDE0XHUyMDE0XHU0RTBEXHU1MTk5XHU4RkRCXHU2RTA1XHU1MzU1XHVGRjA4XHU1MTk5XHU0RTg2XHU0RTVGXHU3RUQxXHU5NTE5XHU2ODA3XHU5ODk4XHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGJ1aWxkTWVyZ2VFZGl0cyhhcHBseTogTWlncmF0aW9uQXBwbHlSZXN1bHQpOiB7XG5cdFx0ZWRpdHM6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgZGVwdGg6IERlcHRoIHwgbnVsbCB9Pjtcblx0XHRza2lwcGVkQ29sbGlzaW9uczogc3RyaW5nW107XG5cdFx0cmVzY3VlQ291bnQ6IG51bWJlcjtcblx0XHRyZW1hcENvdW50OiBudW1iZXI7XG5cdH0ge1xuXHRcdC8vIFx1NjMwOSBwYXRoK2xpbmUgXHU1MzM5XHU5MTREXHU4MDBDXHU0RTBEXHU2NjJGXHU1QkY5XHU4QzYxIGlkZW50aXR5XHVGRjFBYXBwbGllZEhpdHMgXHU2NjJGXHU2MjY3XHU4ODRDXHU2NUY2XHU5MUNEXHU2MjZCXHU3Njg0XHU2NUIwXHU1QkY5XHU4QzYxXHVGRjBDXG5cdFx0XHQvLyBcdTRFMEVcdTYyNkJcdTYzQ0ZcdTY3MUZcdTVCRjlcdThDNjFcdTZDMzhcdTRFMERcdTc2RjhcdTU0MENcdTMwMDJcblx0XHRcdGNvbnN0IGNvbGxpZGVkTGluZXMgPSBuZXcgU2V0KFxuXHRcdFx0XHR0aGlzLnNjYW4uY29sbGlzaW9ucy5tYXAoKGMpID0+IHtcblx0XHRcdFx0XHRjb25zdCBoaXQgPSB0aGlzLnNjYW4uaGl0cy5maW5kKChoKSA9PiBoLnBhdGggPT09IGMucGF0aCAmJiBoLmtleSA9PT0gYy5rZXkpO1xuXHRcdFx0XHRcdHJldHVybiBoaXQgPyBgJHtjLnBhdGh9OiR7aGl0LmxpbmV9YCA6IFwiXCI7XG5cdFx0XHRcdH0pLFxuXHRcdFx0KTtcblx0XHRcdGNvbnN0IGVkaXRzOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4gPSBbXTtcblx0XHRcdGNvbnN0IHNraXBwZWRDb2xsaXNpb25zOiBzdHJpbmdbXSA9IFtdO1xuXHRcdFx0Ly8gXHU4RkMxXHU3OUZCXHU1QjlFXHU5NjQ1XHU1MTk5XHU1MTY1XHU3Njg0IFx1OTUyRVx1MjE5Mlx1ODg0Q1x1NTNGN1x1RkYwOFx1NjcwMFx1N0VDOFx1NEUxNlx1NzU0Q1x1NTNFM1x1NUY4NFx1RkYwOVx1RkYxQVx1NjU1MVx1NjNGNFx1OTA3Rlx1OEJBOVx1NEUwRVx1NTQwQ1x1NEUwMFx1ODg0Q1x1NTIyNFx1NUI5QVx1OTBGRFx1NzUyOFx1NUI4M1x1MzAwMlxuXHRcdFx0Y29uc3Qgd3JpdGVLZXlMaW5lczogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBsaW5lOiBudW1iZXIgfT4gPSBbXTtcblx0XHRcdGZvciAoY29uc3QgaGl0IG9mIGFwcGx5LmFwcGxpZWRIaXRzKSB7XG5cdFx0XHRcdGlmIChjb2xsaWRlZExpbmVzLmhhcyhgJHtoaXQucGF0aH06JHtoaXQubGluZX1gKSkge1xuXHRcdFx0XHRcdHNraXBwZWRDb2xsaXNpb25zLnB1c2goYCR7aGl0LnBhdGh9IDo6ICR7aGl0LmtleX1gKTtcblx0XHRcdFx0XHRjb250aW51ZTtcblx0XHRcdFx0fVxuXHRcdFx0Ly8gXHU2MzA5XHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU5MUNEXHU3Qjk3XHU5NTJFXHVGRjFBXHU5NjQ4XHU2NUU3XHU4ODRDXHVGRjA4XHU2ODA3XHU3QjdFXHU2Q0ExXHU1MjIwXHU2Mzg5XHVGRjA5XHU0RjlEXHU3MTM2XHU1MzYwXHU3NTI4IG9jY3VycmVuY2VcdUZGMENcblx0XHRcdC8vIFx1OTUyRVx1NEUwRVx1NUI5RVx1OTY0NVx1NkUzMlx1NjdEM1x1NEY0RFx1N0Y2RVx1NEUwMFx1ODFGNFx1MzAwMlxuXHRcdFx0Y29uc3QgZmluYWxDb250ZW50ID0gYXBwbHkuZmluYWxDb250ZW50cy5nZXQoaGl0LnBhdGgpO1xuXHRcdFx0aWYgKGZpbmFsQ29udGVudCA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IGZpbmFsUm93ID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoZmluYWxDb250ZW50KS5maW5kKChoKSA9PiBoLmxpbmUgPT09IGhpdC5saW5lKTtcblx0XHRcdGlmICghZmluYWxSb3cpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3Qgd3JpdGVLZXkgPSB0aGlzLnBsdWdpbi5zdG9yZS5jYW5vbmljYWxLZXkoaGl0LnBhdGgsIGZpbmFsUm93Lm5vcm1hbGl6ZWQsIGZpbmFsUm93Lm9jY3VycmVuY2UpO1xuXHRcdFx0ZWRpdHMucHVzaCh7IHBhdGg6IGhpdC5wYXRoLCBrZXk6IHdyaXRlS2V5LCBkZXB0aDogaGl0LmRlcHRoIH0pO1xuXHRcdFx0d3JpdGVLZXlMaW5lcy5wdXNoKHsgcGF0aDogaGl0LnBhdGgsIGtleTogd3JpdGVLZXksIGxpbmU6IGhpdC5saW5lIH0pO1xuXHRcdH1cblxuXHRcdC8vIFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNCArIFx1OTFDRFx1NjYyMFx1NUMwNFx1RkYxQVx1NEUwRVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1NTQwQ1x1NEUwMFx1NkIyMSBtdXRhdGUgXHU1MzlGXHU1QjUwXHU2M0QwXHU0RUE0XHVGRjBDXHU0RTJEXHU5NUY0XHU2MDAxXHU0RTBEXHU4NDNEXHU1NzMwXHUzMDAyXG5cdFx0Ly8gXHU1M0VBXHU1OTA0XHU3NDA2XHU2NTM5XHU1MTk5XHU2MjEwXHU1MjlGXHU3Njg0XHU2NTg3XHU0RUY2XHVGRjA4ZmluYWxDb250ZW50cyBcdTY3MDlcdTY3NjFcdTc2RUVcdUZGMDlcdTIwMTRcdTIwMTRcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY1ODdcdTRFRjZcblx0XHQvLyBcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdTZDQTFcdTY3MDlcdTUzRDhcdTUzMTZcdUZGMENcdTkxQ0RcdTY2MjBcdTVDMDRcdTUzRUFcdTRGMUFcdTYyOEFcdTk1MkVcdTY0MkNcdTUyMzBcdTk1MTlcdThCRUZcdTRGNERcdTdGNkVcdTMwMDJcblx0XHRsZXQgcmVzY3VlQ291bnQgPSAwO1xuXHRcdGxldCByZW1hcENvdW50ID0gMDtcblx0XHRmb3IgKGNvbnN0IFtwYXRoLCBwcmVDb250ZW50XSBvZiBhcHBseS5mcmVzaENvbnRlbnRzKSB7XG5cdFx0XHRjb25zdCBmaW5hbENvbnRlbnQgPSBhcHBseS5maW5hbENvbnRlbnRzLmdldChwYXRoKTtcblx0XHRcdGlmIChmaW5hbENvbnRlbnQgPT09IHVuZGVmaW5lZCkgY29udGludWU7XG5cdFx0XHRjb25zdCBleGlzdGluZyA9IHRoaXMucGx1Z2luLnN0b3JlLmRhdGFbcGF0aF07XG5cdFx0XHRpZiAoIWV4aXN0aW5nKSBjb250aW51ZTtcblx0XHRcdC8vIHdyaXRlcyBcdTc1MjhcdTY3MDBcdTdFQzhcdTVCOUVcdTk2NDVcdTUxOTlcdTUxNjVcdTk1MkVcdTUzQ0FcdTUxNzZcdTg4NENcdTUzRjdcdUZGMDhcdTRFMEUgZWRpdHMgXHU1NDBDXHU1M0UzXHU1Rjg0XHVGRjA5XHVGRjFBXG5cdFx0XHQvLyBcdTYyNkJcdTYzQ0ZcdTRFMTZcdTc1NENcdTRFMEVcdTY3MDBcdTdFQzhcdTRFMTZcdTc1NENcdTU3Mjggc3RhbGUgXHU1NzNBXHU2NjZGXHU0RTBEXHU1NDBDXHVGRjBDXHU5MDdGXHU4QkE5XHU1RkM1XHU5ODdCXHU2MzA5XHU3NzFGXHU1QjlFXHU1MTk5XHU1MTY1XHUzMDAyXG5cdFx0XHRjb25zdCB3cml0ZXMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdFx0Zm9yIChjb25zdCB3IG9mIHdyaXRlS2V5TGluZXMpIHtcblx0XHRcdFx0aWYgKHcucGF0aCA9PT0gcGF0aCkgd3JpdGVzLnNldCh3LmtleSwgdy5saW5lKTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHJlbWFwcyA9IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMocHJlQ29udGVudCwgZmluYWxDb250ZW50LCBPYmplY3Qua2V5cyhleGlzdGluZyksIHdyaXRlcyk7XG5cdFx0XHRmb3IgKGNvbnN0IHJlbWFwIG9mIHJlbWFwcykge1xuXHRcdFx0XHRjb25zdCBkZXB0aCA9IGFzRGVwdGgoZXhpc3RpbmdbcmVtYXAub2xkS2V5XSk7XG5cdFx0XHRcdGlmICghZGVwdGgpIGNvbnRpbnVlO1xuXHRcdFx0XHRlZGl0cy5wdXNoKHsgcGF0aCwga2V5OiByZW1hcC5vbGRLZXksIGRlcHRoOiBudWxsIH0pO1xuXHRcdFx0XHQvLyByZW1hcC5uZXdLZXkgXHU3NTMxXHU2MjZCXHU2M0NGXHU3QkExXHU3RUJGXHU0RUE3XHU1MUZBXHVGRjBDXHU2NzJDXHU1QzMxXHU2NjJGXHU4OUM0XHU4MzAzXHU1MzE2XHU4OUM0XHU4MzAzXHU5NTJFXHVGRjBDXHU3NkY0XHU2M0E1XHU1MTk5XHU1MTY1XHVGRjFCXG5cdFx0XHRcdC8vIFx1NjVFN1x1OTUyRVx1ODJFNVx1NjYyRlx1NjI0Qlx1NTE5OVx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOGEgIGJcdUZGMDlcdUZGMENcdThGRDlcdTRFMDBcdTZCNjVcdTU0MENcdTY1RjZcdTVCOENcdTYyMTBcdTk1MkVcdTc2ODRcdTg5QzRcdTgzMDNcdTUzMTZcdTMwMDJcblx0XHRcdFx0ZWRpdHMucHVzaCh7IHBhdGgsIGtleTogcmVtYXAubmV3S2V5LCBkZXB0aCB9KTtcblx0XHRcdFx0aWYgKHJlbWFwLnJlc2N1ZSkgcmVzY3VlQ291bnQrKztcblx0XHRcdFx0ZWxzZSByZW1hcENvdW50Kys7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiB7IGVkaXRzLCBza2lwcGVkQ29sbGlzaW9ucywgcmVzY3VlQ291bnQsIHJlbWFwQ291bnQgfTtcblx0fVxuXG5cdG9uQ2xvc2UoKTogdm9pZCB7XG5cdFx0dGhpcy5jb250ZW50RWwuZW1wdHkoKTtcblx0fVxufVxuIiwgIi8qKlxuICogTGl2ZSBQcmV2aWV3XHVGRjA4XHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHVGRjA5XHU0RTBBXHU4MjcyXHVGRjFBQ29kZU1pcnJvciA2IFZpZXdQbHVnaW5cdUZGMENcdTYzMDkgQVRYIFx1NjgwN1x1OTg5OFx1ODg0Q1xuICogXHU3Njg0XHU4ODRDXHU3RUE3IGRlY29yYXRpb24gXHU0RTBBXHU4MjcyXHUzMDAyXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHU0RTAwXHU2QjIxXHU0RUU1XHU2QjYzXHU3ODZFXHU1OTA0XHU3NDA2IGZyb250bWF0dGVyL1x1NEVFM1x1NzgwMVx1NTZGNFx1NjgwRlxuICogXHU0RTBFXHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU1RThGXHVGRjFCXHU2MjZCXHU2M0NGXHU5MDNCXHU4RjkxXHU0RTBFIG1hcmtkb3duLXNjYW4udHMgXHU1NDBDXHU2RTkwXHU0RjQ2XHU0RTBEXHU0RjlEXHU4RDU2XHU2NTg3XHU0RUY2IElPXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgeyBSYW5nZVNldEJ1aWxkZXIsIFN0YXRlRWZmZWN0LCBTdGF0ZUZpZWxkIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgdHlwZSB7IERlY29yYXRpb25TZXQsIFBsdWdpblZhbHVlLCBWaWV3VXBkYXRlIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB7IERlY29yYXRpb24sIEVkaXRvclZpZXcsIFZpZXdQbHVnaW4gfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aCB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5BdHhMaW5lcyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcblxuLyoqIFx1NjU3MFx1NjM2RVx1NUZFQlx1NzE2N1x1NzI0OFx1NjcyQ1x1RkYxQVx1NTE5OVx1NTE2NS9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTU0MEVcdTkwMTJcdTU4OUVcdUZGMENcdTlBNzFcdTUyQThcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZERhdGFWZXJzaW9uRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bWJlcj4oKTtcblxuLyoqIFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1ODlFM1x1Njc5MFx1N0YxM1x1NUI1OFx1NTkzMVx1NjU0OFx1NEZFMVx1NTNGN1x1RkYxQVx1NTIwN1x1NjM2Mlx1N0IxNFx1OEJCMC9cdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTg5RTZcdTUzRDFcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTVGNTNcdTUyNERcdTY1ODdcdTRFRjZcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZEludmFsaWRhdGVQYXRoRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bGw+KCk7XG5cbmV4cG9ydCB0eXBlIExvb2t1cERlcHRoRm4gPSAocGF0aDogc3RyaW5nLCBub3JtYWxpemVkVGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpID0+IERlcHRoIHwgbnVsbDtcbmV4cG9ydCB0eXBlIFBhdGhGb3JWaWV3Rm4gPSAodmlldzogRWRpdG9yVmlldykgPT4gc3RyaW5nIHwgbnVsbDtcblxuaW50ZXJmYWNlIFNjYW5Db25maWcge1xuXHRsb29rdXBEZXB0aDogTG9va3VwRGVwdGhGbjtcblx0cGF0aEZvclZpZXc6IFBhdGhGb3JWaWV3Rm47XG59XG5cbmNvbnN0IHZlcnNpb25GaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkRGF0YVZlcnNpb25FZmZlY3QpKSByZXR1cm4gZWZmZWN0LnZhbHVlO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuY29uc3QgaW52YWxpZGF0ZUZpZWxkID0gU3RhdGVGaWVsZC5kZWZpbmU8bnVtYmVyPih7XG5cdGNyZWF0ZTogKCkgPT4gMCxcblx0dXBkYXRlKHZhbHVlLCB0cikge1xuXHRcdGZvciAoY29uc3QgZWZmZWN0IG9mIHRyLmVmZmVjdHMpIHtcblx0XHRcdGlmIChlZmZlY3QuaXMocmRJbnZhbGlkYXRlUGF0aEVmZmVjdCkpIHJldHVybiB2YWx1ZSArIDE7XG5cdFx0fVxuXHRcdHJldHVybiB2YWx1ZTtcblx0fSxcbn0pO1xuXG5jb25zdCBpbnRlbnNpdmVMaW5lID0gRGVjb3JhdGlvbi5saW5lKHsgY2xhc3M6IFwicmQtaW50ZW5zaXZlXCIgfSk7XG5jb25zdCBza2ltTGluZSA9IERlY29yYXRpb24ubGluZSh7IGNsYXNzOiBcInJkLXNraW1cIiB9KTtcblxuLyoqXG4gKiBcdTc1MjhcdTUxNzFcdTRFQUJcdTc2ODQgc2NhbkF0eExpbmVzIFx1NjI2Qlx1NjNDRiBDTSBUZXh0IFx1NUU3Nlx1NEVBN1x1NTFGQVx1NjgwN1x1OTg5OFx1ODg0Q1x1ODhDNVx1OTk3MFx1MzAwMlxuICogb2NjdXJyZW5jZSBcdTVGQzVcdTk4N0JcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMENcdTU2RTBcdTZCNjRcdTYyNkJcdTYzQ0ZcdTgzMDNcdTU2RjRcdTY2MkZcdTY1NzRcdTRFMkFcdTY1ODdcdTY4NjNcdTgwMENcdTk3NUVcdTUzRUZcdTg5QzZcdTUzM0FcdUZGMUJcbiAqIFx1NjgwN1x1OTg5OFx1ODg0Q1x1NTNFQVx1NjcwOVx1ODhDNVx1OTk3MFx1OEY5M1x1NTFGQVx1NzY4NFx1ODg0Q1x1NjU3MFx1NjYyRlx1NjgwN1x1OTg5OFx1OTFDRlx1N0VBN1x1RkYwQ1x1NTkyN1x1NjU4N1x1Njg2M1x1NjIxMFx1NjcyQ1x1NTNFRlx1NjNBNVx1NTNEN1x1MzAwMlxuICovXG5mdW5jdGlvbiBidWlsZERlY29yYXRpb25zKHZpZXc6IEVkaXRvclZpZXcsIGNvbmZpZzogU2NhbkNvbmZpZyk6IERlY29yYXRpb25TZXQge1xuXHRjb25zdCBkb2MgPSB2aWV3LnN0YXRlLmRvYztcblx0Y29uc3QgcGF0aCA9IGNvbmZpZy5wYXRoRm9yVmlldyh2aWV3KTtcblx0Y29uc3QgYnVpbGRlciA9IG5ldyBSYW5nZVNldEJ1aWxkZXI8RGVjb3JhdGlvbj4oKTtcblx0aWYgKCFwYXRoKSByZXR1cm4gYnVpbGRlci5maW5pc2goKTtcblxuXHRjb25zdCBoZWFkaW5ncyA9IHNjYW5BdHhMaW5lcyhkb2MubGluZXMsIChpKSA9PiBkb2MubGluZShpICsgMSkudGV4dCk7XG5cdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdGZvciAoY29uc3QgaGVhZGluZyBvZiBoZWFkaW5ncykge1xuXHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChoZWFkaW5nLm5vcm1hbGl6ZWQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0Y29uc3QgZGVwdGggPSBjb25maWcubG9va3VwRGVwdGgocGF0aCwgaGVhZGluZy5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRpZiAoZGVwdGggIT09IFwiaW50ZW5zaXZlXCIgJiYgZGVwdGggIT09IFwic2tpbVwiKSBjb250aW51ZTtcblx0XHQvLyBDTSBcdTg4NENcdTUzRjcgMS1iYXNlZFx1RkYwQ1x1NjI2Qlx1NjNDRlx1N0QyMlx1NUYxNSAwLWJhc2VkXHUzMDAyXG5cdFx0Y29uc3QgbGluZSA9IGRvYy5saW5lKGhlYWRpbmcubGluZSArIDEpO1xuXHRcdGJ1aWxkZXIuYWRkKGxpbmUuZnJvbSwgbGluZS5mcm9tLCBkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIiA/IGludGVuc2l2ZUxpbmUgOiBza2ltTGluZSk7XG5cdH1cblx0cmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkaW5nRGVwdGhFeHRlbnNpb24oY29uZmlnOiBTY2FuQ29uZmlnKTogRXh0ZW5zaW9uIHtcblx0Y29uc3QgcGx1Z2luID0gVmlld1BsdWdpbi5mcm9tQ2xhc3MoXG5cdFx0Y2xhc3MgaW1wbGVtZW50cyBQbHVnaW5WYWx1ZSB7XG5cdFx0XHRkZWNvcmF0aW9uczogRGVjb3JhdGlvblNldDtcblx0XHRcdHByaXZhdGUgYnVpbHRWZXJzaW9uID0gLTE7XG5cdFx0XHRwcml2YXRlIGJ1aWx0SW52YWxpZGF0aW9uID0gLTE7XG5cblx0XHRcdGNvbnN0cnVjdG9yKHZpZXc6IEVkaXRvclZpZXcpIHtcblx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh2aWV3KTtcblx0XHRcdH1cblxuXHRcdFx0dXBkYXRlKHVwZGF0ZTogVmlld1VwZGF0ZSk6IHZvaWQge1xuXHRcdFx0XHRjb25zdCB2ZXJzaW9uID0gdXBkYXRlLnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdGNvbnN0IGludmFsaWRhdGlvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZChpbnZhbGlkYXRlRmllbGQpO1xuXHRcdFx0XHRpZiAoXG5cdFx0XHRcdFx0dXBkYXRlLmRvY0NoYW5nZWQgfHxcblx0XHRcdFx0XHR2ZXJzaW9uICE9PSB0aGlzLmJ1aWx0VmVyc2lvbiB8fFxuXHRcdFx0XHRcdGludmFsaWRhdGlvbiAhPT0gdGhpcy5idWlsdEludmFsaWRhdGlvblxuXHRcdFx0XHQpIHtcblx0XHRcdFx0XHR0aGlzLmRlY29yYXRpb25zID0gdGhpcy5yZWJ1aWxkKHVwZGF0ZS52aWV3KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXG5cdFx0XHRwcml2YXRlIHJlYnVpbGQodmlldzogRWRpdG9yVmlldyk6IERlY29yYXRpb25TZXQge1xuXHRcdFx0XHR0aGlzLmJ1aWx0VmVyc2lvbiA9IHZpZXcuc3RhdGUuZmllbGQodmVyc2lvbkZpZWxkKTtcblx0XHRcdFx0dGhpcy5idWlsdEludmFsaWRhdGlvbiA9IHZpZXcuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0cmV0dXJuIGJ1aWxkRGVjb3JhdGlvbnModmlldywgY29uZmlnKTtcblx0XHRcdH1cblx0XHR9LFxuXHRcdHsgZGVjb3JhdGlvbnM6ICh2KSA9PiB2LmRlY29yYXRpb25zIH0sXG5cdCk7XG5cdHJldHVybiBbdmVyc2lvbkZpZWxkLCBpbnZhbGlkYXRlRmllbGQsIHBsdWdpbl07XG59XG4iLCAiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1N0VBRlx1OTAzQlx1OEY5MVx1NjgzOFx1NUZDM1x1RkYxQVx1NjU3MFx1NjM2RVx1NkEyMVx1NTc4Qlx1MzAwMVx1ODlDNFx1ODMwM1x1NTMxNlx1MzAwMVx1OTUyRVx1ODlFM1x1Njc5MFx1MzAwMVx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHUzMDAxXG4gKiBcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDJcdTRFMERcdTRGOURcdThENTYgT2JzaWRpYW4gLyBET01cdUZGMENcdTUzRUZcdTUzNTVcdTZENEJcdTMwMDJcbiAqL1xuXG5leHBvcnQgdHlwZSBEZXB0aCA9IFwiaW50ZW5zaXZlXCIgfCBcInNraW1cIjtcblxuLyoqXG4gKiBcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIChcdTY4MDdcdTk4OThcdTk1MkUgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMDJcdTY4MDdcdTk4OThcdTk1MkVcdTRFM0FcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdUZGMENcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTVFMjYgYCNOYCBcdTU0MEVcdTdGMDBcdTMwMDJcbiAqIFx1NTAzQ1x1N0M3Qlx1NTc4Qlx1NjYyRiB1bmtub3duIFx1ODAwQ1x1NEUwRFx1NjYyRiBEZXB0aFx1RkYxQVx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1NTcyOFx1NTE4NVx1NUI1OFx1NEUwRVx1NTE5OVx1NTZERVx1NEUyRFx1RkYwQ1xuICogXHU0RTBEXHU4OEFCXHU5NzU5XHU5RUQ4XHU0RTIyXHU1RjAzXHVGRjA4XHU0RTIyXHU1OTMxXHU3QjQ5XHU0RThFXHU2M0QyXHU0RUY2XHU2NkZGXHU3NTI4XHU2MjM3XHU1MjIwXHU2NTcwXHU2MzZFXHVGRjA5XHVGRjFCXHU4QkZCXHU1M0Q2L1x1NkUzMlx1NjdEM1x1OEZCOVx1NzU0Q1x1NzUyOCBhc0RlcHRoIFx1NjgyMVx1OUE4Q1x1MzAwMlxuICovXG5leHBvcnQgdHlwZSBEZXB0aERhdGEgPSBSZWNvcmQ8c3RyaW5nLCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj47XG5cbmV4cG9ydCBjb25zdCBERVBUSF9DWUNMRTogKERlcHRoIHwgbnVsbClbXSA9IFtudWxsLCBcImludGVuc2l2ZVwiLCBcInNraW1cIl07XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTZcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdUZGMUFcdTUzOEJcdTdGMjlcdTYyNDBcdTY3MDlcdThGREVcdTdFRURcdTdBN0FcdTc2N0RcdTRFM0FcdTUzNTVcdTRFMkFcdTdBN0FcdTY4M0NcdTVFNzZcdTUzQkJcdTk5OTZcdTVDM0VcdTdBN0FcdTc2N0RcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVXaGl0ZXNwYWNlKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBzLnJlcGxhY2UoL1xccysvZywgXCIgXCIpLnRyaW0oKTtcbn1cblxuLyoqXG4gKiBIVE1MIFx1NUI5RVx1NEY1M1x1ODlFM1x1NzgwMVx1RkYxQVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiB0ZXh0Q29udGVudCBcdTkxQ0MgYCZhbXA7YCBcdTY2MkYgYCZgXHVGRjBDXG4gKiBcdTgwMENcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvbWV0YWRhdGFDYWNoZSBcdTY2MkZcdTZFOTBcdTY1ODdcdTY3MkNcdTIwMTRcdTIwMTRcdTk1MkVcdTdBN0FcdTk1RjRcdTVGQzVcdTk4N0JcdTdFREZcdTRFMDBcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1N0IxNFx1OEJCMFx1NjgwN1x1OTg5OFx1OTFDQ1x1NUI5RVx1OTY0NVx1NTFGQVx1NzNCMFx1NzY4NFx1NUUzOFx1ODlDMVx1NTQ3RFx1NTQwRFx1NUI5RVx1NEY1M1x1NEUwRVx1NjU3MFx1NTAzQ1x1NUI5RVx1NEY1M1x1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gZGVjb2RlSHRtbEVudGl0aWVzKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdC8vICZhbXA7IFx1NUZDNVx1OTg3Qlx1NjcwMFx1NTQwRVx1ODlFM1x1NzgwMVx1RkYxQVx1NTQyNlx1NTIxOSBgJmFtcDtsdDtgXHVGRjA4XHU2RTkwXHU2NTg3XHU2NzJDXHU5MUNDXHU4ODY4XHU3OTNBXHU1QjU3XHU5NzYyIFwiJmx0O1wiXHVGRjA5XG5cdC8vIFx1NEYxQVx1ODhBQlx1OEZERVx1NzNBRlx1ODlFM1x1NzgwMVx1NjIxMCBcIjxcIlx1MjAxNFx1MjAxNFx1NTM1NVx1OTA0RFx1OEJFRFx1NEU0OVx1NEUwQlx1NUI4M1x1NUU5NFx1OEJFNVx1NTA1Q1x1NTcyOCBcIiZsdDtcIlx1MzAwMlxuXHRyZXR1cm4gc1xuXHRcdC5yZXBsYWNlKC8mbHQ7L2csIFwiPFwiKVxuXHRcdC5yZXBsYWNlKC8mZ3Q7L2csIFwiPlwiKVxuXHRcdC5yZXBsYWNlKC8mcXVvdDsvZywgJ1wiJylcblx0XHQucmVwbGFjZSgvJiMzOTt8JmFwb3M7L2csIFwiJ1wiKVxuXHRcdC5yZXBsYWNlKC8mIyhcXGQrKTsvZywgKF8sIG4pID0+IHtcblx0XHRcdGNvbnN0IGNvZGUgPSBwYXJzZUludChuLCAxMCk7XG5cdFx0XHRyZXR1cm4gY29kZSA+PSAwICYmIGNvZGUgPD0gMHgxMGZmZmYgPyBTdHJpbmcuZnJvbUNvZGVQb2ludChjb2RlKSA6IF87XG5cdFx0fSlcblx0XHQucmVwbGFjZSgvJm5ic3A7L2csIFwiIFwiKVxuXHRcdC5yZXBsYWNlKC8mYW1wOy9nLCBcIiZcIik7XG59XG5cbi8qKlxuICogXHU1MjY1XHU3OUJCXHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NjgwN1x1OEJCMFx1RkYwQ1x1OTAzQ1x1OEZEMVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBET00gXHU3Njg0IHRleHRDb250ZW50XHUyMDE0XHUyMDE0XG4gKiBcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU1MzlGXHU1OUNCXHU2RTkwXHU3ODAxXHU2NTg3XHU2NzJDXHVGRjBDXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU2RTMyXHU2N0QzXHU1NDBFXHU2NTg3XHU2NzJDXHVGRjBDXG4gKiBcdTRFMjRcdThGQjlcdTVGQzVcdTk4N0JcdTY1MzZcdTY1NUJcdTUyMzBcdTU0MENcdTRFMDBcdTRFMkFcdTk1MkVcdUZGMENcdTU0MjZcdTUyMTkgYCMjICoqQSoqYCBcdThGRDlcdTdDN0JcdTY4MDdcdTk4OThcdThERThcdTZBMjFcdTVGMEZcdTUzMzlcdTkxNERcdTRFMERcdTRFMEFcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1NUUzOFx1ODlDMVx1NUYzQVx1OEMwMy9cdTk0RkVcdTYzQTUvXHU0RUUzXHU3ODAxL1x1OUFEOFx1NEVBRS9cdTUyMjBcdTk2NjRcdTdFQkZcdUZGMUJIVE1MIFx1NjgwN1x1N0I3RVx1N0I0OVx1Njc4MVx1N0FFRlx1OEY5M1x1NTE2NVx1NjMwOVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBJbmxpbmVNYXJrZG93bihzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRsZXQgb3V0ID0gcztcblx0Zm9yIChsZXQgcGFzcyA9IDA7IHBhc3MgPCA0OyBwYXNzKyspIHtcblx0XHRjb25zdCBwcmV2ID0gb3V0O1xuXHRcdG91dCA9IG91dFxuXHRcdFx0Ly8gXHU1NkZFXHU3MjQ3XHU0RTBFXHU5NEZFXHU2M0E1XHVGRjFBIVthbHRdKHVybCkgXHUyMTkyIGFsdFx1RkYxQlt0ZXh0XSh1cmwpIFx1MjE5MiB0ZXh0XG5cdFx0XHQucmVwbGFjZSgvIVxcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTVGMTVcdTc1MjhcdTVGMEZcdTk0RkVcdTYzQTVcdUZGMUFbdGV4dF1bcmVmXSBcdTIxOTIgdGV4dFxuXHRcdFx0LnJlcGxhY2UoL1xcWyhbXlxcXV0qKVxcXVxcW1teXFxdXSpcXF0vZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU4ODRDXHU1MTg1XHU0RUUzXHU3ODAxXHVGRjA4XHU0RUZCXHU2MTBGXHU5NTdGXHU1RUE2XHU1M0NEXHU1RjE1XHU1M0Y3XHU0RTMyXHVGRjA5XG5cdFx0XHQucmVwbGFjZSgvYCsoW15gXSo/KWArL2csIFwiJDFcIilcblx0XHRcdC8vIFx1NUYzQVx1OEMwM1x1RkYxQVx1NjcwMFx1NTE4NVx1NUM0Mlx1NTE0OFx1NTI2NVx1RkYwQ1x1NUZBQVx1NzNBRlx1NTkwNFx1NzQwNlx1NUQ0Q1x1NTk1N1xuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKlxcKihbXipdKylcXCpcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKihbXipdKylcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKihbXipdKylcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fXyhbXl9dKylfX18vZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fKFteX10rKV9fL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC8oPzwhW1xcd10pXyhbXl9dKylfKD8hW1xcd10pL2csIFwiJDFcIilcblx0XHRcdC8vIFx1OUFEOFx1NEVBRVx1NEUwRVx1NTIyMFx1OTY2NFx1N0VCRlxuXHRcdFx0LnJlcGxhY2UoLz09KFtePV0rKT09L2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9+fihbXn5dKyl+fi9nLCBcIiQxXCIpO1xuXHRcdGlmIChvdXQgPT09IHByZXYpIGJyZWFrO1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTYgKyBcdTUyNjVcdTg4NENcdTUxODVcdTY4MDdcdThCQjAgKyBcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDFcdTc2ODRcdTVCOENcdTY1NzRcdTk1MkVcdTdCQTFcdTdFQkZcdUZGMUFcdTYyNDBcdTY3MDlcdTUzMzlcdTkxNEQvXHU1MTk5XHU1MTY1XHU4REVGXHU1Rjg0XHU1MTcxXHU3NTI4XHU4RkQ5XHU0RTAwXHU0RTJBXHU1MUZEXHU2NTcwXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplSGVhZGluZ0tleShzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRyZXR1cm4gbm9ybWFsaXplV2hpdGVzcGFjZShkZWNvZGVIdG1sRW50aXRpZXMoc3RyaXBJbmxpbmVNYXJrZG93bihzKSkpO1xufVxuXG4vKiogIG51bGwtXHU1MzlGXHU1NzhCXHU1QkY5XHU4QzYxXHVGRjFBXHU2RTA1XHU1MzU1XHU5NTJFXHU1M0VGXHU0RUU1XHU2NjJGXHU0RUZCXHU2MTBGXHU3NTI4XHU2MjM3XHU2NTg3XHU2NzJDXHVGRjA4XHU1NDJCIF9fcHJvdG9fX1x1RkYwOVx1RkYwQ1x1NjY2RVx1OTAxQVx1NUJGOVx1OEM2MVx1NUI1N1x1OTc2Mlx1OTFDRlx1NEYxQVx1ODhBQlx1NTQxRVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVtcHR5UmVjb3JkPFY+KCk6IFJlY29yZDxzdHJpbmcsIFY+IHtcblx0cmV0dXJuIE9iamVjdC5jcmVhdGUobnVsbCkgYXMgUmVjb3JkPHN0cmluZywgVj47XG59XG5cbi8qKiBcdTZERjFcdTYyRjdcdThEMUQgRGVwdGhEYXRhIFx1NEUzQSBudWxsLVx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsb25lRGVwdGhEYXRhKGRhdGE6IERlcHRoRGF0YSk6IERlcHRoRGF0YSB7XG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGNvbnN0IGNvcHkgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSBjb3B5W2tleV0gPSBkZXB0aDtcblx0XHRvdXRbcGF0aF0gPSBjb3B5O1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IE9DQ19TVUZGSVggPSAvXiguKj8pKD86IyhcXGQrKSkkLztcblxuLyoqXG4gKiBcdTYyOEFcdTZFMDVcdTUzNTVcdTk1MkVcdTg5RTNcdTY3OTBcdTRFM0EgeyB0ZXh0LCBvY2N1cnJlbmNlIH1cdTMwMDJcbiAqIGtub3duTm9ybXNcdUZGMUFcdThCRTVcdTY1ODdcdTRFRjZcdTYyNDBcdTY3MDlcdTY4MDdcdTk4OThcdUZGMDhcdTg5QzRcdTgzMDNcdTUzMTZcdTU0MEVcdUZGMDlcdTc2ODRcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdTMwMDJcbiAqIFx1ODlDNFx1NTIxOVx1RkYxQVxuICogIDEuIFx1OTUyRVx1NjU3NFx1NEY1M1x1ODBGRFx1NzZGNFx1NjNBNVx1NTMzOVx1OTE0RFx1NjdEMFx1NEUyQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NjVGNlx1RkYwQ1x1NjMwOVx1NUI1N1x1OTc2Mlx1OTUyRVx1NTkwNFx1NzQwNlx1RkYwOG9jY3VycmVuY2UgMVx1RkYwOVx1MjAxNFx1MjAxNFxuICogICAgIFx1N0IxNFx1OEJCMFx1OTFDQ1x1NzcxRlx1NzY4NFx1NUI1OFx1NTcyOFx1MzAwQ3h4IzJcdTMwMERcdThGRDlcdTY4MzdcdTc2ODRcdTY4MDdcdTk4OThcdTY1RjZcdTRGMThcdTUxNDhcdTVCNTdcdTk3NjJcdTUzMzlcdTkxNERcdUZGMUJcbiAqICAyLiBcdTU0MjZcdTUyMTlcdTgyRTVcdTk1MkVcdTRFRTUgYCM8XHU2NTcwXHU1QjU3PmAgXHU3RUQzXHU1QzNFXHVGRjBDXHU1MjY1XHU2Mzg5XHU1NDBFXHU3RjAwXHVGRjBDXHU2NTcwXHU1QjU3XHU1MzczXHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjFCXG4gKiAgMy4gXHU1NDI2XHU1MjE5XHU2MzA5XHU4OEY4XHU2NTg3XHU2NzJDXHU1OTA0XHU3NDA2XHVGRjBDb2NjdXJyZW5jZSAxXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlRW50cnlLZXkoXG5cdGtleTogc3RyaW5nLFxuXHRrbm93bk5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogeyB0ZXh0OiBzdHJpbmc7IG9jY3VycmVuY2U6IG51bWJlciB9IHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uoa2V5KTtcblx0Y29uc3QgbSA9IE9DQ19TVUZGSVguZXhlYyhub3JtKTtcblx0aWYgKG0pIHtcblx0XHRjb25zdCBiYXNlID0gbm9ybWFsaXplV2hpdGVzcGFjZShtWzFdKTtcblx0XHRjb25zdCBuID0gcGFyc2VJbnQobVsyXSwgMTApO1xuXHRcdC8vIFx1NkQ4OFx1NkI2N1x1ODlDNFx1NTIxOVx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdTk3NTlcdTlFRDhcdTk1MTlcdTdFRDFcdTRFMERcdTUzRUZcdTYzQTVcdTUzRDdcdUZGMDlcdUZGMUFcblx0XHQvLyBcdTU0MEVcdTdGMDBcdTU3RkFcdTY1NzBcdTU3MjhcdTY1ODdcdTRFRjZcdTRFMkRcdTVCNThcdTU3MjhcdTY1RjZcdUZGMENgeCNOYCBcdTZDMzhcdThGRENcdTYzMDlcdTMwMEN4IFx1NzY4NFx1N0IyQyBOIFx1NkIyMVx1NTFGQVx1NzNCMFx1MzAwRFx1ODlFM1x1Njc5MFx1MjAxNFx1MjAxNFxuXHRcdC8vIFx1NTM3M1x1NEY3Rlx1NjU4N1x1NEVGNlx1OTFDQ1x1NjA3MFx1NTk3RFx1NjcwOVx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NTNFQiB4I05cdTMwMDJcdThGRDlcdTRGRERcdThCQzFcdThGQzFcdTc5RkIvXHU1NDdEXHU0RUU0XHU1MTk5XHU1MTY1XHU3Njg0XHU5NTJFXG5cdFx0Ly8gXHU2QzM4XHU0RTBEXHU3RUQxXHU5NTE5XHU1QkY5XHU4QzYxXHVGRjFCXHU0RUUzXHU0RUY3XHU2NjJGXHUzMDBDXHU1QjU3XHU5NzYyIHgjTiBcdTY4MDdcdTk4OThcdTRFMEVcdTkxQ0RcdTU5MEQgeCBcdTUxNzFcdTVCNThcdTMwMERcdTY1RjZcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcblx0XHQvLyBcdTY1RTBcdTZDRDVcdTc1MjhcdTk1MkVcdTg4NjhcdTc5M0FcdUZGMDhcdThGQzFcdTc5RkJcdTVDNDJcdTY4QzBcdTZENEJcdTVFNzZcdThCNjZcdTU0NEFcdUZGMENcdTc1MjhcdTYyMzdcdTk3MDBcdTY1MzlcdTY4MDdcdTk4OThcdTkwN0ZcdTVGMDBcdUZGMDlcdTMwMDJcblx0XHRpZiAoYmFzZS5sZW5ndGggPiAwICYmIG4gPj0gMiAmJiBrbm93bk5vcm1zLmhhcyhiYXNlKSkge1xuXHRcdFx0cmV0dXJuIHsgdGV4dDogYmFzZSwgb2NjdXJyZW5jZTogbiB9O1xuXHRcdH1cblx0fVxuXHRpZiAoa25vd25Ob3Jtcy5oYXMobm9ybSkpIHtcblx0XHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG5cdH1cblx0cmV0dXJuIHsgdGV4dDogbm9ybSwgb2NjdXJyZW5jZTogMSB9O1xufVxuXG4vKiogXHU3NTFGXHU2MjEwXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjFBXHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHU0RTBEXHU1RTI2XHU1NDBFXHU3RjAwXHVGRjBDXHU3QjJDIE4gXHU2QjIxXHVGRjA4Tlx1MjI2NTJcdUZGMDlcdTVFMjYgYCNOYFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5S2V5Rm9yKHRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogc3RyaW5nIHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCk7XG5cdHJldHVybiBvY2N1cnJlbmNlID49IDIgPyBgJHtub3JtfSMke29jY3VycmVuY2V9YCA6IG5vcm07XG59XG5cbi8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTU0MDhcdTZDRDVcdTY1RjZcdThGRDRcdTU2REVcdTVCODNcdUZGMENcdTU0MjZcdTUyMTkgbnVsbFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFzRGVwdGgodjogdW5rbm93bik6IERlcHRoIHwgbnVsbCB7XG5cdHJldHVybiB2ID09PSBcImludGVuc2l2ZVwiIHx8IHYgPT09IFwic2tpbVwiID8gdiA6IG51bGw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFyc2VkRGVwdGhGaWxlIHtcblx0LyoqIFx1ODlFM1x1Njc5MFx1NTFGQVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYxQlx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NjMwOSBpbnRlbnNpdmUgXHU1MzYwXHU0RjREXHU0RkREXHU3NTU5XHVGRjA4XHU5NTJFXHU0RTBEXHU0RTIyXHVGRjA5XHVGRjBDXHU2RTMyXHU2N0QzXHU1QzQyXHU1RkZEXHU3NTY1XHUzMDAyICovXG5cdGRhdGE6IERlcHRoRGF0YTtcblx0LyoqIEpTT04gXHU4QkVEXHU2Q0Q1XHU5NTE5XHU4QkVGXHU2MjE2XHU2ODM5XHU3RUQzXHU2Nzg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjFCbnVsbCBcdTg4NjhcdTc5M0FcdTg5RTNcdTY3OTBcdTYyMTBcdTUyOUZcdTMwMDIgKi9cblx0ZXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdTZFMDVcdTUzNTVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NzUyOFx1NEU4RVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1NUJCRFx1NUJCOVx1ODlFM1x1Njc5MCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUFcdTRFRkJcdTRGNTVcdTVGMDJcdTVFMzhcdTkwRkRcdTg0M0RcdTUxNjUgZXJyb3JcdUZGMENcdTdFRERcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZURlcHRoRmlsZShyYXc6IHN0cmluZyk6IFBhcnNlZERlcHRoRmlsZSB7XG5cdGxldCBwYXJzZWQ6IHVua25vd247XG5cdHRyeSB7XG5cdFx0cGFyc2VkID0gSlNPTi5wYXJzZShyYXcpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBgSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWAsIGludmFsaWREZXB0aEtleXM6IFtdIH07XG5cdH1cblx0aWYgKHR5cGVvZiBwYXJzZWQgIT09IFwib2JqZWN0XCIgfHwgcGFyc2VkID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkocGFyc2VkKSkge1xuXHRcdHJldHVybiB7IGRhdGE6IHt9LCBlcnJvcjogXCJcdTY4MzlcdTgyODJcdTcwQjlcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIFx1NjgwN1x1OTg5OFx1NkUwNVx1NTM1NVwiLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSB9O1xuXHR9XG5cdGNvbnN0IGRhdGE6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIERlcHRoPj4oKTtcblx0Y29uc3QgaW52YWxpZERlcHRoS2V5czogc3RyaW5nW10gPSBbXTtcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMocGFyc2VkIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuXHRcdGlmICh0eXBlb2YgZW50cmllcyAhPT0gXCJvYmplY3RcIiB8fCBlbnRyaWVzID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkoZW50cmllcykpIHtcblx0XHRcdHJldHVybiB7XG5cdFx0XHRcdGRhdGE6IHt9LFxuXHRcdFx0XHRlcnJvcjogYFx1MzAwQyR7cGF0aH1cdTMwMERcdTc2ODRcdTUwM0NcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZS9za2ltYCxcblx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHR9O1xuXHRcdH1cblx0XHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQVx1OTUyRVx1NTNFRlx1NEVFNVx1NjYyRlx1NEVGQlx1NjEwRlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwOFx1NTQyQiBfX3Byb3RvX19cdUZGMDlcdUZGMENcblx0XHQvLyBcdTY2NkVcdTkwMUFcdTVCRjlcdThDNjFcdTVCNTdcdTk3NjJcdTkxQ0ZcdThENEJcdTUwM0NcdTRGMUFcdTg4QUJcdTUzOUZcdTU3OEJcdTk0RkVcdTU0MUVcdTYzODlcdTMwMDJcblx0XHRjb25zdCBjbGVhbkVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGNvbnN0IHNlZW5Ob3JtcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdFx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdGNvbnN0IGRlcHRoID0gKGVudHJpZXMgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tleV07XG5cdFx0XHQvLyBcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdUZGMUFcdTZFMzJcdTY3RDNcdTVDNDJcdTVGRkRcdTc1NjVcdTVCODNcdUZGMDhhc0RlcHRoIFx1NEUzQSBudWxsXHVGRjA5XHVGRjBDXG5cdFx0XHQvLyBcdTRGNDZcdTk1MkVcdTRFMEVcdTUzOUZcdTUwM0NcdTRFMERcdTRFMjJcdUZGMENcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTYyRkNcdTUxOTlcdTU0MEVcdTUyMTJcdTUyMDZcdTgxRUFcdTUyQThcdTYwNjJcdTU5MERcdTMwMDJcblx0XHRcdGNsZWFuRW50cmllc1trZXldID0gZGVwdGg7XG5cdFx0XHRpZiAoIWFzRGVwdGgoZGVwdGgpKSBpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9YCk7XG5cdFx0XHQvLyBcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdTY4QzBcdTZENEJcdUZGMUFhIFx1NEUwRSBhXHUyNDIzXHUyNDIzIFx1OTUyRVx1NUU4Rlx1NEUwRFx1NTQwQ1x1NEY0Nlx1NjdFNVx1NTQwQ1x1NEUwMFx1NEUyQVx1NjgwN1x1OTg5OFx1RkYwQ1xuXHRcdFx0Ly8gXHU3NTFGXHU2NTQ4XHU3Njg0XHU2NjJGXHU1NDBFXHU4MDA1XHU0RTE0XHU2MzkyXHU1RThGXHU1RThGXHU1MjE3XHU1MzE2XHU0RjFBXHU2M0E5XHU3NkQ2XHU3MEVEXHU2NkY0XHU2NUIwXHUyMDE0XHUyMDE0XHU1RkM1XHU5ODdCXHU2M0QwXHU3OTNBXHU0RkVFXHU1OTBEXHUzMDAyXG5cdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZShrZXkpO1xuXHRcdFx0Y29uc3QgcHJpb3IgPSBzZWVuTm9ybXMuZ2V0KG5vcm0pO1xuXHRcdFx0aWYgKHByaW9yICE9PSB1bmRlZmluZWQgJiYgcHJpb3IgIT09IGtleSkge1xuXHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9XHVGRjA4XHU0RTBFXHUzMDBDJHtwcmlvcn1cdTMwMERcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdUZGMENcdTU0MEVcdTgwMDVcdTc1MUZcdTY1NDhcdUZGMDlgKTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdHNlZW5Ob3Jtcy5zZXQobm9ybSwga2V5KTtcblx0XHRcdH1cblx0XHR9XG5cdFx0ZGF0YVtwYXRoXSA9IGNsZWFuRW50cmllcztcblx0fVxuXHRyZXR1cm4geyBkYXRhLCBlcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5cyB9O1xufVxuXG4vKiogXHU1RThGXHU1MjE3XHU1MzE2XHU0RTNBXHU3QTMzXHU1QjlBXHU2ODNDXHU1RjBGXHVGRjFBXHU5NTJFXHU2MzkyXHU1RThGXHUzMDAxXHU0RTI0XHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHUzMDAxXHU2NzJCXHU1QzNFXHU2MzYyXHU4ODRDXHVGRjBDXHU1MUNGXHU1QzExXHU1NDBDXHU2QjY1XHU1MUIyXHU3QTgxXHU1NjZBXHU5N0YzXHUzMDAyICovXG4vKiogXHU1QjU3XHU3QjI2XHU0RTMyXHU1QjU3XHU1MTc4XHU1RThGXHU2QkQ0XHU4RjgzXHU1NjY4XHVGRjFBXHU1RThGXHU1MjE3XHU1MzE2XHU2MzkyXHU1RThGXHU1M0VBXHU1OTA0XHU3NDA2XHU1QjU3XHU3QjI2XHU0RTMyXHU5NTJFXHVGRjBDXHU1QjU3XHU1MTc4XHU1RThGXHU1MzczXHU5ODg0XHU2NzFGXHU5ODdBXHU1RThGXHUzMDAyICovXG5mdW5jdGlvbiBjb21wYXJlU3RyaW5ncyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG5cdGlmIChhIDwgYikgcmV0dXJuIC0xO1xuXHRpZiAoYSA+IGIpIHJldHVybiAxO1xuXHRyZXR1cm4gMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNlcmlhbGl6ZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBzdHJpbmcge1xuXHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQV9fcHJvdG9fXyBcdTRGNUNcdTRFM0FcdThERUZcdTVGODRcdTk1MkUvXHU2ODA3XHU5ODk4XHU5NTJFXHU2NUY2XHU2NjZFXHU5MDFBXHU1QkY5XHU4QzYxXHU0RjFBXHU1NDFFXHU5NTJFXHUzMDAyXG5cdGNvbnN0IHNvcnRlZDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyhkYXRhKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdGNvbnN0IGVudHJpZXMgPSBkYXRhW3BhdGhdO1xuXHRcdGNvbnN0IHNvcnRlZEVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoY29tcGFyZVN0cmluZ3MpKSB7XG5cdFx0XHRzb3J0ZWRFbnRyaWVzW2tleV0gPSBlbnRyaWVzW2tleV07XG5cdFx0fVxuXHRcdHNvcnRlZFtwYXRoXSA9IHNvcnRlZEVudHJpZXM7XG5cdH1cblx0cmV0dXJuIEpTT04uc3RyaW5naWZ5KHNvcnRlZCwgbnVsbCwgMikgKyBcIlxcblwiO1xufVxuXG4vKipcbiAqIFx1NTcyOCBiYXNlIFx1NEUwQVx1NTM5Rlx1NTczMFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQVxuICogIC0gZGVwdGggXHU0RTNBIG51bGwgXHU2NUY2XHU1MjIwXHU5NjY0XHU4QkU1XHU5NTJFXHVGRjBDXHU3QTdBXHU2NTg3XHU0RUY2XHU3Njg0XHU2NzYxXHU3NkVFXHU4ODY4XHU0RTAwXHU1RTc2XHU1MjIwXHU5NjY0XHVGRjFCXG4gKiAgLSBkZXB0aCBcdTk3NUVcdTdBN0FcdTY1RjZcdTUxOTlcdTUxNjVcdUZGMDhcdTg5ODZcdTc2RDZcdTY1RTdcdTUwM0NcdUZGMDlcdTMwMDJcbiAqIFx1NTkxNlx1OTBFOFx1RkYwOE11c2UvXHU1NDBDXHU2QjY1XHVGRjA5XHU1MTk5XHU1MTY1XHU3Njg0XHUzMDAxXHU0RTBEXHU1NzI4IGVkaXRzIFx1OTFDQ1x1NzY4NFx1Njc2MVx1NzZFRVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gYXBwbHlFZGl0cyhcblx0YmFzZTogRGVwdGhEYXRhLFxuXHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG4pOiB2b2lkIHtcblx0Ly8gXHU0RTI0XHU5NjM2XHU2QkI1XHU1RTk0XHU3NTI4XHVGRjFBXHU1MTQ4XHU1MTY4XHU5MEU4XHU1MjIwXHU5NjY0XHUzMDAxXHU1MThEXHU1MTY4XHU5MEU4XHU1MTk5XHU1MTY1XHUzMDAyXG5cdC8vIFx1NEVBNFx1NjZGRlx1NjI2N1x1ODg0Q1x1NEYxQVx1NTcyOFx1OTFDRFx1NjYyMFx1NUMwNFx1OTRGRVx1RkYwOHgjMlx1MjE5MngjM1x1MzAwMXgjM1x1MjE5MngjNFx1RkYwOVx1OTFDQ1x1NjI4QVx1NTIxQVx1NTE5OVx1NTE2NVx1NzY4NFx1NTAzQ1x1NTNDOFx1NTIyMFx1NjM4OVx1MzAwMlxuXHRmb3IgKGNvbnN0IGVkaXQgb2YgZWRpdHMpIHtcblx0XHRpZiAoZWRpdC5kZXB0aCAhPT0gbnVsbCkgY29udGludWU7XG5cdFx0Y29uc3QgZW50cmllcyA9IGJhc2VbZWRpdC5wYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIGNvbnRpbnVlO1xuXHRcdGRlbGV0ZSBlbnRyaWVzW2VkaXQua2V5XTtcblx0XHRpZiAoT2JqZWN0LmtleXMoZW50cmllcykubGVuZ3RoID09PSAwKSBkZWxldGUgYmFzZVtlZGl0LnBhdGhdO1xuXHR9XG5cdGZvciAoY29uc3QgZWRpdCBvZiBlZGl0cykge1xuXHRcdGlmIChlZGl0LmRlcHRoID09PSBudWxsKSBjb250aW51ZTtcblx0XHRpZiAoIWJhc2VbZWRpdC5wYXRoXSkgYmFzZVtlZGl0LnBhdGhdID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRiYXNlW2VkaXQucGF0aF1bZWRpdC5rZXldID0gZWRpdC5kZXB0aDtcblx0fVxufVxuXG4vKipcbiAqIFx1OERFRlx1NUY4NFx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYwOFx1NjU4N1x1NEVGNlx1NjIxNlx1NjU4N1x1NEVGNlx1NTkzOVx1RkYwOVx1RkYxQVx1OEZENFx1NTZERVx1OTFDRFx1NjYyMFx1NUMwNFx1NTQwRVx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1MzAwMlxuICogIC0gXHU3Q0JFXHU3ODZFXHU1NDdEXHU0RTJEIG9sZFBhdGggXHU3Njg0XHU5NTJFXHU2NTM5XHU0RTNBIG5ld1BhdGhcdUZGMUJcbiAqICAtIG9sZFBhdGggXHU2NjJGXHU2NTg3XHU0RUY2XHU1OTM5XHU2NUY2XHVGRjA4XHU5NTJFXHU0RUU1IGBvbGRQYXRoL2AgXHU1RjAwXHU1OTM0XHVGRjA5XHVGRjBDXHU2NTc0XHU2OEY1XHU1QjUwXHU2ODExXHU1RTczXHU3OUZCXHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjYqKlx1NTQwOFx1NUU3Nlx1ODAwQ1x1NEUwRFx1NjYyRlx1ODk4Nlx1NzZENioqXHVGRjFBXHU0RTBEXHU1MkE4XHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBFXHU3OUZCXHU1MTY1XHU3Njg0XHU2NzYxXHU3NkVFXHU5MEZEXHU0RkREXHU3NTU5XHVGRjBDXG4gKiBcdTU0MENcdTRFMDBcdTY4MDdcdTk4OThcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjZcdTc5RkJcdTUxNjVcdTc2ODRcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdUZGMDlcdTRGMThcdTUxNDhcdTMwMDJcdTRFMjRcdTkwNERcdTYyNkJcdTYzQ0ZcdTRGRERcdThCQzFcdTRFMEVcdThGOTNcdTUxNjVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbWFwUGF0aChkYXRhOiBEZXB0aERhdGEsIG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogRGVwdGhEYXRhIHtcblx0Y29uc3QgcHJlZml4ID0gYCR7b2xkUGF0aH0vYDtcblx0Y29uc3QgaXNNb3ZlZCA9IChwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IHBhdGggPT09IG9sZFBhdGggfHwgcGF0aC5zdGFydHNXaXRoKHByZWZpeCk7XG5cdGlmICghT2JqZWN0LmtleXMoZGF0YSkuc29tZShpc01vdmVkKSkgcmV0dXJuIGRhdGE7XG5cblx0Y29uc3QgbW92ZWRUYXJnZXRzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBwYXRoIG9mIE9iamVjdC5rZXlzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCk7XG5cdFx0ZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCArIHBhdGguc2xpY2Uob2xkUGF0aC5sZW5ndGgpKTtcblx0fVxuXG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdC8vIFx1N0IyQ1x1NEUwMFx1OTA0RFx1RkYxQVx1NjcyQVx1NzlGQlx1NTJBOFx1NzY4NFx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGlmICghbW92ZWRUYXJnZXRzLmhhcyhwYXRoKSkgb3V0W3BhdGhdID0gZW50cmllcztcblx0fVxuXHQvLyBcdTdCMkNcdTRFOENcdTkwNERcdUZGMUFcdTc5RkJcdTUxNjVcdTc2ODRcdTU0MDhcdTVFNzZcdTUyMzBcdTc2RUVcdTY4MDdcdUZGMENcdTU0MENcdTk1MkVcdTg5ODZcdTc2RDZcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdTRGMThcdTUxNDhcdUZGMDlcdUZGMENcdTRGNDZcdTdFRERcdTRFMERcdTRFMjJcdTRFMERcdTUyQThcdTc2ODRcdTk1MkVcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgdGFyZ2V0XSBvZiBtb3ZlZFRhcmdldHMpIHtcblx0XHRpZiAoIW91dFt0YXJnZXRdKSBvdXRbdGFyZ2V0XSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YVtwYXRoXSkpIHtcblx0XHRcdG91dFt0YXJnZXRdW2tleV0gPSBkZXB0aDtcblx0XHR9XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTY2FuTWF0Y2gge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uRGlmZiB7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTVGOTdcdTUyMzBcdUZGMDhcdTY4MDdcdTk4OThcdTVFMjZcdTY4MDdcdTdCN0VcdUZGMDlcdTc2ODRcdTYwM0JcdTY1NzBcdTMwMDIgKi9cblx0c2Nhbm5lZDogbnVtYmVyO1xuXHRzY2FubmVkSW50ZW5zaXZlOiBudW1iZXI7XG5cdHNjYW5uZWRTa2ltOiBudW1iZXI7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdTU3MjhcdTczQjBcdTY3MDkgSlNPTiBcdTRFMkRcdTU3NDdcdTVERjJcdTUzMDVcdTU0MkJcdTRFMTRcdTZERjFcdTVFQTZcdTRFMDBcdTgxRjRcdUZGMDhcdTRFMERcdTYzOTJcdTY1QTUgSlNPTiBcdTY3MDlcdTk4OURcdTU5MTZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0bWF0Y2hlc0V4aXN0aW5nOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU0RjQ2IEpTT04gXHU3RjNBXHU1OTMxXHU2MjE2XHU2REYxXHU1RUE2XHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyICovXG5cdG1pc3NpbmdPck1pc21hdGNoZWQ6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgc2Nhbm5lZDogRGVwdGg7IGV4aXN0aW5nOiBEZXB0aCB8IG51bGwgfT47XG5cdC8qKiBKU09OIFx1OTFDQ1x1NjcwOVx1NEY0Nlx1NjI2Qlx1NjNDRlx1NkNBMVx1ODk4Nlx1NzZENlx1NTIzMFx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NjIxNlx1NjI0Qlx1NTE5OVx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMiAqL1xuXHRleHRyYUluSnNvbjogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBleGlzdGluZzogdW5rbm93biB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHQvLyBKU09OIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NjJGQ1x1OTUyRVx1RkYxQVx1OERFRlx1NUY4NFx1NEUwRVx1NjgwN1x1OTg5OFx1OTBGRFx1NTQyQlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwQ1x1N0E3QVx1NjgzQ1x1NjJGQ1x1NjNBNVx1NEYxQVx1NEVBN1x1NzUxRlx1OERFOFx1OTUyRVx1NkI2N1x1NEU0OVx1MzAwMlxuXHRjb25zdCBwYWlyS2V5ID0gKHBhdGg6IHN0cmluZywga2V5OiBzdHJpbmcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoW3BhdGgsIGtleV0pO1xuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChwYWlyS2V5KG0ucGF0aCwgbS5rZXkpLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKHBhaXJLZXkocGF0aCwga2V5KSkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplSGVhZGluZ0tleSwgcmVzb2x2ZUVudHJ5S2V5IH0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjYW5uZWRIZWFkaW5nIHtcblx0LyoqIDAtYmFzZWQgXHU4ODRDXHU1M0Y3XHUzMDAyICovXG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0LyoqIFx1NTNCQlx1NjM4OSAjIFx1NTNGN1x1NEUwRVx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NTM5Rlx1NjU4N1x1RkYwOFx1NURGMiB0cmltXHVGRjA5XHUzMDAyICovXG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHU1NDBDXHU0RTAwXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU1NzI4XHU2NTg3XHU0RUY2XHU1MTg1XHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjA4MSBcdThENzdcdUZGMDlcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTdGMTZcdTUzRjdcdTMwMDIgKi9cblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbmNvbnN0IEFUWCA9IC9eIHswLDN9KCN7MSw2fSlbIFxcdF0rKC4qPylbIFxcdF0qJC87XG4vLyBcdTU2RjRcdTY4MEZcdThCQzZcdTUyMkJcdTY3MDlcdTYxMEZcdTY1M0VcdTVCQkRcdTUyMzAgNyBcdTdBN0FcdTY4M0NcdTdGMjlcdThGREJcdUZGMUFDb21tb25NYXJrIFx1OTFDQ1x1NTIxN1x1ODg2OFx1OTg3OVx1NTE4NVx1NUJCOVx1NzY4NFx1N0YyOVx1OEZEQlx1NjYyRlx1NzZGOFx1NUJGOVx1NzY4NFx1RkYwQ1xuLy8gXHU1MjE3XHU4ODY4XHU5ODc5XHU1MTg1IDQrIFx1N0E3QVx1NjgzQ1x1N0YyOVx1OEZEQlx1NzY4NFx1NTZGNFx1NjgwRlx1NEY5RFx1NzEzNlx1NjYyRlx1NTZGNFx1NjgwRlx1MzAwMlx1OEJFRlx1OEJDNlx1NTIyQlx1NzY4NFx1NEVFM1x1NEVGN1x1NTNFQVx1NjYyRlx1OERGM1x1OEZDN1x1NjI2Qlx1NjNDRlxuLy8gXHVGRjA4XHU0RTBEXHU0RTBBXHU4MjcyL1x1NEUwRFx1OEZDMVx1NzlGQlx1RkYwQ2RyeS1ydW4gXHU1M0VGXHU4OUMxXHVGRjA5XHVGRjBDXHU4MDBDXHU2RjBGXHU4QkM2XHU1MjJCXHU3Njg0XHU0RUUzXHU0RUY3XHU2NjJGXHU4RkMxXHU3OUZCXHU5NzU5XHU5RUQ4XHU1MjIwXHU2Mzg5XHU0RUUzXHU3ODAxXHU1NzU3XHU5MUNDXG4vLyBcdTc2ODQgI1x1N0NCRVx1OEJGQiBcdTY4MDdcdTdCN0VcdTIwMTRcdTIwMTRcdTc4MzRcdTU3NEZcdTRGMThcdTUxNDhcdTk2MzJcdTMwMDJcdTUyMTdcdTUxODVcdTY4MDdcdTk4OThcdTc2ODRcdTdDQkVcdTc4NkVcdTc2RjhcdTVCRjlcdTdGMjlcdThGREJcdTRFMERcdTVCOUVcdTczQjBcdUZGMDhcdTY1NTlcdTc5RDFcdTdCMTRcdThCQjBcbi8vIFx1NjgwN1x1OTg5OFx1NjI0MVx1NUU3M1x1RkYwOVx1RkYwQ1x1NTcyOCBSRUFETUUgXHU4QkIwXHU0RTNBXHU1REYyXHU3N0U1XHU5NjUwXHU1MjM2XHUzMDAyXG5jb25zdCBGRU5DRV9PUEVOID0gL14gezAsN30oYHszLH18fnszLH0pLztcbmNvbnN0IEZFTkNFX0NMT1NFID0gL14gezAsN30oYCt8fispWyBcXHRdKiQvO1xuY29uc3QgRk1fREVMSU0gPSAvXigtLS18XFwuXFwuXFwuKVxccyokLztcbmNvbnN0IEZNX09QRU4gPSAvXi0tLVxccyokLztcblxuLyoqIFx1NTI2NVx1NzlCQiBBVFggXHU5NUVEXHU1NDA4XHU1RThGXHU1MjE3XHVGRjFBXHU4ODRDXHU1QzNFXHU3QTdBXHU3NjdEICsgXHU3RUFGICMgXHU0RTMyXHVGRjA4IyBcdTUyNERcdTVGQzVcdTk4N0JcdTY3MDlcdTdBN0FcdTc2N0RcdUZGMDlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzdHJpcENsb3NpbmdTZXF1ZW5jZSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuXHRjb25zdCBtID0gL14oLio/KVsgXFx0XSsjK1sgXFx0XSokLy5leGVjKHRleHQpO1xuXHRpZiAoIW0pIHJldHVybiB0ZXh0O1xuXHRyZXR1cm4gbVsxXS5yZXBsYWNlKC9bIFxcdF0rJC8sIFwiXCIpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJhd0F0eEhlYWRpbmcge1xuXHQvKiogXHU4QzAzXHU3NTI4XHU2NUI5XHU3RUQ5XHU3Njg0XHU4ODRDXHU1M0Y3XHU1MzlGXHU2ODM3XHU5MDBGXHU0RjIwXHVGRjA4XHU1QjU3XHU3QjI2XHU0RTMyXHU2MjZCXHU2M0NGXHU0RTNBIDAtYmFzZWRcdUZGMENDTSBcdTRFM0EgMS1iYXNlZFx1RkYwOVx1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU5MDEwXHU4ODRDXHU2MjZCXHU2M0NGIEFUWCBcdTY4MDdcdTk4OThcdTc2ODRcdTU1MkZcdTRFMDBcdTVCOUVcdTczQjBcdUZGMENcdTRGOUJcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTRFMEUgQ29kZU1pcnJvciBUZXh0IFx1NTE3MVx1NzUyOFx1MzAwMlxuICogXHU4REYzXHU4RkM3XHU2NTg3XHU0RUY2XHU1RjAwXHU1OTM0XHU3Njg0IFlBTUwgZnJvbnRtYXR0ZXIgXHU0RTBFIGZlbmNlZCBjb2RlIGJsb2NrIFx1NTE4NVx1OTBFOFx1RkYxQlxuICogU2V0ZXh0IFx1NjgwN1x1OTg5OFx1RkYwOD09PSAvIC0tLSBcdTRFMEJcdTUyMTJcdTdFQkZcdTVGMEZcdUZGMDlcdTRFMERcdTU5MDRcdTc0MDZcdTIwMTRcdTIwMTRcdTY1NTlcdTY3NTBcdTdCMTRcdThCQjBcdTc1MjggQVRYXHUzMDAyXG4gKiBsaW5lTnVtYmVyT2ZcdUZGMUFcdTYyOEFcdTg4NENcdTVFOEZcdTUzRjdcdUZGMDgwIFx1OEQ3N1x1RkYwOVx1NjYyMFx1NUMwNFx1NEUzQVx1OEMwM1x1NzUyOFx1NjVCOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NEY1M1x1N0NGQlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkF0eExpbmVzKFxuXHRsaW5lQ291bnQ6IG51bWJlcixcblx0bGluZVRleHQ6IChpbmRleDogbnVtYmVyKSA9PiBzdHJpbmcsXG4pOiBSYXdBdHhIZWFkaW5nW10ge1xuXHRjb25zdCBoZWFkaW5nczogUmF3QXR4SGVhZGluZ1tdID0gW107XG5cdGxldCBpbkZyb250bWF0dGVyID0gZmFsc2U7XG5cdGxldCBmcm9udG1hdHRlckRvbmUgPSBmYWxzZTtcblx0bGV0IGZlbmNlQ2hhciA9IFwiXCI7XG5cdGxldCBmZW5jZUxlbiA9IDA7XG5cblx0Zm9yIChsZXQgaSA9IDA7IGkgPCBsaW5lQ291bnQ7IGkrKykge1xuXHRcdC8vIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRSBcXHJcdUZGMUF2YXVsdC9cdTdGMTZcdThGOTFcdTU2NjhcdTVDNDJcdTkwMUFcdTVFMzhcdTVERjJcdTYzNjJcdTg4NENcdTg5QzRcdTgzMDNcdTUzMTZcdUZGMENcdTk2MzJcdTVGQTFcdTYyNEJcdTVERTVcdTY3ODRcdTkwMjBcdTc2ODQgQ1JMRiBcdTUxODVcdTVCQjlcdTMwMDJcblx0XHRjb25zdCBsaW5lID0gbGluZVRleHQoaSkucmVwbGFjZSgvXFxyKyQvLCBcIlwiKTtcblx0XHRpZiAoIWZyb250bWF0dGVyRG9uZSkge1xuXHRcdFx0aWYgKGkgPT09IDAgJiYgRk1fT1BFTi50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSB0cnVlO1xuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGlmIChpbkZyb250bWF0dGVyKSB7XG5cdFx0XHRcdGlmIChGTV9ERUxJTS50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdFx0aW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRcdFx0XHRcdGZyb250bWF0dGVyRG9uZSA9IHRydWU7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdH1cblx0XHRpZiAoZmVuY2VMZW4gPiAwKSB7XG5cdFx0XHQvLyBcdTU2RjRcdTY4MEZcdTUxODVcdUZGMUFcdTUzRUFcdThCQTRcdTU0MENcdTVCNTdcdTdCMjZcdTMwMDFcdTk1N0ZcdTVFQTZcdTRFMERcdTdGMjlcdTZDMzRcdTc2ODRcdTk1RURcdTU0MDhcdTU2RjRcdTY4MEZcdTMwMDJcblx0XHRcdGNvbnN0IGNsb3NlUnVuID0gRkVOQ0VfQ0xPU0UuZXhlYyhsaW5lKTtcblx0XHRcdGlmIChjbG9zZVJ1biAmJiBjbG9zZVJ1blsxXVswXSA9PT0gZmVuY2VDaGFyICYmIGNsb3NlUnVuWzFdLmxlbmd0aCA+PSBmZW5jZUxlbikge1xuXHRcdFx0XHRmZW5jZUxlbiA9IDA7XG5cdFx0XHRcdGZlbmNlQ2hhciA9IFwiXCI7XG5cdFx0XHR9XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmVuY2UgPSBGRU5DRV9PUEVOLmV4ZWMobGluZSk7XG5cdFx0aWYgKGZlbmNlKSB7XG5cdFx0XHRmZW5jZUNoYXIgPSBmZW5jZVsxXVswXTtcblx0XHRcdGZlbmNlTGVuID0gZmVuY2VbMV0ubGVuZ3RoO1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IG0gPSBBVFguZXhlYyhsaW5lKTtcblx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHJhd1RleHQgPSBzdHJpcENsb3NpbmdTZXF1ZW5jZShtWzJdKS50cmltKCk7XG5cdFx0aGVhZGluZ3MucHVzaCh7XG5cdFx0XHRsaW5lOiBpLFxuXHRcdFx0bGV2ZWw6IG1bMV0ubGVuZ3RoLFxuXHRcdFx0cmF3VGV4dCxcblx0XHRcdG5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkocmF3VGV4dCksXG5cdFx0XHRyYXdMaW5lOiBsaW5lLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoZWFkaW5ncztcbn1cblxuLyoqIFx1NjI2Qlx1NjNDRlx1NUI1N1x1N0IyNlx1NEUzMlx1NTE4NVx1NUJCOVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHVGRjA4MC1iYXNlZCBcdTg4NENcdTUzRjdcdUZGMDlcdUZGMENcdTVFNzZcdThCQTFcdTdCOTcgb2NjdXJyZW5jZVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQ6IHN0cmluZyk6IFNjYW5uZWRIZWFkaW5nW10ge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IHJhdyA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhyYXcubWFwKChoKSA9PiAoeyAuLi5oLCBrZXk6IGgubm9ybWFsaXplZCB9KSkpLm1hcChcblx0XHQoeyBrZXk6IF9rZXksIC4uLnJlc3QgfSkgPT4gcmVzdCxcblx0KTtcbn1cblxuLyoqIFx1NjMwOSBrZXkgXHU1QjU3XHU2QkI1XHU1NzI4XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU0RTBCXHU3RjE2XHU1M0Y3IG9jY3VycmVuY2VcdUZGMDgxIFx1OEQ3N1x1RkYwOVx1MzAwMlx1OEY5M1x1NTE2NVx1OTg3Qlx1NURGMlx1NjMwOVx1ODg0Q1x1NTNGN1x1NTM0N1x1NUU4Rlx1MzAwMiAqL1xuZnVuY3Rpb24gYXNzaWduT2NjdXJyZW5jZXM8VCBleHRlbmRzIHsga2V5OiBzdHJpbmcgfT4oXG5cdGl0ZW1zOiBUW10sXG4pOiAoVCAmIHsgb2NjdXJyZW5jZTogbnVtYmVyIH0pW10ge1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRyZXR1cm4gaXRlbXMubWFwKChpdGVtKSA9PiB7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KGl0ZW0ua2V5KSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChpdGVtLmtleSwgbik7XG5cdFx0cmV0dXJuIHsgLi4uaXRlbSwgb2NjdXJyZW5jZTogbiB9O1xuXHR9KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25UYWdIaXQge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0ZGVwdGg6IERlcHRoO1xuXHQvKiogXHU1M0JCXHU2Mzg5XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHVGRjA4dHJpbSBcdTU0MEVcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTUyNERcdUZGMDlcdTMwMDIgKi9cblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG5cdC8qKiBcdTVCNThcdTUwQThcdTk1MkVcdUZGMDhcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTVFMjYgI04gXHU1NDBFXHU3RjAwXHVGRjA5XHUzMDAyICovXG5cdGtleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OTUyRVx1NzY4NCAjTiBcdTU0MEVcdTdGMDBcdTY3NjVcdTgxRUFcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdUZGMUJmYWxzZSA9IFx1OTUyRVx1NUMzMVx1NjYyRlx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NjU4N1x1NjcyQ1x1MzAwMlxuXHQgKiBcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdTUzRUFcdTUxNzNcdTVGQzNcdTUyNERcdTgwMDVcdUZGMUFcdTVCNTdcdTk3NjJcdTk1MkVcdTRFMERcdTVCNThcdTU3MjhcdTZCNjdcdTRFNDlcdTMwMDIgKi9cblx0a2V5RnJvbU9jY3VycmVuY2U6IGJvb2xlYW47XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTY1RjZcdTc2ODRcdTUzOUZcdTY1ODdcdTY1NzRcdTg4NENcdUZGMDhcdTU0MkJcdTY4MDdcdTdCN0VcdUZGMDlcdUZGMENcdTc1MjhcdTRFOEVcdTY1MzlcdTUxOTlcdTUyNERcdTRFMDBcdTgxRjRcdTYwMjdcdTY4MjFcdTlBOENcdTMwMDIgKi9cblx0cmF3TGluZTogc3RyaW5nO1xuXHQvKiogXHU1MjIwXHU5NjY0XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2NTc0XHU4ODRDXHU1MTg1XHU1QkI5XHUzMDAyICovXG5cdGxpbmVXaXRob3V0VGFnOiBzdHJpbmc7XG59XG5cbmNvbnN0IFRSQUlMSU5HX1RBRyA9IC9eKCB7MCwzfSN7MSw2fVsgXFx0XSsuKz8pWyBcXHRdKyMoXHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC87XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2xlYW5IZWFkaW5nUm93IHtcblx0aGVhZGluZzogU2Nhbm5lZEhlYWRpbmc7XG5cdC8qKiBcdTg4NENcdTVDM0VcdTY4MDdcdTdCN0VcdTUzMzlcdTkxNERcdUZGMDhcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTRFM0EgbnVsbFx1RkYwOVx1MzAwMiAqL1xuXHR0YWdNYXRjaDogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU2NTg3XHU2NzJDXHU0RTE2XHU3NTRDXHU0RTJEXHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU2NTcwXHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTUxNjhcdTkwRThcdTY4MDdcdTk4OThcdTc2ODRcdTMwMENcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTU0MEVcdTMwMERcdTVGNjJcdTYwMDFcdUZGMUFcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzOUZcdTY4MzdcdTMwMDFcdTVFMjZcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzQkJcdTY4MDdcdTdCN0VcdUZGMENcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU0RTE2XHU3NTRDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU4RkMxXHU3OUZCXHU5NTJFXHUzMDAxXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU5MEZEXHU0RUU1XHU2QjY0XHU0RTNBXHU1MUM2XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBDbGVhbkhlYWRpbmdSb3dbXSB7XG5cdGNvbnN0IGhlYWRpbmdzID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGNvbnN0IHJvd3MgPSBoZWFkaW5ncy5tYXAoKGhlYWRpbmcpID0+IHtcblx0XHRjb25zdCB0YWdNYXRjaCA9IFRSQUlMSU5HX1RBRy5leGVjKGhlYWRpbmcucmF3TGluZSk7XG5cdFx0Y29uc3QgY2xlYW5UZXh0ID0gdGFnTWF0Y2hcblx0XHRcdD8gc3RyaXBDbG9zaW5nU2VxdWVuY2UoXG5cdFx0XHRcdFx0dGFnTWF0Y2hbMV0ucmVwbGFjZSgvXiB7MCwzfSN7MSw2fVsgXFx0XSsvLCBcIlwiKSxcblx0XHRcdFx0KS50cmltKClcblx0XHRcdDogaGVhZGluZy5yYXdUZXh0O1xuXHRcdHJldHVybiB7XG5cdFx0XHRoZWFkaW5nLFxuXHRcdFx0dGFnTWF0Y2gsXG5cdFx0XHRjbGVhblRleHQsXG5cdFx0XHRjbGVhbk5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkoY2xlYW5UZXh0KSxcblx0XHR9O1xuXHR9KTtcblx0cmV0dXJuIGFzc2lnbk9jY3VycmVuY2VzKFxuXHRcdHJvd3MubWFwKChyb3cpID0+ICh7IC4uLnJvdywga2V5OiByb3cuY2xlYW5Ob3JtYWxpemVkIH0pKSxcblx0KS5tYXAoKHsga2V5OiBfa2V5LCBvY2N1cnJlbmNlLCAuLi5yZXN0IH0pID0+ICh7IC4uLnJlc3QsIG9jY3VycmVuY2UgfSkpO1xufVxuXG4vKipcbiAqIFx1NjI2Qlx1NjNDRlx1NEUwMFx1N0JDN1x1N0IxNFx1OEJCMFx1NEUyRFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0IEFUWCBcdTY4MDdcdTk4OThcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU0RTBFXHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU2RTMyXHU2N0QzXHU4QkExXHU2NTcwXHU0RTAwXHU4MUY0XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50OiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IE1pZ3JhdGlvblRhZ0hpdFtdIHtcblx0Y29uc3QgaGl0czogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Zm9yIChjb25zdCByb3cgb2Ygc2NhbkNsZWFuSGVhZGluZ3MoY29udGVudCkpIHtcblx0XHRpZiAoIXJvdy50YWdNYXRjaCkgY29udGludWU7XG5cdFx0Y29uc3QgZGVwdGg6IERlcHRoID0gcm93LnRhZ01hdGNoWzJdID09PSBcIlx1N0NCRVx1OEJGQlwiID8gXCJpbnRlbnNpdmVcIiA6IFwic2tpbVwiO1xuXHRcdGhpdHMucHVzaCh7XG5cdFx0XHRwYXRoLFxuXHRcdFx0bGluZTogcm93LmhlYWRpbmcubGluZSxcblx0XHRcdGxldmVsOiByb3cuaGVhZGluZy5sZXZlbCxcblx0XHRcdGRlcHRoLFxuXHRcdFx0Y2xlYW5UZXh0OiByb3cuY2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiByb3cuY2xlYW5Ob3JtYWxpemVkLFxuXHRcdFx0b2NjdXJyZW5jZTogcm93Lm9jY3VycmVuY2UsXG5cdFx0XHRrZXk6IGVudHJ5S2V5Rm9yKHJvdy5jbGVhbk5vcm1hbGl6ZWQsIHJvdy5vY2N1cnJlbmNlKSxcblx0XHRcdGtleUZyb21PY2N1cnJlbmNlOiByb3cub2NjdXJyZW5jZSA+PSAyLFxuXHRcdFx0cmF3TGluZTogcm93LmhlYWRpbmcucmF3TGluZSxcblx0XHRcdGxpbmVXaXRob3V0VGFnOiByb3cuaGVhZGluZy5yYXdMaW5lLnJlcGxhY2UoL1sgXFx0XSsjKD86XHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC8sIFwiXCIpLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoaXRzO1xufVxuXG4vKipcbiAqIFx1NjVFMlx1NjcwOVx1NkUwNVx1NTM1NVx1OTUyRVx1NTcyOFx1OEZDMVx1NzlGQlx1NTQwRVx1NzY4NFx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdThGQzFcdTc5RkJcdTg5ODZcdTc2RDYvXHU5NTE5XHU0RjREXHU2NUUyXHU2NzA5XHU2MjRCXHU1REU1XHU1MjEyXHU1MjA2XHVGRjA5XHUzMDAyXG4gKiBcdThGOTNcdTUxNjVcdUZGMUFcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdUZGMDhcdThGQzFcdTc5RkJcdTUyNERcdUZGMDlcdTMwMDFcdThCRTVcdTY1ODdcdTRFRjZcdTU3MjhcdTZFMDVcdTUzNTVcdTRFMkRcdTVERjJcdTY3MDlcdTc2ODRcdTk1MkVcdTMwMDJcbiAqIFx1OTAzQlx1OEY5MVx1RkYxQVx1NjMwOVx1MzAwQ1x1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1MzAwRFx1RkYwOFx1NUUyNlx1NjgwN1x1N0I3RVx1NjU4N1x1NjcyQ1x1RkYwOVx1ODlFM1x1Njc5MFx1NjVFMlx1NjcwOVx1OTUyRVx1NjMwN1x1NTQxMVx1NTRFQVx1NEUwMFx1ODg0Q1x1NjgwN1x1OTg5OFx1RkYwQ1xuICogXHU1MThEXHU2N0U1XHU4QkU1XHU4ODRDXHU1NzI4XHUzMDBDXHU4RkMxXHU3OUZCXHU1NDBFXHU0RTE2XHU3NTRDXHUzMDBEXHU3Njg0XHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHVGRjBDXHU0RUE3XHU1MUZBIFx1NjVFN1x1OTUyRVx1MjE5Mlx1NjVCMFx1OTUyRSBcdTY2MjBcdTVDMDRcdUZGMUJcbiAqIFx1NEUwRVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRVx1NTFCMlx1N0E4MVx1NzY4NFx1NjVFMlx1NjcwOVx1OTUyRVx1OEJBOVx1NEY0RFx1RkYwOFx1OEZDMVx1NzlGQlx1NEVFNVx1NjgwN1x1N0I3RVx1NEUzQVx1NTFDNlx1RkYwOVx1RkYwQ1x1NjVFMFx1NUJGOVx1NUU5NFx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1NEUwRFx1NTJBOFx1RkYwOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEtleVJlbWFwIHtcblx0b2xkS2V5OiBzdHJpbmc7XG5cdG5ld0tleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OEJFNVx1OTUyRVx1ODhBQlx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1ODk4Nlx1NzZENlx1MzAwMVx1NTAzQ1x1OTcwMFx1ODk4MVx1NjU1MVx1NjNGNFx1RkYxQmZhbHNlID0gXHU2NjZFXHU5MDFBXHU4RERGXHU5NjhGXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyICovXG5cdHJlc2N1ZTogYm9vbGVhbjtcbn1cblxuLyoqXG4gKiBcdTY1RTJcdTY3MDlcdTZFMDVcdTUzNTVcdTk1MkVcdTU3MjhcdThGQzFcdTc5RkJcdTU0MEVcdTc2ODRcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMDhyZXZpZXdlciBCbG9ja2VyXHVGRjFBXHU4RkMxXHU3OUZCXHU4OTg2XHU3NkQ2L1x1OTUxOVx1NEY0RFx1NjVFMlx1NjcwOVx1NjI0Qlx1NURFNVx1NTIxMlx1NTIwNlx1RkYwOVx1MzAwMlxuICogXHU4RjkzXHU1MTY1XHVGRjFBXHU4RkMxXHU3OUZCXHU1MjREXHU1MTg1XHU1QkI5XHU1RkVCXHU3MTY3XHUzMDAxXHU1REYyXHU2NzA5XHU5NTJFXHUzMDAxXHU4RkMxXHU3OUZCXHU1QjlFXHU5NjQ1XHU1MTk5XHU1MTY1XHU5NTJFXHVGRjA4XHU2NzAwXHU3RUM4XHU0RTE2XHU3NTRDXHU3Qjk3XHU1MUZBXHU3Njg0XHU5NTJFXHVGRjA5XHU1M0NBXHU1MTc2XHU4ODRDXHU1M0Y3XHUzMDAxXG4gKiBcdTc3MUZcdTVCOUVcdTY3MDBcdTdFQzhcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdUZGMDhcdTY1MzlcdTUxOTlcdTU0MEVcdUZGMUJzdGFsZSBcdTZCOEJcdTc1NTlcdTY4MDdcdTdCN0VcdTc2ODRcdTg4NENcdTRGRERcdTYzMDFcdTVFMjZcdTY4MDdcdTdCN0VcdTY1ODdcdTY3MkNcdUZGMDlcdTMwMDJcbiAqIFx1OTAzQlx1OEY5MVx1RkYxQVx1NjMwOVx1MzAwQ1x1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1MzAwRFx1ODlFM1x1Njc5MFx1NjVFMlx1NjcwOVx1OTUyRVx1NjMwN1x1NTQxMVx1NTRFQVx1NEUwMFx1ODg0Q1x1RkYwQ1x1NTE4RFx1NzUyOFx1MzAwQ1x1NzcxRlx1NUI5RVx1NjcwMFx1N0VDOFx1NEUxNlx1NzU0Q1x1MzAwRFx1NzY4NFx1ODg0Q1x1ODg2OFxuICogXHU2N0U1XHU4QkU1XHU4ODRDXHU3Njg0XHU2NUIwXHU1RThGXHU1M0Y3XHUyMDE0XHUyMDE0XHU4ODRDXHU1M0Y3XHU1NzI4XHU4RkMxXHU3OUZCXHU0RTJEXHU0RTBEXHU1M0Q4XHVGRjA4XHU1M0VBXHU1MjIwXHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHVGRjA5XHVGRjBDXHU1QkY5XHU1RTk0XHU1MTczXHU3Q0ZCXHU0RTI1XHU2ODNDXHU2MjEwXHU3QUNCXHUzMDAyXG4gKiBcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTU0MENcdTU0MERcdTRGNDZcdTYzMDdcdTU0MTFcdTUyMkJcdTU5MDRcdTc2ODRcdTY1RTJcdTY3MDlcdTk1MkVcdTY4MDdcdThCQjAgcmVzY3VlXHVGRjFCXHU3NkVFXHU2ODA3XHU5NTJFXHU0RTBFXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU1MUIyXHU3QTgxXHU2NUY2XHU4QkE5XHU0RjREXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTWlncmF0aW9uS2V5UmVtYXBzKFxuXHRwcmVDb250ZW50OiBzdHJpbmcsXG5cdGZpbmFsQ29udGVudDogc3RyaW5nLFxuXHRleGlzdGluZ0tleXM6IHJlYWRvbmx5IHN0cmluZ1tdLFxuXHRtaWdyYXRpb25Xcml0ZXM6IFJlYWRvbmx5TWFwPHN0cmluZywgbnVtYmVyPixcbik6IEtleVJlbWFwW10ge1xuXHRjb25zdCBwcmUgPSBzY2FuTWFya2Rvd25IZWFkaW5ncyhwcmVDb250ZW50KTtcblx0Y29uc3QgcHJlTm9ybXMgPSBuZXcgU2V0KHByZS5tYXAoKGgpID0+IGgubm9ybWFsaXplZCkpO1xuXHRjb25zdCBwb3N0ID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoZmluYWxDb250ZW50KTtcblx0Y29uc3QgcmVtYXBzOiBLZXlSZW1hcFtdID0gW107XG5cdGZvciAoY29uc3Qgb2xkS2V5IG9mIGV4aXN0aW5nS2V5cykge1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KG9sZEtleSwgcHJlTm9ybXMpO1xuXHRcdC8vIFx1NTcyOFx1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1NEUyRFx1NUI5QVx1NEY0RFx1OEJFNVx1OTUyRVx1NjMwN1x1NTQxMVx1NzY4NFx1NjgwN1x1OTg5OFx1ODg0Q1x1MzAwMlxuXHRcdGxldCBzZWVuID0gMDtcblx0XHRsZXQgdGFyZ2V0TGluZSA9IC0xO1xuXHRcdGZvciAoY29uc3QgaCBvZiBwcmUpIHtcblx0XHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRleHQpIHtcblx0XHRcdFx0c2VlbisrO1xuXHRcdFx0XHRpZiAoc2VlbiA9PT0gb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdHRhcmdldExpbmUgPSBoLmxpbmU7XG5cdFx0XHRcdFx0YnJlYWs7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0aWYgKHRhcmdldExpbmUgPCAwKSBjb250aW51ZTsgLy8gXHU1REYyXHU3MTM2XHU1OTMxXHU2NTQ4XHU3Njg0XHU5NTJFXHU0RTBEXHU1MkE4XG5cdFx0Y29uc3Qgd3JpdGVMaW5lID0gbWlncmF0aW9uV3JpdGVzLmdldChvbGRLZXkpO1xuXHRcdGNvbnN0IGlzV3JpdGVLZXkgPSB3cml0ZUxpbmUgIT09IHVuZGVmaW5lZDtcblx0XHRpZiAoaXNXcml0ZUtleSAmJiB3cml0ZUxpbmUgPT09IHRhcmdldExpbmUpIGNvbnRpbnVlOyAvLyBcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTg4NENcdUZGMUFcdTg5ODZcdTc2RDZcdThCRURcdTRFNDlcdTZCNjNcdTc4NkVcblx0XHRjb25zdCBwb3N0Um93ID0gcG9zdC5maW5kKChoKSA9PiBoLmxpbmUgPT09IHRhcmdldExpbmUpO1xuXHRcdGlmICghcG9zdFJvdykgY29udGludWU7XG5cdFx0Y29uc3QgbmV3S2V5ID0gZW50cnlLZXlGb3IocG9zdFJvdy5ub3JtYWxpemVkLCBwb3N0Um93Lm9jY3VycmVuY2UpO1xuXHRcdGlmIChtaWdyYXRpb25Xcml0ZXMuaGFzKG5ld0tleSkpIGNvbnRpbnVlOyAvLyBcdThCQTlcdTRGNERcdUZGMUFcdTRFMERcdTg5ODZcdTc2RDZcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcblx0XHRpZiAobmV3S2V5ID09PSBvbGRLZXkpIGNvbnRpbnVlOyAvLyBcdTRGNERcdTdGNkVcdTY3MkFcdTUzRDhcdUZGMUFcdTY1RTBcdTk3MDBcdTUyQThcdTRGNUNcblx0XHRyZW1hcHMucHVzaCh7IG9sZEtleSwgbmV3S2V5LCByZXNjdWU6IGlzV3JpdGVLZXkgfSk7XG5cdH1cblx0cmV0dXJuIHJlbWFwcztcbn1cbiIsICIvKipcbiAqIFx1NjU3MFx1NjM2RVx1NUM0Mlx1RkYxQXJlYWRpbmctZGVwdGguanNvbiBcdTc2ODRcdThCRkJcdTUzRDZcdTMwMDFcdTcwRURcdTY2RjRcdTY1QjBcdTRFMEVcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMlxuICogXHU1MzU1XHU0RTAwXHU2NzQzXHU1QTAxXHU2NjJGIHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NVx1NzY4NCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUJcdTY3MkNcdTZBMjFcdTU3NTdcdTUxODVcdTVCNThcdTRFMkRcdTc2ODRcbiAqIGRhdGEgXHU1M0VBXHU2NjJGXHU1QjgzXHU3Njg0XHU4OUUzXHU2NzkwXHU1RkVCXHU3MTY3XHVGRjBDXHU2MjQwXHU2NzA5XHU1MTk5XHU1MTY1XHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHVGRjBDXHU5MDdGXHU1MTREXHU4OTg2XHU3NkQ2XG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL09ic2lkaWFuIFN5bmNcdUZGMDlcdTUyMUFcdTUxOTlcdTUxNjVcdTc2ODRcdTUyMTJcdTUyMDZcdTMwMDJcbiAqXG4gKiBcdTVFNzZcdTUzRDFcdTZBMjFcdTU3OEJcdUZGMUFcdTYyNDBcdTY3MDkgSU9cdUZGMDhcdTRFOEJcdTRFRjZcdTg5RTZcdTUzRDFcdTc2ODQgcmVsb2FkIFx1NEUwRVx1NjNEMlx1NEVGNlx1NTE5OVx1NTE2NVx1RkYwOVx1OTBGRFx1N0VDRlx1OEZDN1x1NTQwQ1x1NEUwMFx1Njc2MVxuICogXHU0RTMyXHU4ODRDXHU5NjFGXHU1MjE3XHVGRjFCXHU1RkVCXHU3MTY3XHU2M0QwXHU0RUE0XHU1RTI2XHU1MzU1XHU4QzAzXHU0RkVFXHU4QkEyXHU1M0Y3XHVGRjBDXHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3XHU4QkZCXHU1M0Q2XHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU1RkVCXHU3MTY3XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBIZWFkaW5nQ2FjaGUsIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoLCBEZXB0aERhdGEgfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQge1xuXHRhcHBseUVkaXRzLFxuXHRhc0RlcHRoLFxuXHRjbG9uZURlcHRoRGF0YSxcblx0ZW1wdHlSZWNvcmQsXG5cdGVudHJ5S2V5Rm9yLFxuXHRub3JtYWxpemVIZWFkaW5nS2V5LFxuXHRub3JtYWxpemVXaGl0ZXNwYWNlLFxuXHRwYXJzZURlcHRoRmlsZSxcblx0cmVtYXBQYXRoLFxuXHRyZXNvbHZlRW50cnlLZXksXG5cdHNlcmlhbGl6ZURlcHRoRGF0YSxcbn0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgY29uc3QgREFUQV9GSUxFID0gXCJyZWFkaW5nLWRlcHRoLmpzb25cIjtcblxuaW50ZXJmYWNlIEFkYXB0ZXJXaXRoSU8ge1xuXHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdHdyaXRlKHBhdGg6IHN0cmluZywgZGF0YTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuLyoqIFx1NEUwMFx1NEUyQVx1NjU4N1x1NEVGNlx1NTE4NVx1MzAwQ1x1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQyBcdTIxOTIgKFx1NTFGQVx1NzNCMFx1NkIyMVx1NjU3MCBcdTIxOTIgXHU2REYxXHU1RUE2KVx1MzAwRFx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1MzAwMiAqL1xuZXhwb3J0IHR5cGUgRmlsZUxvb2t1cCA9IE1hcDxzdHJpbmcsIE1hcDxudW1iZXIsIERlcHRoPj47XG5cbmZ1bmN0aW9uIGJ1aWxkTG9va3VwKFxuXHRlbnRyaWVzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPixcblx0bm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiBGaWxlTG9va3VwIHtcblx0Y29uc3QgbG9va3VwOiBGaWxlTG9va3VwID0gbmV3IE1hcCgpO1xuXHQvLyBcdTYzOTJcdTVFOEZcdTkwNERcdTUzODYgKyBcdTUxNDhcdTUyMzBcdTgwMDVcdTgwRENcdUZGMUFcdTU5MUFcdTRFMkFcdTk1MkVcdTg5RTNcdTY3OTBcdTUyMzBcdTU0MENcdTRFMDAgKHRleHQsIG9jY3VycmVuY2UpIFx1NjVGNlxuXHQvLyBcdTgwRENcdTgwMDVcdTRFMEVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTIwMTRcdTIwMTRcdTUxQjdcdTcwRURcdTUyQTBcdThGN0RcdThERUZcdTVGODRcdTg4NjhcdTczQjBcdTRFMDBcdTgxRjRcdUZGMDhcdTdFQzhcdTlBOENcdTk4NzlcdUZGMDlcdTMwMDJcblx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcykuc29ydCgpKSB7XG5cdFx0Y29uc3QgcmF3RGVwdGggPSBlbnRyaWVzW2tleV07XG5cdFx0Ly8gXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHVGRjA4XHU1OTE2XHU5MEU4XHU2MjRCXHU1MTk5XHU3QjE0XHU4QkVGXHVGRjA5XHU0RkREXHU3NTU5XHU1NzI4XHU2NTcwXHU2MzZFXHU0RTJEXHU0RjQ2XHU0RTBEXHU1M0MyXHU0RTBFXHU2RTMyXHU2N0QzXHUzMDAyXG5cdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKHJhd0RlcHRoKTtcblx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRpZiAoIWxvb2t1cC5oYXModGV4dCkpIGxvb2t1cC5zZXQodGV4dCwgbmV3IE1hcCgpKTtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KHRleHQpO1xuXHRcdGlmIChieU9jY3VycmVuY2UgJiYgIWJ5T2NjdXJyZW5jZS5oYXMob2NjdXJyZW5jZSkpIHtcblx0XHRcdGJ5T2NjdXJyZW5jZS5zZXQob2NjdXJyZW5jZSwgZGVwdGgpO1xuXHRcdH1cblx0fVxuXHRyZXR1cm4gbG9va3VwO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEludmFsaWRFbnRyeSB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdGRlcHRoOiB1bmtub3duO1xuXHRyZWFzb246IFwibWlzc2luZy1maWxlXCIgfCBcIm1pc3NpbmctaGVhZGluZ1wiO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE11dGF0ZVJlc3VsdCB7XG5cdG9rOiBib29sZWFuO1xuXHRjaGFuZ2VkOiBib29sZWFuO1xuXHRlcnJvcj86IHN0cmluZztcbn1cblxuLyoqXG4gKiBcdTZFMDVcdTUzNTVcdTc2ODRcdThCRkJcdTUzRDYvXHU1MTk5XHU1MTY1L1x1NjdFNVx1OEJFMlx1NEUyRFx1NUZDM1x1MzAwMlx1NzUxRlx1NTQ3RFx1NTQ2OFx1NjcxRlx1RkYxQVxuICogIHJlbG9hZCgpIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1NUVGQVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2NyBcdTIxOTIgbm90aWZ5KCkgXHU5MDFBXHU3N0U1XHU2RTMyXHU2N0QzXHU1QzQyXHU1MjM3XHU2NUIwXHUzMDAyXG4gKiAgbXV0YXRlKCkvcmVuYW1lUGF0aCgpIFx1NEUzMlx1ODg0Q1x1NjI2N1x1ODg0Q1x1RkYwQ1x1NkJDRlx1NkIyMVx1OTBGRFx1NTE0OFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NTE4RFx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NVx1MzAwMlxuICovXG5leHBvcnQgY2xhc3MgRGVwdGhTdG9yZSB7XG5cdC8qKiBcdTY3MDBcdThGRDFcdTRFMDBcdTZCMjFcdTYyMTBcdTUyOUZcdTg5RTNcdTY3OTBcdTc2ODRcdTY1NzBcdTYzNkVcdUZGMDhKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NEUzQSB7fSBcdTRFMTQgbG9hZEVycm9yIFx1OTc1RVx1N0E3QVx1RkYwOVx1MzAwMiAqL1xuXHRkYXRhOiBEZXB0aERhdGEgPSB7fTtcblx0LyoqIFx1NzhDMVx1NzZEOFx1NjU4N1x1NEVGNiBKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NzY4NFx1OTUxOVx1OEJFRlx1NEZFMVx1NjA2Rlx1RkYxQm51bGwgXHU4ODY4XHU3OTNBXHU2NzAwXHU4RkQxXHU0RTAwXHU2QjIxXHU4QkZCXHU1M0Q2XHU2QjYzXHU1RTM4XHU2MjE2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXSA9IFtdO1xuXHQvKiogXHU2NTg3XHU0RUY2XHU1RjUzXHU1MjREXHU2NjJGXHU1NDI2XHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGV4aXN0c09uRGlzayA9IGZhbHNlO1xuXHQvKiogXHU2QkNGXHU2QjIxXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3XHU1M0Q4XHU1MzE2XHVGRjA4XHU1NDJCXHU1MUZBXHU5NTE5XHVGRjA5XHU5MEZEICsxXHVGRjBDXHU0RjlCXHU2RTMyXHU2N0QzXHU1QzQyXHU2QkQ0XHU1QkY5XHU4MTBGXHU2ODA3XHU4QkIwXHUzMDAyICovXG5cdHZlcnNpb24gPSAwO1xuXG5cdHByaXZhdGUgcmVhZG9ubHkgbGlzdGVuZXJzID0gbmV3IFNldDwoKSA9PiB2b2lkPigpO1xuXHQvKiogSU8gXHU0RTMyXHU4ODRDXHU1MzE2XHU5NjFGXHU1MjE3XHVGRjFBcmVsb2FkIFx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1RkYwQ1x1NEVGQlx1NEY1NVx1NjVGNlx1NTIzQlx1NjcwMFx1NTkxQVx1NEUwMFx1NEUyQVx1NTcyOFx1OTAxNCBJT1x1MzAwMiAqL1xuXHRwcml2YXRlIGlvQ2hhaW46IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcblx0LyoqIFx1NTM1NVx1OEMwM1x1NEZFRVx1OEJBMlx1NTNGN1x1RkYxQVx1NUZFQlx1NzE2N1x1NjNEMFx1NEVBNFx1NTNFQVx1ODBGRFx1NTI0RFx1OEZEQlx1RkYwQ1x1NjY1QVx1NTIzMFx1NzY4NFx1NjVFNyBJTyBcdTdFRDNcdTY3OUNcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTcyQjZcdTYwMDFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZXZpc2lvbiA9IDA7XG5cdHByaXZhdGUgY29tbWl0dGVkUmV2aXNpb24gPSAwO1xuXHQvKiogXHU4REVGXHU1Rjg0IFx1MjE5MiBcdThCRTVcdTY1ODdcdTRFRjZcdTY4MDdcdTk4OThcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdUZGMDhtZXRhZGF0YUNhY2hlIFx1OUE3MVx1NTJBOFx1RkYwQ1x1NjMwOVx1OTcwMFx1NTkzMVx1NjU0OFx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIHJlYWRvbmx5IG5vcm1DYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBTZXQ8c3RyaW5nPj4oKTtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2NzYxXHU3NkVFXHU3Njg0XHU2N0U1XHU2MjdFXHU3RDIyXHU1RjE1XHVGRjA4XHU5NjhGIGRhdGEgXHU1RkVCXHU3MTY3XHU5MUNEXHU1RUZBXHVGRjA5XHUzMDAyICovXG5cdHByaXZhdGUgbG9va3VwQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgRmlsZUxvb2t1cD4oKTtcblx0cHJpdmF0ZSBsb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblxuXHRjb25zdHJ1Y3Rvcihwcml2YXRlIHJlYWRvbmx5IGFwcDogQXBwKSB7fVxuXG5cdHByaXZhdGUgYWRhcHRlcigpOiBBZGFwdGVyV2l0aElPIHtcblx0XHQvLyBTQUZFVFk6IG9ic2lkaWFuIFx1N0M3Qlx1NTc4Qlx1NThGMFx1NjYwRVx1OTFDQyBGaWxlU3lzdGVtQWRhcHRlciBcdTUzRUFcdTY2QjRcdTk3MzJcdTkwRThcdTUyMDZcdTY1QjlcdTZDRDVcdUZGMENcblx0XHQvLyBcdTRGNDYgZXhpc3RzL3JlYWQvd3JpdGUgXHU2NjJGXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2XHU3Njg0XHU1MTZDXHU1RjAwIEFQSVx1RkYwQ1x1OEZEMFx1ODg0Q1x1NjVGNlx1NUZDNVx1NzEzNlx1NUI1OFx1NTcyOFx1RkYxQlxuXHRcdC8vIFx1OEZEOVx1OTFDQ1x1NTNFQVx1NjYyRlx1NjI4QVx1NThGMFx1NjYwRVx1NjUzNlx1N0E4NFx1NTIzMFx1NjcyQ1x1NjNEMlx1NEVGNlx1NUI5RVx1OTY0NVx1NEY3Rlx1NzUyOFx1NzY4NFx1NEUwOVx1NEUyQVx1NjVCOVx1NkNENVx1MzAwMlxuXHRcdHJldHVybiB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgQWRhcHRlcldpdGhJTztcblx0fVxuXG5cdG9uQ2hhbmdlKGxpc3RlbmVyOiAoKSA9PiB2b2lkKTogKCkgPT4gdm9pZCB7XG5cdFx0dGhpcy5saXN0ZW5lcnMuYWRkKGxpc3RlbmVyKTtcblx0XHRyZXR1cm4gKCkgPT4gdGhpcy5saXN0ZW5lcnMuZGVsZXRlKGxpc3RlbmVyKTtcblx0fVxuXG5cdHByaXZhdGUgbm90aWZ5KCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGlzdGVuZXIgb2YgdGhpcy5saXN0ZW5lcnMpIGxpc3RlbmVyKCk7XG5cdH1cblxuXHRwcml2YXRlIGVucXVldWVJTzxUPih0YXNrOiAoKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPiB7XG5cdFx0Y29uc3QgcnVuID0gdGhpcy5pb0NoYWluLnRoZW4odGFzaywgdGFzayk7XG5cdFx0dGhpcy5pb0NoYWluID0gcnVuLmNhdGNoKCgpID0+IHVuZGVmaW5lZCk7XG5cdFx0cmV0dXJuIHJ1bjtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUzNTVcdThDMDNcdTYzRDBcdTRFQTRcdTVGRUJcdTcxNjdcdUZGMUFyZXYgXHU2NjJGIElPIFx1NTQyRlx1NTJBOFx1NjVGNlx1NzY4NFx1NEZFRVx1OEJBMlx1NTNGN1x1RkYwQ1x1ODJFNVx1NjcxRlx1OTVGNFx1NURGMlx1NjcwOVx1NjZGNFx1NjVCMFx1NzY4NFx1NjNEMFx1NEVBNFx1RkYwQ1xuXHQgKiBcdTY3MkNcdTZCMjFcdThCRkJcdTUzRDZcdTdFRDNcdTY3OUNcdTc2RjRcdTYzQTVcdTRGNUNcdTVFOUZcdTIwMTRcdTIwMTRcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTdcdTY1NzBcdTYzNkVcdTZDMzhcdThGRENcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29tbWl0U25hcHNob3QoXG5cdFx0cmV2OiBudW1iZXIsXG5cdFx0c25hcHNob3Q6IHtcblx0XHRcdGRhdGE6IERlcHRoRGF0YTtcblx0XHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRcdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xuXHRcdFx0ZXhpc3RzT25EaXNrOiBib29sZWFuO1xuXHRcdH0sXG5cdCk6IGJvb2xlYW4ge1xuXHRcdGlmIChyZXYgPCB0aGlzLmNvbW1pdHRlZFJldmlzaW9uKSByZXR1cm4gZmFsc2U7XG5cdFx0Y29uc3QgY2hhbmdlZCA9XG5cdFx0XHRzZXJpYWxpemVEZXB0aERhdGEoc25hcHNob3QuZGF0YSkgIT09IHNlcmlhbGl6ZURlcHRoRGF0YSh0aGlzLmRhdGEpIHx8XG5cdFx0XHRzbmFwc2hvdC5sb2FkRXJyb3IgIT09IHRoaXMubG9hZEVycm9yIHx8XG5cdFx0XHRzbmFwc2hvdC5leGlzdHNPbkRpc2sgIT09IHRoaXMuZXhpc3RzT25EaXNrIHx8XG5cdFx0XHRzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzLmpvaW4oXCJcXG5cIikgIT09IHRoaXMuaW52YWxpZERlcHRoS2V5cy5qb2luKFwiXFxuXCIpO1xuXHRcdHRoaXMuY29tbWl0dGVkUmV2aXNpb24gPSByZXY7XG5cdFx0aWYgKCFjaGFuZ2VkKSByZXR1cm4gZmFsc2U7XG5cdFx0dGhpcy5kYXRhID0gc25hcHNob3QuZGF0YTtcblx0XHR0aGlzLmxvYWRFcnJvciA9IHNuYXBzaG90LmxvYWRFcnJvcjtcblx0XHR0aGlzLmludmFsaWREZXB0aEtleXMgPSBzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdHRoaXMuZXhpc3RzT25EaXNrID0gc25hcHNob3QuZXhpc3RzT25EaXNrO1xuXHRcdHRoaXMudmVyc2lvbisrO1xuXHRcdHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0dGhpcy5ub3RpZnkoKTtcblx0XHRyZXR1cm4gdHJ1ZTtcblx0fVxuXG5cdC8qKiBcdThCRkJcdTUzRDZcdTc4QzFcdTc2RDhcdTVGNTNcdTUyNERcdTUxODVcdTVCQjlcdUZGMDhcdTRFMERcdTVCNThcdTU3MjhcdThGRDRcdTU2REUgbnVsbFx1RkYwOVx1RkYxQklPIFx1OTUxOVx1OEJFRlx1NTQxMVx1NEUwQVx1NjI5Qlx1MzAwMiAqL1xuXHRwcml2YXRlIGFzeW5jIHJlYWRSYXcoKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYWRhcHRlcigpO1xuXHRcdGlmICghKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYWRhcHRlci5yZWFkKERBVEFfRklMRSk7XG5cdH1cblxuXHRwcml2YXRlIHNuYXBzaG90RnJvbVJhdyhyYXc6IHN0cmluZyB8IG51bGwpOiB7XG5cdFx0ZGF0YTogRGVwdGhEYXRhO1xuXHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcblx0XHRleGlzdHNPbkRpc2s6IGJvb2xlYW47XG5cdH0ge1xuXHRcdGlmIChyYXcgPT09IG51bGwpIHtcblx0XHRcdHJldHVybiB7IGRhdGE6IHt9LCBsb2FkRXJyb3I6IG51bGwsIGludmFsaWREZXB0aEtleXM6IFtdLCBleGlzdHNPbkRpc2s6IGZhbHNlIH07XG5cdFx0fVxuXHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0cmV0dXJuIHtcblx0XHRcdGRhdGE6IHBhcnNlZC5kYXRhLFxuXHRcdFx0bG9hZEVycm9yOiBwYXJzZWQuZXJyb3IsXG5cdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBwYXJzZWQuaW52YWxpZERlcHRoS2V5cyxcblx0XHRcdGV4aXN0c09uRGlzazogdHJ1ZSxcblx0XHR9O1xuXHR9XG5cblx0LyoqIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1OEJGQlx1NUU3Nlx1NjZGNFx1NjVCMFx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1RkYxQlx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1NEUzMlx1ODg0Q1x1OTYxRlx1NTIxN1x1MzAwMiAqL1xuXHRyZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0bGV0IGlvRXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0dHJ5IHtcblx0XHRcdFx0cmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHR9IGNhdGNoIChlKSB7XG5cdFx0XHRcdGlvRXJyb3IgPSBgXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gO1xuXHRcdFx0fVxuXHRcdFx0aWYgKGlvRXJyb3IpIHtcblx0XHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHtcblx0XHRcdFx0XHRkYXRhOiB7fSxcblx0XHRcdFx0XHRsb2FkRXJyb3I6IGlvRXJyb3IsXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHRcdFx0ZXhpc3RzT25EaXNrOiBmYWxzZSxcblx0XHRcdFx0fSk7XG5cdFx0XHRcdHJldHVybjtcblx0XHRcdH1cblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhyYXcpKTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgcmVidWlsZExvb2t1cENhY2hlKCk6IHZvaWQge1xuXHRcdHRoaXMubG9va3VwQ2FjaGUgPSBuZXcgTWFwKCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSB0aGlzLnZlcnNpb247XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2XHU1MTg1XHU2ODA3XHU5ODk4XHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4XHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NURGMlx1NTI2NVx1NzlCQlx1RkYwOVx1RkYxQmZpbGUgXHU0RTBEXHU1QjU4XHU1NzI4XHU2MjE2XHU2NUUwXHU2Q0Q1XHU4QkZCXHU1M0Q2XHU2NUY2XHU0RTNBXHU3QTdBXHU5NkM2XHU1NDA4XHUzMDAyICovXG5cdG5vcm1zRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBSZWFkb25seVNldDxzdHJpbmc+IHtcblx0XHRjb25zdCBjYWNoZWQgPSB0aGlzLm5vcm1DYWNoZS5nZXQocGF0aCk7XG5cdFx0aWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcblx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0aWYgKGZpbGUpIHtcblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRmb3IgKGNvbnN0IGggb2YgY2FjaGU/LmhlYWRpbmdzID8/IFtdKSB7XG5cdFx0XHRcdG5vcm1zLmFkZChub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZykpO1xuXHRcdFx0fVxuXHRcdH1cblx0XHR0aGlzLm5vcm1DYWNoZS5zZXQocGF0aCwgbm9ybXMpO1xuXHRcdHJldHVybiBub3Jtcztcblx0fVxuXG5cdC8qKiBcdTdCMTRcdThCQjBcdTUxODVcdTVCQjkvXHU3RjEzXHU1QjU4XHU1M0Q4XHU1MzE2XHU1NDBFXHU4QzAzXHU3NTI4XHVGRjBDXHU0RjdGXHU4QkU1XHU2NTg3XHU0RUY2XHU3Njg0XHU2ODA3XHU5ODk4XHU5NkM2XHU1NDA4XHU1OTMxXHU2NTQ4XHUzMDAyICovXG5cdGludmFsaWRhdGVOb3JtcyhwYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUocGF0aCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblx0fVxuXG5cdHByaXZhdGUgbG9va3VwRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBGaWxlTG9va3VwIHwgbnVsbCB7XG5cdFx0aWYgKHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uICE9PSB0aGlzLnZlcnNpb24pIHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0bGV0IGxvb2t1cCA9IHRoaXMubG9va3VwQ2FjaGUuZ2V0KHBhdGgpO1xuXHRcdGlmIChsb29rdXApIHJldHVybiBsb29rdXA7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIHJldHVybiBudWxsO1xuXHRcdGxvb2t1cCA9IGJ1aWxkTG9va3VwKGVudHJpZXMsIHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlLnNldChwYXRoLCBsb29rdXApO1xuXHRcdHJldHVybiBsb29rdXA7XG5cdH1cblxuXHQvKipcblx0ICogXHU2RTMyXHU2N0QzXHU1QzQyXHU2N0U1XHU4QkUyXHVGRjFBXHU2N0QwXHU2NTg3XHU0RUY2XHU0RTJEXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDIHRleHQgXHU3Njg0XHU3QjJDIG9jY3VycmVuY2UgXHU2QjIxXHU1MUZBXHU3M0IwXHU3Njg0XHU2REYxXHU1RUE2XHUzMDAyXG5cdCAqICoqXHU4QzAzXHU3NTI4XHU1OTUxXHU3RUE2XHVGRjFBdGV4dCBcdTVGQzVcdTk4N0JcdTY2MkZcdTk1MkVcdTdBN0FcdTk1RjRcdTdFQzhcdTUwM0MqKlx1RkYwOFx1NjI2Qlx1NjNDRlx1N0JBMVx1N0VCRlx1NzY4NCBub3JtYWxpemVkIFx1OEY5M1x1NTFGQVx1NjIxNlxuXHQgKiBcdTZFMzJcdTY3RDMgRE9NIFx1NzY4NCBub3JtYWxpemVXaGl0ZXNwYWNlKHRleHRDb250ZW50KVx1RkYwOVx1MjAxNFx1MjAxNFx1OEZEOVx1OTFDQ1x1NTNFQVx1NTA1QVx1N0E3QVx1NzY3RFx1ODlDNFx1ODMwM1x1NTMxNlx1RkYwQ1xuXHQgKiBcdTRFMERcdTUxOERcdThERDFcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDEvXHU1MjY1XHU4ODRDXHU1MTg1XHU2ODA3XHU4QkIwXHVGRjFBZGVjb2RlSHRtbEVudGl0aWVzIFx1NEUwRFx1NjYyRlx1NUU0Mlx1N0I0OVx1NTFGRFx1NjU3MFx1RkYwQ1xuXHQgKiBcdTVCRjlcdTVERjJcdTg5RTNcdTc4MDFcdTY1ODdcdTY3MkNcdTUxOERcdTg5RTNcdTRFMDBcdTZCMjFcdTRGMUFcdTYyOEEgYCZsdDtgIFx1NkUzMlx1NjdEM1x1NjU4N1x1NjcyQ1x1OTUxOVx1OEJFRlx1NTc0RFx1N0YyOVx1NjIxMCBgPGBcdUZGMDhcdTdFQzhcdTlBOENcdTk4NzlcdUZGMDlcdTMwMDJcblx0ICogXHU0RTI1XHU2ODNDXHU2MzA5IG9jY3VycmVuY2UgXHU1MzM5XHU5MTREXHUyMDE0XHUyMDE0djIgXHU1OTUxXHU3RUE2XHU2NjJGXHUzMDBDXHU2NUUwXHU1NDBFXHU3RjAwXHU5NTJFXHU1M0VBXHU2MzA3XHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHUzMDBEXHVGRjBDXG5cdCAqIFx1N0VERFx1NEUwRFx1ODBGRFx1NTE1Q1x1NUU5NVx1NjdEM1x1ODI3Mlx1NTQwQ1x1NjU4N1x1NjcyQ1x1NzY4NFx1NTE3Nlx1NEVENlx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKi9cblx0bG9va3VwRGVwdGgocGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IERlcHRoIHwgbnVsbCB7XG5cdFx0Y29uc3QgbG9va3VwID0gdGhpcy5sb29rdXBGb3JQYXRoKHBhdGgpO1xuXHRcdGlmICghbG9va3VwKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCkpO1xuXHRcdGlmICghYnlPY2N1cnJlbmNlKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYnlPY2N1cnJlbmNlLmdldChvY2N1cnJlbmNlKSA/PyBudWxsO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJFNVx1NjU4N1x1NEVGNlx1NEUyRFx1NEUwRSBoZWFkaW5nIFx1NjU4N1x1NjcyQyArIG9jY3VycmVuY2UgXHU1QkY5XHU1RTk0XHU3Njg0KipcdTVCOUVcdTk2NDVcdTVCNThcdTUwQThcdTk1MkUqKlx1MzAwMlxuXHQgKiBcdTZFMDVcdTUzNTVcdTkxQ0NcdTUzRUZcdTgwRkRcdThFQkFcdTc3NDBcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdTc2ODRcdTk1MkVcdUZGMDhcdTU5ODJcdTYyNEJcdTUxOTkgYGEgIGJgXHVGRjA5XHVGRjBDXHU1MTk5XHU1MTY1XHU3RjE2XHU4RjkxXHU2NUY2XHU1RkM1XHU5ODdCXG5cdCAqIFx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1MjAxNFx1MjAxNFx1NTQyNlx1NTIxOVx1NjZGNFx1NjVCMFx1NEYxQVx1NjVCMFx1NTg5RVx1NEUwMFx1NEUyQVx1NUU3M1x1ODg0Q1x1OTUyRVx1ODAwQ1x1NjVFN1x1OTUyRVx1OTc1OVx1OUVEOFx1NTkzMVx1NjU0OFx1MzAwMlxuXHQgKiBcdTYyN0VcdTRFMERcdTUyMzBcdTY1RjZcdThGRDRcdTU2REVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDhcdTY1QjBcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDJcblx0ICovXG5cdGNhbm9uaWNhbEtleShwYXRoOiBzdHJpbmcsIG5vcm1hbGl6ZWRUZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IHN0cmluZyB7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHQvLyBcdTRFMEUgbG9va3VwRGVwdGggXHU1NDBDXHU0RTAwXHU1OTUxXHU3RUE2XHVGRjFBXHU4RjkzXHU1MTY1XHU1REYyXHU2NjJGXHU5NTJFXHU3QTdBXHU5NUY0XHU3RUM4XHU1MDNDXHVGRjBDXHU0RTBEXHU1MThEXHU0RThDXHU2QjIxXHU4OUM0XHU4MzAzXHU1MzE2XHUzMDAyXG5cdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uobm9ybWFsaXplZFRleHQpO1xuXHRcdGlmIChlbnRyaWVzKSB7XG5cdFx0XHRjb25zdCBub3JtcyA9IHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpO1xuXHRcdFx0Ly8gXHU2MzkyXHU1RThGXHU1NDBFXHU5MDREXHU1Mzg2XHVGRjFBXHU1OTFBXHU0RTJBXHU5NTJFXHU4OUM0XHU4MzAzXHU1MzE2XHU1MjMwXHU1NDBDXHU0RTAwXHU3NkVFXHU2ODA3XHU2NUY2XHU3RUQzXHU2NzlDXHU3ODZFXHU1QjlBXHU2MDI3XHVGRjBDXG5cdFx0XHQvLyBcdTRFMERcdTRGOURcdThENTZcdTVCRjlcdThDNjFcdTk1MkVcdTYzRDJcdTUxNjVcdTk4N0FcdTVFOEZcdUZGMDhcdTUxQjdcdTcwRURcdTUyQTBcdThGN0RcdThERUZcdTVGODRcdTRFMDBcdTgxRjRcdUZGMDlcdTMwMDJcblx0XHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoKSkge1xuXHRcdFx0XHRjb25zdCByZXNvbHZlZCA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRcdFx0aWYgKHJlc29sdmVkLnRleHQgPT09IG5vcm0gJiYgcmVzb2x2ZWQub2NjdXJyZW5jZSA9PT0gb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdHJldHVybiBrZXk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIGVudHJ5S2V5Rm9yKG5vcm0sIG9jY3VycmVuY2UpO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHU0RThCXHU1MkExXHVGRjA4XHU0RTMyXHU4ODRDXHVGRjA5XHVGRjFBXG5cdCAqICAxLiBcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTY3MDBcdTY1QjBcdTUxODVcdTVCQjlcdTVFNzZcdTg5RTNcdTY3OTBcdUZGMUJcblx0ICogIDIuIEpTT04gXHU2MzVGXHU1NzRGIFx1MjE5MiBcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdUZGMDhcdTdFRERcdTRFMERcdTc1MjhcdTdBN0FcdTZFMDVcdTUzNTVcdTg5ODZcdTc2RDZcdTUzOUZcdTY1ODdcdTRFRjZcdUZGMDlcdUZGMUJcblx0ICogIDMuIFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQlx1N0VEM1x1Njc5Q1x1NEUwRVx1NzhDMVx1NzZEOFx1NEUwMFx1ODFGNFx1NjVGNlx1NEUwRFx1NTE5OVx1NzZEOFx1RkYxQlxuXHQgKiAgNC4gXHU1MTk5XHU3NkQ4XHU1NDBFXHU3NkY0XHU2M0E1XHU0RUU1XHU2NzAwXHU2NUIwXHU1MTg1XHU1QkI5XHU2M0QwXHU0RUE0XHU1RkVCXHU3MTY3XHUzMDAyXG5cdCAqL1xuXHRtdXRhdGUoXG5cdFx0ZWRpdHM6IFJlYWRvbmx5QXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+LFxuXHQpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRjb25zdCByYXcgPSBhd2FpdCB0aGlzLnJlYWRSYXcoKTtcblx0XHRcdGxldCBiYXNlOiBEZXB0aERhdGEgPSB7fTtcblx0XHRcdGlmIChyYXcgIT09IG51bGwpIHtcblx0XHRcdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRcdFx0aWYgKHBhcnNlZC5lcnJvcikge1xuXHRcdFx0XHRcdHJldHVybiB7XG5cdFx0XHRcdFx0XHRvazogZmFsc2UsXG5cdFx0XHRcdFx0XHRjaGFuZ2VkOiBmYWxzZSxcblx0XHRcdFx0XHRcdGVycm9yOiBgcmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwOCR7cGFyc2VkLmVycm9yfVx1RkYwOVx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NjIxNlx1NTIyMFx1OTY2NFx1OEJFNVx1NjU4N1x1NEVGNlx1MzAwMmAsXG5cdFx0XHRcdFx0fTtcblx0XHRcdFx0fVxuXHRcdFx0XHRiYXNlID0gY2xvbmVEZXB0aERhdGEocGFyc2VkLmRhdGEpO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0YmFzZSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIHVua25vd24+PigpO1xuXHRcdFx0fVxuXHRcdFx0YXBwbHlFZGl0cyhiYXNlLCBlZGl0cyk7XG5cdFx0XHRjb25zdCBzZXJpYWxpemVkID0gc2VyaWFsaXplRGVwdGhEYXRhKGJhc2UpO1xuXHRcdFx0aWYgKHJhdyAhPT0gbnVsbCAmJiBzZXJpYWxpemVkID09PSByYXcpIHtcblx0XHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHJhdykpO1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGF3YWl0IHRoaXMuYWRhcHRlcigpLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplZCk7XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcoc2VyaWFsaXplZCkpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjYvXHU2NTg3XHU0RUY2XHU1OTM5XHU5MUNEXHU1NDdEXHU1NDBEXHVGRjFBXHU1NDBDXHU2QjY1XHU2NkY0XHU2NUIwXHU2RTA1XHU1MzU1XHU0RTJEXHU3Njg0XHU4REVGXHU1Rjg0XHU5NTJFXHUzMDAyICovXG5cdHJlbmFtZVBhdGgob2xkUGF0aDogc3RyaW5nLCBuZXdQYXRoOiBzdHJpbmcpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRjb25zdCByYXcgPSBhd2FpdCB0aGlzLnJlYWRSYXcoKTtcblx0XHRcdGlmIChyYXcgPT09IG51bGwpIHtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdFx0aWYgKHBhcnNlZC5lcnJvcikge1xuXHRcdFx0XHQvLyBcdTYzNUZcdTU3NEZcdTY1ODdcdTRFRjZcdTRFMERcdTc4QjBcdUZGMUFcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTU0MEVcdTY3NjFcdTc2RUVcdTRFQ0RcdTU3MjhcdTY1RTdcdThERUZcdTVGODRcdUZGMENcdTYyMTBcdTRFM0FcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTUzRUZcdTZFMDVcdTc0MDZcdTMwMDJcblx0XHRcdFx0cmV0dXJuIHsgb2s6IGZhbHNlLCBjaGFuZ2VkOiBmYWxzZSwgZXJyb3I6IHBhcnNlZC5lcnJvciB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgcmVtYXBwZWQgPSByZW1hcFBhdGgocGFyc2VkLmRhdGEsIG9sZFBhdGgsIG5ld1BhdGgpO1xuXHRcdFx0aWYgKHJlbWFwcGVkID09PSBwYXJzZWQuZGF0YSkge1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHNlcmlhbGl6ZWQgPSBzZXJpYWxpemVEZXB0aERhdGEocmVtYXBwZWQpO1xuXHRcdFx0YXdhaXQgdGhpcy5hZGFwdGVyKCkud3JpdGUoREFUQV9GSUxFLCBzZXJpYWxpemVkKTtcblx0XHRcdHRoaXMubm9ybUNhY2hlLmRlbGV0ZShvbGRQYXRoKTtcblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhzZXJpYWxpemVkKSk7XG5cdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogdHJ1ZSB9O1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYxQUpTT04gXHU5MUNDXHU2NzA5XHU4QkIwXHU1RjU1XHVGRjBDXHU0RjQ2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU2MjE2XHU2NTg3XHU0RUY2XHU1MTg1XHU2MjdFXHU0RTBEXHU1MjMwXHU1QkY5XHU1RTk0XHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqIFx1NEY5RFx1OEQ1NiBtZXRhZGF0YUNhY2hlXHVGRjFCXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHU3Njg0XHU2NTg3XHU0RUY2XHU0RTBEXHU1MjI0XHU2QjdCXHU1MjExXHUyMDE0XHUyMDE0XG5cdCAqIFx1NTNFQVx1NjcwOVx1Nzg2RVx1NUI5QVx1NjI2Qlx1NEUwRFx1NTIzMFx1NjgwN1x1OTg5OFx1NjI0RFx1N0I5NyBtaXNzaW5nLWhlYWRpbmdcdTMwMDJcblx0ICovXG5cdGNvbGxlY3RJbnZhbGlkRW50cmllcygpOiBJbnZhbGlkRW50cnlbXSB7XG5cdFx0Y29uc3Qgb3V0OiBJbnZhbGlkRW50cnlbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKHRoaXMuZGF0YSkpIHtcblx0XHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0XHRvdXQucHVzaCh7IHBhdGgsIGtleSwgZGVwdGgsIHJlYXNvbjogXCJtaXNzaW5nLWZpbGVcIiB9KTtcblx0XHRcdFx0fVxuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRpZiAoIWNhY2hlKSBjb250aW51ZTsgLy8gXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHVGRjFBXHU0RTBCXHU2QjIxXHU2MjUzXHU1RjAwXHU4QkJFXHU3RjZFXHU5ODc1XHU1MThEXHU3NzBCXHUzMDAyXG5cdFx0XHRjb25zdCBoZWFkaW5ncyA9IChjYWNoZS5oZWFkaW5ncyA/PyBbXSkgYXMgSGVhZGluZ0NhY2hlW107XG5cdFx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQoaGVhZGluZ3MubWFwKChoKSA9PiBub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZykpKTtcblx0XHRcdGNvbnN0IG1heE9jY3VycmVuY2UgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdFx0Zm9yIChjb25zdCBoIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZyk7XG5cdFx0XHRcdG1heE9jY3VycmVuY2Uuc2V0KG5vcm0sIChtYXhPY2N1cnJlbmNlLmdldChub3JtKSA/PyAwKSArIDEpO1xuXHRcdFx0fVxuXHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0Y29uc3QgeyB0ZXh0LCBvY2N1cnJlbmNlIH0gPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0XHRcdGNvbnN0IGF2YWlsYWJsZSA9IG1heE9jY3VycmVuY2UuZ2V0KHRleHQpID8/IDA7XG5cdFx0XHRcdGlmIChhdmFpbGFibGUgPCBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0b3V0LnB1c2goeyBwYXRoLCBrZXksIGRlcHRoLCByZWFzb246IFwibWlzc2luZy1oZWFkaW5nXCIgfSk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIG91dDtcblx0fVxuXG5cdC8qKiBcdTRFMDBcdTk1MkVcdTZFMDVcdTc0MDZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMUFcdThENzAgbXV0YXRlIFx1NTQwOFx1NUU3Nlx1NkQ0MVx1N0EwQlx1RkYwQ1x1NTNFQVx1NTIyMFx1OTY2NFx1Nzg2RVx1OEJBNFx1NzY4NFx1NTkzMVx1NjU0OFx1OTUyRVx1MzAwMiAqL1xuXHRjbGVhbnVwSW52YWxpZEVudHJpZXMoKTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRjb25zdCBpbnZhbGlkID0gdGhpcy5jb2xsZWN0SW52YWxpZEVudHJpZXMoKTtcblx0XHRpZiAoaW52YWxpZC5sZW5ndGggPT09IDApIHJldHVybiBQcm9taXNlLnJlc29sdmUoeyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfSk7XG5cdFx0cmV0dXJuIHRoaXMubXV0YXRlKFxuXHRcdFx0aW52YWxpZC5tYXAoKGVudHJ5KSA9PiAoeyBwYXRoOiBlbnRyeS5wYXRoLCBrZXk6IGVudHJ5LmtleSwgZGVwdGg6IG51bGwgfSkpLFxuXHRcdCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1OEZDMVx1NzlGQlx1RkYxQVx1NjI2Qlx1NjNDRlx1NTE2OCB2YXVsdCBcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1RkYwQ1x1NzUxRlx1NjIxMFx1NkUwNVx1NTM1NVx1Njc2MVx1NzZFRVx1RkYxQlxuICogXHU3ODZFXHU4QkE0XHU1NDBFXHU1OTA3XHU0RUZEXHU1MzlGXHU2NTg3XHU0RUY2XHUzMDAxXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHUzMDAxXHU2MjhBXHU2NzYxXHU3NkVFXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblx1MzAwMlxuICogXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU1NzI4IHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NSByZWFkaW5nLWRlcHRoLWJhY2t1cC88XHU2NUY2XHU5NUY0XHU2MjMzPi8gXHU0RTBCXHVGRjBDXHU0RkREXHU3NTU5XHU1MzlGXHU4REVGXHU1Rjg0XHU3RUQzXHU2Nzg0XHUzMDAyXG4gKlxuICogXHU1MTczXHU5NTJFXHU2QjYzXHU3ODZFXHU2MDI3XHU3RUE2XHU2NzVGXHVGRjA4cmV2aWV3ZXIgXHU1OTBEXHU3M0IwXHU1NDBFXHU0RkVFXHU1OTBEXHVGRjA5XHVGRjFBXG4gKiAgLSBcdTU5MDdcdTRFRkRcdTRFMEVcdTY1MzlcdTUxOTlcdTVGQzVcdTk4N0JcdThCRkJcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdUZGMDhcdTUzNTVcdTZCMjFcdThCRkJcdTUzRDZcdUZGMDlcdUZGMENcdTU0MjZcdTUyMTlcdTU5MDdcdTRFRkRcdTRFMERcdTY2MkZcdTg4QUJcdTY1MzlcdTUyNERcdTc2ODRcdTc3MUZcdThFQUJcdUZGMUJcbiAqICAtIHJlbW92ZWRLZXlzIFx1NTNFQVx1NTcyOCB2YXVsdC5tb2RpZnkgXHU2MjEwXHU1MjlGXHU1NDBFXHU4QkIwXHU1RjU1XHVGRjBDXHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHU3Njg0XHU2NzYxXHU3NkVFXHU3RUREXHU0RTBEXHU4RkRCXHU2RTA1XHU1MzU1XHVGRjFCXG4gKiAgLSBcdTYyNkJcdTYzQ0ZcdUZGMDhkcnktcnVuXHVGRjA5XHU0RTBFXHU2MjY3XHU4ODRDXHU0RTRCXHU5NUY0XHU2NTg3XHU0RUY2XHU1M0VGXHU4MEZEXHU4OEFCXHU3RjE2XHU4RjkxXHVGRjFBXHU2MjY3XHU4ODRDXHU2NUY2XHU1QkY5XHU2QkNGXHU0RTJBXHU2NTg3XHU0RUY2XHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHVGRjBDXG4gKiAgICBcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTRFMEUgZHJ5LXJ1biBcdTU0N0RcdTRFMkRcdTRFMERcdTRFMDBcdTgxRjRcdTc2ODRcdTY3NjFcdTc2RUVcdThERjNcdThGQzdcdTVFNzZcdTYyQTVcdTU0NEFcdUZGMUJcbiAqICAtIFx1NjI2Qlx1NjNDRlx1NUZDNVx1OTg3Qlx1NjM5Mlx1OTY2NFx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1ODFFQVx1OEVBQlx1RkYwQ1x1NTQyNlx1NTIxOVx1NEU4Q1x1NkIyMVx1OEZDMVx1NzlGQlx1NEYxQVx1NjUzOVx1NTE5OVx1NjVFN1x1NTkwN1x1NEVGRFx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgU2Nhbk1hdGNoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgc2NhbkNsZWFuSGVhZGluZ3MsIHNjYW5NaWdyYXRpb25UYWdzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuZXhwb3J0IHsgc2Nhbk1pZ3JhdGlvblRhZ3MgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5pbXBvcnQgdHlwZSB7IE1pZ3JhdGlvblRhZ0hpdCB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcblxuZXhwb3J0IGNvbnN0IEJBQ0tVUF9ST09UID0gXCJyZWFkaW5nLWRlcHRoLWJhY2t1cFwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkNvbGxpc2lvbiB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdC8qKiBcdThCRTVcdTk1MkVcdTYzMDlcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdThCRURcdTRFNDlcdTRGMUFcdTdFRDFcdTUyMzBcdTc2ODRcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTMwMDIgKi9cblx0YmFzZTogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uU2NhbiB7XG5cdGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdO1xuXHQvKiogXHU2NzA5XHU1NDdEXHU0RTJEXHU2ODA3XHU3QjdFXHU3Njg0XHU2NTg3XHU0RUY2XHU2NTcwXHUzMDAyICovXG5cdGZpbGVDb3VudDogbnVtYmVyO1xuXHRpbnRlbnNpdmVDb3VudDogbnVtYmVyO1xuXHRza2ltQ291bnQ6IG51bWJlcjtcblx0bWF0Y2hlczogU2Nhbk1hdGNoW107XG5cdC8qKiBcdTRGMUFcdTRFMEVcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTY0OUVcdTk1MkVcdTc2ODRcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdUZGMDh4I04gXHU1NDBDXHU2NUY2XHU2NjJGIHggXHU3Njg0XHU3QjJDIE4gXHU2QjIxXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHVGRjA5XHUyMDE0XHUyMDE0XHU1NDA4XHU1RTc2XHU2NUY2XHU4REYzXHU4RkM3XHUzMDAyICovXG5cdGNvbGxpc2lvbnM6IE1pZ3JhdGlvbkNvbGxpc2lvbltdO1xufVxuXG4vKiogXHU2MjZCXHU2M0NGXHU1MTY4IHZhdWx0IFx1NzY4NFx1OEZDMVx1NzlGQlx1NTAxOVx1OTAwOVx1MzAwMlx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1NzY4NFx1NjU4N1x1NEVGNlx1OTc1OVx1OUVEOFx1OERGM1x1OEZDN1x1RkYxQlx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1NkMzOFx1NEUwRFx1NjI2Qlx1NjNDRlx1MzAwMiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNjYW5WYXVsdEZvck1pZ3JhdGlvbihhcHA6IEFwcCk6IFByb21pc2U8TWlncmF0aW9uU2Nhbj4ge1xuXHRjb25zdCBoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSA9IFtdO1xuXHRjb25zdCBmaWxlcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXHQvLyBcdTYyNkJcdTYzQ0ZcdTk2MzZcdTZCQjVcdTVDMzFcdTdGMTNcdTVCNThcdTUxODVcdTVCQjlcdUZGMUFcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdTRFMEVcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdTkwRkRcdTg5ODFcdTc1MjhcdUZGMENcdTkwN0ZcdTUxNERcdTRFOENcdTZCMjFcdThCRkJcdTUzRDZcdTMwMDJcblx0Y29uc3QgY29udGVudHNCeVBhdGggPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuXHRmb3IgKGNvbnN0IGZpbGUgb2YgYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKSkge1xuXHRcdGlmIChmaWxlLnBhdGggPT09IEJBQ0tVUF9ST09UIHx8IGZpbGUucGF0aC5zdGFydHNXaXRoKGAke0JBQ0tVUF9ST09UfS9gKSkge1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGxldCBjb250ZW50OiBzdHJpbmc7XG5cdFx0dHJ5IHtcblx0XHRcdGNvbnRlbnQgPSBhd2FpdCBhcHAudmF1bHQucmVhZChmaWxlKTtcblx0XHR9IGNhdGNoIHtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRjb25zdCBmaWxlSGl0cyA9IHNjYW5NaWdyYXRpb25UYWdzKGNvbnRlbnQsIGZpbGUucGF0aCk7XG5cdFx0aWYgKGZpbGVIaXRzLmxlbmd0aCA+IDApIHtcblx0XHRcdGhpdHMucHVzaCguLi5maWxlSGl0cyk7XG5cdFx0XHRmaWxlcy5hZGQoZmlsZS5wYXRoKTtcblx0XHRcdGNvbnRlbnRzQnlQYXRoLnNldChmaWxlLnBhdGgsIGNvbnRlbnQpO1xuXHRcdH1cblx0fVxuXHRsZXQgaW50ZW5zaXZlQ291bnQgPSAwO1xuXHRsZXQgc2tpbUNvdW50ID0gMDtcblx0Y29uc3QgbWF0Y2hlczogU2Nhbk1hdGNoW10gPSBbXTtcblx0Zm9yIChjb25zdCBoaXQgb2YgaGl0cykge1xuXHRcdGlmIChoaXQuZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIGludGVuc2l2ZUNvdW50Kys7XG5cdFx0ZWxzZSBza2ltQ291bnQrKztcblx0XHRtYXRjaGVzLnB1c2goeyBwYXRoOiBoaXQucGF0aCwga2V5OiBoaXQua2V5LCBkZXB0aDogaGl0LmRlcHRoIH0pO1xuXHR9XG5cdC8vIFx1NjQ5RVx1OTUyRVx1NjhDMFx1NkQ0Qlx1RkYxQVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRSB4I04gXHU3Njg0ICNOIFx1Njc2NVx1ODFFQVx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1MzAwMVx1NEUxNFx1NjU4N1x1NEVGNlx1NEUyRFx1OEZEOFx1NUI1OFx1NTcyOFx1NUI1N1x1OTc2Mlx1NTQwQ1x1NTQwRFx1NjgwN1x1OTg5OFx1NjVGNlx1RkYwQ1xuXHQvLyBcdTZEODhcdTZCNjdcdTg5QzRcdTUyMTlcdUZGMDhcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdTRGMThcdTUxNDhcdUZGMDlcdThCQTlcdTVCODNcdTZDMzhcdThGRENcdTdFRDFcdTUyMzAgeFx1MjAxNFx1MjAxNFx1NTE5OVx1NTE2NVx1NTM3M1x1OTUxOVx1N0VEMVx1RkYwQ1x1NUZDNVx1OTg3Qlx1OERGM1x1OEZDN1x1MzAwMlxuXHQvLyBcdTU0N0RcdTRFMkRcdTY3MkNcdThFQUJcdTVDMzFcdTY2MkZcdTkwQTNcdTRFMkFcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdUZGMDhrZXlGcm9tT2NjdXJyZW5jZT1mYWxzZVx1RkYwOVx1NjVGNlx1NjVFMFx1NkI2N1x1NEU0OVx1RkYwQ1x1NEUwRFx1N0I5N1x1NjQ5RVx1OTUyRVx1MzAwMlxuXHRjb25zdCBjb2xsaXNpb25zOiBNaWdyYXRpb25Db2xsaXNpb25bXSA9IFtdO1xuXHRjb25zdCBzdWZmaXhSZSA9IC9eKC4qKSMoXFxkKykkLztcblx0Zm9yIChjb25zdCBmaWxlUGF0aCBvZiBmaWxlcykge1xuXHRcdGNvbnN0IGZpbGVIaXRzID0gaGl0cy5maWx0ZXIoKGgpID0+IGgucGF0aCA9PT0gZmlsZVBhdGgpO1xuXHRcdGNvbnN0IGNvbnRlbnQgPSBjb250ZW50c0J5UGF0aC5nZXQoZmlsZVBhdGgpO1xuXHRcdGlmICh0eXBlb2YgY29udGVudCAhPT0gXCJzdHJpbmdcIikgY29udGludWU7XG5cdFx0Y29uc3QgbGl0ZXJhbE5vcm1zID0gbmV3IFNldChcblx0XHRcdHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpLm1hcCgocm93KSA9PiByb3cuY2xlYW5Ob3JtYWxpemVkKSxcblx0XHQpO1xuXHRcdGZvciAoY29uc3QgaGl0IG9mIGZpbGVIaXRzKSB7XG5cdFx0XHRpZiAoIWhpdC5rZXlGcm9tT2NjdXJyZW5jZSkgY29udGludWU7XG5cdFx0XHRjb25zdCBtID0gc3VmZml4UmUuZXhlYyhoaXQua2V5KTtcblx0XHRcdGlmICghbSkgY29udGludWU7XG5cdFx0XHRpZiAobGl0ZXJhbE5vcm1zLmhhcyhoaXQua2V5KSkge1xuXHRcdFx0XHRjb2xsaXNpb25zLnB1c2goe1xuXHRcdFx0XHRcdHBhdGg6IGhpdC5wYXRoLFxuXHRcdFx0XHRcdGtleTogaGl0LmtleSxcblx0XHRcdFx0XHRiYXNlOiBtWzFdLFxuXHRcdFx0XHRcdG9jY3VycmVuY2U6IHBhcnNlSW50KG1bMl0sIDEwKSxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cdHJldHVybiB7XG5cdFx0aGl0cyxcblx0XHRmaWxlQ291bnQ6IGZpbGVzLnNpemUsXG5cdFx0aW50ZW5zaXZlQ291bnQsXG5cdFx0c2tpbUNvdW50LFxuXHRcdG1hdGNoZXMsXG5cdFx0Y29sbGlzaW9ucyxcblx0fTtcbn1cblxuZnVuY3Rpb24gdGltZXN0YW1wKCk6IHN0cmluZyB7XG5cdGNvbnN0IGQgPSBuZXcgRGF0ZSgpO1xuXHRjb25zdCBwYWQgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCBcIjBcIik7XG5cdHJldHVybiAoXG5cdFx0YCR7ZC5nZXRGdWxsWWVhcigpfSR7cGFkKGQuZ2V0TW9udGgoKSArIDEpfSR7cGFkKGQuZ2V0RGF0ZSgpKX1gICtcblx0XHRgLSR7cGFkKGQuZ2V0SG91cnMoKSl9JHtwYWQoZC5nZXRNaW51dGVzKCkpfSR7cGFkKGQuZ2V0U2Vjb25kcygpKX1gXG5cdCk7XG59XG5cbmludGVyZmFjZSBBZGFwdGVyV2l0aElPIHtcblx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHR3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG5cdG1rZGlyKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uQXBwbHlSZXN1bHQge1xuXHRiYWNrdXBEaXI6IHN0cmluZztcblx0YmFja2VkVXBGaWxlczogbnVtYmVyO1xuXHRtb2RpZmllZEZpbGVzOiBudW1iZXI7XG5cdHJlbW92ZWRUYWdzOiBudW1iZXI7XG5cdC8qKiBcdTY4MDdcdTdCN0VcdTYyMTBcdTUyOUZcdTUyMjBcdTk2NjRcdTc2ODRcdTg4NENcdUZGMUFgJHtwYXRofToke2xpbmV9YFx1RkYwQ1x1NEY5Qlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1N0NCRVx1Nzg2RVx1OEZDN1x1NkVFNFx1MzAwMiAqL1xuXHRyZW1vdmVkS2V5czogU2V0PHN0cmluZz47XG5cdC8qKiBcdTUyMjBcdTk2NjRcdTYyMTBcdTUyOUZcdTc2ODRcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdUZGMDhcdTc1MjhcdTRFOEVcdTU0MDhcdTVFNzZcdTZFMDVcdTUzNTVcdUZGMUJcdTg4NENcdTUzRjdcdTRFMEVcdTk1MkVcdTYzMDlcdTYyNjdcdTg4NENcdTY1RjZcdTc2ODRcdTY1ODdcdTRFRjZcdTcyQjZcdTYwMDFcdThCQTFcdTdCOTdcdUZGMDlcdTMwMDIgKi9cblx0YXBwbGllZEhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdO1xuXHQvKiogXHU2MjY3XHU4ODRDXHU2NUY2XHU1NDA0XHU2NTg3XHU0RUY2XHU3Njg0XHU2NUIwXHU5QzlDXHU1MTg1XHU1QkI5XHVGRjA4XHU4RkMxXHU3OUZCXHU1MjREXHU1RkVCXHU3MTY3XHVGRjBDXHU3NTI4XHU0RThFXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU4QkExXHU3Qjk3XHVGRjFCXHU0RUM1XHU1NDJCXHU1QjlFXHU5NjQ1XHU1M0MyXHU0RTBFXHU1OTA0XHU3NDA2XHU3Njg0XHU2NTg3XHU0RUY2XHVGRjA5XHUzMDAyICovXG5cdGZyZXNoQ29udGVudHM6IE1hcDxzdHJpbmcsIHN0cmluZz47XG5cdC8qKiBcdTY1MzlcdTUxOTlcdTYyMTBcdTUyOUZcdTU0MEVcdTU0MDRcdTY1ODdcdTRFRjZcdTc2ODRcdTY3MDBcdTdFQzhcdTUxODVcdTVCQjlcdUZGMDhcdTc1MjhcdTRFOEVcdTYzMDlcdTY3MDBcdTdFQzhcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdThCQTFcdTdCOTdcdTU0MDhcdTVFNzZcdTk1MkVcdUZGMDlcdTMwMDIgKi9cblx0ZmluYWxDb250ZW50czogTWFwPHN0cmluZywgc3RyaW5nPjtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1NjUzOVx1NTJBOFx1NUJGQ1x1ODFGNFx1OERGM1x1OEZDN1x1NzY4NFx1Njc2MVx1NzZFRVx1NjU3MFx1MzAwMiAqL1xuXHRzdGFsZVNraXBwZWQ6IG51bWJlcjtcblx0ZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1OTAxMFx1N0VBN1x1NTIxQlx1NUVGQVx1NzZFRVx1NUY1NVx1RkYxQVx1NEUwRFx1NEY5RFx1OEQ1NiBhZGFwdGVyLm1rZGlyIFx1NjYyRlx1NTQyNlx1OTAxMlx1NUY1Mlx1NzY4NFx1NUI5RVx1NzNCMFx1N0VDNlx1ODI4Mlx1MzAwMiAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sIHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBwYXJ0cyA9IHBhdGguc3BsaXQoXCIvXCIpLmZpbHRlcigocCkgPT4gcC5sZW5ndGggPiAwKTtcblx0bGV0IGN1cnJlbnQgPSBcIlwiO1xuXHRmb3IgKGNvbnN0IHBhcnQgb2YgcGFydHMpIHtcblx0XHRjdXJyZW50ID0gY3VycmVudC5sZW5ndGggPT09IDAgPyBwYXJ0IDogYCR7Y3VycmVudH0vJHtwYXJ0fWA7XG5cdFx0aWYgKCEoYXdhaXQgYWRhcHRlci5leGlzdHMoY3VycmVudCkpKSB7XG5cdFx0XHRhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cnJlbnQpO1xuXHRcdH1cblx0fVxufVxuXG4vKiogXHU0RTI0XHU0RTJBXHU1NDdEXHU0RTJEXHU2NjJGXHU1NDI2XHU2MzA3XHU1NDExXHU1NDBDXHU0RTAwXHU2NzYxXHU4RkMxXHU3OUZCXHU2NzYxXHU3NkVFXHVGRjA4XHU4ODRDXHU1M0Y3ICsgXHU2REYxXHU1RUE2ICsgXHU5NTJFXHVGRjA5XHUzMDAyICovXG5mdW5jdGlvbiBzYW1lSGl0KGE6IE1pZ3JhdGlvblRhZ0hpdCwgYjogTWlncmF0aW9uVGFnSGl0KTogYm9vbGVhbiB7XG5cdHJldHVybiBhLmxpbmUgPT09IGIubGluZSAmJiBhLmRlcHRoID09PSBiLmRlcHRoICYmIGEua2V5ID09PSBiLmtleSAmJiBhLnJhd0xpbmUgPT09IGIucmF3TGluZTtcbn1cblxuLyoqXG4gKiBcdTYyNjdcdTg4NENcdThGQzFcdTc5RkJcdTc2ODRcdTY1ODdcdTRFRjZcdTRGQTdcdTY0Q0RcdTRGNUNcdUZGMUFcdTU5MDdcdTRFRkQgXHUyMTkyIFx1OTAxMFx1NjU4N1x1NEVGNlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1ODg0Q1x1NUMzRVx1MzAwMlxuICogXHU2QkNGXHU0RTJBXHU2NTg3XHU0RUY2XHU1M0VBXHU4QkZCXHU0RTAwXHU2QjIxXHVGRjFBXHU1OTA3XHU0RUZEXHU3Njg0XHU1RkVCXHU3MTY3XHU0RTBFXHU2NTM5XHU1MTk5XHU3Njg0XHU1RTk1XHU2NzJDXHU2NjJGXHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHVGRjBDXG4gKiBcdTRFMERcdTVCNThcdTU3MjhcdTMwMENcdTU5MDdcdTRFRkQgQSBcdTcyNDhcdTY3MkNcdTMwMDFcdTUxOTlcdTUxNjUgQiBcdTcyNDhcdTY3MkNcdTMwMERcdTc2ODRcdTdBOTdcdTUzRTNcdTMwMDJcbiAqIFx1OEZENFx1NTZERVx1OTUxOVx1OEJFRlx1NTIxN1x1ODg2OFx1ODAwQ1x1NEUwRFx1NjYyRlx1NjI5Qlx1NTFGQVx1MjAxNFx1MjAxNFx1OTBFOFx1NTIwNlx1NjU4N1x1NEVGNlx1NTkzMVx1OEQyNVx1NjVGNlx1NTE3Nlx1NEY1OVx1NjU4N1x1NEVGNlx1N0VFN1x1N0VFRFx1RkYxQlxuICogXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU3NTMxIG1haW4udHMgXHU3NTI4IGFwcGxpZWRIaXRzIFx1NjI2N1x1ODg0Q1x1MzAwMlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3ZlVGFnc1dpdGhCYWNrdXAoXG5cdGFwcDogQXBwLFxuXHRoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcbik6IFByb21pc2U8TWlncmF0aW9uQXBwbHlSZXN1bHQ+IHtcblx0Ly8gU0FGRVRZOiBcdTRFMEUgZGF0YS1zdG9yZSBcdTc2RjhcdTU0MENcdUZGMENhZGFwdGVyIFx1NzY4NCBleGlzdHMvcmVhZC93cml0ZS9ta2RpciBcdTY2MkZcblx0Ly8gXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2IEFQSVx1RkYxQm1rZGlyIFx1NzUyOFx1NEU4RVx1NTIxQlx1NUVGQVx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1MzAwMlxuXHRjb25zdCBhZGFwdGVyID0gYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyBBZGFwdGVyV2l0aElPO1xuXHRjb25zdCBiYWNrdXBEaXIgPSBgJHtCQUNLVVBfUk9PVH0vJHt0aW1lc3RhbXAoKX1gO1xuXHRjb25zdCByZXN1bHQ6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0ID0ge1xuXHRcdGJhY2t1cERpcixcblx0XHRiYWNrZWRVcEZpbGVzOiAwLFxuXHRcdG1vZGlmaWVkRmlsZXM6IDAsXG5cdFx0cmVtb3ZlZFRhZ3M6IDAsXG5cdFx0cmVtb3ZlZEtleXM6IG5ldyBTZXQ8c3RyaW5nPigpLFxuXHRcdGFwcGxpZWRIaXRzOiBbXSxcblx0XHRmcmVzaENvbnRlbnRzOiBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpLFxuXHRcdGZpbmFsQ29udGVudHM6IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCksXG5cdFx0c3RhbGVTa2lwcGVkOiAwLFxuXHRcdGVycm9yczogW10sXG5cdH07XG5cblx0Y29uc3QgYnlQYXRoID0gbmV3IE1hcDxzdHJpbmcsIE1pZ3JhdGlvblRhZ0hpdFtdPigpO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKCFieVBhdGguaGFzKGhpdC5wYXRoKSkgYnlQYXRoLnNldChoaXQucGF0aCwgW10pO1xuXHRcdGJ5UGF0aC5nZXQoaGl0LnBhdGgpPy5wdXNoKGhpdCk7XG5cdH1cblxuXHRmb3IgKGNvbnN0IFtwYXRoLCBmaWxlSGl0c10gb2YgYnlQYXRoKSB7XG5cdFx0YXdhaXQgYXBwbHlUb0ZpbGUoYXBwLCBhZGFwdGVyLCBiYWNrdXBEaXIsIHBhdGgsIGZpbGVIaXRzLCByZXN1bHQpO1xuXHR9XG5cdHJldHVybiByZXN1bHQ7XG59XG5cbi8qKiBcdTU5MDRcdTc0MDZcdTUzNTVcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMUFcdThCRkJcdTUzRDZcdTRFMDBcdTZCMjEgXHUyMTkyIFx1OTFDRFx1NjI2Qlx1NjgyMVx1OUE4QyBcdTIxOTIgXHU1OTA3XHU0RUZEIFx1MjE5MiBcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTMwMDJcdTk1MTlcdThCRUZcdTUzRUFcdTUxNjUgcmVzdWx0XHVGRjBDXHU0RTBEXHU2MjlCXHU1MUZBXHUzMDAyICovXG5hc3luYyBmdW5jdGlvbiBhcHBseVRvRmlsZShcblx0YXBwOiBBcHAsXG5cdGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sXG5cdGJhY2t1cERpcjogc3RyaW5nLFxuXHRwYXRoOiBzdHJpbmcsXG5cdGZpbGVIaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcblx0cmVzdWx0OiBNaWdyYXRpb25BcHBseVJlc3VsdCxcbik6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBmaWxlID0gYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0aWYgKCFmaWxlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU4REYzXHU4RkM3YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0Ly8gXHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHVGRjFBXHU1OTA3XHU0RUZEXHU0RTBFXHU2NTM5XHU1MTk5XHU1MTcxXHU3NTI4XHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHU1RkVCXHU3MTY3XHUzMDAyXG5cdGxldCBjb250ZW50OiBzdHJpbmc7XG5cdHRyeSB7XG5cdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUgYXMgVEZpbGUpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlcdUZGMENcdThERjNcdThGQzdgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHQvLyBkcnktcnVuIFx1NEU0Qlx1NTQwRVx1NjU4N1x1NEVGNlx1NTNFRlx1ODBGRFx1ODhBQlx1N0YxNlx1OEY5MVx1OEZDN1x1RkYxQVx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1RkYwQ1x1OTAxMFx1Njc2MVx1NkJENFx1NUJGOVx1MzAwMlxuXHQvLyBcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTdGM0EvXHU1M0Q4XHU3Njg0XHU2NzYxXHU3NkVFXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MjIwXHU2ODA3XHU3QjdFXHU0RTVGXHU0RTBEXHU4RkRCXHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFCXG5cdC8vIFx1NEUwMFx1ODFGNFx1Njc2MVx1NzZFRVx1NzY4NFx1ODg0Q1x1NTNGN1x1MzAwMVx1OTUyRVx1MzAwMW9jY3VycmVuY2UgXHU0RUU1XHU2NUIwXHU5QzlDXHU2MjZCXHU2M0NGXHU0RTNBXHU1MUM2XHUzMDAyXG5cdGNvbnN0IGZyZXNoSGl0cyA9IHNjYW5NaWdyYXRpb25UYWdzKGNvbnRlbnQsIHBhdGgpO1xuXHRjb25zdCB1c2FibGU6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgc3RhbGUgb2YgZmlsZUhpdHMpIHtcblx0XHRjb25zdCBmcmVzaCA9IGZyZXNoSGl0cy5maW5kKChoKSA9PiBzYW1lSGl0KGgsIHN0YWxlKSk7XG5cdFx0aWYgKGZyZXNoKSB7XG5cdFx0XHR1c2FibGUucHVzaChmcmVzaCk7XG5cdFx0fSBlbHNlIHtcblx0XHRcdHJlc3VsdC5zdGFsZVNraXBwZWQrKztcblx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChcblx0XHRcdFx0YCR7cGF0aH06JHtzdGFsZS5saW5lICsgMX0gXHU2MjZCXHU2M0NGXHU1NDBFXHU1MTg1XHU1QkI5XHU1REYyXHU1M0Q4XHU1MzE2XHVGRjBDXHU4QkU1XHU2NzYxXHU4REYzXHU4RkM3XHVGRjA4XHU1M0VGXHU5MUNEXHU2NUIwXHU4RkQwXHU4ODRDXHU4RkMxXHU3OUZCXHVGRjA5YCxcblx0XHRcdCk7XG5cdFx0fVxuXHR9XG5cdGlmICh1c2FibGUubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdHJlc3VsdC5mcmVzaENvbnRlbnRzLnNldChwYXRoLCBjb250ZW50KTtcblxuXHR0cnkge1xuXHRcdC8vIFx1NTkwN1x1NEVGRFx1NEZERFx1NzU1OVx1NTM5Rlx1NzZFRVx1NUY1NVx1N0VEM1x1Njc4NFx1RkYxQlx1NUZFQlx1NzE2N1x1NUMzMVx1NjYyRlx1NTM3M1x1NUMwNlx1ODhBQlx1NjUzOVx1NTE5OVx1NzY4NFx1NTE4NVx1NUJCOVx1NjcyQ1x1OEVBQlx1MzAwMlxuXHRcdGNvbnN0IGJhY2t1cFBhdGggPSBgJHtiYWNrdXBEaXJ9LyR7cGF0aH1gO1xuXHRcdGNvbnN0IHBhcmVudCA9IGJhY2t1cFBhdGguc2xpY2UoMCwgYmFja3VwUGF0aC5sYXN0SW5kZXhPZihcIi9cIikpO1xuXHRcdGF3YWl0IGVuc3VyZURpcihhZGFwdGVyLCBwYXJlbnQpO1xuXHRcdGF3YWl0IGFkYXB0ZXIud3JpdGUoYmFja3VwUGF0aCwgY29udGVudCk7XG5cdFx0cmVzdWx0LmJhY2tlZFVwRmlsZXMrKztcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NTkwN1x1NEVGRFx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5XHVGRjBDXHU4QkU1XHU2NTg3XHU0RUY2XHU4REYzXHU4RkM3XHU0RTBEXHU2NTM5YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0dHJ5IHtcblx0XHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdFx0Y29uc3QgcGVuZGluZzogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHVzYWJsZSkge1xuXHRcdFx0Ly8gXHU2MjZCXHU2M0NGXHU1QzQyXHU3Njg0IHJhd0xpbmUvbGluZVdpdGhvdXRUYWcgXHU1REYyXHU1M0JCIFxcclx1RkYxQnNwbGl0IFx1NTQwRVx1NzY4NFx1NTM5Rlx1NTlDQlx1ODg0Q1x1NTNFRlx1ODBGRFx1NUUyNiBcXHJcdUZGMDhDUkxGIFx1NjU4N1x1NEVGNlx1RkYwOVx1RkYwQ1xuXHRcdFx0Ly8gXHU2QkQ0XHU1QkY5XHU0RTBFXHU2NkZGXHU2MzYyXHU5MEZEXHU2MzA5XHU1M0JCIFxcciBcdTUzRTNcdTVGODRcdTMwMDFcdTUxOTlcdTU2REVcdTY1RjZcdTYyOEFcdTUzOUZcdTg4NENcdTc2ODQgXFxyIFx1ODg2NVx1NTZERVx1NTNCQlx1RkYwQ1x1NEUwRFx1OTg3QVx1NEZCRlx1NjUzOVx1NTNEOFx1NjU4N1x1NEVGNlx1NjM2Mlx1ODg0Q1x1OThDRVx1NjgzQ1x1MzAwMlxuXHRcdFx0Y29uc3Qgb3JpZ2luYWxMaW5lID0gbGluZXNbZnJlc2gubGluZV07XG5cdFx0XHRjb25zdCB0cmFpbGluZ0NyID0gb3JpZ2luYWxMaW5lLmVuZHNXaXRoKFwiXFxyXCIpID8gXCJcXHJcIiA6IFwiXCI7XG5cdFx0XHRpZiAob3JpZ2luYWxMaW5lLnJlcGxhY2UoL1xcciskLywgXCJcIikgIT09IGZyZXNoLnJhd0xpbmUpIHtcblx0XHRcdFx0Ly8gXHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHU3Njg0XHU1MTg1XHU1QkI5XHU0RTBEXHU1RTk0XHU1MThEXHU1M0Q4XHU1MzE2XHVGRjFCXHU5NjMyXHU1RkExXHU2MDI3XHU0RkREXHU3NTU5XHU2ODIxXHU5QThDXHVGRjBDXHU1OTMxXHU4RDI1XHU1M0VBXHU1RjcxXHU1NENEXHU4QkU1XHU4ODRDXHUzMDAyXG5cdFx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofToke2ZyZXNoLmxpbmUgKyAxfSBcdTg4NENcdTUxODVcdTVCQjlcdTVGMDJcdTVFMzhcdUZGMENcdThCRTVcdTY4MDdcdTdCN0VcdTY3MkFcdTUyMjBcdTk2NjRgKTtcblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRsaW5lc1tmcmVzaC5saW5lXSA9IGZyZXNoLmxpbmVXaXRob3V0VGFnICsgdHJhaWxpbmdDcjtcblx0XHRcdHBlbmRpbmcucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdGlmIChwZW5kaW5nLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGZpbmFsQ29udGVudCA9IGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdFx0YXdhaXQgYXBwLnZhdWx0Lm1vZGlmeShmaWxlIGFzIFRGaWxlLCBmaW5hbENvbnRlbnQpO1xuXHRcdHJlc3VsdC5tb2RpZmllZEZpbGVzKys7XG5cdFx0Ly8gXHU1M0VBXHU2NzA5IG1vZGlmeSBcdTYyMTBcdTUyOUZcdTU0MEVcdTYyNERcdThCQjBcdThEMjZcdTIwMTRcdTIwMTRcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY3NjFcdTc2RUVcdTdFRERcdTRFMERcdThGREJcdTUxNjVcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTMwMDJcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHBlbmRpbmcpIHtcblx0XHRcdHJlc3VsdC5yZW1vdmVkVGFncysrO1xuXHRcdFx0cmVzdWx0LnJlbW92ZWRLZXlzLmFkZChgJHtwYXRofToke2ZyZXNoLmxpbmV9YCk7XG5cdFx0XHRyZXN1bHQuYXBwbGllZEhpdHMucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdHJlc3VsdC5maW5hbENvbnRlbnRzLnNldChwYXRoLCBmaW5hbENvbnRlbnQpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlgKTtcblx0fVxufVxuIiwgIi8qKlxuICogXHU1OTI3XHU3RUIyXHVGRjA4T3V0bGluZVx1RkYwOVx1OTc2Mlx1Njc3Rlx1NEUwQVx1ODI3Mlx1RkYxQVx1OTc1RVx1NUI5OFx1NjVCOSBET00gXHU5NkM2XHU2MjEwXHVGRjBDXHU1QzNEXHU1MjlCXHU4MDBDXHU0RTNBXHUzMDAyXG4gKiBcdTdFRDNcdTY3ODRcdTUwNDdcdThCQkVcdUZGMUEub3V0bGluZS90cmVlLWl0ZW0taW5uZXIgXHU2MjdGXHU4RjdEXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHUzMDAxXHU5ODdBXHU1RThGXHU0RTBFXHU2NTg3XHU0RUY2XHU0RTAwXHU4MUY0XHUzMDAyXG4gKiBcdTRFRkJcdTRGNTVcdTRFMDBcdTczQUZcdTVCRjlcdTRFMERcdTRFMEFcdTVDMzFcdThERjNcdThGQzdcdThCRTVcdTk3NjJcdTY3N0ZcdTIwMTRcdTIwMTRcdTRFMERcdTVGOTdcdTYyQTVcdTk1MTlcdTUyMzdcdTVDNEZcdUZGMENcdTUyOUZcdTgwRkRcdTk2NERcdTdFQTdcdTRFM0FcdTRFMERcdTRFMEFcdTgyNzJcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB7IG5vcm1hbGl6ZUhlYWRpbmdLZXkgfSBmcm9tIFwiLi9jb3JlXCI7XG5cbmV4cG9ydCBjbGFzcyBPdXRsaW5lQ29sb3JlciB7XG5cdHByaXZhdGUgcmVhZG9ubHkgb2JzZXJ2ZXJzID0gbmV3IE1hcDxIVE1MRWxlbWVudCwgTXV0YXRpb25PYnNlcnZlcj4oKTtcblx0cHJpdmF0ZSBhcHA6IEFwcCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIHN0b3JlOiBEZXB0aFN0b3JlIHwgbnVsbCA9IG51bGw7XG5cblx0YXR0YWNoKGFwcDogQXBwLCBzdG9yZTogRGVwdGhTdG9yZSk6IHZvaWQge1xuXHRcdHRoaXMuYXBwID0gYXBwO1xuXHRcdHRoaXMuc3RvcmUgPSBzdG9yZTtcblx0XHR0aGlzLnNjYW5QYW5lbHMoKTtcblx0fVxuXG5cdGRldGFjaCgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IG9ic2VydmVyIG9mIHRoaXMub2JzZXJ2ZXJzLnZhbHVlcygpKSBvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuY2xlYXIoKTtcblx0XHR0aGlzLmFwcCA9IG51bGw7XG5cdFx0dGhpcy5zdG9yZSA9IG51bGw7XG5cdH1cblxuXHQvKiogXHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHU2MjQwXHU2NzA5IG91dGxpbmUgXHU5NzYyXHU2NzdGXHVGRjA4XHU1MjA3XHU2MzYyXHU2NTg3XHU0RUY2L1x1NUUwM1x1NUM0MFx1NTNEOFx1NTMxNi9cdTY1NzBcdTYzNkVcdTUzRDhcdTUzMTZcdTY1RjZcdThDMDNcdTc1MjhcdUZGMDlcdTMwMDIgKi9cblx0c2NhblBhbmVscygpOiB2b2lkIHtcblx0XHRjb25zdCBhcHAgPSB0aGlzLmFwcDtcblx0XHRpZiAoIWFwcCkgcmV0dXJuO1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiBhcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShcIm91dGxpbmVcIikpIHtcblx0XHRcdGNvbnN0IGNvbnRhaW5lciA9IGxlYWYudmlldz8uY29udGFpbmVyRWw7XG5cdFx0XHRpZiAoIWNvbnRhaW5lcikgY29udGludWU7XG5cdFx0XHR0aGlzLmVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcik7XG5cdFx0XHR0aGlzLmNvbG9yUGFuZWwoY29udGFpbmVyKTtcblx0XHR9XG5cdFx0dGhpcy5zd2VlcERldGFjaGVkKCk7XG5cdH1cblxuXHRwcml2YXRlIGVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcblx0XHRpZiAodGhpcy5vYnNlcnZlcnMuaGFzKGNvbnRhaW5lcikpIHJldHVybjtcblx0XHRsZXQgc2NoZWR1bGVkID0gZmFsc2U7XG5cdFx0Y29uc3Qgb2JzZXJ2ZXIgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigoKSA9PiB7XG5cdFx0XHQvLyBcdTU0MDhcdTVFNzZcdTRFMDBcdThGNkUgRE9NIFx1NjI5Nlx1NTJBOFx1NEUzQVx1NEUwMFx1NkIyMVx1OTFDRFx1NjI2Qlx1MzAwMlxuXHRcdFx0aWYgKHNjaGVkdWxlZCkgcmV0dXJuO1xuXHRcdFx0c2NoZWR1bGVkID0gdHJ1ZTtcblx0XHRcdHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0XHRzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRcdFx0aWYgKGNvbnRhaW5lci5pc0Nvbm5lY3RlZCAhPT0gZmFsc2UpIHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdFx0fSwgMTUwKTtcblx0XHR9KTtcblx0XHRvYnNlcnZlci5vYnNlcnZlKGNvbnRhaW5lciwgeyBjaGlsZExpc3Q6IHRydWUsIHN1YnRyZWU6IHRydWUsIGNoYXJhY3RlckRhdGE6IHRydWUgfSk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuc2V0KGNvbnRhaW5lciwgb2JzZXJ2ZXIpO1xuXHR9XG5cblx0cHJpdmF0ZSBzd2VlcERldGFjaGVkKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgW2NvbnRhaW5lciwgb2JzZXJ2ZXJdIG9mIHRoaXMub2JzZXJ2ZXJzKSB7XG5cdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkID09PSBmYWxzZSkge1xuXHRcdFx0XHRvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0XHRcdHRoaXMub2JzZXJ2ZXJzLmRlbGV0ZShjb250YWluZXIpO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdC8qKiBcdTdFRDlcdTUzNTVcdTRFMkEgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdTc2ODRcdTY3NjFcdTc2RUVcdTRFMEFcdTgyNzJcdTMwMDJcdTYyNDBcdTY3MDkgRE9NIFx1NjdFNVx1OEJFMlx1OTBGRFx1NTA1QVx1NEU4Nlx1N0VEM1x1Njc4NFx1OTYzMlx1NUZBMVx1MzAwMiAqL1xuXHRwcml2YXRlIGNvbG9yUGFuZWwoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGNvbnN0IHN0b3JlID0gdGhpcy5zdG9yZTtcblx0XHRpZiAoIWFwcCB8fCAhc3RvcmUpIHJldHVybjtcblx0XHRjb25zdCBwYXRoID0gYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhdGg7XG5cblx0XHRjb25zdCBpdGVtcyA9IGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0taW5uZXJcIik7XG5cdFx0aWYgKGl0ZW1zLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBpbm5lciBvZiBpdGVtcykge1xuXHRcdFx0Ly8gXHU0RTBBXHU4MjcyXHU3NkVFXHU2ODA3XHU5MDA5IGlubmVyIFx1NzY4NFx1NjcwMFx1OEZEMVx1NTNFRlx1Nzc0MFx1ODI3Mlx1Nzk1Nlx1NTE0OFx1RkYwOHRyZWUtaXRlbS1zZWxmIFx1NEYxOFx1NTE0OFx1RkYwOVx1MzAwMlxuXHRcdFx0Ly8gXHU0RTBEXHU5MDA5IC50cmVlLWl0ZW1cdTIwMTRcdTIwMTRcdTVCODNcdTY2MkZcdTVENENcdTU5NTdcdTVCQjlcdTU2NjhcdUZGMENcdTY3RDNcdTgyNzJcdTRGMUFcdTZDRTJcdTUzQ0FcdTVCNTBcdTk4NzlcdUZGMUJcblx0XHRcdC8vIFx1NEU1Rlx1NEUwRFx1N0VEOSBpbm5lciBcdTc2RjRcdTYzQTVcdTUyQTBcdTdDN0JcdTIwMTRcdTIwMTRDU1MgXHU1M0VBXHU1QjlBXHU0RTQ5XHU0RTg2XHU3OTU2XHU1MTQ4XHU0RTI0XHU2NzYxXHU4REVGXHU1Rjg0XHUzMDAyXG5cdFx0XHRjb25zdCBob3N0ID0gaW5uZXIuY2xvc2VzdDxIVE1MRWxlbWVudD4oXCIudHJlZS1pdGVtLXNlbGZcIik7XG5cdFx0XHRpZiAoIWhvc3QpIGNvbnRpbnVlO1xuXHRcdFx0Ly8gXHU2NUUwXHU2NzYxXHU0RUY2XHU1MTQ4XHU2RTA1XHU5NjY0XHU2NUU3XHU3QzdCXHVGRjFBXHU2RTA1XHU1MzU1XHU1MjIwXHU5NjY0L1x1NjM1Rlx1NTc0Ri9cdTUyMDdcdTYzNjJcdTY1ODdcdTRFRjZcdTU0MEVcdUZGMENcdTY1RTlcdTkwMDBcdTRGMUFcdTc1NTlcdTRFMEJcdTZCOEJcdTc1NTlcdTk4OUNcdTgyNzJcdTMwMDJcblx0XHRcdGhvc3QuY2xhc3NMaXN0LnJlbW92ZShcInJkLWludGVuc2l2ZVwiLCBcInJkLXNraW1cIik7XG5cdFx0XHRpZiAoIXBhdGggfHwgIXN0b3JlLmRhdGFbcGF0aF0pIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3QgdGV4dCA9IGlubmVyLnRleHRDb250ZW50ID8/IFwiXCI7XG5cdFx0XHRjb25zdCBub3JtYWxpemVkID0gbm9ybWFsaXplSGVhZGluZ0tleSh0ZXh0KTtcblx0XHRcdGlmIChub3JtYWxpemVkLmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQobm9ybWFsaXplZCkgPz8gMCkgKyAxO1xuXHRcdFx0Y291bnRzLnNldChub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGNvbnN0IGRlcHRoID0gc3RvcmUubG9va3VwRGVwdGgocGF0aCwgbm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0XHRpZiAoZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIGhvc3QuY2xhc3NMaXN0LmFkZChcInJkLWludGVuc2l2ZVwiKTtcblx0XHRcdGVsc2UgaWYgKGRlcHRoID09PSBcInNraW1cIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtc2tpbVwiKTtcblx0XHR9XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1OEJCRVx1N0Y2RVx1RkYxQVx1N0NCRVx1OEJGQi9cdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZENDUvXHU2REYxXHU0RTNCXHU5ODk4XHU1MjA2XHU1MjJCXHVGRjA5XHVGRjBDXHU0RUU1IENTUyBcdTUzRDhcdTkxQ0ZcdTZDRThcdTUxNjUgYm9keVx1RkYwQ1xuICogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHUzMDAxXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHUzMDAxXHU1OTI3XHU3RUIyXHU0RTA5XHU1OTA0XHU2RTMyXHU2N0QzXHU1MTcxXHU3NTI4XHU1NDBDXHU0RTAwXHU3RUM0XHU1M0Q4XHU5MUNGXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoU3RvcmUgfSBmcm9tIFwiLi9kYXRhLXN0b3JlXCI7XG5cbi8qKiBcdThCQkVcdTdGNkVcdTk4NzVcdTRGOURcdThENTZcdTc2ODRcdTYzRDJcdTRFRjZcdTU5NTFcdTdFQTZcdUZGMUFtYWluLnRzIFx1NzY4NFx1NjNEMlx1NEVGNlx1N0M3Qlx1NUI5RVx1NzNCMFx1NUI4M1x1RkYwOFx1OTA3Rlx1NTE0RFx1NUZBQVx1NzNBRlx1NUJGQ1x1NTE2NVx1RkYwOVx1MzAwMiAqL1xuZXhwb3J0IGludGVyZmFjZSBSZWFkaW5nRGVwdGhIb3N0IHtcblx0c2V0dGluZ3M6IFJlYWRpbmdEZXB0aFNldHRpbmdzO1xuXHRyZWFkb25seSBzdG9yZTogRGVwdGhTdG9yZTtcblx0c2F2ZVNldHRpbmdzKCk6IFByb21pc2U8dm9pZD47XG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aFNldHRpbmdzIHtcblx0aW50ZW5zaXZlTGlnaHQ6IHN0cmluZztcblx0aW50ZW5zaXZlRGFyazogc3RyaW5nO1xuXHRza2ltTGlnaHQ6IHN0cmluZztcblx0c2tpbURhcms6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfU0VUVElOR1M6IFJlYWRpbmdEZXB0aFNldHRpbmdzID0ge1xuXHRpbnRlbnNpdmVMaWdodDogXCIjYzkyYTJhXCIsXG5cdGludGVuc2l2ZURhcms6IFwiI2ZmODc4N1wiLFxuXHRza2ltTGlnaHQ6IFwidmFyKC0tdGV4dC1mYWludClcIixcblx0c2tpbURhcms6IFwidmFyKC0tdGV4dC1mYWludClcIixcbn07XG5cbi8qKlxuICogXHU0RkREXHU1Qjg4XHU3Njg0XHU5ODlDXHU4MjcyXHU1MDNDXHU2ODIxXHU5QThDXHVGRjFBaGV4XHUzMDAxcmdiKCkvaHNsKClcdTMwMDF2YXIoLS14KVx1MzAwMVx1OTg5Q1x1ODI3Mlx1NTE3M1x1OTUyRVx1NUI1N1x1MzAwMlxuICogXHU2MkQyXHU3RUREXHU1RjE1XHU1M0Y3L1x1NTIwNlx1NTNGNy9cdTVDMTZcdTYyRUNcdTUzRjcvXHU4MkIxXHU2MkVDXHU1M0Y3L1x1NTNDRFx1NjU5Q1x1Njc2MFx1NEUwRVx1NkNFOFx1OTFDQVx1N0IyNlx1RkYwQ1x1OTYzMlx1NkI2MiBDU1MgXHU2Q0U4XHU1MTY1XHU5MDAzXHU1MUZBXHU1M0Q4XHU5MUNGXHU1MDNDXHU0RTBBXHU0RTBCXHU2NTg3XHUyMDE0XHUyMDE0XG4gKiBgLypgIFx1NEYxQVx1NjI4QVx1NkNFOFx1NTE2NVx1NjgzN1x1NUYwRlx1NTQwRVx1OTc2Mlx1NzY4NFx1NThGMFx1NjYwRVx1NTQxRVx1OEZEQlx1NkNFOFx1OTFDQVx1RkYwQ2Bub3QtYS1jb2xvcmAgXHU4RkQ5XHU3QzdCXHU1NzgzXHU1NzNFXHU1MDNDXHU0RTVGXHU0RjFBXHU4RkRCXHU2NTg3XHU0RUY2XHVGRjBDXG4gKiBcdTRFMjRcdTgwMDVcdTkwRkRcdTYyRTZcdTRFMEJcdTMwMDJcdTk3NUVcdTVCNTdcdTdCMjZcdTRFMzJcdThGOTNcdTUxNjVcdUZGMDhcdTYzNUZcdTU3NEZcdTc2ODQgZGF0YS5qc29uXHVGRjA5XHU3NkY0XHU2M0E1XHU2MkQyXHU3RUREXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBpc1NhZmVDb2xvclZhbHVlKHZhbHVlOiB1bmtub3duKTogYm9vbGVhbiB7XG5cdGlmICh0eXBlb2YgdmFsdWUgIT09IFwic3RyaW5nXCIpIHJldHVybiBmYWxzZTtcblx0Y29uc3QgdiA9IHZhbHVlLnRyaW0oKTtcblx0aWYgKHYubGVuZ3RoID09PSAwIHx8IHYubGVuZ3RoID4gNjQpIHJldHVybiBmYWxzZTtcblx0aWYgKC9bXCInOzw+e31cXFxcXS8udGVzdCh2KSkgcmV0dXJuIGZhbHNlO1xuXHRpZiAoL1xcL1xcKnxcXCpcXC8vLnRlc3QodikpIHJldHVybiBmYWxzZTtcblx0Ly8gXHU1NDA4XHU2Q0Q1XHU1RjYyXHU2MDAxXHU3NjdEXHU1NDBEXHU1MzU1XHVGRjFBI2hleFx1MzAwMXJnYigpL2hzbCgpIFx1N0I0OVx1NTFGRFx1NjU3MFx1RkYwOFx1NjJFQ1x1NTNGN1x1OTE0RFx1NUU3MyArIFx1NTIwNlx1OTFDRlx1NjU3MFx1RkYwOVx1MzAwMXZhcigpXHUzMDAxXHU1REYyXHU3N0U1XHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHUzMDAyXG5cdGlmICgvXiNbMC05YS1mQS1GXXszLDh9JC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGNvbnN0IGZuTWF0Y2ggPSAvXihyZ2J8cmdiYXxoc2x8aHNsYXxod2J8bGFifGxjaHxva2xhYnxva2xjaHxjb2xvcilcXCgoW1xcZFxccy4sJSgpYS16QS1aLV0rKVxcKSQvaS5leGVjKHYpO1xuXHRpZiAoZm5NYXRjaCkge1xuXHRcdGlmICghYmFsYW5jZWRQYXJlbnModikpIHJldHVybiBmYWxzZTtcblx0XHQvLyBcdTk4OUNcdTgyNzJcdTUxRkRcdTY1NzBcdTgxRjNcdTVDMTFcdTk3MDBcdTg5ODEgMyBcdTRFMkFcdTUyMDZcdTkxQ0ZcdTIwMTRcdTIwMTRyZ2IoMSkgXHU4RkQ5XHU3OUNEXHU0RTBEXHU2NjJGXHU5ODlDXHU4MjcyXHUzMDAyXG5cdFx0Y29uc3QgY29tcG9uZW50cyA9IGZuTWF0Y2hbMl0uc3BsaXQoL1tcXHMsL10rLykuZmlsdGVyKChwYXJ0KSA9PiBwYXJ0Lmxlbmd0aCA+IDApO1xuXHRcdHJldHVybiBjb21wb25lbnRzLmxlbmd0aCA+PSAzO1xuXHR9XG5cdGlmICgvXnZhclxcKC0tW1xcdy1dKyhcXHMqLFxccypbXildKyk/XFwpJC8udGVzdCh2KSkgcmV0dXJuIGJhbGFuY2VkUGFyZW5zKHYpO1xuXHRpZiAoQ1NTX0NPTE9SX0tFWVdPUkRTLmhhcyh2LnRvTG93ZXJDYXNlKCkpKSByZXR1cm4gdHJ1ZTtcblx0cmV0dXJuIGZhbHNlO1xufVxuXG4vKiogXHU2MkVDXHU1M0Y3XHU5MTREXHU1RTczXHU2OEMwXHU2N0U1XHVGRjFBcmdiKCgxKSBcdThGRDlcdTdDN0JcdTRFMERcdTVFNzNcdTg4NjFcdTUwM0NcdTUzNzNcdTRGN0ZcdTVCNTdcdTdCMjZcdTU0MDhcdTZDRDVcdTRFNUZcdTYyRDJcdTdFRERcdTMwMDIgKi9cbmZ1bmN0aW9uIGJhbGFuY2VkUGFyZW5zKHY6IHN0cmluZyk6IGJvb2xlYW4ge1xuXHRsZXQgZGVwdGggPSAwO1xuXHRmb3IgKGNvbnN0IGNoIG9mIHYpIHtcblx0XHRpZiAoY2ggPT09IFwiKFwiKSBkZXB0aCsrO1xuXHRcdGVsc2UgaWYgKGNoID09PSBcIilcIikge1xuXHRcdFx0ZGVwdGgtLTtcblx0XHRcdGlmIChkZXB0aCA8IDApIHJldHVybiBmYWxzZTtcblx0XHR9XG5cdH1cblx0cmV0dXJuIGRlcHRoID09PSAwO1xufVxuXG4vKiogQ1NTIFx1NTQ3RFx1NTQwRFx1OTg5Q1x1ODI3Mlx1NTE3M1x1OTUyRVx1NUI1N1x1RkYwOFx1NUUzOFx1ODlDMVx1OTZDNlx1RkYxQlx1NUI4Q1x1NjU3NFx1NTIxN1x1ODg2OFx1NTkyQVx1OTU3Rlx1RkYwQ1x1NjcyQVx1ODk4Nlx1NzZENlx1NzY4NFx1NTE3M1x1OTUyRVx1NUI1N1x1NEYxQVx1NTZERVx1OTAwMFx1OUVEOFx1OEJBNFx1ODI3Mlx1RkYwOVx1MzAwMiAqL1xuY29uc3QgQ1NTX0NPTE9SX0tFWVdPUkRTID0gbmV3IFNldChbXG5cdFwicmVkXCIsIFwib3JhbmdlXCIsIFwieWVsbG93XCIsIFwiZ3JlZW5cIiwgXCJibHVlXCIsIFwicHVycGxlXCIsIFwicGlua1wiLCBcImJyb3duXCIsIFwiYmxhY2tcIiwgXCJ3aGl0ZVwiLFxuXHRcImdyYXlcIiwgXCJncmV5XCIsIFwiY3lhblwiLCBcIm1hZ2VudGFcIiwgXCJsaW1lXCIsIFwib2xpdmVcIiwgXCJuYXZ5XCIsIFwidGVhbFwiLCBcIm1hcm9vblwiLCBcInNpbHZlclwiLFxuXHRcImdvbGRcIiwgXCJjb3JhbFwiLCBcInNhbG1vblwiLCBcInRvbWF0b1wiLCBcIm9yY2hpZFwiLCBcInZpb2xldFwiLCBcImluZGlnb1wiLCBcImNyaW1zb25cIiwgXCJhenVyZVwiLFxuXHRcImJlaWdlXCIsIFwiaXZvcnlcIiwgXCJraGFraVwiLCBcImxhdmVuZGVyXCIsIFwicGx1bVwiLCBcInRhblwiLCBcInRyYW5zcGFyZW50XCIsIFwicmViZWNjYXB1cnBsZVwiLFxuXHRcImRhcmtyZWRcIiwgXCJkYXJrZ3JlZW5cIiwgXCJkYXJrYmx1ZVwiLCBcImRhcmtvcmFuZ2VcIiwgXCJkYXJrdmlvbGV0XCIsIFwiZGFya2N5YW5cIiwgXCJkYXJrZ3JheVwiLFxuXHRcImxpZ2h0Z3JheVwiLCBcImxpZ2h0Z3JleVwiLCBcImxpZ2h0cGlua1wiLCBcImhvdHBpbmtcIiwgXCJkZWVwcGlua1wiLCBcInNreWJsdWVcIiwgXCJzdGVlbGJsdWVcIixcblx0XCJyb3lhbGJsdWVcIiwgXCJzZWFncmVlblwiLCBcImZvcmVzdGdyZWVuXCIsIFwiZmlyZWJyaWNrXCIsXG5dKTtcblxuZXhwb3J0IGludGVyZmFjZSBDb2xvclZhcmlhYmxlSGFuZGxlIHtcblx0LyoqIFx1OEJCRVx1N0Y2RVx1NTNEOFx1NTMxNlx1NTQwRVx1OTFDRFx1NkUzMlx1NjdEM1x1NTNEOFx1OTFDRlx1RkYwOFx1NEUwRFx1OTFDRFx1NjMwMiA8c3R5bGU+IFx1NTE0M1x1N0QyMFx1RkYwOVx1MzAwMiAqL1xuXHRyZWZyZXNoKCk6IHZvaWQ7XG5cdC8qKiBcdTUzNzhcdThGN0RcdTY1RjZcdTc5RkJcdTk2NjQgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdTMwMDIgKi9cblx0ZGlzcG9zZSgpOiB2b2lkO1xufVxuXG4vKipcbiAqIFx1NkNFOFx1NTE2NSBib2R5IFx1NEY1Q1x1NzUyOFx1NTdERlx1NzY4NCBDU1MgXHU1M0Q4XHU5MUNGXHU1RTc2XHU4RkQ0XHU1NkRFXHU2M0E3XHU1MjM2XHU1M0U1XHU2N0M0XHUzMDAyXG4gKiBcdThCQkVcdTdGNkVcdTk3NUVcdTZDRDVcdTUwM0NcdTY1RjZcdThCRTVcdTk4NzlcdTU2REVcdTkwMDBcdTlFRDhcdThCQTRcdTgyNzJcdUZGMENcdTRFMERcdThCQTlcdTk1MTlcdThCRUZcdTc2ODQgQ1NTIFx1OEZEQlx1NTE2NVx1NjU4N1x1Njg2M1x1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gaW5zdGFsbENvbG9yVmFyaWFibGVzKFxuXHRnZXRTZXR0aW5nczogKCkgPT4gUmVhZGluZ0RlcHRoU2V0dGluZ3MsXG4pOiBDb2xvclZhcmlhYmxlSGFuZGxlIHtcblx0Y29uc3Qgc3R5bGVFbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJzdHlsZVwiKTtcblx0c3R5bGVFbC5pZCA9IFwicmVhZGluZy1kZXB0aC1jb2xvcnNcIjtcblx0ZG9jdW1lbnQuaGVhZC5hcHBlbmRDaGlsZChzdHlsZUVsKTtcblxuXHRjb25zdCByZW5kZXIgPSAoKTogdm9pZCA9PiB7XG5cdFx0Y29uc3QgcyA9IGdldFNldHRpbmdzKCk7XG5cdFx0Y29uc3QgcGljayA9ICh2YWx1ZTogc3RyaW5nLCBmYWxsYmFjazogc3RyaW5nKTogc3RyaW5nID0+XG5cdFx0XHRpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSA/IHZhbHVlLnRyaW0oKSA6IGZhbGxiYWNrO1xuXHRcdHN0eWxlRWwudGV4dENvbnRlbnQgPSBbXG5cdFx0XHRgYm9keS50aGVtZS1saWdodCB7IC0tcmQtaW50ZW5zaXZlOiAke3BpY2socy5pbnRlbnNpdmVMaWdodCwgREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVMaWdodCl9O2AsXG5cdFx0XHRgICAtLXJkLXNraW06ICR7cGljayhzLnNraW1MaWdodCwgREVGQVVMVF9TRVRUSU5HUy5za2ltTGlnaHQpfTsgfWAsXG5cdFx0XHRgYm9keS50aGVtZS1kYXJrIHsgLS1yZC1pbnRlbnNpdmU6ICR7cGljayhzLmludGVuc2l2ZURhcmssIERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlRGFyayl9O2AsXG5cdFx0XHRgICAtLXJkLXNraW06ICR7cGljayhzLnNraW1EYXJrLCBERUZBVUxUX1NFVFRJTkdTLnNraW1EYXJrKX07IH1gLFxuXHRcdF0uam9pbihcIlxcblwiKTtcblx0fTtcblx0cmVuZGVyKCk7XG5cblx0cmV0dXJuIHtcblx0XHRyZWZyZXNoOiByZW5kZXIsXG5cdFx0ZGlzcG9zZTogKCkgPT4ge1xuXHRcdFx0c3R5bGVFbC5yZW1vdmUoKTtcblx0XHR9LFxuXHR9O1xufVxuXG5leHBvcnQgY2xhc3MgUmVhZGluZ0RlcHRoU2V0dGluZ1RhYiBleHRlbmRzIFBsdWdpblNldHRpbmdUYWIge1xuXHRwcml2YXRlIGludmFsaWRMaXN0RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgZGF0YVN0YXR1c0VsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIHVuc3Vic2NyaWJlOiAoKCkgPT4gdm9pZCkgfCBudWxsID0gbnVsbDtcblxuXHRjb25zdHJ1Y3Rvcihcblx0XHRhcHA6IEFwcCxcblx0XHRwcml2YXRlIHJlYWRvbmx5IHBsdWdpbjogUmVhZGluZ0RlcHRoSG9zdCxcblx0KSB7XG5cdFx0Ly8gUGx1Z2luU2V0dGluZ1RhYiBcdTk3MDBcdTg5ODFcdTc3MUZcdTVCOUVcdTc2ODRcdTYzRDJcdTRFRjZcdTVCOUVcdTRGOEJcdTUwNUFcdTZDRThcdTUxOENcdTk1MkVcdUZGMUJcdTVCQkZcdTRFM0JcdTU5NTFcdTdFQTZcdTg5ODZcdTc2RDZcdTVCODNcdTc2ODRcdTUxNjhcdTkwRThcdTVCNTdcdTZCQjVcdTMwMDJcblx0XHQvLyBTQUZFVFk6IFJlYWRpbmdEZXB0aFBsdWdpbiBcdTdFRDNcdTY3ODRcdTRFMEFcdTU0MENcdTY1RjZcdTZFRTFcdThEQjNcdTRFMjRcdTgwMDVcdUZGMENcdTZCNjRcdTU5MDRcdTRFQzVcdTU3MjhcdTdGMTZcdThCRDFcdTY3MUZcdTYyNTNcdTkwMUFcdTdDN0JcdTU3OEJcdUZGMUJcblx0XHQvLyBcdThGRDBcdTg4NENcdTY1RjZcdTRGMjBcdTUxNjVcdTc2ODRcdTZDMzhcdThGRENcdTY2MkZcdTYzRDJcdTRFRjZcdTY3MkNcdTRGNTNcdUZGMENcdTRFMERcdTUzRUZcdTgwRkRcdTY2MkZcdTUzRUFcdTVCOUVcdTczQjBcdTVCQkZcdTRFM0JcdTU5NTFcdTdFQTZcdTc2ODRcdTUxNzZcdTRFRDZcdTVCRjlcdThDNjFcdTMwMDJcblx0XHRzdXBlcihhcHAsIHBsdWdpbiBhcyBuZXZlcik7XG5cdH1cblxuXHRkaXNwbGF5KCk6IHZvaWQge1xuXHRcdGNvbnN0IHsgY29udGFpbmVyRWwgfSA9IHRoaXM7XG5cdFx0Y29udGFpbmVyRWwuZW1wdHkoKTtcblx0XHR0aGlzLnVuc3Vic2NyaWJlPy4oKTtcblx0XHR0aGlzLnVuc3Vic2NyaWJlID0gdGhpcy5wbHVnaW4uc3RvcmUub25DaGFuZ2UoKCkgPT4gdGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpKTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDJcIiwgeyB0ZXh0OiBcIlJlYWRpbmcgRGVwdGggXHU5NjA1XHU4QkZCXHU2REYxXHU1RUE2XCIgfSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3Q0JFXHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1XHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCAjYzkyYTJhXHUzMDAyXHU2NTJGXHU2MzAxIGhleFx1MzAwMXJnYigpXHUzMDAxdmFyKC0teCkgXHU3QjQ5IENTUyBcdTk4OUNcdTgyNzJcdTUwM0NcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVMaWdodClcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlTGlnaHQpXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlTGlnaHQgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0KTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgI2ZmODc4N1x1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZURhcmspXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmspXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlRGFyayA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3MuaW50ZW5zaXZlRGFyayk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZENDVcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0IHZhcigtLXRleHQtZmFpbnQpXHVGRjBDXHU4RERGXHU5NjhGXHU0RTNCXHU5ODk4XHU3Njg0XHU1RjMxXHU1MzE2XHU2NTg3XHU2NzJDXHU4MjcyXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1Muc2tpbUxpZ2h0KVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltTGlnaHQpXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0ID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltTGlnaHQpO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2REYxXHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCB2YXIoLS10ZXh0LWZhaW50KVx1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLnNraW1EYXJrKVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltRGFyaylcblx0XHRcdFx0XHQub25DaGFuZ2UoYXN5bmMgKHZhbHVlKSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIWlzU2FmZUNvbG9yVmFsdWUodmFsdWUpKSByZXR1cm47XG5cdFx0XHRcdFx0XHR0aGlzLnBsdWdpbi5zZXR0aW5ncy5za2ltRGFyayA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmspO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU2MDYyXHU1OTBEXHU5RUQ4XHU4QkE0XHU5ODlDXHU4MjcyXCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1NTZEQlx1OTg3OVx1OTg5Q1x1ODI3Mlx1NTE2OFx1OTBFOFx1OTFDRFx1N0Y2RVx1NEUzQVx1OUVEOFx1OEJBNFx1NTAzQ1x1MzAwMlwiKVxuXHRcdFx0LmFkZEJ1dHRvbigoYnV0dG9uKSA9PlxuXHRcdFx0XHRidXR0b24uc2V0QnV0dG9uVGV4dChcIlx1OTFDRFx1N0Y2RVwiKS5vbkNsaWNrKGFzeW5jICgpID0+IHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5zZXR0aW5ncyA9IHsgLi4uREVGQVVMVF9TRVRUSU5HUyB9O1xuXHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdHRoaXMuZGlzcGxheSgpO1xuXHRcdFx0XHR9KSxcblx0XHRcdCk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcIiB9KTtcblx0XHR0aGlzLmRhdGFTdGF0dXNFbCA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdigpO1xuXHRcdGNvbnN0IGludmFsaWREZXB0aCA9IHRoaXMucGx1Z2luLnN0b3JlLmludmFsaWREZXB0aEtleXM7XG5cdFx0aWYgKGludmFsaWREZXB0aC5sZW5ndGggPiAwKSB7XG5cdFx0XHRjb25zdCB3YXJuID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHR3YXJuLnNldFRleHQoXG5cdFx0XHRcdGBcdTRFRTVcdTRFMEJcdTY3NjFcdTc2RUVcdTc2ODRcdTZERjFcdTVFQTZcdTUwM0NcdTRFMERcdTY2MkYgaW50ZW5zaXZlL3NraW1cdUZGMDhcdTZFMzJcdTY3RDNcdTRFMkRcdTg4QUJcdTVGRkRcdTc1NjVcdUZGMENcdTRGRUVcdTU5MERcdTYyRkNcdTUxOTlcdTU0MEVcdTgxRUFcdTUyQThcdTc1MUZcdTY1NDhcdUZGMDlcdUZGMUFcXG5gICtcblx0XHRcdFx0XHRpbnZhbGlkRGVwdGguc2xpY2UoMCwgMTApLmpvaW4oXCJcXG5cIikgK1xuXHRcdFx0XHRcdChpbnZhbGlkRGVwdGgubGVuZ3RoID4gMTAgPyBgXFxuXHUyMDI2XHUyMDI2IFx1NTE3MSAke2ludmFsaWREZXB0aC5sZW5ndGh9IFx1Njc2MWAgOiBcIlwiKSxcblx0XHRcdCk7XG5cdFx0fVxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVwiIH0pO1xuXHRcdHRoaXMuaW52YWxpZExpc3RFbCA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdigpO1xuXHRcdGNvbnN0IGNsZWFudXBSb3cgPSBuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU0RTAwXHU5NTJFXHU2RTA1XHU3NDA2XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1NEVDRSByZWFkaW5nLWRlcHRoLmpzb24gXHU0RTJEXHU1MjIwXHU5NjY0XHU0RTBBXHU5NzYyXHU1MjE3XHU1MUZBXHU3Njg0XHU1MTY4XHU5MEU4XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjA4XHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdUZGMENcdTRFMERcdTVGNzFcdTU0Q0RcdTUxNzZcdTRFRDZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDJcIik7XG5cdFx0Y2xlYW51cFJvdy5hZGRCdXR0b24oKGJ1dHRvbikgPT5cblx0XHRcdGJ1dHRvbi5zZXRCdXR0b25UZXh0KFwiXHU2RTA1XHU3NDA2XCIpLm9uQ2xpY2soYXN5bmMgKCkgPT4ge1xuXHRcdFx0XHRjb25zdCByZXN1bHQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5jbGVhbnVwSW52YWxpZEVudHJpZXMoKTtcblx0XHRcdFx0aWYgKCFyZXN1bHQub2spIHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5ub3RpZnkocmVzdWx0LmVycm9yID8/IFwiXHU2RTA1XHU3NDA2XHU1OTMxXHU4RDI1XCIpO1xuXHRcdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRcdHRoaXMucGx1Z2luLm5vdGlmeShyZXN1bHQuY2hhbmdlZCA/IFwiXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU1REYyXHU2RTA1XHU3NDA2XHUzMDAyXCIgOiBcIlx1NkNBMVx1NjcwOVx1OTcwMFx1ODk4MVx1NkUwNVx1NzQwNlx1NzY4NFx1Njc2MVx1NzZFRVx1MzAwMlwiKTtcblx0XHRcdFx0fVxuXHRcdFx0XHR0aGlzLnJlbmRlckRhdGFTZWN0aW9uKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU4QkY0XHU2NjBFXCIgfSk7XG5cdFx0Y29uc3QgaGVscCA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdigpO1xuXHRcdGhlbHAuY3JlYXRlRWwoXCJwXCIsIHtcblx0XHRcdHRleHQ6IFwiXHU2RTA1XHU1MzU1XHU0RkREXHU1QjU4XHU1NzI4IHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NSByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUFcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQyBcdTIxOTIgaW50ZW5zaXZlXHVGRjA4XHU3Q0JFXHU4QkZCXHVGRjA5LyBza2ltXHVGRjA4XHU3NTY1XHU4QkZCXHVGRjA5XHUzMDAyXHU2ODA3XHU5ODk4XHU2NTM5XHU1NDBEXHU1NDBFXHU2NzYxXHU3NkVFXHU4MUVBXHU1MkE4XHU1OTMxXHU2NTQ4XHU1RTc2XHU1MUZBXHU3M0IwXHU1NzI4XHU0RTBBXHU2NUI5XHU1MjE3XHU4ODY4XHVGRjFCXHU3QjE0XHU4QkIwXHU2NTg3XHU0RUY2XHU2NTM5XHU1NDBEL1x1NzlGQlx1NTJBOFx1NjVGNlx1OERFRlx1NUY4NFx1OTUyRVx1NEYxQVx1ODFFQVx1NTJBOFx1OERERlx1OTY4Rlx1MzAwMlwiLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpO1xuXHR9XG5cblx0cHJpdmF0ZSBhZGRTd2F0Y2goaW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQsIGdldENvbG9yOiAoKSA9PiBzdHJpbmcpOiB2b2lkIHtcblx0XHRjb25zdCBzd2F0Y2ggPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3BhblwiKTtcblx0XHRzd2F0Y2guY2xhc3NOYW1lID0gXCJyZC1jb2xvci1wcmV2aWV3XCI7XG5cdFx0Y29uc3QgcGFpbnQgPSAoKTogdm9pZCA9PiB7XG5cdFx0XHQvLyBnZXRDb2xvciBcdTUzRUZcdTgwRkRcdThGRDRcdTU2REVcdTYzNUZcdTU3NEYgZGF0YS5qc29uIFx1OTFDQ1x1NzY4NFx1OTc1RVx1NUI1N1x1N0IyNlx1NEUzMlx1MjAxNFx1MjAxNFx1NTE0OFx1NUI4OFx1NTM2Qlx1NTE4RCB0cmltXHUzMDAyXG5cdFx0XHRjb25zdCByYXc6IHVua25vd24gPSBnZXRDb2xvcigpO1xuXHRcdFx0Y29uc3QgdmFsdWUgPSB0eXBlb2YgcmF3ID09PSBcInN0cmluZ1wiID8gcmF3LnRyaW0oKSA6IFwiXCI7XG5cdFx0XHRzd2F0Y2guc3R5bGUuYmFja2dyb3VuZCA9IGlzU2FmZUNvbG9yVmFsdWUodmFsdWUpICYmIHZhbHVlLnN0YXJ0c1dpdGgoXCIjXCIpID8gdmFsdWUgOiBcInRyYW5zcGFyZW50XCI7XG5cdFx0fTtcblx0XHRwYWludCgpO1xuXHRcdGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoXCJpbnB1dFwiLCBwYWludCk7XG5cdFx0aW5wdXQuaW5zZXJ0QWRqYWNlbnRFbGVtZW50KFwiYWZ0ZXJlbmRcIiwgc3dhdGNoKTtcblx0fVxuXG5cdC8qKiBcdTZFMzJcdTY3RDNcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTcyQjZcdTYwMDFcdTRFMEVcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTUyMTdcdTg4NjhcdUZGMDhcdTk2OEYgc3RvcmUgXHU1M0Q4XHU1MzE2XHU4MUVBXHU1MkE4XHU1MjM3XHU2NUIwXHVGRjA5XHUzMDAyICovXG5cdHByaXZhdGUgcmVuZGVyRGF0YVNlY3Rpb24oKTogdm9pZCB7XG5cdFx0Y29uc3Qgc3RvcmUgPSB0aGlzLnBsdWdpbi5zdG9yZTtcblx0XHRpZiAodGhpcy5kYXRhU3RhdHVzRWwpIHtcblx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmVtcHR5KCk7XG5cdFx0XHRpZiAoc3RvcmUubG9hZEVycm9yKSB7XG5cdFx0XHRcdGNvbnN0IGVyciA9IHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZURpdih7IGNsczogXCJyZC1zZXR0aW5ncy1lcnJvclwiIH0pO1xuXHRcdFx0XHRlcnIuc2V0VGV4dChcblx0XHRcdFx0XHRgcmVhZGluZy1kZXB0aC5qc29uIFx1NjVFMFx1NkNENVx1ODlFM1x1Njc5MFx1RkYxQSR7c3RvcmUubG9hZEVycm9yfVxcbmAgK1xuXHRcdFx0XHRcdFx0XCJcdTYzRDJcdTRFRjZcdTRFMERcdTRGMUFcdTUxOTlcdTUxNjVcdThCRTVcdTY1ODdcdTRFRjZcdUZGMENcdTRFRTVcdTUxNERcdTg5ODZcdTc2RDZcdTUzOUZcdTU5Q0JcdTUxODVcdTVCQjlcdTMwMDJcdThCRjdcdTYyNEJcdTVERTVcdTRGRUVcdTU5MERcdTU0MEVcdTkxQ0RcdTY1QjBcdTYyNTNcdTVGMDBcdThCQkVcdTdGNkVcdTk4NzVcdTMwMDJcIixcblx0XHRcdFx0KTtcblx0XHRcdH0gZWxzZSBpZiAoIXN0b3JlLmV4aXN0c09uRGlzaykge1xuXHRcdFx0XHR0aGlzLmRhdGFTdGF0dXNFbC5jcmVhdGVFbChcInBcIiwge1xuXHRcdFx0XHRcdHRleHQ6IFwicmVhZGluZy1kZXB0aC5qc29uIFx1NUMxQVx1NEUwRFx1NUI1OFx1NTcyOFx1MjAxNFx1MjAxNFx1OTk5Nlx1NkIyMVx1NEY3Rlx1NzUyOFx1NTIwN1x1NjM2Mlx1NTQ3RFx1NEVFNFx1NjIxNlx1OEZDMVx1NzlGQlx1NTQ3RFx1NEVFNFx1NjVGNlx1NEYxQVx1ODFFQVx1NTJBOFx1NTIxQlx1NUVGQVx1MzAwMlwiLFxuXHRcdFx0XHR9KTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdGxldCBmaWxlcyA9IDA7XG5cdFx0XHRcdGxldCBlbnRyaWVzID0gMDtcblx0XHRcdFx0Zm9yIChjb25zdCB2YWx1ZSBvZiBPYmplY3QudmFsdWVzKHN0b3JlLmRhdGEpIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+W10pIHtcblx0XHRcdFx0XHRmaWxlcysrO1xuXHRcdFx0XHRcdGVudHJpZXMgKz0gT2JqZWN0LmtleXModmFsdWUpLmxlbmd0aDtcblx0XHRcdFx0fVxuXHRcdFx0XHR0aGlzLmRhdGFTdGF0dXNFbC5jcmVhdGVFbChcInBcIiwge1xuXHRcdFx0XHRcdHRleHQ6IGBcdTVERjJcdTUyQTBcdThGN0RcdUZGMUEke2ZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjZcdTMwMDEke2VudHJpZXN9IFx1Njc2MVx1NTIxMlx1NTIwNlx1MzAwMmAsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRpZiAodGhpcy5pbnZhbGlkTGlzdEVsKSB7XG5cdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0dGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZUVsKFwicFwiLCB7IHRleHQ6IFwiXHVGRjA4XHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XHU2MzVGXHU1NzRGXHU2NzFGXHU5NUY0XHU0RTBEXHU1MjI0XHU1QjlBXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjA5XCIgfSk7XG5cdFx0XHRcdHJldHVybjtcblx0XHRcdH1cblx0XHRcdGNvbnN0IGludmFsaWQgPSBzdG9yZS5jb2xsZWN0SW52YWxpZEVudHJpZXMoKTtcblx0XHRcdGlmIChpbnZhbGlkLmxlbmd0aCA9PT0gMCkge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdTZDQTFcdTY3MDlcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTMwMDJcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Zm9yIChjb25zdCBlbnRyeSBvZiBpbnZhbGlkKSB7XG5cdFx0XHRcdGNvbnN0IHJvdyA9IHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtaW52YWxpZC1lbnRyeVwiIH0pO1xuXHRcdFx0XHRjb25zdCByZWFzb24gPSBlbnRyeS5yZWFzb24gPT09IFwibWlzc2luZy1maWxlXCIgPyBcIlx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFwiIDogXCJcdTY4MDdcdTk4OThcdTRFMERcdTVCNThcdTU3MjhcIjtcblx0XHRcdFx0cm93LnNldFRleHQoYCR7ZW50cnkucGF0aH0gOjogJHtlbnRyeS5rZXl9XHVGRjA4JHtlbnRyeS5kZXB0aH1cdUZGMEMke3JlYXNvbn1cdUZGMDlgKTtcblx0XHRcdH1cblx0XHR9XG5cdH1cblxuXHRoaWRlKCk6IHZvaWQge1xuXHRcdHRoaXMudW5zdWJzY3JpYmU/LigpO1xuXHRcdHRoaXMudW5zdWJzY3JpYmUgPSBudWxsO1xuXHR9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUtBLElBQUFBLG1CQUEyRDs7O0FDQzNELG1CQUF5RDtBQUV6RCxrQkFBbUQ7OztBQ1M1QyxTQUFTLG9CQUFvQixHQUFtQjtBQUN0RCxTQUFPLEVBQUUsUUFBUSxRQUFRLEdBQUcsRUFBRSxLQUFLO0FBQ3BDO0FBT08sU0FBUyxtQkFBbUIsR0FBbUI7QUFHckQsU0FBTyxFQUNMLFFBQVEsU0FBUyxHQUFHLEVBQ3BCLFFBQVEsU0FBUyxHQUFHLEVBQ3BCLFFBQVEsV0FBVyxHQUFHLEVBQ3RCLFFBQVEsaUJBQWlCLEdBQUcsRUFDNUIsUUFBUSxhQUFhLENBQUMsR0FBRyxNQUFNO0FBQy9CLFVBQU0sT0FBTyxTQUFTLEdBQUcsRUFBRTtBQUMzQixXQUFPLFFBQVEsS0FBSyxRQUFRLFVBQVcsT0FBTyxjQUFjLElBQUksSUFBSTtBQUFBLEVBQ3JFLENBQUMsRUFDQSxRQUFRLFdBQVcsR0FBRyxFQUN0QixRQUFRLFVBQVUsR0FBRztBQUN4QjtBQVFPLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELE1BQUksTUFBTTtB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
