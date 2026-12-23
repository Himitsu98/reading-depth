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
var intensiveLines = /* @__PURE__ */ new Map();
function intensiveLineFor(level) {
  let deco = intensiveLines.get(level);
  if (!deco) {
    deco = import_view.Decoration.line({ class: `rd-intensive rd-h${level}` });
    intensiveLines.set(level, deco);
  }
  return deco;
}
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
    builder.add(
      line.from,
      line.from,
      depth === "intensive" ? intensiveLineFor(heading.level) : skimLine
    );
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
var THEME_SENTINEL = "theme";
var DEFAULT_SETTINGS = {
  intensiveLight: THEME_SENTINEL,
  intensiveDark: THEME_SENTINEL,
  skimLight: THEME_SENTINEL,
  skimDark: THEME_SENTINEL
};
function migrateColorSettings(s) {
  const legacyThemeValues = /* @__PURE__ */ new Set(["#c92a2a", "#ff8787", "var(--text-faint)", "theme"]);
  let changed = false;
  for (const key of ["intensiveLight", "intensiveDark", "skimLight", "skimDark"]) {
    if (typeof s[key] !== "string" || legacyThemeValues.has(s[key].trim())) {
      if (s[key] !== THEME_SENTINEL) {
        s[key] = THEME_SENTINEL;
        changed = true;
      }
    }
  }
  return changed;
}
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
  const override = (value) => {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (trimmed === THEME_SENTINEL || trimmed.length === 0) return null;
    return isSafeColorValue(trimmed) ? trimmed : null;
  };
  const render = () => {
    const s = getSettings();
    const lightI = override(s.intensiveLight);
    const lightS = override(s.skimLight);
    const darkI = override(s.intensiveDark);
    const darkS = override(s.skimDark);
    const lightRules = [
      lightI ? `--rd-intensive: ${lightI};` : "",
      lightS ? `--rd-skim: ${lightS};` : ""
    ].filter((r) => r.length > 0);
    const darkRules = [
      darkI ? `--rd-intensive: ${darkI};` : "",
      darkS ? `--rd-skim: ${darkS};` : ""
    ].filter((r) => r.length > 0);
    const blocks = [];
    if (lightRules.length > 0) blocks.push(`body.theme-light { ${lightRules.join(" ")} }`);
    if (darkRules.length > 0) blocks.push(`body.theme-dark { ${darkRules.join(" ")} }`);
    styleEl.textContent = blocks.join("\n");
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
    const colorSetting = (name, desc, key) => {
      new import_obsidian.Setting(containerEl).setName(name).setDesc(desc).addText((text) => {
        text.setPlaceholder(DEFAULT_SETTINGS[key]).setValue(this.plugin.settings[key]).onChange(async (value) => {
          const trimmed = value.trim();
          if (trimmed.length === 0 || trimmed === THEME_SENTINEL) {
            this.plugin.settings[key] = THEME_SENTINEL;
            await this.plugin.saveSettings();
            return;
          }
          if (!isSafeColorValue(trimmed)) return;
          this.plugin.settings[key] = trimmed;
          await this.plugin.saveSettings();
        });
        this.addSwatch(text.inputEl, () => this.plugin.settings[key]);
      });
    };
    colorSetting(
      "\u7CBE\u8BFB\u989C\u8272\uFF08\u6D45\u8272\u4E3B\u9898\uFF09",
      "\u7559\u7A7A\u6216 theme = \u8DDF\u968F\u4E3B\u9898\u5404\u7EA7\u6807\u9898\u8272\uFF08--hN-accent-color \u5F69\u8679\u94FE\uFF09\u3002\u586B hex\u3001rgb()\u3001var(--x) \u7B49\u5219\u5168\u7EA7\u522B\u7EDF\u4E00\u8986\u76D6\u3002",
      "intensiveLight"
    );
    colorSetting("\u7CBE\u8BFB\u989C\u8272\uFF08\u6DF1\u8272\u4E3B\u9898\uFF09", "\u7559\u7A7A\u6216 theme = \u8DDF\u968F\u4E3B\u9898\u5404\u7EA7\u6807\u9898\u8272\u3002", "intensiveDark");
    colorSetting(
      "\u7565\u8BFB\u989C\u8272\uFF08\u6D45\u8272\u4E3B\u9898\uFF09",
      "\u7559\u7A7A\u6216 theme = \u8DDF\u968F\u4E3B\u9898\u5F31\u5316\u6587\u672C\u8272\uFF08--text-faint\uFF09\u3002",
      "skimLight"
    );
    colorSetting(
      "\u7565\u8BFB\u989C\u8272\uFF08\u6DF1\u8272\u4E3B\u9898\uFF09",
      "\u7559\u7A7A\u6216 theme = \u8DDF\u968F\u4E3B\u9898\u5F31\u5316\u6587\u672C\u8272\uFF08--text-faint\uFF09\u3002",
      "skimDark"
    );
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
    if (migrateColorSettings(this.settings)) await this.saveSettings();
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
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yLCBNYXJrZG93blNlY3Rpb25JbmZvcm1hdGlvbiB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHsgTWFya2Rvd25WaWV3LCBNb2RhbCwgTm90aWNlLCBQbHVnaW4sIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IEVkaXRvclZpZXcgfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHsgcmREYXRhVmVyc2lvbkVmZmVjdCwgcmRJbnZhbGlkYXRlUGF0aEVmZmVjdCwgcmVhZGluZ0RlcHRoRXh0ZW5zaW9uIH0gZnJvbSBcIi4vY20tZXh0ZW5zaW9uXCI7XG5pbXBvcnQgeyBEQVRBX0ZJTEUsIERlcHRoU3RvcmUgfSBmcm9tIFwiLi9kYXRhLXN0b3JlXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgYXNEZXB0aCwgZGlmZlNjYW5BZ2FpbnN0RGF0YSwgbm9ybWFsaXplSGVhZGluZ0tleSwgbm9ybWFsaXplV2hpdGVzcGFjZSB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMsIHNjYW5BdHhMaW5lcywgc2Nhbk1hcmtkb3duSGVhZGluZ3MgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5pbXBvcnQgeyByZW1vdmVUYWdzV2l0aEJhY2t1cCwgc2NhblZhdWx0Rm9yTWlncmF0aW9uIH0gZnJvbSBcIi4vbWlncmF0aW9uXCI7XG5pbXBvcnQgdHlwZSB7IE1pZ3JhdGlvbkFwcGx5UmVzdWx0LCBNaWdyYXRpb25TY2FuIH0gZnJvbSBcIi4vbWlncmF0aW9uXCI7XG5pbXBvcnQgeyBPdXRsaW5lQ29sb3JlciB9IGZyb20gXCIuL291dGxpbmVcIjtcbmltcG9ydCB0eXBlIHsgQ29sb3JWYXJpYWJsZUhhbmRsZSwgUmVhZGluZ0RlcHRoU2V0dGluZ3MgfSBmcm9tIFwiLi9zZXR0aW5nc1wiO1xuaW1wb3J0IHtcblx0REVGQVVMVF9TRVRUSU5HUyxcblx0aW5zdGFsbENvbG9yVmFyaWFibGVzLFxuXHRtaWdyYXRlQ29sb3JTZXR0aW5ncyxcblx0UmVhZGluZ0RlcHRoU2V0dGluZ1RhYixcbn0gZnJvbSBcIi4vc2V0dGluZ3NcIjtcblxuY29uc3QgREVQVEhfTEFCRUw6IFJlY29yZDxEZXB0aCwgc3RyaW5nPiA9IHsgaW50ZW5zaXZlOiBcIlx1N0NCRVx1OEJGQlwiLCBza2ltOiBcIlx1NzU2NVx1OEJGQlwiIH07XG5cbmludGVyZmFjZSBFZGl0b3JXaXRoQ20gZXh0ZW5kcyBFZGl0b3Ige1xuXHRjbT86IEVkaXRvclZpZXc7XG59XG5cbi8qKlxuICogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGIG9jY3VycmVuY2UgXHU3Njg0XHU2NUUwXHU3MkI2XHU2MDAxXHU3Q0JFXHU3ODZFXHU4OUUzXHVGRjA4XHU3RUM4XHU5QThDXHU1NDBFXHU2NkZGXHU2MzYyXHU3QzNGXHU4QkIwXHU2NUI5XHU2ODQ4XHVGRjA5XHVGRjFBXG4gKiBjdHguZ2V0U2VjdGlvbkluZm8oZWwpIFx1N0VEOVx1NTFGQVx1OEJFNVx1NkUzMlx1NjdEMyBjaHVuayBcdTc2ODRcdTZFOTBcdTY1ODdcdTY3MkNcdTRFMEVcdThENzdcdTU5Q0JcdTg4NENcdTUzRjdcdUZGMDhcdTUxNkNcdTVGMDAgQVBJXHVGRjA5XHUzMDAyXG4gKiBcdTc1MjhcdTUxNzFcdTRFQUIgQVRYIFx1NjI2Qlx1NjNDRlx1NTY2OFx1NjI2QiBjaHVuayBcdTZFOTBcdTY1ODdcdTY3MkNcdTMwMDFcdTRFMEUgRE9NIFx1NEUyRFx1NzY4NFx1NjgwN1x1OTg5OFx1NTE0M1x1N0QyMFx1NjMwOVx1OTg3QVx1NUU4Rlx1OTE0RFx1NUJGOVx1RkYwQ1xuICogXHU1Rjk3XHU1MjMwXHU2QkNGXHU0RTJBXHU2ODA3XHU5ODk4XHU3Njg0XHU3RUREXHU1QkY5XHU2RTkwXHU4ODRDXHU1M0Y3XHVGRjBDXHU1MThEXHU2N0U1IG1ldGFkYXRhQ2FjaGUgXHU1MTY4XHU2NTg3XHU0RUY2XHU2ODA3XHU5ODk4XHU1RThGXHU1M0Y3XHU4ODY4XHUzMDAyXG4gKiBcdTYxRDJcdTZFMzJcdTY3RDMvXHU0RTJEXHU5MDE0XHU4REYzXHU4RjZDL1x1OTFDRFx1NkUzMlx1NjdEMy9wb3BvdXQvXHU1RDRDXHU1MTY1XHU1OTFBXHU2ODM5XHU1MTY4XHU5MEU4XHU1MTREXHU3NUFCXHUyMDE0XHUyMDE0XHU2QkNGXHU2QjIxXHU5MEZEXHU0RUNFXHU2RTkwXHU2NTg3XHU2NzJDXHU5MUNEXHU3Qjk3XHVGRjBDXG4gKiBcdTZDQTFcdTY3MDlcdTRFRkJcdTRGNTVcdThERThcdThDMDNcdTc1MjhcdTc2ODRcdTdEMkZcdTc5RUZcdTcyQjZcdTYwMDFcdTMwMDJnZXRTZWN0aW9uSW5mbyBcdTdGM0FcdTU5MzFcdUZGMDhcdTVENENcdTUxNjUvaG92ZXIgXHU5ODg0XHU4OUM4XHVGRjA5XHU2NUY2XG4gKiBcdTkwMDBcdTUzMTZcdTRFM0EgY2h1bmsgXHU1MTg1IERPTSBcdThCQTFcdTY1NzBcdTMwMDJcbiAqL1xuZnVuY3Rpb24gY2h1bmtMb2NhbE9jY3VycmVuY2VzKGVsOiBIVE1MRWxlbWVudCk6IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPiB7XG5cdGNvbnN0IG9jY3VycmVuY2VPZiA9IG5ldyBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4oKTtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkge1xuXHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGgudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KHRleHQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KHRleHQsIG4pO1xuXHRcdG9jY3VycmVuY2VPZi5zZXQoaCwgbik7XG5cdH1cblx0cmV0dXJuIG9jY3VycmVuY2VPZjtcbn1cblxuLyoqXG4gKiBcdTVCOUFcdTRGNERcdTMwMENcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTdBRTBcdTgyODJcdTMwMERcdTc2ODRcdTY4MDdcdTk4OThcdUZGMUFcdTUxNjhcdTY1ODdcdTYyNkJcdTYzQ0ZcdTU0MEVcdTUzRDZcdTUxNDlcdTY4MDdcdTg4NENcdTRFNEJcdTUyNERcdUZGMDhcdTU0MkJcdUZGMDlcdTc2ODRcdTY3MDBcdTU0MEVcdTRFMDBcdTRFMkEgQVRYIFx1NjgwN1x1OTg5OFx1RkYwQ1xuICogb2NjdXJyZW5jZSBcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMDhcdTUxNDlcdTY4MDdcdTU0MEVcdTk3NjJcdTUzRUZcdTgwRkRcdThGRDhcdTY3MDlcdTU0MENcdTY1ODdcdTY3MkNcdTY4MDdcdTk4OThcdUZGMDlcdTMwMDJcbiAqL1xuZnVuY3Rpb24gbG9jYXRlU2VjdGlvbkhlYWRpbmcoXG5cdGNvbnRlbnQ6IHN0cmluZyxcblx0Y3Vyc29yTGluZTogbnVtYmVyLFxuKTogeyB0YXJnZXQ6IFJldHVyblR5cGU8dHlwZW9mIHNjYW5BdHhMaW5lcz5bbnVtYmVyXTsgb2NjdXJyZW5jZTogbnVtYmVyIH0gfCBudWxsIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCBhbGwgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRsZXQgdGFyZ2V0OiAodHlwZW9mIGFsbClbbnVtYmVyXSB8IG51bGwgPSBudWxsO1xuXHRmb3IgKGNvbnN0IGggb2YgYWxsKSB7XG5cdFx0aWYgKGgubGluZSA+IGN1cnNvckxpbmUpIGJyZWFrO1xuXHRcdHRhcmdldCA9IGg7XG5cdH1cblx0aWYgKCF0YXJnZXQpIHJldHVybiBudWxsO1xuXHRsZXQgb2NjdXJyZW5jZSA9IDA7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5ub3JtYWxpemVkID09PSB0YXJnZXQubm9ybWFsaXplZCkgb2NjdXJyZW5jZSsrO1xuXHRcdGlmIChoID09PSB0YXJnZXQpIGJyZWFrO1xuXHR9XG5cdHJldHVybiB7IHRhcmdldCwgb2NjdXJyZW5jZTogTWF0aC5tYXgob2NjdXJyZW5jZSwgMSkgfTtcbn1cblxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBSZWFkaW5nRGVwdGhQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0cmVhZG9ubHkgc3RvcmUgPSBuZXcgRGVwdGhTdG9yZSh0aGlzLmFwcCk7XG5cdHByaXZhdGUgcmVhZG9ubHkgb3V0bGluZSA9IG5ldyBPdXRsaW5lQ29sb3JlcigpO1xuXHRwcml2YXRlIGNvbG9yVmFyaWFibGVzOiBDb2xvclZhcmlhYmxlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgcmVsb2FkVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cdC8qKiBtZXRhZGF0YSBcdTRGRUVcdThCQTJcdTUzRjdcdUZGMUFcdTRFMEUgc3RvcmUudmVyc2lvbiBcdTU0MDhcdTYyMTAgQ00gXHU5MUNEXHU1RUZBXHU0RkUxXHU1M0Y3XHVGRjBDXHU0RkREXHU4QkMxIGVmZmVjdCBcdTUwM0NcdTUzNTVcdThDMDNcdTUzRDhcdTUzMTZcdTMwMDIgKi9cblx0cHJpdmF0ZSBtZXRhUmV2aXNpb24gPSAwO1xuXG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRuZXcgTm90aWNlKG1lc3NhZ2UpO1xuXHR9XG5cblx0YXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcyA9IGluc3RhbGxDb2xvclZhcmlhYmxlcygoKSA9PiB0aGlzLnNldHRpbmdzKTtcblxuXHRcdGF3YWl0IHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0dGhpcy5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlZnJlc2hBbGwoKSk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuXHRcdFx0cmVhZGluZ0RlcHRoRXh0ZW5zaW9uKHtcblx0XHRcdFx0bG9va3VwRGVwdGg6IChwYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKSA9PiB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpLFxuXHRcdFx0XHRwYXRoRm9yVmlldzogKHZpZXcpID0+IHRoaXMucGF0aEZvclZpZXcodmlldyksXG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3Rlck1hcmtkb3duUG9zdFByb2Nlc3NvcigoZWwsIGN0eCkgPT5cblx0XHRcdHRoaXMuY29sb3JQcmV2aWV3SGVhZGluZ3MoZWwsIGN0eC5zb3VyY2VQYXRoLCBjdHguZ2V0U2VjdGlvbkluZm8oZWwpKSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJtb2RpZnlcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdGVsc2UgaWYgKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgdGhpcy5zdG9yZS5pbnZhbGlkYXRlTm9ybXMoZmlsZS5wYXRoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJkZWxldGVcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwicmVuYW1lXCIsIChmaWxlLCBvbGRQYXRoKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSB8fCBvbGRQYXRoID09PSBEQVRBX0ZJTEUpIHtcblx0XHRcdFx0XHR0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKG9sZFBhdGgpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHRcdHZvaWQgdGhpcy5zdG9yZS5yZW5hbWVQYXRoKG9sZFBhdGgsIGZpbGUucGF0aCkudGhlbihcblx0XHRcdFx0XHQocmVzdWx0KSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIXJlc3VsdC5vayAmJiByZXN1bHQuZXJyb3IpIHtcblx0XHRcdFx0XHRcdFx0dGhpcy5ub3RpZnkoYFx1NkUwNVx1NTM1NVx1OERFRlx1NUY4NFx1OTUyRVx1NjZGNFx1NjVCMFx1NTkzMVx1OEQyNVx1RkYxQSR7cmVzdWx0LmVycm9yfWApO1xuXHRcdFx0XHRcdFx0fVxuXHRcdFx0XHRcdH0sXG5cdFx0XHRcdFx0KGUpID0+IHtcblx0XHRcdFx0XHRcdC8vIElPIFx1NUM0Mlx1NUYwMlx1NUUzOFx1RkYwOGV4aXN0cy9yZWFkL3dyaXRlIFx1NjJEMlx1N0VERFx1RkYwOVx1NEU1Rlx1ODk4MVx1ODQzRFx1NTIzMFx1NzUyOFx1NjIzN1x1NTNFRlx1ODlDMVx1NzY4NFx1OTAxQVx1NzdFNVx1RkYwQ1xuXHRcdFx0XHRcdFx0Ly8gXHU0RTBEXHU4MEZEXHU2MjEwXHU0RTNBXHU2NzJBXHU1OTA0XHU3NDA2XHU3Njg0IFByb21pc2UgcmVqZWN0aW9uXHUzMDAyXG5cdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gKTtcblx0XHRcdFx0XHR9LFxuXHRcdFx0XHQpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcImNyZWF0ZVwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUpIHRoaXMuc2NoZWR1bGVSZWxvYWQoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAubWV0YWRhdGFDYWNoZS5vbihcImNoYW5nZWRcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuXHRcdFx0XHR0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhmaWxlLnBhdGgpO1xuXHRcdFx0XHQvLyBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTUzRDhcdTUzMTZcdTRGMUFcdTY1MzlcdTUzRDhcdTk1MkVcdTg5RTNcdTY3OTBcdUZGMDgjTiBcdTU0MEVcdTdGMDBcdTRGOURcdTYzNkVcdUZGMDlcdUZGMENcdTZCNjNcdTU3MjhcdTY2M0VcdTc5M0FcdTc2ODRcdTg4QzVcdTk5NzBcblx0XHRcdFx0Ly8gXHU0RTBFXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU3NzQwXHU4MjcyXHU5MEZEXHU4OTgxXHU5MUNEXHU1RUZBXHVGRjFCZG9jQ2hhbmdlZCBcdTY3MkNcdThFQUJcdTRGMUFcdTg5RTZcdTUzRDEgQ00gXHU5MUNEXHU1RUZBXHVGRjBDXG5cdFx0XHRcdC8vIFx1OEZEOVx1OTFDQ1x1NEUzQlx1ODk4MVx1ODk4Nlx1NzZENlx1MzAwQ1x1NjRBNFx1OTUwMC9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTMwMERcdTdCNDlcdTRFMERcdTdFQ0ZcdTdGMTZcdThGOTFcdTU2NjhcdTc2ODRcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdFx0Ly8gXHU4QkExXHU2NTcwXHU1NjY4XHU1MzU1XHU4QzAzXHU5MDEyXHU1ODlFXHVGRjFBc3RvcmUudmVyc2lvbiBcdTRFMERcdTUzRDhcdTY1RjYgZWZmZWN0IFx1NTAzQ1x1NEU1Rlx1NUZDNVx1OTg3Qlx1NTNEOFx1NTMxNlx1RkYwQ1xuXHRcdFx0XHQvLyBcdTU0MjZcdTUyMTkgQ00gXHU3Njg0IFN0YXRlRmllbGQgXHU2NTM2XHU1MjMwXHU1NDBDXHU1MDNDXHU0RTBEXHU4OUU2XHU1M0QxXHU5MUNEXHU1RUZBXHUzMDAyXG5cdFx0XHRcdHRoaXMubWV0YVJldmlzaW9uKys7XG5cdFx0XHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHRcdFx0dGhpcy5yZXJlbmRlclByZXZpZXdzKCk7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAud29ya3NwYWNlLm9uKFwiYWN0aXZlLWxlYWYtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJsYXlvdXQtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJmaWxlLW9wZW5cIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcInRvZ2dsZS1yZWFkaW5nLWRlcHRoXCIsXG5cdFx0XHRuYW1lOiBcIlx1NTIwN1x1NjM2Mlx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiLFxuXHRcdFx0Y2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpO1xuXHRcdFx0XHRpZiAoIXZpZXcpIHJldHVybiBmYWxzZTtcblx0XHRcdFx0aWYgKCFjaGVja2luZykgdm9pZCB0aGlzLnRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXcpO1xuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHRcdH0sXG5cdFx0fSk7XG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcIm1pZ3JhdGUtaGVhZGluZy10YWdzXCIsXG5cdFx0XHRuYW1lOiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU1MjMwXHU2RTA1XHU1MzU1XCIsXG5cdFx0XHRjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJ1bk1pZ3JhdGlvbigpLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cblx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG5cdFx0XHR0aGlzLm91dGxpbmUuYXR0YWNoKHRoaXMuYXBwLCB0aGlzLnN0b3JlKTtcblx0XHRcdHRoaXMucmVmcmVzaEFsbCgpO1xuXHRcdH0pO1xuXHR9XG5cblx0b251bmxvYWQoKTogdm9pZCB7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8uZGlzcG9zZSgpO1xuXHRcdHRoaXMub3V0bGluZS5kZXRhY2goKTtcblx0XHRpZiAodGhpcy5yZWxvYWRUaW1lciAhPT0gbnVsbCkgY2xlYXJUaW1lb3V0KHRoaXMucmVsb2FkVGltZXIpO1xuXHR9XG5cblx0YXN5bmMgbG9hZFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHRoaXMuc2V0dGluZ3MgPSB7XG5cdFx0XHQuLi5ERUZBVUxUX1NFVFRJTkdTLFxuXHRcdFx0Li4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UmVhZGluZ0RlcHRoU2V0dGluZ3M+IHwgbnVsbCksXG5cdFx0fTtcblx0XHQvLyBcdTY1RTdcdTcyNDhcdTY3MkNcdTc2ODRcdTU2RkFcdTVCOUFcdTdFQTIvXHU2NjNFXHU1RjBGIHZhcigtLXRleHQtZmFpbnQpIFx1NTcyOFx1NjVCMFx1OEJFRFx1NEU0OVx1NEUwQlx1N0I0OVx1NEU4RVx1MzAwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1MzAwRFx1RkYwQ1xuXHRcdC8vIFx1NUY1Mlx1NEUwMFx1NEUzQVx1NTRFOFx1NTE3NVx1RkYxQlx1OEZDMVx1NzlGQlx1NTNEMVx1NzUxRlx1NjVGNlx1ODQzRFx1NzZEOFx1NEUwMFx1NkIyMVx1RkYwQ1x1OTA3Rlx1NTE0RFx1NkJDRlx1NkIyMVx1NTQyRlx1NTJBOFx1OTFDRFx1NTkwRFx1NTIyNFx1NjVBRFx1MzAwMlxuXHRcdGlmIChtaWdyYXRlQ29sb3JTZXR0aW5ncyh0aGlzLnNldHRpbmdzKSkgYXdhaXQgdGhpcy5zYXZlU2V0dGluZ3MoKTtcblx0fVxuXG5cdGFzeW5jIHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuXHRcdHRoaXMuY29sb3JWYXJpYWJsZXM/LnJlZnJlc2goKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTUxOTlcdTUxNjVcdTVGODhcdTVGRUJcdUZGMENcdTk2MzJcdTYyOTZcdTU0MDhcdTVFNzZcdTU0MENcdTZCNjVcdTkwMjBcdTYyMTBcdTc2ODRcdThGREVcdTdFRUQgbW9kaWZ5IFx1NEU4Qlx1NEVGNlx1MzAwMiAqL1xuXHRwcml2YXRlIHNjaGVkdWxlUmVsb2FkKCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdFx0dGhpcy5yZWxvYWRUaW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0dGhpcy5yZWxvYWRUaW1lciA9IG51bGw7XG5cdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0fSwgMzAwKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdTU0MEVcdTc2ODRcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUyMzdcdTY1QjBcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoQWxsKCk6IHZvaWQge1xuXHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHR9XG5cblx0cHJpdmF0ZSBpdGVyYXRlTWFya2Rvd25WaWV3cyhmbjogKHZpZXc6IE1hcmtkb3duVmlldykgPT4gdm9pZCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwibWFya2Rvd25cIikpIHtcblx0XHRcdGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgTWFya2Rvd25WaWV3O1xuXHRcdFx0aWYgKHZpZXcpIGZuKHZpZXcpO1xuXHRcdH1cblx0fVxuXG5cdC8qKiBDTSBcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdUZGMUFcdTcyNDhcdTY3MkNcdTAwRDdcdTU5MjdcdThEMjhcdTY1NzArbWV0YWRhdGEgXHU0RkVFXHU4QkEyXHU1M0Y3XHU1NDA4XHU2MjEwIGVmZmVjdCBcdTUwM0NcdUZGMENcdTRGRERcdThCQzFcdTRFRkJcdTRGNTVcdTUyMzdcdTY1QjBcdTZFOTBcdTkwRkRcdTg5RTZcdTUzRDFcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoRWRpdG9ycygpOiB2b2lkIHtcblx0XHRjb25zdCBzaWduYWwgPSB0aGlzLnN0b3JlLnZlcnNpb24gKiAxMDAwMDAzICsgdGhpcy5tZXRhUmV2aXNpb247XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZERhdGFWZXJzaW9uRWZmZWN0Lm9mKHNpZ25hbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU1MjA3XHU2MzYyXHU3QjE0XHU4QkIwL1x1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1OEJBOSBDTSBcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTgxRUFcdTVERjFcdTVCRjlcdTVFOTRcdTc2ODRcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTMwMDIgKi9cblx0cHJpdmF0ZSBpbnZhbGlkYXRlQ21QYXRocygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRjb25zdCBjbSA9ICh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbTtcblx0XHRcdGNtPy5kaXNwYXRjaCh7IGVmZmVjdHM6IHJkSW52YWxpZGF0ZVBhdGhFZmZlY3Qub2YobnVsbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogRWRpdG9yVmlldyBcdTIxOTIgXHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyXHU0RTBEXHU3RjEzXHU1QjU4XHVGRjFBXHU2NTg3XHU0RUY2XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFIHZpZXcuZmlsZS5wYXRoIFx1NTNEOFx1NTMxNlx1RkYwQ1xuXHQgKiBcdTdGMTNcdTVCNThcdTRGMUFcdTdFRDlcdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTc2ODRcdTdCMTRcdThCQjBcdTdFRTdcdTdFRURcdTc1MjhcdTY1RTdcdThERUZcdTVGODRcdTY3RTVcdTZFMDVcdTUzNTVcdUZGMUJcdTUzRjZcdTY1NzBcdTkxQ0ZcdTdFQTdcdTVGODhcdTVDMEZcdUZGMENcdTZCQ0ZcdTZCMjFcdTkxQ0RcdTVFRkFcdTg4QzVcdTk5NzBcblx0ICogXHU2NUY2XHU5MDREXHU1Mzg2XHU0RTAwXHU5MDREXHU3Njg0XHU2MjEwXHU2NzJDXHU1M0VGXHU1RkZEXHU3NTY1XHVGRjA4XHU5MUNEXHU1RUZBXHU2NzJDXHU4RUFCXHU2NjJGXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIHBhdGhGb3JWaWV3KGNtOiBFZGl0b3JWaWV3KTogc3RyaW5nIHwgbnVsbCB7XG5cdFx0bGV0IGZvdW5kOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRpZiAoZm91bmQpIHJldHVybjtcblx0XHRcdGlmICgodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY20gPT09IGNtICYmIHZpZXcuZmlsZSkge1xuXHRcdFx0XHRmb3VuZCA9IHZpZXcuZmlsZS5wYXRoO1xuXHRcdFx0fVxuXHRcdH0pO1xuXHRcdHJldHVybiBmb3VuZDtcblx0fVxuXG5cdC8qKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTkxQ0RcdTZFMzJcdTY3RDNcdUZGMUFcdTRGMThcdTUxNDhcdTVCOThcdTY1QjkgcmVyZW5kZXIoKVx1RkYwOE9ic2lkaWFuIDEuOStcdUZGMDlcdUZGMENcdTkwMDBcdTUzMTZcdTUyMzAgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyXHUzMDAyICovXG5cdHByaXZhdGUgcmVyZW5kZXJQcmV2aWV3cygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHQvLyBTQUZFVFk6IE1hcmtkb3duUHJldmlld1ZpZXcgXHU3QzdCXHU1NzhCXHU1OEYwXHU2NjBFXHU2RURFXHU1NDBFXHU0RThFXHU1QjlFXHU3M0IwXHUyMDE0XHUyMDE0cmVyZW5kZXIoKSBcdTVCOThcdTY1QjlcdTY1QjlcdTZDRDVcblx0XHRcdC8vIFx1NEUwRSBsZWdhY3kgcmVuZGVyZXIucmVyZW5kZXIgXHU5MEZEXHU1NzI4XHU4RkQwXHU4ODRDXHU2NUY2XHU0RjdGXHU3NTI4XHU1OTFBXHU1RTc0XHVGRjFCXHU0RTI0XHU4MDA1XHU5MEZEXHU3RjNBXHU1OTMxXHU2NUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHUzMDAyXG5cdFx0XHRjb25zdCBwcmV2aWV3ID0gdmlldy5wcmV2aWV3TW9kZSBhcyB1bmtub3duIGFzIHtcblx0XHRcdFx0cmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkO1xuXHRcdFx0XHRyZW5kZXJlcj86IHsgcmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkIH07XG5cdFx0XHR9O1xuXHRcdFx0aWYgKHR5cGVvZiBwcmV2aWV3Py5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlcmVuZGVyKHRydWUpO1xuXHRcdFx0ZWxzZSBpZiAodHlwZW9mIHByZXZpZXc/LnJlbmRlcmVyPy5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlbmRlcmVyLnJlcmVuZGVyKHRydWUpO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBwb3N0cHJvY2Vzc29yXHVGRjFBXHU3RUQ5XHU1NDdEXHU0RTJEXHU2RTA1XHU1MzU1XHU3Njg0XHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU1MkEwXHU3QzdCXHUzMDAyXG5cdCAqIG9jY3VycmVuY2UgXHU0RjE4XHU1MTQ4XHU4RDcwIHNlY3Rpb24gaW5mbyBcdTdDQkVcdTc4NkVcdThERUZcdTVGODRcdUZGMUFjaHVuayBcdTZFOTBcdTY1ODdcdTY3MkNcdTYyNkJcdTYzQ0YgXHUyMTkyIFx1N0VERFx1NUJGOVx1ODg0Q1x1NTNGNyBcdTIxOTJcblx0ICogbWV0YWRhdGFDYWNoZSBcdTUxNjhcdTY1ODdcdTRFRjZcdTVFOEZcdTUzRjdcdTg4NjhcdUZGMUJcdTY1RTAgc2VjdGlvbiBpbmZvXHVGRjA4XHU1RDRDXHU1MTY1L2hvdmVyXHVGRjA5XHU5MDAwXHU1MzE2IGNodW5rIFx1NTE4NVx1OEJBMVx1NjU3MFx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBjb2xvclByZXZpZXdIZWFkaW5ncyhcblx0XHRlbDogSFRNTEVsZW1lbnQsXG5cdFx0c291cmNlUGF0aDogc3RyaW5nLFxuXHRcdHNlY3Rpb246IE1hcmtkb3duU2VjdGlvbkluZm9ybWF0aW9uIHwgbnVsbCxcblx0KTogdm9pZCB7XG5cdFx0aWYgKCF0aGlzLnN0b3JlLmRhdGFbc291cmNlUGF0aF0pIHJldHVybjtcblx0XHRjb25zdCBoZWFkaW5nczogSFRNTEVsZW1lbnRbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgaCBvZiBlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcImgxLCBoMiwgaDMsIGg0LCBoNSwgaDZcIikpIGhlYWRpbmdzLnB1c2goaCk7XG5cdFx0aWYgKGhlYWRpbmdzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdC8vIFx1N0VERFx1NUJGOVx1ODg0Q1x1NTNGN1x1OERFRlx1NUY4NFx1RkYxQWNodW5rIFx1NkU5MFx1NjU4N1x1NjcyQ1x1NjI2Qlx1NjNDRlx1NTFGQVx1NzY4NFx1NjgwN1x1OTg5OFx1NEUwRSBET00gXHU2ODA3XHU5ODk4XHU2MzA5XHU5ODdBXHU1RThGXHU5MTREXHU1QkY5XG5cdFx0Ly8gXHVGRjA4bWFya2Rvd24taXQgXHU4RjkzXHU1MUZBXHU5ODdBXHU1RThGXHU0RTBFXHU2RTkwXHU5ODdBXHU1RThGXHU0RTAwXHU4MUY0XHVGRjA5XHUzMDAyXHU5MTREXHU1QkY5XHU2NTcwXHU5MUNGXHU0RTBEXHU3QjI2XHU2NUY2XHU2NTNFXHU1RjAzXHU3Q0JFXHU3ODZFXHU4REVGXHU1Rjg0XHUzMDAyXG5cdFx0bGV0IG9jY3VycmVuY2VCeUVsZW1lbnQ6IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPiB8IG51bGwgPSBudWxsO1xuXHRcdGlmIChzZWN0aW9uKSB7XG5cdFx0XHRjb25zdCBzZWN0aW9uTGluZXMgPSBzZWN0aW9uLnRleHQuc3BsaXQoXCJcXG5cIik7XG5cdFx0XHRjb25zdCBzY2FubmVkID0gc2NhbkF0eExpbmVzKHNlY3Rpb25MaW5lcy5sZW5ndGgsIChpKSA9PiBzZWN0aW9uTGluZXNbaV0pO1xuXHRcdFx0aWYgKHNjYW5uZWQubGVuZ3RoID09PSBoZWFkaW5ncy5sZW5ndGgpIHtcblx0XHRcdFx0Y29uc3QgdGFibGUgPSB0aGlzLm9jY3VycmVuY2VUYWJsZUZvckZpbGUoc291cmNlUGF0aCk7XG5cdFx0XHRcdGlmICh0YWJsZSkge1xuXHRcdFx0XHRcdG9jY3VycmVuY2VCeUVsZW1lbnQgPSBuZXcgTWFwKCk7XG5cdFx0XHRcdFx0Zm9yIChsZXQgaSA9IDA7IGkgPCBoZWFkaW5ncy5sZW5ndGg7IGkrKykge1xuXHRcdFx0XHRcdFx0Y29uc3QgYWJzb2x1dGVMaW5lID0gc2VjdGlvbi5saW5lU3RhcnQgKyBzY2FubmVkW2ldLmxpbmU7XG5cdFx0XHRcdFx0XHRvY2N1cnJlbmNlQnlFbGVtZW50LnNldChoZWFkaW5nc1tpXSwgdGFibGUuZ2V0KGFic29sdXRlTGluZSkgPz8gMSk7XG5cdFx0XHRcdFx0fVxuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICghb2NjdXJyZW5jZUJ5RWxlbWVudCkgb2NjdXJyZW5jZUJ5RWxlbWVudCA9IGNodW5rTG9jYWxPY2N1cnJlbmNlcyhlbCk7XG5cdFx0Zm9yIChjb25zdCBoZWFkaW5nIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRjb25zdCB0ZXh0ID0gbm9ybWFsaXplV2hpdGVzcGFjZShoZWFkaW5nLnRleHRDb250ZW50ID8/IFwiXCIpO1xuXHRcdFx0aWYgKHRleHQubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblx0XHRcdGhlYWRpbmcuY2xhc3NMaXN0LnJlbW92ZShcInJkLWludGVuc2l2ZVwiLCBcInJkLXNraW1cIik7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gb2NjdXJyZW5jZUJ5RWxlbWVudC5nZXQoaGVhZGluZykgPz8gMTtcblx0XHRcdGNvbnN0IGRlcHRoID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChzb3VyY2VQYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaGVhZGluZy5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxuXG5cdC8qKlxuXHQgKiBcdTY1ODdcdTRFRjZcdTc2ODRcdTMwMENcdTZFOTBcdTg4NENcdTUzRjcgXHUyMTkyIFx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1NUU4Rlx1NTNGN1x1MzAwRFx1ODg2OFx1RkYwQ1x1Njc2NVx1ODFFQSBtZXRhZGF0YUNhY2hlIFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU3MFx1N0VDNFxuXHQgKiBcdUZGMDhcdTU0MkJcdTdDQkVcdTc4NkVcdTRGNERcdTdGNkVcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdUZGMDlcdTMwMDJcdTdGMTNcdTVCNThcdTdGM0FcdTU5MzFcdTY1RjZcdThGRDRcdTU2REUgbnVsbFx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBvY2N1cnJlbmNlVGFibGVGb3JGaWxlKHNvdXJjZVBhdGg6IHN0cmluZyk6IE1hcDxudW1iZXIsIG51bWJlcj4gfCBudWxsIHtcblx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHNvdXJjZVBhdGgpO1xuXHRcdGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk7XG5cdFx0Y29uc3QgaGVhZGluZ3MgPSBjYWNoZT8uaGVhZGluZ3M7XG5cdFx0aWYgKCFoZWFkaW5ncyB8fCBoZWFkaW5ncy5sZW5ndGggPT09IDApIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0Y29uc3QgdGFibGUgPSBuZXcgTWFwPG51bWJlciwgbnVtYmVyPigpO1xuXHRcdGZvciAoY29uc3QgaCBvZiBoZWFkaW5ncykge1xuXHRcdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKTtcblx0XHRcdGNvbnN0IG4gPSAoY291bnRzLmdldChub3JtKSA/PyAwKSArIDE7XG5cdFx0XHRjb3VudHMuc2V0KG5vcm0sIG4pO1xuXHRcdFx0dGFibGUuc2V0KGgucG9zaXRpb24uc3RhcnQubGluZSwgbik7XG5cdFx0fVxuXHRcdHJldHVybiB0YWJsZTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdUZGMUFcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTg4NENcdTU0MTFcdTUyNERcdTYyN0VcdTY3MDBcdThGRDFcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwOFx1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1OEJFRFx1NEU0OVx1RkYwOVx1RkYwQ1xuXHQgKiBcdTYzMDkgXHU2NUUwIFx1MjE5MiBcdTdDQkVcdThCRkIgXHUyMTkyIFx1NzU2NVx1OEJGQiBcdTIxOTIgXHU2NUUwIFx1NUZBQVx1NzNBRlx1NTE5OVx1NTZERVx1NkUwNVx1NTM1NVx1MzAwMlx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NEUwQlx1NkNBMVx1NjcwOVx1NTE0OVx1NjgwN1x1RkYwQ1xuXHQgKiBcdTkwMDBcdTU2REVcdTY1ODdcdTRFRjZcdTdCMkNcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdTRFQ0RcdTcxMzZcdTRFMERcdTdCMjZcdTU0MDhcdTc2RjRcdTg5QzlcdTIwMTRcdTIwMTRcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYzRDBcdTc5M0FcdTUzQkJcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTYyNjdcdTg4NENcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgYXN5bmMgdG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldzogTWFya2Rvd25WaWV3KTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgZmlsZSA9IHZpZXcuZmlsZTtcblx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1RjUzXHU1MjREXHU2Q0ExXHU2NzA5XHU2MjUzXHU1RjAwXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodGhpcy5zdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwicmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHZpZXcuZ2V0TW9kZSgpID09PSBcInByZXZpZXdcIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdThCRjdcdTU3MjhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDhcdTUxNDlcdTY4MDdcdTU3MjhcdTY3RDBcdTRFMkFcdTdBRTBcdTgyODJcdTUxODVcdUZGMDlcdTYyNjdcdTg4NENcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGVkaXRvciA9IHZpZXcuZWRpdG9yO1xuXHRcdGlmICghZWRpdG9yIHx8IHR5cGVvZiBlZGl0b3IuZ2V0VmFsdWUgIT09IFwiZnVuY3Rpb25cIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTdGMTZcdThGOTFcdTU2NjhcdTRFMERcdTUzRUZcdTc1MjhcdUZGMENcdTY1RTBcdTZDRDVcdTVCOUFcdTRGNERcdTVGNTNcdTUyNERcdTY4MDdcdTk4OThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxvY2F0ZWQgPSBsb2NhdGVTZWN0aW9uSGVhZGluZyhlZGl0b3IuZ2V0VmFsdWUoKSwgZWRpdG9yLmdldEN1cnNvcigpLmxpbmUpO1xuXHRcdGlmICghbG9jYXRlZCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTUxNDlcdTY4MDdcdTRFNEJcdTUyNERcdTZDQTFcdTY3MDlcdTY4MDdcdTk4OThcdUZGMENcdTY1RTBcdTZDRDVcdTc4NkVcdTVCOUFcdTdBRTBcdTgyODJcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IHsgdGFyZ2V0LCBvY2N1cnJlbmNlIH0gPSBsb2NhdGVkO1xuXHRcdC8vIGNhbm9uaWNhbEtleVx1RkYxQVx1NkUwNVx1NTM1NVx1OTFDQ1x1ODJFNVx1NURGMlx1NjcwOVx1OEJFNVx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOVx1RkYwQ1xuXHRcdC8vIFx1NjZGNFx1NjVCMFx1NUZDNVx1OTg3Qlx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1RkYwQ1x1NEUwRFx1ODBGRFx1NTIzNlx1OTAyMFx1NUU3M1x1ODg0Q1x1OTUyRVx1MzAwMlxuXHRcdGNvbnN0IGtleSA9IHRoaXMuc3RvcmUuY2Fub25pY2FsS2V5KGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGN1cnJlbnQgPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGxldCBuZXh0OiBEZXB0aCB8IG51bGwgPSBudWxsO1xuXHRcdGlmIChjdXJyZW50ID09PSBudWxsKSBuZXh0ID0gXCJpbnRlbnNpdmVcIjtcblx0XHRlbHNlIGlmIChjdXJyZW50ID09PSBcImludGVuc2l2ZVwiKSBuZXh0ID0gXCJza2ltXCI7XG5cdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5zdG9yZS5tdXRhdGUoW3sgcGF0aDogZmlsZS5wYXRoLCBrZXksIGRlcHRoOiBuZXh0IH1dKTtcblx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0dGhpcy5ub3RpZnkocmVzdWx0LmVycm9yID8/IFwiXHU1MTk5XHU1MTY1XHU1OTMxXHU4RDI1XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBsYWJlbCA9IG5leHQgPT09IG51bGwgPyBcIlx1NjVFMFwiIDogREVQVEhfTEFCRUxbbmV4dF07XG5cdFx0dGhpcy5ub3RpZnkoYFx1MzAwQyR7dGFyZ2V0LnJhd1RleHR9XHUzMDBEXHUyMTkyICR7bGFiZWx9YCk7XG5cdH1cblxuXHQvKiogXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU1MTY1XHU1M0UzXHVGRjFBXHU1MTQ4XHU2MjZCXHU2M0NGXHVGRjBDXHU1MThEXHU3NTI4XHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHUzMDAyICovXG5cdHByaXZhdGUgYXN5bmMgcnVuTWlncmF0aW9uKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGNvbnN0IHNjYW4gPSBhd2FpdCBzY2FuVmF1bHRGb3JNaWdyYXRpb24odGhpcy5hcHApO1xuXHRcdGlmIChzY2FuLmhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NkNBMVx1NjcwOVx1NjI3RVx1NTIzMFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NEUwMFx1ODFGNFx1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdTMwMDJcblx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHtcblx0XHRcdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRcdFx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdFx0fTtcblx0XHRjb25zdCBjdXJyZW50UmF3ID0gKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpID8gYXdhaXQgYWRhcHRlci5yZWFkKERBVEFfRklMRSkgOiBudWxsO1xuXHRcdGNvbnN0IGRpZmYgPSBkaWZmU2NhbkFnYWluc3REYXRhKHNjYW4ubWF0Y2hlcywgY3VycmVudFJhdyk7XG5cdFx0bmV3IE1pZ3JhdGlvbk1vZGFsKHRoaXMuYXBwLCB0aGlzLCBzY2FuLCBkaWZmKS5vcGVuKCk7XG5cdH1cbn1cblxuLyoqXG4gKiBcdThGQzFcdTc5RkJcdTc4NkVcdThCQTRcdTVGMzlcdTdBOTdcdUZGMUFcdTVDNTVcdTc5M0EgZHJ5LXJ1biBcdTYyQTVcdTU0NEFcdUZGMDhcdThCQTFcdTY1NzBcdTMwMDFcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDFcdTVERUVcdTVGMDJcdTY2MEVcdTdFQzZcdUZGMDlcdUZGMENcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NjI2N1x1ODg0Q1x1MzAwQ1x1NTkwN1x1NEVGRCBcdTIxOTIgXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFIFx1MjE5MiBcdTU0MDhcdTVFNzZcdThGREJcdTZFMDVcdTUzNTVcdTMwMERcdTMwMDJcdTYyNjdcdTg4NENcdTdFRDNcdTY3OUNcdTUzOUZcdTU3MzBcdTVDNTVcdTc5M0FcdUZGMENcdTRFMERcdTgxRUFcdTUyQThcdTUxNzNcdTdBOTdcdTMwMDJcbiAqL1xuY2xhc3MgTWlncmF0aW9uTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG5cdHByaXZhdGUgcnVubmluZyA9IGZhbHNlO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogaW1wb3J0KFwib2JzaWRpYW5cIikuQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhQbHVnaW4sXG5cdFx0cHJpdmF0ZSByZWFkb25seSBzY2FuOiBNaWdyYXRpb25TY2FuLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgZGlmZjogUmV0dXJuVHlwZTx0eXBlb2YgZGlmZlNjYW5BZ2FpbnN0RGF0YT4sXG5cdCkge1xuXHRcdHN1cGVyKGFwcCk7XG5cdH1cblxuXHRvbk9wZW4oKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG5cdFx0Y29udGVudEVsLmVtcHR5KCk7XG5cdFx0Y29udGVudEVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXCIgfSk7XG5cblx0XHRjb25zdCByZXBvcnQgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1RkYxQSR7dGhpcy5zY2FuLmZpbGVDb3VudH0gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjBDXHU3Q0JFXHU4QkZCICR7dGhpcy5zY2FuLmludGVuc2l2ZUNvdW50fSBcdTgyODJcdUZGMENcdTc1NjVcdThCRkIgJHt0aGlzLnNjYW4uc2tpbUNvdW50fSBcdTgyODJcdUZGMDhcdTUxNzEgJHt0aGlzLnNjYW4uaGl0cy5sZW5ndGh9IFx1Njc2MVx1RkYwOWAsXG5cdFx0KTtcblx0XHRpZiAodGhpcy5kaWZmLnBhcnNlRXJyb3IpIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTczQjBcdTY3MDkgcmVhZGluZy1kZXB0aC5qc29uIFx1NjM1Rlx1NTc0Rlx1RkYxQSR7dGhpcy5kaWZmLnBhcnNlRXJyb3J9YCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiICBcdThGQzFcdTc5RkJcdTRFMERcdTRGMUFcdTUxOTlcdTUxNjVcdTZFMDVcdTUzNTVcdUZGMENcdThCRjdcdTUxNDhcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJcIik7XG5cdFx0fSBlbHNlIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdHRoaXMuZGlmZi5tYXRjaGVzRXhpc3Rpbmdcblx0XHRcdFx0XHQ/IFwiXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1REYyXHU1MTY4XHU5MEU4XHU1MzA1XHU1NDJCIFx1MjcxM1wiXG5cdFx0XHRcdFx0OiBgXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MVx1N0YzQVx1NTkzMVx1NjIxNlx1NEUwRFx1NEUwMFx1ODFGNFx1RkYwQ1x1NUMwNlx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NWAsXG5cdFx0XHQpO1xuXHRcdFx0aWYgKHRoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGggPiAwKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYCAgXHU2RTA1XHU1MzU1XHU0RTJEXHU1M0U2XHU2NzA5ICR7dGhpcy5kaWZmLmV4dHJhSW5Kc29uLmxlbmd0aH0gXHU2NzYxXHU2NUUwXHU1QkY5XHU1RTk0XHU2ODA3XHU3QjdFXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4XHU0RkREXHU3NTU5XHU0RTBEXHU1MkE4XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGxpbmVzLnB1c2goXCJcIik7XG5cdFx0bGluZXMucHVzaChcIlx1Nzg2RVx1OEJBNFx1NTQwRVx1NUMwNlx1RkYxQVx1MjQ2MCBcdTU5MDdcdTRFRkRcdTg4QUJcdTY1MzlcdTY1ODdcdTRFRjZcdTUyMzAgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vXCIpO1xuXHRcdGxpbmVzLnB1c2goXCIgICAgICAgICAgIFx1MjQ2MSBcdTUyMjBcdTk2NjRcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjIgXHU2MjhBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblwiKTtcblx0XHRpZiAodGhpcy5zY2FuLmNvbGxpc2lvbnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChcIlwiKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke3RoaXMuc2Nhbi5jb2xsaXNpb25zLmxlbmd0aH0gXHU2NzYxXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHU2NDlFXHU5NTJFXHVGRjBDXHU1QzA2XHU4OEFCXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MTk5XHU1MTY1XHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFBYCk7XG5cdFx0XHRmb3IgKGNvbnN0IGMgb2YgdGhpcy5zY2FuLmNvbGxpc2lvbnMuc2xpY2UoMCwgNSkpIHtcblx0XHRcdFx0bGluZXMucHVzaChgICAke2MucGF0aH0gOjogJHtjLmtleX1cdUZGMDhcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTRFMEVcdTMwMEMke2MuYmFzZX1cdTMwMERcdTdCMkMgJHtjLm9jY3VycmVuY2V9IFx1NkIyMVx1NjVFMFx1NkNENVx1NTMzQVx1NTIwNlx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdFx0bGluZXMucHVzaChcIiAgXHU1OTgyXHU5NzAwXHU1MjEyXHU1MjA2XHU4RkQ5XHU0RTlCXHU3QUUwXHU4MjgyXHVGRjBDXHU4QkY3XHU1MTQ4XHU3RUQ5XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU2NTM5XHU1NDBEXHU0RUU1XHU2RDg4XHU5NjY0XHU2QjY3XHU0RTQ5XHUzMDAyXCIpO1xuXHRcdH1cblx0XHRyZXBvcnQuc2V0VGV4dChsaW5lcy5qb2luKFwiXFxuXCIpKTtcblxuXHRcdGlmICh0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPiAwKSB7XG5cdFx0XHRjb25zdCBkZXRhaWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRcdGRldGFpbC5zZXRUZXh0KFxuXHRcdFx0XHR0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZFxuXHRcdFx0XHRcdC5zbGljZSgwLCAyMClcblx0XHRcdFx0XHQubWFwKChtKSA9PiBgJHttLnBhdGh9IDo6ICR7bS5rZXl9XHVGRjA4XHU2MjZCXHU2M0NGPSR7bS5zY2FubmVkfVx1RkYwQ1x1NzNCMFx1NjcwOT0ke20uZXhpc3RpbmcgPz8gXCJcdTY1RTBcIn1cdUZGMDlgKVxuXHRcdFx0XHRcdC5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMjBcblx0XHRcdFx0XHRcdD8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MWBcblx0XHRcdFx0XHRcdDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblxuXHRcdGNvbnN0IHJvdyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtY29uZmlybS1idXR0b25zXCIgfSk7XG5cdFx0Y29uc3QgY29uZmlybSA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU3ODZFXHU4QkE0XHU4RkMxXHU3OUZCXCIsIGNsczogXCJtb2Qtd2FybmluZ1wiIH0pO1xuXHRcdGNvbnN0IGNhbmNlbCA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU1M0Q2XHU2RDg4XCIgfSk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHR9XG5cdFx0Y2FuY2VsLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB0aGlzLmNsb3NlKCkpO1xuXHRcdGNvbmZpcm0uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsICgpID0+IHtcblx0XHRcdGlmICh0aGlzLnJ1bm5pbmcpIHJldHVybjtcblx0XHRcdHRoaXMucnVubmluZyA9IHRydWU7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHRcdGNvbmZpcm0uc2V0VGV4dChcIlx1OEZDMVx1NzlGQlx1NEUyRFx1MjAyNlwiKTtcblx0XHRcdHZvaWQgdGhpcy5leGVjdXRlKCkudGhlbigoc3VtbWFyeSkgPT4ge1xuXHRcdFx0XHRjb25maXJtLnNldFRleHQoXCJcdTVERjJcdTVCOENcdTYyMTBcIik7XG5cdFx0XHRcdGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pLnNldFRleHQoc3VtbWFyeSk7XG5cdFx0XHR9KTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgYXN5bmMgZXhlY3V0ZSgpOiBQcm9taXNlPHN0cmluZz4ge1xuXHRcdGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXG5cdFx0Ly8gXHU5ODdBXHU1RThGXHVGRjA4XHU1OTBEXHU5QThDXHU3RUEwXHU2QjYzXHU1NDBFXHU3Njg0XHU4QkJFXHU4QkExXHVGRjA5XHVGRjFBXG5cdFx0Ly8gIDEuIFx1NTE0OFx1OUE4Q1x1OEJDMVx1NkUwNVx1NTM1NVx1NUY1M1x1NTI0RFx1NTNFRlx1NTE5OVx1MjAxNFx1MjAxNFx1NEUwRFx1NTNFRlx1NTE5OVx1NUMzMVx1NEUyRFx1NkI2Mlx1RkYwQ1x1NEUwRFx1NTJBOFx1NEVGQlx1NEY1NVx1NjU4N1x1NEVGNlx1RkYxQlxuXHRcdC8vICAyLiBcdTU5MDdcdTRFRkRcdTVFNzZcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdUZGMUJcdTYyNkJcdTYzQ0ZcdTU0MEVcdTg4QUJcdTdGMTZcdThGOTFcdThGQzdcdTc2ODRcdTY3NjFcdTc2RUVcdTgxRUFcdTUyQThcdThERjNcdThGQzdcdUZGMUJcblx0XHQvLyAgMy4gXHU2MzA5XHUzMDBDXHU2NzAwXHU3RUM4XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHUzMDBEXHU5MUNEXHU3Qjk3XHU1NDA4XHU1RTc2XHU5NTJFXHUyMDE0XHUyMDE0XHU4RkM3XHU2NzFGXHU2QjhCXHU3NTU5XHU3Njg0XHU1RTI2XHU2ODA3XHU3QjdFXHU4ODRDXHU0RTVGXHU0RjFBXHU4QkExXHU1MTY1XG5cdFx0Ly8gICAgIG9jY3VycmVuY2UgXHU3RjE2XHU1M0Y3XHVGRjBDXHU5NTJFXHU2QzM4XHU4RkRDXHU2MzA3XHU1NDExXHU3NzFGXHU1QjlFXHU0RjREXHU3RjZFXHVGRjFCXG5cdFx0Ly8gIDQuIFx1NEUwMFx1NkIyMVx1NjAyN1x1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYxQVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NSArIFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNCArIFx1NjVFMlx1NjcwOVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOFx1NTE0OFx1NTIyMFx1NTQwRVx1NTE5OVx1RkYwOVx1MzAwMlxuXHRcdC8vIFx1N0IyQyA0IFx1NkI2NVx1NTE5OVx1NEUwRFx1OEZEQlx1NjVGNlx1N0VEOVx1NTFGQVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1NTE2NVx1Njc2MVx1NzZFRVx1NzY4NFx1NjYwRVx1N0VDNiArIFx1NTkwN1x1NEVGRFx1NEY0RFx1N0Y2RVx1RkYwQ1x1NEY5Qlx1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGNvbnN0IHByb2JlID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKFtdKTtcblx0XHRpZiAoIXByb2JlLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU4RkMxXHU3OUZCXHU0RTJEXHU2QjYyXHVGRjFBJHtwcm9iZS5lcnJvciA/PyBcInJlYWRpbmctZGVwdGguanNvbiBcdTVGNTNcdTUyNERcdTRFMERcdTUzRUZcdTUxOTlcIn1gKTtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTY3MkFcdTUyMjBcdTk2NjRcdTRFRkJcdTRGNTVcdTY4MDdcdTdCN0VcdTMwMDJcdTRGRUVcdTU5MERcdTZFMDVcdTUzNTVcdTU0MEVcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdTUzNzNcdTUzRUZcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cblx0XHRjb25zdCBhcHBseSA9IGF3YWl0IHJlbW92ZVRhZ3NXaXRoQmFja3VwKHRoaXMuYXBwLCB0aGlzLnNjYW4uaGl0cyk7XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTU5MDdcdTRFRkQgJHthcHBseS5iYWNrZWRVcEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjYgXHUyMTkyICR7YXBwbHkuYmFja3VwRGlyfS9cXG5cdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgJHthcHBseS5yZW1vdmVkVGFnc30gXHU1OTA0XHVGRjA4XHU2NTM5XHU1MTk5ICR7YXBwbHkubW9kaWZpZWRGaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmIChhcHBseS5zdGFsZVNraXBwZWQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgJHthcHBseS5zdGFsZVNraXBwZWR9IFx1Njc2MVx1NTZFMFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1N0YxNlx1OEY5MVx1ODAwQ1x1OERGM1x1OEZDN1x1RkYwOFx1NjgwN1x1N0I3RVx1NEVDRFx1NTcyOFx1RkYwQ1x1NTNFRlx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1RkYwOWApO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuZXJyb3JzLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LmVycm9ycy5sZW5ndGh9IFx1NEUyQVx1OTUxOVx1OEJFRlx1RkYxQWApO1xuXHRcdFx0bGluZXMucHVzaChhcHBseS5lcnJvcnMuc2xpY2UoMCwgMTApLmpvaW4oXCJcXG5cIikpO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuYXBwbGllZEhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2Q0ExXHU2NzA5XHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU2ODA3XHU3QjdFXHVGRjBDXHU2RTA1XHU1MzU1XHU2NzJBXHU2NTM5XHU1MkE4XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdFx0fVxuXG5cdFx0Y29uc3QgYnVpbHQgPSB0aGlzLmJ1aWxkTWVyZ2VFZGl0cyhhcHBseSk7XG5cdFx0aWYgKGJ1aWx0LnNraXBwZWRDb2xsaXNpb25zLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGBcdTI2QTAgJHtidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5sZW5ndGh9IFx1Njc2MVx1NjQ5RVx1OTUyRVx1OERGM1x1OEZDN1x1NjcyQVx1NTE5OVx1NTE2NVx1RkYwOFx1NjgwN1x1N0I3RVx1NURGMlx1NTIyMFx1RkYwQ1x1OTcwMFx1NjI0Qlx1NURFNVx1NTkwNFx1NzQwNlx1RkYwOVx1RkYxQWAsXG5cdFx0XHQpO1xuXHRcdFx0bGluZXMucHVzaChidWlsdC5za2lwcGVkQ29sbGlzaW9ucy5zbGljZSgwLCA1KS5qb2luKFwiXFxuXCIpKTtcblx0XHR9XG5cdFx0Y29uc3QgZWRpdHMgPSBidWlsdC5lZGl0cztcblxuXHRcdC8vIFx1NTM5Rlx1NUI1MFx1NTQwOFx1NUU3Nlx1RkYwQ1x1NTkzMVx1OEQyNVx1OTFDRFx1OEJENVx1NEUwMFx1NkIyMVx1RkYxQlx1NEVDRFx1NTkzMVx1OEQyNVx1NTIxOVx1NjI4QVx1NTE2OFx1OTBFOFx1NUY4NVx1NTE5OVx1Njc2MVx1NzZFRVx1NjYwRVx1N0VDNlx1NEVBNFx1N0VEOVx1NzUyOFx1NjIzN1x1NjI0Qlx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdGxldCBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoZWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU1OTMxXHU4RDI1XHVGRjA4JHttZXJnZWQuZXJyb3IgPz8gXCJcdTY3MkFcdTc3RTVcdTk1MTlcdThCRUZcIn1cdUZGMDlcdUZGMUFcdTY4MDdcdTdCN0VcdTVERjJcdTUyMjBcdTk2NjRcdTRGNDZcdTY3NjFcdTc2RUVcdTY3MkFcdTUxOTlcdTUxNjVcdTMwMDJgKTtcblx0XHRcdGxpbmVzLnB1c2goYFx1NTM5Rlx1NTlDQlx1N0IxNFx1OEJCMFx1NTkwN1x1NEVGRFx1NTcyOCAke2FwcGx5LmJhY2t1cERpcn0vXHVGRjBDXHU1M0VGXHU0RUNFXHU0RTJEXHU2MDYyXHU1OTBEXHU2ODA3XHU3QjdFXHVGRjFCYCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiXHU2MjE2XHU2MjRCXHU1MkE4XHU2MjhBXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU1MTk5XHU1MTY1IHJlYWRpbmctZGVwdGguanNvblx1RkYxQVwiKTtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdGVkaXRzXG5cdFx0XHRcdFx0LmZpbHRlcigoZSkgPT4gZS5kZXB0aCAhPT0gbnVsbClcblx0XHRcdFx0XHQuc2xpY2UoMCwgMzApXG5cdFx0XHRcdFx0Lm1hcCgoZSkgPT4gYCAgXCIke2UucGF0aH1cIiA6OiBcIiR7ZS5rZXl9XCI6IFwiJHtlLmRlcHRofVwiYClcblx0XHRcdFx0XHQuam9pbihcIlxcblwiKSxcblx0XHRcdCk7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cdFx0bGluZXMucHVzaChtZXJnZWQuY2hhbmdlZCA/IFwiXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHVGRjFBXHU1REYyXHU1MTk5XHU1MTY1IFx1MjcxM1wiIDogXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTUxODVcdTVCQjlcdTY3MkFcdTUzRDhcdTUzMTYgXHUyNzEzXCIpO1xuXHRcdGlmIChidWlsdC5yZXNjdWVDb3VudCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1ODk4Nlx1NzZENlx1NjU1MVx1NjNGNFx1RkYxQSR7YnVpbHQucmVzY3VlQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1NjQyQ1x1NTIzMFx1NkI2M1x1Nzg2RVx1OTUyRSBcdTI3MTNgKTtcblx0XHR9XG5cdFx0aWYgKGJ1aWx0LnJlbWFwQ291bnQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUEke2J1aWx0LnJlbWFwQ291bnR9IFx1Njc2MVx1NjVFMlx1NjcwOVx1NTIxMlx1NTIwNlx1NURGMlx1OERERlx1OTY4Rlx1NjVCMFx1NjU4N1x1NjcyQyBcdTI3MTNgKTtcblx0XHR9XG5cdFx0cmV0dXJuIGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdH1cblxuXHQvKipcblx0ICogXHU2Nzg0XHU1RUZBXHU0RTAwXHU2QjIxXHU2MDI3XHU1MzlGXHU1QjUwXHU1NDA4XHU1RTc2XHU3Njg0XHU1MTY4XHU5MEU4XHU3RjE2XHU4RjkxXHVGRjFBXG5cdCAqIFx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1RkYwOFx1NjMwOVx1NjcwMFx1N0VDOFx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1OTFDRFx1N0I5N1x1OTUyRVx1RkYwOSsgXHU4OTg2XHU3NkQ2XHU2NTUxXHU2M0Y0ICsgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyXG5cdCAqIFx1NjQ5RVx1OTUyRVx1NTQ3RFx1NEUyRFx1NUJGOVx1OEM2MVx1N0VBN1x1OEZDN1x1NkVFNFx1MjAxNFx1MjAxNFx1NEUwRFx1NTE5OVx1OEZEQlx1NkUwNVx1NTM1NVx1RkYwOFx1NTE5OVx1NEU4Nlx1NEU1Rlx1N0VEMVx1OTUxOVx1NjgwN1x1OTg5OFx1RkYwOVx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBidWlsZE1lcmdlRWRpdHMoYXBwbHk6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0KToge1xuXHRcdGVkaXRzOiBBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT47XG5cdFx0c2tpcHBlZENvbGxpc2lvbnM6IHN0cmluZ1tdO1xuXHRcdHJlc2N1ZUNvdW50OiBudW1iZXI7XG5cdFx0cmVtYXBDb3VudDogbnVtYmVyO1xuXHR9IHtcblx0XHQvLyBcdTYzMDkgcGF0aCtsaW5lIFx1NTMzOVx1OTE0RFx1ODAwQ1x1NEUwRFx1NjYyRlx1NUJGOVx1OEM2MSBpZGVudGl0eVx1RkYxQWFwcGxpZWRIaXRzIFx1NjYyRlx1NjI2N1x1ODg0Q1x1NjVGNlx1OTFDRFx1NjI2Qlx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1RkYwQ1xuXHRcdFx0Ly8gXHU0RTBFXHU2MjZCXHU2M0NGXHU2NzFGXHU1QkY5XHU4QzYxXHU2QzM4XHU0RTBEXHU3NkY4XHU1NDBDXHUzMDAyXG5cdFx0XHRjb25zdCBjb2xsaWRlZExpbmVzID0gbmV3IFNldChcblx0XHRcdFx0dGhpcy5zY2FuLmNvbGxpc2lvbnMubWFwKChjKSA9PiB7XG5cdFx0XHRcdFx0Y29uc3QgaGl0ID0gdGhpcy5zY2FuLmhpdHMuZmluZCgoaCkgPT4gaC5wYXRoID09PSBjLnBhdGggJiYgaC5rZXkgPT09IGMua2V5KTtcblx0XHRcdFx0XHRyZXR1cm4gaGl0ID8gYCR7Yy5wYXRofToke2hpdC5saW5lfWAgOiBcIlwiO1xuXHRcdFx0XHR9KSxcblx0XHRcdCk7XG5cdFx0XHRjb25zdCBlZGl0czogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+ID0gW107XG5cdFx0XHRjb25zdCBza2lwcGVkQ29sbGlzaW9uczogc3RyaW5nW10gPSBbXTtcblx0XHRcdC8vIFx1OEZDMVx1NzlGQlx1NUI5RVx1OTY0NVx1NTE5OVx1NTE2NVx1NzY4NCBcdTk1MkVcdTIxOTJcdTg4NENcdTUzRjdcdUZGMDhcdTY3MDBcdTdFQzhcdTRFMTZcdTc1NENcdTUzRTNcdTVGODRcdUZGMDlcdUZGMUFcdTY1NTFcdTYzRjRcdTkwN0ZcdThCQTlcdTRFMEVcdTU0MENcdTRFMDBcdTg4NENcdTUyMjRcdTVCOUFcdTkwRkRcdTc1MjhcdTVCODNcdTMwMDJcblx0XHRcdGNvbnN0IHdyaXRlS2V5TGluZXM6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgbGluZTogbnVtYmVyIH0+ID0gW107XG5cdFx0XHRmb3IgKGNvbnN0IGhpdCBvZiBhcHBseS5hcHBsaWVkSGl0cykge1xuXHRcdFx0XHRpZiAoY29sbGlkZWRMaW5lcy5oYXMoYCR7aGl0LnBhdGh9OiR7aGl0LmxpbmV9YCkpIHtcblx0XHRcdFx0XHRza2lwcGVkQ29sbGlzaW9ucy5wdXNoKGAke2hpdC5wYXRofSA6OiAke2hpdC5rZXl9YCk7XG5cdFx0XHRcdFx0Y29udGludWU7XG5cdFx0XHRcdH1cblx0XHRcdC8vIFx1NjMwOVx1NjcwMFx1N0VDOFx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1OTFDRFx1N0I5N1x1OTUyRVx1RkYxQVx1OTY0OFx1NjVFN1x1ODg0Q1x1RkYwOFx1NjgwN1x1N0I3RVx1NkNBMVx1NTIyMFx1NjM4OVx1RkYwOVx1NEY5RFx1NzEzNlx1NTM2MFx1NzUyOCBvY2N1cnJlbmNlXHVGRjBDXG5cdFx0XHQvLyBcdTk1MkVcdTRFMEVcdTVCOUVcdTk2NDVcdTZFMzJcdTY3RDNcdTRGNERcdTdGNkVcdTRFMDBcdTgxRjRcdTMwMDJcblx0XHRcdGNvbnN0IGZpbmFsQ29udGVudCA9IGFwcGx5LmZpbmFsQ29udGVudHMuZ2V0KGhpdC5wYXRoKTtcblx0XHRcdGlmIChmaW5hbENvbnRlbnQgPT09IHVuZGVmaW5lZCkgY29udGludWU7XG5cdFx0XHRjb25zdCBmaW5hbFJvdyA9IHNjYW5NYXJrZG93bkhlYWRpbmdzKGZpbmFsQ29udGVudCkuZmluZCgoaCkgPT4gaC5saW5lID09PSBoaXQubGluZSk7XG5cdFx0XHRpZiAoIWZpbmFsUm93KSBjb250aW51ZTtcblx0XHRcdGNvbnN0IHdyaXRlS2V5ID0gdGhpcy5wbHVnaW4uc3RvcmUuY2Fub25pY2FsS2V5KGhpdC5wYXRoLCBmaW5hbFJvdy5ub3JtYWxpemVkLCBmaW5hbFJvdy5vY2N1cnJlbmNlKTtcblx0XHRcdGVkaXRzLnB1c2goeyBwYXRoOiBoaXQucGF0aCwga2V5OiB3cml0ZUtleSwgZGVwdGg6IGhpdC5kZXB0aCB9KTtcblx0XHRcdHdyaXRlS2V5TGluZXMucHVzaCh7IHBhdGg6IGhpdC5wYXRoLCBrZXk6IHdyaXRlS2V5LCBsaW5lOiBoaXQubGluZSB9KTtcblx0XHR9XG5cblx0XHQvLyBcdTg5ODZcdTc2RDZcdTY1NTFcdTYzRjQgKyBcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMUFcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTU0MENcdTRFMDBcdTZCMjEgbXV0YXRlIFx1NTM5Rlx1NUI1MFx1NjNEMFx1NEVBNFx1RkYwQ1x1NEUyRFx1OTVGNFx1NjAwMVx1NEUwRFx1ODQzRFx1NTczMFx1MzAwMlxuXHRcdC8vIFx1NTNFQVx1NTkwNFx1NzQwNlx1NjUzOVx1NTE5OVx1NjIxMFx1NTI5Rlx1NzY4NFx1NjU4N1x1NEVGNlx1RkYwOGZpbmFsQ29udGVudHMgXHU2NzA5XHU2NzYxXHU3NkVFXHVGRjA5XHUyMDE0XHUyMDE0XHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHU3Njg0XHU2NTg3XHU0RUY2XG5cdFx0Ly8gXHU2NTg3XHU2NzJDXHU0RTE2XHU3NTRDXHU2Q0ExXHU2NzA5XHU1M0Q4XHU1MzE2XHVGRjBDXHU5MUNEXHU2NjIwXHU1QzA0XHU1M0VBXHU0RjFBXHU2MjhBXHU5NTJFXHU2NDJDXHU1MjMwXHU5NTE5XHU4QkVGXHU0RjREXHU3RjZFXHUzMDAyXG5cdFx0bGV0IHJlc2N1ZUNvdW50ID0gMDtcblx0XHRsZXQgcmVtYXBDb3VudCA9IDA7XG5cdFx0Zm9yIChjb25zdCBbcGF0aCwgcHJlQ29udGVudF0gb2YgYXBwbHkuZnJlc2hDb250ZW50cykge1xuXHRcdFx0Y29uc3QgZmluYWxDb250ZW50ID0gYXBwbHkuZmluYWxDb250ZW50cy5nZXQocGF0aCk7XG5cdFx0XHRpZiAoZmluYWxDb250ZW50ID09PSB1bmRlZmluZWQpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3QgZXhpc3RpbmcgPSB0aGlzLnBsdWdpbi5zdG9yZS5kYXRhW3BhdGhdO1xuXHRcdFx0aWYgKCFleGlzdGluZykgY29udGludWU7XG5cdFx0XHQvLyB3cml0ZXMgXHU3NTI4XHU2NzAwXHU3RUM4XHU1QjlFXHU5NjQ1XHU1MTk5XHU1MTY1XHU5NTJFXHU1M0NBXHU1MTc2XHU4ODRDXHU1M0Y3XHVGRjA4XHU0RTBFIGVkaXRzIFx1NTQwQ1x1NTNFM1x1NUY4NFx1RkYwOVx1RkYxQVxuXHRcdFx0Ly8gXHU2MjZCXHU2M0NGXHU0RTE2XHU3NTRDXHU0RTBFXHU2NzAwXHU3RUM4XHU0RTE2XHU3NTRDXHU1NzI4IHN0YWxlIFx1NTczQVx1NjY2Rlx1NEUwRFx1NTQwQ1x1RkYwQ1x1OTA3Rlx1OEJBOVx1NUZDNVx1OTg3Qlx1NjMwOVx1NzcxRlx1NUI5RVx1NTE5OVx1NTE2NVx1MzAwMlxuXHRcdFx0Y29uc3Qgd3JpdGVzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRcdGZvciAoY29uc3QgdyBvZiB3cml0ZUtleUxpbmVzKSB7XG5cdFx0XHRcdGlmICh3LnBhdGggPT09IHBhdGgpIHdyaXRlcy5zZXQody5rZXksIHcubGluZSk7XG5cdFx0XHR9XG5cdFx0XHRjb25zdCByZW1hcHMgPSBjb21wdXRlTWlncmF0aW9uS2V5UmVtYXBzKHByZUNvbnRlbnQsIGZpbmFsQ29udGVudCwgT2JqZWN0LmtleXMoZXhpc3RpbmcpLCB3cml0ZXMpO1xuXHRcdFx0Zm9yIChjb25zdCByZW1hcCBvZiByZW1hcHMpIHtcblx0XHRcdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKGV4aXN0aW5nW3JlbWFwLm9sZEtleV0pO1xuXHRcdFx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRcdFx0ZWRpdHMucHVzaCh7IHBhdGgsIGtleTogcmVtYXAub2xkS2V5LCBkZXB0aDogbnVsbCB9KTtcblx0XHRcdFx0Ly8gcmVtYXAubmV3S2V5IFx1NzUzMVx1NjI2Qlx1NjNDRlx1N0JBMVx1N0VCRlx1NEVBN1x1NTFGQVx1RkYwQ1x1NjcyQ1x1NUMzMVx1NjYyRlx1ODlDNFx1ODMwM1x1NTMxNlx1ODlDNFx1ODMwM1x1OTUyRVx1RkYwQ1x1NzZGNFx1NjNBNVx1NTE5OVx1NTE2NVx1RkYxQlxuXHRcdFx0XHQvLyBcdTY1RTdcdTk1MkVcdTgyRTVcdTY2MkZcdTYyNEJcdTUxOTlcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDhhICBiXHVGRjA5XHVGRjBDXHU4RkQ5XHU0RTAwXHU2QjY1XHU1NDBDXHU2NUY2XHU1QjhDXHU2MjEwXHU5NTJFXHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHUzMDAyXG5cdFx0XHRcdGVkaXRzLnB1c2goeyBwYXRoLCBrZXk6IHJlbWFwLm5ld0tleSwgZGVwdGggfSk7XG5cdFx0XHRcdGlmIChyZW1hcC5yZXNjdWUpIHJlc2N1ZUNvdW50Kys7XG5cdFx0XHRcdGVsc2UgcmVtYXBDb3VudCsrO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4geyBlZGl0cywgc2tpcHBlZENvbGxpc2lvbnMsIHJlc2N1ZUNvdW50LCByZW1hcENvdW50IH07XG5cdH1cblxuXHRvbkNsb3NlKCk6IHZvaWQge1xuXHRcdHRoaXMuY29udGVudEVsLmVtcHR5KCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIExpdmUgUHJldmlld1x1RkYwOFx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRlx1RkYwOVx1NEUwQVx1ODI3Mlx1RkYxQUNvZGVNaXJyb3IgNiBWaWV3UGx1Z2luXHVGRjBDXHU2MzA5IEFUWCBcdTY4MDdcdTk4OThcdTg4NENcbiAqIFx1NzY4NFx1ODg0Q1x1N0VBNyBkZWNvcmF0aW9uIFx1NEUwQVx1ODI3Mlx1MzAwMlx1NTE2OFx1NjU4N1x1Njg2M1x1NjI2Qlx1NjNDRlx1NEUwMFx1NkIyMVx1NEVFNVx1NkI2M1x1Nzg2RVx1NTkwNFx1NzQwNiBmcm9udG1hdHRlci9cdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcbiAqIFx1NEUwRVx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1NzY4NFx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1RkYxQlx1NjI2Qlx1NjNDRlx1OTAzQlx1OEY5MVx1NEUwRSBtYXJrZG93bi1zY2FuLnRzIFx1NTQwQ1x1NkU5MFx1NEY0Nlx1NEUwRFx1NEY5RFx1OEQ1Nlx1NjU4N1x1NEVGNiBJT1x1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEV4dGVuc2lvbiB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHsgUmFuZ2VTZXRCdWlsZGVyLCBTdGF0ZUVmZmVjdCwgU3RhdGVGaWVsZCB9IGZyb20gXCJAY29kZW1pcnJvci9zdGF0ZVwiO1xuaW1wb3J0IHR5cGUgeyBEZWNvcmF0aW9uU2V0LCBQbHVnaW5WYWx1ZSwgVmlld1VwZGF0ZSB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyBEZWNvcmF0aW9uLCBFZGl0b3JWaWV3LCBWaWV3UGx1Z2luIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuQXR4TGluZXMgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5cbi8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTcyNDhcdTY3MkNcdUZGMUFcdTUxOTlcdTUxNjUvXHU1OTE2XHU5MEU4XHU0RkVFXHU2NTM5XHU1NDBFXHU5MDEyXHU1ODlFXHVGRjBDXHU5QTcxXHU1MkE4XHU4OEM1XHU5OTcwXHU5MUNEXHU1RUZBXHUzMDAyICovXG5leHBvcnQgY29uc3QgcmREYXRhVmVyc2lvbkVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudW1iZXI+KCk7XG5cbi8qKiBcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTg5RTNcdTY3OTBcdTdGMTNcdTVCNThcdTU5MzFcdTY1NDhcdTRGRTFcdTUzRjdcdUZGMUFcdTUyMDdcdTYzNjJcdTdCMTRcdThCQjAvXHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU4OUU2XHU1M0QxXHU5MUNEXHU2NUIwXHU4OUUzXHU2NzkwXHU1RjUzXHU1MjREXHU2NTg3XHU0RUY2XHUzMDAyICovXG5leHBvcnQgY29uc3QgcmRJbnZhbGlkYXRlUGF0aEVmZmVjdCA9IFN0YXRlRWZmZWN0LmRlZmluZTxudWxsPigpO1xuXG5leHBvcnQgdHlwZSBMb29rdXBEZXB0aEZuID0gKHBhdGg6IHN0cmluZywgbm9ybWFsaXplZFRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKSA9PiBEZXB0aCB8IG51bGw7XG5leHBvcnQgdHlwZSBQYXRoRm9yVmlld0ZuID0gKHZpZXc6IEVkaXRvclZpZXcpID0+IHN0cmluZyB8IG51bGw7XG5cbmludGVyZmFjZSBTY2FuQ29uZmlnIHtcblx0bG9va3VwRGVwdGg6IExvb2t1cERlcHRoRm47XG5cdHBhdGhGb3JWaWV3OiBQYXRoRm9yVmlld0ZuO1xufVxuXG5jb25zdCB2ZXJzaW9uRmllbGQgPSBTdGF0ZUZpZWxkLmRlZmluZTxudW1iZXI+KHtcblx0Y3JlYXRlOiAoKSA9PiAwLFxuXHR1cGRhdGUodmFsdWUsIHRyKSB7XG5cdFx0Zm9yIChjb25zdCBlZmZlY3Qgb2YgdHIuZWZmZWN0cykge1xuXHRcdFx0aWYgKGVmZmVjdC5pcyhyZERhdGFWZXJzaW9uRWZmZWN0KSkgcmV0dXJuIGVmZmVjdC52YWx1ZTtcblx0XHR9XG5cdFx0cmV0dXJuIHZhbHVlO1xuXHR9LFxufSk7XG5cbmNvbnN0IGludmFsaWRhdGVGaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkSW52YWxpZGF0ZVBhdGhFZmZlY3QpKSByZXR1cm4gdmFsdWUgKyAxO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuLy8gXHU3Q0JFXHU4QkZCXHU2MzA5XHU2ODA3XHU5ODk4XHU3RUE3XHU1MjJCXHU1M0QxXHU3QzdCXHVGRjA4cmQtaW50ZW5zaXZlIHJkLWhOXHVGRjA5XHVGRjFBXHU3NTI4XHU2MjM3XHU4OEMxXHU1MUIzXHU3Q0JFXHU4QkZCXHU5MDc1XHU1RkFBXHU0RTNCXHU5ODk4XHU1NDA0XHU3RUE3XG4vLyBcdTY4MDdcdTk4OThcdTk4OUNcdTgyNzJcdUZGMDgtLWhOLWFjY2VudC1jb2xvciBcdTVGNjlcdTg2NzlcdTdFQTdcdTgyNzJcdUZGMDlcdUZGMENcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTg4NENcdTg4QzVcdTk5NzBcdTVGQzVcdTk4N0JcdTVFMjZcdTdFQTdcdTUyMkJcdTMwMDJcbmNvbnN0IGludGVuc2l2ZUxpbmVzID0gbmV3IE1hcDxudW1iZXIsIFJldHVyblR5cGU8dHlwZW9mIERlY29yYXRpb24ubGluZT4+KCk7XG5mdW5jdGlvbiBpbnRlbnNpdmVMaW5lRm9yKGxldmVsOiBudW1iZXIpOiBSZXR1cm5UeXBlPHR5cGVvZiBEZWNvcmF0aW9uLmxpbmU+IHtcblx0bGV0IGRlY28gPSBpbnRlbnNpdmVMaW5lcy5nZXQobGV2ZWwpO1xuXHRpZiAoIWRlY28pIHtcblx0XHRkZWNvID0gRGVjb3JhdGlvbi5saW5lKHsgY2xhc3M6IGByZC1pbnRlbnNpdmUgcmQtaCR7bGV2ZWx9YCB9KTtcblx0XHRpbnRlbnNpdmVMaW5lcy5zZXQobGV2ZWwsIGRlY28pO1xuXHR9XG5cdHJldHVybiBkZWNvO1xufVxuY29uc3Qgc2tpbUxpbmUgPSBEZWNvcmF0aW9uLmxpbmUoeyBjbGFzczogXCJyZC1za2ltXCIgfSk7XG5cbi8qKlxuICogXHU3NTI4XHU1MTcxXHU0RUFCXHU3Njg0IHNjYW5BdHhMaW5lcyBcdTYyNkJcdTYzQ0YgQ00gVGV4dCBcdTVFNzZcdTRFQTdcdTUxRkFcdTY4MDdcdTk4OThcdTg4NENcdTg4QzVcdTk5NzBcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU1RkM1XHU5ODdCXHU2MzA5XHU1MTY4XHU2NTg3XHU4QkExXHU2NTcwXHVGRjBDXHU1NkUwXHU2QjY0XHU2MjZCXHU2M0NGXHU4MzAzXHU1NkY0XHU2NjJGXHU2NTc0XHU0RTJBXHU2NTg3XHU2ODYzXHU4MDBDXHU5NzVFXHU1M0VGXHU4OUM2XHU1MzNBXHVGRjFCXG4gKiBcdTY4MDdcdTk4OThcdTg4NENcdTUzRUFcdTY3MDlcdTg4QzVcdTk5NzBcdThGOTNcdTUxRkFcdTc2ODRcdTg4NENcdTY1NzBcdTY2MkZcdTY4MDdcdTk4OThcdTkxQ0ZcdTdFQTdcdUZGMENcdTU5MjdcdTY1ODdcdTY4NjNcdTYyMTBcdTY3MkNcdTUzRUZcdTYzQTVcdTUzRDdcdTMwMDJcbiAqL1xuZnVuY3Rpb24gYnVpbGREZWNvcmF0aW9ucyh2aWV3OiBFZGl0b3JWaWV3LCBjb25maWc6IFNjYW5Db25maWcpOiBEZWNvcmF0aW9uU2V0IHtcblx0Y29uc3QgZG9jID0gdmlldy5zdGF0ZS5kb2M7XG5cdGNvbnN0IHBhdGggPSBjb25maWcucGF0aEZvclZpZXcodmlldyk7XG5cdGNvbnN0IGJ1aWxkZXIgPSBuZXcgUmFuZ2VTZXRCdWlsZGVyPERlY29yYXRpb24+KCk7XG5cdGlmICghcGF0aCkgcmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG5cblx0Y29uc3QgaGVhZGluZ3MgPSBzY2FuQXR4TGluZXMoZG9jLmxpbmVzLCAoaSkgPT4gZG9jLmxpbmUoaSArIDEpLnRleHQpO1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRmb3IgKGNvbnN0IGhlYWRpbmcgb2YgaGVhZGluZ3MpIHtcblx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQoaGVhZGluZy5ub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChoZWFkaW5nLm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGRlcHRoID0gY29uZmlnLmxvb2t1cERlcHRoKHBhdGgsIGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0aWYgKGRlcHRoICE9PSBcImludGVuc2l2ZVwiICYmIGRlcHRoICE9PSBcInNraW1cIikgY29udGludWU7XG5cdFx0Ly8gQ00gXHU4ODRDXHU1M0Y3IDEtYmFzZWRcdUZGMENcdTYyNkJcdTYzQ0ZcdTdEMjJcdTVGMTUgMC1iYXNlZFx1MzAwMlxuXHRcdGNvbnN0IGxpbmUgPSBkb2MubGluZShoZWFkaW5nLmxpbmUgKyAxKTtcblx0XHRidWlsZGVyLmFkZChcblx0XHRcdGxpbmUuZnJvbSxcblx0XHRcdGxpbmUuZnJvbSxcblx0XHRcdGRlcHRoID09PSBcImludGVuc2l2ZVwiID8gaW50ZW5zaXZlTGluZUZvcihoZWFkaW5nLmxldmVsKSA6IHNraW1MaW5lLFxuXHRcdCk7XG5cdH1cblx0cmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkaW5nRGVwdGhFeHRlbnNpb24oY29uZmlnOiBTY2FuQ29uZmlnKTogRXh0ZW5zaW9uIHtcblx0Y29uc3QgcGx1Z2luID0gVmlld1BsdWdpbi5mcm9tQ2xhc3MoXG5cdFx0Y2xhc3MgaW1wbGVtZW50cyBQbHVnaW5WYWx1ZSB7XG5cdFx0XHRkZWNvcmF0aW9uczogRGVjb3JhdGlvblNldDtcblx0XHRcdHByaXZhdGUgYnVpbHRWZXJzaW9uID0gLTE7XG5cdFx0XHRwcml2YXRlIGJ1aWx0SW52YWxpZGF0aW9uID0gLTE7XG5cblx0XHRcdGNvbnN0cnVjdG9yKHZpZXc6IEVkaXRvclZpZXcpIHtcblx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh2aWV3KTtcblx0XHRcdH1cblxuXHRcdFx0dXBkYXRlKHVwZGF0ZTogVmlld1VwZGF0ZSk6IHZvaWQge1xuXHRcdFx0XHRjb25zdCB2ZXJzaW9uID0gdXBkYXRlLnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdGNvbnN0IGludmFsaWRhdGlvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZChpbnZhbGlkYXRlRmllbGQpO1xuXHRcdFx0XHRpZiAoXG5cdFx0XHRcdFx0dXBkYXRlLmRvY0NoYW5nZWQgfHxcblx0XHRcdFx0XHR2ZXJzaW9uICE9PSB0aGlzLmJ1aWx0VmVyc2lvbiB8fFxuXHRcdFx0XHRcdGludmFsaWRhdGlvbiAhPT0gdGhpcy5idWlsdEludmFsaWRhdGlvblxuXHRcdFx0XHQpIHtcblx0XHRcdFx0XHR0aGlzLmRlY29yYXRpb25zID0gdGhpcy5yZWJ1aWxkKHVwZGF0ZS52aWV3KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXG5cdFx0XHRwcml2YXRlIHJlYnVpbGQodmlldzogRWRpdG9yVmlldyk6IERlY29yYXRpb25TZXQge1xuXHRcdFx0XHR0aGlzLmJ1aWx0VmVyc2lvbiA9IHZpZXcuc3RhdGUuZmllbGQodmVyc2lvbkZpZWxkKTtcblx0XHRcdFx0dGhpcy5idWlsdEludmFsaWRhdGlvbiA9IHZpZXcuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0cmV0dXJuIGJ1aWxkRGVjb3JhdGlvbnModmlldywgY29uZmlnKTtcblx0XHRcdH1cblx0XHR9LFxuXHRcdHsgZGVjb3JhdGlvbnM6ICh2KSA9PiB2LmRlY29yYXRpb25zIH0sXG5cdCk7XG5cdHJldHVybiBbdmVyc2lvbkZpZWxkLCBpbnZhbGlkYXRlRmllbGQsIHBsdWdpbl07XG59XG4iLCAiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1N0VBRlx1OTAzQlx1OEY5MVx1NjgzOFx1NUZDM1x1RkYxQVx1NjU3MFx1NjM2RVx1NkEyMVx1NTc4Qlx1MzAwMVx1ODlDNFx1ODMwM1x1NTMxNlx1MzAwMVx1OTUyRVx1ODlFM1x1Njc5MFx1MzAwMVx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHUzMDAxXG4gKiBcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDJcdTRFMERcdTRGOURcdThENTYgT2JzaWRpYW4gLyBET01cdUZGMENcdTUzRUZcdTUzNTVcdTZENEJcdTMwMDJcbiAqL1xuXG5leHBvcnQgdHlwZSBEZXB0aCA9IFwiaW50ZW5zaXZlXCIgfCBcInNraW1cIjtcblxuLyoqXG4gKiBcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIChcdTY4MDdcdTk4OThcdTk1MkUgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMDJcdTY4MDdcdTk4OThcdTk1MkVcdTRFM0FcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdUZGMENcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTVFMjYgYCNOYCBcdTU0MEVcdTdGMDBcdTMwMDJcbiAqIFx1NTAzQ1x1N0M3Qlx1NTc4Qlx1NjYyRiB1bmtub3duIFx1ODAwQ1x1NEUwRFx1NjYyRiBEZXB0aFx1RkYxQVx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1NTcyOFx1NTE4NVx1NUI1OFx1NEUwRVx1NTE5OVx1NTZERVx1NEUyRFx1RkYwQ1xuICogXHU0RTBEXHU4OEFCXHU5NzU5XHU5RUQ4XHU0RTIyXHU1RjAzXHVGRjA4XHU0RTIyXHU1OTMxXHU3QjQ5XHU0RThFXHU2M0QyXHU0RUY2XHU2NkZGXHU3NTI4XHU2MjM3XHU1MjIwXHU2NTcwXHU2MzZFXHVGRjA5XHVGRjFCXHU4QkZCXHU1M0Q2L1x1NkUzMlx1NjdEM1x1OEZCOVx1NzU0Q1x1NzUyOCBhc0RlcHRoIFx1NjgyMVx1OUE4Q1x1MzAwMlxuICovXG5leHBvcnQgdHlwZSBEZXB0aERhdGEgPSBSZWNvcmQ8c3RyaW5nLCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj47XG5cbmV4cG9ydCBjb25zdCBERVBUSF9DWUNMRTogKERlcHRoIHwgbnVsbClbXSA9IFtudWxsLCBcImludGVuc2l2ZVwiLCBcInNraW1cIl07XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTZcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdUZGMUFcdTUzOEJcdTdGMjlcdTYyNDBcdTY3MDlcdThGREVcdTdFRURcdTdBN0FcdTc2N0RcdTRFM0FcdTUzNTVcdTRFMkFcdTdBN0FcdTY4M0NcdTVFNzZcdTUzQkJcdTk5OTZcdTVDM0VcdTdBN0FcdTc2N0RcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVXaGl0ZXNwYWNlKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBzLnJlcGxhY2UoL1xccysvZywgXCIgXCIpLnRyaW0oKTtcbn1cblxuLyoqXG4gKiBIVE1MIFx1NUI5RVx1NEY1M1x1ODlFM1x1NzgwMVx1RkYxQVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiB0ZXh0Q29udGVudCBcdTkxQ0MgYCZhbXA7YCBcdTY2MkYgYCZgXHVGRjBDXG4gKiBcdTgwMENcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvbWV0YWRhdGFDYWNoZSBcdTY2MkZcdTZFOTBcdTY1ODdcdTY3MkNcdTIwMTRcdTIwMTRcdTk1MkVcdTdBN0FcdTk1RjRcdTVGQzVcdTk4N0JcdTdFREZcdTRFMDBcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1N0IxNFx1OEJCMFx1NjgwN1x1OTg5OFx1OTFDQ1x1NUI5RVx1OTY0NVx1NTFGQVx1NzNCMFx1NzY4NFx1NUUzOFx1ODlDMVx1NTQ3RFx1NTQwRFx1NUI5RVx1NEY1M1x1NEUwRVx1NjU3MFx1NTAzQ1x1NUI5RVx1NEY1M1x1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gZGVjb2RlSHRtbEVudGl0aWVzKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdC8vICZhbXA7IFx1NUZDNVx1OTg3Qlx1NjcwMFx1NTQwRVx1ODlFM1x1NzgwMVx1RkYxQVx1NTQyNlx1NTIxOSBgJmFtcDtsdDtgXHVGRjA4XHU2RTkwXHU2NTg3XHU2NzJDXHU5MUNDXHU4ODY4XHU3OTNBXHU1QjU3XHU5NzYyIFwiJmx0O1wiXHVGRjA5XG5cdC8vIFx1NEYxQVx1ODhBQlx1OEZERVx1NzNBRlx1ODlFM1x1NzgwMVx1NjIxMCBcIjxcIlx1MjAxNFx1MjAxNFx1NTM1NVx1OTA0RFx1OEJFRFx1NEU0OVx1NEUwQlx1NUI4M1x1NUU5NFx1OEJFNVx1NTA1Q1x1NTcyOCBcIiZsdDtcIlx1MzAwMlxuXHRyZXR1cm4gc1xuXHRcdC5yZXBsYWNlKC8mbHQ7L2csIFwiPFwiKVxuXHRcdC5yZXBsYWNlKC8mZ3Q7L2csIFwiPlwiKVxuXHRcdC5yZXBsYWNlKC8mcXVvdDsvZywgJ1wiJylcblx0XHQucmVwbGFjZSgvJiMzOTt8JmFwb3M7L2csIFwiJ1wiKVxuXHRcdC5yZXBsYWNlKC8mIyhcXGQrKTsvZywgKF8sIG4pID0+IHtcblx0XHRcdGNvbnN0IGNvZGUgPSBwYXJzZUludChuLCAxMCk7XG5cdFx0XHRyZXR1cm4gY29kZSA+PSAwICYmIGNvZGUgPD0gMHgxMGZmZmYgPyBTdHJpbmcuZnJvbUNvZGVQb2ludChjb2RlKSA6IF87XG5cdFx0fSlcblx0XHQucmVwbGFjZSgvJm5ic3A7L2csIFwiIFwiKVxuXHRcdC5yZXBsYWNlKC8mYW1wOy9nLCBcIiZcIik7XG59XG5cbi8qKlxuICogXHU1MjY1XHU3OUJCXHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NjgwN1x1OEJCMFx1RkYwQ1x1OTAzQ1x1OEZEMVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBET00gXHU3Njg0IHRleHRDb250ZW50XHUyMDE0XHUyMDE0XG4gKiBcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEYvXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU1MzlGXHU1OUNCXHU2RTkwXHU3ODAxXHU2NTg3XHU2NzJDXHVGRjBDXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU2MkZGXHU1MjMwXHU3Njg0XHU2NjJGXHU2RTMyXHU2N0QzXHU1NDBFXHU2NTg3XHU2NzJDXHVGRjBDXG4gKiBcdTRFMjRcdThGQjlcdTVGQzVcdTk4N0JcdTY1MzZcdTY1NUJcdTUyMzBcdTU0MENcdTRFMDBcdTRFMkFcdTk1MkVcdUZGMENcdTU0MjZcdTUyMTkgYCMjICoqQSoqYCBcdThGRDlcdTdDN0JcdTY4MDdcdTk4OThcdThERThcdTZBMjFcdTVGMEZcdTUzMzlcdTkxNERcdTRFMERcdTRFMEFcdTMwMDJcbiAqIFx1NTNFQVx1ODk4Nlx1NzZENlx1NUUzOFx1ODlDMVx1NUYzQVx1OEMwMy9cdTk0RkVcdTYzQTUvXHU0RUUzXHU3ODAxL1x1OUFEOFx1NEVBRS9cdTUyMjBcdTk2NjRcdTdFQkZcdUZGMUJIVE1MIFx1NjgwN1x1N0I3RVx1N0I0OVx1Njc4MVx1N0FFRlx1OEY5M1x1NTE2NVx1NjMwOVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBJbmxpbmVNYXJrZG93bihzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRsZXQgb3V0ID0gcztcblx0Zm9yIChsZXQgcGFzcyA9IDA7IHBhc3MgPCA0OyBwYXNzKyspIHtcblx0XHRjb25zdCBwcmV2ID0gb3V0O1xuXHRcdG91dCA9IG91dFxuXHRcdFx0Ly8gXHU1NkZFXHU3MjQ3XHU0RTBFXHU5NEZFXHU2M0E1XHVGRjFBIVthbHRdKHVybCkgXHUyMTkyIGFsdFx1RkYxQlt0ZXh0XSh1cmwpIFx1MjE5MiB0ZXh0XG5cdFx0XHQucmVwbGFjZSgvIVxcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTVGMTVcdTc1MjhcdTVGMEZcdTk0RkVcdTYzQTVcdUZGMUFbdGV4dF1bcmVmXSBcdTIxOTIgdGV4dFxuXHRcdFx0LnJlcGxhY2UoL1xcWyhbXlxcXV0qKVxcXVxcW1teXFxdXSpcXF0vZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU4ODRDXHU1MTg1XHU0RUUzXHU3ODAxXHVGRjA4XHU0RUZCXHU2MTBGXHU5NTdGXHU1RUE2XHU1M0NEXHU1RjE1XHU1M0Y3XHU0RTMyXHVGRjA5XG5cdFx0XHQucmVwbGFjZSgvYCsoW15gXSo/KWArL2csIFwiJDFcIilcblx0XHRcdC8vIFx1NUYzQVx1OEMwM1x1RkYxQVx1NjcwMFx1NTE4NVx1NUM0Mlx1NTE0OFx1NTI2NVx1RkYwQ1x1NUZBQVx1NzNBRlx1NTkwNFx1NzQwNlx1NUQ0Q1x1NTk1N1xuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKlxcKihbXipdKylcXCpcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKlxcKihbXipdKylcXCpcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcKihbXipdKylcXCovZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fXyhbXl9dKylfX18vZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL19fKFteX10rKV9fL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC8oPzwhW1xcd10pXyhbXl9dKylfKD8hW1xcd10pL2csIFwiJDFcIilcblx0XHRcdC8vIFx1OUFEOFx1NEVBRVx1NEUwRVx1NTIyMFx1OTY2NFx1N0VCRlxuXHRcdFx0LnJlcGxhY2UoLz09KFtePV0rKT09L2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9+fihbXn5dKyl+fi9nLCBcIiQxXCIpO1xuXHRcdGlmIChvdXQgPT09IHByZXYpIGJyZWFrO1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTYgKyBcdTUyNjVcdTg4NENcdTUxODVcdTY4MDdcdThCQjAgKyBcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDFcdTc2ODRcdTVCOENcdTY1NzRcdTk1MkVcdTdCQTFcdTdFQkZcdUZGMUFcdTYyNDBcdTY3MDlcdTUzMzlcdTkxNEQvXHU1MTk5XHU1MTY1XHU4REVGXHU1Rjg0XHU1MTcxXHU3NTI4XHU4RkQ5XHU0RTAwXHU0RTJBXHU1MUZEXHU2NTcwXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gbm9ybWFsaXplSGVhZGluZ0tleShzOiBzdHJpbmcpOiBzdHJpbmcge1xuXHRyZXR1cm4gbm9ybWFsaXplV2hpdGVzcGFjZShkZWNvZGVIdG1sRW50aXRpZXMoc3RyaXBJbmxpbmVNYXJrZG93bihzKSkpO1xufVxuXG4vKiogIG51bGwtXHU1MzlGXHU1NzhCXHU1QkY5XHU4QzYxXHVGRjFBXHU2RTA1XHU1MzU1XHU5NTJFXHU1M0VGXHU0RUU1XHU2NjJGXHU0RUZCXHU2MTBGXHU3NTI4XHU2MjM3XHU2NTg3XHU2NzJDXHVGRjA4XHU1NDJCIF9fcHJvdG9fX1x1RkYwOVx1RkYwQ1x1NjY2RVx1OTAxQVx1NUJGOVx1OEM2MVx1NUI1N1x1OTc2Mlx1OTFDRlx1NEYxQVx1ODhBQlx1NTQxRVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVtcHR5UmVjb3JkPFY+KCk6IFJlY29yZDxzdHJpbmcsIFY+IHtcblx0cmV0dXJuIE9iamVjdC5jcmVhdGUobnVsbCkgYXMgUmVjb3JkPHN0cmluZywgVj47XG59XG5cbi8qKiBcdTZERjFcdTYyRjdcdThEMUQgRGVwdGhEYXRhIFx1NEUzQSBudWxsLVx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsb25lRGVwdGhEYXRhKGRhdGE6IERlcHRoRGF0YSk6IERlcHRoRGF0YSB7XG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGNvbnN0IGNvcHkgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSBjb3B5W2tleV0gPSBkZXB0aDtcblx0XHRvdXRbcGF0aF0gPSBjb3B5O1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IE9DQ19TVUZGSVggPSAvXiguKj8pKD86IyhcXGQrKSkkLztcblxuLyoqXG4gKiBcdTYyOEFcdTZFMDVcdTUzNTVcdTk1MkVcdTg5RTNcdTY3OTBcdTRFM0EgeyB0ZXh0LCBvY2N1cnJlbmNlIH1cdTMwMDJcbiAqIGtub3duTm9ybXNcdUZGMUFcdThCRTVcdTY1ODdcdTRFRjZcdTYyNDBcdTY3MDlcdTY4MDdcdTk4OThcdUZGMDhcdTg5QzRcdTgzMDNcdTUzMTZcdTU0MEVcdUZGMDlcdTc2ODRcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdTMwMDJcbiAqIFx1ODlDNFx1NTIxOVx1RkYxQVxuICogIDEuIFx1OTUyRVx1NjU3NFx1NEY1M1x1ODBGRFx1NzZGNFx1NjNBNVx1NTMzOVx1OTE0RFx1NjdEMFx1NEUyQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NjVGNlx1RkYwQ1x1NjMwOVx1NUI1N1x1OTc2Mlx1OTUyRVx1NTkwNFx1NzQwNlx1RkYwOG9jY3VycmVuY2UgMVx1RkYwOVx1MjAxNFx1MjAxNFxuICogICAgIFx1N0IxNFx1OEJCMFx1OTFDQ1x1NzcxRlx1NzY4NFx1NUI1OFx1NTcyOFx1MzAwQ3h4IzJcdTMwMERcdThGRDlcdTY4MzdcdTc2ODRcdTY4MDdcdTk4OThcdTY1RjZcdTRGMThcdTUxNDhcdTVCNTdcdTk3NjJcdTUzMzlcdTkxNERcdUZGMUJcbiAqICAyLiBcdTU0MjZcdTUyMTlcdTgyRTVcdTk1MkVcdTRFRTUgYCM8XHU2NTcwXHU1QjU3PmAgXHU3RUQzXHU1QzNFXHVGRjBDXHU1MjY1XHU2Mzg5XHU1NDBFXHU3RjAwXHVGRjBDXHU2NTcwXHU1QjU3XHU1MzczXHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjFCXG4gKiAgMy4gXHU1NDI2XHU1MjE5XHU2MzA5XHU4OEY4XHU2NTg3XHU2NzJDXHU1OTA0XHU3NDA2XHVGRjBDb2NjdXJyZW5jZSAxXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlRW50cnlLZXkoXG5cdGtleTogc3RyaW5nLFxuXHRrbm93bk5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogeyB0ZXh0OiBzdHJpbmc7IG9jY3VycmVuY2U6IG51bWJlciB9IHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uoa2V5KTtcblx0Y29uc3QgbSA9IE9DQ19TVUZGSVguZXhlYyhub3JtKTtcblx0aWYgKG0pIHtcblx0XHRjb25zdCBiYXNlID0gbm9ybWFsaXplV2hpdGVzcGFjZShtWzFdKTtcblx0XHRjb25zdCBuID0gcGFyc2VJbnQobVsyXSwgMTApO1xuXHRcdC8vIFx1NkQ4OFx1NkI2N1x1ODlDNFx1NTIxOVx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdTk3NTlcdTlFRDhcdTk1MTlcdTdFRDFcdTRFMERcdTUzRUZcdTYzQTVcdTUzRDdcdUZGMDlcdUZGMUFcblx0XHQvLyBcdTU0MEVcdTdGMDBcdTU3RkFcdTY1NzBcdTU3MjhcdTY1ODdcdTRFRjZcdTRFMkRcdTVCNThcdTU3MjhcdTY1RjZcdUZGMENgeCNOYCBcdTZDMzhcdThGRENcdTYzMDlcdTMwMEN4IFx1NzY4NFx1N0IyQyBOIFx1NkIyMVx1NTFGQVx1NzNCMFx1MzAwRFx1ODlFM1x1Njc5MFx1MjAxNFx1MjAxNFxuXHRcdC8vIFx1NTM3M1x1NEY3Rlx1NjU4N1x1NEVGNlx1OTFDQ1x1NjA3MFx1NTk3RFx1NjcwOVx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NTNFQiB4I05cdTMwMDJcdThGRDlcdTRGRERcdThCQzFcdThGQzFcdTc5RkIvXHU1NDdEXHU0RUU0XHU1MTk5XHU1MTY1XHU3Njg0XHU5NTJFXG5cdFx0Ly8gXHU2QzM4XHU0RTBEXHU3RUQxXHU5NTE5XHU1QkY5XHU4QzYxXHVGRjFCXHU0RUUzXHU0RUY3XHU2NjJGXHUzMDBDXHU1QjU3XHU5NzYyIHgjTiBcdTY4MDdcdTk4OThcdTRFMEVcdTkxQ0RcdTU5MEQgeCBcdTUxNzFcdTVCNThcdTMwMERcdTY1RjZcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcblx0XHQvLyBcdTY1RTBcdTZDRDVcdTc1MjhcdTk1MkVcdTg4NjhcdTc5M0FcdUZGMDhcdThGQzFcdTc5RkJcdTVDNDJcdTY4QzBcdTZENEJcdTVFNzZcdThCNjZcdTU0NEFcdUZGMENcdTc1MjhcdTYyMzdcdTk3MDBcdTY1MzlcdTY4MDdcdTk4OThcdTkwN0ZcdTVGMDBcdUZGMDlcdTMwMDJcblx0XHRpZiAoYmFzZS5sZW5ndGggPiAwICYmIG4gPj0gMiAmJiBrbm93bk5vcm1zLmhhcyhiYXNlKSkge1xuXHRcdFx0cmV0dXJuIHsgdGV4dDogYmFzZSwgb2NjdXJyZW5jZTogbiB9O1xuXHRcdH1cblx0fVxuXHRpZiAoa25vd25Ob3Jtcy5oYXMobm9ybSkpIHtcblx0XHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG5cdH1cblx0cmV0dXJuIHsgdGV4dDogbm9ybSwgb2NjdXJyZW5jZTogMSB9O1xufVxuXG4vKiogXHU3NTFGXHU2MjEwXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjFBXHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHU0RTBEXHU1RTI2XHU1NDBFXHU3RjAwXHVGRjBDXHU3QjJDIE4gXHU2QjIxXHVGRjA4Tlx1MjI2NTJcdUZGMDlcdTVFMjYgYCNOYFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVudHJ5S2V5Rm9yKHRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogc3RyaW5nIHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCk7XG5cdHJldHVybiBvY2N1cnJlbmNlID49IDIgPyBgJHtub3JtfSMke29jY3VycmVuY2V9YCA6IG5vcm07XG59XG5cbi8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTU0MDhcdTZDRDVcdTY1RjZcdThGRDRcdTU2REVcdTVCODNcdUZGMENcdTU0MjZcdTUyMTkgbnVsbFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFzRGVwdGgodjogdW5rbm93bik6IERlcHRoIHwgbnVsbCB7XG5cdHJldHVybiB2ID09PSBcImludGVuc2l2ZVwiIHx8IHYgPT09IFwic2tpbVwiID8gdiA6IG51bGw7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUGFyc2VkRGVwdGhGaWxlIHtcblx0LyoqIFx1ODlFM1x1Njc5MFx1NTFGQVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYxQlx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NjMwOSBpbnRlbnNpdmUgXHU1MzYwXHU0RjREXHU0RkREXHU3NTU5XHVGRjA4XHU5NTJFXHU0RTBEXHU0RTIyXHVGRjA5XHVGRjBDXHU2RTMyXHU2N0QzXHU1QzQyXHU1RkZEXHU3NTY1XHUzMDAyICovXG5cdGRhdGE6IERlcHRoRGF0YTtcblx0LyoqIEpTT04gXHU4QkVEXHU2Q0Q1XHU5NTE5XHU4QkVGXHU2MjE2XHU2ODM5XHU3RUQzXHU2Nzg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjFCbnVsbCBcdTg4NjhcdTc5M0FcdTg5RTNcdTY3OTBcdTYyMTBcdTUyOUZcdTMwMDIgKi9cblx0ZXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdTZFMDVcdTUzNTVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NzUyOFx1NEU4RVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1NUJCRFx1NUJCOVx1ODlFM1x1Njc5MCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUFcdTRFRkJcdTRGNTVcdTVGMDJcdTVFMzhcdTkwRkRcdTg0M0RcdTUxNjUgZXJyb3JcdUZGMENcdTdFRERcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBwYXJzZURlcHRoRmlsZShyYXc6IHN0cmluZyk6IFBhcnNlZERlcHRoRmlsZSB7XG5cdGxldCBwYXJzZWQ6IHVua25vd247XG5cdHRyeSB7XG5cdFx0cGFyc2VkID0gSlNPTi5wYXJzZShyYXcpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBgSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdUZGMUEkeyhlIGFzIEVycm9yKS5tZXNzYWdlfWAsIGludmFsaWREZXB0aEtleXM6IFtdIH07XG5cdH1cblx0aWYgKHR5cGVvZiBwYXJzZWQgIT09IFwib2JqZWN0XCIgfHwgcGFyc2VkID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkocGFyc2VkKSkge1xuXHRcdHJldHVybiB7IGRhdGE6IHt9LCBlcnJvcjogXCJcdTY4MzlcdTgyODJcdTcwQjlcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIFx1NjgwN1x1OTg5OFx1NkUwNVx1NTM1NVwiLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSB9O1xuXHR9XG5cdGNvbnN0IGRhdGE6IERlcHRoRGF0YSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIERlcHRoPj4oKTtcblx0Y29uc3QgaW52YWxpZERlcHRoS2V5czogc3RyaW5nW10gPSBbXTtcblx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXMocGFyc2VkIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuXHRcdGlmICh0eXBlb2YgZW50cmllcyAhPT0gXCJvYmplY3RcIiB8fCBlbnRyaWVzID09PSBudWxsIHx8IEFycmF5LmlzQXJyYXkoZW50cmllcykpIHtcblx0XHRcdHJldHVybiB7XG5cdFx0XHRcdGRhdGE6IHt9LFxuXHRcdFx0XHRlcnJvcjogYFx1MzAwQyR7cGF0aH1cdTMwMERcdTc2ODRcdTUwM0NcdTVGQzVcdTk4N0JcdTY2MkZcdTVCRjlcdThDNjFcdUZGMUFcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZS9za2ltYCxcblx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHR9O1xuXHRcdH1cblx0XHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQVx1OTUyRVx1NTNFRlx1NEVFNVx1NjYyRlx1NEVGQlx1NjEwRlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwOFx1NTQyQiBfX3Byb3RvX19cdUZGMDlcdUZGMENcblx0XHQvLyBcdTY2NkVcdTkwMUFcdTVCRjlcdThDNjFcdTVCNTdcdTk3NjJcdTkxQ0ZcdThENEJcdTUwM0NcdTRGMUFcdTg4QUJcdTUzOUZcdTU3OEJcdTk0RkVcdTU0MUVcdTYzODlcdTMwMDJcblx0XHRjb25zdCBjbGVhbkVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGNvbnN0IHNlZW5Ob3JtcyA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdFx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdGNvbnN0IGRlcHRoID0gKGVudHJpZXMgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pW2tleV07XG5cdFx0XHQvLyBcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdUZGMUFcdTZFMzJcdTY3RDNcdTVDNDJcdTVGRkRcdTc1NjVcdTVCODNcdUZGMDhhc0RlcHRoIFx1NEUzQSBudWxsXHVGRjA5XHVGRjBDXG5cdFx0XHQvLyBcdTRGNDZcdTk1MkVcdTRFMEVcdTUzOUZcdTUwM0NcdTRFMERcdTRFMjJcdUZGMENcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTYyRkNcdTUxOTlcdTU0MEVcdTUyMTJcdTUyMDZcdTgxRUFcdTUyQThcdTYwNjJcdTU5MERcdTMwMDJcblx0XHRcdGNsZWFuRW50cmllc1trZXldID0gZGVwdGg7XG5cdFx0XHRpZiAoIWFzRGVwdGgoZGVwdGgpKSBpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9YCk7XG5cdFx0XHQvLyBcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdTY4QzBcdTZENEJcdUZGMUFhIFx1NEUwRSBhXHUyNDIzXHUyNDIzIFx1OTUyRVx1NUU4Rlx1NEUwRFx1NTQwQ1x1NEY0Nlx1NjdFNVx1NTQwQ1x1NEUwMFx1NEUyQVx1NjgwN1x1OTg5OFx1RkYwQ1xuXHRcdFx0Ly8gXHU3NTFGXHU2NTQ4XHU3Njg0XHU2NjJGXHU1NDBFXHU4MDA1XHU0RTE0XHU2MzkyXHU1RThGXHU1RThGXHU1MjE3XHU1MzE2XHU0RjFBXHU2M0E5XHU3NkQ2XHU3MEVEXHU2NkY0XHU2NUIwXHUyMDE0XHUyMDE0XHU1RkM1XHU5ODdCXHU2M0QwXHU3OTNBXHU0RkVFXHU1OTBEXHUzMDAyXG5cdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZShrZXkpO1xuXHRcdFx0Y29uc3QgcHJpb3IgPSBzZWVuTm9ybXMuZ2V0KG5vcm0pO1xuXHRcdFx0aWYgKHByaW9yICE9PSB1bmRlZmluZWQgJiYgcHJpb3IgIT09IGtleSkge1xuXHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzLnB1c2goYCR7cGF0aH0gOjogJHtrZXl9XHVGRjA4XHU0RTBFXHUzMDBDJHtwcmlvcn1cdTMwMERcdTg5QzRcdTgzMDNcdTUzMTZcdTUxQjJcdTdBODFcdUZGMENcdTU0MEVcdTgwMDVcdTc1MUZcdTY1NDhcdUZGMDlgKTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdHNlZW5Ob3Jtcy5zZXQobm9ybSwga2V5KTtcblx0XHRcdH1cblx0XHR9XG5cdFx0ZGF0YVtwYXRoXSA9IGNsZWFuRW50cmllcztcblx0fVxuXHRyZXR1cm4geyBkYXRhLCBlcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5cyB9O1xufVxuXG4vKiogXHU1RThGXHU1MjE3XHU1MzE2XHU0RTNBXHU3QTMzXHU1QjlBXHU2ODNDXHU1RjBGXHVGRjFBXHU5NTJFXHU2MzkyXHU1RThGXHUzMDAxXHU0RTI0XHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHUzMDAxXHU2NzJCXHU1QzNFXHU2MzYyXHU4ODRDXHVGRjBDXHU1MUNGXHU1QzExXHU1NDBDXHU2QjY1XHU1MUIyXHU3QTgxXHU1NjZBXHU5N0YzXHUzMDAyICovXG4vKiogXHU1QjU3XHU3QjI2XHU0RTMyXHU1QjU3XHU1MTc4XHU1RThGXHU2QkQ0XHU4RjgzXHU1NjY4XHVGRjFBXHU1RThGXHU1MjE3XHU1MzE2XHU2MzkyXHU1RThGXHU1M0VBXHU1OTA0XHU3NDA2XHU1QjU3XHU3QjI2XHU0RTMyXHU5NTJFXHVGRjBDXHU1QjU3XHU1MTc4XHU1RThGXHU1MzczXHU5ODg0XHU2NzFGXHU5ODdBXHU1RThGXHUzMDAyICovXG5mdW5jdGlvbiBjb21wYXJlU3RyaW5ncyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG5cdGlmIChhIDwgYikgcmV0dXJuIC0xO1xuXHRpZiAoYSA+IGIpIHJldHVybiAxO1xuXHRyZXR1cm4gMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNlcmlhbGl6ZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBzdHJpbmcge1xuXHQvLyBudWxsIFx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1RkYxQV9fcHJvdG9fXyBcdTRGNUNcdTRFM0FcdThERUZcdTVGODRcdTk1MkUvXHU2ODA3XHU5ODk4XHU5NTJFXHU2NUY2XHU2NjZFXHU5MDFBXHU1QkY5XHU4QzYxXHU0RjFBXHU1NDFFXHU5NTJFXHUzMDAyXG5cdGNvbnN0IHNvcnRlZDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdGZvciAoY29uc3QgcGF0aCBvZiBPYmplY3Qua2V5cyhkYXRhKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdGNvbnN0IGVudHJpZXMgPSBkYXRhW3BhdGhdO1xuXHRcdGNvbnN0IHNvcnRlZEVudHJpZXMgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoY29tcGFyZVN0cmluZ3MpKSB7XG5cdFx0XHRzb3J0ZWRFbnRyaWVzW2tleV0gPSBlbnRyaWVzW2tleV07XG5cdFx0fVxuXHRcdHNvcnRlZFtwYXRoXSA9IHNvcnRlZEVudHJpZXM7XG5cdH1cblx0cmV0dXJuIEpTT04uc3RyaW5naWZ5KHNvcnRlZCwgbnVsbCwgMikgKyBcIlxcblwiO1xufVxuXG4vKipcbiAqIFx1NTcyOCBiYXNlIFx1NEUwQVx1NTM5Rlx1NTczMFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQVxuICogIC0gZGVwdGggXHU0RTNBIG51bGwgXHU2NUY2XHU1MjIwXHU5NjY0XHU4QkU1XHU5NTJFXHVGRjBDXHU3QTdBXHU2NTg3XHU0RUY2XHU3Njg0XHU2NzYxXHU3NkVFXHU4ODY4XHU0RTAwXHU1RTc2XHU1MjIwXHU5NjY0XHVGRjFCXG4gKiAgLSBkZXB0aCBcdTk3NUVcdTdBN0FcdTY1RjZcdTUxOTlcdTUxNjVcdUZGMDhcdTg5ODZcdTc2RDZcdTY1RTdcdTUwM0NcdUZGMDlcdTMwMDJcbiAqIFx1NTkxNlx1OTBFOFx1RkYwOE11c2UvXHU1NDBDXHU2QjY1XHVGRjA5XHU1MTk5XHU1MTY1XHU3Njg0XHUzMDAxXHU0RTBEXHU1NzI4IGVkaXRzIFx1OTFDQ1x1NzY4NFx1Njc2MVx1NzZFRVx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gYXBwbHlFZGl0cyhcblx0YmFzZTogRGVwdGhEYXRhLFxuXHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG4pOiB2b2lkIHtcblx0Ly8gXHU0RTI0XHU5NjM2XHU2QkI1XHU1RTk0XHU3NTI4XHVGRjFBXHU1MTQ4XHU1MTY4XHU5MEU4XHU1MjIwXHU5NjY0XHUzMDAxXHU1MThEXHU1MTY4XHU5MEU4XHU1MTk5XHU1MTY1XHUzMDAyXG5cdC8vIFx1NEVBNFx1NjZGRlx1NjI2N1x1ODg0Q1x1NEYxQVx1NTcyOFx1OTFDRFx1NjYyMFx1NUMwNFx1OTRGRVx1RkYwOHgjMlx1MjE5MngjM1x1MzAwMXgjM1x1MjE5MngjNFx1RkYwOVx1OTFDQ1x1NjI4QVx1NTIxQVx1NTE5OVx1NTE2NVx1NzY4NFx1NTAzQ1x1NTNDOFx1NTIyMFx1NjM4OVx1MzAwMlxuXHRmb3IgKGNvbnN0IGVkaXQgb2YgZWRpdHMpIHtcblx0XHRpZiAoZWRpdC5kZXB0aCAhPT0gbnVsbCkgY29udGludWU7XG5cdFx0Y29uc3QgZW50cmllcyA9IGJhc2VbZWRpdC5wYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIGNvbnRpbnVlO1xuXHRcdGRlbGV0ZSBlbnRyaWVzW2VkaXQua2V5XTtcblx0XHRpZiAoT2JqZWN0LmtleXMoZW50cmllcykubGVuZ3RoID09PSAwKSBkZWxldGUgYmFzZVtlZGl0LnBhdGhdO1xuXHR9XG5cdGZvciAoY29uc3QgZWRpdCBvZiBlZGl0cykge1xuXHRcdGlmIChlZGl0LmRlcHRoID09PSBudWxsKSBjb250aW51ZTtcblx0XHRpZiAoIWJhc2VbZWRpdC5wYXRoXSkgYmFzZVtlZGl0LnBhdGhdID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRiYXNlW2VkaXQucGF0aF1bZWRpdC5rZXldID0gZWRpdC5kZXB0aDtcblx0fVxufVxuXG4vKipcbiAqIFx1OERFRlx1NUY4NFx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYwOFx1NjU4N1x1NEVGNlx1NjIxNlx1NjU4N1x1NEVGNlx1NTkzOVx1RkYwOVx1RkYxQVx1OEZENFx1NTZERVx1OTFDRFx1NjYyMFx1NUMwNFx1NTQwRVx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1MzAwMlxuICogIC0gXHU3Q0JFXHU3ODZFXHU1NDdEXHU0RTJEIG9sZFBhdGggXHU3Njg0XHU5NTJFXHU2NTM5XHU0RTNBIG5ld1BhdGhcdUZGMUJcbiAqICAtIG9sZFBhdGggXHU2NjJGXHU2NTg3XHU0RUY2XHU1OTM5XHU2NUY2XHVGRjA4XHU5NTJFXHU0RUU1IGBvbGRQYXRoL2AgXHU1RjAwXHU1OTM0XHVGRjA5XHVGRjBDXHU2NTc0XHU2OEY1XHU1QjUwXHU2ODExXHU1RTczXHU3OUZCXHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjYqKlx1NTQwOFx1NUU3Nlx1ODAwQ1x1NEUwRFx1NjYyRlx1ODk4Nlx1NzZENioqXHVGRjFBXHU0RTBEXHU1MkE4XHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBFXHU3OUZCXHU1MTY1XHU3Njg0XHU2NzYxXHU3NkVFXHU5MEZEXHU0RkREXHU3NTU5XHVGRjBDXG4gKiBcdTU0MENcdTRFMDBcdTY4MDdcdTk4OThcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjZcdTc5RkJcdTUxNjVcdTc2ODRcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdUZGMDlcdTRGMThcdTUxNDhcdTMwMDJcdTRFMjRcdTkwNERcdTYyNkJcdTYzQ0ZcdTRGRERcdThCQzFcdTRFMEVcdThGOTNcdTUxNjVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbWFwUGF0aChkYXRhOiBEZXB0aERhdGEsIG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogRGVwdGhEYXRhIHtcblx0Y29uc3QgcHJlZml4ID0gYCR7b2xkUGF0aH0vYDtcblx0Y29uc3QgaXNNb3ZlZCA9IChwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IHBhdGggPT09IG9sZFBhdGggfHwgcGF0aC5zdGFydHNXaXRoKHByZWZpeCk7XG5cdGlmICghT2JqZWN0LmtleXMoZGF0YSkuc29tZShpc01vdmVkKSkgcmV0dXJuIGRhdGE7XG5cblx0Y29uc3QgbW92ZWRUYXJnZXRzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBwYXRoIG9mIE9iamVjdC5rZXlzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCk7XG5cdFx0ZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCArIHBhdGguc2xpY2Uob2xkUGF0aC5sZW5ndGgpKTtcblx0fVxuXG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdC8vIFx1N0IyQ1x1NEUwMFx1OTA0RFx1RkYxQVx1NjcyQVx1NzlGQlx1NTJBOFx1NzY4NFx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGlmICghbW92ZWRUYXJnZXRzLmhhcyhwYXRoKSkgb3V0W3BhdGhdID0gZW50cmllcztcblx0fVxuXHQvLyBcdTdCMkNcdTRFOENcdTkwNERcdUZGMUFcdTc5RkJcdTUxNjVcdTc2ODRcdTU0MDhcdTVFNzZcdTUyMzBcdTc2RUVcdTY4MDdcdUZGMENcdTU0MENcdTk1MkVcdTg5ODZcdTc2RDZcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdTRGMThcdTUxNDhcdUZGMDlcdUZGMENcdTRGNDZcdTdFRERcdTRFMERcdTRFMjJcdTRFMERcdTUyQThcdTc2ODRcdTk1MkVcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgdGFyZ2V0XSBvZiBtb3ZlZFRhcmdldHMpIHtcblx0XHRpZiAoIW91dFt0YXJnZXRdKSBvdXRbdGFyZ2V0XSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YVtwYXRoXSkpIHtcblx0XHRcdG91dFt0YXJnZXRdW2tleV0gPSBkZXB0aDtcblx0XHR9XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTY2FuTWF0Y2gge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uRGlmZiB7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTVGOTdcdTUyMzBcdUZGMDhcdTY4MDdcdTk4OThcdTVFMjZcdTY4MDdcdTdCN0VcdUZGMDlcdTc2ODRcdTYwM0JcdTY1NzBcdTMwMDIgKi9cblx0c2Nhbm5lZDogbnVtYmVyO1xuXHRzY2FubmVkSW50ZW5zaXZlOiBudW1iZXI7XG5cdHNjYW5uZWRTa2ltOiBudW1iZXI7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdTU3MjhcdTczQjBcdTY3MDkgSlNPTiBcdTRFMkRcdTU3NDdcdTVERjJcdTUzMDVcdTU0MkJcdTRFMTRcdTZERjFcdTVFQTZcdTRFMDBcdTgxRjRcdUZGMDhcdTRFMERcdTYzOTJcdTY1QTUgSlNPTiBcdTY3MDlcdTk4OURcdTU5MTZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0bWF0Y2hlc0V4aXN0aW5nOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU0RjQ2IEpTT04gXHU3RjNBXHU1OTMxXHU2MjE2XHU2REYxXHU1RUE2XHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyICovXG5cdG1pc3NpbmdPck1pc21hdGNoZWQ6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgc2Nhbm5lZDogRGVwdGg7IGV4aXN0aW5nOiBEZXB0aCB8IG51bGwgfT47XG5cdC8qKiBKU09OIFx1OTFDQ1x1NjcwOVx1NEY0Nlx1NjI2Qlx1NjNDRlx1NkNBMVx1ODk4Nlx1NzZENlx1NTIzMFx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NjIxNlx1NjI0Qlx1NTE5OVx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMiAqL1xuXHRleHRyYUluSnNvbjogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBleGlzdGluZzogdW5rbm93biB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHQvLyBKU09OIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NjJGQ1x1OTUyRVx1RkYxQVx1OERFRlx1NUY4NFx1NEUwRVx1NjgwN1x1OTg5OFx1OTBGRFx1NTQyQlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwQ1x1N0E3QVx1NjgzQ1x1NjJGQ1x1NjNBNVx1NEYxQVx1NEVBN1x1NzUxRlx1OERFOFx1OTUyRVx1NkI2N1x1NEU0OVx1MzAwMlxuXHRjb25zdCBwYWlyS2V5ID0gKHBhdGg6IHN0cmluZywga2V5OiBzdHJpbmcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoW3BhdGgsIGtleV0pO1xuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChwYWlyS2V5KG0ucGF0aCwgbS5rZXkpLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKHBhaXJLZXkocGF0aCwga2V5KSkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplSGVhZGluZ0tleSwgcmVzb2x2ZUVudHJ5S2V5IH0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjYW5uZWRIZWFkaW5nIHtcblx0LyoqIDAtYmFzZWQgXHU4ODRDXHU1M0Y3XHUzMDAyICovXG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0LyoqIFx1NTNCQlx1NjM4OSAjIFx1NTNGN1x1NEUwRVx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NTM5Rlx1NjU4N1x1RkYwOFx1NURGMiB0cmltXHVGRjA5XHUzMDAyICovXG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHU1NDBDXHU0RTAwXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU1NzI4XHU2NTg3XHU0RUY2XHU1MTg1XHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjA4MSBcdThENzdcdUZGMDlcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTdGMTZcdTUzRjdcdTMwMDIgKi9cblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbmNvbnN0IEFUWCA9IC9eIHswLDN9KCN7MSw2fSlbIFxcdF0rKC4qPylbIFxcdF0qJC87XG4vLyBcdTU2RjRcdTY4MEZcdThCQzZcdTUyMkJcdTY3MDlcdTYxMEZcdTY1M0VcdTVCQkRcdTUyMzAgNyBcdTdBN0FcdTY4M0NcdTdGMjlcdThGREJcdUZGMUFDb21tb25NYXJrIFx1OTFDQ1x1NTIxN1x1ODg2OFx1OTg3OVx1NTE4NVx1NUJCOVx1NzY4NFx1N0YyOVx1OEZEQlx1NjYyRlx1NzZGOFx1NUJGOVx1NzY4NFx1RkYwQ1xuLy8gXHU1MjE3XHU4ODY4XHU5ODc5XHU1MTg1IDQrIFx1N0E3QVx1NjgzQ1x1N0YyOVx1OEZEQlx1NzY4NFx1NTZGNFx1NjgwRlx1NEY5RFx1NzEzNlx1NjYyRlx1NTZGNFx1NjgwRlx1MzAwMlx1OEJFRlx1OEJDNlx1NTIyQlx1NzY4NFx1NEVFM1x1NEVGN1x1NTNFQVx1NjYyRlx1OERGM1x1OEZDN1x1NjI2Qlx1NjNDRlxuLy8gXHVGRjA4XHU0RTBEXHU0RTBBXHU4MjcyL1x1NEUwRFx1OEZDMVx1NzlGQlx1RkYwQ2RyeS1ydW4gXHU1M0VGXHU4OUMxXHVGRjA5XHVGRjBDXHU4MDBDXHU2RjBGXHU4QkM2XHU1MjJCXHU3Njg0XHU0RUUzXHU0RUY3XHU2NjJGXHU4RkMxXHU3OUZCXHU5NzU5XHU5RUQ4XHU1MjIwXHU2Mzg5XHU0RUUzXHU3ODAxXHU1NzU3XHU5MUNDXG4vLyBcdTc2ODQgI1x1N0NCRVx1OEJGQiBcdTY4MDdcdTdCN0VcdTIwMTRcdTIwMTRcdTc4MzRcdTU3NEZcdTRGMThcdTUxNDhcdTk2MzJcdTMwMDJcdTUyMTdcdTUxODVcdTY4MDdcdTk4OThcdTc2ODRcdTdDQkVcdTc4NkVcdTc2RjhcdTVCRjlcdTdGMjlcdThGREJcdTRFMERcdTVCOUVcdTczQjBcdUZGMDhcdTY1NTlcdTc5RDFcdTdCMTRcdThCQjBcbi8vIFx1NjgwN1x1OTg5OFx1NjI0MVx1NUU3M1x1RkYwOVx1RkYwQ1x1NTcyOCBSRUFETUUgXHU4QkIwXHU0RTNBXHU1REYyXHU3N0U1XHU5NjUwXHU1MjM2XHUzMDAyXG5jb25zdCBGRU5DRV9PUEVOID0gL14gezAsN30oYHszLH18fnszLH0pLztcbmNvbnN0IEZFTkNFX0NMT1NFID0gL14gezAsN30oYCt8fispWyBcXHRdKiQvO1xuY29uc3QgRk1fREVMSU0gPSAvXigtLS18XFwuXFwuXFwuKVxccyokLztcbmNvbnN0IEZNX09QRU4gPSAvXi0tLVxccyokLztcblxuLyoqIFx1NTI2NVx1NzlCQiBBVFggXHU5NUVEXHU1NDA4XHU1RThGXHU1MjE3XHVGRjFBXHU4ODRDXHU1QzNFXHU3QTdBXHU3NjdEICsgXHU3RUFGICMgXHU0RTMyXHVGRjA4IyBcdTUyNERcdTVGQzVcdTk4N0JcdTY3MDlcdTdBN0FcdTc2N0RcdUZGMDlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzdHJpcENsb3NpbmdTZXF1ZW5jZSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuXHRjb25zdCBtID0gL14oLio/KVsgXFx0XSsjK1sgXFx0XSokLy5leGVjKHRleHQpO1xuXHRpZiAoIW0pIHJldHVybiB0ZXh0O1xuXHRyZXR1cm4gbVsxXS5yZXBsYWNlKC9bIFxcdF0rJC8sIFwiXCIpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJhd0F0eEhlYWRpbmcge1xuXHQvKiogXHU4QzAzXHU3NTI4XHU2NUI5XHU3RUQ5XHU3Njg0XHU4ODRDXHU1M0Y3XHU1MzlGXHU2ODM3XHU5MDBGXHU0RjIwXHVGRjA4XHU1QjU3XHU3QjI2XHU0RTMyXHU2MjZCXHU2M0NGXHU0RTNBIDAtYmFzZWRcdUZGMENDTSBcdTRFM0EgMS1iYXNlZFx1RkYwOVx1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU5MDEwXHU4ODRDXHU2MjZCXHU2M0NGIEFUWCBcdTY4MDdcdTk4OThcdTc2ODRcdTU1MkZcdTRFMDBcdTVCOUVcdTczQjBcdUZGMENcdTRGOUJcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTRFMEUgQ29kZU1pcnJvciBUZXh0IFx1NTE3MVx1NzUyOFx1MzAwMlxuICogXHU4REYzXHU4RkM3XHU2NTg3XHU0RUY2XHU1RjAwXHU1OTM0XHU3Njg0IFlBTUwgZnJvbnRtYXR0ZXIgXHU0RTBFIGZlbmNlZCBjb2RlIGJsb2NrIFx1NTE4NVx1OTBFOFx1RkYxQlxuICogU2V0ZXh0IFx1NjgwN1x1OTg5OFx1RkYwOD09PSAvIC0tLSBcdTRFMEJcdTUyMTJcdTdFQkZcdTVGMEZcdUZGMDlcdTRFMERcdTU5MDRcdTc0MDZcdTIwMTRcdTIwMTRcdTY1NTlcdTY3NTBcdTdCMTRcdThCQjBcdTc1MjggQVRYXHUzMDAyXG4gKiBsaW5lTnVtYmVyT2ZcdUZGMUFcdTYyOEFcdTg4NENcdTVFOEZcdTUzRjdcdUZGMDgwIFx1OEQ3N1x1RkYwOVx1NjYyMFx1NUMwNFx1NEUzQVx1OEMwM1x1NzUyOFx1NjVCOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NEY1M1x1N0NGQlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkF0eExpbmVzKFxuXHRsaW5lQ291bnQ6IG51bWJlcixcblx0bGluZVRleHQ6IChpbmRleDogbnVtYmVyKSA9PiBzdHJpbmcsXG4pOiBSYXdBdHhIZWFkaW5nW10ge1xuXHRjb25zdCBoZWFkaW5nczogUmF3QXR4SGVhZGluZ1tdID0gW107XG5cdGxldCBpbkZyb250bWF0dGVyID0gZmFsc2U7XG5cdGxldCBmcm9udG1hdHRlckRvbmUgPSBmYWxzZTtcblx0bGV0IGZlbmNlQ2hhciA9IFwiXCI7XG5cdGxldCBmZW5jZUxlbiA9IDA7XG5cblx0Zm9yIChsZXQgaSA9IDA7IGkgPCBsaW5lQ291bnQ7IGkrKykge1xuXHRcdC8vIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRSBcXHJcdUZGMUF2YXVsdC9cdTdGMTZcdThGOTFcdTU2NjhcdTVDNDJcdTkwMUFcdTVFMzhcdTVERjJcdTYzNjJcdTg4NENcdTg5QzRcdTgzMDNcdTUzMTZcdUZGMENcdTk2MzJcdTVGQTFcdTYyNEJcdTVERTVcdTY3ODRcdTkwMjBcdTc2ODQgQ1JMRiBcdTUxODVcdTVCQjlcdTMwMDJcblx0XHRjb25zdCBsaW5lID0gbGluZVRleHQoaSkucmVwbGFjZSgvXFxyKyQvLCBcIlwiKTtcblx0XHRpZiAoIWZyb250bWF0dGVyRG9uZSkge1xuXHRcdFx0aWYgKGkgPT09IDAgJiYgRk1fT1BFTi50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSB0cnVlO1xuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGlmIChpbkZyb250bWF0dGVyKSB7XG5cdFx0XHRcdGlmIChGTV9ERUxJTS50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdFx0aW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRcdFx0XHRcdGZyb250bWF0dGVyRG9uZSA9IHRydWU7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdH1cblx0XHRpZiAoZmVuY2VMZW4gPiAwKSB7XG5cdFx0XHQvLyBcdTU2RjRcdTY4MEZcdTUxODVcdUZGMUFcdTUzRUFcdThCQTRcdTU0MENcdTVCNTdcdTdCMjZcdTMwMDFcdTk1N0ZcdTVFQTZcdTRFMERcdTdGMjlcdTZDMzRcdTc2ODRcdTk1RURcdTU0MDhcdTU2RjRcdTY4MEZcdTMwMDJcblx0XHRcdGNvbnN0IGNsb3NlUnVuID0gRkVOQ0VfQ0xPU0UuZXhlYyhsaW5lKTtcblx0XHRcdGlmIChjbG9zZVJ1biAmJiBjbG9zZVJ1blsxXVswXSA9PT0gZmVuY2VDaGFyICYmIGNsb3NlUnVuWzFdLmxlbmd0aCA+PSBmZW5jZUxlbikge1xuXHRcdFx0XHRmZW5jZUxlbiA9IDA7XG5cdFx0XHRcdGZlbmNlQ2hhciA9IFwiXCI7XG5cdFx0XHR9XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmVuY2UgPSBGRU5DRV9PUEVOLmV4ZWMobGluZSk7XG5cdFx0aWYgKGZlbmNlKSB7XG5cdFx0XHRmZW5jZUNoYXIgPSBmZW5jZVsxXVswXTtcblx0XHRcdGZlbmNlTGVuID0gZmVuY2VbMV0ubGVuZ3RoO1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IG0gPSBBVFguZXhlYyhsaW5lKTtcblx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHJhd1RleHQgPSBzdHJpcENsb3NpbmdTZXF1ZW5jZShtWzJdKS50cmltKCk7XG5cdFx0aGVhZGluZ3MucHVzaCh7XG5cdFx0XHRsaW5lOiBpLFxuXHRcdFx0bGV2ZWw6IG1bMV0ubGVuZ3RoLFxuXHRcdFx0cmF3VGV4dCxcblx0XHRcdG5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkocmF3VGV4dCksXG5cdFx0XHRyYXdMaW5lOiBsaW5lLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoZWFkaW5ncztcbn1cblxuLyoqIFx1NjI2Qlx1NjNDRlx1NUI1N1x1N0IyNlx1NEUzMlx1NTE4NVx1NUJCOVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHVGRjA4MC1iYXNlZCBcdTg4NENcdTUzRjdcdUZGMDlcdUZGMENcdTVFNzZcdThCQTFcdTdCOTcgb2NjdXJyZW5jZVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQ6IHN0cmluZyk6IFNjYW5uZWRIZWFkaW5nW10ge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IHJhdyA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhyYXcubWFwKChoKSA9PiAoeyAuLi5oLCBrZXk6IGgubm9ybWFsaXplZCB9KSkpLm1hcChcblx0XHQoeyBrZXk6IF9rZXksIC4uLnJlc3QgfSkgPT4gcmVzdCxcblx0KTtcbn1cblxuLyoqIFx1NjMwOSBrZXkgXHU1QjU3XHU2QkI1XHU1NzI4XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU0RTBCXHU3RjE2XHU1M0Y3IG9jY3VycmVuY2VcdUZGMDgxIFx1OEQ3N1x1RkYwOVx1MzAwMlx1OEY5M1x1NTE2NVx1OTg3Qlx1NURGMlx1NjMwOVx1ODg0Q1x1NTNGN1x1NTM0N1x1NUU4Rlx1MzAwMiAqL1xuZnVuY3Rpb24gYXNzaWduT2NjdXJyZW5jZXM8VCBleHRlbmRzIHsga2V5OiBzdHJpbmcgfT4oXG5cdGl0ZW1zOiBUW10sXG4pOiAoVCAmIHsgb2NjdXJyZW5jZTogbnVtYmVyIH0pW10ge1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRyZXR1cm4gaXRlbXMubWFwKChpdGVtKSA9PiB7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KGl0ZW0ua2V5KSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChpdGVtLmtleSwgbik7XG5cdFx0cmV0dXJuIHsgLi4uaXRlbSwgb2NjdXJyZW5jZTogbiB9O1xuXHR9KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25UYWdIaXQge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0ZGVwdGg6IERlcHRoO1xuXHQvKiogXHU1M0JCXHU2Mzg5XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHVGRjA4dHJpbSBcdTU0MEVcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTUyNERcdUZGMDlcdTMwMDIgKi9cblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG5cdC8qKiBcdTVCNThcdTUwQThcdTk1MkVcdUZGMDhcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTVFMjYgI04gXHU1NDBFXHU3RjAwXHVGRjA5XHUzMDAyICovXG5cdGtleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OTUyRVx1NzY4NCAjTiBcdTU0MEVcdTdGMDBcdTY3NjVcdTgxRUFcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdUZGMUJmYWxzZSA9IFx1OTUyRVx1NUMzMVx1NjYyRlx1NjgwN1x1OTg5OFx1NUI1N1x1OTc2Mlx1NjU4N1x1NjcyQ1x1MzAwMlxuXHQgKiBcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdTUzRUFcdTUxNzNcdTVGQzNcdTUyNERcdTgwMDVcdUZGMUFcdTVCNTdcdTk3NjJcdTk1MkVcdTRFMERcdTVCNThcdTU3MjhcdTZCNjdcdTRFNDlcdTMwMDIgKi9cblx0a2V5RnJvbU9jY3VycmVuY2U6IGJvb2xlYW47XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTY1RjZcdTc2ODRcdTUzOUZcdTY1ODdcdTY1NzRcdTg4NENcdUZGMDhcdTU0MkJcdTY4MDdcdTdCN0VcdUZGMDlcdUZGMENcdTc1MjhcdTRFOEVcdTY1MzlcdTUxOTlcdTUyNERcdTRFMDBcdTgxRjRcdTYwMjdcdTY4MjFcdTlBOENcdTMwMDIgKi9cblx0cmF3TGluZTogc3RyaW5nO1xuXHQvKiogXHU1MjIwXHU5NjY0XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2NTc0XHU4ODRDXHU1MTg1XHU1QkI5XHUzMDAyICovXG5cdGxpbmVXaXRob3V0VGFnOiBzdHJpbmc7XG59XG5cbmNvbnN0IFRSQUlMSU5HX1RBRyA9IC9eKCB7MCwzfSN7MSw2fVsgXFx0XSsuKz8pWyBcXHRdKyMoXHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC87XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2xlYW5IZWFkaW5nUm93IHtcblx0aGVhZGluZzogU2Nhbm5lZEhlYWRpbmc7XG5cdC8qKiBcdTg4NENcdTVDM0VcdTY4MDdcdTdCN0VcdTUzMzlcdTkxNERcdUZGMDhcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTRFM0EgbnVsbFx1RkYwOVx1MzAwMiAqL1xuXHR0YWdNYXRjaDogUmVnRXhwRXhlY0FycmF5IHwgbnVsbDtcblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU2NTg3XHU2NzJDXHU0RTE2XHU3NTRDXHU0RTJEXHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU2NTcwXHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcbn1cblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTUxNjhcdTkwRThcdTY4MDdcdTk4OThcdTc2ODRcdTMwMENcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTU0MEVcdTMwMERcdTVGNjJcdTYwMDFcdUZGMUFcdTY1RTBcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzOUZcdTY4MzdcdTMwMDFcdTVFMjZcdTY4MDdcdTdCN0VcdTY4MDdcdTk4OThcdTUzQkJcdTY4MDdcdTdCN0VcdUZGMENcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU0RTE2XHU3NTRDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU4RkMxXHU3OUZCXHU5NTJFXHUzMDAxXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU5MEZEXHU0RUU1XHU2QjY0XHU0RTNBXHU1MUM2XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBDbGVhbkhlYWRpbmdSb3dbXSB7XG5cdGNvbnN0IGhlYWRpbmdzID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGNvbnN0IHJvd3MgPSBoZWFkaW5ncy5tYXAoKGhlYWRpbmcpID0+IHtcblx0XHRjb25zdCB0YWdNYXRjaCA9IFRSQUlMSU5HX1RBRy5leGVjKGhlYWRpbmcucmF3TGluZSk7XG5cdFx0Y29uc3QgY2xlYW5UZXh0ID0gdGFnTWF0Y2hcblx0XHRcdD8gc3RyaXBDbG9zaW5nU2VxdWVuY2UoXG5cdFx0XHRcdFx0dGFnTWF0Y2hbMV0ucmVwbGFjZSgvXiB7MCwzfSN7MSw2fVsgXFx0XSsvLCBcIlwiKSxcblx0XHRcdFx0KS50cmltKClcblx0XHRcdDogaGVhZGluZy5yYXdUZXh0O1xuXHRcdHJldHVybiB7XG5cdFx0XHRoZWFkaW5nLFxuXHRcdFx0dGFnTWF0Y2gsXG5cdFx0XHRjbGVhblRleHQsXG5cdFx0XHRjbGVhbk5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkoY2xlYW5UZXh0KSxcblx0XHR9O1xuXHR9KTtcblx0cmV0dXJuIGFzc2lnbk9jY3VycmVuY2VzKFxuXHRcdHJvd3MubWFwKChyb3cpID0+ICh7IC4uLnJvdywga2V5OiByb3cuY2xlYW5Ob3JtYWxpemVkIH0pKSxcblx0KS5tYXAoKHsga2V5OiBfa2V5LCBvY2N1cnJlbmNlLCAuLi5yZXN0IH0pID0+ICh7IC4uLnJlc3QsIG9jY3VycmVuY2UgfSkpO1xufVxuXG4vKipcbiAqIFx1NjI2Qlx1NjNDRlx1NEUwMFx1N0JDN1x1N0IxNFx1OEJCMFx1NEUyRFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0IEFUWCBcdTY4MDdcdTk4OThcdTMwMDJcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU3RjE2XHU1M0Y3XHUyMDE0XHUyMDE0XHU0RTBFXHU4RkMxXHU3OUZCXHU1QjhDXHU2MjEwXHU1NDBFXHU3Njg0XHU2RTMyXHU2N0QzXHU4QkExXHU2NTcwXHU0RTAwXHU4MUY0XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWlncmF0aW9uVGFncyhjb250ZW50OiBzdHJpbmcsIHBhdGg6IHN0cmluZyk6IE1pZ3JhdGlvblRhZ0hpdFtdIHtcblx0Y29uc3QgaGl0czogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Zm9yIChjb25zdCByb3cgb2Ygc2NhbkNsZWFuSGVhZGluZ3MoY29udGVudCkpIHtcblx0XHRpZiAoIXJvdy50YWdNYXRjaCkgY29udGludWU7XG5cdFx0Y29uc3QgZGVwdGg6IERlcHRoID0gcm93LnRhZ01hdGNoWzJdID09PSBcIlx1N0NCRVx1OEJGQlwiID8gXCJpbnRlbnNpdmVcIiA6IFwic2tpbVwiO1xuXHRcdGhpdHMucHVzaCh7XG5cdFx0XHRwYXRoLFxuXHRcdFx0bGluZTogcm93LmhlYWRpbmcubGluZSxcblx0XHRcdGxldmVsOiByb3cuaGVhZGluZy5sZXZlbCxcblx0XHRcdGRlcHRoLFxuXHRcdFx0Y2xlYW5UZXh0OiByb3cuY2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiByb3cuY2xlYW5Ob3JtYWxpemVkLFxuXHRcdFx0b2NjdXJyZW5jZTogcm93Lm9jY3VycmVuY2UsXG5cdFx0XHRrZXk6IGVudHJ5S2V5Rm9yKHJvdy5jbGVhbk5vcm1hbGl6ZWQsIHJvdy5vY2N1cnJlbmNlKSxcblx0XHRcdGtleUZyb21PY2N1cnJlbmNlOiByb3cub2NjdXJyZW5jZSA+PSAyLFxuXHRcdFx0cmF3TGluZTogcm93LmhlYWRpbmcucmF3TGluZSxcblx0XHRcdGxpbmVXaXRob3V0VGFnOiByb3cuaGVhZGluZy5yYXdMaW5lLnJlcGxhY2UoL1sgXFx0XSsjKD86XHU3Q0JFXHU4QkZCfFx1NzU2NVx1OEJGQilbIFxcdF0qJC8sIFwiXCIpLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoaXRzO1xufVxuXG4vKipcbiAqIFx1NjVFMlx1NjcwOVx1NkUwNVx1NTM1NVx1OTUyRVx1NTcyOFx1OEZDMVx1NzlGQlx1NTQwRVx1NzY4NFx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdThGQzFcdTc5RkJcdTg5ODZcdTc2RDYvXHU5NTE5XHU0RjREXHU2NUUyXHU2NzA5XHU2MjRCXHU1REU1XHU1MjEyXHU1MjA2XHVGRjA5XHUzMDAyXG4gKiBcdThGOTNcdTUxNjVcdUZGMUFcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdUZGMDhcdThGQzFcdTc5RkJcdTUyNERcdUZGMDlcdTMwMDFcdThCRTVcdTY1ODdcdTRFRjZcdTU3MjhcdTZFMDVcdTUzNTVcdTRFMkRcdTVERjJcdTY3MDlcdTc2ODRcdTk1MkVcdTMwMDJcbiAqIFx1OTAzQlx1OEY5MVx1RkYxQVx1NjMwOVx1MzAwQ1x1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1MzAwRFx1RkYwOFx1NUUyNlx1NjgwN1x1N0I3RVx1NjU4N1x1NjcyQ1x1RkYwOVx1ODlFM1x1Njc5MFx1NjVFMlx1NjcwOVx1OTUyRVx1NjMwN1x1NTQxMVx1NTRFQVx1NEUwMFx1ODg0Q1x1NjgwN1x1OTg5OFx1RkYwQ1xuICogXHU1MThEXHU2N0U1XHU4QkU1XHU4ODRDXHU1NzI4XHUzMDBDXHU4RkMxXHU3OUZCXHU1NDBFXHU0RTE2XHU3NTRDXHUzMDBEXHU3Njg0XHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3XHVGRjBDXHU0RUE3XHU1MUZBIFx1NjVFN1x1OTUyRVx1MjE5Mlx1NjVCMFx1OTUyRSBcdTY2MjBcdTVDMDRcdUZGMUJcbiAqIFx1NEUwRVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRVx1NTFCMlx1N0E4MVx1NzY4NFx1NjVFMlx1NjcwOVx1OTUyRVx1OEJBOVx1NEY0RFx1RkYwOFx1OEZDMVx1NzlGQlx1NEVFNVx1NjgwN1x1N0I3RVx1NEUzQVx1NTFDNlx1RkYwOVx1RkYwQ1x1NjVFMFx1NUJGOVx1NUU5NFx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1NEUwRFx1NTJBOFx1RkYwOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlxuICovXG5leHBvcnQgaW50ZXJmYWNlIEtleVJlbWFwIHtcblx0b2xkS2V5OiBzdHJpbmc7XG5cdG5ld0tleTogc3RyaW5nO1xuXHQvKiogdHJ1ZSA9IFx1OEJFNVx1OTUyRVx1ODhBQlx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1ODk4Nlx1NzZENlx1MzAwMVx1NTAzQ1x1OTcwMFx1ODk4MVx1NjU1MVx1NjNGNFx1RkYxQmZhbHNlID0gXHU2NjZFXHU5MDFBXHU4RERGXHU5NjhGXHU5MUNEXHU2NjIwXHU1QzA0XHUzMDAyICovXG5cdHJlc2N1ZTogYm9vbGVhbjtcbn1cblxuLyoqXG4gKiBcdTY1RTJcdTY3MDlcdTZFMDVcdTUzNTVcdTk1MkVcdTU3MjhcdThGQzFcdTc5RkJcdTU0MEVcdTc2ODRcdTkxQ0RcdTY2MjBcdTVDMDRcdUZGMDhyZXZpZXdlciBCbG9ja2VyXHVGRjFBXHU4RkMxXHU3OUZCXHU4OTg2XHU3NkQ2L1x1OTUxOVx1NEY0RFx1NjVFMlx1NjcwOVx1NjI0Qlx1NURFNVx1NTIxMlx1NTIwNlx1RkYwOVx1MzAwMlxuICogXHU4RjkzXHU1MTY1XHVGRjFBXHU4RkMxXHU3OUZCXHU1MjREXHU1MTg1XHU1QkI5XHU1RkVCXHU3MTY3XHUzMDAxXHU1REYyXHU2NzA5XHU5NTJFXHUzMDAxXHU4RkMxXHU3OUZCXHU1QjlFXHU5NjQ1XHU1MTk5XHU1MTY1XHU5NTJFXHVGRjA4XHU2NzAwXHU3RUM4XHU0RTE2XHU3NTRDXHU3Qjk3XHU1MUZBXHU3Njg0XHU5NTJFXHVGRjA5XHU1M0NBXHU1MTc2XHU4ODRDXHU1M0Y3XHUzMDAxXG4gKiBcdTc3MUZcdTVCOUVcdTY3MDBcdTdFQzhcdTY1ODdcdTRFRjZcdTUxODVcdTVCQjlcdUZGMDhcdTY1MzlcdTUxOTlcdTU0MEVcdUZGMUJzdGFsZSBcdTZCOEJcdTc1NTlcdTY4MDdcdTdCN0VcdTc2ODRcdTg4NENcdTRGRERcdTYzMDFcdTVFMjZcdTY4MDdcdTdCN0VcdTY1ODdcdTY3MkNcdUZGMDlcdTMwMDJcbiAqIFx1OTAzQlx1OEY5MVx1RkYxQVx1NjMwOVx1MzAwQ1x1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1MzAwRFx1ODlFM1x1Njc5MFx1NjVFMlx1NjcwOVx1OTUyRVx1NjMwN1x1NTQxMVx1NTRFQVx1NEUwMFx1ODg0Q1x1RkYwQ1x1NTE4RFx1NzUyOFx1MzAwQ1x1NzcxRlx1NUI5RVx1NjcwMFx1N0VDOFx1NEUxNlx1NzU0Q1x1MzAwRFx1NzY4NFx1ODg0Q1x1ODg2OFxuICogXHU2N0U1XHU4QkU1XHU4ODRDXHU3Njg0XHU2NUIwXHU1RThGXHU1M0Y3XHUyMDE0XHUyMDE0XHU4ODRDXHU1M0Y3XHU1NzI4XHU4RkMxXHU3OUZCXHU0RTJEXHU0RTBEXHU1M0Q4XHVGRjA4XHU1M0VBXHU1MjIwXHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHVGRjA5XHVGRjBDXHU1QkY5XHU1RTk0XHU1MTczXHU3Q0ZCXHU0RTI1XHU2ODNDXHU2MjEwXHU3QUNCXHUzMDAyXG4gKiBcdTRFMEVcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTU0MENcdTU0MERcdTRGNDZcdTYzMDdcdTU0MTFcdTUyMkJcdTU5MDRcdTc2ODRcdTY1RTJcdTY3MDlcdTk1MkVcdTY4MDdcdThCQjAgcmVzY3VlXHVGRjFCXHU3NkVFXHU2ODA3XHU5NTJFXHU0RTBFXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU1MUIyXHU3QTgxXHU2NUY2XHU4QkE5XHU0RjREXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTWlncmF0aW9uS2V5UmVtYXBzKFxuXHRwcmVDb250ZW50OiBzdHJpbmcsXG5cdGZpbmFsQ29udGVudDogc3RyaW5nLFxuXHRleGlzdGluZ0tleXM6IHJlYWRvbmx5IHN0cmluZ1tdLFxuXHRtaWdyYXRpb25Xcml0ZXM6IFJlYWRvbmx5TWFwPHN0cmluZywgbnVtYmVyPixcbik6IEtleVJlbWFwW10ge1xuXHRjb25zdCBwcmUgPSBzY2FuTWFya2Rvd25IZWFkaW5ncyhwcmVDb250ZW50KTtcblx0Y29uc3QgcHJlTm9ybXMgPSBuZXcgU2V0KHByZS5tYXAoKGgpID0+IGgubm9ybWFsaXplZCkpO1xuXHRjb25zdCBwb3N0ID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoZmluYWxDb250ZW50KTtcblx0Y29uc3QgcmVtYXBzOiBLZXlSZW1hcFtdID0gW107XG5cdGZvciAoY29uc3Qgb2xkS2V5IG9mIGV4aXN0aW5nS2V5cykge1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KG9sZEtleSwgcHJlTm9ybXMpO1xuXHRcdC8vIFx1NTcyOFx1OEZDMVx1NzlGQlx1NTI0RFx1NEUxNlx1NzU0Q1x1NEUyRFx1NUI5QVx1NEY0RFx1OEJFNVx1OTUyRVx1NjMwN1x1NTQxMVx1NzY4NFx1NjgwN1x1OTg5OFx1ODg0Q1x1MzAwMlxuXHRcdGxldCBzZWVuID0gMDtcblx0XHRsZXQgdGFyZ2V0TGluZSA9IC0xO1xuXHRcdGZvciAoY29uc3QgaCBvZiBwcmUpIHtcblx0XHRcdGlmIChoLm5vcm1hbGl6ZWQgPT09IHRleHQpIHtcblx0XHRcdFx0c2VlbisrO1xuXHRcdFx0XHRpZiAoc2VlbiA9PT0gb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdHRhcmdldExpbmUgPSBoLmxpbmU7XG5cdFx0XHRcdFx0YnJlYWs7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0aWYgKHRhcmdldExpbmUgPCAwKSBjb250aW51ZTsgLy8gXHU1REYyXHU3MTM2XHU1OTMxXHU2NTQ4XHU3Njg0XHU5NTJFXHU0RTBEXHU1MkE4XG5cdFx0Y29uc3Qgd3JpdGVMaW5lID0gbWlncmF0aW9uV3JpdGVzLmdldChvbGRLZXkpO1xuXHRcdGNvbnN0IGlzV3JpdGVLZXkgPSB3cml0ZUxpbmUgIT09IHVuZGVmaW5lZDtcblx0XHRpZiAoaXNXcml0ZUtleSAmJiB3cml0ZUxpbmUgPT09IHRhcmdldExpbmUpIGNvbnRpbnVlOyAvLyBcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTg4NENcdUZGMUFcdTg5ODZcdTc2RDZcdThCRURcdTRFNDlcdTZCNjNcdTc4NkVcblx0XHRjb25zdCBwb3N0Um93ID0gcG9zdC5maW5kKChoKSA9PiBoLmxpbmUgPT09IHRhcmdldExpbmUpO1xuXHRcdGlmICghcG9zdFJvdykgY29udGludWU7XG5cdFx0Y29uc3QgbmV3S2V5ID0gZW50cnlLZXlGb3IocG9zdFJvdy5ub3JtYWxpemVkLCBwb3N0Um93Lm9jY3VycmVuY2UpO1xuXHRcdGlmIChtaWdyYXRpb25Xcml0ZXMuaGFzKG5ld0tleSkpIGNvbnRpbnVlOyAvLyBcdThCQTlcdTRGNERcdUZGMUFcdTRFMERcdTg5ODZcdTc2RDZcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcblx0XHRpZiAobmV3S2V5ID09PSBvbGRLZXkpIGNvbnRpbnVlOyAvLyBcdTRGNERcdTdGNkVcdTY3MkFcdTUzRDhcdUZGMUFcdTY1RTBcdTk3MDBcdTUyQThcdTRGNUNcblx0XHRyZW1hcHMucHVzaCh7IG9sZEtleSwgbmV3S2V5LCByZXNjdWU6IGlzV3JpdGVLZXkgfSk7XG5cdH1cblx0cmV0dXJuIHJlbWFwcztcbn1cbiIsICIvKipcbiAqIFx1NjU3MFx1NjM2RVx1NUM0Mlx1RkYxQXJlYWRpbmctZGVwdGguanNvbiBcdTc2ODRcdThCRkJcdTUzRDZcdTMwMDFcdTcwRURcdTY2RjRcdTY1QjBcdTRFMEVcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMlxuICogXHU1MzU1XHU0RTAwXHU2NzQzXHU1QTAxXHU2NjJGIHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NVx1NzY4NCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUJcdTY3MkNcdTZBMjFcdTU3NTdcdTUxODVcdTVCNThcdTRFMkRcdTc2ODRcbiAqIGRhdGEgXHU1M0VBXHU2NjJGXHU1QjgzXHU3Njg0XHU4OUUzXHU2NzkwXHU1RkVCXHU3MTY3XHVGRjBDXHU2MjQwXHU2NzA5XHU1MTk5XHU1MTY1XHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHVGRjBDXHU5MDdGXHU1MTREXHU4OTg2XHU3NkQ2XG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL09ic2lkaWFuIFN5bmNcdUZGMDlcdTUyMUFcdTUxOTlcdTUxNjVcdTc2ODRcdTUyMTJcdTUyMDZcdTMwMDJcbiAqXG4gKiBcdTVFNzZcdTUzRDFcdTZBMjFcdTU3OEJcdUZGMUFcdTYyNDBcdTY3MDkgSU9cdUZGMDhcdTRFOEJcdTRFRjZcdTg5RTZcdTUzRDFcdTc2ODQgcmVsb2FkIFx1NEUwRVx1NjNEMlx1NEVGNlx1NTE5OVx1NTE2NVx1RkYwOVx1OTBGRFx1N0VDRlx1OEZDN1x1NTQwQ1x1NEUwMFx1Njc2MVxuICogXHU0RTMyXHU4ODRDXHU5NjFGXHU1MjE3XHVGRjFCXHU1RkVCXHU3MTY3XHU2M0QwXHU0RUE0XHU1RTI2XHU1MzU1XHU4QzAzXHU0RkVFXHU4QkEyXHU1M0Y3XHVGRjBDXHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3XHU4QkZCXHU1M0Q2XHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU1RkVCXHU3MTY3XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBIZWFkaW5nQ2FjaGUsIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoLCBEZXB0aERhdGEgfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQge1xuXHRhcHBseUVkaXRzLFxuXHRhc0RlcHRoLFxuXHRjbG9uZURlcHRoRGF0YSxcblx0ZW1wdHlSZWNvcmQsXG5cdGVudHJ5S2V5Rm9yLFxuXHRub3JtYWxpemVIZWFkaW5nS2V5LFxuXHRub3JtYWxpemVXaGl0ZXNwYWNlLFxuXHRwYXJzZURlcHRoRmlsZSxcblx0cmVtYXBQYXRoLFxuXHRyZXNvbHZlRW50cnlLZXksXG5cdHNlcmlhbGl6ZURlcHRoRGF0YSxcbn0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgY29uc3QgREFUQV9GSUxFID0gXCJyZWFkaW5nLWRlcHRoLmpzb25cIjtcblxuaW50ZXJmYWNlIEFkYXB0ZXJXaXRoSU8ge1xuXHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdHdyaXRlKHBhdGg6IHN0cmluZywgZGF0YTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuLyoqIFx1NEUwMFx1NEUyQVx1NjU4N1x1NEVGNlx1NTE4NVx1MzAwQ1x1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQyBcdTIxOTIgKFx1NTFGQVx1NzNCMFx1NkIyMVx1NjU3MCBcdTIxOTIgXHU2REYxXHU1RUE2KVx1MzAwRFx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1MzAwMiAqL1xuZXhwb3J0IHR5cGUgRmlsZUxvb2t1cCA9IE1hcDxzdHJpbmcsIE1hcDxudW1iZXIsIERlcHRoPj47XG5cbmZ1bmN0aW9uIGJ1aWxkTG9va3VwKFxuXHRlbnRyaWVzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPixcblx0bm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiBGaWxlTG9va3VwIHtcblx0Y29uc3QgbG9va3VwOiBGaWxlTG9va3VwID0gbmV3IE1hcCgpO1xuXHQvLyBcdTYzOTJcdTVFOEZcdTkwNERcdTUzODYgKyBcdTUxNDhcdTUyMzBcdTgwMDVcdTgwRENcdUZGMUFcdTU5MUFcdTRFMkFcdTk1MkVcdTg5RTNcdTY3OTBcdTUyMzBcdTU0MENcdTRFMDAgKHRleHQsIG9jY3VycmVuY2UpIFx1NjVGNlxuXHQvLyBcdTgwRENcdTgwMDVcdTRFMEVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTIwMTRcdTIwMTRcdTUxQjdcdTcwRURcdTUyQTBcdThGN0RcdThERUZcdTVGODRcdTg4NjhcdTczQjBcdTRFMDBcdTgxRjRcdUZGMDhcdTdFQzhcdTlBOENcdTk4NzlcdUZGMDlcdTMwMDJcblx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcykuc29ydCgpKSB7XG5cdFx0Y29uc3QgcmF3RGVwdGggPSBlbnRyaWVzW2tleV07XG5cdFx0Ly8gXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHVGRjA4XHU1OTE2XHU5MEU4XHU2MjRCXHU1MTk5XHU3QjE0XHU4QkVGXHVGRjA5XHU0RkREXHU3NTU5XHU1NzI4XHU2NTcwXHU2MzZFXHU0RTJEXHU0RjQ2XHU0RTBEXHU1M0MyXHU0RTBFXHU2RTMyXHU2N0QzXHUzMDAyXG5cdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKHJhd0RlcHRoKTtcblx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRpZiAoIWxvb2t1cC5oYXModGV4dCkpIGxvb2t1cC5zZXQodGV4dCwgbmV3IE1hcCgpKTtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KHRleHQpO1xuXHRcdGlmIChieU9jY3VycmVuY2UgJiYgIWJ5T2NjdXJyZW5jZS5oYXMob2NjdXJyZW5jZSkpIHtcblx0XHRcdGJ5T2NjdXJyZW5jZS5zZXQob2NjdXJyZW5jZSwgZGVwdGgpO1xuXHRcdH1cblx0fVxuXHRyZXR1cm4gbG9va3VwO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEludmFsaWRFbnRyeSB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdGRlcHRoOiB1bmtub3duO1xuXHRyZWFzb246IFwibWlzc2luZy1maWxlXCIgfCBcIm1pc3NpbmctaGVhZGluZ1wiO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE11dGF0ZVJlc3VsdCB7XG5cdG9rOiBib29sZWFuO1xuXHRjaGFuZ2VkOiBib29sZWFuO1xuXHRlcnJvcj86IHN0cmluZztcbn1cblxuLyoqXG4gKiBcdTZFMDVcdTUzNTVcdTc2ODRcdThCRkJcdTUzRDYvXHU1MTk5XHU1MTY1L1x1NjdFNVx1OEJFMlx1NEUyRFx1NUZDM1x1MzAwMlx1NzUxRlx1NTQ3RFx1NTQ2OFx1NjcxRlx1RkYxQVxuICogIHJlbG9hZCgpIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1NUVGQVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2NyBcdTIxOTIgbm90aWZ5KCkgXHU5MDFBXHU3N0U1XHU2RTMyXHU2N0QzXHU1QzQyXHU1MjM3XHU2NUIwXHUzMDAyXG4gKiAgbXV0YXRlKCkvcmVuYW1lUGF0aCgpIFx1NEUzMlx1ODg0Q1x1NjI2N1x1ODg0Q1x1RkYwQ1x1NkJDRlx1NkIyMVx1OTBGRFx1NTE0OFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NTE4RFx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NVx1MzAwMlxuICovXG5leHBvcnQgY2xhc3MgRGVwdGhTdG9yZSB7XG5cdC8qKiBcdTY3MDBcdThGRDFcdTRFMDBcdTZCMjFcdTYyMTBcdTUyOUZcdTg5RTNcdTY3OTBcdTc2ODRcdTY1NzBcdTYzNkVcdUZGMDhKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NEUzQSB7fSBcdTRFMTQgbG9hZEVycm9yIFx1OTc1RVx1N0E3QVx1RkYwOVx1MzAwMiAqL1xuXHRkYXRhOiBEZXB0aERhdGEgPSB7fTtcblx0LyoqIFx1NzhDMVx1NzZEOFx1NjU4N1x1NEVGNiBKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NzY4NFx1OTUxOVx1OEJFRlx1NEZFMVx1NjA2Rlx1RkYxQm51bGwgXHU4ODY4XHU3OTNBXHU2NzAwXHU4RkQxXHU0RTAwXHU2QjIxXHU4QkZCXHU1M0Q2XHU2QjYzXHU1RTM4XHU2MjE2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXSA9IFtdO1xuXHQvKiogXHU2NTg3XHU0RUY2XHU1RjUzXHU1MjREXHU2NjJGXHU1NDI2XHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGV4aXN0c09uRGlzayA9IGZhbHNlO1xuXHQvKiogXHU2QkNGXHU2QjIxXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3XHU1M0Q4XHU1MzE2XHVGRjA4XHU1NDJCXHU1MUZBXHU5NTE5XHVGRjA5XHU5MEZEICsxXHVGRjBDXHU0RjlCXHU2RTMyXHU2N0QzXHU1QzQyXHU2QkQ0XHU1QkY5XHU4MTBGXHU2ODA3XHU4QkIwXHUzMDAyICovXG5cdHZlcnNpb24gPSAwO1xuXG5cdHByaXZhdGUgcmVhZG9ubHkgbGlzdGVuZXJzID0gbmV3IFNldDwoKSA9PiB2b2lkPigpO1xuXHQvKiogSU8gXHU0RTMyXHU4ODRDXHU1MzE2XHU5NjFGXHU1MjE3XHVGRjFBcmVsb2FkIFx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1RkYwQ1x1NEVGQlx1NEY1NVx1NjVGNlx1NTIzQlx1NjcwMFx1NTkxQVx1NEUwMFx1NEUyQVx1NTcyOFx1OTAxNCBJT1x1MzAwMiAqL1xuXHRwcml2YXRlIGlvQ2hhaW46IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcblx0LyoqIFx1NTM1NVx1OEMwM1x1NEZFRVx1OEJBMlx1NTNGN1x1RkYxQVx1NUZFQlx1NzE2N1x1NjNEMFx1NEVBNFx1NTNFQVx1ODBGRFx1NTI0RFx1OEZEQlx1RkYwQ1x1NjY1QVx1NTIzMFx1NzY4NFx1NjVFNyBJTyBcdTdFRDNcdTY3OUNcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTcyQjZcdTYwMDFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZXZpc2lvbiA9IDA7XG5cdHByaXZhdGUgY29tbWl0dGVkUmV2aXNpb24gPSAwO1xuXHQvKiogXHU4REVGXHU1Rjg0IFx1MjE5MiBcdThCRTVcdTY1ODdcdTRFRjZcdTY4MDdcdTk4OThcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdUZGMDhtZXRhZGF0YUNhY2hlIFx1OUE3MVx1NTJBOFx1RkYwQ1x1NjMwOVx1OTcwMFx1NTkzMVx1NjU0OFx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIHJlYWRvbmx5IG5vcm1DYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBTZXQ8c3RyaW5nPj4oKTtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2NzYxXHU3NkVFXHU3Njg0XHU2N0U1XHU2MjdFXHU3RDIyXHU1RjE1XHVGRjA4XHU5NjhGIGRhdGEgXHU1RkVCXHU3MTY3XHU5MUNEXHU1RUZBXHVGRjA5XHUzMDAyICovXG5cdHByaXZhdGUgbG9va3VwQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgRmlsZUxvb2t1cD4oKTtcblx0cHJpdmF0ZSBsb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblxuXHRjb25zdHJ1Y3Rvcihwcml2YXRlIHJlYWRvbmx5IGFwcDogQXBwKSB7fVxuXG5cdHByaXZhdGUgYWRhcHRlcigpOiBBZGFwdGVyV2l0aElPIHtcblx0XHQvLyBTQUZFVFk6IG9ic2lkaWFuIFx1N0M3Qlx1NTc4Qlx1NThGMFx1NjYwRVx1OTFDQyBGaWxlU3lzdGVtQWRhcHRlciBcdTUzRUFcdTY2QjRcdTk3MzJcdTkwRThcdTUyMDZcdTY1QjlcdTZDRDVcdUZGMENcblx0XHQvLyBcdTRGNDYgZXhpc3RzL3JlYWQvd3JpdGUgXHU2NjJGXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2XHU3Njg0XHU1MTZDXHU1RjAwIEFQSVx1RkYwQ1x1OEZEMFx1ODg0Q1x1NjVGNlx1NUZDNVx1NzEzNlx1NUI1OFx1NTcyOFx1RkYxQlxuXHRcdC8vIFx1OEZEOVx1OTFDQ1x1NTNFQVx1NjYyRlx1NjI4QVx1NThGMFx1NjYwRVx1NjUzNlx1N0E4NFx1NTIzMFx1NjcyQ1x1NjNEMlx1NEVGNlx1NUI5RVx1OTY0NVx1NEY3Rlx1NzUyOFx1NzY4NFx1NEUwOVx1NEUyQVx1NjVCOVx1NkNENVx1MzAwMlxuXHRcdHJldHVybiB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgQWRhcHRlcldpdGhJTztcblx0fVxuXG5cdG9uQ2hhbmdlKGxpc3RlbmVyOiAoKSA9PiB2b2lkKTogKCkgPT4gdm9pZCB7XG5cdFx0dGhpcy5saXN0ZW5lcnMuYWRkKGxpc3RlbmVyKTtcblx0XHRyZXR1cm4gKCkgPT4gdGhpcy5saXN0ZW5lcnMuZGVsZXRlKGxpc3RlbmVyKTtcblx0fVxuXG5cdHByaXZhdGUgbm90aWZ5KCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGlzdGVuZXIgb2YgdGhpcy5saXN0ZW5lcnMpIGxpc3RlbmVyKCk7XG5cdH1cblxuXHRwcml2YXRlIGVucXVldWVJTzxUPih0YXNrOiAoKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPiB7XG5cdFx0Y29uc3QgcnVuID0gdGhpcy5pb0NoYWluLnRoZW4odGFzaywgdGFzayk7XG5cdFx0dGhpcy5pb0NoYWluID0gcnVuLmNhdGNoKCgpID0+IHVuZGVmaW5lZCk7XG5cdFx0cmV0dXJuIHJ1bjtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUzNTVcdThDMDNcdTYzRDBcdTRFQTRcdTVGRUJcdTcxNjdcdUZGMUFyZXYgXHU2NjJGIElPIFx1NTQyRlx1NTJBOFx1NjVGNlx1NzY4NFx1NEZFRVx1OEJBMlx1NTNGN1x1RkYwQ1x1ODJFNVx1NjcxRlx1OTVGNFx1NURGMlx1NjcwOVx1NjZGNFx1NjVCMFx1NzY4NFx1NjNEMFx1NEVBNFx1RkYwQ1xuXHQgKiBcdTY3MkNcdTZCMjFcdThCRkJcdTUzRDZcdTdFRDNcdTY3OUNcdTc2RjRcdTYzQTVcdTRGNUNcdTVFOUZcdTIwMTRcdTIwMTRcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTdcdTY1NzBcdTYzNkVcdTZDMzhcdThGRENcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29tbWl0U25hcHNob3QoXG5cdFx0cmV2OiBudW1iZXIsXG5cdFx0c25hcHNob3Q6IHtcblx0XHRcdGRhdGE6IERlcHRoRGF0YTtcblx0XHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRcdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xuXHRcdFx0ZXhpc3RzT25EaXNrOiBib29sZWFuO1xuXHRcdH0sXG5cdCk6IGJvb2xlYW4ge1xuXHRcdGlmIChyZXYgPCB0aGlzLmNvbW1pdHRlZFJldmlzaW9uKSByZXR1cm4gZmFsc2U7XG5cdFx0Y29uc3QgY2hhbmdlZCA9XG5cdFx0XHRzZXJpYWxpemVEZXB0aERhdGEoc25hcHNob3QuZGF0YSkgIT09IHNlcmlhbGl6ZURlcHRoRGF0YSh0aGlzLmRhdGEpIHx8XG5cdFx0XHRzbmFwc2hvdC5sb2FkRXJyb3IgIT09IHRoaXMubG9hZEVycm9yIHx8XG5cdFx0XHRzbmFwc2hvdC5leGlzdHNPbkRpc2sgIT09IHRoaXMuZXhpc3RzT25EaXNrIHx8XG5cdFx0XHRzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzLmpvaW4oXCJcXG5cIikgIT09IHRoaXMuaW52YWxpZERlcHRoS2V5cy5qb2luKFwiXFxuXCIpO1xuXHRcdHRoaXMuY29tbWl0dGVkUmV2aXNpb24gPSByZXY7XG5cdFx0aWYgKCFjaGFuZ2VkKSByZXR1cm4gZmFsc2U7XG5cdFx0dGhpcy5kYXRhID0gc25hcHNob3QuZGF0YTtcblx0XHR0aGlzLmxvYWRFcnJvciA9IHNuYXBzaG90LmxvYWRFcnJvcjtcblx0XHR0aGlzLmludmFsaWREZXB0aEtleXMgPSBzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdHRoaXMuZXhpc3RzT25EaXNrID0gc25hcHNob3QuZXhpc3RzT25EaXNrO1xuXHRcdHRoaXMudmVyc2lvbisrO1xuXHRcdHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0dGhpcy5ub3RpZnkoKTtcblx0XHRyZXR1cm4gdHJ1ZTtcblx0fVxuXG5cdC8qKiBcdThCRkJcdTUzRDZcdTc4QzFcdTc2RDhcdTVGNTNcdTUyNERcdTUxODVcdTVCQjlcdUZGMDhcdTRFMERcdTVCNThcdTU3MjhcdThGRDRcdTU2REUgbnVsbFx1RkYwOVx1RkYxQklPIFx1OTUxOVx1OEJFRlx1NTQxMVx1NEUwQVx1NjI5Qlx1MzAwMiAqL1xuXHRwcml2YXRlIGFzeW5jIHJlYWRSYXcoKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYWRhcHRlcigpO1xuXHRcdGlmICghKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYWRhcHRlci5yZWFkKERBVEFfRklMRSk7XG5cdH1cblxuXHRwcml2YXRlIHNuYXBzaG90RnJvbVJhdyhyYXc6IHN0cmluZyB8IG51bGwpOiB7XG5cdFx0ZGF0YTogRGVwdGhEYXRhO1xuXHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcblx0XHRleGlzdHNPbkRpc2s6IGJvb2xlYW47XG5cdH0ge1xuXHRcdGlmIChyYXcgPT09IG51bGwpIHtcblx0XHRcdHJldHVybiB7IGRhdGE6IHt9LCBsb2FkRXJyb3I6IG51bGwsIGludmFsaWREZXB0aEtleXM6IFtdLCBleGlzdHNPbkRpc2s6IGZhbHNlIH07XG5cdFx0fVxuXHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0cmV0dXJuIHtcblx0XHRcdGRhdGE6IHBhcnNlZC5kYXRhLFxuXHRcdFx0bG9hZEVycm9yOiBwYXJzZWQuZXJyb3IsXG5cdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBwYXJzZWQuaW52YWxpZERlcHRoS2V5cyxcblx0XHRcdGV4aXN0c09uRGlzazogdHJ1ZSxcblx0XHR9O1xuXHR9XG5cblx0LyoqIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1OEJGQlx1NUU3Nlx1NjZGNFx1NjVCMFx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1RkYxQlx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1NEUzMlx1ODg0Q1x1OTYxRlx1NTIxN1x1MzAwMiAqL1xuXHRyZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0bGV0IGlvRXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0dHJ5IHtcblx0XHRcdFx0cmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHR9IGNhdGNoIChlKSB7XG5cdFx0XHRcdGlvRXJyb3IgPSBgXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gO1xuXHRcdFx0fVxuXHRcdFx0aWYgKGlvRXJyb3IpIHtcblx0XHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHtcblx0XHRcdFx0XHRkYXRhOiB7fSxcblx0XHRcdFx0XHRsb2FkRXJyb3I6IGlvRXJyb3IsXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHRcdFx0ZXhpc3RzT25EaXNrOiBmYWxzZSxcblx0XHRcdFx0fSk7XG5cdFx0XHRcdHJldHVybjtcblx0XHRcdH1cblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhyYXcpKTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgcmVidWlsZExvb2t1cENhY2hlKCk6IHZvaWQge1xuXHRcdHRoaXMubG9va3VwQ2FjaGUgPSBuZXcgTWFwKCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSB0aGlzLnZlcnNpb247XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2XHU1MTg1XHU2ODA3XHU5ODk4XHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4XHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NURGMlx1NTI2NVx1NzlCQlx1RkYwOVx1RkYxQmZpbGUgXHU0RTBEXHU1QjU4XHU1NzI4XHU2MjE2XHU2NUUwXHU2Q0Q1XHU4QkZCXHU1M0Q2XHU2NUY2XHU0RTNBXHU3QTdBXHU5NkM2XHU1NDA4XHUzMDAyICovXG5cdG5vcm1zRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBSZWFkb25seVNldDxzdHJpbmc+IHtcblx0XHRjb25zdCBjYWNoZWQgPSB0aGlzLm5vcm1DYWNoZS5nZXQocGF0aCk7XG5cdFx0aWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcblx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0aWYgKGZpbGUpIHtcblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRmb3IgKGNvbnN0IGggb2YgY2FjaGU/LmhlYWRpbmdzID8/IFtdKSB7XG5cdFx0XHRcdG5vcm1zLmFkZChub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZykpO1xuXHRcdFx0fVxuXHRcdH1cblx0XHR0aGlzLm5vcm1DYWNoZS5zZXQocGF0aCwgbm9ybXMpO1xuXHRcdHJldHVybiBub3Jtcztcblx0fVxuXG5cdC8qKiBcdTdCMTRcdThCQjBcdTUxODVcdTVCQjkvXHU3RjEzXHU1QjU4XHU1M0Q4XHU1MzE2XHU1NDBFXHU4QzAzXHU3NTI4XHVGRjBDXHU0RjdGXHU4QkU1XHU2NTg3XHU0RUY2XHU3Njg0XHU2ODA3XHU5ODk4XHU5NkM2XHU1NDA4XHU1OTMxXHU2NTQ4XHUzMDAyICovXG5cdGludmFsaWRhdGVOb3JtcyhwYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUocGF0aCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblx0fVxuXG5cdHByaXZhdGUgbG9va3VwRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBGaWxlTG9va3VwIHwgbnVsbCB7XG5cdFx0aWYgKHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uICE9PSB0aGlzLnZlcnNpb24pIHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0bGV0IGxvb2t1cCA9IHRoaXMubG9va3VwQ2FjaGUuZ2V0KHBhdGgpO1xuXHRcdGlmIChsb29rdXApIHJldHVybiBsb29rdXA7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIHJldHVybiBudWxsO1xuXHRcdGxvb2t1cCA9IGJ1aWxkTG9va3VwKGVudHJpZXMsIHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlLnNldChwYXRoLCBsb29rdXApO1xuXHRcdHJldHVybiBsb29rdXA7XG5cdH1cblxuXHQvKipcblx0ICogXHU2RTMyXHU2N0QzXHU1QzQyXHU2N0U1XHU4QkUyXHVGRjFBXHU2N0QwXHU2NTg3XHU0RUY2XHU0RTJEXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDIHRleHQgXHU3Njg0XHU3QjJDIG9jY3VycmVuY2UgXHU2QjIxXHU1MUZBXHU3M0IwXHU3Njg0XHU2REYxXHU1RUE2XHUzMDAyXG5cdCAqICoqXHU4QzAzXHU3NTI4XHU1OTUxXHU3RUE2XHVGRjFBdGV4dCBcdTVGQzVcdTk4N0JcdTY2MkZcdTk1MkVcdTdBN0FcdTk1RjRcdTdFQzhcdTUwM0MqKlx1RkYwOFx1NjI2Qlx1NjNDRlx1N0JBMVx1N0VCRlx1NzY4NCBub3JtYWxpemVkIFx1OEY5M1x1NTFGQVx1NjIxNlxuXHQgKiBcdTZFMzJcdTY3RDMgRE9NIFx1NzY4NCBub3JtYWxpemVXaGl0ZXNwYWNlKHRleHRDb250ZW50KVx1RkYwOVx1MjAxNFx1MjAxNFx1OEZEOVx1OTFDQ1x1NTNFQVx1NTA1QVx1N0E3QVx1NzY3RFx1ODlDNFx1ODMwM1x1NTMxNlx1RkYwQ1xuXHQgKiBcdTRFMERcdTUxOERcdThERDFcdTVCOUVcdTRGNTNcdTg5RTNcdTc4MDEvXHU1MjY1XHU4ODRDXHU1MTg1XHU2ODA3XHU4QkIwXHVGRjFBZGVjb2RlSHRtbEVudGl0aWVzIFx1NEUwRFx1NjYyRlx1NUU0Mlx1N0I0OVx1NTFGRFx1NjU3MFx1RkYwQ1xuXHQgKiBcdTVCRjlcdTVERjJcdTg5RTNcdTc4MDFcdTY1ODdcdTY3MkNcdTUxOERcdTg5RTNcdTRFMDBcdTZCMjFcdTRGMUFcdTYyOEEgYCZsdDtgIFx1NkUzMlx1NjdEM1x1NjU4N1x1NjcyQ1x1OTUxOVx1OEJFRlx1NTc0RFx1N0YyOVx1NjIxMCBgPGBcdUZGMDhcdTdFQzhcdTlBOENcdTk4NzlcdUZGMDlcdTMwMDJcblx0ICogXHU0RTI1XHU2ODNDXHU2MzA5IG9jY3VycmVuY2UgXHU1MzM5XHU5MTREXHUyMDE0XHUyMDE0djIgXHU1OTUxXHU3RUE2XHU2NjJGXHUzMDBDXHU2NUUwXHU1NDBFXHU3RjAwXHU5NTJFXHU1M0VBXHU2MzA3XHU3QjJDIDEgXHU2QjIxXHU1MUZBXHU3M0IwXHUzMDBEXHVGRjBDXG5cdCAqIFx1N0VERFx1NEUwRFx1ODBGRFx1NTE1Q1x1NUU5NVx1NjdEM1x1ODI3Mlx1NTQwQ1x1NjU4N1x1NjcyQ1x1NzY4NFx1NTE3Nlx1NEVENlx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKi9cblx0bG9va3VwRGVwdGgocGF0aDogc3RyaW5nLCB0ZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IERlcHRoIHwgbnVsbCB7XG5cdFx0Y29uc3QgbG9va3VwID0gdGhpcy5sb29rdXBGb3JQYXRoKHBhdGgpO1xuXHRcdGlmICghbG9va3VwKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBieU9jY3VycmVuY2UgPSBsb29rdXAuZ2V0KG5vcm1hbGl6ZVdoaXRlc3BhY2UodGV4dCkpO1xuXHRcdGlmICghYnlPY2N1cnJlbmNlKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYnlPY2N1cnJlbmNlLmdldChvY2N1cnJlbmNlKSA/PyBudWxsO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJFNVx1NjU4N1x1NEVGNlx1NEUyRFx1NEUwRSBoZWFkaW5nIFx1NjU4N1x1NjcyQyArIG9jY3VycmVuY2UgXHU1QkY5XHU1RTk0XHU3Njg0KipcdTVCOUVcdTk2NDVcdTVCNThcdTUwQThcdTk1MkUqKlx1MzAwMlxuXHQgKiBcdTZFMDVcdTUzNTVcdTkxQ0NcdTUzRUZcdTgwRkRcdThFQkFcdTc3NDBcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdTc2ODRcdTk1MkVcdUZGMDhcdTU5ODJcdTYyNEJcdTUxOTkgYGEgIGJgXHVGRjA5XHVGRjBDXHU1MTk5XHU1MTY1XHU3RjE2XHU4RjkxXHU2NUY2XHU1RkM1XHU5ODdCXG5cdCAqIFx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1MjAxNFx1MjAxNFx1NTQyNlx1NTIxOVx1NjZGNFx1NjVCMFx1NEYxQVx1NjVCMFx1NTg5RVx1NEUwMFx1NEUyQVx1NUU3M1x1ODg0Q1x1OTUyRVx1ODAwQ1x1NjVFN1x1OTUyRVx1OTc1OVx1OUVEOFx1NTkzMVx1NjU0OFx1MzAwMlxuXHQgKiBcdTYyN0VcdTRFMERcdTUyMzBcdTY1RjZcdThGRDRcdTU2REVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDhcdTY1QjBcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDJcblx0ICovXG5cdGNhbm9uaWNhbEtleShwYXRoOiBzdHJpbmcsIG5vcm1hbGl6ZWRUZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcik6IHN0cmluZyB7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHQvLyBcdTRFMEUgbG9va3VwRGVwdGggXHU1NDBDXHU0RTAwXHU1OTUxXHU3RUE2XHVGRjFBXHU4RjkzXHU1MTY1XHU1REYyXHU2NjJGXHU5NTJFXHU3QTdBXHU5NUY0XHU3RUM4XHU1MDNDXHVGRjBDXHU0RTBEXHU1MThEXHU0RThDXHU2QjIxXHU4OUM0XHU4MzAzXHU1MzE2XHUzMDAyXG5cdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uobm9ybWFsaXplZFRleHQpO1xuXHRcdGlmIChlbnRyaWVzKSB7XG5cdFx0XHRjb25zdCBub3JtcyA9IHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpO1xuXHRcdFx0Ly8gXHU2MzkyXHU1RThGXHU1NDBFXHU5MDREXHU1Mzg2XHVGRjFBXHU1OTFBXHU0RTJBXHU5NTJFXHU4OUM0XHU4MzAzXHU1MzE2XHU1MjMwXHU1NDBDXHU0RTAwXHU3NkVFXHU2ODA3XHU2NUY2XHU3RUQzXHU2NzlDXHU3ODZFXHU1QjlBXHU2MDI3XHVGRjBDXG5cdFx0XHQvLyBcdTRFMERcdTRGOURcdThENTZcdTVCRjlcdThDNjFcdTk1MkVcdTYzRDJcdTUxNjVcdTk4N0FcdTVFOEZcdUZGMDhcdTUxQjdcdTcwRURcdTUyQTBcdThGN0RcdThERUZcdTVGODRcdTRFMDBcdTgxRjRcdUZGMDlcdTMwMDJcblx0XHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpLnNvcnQoKSkge1xuXHRcdFx0XHRjb25zdCByZXNvbHZlZCA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRcdFx0aWYgKHJlc29sdmVkLnRleHQgPT09IG5vcm0gJiYgcmVzb2x2ZWQub2NjdXJyZW5jZSA9PT0gb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdHJldHVybiBrZXk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIGVudHJ5S2V5Rm9yKG5vcm0sIG9jY3VycmVuY2UpO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHU0RThCXHU1MkExXHVGRjA4XHU0RTMyXHU4ODRDXHVGRjA5XHVGRjFBXG5cdCAqICAxLiBcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTY3MDBcdTY1QjBcdTUxODVcdTVCQjlcdTVFNzZcdTg5RTNcdTY3OTBcdUZGMUJcblx0ICogIDIuIEpTT04gXHU2MzVGXHU1NzRGIFx1MjE5MiBcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdUZGMDhcdTdFRERcdTRFMERcdTc1MjhcdTdBN0FcdTZFMDVcdTUzNTVcdTg5ODZcdTc2RDZcdTUzOUZcdTY1ODdcdTRFRjZcdUZGMDlcdUZGMUJcblx0ICogIDMuIFx1NUU5NFx1NzUyOCBlZGl0c1x1RkYxQlx1N0VEM1x1Njc5Q1x1NEUwRVx1NzhDMVx1NzZEOFx1NEUwMFx1ODFGNFx1NjVGNlx1NEUwRFx1NTE5OVx1NzZEOFx1RkYxQlxuXHQgKiAgNC4gXHU1MTk5XHU3NkQ4XHU1NDBFXHU3NkY0XHU2M0E1XHU0RUU1XHU2NzAwXHU2NUIwXHU1MTg1XHU1QkI5XHU2M0QwXHU0RUE0XHU1RkVCXHU3MTY3XHUzMDAyXG5cdCAqL1xuXHRtdXRhdGUoXG5cdFx0ZWRpdHM6IFJlYWRvbmx5QXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+LFxuXHQpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRjb25zdCByYXcgPSBhd2FpdCB0aGlzLnJlYWRSYXcoKTtcblx0XHRcdGxldCBiYXNlOiBEZXB0aERhdGEgPSB7fTtcblx0XHRcdGlmIChyYXcgIT09IG51bGwpIHtcblx0XHRcdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRcdFx0aWYgKHBhcnNlZC5lcnJvcikge1xuXHRcdFx0XHRcdHJldHVybiB7XG5cdFx0XHRcdFx0XHRvazogZmFsc2UsXG5cdFx0XHRcdFx0XHRjaGFuZ2VkOiBmYWxzZSxcblx0XHRcdFx0XHRcdGVycm9yOiBgcmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwOCR7cGFyc2VkLmVycm9yfVx1RkYwOVx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NjIxNlx1NTIyMFx1OTY2NFx1OEJFNVx1NjU4N1x1NEVGNlx1MzAwMmAsXG5cdFx0XHRcdFx0fTtcblx0XHRcdFx0fVxuXHRcdFx0XHRiYXNlID0gY2xvbmVEZXB0aERhdGEocGFyc2VkLmRhdGEpO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0YmFzZSA9IGVtcHR5UmVjb3JkPFJlY29yZDxzdHJpbmcsIHVua25vd24+PigpO1xuXHRcdFx0fVxuXHRcdFx0YXBwbHlFZGl0cyhiYXNlLCBlZGl0cyk7XG5cdFx0XHRjb25zdCBzZXJpYWxpemVkID0gc2VyaWFsaXplRGVwdGhEYXRhKGJhc2UpO1xuXHRcdFx0aWYgKHJhdyAhPT0gbnVsbCAmJiBzZXJpYWxpemVkID09PSByYXcpIHtcblx0XHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHJhdykpO1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGF3YWl0IHRoaXMuYWRhcHRlcigpLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplZCk7XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcoc2VyaWFsaXplZCkpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKiBcdTY1ODdcdTRFRjYvXHU2NTg3XHU0RUY2XHU1OTM5XHU5MUNEXHU1NDdEXHU1NDBEXHVGRjFBXHU1NDBDXHU2QjY1XHU2NkY0XHU2NUIwXHU2RTA1XHU1MzU1XHU0RTJEXHU3Njg0XHU4REVGXHU1Rjg0XHU5NTJFXHUzMDAyICovXG5cdHJlbmFtZVBhdGgob2xkUGF0aDogc3RyaW5nLCBuZXdQYXRoOiBzdHJpbmcpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRjb25zdCByYXcgPSBhd2FpdCB0aGlzLnJlYWRSYXcoKTtcblx0XHRcdGlmIChyYXcgPT09IG51bGwpIHtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdFx0aWYgKHBhcnNlZC5lcnJvcikge1xuXHRcdFx0XHQvLyBcdTYzNUZcdTU3NEZcdTY1ODdcdTRFRjZcdTRFMERcdTc4QjBcdUZGMUFcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTU0MEVcdTY3NjFcdTc2RUVcdTRFQ0RcdTU3MjhcdTY1RTdcdThERUZcdTVGODRcdUZGMENcdTYyMTBcdTRFM0FcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTUzRUZcdTZFMDVcdTc0MDZcdTMwMDJcblx0XHRcdFx0cmV0dXJuIHsgb2s6IGZhbHNlLCBjaGFuZ2VkOiBmYWxzZSwgZXJyb3I6IHBhcnNlZC5lcnJvciB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgcmVtYXBwZWQgPSByZW1hcFBhdGgocGFyc2VkLmRhdGEsIG9sZFBhdGgsIG5ld1BhdGgpO1xuXHRcdFx0aWYgKHJlbWFwcGVkID09PSBwYXJzZWQuZGF0YSkge1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHNlcmlhbGl6ZWQgPSBzZXJpYWxpemVEZXB0aERhdGEocmVtYXBwZWQpO1xuXHRcdFx0YXdhaXQgdGhpcy5hZGFwdGVyKCkud3JpdGUoREFUQV9GSUxFLCBzZXJpYWxpemVkKTtcblx0XHRcdHRoaXMubm9ybUNhY2hlLmRlbGV0ZShvbGRQYXRoKTtcblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhzZXJpYWxpemVkKSk7XG5cdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogdHJ1ZSB9O1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYxQUpTT04gXHU5MUNDXHU2NzA5XHU4QkIwXHU1RjU1XHVGRjBDXHU0RjQ2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU2MjE2XHU2NTg3XHU0RUY2XHU1MTg1XHU2MjdFXHU0RTBEXHU1MjMwXHU1QkY5XHU1RTk0XHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqIFx1NEY5RFx1OEQ1NiBtZXRhZGF0YUNhY2hlXHVGRjFCXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHU3Njg0XHU2NTg3XHU0RUY2XHU0RTBEXHU1MjI0XHU2QjdCXHU1MjExXHUyMDE0XHUyMDE0XG5cdCAqIFx1NTNFQVx1NjcwOVx1Nzg2RVx1NUI5QVx1NjI2Qlx1NEUwRFx1NTIzMFx1NjgwN1x1OTg5OFx1NjI0RFx1N0I5NyBtaXNzaW5nLWhlYWRpbmdcdTMwMDJcblx0ICovXG5cdGNvbGxlY3RJbnZhbGlkRW50cmllcygpOiBJbnZhbGlkRW50cnlbXSB7XG5cdFx0Y29uc3Qgb3V0OiBJbnZhbGlkRW50cnlbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKHRoaXMuZGF0YSkpIHtcblx0XHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0XHRvdXQucHVzaCh7IHBhdGgsIGtleSwgZGVwdGgsIHJlYXNvbjogXCJtaXNzaW5nLWZpbGVcIiB9KTtcblx0XHRcdFx0fVxuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRpZiAoIWNhY2hlKSBjb250aW51ZTsgLy8gXHU3RjEzXHU1QjU4XHU2NzJBXHU1QzMxXHU3RUVBXHVGRjFBXHU0RTBCXHU2QjIxXHU2MjUzXHU1RjAwXHU4QkJFXHU3RjZFXHU5ODc1XHU1MThEXHU3NzBCXHUzMDAyXG5cdFx0XHRjb25zdCBoZWFkaW5ncyA9IChjYWNoZS5oZWFkaW5ncyA/PyBbXSkgYXMgSGVhZGluZ0NhY2hlW107XG5cdFx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQoaGVhZGluZ3MubWFwKChoKSA9PiBub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZykpKTtcblx0XHRcdGNvbnN0IG1heE9jY3VycmVuY2UgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdFx0Zm9yIChjb25zdCBoIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZyk7XG5cdFx0XHRcdG1heE9jY3VycmVuY2Uuc2V0KG5vcm0sIChtYXhPY2N1cnJlbmNlLmdldChub3JtKSA/PyAwKSArIDEpO1xuXHRcdFx0fVxuXHRcdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdFx0Y29uc3QgeyB0ZXh0LCBvY2N1cnJlbmNlIH0gPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0XHRcdGNvbnN0IGF2YWlsYWJsZSA9IG1heE9jY3VycmVuY2UuZ2V0KHRleHQpID8/IDA7XG5cdFx0XHRcdGlmIChhdmFpbGFibGUgPCBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0b3V0LnB1c2goeyBwYXRoLCBrZXksIGRlcHRoLCByZWFzb246IFwibWlzc2luZy1oZWFkaW5nXCIgfSk7XG5cdFx0XHRcdH1cblx0XHRcdH1cblx0XHR9XG5cdFx0cmV0dXJuIG91dDtcblx0fVxuXG5cdC8qKiBcdTRFMDBcdTk1MkVcdTZFMDVcdTc0MDZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMUFcdThENzAgbXV0YXRlIFx1NTQwOFx1NUU3Nlx1NkQ0MVx1N0EwQlx1RkYwQ1x1NTNFQVx1NTIyMFx1OTY2NFx1Nzg2RVx1OEJBNFx1NzY4NFx1NTkzMVx1NjU0OFx1OTUyRVx1MzAwMiAqL1xuXHRjbGVhbnVwSW52YWxpZEVudHJpZXMoKTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRjb25zdCBpbnZhbGlkID0gdGhpcy5jb2xsZWN0SW52YWxpZEVudHJpZXMoKTtcblx0XHRpZiAoaW52YWxpZC5sZW5ndGggPT09IDApIHJldHVybiBQcm9taXNlLnJlc29sdmUoeyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfSk7XG5cdFx0cmV0dXJuIHRoaXMubXV0YXRlKFxuXHRcdFx0aW52YWxpZC5tYXAoKGVudHJ5KSA9PiAoeyBwYXRoOiBlbnRyeS5wYXRoLCBrZXk6IGVudHJ5LmtleSwgZGVwdGg6IG51bGwgfSkpLFxuXHRcdCk7XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1OEZDMVx1NzlGQlx1RkYxQVx1NjI2Qlx1NjNDRlx1NTE2OCB2YXVsdCBcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1RkYwQ1x1NzUxRlx1NjIxMFx1NkUwNVx1NTM1NVx1Njc2MVx1NzZFRVx1RkYxQlxuICogXHU3ODZFXHU4QkE0XHU1NDBFXHU1OTA3XHU0RUZEXHU1MzlGXHU2NTg3XHU0RUY2XHUzMDAxXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHUzMDAxXHU2MjhBXHU2NzYxXHU3NkVFXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblx1MzAwMlxuICogXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU1NzI4IHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NSByZWFkaW5nLWRlcHRoLWJhY2t1cC88XHU2NUY2XHU5NUY0XHU2MjMzPi8gXHU0RTBCXHVGRjBDXHU0RkREXHU3NTU5XHU1MzlGXHU4REVGXHU1Rjg0XHU3RUQzXHU2Nzg0XHUzMDAyXG4gKlxuICogXHU1MTczXHU5NTJFXHU2QjYzXHU3ODZFXHU2MDI3XHU3RUE2XHU2NzVGXHVGRjA4cmV2aWV3ZXIgXHU1OTBEXHU3M0IwXHU1NDBFXHU0RkVFXHU1OTBEXHVGRjA5XHVGRjFBXG4gKiAgLSBcdTU5MDdcdTRFRkRcdTRFMEVcdTY1MzlcdTUxOTlcdTVGQzVcdTk4N0JcdThCRkJcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdUZGMDhcdTUzNTVcdTZCMjFcdThCRkJcdTUzRDZcdUZGMDlcdUZGMENcdTU0MjZcdTUyMTlcdTU5MDdcdTRFRkRcdTRFMERcdTY2MkZcdTg4QUJcdTY1MzlcdTUyNERcdTc2ODRcdTc3MUZcdThFQUJcdUZGMUJcbiAqICAtIHJlbW92ZWRLZXlzIFx1NTNFQVx1NTcyOCB2YXVsdC5tb2RpZnkgXHU2MjEwXHU1MjlGXHU1NDBFXHU4QkIwXHU1RjU1XHVGRjBDXHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHU3Njg0XHU2NzYxXHU3NkVFXHU3RUREXHU0RTBEXHU4RkRCXHU2RTA1XHU1MzU1XHVGRjFCXG4gKiAgLSBcdTYyNkJcdTYzQ0ZcdUZGMDhkcnktcnVuXHVGRjA5XHU0RTBFXHU2MjY3XHU4ODRDXHU0RTRCXHU5NUY0XHU2NTg3XHU0RUY2XHU1M0VGXHU4MEZEXHU4OEFCXHU3RjE2XHU4RjkxXHVGRjFBXHU2MjY3XHU4ODRDXHU2NUY2XHU1QkY5XHU2QkNGXHU0RTJBXHU2NTg3XHU0RUY2XHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHVGRjBDXG4gKiAgICBcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTRFMEUgZHJ5LXJ1biBcdTU0N0RcdTRFMkRcdTRFMERcdTRFMDBcdTgxRjRcdTc2ODRcdTY3NjFcdTc2RUVcdThERjNcdThGQzdcdTVFNzZcdTYyQTVcdTU0NEFcdUZGMUJcbiAqICAtIFx1NjI2Qlx1NjNDRlx1NUZDNVx1OTg3Qlx1NjM5Mlx1OTY2NFx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1ODFFQVx1OEVBQlx1RkYwQ1x1NTQyNlx1NTIxOVx1NEU4Q1x1NkIyMVx1OEZDMVx1NzlGQlx1NEYxQVx1NjUzOVx1NTE5OVx1NjVFN1x1NTkwN1x1NEVGRFx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgU2Nhbk1hdGNoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgc2NhbkNsZWFuSGVhZGluZ3MsIHNjYW5NaWdyYXRpb25UYWdzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuZXhwb3J0IHsgc2Nhbk1pZ3JhdGlvblRhZ3MgfSBmcm9tIFwiLi9tYXJrZG93bi1zY2FuXCI7XG5pbXBvcnQgdHlwZSB7IE1pZ3JhdGlvblRhZ0hpdCB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcblxuZXhwb3J0IGNvbnN0IEJBQ0tVUF9ST09UID0gXCJyZWFkaW5nLWRlcHRoLWJhY2t1cFwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkNvbGxpc2lvbiB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdC8qKiBcdThCRTVcdTk1MkVcdTYzMDlcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdThCRURcdTRFNDlcdTRGMUFcdTdFRDFcdTUyMzBcdTc2ODRcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTMwMDIgKi9cblx0YmFzZTogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uU2NhbiB7XG5cdGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdO1xuXHQvKiogXHU2NzA5XHU1NDdEXHU0RTJEXHU2ODA3XHU3QjdFXHU3Njg0XHU2NTg3XHU0RUY2XHU2NTcwXHUzMDAyICovXG5cdGZpbGVDb3VudDogbnVtYmVyO1xuXHRpbnRlbnNpdmVDb3VudDogbnVtYmVyO1xuXHRza2ltQ291bnQ6IG51bWJlcjtcblx0bWF0Y2hlczogU2Nhbk1hdGNoW107XG5cdC8qKiBcdTRGMUFcdTRFMEVcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdTY0OUVcdTk1MkVcdTc2ODRcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdUZGMDh4I04gXHU1NDBDXHU2NUY2XHU2NjJGIHggXHU3Njg0XHU3QjJDIE4gXHU2QjIxXHU0RTBFXHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHVGRjA5XHUyMDE0XHUyMDE0XHU1NDA4XHU1RTc2XHU2NUY2XHU4REYzXHU4RkM3XHUzMDAyICovXG5cdGNvbGxpc2lvbnM6IE1pZ3JhdGlvbkNvbGxpc2lvbltdO1xufVxuXG4vKiogXHU2MjZCXHU2M0NGXHU1MTY4IHZhdWx0IFx1NzY4NFx1OEZDMVx1NzlGQlx1NTAxOVx1OTAwOVx1MzAwMlx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1NzY4NFx1NjU4N1x1NEVGNlx1OTc1OVx1OUVEOFx1OERGM1x1OEZDN1x1RkYxQlx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1NkMzOFx1NEUwRFx1NjI2Qlx1NjNDRlx1MzAwMiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNjYW5WYXVsdEZvck1pZ3JhdGlvbihhcHA6IEFwcCk6IFByb21pc2U8TWlncmF0aW9uU2Nhbj4ge1xuXHRjb25zdCBoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSA9IFtdO1xuXHRjb25zdCBmaWxlcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXHQvLyBcdTYyNkJcdTYzQ0ZcdTk2MzZcdTZCQjVcdTVDMzFcdTdGMTNcdTVCNThcdTUxODVcdTVCQjlcdUZGMUFcdTY0OUVcdTk1MkVcdTY4QzBcdTZENEJcdTRFMEVcdTk1MkVcdTkxQ0RcdTY2MjBcdTVDMDRcdTkwRkRcdTg5ODFcdTc1MjhcdUZGMENcdTkwN0ZcdTUxNERcdTRFOENcdTZCMjFcdThCRkJcdTUzRDZcdTMwMDJcblx0Y29uc3QgY29udGVudHNCeVBhdGggPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuXHRmb3IgKGNvbnN0IGZpbGUgb2YgYXBwLnZhdWx0LmdldE1hcmtkb3duRmlsZXMoKSkge1xuXHRcdGlmIChmaWxlLnBhdGggPT09IEJBQ0tVUF9ST09UIHx8IGZpbGUucGF0aC5zdGFydHNXaXRoKGAke0JBQ0tVUF9ST09UfS9gKSkge1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGxldCBjb250ZW50OiBzdHJpbmc7XG5cdFx0dHJ5IHtcblx0XHRcdGNvbnRlbnQgPSBhd2FpdCBhcHAudmF1bHQucmVhZChmaWxlKTtcblx0XHR9IGNhdGNoIHtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRjb25zdCBmaWxlSGl0cyA9IHNjYW5NaWdyYXRpb25UYWdzKGNvbnRlbnQsIGZpbGUucGF0aCk7XG5cdFx0aWYgKGZpbGVIaXRzLmxlbmd0aCA+IDApIHtcblx0XHRcdGhpdHMucHVzaCguLi5maWxlSGl0cyk7XG5cdFx0XHRmaWxlcy5hZGQoZmlsZS5wYXRoKTtcblx0XHRcdGNvbnRlbnRzQnlQYXRoLnNldChmaWxlLnBhdGgsIGNvbnRlbnQpO1xuXHRcdH1cblx0fVxuXHRsZXQgaW50ZW5zaXZlQ291bnQgPSAwO1xuXHRsZXQgc2tpbUNvdW50ID0gMDtcblx0Y29uc3QgbWF0Y2hlczogU2Nhbk1hdGNoW10gPSBbXTtcblx0Zm9yIChjb25zdCBoaXQgb2YgaGl0cykge1xuXHRcdGlmIChoaXQuZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIGludGVuc2l2ZUNvdW50Kys7XG5cdFx0ZWxzZSBza2ltQ291bnQrKztcblx0XHRtYXRjaGVzLnB1c2goeyBwYXRoOiBoaXQucGF0aCwga2V5OiBoaXQua2V5LCBkZXB0aDogaGl0LmRlcHRoIH0pO1xuXHR9XG5cdC8vIFx1NjQ5RVx1OTUyRVx1NjhDMFx1NkQ0Qlx1RkYxQVx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1OTUyRSB4I04gXHU3Njg0ICNOIFx1Njc2NVx1ODFFQVx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1MzAwMVx1NEUxNFx1NjU4N1x1NEVGNlx1NEUyRFx1OEZEOFx1NUI1OFx1NTcyOFx1NUI1N1x1OTc2Mlx1NTQwQ1x1NTQwRFx1NjgwN1x1OTg5OFx1NjVGNlx1RkYwQ1xuXHQvLyBcdTZEODhcdTZCNjdcdTg5QzRcdTUyMTlcdUZGMDhcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdTRGMThcdTUxNDhcdUZGMDlcdThCQTlcdTVCODNcdTZDMzhcdThGRENcdTdFRDFcdTUyMzAgeFx1MjAxNFx1MjAxNFx1NTE5OVx1NTE2NVx1NTM3M1x1OTUxOVx1N0VEMVx1RkYwQ1x1NUZDNVx1OTg3Qlx1OERGM1x1OEZDN1x1MzAwMlxuXHQvLyBcdTU0N0RcdTRFMkRcdTY3MkNcdThFQUJcdTVDMzFcdTY2MkZcdTkwQTNcdTRFMkFcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdUZGMDhrZXlGcm9tT2NjdXJyZW5jZT1mYWxzZVx1RkYwOVx1NjVGNlx1NjVFMFx1NkI2N1x1NEU0OVx1RkYwQ1x1NEUwRFx1N0I5N1x1NjQ5RVx1OTUyRVx1MzAwMlxuXHRjb25zdCBjb2xsaXNpb25zOiBNaWdyYXRpb25Db2xsaXNpb25bXSA9IFtdO1xuXHRjb25zdCBzdWZmaXhSZSA9IC9eKC4qKSMoXFxkKykkLztcblx0Zm9yIChjb25zdCBmaWxlUGF0aCBvZiBmaWxlcykge1xuXHRcdGNvbnN0IGZpbGVIaXRzID0gaGl0cy5maWx0ZXIoKGgpID0+IGgucGF0aCA9PT0gZmlsZVBhdGgpO1xuXHRcdGNvbnN0IGNvbnRlbnQgPSBjb250ZW50c0J5UGF0aC5nZXQoZmlsZVBhdGgpO1xuXHRcdGlmICh0eXBlb2YgY29udGVudCAhPT0gXCJzdHJpbmdcIikgY29udGludWU7XG5cdFx0Y29uc3QgbGl0ZXJhbE5vcm1zID0gbmV3IFNldChcblx0XHRcdHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpLm1hcCgocm93KSA9PiByb3cuY2xlYW5Ob3JtYWxpemVkKSxcblx0XHQpO1xuXHRcdGZvciAoY29uc3QgaGl0IG9mIGZpbGVIaXRzKSB7XG5cdFx0XHRpZiAoIWhpdC5rZXlGcm9tT2NjdXJyZW5jZSkgY29udGludWU7XG5cdFx0XHRjb25zdCBtID0gc3VmZml4UmUuZXhlYyhoaXQua2V5KTtcblx0XHRcdGlmICghbSkgY29udGludWU7XG5cdFx0XHRpZiAobGl0ZXJhbE5vcm1zLmhhcyhoaXQua2V5KSkge1xuXHRcdFx0XHRjb2xsaXNpb25zLnB1c2goe1xuXHRcdFx0XHRcdHBhdGg6IGhpdC5wYXRoLFxuXHRcdFx0XHRcdGtleTogaGl0LmtleSxcblx0XHRcdFx0XHRiYXNlOiBtWzFdLFxuXHRcdFx0XHRcdG9jY3VycmVuY2U6IHBhcnNlSW50KG1bMl0sIDEwKSxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cdHJldHVybiB7XG5cdFx0aGl0cyxcblx0XHRmaWxlQ291bnQ6IGZpbGVzLnNpemUsXG5cdFx0aW50ZW5zaXZlQ291bnQsXG5cdFx0c2tpbUNvdW50LFxuXHRcdG1hdGNoZXMsXG5cdFx0Y29sbGlzaW9ucyxcblx0fTtcbn1cblxuZnVuY3Rpb24gdGltZXN0YW1wKCk6IHN0cmluZyB7XG5cdGNvbnN0IGQgPSBuZXcgRGF0ZSgpO1xuXHRjb25zdCBwYWQgPSAobjogbnVtYmVyKTogc3RyaW5nID0+IFN0cmluZyhuKS5wYWRTdGFydCgyLCBcIjBcIik7XG5cdHJldHVybiAoXG5cdFx0YCR7ZC5nZXRGdWxsWWVhcigpfSR7cGFkKGQuZ2V0TW9udGgoKSArIDEpfSR7cGFkKGQuZ2V0RGF0ZSgpKX1gICtcblx0XHRgLSR7cGFkKGQuZ2V0SG91cnMoKSl9JHtwYWQoZC5nZXRNaW51dGVzKCkpfSR7cGFkKGQuZ2V0U2Vjb25kcygpKX1gXG5cdCk7XG59XG5cbmludGVyZmFjZSBBZGFwdGVyV2l0aElPIHtcblx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHR3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG5cdG1rZGlyKHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uQXBwbHlSZXN1bHQge1xuXHRiYWNrdXBEaXI6IHN0cmluZztcblx0YmFja2VkVXBGaWxlczogbnVtYmVyO1xuXHRtb2RpZmllZEZpbGVzOiBudW1iZXI7XG5cdHJlbW92ZWRUYWdzOiBudW1iZXI7XG5cdC8qKiBcdTY4MDdcdTdCN0VcdTYyMTBcdTUyOUZcdTUyMjBcdTk2NjRcdTc2ODRcdTg4NENcdUZGMUFgJHtwYXRofToke2xpbmV9YFx1RkYwQ1x1NEY5Qlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1N0NCRVx1Nzg2RVx1OEZDN1x1NkVFNFx1MzAwMiAqL1xuXHRyZW1vdmVkS2V5czogU2V0PHN0cmluZz47XG5cdC8qKiBcdTUyMjBcdTk2NjRcdTYyMTBcdTUyOUZcdTc2ODRcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdUZGMDhcdTc1MjhcdTRFOEVcdTU0MDhcdTVFNzZcdTZFMDVcdTUzNTVcdUZGMUJcdTg4NENcdTUzRjdcdTRFMEVcdTk1MkVcdTYzMDlcdTYyNjdcdTg4NENcdTY1RjZcdTc2ODRcdTY1ODdcdTRFRjZcdTcyQjZcdTYwMDFcdThCQTFcdTdCOTdcdUZGMDlcdTMwMDIgKi9cblx0YXBwbGllZEhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdO1xuXHQvKiogXHU2MjY3XHU4ODRDXHU2NUY2XHU1NDA0XHU2NTg3XHU0RUY2XHU3Njg0XHU2NUIwXHU5QzlDXHU1MTg1XHU1QkI5XHVGRjA4XHU4RkMxXHU3OUZCXHU1MjREXHU1RkVCXHU3MTY3XHVGRjBDXHU3NTI4XHU0RThFXHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU4QkExXHU3Qjk3XHVGRjFCXHU0RUM1XHU1NDJCXHU1QjlFXHU5NjQ1XHU1M0MyXHU0RTBFXHU1OTA0XHU3NDA2XHU3Njg0XHU2NTg3XHU0RUY2XHVGRjA5XHUzMDAyICovXG5cdGZyZXNoQ29udGVudHM6IE1hcDxzdHJpbmcsIHN0cmluZz47XG5cdC8qKiBcdTY1MzlcdTUxOTlcdTYyMTBcdTUyOUZcdTU0MEVcdTU0MDRcdTY1ODdcdTRFRjZcdTc2ODRcdTY3MDBcdTdFQzhcdTUxODVcdTVCQjlcdUZGMDhcdTc1MjhcdTRFOEVcdTYzMDlcdTY3MDBcdTdFQzhcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdThCQTFcdTdCOTdcdTU0MDhcdTVFNzZcdTk1MkVcdUZGMDlcdTMwMDIgKi9cblx0ZmluYWxDb250ZW50czogTWFwPHN0cmluZywgc3RyaW5nPjtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1NjUzOVx1NTJBOFx1NUJGQ1x1ODFGNFx1OERGM1x1OEZDN1x1NzY4NFx1Njc2MVx1NzZFRVx1NjU3MFx1MzAwMiAqL1xuXHRzdGFsZVNraXBwZWQ6IG51bWJlcjtcblx0ZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1OTAxMFx1N0VBN1x1NTIxQlx1NUVGQVx1NzZFRVx1NUY1NVx1RkYxQVx1NEUwRFx1NEY5RFx1OEQ1NiBhZGFwdGVyLm1rZGlyIFx1NjYyRlx1NTQyNlx1OTAxMlx1NUY1Mlx1NzY4NFx1NUI5RVx1NzNCMFx1N0VDNlx1ODI4Mlx1MzAwMiAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sIHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBwYXJ0cyA9IHBhdGguc3BsaXQoXCIvXCIpLmZpbHRlcigocCkgPT4gcC5sZW5ndGggPiAwKTtcblx0bGV0IGN1cnJlbnQgPSBcIlwiO1xuXHRmb3IgKGNvbnN0IHBhcnQgb2YgcGFydHMpIHtcblx0XHRjdXJyZW50ID0gY3VycmVudC5sZW5ndGggPT09IDAgPyBwYXJ0IDogYCR7Y3VycmVudH0vJHtwYXJ0fWA7XG5cdFx0aWYgKCEoYXdhaXQgYWRhcHRlci5leGlzdHMoY3VycmVudCkpKSB7XG5cdFx0XHRhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cnJlbnQpO1xuXHRcdH1cblx0fVxufVxuXG4vKiogXHU0RTI0XHU0RTJBXHU1NDdEXHU0RTJEXHU2NjJGXHU1NDI2XHU2MzA3XHU1NDExXHU1NDBDXHU0RTAwXHU2NzYxXHU4RkMxXHU3OUZCXHU2NzYxXHU3NkVFXHVGRjA4XHU4ODRDXHU1M0Y3ICsgXHU2REYxXHU1RUE2ICsgXHU5NTJFXHVGRjA5XHUzMDAyICovXG5mdW5jdGlvbiBzYW1lSGl0KGE6IE1pZ3JhdGlvblRhZ0hpdCwgYjogTWlncmF0aW9uVGFnSGl0KTogYm9vbGVhbiB7XG5cdHJldHVybiBhLmxpbmUgPT09IGIubGluZSAmJiBhLmRlcHRoID09PSBiLmRlcHRoICYmIGEua2V5ID09PSBiLmtleSAmJiBhLnJhd0xpbmUgPT09IGIucmF3TGluZTtcbn1cblxuLyoqXG4gKiBcdTYyNjdcdTg4NENcdThGQzFcdTc5RkJcdTc2ODRcdTY1ODdcdTRFRjZcdTRGQTdcdTY0Q0RcdTRGNUNcdUZGMUFcdTU5MDdcdTRFRkQgXHUyMTkyIFx1OTAxMFx1NjU4N1x1NEVGNlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1ODg0Q1x1NUMzRVx1MzAwMlxuICogXHU2QkNGXHU0RTJBXHU2NTg3XHU0RUY2XHU1M0VBXHU4QkZCXHU0RTAwXHU2QjIxXHVGRjFBXHU1OTA3XHU0RUZEXHU3Njg0XHU1RkVCXHU3MTY3XHU0RTBFXHU2NTM5XHU1MTk5XHU3Njg0XHU1RTk1XHU2NzJDXHU2NjJGXHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHVGRjBDXG4gKiBcdTRFMERcdTVCNThcdTU3MjhcdTMwMENcdTU5MDdcdTRFRkQgQSBcdTcyNDhcdTY3MkNcdTMwMDFcdTUxOTlcdTUxNjUgQiBcdTcyNDhcdTY3MkNcdTMwMERcdTc2ODRcdTdBOTdcdTUzRTNcdTMwMDJcbiAqIFx1OEZENFx1NTZERVx1OTUxOVx1OEJFRlx1NTIxN1x1ODg2OFx1ODAwQ1x1NEUwRFx1NjYyRlx1NjI5Qlx1NTFGQVx1MjAxNFx1MjAxNFx1OTBFOFx1NTIwNlx1NjU4N1x1NEVGNlx1NTkzMVx1OEQyNVx1NjVGNlx1NTE3Nlx1NEY1OVx1NjU4N1x1NEVGNlx1N0VFN1x1N0VFRFx1RkYxQlxuICogXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU3NTMxIG1haW4udHMgXHU3NTI4IGFwcGxpZWRIaXRzIFx1NjI2N1x1ODg0Q1x1MzAwMlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3ZlVGFnc1dpdGhCYWNrdXAoXG5cdGFwcDogQXBwLFxuXHRoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcbik6IFByb21pc2U8TWlncmF0aW9uQXBwbHlSZXN1bHQ+IHtcblx0Ly8gU0FGRVRZOiBcdTRFMEUgZGF0YS1zdG9yZSBcdTc2RjhcdTU0MENcdUZGMENhZGFwdGVyIFx1NzY4NCBleGlzdHMvcmVhZC93cml0ZS9ta2RpciBcdTY2MkZcblx0Ly8gXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2IEFQSVx1RkYxQm1rZGlyIFx1NzUyOFx1NEU4RVx1NTIxQlx1NUVGQVx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1MzAwMlxuXHRjb25zdCBhZGFwdGVyID0gYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyBBZGFwdGVyV2l0aElPO1xuXHRjb25zdCBiYWNrdXBEaXIgPSBgJHtCQUNLVVBfUk9PVH0vJHt0aW1lc3RhbXAoKX1gO1xuXHRjb25zdCByZXN1bHQ6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0ID0ge1xuXHRcdGJhY2t1cERpcixcblx0XHRiYWNrZWRVcEZpbGVzOiAwLFxuXHRcdG1vZGlmaWVkRmlsZXM6IDAsXG5cdFx0cmVtb3ZlZFRhZ3M6IDAsXG5cdFx0cmVtb3ZlZEtleXM6IG5ldyBTZXQ8c3RyaW5nPigpLFxuXHRcdGFwcGxpZWRIaXRzOiBbXSxcblx0XHRmcmVzaENvbnRlbnRzOiBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpLFxuXHRcdGZpbmFsQ29udGVudHM6IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCksXG5cdFx0c3RhbGVTa2lwcGVkOiAwLFxuXHRcdGVycm9yczogW10sXG5cdH07XG5cblx0Y29uc3QgYnlQYXRoID0gbmV3IE1hcDxzdHJpbmcsIE1pZ3JhdGlvblRhZ0hpdFtdPigpO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKCFieVBhdGguaGFzKGhpdC5wYXRoKSkgYnlQYXRoLnNldChoaXQucGF0aCwgW10pO1xuXHRcdGJ5UGF0aC5nZXQoaGl0LnBhdGgpPy5wdXNoKGhpdCk7XG5cdH1cblxuXHRmb3IgKGNvbnN0IFtwYXRoLCBmaWxlSGl0c10gb2YgYnlQYXRoKSB7XG5cdFx0YXdhaXQgYXBwbHlUb0ZpbGUoYXBwLCBhZGFwdGVyLCBiYWNrdXBEaXIsIHBhdGgsIGZpbGVIaXRzLCByZXN1bHQpO1xuXHR9XG5cdHJldHVybiByZXN1bHQ7XG59XG5cbi8qKiBcdTU5MDRcdTc0MDZcdTUzNTVcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMUFcdThCRkJcdTUzRDZcdTRFMDBcdTZCMjEgXHUyMTkyIFx1OTFDRFx1NjI2Qlx1NjgyMVx1OUE4QyBcdTIxOTIgXHU1OTA3XHU0RUZEIFx1MjE5MiBcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTMwMDJcdTk1MTlcdThCRUZcdTUzRUFcdTUxNjUgcmVzdWx0XHVGRjBDXHU0RTBEXHU2MjlCXHU1MUZBXHUzMDAyICovXG5hc3luYyBmdW5jdGlvbiBhcHBseVRvRmlsZShcblx0YXBwOiBBcHAsXG5cdGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sXG5cdGJhY2t1cERpcjogc3RyaW5nLFxuXHRwYXRoOiBzdHJpbmcsXG5cdGZpbGVIaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcblx0cmVzdWx0OiBNaWdyYXRpb25BcHBseVJlc3VsdCxcbik6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBmaWxlID0gYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0aWYgKCFmaWxlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU4REYzXHU4RkM3YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0Ly8gXHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHVGRjFBXHU1OTA3XHU0RUZEXHU0RTBFXHU2NTM5XHU1MTk5XHU1MTcxXHU3NTI4XHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHU1RkVCXHU3MTY3XHUzMDAyXG5cdGxldCBjb250ZW50OiBzdHJpbmc7XG5cdHRyeSB7XG5cdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUgYXMgVEZpbGUpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlcdUZGMENcdThERjNcdThGQzdgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHQvLyBkcnktcnVuIFx1NEU0Qlx1NTQwRVx1NjU4N1x1NEVGNlx1NTNFRlx1ODBGRFx1ODhBQlx1N0YxNlx1OEY5MVx1OEZDN1x1RkYxQVx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1RkYwQ1x1OTAxMFx1Njc2MVx1NkJENFx1NUJGOVx1MzAwMlxuXHQvLyBcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTdGM0EvXHU1M0Q4XHU3Njg0XHU2NzYxXHU3NkVFXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MjIwXHU2ODA3XHU3QjdFXHU0RTVGXHU0RTBEXHU4RkRCXHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFCXG5cdC8vIFx1NEUwMFx1ODFGNFx1Njc2MVx1NzZFRVx1NzY4NFx1ODg0Q1x1NTNGN1x1MzAwMVx1OTUyRVx1MzAwMW9jY3VycmVuY2UgXHU0RUU1XHU2NUIwXHU5QzlDXHU2MjZCXHU2M0NGXHU0RTNBXHU1MUM2XHUzMDAyXG5cdGNvbnN0IGZyZXNoSGl0cyA9IHNjYW5NaWdyYXRpb25UYWdzKGNvbnRlbnQsIHBhdGgpO1xuXHRjb25zdCB1c2FibGU6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgc3RhbGUgb2YgZmlsZUhpdHMpIHtcblx0XHRjb25zdCBmcmVzaCA9IGZyZXNoSGl0cy5maW5kKChoKSA9PiBzYW1lSGl0KGgsIHN0YWxlKSk7XG5cdFx0aWYgKGZyZXNoKSB7XG5cdFx0XHR1c2FibGUucHVzaChmcmVzaCk7XG5cdFx0fSBlbHNlIHtcblx0XHRcdHJlc3VsdC5zdGFsZVNraXBwZWQrKztcblx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChcblx0XHRcdFx0YCR7cGF0aH06JHtzdGFsZS5saW5lICsgMX0gXHU2MjZCXHU2M0NGXHU1NDBFXHU1MTg1XHU1QkI5XHU1REYyXHU1M0Q4XHU1MzE2XHVGRjBDXHU4QkU1XHU2NzYxXHU4REYzXHU4RkM3XHVGRjA4XHU1M0VGXHU5MUNEXHU2NUIwXHU4RkQwXHU4ODRDXHU4RkMxXHU3OUZCXHVGRjA5YCxcblx0XHRcdCk7XG5cdFx0fVxuXHR9XG5cdGlmICh1c2FibGUubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdHJlc3VsdC5mcmVzaENvbnRlbnRzLnNldChwYXRoLCBjb250ZW50KTtcblxuXHR0cnkge1xuXHRcdC8vIFx1NTkwN1x1NEVGRFx1NEZERFx1NzU1OVx1NTM5Rlx1NzZFRVx1NUY1NVx1N0VEM1x1Njc4NFx1RkYxQlx1NUZFQlx1NzE2N1x1NUMzMVx1NjYyRlx1NTM3M1x1NUMwNlx1ODhBQlx1NjUzOVx1NTE5OVx1NzY4NFx1NTE4NVx1NUJCOVx1NjcyQ1x1OEVBQlx1MzAwMlxuXHRcdGNvbnN0IGJhY2t1cFBhdGggPSBgJHtiYWNrdXBEaXJ9LyR7cGF0aH1gO1xuXHRcdGNvbnN0IHBhcmVudCA9IGJhY2t1cFBhdGguc2xpY2UoMCwgYmFja3VwUGF0aC5sYXN0SW5kZXhPZihcIi9cIikpO1xuXHRcdGF3YWl0IGVuc3VyZURpcihhZGFwdGVyLCBwYXJlbnQpO1xuXHRcdGF3YWl0IGFkYXB0ZXIud3JpdGUoYmFja3VwUGF0aCwgY29udGVudCk7XG5cdFx0cmVzdWx0LmJhY2tlZFVwRmlsZXMrKztcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NTkwN1x1NEVGRFx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5XHVGRjBDXHU4QkU1XHU2NTg3XHU0RUY2XHU4REYzXHU4RkM3XHU0RTBEXHU2NTM5YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0dHJ5IHtcblx0XHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdFx0Y29uc3QgcGVuZGluZzogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHVzYWJsZSkge1xuXHRcdFx0Ly8gXHU2MjZCXHU2M0NGXHU1QzQyXHU3Njg0IHJhd0xpbmUvbGluZVdpdGhvdXRUYWcgXHU1REYyXHU1M0JCIFxcclx1RkYxQnNwbGl0IFx1NTQwRVx1NzY4NFx1NTM5Rlx1NTlDQlx1ODg0Q1x1NTNFRlx1ODBGRFx1NUUyNiBcXHJcdUZGMDhDUkxGIFx1NjU4N1x1NEVGNlx1RkYwOVx1RkYwQ1xuXHRcdFx0Ly8gXHU2QkQ0XHU1QkY5XHU0RTBFXHU2NkZGXHU2MzYyXHU5MEZEXHU2MzA5XHU1M0JCIFxcciBcdTUzRTNcdTVGODRcdTMwMDFcdTUxOTlcdTU2REVcdTY1RjZcdTYyOEFcdTUzOUZcdTg4NENcdTc2ODQgXFxyIFx1ODg2NVx1NTZERVx1NTNCQlx1RkYwQ1x1NEUwRFx1OTg3QVx1NEZCRlx1NjUzOVx1NTNEOFx1NjU4N1x1NEVGNlx1NjM2Mlx1ODg0Q1x1OThDRVx1NjgzQ1x1MzAwMlxuXHRcdFx0Y29uc3Qgb3JpZ2luYWxMaW5lID0gbGluZXNbZnJlc2gubGluZV07XG5cdFx0XHRjb25zdCB0cmFpbGluZ0NyID0gb3JpZ2luYWxMaW5lLmVuZHNXaXRoKFwiXFxyXCIpID8gXCJcXHJcIiA6IFwiXCI7XG5cdFx0XHRpZiAob3JpZ2luYWxMaW5lLnJlcGxhY2UoL1xcciskLywgXCJcIikgIT09IGZyZXNoLnJhd0xpbmUpIHtcblx0XHRcdFx0Ly8gXHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHU3Njg0XHU1MTg1XHU1QkI5XHU0RTBEXHU1RTk0XHU1MThEXHU1M0Q4XHU1MzE2XHVGRjFCXHU5NjMyXHU1RkExXHU2MDI3XHU0RkREXHU3NTU5XHU2ODIxXHU5QThDXHVGRjBDXHU1OTMxXHU4RDI1XHU1M0VBXHU1RjcxXHU1NENEXHU4QkU1XHU4ODRDXHUzMDAyXG5cdFx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofToke2ZyZXNoLmxpbmUgKyAxfSBcdTg4NENcdTUxODVcdTVCQjlcdTVGMDJcdTVFMzhcdUZGMENcdThCRTVcdTY4MDdcdTdCN0VcdTY3MkFcdTUyMjBcdTk2NjRgKTtcblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRsaW5lc1tmcmVzaC5saW5lXSA9IGZyZXNoLmxpbmVXaXRob3V0VGFnICsgdHJhaWxpbmdDcjtcblx0XHRcdHBlbmRpbmcucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdGlmIChwZW5kaW5nLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGZpbmFsQ29udGVudCA9IGxpbmVzLmpvaW4oXCJcXG5cIik7XG5cdFx0YXdhaXQgYXBwLnZhdWx0Lm1vZGlmeShmaWxlIGFzIFRGaWxlLCBmaW5hbENvbnRlbnQpO1xuXHRcdHJlc3VsdC5tb2RpZmllZEZpbGVzKys7XG5cdFx0Ly8gXHU1M0VBXHU2NzA5IG1vZGlmeSBcdTYyMTBcdTUyOUZcdTU0MEVcdTYyNERcdThCQjBcdThEMjZcdTIwMTRcdTIwMTRcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY3NjFcdTc2RUVcdTdFRERcdTRFMERcdThGREJcdTUxNjVcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTMwMDJcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHBlbmRpbmcpIHtcblx0XHRcdHJlc3VsdC5yZW1vdmVkVGFncysrO1xuXHRcdFx0cmVzdWx0LnJlbW92ZWRLZXlzLmFkZChgJHtwYXRofToke2ZyZXNoLmxpbmV9YCk7XG5cdFx0XHRyZXN1bHQuYXBwbGllZEhpdHMucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdHJlc3VsdC5maW5hbENvbnRlbnRzLnNldChwYXRoLCBmaW5hbENvbnRlbnQpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTM5XHU1MTk5XHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlgKTtcblx0fVxufVxuIiwgIi8qKlxuICogXHU1OTI3XHU3RUIyXHVGRjA4T3V0bGluZVx1RkYwOVx1OTc2Mlx1Njc3Rlx1NEUwQVx1ODI3Mlx1RkYxQVx1OTc1RVx1NUI5OFx1NjVCOSBET00gXHU5NkM2XHU2MjEwXHVGRjBDXHU1QzNEXHU1MjlCXHU4MDBDXHU0RTNBXHUzMDAyXG4gKiBcdTdFRDNcdTY3ODRcdTUwNDdcdThCQkVcdUZGMUEub3V0bGluZS90cmVlLWl0ZW0taW5uZXIgXHU2MjdGXHU4RjdEXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHUzMDAxXHU5ODdBXHU1RThGXHU0RTBFXHU2NTg3XHU0RUY2XHU0RTAwXHU4MUY0XHUzMDAyXG4gKiBcdTRFRkJcdTRGNTVcdTRFMDBcdTczQUZcdTVCRjlcdTRFMERcdTRFMEFcdTVDMzFcdThERjNcdThGQzdcdThCRTVcdTk3NjJcdTY3N0ZcdTIwMTRcdTIwMTRcdTRFMERcdTVGOTdcdTYyQTVcdTk1MTlcdTUyMzdcdTVDNEZcdUZGMENcdTUyOUZcdTgwRkRcdTk2NERcdTdFQTdcdTRFM0FcdTRFMERcdTRFMEFcdTgyNzJcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB7IG5vcm1hbGl6ZUhlYWRpbmdLZXkgfSBmcm9tIFwiLi9jb3JlXCI7XG5cbmV4cG9ydCBjbGFzcyBPdXRsaW5lQ29sb3JlciB7XG5cdHByaXZhdGUgcmVhZG9ubHkgb2JzZXJ2ZXJzID0gbmV3IE1hcDxIVE1MRWxlbWVudCwgTXV0YXRpb25PYnNlcnZlcj4oKTtcblx0cHJpdmF0ZSBhcHA6IEFwcCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIHN0b3JlOiBEZXB0aFN0b3JlIHwgbnVsbCA9IG51bGw7XG5cblx0YXR0YWNoKGFwcDogQXBwLCBzdG9yZTogRGVwdGhTdG9yZSk6IHZvaWQge1xuXHRcdHRoaXMuYXBwID0gYXBwO1xuXHRcdHRoaXMuc3RvcmUgPSBzdG9yZTtcblx0XHR0aGlzLnNjYW5QYW5lbHMoKTtcblx0fVxuXG5cdGRldGFjaCgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IG9ic2VydmVyIG9mIHRoaXMub2JzZXJ2ZXJzLnZhbHVlcygpKSBvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuY2xlYXIoKTtcblx0XHR0aGlzLmFwcCA9IG51bGw7XG5cdFx0dGhpcy5zdG9yZSA9IG51bGw7XG5cdH1cblxuXHQvKiogXHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHU2MjQwXHU2NzA5IG91dGxpbmUgXHU5NzYyXHU2NzdGXHVGRjA4XHU1MjA3XHU2MzYyXHU2NTg3XHU0RUY2L1x1NUUwM1x1NUM0MFx1NTNEOFx1NTMxNi9cdTY1NzBcdTYzNkVcdTUzRDhcdTUzMTZcdTY1RjZcdThDMDNcdTc1MjhcdUZGMDlcdTMwMDIgKi9cblx0c2NhblBhbmVscygpOiB2b2lkIHtcblx0XHRjb25zdCBhcHAgPSB0aGlzLmFwcDtcblx0XHRpZiAoIWFwcCkgcmV0dXJuO1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiBhcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShcIm91dGxpbmVcIikpIHtcblx0XHRcdGNvbnN0IGNvbnRhaW5lciA9IGxlYWYudmlldz8uY29udGFpbmVyRWw7XG5cdFx0XHRpZiAoIWNvbnRhaW5lcikgY29udGludWU7XG5cdFx0XHR0aGlzLmVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcik7XG5cdFx0XHR0aGlzLmNvbG9yUGFuZWwoY29udGFpbmVyKTtcblx0XHR9XG5cdFx0dGhpcy5zd2VlcERldGFjaGVkKCk7XG5cdH1cblxuXHRwcml2YXRlIGVuc3VyZU9ic2VydmVyKGNvbnRhaW5lcjogSFRNTEVsZW1lbnQpOiB2b2lkIHtcblx0XHRpZiAodGhpcy5vYnNlcnZlcnMuaGFzKGNvbnRhaW5lcikpIHJldHVybjtcblx0XHRsZXQgc2NoZWR1bGVkID0gZmFsc2U7XG5cdFx0Y29uc3Qgb2JzZXJ2ZXIgPSBuZXcgTXV0YXRpb25PYnNlcnZlcigoKSA9PiB7XG5cdFx0XHQvLyBcdTU0MDhcdTVFNzZcdTRFMDBcdThGNkUgRE9NIFx1NjI5Nlx1NTJBOFx1NEUzQVx1NEUwMFx1NkIyMVx1OTFDRFx1NjI2Qlx1MzAwMlxuXHRcdFx0aWYgKHNjaGVkdWxlZCkgcmV0dXJuO1xuXHRcdFx0c2NoZWR1bGVkID0gdHJ1ZTtcblx0XHRcdHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0XHRzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRcdFx0aWYgKGNvbnRhaW5lci5pc0Nvbm5lY3RlZCAhPT0gZmFsc2UpIHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdFx0fSwgMTUwKTtcblx0XHR9KTtcblx0XHRvYnNlcnZlci5vYnNlcnZlKGNvbnRhaW5lciwgeyBjaGlsZExpc3Q6IHRydWUsIHN1YnRyZWU6IHRydWUsIGNoYXJhY3RlckRhdGE6IHRydWUgfSk7XG5cdFx0dGhpcy5vYnNlcnZlcnMuc2V0KGNvbnRhaW5lciwgb2JzZXJ2ZXIpO1xuXHR9XG5cblx0cHJpdmF0ZSBzd2VlcERldGFjaGVkKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgW2NvbnRhaW5lciwgb2JzZXJ2ZXJdIG9mIHRoaXMub2JzZXJ2ZXJzKSB7XG5cdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkID09PSBmYWxzZSkge1xuXHRcdFx0XHRvYnNlcnZlci5kaXNjb25uZWN0KCk7XG5cdFx0XHRcdHRoaXMub2JzZXJ2ZXJzLmRlbGV0ZShjb250YWluZXIpO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdC8qKiBcdTdFRDlcdTUzNTVcdTRFMkEgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdTc2ODRcdTY3NjFcdTc2RUVcdTRFMEFcdTgyNzJcdTMwMDJcdTYyNDBcdTY3MDkgRE9NIFx1NjdFNVx1OEJFMlx1OTBGRFx1NTA1QVx1NEU4Nlx1N0VEM1x1Njc4NFx1OTYzMlx1NUZBMVx1MzAwMiAqL1xuXHRwcml2YXRlIGNvbG9yUGFuZWwoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGNvbnN0IHN0b3JlID0gdGhpcy5zdG9yZTtcblx0XHRpZiAoIWFwcCB8fCAhc3RvcmUpIHJldHVybjtcblx0XHRjb25zdCBwYXRoID0gYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVGaWxlKCk/LnBhdGg7XG5cblx0XHRjb25zdCBpdGVtcyA9IGNvbnRhaW5lci5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0taW5uZXJcIik7XG5cdFx0aWYgKGl0ZW1zLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0Zm9yIChjb25zdCBpbm5lciBvZiBpdGVtcykge1xuXHRcdFx0Ly8gXHU0RTBBXHU4MjcyXHU3NkVFXHU2ODA3XHU5MDA5IGlubmVyIFx1NzY4NFx1NjcwMFx1OEZEMVx1NTNFRlx1Nzc0MFx1ODI3Mlx1Nzk1Nlx1NTE0OFx1RkYwOHRyZWUtaXRlbS1zZWxmIFx1NEYxOFx1NTE0OFx1RkYwOVx1MzAwMlxuXHRcdFx0Ly8gXHU0RTBEXHU5MDA5IC50cmVlLWl0ZW1cdTIwMTRcdTIwMTRcdTVCODNcdTY2MkZcdTVENENcdTU5NTdcdTVCQjlcdTU2NjhcdUZGMENcdTY3RDNcdTgyNzJcdTRGMUFcdTZDRTJcdTUzQ0FcdTVCNTBcdTk4NzlcdUZGMUJcblx0XHRcdC8vIFx1NEU1Rlx1NEUwRFx1N0VEOSBpbm5lciBcdTc2RjRcdTYzQTVcdTUyQTBcdTdDN0JcdTIwMTRcdTIwMTRDU1MgXHU1M0VBXHU1QjlBXHU0RTQ5XHU0RTg2XHU3OTU2XHU1MTQ4XHU0RTI0XHU2NzYxXHU4REVGXHU1Rjg0XHUzMDAyXG5cdFx0XHRjb25zdCBob3N0ID0gaW5uZXIuY2xvc2VzdDxIVE1MRWxlbWVudD4oXCIudHJlZS1pdGVtLXNlbGZcIik7XG5cdFx0XHRpZiAoIWhvc3QpIGNvbnRpbnVlO1xuXHRcdFx0Ly8gXHU2NUUwXHU2NzYxXHU0RUY2XHU1MTQ4XHU2RTA1XHU5NjY0XHU2NUU3XHU3QzdCXHVGRjFBXHU2RTA1XHU1MzU1XHU1MjIwXHU5NjY0L1x1NjM1Rlx1NTc0Ri9cdTUyMDdcdTYzNjJcdTY1ODdcdTRFRjZcdTU0MEVcdUZGMENcdTY1RTlcdTkwMDBcdTRGMUFcdTc1NTlcdTRFMEJcdTZCOEJcdTc1NTlcdTk4OUNcdTgyNzJcdTMwMDJcblx0XHRcdGhvc3QuY2xhc3NMaXN0LnJlbW92ZShcInJkLWludGVuc2l2ZVwiLCBcInJkLXNraW1cIik7XG5cdFx0XHRpZiAoIXBhdGggfHwgIXN0b3JlLmRhdGFbcGF0aF0pIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3QgdGV4dCA9IGlubmVyLnRleHRDb250ZW50ID8/IFwiXCI7XG5cdFx0XHRjb25zdCBub3JtYWxpemVkID0gbm9ybWFsaXplSGVhZGluZ0tleSh0ZXh0KTtcblx0XHRcdGlmIChub3JtYWxpemVkLmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gKGNvdW50cy5nZXQobm9ybWFsaXplZCkgPz8gMCkgKyAxO1xuXHRcdFx0Y291bnRzLnNldChub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGNvbnN0IGRlcHRoID0gc3RvcmUubG9va3VwRGVwdGgocGF0aCwgbm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0XHRpZiAoZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIGhvc3QuY2xhc3NMaXN0LmFkZChcInJkLWludGVuc2l2ZVwiKTtcblx0XHRcdGVsc2UgaWYgKGRlcHRoID09PSBcInNraW1cIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtc2tpbVwiKTtcblx0XHR9XG5cdH1cbn1cbiIsICIvKipcbiAqIFx1OEJCRVx1N0Y2RVx1RkYxQVx1N0NCRVx1OEJGQi9cdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZENDUvXHU2REYxXHU0RTNCXHU5ODk4XHU1MjA2XHU1MjJCXHVGRjA5XHVGRjBDXHU0RUU1IENTUyBcdTUzRDhcdTkxQ0ZcdTZDRThcdTUxNjUgYm9keVx1RkYwQ1xuICogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHUzMDAxXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHUzMDAxXHU1OTI3XHU3RUIyXHU0RTA5XHU1OTA0XHU2RTMyXHU2N0QzXHU1MTcxXHU3NTI4XHU1NDBDXHU0RTAwXHU3RUM0XHU1M0Q4XHU5MUNGXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBQbHVnaW5TZXR0aW5nVGFiLCBTZXR0aW5nIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoU3RvcmUgfSBmcm9tIFwiLi9kYXRhLXN0b3JlXCI7XG5cbi8qKiBcdThCQkVcdTdGNkVcdTk4NzVcdTRGOURcdThENTZcdTc2ODRcdTYzRDJcdTRFRjZcdTU5NTFcdTdFQTZcdUZGMUFtYWluLnRzIFx1NzY4NFx1NjNEMlx1NEVGNlx1N0M3Qlx1NUI5RVx1NzNCMFx1NUI4M1x1RkYwOFx1OTA3Rlx1NTE0RFx1NUZBQVx1NzNBRlx1NUJGQ1x1NTE2NVx1RkYwOVx1MzAwMiAqL1xuZXhwb3J0IGludGVyZmFjZSBSZWFkaW5nRGVwdGhIb3N0IHtcblx0c2V0dGluZ3M6IFJlYWRpbmdEZXB0aFNldHRpbmdzO1xuXHRyZWFkb25seSBzdG9yZTogRGVwdGhTdG9yZTtcblx0c2F2ZVNldHRpbmdzKCk6IFByb21pc2U8dm9pZD47XG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aFNldHRpbmdzIHtcblx0aW50ZW5zaXZlTGlnaHQ6IHN0cmluZztcblx0aW50ZW5zaXZlRGFyazogc3RyaW5nO1xuXHRza2ltTGlnaHQ6IHN0cmluZztcblx0c2tpbURhcms6IHN0cmluZztcbn1cblxuLyoqXG4gKiBcdTk4OUNcdTgyNzJcdTY5RkRcdTc2ODRcdTMwMENcdThEREZcdTk2OEZcdTRFM0JcdTk4OThcdTMwMERcdTU0RThcdTUxNzVcdTUwM0NcdUZGMDhcdTc1MjhcdTYyMzdcdTg4QzFcdTUxQjMgMjAyNi0xMi0yM1x1RkYwOVx1RkYxQVxuICogXHU3Q0JFXHU4QkZCXHU5RUQ4XHU4QkE0XHU5MDc1XHU1RkFBXHU0RTNCXHU5ODk4XHU1NDA0XHU3RUE3XHU2ODA3XHU5ODk4XHU4MjcyXHVGRjA4LS1oTi1hY2NlbnQtY29sb3IgXHU1RjY5XHU4Njc5XHU5NEZFXHVGRjBDQ1NTIGZhbGxiYWNrIFx1NUI5RVx1NzNCMFx1RkYwOVx1RkYwQ1xuICogXHU3NTY1XHU4QkZCXHU5RUQ4XHU4QkE0IC0tdGV4dC1mYWludFx1MjAxNFx1MjAxNFx1NEUyNFx1ODAwNVx1OTBGRFx1NEUwRFx1OTcwMFx1ODk4MVx1NkNFOFx1NTE2NVx1NTNEOFx1OTFDRlx1RkYwQ0NTUyBcdTkxQ0MgZmFsbGJhY2sgXHU5NEZFXHU1MTVDXHU0RjRGXHUzMDAyXG4gKiBcdTc1MjhcdTYyMzdcdTU3MjhcdThCQkVcdTdGNkVcdTk4NzVcdTU4NkJcdTUxNjVcdTU0MDhcdTZDRDUgQ1NTIFx1OTg5Q1x1ODI3Mlx1NTM3M1x1ODk4Nlx1NzZENlx1NjU3NFx1Njc2MVx1OTRGRVx1MzAwMlxuICovXG5leHBvcnQgY29uc3QgVEhFTUVfU0VOVElORUwgPSBcInRoZW1lXCI7XG5cbmV4cG9ydCBjb25zdCBERUZBVUxUX1NFVFRJTkdTOiBSZWFkaW5nRGVwdGhTZXR0aW5ncyA9IHtcblx0aW50ZW5zaXZlTGlnaHQ6IFRIRU1FX1NFTlRJTkVMLFxuXHRpbnRlbnNpdmVEYXJrOiBUSEVNRV9TRU5USU5FTCxcblx0c2tpbUxpZ2h0OiBUSEVNRV9TRU5USU5FTCxcblx0c2tpbURhcms6IFRIRU1FX1NFTlRJTkVMLFxufTtcblxuLyoqXG4gKiBcdTY1RTdcdTcyNDhcdTY3MkNcdThCQkVcdTdGNkVcdTc2ODRcdTUwM0NcdThGQzFcdTc5RkJcdUZGMUF2MC4xIFx1NzY4NFx1NTZGQVx1NUI5QVx1N0VBMlx1NEUwRSB2YXIoLS10ZXh0LWZhaW50KSBcdTY2M0VcdTVGMEZcdTUwM0NcbiAqIFx1NTcyOFx1NjVCMFx1OEJFRFx1NEU0OVx1NEUwQlx1OTBGRFx1N0I0OVx1NEU4RVx1MzAwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1MzAwRFx1RkYwQ1x1NUY1Mlx1NEUwMFx1NEUzQVx1NTRFOFx1NTE3NVx1RkYxQlx1NzUyOFx1NjIzN1x1NzcxRlx1NjUzOVx1OEZDN1x1NzY4NFx1ODFFQVx1NUI5QVx1NEU0OVx1ODI3Mlx1NEZERFx1NzU1OVx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gbWlncmF0ZUNvbG9yU2V0dGluZ3MoczogUmVhZGluZ0RlcHRoU2V0dGluZ3MpOiBib29sZWFuIHtcblx0Y29uc3QgbGVnYWN5VGhlbWVWYWx1ZXMgPSBuZXcgU2V0KFtcIiNjOTJhMmFcIiwgXCIjZmY4Nzg3XCIsIFwidmFyKC0tdGV4dC1mYWludClcIiwgXCJ0aGVtZVwiXSk7XG5cdGxldCBjaGFuZ2VkID0gZmFsc2U7XG5cdGZvciAoY29uc3Qga2V5IG9mIFtcImludGVuc2l2ZUxpZ2h0XCIsIFwiaW50ZW5zaXZlRGFya1wiLCBcInNraW1MaWdodFwiLCBcInNraW1EYXJrXCJdIGFzIGNvbnN0KSB7XG5cdFx0aWYgKHR5cGVvZiBzW2tleV0gIT09IFwic3RyaW5nXCIgfHwgbGVnYWN5VGhlbWVWYWx1ZXMuaGFzKHNba2V5XS50cmltKCkpKSB7XG5cdFx0XHRpZiAoc1trZXldICE9PSBUSEVNRV9TRU5USU5FTCkge1xuXHRcdFx0XHRzW2tleV0gPSBUSEVNRV9TRU5USU5FTDtcblx0XHRcdFx0Y2hhbmdlZCA9IHRydWU7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cdHJldHVybiBjaGFuZ2VkO1xufVxuXG4vKipcbiAqIFx1NEZERFx1NUI4OFx1NzY4NFx1OTg5Q1x1ODI3Mlx1NTAzQ1x1NjgyMVx1OUE4Q1x1RkYxQWhleFx1MzAwMXJnYigpL2hzbCgpXHUzMDAxdmFyKC0teClcdTMwMDFcdTk4OUNcdTgyNzJcdTUxNzNcdTk1MkVcdTVCNTdcdTMwMDJcbiAqIFx1NjJEMlx1N0VERFx1NUYxNVx1NTNGNy9cdTUyMDZcdTUzRjcvXHU1QzE2XHU2MkVDXHU1M0Y3L1x1ODJCMVx1NjJFQ1x1NTNGNy9cdTUzQ0RcdTY1OUNcdTY3NjBcdTRFMEVcdTZDRThcdTkxQ0FcdTdCMjZcdUZGMENcdTk2MzJcdTZCNjIgQ1NTIFx1NkNFOFx1NTE2NVx1OTAwM1x1NTFGQVx1NTNEOFx1OTFDRlx1NTAzQ1x1NEUwQVx1NEUwQlx1NjU4N1x1MjAxNFx1MjAxNFxuICogYC8qYCBcdTRGMUFcdTYyOEFcdTZDRThcdTUxNjVcdTY4MzdcdTVGMEZcdTU0MEVcdTk3NjJcdTc2ODRcdTU4RjBcdTY2MEVcdTU0MUVcdThGREJcdTZDRThcdTkxQ0FcdUZGMENgbm90LWEtY29sb3JgIFx1OEZEOVx1N0M3Qlx1NTc4M1x1NTczRVx1NTAzQ1x1NEU1Rlx1NEYxQVx1OEZEQlx1NjU4N1x1NEVGNlx1RkYwQ1xuICogXHU0RTI0XHU4MDA1XHU5MEZEXHU2MkU2XHU0RTBCXHUzMDAyXHU5NzVFXHU1QjU3XHU3QjI2XHU0RTMyXHU4RjkzXHU1MTY1XHVGRjA4XHU2MzVGXHU1NzRGXHU3Njg0IGRhdGEuanNvblx1RkYwOVx1NzZGNFx1NjNBNVx1NjJEMlx1N0VERFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZTogdW5rbm93bik6IGJvb2xlYW4ge1xuXHRpZiAodHlwZW9mIHZhbHVlICE9PSBcInN0cmluZ1wiKSByZXR1cm4gZmFsc2U7XG5cdGNvbnN0IHYgPSB2YWx1ZS50cmltKCk7XG5cdGlmICh2Lmxlbmd0aCA9PT0gMCB8fCB2Lmxlbmd0aCA+IDY0KSByZXR1cm4gZmFsc2U7XG5cdGlmICgvW1wiJzs8Pnt9XFxcXF0vLnRlc3QodikpIHJldHVybiBmYWxzZTtcblx0aWYgKC9cXC9cXCp8XFwqXFwvLy50ZXN0KHYpKSByZXR1cm4gZmFsc2U7XG5cdC8vIFx1NTQwOFx1NkNENVx1NUY2Mlx1NjAwMVx1NzY3RFx1NTQwRFx1NTM1NVx1RkYxQSNoZXhcdTMwMDFyZ2IoKS9oc2woKSBcdTdCNDlcdTUxRkRcdTY1NzBcdUZGMDhcdTYyRUNcdTUzRjdcdTkxNERcdTVFNzMgKyBcdTUyMDZcdTkxQ0ZcdTY1NzBcdUZGMDlcdTMwMDF2YXIoKVx1MzAwMVx1NURGMlx1NzdFNVx1OTg5Q1x1ODI3Mlx1NTE3M1x1OTUyRVx1NUI1N1x1MzAwMlxuXHRpZiAoL14jWzAtOWEtZkEtRl17Myw4fSQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuXHRjb25zdCBmbk1hdGNoID0gL14ocmdifHJnYmF8aHNsfGhzbGF8aHdifGxhYnxsY2h8b2tsYWJ8b2tsY2h8Y29sb3IpXFwoKFtcXGRcXHMuLCUoKWEtekEtWi1dKylcXCkkL2kuZXhlYyh2KTtcblx0aWYgKGZuTWF0Y2gpIHtcblx0XHRpZiAoIWJhbGFuY2VkUGFyZW5zKHYpKSByZXR1cm4gZmFsc2U7XG5cdFx0Ly8gXHU5ODlDXHU4MjcyXHU1MUZEXHU2NTcwXHU4MUYzXHU1QzExXHU5NzAwXHU4OTgxIDMgXHU0RTJBXHU1MjA2XHU5MUNGXHUyMDE0XHUyMDE0cmdiKDEpIFx1OEZEOVx1NzlDRFx1NEUwRFx1NjYyRlx1OTg5Q1x1ODI3Mlx1MzAwMlxuXHRcdGNvbnN0IGNvbXBvbmVudHMgPSBmbk1hdGNoWzJdLnNwbGl0KC9bXFxzLC9dKy8pLmZpbHRlcigocGFydCkgPT4gcGFydC5sZW5ndGggPiAwKTtcblx0XHRyZXR1cm4gY29tcG9uZW50cy5sZW5ndGggPj0gMztcblx0fVxuXHRpZiAoL152YXJcXCgtLVtcXHctXSsoXFxzKixcXHMqW14pXSspP1xcKSQvLnRlc3QodikpIHJldHVybiBiYWxhbmNlZFBhcmVucyh2KTtcblx0aWYgKENTU19DT0xPUl9LRVlXT1JEUy5oYXModi50b0xvd2VyQ2FzZSgpKSkgcmV0dXJuIHRydWU7XG5cdHJldHVybiBmYWxzZTtcbn1cblxuLyoqIFx1NjJFQ1x1NTNGN1x1OTE0RFx1NUU3M1x1NjhDMFx1NjdFNVx1RkYxQXJnYigoMSkgXHU4RkQ5XHU3QzdCXHU0RTBEXHU1RTczXHU4ODYxXHU1MDNDXHU1MzczXHU0RjdGXHU1QjU3XHU3QjI2XHU1NDA4XHU2Q0Q1XHU0RTVGXHU2MkQyXHU3RUREXHUzMDAyICovXG5mdW5jdGlvbiBiYWxhbmNlZFBhcmVucyh2OiBzdHJpbmcpOiBib29sZWFuIHtcblx0bGV0IGRlcHRoID0gMDtcblx0Zm9yIChjb25zdCBjaCBvZiB2KSB7XG5cdFx0aWYgKGNoID09PSBcIihcIikgZGVwdGgrKztcblx0XHRlbHNlIGlmIChjaCA9PT0gXCIpXCIpIHtcblx0XHRcdGRlcHRoLS07XG5cdFx0XHRpZiAoZGVwdGggPCAwKSByZXR1cm4gZmFsc2U7XG5cdFx0fVxuXHR9XG5cdHJldHVybiBkZXB0aCA9PT0gMDtcbn1cblxuLyoqIENTUyBcdTU0N0RcdTU0MERcdTk4OUNcdTgyNzJcdTUxNzNcdTk1MkVcdTVCNTdcdUZGMDhcdTVFMzhcdTg5QzFcdTk2QzZcdUZGMUJcdTVCOENcdTY1NzRcdTUyMTdcdTg4NjhcdTU5MkFcdTk1N0ZcdUZGMENcdTY3MkFcdTg5ODZcdTc2RDZcdTc2ODRcdTUxNzNcdTk1MkVcdTVCNTdcdTRGMUFcdTU2REVcdTkwMDBcdTlFRDhcdThCQTRcdTgyNzJcdUZGMDlcdTMwMDIgKi9cbmNvbnN0IENTU19DT0xPUl9LRVlXT1JEUyA9IG5ldyBTZXQoW1xuXHRcInJlZFwiLCBcIm9yYW5nZVwiLCBcInllbGxvd1wiLCBcImdyZWVuXCIsIFwiYmx1ZVwiLCBcInB1cnBsZVwiLCBcInBpbmtcIiwgXCJicm93blwiLCBcImJsYWNrXCIsIFwid2hpdGVcIixcblx0XCJncmF5XCIsIFwiZ3JleVwiLCBcImN5YW5cIiwgXCJtYWdlbnRhXCIsIFwibGltZVwiLCBcIm9saXZlXCIsIFwibmF2eVwiLCBcInRlYWxcIiwgXCJtYXJvb25cIiwgXCJzaWx2ZXJcIixcblx0XCJnb2xkXCIsIFwiY29yYWxcIiwgXCJzYWxtb25cIiwgXCJ0b21hdG9cIiwgXCJvcmNoaWRcIiwgXCJ2aW9sZXRcIiwgXCJpbmRpZ29cIiwgXCJjcmltc29uXCIsIFwiYXp1cmVcIixcblx0XCJiZWlnZVwiLCBcIml2b3J5XCIsIFwia2hha2lcIiwgXCJsYXZlbmRlclwiLCBcInBsdW1cIiwgXCJ0YW5cIiwgXCJ0cmFuc3BhcmVudFwiLCBcInJlYmVjY2FwdXJwbGVcIixcblx0XCJkYXJrcmVkXCIsIFwiZGFya2dyZWVuXCIsIFwiZGFya2JsdWVcIiwgXCJkYXJrb3JhbmdlXCIsIFwiZGFya3Zpb2xldFwiLCBcImRhcmtjeWFuXCIsIFwiZGFya2dyYXlcIixcblx0XCJsaWdodGdyYXlcIiwgXCJsaWdodGdyZXlcIiwgXCJsaWdodHBpbmtcIiwgXCJob3RwaW5rXCIsIFwiZGVlcHBpbmtcIiwgXCJza3libHVlXCIsIFwic3RlZWxibHVlXCIsXG5cdFwicm95YWxibHVlXCIsIFwic2VhZ3JlZW5cIiwgXCJmb3Jlc3RncmVlblwiLCBcImZpcmVicmlja1wiLFxuXSk7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdC8qKiBcdThCQkVcdTdGNkVcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTZFMzJcdTY3RDNcdTUzRDhcdTkxQ0ZcdUZGMDhcdTRFMERcdTkxQ0RcdTYzMDIgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdUZGMDlcdTMwMDIgKi9cblx0cmVmcmVzaCgpOiB2b2lkO1xuXHQvKiogXHU1Mzc4XHU4RjdEXHU2NUY2XHU3OUZCXHU5NjY0IDxzdHlsZT4gXHU1MTQzXHU3RDIwXHUzMDAyICovXG5cdGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuLyoqXG4gKiBcdTZDRThcdTUxNjUgYm9keSBcdTRGNUNcdTc1MjhcdTU3REZcdTc2ODQgQ1NTIFx1NTNEOFx1OTFDRlx1NUU3Nlx1OEZENFx1NTZERVx1NjNBN1x1NTIzNlx1NTNFNVx1NjdDNFx1MzAwMlxuICogXHU1NEU4XHU1MTc1XHU1MDNDXHVGRjA4XHU4RERGXHU5NjhGXHU0RTNCXHU5ODk4XHVGRjA5XHU3Njg0XHU2OUZEXHU0RjREXHU0RTBEXHU2Q0U4XHU1MTY1XHU1M0Q4XHU5MUNGXHUyMDE0XHUyMDE0Q1NTIFx1OTFDQ1x1NzY4NCBmYWxsYmFjayBcdTk0RkVcdTgxRUFcdTUyQThcdTc1MUZcdTY1NDhcdUZGMUJcbiAqIFx1NTNFQVx1NjcwOVx1NzUyOFx1NjIzN1x1NTg2Qlx1NTE5OVx1NEU4Nlx1NTQwOFx1NkNENVx1ODFFQVx1NUI5QVx1NEU0OVx1ODI3Mlx1NzY4NFx1NjlGRFx1NEY0RFx1NjI0RFx1NkNFOFx1NTE2NSAtLXJkLWludGVuc2l2ZS8tLXJkLXNraW0gXHU4OTg2XHU3NkQ2XHU1MTY4XHU5NEZFXHUzMDAyXG4gKiBcdTk3NUVcdTZDRDVcdTUwM0NcdUZGMDhcdTYzNUZcdTU3NEZcdTc2ODQgZGF0YS5qc29uXHVGRjA5XHU2MzA5XHU1NEU4XHU1MTc1XHU1OTA0XHU3NDA2XHVGRjBDXHU0RTBEXHU4QkE5XHU5NTE5XHU4QkVGXHU3Njg0IENTUyBcdThGREJcdTUxNjVcdTY1ODdcdTY4NjNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb2xvclZhcmlhYmxlcyhcblx0Z2V0U2V0dGluZ3M6ICgpID0+IFJlYWRpbmdEZXB0aFNldHRpbmdzLFxuKTogQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdGNvbnN0IHN0eWxlRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3R5bGVcIik7XG5cdHN0eWxlRWwuaWQgPSBcInJlYWRpbmctZGVwdGgtY29sb3JzXCI7XG5cdGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGVFbCk7XG5cblx0LyoqIFx1OEJFNVx1NjlGRFx1NEY0RFx1NjYyRlx1NTQyNlx1OTcwMFx1ODk4MVx1NkNFOFx1NTE2NVx1ODk4Nlx1NzZENlx1NTNEOFx1OTFDRlx1RkYxQlx1NTRFOFx1NTE3NS9cdTk3NUVcdTZDRDVcdTUwM0NcdTRFMERcdTZDRThcdTUxNjVcdTMwMDIgKi9cblx0Y29uc3Qgb3ZlcnJpZGUgPSAodmFsdWU6IHVua25vd24pOiBzdHJpbmcgfCBudWxsID0+IHtcblx0XHRpZiAodHlwZW9mIHZhbHVlICE9PSBcInN0cmluZ1wiKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCB0cmltbWVkID0gdmFsdWUudHJpbSgpO1xuXHRcdGlmICh0cmltbWVkID09PSBUSEVNRV9TRU5USU5FTCB8fCB0cmltbWVkLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG5cdFx0cmV0dXJuIGlzU2FmZUNvbG9yVmFsdWUodHJpbW1lZCkgPyB0cmltbWVkIDogbnVsbDtcblx0fTtcblxuXHRjb25zdCByZW5kZXIgPSAoKTogdm9pZCA9PiB7XG5cdFx0Y29uc3QgcyA9IGdldFNldHRpbmdzKCk7XG5cdFx0Y29uc3QgbGlnaHRJID0gb3ZlcnJpZGUocy5pbnRlbnNpdmVMaWdodCk7XG5cdFx0Y29uc3QgbGlnaHRTID0gb3ZlcnJpZGUocy5za2ltTGlnaHQpO1xuXHRcdGNvbnN0IGRhcmtJID0gb3ZlcnJpZGUocy5pbnRlbnNpdmVEYXJrKTtcblx0XHRjb25zdCBkYXJrUyA9IG92ZXJyaWRlKHMuc2tpbURhcmspO1xuXHRcdGNvbnN0IGxpZ2h0UnVsZXMgPSBbXG5cdFx0XHRsaWdodEkgPyBgLS1yZC1pbnRlbnNpdmU6ICR7bGlnaHRJfTtgIDogXCJcIixcblx0XHRcdGxpZ2h0UyA/IGAtLXJkLXNraW06ICR7bGlnaHRTfTtgIDogXCJcIixcblx0XHRdLmZpbHRlcigocikgPT4gci5sZW5ndGggPiAwKTtcblx0XHRjb25zdCBkYXJrUnVsZXMgPSBbXG5cdFx0XHRkYXJrSSA/IGAtLXJkLWludGVuc2l2ZTogJHtkYXJrSX07YCA6IFwiXCIsXG5cdFx0XHRkYXJrUyA/IGAtLXJkLXNraW06ICR7ZGFya1N9O2AgOiBcIlwiLFxuXHRcdF0uZmlsdGVyKChyKSA9PiByLmxlbmd0aCA+IDApO1xuXHRcdGNvbnN0IGJsb2Nrczogc3RyaW5nW10gPSBbXTtcblx0XHRpZiAobGlnaHRSdWxlcy5sZW5ndGggPiAwKSBibG9ja3MucHVzaChgYm9keS50aGVtZS1saWdodCB7ICR7bGlnaHRSdWxlcy5qb2luKFwiIFwiKX0gfWApO1xuXHRcdGlmIChkYXJrUnVsZXMubGVuZ3RoID4gMCkgYmxvY2tzLnB1c2goYGJvZHkudGhlbWUtZGFyayB7ICR7ZGFya1J1bGVzLmpvaW4oXCIgXCIpfSB9YCk7XG5cdFx0c3R5bGVFbC50ZXh0Q29udGVudCA9IGJsb2Nrcy5qb2luKFwiXFxuXCIpO1xuXHR9O1xuXHRyZW5kZXIoKTtcblxuXHRyZXR1cm4ge1xuXHRcdHJlZnJlc2g6IHJlbmRlcixcblx0XHRkaXNwb3NlOiAoKSA9PiB7XG5cdFx0XHRzdHlsZUVsLnJlbW92ZSgpO1xuXHRcdH0sXG5cdH07XG59XG5cbmV4cG9ydCBjbGFzcyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG5cdHByaXZhdGUgaW52YWxpZExpc3RFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSBkYXRhU3RhdHVzRWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgdW5zdWJzY3JpYmU6ICgoKSA9PiB2b2lkKSB8IG51bGwgPSBudWxsO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhIb3N0LFxuXHQpIHtcblx0XHQvLyBQbHVnaW5TZXR0aW5nVGFiIFx1OTcwMFx1ODk4MVx1NzcxRlx1NUI5RVx1NzY4NFx1NjNEMlx1NEVGNlx1NUI5RVx1NEY4Qlx1NTA1QVx1NkNFOFx1NTE4Q1x1OTUyRVx1RkYxQlx1NUJCRlx1NEUzQlx1NTk1MVx1N0VBNlx1ODk4Nlx1NzZENlx1NUI4M1x1NzY4NFx1NTE2OFx1OTBFOFx1NUI1N1x1NkJCNVx1MzAwMlxuXHRcdC8vIFNBRkVUWTogUmVhZGluZ0RlcHRoUGx1Z2luIFx1N0VEM1x1Njc4NFx1NEUwQVx1NTQwQ1x1NjVGNlx1NkVFMVx1OERCM1x1NEUyNFx1ODAwNVx1RkYwQ1x1NkI2NFx1NTkwNFx1NEVDNVx1NTcyOFx1N0YxNlx1OEJEMVx1NjcxRlx1NjI1M1x1OTAxQVx1N0M3Qlx1NTc4Qlx1RkYxQlxuXHRcdC8vIFx1OEZEMFx1ODg0Q1x1NjVGNlx1NEYyMFx1NTE2NVx1NzY4NFx1NkMzOFx1OEZEQ1x1NjYyRlx1NjNEMlx1NEVGNlx1NjcyQ1x1NEY1M1x1RkYwQ1x1NEUwRFx1NTNFRlx1ODBGRFx1NjYyRlx1NTNFQVx1NUI5RVx1NzNCMFx1NUJCRlx1NEUzQlx1NTk1MVx1N0VBNlx1NzY4NFx1NTE3Nlx1NEVENlx1NUJGOVx1OEM2MVx1MzAwMlxuXHRcdHN1cGVyKGFwcCwgcGx1Z2luIGFzIG5ldmVyKTtcblx0fVxuXG5cdGRpc3BsYXkoKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcblx0XHRjb250YWluZXJFbC5lbXB0eSgpO1xuXHRcdHRoaXMudW5zdWJzY3JpYmU/LigpO1xuXHRcdHRoaXMudW5zdWJzY3JpYmUgPSB0aGlzLnBsdWdpbi5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlbmRlckRhdGFTZWN0aW9uKCkpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoMlwiLCB7IHRleHQ6IFwiUmVhZGluZyBEZXB0aCBcdTk2MDVcdThCRkJcdTZERjFcdTVFQTZcIiB9KTtcblxuXHRcdGNvbnN0IGNvbG9yU2V0dGluZyA9IChcblx0XHRcdG5hbWU6IHN0cmluZyxcblx0XHRcdGRlc2M6IHN0cmluZyxcblx0XHRcdGtleToga2V5b2YgUmVhZGluZ0RlcHRoU2V0dGluZ3MsXG5cdFx0KTogdm9pZCA9PiB7XG5cdFx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdFx0LnNldE5hbWUobmFtZSlcblx0XHRcdFx0LnNldERlc2MoZGVzYylcblx0XHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1Nba2V5XSlcblx0XHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5nc1trZXldKVxuXHRcdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0XHRjb25zdCB0cmltbWVkID0gdmFsdWUudHJpbSgpO1xuXHRcdFx0XHRcdFx0XHQvLyBcdTc1NTlcdTdBN0FcdTYyMTYgdGhlbWUgPSBcdThEREZcdTk2OEZcdTRFM0JcdTk4OThcdUZGMDhcdTU0RThcdTUxNzVcdUZGMDlcdUZGMUJcdTUxNzZcdTRFRDZcdThGOTNcdTUxNjVcdTVGQzVcdTk4N0JcdTkwMUFcdThGQzdcdTVCODlcdTUxNjhcdTY4MjFcdTlBOENcdUZGMENcblx0XHRcdFx0XHRcdFx0Ly8gXHU5NzVFXHU2Q0Q1XHU1MDNDXHU0RTBEXHU4NDNEXHU3NkQ4XHVGRjA4XHU0RkREXHU2MzAxXHU1MzlGXHU1MDNDXHVGRjBDXHU0RTBCXHU0RTAwXHU2QjIxXHU4RjkzXHU1MTY1XHU5MUNEXHU2NUIwXHU1MjI0XHU1QjlBXHVGRjA5XHUzMDAyXG5cdFx0XHRcdFx0XHRcdGlmICh0cmltbWVkLmxlbmd0aCA9PT0gMCB8fCB0cmltbWVkID09PSBUSEVNRV9TRU5USU5FTCkge1xuXHRcdFx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzW2tleV0gPSBUSEVNRV9TRU5USU5FTDtcblx0XHRcdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHRcdFx0XHRyZXR1cm47XG5cdFx0XHRcdFx0XHRcdH1cblx0XHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHRyaW1tZWQpKSByZXR1cm47XG5cdFx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzW2tleV0gPSB0cmltbWVkO1xuXHRcdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHRcdH0pO1xuXHRcdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Nba2V5XSk7XG5cdFx0XHRcdH0pO1xuXHRcdH07XG5cblx0XHRjb2xvclNldHRpbmcoXG5cdFx0XHRcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiLFxuXHRcdFx0XCJcdTc1NTlcdTdBN0FcdTYyMTYgdGhlbWUgPSBcdThEREZcdTk2OEZcdTRFM0JcdTk4OThcdTU0MDRcdTdFQTdcdTY4MDdcdTk4OThcdTgyNzJcdUZGMDgtLWhOLWFjY2VudC1jb2xvciBcdTVGNjlcdTg2NzlcdTk0RkVcdUZGMDlcdTMwMDJcdTU4NkIgaGV4XHUzMDAxcmdiKClcdTMwMDF2YXIoLS14KSBcdTdCNDlcdTUyMTlcdTUxNjhcdTdFQTdcdTUyMkJcdTdFREZcdTRFMDBcdTg5ODZcdTc2RDZcdTMwMDJcIixcblx0XHRcdFwiaW50ZW5zaXZlTGlnaHRcIixcblx0XHQpO1xuXHRcdGNvbG9yU2V0dGluZyhcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiLCBcIlx1NzU1OVx1N0E3QVx1NjIxNiB0aGVtZSA9IFx1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1NTQwNFx1N0VBN1x1NjgwN1x1OTg5OFx1ODI3Mlx1MzAwMlwiLCBcImludGVuc2l2ZURhcmtcIik7XG5cdFx0Y29sb3JTZXR0aW5nKFxuXHRcdFx0XCJcdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZENDVcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIixcblx0XHRcdFwiXHU3NTU5XHU3QTdBXHU2MjE2IHRoZW1lID0gXHU4RERGXHU5NjhGXHU0RTNCXHU5ODk4XHU1RjMxXHU1MzE2XHU2NTg3XHU2NzJDXHU4MjcyXHVGRjA4LS10ZXh0LWZhaW50XHVGRjA5XHUzMDAyXCIsXG5cdFx0XHRcInNraW1MaWdodFwiLFxuXHRcdCk7XG5cdFx0Y29sb3JTZXR0aW5nKFxuXHRcdFx0XCJcdTc1NjVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIixcblx0XHRcdFwiXHU3NTU5XHU3QTdBXHU2MjE2IHRoZW1lID0gXHU4RERGXHU5NjhGXHU0RTNCXHU5ODk4XHU1RjMxXHU1MzE2XHU2NTg3XHU2NzJDXHU4MjcyXHVGRjA4LS10ZXh0LWZhaW50XHVGRjA5XHUzMDAyXCIsXG5cdFx0XHRcInNraW1EYXJrXCIsXG5cdFx0KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTYwNjJcdTU5MERcdTlFRDhcdThCQTRcdTk4OUNcdTgyNzJcIilcblx0XHRcdC5zZXREZXNjKFwiXHU1NkRCXHU5ODc5XHU5ODlDXHU4MjcyXHU1MTY4XHU5MEU4XHU5MUNEXHU3RjZFXHU0RTNBXHU5RUQ4XHU4QkE0XHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRcdGJ1dHRvbi5zZXRCdXR0b25UZXh0KFwiXHU5MUNEXHU3RjZFXCIpLm9uQ2xpY2soYXN5bmMgKCkgPT4ge1xuXHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzID0geyAuLi5ERUZBVUxUX1NFVFRJTkdTIH07XG5cdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0dGhpcy5kaXNwbGF5KCk7XG5cdFx0XHRcdH0pLFxuXHRcdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlwiIH0pO1xuXHRcdHRoaXMuZGF0YVN0YXR1c0VsID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0Y29uc3QgaW52YWxpZERlcHRoID0gdGhpcy5wbHVnaW4uc3RvcmUuaW52YWxpZERlcHRoS2V5cztcblx0XHRpZiAoaW52YWxpZERlcHRoLmxlbmd0aCA+IDApIHtcblx0XHRcdGNvbnN0IHdhcm4gPSBjb250YWluZXJFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtc2V0dGluZ3MtZXJyb3JcIiB9KTtcblx0XHRcdHdhcm4uc2V0VGV4dChcblx0XHRcdFx0YFx1NEVFNVx1NEUwQlx1Njc2MVx1NzZFRVx1NzY4NFx1NkRGMVx1NUVBNlx1NTAzQ1x1NEUwRFx1NjYyRiBpbnRlbnNpdmUvc2tpbVx1RkYwOFx1NkUzMlx1NjdEM1x1NEUyRFx1ODhBQlx1NUZGRFx1NzU2NVx1RkYwQ1x1NEZFRVx1NTkwRFx1NjJGQ1x1NTE5OVx1NTQwRVx1ODFFQVx1NTJBOFx1NzUxRlx1NjU0OFx1RkYwOVx1RkYxQVxcbmAgK1xuXHRcdFx0XHRcdGludmFsaWREZXB0aC5zbGljZSgwLCAxMCkuam9pbihcIlxcblwiKSArXG5cdFx0XHRcdFx0KGludmFsaWREZXB0aC5sZW5ndGggPiAxMCA/IGBcXG5cdTIwMjZcdTIwMjYgXHU1MTcxICR7aW52YWxpZERlcHRoLmxlbmd0aH0gXHU2NzYxYCA6IFwiXCIpLFxuXHRcdFx0KTtcblx0XHR9XG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXCIgfSk7XG5cdFx0dGhpcy5pbnZhbGlkTGlzdEVsID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0Y29uc3QgY2xlYW51cFJvdyA9IG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTRFMDBcdTk1MkVcdTZFMDVcdTc0MDZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIilcblx0XHRcdC5zZXREZXNjKFwiXHU0RUNFIHJlYWRpbmctZGVwdGguanNvbiBcdTRFMkRcdTUyMjBcdTk2NjRcdTRFMEFcdTk3NjJcdTUyMTdcdTUxRkFcdTc2ODRcdTUxNjhcdTkwRThcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDhcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1RkYwQ1x1NEUwRFx1NUY3MVx1NTRDRFx1NTE3Nlx1NEVENlx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlwiKTtcblx0XHRjbGVhbnVwUm93LmFkZEJ1dHRvbigoYnV0dG9uKSA9PlxuXHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTZFMDVcdTc0MDZcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMucGx1Z2luLnN0b3JlLmNsZWFudXBJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0XHRcdHRoaXMucGx1Z2luLm5vdGlmeShyZXN1bHQuZXJyb3IgPz8gXCJcdTZFMDVcdTc0MDZcdTU5MzFcdThEMjVcIik7XG5cdFx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5jaGFuZ2VkID8gXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdTVERjJcdTZFMDVcdTc0MDZcdTMwMDJcIiA6IFwiXHU2Q0ExXHU2NzA5XHU5NzAwXHU4OTgxXHU2RTA1XHU3NDA2XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyXCIpO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdThCRjRcdTY2MEVcIiB9KTtcblx0XHRjb25zdCBoZWxwID0gY29udGFpbmVyRWwuY3JlYXRlRGl2KCk7XG5cdFx0aGVscC5jcmVhdGVFbChcInBcIiwge1xuXHRcdFx0dGV4dDogXCJcdTZFMDVcdTUzNTVcdTRGRERcdTVCNThcdTU3MjggdmF1bHQgXHU2ODM5XHU3NkVFXHU1RjU1IHJlYWRpbmctZGVwdGguanNvblx1RkYxQVx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDIFx1MjE5MiBpbnRlbnNpdmVcdUZGMDhcdTdDQkVcdThCRkJcdUZGMDkvIHNraW1cdUZGMDhcdTc1NjVcdThCRkJcdUZGMDlcdTMwMDJcdTY4MDdcdTk4OThcdTY1MzlcdTU0MERcdTU0MEVcdTY3NjFcdTc2RUVcdTgxRUFcdTUyQThcdTU5MzFcdTY1NDhcdTVFNzZcdTUxRkFcdTczQjBcdTU3MjhcdTRFMEFcdTY1QjlcdTUyMTdcdTg4NjhcdUZGMUJcdTdCMTRcdThCQjBcdTY1ODdcdTRFRjZcdTY1MzlcdTU0MEQvXHU3OUZCXHU1MkE4XHU2NUY2XHU4REVGXHU1Rjg0XHU5NTJFXHU0RjFBXHU4MUVBXHU1MkE4XHU4RERGXHU5NjhGXHUzMDAyXCIsXG5cdFx0fSk7XG5cblx0XHR0aGlzLnJlbmRlckRhdGFTZWN0aW9uKCk7XG5cdH1cblxuXHRwcml2YXRlIGFkZFN3YXRjaChpbnB1dDogSFRNTElucHV0RWxlbWVudCwgZ2V0Q29sb3I6ICgpID0+IHN0cmluZyk6IHZvaWQge1xuXHRcdGNvbnN0IHN3YXRjaCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoXCJzcGFuXCIpO1xuXHRcdHN3YXRjaC5jbGFzc05hbWUgPSBcInJkLWNvbG9yLXByZXZpZXdcIjtcblx0XHRjb25zdCBwYWludCA9ICgpOiB2b2lkID0+IHtcblx0XHRcdC8vIGdldENvbG9yIFx1NTNFRlx1ODBGRFx1OEZENFx1NTZERVx1NjM1Rlx1NTc0RiBkYXRhLmpzb24gXHU5MUNDXHU3Njg0XHU5NzVFXHU1QjU3XHU3QjI2XHU0RTMyXHUyMDE0XHUyMDE0XHU1MTQ4XHU1Qjg4XHU1MzZCXHU1MThEIHRyaW1cdTMwMDJcblx0XHRcdGNvbnN0IHJhdzogdW5rbm93biA9IGdldENvbG9yKCk7XG5cdFx0XHRjb25zdCB2YWx1ZSA9IHR5cGVvZiByYXcgPT09IFwic3RyaW5nXCIgPyByYXcudHJpbSgpIDogXCJcIjtcblx0XHRcdHN3YXRjaC5zdHlsZS5iYWNrZ3JvdW5kID0gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgJiYgdmFsdWUuc3RhcnRzV2l0aChcIiNcIikgPyB2YWx1ZSA6IFwidHJhbnNwYXJlbnRcIjtcblx0XHR9O1xuXHRcdHBhaW50KCk7XG5cdFx0aW5wdXQuYWRkRXZlbnRMaXN0ZW5lcihcImlucHV0XCIsIHBhaW50KTtcblx0XHRpbnB1dC5pbnNlcnRBZGphY2VudEVsZW1lbnQoXCJhZnRlcmVuZFwiLCBzd2F0Y2gpO1xuXHR9XG5cblx0LyoqIFx1NkUzMlx1NjdEM1x1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1NEUwRVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTIxN1x1ODg2OFx1RkYwOFx1OTY4RiBzdG9yZSBcdTUzRDhcdTUzMTZcdTgxRUFcdTUyQThcdTUyMzdcdTY1QjBcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZW5kZXJEYXRhU2VjdGlvbigpOiB2b2lkIHtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMucGx1Z2luLnN0b3JlO1xuXHRcdGlmICh0aGlzLmRhdGFTdGF0dXNFbCkge1xuXHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0Y29uc3QgZXJyID0gdGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHRcdGVyci5zZXRUZXh0KFxuXHRcdFx0XHRcdGByZWFkaW5nLWRlcHRoLmpzb24gXHU2NUUwXHU2Q0Q1XHU4OUUzXHU2NzkwXHVGRjFBJHtzdG9yZS5sb2FkRXJyb3J9XFxuYCArXG5cdFx0XHRcdFx0XHRcIlx1NjNEMlx1NEVGNlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1OEJFNVx1NjU4N1x1NEVGNlx1RkYwQ1x1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NTQwRVx1OTFDRFx1NjVCMFx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1MzAwMlwiLFxuXHRcdFx0XHQpO1xuXHRcdFx0fSBlbHNlIGlmICghc3RvcmUuZXhpc3RzT25EaXNrKSB7XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1QzFBXHU0RTBEXHU1QjU4XHU1NzI4XHUyMDE0XHUyMDE0XHU5OTk2XHU2QjIxXHU0RjdGXHU3NTI4XHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MjE2XHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU2NUY2XHU0RjFBXHU4MUVBXHU1MkE4XHU1MjFCXHU1RUZBXHUzMDAyXCIsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGV0IGZpbGVzID0gMDtcblx0XHRcdFx0bGV0IGVudHJpZXMgPSAwO1xuXHRcdFx0XHRmb3IgKGNvbnN0IHZhbHVlIG9mIE9iamVjdC52YWx1ZXMoc3RvcmUuZGF0YSkgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5bXSkge1xuXHRcdFx0XHRcdGZpbGVzKys7XG5cdFx0XHRcdFx0ZW50cmllcyArPSBPYmplY3Qua2V5cyh2YWx1ZSkubGVuZ3RoO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogYFx1NURGMlx1NTJBMFx1OEY3RFx1RkYxQSR7ZmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNlx1MzAwMSR7ZW50cmllc30gXHU2NzYxXHU1MjEyXHU1MjA2XHUzMDAyYCxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0aGlzLmludmFsaWRMaXN0RWwpIHtcblx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdUZGMDhcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTYzNUZcdTU3NEZcdTY3MUZcdTk1RjRcdTRFMERcdTUyMjRcdTVCOUFcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgaW52YWxpZCA9IHN0b3JlLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1NkNBMVx1NjcwOVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1MzAwMlwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IGVudHJ5IG9mIGludmFsaWQpIHtcblx0XHRcdFx0Y29uc3Qgcm93ID0gdGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1pbnZhbGlkLWVudHJ5XCIgfSk7XG5cdFx0XHRcdGNvbnN0IHJlYXNvbiA9IGVudHJ5LnJlYXNvbiA9PT0gXCJtaXNzaW5nLWZpbGVcIiA/IFwiXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XCIgOiBcIlx1NjgwN1x1OTg5OFx1NEUwRFx1NUI1OFx1NTcyOFwiO1xuXHRcdFx0XHRyb3cuc2V0VGV4dChgJHtlbnRyeS5wYXRofSA6OiAke2VudHJ5LmtleX1cdUZGMDgke2VudHJ5LmRlcHRofVx1RkYwQyR7cmVhc29ufVx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdGhpZGUoKTogdm9pZCB7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IG51bGw7XG5cdH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBS0EsSUFBQUEsbUJBQTJEOzs7QUNDM0QsbUJBQXlEO0FBRXpELGtCQUFtRDs7O0FDUzVDLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELFNBQU8sRUFBRSxRQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUs7QUFDcEM7QUFPTyxTQUFTLG1CQUFtQixHQUFtQjtBQUdyRCxTQUFPLEVBQ0wsUUFBUSxTQUFTLEdBQUcsRUFDcEIsUUFBUSxTQUFTLEdBQUcsRUFDcEIsUUFBUSxXQUFXLEdBQUcsRUFDdEIsUUFBUSxpQkFBaUIsR0FBRyxFQUM1QixRQUFRLGFBQWEsQ0FBQyxHQUFHLE1BQU07QUFDL0IsVUFBTSxPQUFPLFNBQVMsR0FBRyxFQUFFO0FBQzNCLFdBQU8sUUFBUSxLQUFLLFFBQVEsVUFBVyxPQUFPLGNBQWMsSUFBSSxJQUFJO0FBQUEsRUFDckUsQ0FBQyxFQUNBLFFBQVEsV0FBVyxHQUFHLEVBQ3RCLFFBQVEsVUFBVSxHQUFHO0FBQ3hCO0FBUU8sU0FBUyxvQkFBb0IsR0FBbUI7QUFDdEQsTUFBSSxNQUFNO0FBQ1YsV0FBUyxPQUFPLEdBQUcsT0FBTyxHQUFHLFFBQVE7QUFDcEMsVUFBTSxPQUFPO0FBQ2IsVUFBTSxJQUVKLFFBQVEsMkJBQTJCLElBQUksRUFDdkMsUUFBUSwwQkFBMEIsSUFBSSxFQUV0QyxRQUFRLDJCQUEyQixJQUFJLEVBRXZDLFFBQVEsaUJBQWlCLElBQUksRUFFN0IsUUFBUSx3QkFBd0IsSUFBSSxFQUNwQyxRQUFRLG9CQUFvQixJQUFJLEVBQ2hDLFFBQVEsZ0JBQWdCLElBQUksRUFDNUIsUUFBUSxrQkFBa0IsSUFBSSxFQUM5QixRQUFRLGdCQUFnQixJQUFJLEVBQzVCLFFBQVEsK0JBQStCLElBQUksRUFFM0MsUUFBUSxnQkFBZ0IsSUFBSSxFQUM1QixRQUFRLGdCQUFnQixJQUFJO0FBQzlCLFFBQUksUUFBUSxLQUFNO0FBQUEsRUFDbkI7QUFDQSxTQUFPO0FBQ1I7QUFHTyxTQUFTLG9CQUFvQixHQUFtQjtBQUN0RCxTQUFPLG9CQUFvQixtQkFBbUIsb0JBQW9CLENBQUMsQ0FBQyxDQUFDO0FBQ3RFO0FBR08sU0FBUyxjQUFvQztBQUNuRCxTQUFPLHVCQUFPLE9BQU8sSUFBSTtBQUMxQjtBQUdPLFNBQVMsZUFBZSxNQUE0QjtBQUMxRCxRQUFNLE1BQWlCLFlBQW1DO0FBQzFELGFBQVcsQ0FBQyxNQUFNLE9BQU8sS0FBSyxPQUFPLFFBQVEsSUFBSSxHQUFHO0FBQ25ELFVBQU0sT0FBTyxZQUFxQjtBQUNsQyxlQUFXLENBQUMsS0FBSyxLQUFLLEtBQUssT0FBTyxRQUFRLE9BQU8sRUFBRyxNQUFLLEdBQUcsSUFBSTtBQUNoRSxRQUFJLElBQUksSUFBSTtBQUFBLEVBQ2I7QUFDQSxTQUFPO0FBQ1I7QUFFQSxJQUFNLGFBQWE7QUFXWixTQUFTLGdCQUNmLEtBQ0EsWUFDdUM7QUFDdkMsUUFBTSxPQUFPLG9CQUFvQixHQUFHO0FBQ3BDLFFBQU0sSUFBSSxXQUFXLEtBQUssSUFBSTtBQUM5QixNQUFJLEdBQUc7QUFDTixVQUFNLE9BQU8sb0JBQW9CLEVBQUUsQ0FBQyxDQUFDO0FBQ3JDLFVBQU0sSUFBSSxTQUFTLEVBQUUsQ0FBQyxHQUFHLEVBQUU7QUFNM0IsUUFBSSxLQUFLLFNBQVMsS0FBSyxLQUFLLEtBQUssV0FBVyxJQUFJLElBQUksR0FBRztBQUN0RCxhQUFPLEVBQUUsTUFBTSxNQUFNLFlBQVksRUFBRTtBQUFBLElBQ3BDO0FBQUEsRUFDRDtBQUNBLE1BQUksV0FBVyxJQUFJLElBQUksR0FBRztBQUN6QixXQUFPLEVBQUUsTUFBTSxNQUFNLFlBQVksRUFBRTtBQUFBLEVBQ3BDO0FBQ0EsU0FBTyxFQUFFLE1BQU0sTUFBTSxZQUFZLEVBQUU7QUFDcEM7QUFHTyxTQUFTLFlBQVksTUFBYyxZQUE0QjtBQUNyRSxRQUFNLE9BQU8sb0JBQW9CLElBQUk7QUFDckMsU0FBTyxjQUFjLElBQUksR0FBRyxJQUFJLElBQUksVUFBVSxLQUFLO0FBQ3BEO0FBR08sU0FBUyxRQUFRLEdBQTBCO0FBQ2pELFNBQU8sTUFBTSxlQUFlLE1BQU0sU0FBUyxJQUFJO0FBQ2hEO0FBWU8sU0FBUyxlQUFlLEtBQThCO0FBQzVELE1BQUk7QUFDSixNQUFJO0FBQ0gsYUFBUyxLQUFLLE1BQU0sR0FBRztBQUFBLEVBQ3hCLFNBQVMsR0FBRztBQUNYLFdBQU8sRUFBRSxNQUFNLENBQUMsR0FBRyxPQUFPLHNDQUFjLEVBQVksT0FBTyxJQUFJLGtCQUFrQixDQUFDLEVBQUU7QUFBQSxFQUNyRjtBQUNBLE1BQUksT0FBTyxXQUFXLFlBQVksV0FBVyxRQUFRLE1BQU0sUUFBUSxNQUFNLEdBQUc7QUFDM0UsV0FBTyxFQUFFLE1BQU0sQ0FBQyxHQUFHLE9BQU8sa0hBQXdCLGtCQUFrQixDQUFDLEVBQUU7QUFBQSxFQUN4RTtBQUNBLFFBQU0sT0FBa0IsWUFBbUM7QUFDM0QsUUFBTSxtQkFBNkIsQ0FBQztBQUNwQyxhQUFXLENBQUMsTUFBTSxPQUFPLEtBQUssT0FBTyxRQUFRLE1BQWlDLEdBQUc7QUFDaEYsUUFBSSxPQUFPLFlBQVksWUFBWSxZQUFZLFFBQVEsTUFBTSxRQUFRLE9BQU8sR0FBRztBQUM5RSxhQUFPO0FBQUEsUUFDTixNQUFNLENBQUM7QUFBQSxRQUNQLE9BQU8sU0FBSSxJQUFJO0FBQUEsUUFDZixrQkFBa0IsQ0FBQztBQUFBLE1BQ3BCO0FBQUEsSUFDRDtBQUdBLFVBQU0sZUFBZSxZQUFxQjtBQUMxQyxVQUFNLFlBQVksb0JBQUksSUFBb0I7QUFDMUMsZUFBVyxPQUFPLE9BQU8sS0FBSyxPQUFrQyxHQUFHO0FBQ2xFLFlBQU0sUUFBUyxRQUFvQyxHQUFHO0FBR3RELG1CQUFhLEdBQUcsSUFBSTtBQUNwQixVQUFJLENBQUMsUUFBUSxLQUFLLEVBQUcsa0JBQWlCLEtBQUssR0FBRyxJQUFJLE9BQU8sR0FBRyxFQUFFO0FBRzlELFlBQU0sT0FBTyxvQkFBb0IsR0FBRztBQUNwQyxZQUFNLFFBQVEsVUFBVSxJQUFJLElBQUk7QUFDaEMsVUFBSSxVQUFVLFVBQWEsVUFBVSxLQUFLO0FBQ3pDLHlCQUFpQixLQUFLLEdBQUcsSUFBSSxPQUFPLEdBQUcscUJBQU0sS0FBSywwRUFBYztBQUFBLE1BQ2pFLE9BQU87QUFDTixrQkFBVSxJQUFJLE1BQU0sR0FBRztBQUFBLE1BQ3hCO0FBQUEsSUFDRDtBQUNBLFNBQUssSUFBSSxJQUFJO0FBQUEsRUFDZDtBQUNBLFNBQU8sRUFBRSxNQUFNLE9BQU8sTUFBTSxpQkFBaUI7QUFDOUM7QUFJQSxTQUFTLGVBQWUsR0FBVyxHQUFtQjtBQUNyRCxNQUFJLElBQUksRUFBRyxRQUFPO0FBQ2xCLE1BQUksSUFBSSxFQUFHLFFBQU87QUFDbEIsU0FBTztBQUNSO0FBRU8sU0FBUyxtQkFBbUIsTUFBeUI7QUFFM0QsUUFBTSxTQUFvQixZQUFxQztBQUMvRCxhQUFXLFFBQVEsT0FBTyxLQUFLLElBQUksRUFBRSxLQUFLLGNBQWMsR0FBRztBQUMxRCxVQUFNLFVBQVUsS0FBSyxJQUFJO0FBQ3pCLFVBQU0sZ0JBQWdCLFlBQXFCO0FBQzNDLGVBQVcsT0FBTyxPQUFPLEtBQUssT0FBTyxFQUFFLEtBQUssY0FBYyxHQUFHO0FBQzVELG9CQUFjLEdBQUcsSUFBSSxRQUFRLEdBQUc7QUFBQSxJQUNqQztBQUNBLFdBQU8sSUFBSSxJQUFJO0FBQUEsRUFDaEI7QUFDQSxTQUFPLEtBQUssVUFBVSxRQUFRLE1BQU0sQ0FBQyxJQUFJO0FBQzFDO0FBUU8sU0FBUyxXQUNmLE1BQ0EsT0FDTztBQUdQLGFBQVcsUUFBUSxPQUFPO0FBQ3pCLFFBQUksS0FBSyxVQUFVLEtBQU07QUFDekIsVUFBTSxVQUFVLEtBQUssS0FBSyxJQUFJO0FBQzlCLFFBQUksQ0FBQyxRQUFTO0FBQ2QsV0FBTyxRQUFRLEtBQUssR0FBRztBQUN2QixRQUFJLE9BQU8sS0FBSyxPQUFPLEVBQUUsV0FBVyxFQUFHLFFBQU8sS0FBSyxLQUFLLElBQUk7QUFBQSxFQUM3RDtBQUNBLGFBQVcsUUFBUSxPQUFPO0FBQ3pCLFFBQUksS0FBSyxVQUFVLEtBQU07QUFDekIsUUFBSSxDQUFDLEtBQUssS0FBSyxJQUFJLEVBQUcsTUFBSyxLQUFLLElBQUksSUFBSSxZQUFxQjtBQUM3RCxTQUFLLEtBQUssSUFBSSxFQUFFLEtBQUssR0FBRyxJQUFJLEtBQUs7QUFBQSxFQUNsQztBQUNEO0FBU08sU0FBUyxVQUFVLE1BQWlCLFNBQWlCLFNBQTRCO0FBQ3ZGLFFBQU0sU0FBUyxHQUFHLE9BQU87QUFDekIsUUFBTSxVQUFVLENBQUMsU0FBMEIsU0FBUyxXQUFXLEtBQUssV0FBVyxNQUFNO0FBQ3JGLE1BQUksQ0FBQyxPQUFPLEtBQUssSUFBSSxFQUFFLEtBQUssT0FBTyxFQUFHLFFBQU87QUFFN0MsUUFBTSxlQUFlLG9CQUFJLElBQW9CO0FBQzdDLGFBQVcsUUFBUSxPQUFPLEtBQUssSUFBSSxHQUFHO0FBQ3JDLFFBQUksU0FBUyxRQUFTLGNBQWEsSUFBSSxNQUFNLE9BQU87QUFBQSxhQUMzQyxLQUFLLFdBQVcsTUFBTSxFQUFHLGNBQWEsSUFBSSxNQUFNLFVBQVUsS0FBSyxNQUFNLFFBQVEsTUFBTSxDQUFDO0FBQUEsRUFDOUY7QUFFQSxRQUFNLE1BQWlCLFlBQXFDO0FBRTVELGFBQVcsQ0FBQyxNQUFNLE9BQU8sS0FBSyxPQUFPLFFBQVEsSUFBSSxHQUFHO0FBQ25ELFFBQUksQ0FBQyxhQUFhLElBQUksSUFBSSxFQUFHLEtBQUksSUFBSSxJQUFJO0FBQUEsRUFDMUM7QUFFQSxhQUFXLENBQUMsTUFBTSxNQUFNLEtBQUssY0FBYztBQUMxQyxRQUFJLENBQUMsSUFBSSxNQUFNLEVBQUcsS0FBSSxNQUFNLElBQUksWUFBcUI7QUFDckQsZUFBVyxDQUFDLEtBQUssS0FBSyxLQUFLLE9BQU8sUUFBUSxLQUFLLElBQUksQ0FBQyxHQUFHO0FBQ3RELFVBQUksTUFBTSxFQUFFLEdBQUcsSUFBSTtBQUFBLElBQ3BCO0FBQUEsRUFDRDtBQUNBLFNBQU87QUFDUjtBQXdCTyxTQUFTLG9CQUNmLE1BQ0EsWUFDZ0I7QUEvU2pCO0FBZ1RDLE1BQUksVUFBcUIsQ0FBQztBQUMxQixNQUFJLGFBQTRCO0FBQ2hDLE1BQUksZUFBZSxNQUFNO0FBQ3hCLFVBQU0sU0FBUyxlQUFlLFVBQVU7QUFDeEMsY0FBVSxPQUFPO0FBQ2pCLGlCQUFhLE9BQU87QUFBQSxFQUNyQjtBQUVBLFFBQU0sVUFBVSxDQUFDLE1BQWMsUUFBd0IsS0FBSyxVQUFVLENBQUMsTUFBTSxHQUFHLENBQUM7QUFDakYsUUFBTSxjQUFjLG9CQUFJLElBQW1CO0FBQzNDLGFBQVcsS0FBSyxLQUFNLGFBQVksSUFBSSxRQUFRLEVBQUUsTUFBTSxFQUFFLEdBQUcsR0FBRyxFQUFFLEtBQUs7QUFFckUsUUFBTSxzQkFBNEQsQ0FBQztBQUNuRSxhQUFXLEtBQUssTUFBTTtBQUNyQixVQUFNLFlBQVcsYUFBUSxFQUFFLElBQUksTUFBZCxtQkFBa0IsRUFBRTtBQUNyQyxVQUFNLEtBQUssYUFBYSxTQUFZLFFBQVEsUUFBUSxJQUFJO0FBQ3hELFFBQUksT0FBTyxFQUFFLE9BQU87QUFDbkIsMEJBQW9CLEtBQUssRUFBRSxNQUFNLEVBQUUsTUFBTSxLQUFLLEVBQUUsS0FBSyxTQUFTLEVBQUUsT0FBTyxVQUFVLEdBQUcsQ0FBQztBQUFBLElBQ3RGO0FBQUEsRUFDRDtBQUNBLFFBQU0sY0FBNEMsQ0FBQztBQUNuRCxhQUFXLENBQUMsTUFBTSxPQUFPLEtBQUssT0FBTyxRQUFRLE9BQU8sR0FBRztBQUN0RCxlQUFXLENBQUMsS0FBSyxLQUFLLEtBQUssT0FBTyxRQUFRLE9BQU8sR0FBRztBQUNuRCxVQUFJLENBQUMsWUFBWSxJQUFJLFFBQVEsTUFBTSxHQUFHLENBQUMsR0FBRztBQUN6QyxvQkFBWSxLQUFLLEVBQUUsTUFBTSxLQUFLLFVBQVUsTUFBTSxDQUFDO0FBQUEsTUFDaEQ7QUFBQSxJQUNEO0FBQUEsRUFDRDtBQUNBLE1BQUksbUJBQW1CO0FBQ3ZCLE1BQUksY0FBYztBQUNsQixhQUFXLEtBQUssTUFBTTtBQUNyQixRQUFJLEVBQUUsVUFBVSxZQUFhO0FBQUEsUUFDeEI7QUFBQSxFQUNOO0FBQ0EsU0FBTztBQUFBLElBQ04sU0FBUyxLQUFLO0FBQUEsSUFDZDtBQUFBLElBQ0E7QUFBQSxJQUNBLGlCQUFpQixvQkFBb0IsV0FBVztBQUFBLElBQ2hEO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxFQUNEO0FBQ0Q7OztBQ3hVQSxJQUFNLE1BQU07QUFNWixJQUFNLGFBQWE7QUFDbkIsSUFBTSxjQUFjO0FBQ3BCLElBQU0sV0FBVztBQUNqQixJQUFNLFVBQVU7QUFHVCxTQUFTLHFCQUFxQixNQUFzQjtBQUMxRCxRQUFNLElBQUksd0JBQXdCLEtBQUssSUFBSTtBQUMzQyxNQUFJLENBQUMsRUFBRyxRQUFPO0FBQ2YsU0FBTyxFQUFFLENBQUMsRUFBRSxRQUFRLFdBQVcsRUFBRTtBQUNsQztBQWlCTyxTQUFTLGFBQ2YsV0FDQSxVQUNrQjtBQUNsQixRQUFNLFdBQTRCLENBQUM7QUFDbkMsTUFBSSxnQkFBZ0I7QUFDcEIsTUFBSSxrQkFBa0I7QUFDdEIsTUFBSSxZQUFZO0FBQ2hCLE1BQUksV0FBVztBQUVmLFdBQVMsSUFBSSxHQUFHLElBQUksV0FBVyxLQUFLO0FBRW5DLFVBQU0sT0FBTyxTQUFTLENBQUMsRUFBRSxRQUFRLFFBQVEsRUFBRTtBQUMzQyxRQUFJLENBQUMsaUJBQWlCO0FBQ3JCLFVBQUksTUFBTSxLQUFLLFFBQVEsS0FBSyxJQUFJLEdBQUc7QUFDbEMsd0JBQWdCO0FBQ2hCO0FBQUEsTUFDRDtBQUNBLFVBQUksZUFBZTtBQUNsQixZQUFJLFNBQVMsS0FBSyxJQUFJLEdBQUc7QUFDeEIsMEJBQWdCO0FBQ2hCLDRCQUFrQjtBQUFBLFFBQ25CO0FBQ0E7QUFBQSxNQUNEO0FBQ0Esd0JBQWtCO0FBQUEsSUFDbkI7QUFDQSxRQUFJLFdBQVcsR0FBRztBQUVqQixZQUFNLFdBQVcsWUFBWSxLQUFLLElBQUk7QUFDdEMsVUFBSSxZQUFZLFNBQVMsQ0FBQyxFQUFFLENBQUMsTUFBTSxhQUFhLFNBQVMsQ0FBQyxFQUFFLFVBQVUsVUFBVTtBQUMvRSxtQkFBVztBQUNYLG9CQUFZO0FBQUEsTUFDYjtBQUNBO0FBQUEsSUFDRDtBQUNBLFVBQU0sUUFBUSxXQUFXLEtBQUssSUFBSTtBQUNsQyxRQUFJLE9BQU87QUFDVixrQkFBWSxNQUFNLENBQUMsRUFBRSxDQUFDO0FBQ3RCLGlCQUFXLE1BQU0sQ0FBQyxFQUFFO0FBQ3BCO0FBQUEsSUFDRDtBQUNBLFVBQU0sSUFBSSxJQUFJLEtBQUssSUFBSTtBQUN2QixRQUFJLENBQUMsRUFBRztBQUNSLFVBQU0sVUFBVSxxQkFBcUIsRUFBRSxDQUFDLENBQUMsRUFBRSxLQUFLO0FBQ2hELGFBQVMsS0FBSztBQUFBLE1BQ2IsTUFBTTtBQUFBLE1BQ04sT0FBTyxFQUFFLENBQUMsRUFBRTtBQUFBLE1BQ1o7QUFBQSxNQUNBLFlBQVksb0JBQW9CLE9BQU87QUFBQSxNQUN2QyxTQUFTO0FBQUEsSUFDVixDQUFDO0FBQUEsRUFDRjtBQUNBLFNBQU87QUFDUjtBQUdPLFNBQVMscUJBQXFCLFNBQW1DO0FBQ3ZFLFFBQU0sUUFBUSxRQUFRLE1BQU0sSUFBSTtBQUNoQyxRQUFNLE1BQU0sYUFBYSxNQUFNLFFBQVEsQ0FBQyxNQUFNLE1BQU0sQ0FBQyxDQUFDO0FBQ3RELFNBQU8sa0JBQWtCLElBQUksSUFBSSxDQUFDLE9BQU8sRUFBRSxHQUFHLEdBQUcsS0FBSyxFQUFFLFdBQVcsRUFBRSxDQUFDLEVBQUU7QUFBQSxJQUN2RSxDQUFDLEVBQUUsS0FBSyxNQUFNLEdBQUcsS0FBSyxNQUFNO0FBQUEsRUFDN0I7QUFDRDtBQUdBLFNBQVMsa0JBQ1IsT0FDaUM7QUFDakMsUUFBTSxTQUFTLG9CQUFJLElBQW9CO0FBQ3ZDLFNBQU8sTUFBTSxJQUFJLENBQUMsU0FBUztBQTFINUI7QUEySEUsVUFBTSxNQUFLLFlBQU8sSUFBSSxLQUFLLEdBQUcsTUFBbkIsWUFBd0IsS0FBSztBQUN4QyxXQUFPLElBQUksS0FBSyxLQUFLLENBQUM7QUFDdEIsV0FBTyxFQUFFLEdBQUcsTUFBTSxZQUFZLEVBQUU7QUFBQSxFQUNqQyxDQUFDO0FBQ0Y7QUFzQkEsSUFBTSxlQUFlO0FBZ0JkLFNBQVMsa0JBQWtCLFNBQW9DO0FBQ3JFLFFBQU0sV0FBVyxxQkFBcUIsT0FBTztBQUM3QyxRQUFNLE9BQU8sU0FBUyxJQUFJLENBQUMsWUFBWTtBQUN0QyxVQUFNLFdBQVcsYUFBYSxLQUFLLFFBQVEsT0FBTztBQUNsRCxVQUFNLFlBQVksV0FDZjtBQUFBLE1BQ0EsU0FBUyxDQUFDLEVBQUUsUUFBUSx1QkFBdUIsRUFBRTtBQUFBLElBQzlDLEVBQUUsS0FBSyxJQUNOLFFBQVE7QUFDWCxXQUFPO0FBQUEsTUFDTjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQSxpQkFBaUIsb0JBQW9CLFNBQVM7QUFBQSxJQUMvQztBQUFBLEVBQ0QsQ0FBQztBQUNELFNBQU87QUFBQSxJQUNOLEtBQUssSUFBSSxDQUFDLFNBQVMsRUFBRSxHQUFHLEtBQUssS0FBSyxJQUFJLGdCQUFnQixFQUFFO0FBQUEsRUFDekQsRUFBRSxJQUFJLENBQUMsRUFBRSxLQUFLLE1BQU0sWUFBWSxHQUFHLEtBQUssT0FBTyxFQUFFLEdBQUcsTUFBTSxXQUFXLEVBQUU7QUFDeEU7QUFNTyxTQUFTLGtCQUFrQixTQUFpQixNQUFpQztBQUNuRixRQUFNLE9BQTBCLENBQUM7QUFDakMsYUFBVyxPQUFPLGtCQUFrQixPQUFPLEdBQUc7QUFDN0MsUUFBSSxDQUFDLElBQUksU0FBVTtBQUNuQixVQUFNLFFBQWUsSUFBSSxTQUFTLENBQUMsTUFBTSxpQkFBTyxjQUFjO0FBQzlELFNBQUssS0FBSztBQUFBLE1BQ1Q7QUFBQSxNQUNBLE1BQU0sSUFBSSxRQUFRO0FBQUEsTUFDbEIsT0FBTyxJQUFJLFFBQVE7QUFBQSxNQUNuQjtBQUFBLE1BQ0EsV0FBVyxJQUFJO0FBQUEsTUFDZixpQkFBaUIsSUFBSTtBQUFBLE1BQ3JCLFlBQVksSUFBSTtBQUFBLE1BQ2hCLEtBQUssWUFBWSxJQUFJLGlCQUFpQixJQUFJLFVBQVU7QUFBQSxNQUNwRCxtQkFBbUIsSUFBSSxjQUFjO0FBQUEsTUFDckMsU0FBUyxJQUFJLFFBQVE7QUFBQSxNQUNyQixnQkFBZ0IsSUFBSSxRQUFRLFFBQVEsUUFBUSwyQkFBMkIsRUFBRTtBQUFBLElBQzFFLENBQUM7QUFBQSxFQUNGO0FBQ0EsU0FBTztBQUNSO0FBd0JPLFNBQVMsMEJBQ2YsWUFDQSxjQUNBLGNBQ0EsaUJBQ2E7QUFDYixRQUFNLE1BQU0scUJBQXFCLFVBQVU7QUFDM0MsUUFBTSxXQUFXLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQyxNQUFNLEVBQUUsVUFBVSxDQUFDO0FBQ3JELFFBQU0sT0FBTyxxQkFBcUIsWUFBWTtBQUM5QyxRQUFNLFNBQXFCLENBQUM7QUFDNUIsYUFBVyxVQUFVLGNBQWM7QUFDbEMsVUFBTSxFQUFFLE1BQU0sV0FBVyxJQUFJLGdCQUFnQixRQUFRLFFBQVE7QUFFN0QsUUFBSSxPQUFPO0FBQ1gsUUFBSSxhQUFhO0FBQ2pCLGVBQVcsS0FBSyxLQUFLO0FBQ3BCLFVBQUksRUFBRSxlQUFlLE1BQU07QUFDMUI7QUFDQSxZQUFJLFNBQVMsWUFBWTtBQUN4Qix1QkFBYSxFQUFFO0FBQ2Y7QUFBQSxRQUNEO0FBQUEsTUFDRDtBQUFBLElBQ0Q7QUFDQSxRQUFJLGFBQWEsRUFBRztBQUNwQixVQUFNLFlBQVksZ0JBQWdCLElBQUksTUFBTTtBQUM1QyxVQUFNLGFBQWEsY0FBYztBQUNqQyxRQUFJLGNBQWMsY0FBYyxXQUFZO0FBQzVDLFVBQU0sVUFBVSxLQUFLLEtBQUssQ0FBQyxNQUFNLEVBQUUsU0FBUyxVQUFVO0FBQ3RELFFBQUksQ0FBQyxRQUFTO0FBQ2QsVUFBTSxTQUFTLFlBQVksUUFBUSxZQUFZLFFBQVEsVUFBVTtBQUNqRSxRQUFJLGdCQUFnQixJQUFJLE1BQU0sRUFBRztBQUNqQyxRQUFJLFdBQVcsT0FBUTtBQUN2QixXQUFPLEtBQUssRUFBRSxRQUFRLFFBQVEsUUFBUSxXQUFXLENBQUM7QUFBQSxFQUNuRDtBQUNBLFNBQU87QUFDUjs7O0FGalFPLElBQU0sc0JBQXNCLHlCQUFZLE9BQWU7QUFHdkQsSUFBTSx5QkFBeUIseUJBQVksT0FBYTtBQVUvRCxJQUFNLGVBQWUsd0JBQVcsT0FBZTtBQUFBLEVBQzlDLFFBQVEsTUFBTTtBQUFBLEVBQ2QsT0FBTyxPQUFPLElBQUk7QUFDakIsZUFBVyxVQUFVLEdBQUcsU0FBUztBQUNoQyxVQUFJLE9BQU8sR0FBRyxtQkFBbUIsRUFBRyxRQUFPLE9BQU87QUFBQSxJQUNuRDtBQUNBLFdBQU87QUFBQSxFQUNSO0FBQ0QsQ0FBQztBQUVELElBQU0sa0JBQWtCLHdCQUFXLE9BQWU7QUFBQSxFQUNqRCxRQUFRLE1BQU07QUFBQSxFQUNkLE9BQU8sT0FBTyxJQUFJO0FBQ2pCLGVBQVcsVUFBVSxHQUFHLFNBQVM7QUFDaEMsVUFBSSxPQUFPLEdBQUcsc0JBQXNCLEVBQUcsUUFBTyxRQUFRO0FBQUEsSUFDdkQ7QUFDQSxXQUFPO0FBQUEsRUFDUjtBQUNELENBQUM7QUFJRCxJQUFNLGlCQUFpQixvQkFBSSxJQUFnRDtBQUMzRSxTQUFTLGlCQUFpQixPQUFtRDtBQUM1RSxNQUFJLE9BQU8sZUFBZSxJQUFJLEtBQUs7QUFDbkMsTUFBSSxDQUFDLE1BQU07QUFDVixXQUFPLHVCQUFXLEtBQUssRUFBRSxPQUFPLG9CQUFvQixLQUFLLEdBQUcsQ0FBQztBQUM3RCxtQkFBZSxJQUFJLE9BQU8sSUFBSTtBQUFBLEVBQy9CO0FBQ0EsU0FBTztBQUNSO0FBQ0EsSUFBTSxXQUFXLHVCQUFXLEtBQUssRUFBRSxPQUFPLFVBQVUsQ0FBQztBQU9yRCxTQUFTLGlCQUFpQixNQUFrQixRQUFtQztBQWhFL0U7QUFpRUMsUUFBTSxNQUFNLEtBQUssTUFBTTtBQUN2QixRQUFNLE9BQU8sT0FBTyxZQUFZLElBQUk7QUFDcEMsUUFBTSxVQUFVLElBQUksNkJBQTRCO0FBQ2hELE1BQUksQ0FBQyxLQUFNLFFBQU8sUUFBUSxPQUFPO0FBRWpDLFFBQU0sV0FBVyxhQUFhLElBQUksT0FBTyxDQUFDLE1BQU0sSUFBSSxLQUFLLElBQUksQ0FBQyxFQUFFLElBQUk7QUFDcEUsUUFBTSxTQUFTLG9CQUFJLElBQW9CO0FBQ3ZDLGFBQVcsV0FBVyxVQUFVO0FBQy9CLFVBQU0sZUFBYyxZQUFPLElBQUksUUFBUSxVQUFVLE1BQTdCLFlBQWtDLEtBQUs7QUFDM0QsV0FBTyxJQUFJLFFBQVEsWUFBWSxVQUFVO0FBQ3pDLFVBQU0sUUFBUSxPQUFPLFlBQVksTUFBTSxRQUFRLFlBQVksVUFBVTtBQUNyRSxRQUFJLFVBQVUsZUFBZSxVQUFVLE9BQVE7QUFFL0MsVUFBTSxPQUFPLElBQUksS0FBSyxRQUFRLE9BQU8sQ0FBQztBQUN0QyxZQUFRO0FBQUEsTUFDUCxLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxVQUFVLGNBQWMsaUJBQWlCLFFBQVEsS0FBSyxJQUFJO0FBQUEsSUFDM0Q7QUFBQSxFQUNEO0FBQ0EsU0FBTyxRQUFRLE9BQU87QUFDdkI7QUFFTyxTQUFTLHNCQUFzQixRQUErQjtBQUNwRSxRQUFNLFNBQVMsdUJBQVc7QUFBQSxJQUN6QixNQUE2QjtBQUFBLE1BSzVCLFlBQVksTUFBa0I7QUFIOUIsYUFBUSxlQUFlO0FBQ3ZCLGFBQVEsb0JBQW9CO0FBRzNCLGFBQUssY0FBYyxLQUFLLFFBQVEsSUFBSTtBQUFBLE1BQ3JDO0FBQUEsTUFFQSxPQUFPLFFBQTBCO0FBQ2hDLGNBQU0sVUFBVSxPQUFPLE1BQU0sTUFBTSxZQUFZO0FBQy9DLGNBQU0sZUFBZSxPQUFPLE1BQU0sTUFBTSxlQUFlO0FBQ3ZELFlBQ0MsT0FBTyxjQUNQLFlBQVksS0FBSyxnQkFDakIsaUJBQWlCLEtBQUssbUJBQ3JCO0FBQ0QsZUFBSyxjQUFjLEtBQUssUUFBUSxPQUFPLElBQUk7QUFBQSxRQUM1QztBQUFBLE1BQ0Q7QUFBQSxNQUVRLFFBQVEsTUFBaUM7QUFDaEQsYUFBSyxlQUFlLEtBQUssTUFBTSxNQUFNLFlBQVk7QUFDakQsYUFBSyxvQkFBb0IsS0FBSyxNQUFNLE1BQU0sZUFBZTtBQUN6RCxlQUFPLGlCQUFpQixNQUFNLE1BQU07QUFBQSxNQUNyQztBQUFBLElBQ0Q7QUFBQSxJQUNBLEVBQUUsYUFBYSxDQUFDLE1BQU0sRUFBRSxZQUFZO0FBQUEsRUFDckM7QUFDQSxTQUFPLENBQUMsY0FBYyxpQkFBaUIsTUFBTTtBQUM5Qzs7O0FHL0ZPLElBQU0sWUFBWTtBQVd6QixTQUFTLFlBQ1IsU0FDQSxPQUNhO0FBQ2IsUUFBTSxTQUFxQixvQkFBSSxJQUFJO0FBR25DLGFBQVcsT0FBTyxPQUFPLEtBQUssT0FBTyxFQUFFLEtBQUssR0FBRztBQUM5QyxVQUFNLFdBQVcsUUFBUSxHQUFHO0FBRTVCLFVBQU0sUUFBUSxRQUFRLFFBQVE7QUFDOUIsUUFBSSxDQUFDLE1BQU87QUFDWixVQUFNLEVBQUUsTUFBTSxXQUFXLElBQUksZ0JBQWdCLEtBQUssS0FBSztBQUN2RCxRQUFJLENBQUMsT0FBTyxJQUFJLElBQUksRUFBRyxRQUFPLElBQUksTUFBTSxvQkFBSSxJQUFJLENBQUM7QUFDakQsVUFBTSxlQUFlLE9BQU8sSUFBSSxJQUFJO0FBQ3BDLFFBQUksZ0JBQWdCLENBQUMsYUFBYSxJQUFJLFVBQVUsR0FBRztBQUNsRCxtQkFBYSxJQUFJLFlBQVksS0FBSztBQUFBLElBQ25DO0FBQUEsRUFDRDtBQUNBLFNBQU87QUFDUjtBQW9CTyxJQUFNLGFBQU4sTUFBaUI7QUFBQSxFQXdCdkIsWUFBNkIsS0FBVTtBQUFWO0FBdEI3QjtBQUFBLGdCQUFrQixDQUFDO0FBRW5CO0FBQUEscUJBQTJCO0FBRTNCO0FBQUEsNEJBQTZCLENBQUM7QUFFOUI7QUFBQSx3QkFBZTtBQUVmO0FBQUEsbUJBQVU7QUFFVixTQUFpQixZQUFZLG9CQUFJLElBQWdCO0FBRWpEO0FBQUEsU0FBUSxVQUE0QixRQUFRLFFBQVE7QUFFcEQ7QUFBQSxTQUFRLFdBQVc7QUFDbkIsU0FBUSxvQkFBb0I7QUFFNUI7QUFBQSxTQUFpQixZQUFZLG9CQUFJLElBQXlCO0FBRTFEO0FBQUEsU0FBUSxjQUFjLG9CQUFJLElBQXdCO0FBQ2xELFNBQVEscUJBQXFCO0FBQUEsRUFFVztBQUFBLEVBRWhDLFVBQXlCO0FBSWhDLFdBQU8sS0FBSyxJQUFJLE1BQU07QUFBQSxFQUN2QjtBQUFBLEVBRUEsU0FBUyxVQUFrQztBQUMxQyxTQUFLLFVBQVUsSUFBSSxRQUFRO0FBQzNCLFdBQU8sTUFBTSxLQUFLLFVBQVUsT0FBTyxRQUFRO0FBQUEsRUFDNUM7QUFBQSxFQUVRLFNBQWU7QUFDdEIsZUFBVyxZQUFZLEtBQUssVUFBVyxVQUFTO0FBQUEsRUFDakQ7QUFBQSxFQUVRLFVBQWEsTUFBb0M7QUFDeEQsVUFBTSxNQUFNLEtBQUssUUFBUSxLQUFLLE1BQU0sSUFBSTtBQUN4QyxTQUFLLFVBQVUsSUFBSSxNQUFNLE1BQU0sTUFBUztBQUN4QyxXQUFPO0FBQUEsRUFDUjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFNUSxlQUNQLEtBQ0EsVUFNVTtBQUNWLFFBQUksTUFBTSxLQUFLLGtCQUFtQixRQUFPO0FBQ3pDLFVBQU0sVUFDTCxtQkFBbUIsU0FBUyxJQUFJLE1BQU0sbUJBQW1CLEtBQUssSUFBSSxLQUNsRSxTQUFTLGNBQWMsS0FBSyxhQUM1QixTQUFTLGlCQUFpQixLQUFLLGdCQUMvQixTQUFTLGlCQUFpQixLQUFLLElBQUksTUFBTSxLQUFLLGlCQUFpQixLQUFLLElBQUk7QUFDekUsU0FBSyxvQkFBb0I7QUFDekIsUUFBSSxDQUFDLFFBQVMsUUFBTztBQUNyQixTQUFLLE9BQU8sU0FBUztBQUNyQixTQUFLLFlBQVksU0FBUztBQUMxQixTQUFLLG1CQUFtQixTQUFTO0FBQ2pDLFNBQUssZUFBZSxTQUFTO0FBQzdCLFNBQUs7QUFDTCxTQUFLLG1CQUFtQjtBQUN4QixTQUFLLE9BQU87QUFDWixXQUFPO0FBQUEsRUFDUjtBQUFBO0FBQUEsRUFHQSxNQUFjLFVBQWtDO0FBQy9DLFVBQU0sVUFBVSxLQUFLLFFBQVE7QUFDN0IsUUFBSSxDQUFFLE1BQU0sUUFBUSxPQUFPLFNBQVMsRUFBSSxRQUFPO0FBQy9DLFdBQU8sUUFBUSxLQUFLLFNBQVM7QUFBQSxFQUM5QjtBQUFBLEVBRVEsZ0JBQWdCLEtBS3RCO0FBQ0QsUUFBSSxRQUFRLE1BQU07QUFDakIsYUFBTyxFQUFFLE1BQU0sQ0FBQyxHQUFHLFdBQVcsTUFBTSxrQkFBa0IsQ0FBQyxHQUFHLGNBQWMsTUFBTTtBQUFBLElBQy9FO0FBQ0EsVUFBTSxTQUFTLGVBQWUsR0FBRztBQUNqQyxXQUFPO0FBQUEsTUFDTixNQUFNLE9BQU87QUFBQSxNQUNiLFdBQVcsT0FBTztBQUFBLE1BQ2xCLGtCQUFrQixPQUFPO0FBQUEsTUFDekIsY0FBYztBQUFBLElBQ2Y7QUFBQSxFQUNEO0FBQUE7QUFBQSxFQUdBLFNBQXdCO0FBQ3ZCLFdBQU8sS0FBSyxVQUFVLFlBQVk7QUFDakMsWUFBTSxNQUFNLEVBQUUsS0FBSztBQUNuQixVQUFJLE1BQXFCO0FBQ3pCLFVBQUksVUFBeUI7QUFDN0IsVUFBSTtBQUNILGNBQU0sTUFBTSxLQUFLLFFBQVE7QUFBQSxNQUMxQixTQUFTLEdBQUc7QUFDWCxrQkFBVSxpQ0FBUyxFQUFZLE9BQU87QUFBQSxNQUN2QztBQUNBLFVBQUksU0FBUztBQUNaLGFBQUssZUFBZSxLQUFLO0FBQUEsVUFDeEIsTUFBTSxDQUFDO0FBQUEsVUFDUCxXQUFXO0FBQUEsVUFDWCxrQkFBa0IsQ0FBQztBQUFBLFVBQ25CLGNBQWM7QUFBQSxRQUNmLENBQUM7QUFDRDtBQUFBLE1BQ0Q7QUFDQSxXQUFLLGVBQWUsS0FBSyxLQUFLLGdCQUFnQixHQUFHLENBQUM7QUFBQSxJQUNuRCxDQUFDO0FBQUEsRUFDRjtBQUFBLEVBRVEscUJBQTJCO0FBQ2xDLFNBQUssY0FBYyxvQkFBSSxJQUFJO0FBQzNCLFNBQUsscUJBQXFCLEtBQUs7QUFBQSxFQUNoQztBQUFBO0FBQUEsRUFHQSxhQUFhLE1BQW1DO0FBbE5qRDtBQW1ORSxVQUFNLFNBQVMsS0FBSyxVQUFVLElBQUksSUFBSTtBQUN0QyxRQUFJLE9BQVEsUUFBTztBQUNuQixVQUFNLFFBQVEsb0JBQUksSUFBWTtBQUM5QixVQUFNLE9BQU8sS0FBSyxJQUFJLE1BQU0sc0JBQXNCLElBQUk7QUFDdEQsUUFBSSxNQUFNO0FBQ1QsWUFBTSxRQUFRLEtBQUssSUFBSSxjQUFjLGFBQWEsSUFBYTtBQUMvRCxpQkFBVyxNQUFLLG9DQUFPLGFBQVAsWUFBbUIsQ0FBQyxHQUFHO0FBQ3RDLGNBQU0sSUFBSSxvQkFBb0IsRUFBRSxPQUFPLENBQUM7QUFBQSxNQUN6QztBQUFBLElBQ0Q7QUFDQSxTQUFLLFVBQVUsSUFBSSxNQUFNLEtBQUs7QUFDOUIsV0FBTztBQUFBLEVBQ1I7QUFBQTtBQUFBLEVBR0EsZ0JBQWdCLE1BQW9CO0FBQ25DLFNBQUssVUFBVSxPQUFPLElBQUk7QUFDMUIsU0FBSyxxQkFBcUI7QUFBQSxFQUMzQjtBQUFBLEVBRVEsY0FBYyxNQUFpQztBQUN0RCxRQUFJLEtBQUssdUJBQXVCLEtBQUssUUFBUyxNQUFLLG1CQUFtQjtBQUN0RSxRQUFJLFNBQVMsS0FBSyxZQUFZLElBQUksSUFBSTtBQUN0QyxRQUFJLE9BQVEsUUFBTztBQUNuQixVQUFNLFVBQVUsS0FBSyxLQUFLLElBQUk7QUFDOUIsUUFBSSxDQUFDLFFBQVMsUUFBTztBQUNyQixhQUFTLFlBQVksU0FBUyxLQUFLLGFBQWEsSUFBSSxDQUFDO0FBQ3JELFNBQUssWUFBWSxJQUFJLE1BQU0sTUFBTTtBQUNqQyxXQUFPO0FBQUEsRUFDUjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBV0EsWUFBWSxNQUFjLE1BQWMsWUFBa0M7QUEzUDNFO0FBNFBFLFVBQU0sU0FBUyxLQUFLLGNBQWMsSUFBSTtBQUN0QyxRQUFJLENBQUMsT0FBUSxRQUFPO0FBQ3BCLFVBQU0sZUFBZSxPQUFPLElBQUksb0JBQW9CLElBQUksQ0FBQztBQUN6RCxRQUFJLENBQUMsYUFBYyxRQUFPO0FBQzFCLFlBQU8sa0JBQWEsSUFBSSxVQUFVLE1BQTNCLFlBQWdDO0FBQUEsRUFDeEM7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQVFBLGFBQWEsTUFBYyxnQkFBd0IsWUFBNEI7QUFDOUUsVUFBTSxVQUFVLEtBQUssS0FBSyxJQUFJO0FBRTlCLFVBQU0sT0FBTyxvQkFBb0IsY0FBYztBQUMvQyxRQUFJLFNBQVM7QUFDWixZQUFNLFFBQVEsS0FBSyxhQUFhLElBQUk7QUFHcEMsaUJBQVcsT0FBTyxPQUFPLEtBQUssT0FBTyxFQUFFLEtBQUssR0FBRztBQUM5QyxjQUFNLFdBQVcsZ0JBQWdCLEtBQUssS0FBSztBQUMzQyxZQUFJLFNBQVMsU0FBUyxRQUFRLFNBQVMsZUFBZSxZQUFZO0FBQ2pFLGlCQUFPO0FBQUEsUUFDUjtBQUFBLE1BQ0Q7QUFBQSxJQUNEO0FBQ0EsV0FBTyxZQUFZLE1BQU0sVUFBVTtBQUFBLEVBQ3BDO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxFQVNBLE9BQ0MsT0FDd0I7QUFDeEIsV0FBTyxLQUFLLFVBQVUsWUFBWTtBQUNqQyxZQUFNLE1BQU0sRUFBRSxLQUFLO0FBQ25CLFlBQU0sTUFBTSxNQUFNLEtBQUssUUFBUTtBQUMvQixVQUFJLE9BQWtCLENBQUM7QUFDdkIsVUFBSSxRQUFRLE1BQU07QUFDakIsY0FBTSxTQUFTLGVBQWUsR0FBRztBQUNqQyxZQUFJLE9BQU8sT0FBTztBQUNqQixpQkFBTztBQUFBLFlBQ04sSUFBSTtBQUFBLFlBQ0osU0FBUztBQUFBLFlBQ1QsT0FBTyw4Q0FBMEIsT0FBTyxLQUFLO0FBQUEsVUFDOUM7QUFBQSxRQUNEO0FBQ0EsZUFBTyxlQUFlLE9BQU8sSUFBSTtBQUFBLE1BQ2xDLE9BQU87QUFDTixlQUFPLFlBQXFDO0FBQUEsTUFDN0M7QUFDQSxpQkFBVyxNQUFNLEtBQUs7QUFDdEIsWUFBTSxhQUFhLG1CQUFtQixJQUFJO0FBQzFDLFVBQUksUUFBUSxRQUFRLGVBQWUsS0FBSztBQUN2QyxhQUFLLGVBQWUsS0FBSyxLQUFLLGdCQUFnQixHQUFHLENBQUM7QUFDbEQsZUFBTyxFQUFFLElBQUksTUFBTSxTQUFTLE1BQU07QUFBQSxNQUNuQztBQUNBLFlBQU0sS0FBSyxRQUFRLEVBQUUsTUFBTSxXQUFXLFVBQVU7QUFDaEQsV0FBSyxlQUFlLEtBQUssS0FBSyxnQkFBZ0IsVUFBVSxDQUFDO0FBQ3pELGFBQU8sRUFBRSxJQUFJLE1BQU0sU0FBUyxLQUFLO0FBQUEsSUFDbEMsQ0FBQztBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR0EsV0FBVyxTQUFpQixTQUF3QztBQUNuRSxXQUFPLEtBQUssVUFBVSxZQUFZO0FBQ2pDLFlBQU0sTUFBTSxFQUFFLEtBQUs7QUFDbkIsWUFBTSxNQUFNLE1BQU0sS0FBSyxRQUFRO0FBQy9CLFVBQUksUUFBUSxNQUFNO0FBQ2pCLGVBQU8sRUFBRSxJQUFJLE1BQU0sU0FBUyxNQUFNO0FBQUEsTUFDbkM7QUFDQSxZQUFNLFNBQVMsZUFBZSxHQUFHO0FBQ2pDLFVBQUksT0FBTyxPQUFPO0FBRWpCLGVBQU8sRUFBRSxJQUFJLE9BQU8sU0FBUyxPQUFPLE9BQU8sT0FBTyxNQUFNO0FBQUEsTUFDekQ7QUFDQSxZQUFNLFdBQVcsVUFBVSxPQUFPLE1BQU0sU0FBUyxPQUFPO0FBQ3hELFVBQUksYUFBYSxPQUFPLE1BQU07QUFDN0IsZUFBTyxFQUFFLElBQUksTUFBTSxTQUFTLE1BQU07QUFBQSxNQUNuQztBQUNBLFlBQU0sYUFBYSxtQkFBbUIsUUFBUTtBQUM5QyxZQUFNLEtBQUssUUFBUSxFQUFFLE1BQU0sV0FBVyxVQUFVO0FBQ2hELFdBQUssVUFBVSxPQUFPLE9BQU87QUFDN0IsV0FBSyxlQUFlLEtBQUssS0FBSyxnQkFBZ0IsVUFBVSxDQUFDO0FBQ3pELGFBQU8sRUFBRSxJQUFJLE1BQU0sU0FBUyxLQUFLO0FBQUEsSUFDbEMsQ0FBQztBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFPQSx3QkFBd0M7QUFoV3pDO0FBaVdFLFVBQU0sTUFBc0IsQ0FBQztBQUM3QixlQUFXLENBQUMsTUFBTSxPQUFPLEtBQUssT0FBTyxRQUFRLEtBQUssSUFBSSxHQUFHO0FBQ3hELFlBQU0sT0FBTyxLQUFLLElBQUksTUFBTSxzQkFBc0IsSUFBSTtBQUN0RCxVQUFJLENBQUMsTUFBTTtBQUNWLG1CQUFXLENBQUMsS0FBSyxLQUFLLEtBQUssT0FBTyxRQUFRLE9BQU8sR0FBRztBQUNuRCxjQUFJLEtBQUssRUFBRSxNQUFNLEtBQUssT0FBTyxRQUFRLGVBQWUsQ0FBQztBQUFBLFFBQ3REO0FBQ0E7QUFBQSxNQUNEO0FBQ0EsWUFBTSxRQUFRLEtBQUssSUFBSSxjQUFjLGFBQWEsSUFBYTtBQUMvRCxVQUFJLENBQUMsTUFBTztBQUNaLFlBQU0sWUFBWSxXQUFNLGFBQU4sWUFBa0IsQ0FBQztBQUNyQyxZQUFNLFFBQVEsSUFBSSxJQUFJLFNBQVMsSUFBSSxDQUFDLE1BQU0sb0JBQW9CLEVBQUUsT0FBTyxDQUFDLENBQUM7QUFDekUsWUFBTSxnQkFBZ0Isb0JBQUksSUFBb0I7QUFDOUMsaUJBQVcsS0FBSyxVQUFVO0FBQ3pCLGNBQU0sT0FBTyxvQkFBb0IsRUFBRSxPQUFPO0FBQzFDLHNCQUFjLElBQUksUUFBTyxtQkFBYyxJQUFJLElBQUksTUFBdEIsWUFBMkIsS0FBSyxDQUFDO0FBQUEsTUFDM0Q7QUFDQSxpQkFBVyxDQUFDLEtBQUssS0FBSyxLQUFLLE9BQU8sUUFBUSxPQUFPLEdBQUc7QUFDbkQsY0FBTSxFQUFFLE1BQU0sV0FBVyxJQUFJLGdCQUFnQixLQUFLLEtBQUs7QUFDdkQsY0FBTSxhQUFZLG1CQUFjLElBQUksSUFBSSxNQUF0QixZQUEyQjtBQUM3QyxZQUFJLFlBQVksWUFBWTtBQUMzQixjQUFJLEtBQUssRUFBRSxNQUFNLEtBQUssT0FBTyxRQUFRLGtCQUFrQixDQUFDO0FBQUEsUUFDekQ7QUFBQSxNQUNEO0FBQUEsSUFDRDtBQUNBLFdBQU87QUFBQSxFQUNSO0FBQUE7QUFBQSxFQUdBLHdCQUErQztBQUM5QyxVQUFNLFVBQVUsS0FBSyxzQkFBc0I7QUFDM0MsUUFBSSxRQUFRLFdBQVcsRUFBRyxRQUFPLFFBQVEsUUFBUSxFQUFFLElBQUksTUFBTSxTQUFTLE1BQU0sQ0FBQztBQUM3RSxXQUFPLEtBQUs7QUFBQSxNQUNYLFFBQVEsSUFBSSxDQUFDLFdBQVcsRUFBRSxNQUFNLE1BQU0sTUFBTSxLQUFLLE1BQU0sS0FBSyxPQUFPLEtBQUssRUFBRTtBQUFBLElBQzNFO0FBQUEsRUFDRDtBQUNEOzs7QUNwWE8sSUFBTSxjQUFjO0FBc0IzQixlQUFzQixzQkFBc0IsS0FBa0M7QUFDN0UsUUFBTSxPQUEwQixDQUFDO0FBQ2pDLFFBQU0sUUFBUSxvQkFBSSxJQUFZO0FBRTlCLFFBQU0saUJBQWlCLG9CQUFJLElBQW9CO0FBQy9DLGFBQVcsUUFBUSxJQUFJLE1BQU0saUJBQWlCLEdBQUc7QUFDaEQsUUFBSSxLQUFLLFNBQVMsZUFBZSxLQUFLLEtBQUssV0FBVyxHQUFHLFdBQVcsR0FBRyxHQUFHO0FBQ3pFO0FBQUEsSUFDRDtBQUNBLFFBQUk7QUFDSixRQUFJO0FBQ0gsZ0JBQVUsTUFBTSxJQUFJLE1BQU0sS0FBSyxJQUFJO0FBQUEsSUFDcEMsU0FBUTtBQUNQO0FBQUEsSUFDRDtBQUNBLFVBQU0sV0FBVyxrQkFBa0IsU0FBUyxLQUFLLElBQUk7QUFDckQsUUFBSSxTQUFTLFNBQVMsR0FBRztBQUN4QixXQUFLLEtBQUssR0FBRyxRQUFRO0FBQ3JCLFlBQU0sSUFBSSxLQUFLLElBQUk7QUFDbkIscUJBQWUsSUFBSSxLQUFLLE1BQU0sT0FBTztBQUFBLElBQ3RDO0FBQUEsRUFDRDtBQUNBLE1BQUksaUJBQWlCO0FBQ3JCLE1BQUksWUFBWTtBQUNoQixRQUFNLFVBQXVCLENBQUM7QUFDOUIsYUFBVyxPQUFPLE1BQU07QUFDdkIsUUFBSSxJQUFJLFVBQVUsWUFBYTtBQUFBLFFBQzFCO0FBQ0wsWUFBUSxLQUFLLEVBQUUsTUFBTSxJQUFJLE1BQU0sS0FBSyxJQUFJLEtBQUssT0FBTyxJQUFJLE1BQU0sQ0FBQztBQUFBLEVBQ2hFO0FBSUEsUUFBTSxhQUFtQyxDQUFDO0FBQzFDLFFBQU0sV0FBVztBQUNqQixhQUFXLFlBQVksT0FBTztBQUM3QixVQUFNLFdBQVcsS0FBSyxPQUFPLENBQUMsTUFBTSxFQUFFLFNBQVMsUUFBUTtBQUN2RCxVQUFNLFVBQVUsZUFBZSxJQUFJLFFBQVE7QUFDM0MsUUFBSSxPQUFPLFlBQVksU0FBVTtBQUNqQyxVQUFNLGVBQWUsSUFBSTtBQUFBLE1BQ3hCLGtCQUFrQixPQUFPLEVBQUUsSUFBSSxDQUFDLFFBQVEsSUFBSSxlQUFlO0FBQUEsSUFDNUQ7QUFDQSxlQUFXLE9BQU8sVUFBVTtBQUMzQixVQUFJLENBQUMsSUFBSSxrQkFBbUI7QUFDNUIsWUFBTSxJQUFJLFNBQVMsS0FBSyxJQUFJLEdBQUc7QUFDL0IsVUFBSSxDQUFDLEVBQUc7QUFDUixVQUFJLGFBQWEsSUFBSSxJQUFJLEdBQUcsR0FBRztBQUM5QixtQkFBVyxLQUFLO0FBQUEsVUFDZixNQUFNLElBQUk7QUFBQSxVQUNWLEtBQUssSUFBSTtBQUFBLFVBQ1QsTUFBTSxFQUFFLENBQUM7QUFBQSxVQUNULFlBQVksU0FBUyxFQUFFLENBQUMsR0FBRyxFQUFFO0FBQUEsUUFDOUIsQ0FBQztBQUFBLE1BQ0Y7QUFBQSxJQUNEO0FBQUEsRUFDRDtBQUNBLFNBQU87QUFBQSxJQUNOO0FBQUEsSUFDQSxXQUFXLE1BQU07QUFBQSxJQUNqQjtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLEVBQ0Q7QUFDRDtBQUVBLFNBQVMsWUFBb0I7QUFDNUIsUUFBTSxJQUFJLG9CQUFJLEtBQUs7QUFDbkIsUUFBTSxNQUFNLENBQUMsTUFBc0IsT0FBTyxDQUFDLEVBQUUsU0FBUyxHQUFHLEdBQUc7QUFDNUQsU0FDQyxHQUFHLEVBQUUsWUFBWSxDQUFDLEdBQUcsSUFBSSxFQUFFLFNBQVMsSUFBSSxDQUFDLENBQUMsR0FBRyxJQUFJLEVBQUUsUUFBUSxDQUFDLENBQUMsSUFDekQsSUFBSSxFQUFFLFNBQVMsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFdBQVcsQ0FBQyxDQUFDLEdBQUcsSUFBSSxFQUFFLFdBQVcsQ0FBQyxDQUFDO0FBRW5FO0FBNEJBLGVBQWUsVUFBVSxTQUF3QixNQUE2QjtBQUM3RSxRQUFNLFFBQVEsS0FBSyxNQUFNLEdBQUcsRUFBRSxPQUFPLENBQUMsTUFBTSxFQUFFLFNBQVMsQ0FBQztBQUN4RCxNQUFJLFVBQVU7QUFDZCxhQUFXLFFBQVEsT0FBTztBQUN6QixjQUFVLFFBQVEsV0FBVyxJQUFJLE9BQU8sR0FBRyxPQUFPLElBQUksSUFBSTtBQUMxRCxRQUFJLENBQUUsTUFBTSxRQUFRLE9BQU8sT0FBTyxHQUFJO0FBQ3JDLFlBQU0sUUFBUSxNQUFNLE9BQU87QUFBQSxJQUM1QjtBQUFBLEVBQ0Q7QUFDRDtBQUdBLFNBQVMsUUFBUSxHQUFvQixHQUE2QjtBQUNqRSxTQUFPLEVBQUUsU0FBUyxFQUFFLFFBQVEsRUFBRSxVQUFVLEVBQUUsU0FBUyxFQUFFLFFBQVEsRUFBRSxPQUFPLEVBQUUsWUFBWSxFQUFFO0FBQ3ZGO0FBU0EsZUFBc0IscUJBQ3JCLEtBQ0EsTUFDZ0M7QUF2S2pDO0FBMEtDLFFBQU0sVUFBVSxJQUFJLE1BQU07QUFDMUIsUUFBTSxZQUFZLEdBQUcsV0FBVyxJQUFJLFVBQVUsQ0FBQztBQUMvQyxRQUFNLFNBQStCO0FBQUEsSUFDcEM7QUFBQSxJQUNBLGVBQWU7QUFBQSxJQUNmLGVBQWU7QUFBQSxJQUNmLGFBQWE7QUFBQSxJQUNiLGFBQWEsb0JBQUksSUFBWTtBQUFBLElBQzdCLGFBQWEsQ0FBQztBQUFBLElBQ2QsZUFBZSxvQkFBSSxJQUFvQjtBQUFBLElBQ3ZDLGVBQWUsb0JBQUksSUFBb0I7QUFBQSxJQUN2QyxjQUFjO0FBQUEsSUFDZCxRQUFRLENBQUM7QUFBQSxFQUNWO0FBRUEsUUFBTSxTQUFTLG9CQUFJLElBQStCO0FBQ2xELGFBQVcsT0FBTyxNQUFNO0FBQ3ZCLFFBQUksQ0FBQyxPQUFPLElBQUksSUFBSSxJQUFJLEVBQUcsUUFBTyxJQUFJLElBQUksTUFBTSxDQUFDLENBQUM7QUFDbEQsaUJBQU8sSUFBSSxJQUFJLElBQUksTUFBbkIsbUJBQXNCLEtBQUs7QUFBQSxFQUM1QjtBQUVBLGFBQVcsQ0FBQyxNQUFNLFFBQVEsS0FBSyxRQUFRO0FBQ3RDLFVBQU0sWUFBWSxLQUFLLFNBQVMsV0FBVyxNQUFNLFVBQVUsTUFBTTtBQUFBLEVBQ2xFO0FBQ0EsU0FBTztBQUNSO0FBR0EsZUFBZSxZQUNkLEtBQ0EsU0FDQSxXQUNBLE1BQ0EsVUFDQSxRQUNnQjtBQUNoQixRQUFNLE9BQU8sSUFBSSxNQUFNLHNCQUFzQixJQUFJO0FBQ2pELE1BQUksQ0FBQyxNQUFNO0FBQ1YsV0FBTyxPQUFPLEtBQUssR0FBRyxJQUFJLHdEQUFXO0FBQ3JDO0FBQUEsRUFDRDtBQUdBLE1BQUk7QUFDSixNQUFJO0FBQ0gsY0FBVSxNQUFNLElBQUksTUFBTSxLQUFLLElBQWE7QUFBQSxFQUM3QyxTQUFTLEdBQUc7QUFDWCxXQUFPLE9BQU8sS0FBSyxHQUFHLElBQUksdUNBQVUsRUFBWSxPQUFPLDBCQUFNO0FBQzdEO0FBQUEsRUFDRDtBQUtBLFFBQU0sWUFBWSxrQkFBa0IsU0FBUyxJQUFJO0FBQ2pELFFBQU0sU0FBNEIsQ0FBQztBQUNuQyxhQUFXLFNBQVMsVUFBVTtBQUM3QixVQUFNLFFBQVEsVUFBVSxLQUFLLENBQUMsTUFBTSxRQUFRLEdBQUcsS0FBSyxDQUFDO0FBQ3JELFFBQUksT0FBTztBQUNWLGFBQU8sS0FBSyxLQUFLO0FBQUEsSUFDbEIsT0FBTztBQUNOLGFBQU87QUFDUCxhQUFPLE9BQU87QUFBQSxRQUNiLEdBQUcsSUFBSSxJQUFJLE1BQU0sT0FBTyxDQUFDO0FBQUEsTUFDMUI7QUFBQSxJQUNEO0FBQUEsRUFDRDtBQUNBLE1BQUksT0FBTyxXQUFXLEVBQUc7QUFDekIsU0FBTyxjQUFjLElBQUksTUFBTSxPQUFPO0FBRXRDLE1BQUk7QUFFSCxVQUFNLGFBQWEsR0FBRyxTQUFTLElBQUksSUFBSTtBQUN2QyxVQUFNLFNBQVMsV0FBVyxNQUFNLEdBQUcsV0FBVyxZQUFZLEdBQUcsQ0FBQztBQUM5RCxVQUFNLFVBQVUsU0FBUyxNQUFNO0FBQy9CLFVBQU0sUUFBUSxNQUFNLFlBQVksT0FBTztBQUN2QyxXQUFPO0FBQUEsRUFDUixTQUFTLEdBQUc7QUFDWCxXQUFPLE9BQU8sS0FBSyxHQUFHLElBQUksdUNBQVUsRUFBWSxPQUFPLHdEQUFXO0FBQ2xFO0FBQUEsRUFDRDtBQUVBLE1BQUk7QUFDSCxVQUFNLFFBQVEsUUFBUSxNQUFNLElBQUk7QUFDaEMsVUFBTSxVQUE2QixDQUFDO0FBQ3BDLGVBQVcsU0FBUyxRQUFRO0FBRzNCLFlBQU0sZUFBZSxNQUFNLE1BQU0sSUFBSTtBQUNyQyxZQUFNLGFBQWEsYUFBYSxTQUFTLElBQUksSUFBSSxPQUFPO0FBQ3hELFVBQUksYUFBYSxRQUFRLFFBQVEsRUFBRSxNQUFNLE1BQU0sU0FBUztBQUV2RCxlQUFPLE9BQU8sS0FBSyxHQUFHLElBQUksSUFBSSxNQUFNLE9BQU8sQ0FBQywyRUFBZTtBQUMzRDtBQUFBLE1BQ0Q7QUFDQSxZQUFNLE1BQU0sSUFBSSxJQUFJLE1BQU0saUJBQWlCO0FBQzNDLGNBQVEsS0FBSyxLQUFLO0FBQUEsSUFDbkI7QUFDQSxRQUFJLFFBQVEsV0FBVyxFQUFHO0FBQzFCLFVBQU0sZUFBZSxNQUFNLEtBQUssSUFBSTtBQUNwQyxVQUFNLElBQUksTUFBTSxPQUFPLE1BQWUsWUFBWTtBQUNsRCxXQUFPO0FBRVAsZUFBVyxTQUFTLFNBQVM7QUFDNUIsYUFBTztBQUNQLGFBQU8sWUFBWSxJQUFJLEdBQUcsSUFBSSxJQUFJLE1BQU0sSUFBSSxFQUFFO0FBQzlDLGFBQU8sWUFBWSxLQUFLLEtBQUs7QUFBQSxJQUM5QjtBQUNBLFdBQU8sY0FBYyxJQUFJLE1BQU0sWUFBWTtBQUFBLEVBQzVDLFNBQVMsR0FBRztBQUNYLFdBQU8sT0FBTyxLQUFLLEdBQUcsSUFBSSx1Q0FBVSxFQUFZLE9BQU8sUUFBRztBQUFBLEVBQzNEO0FBQ0Q7OztBQ2pSTyxJQUFNLGlCQUFOLE1BQXFCO0FBQUEsRUFBckI7QUFDTixTQUFpQixZQUFZLG9CQUFJLElBQW1DO0FBQ3BFLFNBQVEsTUFBa0I7QUFDMUIsU0FBUSxRQUEyQjtBQUFBO0FBQUEsRUFFbkMsT0FBTyxLQUFVLE9BQXlCO0FBQ3pDLFNBQUssTUFBTTtBQUNYLFNBQUssUUFBUTtBQUNiLFNBQUssV0FBVztBQUFBLEVBQ2pCO0FBQUEsRUFFQSxTQUFlO0FBQ2QsZUFBVyxZQUFZLEtBQUssVUFBVSxPQUFPLEVBQUcsVUFBUyxXQUFXO0FBQ3BFLFNBQUssVUFBVSxNQUFNO0FBQ3JCLFNBQUssTUFBTTtBQUNYLFNBQUssUUFBUTtBQUFBLEVBQ2Q7QUFBQTtBQUFBLEVBR0EsYUFBbUI7QUE1QnBCO0FBNkJFLFVBQU0sTUFBTSxLQUFLO0FBQ2pCLFFBQUksQ0FBQyxJQUFLO0FBQ1YsZUFBVyxRQUFRLElBQUksVUFBVSxnQkFBZ0IsU0FBUyxHQUFHO0FBQzVELFlBQU0sYUFBWSxVQUFLLFNBQUwsbUJBQVc7QUFDN0IsVUFBSSxDQUFDLFVBQVc7QUFDaEIsV0FBSyxlQUFlLFNBQVM7QUFDN0IsV0FBSyxXQUFXLFNBQVM7QUFBQSxJQUMxQjtBQUNBLFNBQUssY0FBYztBQUFBLEVBQ3BCO0FBQUEsRUFFUSxlQUFlLFdBQThCO0FBQ3BELFFBQUksS0FBSyxVQUFVLElBQUksU0FBUyxFQUFHO0FBQ25DLFFBQUksWUFBWTtBQUNoQixVQUFNLFdBQVcsSUFBSSxpQkFBaUIsTUFBTTtBQUUzQyxVQUFJLFVBQVc7QUFDZixrQkFBWTtBQUNaLGlCQUFXLE1BQU07QUFDaEIsb0JBQVk7QUFDWixZQUFJLFVBQVUsZ0JBQWdCLE1BQU8sTUFBSyxXQUFXLFNBQVM7QUFBQSxNQUMvRCxHQUFHLEdBQUc7QUFBQSxJQUNQLENBQUM7QUFDRCxhQUFTLFFBQVEsV0FBVyxFQUFFLFdBQVcsTUFBTSxTQUFTLE1BQU0sZUFBZSxLQUFLLENBQUM7QUFDbkYsU0FBSyxVQUFVLElBQUksV0FBVyxRQUFRO0FBQUEsRUFDdkM7QUFBQSxFQUVRLGdCQUFzQjtBQUM3QixlQUFXLENBQUMsV0FBVyxRQUFRLEtBQUssS0FBSyxXQUFXO0FBQ25ELFVBQUksVUFBVSxnQkFBZ0IsT0FBTztBQUNwQyxpQkFBUyxXQUFXO0FBQ3BCLGFBQUssVUFBVSxPQUFPLFNBQVM7QUFBQSxNQUNoQztBQUFBLElBQ0Q7QUFBQSxFQUNEO0FBQUE7QUFBQSxFQUdRLFdBQVcsV0FBOEI7QUFsRWxEO0FBbUVFLFVBQU0sTUFBTSxLQUFLO0FBQ2pCLFVBQU0sUUFBUSxLQUFLO0FBQ25CLFFBQUksQ0FBQyxPQUFPLENBQUMsTUFBTztBQUNwQixVQUFNLFFBQU8sU0FBSSxVQUFVLGNBQWMsTUFBNUIsbUJBQStCO0FBRTVDLFVBQU0sUUFBUSxVQUFVLGlCQUE4QixrQkFBa0I7QUFDeEUsUUFBSSxNQUFNLFdBQVcsRUFBRztBQUN4QixVQUFNLFNBQVMsb0JBQUksSUFBb0I7QUFDdkMsZUFBVyxTQUFTLE9BQU87QUFJMUIsWUFBTSxPQUFPLE1BQU0sUUFBcUIsaUJBQWlCO0FBQ3pELFVBQUksQ0FBQyxLQUFNO0FBRVgsV0FBSyxVQUFVLE9BQU8sZ0JBQWdCLFNBQVM7QUFDL0MsVUFBSSxDQUFDLFFBQVEsQ0FBQyxNQUFNLEtBQUssSUFBSSxFQUFHO0FBQ2hDLFlBQU0sUUFBTyxXQUFNLGdCQUFOLFlBQXFCO0FBQ2xDLFlBQU0sYUFBYSxvQkFBb0IsSUFBSTtBQUMzQyxVQUFJLFdBQVcsV0FBVyxFQUFHO0FBQzdCLFlBQU0sZUFBYyxZQUFPLElBQUksVUFBVSxNQUFyQixZQUEwQixLQUFLO0FBQ25ELGFBQU8sSUFBSSxZQUFZLFVBQVU7QUFDakMsWUFBTSxRQUFRLE1BQU0sWUFBWSxNQUFNLFlBQVksVUFBVTtBQUM1RCxVQUFJLFVBQVUsWUFBYSxNQUFLLFVBQVUsSUFBSSxjQUFjO0FBQUEsZUFDbkQsVUFBVSxPQUFRLE1BQUssVUFBVSxJQUFJLFNBQVM7QUFBQSxJQUN4RDtBQUFBLEVBQ0Q7QUFDRDs7O0FDekZBLHNCQUEwQztBQXdCbkMsSUFBTSxpQkFBaUI7QUFFdkIsSUFBTSxtQkFBeUM7QUFBQSxFQUNyRCxnQkFBZ0I7QUFBQSxFQUNoQixlQUFlO0FBQUEsRUFDZixXQUFXO0FBQUEsRUFDWCxVQUFVO0FBQ1g7QUFNTyxTQUFTLHFCQUFxQixHQUFrQztBQUN0RSxRQUFNLG9CQUFvQixvQkFBSSxJQUFJLENBQUMsV0FBVyxXQUFXLHFCQUFxQixPQUFPLENBQUM7QUFDdEYsTUFBSSxVQUFVO0FBQ2QsYUFBVyxPQUFPLENBQUMsa0JBQWtCLGlCQUFpQixhQUFhLFVBQVUsR0FBWTtBQUN4RixRQUFJLE9BQU8sRUFBRSxHQUFHLE1BQU0sWUFBWSxrQkFBa0IsSUFBSSxFQUFFLEdBQUcsRUFBRSxLQUFLLENBQUMsR0FBRztBQUN2RSxVQUFJLEVBQUUsR0FBRyxNQUFNLGdCQUFnQjtBQUM5QixVQUFFLEdBQUcsSUFBSTtBQUNULGtCQUFVO0FBQUEsTUFDWDtBQUFBLElBQ0Q7QUFBQSxFQUNEO0FBQ0EsU0FBTztBQUNSO0FBUU8sU0FBUyxpQkFBaUIsT0FBeUI7QUFDekQsTUFBSSxPQUFPLFVBQVUsU0FBVSxRQUFPO0FBQ3RDLFFBQU0sSUFBSSxNQUFNLEtBQUs7QUFDckIsTUFBSSxFQUFFLFdBQVcsS0FBSyxFQUFFLFNBQVMsR0FBSSxRQUFPO0FBQzVDLE1BQUksY0FBYyxLQUFLLENBQUMsRUFBRyxRQUFPO0FBQ2xDLE1BQUksWUFBWSxLQUFLLENBQUMsRUFBRyxRQUFPO0FBRWhDLE1BQUksc0JBQXNCLEtBQUssQ0FBQyxFQUFHLFFBQU87QUFDMUMsUUFBTSxVQUFVLGdGQUFnRixLQUFLLENBQUM7QUFDdEcsTUFBSSxTQUFTO0FBQ1osUUFBSSxDQUFDLGVBQWUsQ0FBQyxFQUFHLFFBQU87QUFFL0IsVUFBTSxhQUFhLFFBQVEsQ0FBQyxFQUFFLE1BQU0sU0FBUyxFQUFFLE9BQU8sQ0FBQyxTQUFTLEtBQUssU0FBUyxDQUFDO0FBQy9FLFdBQU8sV0FBVyxVQUFVO0FBQUEsRUFDN0I7QUFDQSxNQUFJLG1DQUFtQyxLQUFLLENBQUMsRUFBRyxRQUFPLGVBQWUsQ0FBQztBQUN2RSxNQUFJLG1CQUFtQixJQUFJLEVBQUUsWUFBWSxDQUFDLEVBQUcsUUFBTztBQUNwRCxTQUFPO0FBQ1I7QUFHQSxTQUFTLGVBQWUsR0FBb0I7QUFDM0MsTUFBSSxRQUFRO0FBQ1osYUFBVyxNQUFNLEdBQUc7QUFDbkIsUUFBSSxPQUFPLElBQUs7QUFBQSxhQUNQLE9BQU8sS0FBSztBQUNwQjtBQUNBLFVBQUksUUFBUSxFQUFHLFFBQU87QUFBQSxJQUN2QjtBQUFBLEVBQ0Q7QUFDQSxTQUFPLFVBQVU7QUFDbEI7QUFHQSxJQUFNLHFCQUFxQixvQkFBSSxJQUFJO0FBQUEsRUFDbEM7QUFBQSxFQUFPO0FBQUEsRUFBVTtBQUFBLEVBQVU7QUFBQSxFQUFTO0FBQUEsRUFBUTtBQUFBLEVBQVU7QUFBQSxFQUFRO0FBQUEsRUFBUztBQUFBLEVBQVM7QUFBQSxFQUNoRjtBQUFBLEVBQVE7QUFBQSxFQUFRO0FBQUEsRUFBUTtBQUFBLEVBQVc7QUFBQSxFQUFRO0FBQUEsRUFBUztBQUFBLEVBQVE7QUFBQSxFQUFRO0FBQUEsRUFBVTtBQUFBLEVBQzlFO0FBQUEsRUFBUTtBQUFBLEVBQVM7QUFBQSxFQUFVO0FBQUEsRUFBVTtBQUFBLEVBQVU7QUFBQSxFQUFVO0FBQUEsRUFBVTtBQUFBLEVBQVc7QUFBQSxFQUM5RTtBQUFBLEVBQVM7QUFBQSxFQUFTO0FBQUEsRUFBUztBQUFBLEVBQVk7QUFBQSxFQUFRO0FBQUEsRUFBTztBQUFBLEVBQWU7QUFBQSxFQUNyRTtBQUFBLEVBQVc7QUFBQSxFQUFhO0FBQUEsRUFBWTtBQUFBLEVBQWM7QUFBQSxFQUFjO0FBQUEsRUFBWTtBQUFBLEVBQzVFO0FBQUEsRUFBYTtBQUFBLEVBQWE7QUFBQSxFQUFhO0FBQUEsRUFBVztBQUFBLEVBQVk7QUFBQSxFQUFXO0FBQUEsRUFDekU7QUFBQSxFQUFhO0FBQUEsRUFBWTtBQUFBLEVBQWU7QUFDekMsQ0FBQztBQWVNLFNBQVMsc0JBQ2YsYUFDc0I7QUFDdEIsUUFBTSxVQUFVLFNBQVMsY0FBYyxPQUFPO0FBQzlDLFVBQVEsS0FBSztBQUNiLFdBQVMsS0FBSyxZQUFZLE9BQU87QUFHakMsUUFBTSxXQUFXLENBQUMsVUFBa0M7QUFDbkQsUUFBSSxPQUFPLFVBQVUsU0FBVSxRQUFPO0FBQ3RDLFVBQU0sVUFBVSxNQUFNLEtBQUs7QUFDM0IsUUFBSSxZQUFZLGtCQUFrQixRQUFRLFdBQVcsRUFBRyxRQUFPO0FBQy9ELFdBQU8saUJBQWlCLE9BQU8sSUFBSSxVQUFVO0FBQUEsRUFDOUM7QUFFQSxRQUFNLFNBQVMsTUFBWTtBQUMxQixVQUFNLElBQUksWUFBWTtBQUN0QixVQUFNLFNBQVMsU0FBUyxFQUFFLGNBQWM7QUFDeEMsVUFBTSxTQUFTLFNBQVMsRUFBRSxTQUFTO0FBQ25DLFVBQU0sUUFBUSxTQUFTLEVBQUUsYUFBYTtBQUN0QyxVQUFNLFFBQVEsU0FBUyxFQUFFLFFBQVE7QUFDakMsVUFBTSxhQUFhO0FBQUEsTUFDbEIsU0FBUyxtQkFBbUIsTUFBTSxNQUFNO0FBQUEsTUFDeEMsU0FBUyxjQUFjLE1BQU0sTUFBTTtBQUFBLElBQ3BDLEVBQUUsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLENBQUM7QUFDNUIsVUFBTSxZQUFZO0FBQUEsTUFDakIsUUFBUSxtQkFBbUIsS0FBSyxNQUFNO0FBQUEsTUFDdEMsUUFBUSxjQUFjLEtBQUssTUFBTTtBQUFBLElBQ2xDLEVBQUUsT0FBTyxDQUFDLE1BQU0sRUFBRSxTQUFTLENBQUM7QUFDNUIsVUFBTSxTQUFtQixDQUFDO0FBQzFCLFFBQUksV0FBVyxTQUFTLEVBQUcsUUFBTyxLQUFLLHNCQUFzQixXQUFXLEtBQUssR0FBRyxDQUFDLElBQUk7QUFDckYsUUFBSSxVQUFVLFNBQVMsRUFBRyxRQUFPLEtBQUsscUJBQXFCLFVBQVUsS0FBSyxHQUFHLENBQUMsSUFBSTtBQUNsRixZQUFRLGNBQWMsT0FBTyxLQUFLLElBQUk7QUFBQSxFQUN2QztBQUNBLFNBQU87QUFFUCxTQUFPO0FBQUEsSUFDTixTQUFTO0FBQUEsSUFDVCxTQUFTLE1BQU07QUFDZCxjQUFRLE9BQU87QUFBQSxJQUNoQjtBQUFBLEVBQ0Q7QUFDRDtBQUVPLElBQU0seUJBQU4sY0FBcUMsaUNBQWlCO0FBQUEsRUFLNUQsWUFDQyxLQUNpQixRQUNoQjtBQUlELFVBQU0sS0FBSyxNQUFlO0FBTFQ7QUFObEIsU0FBUSxnQkFBb0M7QUFDNUMsU0FBUSxlQUFtQztBQUMzQyxTQUFRLGNBQW1DO0FBQUEsRUFVM0M7QUFBQSxFQUVBLFVBQWdCO0FBbExqQjtBQW1MRSxVQUFNLEVBQUUsWUFBWSxJQUFJO0FBQ3hCLGdCQUFZLE1BQU07QUFDbEIsZUFBSyxnQkFBTDtBQUNBLFNBQUssY0FBYyxLQUFLLE9BQU8sTUFBTSxTQUFTLE1BQU0sS0FBSyxrQkFBa0IsQ0FBQztBQUU1RSxnQkFBWSxTQUFTLE1BQU0sRUFBRSxNQUFNLHlDQUFxQixDQUFDO0FBRXpELFVBQU0sZUFBZSxDQUNwQixNQUNBLE1BQ0EsUUFDVTtBQUNWLFVBQUksd0JBQVEsV0FBVyxFQUNyQixRQUFRLElBQUksRUFDWixRQUFRLElBQUksRUFDWixRQUFRLENBQUMsU0FBUztBQUNsQixhQUFLLGVBQWUsaUJBQWlCLEdBQUcsQ0FBQyxFQUN2QyxTQUFTLEtBQUssT0FBTyxTQUFTLEdBQUcsQ0FBQyxFQUNsQyxTQUFTLE9BQU8sVUFBVTtBQUMxQixnQkFBTSxVQUFVLE1BQU0sS0FBSztBQUczQixjQUFJLFFBQVEsV0FBVyxLQUFLLFlBQVksZ0JBQWdCO0FBQ3ZELGlCQUFLLE9BQU8sU0FBUyxHQUFHLElBQUk7QUFDNUIsa0JBQU0sS0FBSyxPQUFPLGFBQWE7QUFDL0I7QUFBQSxVQUNEO0FBQ0EsY0FBSSxDQUFDLGlCQUFpQixPQUFPLEVBQUc7QUFDaEMsZUFBSyxPQUFPLFNBQVMsR0FBRyxJQUFJO0FBQzVCLGdCQUFNLEtBQUssT0FBTyxhQUFhO0FBQUEsUUFDaEMsQ0FBQztBQUNGLGFBQUssVUFBVSxLQUFLLFNBQVMsTUFBTSxLQUFLLE9BQU8sU0FBUyxHQUFHLENBQUM7QUFBQSxNQUM3RCxDQUFDO0FBQUEsSUFDSDtBQUVBO0FBQUEsTUFDQztBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRDtBQUNBLGlCQUFhLGdFQUFjLDJGQUEwQixlQUFlO0FBQ3BFO0FBQUEsTUFDQztBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRDtBQUNBO0FBQUEsTUFDQztBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRDtBQUVBLFFBQUksd0JBQVEsV0FBVyxFQUNyQixRQUFRLHNDQUFRLEVBQ2hCLFFBQVEsZ0ZBQWUsRUFDdkI7QUFBQSxNQUFVLENBQUMsV0FDWCxPQUFPLGNBQWMsY0FBSSxFQUFFLFFBQVEsWUFBWTtBQUM5QyxhQUFLLE9BQU8sV0FBVyxFQUFFLEdBQUcsaUJBQWlCO0FBQzdDLGNBQU0sS0FBSyxPQUFPLGFBQWE7QUFDL0IsYUFBSyxRQUFRO0FBQUEsTUFDZCxDQUFDO0FBQUEsSUFDRjtBQUVELGdCQUFZLFNBQVMsTUFBTSxFQUFFLE1BQU0sMkJBQU8sQ0FBQztBQUMzQyxTQUFLLGVBQWUsWUFBWSxVQUFVO0FBQzFDLFVBQU0sZUFBZSxLQUFLLE9BQU8sTUFBTTtBQUN2QyxRQUFJLGFBQWEsU0FBUyxHQUFHO0FBQzVCLFlBQU0sT0FBTyxZQUFZLFVBQVUsRUFBRSxLQUFLLG9CQUFvQixDQUFDO0FBQy9ELFdBQUs7QUFBQSxRQUNKO0FBQUEsSUFDQyxhQUFhLE1BQU0sR0FBRyxFQUFFLEVBQUUsS0FBSyxJQUFJLEtBQ2xDLGFBQWEsU0FBUyxLQUFLO0FBQUEsc0JBQVUsYUFBYSxNQUFNLFlBQU87QUFBQSxNQUNsRTtBQUFBLElBQ0Q7QUFDQSxnQkFBWSxTQUFTLE1BQU0sRUFBRSxNQUFNLDJCQUFPLENBQUM7QUFDM0MsU0FBSyxnQkFBZ0IsWUFBWSxVQUFVO0FBQzNDLFVBQU0sYUFBYSxJQUFJLHdCQUFRLFdBQVcsRUFDeEMsUUFBUSxrREFBVSxFQUNsQixRQUFRLGtOQUF1RDtBQUNqRSxlQUFXO0FBQUEsTUFBVSxDQUFDLFdBQ3JCLE9BQU8sY0FBYyxjQUFJLEVBQUUsUUFBUSxZQUFZO0FBblFsRCxZQUFBQztBQW9RSSxjQUFNLFNBQVMsTUFBTSxLQUFLLE9BQU8sTUFBTSxzQkFBc0I7QUFDN0QsWUFBSSxDQUFDLE9BQU8sSUFBSTtBQUNmLGVBQUssT0FBTyxRQUFPQSxNQUFBLE9BQU8sVUFBUCxPQUFBQSxNQUFnQiwwQkFBTTtBQUFBLFFBQzFDLE9BQU87QUFDTixlQUFLLE9BQU8sT0FBTyxPQUFPLFVBQVUscURBQWEsOERBQVk7QUFBQSxRQUM5RDtBQUNBLGFBQUssa0JBQWtCO0FBQUEsTUFDeEIsQ0FBQztBQUFBLElBQ0Y7QUFFQSxnQkFBWSxTQUFTLE1BQU0sRUFBRSxNQUFNLGVBQUssQ0FBQztBQUN6QyxVQUFNLE9BQU8sWUFBWSxVQUFVO0FBQ25DLFNBQUssU0FBUyxLQUFLO0FBQUEsTUFDbEIsTUFBTTtBQUFBLElBQ1AsQ0FBQztBQUVELFNBQUssa0JBQWtCO0FBQUEsRUFDeEI7QUFBQSxFQUVRLFVBQVUsT0FBeUIsVUFBOEI7QUFDeEUsVUFBTSxTQUFTLFNBQVMsY0FBYyxNQUFNO0FBQzVDLFdBQU8sWUFBWTtBQUNuQixVQUFNLFFBQVEsTUFBWTtBQUV6QixZQUFNLE1BQWUsU0FBUztBQUM5QixZQUFNLFFBQVEsT0FBTyxRQUFRLFdBQVcsSUFBSSxLQUFLLElBQUk7QUFDckQsYUFBTyxNQUFNLGFBQWEsaUJBQWlCLEtBQUssS0FBSyxNQUFNLFdBQVcsR0FBRyxJQUFJLFFBQVE7QUFBQSxJQUN0RjtBQUNBLFVBQU07QUFDTixVQUFNLGlCQUFpQixTQUFTLEtBQUs7QUFDckMsVUFBTSxzQkFBc0IsWUFBWSxNQUFNO0FBQUEsRUFDL0M7QUFBQTtBQUFBLEVBR1Esb0JBQTBCO0FBQ2pDLFVBQU0sUUFBUSxLQUFLLE9BQU87QUFDMUIsUUFBSSxLQUFLLGNBQWM7QUFDdEIsV0FBSyxhQUFhLE1BQU07QUFDeEIsVUFBSSxNQUFNLFdBQVc7QUFDcEIsY0FBTSxNQUFNLEtBQUssYUFBYSxVQUFVLEVBQUUsS0FBSyxvQkFBb0IsQ0FBQztBQUNwRSxZQUFJO0FBQUEsVUFDSCxvREFBMkIsTUFBTSxTQUFTO0FBQUE7QUFBQSxRQUUzQztBQUFBLE1BQ0QsV0FBVyxDQUFDLE1BQU0sY0FBYztBQUMvQixhQUFLLGFBQWEsU0FBUyxLQUFLO0FBQUEsVUFDL0IsTUFBTTtBQUFBLFFBQ1AsQ0FBQztBQUFBLE1BQ0YsT0FBTztBQUNOLFlBQUksUUFBUTtBQUNaLFlBQUksVUFBVTtBQUNkLG1CQUFXLFNBQVMsT0FBTyxPQUFPLE1BQU0sSUFBSSxHQUFnQztBQUMzRTtBQUNBLHFCQUFXLE9BQU8sS0FBSyxLQUFLLEVBQUU7QUFBQSxRQUMvQjtBQUNBLGFBQUssYUFBYSxTQUFTLEtBQUs7QUFBQSxVQUMvQixNQUFNLDJCQUFPLEtBQUssNEJBQVEsT0FBTztBQUFBLFFBQ2xDLENBQUM7QUFBQSxNQUNGO0FBQUEsSUFDRDtBQUNBLFFBQUksS0FBSyxlQUFlO0FBQ3ZCLFdBQUssY0FBYyxNQUFNO0FBQ3pCLFVBQUksTUFBTSxXQUFXO0FBQ3BCLGFBQUssY0FBYyxTQUFTLEtBQUssRUFBRSxNQUFNLHlHQUFvQixDQUFDO0FBQzlEO0FBQUEsTUFDRDtBQUNBLFlBQU0sVUFBVSxNQUFNLHNCQUFzQjtBQUM1QyxVQUFJLFFBQVEsV0FBVyxHQUFHO0FBQ3pCLGFBQUssY0FBYyxTQUFTLEtBQUssRUFBRSxNQUFNLDZDQUFVLENBQUM7QUFDcEQ7QUFBQSxNQUNEO0FBQ0EsaUJBQVcsU0FBUyxTQUFTO0FBQzVCLGNBQU0sTUFBTSxLQUFLLGNBQWMsVUFBVSxFQUFFLEtBQUssbUJBQW1CLENBQUM7QUFDcEUsY0FBTSxTQUFTLE1BQU0sV0FBVyxpQkFBaUIsbUNBQVU7QUFDM0QsWUFBSSxRQUFRLEdBQUcsTUFBTSxJQUFJLE9BQU8sTUFBTSxHQUFHLFNBQUksTUFBTSxLQUFLLFNBQUksTUFBTSxRQUFHO0FBQUEsTUFDdEU7QUFBQSxJQUNEO0FBQUEsRUFDRDtBQUFBLEVBRUEsT0FBYTtBQW5WZDtBQW9WRSxlQUFLLGdCQUFMO0FBQ0EsU0FBSyxjQUFjO0FBQUEsRUFDcEI7QUFDRDs7O0FQaFVBLElBQU0sY0FBcUMsRUFBRSxXQUFXLGdCQUFNLE1BQU0sZUFBSztBQWV6RSxTQUFTLHNCQUFzQixJQUEyQztBQXRDMUU7QUF1Q0MsUUFBTSxlQUFlLG9CQUFJLElBQXlCO0FBQ2xELFFBQU0sU0FBUyxvQkFBSSxJQUFvQjtBQUN2QyxhQUFXLEtBQUssR0FBRyxpQkFBOEIsd0JBQXdCLEdBQUc7QUFDM0UsVUFBTSxPQUFPLHFCQUFvQixPQUFFLGdCQUFGLFlBQWlCLEVBQUU7QUFDcEQsVUFBTSxNQUFLLFlBQU8sSUFBSSxJQUFJLE1BQWYsWUFBb0IsS0FBSztBQUNwQyxXQUFPLElBQUksTUFBTSxDQUFDO0FBQ2xCLGlCQUFhLElBQUksR0FBRyxDQUFDO0FBQUEsRUFDdEI7QUFDQSxTQUFPO0FBQ1I7QUFNQSxTQUFTLHFCQUNSLFNBQ0EsWUFDaUY7QUFDakYsUUFBTSxRQUFRLFFBQVEsTUFBTSxJQUFJO0FBQ2hDLFFBQU0sTUFBTSxhQUFhLE1BQU0sUUFBUSxDQUFDLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDdEQsTUFBSSxTQUFzQztBQUMxQyxhQUFXLEtBQUssS0FBSztBQUNwQixRQUFJLEVBQUUsT0FBTyxXQUFZO0FBQ3pCLGFBQVM7QUFBQSxFQUNWO0FBQ0EsTUFBSSxDQUFDLE9BQVEsUUFBTztBQUNwQixNQUFJLGFBQWE7QUFDakIsYUFBVyxLQUFLLEtBQUs7QUFDcEIsUUFBSSxFQUFFLGVBQWUsT0FBTyxXQUFZO0FBQ3hDLFFBQUksTUFBTSxPQUFRO0FBQUEsRUFDbkI7QUFDQSxTQUFPLEVBQUUsUUFBUSxZQUFZLEtBQUssSUFBSSxZQUFZLENBQUMsRUFBRTtBQUN0RDtBQUdBLElBQXFCLHFCQUFyQixjQUFnRCx3QkFBTztBQUFBLEVBQXZEO0FBQUE7QUFDQyxvQkFBaUMsRUFBRSxHQUFHLGlCQUFpQjtBQUN2RCxTQUFTLFFBQVEsSUFBSSxXQUFXLEtBQUssR0FBRztBQUN4QyxTQUFpQixVQUFVLElBQUksZUFBZTtBQUM5QyxTQUFRLGlCQUE2QztBQUNyRCxTQUFRLGNBQW9EO0FBRTVEO0FBQUEsU0FBUSxlQUFlO0FBQUE7QUFBQSxFQUV2QixPQUFPLFNBQXVCO0FBQzdCLFFBQUksd0JBQU8sT0FBTztBQUFBLEVBQ25CO0FBQUEsRUFFQSxNQUFNLFNBQXdCO0FBQzdCLFVBQU0sS0FBSyxhQUFhO0FBQ3hCLFNBQUssaUJBQWlCLHNCQUFzQixNQUFNLEtBQUssUUFBUTtBQUUvRCxVQUFNLEtBQUssTUFBTSxPQUFPO0FBQ3hCLFNBQUssTUFBTSxTQUFTLE1BQU0sS0FBSyxXQUFXLENBQUM7QUFFM0MsU0FBSztBQUFBLE1BQ0osc0JBQXNCO0FBQUEsUUFDckIsYUFBYSxDQUFDLE1BQU0sTUFBTSxlQUFlLEtBQUssTUFBTSxZQUFZLE1BQU0sTUFBTSxVQUFVO0FBQUEsUUFDdEYsYUFBYSxDQUFDLFNBQVMsS0FBSyxZQUFZLElBQUk7QUFBQSxNQUM3QyxDQUFDO0FBQUEsSUFDRjtBQUVBLFNBQUs7QUFBQSxNQUE4QixDQUFDLElBQUksUUFDdkMsS0FBSyxxQkFBcUIsSUFBSSxJQUFJLFlBQVksSUFBSSxlQUFlLEVBQUUsQ0FBQztBQUFBLElBQ3JFO0FBRUEsU0FBSztBQUFBLE1BQ0osS0FBSyxJQUFJLE1BQU0sR0FBRyxVQUFVLENBQUMsU0FBUztBQUNyQyxZQUFJLEtBQUssU0FBUyxVQUFXLE1BQUssZUFBZTtBQUFBLGlCQUN4QyxnQkFBZ0IsdUJBQU8sTUFBSyxNQUFNLGdCQUFnQixLQUFLLElBQUk7QUFBQSxNQUNyRSxDQUFDO0FBQUEsSUFDRjtBQUNBLFNBQUs7QUFBQSxNQUNKLEtBQUssSUFBSSxNQUFNLEdBQUcsVUFBVSxDQUFDLFNBQVM7QUFDckMsWUFBSSxLQUFLLFNBQVMsVUFBVyxNQUFLLGVBQWU7QUFBQSxNQUNsRCxDQUFDO0FBQUEsSUFDRjtBQUNBLFNBQUs7QUFBQSxNQUNKLEtBQUssSUFBSSxNQUFNLEdBQUcsVUFBVSxDQUFDLE1BQU0sWUFBWTtBQUM5QyxZQUFJLEtBQUssU0FBUyxhQUFhLFlBQVksV0FBVztBQUNyRCxlQUFLLGVBQWU7QUFDcEI7QUFBQSxRQUNEO0FBQ0EsYUFBSyxNQUFNLGdCQUFnQixPQUFPO0FBQ2xDLGFBQUssa0JBQWtCO0FBQ3ZCLGFBQUssS0FBSyxNQUFNLFdBQVcsU0FBUyxLQUFLLElBQUksRUFBRTtBQUFBLFVBQzlDLENBQUMsV0FBVztBQUNYLGdCQUFJLENBQUMsT0FBTyxNQUFNLE9BQU8sT0FBTztBQUMvQixtQkFBSyxPQUFPLCtEQUFhLE9BQU8sS0FBSyxFQUFFO0FBQUEsWUFDeEM7QUFBQSxVQUNEO0FBQUEsVUFDQSxDQUFDLE1BQU07QUFHTixpQkFBSyxPQUFPLCtEQUFjLEVBQVksT0FBTyxFQUFFO0FBQUEsVUFDaEQ7QUFBQSxRQUNEO0FBQUEsTUFDRCxDQUFDO0FBQUEsSUFDRjtBQUNBLFNBQUs7QUFBQSxNQUNKLEtBQUssSUFBSSxNQUFNLEdBQUcsVUFBVSxDQUFDLFNBQVM7QUFDckMsWUFBSSxLQUFLLFNBQVMsVUFBVyxNQUFLLGVBQWU7QUFBQSxNQUNsRCxDQUFDO0FBQUEsSUFDRjtBQUNBLFNBQUs7QUFBQSxNQUNKLEtBQUssSUFBSSxjQUFjLEdBQUcsV0FBVyxDQUFDLFNBQVM7QUFDOUMsWUFBSSxFQUFFLGdCQUFnQix3QkFBUTtBQUM5QixhQUFLLE1BQU0sZ0JBQWdCLEtBQUssSUFBSTtBQU1wQyxhQUFLO0FBQ0wsYUFBSyxlQUFlO0FBQ3BCLGFBQUssaUJBQWlCO0FBQ3RCLGFBQUssUUFBUSxXQUFXO0FBQUEsTUFDekIsQ0FBQztBQUFBLElBQ0Y7QUFFQSxTQUFLO0FBQUEsTUFDSixLQUFLLElBQUksVUFBVSxHQUFHLHNCQUFzQixNQUFNO0FBQ2pELGFBQUssUUFBUSxXQUFXO0FBQ3hCLGFBQUssa0JBQWtCO0FBQUEsTUFDeEIsQ0FBQztBQUFBLElBQ0Y7QUFDQSxTQUFLO0FBQUEsTUFDSixLQUFLLElBQUksVUFBVSxHQUFHLGlCQUFpQixNQUFNO0FBQzVDLGFBQUssUUFBUSxXQUFXO0FBQ3hCLGFBQUssa0JBQWtCO0FBQUEsTUFDeEIsQ0FBQztBQUFBLElBQ0Y7QUFDQSxTQUFLO0FBQUEsTUFDSixLQUFLLElBQUksVUFBVSxHQUFHLGFBQWEsTUFBTTtBQUN4QyxhQUFLLFFBQVEsV0FBVztBQUN4QixhQUFLLGtCQUFrQjtBQUFBLE1BQ3hCLENBQUM7QUFBQSxJQUNGO0FBRUEsU0FBSyxXQUFXO0FBQUEsTUFDZixJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixlQUFlLENBQUMsYUFBYTtBQUM1QixjQUFNLE9BQU8sS0FBSyxJQUFJLFVBQVUsb0JBQW9CLDZCQUFZO0FBQ2hFLFlBQUksQ0FBQyxLQUFNLFFBQU87QUFDbEIsWUFBSSxDQUFDLFNBQVUsTUFBSyxLQUFLLHFCQUFxQixJQUFJO0FBQ2xELGVBQU87QUFBQSxNQUNSO0FBQUEsSUFDRCxDQUFDO0FBQ0QsU0FBSyxXQUFXO0FBQUEsTUFDZixJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixVQUFVLE1BQU0sS0FBSyxLQUFLLGFBQWE7QUFBQSxJQUN4QyxDQUFDO0FBRUQsU0FBSyxjQUFjLElBQUksdUJBQXVCLEtBQUssS0FBSyxJQUFJLENBQUM7QUFFN0QsU0FBSyxJQUFJLFVBQVUsY0FBYyxNQUFNO0FBQ3RDLFdBQUssUUFBUSxPQUFPLEtBQUssS0FBSyxLQUFLLEtBQUs7QUFDeEMsV0FBSyxXQUFXO0FBQUEsSUFDakIsQ0FBQztBQUFBLEVBQ0Y7QUFBQSxFQUVBLFdBQWlCO0FBM01sQjtBQTRNRSxlQUFLLG1CQUFMLG1CQUFxQjtBQUNyQixTQUFLLFFBQVEsT0FBTztBQUNwQixRQUFJLEtBQUssZ0JBQWdCLEtBQU0sY0FBYSxLQUFLLFdBQVc7QUFBQSxFQUM3RDtBQUFBLEVBRUEsTUFBTSxlQUE4QjtBQUNuQyxTQUFLLFdBQVc7QUFBQSxNQUNmLEdBQUc7QUFBQSxNQUNILEdBQUssTUFBTSxLQUFLLFNBQVM7QUFBQSxJQUMxQjtBQUdBLFFBQUkscUJBQXFCLEtBQUssUUFBUSxFQUFHLE9BQU0sS0FBSyxhQUFhO0FBQUEsRUFDbEU7QUFBQSxFQUVBLE1BQU0sZUFBOEI7QUEzTnJDO0FBNE5FLFVBQU0sS0FBSyxTQUFTLEtBQUssUUFBUTtBQUNqQyxlQUFLLG1CQUFMLG1CQUFxQjtBQUFBLEVBQ3RCO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM5QixRQUFJLEtBQUssZ0JBQWdCLEtBQU0sY0FBYSxLQUFLLFdBQVc7QUFDNUQsU0FBSyxjQUFjLFdBQVcsTUFBTTtBQUNuQyxXQUFLLGNBQWM7QUFDbkIsV0FBSyxLQUFLLE1BQU0sT0FBTztBQUFBLElBQ3hCLEdBQUcsR0FBRztBQUFBLEVBQ1A7QUFBQTtBQUFBLEVBR1EsYUFBbUI7QUFDMUIsU0FBSyxlQUFlO0FBQ3BCLFNBQUssaUJBQWlCO0FBQ3RCLFNBQUssUUFBUSxXQUFXO0FBQUEsRUFDekI7QUFBQSxFQUVRLHFCQUFxQixJQUF3QztBQUNwRSxlQUFXLFFBQVEsS0FBSyxJQUFJLFVBQVUsZ0JBQWdCLFVBQVUsR0FBRztBQUNsRSxZQUFNLE9BQU8sS0FBSztBQUNsQixVQUFJLEtBQU0sSUFBRyxJQUFJO0FBQUEsSUFDbEI7QUFBQSxFQUNEO0FBQUE7QUFBQSxFQUdRLGlCQUF1QjtBQUM5QixVQUFNLFNBQVMsS0FBSyxNQUFNLFVBQVUsVUFBVSxLQUFLO0FBQ25ELFNBQUsscUJBQXFCLENBQUMsU0FBUztBQTFQdEM7QUEyUEcsWUFBTSxNQUFNLFVBQUssV0FBTCxtQkFBMEM7QUFDdEQsK0JBQUksU0FBUyxFQUFFLFNBQVMsb0JBQW9CLEdBQUcsTUFBTSxFQUFFO0FBQUEsSUFDeEQsQ0FBQztBQUFBLEVBQ0Y7QUFBQTtBQUFBLEVBR1Esb0JBQTBCO0FBQ2pDLFNBQUsscUJBQXFCLENBQUMsU0FBUztBQWxRdEM7QUFtUUcsWUFBTSxNQUFNLFVBQUssV0FBTCxtQkFBMEM7QUFDdEQsK0JBQUksU0FBUyxFQUFFLFNBQVMsdUJBQXVCLEdBQUcsSUFBSSxFQUFFO0FBQUEsSUFDekQsQ0FBQztBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFPUSxZQUFZLElBQStCO0FBQ2xELFFBQUksUUFBdUI7QUFDM0IsU0FBSyxxQkFBcUIsQ0FBQyxTQUFTO0FBL1F0QztBQWdSRyxVQUFJLE1BQU87QUFDWCxZQUFLLFVBQUssV0FBTCxtQkFBMEMsUUFBTyxNQUFNLEtBQUssTUFBTTtBQUN0RSxnQkFBUSxLQUFLLEtBQUs7QUFBQSxNQUNuQjtBQUFBLElBQ0QsQ0FBQztBQUNELFdBQU87QUFBQSxFQUNSO0FBQUE7QUFBQSxFQUdRLG1CQUF5QjtBQUNoQyxTQUFLLHFCQUFxQixDQUFDLFNBQVM7QUExUnRDO0FBNlJHLFlBQU0sVUFBVSxLQUFLO0FBSXJCLFVBQUksUUFBTyxtQ0FBUyxjQUFhLFdBQVksU0FBUSxTQUFTLElBQUk7QUFBQSxlQUN6RCxTQUFPLHdDQUFTLGFBQVQsbUJBQW1CLGNBQWEsV0FBWSxTQUFRLFNBQVMsU0FBUyxJQUFJO0FBQUEsSUFDM0YsQ0FBQztBQUFBLEVBQ0Y7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFPUSxxQkFDUCxJQUNBLFlBQ0EsU0FDTztBQS9TVDtBQWdURSxRQUFJLENBQUMsS0FBSyxNQUFNLEtBQUssVUFBVSxFQUFHO0FBQ2xDLFVBQU0sV0FBMEIsQ0FBQztBQUNqQyxlQUFXLEtBQUssR0FBRyxpQkFBOEIsd0JBQXdCLEVBQUcsVUFBUyxLQUFLLENBQUM7QUFDM0YsUUFBSSxTQUFTLFdBQVcsRUFBRztBQUczQixRQUFJLHNCQUF1RDtBQUMzRCxRQUFJLFNBQVM7QUFDWixZQUFNLGVBQWUsUUFBUSxLQUFLLE1BQU0sSUFBSTtBQUM1QyxZQUFNLFVBQVUsYUFBYSxhQUFhLFFBQVEsQ0FBQyxNQUFNLGFBQWEsQ0FBQyxDQUFDO0FBQ3hFLFVBQUksUUFBUSxXQUFXLFNBQVMsUUFBUTtBQUN2QyxjQUFNLFFBQVEsS0FBSyx1QkFBdUIsVUFBVTtBQUNwRCxZQUFJLE9BQU87QUFDVixnQ0FBc0Isb0JBQUksSUFBSTtBQUM5QixtQkFBUyxJQUFJLEdBQUcsSUFBSSxTQUFTLFFBQVEsS0FBSztBQUN6QyxrQkFBTSxlQUFlLFFBQVEsWUFBWSxRQUFRLENBQUMsRUFBRTtBQUNwRCxnQ0FBb0IsSUFBSSxTQUFTLENBQUMsSUFBRyxXQUFNLElBQUksWUFBWSxNQUF0QixZQUEyQixDQUFDO0FBQUEsVUFDbEU7QUFBQSxRQUNEO0FBQUEsTUFDRDtBQUFBLElBQ0Q7QUFDQSxRQUFJLENBQUMsb0JBQXFCLHVCQUFzQixzQkFBc0IsRUFBRTtBQUN4RSxlQUFXLFdBQVcsVUFBVTtBQUMvQixZQUFNLE9BQU8scUJBQW9CLGFBQVEsZ0JBQVIsWUFBdUIsRUFBRTtBQUMxRCxVQUFJLEtBQUssV0FBVyxFQUFHO0FBQ3ZCLGNBQVEsVUFBVSxPQUFPLGdCQUFnQixTQUFTO0FBQ2xELFlBQU0sY0FBYSx5QkFBb0IsSUFBSSxPQUFPLE1BQS9CLFlBQW9DO0FBQ3ZELFlBQU0sUUFBUSxLQUFLLE1BQU0sWUFBWSxZQUFZLE1BQU0sVUFBVTtBQUNqRSxVQUFJLFVBQVUsWUFBYSxTQUFRLFVBQVUsSUFBSSxjQUFjO0FBQUEsZUFDdEQsVUFBVSxPQUFRLFNBQVEsVUFBVSxJQUFJLFNBQVM7QUFBQSxJQUMzRDtBQUFBLEVBQ0Q7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBTVEsdUJBQXVCLFlBQWdEO0FBclZoRjtBQXNWRSxVQUFNLE9BQU8sS0FBSyxJQUFJLE1BQU0sc0JBQXNCLFVBQVU7QUFDNUQsUUFBSSxFQUFFLGdCQUFnQix3QkFBUSxRQUFPO0FBQ3JDLFVBQU0sUUFBUSxLQUFLLElBQUksY0FBYyxhQUFhLElBQUk7QUFDdEQsVUFBTSxXQUFXLCtCQUFPO0FBQ3hCLFFBQUksQ0FBQyxZQUFZLFNBQVMsV0FBVyxFQUFHLFFBQU87QUFDL0MsVUFBTSxTQUFTLG9CQUFJLElBQW9CO0FBQ3ZDLFVBQU0sUUFBUSxvQkFBSSxJQUFvQjtBQUN0QyxlQUFXLEtBQUssVUFBVTtBQUN6QixZQUFNLE9BQU8sb0JBQW9CLEVBQUUsT0FBTztBQUMxQyxZQUFNLE1BQUssWUFBTyxJQUFJLElBQUksTUFBZixZQUFvQixLQUFLO0FBQ3BDLGFBQU8sSUFBSSxNQUFNLENBQUM7QUFDbEIsWUFBTSxJQUFJLEVBQUUsU0FBUyxNQUFNLE1BQU0sQ0FBQztBQUFBLElBQ25DO0FBQ0EsV0FBTztBQUFBLEVBQ1I7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsRUFPQSxNQUFjLHFCQUFxQixNQUFtQztBQTNXdkU7QUE0V0UsVUFBTSxPQUFPLEtBQUs7QUFDbEIsUUFBSSxDQUFDLE1BQU07QUFDVixXQUFLLE9BQU8sOERBQVk7QUFDeEI7QUFBQSxJQUNEO0FBQ0EsUUFBSSxLQUFLLE1BQU0sV0FBVztBQUN6QixXQUFLLE9BQU8sMkhBQXNDO0FBQ2xEO0FBQUEsSUFDRDtBQUNBLFFBQUksS0FBSyxRQUFRLE1BQU0sV0FBVztBQUNqQyxXQUFLLE9BQU8sNElBQXlCO0FBQ3JDO0FBQUEsSUFDRDtBQUNBLFVBQU0sU0FBUyxLQUFLO0FBQ3BCLFFBQUksQ0FBQyxVQUFVLE9BQU8sT0FBTyxhQUFhLFlBQVk7QUFDckQsV0FBSyxPQUFPLGtHQUFrQjtBQUM5QjtBQUFBLElBQ0Q7QUFDQSxVQUFNLFVBQVUscUJBQXFCLE9BQU8sU0FBUyxHQUFHLE9BQU8sVUFBVSxFQUFFLElBQUk7QUFDL0UsUUFBSSxDQUFDLFNBQVM7QUFDYixXQUFLLE9BQU8sa0dBQWtCO0FBQzlCO0FBQUEsSUFDRDtBQUNBLFVBQU0sRUFBRSxRQUFRLFdBQVcsSUFBSTtBQUcvQixVQUFNLE1BQU0sS0FBSyxNQUFNLGFBQWEsS0FBSyxNQUFNLE9BQU8sWUFBWSxVQUFVO0FBQzVFLFVBQU0sVUFBVSxLQUFLLE1BQU0sWUFBWSxLQUFLLE1BQU0sT0FBTyxZQUFZLFVBQVU7QUFDL0UsUUFBSSxPQUFxQjtBQUN6QixRQUFJLFlBQVksS0FBTSxRQUFPO0FBQUEsYUFDcEIsWUFBWSxZQUFhLFFBQU87QUFDekMsVUFBTSxTQUFTLE1BQU0sS0FBSyxNQUFNLE9BQU8sQ0FBQyxFQUFFLE1BQU0sS0FBSyxNQUFNLEtBQUssT0FBTyxLQUFLLENBQUMsQ0FBQztBQUM5RSxRQUFJLENBQUMsT0FBTyxJQUFJO0FBQ2YsV0FBSyxRQUFPLFlBQU8sVUFBUCxZQUFnQixnQ0FBTztBQUNuQztBQUFBLElBQ0Q7QUFDQSxVQUFNLFFBQVEsU0FBUyxPQUFPLFdBQU0sWUFBWSxJQUFJO0FBQ3BELFNBQUssT0FBTyxTQUFJLE9BQU8sT0FBTyxnQkFBTSxLQUFLLEVBQUU7QUFBQSxFQUM1QztBQUFBO0FBQUEsRUFHQSxNQUFjLGVBQThCO0FBQzNDLFVBQU0sT0FBTyxNQUFNLHNCQUFzQixLQUFLLEdBQUc7QUFDakQsUUFBSSxLQUFLLEtBQUssV0FBVyxHQUFHO0FBQzNCLFdBQUssT0FBTyx5SEFBMEI7QUFDdEM7QUFBQSxJQUNEO0FBRUEsVUFBTSxVQUFVLEtBQUssSUFBSSxNQUFNO0FBSS9CLFVBQU0sYUFBYyxNQUFNLFFBQVEsT0FBTyxTQUFTLElBQUssTUFBTSxRQUFRLEtBQUssU0FBUyxJQUFJO0FBQ3ZGLFVBQU0sT0FBTyxvQkFBb0IsS0FBSyxTQUFTLFVBQVU7QUFDekQsUUFBSSxlQUFlLEtBQUssS0FBSyxNQUFNLE1BQU0sSUFBSSxFQUFFLEtBQUs7QUFBQSxFQUNyRDtBQUNEO0FBTUEsSUFBTSxpQkFBTixjQUE2Qix1QkFBTTtBQUFBLEVBR2xDLFlBQ0MsS0FDaUIsUUFDQSxNQUNBLE1BQ2hCO0FBQ0QsVUFBTSxHQUFHO0FBSlE7QUFDQTtBQUNBO0FBTmxCLFNBQVEsVUFBVTtBQUFBLEVBU2xCO0FBQUEsRUFFQSxTQUFlO0FBQ2QsVUFBTSxFQUFFLFVBQVUsSUFBSTtBQUN0QixjQUFVLE1BQU07QUFDaEIsY0FBVSxTQUFTLE1BQU0sRUFBRSxNQUFNLHdEQUFnQixDQUFDO0FBRWxELFVBQU0sU0FBUyxVQUFVLFVBQVUsRUFBRSxLQUFLLHNCQUFzQixDQUFDO0FBQ2pFLFVBQU0sUUFBa0IsQ0FBQztBQUN6QixVQUFNO0FBQUEsTUFDTCxpQ0FBUSxLQUFLLEtBQUssU0FBUyx5Q0FBVyxLQUFLLEtBQUssY0FBYyw2QkFBUyxLQUFLLEtBQUssU0FBUyx1QkFBUSxLQUFLLEtBQUssS0FBSyxNQUFNO0FBQUEsSUFDeEg7QUFDQSxRQUFJLEtBQUssS0FBSyxZQUFZO0FBQ3pCLFlBQU0sS0FBSyw0REFBOEIsS0FBSyxLQUFLLFVBQVUsRUFBRTtBQUMvRCxZQUFNLEtBQUssNEhBQXdCO0FBQUEsSUFDcEMsT0FBTztBQUNOLFlBQU07QUFBQSxRQUNMLEtBQUssS0FBSyxrQkFDUCxrSEFDQSxtREFBVyxLQUFLLEtBQUssb0JBQW9CLE1BQU07QUFBQSxNQUNuRDtBQUNBLFVBQUksS0FBSyxLQUFLLFlBQVksU0FBUyxHQUFHO0FBQ3JDLGNBQU0sS0FBSyxvQ0FBVyxLQUFLLEtBQUssWUFBWSxNQUFNLDZGQUFrQjtBQUFBLE1BQ3JFO0FBQUEsSUFDRDtBQUNBLFVBQU0sS0FBSyxFQUFFO0FBQ2IsVUFBTSxLQUFLLDRIQUE0QztBQUN2RCxVQUFNLEtBQUssdUdBQWlDO0FBQzVDLFVBQU0sS0FBSyx1RkFBMEM7QUFDckQsUUFBSSxLQUFLLEtBQUssV0FBVyxTQUFTLEdBQUc7QUFDcEMsWUFBTSxLQUFLLEVBQUU7QUFDYixZQUFNLEtBQUssVUFBSyxLQUFLLEtBQUssV0FBVyxNQUFNLGlJQUF3QjtBQUNuRSxpQkFBVyxLQUFLLEtBQUssS0FBSyxXQUFXLE1BQU0sR0FBRyxDQUFDLEdBQUc7QUFDakQsY0FBTSxLQUFLLEtBQUssRUFBRSxJQUFJLE9BQU8sRUFBRSxHQUFHLDZDQUFVLEVBQUUsSUFBSSxnQkFBTSxFQUFFLFVBQVUsdUNBQVM7QUFBQSxNQUM5RTtBQUNBLFlBQU0sS0FBSyxvSkFBNEI7QUFBQSxJQUN4QztBQUNBLFdBQU8sUUFBUSxNQUFNLEtBQUssSUFBSSxDQUFDO0FBRS9CLFFBQUksS0FBSyxLQUFLLG9CQUFvQixTQUFTLEdBQUc7QUFDN0MsWUFBTSxTQUFTLFVBQVUsVUFBVSxFQUFFLEtBQUssc0JBQXNCLENBQUM7QUFDakUsYUFBTztBQUFBLFFBQ04sS0FBSyxLQUFLLG9CQUNSLE1BQU0sR0FBRyxFQUFFLEVBQ1gsSUFBSSxDQUFDLE1BQUc7QUFoZWQ7QUFnZWlCLG9CQUFHLEVBQUUsSUFBSSxPQUFPLEVBQUUsR0FBRyxzQkFBTyxFQUFFLE9BQU8sdUJBQU8sT0FBRSxhQUFGLFlBQWMsUUFBRztBQUFBLFNBQUcsRUFDM0UsS0FBSyxJQUFJLEtBQ1QsS0FBSyxLQUFLLG9CQUFvQixTQUFTLEtBQ3JDO0FBQUEsc0JBQVUsS0FBSyxLQUFLLG9CQUFvQixNQUFNLFlBQzlDO0FBQUEsTUFDTDtBQUFBLElBQ0Q7QUFFQSxVQUFNLE1BQU0sVUFBVSxVQUFVLEVBQUUsS0FBSyxxQkFBcUIsQ0FBQztBQUM3RCxVQUFNLFVBQVUsSUFBSSxTQUFTLFVBQVUsRUFBRSxNQUFNLDRCQUFRLEtBQUssY0FBYyxDQUFDO0FBQzNFLFVBQU0sU0FBUyxJQUFJLFNBQVMsVUFBVSxFQUFFLE1BQU0sZUFBSyxDQUFDO0FBQ3BELFFBQUksS0FBSyxLQUFLLFlBQVk7QUFDekIsY0FBUSxXQUFXO0FBQUEsSUFDcEI7QUFDQSxXQUFPLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxNQUFNLENBQUM7QUFDbkQsWUFBUSxpQkFBaUIsU0FBUyxNQUFNO0FBQ3ZDLFVBQUksS0FBSyxRQUFTO0FBQ2xCLFdBQUssVUFBVTtBQUNmLGNBQVEsV0FBVztBQUNuQixjQUFRLFFBQVEsMEJBQU07QUFDdEIsV0FBSyxLQUFLLFFBQVEsRUFBRSxLQUFLLENBQUMsWUFBWTtBQUNyQyxnQkFBUSxRQUFRLG9CQUFLO0FBQ3JCLGtCQUFVLFVBQVUsRUFBRSxLQUFLLHNCQUFzQixDQUFDLEVBQUUsUUFBUSxPQUFPO0FBQUEsTUFDcEUsQ0FBQztBQUFBLElBQ0YsQ0FBQztBQUFBLEVBQ0Y7QUFBQSxFQUVBLE1BQWMsVUFBMkI7QUEzZjFDO0FBNGZFLFVBQU0sUUFBa0IsQ0FBQztBQVN6QixVQUFNLFFBQVEsTUFBTSxLQUFLLE9BQU8sTUFBTSxPQUFPLENBQUMsQ0FBQztBQUMvQyxRQUFJLENBQUMsTUFBTSxJQUFJO0FBQ2QsWUFBTSxLQUFLLHlDQUFVLFdBQU0sVUFBTixZQUFlLG1EQUEwQixFQUFFO0FBQ2hFLFlBQU0sS0FBSyxzSUFBd0I7QUFDbkMsYUFBTyxNQUFNLEtBQUssSUFBSTtBQUFBLElBQ3ZCO0FBRUEsVUFBTSxRQUFRLE1BQU0scUJBQXFCLEtBQUssS0FBSyxLQUFLLEtBQUssSUFBSTtBQUNqRSxVQUFNO0FBQUEsTUFDTCxnQkFBTSxNQUFNLGFBQWEsOEJBQVUsTUFBTSxTQUFTO0FBQUEsMkJBQVcsTUFBTSxXQUFXLDZCQUFTLE1BQU0sYUFBYTtBQUFBLElBQzNHO0FBQ0EsUUFBSSxNQUFNLGVBQWUsR0FBRztBQUMzQixZQUFNLEtBQUssVUFBSyxNQUFNLFlBQVkscUtBQThCO0FBQUEsSUFDakU7QUFDQSxRQUFJLE1BQU0sT0FBTyxTQUFTLEdBQUc7QUFDNUIsWUFBTSxLQUFLLFVBQUssTUFBTSxPQUFPLE1BQU0sMkJBQU87QUFDMUMsWUFBTSxLQUFLLE1BQU0sT0FBTyxNQUFNLEdBQUcsRUFBRSxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQUEsSUFDaEQ7QUFDQSxRQUFJLE1BQU0sWUFBWSxXQUFXLEdBQUc7QUFDbkMsWUFBTSxLQUFLLGtHQUFrQjtBQUM3QixhQUFPLE1BQU0sS0FBSyxJQUFJO0FBQUEsSUFDdkI7QUFFQSxVQUFNLFFBQVEsS0FBSyxnQkFBZ0IsS0FBSztBQUN4QyxRQUFJLE1BQU0sa0JBQWtCLFNBQVMsR0FBRztBQUN2QyxZQUFNO0FBQUEsUUFDTCxVQUFLLE1BQU0sa0JBQWtCLE1BQU07QUFBQSxNQUNwQztBQUNBLFlBQU0sS0FBSyxNQUFNLGtCQUFrQixNQUFNLEdBQUcsQ0FBQyxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQUEsSUFDMUQ7QUFDQSxVQUFNLFFBQVEsTUFBTTtBQUdwQixRQUFJLFNBQVMsTUFBTSxLQUFLLE9BQU8sTUFBTSxPQUFPLEtBQUs7QUFDakQsUUFBSSxDQUFDLE9BQU8sR0FBSSxVQUFTLE1BQU0sS0FBSyxPQUFPLE1BQU0sT0FBTyxLQUFLO0FBQzdELFFBQUksQ0FBQyxPQUFPLElBQUk7QUFDZixZQUFNLEtBQUsscURBQVksWUFBTyxVQUFQLFlBQWdCLDBCQUFNLHNGQUFnQjtBQUM3RCxZQUFNLEtBQUssOENBQVcsTUFBTSxTQUFTLHlEQUFZO0FBQ2pELFlBQU0sS0FBSyx1RkFBZ0M7QUFDM0MsWUFBTTtBQUFBLFFBQ0wsTUFDRSxPQUFPLENBQUMsTUFBTSxFQUFFLFVBQVUsSUFBSSxFQUM5QixNQUFNLEdBQUcsRUFBRSxFQUNYLElBQUksQ0FBQyxNQUFNLE1BQU0sRUFBRSxJQUFJLFNBQVMsRUFBRSxHQUFHLE9BQU8sRUFBRSxLQUFLLEdBQUcsRUFDdEQsS0FBSyxJQUFJO0FBQUEsTUFDWjtBQUNBLGFBQU8sTUFBTSxLQUFLLElBQUk7QUFBQSxJQUN2QjtBQUNBLFVBQU0sS0FBSyxPQUFPLFVBQVUsNERBQWUscUVBQWM7QUFDekQsUUFBSSxNQUFNLGNBQWMsR0FBRztBQUMxQixZQUFNLEtBQUssaUNBQVEsTUFBTSxXQUFXLDRFQUFnQjtBQUFBLElBQ3JEO0FBQ0EsUUFBSSxNQUFNLGFBQWEsR0FBRztBQUN6QixZQUFNLEtBQUssaUNBQVEsTUFBTSxVQUFVLDRFQUFnQjtBQUFBLElBQ3BEO0FBQ0EsV0FBTyxNQUFNLEtBQUssSUFBSTtBQUFBLEVBQ3ZCO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBLEVBT1EsZ0JBQWdCLE9BS3RCO0FBR0EsVUFBTSxnQkFBZ0IsSUFBSTtBQUFBLE1BQ3pCLEtBQUssS0FBSyxXQUFXLElBQUksQ0FBQyxNQUFNO0FBQy9CLGNBQU0sTUFBTSxLQUFLLEtBQUssS0FBSyxLQUFLLENBQUMsTUFBTSxFQUFFLFNBQVMsRUFBRSxRQUFRLEVBQUUsUUFBUSxFQUFFLEdBQUc7QUFDM0UsZUFBTyxNQUFNLEdBQUcsRUFBRSxJQUFJLElBQUksSUFBSSxJQUFJLEtBQUs7QUFBQSxNQUN4QyxDQUFDO0FBQUEsSUFDRjtBQUNBLFVBQU0sUUFBbUUsQ0FBQztBQUMxRSxVQUFNLG9CQUE4QixDQUFDO0FBRXJDLFVBQU0sZ0JBQW9FLENBQUM7QUFDM0UsZUFBVyxPQUFPLE1BQU0sYUFBYTtBQUNwQyxVQUFJLGNBQWMsSUFBSSxHQUFHLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxFQUFFLEdBQUc7QUFDakQsMEJBQWtCLEtBQUssR0FBRyxJQUFJLElBQUksT0FBTyxJQUFJLEdBQUcsRUFBRTtBQUNsRDtBQUFBLE1BQ0Q7QUFHRCxZQUFNLGVBQWUsTUFBTSxjQUFjLElBQUksSUFBSSxJQUFJO0FBQ3JELFVBQUksaUJBQWlCLE9BQVc7QUFDaEMsWUFBTSxXQUFXLHFCQUFxQixZQUFZLEVBQUUsS0FBSyxDQUFDLE1BQU0sRUFBRSxTQUFTLElBQUksSUFBSTtBQUNuRixVQUFJLENBQUMsU0FBVTtBQUNmLFlBQU0sV0FBVyxLQUFLLE9BQU8sTUFBTSxhQUFhLElBQUksTUFBTSxTQUFTLFlBQVksU0FBUyxVQUFVO0FBQ2xHLFlBQU0sS0FBSyxFQUFFLE1BQU0sSUFBSSxNQUFNLEtBQUssVUFBVSxPQUFPLElBQUksTUFBTSxDQUFDO0FBQzlELG9CQUFjLEtBQUssRUFBRSxNQUFNLElBQUksTUFBTSxLQUFLLFVBQVUsTUFBTSxJQUFJLEtBQUssQ0FBQztBQUFBLElBQ3JFO0FBS0EsUUFBSSxjQUFjO0FBQ2xCLFFBQUksYUFBYTtBQUNqQixlQUFXLENBQUMsTUFBTSxVQUFVLEtBQUssTUFBTSxlQUFlO0FBQ3JELFlBQU0sZUFBZSxNQUFNLGNBQWMsSUFBSSxJQUFJO0FBQ2pELFVBQUksaUJBQWlCLE9BQVc7QUFDaEMsWUFBTSxXQUFXLEtBQUssT0FBTyxNQUFNLEtBQUssSUFBSTtBQUM1QyxVQUFJLENBQUMsU0FBVTtBQUdmLFlBQU0sU0FBUyxvQkFBSSxJQUFvQjtBQUN2QyxpQkFBVyxLQUFLLGVBQWU7QUFDOUIsWUFBSSxFQUFFLFNBQVMsS0FBTSxRQUFPLElBQUksRUFBRSxLQUFLLEVBQUUsSUFBSTtBQUFBLE1BQzlDO0FBQ0EsWUFBTSxTQUFTLDBCQUEwQixZQUFZLGNBQWMsT0FBTyxLQUFLLFFBQVEsR0FBRyxNQUFNO0FBQ2hHLGlCQUFXLFNBQVMsUUFBUTtBQUMzQixjQUFNLFFBQVEsUUFBUSxTQUFTLE1BQU0sTUFBTSxDQUFDO0FBQzVDLFlBQUksQ0FBQyxNQUFPO0FBQ1osY0FBTSxLQUFLLEVBQUUsTUFBTSxLQUFLLE1BQU0sUUFBUSxPQUFPLEtBQUssQ0FBQztBQUduRCxjQUFNLEtBQUssRUFBRSxNQUFNLEtBQUssTUFBTSxRQUFRLE1BQU0sQ0FBQztBQUM3QyxZQUFJLE1BQU0sT0FBUTtBQUFBLFlBQ2I7QUFBQSxNQUNOO0FBQUEsSUFDRDtBQUNBLFdBQU8sRUFBRSxPQUFPLG1CQUFtQixhQUFhLFdBQVc7QUFBQSxFQUM1RDtBQUFBLEVBRUEsVUFBZ0I7QUFDZixTQUFLLFVBQVUsTUFBTTtBQUFBLEVBQ3RCO0FBQ0Q7IiwKICAibmFtZXMiOiBbImltcG9ydF9vYnNpZGlhbiIsICJfYSJdCn0K
