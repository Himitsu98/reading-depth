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
  return normalizeWhitespace(stripInlineMarkdown(s));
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
    for (const [key, depth] of Object.entries(entries)) {
      cleanEntries[key] = depth;
      if (!asDepth(depth)) invalidDepthKeys.push(`${path} :: ${key}`);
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
  const sorted = {};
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
      cleanNormalized: normalizeHeadingKey(cleanText)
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
      for (const key of Object.keys(entries)) {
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
      if (lines[fresh.line] !== fresh.rawLine) {
        result.errors.push(`${path}:${fresh.line + 1} \u884C\u5185\u5BB9\u5F02\u5E38\uFF0C\u8BE5\u6807\u7B7E\u672A\u5220\u9664`);
        continue;
      }
      lines[fresh.line] = fresh.lineWithoutTag;
      pending.push(fresh);
    }
    if (pending.length === 0) return;
    await app.vault.modify(file, lines.join("\n"));
    result.modifiedFiles++;
    for (const fresh of pending) {
      result.removedTags++;
      result.removedKeys.add(`${path}:${fresh.line}`);
      result.appliedHits.push(fresh);
    }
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
  if (/^(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([\d\s.,%()a-zA-Z-]+\)$/i.test(v)) return true;
  if (/^var\(--[\w-]+(\s*,\s*[^)]+)?\)$/.test(v)) return true;
  if (/^[a-zA-Z]+$/.test(v)) return true;
  return false;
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
function resolveOccurrence(heading, occurrenceByLine, fallback) {
  var _a, _b;
  const rawLine = heading.getAttribute("data-line");
  if (rawLine !== null) {
    const line = parseInt(rawLine, 10);
    if (!Number.isNaN(line) && (occurrenceByLine == null ? void 0 : occurrenceByLine.has(line))) {
      return (_a = occurrenceByLine.get(line)) != null ? _a : 1;
    }
  }
  return (_b = fallback.get(heading)) != null ? _b : 1;
}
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
   * occurrence 优先用 data-line（源行号）跨 chunk 精确计数——
   * DOM-order 方案在跳到文件中段时首个 chunk 不含前面的同名标题，
   * occurrence 会错位且不重跑修正；行号回退/换文件即新一轮渲染，计数重置。
   * 无 data-line（嵌入块/hover 预览）退化为 chunk 内计数——重复标题可能错色，
   * 但该场景下本来就没有可靠的全局序号来源。
   */
  colorPreviewHeadings(el, sourcePath) {
    var _a;
    if (!this.store.data[sourcePath]) return;
    const headings = [];
    for (const h of el.querySelectorAll("h1, h2, h3, h4, h5, h6")) headings.push(h);
    if (headings.length === 0) return;
    const fallback = chunkLocalOccurrences(el);
    const occurrenceByLine = this.occurrenceTableForFile(sourcePath);
    for (const heading of headings) {
      const text = normalizeWhitespace((_a = heading.textContent) != null ? _a : "");
      if (text.length === 0) continue;
      heading.classList.remove("rd-intensive", "rd-skim");
      const occurrence = resolveOccurrence(heading, occurrenceByLine, fallback);
      const depth = this.store.lookupDepth(sourcePath, text, occurrence);
      if (depth === "intensive") heading.classList.add("rd-intensive");
      else if (depth === "skim") heading.classList.add("rd-skim");
    }
  }
  /**
   * 文件的「源行号 → 同文本标题序号」表，来自 metadataCache 的标题数组
   * （含精确位置，按文件顺序）。缓存缺失时返回 null，调用方退化到 chunk 内计数。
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
    const preEdits = this.scan.hits.map((hit) => ({
      path: hit.path,
      key: this.plugin.store.canonicalKey(hit.path, hit.cleanNormalized, hit.occurrence),
      depth: hit.depth
    }));
    const merged = await this.plugin.store.mutate(preEdits);
    if (!merged.ok) {
      lines.push(`\u26A0 \u8FC1\u79FB\u4E2D\u6B62\uFF1A\u6E05\u5355\u5408\u5E76\u5931\u8D25\uFF08${(_b = merged.error) != null ? _b : "\u672A\u77E5\u9519\u8BEF"}\uFF09\uFF0C\u672A\u5220\u9664\u4EFB\u4F55\u6807\u7B7E\u3002`);
      return lines.join("\n");
    }
    lines.push(merged.changed ? "\u6E05\u5355\u5408\u5E76\uFF1A\u5DF2\u5199\u5165 \u2713" : "\u6E05\u5355\u5408\u5E76\uFF1A\u5185\u5BB9\u672A\u53D8\u5316\uFF08\u672C\u5C31\u4E00\u81F4\uFF09\u2713");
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
    return lines.join("\n");
  }
  onClose() {
    this.contentEl.empty();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIE1vZGFsLCBOb3RpY2UsIFBsdWdpbiwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyByZERhdGFWZXJzaW9uRWZmZWN0LCByZEludmFsaWRhdGVQYXRoRWZmZWN0LCByZWFkaW5nRGVwdGhFeHRlbnNpb24gfSBmcm9tIFwiLi9jbS1leHRlbnNpb25cIjtcbmltcG9ydCB7IERBVEFfRklMRSwgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBkaWZmU2NhbkFnYWluc3REYXRhLCBub3JtYWxpemVIZWFkaW5nS2V5LCBub3JtYWxpemVXaGl0ZXNwYWNlIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgc2NhbkF0eExpbmVzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuaW1wb3J0IHsgcmVtb3ZlVGFnc1dpdGhCYWNrdXAsIHNjYW5WYXVsdEZvck1pZ3JhdGlvbiB9IGZyb20gXCIuL21pZ3JhdGlvblwiO1xuaW1wb3J0IHR5cGUgeyBNaWdyYXRpb25TY2FuIH0gZnJvbSBcIi4vbWlncmF0aW9uXCI7XG5pbXBvcnQgeyBPdXRsaW5lQ29sb3JlciB9IGZyb20gXCIuL291dGxpbmVcIjtcbmltcG9ydCB0eXBlIHsgQ29sb3JWYXJpYWJsZUhhbmRsZSwgUmVhZGluZ0RlcHRoU2V0dGluZ3MgfSBmcm9tIFwiLi9zZXR0aW5nc1wiO1xuaW1wb3J0IHtcblx0REVGQVVMVF9TRVRUSU5HUyxcblx0aW5zdGFsbENvbG9yVmFyaWFibGVzLFxuXHRSZWFkaW5nRGVwdGhTZXR0aW5nVGFiLFxufSBmcm9tIFwiLi9zZXR0aW5nc1wiO1xuXG5jb25zdCBERVBUSF9MQUJFTDogUmVjb3JkPERlcHRoLCBzdHJpbmc+ID0geyBpbnRlbnNpdmU6IFwiXHU3Q0JFXHU4QkZCXCIsIHNraW06IFwiXHU3NTY1XHU4QkZCXCIgfTtcblxuaW50ZXJmYWNlIEVkaXRvcldpdGhDbSBleHRlbmRzIEVkaXRvciB7XG5cdGNtPzogRWRpdG9yVmlldztcbn1cblxuLyoqXG4gKiBcdTY4MDdcdTk4OThcdTUxNDNcdTdEMjBcdTc2ODQgb2NjdXJyZW5jZSBcdTg5RTNcdTY3OTBcdUZGMUFcdTRGMThcdTUxNDggZGF0YS1saW5lIFx1MjE5NCBtZXRhZGF0YUNhY2hlIFx1ODg0Q1x1NTNGN1x1ODg2OFx1RkYwOFx1NjVFMFx1NzJCNlx1NjAwMVx1N0NCRVx1Nzg2RVx1NTAzQ1x1RkYwOVx1RkYwQ1xuICogXHU3RjNBXHU1OTMxXHU2NUY2XHU5MDAwXHU1MzE2XHU1MjMwIGNodW5rIFx1NTE4NVx1OEJBMVx1NjU3MFx1MzAwMlxuICovXG5mdW5jdGlvbiByZXNvbHZlT2NjdXJyZW5jZShcblx0aGVhZGluZzogSFRNTEVsZW1lbnQsXG5cdG9jY3VycmVuY2VCeUxpbmU6IE1hcDxudW1iZXIsIG51bWJlcj4gfCBudWxsLFxuXHRmYWxsYmFjazogTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+LFxuKTogbnVtYmVyIHtcblx0Y29uc3QgcmF3TGluZSA9IGhlYWRpbmcuZ2V0QXR0cmlidXRlKFwiZGF0YS1saW5lXCIpO1xuXHRpZiAocmF3TGluZSAhPT0gbnVsbCkge1xuXHRcdGNvbnN0IGxpbmUgPSBwYXJzZUludChyYXdMaW5lLCAxMCk7XG5cdFx0aWYgKCFOdW1iZXIuaXNOYU4obGluZSkgJiYgb2NjdXJyZW5jZUJ5TGluZT8uaGFzKGxpbmUpKSB7XG5cdFx0XHRyZXR1cm4gb2NjdXJyZW5jZUJ5TGluZS5nZXQobGluZSkgPz8gMTtcblx0XHR9XG5cdH1cblx0cmV0dXJuIGZhbGxiYWNrLmdldChoZWFkaW5nKSA/PyAxO1xufVxuXG4vKiogXHU2NUUwIGRhdGEtbGluZSAvIFx1NjVFMFx1N0YxM1x1NUI1OFx1NzNBRlx1NTg4M1x1RkYwOFx1NUQ0Q1x1NTE2NVx1NTc1Ny9ob3ZlciBcdTk4ODRcdTg5QzhcdUZGMDlcdTc2ODRcdTkwMDBcdTUzMTZcdTY1QjlcdTY4NDhcdUZGMUFjaHVuayBcdTUxODVcdTYzMDkgRE9NIFx1NUU4Rlx1OEJBMVx1NjU3MFx1MzAwMiAqL1xuZnVuY3Rpb24gY2h1bmtMb2NhbE9jY3VycmVuY2VzKGVsOiBIVE1MRWxlbWVudCk6IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPiB7XG5cdGNvbnN0IG9jY3VycmVuY2VPZiA9IG5ldyBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4oKTtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkge1xuXHRcdGNvbnN0IHRleHQgPSBub3JtYWxpemVXaGl0ZXNwYWNlKGgudGV4dENvbnRlbnQgPz8gXCJcIik7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KHRleHQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KHRleHQsIG4pO1xuXHRcdG9jY3VycmVuY2VPZi5zZXQoaCwgbik7XG5cdH1cblx0cmV0dXJuIG9jY3VycmVuY2VPZjtcbn1cblxuLyoqXG4gKiBcdTVCOUFcdTRGNERcdTMwMENcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTdBRTBcdTgyODJcdTMwMERcdTc2ODRcdTY4MDdcdTk4OThcdUZGMUFcdTUxNjhcdTY1ODdcdTYyNkJcdTYzQ0ZcdTU0MEVcdTUzRDZcdTUxNDlcdTY4MDdcdTg4NENcdTRFNEJcdTUyNERcdUZGMDhcdTU0MkJcdUZGMDlcdTc2ODRcdTY3MDBcdTU0MEVcdTRFMDBcdTRFMkEgQVRYIFx1NjgwN1x1OTg5OFx1RkYwQ1xuICogb2NjdXJyZW5jZSBcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMDhcdTUxNDlcdTY4MDdcdTU0MEVcdTk3NjJcdTUzRUZcdTgwRkRcdThGRDhcdTY3MDlcdTU0MENcdTY1ODdcdTY3MkNcdTY4MDdcdTk4OThcdUZGMDlcdTMwMDJcbiAqL1xuZnVuY3Rpb24gbG9jYXRlU2VjdGlvbkhlYWRpbmcoXG5cdGNvbnRlbnQ6IHN0cmluZyxcblx0Y3Vyc29yTGluZTogbnVtYmVyLFxuKTogeyB0YXJnZXQ6IFJldHVyblR5cGU8dHlwZW9mIHNjYW5BdHhMaW5lcz5bbnVtYmVyXTsgb2NjdXJyZW5jZTogbnVtYmVyIH0gfCBudWxsIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCBhbGwgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRsZXQgdGFyZ2V0OiAodHlwZW9mIGFsbClbbnVtYmVyXSB8IG51bGwgPSBudWxsO1xuXHRmb3IgKGNvbnN0IGggb2YgYWxsKSB7XG5cdFx0aWYgKGgubGluZSA+IGN1cnNvckxpbmUpIGJyZWFrO1xuXHRcdHRhcmdldCA9IGg7XG5cdH1cblx0aWYgKCF0YXJnZXQpIHJldHVybiBudWxsO1xuXHRsZXQgb2NjdXJyZW5jZSA9IDA7XG5cdGZvciAoY29uc3QgaCBvZiBhbGwpIHtcblx0XHRpZiAoaC5ub3JtYWxpemVkID09PSB0YXJnZXQubm9ybWFsaXplZCkgb2NjdXJyZW5jZSsrO1xuXHRcdGlmIChoID09PSB0YXJnZXQpIGJyZWFrO1xuXHR9XG5cdHJldHVybiB7IHRhcmdldCwgb2NjdXJyZW5jZTogTWF0aC5tYXgob2NjdXJyZW5jZSwgMSkgfTtcbn1cblxuXG5leHBvcnQgZGVmYXVsdCBjbGFzcyBSZWFkaW5nRGVwdGhQbHVnaW4gZXh0ZW5kcyBQbHVnaW4ge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0cmVhZG9ubHkgc3RvcmUgPSBuZXcgRGVwdGhTdG9yZSh0aGlzLmFwcCk7XG5cdHByaXZhdGUgcmVhZG9ubHkgb3V0bGluZSA9IG5ldyBPdXRsaW5lQ29sb3JlcigpO1xuXHRwcml2YXRlIGNvbG9yVmFyaWFibGVzOiBDb2xvclZhcmlhYmxlSGFuZGxlIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgcmVsb2FkVGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldFRpbWVvdXQ+IHwgbnVsbCA9IG51bGw7XG5cblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQge1xuXHRcdG5ldyBOb3RpY2UobWVzc2FnZSk7XG5cdH1cblxuXHRhc3luYyBvbmxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0YXdhaXQgdGhpcy5sb2FkU2V0dGluZ3MoKTtcblx0XHR0aGlzLmNvbG9yVmFyaWFibGVzID0gaW5zdGFsbENvbG9yVmFyaWFibGVzKCgpID0+IHRoaXMuc2V0dGluZ3MpO1xuXG5cdFx0YXdhaXQgdGhpcy5zdG9yZS5yZWxvYWQoKTtcblx0XHR0aGlzLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVmcmVzaEFsbCgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFZGl0b3JFeHRlbnNpb24oXG5cdFx0XHRyZWFkaW5nRGVwdGhFeHRlbnNpb24oe1xuXHRcdFx0XHRsb29rdXBEZXB0aDogKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpID0+IHRoaXMuc3RvcmUubG9va3VwRGVwdGgocGF0aCwgdGV4dCwgb2NjdXJyZW5jZSksXG5cdFx0XHRcdHBhdGhGb3JWaWV3OiAodmlldykgPT4gdGhpcy5wYXRoRm9yVmlldyh2aWV3KSxcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyTWFya2Rvd25Qb3N0UHJvY2Vzc29yKChlbCwgY3R4KSA9PiB0aGlzLmNvbG9yUHJldmlld0hlYWRpbmdzKGVsLCBjdHguc291cmNlUGF0aCkpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJtb2RpZnlcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdGVsc2UgaWYgKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkgdGhpcy5zdG9yZS5pbnZhbGlkYXRlTm9ybXMoZmlsZS5wYXRoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJkZWxldGVcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwicmVuYW1lXCIsIChmaWxlLCBvbGRQYXRoKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSB8fCBvbGRQYXRoID09PSBEQVRBX0ZJTEUpIHtcblx0XHRcdFx0XHR0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKG9sZFBhdGgpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHRcdHZvaWQgdGhpcy5zdG9yZS5yZW5hbWVQYXRoKG9sZFBhdGgsIGZpbGUucGF0aCkudGhlbihcblx0XHRcdFx0XHQocmVzdWx0KSA9PiB7XG5cdFx0XHRcdFx0XHRpZiAoIXJlc3VsdC5vayAmJiByZXN1bHQuZXJyb3IpIHtcblx0XHRcdFx0XHRcdFx0dGhpcy5ub3RpZnkoYFx1NkUwNVx1NTM1NVx1OERFRlx1NUY4NFx1OTUyRVx1NjZGNFx1NjVCMFx1NTkzMVx1OEQyNVx1RkYxQSR7cmVzdWx0LmVycm9yfWApO1xuXHRcdFx0XHRcdFx0fVxuXHRcdFx0XHRcdH0sXG5cdFx0XHRcdFx0KGUpID0+IHtcblx0XHRcdFx0XHRcdC8vIElPIFx1NUM0Mlx1NUYwMlx1NUUzOFx1RkYwOGV4aXN0cy9yZWFkL3dyaXRlIFx1NjJEMlx1N0VERFx1RkYwOVx1NEU1Rlx1ODk4MVx1ODQzRFx1NTIzMFx1NzUyOFx1NjIzN1x1NTNFRlx1ODlDMVx1NzY4NFx1OTAxQVx1NzdFNVx1RkYwQ1xuXHRcdFx0XHRcdFx0Ly8gXHU0RTBEXHU4MEZEXHU2MjEwXHU0RTNBXHU2NzJBXHU1OTA0XHU3NDA2XHU3Njg0IFByb21pc2UgcmVqZWN0aW9uXHUzMDAyXG5cdFx0XHRcdFx0XHR0aGlzLm5vdGlmeShgXHU2RTA1XHU1MzU1XHU4REVGXHU1Rjg0XHU5NTJFXHU2NkY0XHU2NUIwXHU1OTMxXHU4RDI1XHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gKTtcblx0XHRcdFx0XHR9LFxuXHRcdFx0XHQpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcImNyZWF0ZVwiLCAoZmlsZSkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUpIHRoaXMuc2NoZWR1bGVSZWxvYWQoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAubWV0YWRhdGFDYWNoZS5vbihcImNoYW5nZWRcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSkgcmV0dXJuO1xuXHRcdFx0XHR0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhmaWxlLnBhdGgpO1xuXHRcdFx0XHQvLyBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTUzRDhcdTUzMTZcdTRGMUFcdTY1MzlcdTUzRDhcdTk1MkVcdTg5RTNcdTY3OTBcdUZGMDgjTiBcdTU0MEVcdTdGMDBcdTRGOURcdTYzNkVcdUZGMDlcdUZGMENcdTZCNjNcdTU3MjhcdTY2M0VcdTc5M0FcdTc2ODRcdTg4QzVcdTk5NzBcblx0XHRcdFx0Ly8gXHU0RTBFXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU3NzQwXHU4MjcyXHU5MEZEXHU4OTgxXHU5MUNEXHU1RUZBXHVGRjFCZG9jQ2hhbmdlZCBcdTY3MkNcdThFQUJcdTRGMUFcdTg5RTZcdTUzRDEgQ00gXHU5MUNEXHU1RUZBXHVGRjBDXG5cdFx0XHRcdC8vIFx1OEZEOVx1OTFDQ1x1NEUzQlx1ODk4MVx1ODk4Nlx1NzZENlx1MzAwQ1x1NjRBNFx1OTUwMC9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTMwMERcdTdCNDlcdTRFMERcdTdFQ0ZcdTdGMTZcdThGOTFcdTU2NjhcdTc2ODRcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdFx0dGhpcy5yZWZyZXNoRWRpdG9ycygpO1xuXHRcdFx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJhY3RpdmUtbGVhZi1jaGFuZ2VcIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbihcImxheW91dC1jaGFuZ2VcIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbihcImZpbGUtb3BlblwiLCAoKSA9PiB7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHRcdHRoaXMuaW52YWxpZGF0ZUNtUGF0aHMoKTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cblx0XHR0aGlzLmFkZENvbW1hbmQoe1xuXHRcdFx0aWQ6IFwidG9nZ2xlLXJlYWRpbmctZGVwdGhcIixcblx0XHRcdG5hbWU6IFwiXHU1MjA3XHU2MzYyXHU1RjUzXHU1MjREXHU2ODA3XHU5ODk4XHU5NjA1XHU4QkZCXHU2REYxXHU1RUE2XCIsXG5cdFx0XHRjaGVja0NhbGxiYWNrOiAoY2hlY2tpbmcpID0+IHtcblx0XHRcdFx0Y29uc3QgdmlldyA9IHRoaXMuYXBwLndvcmtzcGFjZS5nZXRBY3RpdmVWaWV3T2ZUeXBlKE1hcmtkb3duVmlldyk7XG5cdFx0XHRcdGlmICghdmlldykgcmV0dXJuIGZhbHNlO1xuXHRcdFx0XHRpZiAoIWNoZWNraW5nKSB2b2lkIHRoaXMudG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldyk7XG5cdFx0XHRcdHJldHVybiB0cnVlO1xuXHRcdFx0fSxcblx0XHR9KTtcblx0XHR0aGlzLmFkZENvbW1hbmQoe1xuXHRcdFx0aWQ6IFwibWlncmF0ZS1oZWFkaW5nLXRhZ3NcIixcblx0XHRcdG5hbWU6IFwiXHU4RkMxXHU3OUZCICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcdTUyMzBcdTZFMDVcdTUzNTVcIixcblx0XHRcdGNhbGxiYWNrOiAoKSA9PiB2b2lkIHRoaXMucnVuTWlncmF0aW9uKCksXG5cdFx0fSk7XG5cblx0XHR0aGlzLmFkZFNldHRpbmdUYWIobmV3IFJlYWRpbmdEZXB0aFNldHRpbmdUYWIodGhpcy5hcHAsIHRoaXMpKTtcblxuXHRcdHRoaXMuYXBwLndvcmtzcGFjZS5vbkxheW91dFJlYWR5KCgpID0+IHtcblx0XHRcdHRoaXMub3V0bGluZS5hdHRhY2godGhpcy5hcHAsIHRoaXMuc3RvcmUpO1xuXHRcdFx0dGhpcy5yZWZyZXNoQWxsKCk7XG5cdFx0fSk7XG5cdH1cblxuXHRvbnVubG9hZCgpOiB2b2lkIHtcblx0XHR0aGlzLmNvbG9yVmFyaWFibGVzPy5kaXNwb3NlKCk7XG5cdFx0dGhpcy5vdXRsaW5lLmRldGFjaCgpO1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdH1cblxuXHRhc3luYyBsb2FkU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0dGhpcy5zZXR0aW5ncyA9IHtcblx0XHRcdC4uLkRFRkFVTFRfU0VUVElOR1MsXG5cdFx0XHQuLi4oKGF3YWl0IHRoaXMubG9hZERhdGEoKSkgYXMgUGFydGlhbDxSZWFkaW5nRGVwdGhTZXR0aW5ncz4gfCBudWxsKSxcblx0XHR9O1xuXHR9XG5cblx0YXN5bmMgc2F2ZVNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMuc2F2ZURhdGEodGhpcy5zZXR0aW5ncyk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8ucmVmcmVzaCgpO1xuXHR9XG5cblx0LyoqIFx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NTE5OVx1NTE2NVx1NUY4OFx1NUZFQlx1RkYwQ1x1OTYzMlx1NjI5Nlx1NTQwOFx1NUU3Nlx1NTQwQ1x1NkI2NVx1OTAyMFx1NjIxMFx1NzY4NFx1OEZERVx1N0VFRCBtb2RpZnkgXHU0RThCXHU0RUY2XHUzMDAyICovXG5cdHByaXZhdGUgc2NoZWR1bGVSZWxvYWQoKTogdm9pZCB7XG5cdFx0aWYgKHRoaXMucmVsb2FkVGltZXIgIT09IG51bGwpIGNsZWFyVGltZW91dCh0aGlzLnJlbG9hZFRpbWVyKTtcblx0XHR0aGlzLnJlbG9hZFRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG5cdFx0XHR0aGlzLnJlbG9hZFRpbWVyID0gbnVsbDtcblx0XHRcdHZvaWQgdGhpcy5zdG9yZS5yZWxvYWQoKTtcblx0XHR9LCAzMDApO1xuXHR9XG5cblx0LyoqIFx1NjU3MFx1NjM2RVx1NUZFQlx1NzE2N1x1NTNEOFx1NTMxNlx1NTQwRVx1NzY4NFx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NTIzN1x1NjVCMFx1MzAwMiAqL1xuXHRwcml2YXRlIHJlZnJlc2hBbGwoKTogdm9pZCB7XG5cdFx0dGhpcy5yZWZyZXNoRWRpdG9ycygpO1xuXHRcdHRoaXMucmVyZW5kZXJQcmV2aWV3cygpO1xuXHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdH1cblxuXHRwcml2YXRlIGl0ZXJhdGVNYXJrZG93blZpZXdzKGZuOiAodmlldzogTWFya2Rvd25WaWV3KSA9PiB2b2lkKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBsZWFmIG9mIHRoaXMuYXBwLndvcmtzcGFjZS5nZXRMZWF2ZXNPZlR5cGUoXCJtYXJrZG93blwiKSkge1xuXHRcdFx0Y29uc3QgdmlldyA9IGxlYWYudmlldyBhcyBNYXJrZG93blZpZXc7XG5cdFx0XHRpZiAodmlldykgZm4odmlldyk7XG5cdFx0fVxuXHR9XG5cblx0LyoqIENNIFx1ODhDNVx1OTk3MFx1OTFDRFx1NUVGQVx1RkYxQVx1NjU3MFx1NjM2RVx1NzI0OFx1NjcyQyBlZmZlY3QgXHU5QTcxXHU1MkE4XHUzMDAyICovXG5cdHByaXZhdGUgcmVmcmVzaEVkaXRvcnMoKTogdm9pZCB7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZERhdGFWZXJzaW9uRWZmZWN0Lm9mKHRoaXMuc3RvcmUudmVyc2lvbikgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU1MjA3XHU2MzYyXHU3QjE0XHU4QkIwL1x1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1OEJBOSBDTSBcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTgxRUFcdTVERjFcdTVCRjlcdTVFOTRcdTc2ODRcdTY1ODdcdTRFRjZcdThERUZcdTVGODRcdTMwMDIgKi9cblx0cHJpdmF0ZSBpbnZhbGlkYXRlQ21QYXRocygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRjb25zdCBjbSA9ICh2aWV3LmVkaXRvciBhcyBFZGl0b3JXaXRoQ20gfCB1bmRlZmluZWQpPy5jbTtcblx0XHRcdGNtPy5kaXNwYXRjaCh7IGVmZmVjdHM6IHJkSW52YWxpZGF0ZVBhdGhFZmZlY3Qub2YobnVsbCkgfSk7XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogRWRpdG9yVmlldyBcdTIxOTIgXHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyXHU0RTBEXHU3RjEzXHU1QjU4XHVGRjFBXHU2NTg3XHU0RUY2XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFIHZpZXcuZmlsZS5wYXRoIFx1NTNEOFx1NTMxNlx1RkYwQ1xuXHQgKiBcdTdGMTNcdTVCNThcdTRGMUFcdTdFRDlcdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTc2ODRcdTdCMTRcdThCQjBcdTdFRTdcdTdFRURcdTc1MjhcdTY1RTdcdThERUZcdTVGODRcdTY3RTVcdTZFMDVcdTUzNTVcdUZGMUJcdTUzRjZcdTY1NzBcdTkxQ0ZcdTdFQTdcdTVGODhcdTVDMEZcdUZGMENcdTZCQ0ZcdTZCMjFcdTkxQ0RcdTVFRkFcdTg4QzVcdTk5NzBcblx0ICogXHU2NUY2XHU5MDREXHU1Mzg2XHU0RTAwXHU5MDREXHU3Njg0XHU2MjEwXHU2NzJDXHU1M0VGXHU1RkZEXHU3NTY1XHVGRjA4XHU5MUNEXHU1RUZBXHU2NzJDXHU4RUFCXHU2NjJGXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIHBhdGhGb3JWaWV3KGNtOiBFZGl0b3JWaWV3KTogc3RyaW5nIHwgbnVsbCB7XG5cdFx0bGV0IGZvdW5kOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHRpZiAoZm91bmQpIHJldHVybjtcblx0XHRcdGlmICgodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY20gPT09IGNtICYmIHZpZXcuZmlsZSkge1xuXHRcdFx0XHRmb3VuZCA9IHZpZXcuZmlsZS5wYXRoO1xuXHRcdFx0fVxuXHRcdH0pO1xuXHRcdHJldHVybiBmb3VuZDtcblx0fVxuXG5cdC8qKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTkxQ0RcdTZFMzJcdTY3RDNcdUZGMUFcdTRGMThcdTUxNDhcdTVCOThcdTY1QjkgcmVyZW5kZXIoKVx1RkYwOE9ic2lkaWFuIDEuOStcdUZGMDlcdUZGMENcdTkwMDBcdTUzMTZcdTUyMzAgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyXHUzMDAyICovXG5cdHByaXZhdGUgcmVyZW5kZXJQcmV2aWV3cygpOiB2b2lkIHtcblx0XHR0aGlzLml0ZXJhdGVNYXJrZG93blZpZXdzKCh2aWV3KSA9PiB7XG5cdFx0XHQvLyBTQUZFVFk6IE1hcmtkb3duUHJldmlld1ZpZXcgXHU3QzdCXHU1NzhCXHU1OEYwXHU2NjBFXHU2RURFXHU1NDBFXHU0RThFXHU1QjlFXHU3M0IwXHUyMDE0XHUyMDE0cmVyZW5kZXIoKSBcdTVCOThcdTY1QjlcdTY1QjlcdTZDRDVcblx0XHRcdC8vIFx1NEUwRSBsZWdhY3kgcmVuZGVyZXIucmVyZW5kZXIgXHU5MEZEXHU1NzI4XHU4RkQwXHU4ODRDXHU2NUY2XHU0RjdGXHU3NTI4XHU1OTFBXHU1RTc0XHVGRjFCXHU0RTI0XHU4MDA1XHU5MEZEXHU3RjNBXHU1OTMxXHU2NUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHUzMDAyXG5cdFx0XHRjb25zdCBwcmV2aWV3ID0gdmlldy5wcmV2aWV3TW9kZSBhcyB1bmtub3duIGFzIHtcblx0XHRcdFx0cmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkO1xuXHRcdFx0XHRyZW5kZXJlcj86IHsgcmVyZW5kZXI/OiAoZm9yY2U/OiBib29sZWFuKSA9PiB2b2lkIH07XG5cdFx0XHR9O1xuXHRcdFx0aWYgKHR5cGVvZiBwcmV2aWV3Py5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlcmVuZGVyKHRydWUpO1xuXHRcdFx0ZWxzZSBpZiAodHlwZW9mIHByZXZpZXc/LnJlbmRlcmVyPy5yZXJlbmRlciA9PT0gXCJmdW5jdGlvblwiKSBwcmV2aWV3LnJlbmRlcmVyLnJlcmVuZGVyKHRydWUpO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRiBwb3N0cHJvY2Vzc29yXHVGRjFBXHU3RUQ5XHU1NDdEXHU0RTJEXHU2RTA1XHU1MzU1XHU3Njg0XHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU1MkEwXHU3QzdCXHUzMDAyXG5cdCAqIG9jY3VycmVuY2UgXHU0RjE4XHU1MTQ4XHU3NTI4IGRhdGEtbGluZVx1RkYwOFx1NkU5MFx1ODg0Q1x1NTNGN1x1RkYwOVx1OERFOCBjaHVuayBcdTdDQkVcdTc4NkVcdThCQTFcdTY1NzBcdTIwMTRcdTIwMTRcblx0ICogRE9NLW9yZGVyIFx1NjVCOVx1Njg0OFx1NTcyOFx1OERGM1x1NTIzMFx1NjU4N1x1NEVGNlx1NEUyRFx1NkJCNVx1NjVGNlx1OTk5Nlx1NEUyQSBjaHVuayBcdTRFMERcdTU0MkJcdTUyNERcdTk3NjJcdTc2ODRcdTU0MENcdTU0MERcdTY4MDdcdTk4OThcdUZGMENcblx0ICogb2NjdXJyZW5jZSBcdTRGMUFcdTk1MTlcdTRGNERcdTRFMTRcdTRFMERcdTkxQ0RcdThERDFcdTRGRUVcdTZCNjNcdUZGMUJcdTg4NENcdTUzRjdcdTU2REVcdTkwMDAvXHU2MzYyXHU2NTg3XHU0RUY2XHU1MzczXHU2NUIwXHU0RTAwXHU4RjZFXHU2RTMyXHU2N0QzXHVGRjBDXHU4QkExXHU2NTcwXHU5MUNEXHU3RjZFXHUzMDAyXG5cdCAqIFx1NjVFMCBkYXRhLWxpbmVcdUZGMDhcdTVENENcdTUxNjVcdTU3NTcvaG92ZXIgXHU5ODg0XHU4OUM4XHVGRjA5XHU5MDAwXHU1MzE2XHU0RTNBIGNodW5rIFx1NTE4NVx1OEJBMVx1NjU3MFx1MjAxNFx1MjAxNFx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1NTNFRlx1ODBGRFx1OTUxOVx1ODI3Mlx1RkYwQ1xuXHQgKiBcdTRGNDZcdThCRTVcdTU3M0FcdTY2NkZcdTRFMEJcdTY3MkNcdTY3NjVcdTVDMzFcdTZDQTFcdTY3MDlcdTUzRUZcdTk3NjBcdTc2ODRcdTUxNjhcdTVDNDBcdTVFOEZcdTUzRjdcdTY3NjVcdTZFOTBcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29sb3JQcmV2aWV3SGVhZGluZ3MoZWw6IEhUTUxFbGVtZW50LCBzb3VyY2VQYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRpZiAoIXRoaXMuc3RvcmUuZGF0YVtzb3VyY2VQYXRoXSkgcmV0dXJuO1xuXHRcdGNvbnN0IGhlYWRpbmdzOiBIVE1MRWxlbWVudFtdID0gW107XG5cdFx0Zm9yIChjb25zdCBoIG9mIGVsLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiaDEsIGgyLCBoMywgaDQsIGg1LCBoNlwiKSkgaGVhZGluZ3MucHVzaChoKTtcblx0XHRpZiAoaGVhZGluZ3MubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3QgZmFsbGJhY2sgPSBjaHVua0xvY2FsT2NjdXJyZW5jZXMoZWwpO1xuXHRcdGNvbnN0IG9jY3VycmVuY2VCeUxpbmUgPSB0aGlzLm9jY3VycmVuY2VUYWJsZUZvckZpbGUoc291cmNlUGF0aCk7XG5cdFx0Zm9yIChjb25zdCBoZWFkaW5nIG9mIGhlYWRpbmdzKSB7XG5cdFx0XHRjb25zdCB0ZXh0ID0gbm9ybWFsaXplV2hpdGVzcGFjZShoZWFkaW5nLnRleHRDb250ZW50ID8/IFwiXCIpO1xuXHRcdFx0aWYgKHRleHQubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblx0XHRcdGhlYWRpbmcuY2xhc3NMaXN0LnJlbW92ZShcInJkLWludGVuc2l2ZVwiLCBcInJkLXNraW1cIik7XG5cdFx0XHRjb25zdCBvY2N1cnJlbmNlID0gcmVzb2x2ZU9jY3VycmVuY2UoaGVhZGluZywgb2NjdXJyZW5jZUJ5TGluZSwgZmFsbGJhY2spO1xuXHRcdFx0Y29uc3QgZGVwdGggPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHNvdXJjZVBhdGgsIHRleHQsIG9jY3VycmVuY2UpO1xuXHRcdFx0aWYgKGRlcHRoID09PSBcImludGVuc2l2ZVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1pbnRlbnNpdmVcIik7XG5cdFx0XHRlbHNlIGlmIChkZXB0aCA9PT0gXCJza2ltXCIpIGhlYWRpbmcuY2xhc3NMaXN0LmFkZChcInJkLXNraW1cIik7XG5cdFx0fVxuXHR9XG5cblx0LyoqXG5cdCAqIFx1NjU4N1x1NEVGNlx1NzY4NFx1MzAwQ1x1NkU5MFx1ODg0Q1x1NTNGNyBcdTIxOTIgXHU1NDBDXHU2NTg3XHU2NzJDXHU2ODA3XHU5ODk4XHU1RThGXHU1M0Y3XHUzMDBEXHU4ODY4XHVGRjBDXHU2NzY1XHU4MUVBIG1ldGFkYXRhQ2FjaGUgXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTcwXHU3RUM0XG5cdCAqIFx1RkYwOFx1NTQyQlx1N0NCRVx1Nzg2RVx1NEY0RFx1N0Y2RVx1RkYwQ1x1NjMwOVx1NjU4N1x1NEVGNlx1OTg3QVx1NUU4Rlx1RkYwOVx1MzAwMlx1N0YxM1x1NUI1OFx1N0YzQVx1NTkzMVx1NjVGNlx1OEZENFx1NTZERSBudWxsXHVGRjBDXHU4QzAzXHU3NTI4XHU2NUI5XHU5MDAwXHU1MzE2XHU1MjMwIGNodW5rIFx1NTE4NVx1OEJBMVx1NjU3MFx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBvY2N1cnJlbmNlVGFibGVGb3JGaWxlKHNvdXJjZVBhdGg6IHN0cmluZyk6IE1hcDxudW1iZXIsIG51bWJlcj4gfCBudWxsIHtcblx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHNvdXJjZVBhdGgpO1xuXHRcdGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSk7XG5cdFx0Y29uc3QgaGVhZGluZ3MgPSBjYWNoZT8uaGVhZGluZ3M7XG5cdFx0aWYgKCFoZWFkaW5ncyB8fCBoZWFkaW5ncy5sZW5ndGggPT09IDApIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0Y29uc3QgdGFibGUgPSBuZXcgTWFwPG51bWJlciwgbnVtYmVyPigpO1xuXHRcdGZvciAoY29uc3QgaCBvZiBoZWFkaW5ncykge1xuXHRcdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKTtcblx0XHRcdGNvbnN0IG4gPSAoY291bnRzLmdldChub3JtKSA/PyAwKSArIDE7XG5cdFx0XHRjb3VudHMuc2V0KG5vcm0sIG4pO1xuXHRcdFx0dGFibGUuc2V0KGgucG9zaXRpb24uc3RhcnQubGluZSwgbik7XG5cdFx0fVxuXHRcdHJldHVybiB0YWJsZTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdUZGMUFcdTUxNDlcdTY4MDdcdTYyNDBcdTU3MjhcdTg4NENcdTU0MTFcdTUyNERcdTYyN0VcdTY3MDBcdThGRDFcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwOFx1NjI0MFx1NTcyOFx1N0FFMFx1ODI4Mlx1OEJFRFx1NEU0OVx1RkYwOVx1RkYwQ1xuXHQgKiBcdTYzMDkgXHU2NUUwIFx1MjE5MiBcdTdDQkVcdThCRkIgXHUyMTkyIFx1NzU2NVx1OEJGQiBcdTIxOTIgXHU2NUUwIFx1NUZBQVx1NzNBRlx1NTE5OVx1NTZERVx1NkUwNVx1NTM1NVx1MzAwMlx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NEUwQlx1NkNBMVx1NjcwOVx1NTE0OVx1NjgwN1x1RkYwQ1xuXHQgKiBcdTkwMDBcdTU2REVcdTY1ODdcdTRFRjZcdTdCMkNcdTRFMDBcdTRFMkFcdTY4MDdcdTk4OThcdTRFQ0RcdTcxMzZcdTRFMERcdTdCMjZcdTU0MDhcdTc2RjRcdTg5QzlcdTIwMTRcdTIwMTRcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYzRDBcdTc5M0FcdTUzQkJcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTYyNjdcdTg4NENcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgYXN5bmMgdG9nZ2xlQ3VycmVudEhlYWRpbmcodmlldzogTWFya2Rvd25WaWV3KTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0Y29uc3QgZmlsZSA9IHZpZXcuZmlsZTtcblx0XHRpZiAoIWZpbGUpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1RjUzXHU1MjREXHU2Q0ExXHU2NzA5XHU2MjUzXHU1RjAwXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRpZiAodGhpcy5zdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwicmVhZGluZy1kZXB0aC5qc29uIFx1NURGMlx1NjM1Rlx1NTc0Rlx1RkYwQ1x1NURGMlx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1MzAwMlx1OEJGN1x1NTE0OFx1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHZpZXcuZ2V0TW9kZSgpID09PSBcInByZXZpZXdcIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdThCRjdcdTU3MjhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDhcdTUxNDlcdTY4MDdcdTU3MjhcdTY3RDBcdTRFMkFcdTdBRTBcdTgyODJcdTUxODVcdUZGMDlcdTYyNjdcdTg4NENcdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGVkaXRvciA9IHZpZXcuZWRpdG9yO1xuXHRcdGlmICghZWRpdG9yIHx8IHR5cGVvZiBlZGl0b3IuZ2V0VmFsdWUgIT09IFwiZnVuY3Rpb25cIikge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTdGMTZcdThGOTFcdTU2NjhcdTRFMERcdTUzRUZcdTc1MjhcdUZGMENcdTY1RTBcdTZDRDVcdTVCOUFcdTRGNERcdTVGNTNcdTUyNERcdTY4MDdcdTk4OThcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IGxvY2F0ZWQgPSBsb2NhdGVTZWN0aW9uSGVhZGluZyhlZGl0b3IuZ2V0VmFsdWUoKSwgZWRpdG9yLmdldEN1cnNvcigpLmxpbmUpO1xuXHRcdGlmICghbG9jYXRlZCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTUxNDlcdTY4MDdcdTRFNEJcdTUyNERcdTZDQTFcdTY3MDlcdTY4MDdcdTk4OThcdUZGMENcdTY1RTBcdTZDRDVcdTc4NkVcdTVCOUFcdTdBRTBcdTgyODJcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGNvbnN0IHsgdGFyZ2V0LCBvY2N1cnJlbmNlIH0gPSBsb2NhdGVkO1xuXHRcdC8vIGNhbm9uaWNhbEtleVx1RkYxQVx1NkUwNVx1NTM1NVx1OTFDQ1x1ODJFNVx1NURGMlx1NjcwOVx1OEJFNVx1NjgwN1x1OTg5OFx1NzY4NFx1OTUyRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOVx1RkYwQ1xuXHRcdC8vIFx1NjZGNFx1NjVCMFx1NUZDNVx1OTg3Qlx1NjI1M1x1NTZERVx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1RkYwQ1x1NEUwRFx1ODBGRFx1NTIzNlx1OTAyMFx1NUU3M1x1ODg0Q1x1OTUyRVx1MzAwMlxuXHRcdGNvbnN0IGtleSA9IHRoaXMuc3RvcmUuY2Fub25pY2FsS2V5KGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGNvbnN0IGN1cnJlbnQgPSB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKGZpbGUucGF0aCwgdGFyZ2V0Lm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGxldCBuZXh0OiBEZXB0aCB8IG51bGwgPSBudWxsO1xuXHRcdGlmIChjdXJyZW50ID09PSBudWxsKSBuZXh0ID0gXCJpbnRlbnNpdmVcIjtcblx0XHRlbHNlIGlmIChjdXJyZW50ID09PSBcImludGVuc2l2ZVwiKSBuZXh0ID0gXCJza2ltXCI7XG5cdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5zdG9yZS5tdXRhdGUoW3sgcGF0aDogZmlsZS5wYXRoLCBrZXksIGRlcHRoOiBuZXh0IH1dKTtcblx0XHRpZiAoIXJlc3VsdC5vaykge1xuXHRcdFx0dGhpcy5ub3RpZnkocmVzdWx0LmVycm9yID8/IFwiXHU1MTk5XHU1MTY1XHU1OTMxXHU4RDI1XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBsYWJlbCA9IG5leHQgPT09IG51bGwgPyBcIlx1NjVFMFwiIDogREVQVEhfTEFCRUxbbmV4dF07XG5cdFx0dGhpcy5ub3RpZnkoYFx1MzAwQyR7dGFyZ2V0LnJhd1RleHR9XHUzMDBEXHUyMTkyICR7bGFiZWx9YCk7XG5cdH1cblxuXHQvKiogXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU1MTY1XHU1M0UzXHVGRjFBXHU1MTQ4XHU2MjZCXHU2M0NGXHVGRjBDXHU1MThEXHU3NTI4XHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHUzMDAyICovXG5cdHByaXZhdGUgYXN5bmMgcnVuTWlncmF0aW9uKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGNvbnN0IHNjYW4gPSBhd2FpdCBzY2FuVmF1bHRGb3JNaWdyYXRpb24odGhpcy5hcHApO1xuXHRcdGlmIChzY2FuLmhpdHMubGVuZ3RoID09PSAwKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NkNBMVx1NjcwOVx1NjI3RVx1NTIzMFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NUUyNiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU3Njg0XHU3QjE0XHU4QkIwXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NEUwMFx1ODFGNFx1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNiBBUElcdTMwMDJcblx0XHRjb25zdCBhZGFwdGVyID0gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIHtcblx0XHRcdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRcdFx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdFx0fTtcblx0XHRjb25zdCBjdXJyZW50UmF3ID0gKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpID8gYXdhaXQgYWRhcHRlci5yZWFkKERBVEFfRklMRSkgOiBudWxsO1xuXHRcdGNvbnN0IGRpZmYgPSBkaWZmU2NhbkFnYWluc3REYXRhKHNjYW4ubWF0Y2hlcywgY3VycmVudFJhdyk7XG5cdFx0bmV3IE1pZ3JhdGlvbk1vZGFsKHRoaXMuYXBwLCB0aGlzLCBzY2FuLCBkaWZmKS5vcGVuKCk7XG5cdH1cbn1cblxuLyoqXG4gKiBcdThGQzFcdTc5RkJcdTc4NkVcdThCQTRcdTVGMzlcdTdBOTdcdUZGMUFcdTVDNTVcdTc5M0EgZHJ5LXJ1biBcdTYyQTVcdTU0NEFcdUZGMDhcdThCQTFcdTY1NzBcdTMwMDFcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDFcdTVERUVcdTVGMDJcdTY2MEVcdTdFQzZcdUZGMDlcdUZGMENcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NjI2N1x1ODg0Q1x1MzAwQ1x1NTkwN1x1NEVGRCBcdTIxOTIgXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFIFx1MjE5MiBcdTU0MDhcdTVFNzZcdThGREJcdTZFMDVcdTUzNTVcdTMwMERcdTMwMDJcdTYyNjdcdTg4NENcdTdFRDNcdTY3OUNcdTUzOUZcdTU3MzBcdTVDNTVcdTc5M0FcdUZGMENcdTRFMERcdTgxRUFcdTUyQThcdTUxNzNcdTdBOTdcdTMwMDJcbiAqL1xuY2xhc3MgTWlncmF0aW9uTW9kYWwgZXh0ZW5kcyBNb2RhbCB7XG5cdHByaXZhdGUgcnVubmluZyA9IGZhbHNlO1xuXG5cdGNvbnN0cnVjdG9yKFxuXHRcdGFwcDogaW1wb3J0KFwib2JzaWRpYW5cIikuQXBwLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgcGx1Z2luOiBSZWFkaW5nRGVwdGhQbHVnaW4sXG5cdFx0cHJpdmF0ZSByZWFkb25seSBzY2FuOiBNaWdyYXRpb25TY2FuLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgZGlmZjogUmV0dXJuVHlwZTx0eXBlb2YgZGlmZlNjYW5BZ2FpbnN0RGF0YT4sXG5cdCkge1xuXHRcdHN1cGVyKGFwcCk7XG5cdH1cblxuXHRvbk9wZW4oKTogdm9pZCB7XG5cdFx0Y29uc3QgeyBjb250ZW50RWwgfSA9IHRoaXM7XG5cdFx0Y29udGVudEVsLmVtcHR5KCk7XG5cdFx0Y29udGVudEVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXCIgfSk7XG5cblx0XHRjb25zdCByZXBvcnQgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1RkYxQSR7dGhpcy5zY2FuLmZpbGVDb3VudH0gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjBDXHU3Q0JFXHU4QkZCICR7dGhpcy5zY2FuLmludGVuc2l2ZUNvdW50fSBcdTgyODJcdUZGMENcdTc1NjVcdThCRkIgJHt0aGlzLnNjYW4uc2tpbUNvdW50fSBcdTgyODJcdUZGMDhcdTUxNzEgJHt0aGlzLnNjYW4uaGl0cy5sZW5ndGh9IFx1Njc2MVx1RkYwOWAsXG5cdFx0KTtcblx0XHRpZiAodGhpcy5kaWZmLnBhcnNlRXJyb3IpIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdTczQjBcdTY3MDkgcmVhZGluZy1kZXB0aC5qc29uIFx1NjM1Rlx1NTc0Rlx1RkYxQSR7dGhpcy5kaWZmLnBhcnNlRXJyb3J9YCk7XG5cdFx0XHRsaW5lcy5wdXNoKFwiICBcdThGQzFcdTc5RkJcdTRFMERcdTRGMUFcdTUxOTlcdTUxNjVcdTZFMDVcdTUzNTVcdUZGMENcdThCRjdcdTUxNDhcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJcIik7XG5cdFx0fSBlbHNlIHtcblx0XHRcdGxpbmVzLnB1c2goXG5cdFx0XHRcdHRoaXMuZGlmZi5tYXRjaGVzRXhpc3Rpbmdcblx0XHRcdFx0XHQ/IFwiXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1REYyXHU1MTY4XHU5MEU4XHU1MzA1XHU1NDJCIFx1MjcxM1wiXG5cdFx0XHRcdFx0OiBgXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU1QkY5XHU2QkQ0XHVGRjFBJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MVx1N0YzQVx1NTkzMVx1NjIxNlx1NEUwRFx1NEUwMFx1ODFGNFx1RkYwQ1x1NUMwNlx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NWAsXG5cdFx0XHQpO1xuXHRcdFx0aWYgKHRoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGggPiAwKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYCAgXHU2RTA1XHU1MzU1XHU0RTJEXHU1M0U2XHU2NzA5ICR7dGhpcy5kaWZmLmV4dHJhSW5Kc29uLmxlbmd0aH0gXHU2NzYxXHU2NUUwXHU1QkY5XHU1RTk0XHU2ODA3XHU3QjdFXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4XHU0RkREXHU3NTU5XHU0RTBEXHU1MkE4XHVGRjA5YCk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGxpbmVzLnB1c2goXCJcIik7XG5cdFx0bGluZXMucHVzaChcIlx1Nzg2RVx1OEJBNFx1NTQwRVx1NUMwNlx1RkYxQVx1MjQ2MCBcdTU5MDdcdTRFRkRcdTg4QUJcdTY1MzlcdTY1ODdcdTRFRjZcdTUyMzAgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vXCIpO1xuXHRcdGxpbmVzLnB1c2goXCIgICAgICAgICAgIFx1MjQ2MSBcdTUyMjBcdTk2NjRcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTc2ODQgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjIgXHU2MjhBXHU2MjZCXHU2M0NGXHU3RUQzXHU2NzlDXHU1NDA4XHU1RTc2XHU4RkRCIHJlYWRpbmctZGVwdGguanNvblwiKTtcblx0XHRyZXBvcnQuc2V0VGV4dChsaW5lcy5qb2luKFwiXFxuXCIpKTtcblxuXHRcdGlmICh0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPiAwKSB7XG5cdFx0XHRjb25zdCBkZXRhaWwgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KTtcblx0XHRcdGRldGFpbC5zZXRUZXh0KFxuXHRcdFx0XHR0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZFxuXHRcdFx0XHRcdC5zbGljZSgwLCAyMClcblx0XHRcdFx0XHQubWFwKChtKSA9PiBgJHttLnBhdGh9IDo6ICR7bS5rZXl9XHVGRjA4XHU2MjZCXHU2M0NGPSR7bS5zY2FubmVkfVx1RkYwQ1x1NzNCMFx1NjcwOT0ke20uZXhpc3RpbmcgPz8gXCJcdTY1RTBcIn1cdUZGMDlgKVxuXHRcdFx0XHRcdC5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMjBcblx0XHRcdFx0XHRcdD8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHt0aGlzLmRpZmYubWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGh9IFx1Njc2MWBcblx0XHRcdFx0XHRcdDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblxuXHRcdGNvbnN0IHJvdyA9IGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtY29uZmlybS1idXR0b25zXCIgfSk7XG5cdFx0Y29uc3QgY29uZmlybSA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU3ODZFXHU4QkE0XHU4RkMxXHU3OUZCXCIsIGNsczogXCJtb2Qtd2FybmluZ1wiIH0pO1xuXHRcdGNvbnN0IGNhbmNlbCA9IHJvdy5jcmVhdGVFbChcImJ1dHRvblwiLCB7IHRleHQ6IFwiXHU1M0Q2XHU2RDg4XCIgfSk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHR9XG5cdFx0Y2FuY2VsLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB0aGlzLmNsb3NlKCkpO1xuXHRcdGNvbmZpcm0uYWRkRXZlbnRMaXN0ZW5lcihcImNsaWNrXCIsICgpID0+IHtcblx0XHRcdGlmICh0aGlzLnJ1bm5pbmcpIHJldHVybjtcblx0XHRcdHRoaXMucnVubmluZyA9IHRydWU7XG5cdFx0XHRjb25maXJtLmRpc2FibGVkID0gdHJ1ZTtcblx0XHRcdGNvbmZpcm0uc2V0VGV4dChcIlx1OEZDMVx1NzlGQlx1NEUyRFx1MjAyNlwiKTtcblx0XHRcdHZvaWQgdGhpcy5leGVjdXRlKCkudGhlbigoc3VtbWFyeSkgPT4ge1xuXHRcdFx0XHRjb25maXJtLnNldFRleHQoXCJcdTVERjJcdTVCOENcdTYyMTBcIik7XG5cdFx0XHRcdGNvbnRlbnRFbC5jcmVhdGVEaXYoeyBjbHM6IFwicmQtbWlncmF0aW9uLXJlcG9ydFwiIH0pLnNldFRleHQoc3VtbWFyeSk7XG5cdFx0XHR9KTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgYXN5bmMgZXhlY3V0ZSgpOiBQcm9taXNlPHN0cmluZz4ge1xuXHRcdGNvbnN0IGxpbmVzOiBzdHJpbmdbXSA9IFtdO1xuXG5cdFx0Ly8gXHU5ODdBXHU1RThGXHU2NjJGXHU2NzA5XHU2MTBGXHU4QkJFXHU4QkExXHU3Njg0XHVGRjA4cmV2aWV3ZXIgXHU1OTBEXHU3M0IwXHU3Njg0XHU5MDA2XHU1RThGXHU3MDdFXHU5NkJFXHVGRjFBXHU1MTQ4XHU1MjIwXHU2ODA3XHU3QjdFXHU1NDBFXHU1NDA4XHU1RTc2XHU1OTMxXHU4RDI1XHVGRjBDXG5cdFx0Ly8gXHU2ODA3XHU3QjdFXHU1REYyXHU0RTIyXHUzMDAxXHU2RTA1XHU1MzU1XHU2Q0ExXHU1MTk5XHVGRjBDXHU5MUNEXHU4REQxXHU4RkMxXHU3OUZCXHU0RTVGXHU2MjdFXHU0RTBEXHU1NkRFXHU1MDE5XHU5MDA5XHVGRjA5XHVGRjFBXG5cdFx0Ly8gIDEuIFx1NTE0OFx1OUE4Q1x1OEJDMVx1NkUwNVx1NTM1NVx1NUY1M1x1NTI0RFx1NTNFRlx1NTE5OVx1RkYwOGRyeS1ydW4gXHU0RTRCXHU1NDBFXHU1M0VGXHU4MEZEXHU4OEFCXHU0RUJBXHU2NTM5XHU1NzRGXHVGRjA5XHVGRjFCXG5cdFx0Ly8gIDIuIFx1NzUyOFx1NjI2N1x1ODg0Q1x1NjVGNlx1NzY4NFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1NTE0OFx1NTQwOFx1NUU3Nlx1OEZEQlx1NkUwNVx1NTM1NVx1MjAxNFx1MjAxNFx1OTUyRVx1NjMwOVx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NjU4N1x1NjcyQ1x1OEJBMVx1N0I5N1x1RkYwQ1xuXHRcdC8vICAgICBcdTY1ODdcdTRFRjZcdTVDMUFcdTY3MkFcdTY1MzlcdTUxOTlcdTY1RjZcdTY2ODJcdTU5MzFcdTkxNERcdTVDNUVcdTk4ODRcdTY3MUZcdUZGMUJcblx0XHQvLyAgMy4gXHU1MThEXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHVGRjBDXHU3NzQwXHU4MjcyXHU3QUNCXHU1MzczXHU2MDYyXHU1OTBEXHUzMDAyXG5cdFx0Ly8gXHU0RUZCXHU0RjU1XHU0RTAwXHU2QjY1XHU1OTMxXHU4RDI1XHU5MEZEXHU0RTBEXHU0RjFBXHU4NDNEXHU1MTY1XHUzMDBDXHU2ODA3XHU3QjdFXHU2Q0ExXHU0RTg2XHU0RTE0XHU2RTA1XHU1MzU1XHU2Q0ExXHU2NzA5XHUzMDBEXHU3Njg0XHU0RTBEXHU1M0VGXHU2MDYyXHU1OTBEXHU3MkI2XHU2MDAxXHUzMDAyXG5cdFx0Y29uc3QgcHJvYmUgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUoW10pO1xuXHRcdGlmICghcHJvYmUub2spIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCBcdThGQzFcdTc5RkJcdTRFMkRcdTZCNjJcdUZGMUEke3Byb2JlLmVycm9yID8/IFwicmVhZGluZy1kZXB0aC5qc29uIFx1NUY1M1x1NTI0RFx1NEUwRFx1NTNFRlx1NTE5OVwifWApO1xuXHRcdFx0bGluZXMucHVzaChcIlx1NjcyQVx1NTIyMFx1OTY2NFx1NEVGQlx1NEY1NVx1NjgwN1x1N0I3RVx1MzAwMlx1NEZFRVx1NTkwRFx1NkUwNVx1NTM1NVx1NTQwRVx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1NTM3M1x1NTNFRlx1MzAwMlwiKTtcblx0XHRcdHJldHVybiBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHRcdH1cblxuXHRcdC8vIFx1NTQwOFx1NUU3Nlx1NzUyOCBkcnktcnVuIFx1NzY4NFx1NTQ3RFx1NEUyRFx1RkYxQVx1OTUyRVx1NzUzMVx1NjI2Qlx1NjNDRlx1NjVGNlx1NTUyRlx1NEUwMFx1Nzg2RVx1NUI5QVx1RkYwQ1x1NjI2N1x1ODg0Q1x1NUM0Mlx1OTFDRFx1NjI2Qlx1NTNFQVx1NEUzQVx1NjgyMVx1OUE4Q1x1NEUwMFx1ODFGNFx1NjAyN1x1MzAwMlxuXHRcdC8vIGNhbm9uaWNhbEtleSBcdTRGRERcdThCQzFcdTRFMEVcdTZFMDVcdTUzNTVcdTRFMkRcdTUzRUZcdTgwRkRcdTVCNThcdTU3MjhcdTc2ODRcdTk3NUVcdTg5QzRcdTgzMDNcdTk1MkVcdTU0MDhcdTZENDFcdUZGMENcdTRFMERcdTUyMzZcdTkwMjBcdTVFNzNcdTg4NENcdTk1MkVcdTMwMDJcblx0XHQvLyBcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY1ODdcdTRFRjZcdTRFMERcdTRGMUFcdTRFQTdcdTUxRkEgYXBwbGllZEhpdHNcdUZGMENcdTUxNzZcdTY3NjFcdTc2RUVcdTU3MjhcdTUyMjBcdTk2NjRcdTUyNERcdTVERjJcdTUxOTlcdTUxNjVcdTRFNUZcdTY1RTBcdTU5QThcdTIwMTRcdTIwMTRcblx0XHQvLyBcdTUyMjBcdTY4MDdcdTdCN0VcdTU5MzFcdThEMjVcdTY1RjZcdTVCODNcdTRFRUNcdTY2MkZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMENcdTkxQ0RcdThERDFcdThGQzFcdTc5RkJcdTRGMUFcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdTVFNzZcdTRGRUVcdTZCNjNcdTMwMDJcblx0XHRjb25zdCBwcmVFZGl0cyA9IHRoaXMuc2Nhbi5oaXRzLm1hcCgoaGl0KSA9PiAoe1xuXHRcdFx0cGF0aDogaGl0LnBhdGgsXG5cdFx0XHRrZXk6IHRoaXMucGx1Z2luLnN0b3JlLmNhbm9uaWNhbEtleShoaXQucGF0aCwgaGl0LmNsZWFuTm9ybWFsaXplZCwgaGl0Lm9jY3VycmVuY2UpLFxuXHRcdFx0ZGVwdGg6IGhpdC5kZXB0aCBhcyBEZXB0aCxcblx0XHR9KSk7XG5cdFx0Y29uc3QgbWVyZ2VkID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKHByZUVkaXRzKTtcblx0XHRpZiAoIW1lcmdlZC5vaykge1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwIFx1OEZDMVx1NzlGQlx1NEUyRFx1NkI2Mlx1RkYxQVx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1NTkzMVx1OEQyNVx1RkYwOCR7bWVyZ2VkLmVycm9yID8/IFwiXHU2NzJBXHU3N0U1XHU5NTE5XHU4QkVGXCJ9XHVGRjA5XHVGRjBDXHU2NzJBXHU1MjIwXHU5NjY0XHU0RUZCXHU0RjU1XHU2ODA3XHU3QjdFXHUzMDAyYCk7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cdFx0bGluZXMucHVzaChtZXJnZWQuY2hhbmdlZCA/IFwiXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHVGRjFBXHU1REYyXHU1MTk5XHU1MTY1IFx1MjcxM1wiIDogXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTUxODVcdTVCQjlcdTY3MkFcdTUzRDhcdTUzMTZcdUZGMDhcdTY3MkNcdTVDMzFcdTRFMDBcdTgxRjRcdUZGMDlcdTI3MTNcIik7XG5cblx0XHRjb25zdCBhcHBseSA9IGF3YWl0IHJlbW92ZVRhZ3NXaXRoQmFja3VwKHRoaXMuYXBwLCB0aGlzLnNjYW4uaGl0cyk7XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTU5MDdcdTRFRkQgJHthcHBseS5iYWNrZWRVcEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjYgXHUyMTkyICR7YXBwbHkuYmFja3VwRGlyfS9cXG5cdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0UgJHthcHBseS5yZW1vdmVkVGFnc30gXHU1OTA0XHVGRjA4XHU2NTM5XHU1MTk5ICR7YXBwbHkubW9kaWZpZWRGaWxlc30gXHU0RTJBXHU2NTg3XHU0RUY2XHVGRjA5YCxcblx0XHQpO1xuXHRcdGlmIChhcHBseS5zdGFsZVNraXBwZWQgPiAwKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgJHthcHBseS5zdGFsZVNraXBwZWR9IFx1Njc2MVx1NTZFMFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1N0YxNlx1OEY5MVx1ODAwQ1x1OERGM1x1OEZDN1x1RkYwOFx1NjgwN1x1N0I3RVx1NEVDRFx1NTcyOFx1RkYwQ1x1NTNFRlx1OTFDRFx1NjVCMFx1OEZEMFx1ODg0Q1x1OEZDMVx1NzlGQlx1RkYwOWApO1xuXHRcdH1cblx0XHRpZiAoYXBwbHkuZXJyb3JzLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LmVycm9ycy5sZW5ndGh9IFx1NEUyQVx1OTUxOVx1OEJFRlx1RkYxQWApO1xuXHRcdFx0bGluZXMucHVzaChhcHBseS5lcnJvcnMuc2xpY2UoMCwgMTApLmpvaW4oXCJcXG5cIikpO1xuXHRcdH1cblx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0fVxuXG5cdG9uQ2xvc2UoKTogdm9pZCB7XG5cdFx0dGhpcy5jb250ZW50RWwuZW1wdHkoKTtcblx0fVxufVxuIiwgIi8qKlxuICogTGl2ZSBQcmV2aWV3XHVGRjA4XHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHVGRjA5XHU0RTBBXHU4MjcyXHVGRjFBQ29kZU1pcnJvciA2IFZpZXdQbHVnaW5cdUZGMENcdTYzMDkgQVRYIFx1NjgwN1x1OTg5OFx1ODg0Q1xuICogXHU3Njg0XHU4ODRDXHU3RUE3IGRlY29yYXRpb24gXHU0RTBBXHU4MjcyXHUzMDAyXHU1MTY4XHU2NTg3XHU2ODYzXHU2MjZCXHU2M0NGXHU0RTAwXHU2QjIxXHU0RUU1XHU2QjYzXHU3ODZFXHU1OTA0XHU3NDA2IGZyb250bWF0dGVyL1x1NEVFM1x1NzgwMVx1NTZGNFx1NjgwRlxuICogXHU0RTBFXHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU3Njg0XHU1MUZBXHU3M0IwXHU2QjIxXHU1RThGXHVGRjFCXHU2MjZCXHU2M0NGXHU5MDNCXHU4RjkxXHU0RTBFIG1hcmtkb3duLXNjYW4udHMgXHU1NDBDXHU2RTkwXHU0RjQ2XHU0RTBEXHU0RjlEXHU4RDU2XHU2NTg3XHU0RUY2IElPXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRXh0ZW5zaW9uIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgeyBSYW5nZVNldEJ1aWxkZXIsIFN0YXRlRWZmZWN0LCBTdGF0ZUZpZWxkIH0gZnJvbSBcIkBjb2RlbWlycm9yL3N0YXRlXCI7XG5pbXBvcnQgdHlwZSB7IERlY29yYXRpb25TZXQsIFBsdWdpblZhbHVlLCBWaWV3VXBkYXRlIH0gZnJvbSBcIkBjb2RlbWlycm9yL3ZpZXdcIjtcbmltcG9ydCB7IERlY29yYXRpb24sIEVkaXRvclZpZXcsIFZpZXdQbHVnaW4gfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aCB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5BdHhMaW5lcyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcblxuLyoqIFx1NjU3MFx1NjM2RVx1NUZFQlx1NzE2N1x1NzI0OFx1NjcyQ1x1RkYxQVx1NTE5OVx1NTE2NS9cdTU5MTZcdTkwRThcdTRGRUVcdTY1MzlcdTU0MEVcdTkwMTJcdTU4OUVcdUZGMENcdTlBNzFcdTUyQThcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZERhdGFWZXJzaW9uRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bWJlcj4oKTtcblxuLyoqIFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1ODlFM1x1Njc5MFx1N0YxM1x1NUI1OFx1NTkzMVx1NjU0OFx1NEZFMVx1NTNGN1x1RkYxQVx1NTIwN1x1NjM2Mlx1N0IxNFx1OEJCMC9cdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdTg5RTZcdTUzRDFcdTkxQ0RcdTY1QjBcdTg5RTNcdTY3OTBcdTVGNTNcdTUyNERcdTY1ODdcdTRFRjZcdTMwMDIgKi9cbmV4cG9ydCBjb25zdCByZEludmFsaWRhdGVQYXRoRWZmZWN0ID0gU3RhdGVFZmZlY3QuZGVmaW5lPG51bGw+KCk7XG5cbmV4cG9ydCB0eXBlIExvb2t1cERlcHRoRm4gPSAocGF0aDogc3RyaW5nLCBub3JtYWxpemVkVGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpID0+IERlcHRoIHwgbnVsbDtcbmV4cG9ydCB0eXBlIFBhdGhGb3JWaWV3Rm4gPSAodmlldzogRWRpdG9yVmlldykgPT4gc3RyaW5nIHwgbnVsbDtcblxuaW50ZXJmYWNlIFNjYW5Db25maWcge1xuXHRsb29rdXBEZXB0aDogTG9va3VwRGVwdGhGbjtcblx0cGF0aEZvclZpZXc6IFBhdGhGb3JWaWV3Rm47XG59XG5cbmNvbnN0IHZlcnNpb25GaWVsZCA9IFN0YXRlRmllbGQuZGVmaW5lPG51bWJlcj4oe1xuXHRjcmVhdGU6ICgpID0+IDAsXG5cdHVwZGF0ZSh2YWx1ZSwgdHIpIHtcblx0XHRmb3IgKGNvbnN0IGVmZmVjdCBvZiB0ci5lZmZlY3RzKSB7XG5cdFx0XHRpZiAoZWZmZWN0LmlzKHJkRGF0YVZlcnNpb25FZmZlY3QpKSByZXR1cm4gZWZmZWN0LnZhbHVlO1xuXHRcdH1cblx0XHRyZXR1cm4gdmFsdWU7XG5cdH0sXG59KTtcblxuY29uc3QgaW52YWxpZGF0ZUZpZWxkID0gU3RhdGVGaWVsZC5kZWZpbmU8bnVtYmVyPih7XG5cdGNyZWF0ZTogKCkgPT4gMCxcblx0dXBkYXRlKHZhbHVlLCB0cikge1xuXHRcdGZvciAoY29uc3QgZWZmZWN0IG9mIHRyLmVmZmVjdHMpIHtcblx0XHRcdGlmIChlZmZlY3QuaXMocmRJbnZhbGlkYXRlUGF0aEVmZmVjdCkpIHJldHVybiB2YWx1ZSArIDE7XG5cdFx0fVxuXHRcdHJldHVybiB2YWx1ZTtcblx0fSxcbn0pO1xuXG5jb25zdCBpbnRlbnNpdmVMaW5lID0gRGVjb3JhdGlvbi5saW5lKHsgY2xhc3M6IFwicmQtaW50ZW5zaXZlXCIgfSk7XG5jb25zdCBza2ltTGluZSA9IERlY29yYXRpb24ubGluZSh7IGNsYXNzOiBcInJkLXNraW1cIiB9KTtcblxuLyoqXG4gKiBcdTc1MjhcdTUxNzFcdTRFQUJcdTc2ODQgc2NhbkF0eExpbmVzIFx1NjI2Qlx1NjNDRiBDTSBUZXh0IFx1NUU3Nlx1NEVBN1x1NTFGQVx1NjgwN1x1OTg5OFx1ODg0Q1x1ODhDNVx1OTk3MFx1MzAwMlxuICogb2NjdXJyZW5jZSBcdTVGQzVcdTk4N0JcdTYzMDlcdTUxNjhcdTY1ODdcdThCQTFcdTY1NzBcdUZGMENcdTU2RTBcdTZCNjRcdTYyNkJcdTYzQ0ZcdTgzMDNcdTU2RjRcdTY2MkZcdTY1NzRcdTRFMkFcdTY1ODdcdTY4NjNcdTgwMENcdTk3NUVcdTUzRUZcdTg5QzZcdTUzM0FcdUZGMUJcbiAqIFx1NjgwN1x1OTg5OFx1ODg0Q1x1NTNFQVx1NjcwOVx1ODhDNVx1OTk3MFx1OEY5M1x1NTFGQVx1NzY4NFx1ODg0Q1x1NjU3MFx1NjYyRlx1NjgwN1x1OTg5OFx1OTFDRlx1N0VBN1x1RkYwQ1x1NTkyN1x1NjU4N1x1Njg2M1x1NjIxMFx1NjcyQ1x1NTNFRlx1NjNBNVx1NTNEN1x1MzAwMlxuICovXG5mdW5jdGlvbiBidWlsZERlY29yYXRpb25zKHZpZXc6IEVkaXRvclZpZXcsIGNvbmZpZzogU2NhbkNvbmZpZyk6IERlY29yYXRpb25TZXQge1xuXHRjb25zdCBkb2MgPSB2aWV3LnN0YXRlLmRvYztcblx0Y29uc3QgcGF0aCA9IGNvbmZpZy5wYXRoRm9yVmlldyh2aWV3KTtcblx0Y29uc3QgYnVpbGRlciA9IG5ldyBSYW5nZVNldEJ1aWxkZXI8RGVjb3JhdGlvbj4oKTtcblx0aWYgKCFwYXRoKSByZXR1cm4gYnVpbGRlci5maW5pc2goKTtcblxuXHRjb25zdCBoZWFkaW5ncyA9IHNjYW5BdHhMaW5lcyhkb2MubGluZXMsIChpKSA9PiBkb2MubGluZShpICsgMSkudGV4dCk7XG5cdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdGZvciAoY29uc3QgaGVhZGluZyBvZiBoZWFkaW5ncykge1xuXHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChoZWFkaW5nLm5vcm1hbGl6ZWQpID8/IDApICsgMTtcblx0XHRjb3VudHMuc2V0KGhlYWRpbmcubm9ybWFsaXplZCwgb2NjdXJyZW5jZSk7XG5cdFx0Y29uc3QgZGVwdGggPSBjb25maWcubG9va3VwRGVwdGgocGF0aCwgaGVhZGluZy5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRpZiAoZGVwdGggIT09IFwiaW50ZW5zaXZlXCIgJiYgZGVwdGggIT09IFwic2tpbVwiKSBjb250aW51ZTtcblx0XHQvLyBDTSBcdTg4NENcdTUzRjcgMS1iYXNlZFx1RkYwQ1x1NjI2Qlx1NjNDRlx1N0QyMlx1NUYxNSAwLWJhc2VkXHUzMDAyXG5cdFx0Y29uc3QgbGluZSA9IGRvYy5saW5lKGhlYWRpbmcubGluZSArIDEpO1xuXHRcdGJ1aWxkZXIuYWRkKGxpbmUuZnJvbSwgbGluZS5mcm9tLCBkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIiA/IGludGVuc2l2ZUxpbmUgOiBza2ltTGluZSk7XG5cdH1cblx0cmV0dXJuIGJ1aWxkZXIuZmluaXNoKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkaW5nRGVwdGhFeHRlbnNpb24oY29uZmlnOiBTY2FuQ29uZmlnKTogRXh0ZW5zaW9uIHtcblx0Y29uc3QgcGx1Z2luID0gVmlld1BsdWdpbi5mcm9tQ2xhc3MoXG5cdFx0Y2xhc3MgaW1wbGVtZW50cyBQbHVnaW5WYWx1ZSB7XG5cdFx0XHRkZWNvcmF0aW9uczogRGVjb3JhdGlvblNldDtcblx0XHRcdHByaXZhdGUgYnVpbHRWZXJzaW9uID0gLTE7XG5cdFx0XHRwcml2YXRlIGJ1aWx0SW52YWxpZGF0aW9uID0gLTE7XG5cblx0XHRcdGNvbnN0cnVjdG9yKHZpZXc6IEVkaXRvclZpZXcpIHtcblx0XHRcdFx0dGhpcy5kZWNvcmF0aW9ucyA9IHRoaXMucmVidWlsZCh2aWV3KTtcblx0XHRcdH1cblxuXHRcdFx0dXBkYXRlKHVwZGF0ZTogVmlld1VwZGF0ZSk6IHZvaWQge1xuXHRcdFx0XHRjb25zdCB2ZXJzaW9uID0gdXBkYXRlLnN0YXRlLmZpZWxkKHZlcnNpb25GaWVsZCk7XG5cdFx0XHRcdGNvbnN0IGludmFsaWRhdGlvbiA9IHVwZGF0ZS5zdGF0ZS5maWVsZChpbnZhbGlkYXRlRmllbGQpO1xuXHRcdFx0XHRpZiAoXG5cdFx0XHRcdFx0dXBkYXRlLmRvY0NoYW5nZWQgfHxcblx0XHRcdFx0XHR2ZXJzaW9uICE9PSB0aGlzLmJ1aWx0VmVyc2lvbiB8fFxuXHRcdFx0XHRcdGludmFsaWRhdGlvbiAhPT0gdGhpcy5idWlsdEludmFsaWRhdGlvblxuXHRcdFx0XHQpIHtcblx0XHRcdFx0XHR0aGlzLmRlY29yYXRpb25zID0gdGhpcy5yZWJ1aWxkKHVwZGF0ZS52aWV3KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXG5cdFx0XHRwcml2YXRlIHJlYnVpbGQodmlldzogRWRpdG9yVmlldyk6IERlY29yYXRpb25TZXQge1xuXHRcdFx0XHR0aGlzLmJ1aWx0VmVyc2lvbiA9IHZpZXcuc3RhdGUuZmllbGQodmVyc2lvbkZpZWxkKTtcblx0XHRcdFx0dGhpcy5idWlsdEludmFsaWRhdGlvbiA9IHZpZXcuc3RhdGUuZmllbGQoaW52YWxpZGF0ZUZpZWxkKTtcblx0XHRcdFx0cmV0dXJuIGJ1aWxkRGVjb3JhdGlvbnModmlldywgY29uZmlnKTtcblx0XHRcdH1cblx0XHR9LFxuXHRcdHsgZGVjb3JhdGlvbnM6ICh2KSA9PiB2LmRlY29yYXRpb25zIH0sXG5cdCk7XG5cdHJldHVybiBbdmVyc2lvbkZpZWxkLCBpbnZhbGlkYXRlRmllbGQsIHBsdWdpbl07XG59XG4iLCAiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1N0VBRlx1OTAzQlx1OEY5MVx1NjgzOFx1NUZDM1x1RkYxQVx1NjU3MFx1NjM2RVx1NkEyMVx1NTc4Qlx1MzAwMVx1ODlDNFx1ODMwM1x1NTMxNlx1MzAwMVx1OTUyRVx1ODlFM1x1Njc5MFx1MzAwMVx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHUzMDAxXG4gKiBcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDlcdTZFMDVcdTUzNTVcdTc2ODRcdTVCRjlcdTZCRDRcdTMwMDJcdTRFMERcdTRGOURcdThENTYgT2JzaWRpYW4gLyBET01cdUZGMENcdTUzRUZcdTUzNTVcdTZENEJcdTMwMDJcbiAqL1xuXG5leHBvcnQgdHlwZSBEZXB0aCA9IFwiaW50ZW5zaXZlXCIgfCBcInNraW1cIjtcblxuLyoqXG4gKiBcdTdCMTRcdThCQjBcdThERUZcdTVGODQgXHUyMTkyIChcdTY4MDdcdTk4OThcdTk1MkUgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMDJcdTY4MDdcdTk4OThcdTk1MkVcdTRFM0FcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdUZGMENcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTdCMkMgTiBcdTZCMjFcdTUxRkFcdTczQjBcdTVFMjYgYCNOYCBcdTU0MEVcdTdGMDBcdTMwMDJcbiAqIFx1NTAzQ1x1N0M3Qlx1NTc4Qlx1NjYyRiB1bmtub3duIFx1ODAwQ1x1NEUwRFx1NjYyRiBEZXB0aFx1RkYxQVx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1NzY4NFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1NTcyOFx1NTE4NVx1NUI1OFx1NEUwRVx1NTE5OVx1NTZERVx1NEUyRFx1RkYwQ1xuICogXHU0RTBEXHU4OEFCXHU5NzU5XHU5RUQ4XHU0RTIyXHU1RjAzXHVGRjA4XHU0RTIyXHU1OTMxXHU3QjQ5XHU0RThFXHU2M0QyXHU0RUY2XHU2NkZGXHU3NTI4XHU2MjM3XHU1MjIwXHU2NTcwXHU2MzZFXHVGRjA5XHVGRjFCXHU4QkZCXHU1M0Q2L1x1NkUzMlx1NjdEM1x1OEZCOVx1NzU0Q1x1NzUyOCBhc0RlcHRoIFx1NjgyMVx1OUE4Q1x1MzAwMlxuICovXG5leHBvcnQgdHlwZSBEZXB0aERhdGEgPSBSZWNvcmQ8c3RyaW5nLCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj47XG5cbmV4cG9ydCBjb25zdCBERVBUSF9DWUNMRTogKERlcHRoIHwgbnVsbClbXSA9IFtudWxsLCBcImludGVuc2l2ZVwiLCBcInNraW1cIl07XG5cbi8qKiBcdTg5QzRcdTgzMDNcdTUzMTZcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdUZGMUFcdTUzOEJcdTdGMjlcdTYyNDBcdTY3MDlcdThGREVcdTdFRURcdTdBN0FcdTc2N0RcdTRFM0FcdTUzNTVcdTRFMkFcdTdBN0FcdTY4M0NcdTVFNzZcdTUzQkJcdTk5OTZcdTVDM0VcdTdBN0FcdTc2N0RcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVXaGl0ZXNwYWNlKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBzLnJlcGxhY2UoL1xccysvZywgXCIgXCIpLnRyaW0oKTtcbn1cblxuLyoqXG4gKiBcdTUyNjVcdTc5QkJcdTg4NENcdTUxODUgTWFya2Rvd24gXHU2ODA3XHU4QkIwXHVGRjBDXHU5MDNDXHU4RkQxXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGIERPTSBcdTc2ODQgdGV4dENvbnRlbnRcdTIwMTRcdTIwMTRcbiAqIFx1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRi9cdTUyMDdcdTYzNjJcdTU0N0RcdTRFRTRcdTYyRkZcdTUyMzBcdTc2ODRcdTY2MkZcdTUzOUZcdTU5Q0JcdTZFOTBcdTc4MDFcdTY1ODdcdTY3MkNcdUZGMENcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTYyRkZcdTUyMzBcdTc2ODRcdTY2MkZcdTZFMzJcdTY3RDNcdTU0MEVcdTY1ODdcdTY3MkNcdUZGMENcbiAqIFx1NEUyNFx1OEZCOVx1NUZDNVx1OTg3Qlx1NjUzNlx1NjU1Qlx1NTIzMFx1NTQwQ1x1NEUwMFx1NEUyQVx1OTUyRVx1RkYwQ1x1NTQyNlx1NTIxOSBgIyMgKipBKipgIFx1OEZEOVx1N0M3Qlx1NjgwN1x1OTg5OFx1OERFOFx1NkEyMVx1NUYwRlx1NTMzOVx1OTE0RFx1NEUwRFx1NEUwQVx1MzAwMlxuICogXHU1M0VBXHU4OTg2XHU3NkQ2XHU1RTM4XHU4OUMxXHU1RjNBXHU4QzAzL1x1OTRGRVx1NjNBNS9cdTRFRTNcdTc4MDEvXHU5QUQ4XHU0RUFFL1x1NTIyMFx1OTY2NFx1N0VCRlx1RkYxQkhUTUwgXHU2ODA3XHU3QjdFXHU3QjQ5XHU2NzgxXHU3QUVGXHU4RjkzXHU1MTY1XHU2MzA5XHU1MzlGXHU2ODM3XHU0RkREXHU3NTU5XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzdHJpcElubGluZU1hcmtkb3duKHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdGxldCBvdXQgPSBzO1xuXHRmb3IgKGxldCBwYXNzID0gMDsgcGFzcyA8IDQ7IHBhc3MrKykge1xuXHRcdGNvbnN0IHByZXYgPSBvdXQ7XG5cdFx0b3V0ID0gb3V0XG5cdFx0XHQvLyBcdTU2RkVcdTcyNDdcdTRFMEVcdTk0RkVcdTYzQTVcdUZGMUEhW2FsdF0odXJsKSBcdTIxOTIgYWx0XHVGRjFCW3RleHRdKHVybCkgXHUyMTkyIHRleHRcblx0XHRcdC5yZXBsYWNlKC8hXFxbKFteXFxdXSopXFxdXFwoW14pXSpcXCkvZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL1xcWyhbXlxcXV0qKVxcXVxcKFteKV0qXFwpL2csIFwiJDFcIilcblx0XHRcdC8vIFx1NUYxNVx1NzUyOFx1NUYwRlx1OTRGRVx1NjNBNVx1RkYxQVt0ZXh0XVtyZWZdIFx1MjE5MiB0ZXh0XG5cdFx0XHQucmVwbGFjZSgvXFxbKFteXFxdXSopXFxdXFxbW15cXF1dKlxcXS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTg4NENcdTUxODVcdTRFRTNcdTc4MDFcdUZGMDhcdTRFRkJcdTYxMEZcdTk1N0ZcdTVFQTZcdTUzQ0RcdTVGMTVcdTUzRjdcdTRFMzJcdUZGMDlcblx0XHRcdC5yZXBsYWNlKC9gKyhbXmBdKj8pYCsvZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU1RjNBXHU4QzAzXHVGRjFBXHU2NzAwXHU1MTg1XHU1QzQyXHU1MTQ4XHU1MjY1XHVGRjBDXHU1RkFBXHU3M0FGXHU1OTA0XHU3NDA2XHU1RDRDXHU1OTU3XG5cdFx0XHQucmVwbGFjZSgvXFwqXFwqXFwqKFteKl0rKVxcKlxcKlxcKi9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvXFwqXFwqKFteKl0rKVxcKlxcKi9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvXFwqKFteKl0rKVxcKi9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvX19fKFteX10rKV9fXy9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvX18oW15fXSspX18vZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoLyg/PCFbXFx3XSlfKFteX10rKV8oPyFbXFx3XSkvZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU5QUQ4XHU0RUFFXHU0RTBFXHU1MjIwXHU5NjY0XHU3RUJGXG5cdFx0XHQucmVwbGFjZSgvPT0oW149XSspPT0vZywgXCIkMVwiKVxuXHRcdFx0LnJlcGxhY2UoL35+KFtefl0rKX5+L2csIFwiJDFcIik7XG5cdFx0aWYgKG91dCA9PT0gcHJldikgYnJlYWs7XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuLyoqIFx1ODlDNFx1ODMwM1x1NTMxNiArIFx1NTI2NVx1ODg0Q1x1NTE4NVx1NjgwN1x1OEJCMFx1NzY4NFx1NUI4Q1x1NjU3NFx1OTUyRVx1N0JBMVx1N0VCRlx1RkYxQVx1NjI0MFx1NjcwOVx1NTMzOVx1OTE0RC9cdTUxOTlcdTUxNjVcdThERUZcdTVGODRcdTUxNzFcdTc1MjhcdThGRDlcdTRFMDBcdTRFMkFcdTUxRkRcdTY1NzBcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemVIZWFkaW5nS2V5KHM6IHN0cmluZyk6IHN0cmluZyB7XG5cdHJldHVybiBub3JtYWxpemVXaGl0ZXNwYWNlKHN0cmlwSW5saW5lTWFya2Rvd24ocykpO1xufVxuXG4vKiogIG51bGwtXHU1MzlGXHU1NzhCXHU1QkY5XHU4QzYxXHVGRjFBXHU2RTA1XHU1MzU1XHU5NTJFXHU1M0VGXHU0RUU1XHU2NjJGXHU0RUZCXHU2MTBGXHU3NTI4XHU2MjM3XHU2NTg3XHU2NzJDXHVGRjA4XHU1NDJCIF9fcHJvdG9fX1x1RkYwOVx1RkYwQ1x1NjY2RVx1OTAxQVx1NUJGOVx1OEM2MVx1NUI1N1x1OTc2Mlx1OTFDRlx1NEYxQVx1ODhBQlx1NTQxRVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGVtcHR5UmVjb3JkPFY+KCk6IFJlY29yZDxzdHJpbmcsIFY+IHtcblx0cmV0dXJuIE9iamVjdC5jcmVhdGUobnVsbCkgYXMgUmVjb3JkPHN0cmluZywgVj47XG59XG5cbi8qKiBcdTZERjFcdTYyRjdcdThEMUQgRGVwdGhEYXRhIFx1NEUzQSBudWxsLVx1NTM5Rlx1NTc4Qlx1NUJCOVx1NTY2OFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNsb25lRGVwdGhEYXRhKGRhdGE6IERlcHRoRGF0YSk6IERlcHRoRGF0YSB7XG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGNvbnN0IGNvcHkgPSBlbXB0eVJlY29yZDx1bmtub3duPigpO1xuXHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSBjb3B5W2tleV0gPSBkZXB0aDtcblx0XHRvdXRbcGF0aF0gPSBjb3B5O1xuXHR9XG5cdHJldHVybiBvdXQ7XG59XG5cbmNvbnN0IE9DQ19TVUZGSVggPSAvXiguKj8pKD86IyhcXGQrKSkkLztcblxuLyoqXG4gKiBcdTYyOEFcdTZFMDVcdTUzNTVcdTk1MkVcdTg5RTNcdTY3OTBcdTRFM0EgeyB0ZXh0LCBvY2N1cnJlbmNlIH1cdTMwMDJcbiAqIGtub3duTm9ybXNcdUZGMUFcdThCRTVcdTY1ODdcdTRFRjZcdTYyNDBcdTY3MDlcdTY4MDdcdTk4OThcdUZGMDhcdTg5QzRcdTgzMDNcdTUzMTZcdTU0MEVcdUZGMDlcdTc2ODRcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdTMwMDJcbiAqIFx1ODlDNFx1NTIxOVx1RkYxQVxuICogIDEuIFx1OTUyRVx1NjU3NFx1NEY1M1x1ODBGRFx1NzZGNFx1NjNBNVx1NTMzOVx1OTE0RFx1NjdEMFx1NEUyQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1NjVGNlx1RkYwQ1x1NjMwOVx1NUI1N1x1OTc2Mlx1OTUyRVx1NTkwNFx1NzQwNlx1RkYwOG9jY3VycmVuY2UgMVx1RkYwOVx1MjAxNFx1MjAxNFxuICogICAgIFx1N0IxNFx1OEJCMFx1OTFDQ1x1NzcxRlx1NzY4NFx1NUI1OFx1NTcyOFx1MzAwQ3h4IzJcdTMwMERcdThGRDlcdTY4MzdcdTc2ODRcdTY4MDdcdTk4OThcdTY1RjZcdTRGMThcdTUxNDhcdTVCNTdcdTk3NjJcdTUzMzlcdTkxNERcdUZGMUJcbiAqICAyLiBcdTU0MjZcdTUyMTlcdTgyRTVcdTk1MkVcdTRFRTUgYCM8XHU2NTcwXHU1QjU3PmAgXHU3RUQzXHU1QzNFXHVGRjBDXHU1MjY1XHU2Mzg5XHU1NDBFXHU3RjAwXHVGRjBDXHU2NTcwXHU1QjU3XHU1MzczXHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjFCXG4gKiAgMy4gXHU1NDI2XHU1MjE5XHU2MzA5XHU4OEY4XHU2NTg3XHU2NzJDXHU1OTA0XHU3NDA2XHVGRjBDb2NjdXJyZW5jZSAxXHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlRW50cnlLZXkoXG5cdGtleTogc3RyaW5nLFxuXHRrbm93bk5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogeyB0ZXh0OiBzdHJpbmc7IG9jY3VycmVuY2U6IG51bWJlciB9IHtcblx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZVdoaXRlc3BhY2Uoa2V5KTtcblx0aWYgKGtub3duTm9ybXMuaGFzKG5vcm0pKSB7XG5cdFx0cmV0dXJuIHsgdGV4dDogbm9ybSwgb2NjdXJyZW5jZTogMSB9O1xuXHR9XG5cdGNvbnN0IG0gPSBPQ0NfU1VGRklYLmV4ZWMobm9ybSk7XG5cdGlmIChtKSB7XG5cdFx0Y29uc3QgYmFzZSA9IG1bMV07XG5cdFx0Y29uc3QgbiA9IHBhcnNlSW50KG1bMl0sIDEwKTtcblx0XHRpZiAoYmFzZS5sZW5ndGggPiAwICYmIG4gPj0gMikge1xuXHRcdFx0cmV0dXJuIHsgdGV4dDogbm9ybWFsaXplV2hpdGVzcGFjZShiYXNlKSwgb2NjdXJyZW5jZTogbiB9O1xuXHRcdH1cblx0fVxuXHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG59XG5cbi8qKiBcdTc1MUZcdTYyMTBcdTVCNThcdTUwQThcdTk1MkVcdUZGMUFcdTdCMkMgMSBcdTZCMjFcdTUxRkFcdTczQjBcdTRFMERcdTVFMjZcdTU0MEVcdTdGMDBcdUZGMENcdTdCMkMgTiBcdTZCMjFcdUZGMDhOXHUyMjY1Mlx1RkYwOVx1NUUyNiBgI05gXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gZW50cnlLZXlGb3IodGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpOiBzdHJpbmcge1xuXHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZSh0ZXh0KTtcblx0cmV0dXJuIG9jY3VycmVuY2UgPj0gMiA/IGAke25vcm19IyR7b2NjdXJyZW5jZX1gIDogbm9ybTtcbn1cblxuLyoqIFx1NkRGMVx1NUVBNlx1NTAzQ1x1NTQwOFx1NkNENVx1NjVGNlx1OEZENFx1NTZERVx1NUI4M1x1RkYwQ1x1NTQyNlx1NTIxOSBudWxsXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gYXNEZXB0aCh2OiB1bmtub3duKTogRGVwdGggfCBudWxsIHtcblx0cmV0dXJuIHYgPT09IFwiaW50ZW5zaXZlXCIgfHwgdiA9PT0gXCJza2ltXCIgPyB2IDogbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQYXJzZWREZXB0aEZpbGUge1xuXHQvKiogXHU4OUUzXHU2NzkwXHU1MUZBXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjFCXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHU2MzA5IGludGVuc2l2ZSBcdTUzNjBcdTRGNERcdTRGRERcdTc1NTlcdUZGMDhcdTk1MkVcdTRFMERcdTRFMjJcdUZGMDlcdUZGMENcdTZFMzJcdTY3RDNcdTVDNDJcdTVGRkRcdTc1NjVcdTMwMDIgKi9cblx0ZGF0YTogRGVwdGhEYXRhO1xuXHQvKiogSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdTYyMTZcdTY4MzlcdTdFRDNcdTY3ODRcdTk1MTlcdThCRUZcdTRGRTFcdTYwNkZcdUZGMUJudWxsIFx1ODg2OFx1NzkzQVx1ODlFM1x1Njc5MFx1NjIxMFx1NTI5Rlx1MzAwMiAqL1xuXHRlcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0LyoqIFx1NkRGMVx1NUVBNlx1NTAzQ1x1OTc1RVx1NkNENVx1NzY4NFx1Njc2MVx1NzZFRVx1NkUwNVx1NTM1NVx1RkYwOHBhdGggOjoga2V5XHVGRjA5XHVGRjBDXHU4QkJFXHU3RjZFXHU5ODc1XHU3NTI4XHU0RThFXHU2M0QwXHU3OTNBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHUzMDAyICovXG5cdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xufVxuXG4vKiogXHU1QkJEXHU1QkI5XHU4OUUzXHU2NzkwIHJlYWRpbmctZGVwdGguanNvblx1RkYxQVx1NEVGQlx1NEY1NVx1NUYwMlx1NUUzOFx1OTBGRFx1ODQzRFx1NTE2NSBlcnJvclx1RkYwQ1x1N0VERFx1NEUwRFx1NjI5Qlx1NTFGQVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRGVwdGhGaWxlKHJhdzogc3RyaW5nKTogUGFyc2VkRGVwdGhGaWxlIHtcblx0bGV0IHBhcnNlZDogdW5rbm93bjtcblx0dHJ5IHtcblx0XHRwYXJzZWQgPSBKU09OLnBhcnNlKHJhdyk7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXR1cm4geyBkYXRhOiB7fSwgZXJyb3I6IGBKU09OIFx1OEJFRFx1NkNENVx1OTUxOVx1OEJFRlx1RkYxQSR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9YCwgaW52YWxpZERlcHRoS2V5czogW10gfTtcblx0fVxuXHRpZiAodHlwZW9mIHBhcnNlZCAhPT0gXCJvYmplY3RcIiB8fCBwYXJzZWQgPT09IG51bGwgfHwgQXJyYXkuaXNBcnJheShwYXJzZWQpKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBcIlx1NjgzOVx1ODI4Mlx1NzBCOVx1NUZDNVx1OTg3Qlx1NjYyRlx1NUJGOVx1OEM2MVx1RkYxQVx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgXHU2ODA3XHU5ODk4XHU2RTA1XHU1MzU1XCIsIGludmFsaWREZXB0aEtleXM6IFtdIH07XG5cdH1cblx0Y29uc3QgZGF0YTogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRjb25zdCBpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhwYXJzZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG5cdFx0aWYgKHR5cGVvZiBlbnRyaWVzICE9PSBcIm9iamVjdFwiIHx8IGVudHJpZXMgPT09IG51bGwgfHwgQXJyYXkuaXNBcnJheShlbnRyaWVzKSkge1xuXHRcdFx0cmV0dXJuIHtcblx0XHRcdFx0ZGF0YToge30sXG5cdFx0XHRcdGVycm9yOiBgXHUzMDBDJHtwYXRofVx1MzAwRFx1NzY4NFx1NTAzQ1x1NUZDNVx1OTg3Qlx1NjYyRlx1NUJGOVx1OEM2MVx1RkYxQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQyBcdTIxOTIgaW50ZW5zaXZlL3NraW1gLFxuXHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBbXSxcblx0XHRcdH07XG5cdFx0fVxuXHRcdGNvbnN0IGNsZWFuRW50cmllcyA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdC8vIFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1RkYxQVx1NkUzMlx1NjdEM1x1NUM0Mlx1NUZGRFx1NzU2NVx1NUI4M1x1RkYwOGFzRGVwdGggXHU0RTNBIG51bGxcdUZGMDlcdUZGMENcblx0XHRcdC8vIFx1NEY0Nlx1OTUyRVx1NEUwRVx1NTM5Rlx1NTAzQ1x1NEUwRFx1NEUyMlx1RkYwQ1x1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1NjJGQ1x1NTE5OVx1NTQwRVx1NTIxMlx1NTIwNlx1ODFFQVx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdFx0Y2xlYW5FbnRyaWVzW2tleV0gPSBkZXB0aDtcblx0XHRcdGlmICghYXNEZXB0aChkZXB0aCkpIGludmFsaWREZXB0aEtleXMucHVzaChgJHtwYXRofSA6OiAke2tleX1gKTtcblx0XHR9XG5cdFx0ZGF0YVtwYXRoXSA9IGNsZWFuRW50cmllcztcblx0fVxuXHRyZXR1cm4geyBkYXRhLCBlcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5cyB9O1xufVxuXG4vKiogXHU1RThGXHU1MjE3XHU1MzE2XHU0RTNBXHU3QTMzXHU1QjlBXHU2ODNDXHU1RjBGXHVGRjFBXHU5NTJFXHU2MzkyXHU1RThGXHUzMDAxXHU0RTI0XHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHUzMDAxXHU2NzJCXHU1QzNFXHU2MzYyXHU4ODRDXHVGRjBDXHU1MUNGXHU1QzExXHU1NDBDXHU2QjY1XHU1MUIyXHU3QTgxXHU1NjZBXHU5N0YzXHUzMDAyICovXG4vKiogXHU1QjU3XHU3QjI2XHU0RTMyXHU1QjU3XHU1MTc4XHU1RThGXHU2QkQ0XHU4RjgzXHU1NjY4XHVGRjFBXHU1RThGXHU1MjE3XHU1MzE2XHU2MzkyXHU1RThGXHU1M0VBXHU1OTA0XHU3NDA2XHU1QjU3XHU3QjI2XHU0RTMyXHU5NTJFXHVGRjBDXHU1QjU3XHU1MTc4XHU1RThGXHU1MzczXHU5ODg0XHU2NzFGXHU5ODdBXHU1RThGXHUzMDAyICovXG5mdW5jdGlvbiBjb21wYXJlU3RyaW5ncyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG5cdGlmIChhIDwgYikgcmV0dXJuIC0xO1xuXHRpZiAoYSA+IGIpIHJldHVybiAxO1xuXHRyZXR1cm4gMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNlcmlhbGl6ZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBzdHJpbmcge1xuXHRjb25zdCBzb3J0ZWQ6IERlcHRoRGF0YSA9IHt9O1xuXHRmb3IgKGNvbnN0IHBhdGggb2YgT2JqZWN0LmtleXMoZGF0YSkuc29ydChjb21wYXJlU3RyaW5ncykpIHtcblx0XHRjb25zdCBlbnRyaWVzID0gZGF0YVtwYXRoXTtcblx0XHRjb25zdCBzb3J0ZWRFbnRyaWVzID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhlbnRyaWVzKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdFx0c29ydGVkRW50cmllc1trZXldID0gZW50cmllc1trZXldO1xuXHRcdH1cblx0XHRzb3J0ZWRbcGF0aF0gPSBzb3J0ZWRFbnRyaWVzO1xuXHR9XG5cdHJldHVybiBKU09OLnN0cmluZ2lmeShzb3J0ZWQsIG51bGwsIDIpICsgXCJcXG5cIjtcbn1cblxuLyoqXG4gKiBcdTU3MjggYmFzZSBcdTRFMEFcdTUzOUZcdTU3MzBcdTVFOTRcdTc1MjggZWRpdHNcdUZGMUFcbiAqICAtIGRlcHRoIFx1NEUzQSBudWxsIFx1NjVGNlx1NTIyMFx1OTY2NFx1OEJFNVx1OTUyRVx1RkYwQ1x1N0E3QVx1NjU4N1x1NEVGNlx1NzY4NFx1Njc2MVx1NzZFRVx1ODg2OFx1NEUwMFx1NUU3Nlx1NTIyMFx1OTY2NFx1RkYxQlxuICogIC0gZGVwdGggXHU5NzVFXHU3QTdBXHU2NUY2XHU1MTk5XHU1MTY1XHVGRjA4XHU4OTg2XHU3NkQ2XHU2NUU3XHU1MDNDXHVGRjA5XHUzMDAyXG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL1x1NTQwQ1x1NkI2NVx1RkYwOVx1NTE5OVx1NTE2NVx1NzY4NFx1MzAwMVx1NEUwRFx1NTcyOCBlZGl0cyBcdTkxQ0NcdTc2ODRcdTY3NjFcdTc2RUVcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFwcGx5RWRpdHMoXG5cdGJhc2U6IERlcHRoRGF0YSxcblx0ZWRpdHM6IFJlYWRvbmx5QXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+LFxuKTogdm9pZCB7XG5cdGZvciAoY29uc3QgZWRpdCBvZiBlZGl0cykge1xuXHRcdGlmIChlZGl0LmRlcHRoID09PSBudWxsKSB7XG5cdFx0XHRjb25zdCBlbnRyaWVzID0gYmFzZVtlZGl0LnBhdGhdO1xuXHRcdFx0aWYgKCFlbnRyaWVzKSBjb250aW51ZTtcblx0XHRcdGRlbGV0ZSBlbnRyaWVzW2VkaXQua2V5XTtcblx0XHRcdGlmIChPYmplY3Qua2V5cyhlbnRyaWVzKS5sZW5ndGggPT09IDApIGRlbGV0ZSBiYXNlW2VkaXQucGF0aF07XG5cdFx0fSBlbHNlIHtcblx0XHRcdGlmICghYmFzZVtlZGl0LnBhdGhdKSBiYXNlW2VkaXQucGF0aF0gPSB7fTtcblx0XHRcdGJhc2VbZWRpdC5wYXRoXVtlZGl0LmtleV0gPSBlZGl0LmRlcHRoO1xuXHRcdH1cblx0fVxufVxuXG4vKipcbiAqIFx1OERFRlx1NUY4NFx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYwOFx1NjU4N1x1NEVGNlx1NjIxNlx1NjU4N1x1NEVGNlx1NTkzOVx1RkYwOVx1RkYxQVx1OEZENFx1NTZERVx1OTFDRFx1NjYyMFx1NUMwNFx1NTQwRVx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1MzAwMlxuICogIC0gXHU3Q0JFXHU3ODZFXHU1NDdEXHU0RTJEIG9sZFBhdGggXHU3Njg0XHU5NTJFXHU2NTM5XHU0RTNBIG5ld1BhdGhcdUZGMUJcbiAqICAtIG9sZFBhdGggXHU2NjJGXHU2NTg3XHU0RUY2XHU1OTM5XHU2NUY2XHVGRjA4XHU5NTJFXHU0RUU1IGBvbGRQYXRoL2AgXHU1RjAwXHU1OTM0XHVGRjA5XHVGRjBDXHU2NTc0XHU2OEY1XHU1QjUwXHU2ODExXHU1RTczXHU3OUZCXHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjYqKlx1NTQwOFx1NUU3Nlx1ODAwQ1x1NEUwRFx1NjYyRlx1ODk4Nlx1NzZENioqXHVGRjFBXHU0RTBEXHU1MkE4XHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBFXHU3OUZCXHU1MTY1XHU3Njg0XHU2NzYxXHU3NkVFXHU5MEZEXHU0RkREXHU3NTU5XHVGRjBDXG4gKiBcdTU0MENcdTRFMDBcdTY4MDdcdTk4OThcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjZcdTc5RkJcdTUxNjVcdTc2ODRcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdUZGMDlcdTRGMThcdTUxNDhcdTMwMDJcdTRFMjRcdTkwNERcdTYyNkJcdTYzQ0ZcdTRGRERcdThCQzFcdTRFMEVcdThGOTNcdTUxNjVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbWFwUGF0aChkYXRhOiBEZXB0aERhdGEsIG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogRGVwdGhEYXRhIHtcblx0Y29uc3QgcHJlZml4ID0gYCR7b2xkUGF0aH0vYDtcblx0Y29uc3QgaXNNb3ZlZCA9IChwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IHBhdGggPT09IG9sZFBhdGggfHwgcGF0aC5zdGFydHNXaXRoKHByZWZpeCk7XG5cdGlmICghT2JqZWN0LmtleXMoZGF0YSkuc29tZShpc01vdmVkKSkgcmV0dXJuIGRhdGE7XG5cblx0Y29uc3QgbW92ZWRUYXJnZXRzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBwYXRoIG9mIE9iamVjdC5rZXlzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCk7XG5cdFx0ZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCArIHBhdGguc2xpY2Uob2xkUGF0aC5sZW5ndGgpKTtcblx0fVxuXG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdC8vIFx1N0IyQ1x1NEUwMFx1OTA0RFx1RkYxQVx1NjcyQVx1NzlGQlx1NTJBOFx1NzY4NFx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGlmICghbW92ZWRUYXJnZXRzLmhhcyhwYXRoKSkgb3V0W3BhdGhdID0gZW50cmllcztcblx0fVxuXHQvLyBcdTdCMkNcdTRFOENcdTkwNERcdUZGMUFcdTc5RkJcdTUxNjVcdTc2ODRcdTU0MDhcdTVFNzZcdTUyMzBcdTc2RUVcdTY4MDdcdUZGMENcdTU0MENcdTk1MkVcdTg5ODZcdTc2RDZcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdTRGMThcdTUxNDhcdUZGMDlcdUZGMENcdTRGNDZcdTdFRERcdTRFMERcdTRFMjJcdTRFMERcdTUyQThcdTc2ODRcdTk1MkVcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgdGFyZ2V0XSBvZiBtb3ZlZFRhcmdldHMpIHtcblx0XHRpZiAoIW91dFt0YXJnZXRdKSBvdXRbdGFyZ2V0XSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YVtwYXRoXSkpIHtcblx0XHRcdG91dFt0YXJnZXRdW2tleV0gPSBkZXB0aDtcblx0XHR9XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTY2FuTWF0Y2gge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uRGlmZiB7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTVGOTdcdTUyMzBcdUZGMDhcdTY4MDdcdTk4OThcdTVFMjZcdTY4MDdcdTdCN0VcdUZGMDlcdTc2ODRcdTYwM0JcdTY1NzBcdTMwMDIgKi9cblx0c2Nhbm5lZDogbnVtYmVyO1xuXHRzY2FubmVkSW50ZW5zaXZlOiBudW1iZXI7XG5cdHNjYW5uZWRTa2ltOiBudW1iZXI7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdTU3MjhcdTczQjBcdTY3MDkgSlNPTiBcdTRFMkRcdTU3NDdcdTVERjJcdTUzMDVcdTU0MkJcdTRFMTRcdTZERjFcdTVFQTZcdTRFMDBcdTgxRjRcdUZGMDhcdTRFMERcdTYzOTJcdTY1QTUgSlNPTiBcdTY3MDlcdTk4OURcdTU5MTZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0bWF0Y2hlc0V4aXN0aW5nOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU0RjQ2IEpTT04gXHU3RjNBXHU1OTMxXHU2MjE2XHU2REYxXHU1RUE2XHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyICovXG5cdG1pc3NpbmdPck1pc21hdGNoZWQ6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgc2Nhbm5lZDogRGVwdGg7IGV4aXN0aW5nOiBEZXB0aCB8IG51bGwgfT47XG5cdC8qKiBKU09OIFx1OTFDQ1x1NjcwOVx1NEY0Nlx1NjI2Qlx1NjNDRlx1NkNBMVx1ODk4Nlx1NzZENlx1NTIzMFx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NjIxNlx1NjI0Qlx1NTE5OVx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMiAqL1xuXHRleHRyYUluSnNvbjogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBleGlzdGluZzogdW5rbm93biB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHQvLyBKU09OIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NjJGQ1x1OTUyRVx1RkYxQVx1OERFRlx1NUY4NFx1NEUwRVx1NjgwN1x1OTg5OFx1OTBGRFx1NTQyQlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwQ1x1N0E3QVx1NjgzQ1x1NjJGQ1x1NjNBNVx1NEYxQVx1NEVBN1x1NzUxRlx1OERFOFx1OTUyRVx1NkI2N1x1NEU0OVx1MzAwMlxuXHRjb25zdCBwYWlyS2V5ID0gKHBhdGg6IHN0cmluZywga2V5OiBzdHJpbmcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoW3BhdGgsIGtleV0pO1xuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChwYWlyS2V5KG0ucGF0aCwgbS5rZXkpLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKHBhaXJLZXkocGF0aCwga2V5KSkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplSGVhZGluZ0tleSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGludGVyZmFjZSBTY2FubmVkSGVhZGluZyB7XG5cdC8qKiAwLWJhc2VkIFx1ODg0Q1x1NTNGN1x1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdC8qKiBcdTUzQkJcdTYzODkgIyBcdTUzRjdcdTRFMEVcdTk1RURcdTU0MDhcdTVFOEZcdTUyMTdcdTU0MEVcdTc2ODRcdTY4MDdcdTk4OThcdTUzOUZcdTY1ODdcdUZGMDhcdTVERjIgdHJpbVx1RkYwOVx1MzAwMiAqL1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0LyoqIFx1NTQwQ1x1NEUwMFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1NTcyOFx1NjU4N1x1NEVGNlx1NTE4NVx1N0IyQ1x1NTFFMFx1NkIyMVx1NTFGQVx1NzNCMFx1RkYwODEgXHU4RDc3XHVGRjA5XHVGRjBDXHU2MzA5XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU3RjE2XHU1M0Y3XHUzMDAyICovXG5cdG9jY3VycmVuY2U6IG51bWJlcjtcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG5jb25zdCBBVFggPSAvXiB7MCwzfSgjezEsNn0pWyBcXHRdKyguKj8pWyBcXHRdKiQvO1xuY29uc3QgRkVOQ0VfT1BFTiA9IC9eIHswLDN9KGB7Myx9fH57Myx9KS87XG5jb25zdCBGRU5DRV9DTE9TRSA9IC9eIHswLDN9KGArfH4rKVsgXFx0XSokLztcbmNvbnN0IEZNX0RFTElNID0gL14oLS0tfFxcLlxcLlxcLilcXHMqJC87XG5jb25zdCBGTV9PUEVOID0gL14tLS1cXHMqJC87XG5cbi8qKiBcdTUyNjVcdTc5QkIgQVRYIFx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1RkYxQVx1ODg0Q1x1NUMzRVx1N0E3QVx1NzY3RCArIFx1N0VBRiAjIFx1NEUzMlx1RkYwOCMgXHU1MjREXHU1RkM1XHU5ODdCXHU2NzA5XHU3QTdBXHU3NjdEXHVGRjA5XHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gc3RyaXBDbG9zaW5nU2VxdWVuY2UodGV4dDogc3RyaW5nKTogc3RyaW5nIHtcblx0Y29uc3QgbSA9IC9eKC4qPylbIFxcdF0rIytbIFxcdF0qJC8uZXhlYyh0ZXh0KTtcblx0aWYgKCFtKSByZXR1cm4gdGV4dDtcblx0cmV0dXJuIG1bMV0ucmVwbGFjZSgvWyBcXHRdKyQvLCBcIlwiKTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSYXdBdHhIZWFkaW5nIHtcblx0LyoqIFx1OEMwM1x1NzUyOFx1NjVCOVx1N0VEOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NTM5Rlx1NjgzN1x1OTAwRlx1NEYyMFx1RkYwOFx1NUI1N1x1N0IyNlx1NEUzMlx1NjI2Qlx1NjNDRlx1NEUzQSAwLWJhc2VkXHVGRjBDQ00gXHU0RTNBIDEtYmFzZWRcdUZGMDlcdTMwMDIgKi9cblx0bGluZTogbnVtYmVyO1xuXHRsZXZlbDogbnVtYmVyO1xuXHRyYXdUZXh0OiBzdHJpbmc7XG5cdG5vcm1hbGl6ZWQ6IHN0cmluZztcblx0cmF3TGluZTogc3RyaW5nO1xufVxuXG4vKipcbiAqIFx1OTAxMFx1ODg0Q1x1NjI2Qlx1NjNDRiBBVFggXHU2ODA3XHU5ODk4XHU3Njg0XHU1NTJGXHU0RTAwXHU1QjlFXHU3M0IwXHVGRjBDXHU0RjlCXHU1QjU3XHU3QjI2XHU0RTMyXHU1MTg1XHU1QkI5XHU0RTBFIENvZGVNaXJyb3IgVGV4dCBcdTUxNzFcdTc1MjhcdTMwMDJcbiAqIFx1OERGM1x1OEZDN1x1NjU4N1x1NEVGNlx1NUYwMFx1NTkzNFx1NzY4NCBZQU1MIGZyb250bWF0dGVyIFx1NEUwRSBmZW5jZWQgY29kZSBibG9jayBcdTUxODVcdTkwRThcdUZGMUJcbiAqIFNldGV4dCBcdTY4MDdcdTk4OThcdUZGMDg9PT0gLyAtLS0gXHU0RTBCXHU1MjEyXHU3RUJGXHU1RjBGXHVGRjA5XHU0RTBEXHU1OTA0XHU3NDA2XHUyMDE0XHUyMDE0XHU2NTU5XHU2NzUwXHU3QjE0XHU4QkIwXHU3NTI4IEFUWFx1MzAwMlxuICogbGluZU51bWJlck9mXHVGRjFBXHU2MjhBXHU4ODRDXHU1RThGXHU1M0Y3XHVGRjA4MCBcdThENzdcdUZGMDlcdTY2MjBcdTVDMDRcdTRFM0FcdThDMDNcdTc1MjhcdTY1QjlcdTc2ODRcdTg4NENcdTUzRjdcdTRGNTNcdTdDRkJcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5BdHhMaW5lcyhcblx0bGluZUNvdW50OiBudW1iZXIsXG5cdGxpbmVUZXh0OiAoaW5kZXg6IG51bWJlcikgPT4gc3RyaW5nLFxuKTogUmF3QXR4SGVhZGluZ1tdIHtcblx0Y29uc3QgaGVhZGluZ3M6IFJhd0F0eEhlYWRpbmdbXSA9IFtdO1xuXHRsZXQgaW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRsZXQgZnJvbnRtYXR0ZXJEb25lID0gZmFsc2U7XG5cdGxldCBmZW5jZUNoYXIgPSBcIlwiO1xuXHRsZXQgZmVuY2VMZW4gPSAwO1xuXG5cdGZvciAobGV0IGkgPSAwOyBpIDwgbGluZUNvdW50OyBpKyspIHtcblx0XHQvLyBcdTUzQkJcdTYzODlcdTg4NENcdTVDM0UgXFxyXHVGRjFBdmF1bHQvXHU3RjE2XHU4RjkxXHU1NjY4XHU1QzQyXHU5MDFBXHU1RTM4XHU1REYyXHU2MzYyXHU4ODRDXHU4OUM0XHU4MzAzXHU1MzE2XHVGRjBDXHU5NjMyXHU1RkExXHU2MjRCXHU1REU1XHU2Nzg0XHU5MDIwXHU3Njg0IENSTEYgXHU1MTg1XHU1QkI5XHUzMDAyXG5cdFx0Y29uc3QgbGluZSA9IGxpbmVUZXh0KGkpLnJlcGxhY2UoL1xcciskLywgXCJcIik7XG5cdFx0aWYgKCFmcm9udG1hdHRlckRvbmUpIHtcblx0XHRcdGlmIChpID09PSAwICYmIEZNX09QRU4udGVzdChsaW5lKSkge1xuXHRcdFx0XHRpbkZyb250bWF0dGVyID0gdHJ1ZTtcblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRpZiAoaW5Gcm9udG1hdHRlcikge1xuXHRcdFx0XHRpZiAoRk1fREVMSU0udGVzdChsaW5lKSkge1xuXHRcdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSBmYWxzZTtcblx0XHRcdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0ZnJvbnRtYXR0ZXJEb25lID0gdHJ1ZTtcblx0XHR9XG5cdFx0aWYgKGZlbmNlTGVuID4gMCkge1xuXHRcdFx0Ly8gXHU1NkY0XHU2ODBGXHU1MTg1XHVGRjFBXHU1M0VBXHU4QkE0XHU1NDBDXHU1QjU3XHU3QjI2XHUzMDAxXHU5NTdGXHU1RUE2XHU0RTBEXHU3RjI5XHU2QzM0XHU3Njg0XHU5NUVEXHU1NDA4XHU1NkY0XHU2ODBGXHUzMDAyXG5cdFx0XHRjb25zdCBjbG9zZVJ1biA9IEZFTkNFX0NMT1NFLmV4ZWMobGluZSk7XG5cdFx0XHRpZiAoY2xvc2VSdW4gJiYgY2xvc2VSdW5bMV1bMF0gPT09IGZlbmNlQ2hhciAmJiBjbG9zZVJ1blsxXS5sZW5ndGggPj0gZmVuY2VMZW4pIHtcblx0XHRcdFx0ZmVuY2VMZW4gPSAwO1xuXHRcdFx0XHRmZW5jZUNoYXIgPSBcIlwiO1xuXHRcdFx0fVxuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZlbmNlID0gRkVOQ0VfT1BFTi5leGVjKGxpbmUpO1xuXHRcdGlmIChmZW5jZSkge1xuXHRcdFx0ZmVuY2VDaGFyID0gZmVuY2VbMV1bMF07XG5cdFx0XHRmZW5jZUxlbiA9IGZlbmNlWzFdLmxlbmd0aDtcblx0XHRcdGNvbnRpbnVlO1xuXHRcdH1cblx0XHRjb25zdCBtID0gQVRYLmV4ZWMobGluZSk7XG5cdFx0aWYgKCFtKSBjb250aW51ZTtcblx0XHRjb25zdCByYXdUZXh0ID0gc3RyaXBDbG9zaW5nU2VxdWVuY2UobVsyXSkudHJpbSgpO1xuXHRcdGhlYWRpbmdzLnB1c2goe1xuXHRcdFx0bGluZTogaSxcblx0XHRcdGxldmVsOiBtWzFdLmxlbmd0aCxcblx0XHRcdHJhd1RleHQsXG5cdFx0XHRub3JtYWxpemVkOiBub3JtYWxpemVIZWFkaW5nS2V5KHJhd1RleHQpLFxuXHRcdFx0cmF3TGluZTogbGluZSxcblx0XHR9KTtcblx0fVxuXHRyZXR1cm4gaGVhZGluZ3M7XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTc2ODQgQVRYIFx1NjgwN1x1OTg5OFx1RkYwODAtYmFzZWQgXHU4ODRDXHU1M0Y3XHVGRjA5XHVGRjBDXHU1RTc2XHU4QkExXHU3Qjk3IG9jY3VycmVuY2VcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzY2FuTWFya2Rvd25IZWFkaW5ncyhjb250ZW50OiBzdHJpbmcpOiBTY2FubmVkSGVhZGluZ1tdIHtcblx0Y29uc3QgbGluZXMgPSBjb250ZW50LnNwbGl0KFwiXFxuXCIpO1xuXHRjb25zdCByYXcgPSBzY2FuQXR4TGluZXMobGluZXMubGVuZ3RoLCAoaSkgPT4gbGluZXNbaV0pO1xuXHRyZXR1cm4gYXNzaWduT2NjdXJyZW5jZXMocmF3Lm1hcCgoaCkgPT4gKHsgLi4uaCwga2V5OiBoLm5vcm1hbGl6ZWQgfSkpKS5tYXAoXG5cdFx0KHsga2V5OiBfa2V5LCAuLi5yZXN0IH0pID0+IHJlc3QsXG5cdCk7XG59XG5cbi8qKiBcdTYzMDkga2V5IFx1NUI1N1x1NkJCNVx1NTcyOFx1NjU4N1x1NEVGNlx1OTg3QVx1NUU4Rlx1NEUwQlx1N0YxNlx1NTNGNyBvY2N1cnJlbmNlXHVGRjA4MSBcdThENzdcdUZGMDlcdTMwMDJcdThGOTNcdTUxNjVcdTk4N0JcdTVERjJcdTYzMDlcdTg4NENcdTUzRjdcdTUzNDdcdTVFOEZcdTMwMDIgKi9cbmZ1bmN0aW9uIGFzc2lnbk9jY3VycmVuY2VzPFQgZXh0ZW5kcyB7IGtleTogc3RyaW5nIH0+KFxuXHRpdGVtczogVFtdLFxuKTogKFQgJiB7IG9jY3VycmVuY2U6IG51bWJlciB9KVtdIHtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0cmV0dXJuIGl0ZW1zLm1hcCgoaXRlbSkgPT4ge1xuXHRcdGNvbnN0IG4gPSAoY291bnRzLmdldChpdGVtLmtleSkgPz8gMCkgKyAxO1xuXHRcdGNvdW50cy5zZXQoaXRlbS5rZXksIG4pO1xuXHRcdHJldHVybiB7IC4uLml0ZW0sIG9jY3VycmVuY2U6IG4gfTtcblx0fSk7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uVGFnSGl0IHtcblx0cGF0aDogc3RyaW5nO1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdGRlcHRoOiBEZXB0aDtcblx0LyoqIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRVx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1RkYwOHRyaW0gXHU1NDBFXHUzMDAxXHU4OUM0XHU4MzAzXHU1MzE2XHU1MjREXHVGRjA5XHUzMDAyICovXG5cdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRjbGVhbk5vcm1hbGl6ZWQ6IHN0cmluZztcblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHQvKiogXHU1QjU4XHU1MEE4XHU5NTJFXHVGRjA4XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHU1RTI2ICNOIFx1NTQwRVx1N0YwMFx1RkYwOVx1MzAwMiAqL1xuXHRrZXk6IHN0cmluZztcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NjVGNlx1NzY4NFx1NTM5Rlx1NjU4N1x1NjU3NFx1ODg0Q1x1RkYwOFx1NTQyQlx1NjgwN1x1N0I3RVx1RkYwOVx1RkYwQ1x1NzUyOFx1NEU4RVx1NjUzOVx1NTE5OVx1NTI0RFx1NEUwMFx1ODFGNFx1NjAyN1x1NjgyMVx1OUE4Q1x1MzAwMiAqL1xuXHRyYXdMaW5lOiBzdHJpbmc7XG5cdC8qKiBcdTUyMjBcdTk2NjRcdTg4NENcdTVDM0VcdTY4MDdcdTdCN0VcdTU0MEVcdTc2ODRcdTY1NzRcdTg4NENcdTUxODVcdTVCQjlcdTMwMDIgKi9cblx0bGluZVdpdGhvdXRUYWc6IHN0cmluZztcbn1cblxuY29uc3QgVFJBSUxJTkdfVEFHID0gL14oIHswLDN9I3sxLDZ9WyBcXHRdKy4rPylbIFxcdF0rIyhcdTdDQkVcdThCRkJ8XHU3NTY1XHU4QkZCKVsgXFx0XSokLztcblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTRFMDBcdTdCQzdcdTdCMTRcdThCQjBcdTRFMkRcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHUzMDAyXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1NEUwRVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NkUzMlx1NjdEM1x1OEJBMVx1NjU3MFx1NEUwMFx1ODFGNFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudDogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBNaWdyYXRpb25UYWdIaXRbXSB7XG5cdGNvbnN0IGhlYWRpbmdzID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGludGVyZmFjZSBSb3cge1xuXHRcdGhlYWRpbmc6IFNjYW5uZWRIZWFkaW5nO1xuXHRcdHRhZ01hdGNoOiBSZWdFeHBFeGVjQXJyYXkgfCBudWxsO1xuXHRcdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRcdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHR9XG5cdGNvbnN0IHJvd3M6IFJvd1tdID0gaGVhZGluZ3MubWFwKChoZWFkaW5nKSA9PiB7XG5cdFx0Y29uc3QgdGFnTWF0Y2ggPSBUUkFJTElOR19UQUcuZXhlYyhoZWFkaW5nLnJhd0xpbmUpO1xuXHRcdGNvbnN0IGNsZWFuVGV4dCA9IHRhZ01hdGNoXG5cdFx0XHRcdFx0PyBzdHJpcENsb3NpbmdTZXF1ZW5jZShcblx0XHRcdFx0XHRcdFx0dGFnTWF0Y2hbMV0ucmVwbGFjZSgvXiB7MCwzfSN7MSw2fVsgXFx0XSsvLCBcIlwiKSxcblx0XHRcdFx0XHRcdCkudHJpbSgpXG5cdFx0XHRcdFx0OiBoZWFkaW5nLnJhd1RleHQ7XG5cdFx0cmV0dXJuIHtcblx0XHRcdGhlYWRpbmcsXG5cdFx0XHR0YWdNYXRjaCxcblx0XHRcdGNsZWFuVGV4dCxcblx0XHRcdGNsZWFuTm9ybWFsaXplZDogbm9ybWFsaXplSGVhZGluZ0tleShjbGVhblRleHQpLFxuXHRcdH07XG5cdH0pO1xuXHRjb25zdCBjb3VudGVkID0gYXNzaWduT2NjdXJyZW5jZXMoXG5cdFx0cm93cy5tYXAoKHJvdykgPT4gKHsgLi4ucm93LCBrZXk6IHJvdy5jbGVhbk5vcm1hbGl6ZWQgfSkpLFxuXHQpO1xuXHRjb25zdCBoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IHJvdyBvZiBjb3VudGVkKSB7XG5cdFx0aWYgKCFyb3cudGFnTWF0Y2gpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGRlcHRoOiBEZXB0aCA9IHJvdy50YWdNYXRjaFsyXSA9PT0gXCJcdTdDQkVcdThCRkJcIiA/IFwiaW50ZW5zaXZlXCIgOiBcInNraW1cIjtcblx0XHRoaXRzLnB1c2goe1xuXHRcdFx0cGF0aCxcblx0XHRcdGxpbmU6IHJvdy5oZWFkaW5nLmxpbmUsXG5cdFx0XHRsZXZlbDogcm93LmhlYWRpbmcubGV2ZWwsXG5cdFx0XHRkZXB0aCxcblx0XHRcdGNsZWFuVGV4dDogcm93LmNsZWFuVGV4dCxcblx0XHRcdGNsZWFuTm9ybWFsaXplZDogcm93LmNsZWFuTm9ybWFsaXplZCxcblx0XHRcdG9jY3VycmVuY2U6IHJvdy5vY2N1cnJlbmNlLFxuXHRcdFx0a2V5OiBlbnRyeUtleUZvcihyb3cuY2xlYW5Ob3JtYWxpemVkLCByb3cub2NjdXJyZW5jZSksXG5cdFx0XHRyYXdMaW5lOiByb3cuaGVhZGluZy5yYXdMaW5lLFxuXHRcdFx0bGluZVdpdGhvdXRUYWc6IHJvdy5oZWFkaW5nLnJhd0xpbmUucmVwbGFjZSgvWyBcXHRdKyMoPzpcdTdDQkVcdThCRkJ8XHU3NTY1XHU4QkZCKVsgXFx0XSokLywgXCJcIiksXG5cdFx0fSk7XG5cdH1cblx0cmV0dXJuIGhpdHM7XG59XG4iLCAiLyoqXG4gKiBcdTY1NzBcdTYzNkVcdTVDNDJcdUZGMUFyZWFkaW5nLWRlcHRoLmpzb24gXHU3Njg0XHU4QkZCXHU1M0Q2XHUzMDAxXHU3MEVEXHU2NkY0XHU2NUIwXHU0RTBFXHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdTMwMDJcbiAqIFx1NTM1NVx1NEUwMFx1Njc0M1x1NUEwMVx1NjYyRiB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTVcdTc2ODQgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFCXHU2NzJDXHU2QTIxXHU1NzU3XHU1MTg1XHU1QjU4XHU0RTJEXHU3Njg0XG4gKiBkYXRhIFx1NTNFQVx1NjYyRlx1NUI4M1x1NzY4NFx1ODlFM1x1Njc5MFx1NUZFQlx1NzE2N1x1RkYwQ1x1NjI0MFx1NjcwOVx1NTE5OVx1NTE2NVx1OTBGRFx1NTE0OFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NTE4RFx1NTQwOFx1NUU3Nlx1RkYwQ1x1OTA3Rlx1NTE0RFx1ODk4Nlx1NzZENlxuICogXHU1OTE2XHU5MEU4XHVGRjA4TXVzZS9PYnNpZGlhbiBTeW5jXHVGRjA5XHU1MjFBXHU1MTk5XHU1MTY1XHU3Njg0XHU1MjEyXHU1MjA2XHUzMDAyXG4gKlxuICogXHU1RTc2XHU1M0QxXHU2QTIxXHU1NzhCXHVGRjFBXHU2MjQwXHU2NzA5IElPXHVGRjA4XHU0RThCXHU0RUY2XHU4OUU2XHU1M0QxXHU3Njg0IHJlbG9hZCBcdTRFMEVcdTYzRDJcdTRFRjZcdTUxOTlcdTUxNjVcdUZGMDlcdTkwRkRcdTdFQ0ZcdThGQzdcdTU0MENcdTRFMDBcdTY3NjFcbiAqIFx1NEUzMlx1ODg0Q1x1OTYxRlx1NTIxN1x1RkYxQlx1NUZFQlx1NzE2N1x1NjNEMFx1NEVBNFx1NUUyNlx1NTM1NVx1OEMwM1x1NEZFRVx1OEJBMlx1NTNGN1x1RkYwQ1x1NjY1QVx1NTIzMFx1NzY4NFx1NjVFN1x1OEJGQlx1NTNENlx1NEUwRFx1ODBGRFx1ODk4Nlx1NzZENlx1NjVCMFx1NUZFQlx1NzE2N1x1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCwgSGVhZGluZ0NhY2hlLCBURmlsZSB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aCwgRGVwdGhEYXRhIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHtcblx0YXBwbHlFZGl0cyxcblx0YXNEZXB0aCxcblx0Y2xvbmVEZXB0aERhdGEsXG5cdGVtcHR5UmVjb3JkLFxuXHRlbnRyeUtleUZvcixcblx0bm9ybWFsaXplSGVhZGluZ0tleSxcblx0cGFyc2VEZXB0aEZpbGUsXG5cdHJlbWFwUGF0aCxcblx0cmVzb2x2ZUVudHJ5S2V5LFxuXHRzZXJpYWxpemVEZXB0aERhdGEsXG59IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGNvbnN0IERBVEFfRklMRSA9IFwicmVhZGluZy1kZXB0aC5qc29uXCI7XG5cbmludGVyZmFjZSBBZGFwdGVyV2l0aElPIHtcblx0ZXhpc3RzKHBhdGg6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbj47XG5cdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHR3cml0ZShwYXRoOiBzdHJpbmcsIGRhdGE6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG59XG5cbi8qKiBcdTRFMDBcdTRFMkFcdTY1ODdcdTRFRjZcdTUxODVcdTMwMENcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkMgXHUyMTkyIChcdTUxRkFcdTczQjBcdTZCMjFcdTY1NzAgXHUyMTkyIFx1NkRGMVx1NUVBNilcdTMwMERcdTc2ODRcdTY3RTVcdTYyN0VcdTdEMjJcdTVGMTVcdTMwMDIgKi9cbmV4cG9ydCB0eXBlIEZpbGVMb29rdXAgPSBNYXA8c3RyaW5nLCBNYXA8bnVtYmVyLCBEZXB0aD4+O1xuXG5mdW5jdGlvbiBidWlsZExvb2t1cChcblx0ZW50cmllczogUmVjb3JkPHN0cmluZywgdW5rbm93bj4sXG5cdG5vcm1zOiBSZWFkb25seVNldDxzdHJpbmc+LFxuKTogRmlsZUxvb2t1cCB7XG5cdGNvbnN0IGxvb2t1cDogRmlsZUxvb2t1cCA9IG5ldyBNYXAoKTtcblx0Zm9yIChjb25zdCBba2V5LCByYXdEZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHQvLyBcdTk3NUVcdTZDRDVcdTZERjFcdTVFQTZcdTUwM0NcdUZGMDhcdTU5MTZcdTkwRThcdTYyNEJcdTUxOTlcdTdCMTRcdThCRUZcdUZGMDlcdTRGRERcdTc1NTlcdTU3MjhcdTY1NzBcdTYzNkVcdTRFMkRcdTRGNDZcdTRFMERcdTUzQzJcdTRFMEVcdTZFMzJcdTY3RDNcdTMwMDJcblx0XHRjb25zdCBkZXB0aCA9IGFzRGVwdGgocmF3RGVwdGgpO1xuXHRcdGlmICghZGVwdGgpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdGlmICghbG9va3VwLmhhcyh0ZXh0KSkgbG9va3VwLnNldCh0ZXh0LCBuZXcgTWFwKCkpO1xuXHRcdGxvb2t1cC5nZXQodGV4dCk/LnNldChvY2N1cnJlbmNlLCBkZXB0aCk7XG5cdH1cblx0cmV0dXJuIGxvb2t1cDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBJbnZhbGlkRW50cnkge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogdW5rbm93bjtcblx0cmVhc29uOiBcIm1pc3NpbmctZmlsZVwiIHwgXCJtaXNzaW5nLWhlYWRpbmdcIjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNdXRhdGVSZXN1bHQge1xuXHRvazogYm9vbGVhbjtcblx0Y2hhbmdlZDogYm9vbGVhbjtcblx0ZXJyb3I/OiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU2RTA1XHU1MzU1XHU3Njg0XHU4QkZCXHU1M0Q2L1x1NTE5OVx1NTE2NS9cdTY3RTVcdThCRTJcdTRFMkRcdTVGQzNcdTMwMDJcdTc1MUZcdTU0N0RcdTU0NjhcdTY3MUZcdUZGMUFcbiAqICByZWxvYWQoKSBcdTRFQ0VcdTc4QzFcdTc2RDhcdTkxQ0RcdTVFRkFcdTUxODVcdTVCNThcdTVGRUJcdTcxNjcgXHUyMTkyIG5vdGlmeSgpIFx1OTAxQVx1NzdFNVx1NkUzMlx1NjdEM1x1NUM0Mlx1NTIzN1x1NjVCMFx1MzAwMlxuICogIG11dGF0ZSgpL3JlbmFtZVBhdGgoKSBcdTRFMzJcdTg4NENcdTYyNjdcdTg4NENcdUZGMENcdTZCQ0ZcdTZCMjFcdTkwRkRcdTUxNDhcdTkxQ0RcdThCRkJcdTc4QzFcdTc2RDhcdTUxOERcdTU0MDhcdTVFNzZcdTUxOTlcdTUxNjVcdTMwMDJcbiAqL1xuZXhwb3J0IGNsYXNzIERlcHRoU3RvcmUge1xuXHQvKiogXHU2NzAwXHU4RkQxXHU0RTAwXHU2QjIxXHU2MjEwXHU1MjlGXHU4OUUzXHU2NzkwXHU3Njg0XHU2NTcwXHU2MzZFXHVGRjA4SlNPTiBcdTYzNUZcdTU3NEZcdTY1RjZcdTRFM0Ege30gXHU0RTE0IGxvYWRFcnJvciBcdTk3NUVcdTdBN0FcdUZGMDlcdTMwMDIgKi9cblx0ZGF0YTogRGVwdGhEYXRhID0ge307XG5cdC8qKiBcdTc4QzFcdTc2RDhcdTY1ODdcdTRFRjYgSlNPTiBcdTYzNUZcdTU3NEZcdTY1RjZcdTc2ODRcdTk1MTlcdThCRUZcdTRGRTFcdTYwNkZcdUZGMUJudWxsIFx1ODg2OFx1NzkzQVx1NjcwMFx1OEZEMVx1NEUwMFx1NkIyMVx1OEJGQlx1NTNENlx1NkI2M1x1NUUzOFx1NjIxNlx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFx1MzAwMiAqL1xuXHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHQvKiogXHU2REYxXHU1RUE2XHU1MDNDXHU5NzVFXHU2Q0Q1XHU3Njg0XHU2NzYxXHU3NkVFXHVGRjA4cGF0aCA6OiBrZXlcdUZGMDlcdUZGMENcdThCQkVcdTdGNkVcdTk4NzVcdTYzRDBcdTc5M0FcdTc1MjhcdTYyMzdcdTRGRUVcdTU5MERcdTMwMDIgKi9cblx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW10gPSBbXTtcblx0LyoqIFx1NjU4N1x1NEVGNlx1NUY1M1x1NTI0RFx1NjYyRlx1NTQyNlx1NUI1OFx1NTcyOFx1MzAwMiAqL1xuXHRleGlzdHNPbkRpc2sgPSBmYWxzZTtcblx0LyoqIFx1NkJDRlx1NkIyMVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1NTNEOFx1NTMxNlx1RkYwOFx1NTQyQlx1NTFGQVx1OTUxOVx1RkYwOVx1OTBGRCArMVx1RkYwQ1x1NEY5Qlx1NkUzMlx1NjdEM1x1NUM0Mlx1NkJENFx1NUJGOVx1ODEwRlx1NjgwN1x1OEJCMFx1MzAwMiAqL1xuXHR2ZXJzaW9uID0gMDtcblxuXHRwcml2YXRlIHJlYWRvbmx5IGxpc3RlbmVycyA9IG5ldyBTZXQ8KCkgPT4gdm9pZD4oKTtcblx0LyoqIElPIFx1NEUzMlx1ODg0Q1x1NTMxNlx1OTYxRlx1NTIxN1x1RkYxQXJlbG9hZCBcdTRFMEVcdTUxOTlcdTRFOEJcdTUyQTFcdTUxNzFcdTc1MjhcdUZGMENcdTRFRkJcdTRGNTVcdTY1RjZcdTUyM0JcdTY3MDBcdTU5MUFcdTRFMDBcdTRFMkFcdTU3MjhcdTkwMTQgSU9cdTMwMDIgKi9cblx0cHJpdmF0ZSBpb0NoYWluOiBQcm9taXNlPHVua25vd24+ID0gUHJvbWlzZS5yZXNvbHZlKCk7XG5cdC8qKiBcdTUzNTVcdThDMDNcdTRGRUVcdThCQTJcdTUzRjdcdUZGMUFcdTVGRUJcdTcxNjdcdTYzRDBcdTRFQTRcdTUzRUFcdTgwRkRcdTUyNERcdThGREJcdUZGMENcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTcgSU8gXHU3RUQzXHU2NzlDXHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU3MkI2XHU2MDAxXHUzMDAyICovXG5cdHByaXZhdGUgcmV2aXNpb24gPSAwO1xuXHRwcml2YXRlIGNvbW1pdHRlZFJldmlzaW9uID0gMDtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2ODA3XHU5ODk4XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4bWV0YWRhdGFDYWNoZSBcdTlBNzFcdTUyQThcdUZGMENcdTYzMDlcdTk3MDBcdTU5MzFcdTY1NDhcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWFkb25seSBub3JtQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgU2V0PHN0cmluZz4+KCk7XG5cdC8qKiBcdThERUZcdTVGODQgXHUyMTkyIFx1OEJFNVx1NjU4N1x1NEVGNlx1Njc2MVx1NzZFRVx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1RkYwOFx1OTY4RiBkYXRhIFx1NUZFQlx1NzE2N1x1OTFDRFx1NUVGQVx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIGxvb2t1cENhY2hlID0gbmV3IE1hcDxzdHJpbmcsIEZpbGVMb29rdXA+KCk7XG5cdHByaXZhdGUgbG9va3VwQ2FjaGVWZXJzaW9uID0gLTE7XG5cblx0Y29uc3RydWN0b3IocHJpdmF0ZSByZWFkb25seSBhcHA6IEFwcCkge31cblxuXHRwcml2YXRlIGFkYXB0ZXIoKTogQWRhcHRlcldpdGhJTyB7XG5cdFx0Ly8gU0FGRVRZOiBvYnNpZGlhbiBcdTdDN0JcdTU3OEJcdTU4RjBcdTY2MEVcdTkxQ0MgRmlsZVN5c3RlbUFkYXB0ZXIgXHU1M0VBXHU2NkI0XHU5NzMyXHU5MEU4XHU1MjA2XHU2NUI5XHU2Q0Q1XHVGRjBDXG5cdFx0Ly8gXHU0RjQ2IGV4aXN0cy9yZWFkL3dyaXRlIFx1NjYyRlx1NUI5OFx1NjVCOVx1NjU4N1x1Njg2M1x1NTMxNlx1NzY4NFx1NTE2Q1x1NUYwMCBBUElcdUZGMENcdThGRDBcdTg4NENcdTY1RjZcdTVGQzVcdTcxMzZcdTVCNThcdTU3MjhcdUZGMUJcblx0XHQvLyBcdThGRDlcdTkxQ0NcdTUzRUFcdTY2MkZcdTYyOEFcdTU4RjBcdTY2MEVcdTY1MzZcdTdBODRcdTUyMzBcdTY3MkNcdTYzRDJcdTRFRjZcdTVCOUVcdTk2NDVcdTRGN0ZcdTc1MjhcdTc2ODRcdTRFMDlcdTRFMkFcdTY1QjlcdTZDRDVcdTMwMDJcblx0XHRyZXR1cm4gdGhpcy5hcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIEFkYXB0ZXJXaXRoSU87XG5cdH1cblxuXHRvbkNoYW5nZShsaXN0ZW5lcjogKCkgPT4gdm9pZCk6ICgpID0+IHZvaWQge1xuXHRcdHRoaXMubGlzdGVuZXJzLmFkZChsaXN0ZW5lcik7XG5cdFx0cmV0dXJuICgpID0+IHRoaXMubGlzdGVuZXJzLmRlbGV0ZShsaXN0ZW5lcik7XG5cdH1cblxuXHRwcml2YXRlIG5vdGlmeSgpOiB2b2lkIHtcblx0XHRmb3IgKGNvbnN0IGxpc3RlbmVyIG9mIHRoaXMubGlzdGVuZXJzKSBsaXN0ZW5lcigpO1xuXHR9XG5cblx0cHJpdmF0ZSBlbnF1ZXVlSU88VD4odGFzazogKCkgPT4gUHJvbWlzZTxUPik6IFByb21pc2U8VD4ge1xuXHRcdGNvbnN0IHJ1biA9IHRoaXMuaW9DaGFpbi50aGVuKHRhc2ssIHRhc2spO1xuXHRcdHRoaXMuaW9DaGFpbiA9IHJ1bi5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuXHRcdHJldHVybiBydW47XG5cdH1cblxuXHQvKipcblx0ICogXHU1MzU1XHU4QzAzXHU2M0QwXHU0RUE0XHU1RkVCXHU3MTY3XHVGRjFBcmV2IFx1NjYyRiBJTyBcdTU0MkZcdTUyQThcdTY1RjZcdTc2ODRcdTRGRUVcdThCQTJcdTUzRjdcdUZGMENcdTgyRTVcdTY3MUZcdTk1RjRcdTVERjJcdTY3MDlcdTY2RjRcdTY1QjBcdTc2ODRcdTYzRDBcdTRFQTRcdUZGMENcblx0ICogXHU2NzJDXHU2QjIxXHU4QkZCXHU1M0Q2XHU3RUQzXHU2NzlDXHU3NkY0XHU2M0E1XHU0RjVDXHU1RTlGXHUyMDE0XHUyMDE0XHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3XHU2NTcwXHU2MzZFXHU2QzM4XHU4RkRDXHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU1RkVCXHU3MTY3XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGNvbW1pdFNuYXBzaG90KFxuXHRcdHJldjogbnVtYmVyLFxuXHRcdHNuYXBzaG90OiB7XG5cdFx0XHRkYXRhOiBEZXB0aERhdGE7XG5cdFx0XHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcblx0XHRcdGV4aXN0c09uRGlzazogYm9vbGVhbjtcblx0XHR9LFxuXHQpOiBib29sZWFuIHtcblx0XHRpZiAocmV2IDwgdGhpcy5jb21taXR0ZWRSZXZpc2lvbikgcmV0dXJuIGZhbHNlO1xuXHRcdGNvbnN0IGNoYW5nZWQgPVxuXHRcdFx0c2VyaWFsaXplRGVwdGhEYXRhKHNuYXBzaG90LmRhdGEpICE9PSBzZXJpYWxpemVEZXB0aERhdGEodGhpcy5kYXRhKSB8fFxuXHRcdFx0c25hcHNob3QubG9hZEVycm9yICE9PSB0aGlzLmxvYWRFcnJvciB8fFxuXHRcdFx0c25hcHNob3QuZXhpc3RzT25EaXNrICE9PSB0aGlzLmV4aXN0c09uRGlzayB8fFxuXHRcdFx0c25hcHNob3QuaW52YWxpZERlcHRoS2V5cy5qb2luKFwiXFxuXCIpICE9PSB0aGlzLmludmFsaWREZXB0aEtleXMuam9pbihcIlxcblwiKTtcblx0XHR0aGlzLmNvbW1pdHRlZFJldmlzaW9uID0gcmV2O1xuXHRcdGlmICghY2hhbmdlZCkgcmV0dXJuIGZhbHNlO1xuXHRcdHRoaXMuZGF0YSA9IHNuYXBzaG90LmRhdGE7XG5cdFx0dGhpcy5sb2FkRXJyb3IgPSBzbmFwc2hvdC5sb2FkRXJyb3I7XG5cdFx0dGhpcy5pbnZhbGlkRGVwdGhLZXlzID0gc25hcHNob3QuaW52YWxpZERlcHRoS2V5cztcblx0XHR0aGlzLmV4aXN0c09uRGlzayA9IHNuYXBzaG90LmV4aXN0c09uRGlzaztcblx0XHR0aGlzLnZlcnNpb24rKztcblx0XHR0aGlzLnJlYnVpbGRMb29rdXBDYWNoZSgpO1xuXHRcdHRoaXMubm90aWZ5KCk7XG5cdFx0cmV0dXJuIHRydWU7XG5cdH1cblxuXHQvKiogXHU4QkZCXHU1M0Q2XHU3OEMxXHU3NkQ4XHU1RjUzXHU1MjREXHU1MTg1XHU1QkI5XHVGRjA4XHU0RTBEXHU1QjU4XHU1NzI4XHU4RkQ0XHU1NkRFIG51bGxcdUZGMDlcdUZGMUJJTyBcdTk1MTlcdThCRUZcdTU0MTFcdTRFMEFcdTYyOUJcdTMwMDIgKi9cblx0cHJpdmF0ZSBhc3luYyByZWFkUmF3KCk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuXHRcdGNvbnN0IGFkYXB0ZXIgPSB0aGlzLmFkYXB0ZXIoKTtcblx0XHRpZiAoIShhd2FpdCBhZGFwdGVyLmV4aXN0cyhEQVRBX0ZJTEUpKSkgcmV0dXJuIG51bGw7XG5cdFx0cmV0dXJuIGFkYXB0ZXIucmVhZChEQVRBX0ZJTEUpO1xuXHR9XG5cblx0cHJpdmF0ZSBzbmFwc2hvdEZyb21SYXcocmF3OiBzdHJpbmcgfCBudWxsKToge1xuXHRcdGRhdGE6IERlcHRoRGF0YTtcblx0XHRsb2FkRXJyb3I6IHN0cmluZyB8IG51bGw7XG5cdFx0aW52YWxpZERlcHRoS2V5czogc3RyaW5nW107XG5cdFx0ZXhpc3RzT25EaXNrOiBib29sZWFuO1xuXHR9IHtcblx0XHRpZiAocmF3ID09PSBudWxsKSB7XG5cdFx0XHRyZXR1cm4geyBkYXRhOiB7fSwgbG9hZEVycm9yOiBudWxsLCBpbnZhbGlkRGVwdGhLZXlzOiBbXSwgZXhpc3RzT25EaXNrOiBmYWxzZSB9O1xuXHRcdH1cblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdHJldHVybiB7XG5cdFx0XHRkYXRhOiBwYXJzZWQuZGF0YSxcblx0XHRcdGxvYWRFcnJvcjogcGFyc2VkLmVycm9yLFxuXHRcdFx0aW52YWxpZERlcHRoS2V5czogcGFyc2VkLmludmFsaWREZXB0aEtleXMsXG5cdFx0XHRleGlzdHNPbkRpc2s6IHRydWUsXG5cdFx0fTtcblx0fVxuXG5cdC8qKiBcdTRFQ0VcdTc4QzFcdTc2RDhcdTkxQ0RcdThCRkJcdTVFNzZcdTY2RjRcdTY1QjBcdTUxODVcdTVCNThcdTVGRUJcdTcxNjdcdUZGMUJcdTRFMEVcdTUxOTlcdTRFOEJcdTUyQTFcdTUxNzFcdTc1MjhcdTRFMzJcdTg4NENcdTk2MUZcdTUyMTdcdTMwMDIgKi9cblx0cmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHJldHVybiB0aGlzLmVucXVldWVJTyhhc3luYyAoKSA9PiB7XG5cdFx0XHRjb25zdCByZXYgPSArK3RoaXMucmV2aXNpb247XG5cdFx0XHRsZXQgcmF3OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHRcdGxldCBpb0Vycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0XHRcdHRyeSB7XG5cdFx0XHRcdHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0fSBjYXRjaCAoZSkge1xuXHRcdFx0XHRpb0Vycm9yID0gYFx1OEJGQlx1NTNENlx1NTkzMVx1OEQyNVx1RkYxQSR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9YDtcblx0XHRcdH1cblx0XHRcdGlmIChpb0Vycm9yKSB7XG5cdFx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB7XG5cdFx0XHRcdFx0ZGF0YToge30sXG5cdFx0XHRcdFx0bG9hZEVycm9yOiBpb0Vycm9yLFxuXHRcdFx0XHRcdGludmFsaWREZXB0aEtleXM6IFtdLFxuXHRcdFx0XHRcdGV4aXN0c09uRGlzazogZmFsc2UsXG5cdFx0XHRcdH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcocmF3KSk7XG5cdFx0fSk7XG5cdH1cblxuXHRwcml2YXRlIHJlYnVpbGRMb29rdXBDYWNoZSgpOiB2b2lkIHtcblx0XHR0aGlzLmxvb2t1cENhY2hlID0gbmV3IE1hcCgpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uID0gdGhpcy52ZXJzaW9uO1xuXHR9XG5cblx0LyoqIFx1NjU4N1x1NEVGNlx1NTE4NVx1NjgwN1x1OTg5OFx1NzY4NFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1OTZDNlx1NTQwOFx1RkYwOFx1ODg0Q1x1NTE4NSBNYXJrZG93biBcdTVERjJcdTUyNjVcdTc5QkJcdUZGMDlcdUZGMUJmaWxlIFx1NEUwRFx1NUI1OFx1NTcyOFx1NjIxNlx1NjVFMFx1NkNENVx1OEJGQlx1NTNENlx1NjVGNlx1NEUzQVx1N0E3QVx1OTZDNlx1NTQwOFx1MzAwMiAqL1xuXHRub3Jtc0ZvclBhdGgocGF0aDogc3RyaW5nKTogUmVhZG9ubHlTZXQ8c3RyaW5nPiB7XG5cdFx0Y29uc3QgY2FjaGVkID0gdGhpcy5ub3JtQ2FjaGUuZ2V0KHBhdGgpO1xuXHRcdGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG5cdFx0Y29uc3Qgbm9ybXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcblx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRcdGlmIChmaWxlKSB7XG5cdFx0XHRjb25zdCBjYWNoZSA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUgYXMgVEZpbGUpO1xuXHRcdFx0Zm9yIChjb25zdCBoIG9mIGNhY2hlPy5oZWFkaW5ncyA/PyBbXSkge1xuXHRcdFx0XHRub3Jtcy5hZGQobm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpKTtcblx0XHRcdH1cblx0XHR9XG5cdFx0dGhpcy5ub3JtQ2FjaGUuc2V0KHBhdGgsIG5vcm1zKTtcblx0XHRyZXR1cm4gbm9ybXM7XG5cdH1cblxuXHQvKiogXHU3QjE0XHU4QkIwXHU1MTg1XHU1QkI5L1x1N0YxM1x1NUI1OFx1NTNEOFx1NTMxNlx1NTQwRVx1OEMwM1x1NzUyOFx1RkYwQ1x1NEY3Rlx1OEJFNVx1NjU4N1x1NEVGNlx1NzY4NFx1NjgwN1x1OTg5OFx1OTZDNlx1NTQwOFx1NTkzMVx1NjU0OFx1MzAwMiAqL1xuXHRpbnZhbGlkYXRlTm9ybXMocGF0aDogc3RyaW5nKTogdm9pZCB7XG5cdFx0dGhpcy5ub3JtQ2FjaGUuZGVsZXRlKHBhdGgpO1xuXHRcdHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uID0gLTE7XG5cdH1cblxuXHRwcml2YXRlIGxvb2t1cEZvclBhdGgocGF0aDogc3RyaW5nKTogRmlsZUxvb2t1cCB8IG51bGwge1xuXHRcdGlmICh0aGlzLmxvb2t1cENhY2hlVmVyc2lvbiAhPT0gdGhpcy52ZXJzaW9uKSB0aGlzLnJlYnVpbGRMb29rdXBDYWNoZSgpO1xuXHRcdGxldCBsb29rdXAgPSB0aGlzLmxvb2t1cENhY2hlLmdldChwYXRoKTtcblx0XHRpZiAobG9va3VwKSByZXR1cm4gbG9va3VwO1xuXHRcdGNvbnN0IGVudHJpZXMgPSB0aGlzLmRhdGFbcGF0aF07XG5cdFx0aWYgKCFlbnRyaWVzKSByZXR1cm4gbnVsbDtcblx0XHRsb29rdXAgPSBidWlsZExvb2t1cChlbnRyaWVzLCB0aGlzLm5vcm1zRm9yUGF0aChwYXRoKSk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZS5zZXQocGF0aCwgbG9va3VwKTtcblx0XHRyZXR1cm4gbG9va3VwO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1NkUzMlx1NjdEM1x1NUM0Mlx1NjdFNVx1OEJFMlx1RkYxQVx1NjdEMFx1NjU4N1x1NEVGNlx1NEUyRFx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQyB0ZXh0IFx1NzY4NFx1N0IyQyBvY2N1cnJlbmNlIFx1NkIyMVx1NTFGQVx1NzNCMFx1NzY4NFx1NkRGMVx1NUVBNlx1MzAwMlxuXHQgKiBcdTRFMjVcdTY4M0NcdTYzMDkgb2NjdXJyZW5jZSBcdTUzMzlcdTkxNERcdTIwMTRcdTIwMTR2MiBcdTU5NTFcdTdFQTZcdTY2MkZcdTMwMENcdTY1RTBcdTU0MEVcdTdGMDBcdTk1MkVcdTUzRUFcdTYzMDdcdTdCMkMgMSBcdTZCMjFcdTUxRkFcdTczQjBcdTMwMERcdUZGMENcblx0ICogXHU3RUREXHU0RTBEXHU4MEZEXHU1MTVDXHU1RTk1XHU2N0QzXHU4MjcyXHU1NDBDXHU2NTg3XHU2NzJDXHU3Njg0XHU1MTc2XHU0RUQ2XHU5MUNEXHU1OTBEXHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqL1xuXHRsb29rdXBEZXB0aChwYXRoOiBzdHJpbmcsIHRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogRGVwdGggfCBudWxsIHtcblx0XHRjb25zdCBsb29rdXAgPSB0aGlzLmxvb2t1cEZvclBhdGgocGF0aCk7XG5cdFx0aWYgKCFsb29rdXApIHJldHVybiBudWxsO1xuXHRcdGNvbnN0IGJ5T2NjdXJyZW5jZSA9IGxvb2t1cC5nZXQobm9ybWFsaXplSGVhZGluZ0tleSh0ZXh0KSk7XG5cdFx0aWYgKCFieU9jY3VycmVuY2UpIHJldHVybiBudWxsO1xuXHRcdHJldHVybiBieU9jY3VycmVuY2UuZ2V0KG9jY3VycmVuY2UpID8/IG51bGw7XG5cdH1cblxuXHQvKipcblx0ICogXHU4QkU1XHU2NTg3XHU0RUY2XHU0RTJEXHU0RTBFIGhlYWRpbmcgXHU2NTg3XHU2NzJDICsgb2NjdXJyZW5jZSBcdTVCRjlcdTVFOTRcdTc2ODQqKlx1NUI5RVx1OTY0NVx1NUI1OFx1NTBBOFx1OTUyRSoqXHUzMDAyXG5cdCAqIFx1NkUwNVx1NTM1NVx1OTFDQ1x1NTNFRlx1ODBGRFx1OEVCQVx1Nzc0MFx1OTc1RVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1NzY4NFx1OTUyRVx1RkYwOFx1NTk4Mlx1NjI0Qlx1NTE5OSBgYSAgYmBcdUZGMDlcdUZGMENcdTUxOTlcdTUxNjVcdTdGMTZcdThGOTFcdTY1RjZcdTVGQzVcdTk4N0Jcblx0ICogXHU2MjUzXHU1NkRFXHU1NDBDXHU0RTAwXHU0RTJBXHU5NTJFXHUyMDE0XHUyMDE0XHU1NDI2XHU1MjE5XHU2NkY0XHU2NUIwXHU0RjFBXHU2NUIwXHU1ODlFXHU0RTAwXHU0RTJBXHU1RTczXHU4ODRDXHU5NTJFXHU4MDBDXHU2NUU3XHU5NTJFXHU5NzU5XHU5RUQ4XHU1OTMxXHU2NTQ4XHUzMDAyXG5cdCAqIFx1NjI3RVx1NEUwRFx1NTIzMFx1NjVGNlx1OEZENFx1NTZERVx1ODlDNFx1ODMwM1x1NUY2Mlx1NUYwRlx1RkYwOFx1NjVCMFx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMlxuXHQgKi9cblx0Y2Fub25pY2FsS2V5KHBhdGg6IHN0cmluZywgbm9ybWFsaXplZFRleHQ6IHN0cmluZywgb2NjdXJyZW5jZTogbnVtYmVyKTogc3RyaW5nIHtcblx0XHRjb25zdCBlbnRyaWVzID0gdGhpcy5kYXRhW3BhdGhdO1xuXHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVIZWFkaW5nS2V5KG5vcm1hbGl6ZWRUZXh0KTtcblx0XHRpZiAoZW50cmllcykge1xuXHRcdFx0Y29uc3Qgbm9ybXMgPSB0aGlzLm5vcm1zRm9yUGF0aChwYXRoKTtcblx0XHRcdGZvciAoY29uc3Qga2V5IG9mIE9iamVjdC5rZXlzKGVudHJpZXMpKSB7XG5cdFx0XHRcdGNvbnN0IHJlc29sdmVkID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdFx0XHRpZiAocmVzb2x2ZWQudGV4dCA9PT0gbm9ybSAmJiByZXNvbHZlZC5vY2N1cnJlbmNlID09PSBvY2N1cnJlbmNlKSB7XG5cdFx0XHRcdFx0cmV0dXJuIGtleTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4gZW50cnlLZXlGb3Iobm9ybSwgb2NjdXJyZW5jZSk7XG5cdH1cblxuXHQvKipcblx0ICogXHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdTRFOEJcdTUyQTFcdUZGMDhcdTRFMzJcdTg4NENcdUZGMDlcdUZGMUFcblx0ICogIDEuIFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NjcwMFx1NjVCMFx1NTE4NVx1NUJCOVx1NUU3Nlx1ODlFM1x1Njc5MFx1RkYxQlxuXHQgKiAgMi4gSlNPTiBcdTYzNUZcdTU3NEYgXHUyMTkyIFx1NjJEMlx1N0VERFx1NTE5OVx1NTE2NVx1RkYwOFx1N0VERFx1NEUwRFx1NzUyOFx1N0E3QVx1NkUwNVx1NTM1NVx1ODk4Nlx1NzZENlx1NTM5Rlx1NjU4N1x1NEVGNlx1RkYwOVx1RkYxQlxuXHQgKiAgMy4gXHU1RTk0XHU3NTI4IGVkaXRzXHVGRjFCXHU3RUQzXHU2NzlDXHU0RTBFXHU3OEMxXHU3NkQ4XHU0RTAwXHU4MUY0XHU2NUY2XHU0RTBEXHU1MTk5XHU3NkQ4XHVGRjFCXG5cdCAqICA0LiBcdTUxOTlcdTc2RDhcdTU0MEVcdTc2RjRcdTYzQTVcdTRFRTVcdTY3MDBcdTY1QjBcdTUxODVcdTVCQjlcdTYzRDBcdTRFQTRcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdG11dGF0ZShcblx0XHRlZGl0czogUmVhZG9ubHlBcnJheTx7IHBhdGg6IHN0cmluZzsga2V5OiBzdHJpbmc7IGRlcHRoOiBEZXB0aCB8IG51bGwgfT4sXG5cdCk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGNvbnN0IHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0bGV0IGJhc2U6IERlcHRoRGF0YSA9IHt9O1xuXHRcdFx0aWYgKHJhdyAhPT0gbnVsbCkge1xuXHRcdFx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShyYXcpO1xuXHRcdFx0XHRpZiAocGFyc2VkLmVycm9yKSB7XG5cdFx0XHRcdFx0cmV0dXJuIHtcblx0XHRcdFx0XHRcdG9rOiBmYWxzZSxcblx0XHRcdFx0XHRcdGNoYW5nZWQ6IGZhbHNlLFxuXHRcdFx0XHRcdFx0ZXJyb3I6IGByZWFkaW5nLWRlcHRoLmpzb24gXHU1REYyXHU2MzVGXHU1NzRGXHVGRjA4JHtwYXJzZWQuZXJyb3J9XHVGRjA5XHVGRjBDXHU1REYyXHU2MkQyXHU3RUREXHU1MTk5XHU1MTY1XHU0RUU1XHU1MTREXHU4OTg2XHU3NkQ2XHU1MzlGXHU1OUNCXHU1MTg1XHU1QkI5XHUzMDAyXHU4QkY3XHU1MTQ4XHU2MjRCXHU1REU1XHU0RkVFXHU1OTBEXHU2MjE2XHU1MjIwXHU5NjY0XHU4QkU1XHU2NTg3XHU0RUY2XHUzMDAyYCxcblx0XHRcdFx0XHR9O1xuXHRcdFx0XHR9XG5cdFx0XHRcdGJhc2UgPSBjbG9uZURlcHRoRGF0YShwYXJzZWQuZGF0YSk7XG5cdFx0XHR9IGVsc2Uge1xuXHRcdFx0XHRiYXNlID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdFx0XHR9XG5cdFx0XHRhcHBseUVkaXRzKGJhc2UsIGVkaXRzKTtcblx0XHRcdGNvbnN0IHNlcmlhbGl6ZWQgPSBzZXJpYWxpemVEZXB0aERhdGEoYmFzZSk7XG5cdFx0XHRpZiAocmF3ICE9PSBudWxsICYmIHNlcmlhbGl6ZWQgPT09IHJhdykge1xuXHRcdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcocmF3KSk7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0YXdhaXQgdGhpcy5hZGFwdGVyKCkud3JpdGUoREFUQV9GSUxFLCBzZXJpYWxpemVkKTtcblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhzZXJpYWxpemVkKSk7XG5cdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogdHJ1ZSB9O1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqIFx1NjU4N1x1NEVGNi9cdTY1ODdcdTRFRjZcdTU5MzlcdTkxQ0RcdTU0N0RcdTU0MERcdUZGMUFcdTU0MENcdTZCNjVcdTY2RjRcdTY1QjBcdTZFMDVcdTUzNTVcdTRFMkRcdTc2ODRcdThERUZcdTVGODRcdTk1MkVcdTMwMDIgKi9cblx0cmVuYW1lUGF0aChvbGRQYXRoOiBzdHJpbmcsIG5ld1BhdGg6IHN0cmluZyk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGNvbnN0IHJhdyA9IGF3YWl0IHRoaXMucmVhZFJhdygpO1xuXHRcdFx0aWYgKHJhdyA9PT0gbnVsbCkge1xuXHRcdFx0XHRyZXR1cm4geyBvazogdHJ1ZSwgY2hhbmdlZDogZmFsc2UgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0XHRpZiAocGFyc2VkLmVycm9yKSB7XG5cdFx0XHRcdC8vIFx1NjM1Rlx1NTc0Rlx1NjU4N1x1NEVGNlx1NEUwRFx1NzhCMFx1RkYxQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1NTQwRVx1Njc2MVx1NzZFRVx1NEVDRFx1NTcyOFx1NjVFN1x1OERFRlx1NUY4NFx1RkYwQ1x1NjIxMFx1NEUzQVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTNFRlx1NkUwNVx1NzQwNlx1MzAwMlxuXHRcdFx0XHRyZXR1cm4geyBvazogZmFsc2UsIGNoYW5nZWQ6IGZhbHNlLCBlcnJvcjogcGFyc2VkLmVycm9yIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCByZW1hcHBlZCA9IHJlbWFwUGF0aChwYXJzZWQuZGF0YSwgb2xkUGF0aCwgbmV3UGF0aCk7XG5cdFx0XHRpZiAocmVtYXBwZWQgPT09IHBhcnNlZC5kYXRhKSB7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3Qgc2VyaWFsaXplZCA9IHNlcmlhbGl6ZURlcHRoRGF0YShyZW1hcHBlZCk7XG5cdFx0XHRhd2FpdCB0aGlzLmFkYXB0ZXIoKS53cml0ZShEQVRBX0ZJTEUsIHNlcmlhbGl6ZWQpO1xuXHRcdFx0dGhpcy5ub3JtQ2FjaGUuZGVsZXRlKG9sZFBhdGgpO1xuXHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHNlcmlhbGl6ZWQpKTtcblx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiB0cnVlIH07XG5cdFx0fSk7XG5cdH1cblxuXHQvKipcblx0ICogXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjFBSlNPTiBcdTkxQ0NcdTY3MDlcdThCQjBcdTVGNTVcdUZGMENcdTRGNDZcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdUZGMENcdTYyMTZcdTY1ODdcdTRFRjZcdTUxODVcdTYyN0VcdTRFMERcdTUyMzBcdTVCRjlcdTVFOTRcdTY4MDdcdTk4OThcdTMwMDJcblx0ICogXHU0RjlEXHU4RDU2IG1ldGFkYXRhQ2FjaGVcdUZGMUJcdTdGMTNcdTVCNThcdTY3MkFcdTVDMzFcdTdFRUFcdTc2ODRcdTY1ODdcdTRFRjZcdTRFMERcdTUyMjRcdTZCN0JcdTUyMTFcdTIwMTRcdTIwMTRcblx0ICogXHU1M0VBXHU2NzA5XHU3ODZFXHU1QjlBXHU2MjZCXHU0RTBEXHU1MjMwXHU2ODA3XHU5ODk4XHU2MjREXHU3Qjk3IG1pc3NpbmctaGVhZGluZ1x1MzAwMlxuXHQgKi9cblx0Y29sbGVjdEludmFsaWRFbnRyaWVzKCk6IEludmFsaWRFbnRyeVtdIHtcblx0XHRjb25zdCBvdXQ6IEludmFsaWRFbnRyeVtdID0gW107XG5cdFx0Zm9yIChjb25zdCBbcGF0aCwgZW50cmllc10gb2YgT2JqZWN0LmVudHJpZXModGhpcy5kYXRhKSkge1xuXHRcdFx0Y29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0XHRcdGlmICghZmlsZSkge1xuXHRcdFx0XHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdFx0XHRcdG91dC5wdXNoKHsgcGF0aCwga2V5LCBkZXB0aCwgcmVhc29uOiBcIm1pc3NpbmctZmlsZVwiIH0pO1xuXHRcdFx0XHR9XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgY2FjaGUgPSB0aGlzLmFwcC5tZXRhZGF0YUNhY2hlLmdldEZpbGVDYWNoZShmaWxlIGFzIFRGaWxlKTtcblx0XHRcdGlmICghY2FjaGUpIGNvbnRpbnVlOyAvLyBcdTdGMTNcdTVCNThcdTY3MkFcdTVDMzFcdTdFRUFcdUZGMUFcdTRFMEJcdTZCMjFcdTYyNTNcdTVGMDBcdThCQkVcdTdGNkVcdTk4NzVcdTUxOERcdTc3MEJcdTMwMDJcblx0XHRcdGNvbnN0IGhlYWRpbmdzID0gKGNhY2hlLmhlYWRpbmdzID8/IFtdKSBhcyBIZWFkaW5nQ2FjaGVbXTtcblx0XHRcdGNvbnN0IG5vcm1zID0gbmV3IFNldChoZWFkaW5ncy5tYXAoKGgpID0+IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKSkpO1xuXHRcdFx0Y29uc3QgbWF4T2NjdXJyZW5jZSA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdFx0XHRmb3IgKGNvbnN0IGggb2YgaGVhZGluZ3MpIHtcblx0XHRcdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkoaC5oZWFkaW5nKTtcblx0XHRcdFx0bWF4T2NjdXJyZW5jZS5zZXQobm9ybSwgKG1heE9jY3VycmVuY2UuZ2V0KG5vcm0pID8/IDApICsgMSk7XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IFtrZXksIGRlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdFx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShrZXksIG5vcm1zKTtcblx0XHRcdFx0Y29uc3QgYXZhaWxhYmxlID0gbWF4T2NjdXJyZW5jZS5nZXQodGV4dCkgPz8gMDtcblx0XHRcdFx0aWYgKGF2YWlsYWJsZSA8IG9jY3VycmVuY2UpIHtcblx0XHRcdFx0XHRvdXQucHVzaCh7IHBhdGgsIGtleSwgZGVwdGgsIHJlYXNvbjogXCJtaXNzaW5nLWhlYWRpbmdcIiB9KTtcblx0XHRcdFx0fVxuXHRcdFx0fVxuXHRcdH1cblx0XHRyZXR1cm4gb3V0O1xuXHR9XG5cblx0LyoqIFx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYxQVx1OEQ3MCBtdXRhdGUgXHU1NDA4XHU1RTc2XHU2RDQxXHU3QTBCXHVGRjBDXHU1M0VBXHU1MjIwXHU5NjY0XHU3ODZFXHU4QkE0XHU3Njg0XHU1OTMxXHU2NTQ4XHU5NTJFXHUzMDAyICovXG5cdGNsZWFudXBJbnZhbGlkRW50cmllcygpOiBQcm9taXNlPE11dGF0ZVJlc3VsdD4ge1xuXHRcdGNvbnN0IGludmFsaWQgPSB0aGlzLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdGlmIChpbnZhbGlkLmxlbmd0aCA9PT0gMCkgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9KTtcblx0XHRyZXR1cm4gdGhpcy5tdXRhdGUoXG5cdFx0XHRpbnZhbGlkLm1hcCgoZW50cnkpID0+ICh7IHBhdGg6IGVudHJ5LnBhdGgsIGtleTogZW50cnkua2V5LCBkZXB0aDogbnVsbCB9KSksXG5cdFx0KTtcblx0fVxufVxuIiwgIi8qKlxuICogXHU4RkMxXHU3OUZCXHVGRjFBXHU2MjZCXHU2M0NGXHU1MTY4IHZhdWx0IFx1NjgwN1x1OTg5OFx1ODg0Q1x1NUMzRVx1NzY4NCAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHVGRjBDXHU3NTFGXHU2MjEwXHU2RTA1XHU1MzU1XHU2NzYxXHU3NkVFXHVGRjFCXG4gKiBcdTc4NkVcdThCQTRcdTU0MEVcdTU5MDdcdTRFRkRcdTUzOUZcdTY1ODdcdTRFRjZcdTMwMDFcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTMwMDFcdTYyOEFcdTY3NjFcdTc2RUVcdTU0MDhcdTVFNzZcdThGREIgcmVhZGluZy1kZXB0aC5qc29uXHUzMDAyXG4gKiBcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTU3MjggdmF1bHQgXHU2ODM5XHU3NkVFXHU1RjU1IHJlYWRpbmctZGVwdGgtYmFja3VwLzxcdTY1RjZcdTk1RjRcdTYyMzM+LyBcdTRFMEJcdUZGMENcdTRGRERcdTc1NTlcdTUzOUZcdThERUZcdTVGODRcdTdFRDNcdTY3ODRcdTMwMDJcbiAqXG4gKiBcdTUxNzNcdTk1MkVcdTZCNjNcdTc4NkVcdTYwMjdcdTdFQTZcdTY3NUZcdUZGMDhyZXZpZXdlciBcdTU5MERcdTczQjBcdTU0MEVcdTRGRUVcdTU5MERcdUZGMDlcdUZGMUFcbiAqICAtIFx1NTkwN1x1NEVGRFx1NEUwRVx1NjUzOVx1NTE5OVx1NUZDNVx1OTg3Qlx1OEJGQlx1NTQwQ1x1NEUwMFx1NEVGRFx1NTE4NVx1NUJCOVx1RkYwOFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1RkYwOVx1RkYwQ1x1NTQyNlx1NTIxOVx1NTkwN1x1NEVGRFx1NEUwRFx1NjYyRlx1ODhBQlx1NjUzOVx1NTI0RFx1NzY4NFx1NzcxRlx1OEVBQlx1RkYxQlxuICogIC0gcmVtb3ZlZEtleXMgXHU1M0VBXHU1NzI4IHZhdWx0Lm1vZGlmeSBcdTYyMTBcdTUyOUZcdTU0MEVcdThCQjBcdTVGNTVcdUZGMENcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY3NjFcdTc2RUVcdTdFRERcdTRFMERcdThGREJcdTZFMDVcdTUzNTVcdUZGMUJcbiAqICAtIFx1NjI2Qlx1NjNDRlx1RkYwOGRyeS1ydW5cdUZGMDlcdTRFMEVcdTYyNjdcdTg4NENcdTRFNEJcdTk1RjRcdTY1ODdcdTRFRjZcdTUzRUZcdTgwRkRcdTg4QUJcdTdGMTZcdThGOTFcdUZGMUFcdTYyNjdcdTg4NENcdTY1RjZcdTVCRjlcdTZCQ0ZcdTRFMkFcdTY1ODdcdTRFRjZcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdUZGMENcbiAqICAgIFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1NEUwRSBkcnktcnVuIFx1NTQ3RFx1NEUyRFx1NEUwRFx1NEUwMFx1ODFGNFx1NzY4NFx1Njc2MVx1NzZFRVx1OERGM1x1OEZDN1x1NUU3Nlx1NjJBNVx1NTQ0QVx1RkYxQlxuICogIC0gXHU2MjZCXHU2M0NGXHU1RkM1XHU5ODdCXHU2MzkyXHU5NjY0XHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU4MUVBXHU4RUFCXHVGRjBDXHU1NDI2XHU1MjE5XHU0RThDXHU2QjIxXHU4RkMxXHU3OUZCXHU0RjFBXHU2NTM5XHU1MTk5XHU2NUU3XHU1OTA3XHU0RUZEXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBURmlsZSB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBTY2FuTWF0Y2ggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBzY2FuTWlncmF0aW9uVGFncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uVGFnSGl0IH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuXG5leHBvcnQgY29uc3QgQkFDS1VQX1JPT1QgPSBcInJlYWRpbmctZGVwdGgtYmFja3VwXCI7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uU2NhbiB7XG5cdGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdO1xuXHQvKiogXHU2NzA5XHU1NDdEXHU0RTJEXHU2ODA3XHU3QjdFXHU3Njg0XHU2NTg3XHU0RUY2XHU2NTcwXHUzMDAyICovXG5cdGZpbGVDb3VudDogbnVtYmVyO1xuXHRpbnRlbnNpdmVDb3VudDogbnVtYmVyO1xuXHRza2ltQ291bnQ6IG51bWJlcjtcblx0bWF0Y2hlczogU2Nhbk1hdGNoW107XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTUxNjggdmF1bHQgXHU3Njg0XHU4RkMxXHU3OUZCXHU1MDE5XHU5MDA5XHUzMDAyXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHU3Njg0XHU2NTg3XHU0RUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHVGRjFCXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU2QzM4XHU0RTBEXHU2MjZCXHU2M0NGXHUzMDAyICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2NhblZhdWx0Rm9yTWlncmF0aW9uKGFwcDogQXBwKTogUHJvbWlzZTxNaWdyYXRpb25TY2FuPiB7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGNvbnN0IGZpbGVzID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cdGZvciAoY29uc3QgZmlsZSBvZiBhcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpKSB7XG5cdFx0aWYgKGZpbGUucGF0aCA9PT0gQkFDS1VQX1JPT1QgfHwgZmlsZS5wYXRoLnN0YXJ0c1dpdGgoYCR7QkFDS1VQX1JPT1R9L2ApKSB7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0bGV0IGNvbnRlbnQ6IHN0cmluZztcblx0XHR0cnkge1xuXHRcdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUpO1xuXHRcdH0gY2F0Y2gge1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZpbGVIaXRzID0gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudCwgZmlsZS5wYXRoKTtcblx0XHRpZiAoZmlsZUhpdHMubGVuZ3RoID4gMCkge1xuXHRcdFx0aGl0cy5wdXNoKC4uLmZpbGVIaXRzKTtcblx0XHRcdGZpbGVzLmFkZChmaWxlLnBhdGgpO1xuXHRcdH1cblx0fVxuXHRsZXQgaW50ZW5zaXZlQ291bnQgPSAwO1xuXHRsZXQgc2tpbUNvdW50ID0gMDtcblx0Y29uc3QgbWF0Y2hlczogU2Nhbk1hdGNoW10gPSBbXTtcblx0Zm9yIChjb25zdCBoaXQgb2YgaGl0cykge1xuXHRcdGlmIChoaXQuZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIGludGVuc2l2ZUNvdW50Kys7XG5cdFx0ZWxzZSBza2ltQ291bnQrKztcblx0XHRtYXRjaGVzLnB1c2goeyBwYXRoOiBoaXQucGF0aCwga2V5OiBoaXQua2V5LCBkZXB0aDogaGl0LmRlcHRoIH0pO1xuXHR9XG5cdHJldHVybiB7XG5cdFx0aGl0cyxcblx0XHRmaWxlQ291bnQ6IGZpbGVzLnNpemUsXG5cdFx0aW50ZW5zaXZlQ291bnQsXG5cdFx0c2tpbUNvdW50LFxuXHRcdG1hdGNoZXMsXG5cdH07XG59XG5cbmZ1bmN0aW9uIHRpbWVzdGFtcCgpOiBzdHJpbmcge1xuXHRjb25zdCBkID0gbmV3IERhdGUoKTtcblx0Y29uc3QgcGFkID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgXCIwXCIpO1xuXHRyZXR1cm4gKFxuXHRcdGAke2QuZ2V0RnVsbFllYXIoKX0ke3BhZChkLmdldE1vbnRoKCkgKyAxKX0ke3BhZChkLmdldERhdGUoKSl9YCArXG5cdFx0YC0ke3BhZChkLmdldEhvdXJzKCkpfSR7cGFkKGQuZ2V0TWludXRlcygpKX0ke3BhZChkLmdldFNlY29uZHMoKSl9YFxuXHQpO1xufVxuXG5pbnRlcmZhY2UgQWRhcHRlcldpdGhJTyB7XG5cdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0d3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuXHRta2RpcihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkFwcGx5UmVzdWx0IHtcblx0YmFja3VwRGlyOiBzdHJpbmc7XG5cdGJhY2tlZFVwRmlsZXM6IG51bWJlcjtcblx0bW9kaWZpZWRGaWxlczogbnVtYmVyO1xuXHRyZW1vdmVkVGFnczogbnVtYmVyO1xuXHQvKiogXHU2ODA3XHU3QjdFXHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU4ODRDXHVGRjFBYCR7cGF0aH06JHtsaW5lfWBcdUZGMENcdTRGOUJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTdDQkVcdTc4NkVcdThGQzdcdTZFRTRcdTMwMDIgKi9cblx0cmVtb3ZlZEtleXM6IFNldDxzdHJpbmc+O1xuXHQvKiogXHU1MjIwXHU5NjY0XHU2MjEwXHU1MjlGXHU3Njg0XHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHVGRjA4XHU3NTI4XHU0RThFXHU1NDA4XHU1RTc2XHU2RTA1XHU1MzU1XHVGRjFCXHU4ODRDXHU1M0Y3XHU0RTBFXHU5NTJFXHU2MzA5XHU2MjY3XHU4ODRDXHU2NUY2XHU3Njg0XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU4QkExXHU3Qjk3XHVGRjA5XHUzMDAyICovXG5cdGFwcGxpZWRIaXRzOiBNaWdyYXRpb25UYWdIaXRbXTtcblx0LyoqIFx1NjI2Qlx1NjNDRlx1NTQwRVx1NjU4N1x1NEVGNlx1ODhBQlx1NjUzOVx1NTJBOFx1NUJGQ1x1ODFGNFx1OERGM1x1OEZDN1x1NzY4NFx1Njc2MVx1NzZFRVx1NjU3MFx1MzAwMiAqL1xuXHRzdGFsZVNraXBwZWQ6IG51bWJlcjtcblx0ZXJyb3JzOiBzdHJpbmdbXTtcbn1cblxuLyoqIFx1OTAxMFx1N0VBN1x1NTIxQlx1NUVGQVx1NzZFRVx1NUY1NVx1RkYxQVx1NEUwRFx1NEY5RFx1OEQ1NiBhZGFwdGVyLm1rZGlyIFx1NjYyRlx1NTQyNlx1OTAxMlx1NUY1Mlx1NzY4NFx1NUI5RVx1NzNCMFx1N0VDNlx1ODI4Mlx1MzAwMiAqL1xuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRGlyKGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sIHBhdGg6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBwYXJ0cyA9IHBhdGguc3BsaXQoXCIvXCIpLmZpbHRlcigocCkgPT4gcC5sZW5ndGggPiAwKTtcblx0bGV0IGN1cnJlbnQgPSBcIlwiO1xuXHRmb3IgKGNvbnN0IHBhcnQgb2YgcGFydHMpIHtcblx0XHRjdXJyZW50ID0gY3VycmVudC5sZW5ndGggPT09IDAgPyBwYXJ0IDogYCR7Y3VycmVudH0vJHtwYXJ0fWA7XG5cdFx0aWYgKCEoYXdhaXQgYWRhcHRlci5leGlzdHMoY3VycmVudCkpKSB7XG5cdFx0XHRhd2FpdCBhZGFwdGVyLm1rZGlyKGN1cnJlbnQpO1xuXHRcdH1cblx0fVxufVxuXG4vKiogXHU0RTI0XHU0RTJBXHU1NDdEXHU0RTJEXHU2NjJGXHU1NDI2XHU2MzA3XHU1NDExXHU1NDBDXHU0RTAwXHU2NzYxXHU4RkMxXHU3OUZCXHU2NzYxXHU3NkVFXHVGRjA4XHU4ODRDXHU1M0Y3ICsgXHU2REYxXHU1RUE2ICsgXHU5NTJFXHVGRjA5XHUzMDAyICovXG5mdW5jdGlvbiBzYW1lSGl0KGE6IE1pZ3JhdGlvblRhZ0hpdCwgYjogTWlncmF0aW9uVGFnSGl0KTogYm9vbGVhbiB7XG5cdHJldHVybiBhLmxpbmUgPT09IGIubGluZSAmJiBhLmRlcHRoID09PSBiLmRlcHRoICYmIGEua2V5ID09PSBiLmtleSAmJiBhLnJhd0xpbmUgPT09IGIucmF3TGluZTtcbn1cblxuLyoqXG4gKiBcdTYyNjdcdTg4NENcdThGQzFcdTc5RkJcdTc2ODRcdTY1ODdcdTRFRjZcdTRGQTdcdTY0Q0RcdTRGNUNcdUZGMUFcdTU5MDdcdTRFRkQgXHUyMTkyIFx1OTAxMFx1NjU4N1x1NEVGNlx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1ODg0Q1x1NUMzRVx1MzAwMlxuICogXHU2QkNGXHU0RTJBXHU2NTg3XHU0RUY2XHU1M0VBXHU4QkZCXHU0RTAwXHU2QjIxXHVGRjFBXHU1OTA3XHU0RUZEXHU3Njg0XHU1RkVCXHU3MTY3XHU0RTBFXHU2NTM5XHU1MTk5XHU3Njg0XHU1RTk1XHU2NzJDXHU2NjJGXHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHVGRjBDXG4gKiBcdTRFMERcdTVCNThcdTU3MjhcdTMwMENcdTU5MDdcdTRFRkQgQSBcdTcyNDhcdTY3MkNcdTMwMDFcdTUxOTlcdTUxNjUgQiBcdTcyNDhcdTY3MkNcdTMwMERcdTc2ODRcdTdBOTdcdTUzRTNcdTMwMDJcbiAqIFx1OEZENFx1NTZERVx1OTUxOVx1OEJFRlx1NTIxN1x1ODg2OFx1ODAwQ1x1NEUwRFx1NjYyRlx1NjI5Qlx1NTFGQVx1MjAxNFx1MjAxNFx1OTBFOFx1NTIwNlx1NjU4N1x1NEVGNlx1NTkzMVx1OEQyNVx1NjVGNlx1NTE3Nlx1NEY1OVx1NjU4N1x1NEVGNlx1N0VFN1x1N0VFRFx1RkYxQlxuICogXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU3NTMxIG1haW4udHMgXHU3NTI4IGFwcGxpZWRIaXRzIFx1NjI2N1x1ODg0Q1x1MzAwMlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVtb3ZlVGFnc1dpdGhCYWNrdXAoXG5cdGFwcDogQXBwLFxuXHRoaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcbik6IFByb21pc2U8TWlncmF0aW9uQXBwbHlSZXN1bHQ+IHtcblx0Ly8gU0FGRVRZOiBcdTRFMEUgZGF0YS1zdG9yZSBcdTc2RjhcdTU0MENcdUZGMENhZGFwdGVyIFx1NzY4NCBleGlzdHMvcmVhZC93cml0ZS9ta2RpciBcdTY2MkZcblx0Ly8gXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2IEFQSVx1RkYxQm1rZGlyIFx1NzUyOFx1NEU4RVx1NTIxQlx1NUVGQVx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1MzAwMlxuXHRjb25zdCBhZGFwdGVyID0gYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyBBZGFwdGVyV2l0aElPO1xuXHRjb25zdCBiYWNrdXBEaXIgPSBgJHtCQUNLVVBfUk9PVH0vJHt0aW1lc3RhbXAoKX1gO1xuXHRjb25zdCByZXN1bHQ6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0ID0ge1xuXHRcdGJhY2t1cERpcixcblx0XHRiYWNrZWRVcEZpbGVzOiAwLFxuXHRcdG1vZGlmaWVkRmlsZXM6IDAsXG5cdFx0cmVtb3ZlZFRhZ3M6IDAsXG5cdFx0cmVtb3ZlZEtleXM6IG5ldyBTZXQ8c3RyaW5nPigpLFxuXHRcdGFwcGxpZWRIaXRzOiBbXSxcblx0XHRzdGFsZVNraXBwZWQ6IDAsXG5cdFx0ZXJyb3JzOiBbXSxcblx0fTtcblxuXHRjb25zdCBieVBhdGggPSBuZXcgTWFwPHN0cmluZywgTWlncmF0aW9uVGFnSGl0W10+KCk7XG5cdGZvciAoY29uc3QgaGl0IG9mIGhpdHMpIHtcblx0XHRpZiAoIWJ5UGF0aC5oYXMoaGl0LnBhdGgpKSBieVBhdGguc2V0KGhpdC5wYXRoLCBbXSk7XG5cdFx0YnlQYXRoLmdldChoaXQucGF0aCk/LnB1c2goaGl0KTtcblx0fVxuXG5cdGZvciAoY29uc3QgW3BhdGgsIGZpbGVIaXRzXSBvZiBieVBhdGgpIHtcblx0XHRhd2FpdCBhcHBseVRvRmlsZShhcHAsIGFkYXB0ZXIsIGJhY2t1cERpciwgcGF0aCwgZmlsZUhpdHMsIHJlc3VsdCk7XG5cdH1cblx0cmV0dXJuIHJlc3VsdDtcbn1cblxuLyoqIFx1NTkwNFx1NzQwNlx1NTM1NVx1NEUyQVx1NjU4N1x1NEVGNlx1RkYxQVx1OEJGQlx1NTNENlx1NEUwMFx1NkIyMSBcdTIxOTIgXHU5MUNEXHU2MjZCXHU2ODIxXHU5QThDIFx1MjE5MiBcdTU5MDdcdTRFRkQgXHUyMTkyIFx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1MzAwMlx1OTUxOVx1OEJFRlx1NTNFQVx1NTE2NSByZXN1bHRcdUZGMENcdTRFMERcdTYyOUJcdTUxRkFcdTMwMDIgKi9cbmFzeW5jIGZ1bmN0aW9uIGFwcGx5VG9GaWxlKFxuXHRhcHA6IEFwcCxcblx0YWRhcHRlcjogQWRhcHRlcldpdGhJTyxcblx0YmFja3VwRGlyOiBzdHJpbmcsXG5cdHBhdGg6IHN0cmluZyxcblx0ZmlsZUhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdLFxuXHRyZXN1bHQ6IE1pZ3JhdGlvbkFwcGx5UmVzdWx0LFxuKTogUHJvbWlzZTx2b2lkPiB7XG5cdGNvbnN0IGZpbGUgPSBhcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRpZiAoIWZpbGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1ODdcdTRFRjZcdTRFMERcdTVCNThcdTU3MjhcdUZGMENcdThERjNcdThGQzdgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHQvLyBcdTUzNTVcdTZCMjFcdThCRkJcdTUzRDZcdUZGMUFcdTU5MDdcdTRFRkRcdTRFMEVcdTY1MzlcdTUxOTlcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdTVGRUJcdTcxNjdcdTMwMDJcblx0bGV0IGNvbnRlbnQ6IHN0cmluZztcblx0dHJ5IHtcblx0XHRjb250ZW50ID0gYXdhaXQgYXBwLnZhdWx0LnJlYWQoZmlsZSBhcyBURmlsZSk7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdThCRkJcdTUzRDZcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOVx1RkYwQ1x1OERGM1x1OEZDN2ApO1xuXHRcdHJldHVybjtcblx0fVxuXG5cdC8vIGRyeS1ydW4gXHU0RTRCXHU1NDBFXHU2NTg3XHU0RUY2XHU1M0VGXHU4MEZEXHU4OEFCXHU3RjE2XHU4RjkxXHU4RkM3XHVGRjFBXHU5MUNEXHU2NUIwXHU2MjZCXHU2M0NGXHVGRjBDXHU5MDEwXHU2NzYxXHU2QkQ0XHU1QkY5XHUzMDAyXG5cdC8vIFx1NjVCMFx1OUM5Q1x1NTQ3RFx1NEUyRFx1N0YzQS9cdTUzRDhcdTc2ODRcdTY3NjFcdTc2RUVcdThERjNcdThGQzdcdUZGMDhcdTRFMERcdTUyMjBcdTY4MDdcdTdCN0VcdTRFNUZcdTRFMERcdThGREJcdTZFMDVcdTUzNTVcdUZGMDlcdUZGMUJcblx0Ly8gXHU0RTAwXHU4MUY0XHU2NzYxXHU3NkVFXHU3Njg0XHU4ODRDXHU1M0Y3XHUzMDAxXHU5NTJFXHUzMDAxb2NjdXJyZW5jZSBcdTRFRTVcdTY1QjBcdTlDOUNcdTYyNkJcdTYzQ0ZcdTRFM0FcdTUxQzZcdTMwMDJcblx0Y29uc3QgZnJlc2hIaXRzID0gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudCwgcGF0aCk7XG5cdGNvbnN0IHVzYWJsZTogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0Zm9yIChjb25zdCBzdGFsZSBvZiBmaWxlSGl0cykge1xuXHRcdGNvbnN0IGZyZXNoID0gZnJlc2hIaXRzLmZpbmQoKGgpID0+IHNhbWVIaXQoaCwgc3RhbGUpKTtcblx0XHRpZiAoZnJlc2gpIHtcblx0XHRcdHVzYWJsZS5wdXNoKGZyZXNoKTtcblx0XHR9IGVsc2Uge1xuXHRcdFx0cmVzdWx0LnN0YWxlU2tpcHBlZCsrO1xuXHRcdFx0cmVzdWx0LmVycm9ycy5wdXNoKFxuXHRcdFx0XHRgJHtwYXRofToke3N0YWxlLmxpbmUgKyAxfSBcdTYyNkJcdTYzQ0ZcdTU0MEVcdTUxODVcdTVCQjlcdTVERjJcdTUzRDhcdTUzMTZcdUZGMENcdThCRTVcdTY3NjFcdThERjNcdThGQzdcdUZGMDhcdTUzRUZcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdUZGMDlgLFxuXHRcdFx0KTtcblx0XHR9XG5cdH1cblx0aWYgKHVzYWJsZS5sZW5ndGggPT09IDApIHJldHVybjtcblxuXHR0cnkge1xuXHRcdC8vIFx1NTkwN1x1NEVGRFx1NEZERFx1NzU1OVx1NTM5Rlx1NzZFRVx1NUY1NVx1N0VEM1x1Njc4NFx1RkYxQlx1NUZFQlx1NzE2N1x1NUMzMVx1NjYyRlx1NTM3M1x1NUMwNlx1ODhBQlx1NjUzOVx1NTE5OVx1NzY4NFx1NTE4NVx1NUJCOVx1NjcyQ1x1OEVBQlx1MzAwMlxuXHRcdGNvbnN0IGJhY2t1cFBhdGggPSBgJHtiYWNrdXBEaXJ9LyR7cGF0aH1gO1xuXHRcdGNvbnN0IHBhcmVudCA9IGJhY2t1cFBhdGguc2xpY2UoMCwgYmFja3VwUGF0aC5sYXN0SW5kZXhPZihcIi9cIikpO1xuXHRcdGF3YWl0IGVuc3VyZURpcihhZGFwdGVyLCBwYXJlbnQpO1xuXHRcdGF3YWl0IGFkYXB0ZXIud3JpdGUoYmFja3VwUGF0aCwgY29udGVudCk7XG5cdFx0cmVzdWx0LmJhY2tlZFVwRmlsZXMrKztcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NTkwN1x1NEVGRFx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5XHVGRjBDXHU4QkU1XHU2NTg3XHU0RUY2XHU4REYzXHU4RkM3XHU0RTBEXHU2NTM5YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0dHJ5IHtcblx0XHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdFx0Y29uc3QgcGVuZGluZzogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHVzYWJsZSkge1xuXHRcdFx0aWYgKGxpbmVzW2ZyZXNoLmxpbmVdICE9PSBmcmVzaC5yYXdMaW5lKSB7XG5cdFx0XHRcdC8vIFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1NzY4NFx1NTE4NVx1NUJCOVx1NEUwRFx1NUU5NFx1NTE4RFx1NTNEOFx1NTMxNlx1RkYxQlx1OTYzMlx1NUZBMVx1NjAyN1x1NEZERFx1NzU1OVx1NjgyMVx1OUE4Q1x1RkYwQ1x1NTkzMVx1OEQyNVx1NTNFQVx1NUY3MVx1NTRDRFx1OEJFNVx1ODg0Q1x1MzAwMlxuXHRcdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH06JHtmcmVzaC5saW5lICsgMX0gXHU4ODRDXHU1MTg1XHU1QkI5XHU1RjAyXHU1RTM4XHVGRjBDXHU4QkU1XHU2ODA3XHU3QjdFXHU2NzJBXHU1MjIwXHU5NjY0YCk7XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0bGluZXNbZnJlc2gubGluZV0gPSBmcmVzaC5saW5lV2l0aG91dFRhZztcblx0XHRcdHBlbmRpbmcucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdGlmIChwZW5kaW5nLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGF3YWl0IGFwcC52YXVsdC5tb2RpZnkoZmlsZSBhcyBURmlsZSwgbGluZXMuam9pbihcIlxcblwiKSk7XG5cdFx0cmVzdWx0Lm1vZGlmaWVkRmlsZXMrKztcblx0XHQvLyBcdTUzRUFcdTY3MDkgbW9kaWZ5IFx1NjIxMFx1NTI5Rlx1NTQwRVx1NjI0RFx1OEJCMFx1OEQyNlx1MjAxNFx1MjAxNFx1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1NzY4NFx1Njc2MVx1NzZFRVx1N0VERFx1NEUwRFx1OEZEQlx1NTE2NVx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1MzAwMlxuXHRcdGZvciAoY29uc3QgZnJlc2ggb2YgcGVuZGluZykge1xuXHRcdFx0cmVzdWx0LnJlbW92ZWRUYWdzKys7XG5cdFx0XHRyZXN1bHQucmVtb3ZlZEtleXMuYWRkKGAke3BhdGh9OiR7ZnJlc2gubGluZX1gKTtcblx0XHRcdHJlc3VsdC5hcHBsaWVkSGl0cy5wdXNoKGZyZXNoKTtcblx0XHR9XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOWApO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBcdTU5MjdcdTdFQjJcdUZGMDhPdXRsaW5lXHVGRjA5XHU5NzYyXHU2NzdGXHU0RTBBXHU4MjcyXHVGRjFBXHU5NzVFXHU1Qjk4XHU2NUI5IERPTSBcdTk2QzZcdTYyMTBcdUZGMENcdTVDM0RcdTUyOUJcdTgwMENcdTRFM0FcdTMwMDJcbiAqIFx1N0VEM1x1Njc4NFx1NTA0N1x1OEJCRVx1RkYxQS5vdXRsaW5lL3RyZWUtaXRlbS1pbm5lciBcdTYyN0ZcdThGN0RcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTMwMDFcdTk4N0FcdTVFOEZcdTRFMEVcdTY1ODdcdTRFRjZcdTRFMDBcdTgxRjRcdTMwMDJcbiAqIFx1NEVGQlx1NEY1NVx1NEUwMFx1NzNBRlx1NUJGOVx1NEUwRFx1NEUwQVx1NUMzMVx1OERGM1x1OEZDN1x1OEJFNVx1OTc2Mlx1Njc3Rlx1MjAxNFx1MjAxNFx1NEUwRFx1NUY5N1x1NjJBNVx1OTUxOVx1NTIzN1x1NUM0Rlx1RkYwQ1x1NTI5Rlx1ODBGRFx1OTY0RFx1N0VBN1x1NEUzQVx1NEUwRFx1NEUwQVx1ODI3Mlx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aFN0b3JlIH0gZnJvbSBcIi4vZGF0YS1zdG9yZVwiO1xuaW1wb3J0IHsgbm9ybWFsaXplSGVhZGluZ0tleSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGNsYXNzIE91dGxpbmVDb2xvcmVyIHtcblx0cHJpdmF0ZSByZWFkb25seSBvYnNlcnZlcnMgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBNdXRhdGlvbk9ic2VydmVyPigpO1xuXHRwcml2YXRlIGFwcDogQXBwIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgc3RvcmU6IERlcHRoU3RvcmUgfCBudWxsID0gbnVsbDtcblxuXHRhdHRhY2goYXBwOiBBcHAsIHN0b3JlOiBEZXB0aFN0b3JlKTogdm9pZCB7XG5cdFx0dGhpcy5hcHAgPSBhcHA7XG5cdFx0dGhpcy5zdG9yZSA9IHN0b3JlO1xuXHRcdHRoaXMuc2NhblBhbmVscygpO1xuXHR9XG5cblx0ZGV0YWNoKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3Qgb2JzZXJ2ZXIgb2YgdGhpcy5vYnNlcnZlcnMudmFsdWVzKCkpIG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHR0aGlzLm9ic2VydmVycy5jbGVhcigpO1xuXHRcdHRoaXMuYXBwID0gbnVsbDtcblx0XHR0aGlzLnN0b3JlID0gbnVsbDtcblx0fVxuXG5cdC8qKiBcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdTYyNDBcdTY3MDkgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdUZGMDhcdTUyMDdcdTYzNjJcdTY1ODdcdTRFRjYvXHU1RTAzXHU1QzQwXHU1M0Q4XHU1MzE2L1x1NjU3MFx1NjM2RVx1NTNEOFx1NTMxNlx1NjVGNlx1OEMwM1x1NzUyOFx1RkYwOVx1MzAwMiAqL1xuXHRzY2FuUGFuZWxzKCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGlmICghYXBwKSByZXR1cm47XG5cdFx0Zm9yIChjb25zdCBsZWFmIG9mIGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwib3V0bGluZVwiKSkge1xuXHRcdFx0Y29uc3QgY29udGFpbmVyID0gbGVhZi52aWV3Py5jb250YWluZXJFbDtcblx0XHRcdGlmICghY29udGFpbmVyKSBjb250aW51ZTtcblx0XHRcdHRoaXMuZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyKTtcblx0XHRcdHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdH1cblx0XHR0aGlzLnN3ZWVwRGV0YWNoZWQoKTtcblx0fVxuXG5cdHByaXZhdGUgZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLm9ic2VydmVycy5oYXMoY29udGFpbmVyKSkgcmV0dXJuO1xuXHRcdGxldCBzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRjb25zdCBvYnNlcnZlciA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKCgpID0+IHtcblx0XHRcdC8vIFx1NTQwOFx1NUU3Nlx1NEUwMFx1OEY2RSBET00gXHU2Mjk2XHU1MkE4XHU0RTNBXHU0RTAwXHU2QjIxXHU5MUNEXHU2MjZCXHUzMDAyXG5cdFx0XHRpZiAoc2NoZWR1bGVkKSByZXR1cm47XG5cdFx0XHRzY2hlZHVsZWQgPSB0cnVlO1xuXHRcdFx0c2V0VGltZW91dCgoKSA9PiB7XG5cdFx0XHRcdHNjaGVkdWxlZCA9IGZhbHNlO1xuXHRcdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkICE9PSBmYWxzZSkgdGhpcy5jb2xvclBhbmVsKGNvbnRhaW5lcik7XG5cdFx0XHR9LCAxNTApO1xuXHRcdH0pO1xuXHRcdG9ic2VydmVyLm9ic2VydmUoY29udGFpbmVyLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KTtcblx0XHR0aGlzLm9ic2VydmVycy5zZXQoY29udGFpbmVyLCBvYnNlcnZlcik7XG5cdH1cblxuXHRwcml2YXRlIHN3ZWVwRGV0YWNoZWQoKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBbY29udGFpbmVyLCBvYnNlcnZlcl0gb2YgdGhpcy5vYnNlcnZlcnMpIHtcblx0XHRcdGlmIChjb250YWluZXIuaXNDb25uZWN0ZWQgPT09IGZhbHNlKSB7XG5cdFx0XHRcdG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHRcdFx0dGhpcy5vYnNlcnZlcnMuZGVsZXRlKGNvbnRhaW5lcik7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cblx0LyoqIFx1N0VEOVx1NTM1NVx1NEUyQSBvdXRsaW5lIFx1OTc2Mlx1Njc3Rlx1NzY4NFx1Njc2MVx1NzZFRVx1NEUwQVx1ODI3Mlx1MzAwMlx1NjI0MFx1NjcwOSBET00gXHU2N0U1XHU4QkUyXHU5MEZEXHU1MDVBXHU0RTg2XHU3RUQzXHU2Nzg0XHU5NjMyXHU1RkExXHUzMDAyICovXG5cdHByaXZhdGUgY29sb3JQYW5lbChjb250YWluZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG5cdFx0Y29uc3QgYXBwID0gdGhpcy5hcHA7XG5cdFx0Y29uc3Qgc3RvcmUgPSB0aGlzLnN0b3JlO1xuXHRcdGlmICghYXBwIHx8ICFzdG9yZSkgcmV0dXJuO1xuXHRcdGNvbnN0IHBhdGggPSBhcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKT8ucGF0aDtcblxuXHRcdGNvbnN0IGl0ZW1zID0gY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiLnRyZWUtaXRlbS1pbm5lclwiKTtcblx0XHRpZiAoaXRlbXMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRmb3IgKGNvbnN0IGlubmVyIG9mIGl0ZW1zKSB7XG5cdFx0XHQvLyBcdTRFMEFcdTgyNzJcdTc2RUVcdTY4MDdcdTkwMDkgaW5uZXIgXHU3Njg0XHU2NzAwXHU4RkQxXHU1M0VGXHU3NzQwXHU4MjcyXHU3OTU2XHU1MTQ4XHVGRjA4dHJlZS1pdGVtLXNlbGYgXHU0RjE4XHU1MTQ4XHVGRjA5XHUzMDAyXG5cdFx0XHQvLyBcdTRFMERcdTkwMDkgLnRyZWUtaXRlbVx1MjAxNFx1MjAxNFx1NUI4M1x1NjYyRlx1NUQ0Q1x1NTk1N1x1NUJCOVx1NTY2OFx1RkYwQ1x1NjdEM1x1ODI3Mlx1NEYxQVx1NkNFMlx1NTNDQVx1NUI1MFx1OTg3OVx1RkYxQlxuXHRcdFx0Ly8gXHU0RTVGXHU0RTBEXHU3RUQ5IGlubmVyIFx1NzZGNFx1NjNBNVx1NTJBMFx1N0M3Qlx1MjAxNFx1MjAxNENTUyBcdTUzRUFcdTVCOUFcdTRFNDlcdTRFODZcdTc5NTZcdTUxNDhcdTRFMjRcdTY3NjFcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdGNvbnN0IGhvc3QgPSBpbm5lci5jbG9zZXN0PEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0tc2VsZlwiKTtcblx0XHRcdGlmICghaG9zdCkgY29udGludWU7XG5cdFx0XHQvLyBcdTY1RTBcdTY3NjFcdTRFRjZcdTUxNDhcdTZFMDVcdTk2NjRcdTY1RTdcdTdDN0JcdUZGMUFcdTZFMDVcdTUzNTVcdTUyMjBcdTk2NjQvXHU2MzVGXHU1NzRGL1x1NTIwN1x1NjM2Mlx1NjU4N1x1NEVGNlx1NTQwRVx1RkYwQ1x1NjVFOVx1OTAwMFx1NEYxQVx1NzU1OVx1NEUwQlx1NkI4Qlx1NzU1OVx1OTg5Q1x1ODI3Mlx1MzAwMlxuXHRcdFx0aG9zdC5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGlmICghcGF0aCB8fCAhc3RvcmUuZGF0YVtwYXRoXSkgY29udGludWU7XG5cdFx0XHRjb25zdCB0ZXh0ID0gaW5uZXIudGV4dENvbnRlbnQgPz8gXCJcIjtcblx0XHRcdGNvbnN0IG5vcm1hbGl6ZWQgPSBub3JtYWxpemVIZWFkaW5nS2V5KHRleHQpO1xuXHRcdFx0aWYgKG5vcm1hbGl6ZWQubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0XHRjb3VudHMuc2V0KG5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdFx0Y29uc3QgZGVwdGggPSBzdG9yZS5sb29rdXBEZXB0aChwYXRoLCBub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBob3N0LmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxufVxuIiwgIi8qKlxuICogXHU4QkJFXHU3RjZFXHVGRjFBXHU3Q0JFXHU4QkZCL1x1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NS9cdTZERjFcdTRFM0JcdTk4OThcdTUyMDZcdTUyMkJcdUZGMDlcdUZGMENcdTRFRTUgQ1NTIFx1NTNEOFx1OTFDRlx1NkNFOFx1NTE2NSBib2R5XHVGRjBDXG4gKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTMwMDFcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTMwMDFcdTU5MjdcdTdFQjJcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTdFQzRcdTUzRDhcdTkxQ0ZcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcblxuLyoqIFx1OEJCRVx1N0Y2RVx1OTg3NVx1NEY5RFx1OEQ1Nlx1NzY4NFx1NjNEMlx1NEVGNlx1NTk1MVx1N0VBNlx1RkYxQW1haW4udHMgXHU3Njg0XHU2M0QyXHU0RUY2XHU3QzdCXHU1QjlFXHU3M0IwXHU1QjgzXHVGRjA4XHU5MDdGXHU1MTREXHU1RkFBXHU3M0FGXHU1QkZDXHU1MTY1XHVGRjA5XHUzMDAyICovXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aEhvc3Qge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3M7XG5cdHJlYWRvbmx5IHN0b3JlOiBEZXB0aFN0b3JlO1xuXHRzYXZlU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPjtcblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0RlcHRoU2V0dGluZ3Mge1xuXHRpbnRlbnNpdmVMaWdodDogc3RyaW5nO1xuXHRpbnRlbnNpdmVEYXJrOiBzdHJpbmc7XG5cdHNraW1MaWdodDogc3RyaW5nO1xuXHRza2ltRGFyazogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7XG5cdGludGVuc2l2ZUxpZ2h0OiBcIiNjOTJhMmFcIixcblx0aW50ZW5zaXZlRGFyazogXCIjZmY4Nzg3XCIsXG5cdHNraW1MaWdodDogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxuXHRza2ltRGFyazogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxufTtcblxuLyoqXG4gKiBcdTRGRERcdTVCODhcdTc2ODRcdTk4OUNcdTgyNzJcdTUwM0NcdTY4MjFcdTlBOENcdUZGMUFoZXhcdTMwMDFyZ2IoKS9oc2woKVx1MzAwMXZhcigtLXgpXHUzMDAxXHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHUzMDAyXG4gKiBcdTYyRDJcdTdFRERcdTVGMTVcdTUzRjcvXHU1MjA2XHU1M0Y3L1x1NUMxNlx1NjJFQ1x1NTNGNy9cdTgyQjFcdTYyRUNcdTUzRjcvXHU1M0NEXHU2NTlDXHU2NzYwXHU0RTBFXHU2Q0U4XHU5MUNBXHU3QjI2XHVGRjBDXHU5NjMyXHU2QjYyIENTUyBcdTZDRThcdTUxNjVcdTkwMDNcdTUxRkFcdTUzRDhcdTkxQ0ZcdTUwM0NcdTRFMEFcdTRFMEJcdTY1ODdcdTIwMTRcdTIwMTRcbiAqIGAvKmAgXHU0RjFBXHU2MjhBXHU2Q0U4XHU1MTY1XHU2ODM3XHU1RjBGXHU1NDBFXHU5NzYyXHU3Njg0XHU1OEYwXHU2NjBFXHU1NDFFXHU4RkRCXHU2Q0U4XHU5MUNBXHVGRjBDYG5vdC1hLWNvbG9yYCBcdThGRDlcdTdDN0JcdTU3ODNcdTU3M0VcdTUwM0NcdTRFNUZcdTRGMUFcdThGREJcdTY1ODdcdTRFRjZcdUZGMENcbiAqIFx1NEUyNFx1ODAwNVx1OTBGRFx1NjJFNlx1NEUwQlx1MzAwMlx1OTc1RVx1NUI1N1x1N0IyNlx1NEUzMlx1OEY5M1x1NTE2NVx1RkYwOFx1NjM1Rlx1NTc0Rlx1NzY4NCBkYXRhLmpzb25cdUZGMDlcdTc2RjRcdTYzQTVcdTYyRDJcdTdFRERcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUNvbG9yVmFsdWUodmFsdWU6IHVua25vd24pOiBib29sZWFuIHtcblx0aWYgKHR5cGVvZiB2YWx1ZSAhPT0gXCJzdHJpbmdcIikgcmV0dXJuIGZhbHNlO1xuXHRjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuXHRpZiAodi5sZW5ndGggPT09IDAgfHwgdi5sZW5ndGggPiA2NCkgcmV0dXJuIGZhbHNlO1xuXHRpZiAoL1tcIic7PD57fVxcXFxdLy50ZXN0KHYpKSByZXR1cm4gZmFsc2U7XG5cdGlmICgvXFwvXFwqfFxcKlxcLy8udGVzdCh2KSkgcmV0dXJuIGZhbHNlO1xuXHQvLyBcdTU0MDhcdTZDRDVcdTVGNjJcdTYwMDFcdTc2N0RcdTU0MERcdTUzNTVcdUZGMUEjaGV4XHUzMDAxcmdiKCkvaHNsKCkgXHU3QjQ5XHU1MUZEXHU2NTcwXHUzMDAxdmFyKClcdTMwMDFDU1MgXHU2ODA3XHU4QkM2XHU3QjI2XHUzMDAyXG5cdGlmICgvXiNbMC05YS1mQS1GXXszLDh9JC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXihyZ2J8cmdiYXxoc2x8aHNsYXxod2J8bGFifGxjaHxva2xhYnxva2xjaHxjb2xvcilcXChbXFxkXFxzLiwlKClhLXpBLVotXStcXCkkL2kudGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXnZhclxcKC0tW1xcdy1dKyhcXHMqLFxccypbXildKyk/XFwpJC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXlthLXpBLVpdKyQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuXHRyZXR1cm4gZmFsc2U7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdC8qKiBcdThCQkVcdTdGNkVcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTZFMzJcdTY3RDNcdTUzRDhcdTkxQ0ZcdUZGMDhcdTRFMERcdTkxQ0RcdTYzMDIgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdUZGMDlcdTMwMDIgKi9cblx0cmVmcmVzaCgpOiB2b2lkO1xuXHQvKiogXHU1Mzc4XHU4RjdEXHU2NUY2XHU3OUZCXHU5NjY0IDxzdHlsZT4gXHU1MTQzXHU3RDIwXHUzMDAyICovXG5cdGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuLyoqXG4gKiBcdTZDRThcdTUxNjUgYm9keSBcdTRGNUNcdTc1MjhcdTU3REZcdTc2ODQgQ1NTIFx1NTNEOFx1OTFDRlx1NUU3Nlx1OEZENFx1NTZERVx1NjNBN1x1NTIzNlx1NTNFNVx1NjdDNFx1MzAwMlxuICogXHU4QkJFXHU3RjZFXHU5NzVFXHU2Q0Q1XHU1MDNDXHU2NUY2XHU4QkU1XHU5ODc5XHU1NkRFXHU5MDAwXHU5RUQ4XHU4QkE0XHU4MjcyXHVGRjBDXHU0RTBEXHU4QkE5XHU5NTE5XHU4QkVGXHU3Njg0IENTUyBcdThGREJcdTUxNjVcdTY1ODdcdTY4NjNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb2xvclZhcmlhYmxlcyhcblx0Z2V0U2V0dGluZ3M6ICgpID0+IFJlYWRpbmdEZXB0aFNldHRpbmdzLFxuKTogQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdGNvbnN0IHN0eWxlRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3R5bGVcIik7XG5cdHN0eWxlRWwuaWQgPSBcInJlYWRpbmctZGVwdGgtY29sb3JzXCI7XG5cdGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGVFbCk7XG5cblx0Y29uc3QgcmVuZGVyID0gKCk6IHZvaWQgPT4ge1xuXHRcdGNvbnN0IHMgPSBnZXRTZXR0aW5ncygpO1xuXHRcdGNvbnN0IHBpY2sgPSAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IHN0cmluZyk6IHN0cmluZyA9PlxuXHRcdFx0aXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgPyB2YWx1ZS50cmltKCkgOiBmYWxsYmFjaztcblx0XHRzdHlsZUVsLnRleHRDb250ZW50ID0gW1xuXHRcdFx0YGJvZHkudGhlbWUtbGlnaHQgeyAtLXJkLWludGVuc2l2ZTogJHtwaWNrKHMuaW50ZW5zaXZlTGlnaHQsIERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltTGlnaHQsIERFRkFVTFRfU0VUVElOR1Muc2tpbUxpZ2h0KX07IH1gLFxuXHRcdFx0YGJvZHkudGhlbWUtZGFyayB7IC0tcmQtaW50ZW5zaXZlOiAke3BpY2socy5pbnRlbnNpdmVEYXJrLCBERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZURhcmspfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltRGFyaywgREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyayl9OyB9YCxcblx0XHRdLmpvaW4oXCJcXG5cIik7XG5cdH07XG5cdHJlbmRlcigpO1xuXG5cdHJldHVybiB7XG5cdFx0cmVmcmVzaDogcmVuZGVyLFxuXHRcdGRpc3Bvc2U6ICgpID0+IHtcblx0XHRcdHN0eWxlRWwucmVtb3ZlKCk7XG5cdFx0fSxcblx0fTtcbn1cblxuZXhwb3J0IGNsYXNzIFJlYWRpbmdEZXB0aFNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcblx0cHJpdmF0ZSBpbnZhbGlkTGlzdEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIGRhdGFTdGF0dXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSB1bnN1YnNjcmliZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cblx0Y29uc3RydWN0b3IoXG5cdFx0YXBwOiBBcHAsXG5cdFx0cHJpdmF0ZSByZWFkb25seSBwbHVnaW46IFJlYWRpbmdEZXB0aEhvc3QsXG5cdCkge1xuXHRcdC8vIFBsdWdpblNldHRpbmdUYWIgXHU5NzAwXHU4OTgxXHU3NzFGXHU1QjlFXHU3Njg0XHU2M0QyXHU0RUY2XHU1QjlFXHU0RjhCXHU1MDVBXHU2Q0U4XHU1MThDXHU5NTJFXHVGRjFCXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU4OTg2XHU3NkQ2XHU1QjgzXHU3Njg0XHU1MTY4XHU5MEU4XHU1QjU3XHU2QkI1XHUzMDAyXG5cdFx0Ly8gU0FGRVRZOiBSZWFkaW5nRGVwdGhQbHVnaW4gXHU3RUQzXHU2Nzg0XHU0RTBBXHU1NDBDXHU2NUY2XHU2RUUxXHU4REIzXHU0RTI0XHU4MDA1XHVGRjBDXHU2QjY0XHU1OTA0XHU0RUM1XHU1NzI4XHU3RjE2XHU4QkQxXHU2NzFGXHU2MjUzXHU5MDFBXHU3QzdCXHU1NzhCXHVGRjFCXG5cdFx0Ly8gXHU4RkQwXHU4ODRDXHU2NUY2XHU0RjIwXHU1MTY1XHU3Njg0XHU2QzM4XHU4RkRDXHU2NjJGXHU2M0QyXHU0RUY2XHU2NzJDXHU0RjUzXHVGRjBDXHU0RTBEXHU1M0VGXHU4MEZEXHU2NjJGXHU1M0VBXHU1QjlFXHU3M0IwXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU3Njg0XHU1MTc2XHU0RUQ2XHU1QkY5XHU4QzYxXHUzMDAyXG5cdFx0c3VwZXIoYXBwLCBwbHVnaW4gYXMgbmV2ZXIpO1xuXHR9XG5cblx0ZGlzcGxheSgpOiB2b2lkIHtcblx0XHRjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuXHRcdGNvbnRhaW5lckVsLmVtcHR5KCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IHRoaXMucGx1Z2luLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKSk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgyXCIsIHsgdGV4dDogXCJSZWFkaW5nIERlcHRoIFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiIH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgI2M5MmEyYVx1MzAwMlx1NjUyRlx1NjMwMSBoZXhcdTMwMDFyZ2IoKVx1MzAwMXZhcigtLXgpIFx1N0I0OSBDU1MgXHU5ODlDXHU4MjcyXHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0ID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodCk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTdDQkVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0ICNmZjg3ODdcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmspO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1XHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCB2YXIoLS10ZXh0LWZhaW50KVx1RkYwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1NzY4NFx1NUYzMVx1NTMxNlx1NjU4N1x1NjcyQ1x1ODI3Mlx1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLnNraW1MaWdodClcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodCA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgdmFyKC0tdGV4dC1mYWludClcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyaylcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmspXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrKTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NjA2Mlx1NTkwRFx1OUVEOFx1OEJBNFx1OTg5Q1x1ODI3MlwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTU2REJcdTk4NzlcdTk4OUNcdTgyNzJcdTUxNjhcdTkwRThcdTkxQ0RcdTdGNkVcdTRFM0FcdTlFRDhcdThCQTRcdTUwM0NcdTMwMDJcIilcblx0XHRcdC5hZGRCdXR0b24oKGJ1dHRvbikgPT5cblx0XHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTkxQ0RcdTdGNkVcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR0aGlzLmRpc3BsYXkoKTtcblx0XHRcdFx0fSksXG5cdFx0XHQpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XCIgfSk7XG5cdFx0dGhpcy5kYXRhU3RhdHVzRWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBpbnZhbGlkRGVwdGggPSB0aGlzLnBsdWdpbi5zdG9yZS5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdGlmIChpbnZhbGlkRGVwdGgubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3Qgd2FybiA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1zZXR0aW5ncy1lcnJvclwiIH0pO1xuXHRcdFx0d2Fybi5zZXRUZXh0KFxuXHRcdFx0XHRgXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU3Njg0XHU2REYxXHU1RUE2XHU1MDNDXHU0RTBEXHU2NjJGIGludGVuc2l2ZS9za2ltXHVGRjA4XHU2RTMyXHU2N0QzXHU0RTJEXHU4OEFCXHU1RkZEXHU3NTY1XHVGRjBDXHU0RkVFXHU1OTBEXHU2MkZDXHU1MTk5XHU1NDBFXHU4MUVBXHU1MkE4XHU3NTFGXHU2NTQ4XHVGRjA5XHVGRjFBXFxuYCArXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoLnNsaWNlKDAsIDEwKS5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQoaW52YWxpZERlcHRoLmxlbmd0aCA+IDEwID8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHtpbnZhbGlkRGVwdGgubGVuZ3RofSBcdTY3NjFgIDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIiB9KTtcblx0XHR0aGlzLmludmFsaWRMaXN0RWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBjbGVhbnVwUm93ID0gbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTRFQ0UgcmVhZGluZy1kZXB0aC5qc29uIFx1NEUyRFx1NTIyMFx1OTY2NFx1NEUwQVx1OTc2Mlx1NTIxN1x1NTFGQVx1NzY4NFx1NTE2OFx1OTBFOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHVGRjBDXHU0RTBEXHU1RjcxXHU1NENEXHU1MTc2XHU0RUQ2XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXCIpO1xuXHRcdGNsZWFudXBSb3cuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRidXR0b24uc2V0QnV0dG9uVGV4dChcIlx1NkUwNVx1NzQwNlwiKS5vbkNsaWNrKGFzeW5jICgpID0+IHtcblx0XHRcdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUuY2xlYW51cEludmFsaWRFbnRyaWVzKCk7XG5cdFx0XHRcdGlmICghcmVzdWx0Lm9rKSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NkUwNVx1NzQwNlx1NTkzMVx1OEQyNVwiKTtcblx0XHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5ub3RpZnkocmVzdWx0LmNoYW5nZWQgPyBcIlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NURGMlx1NkUwNVx1NzQwNlx1MzAwMlwiIDogXCJcdTZDQTFcdTY3MDlcdTk3MDBcdTg5ODFcdTZFMDVcdTc0MDZcdTc2ODRcdTY3NjFcdTc2RUVcdTMwMDJcIik7XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpO1xuXHRcdFx0fSksXG5cdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEJGNFx1NjYwRVwiIH0pO1xuXHRcdGNvbnN0IGhlbHAgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRoZWxwLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHR0ZXh0OiBcIlx1NkUwNVx1NTM1NVx1NEZERFx1NUI1OFx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZVx1RkYwOFx1N0NCRVx1OEJGQlx1RkYwOS8gc2tpbVx1RkYwOFx1NzU2NVx1OEJGQlx1RkYwOVx1MzAwMlx1NjgwN1x1OTg5OFx1NjUzOVx1NTQwRFx1NTQwRVx1Njc2MVx1NzZFRVx1ODFFQVx1NTJBOFx1NTkzMVx1NjU0OFx1NUU3Nlx1NTFGQVx1NzNCMFx1NTcyOFx1NEUwQVx1NjVCOVx1NTIxN1x1ODg2OFx1RkYxQlx1N0IxNFx1OEJCMFx1NjU4N1x1NEVGNlx1NjUzOVx1NTQwRC9cdTc5RkJcdTUyQThcdTY1RjZcdThERUZcdTVGODRcdTk1MkVcdTRGMUFcdTgxRUFcdTUyQThcdThEREZcdTk2OEZcdTMwMDJcIixcblx0XHR9KTtcblxuXHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0fVxuXG5cdHByaXZhdGUgYWRkU3dhdGNoKGlucHV0OiBIVE1MSW5wdXRFbGVtZW50LCBnZXRDb2xvcjogKCkgPT4gc3RyaW5nKTogdm9pZCB7XG5cdFx0Y29uc3Qgc3dhdGNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudChcInNwYW5cIik7XG5cdFx0c3dhdGNoLmNsYXNzTmFtZSA9IFwicmQtY29sb3ItcHJldmlld1wiO1xuXHRcdGNvbnN0IHBhaW50ID0gKCk6IHZvaWQgPT4ge1xuXHRcdFx0Y29uc3QgdmFsdWUgPSBnZXRDb2xvcigpLnRyaW0oKTtcblx0XHRcdHN3YXRjaC5zdHlsZS5iYWNrZ3JvdW5kID0gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgJiYgdmFsdWUuc3RhcnRzV2l0aChcIiNcIikgPyB2YWx1ZSA6IFwidHJhbnNwYXJlbnRcIjtcblx0XHR9O1xuXHRcdHBhaW50KCk7XG5cdFx0aW5wdXQuYWRkRXZlbnRMaXN0ZW5lcihcImlucHV0XCIsIHBhaW50KTtcblx0XHRpbnB1dC5pbnNlcnRBZGphY2VudEVsZW1lbnQoXCJhZnRlcmVuZFwiLCBzd2F0Y2gpO1xuXHR9XG5cblx0LyoqIFx1NkUzMlx1NjdEM1x1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1NEUwRVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTIxN1x1ODg2OFx1RkYwOFx1OTY4RiBzdG9yZSBcdTUzRDhcdTUzMTZcdTgxRUFcdTUyQThcdTUyMzdcdTY1QjBcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZW5kZXJEYXRhU2VjdGlvbigpOiB2b2lkIHtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMucGx1Z2luLnN0b3JlO1xuXHRcdGlmICh0aGlzLmRhdGFTdGF0dXNFbCkge1xuXHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0Y29uc3QgZXJyID0gdGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHRcdGVyci5zZXRUZXh0KFxuXHRcdFx0XHRcdGByZWFkaW5nLWRlcHRoLmpzb24gXHU2NUUwXHU2Q0Q1XHU4OUUzXHU2NzkwXHVGRjFBJHtzdG9yZS5sb2FkRXJyb3J9XFxuYCArXG5cdFx0XHRcdFx0XHRcIlx1NjNEMlx1NEVGNlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1OEJFNVx1NjU4N1x1NEVGNlx1RkYwQ1x1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NTQwRVx1OTFDRFx1NjVCMFx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1MzAwMlwiLFxuXHRcdFx0XHQpO1xuXHRcdFx0fSBlbHNlIGlmICghc3RvcmUuZXhpc3RzT25EaXNrKSB7XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1QzFBXHU0RTBEXHU1QjU4XHU1NzI4XHUyMDE0XHUyMDE0XHU5OTk2XHU2QjIxXHU0RjdGXHU3NTI4XHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MjE2XHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU2NUY2XHU0RjFBXHU4MUVBXHU1MkE4XHU1MjFCXHU1RUZBXHUzMDAyXCIsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGV0IGZpbGVzID0gMDtcblx0XHRcdFx0bGV0IGVudHJpZXMgPSAwO1xuXHRcdFx0XHRmb3IgKGNvbnN0IHZhbHVlIG9mIE9iamVjdC52YWx1ZXMoc3RvcmUuZGF0YSkgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5bXSkge1xuXHRcdFx0XHRcdGZpbGVzKys7XG5cdFx0XHRcdFx0ZW50cmllcyArPSBPYmplY3Qua2V5cyh2YWx1ZSkubGVuZ3RoO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogYFx1NURGMlx1NTJBMFx1OEY3RFx1RkYxQSR7ZmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNlx1MzAwMSR7ZW50cmllc30gXHU2NzYxXHU1MjEyXHU1MjA2XHUzMDAyYCxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0aGlzLmludmFsaWRMaXN0RWwpIHtcblx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdUZGMDhcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTYzNUZcdTU3NEZcdTY3MUZcdTk1RjRcdTRFMERcdTUyMjRcdTVCOUFcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgaW52YWxpZCA9IHN0b3JlLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1NkNBMVx1NjcwOVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1MzAwMlwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IGVudHJ5IG9mIGludmFsaWQpIHtcblx0XHRcdFx0Y29uc3Qgcm93ID0gdGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1pbnZhbGlkLWVudHJ5XCIgfSk7XG5cdFx0XHRcdGNvbnN0IHJlYXNvbiA9IGVudHJ5LnJlYXNvbiA9PT0gXCJtaXNzaW5nLWZpbGVcIiA/IFwiXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XCIgOiBcIlx1NjgwN1x1OTg5OFx1NEUwRFx1NUI1OFx1NTcyOFwiO1xuXHRcdFx0XHRyb3cuc2V0VGV4dChgJHtlbnRyeS5wYXRofSA6OiAke2VudHJ5LmtleX1cdUZGMDgke2VudHJ5LmRlcHRofVx1RkYwQyR7cmVhc29ufVx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdGhpZGUoKTogdm9pZCB7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IG51bGw7XG5cdH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBS0EsSUFBQUEsbUJBQTJEOzs7QUNDM0QsbUJBQXlEO0FBRXpELGtCQUFtRDs7O0FDUzVDLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELFNBQU8sRUFBRSxRQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUs7QUFDcEM7QUFRTyxTQUFTLG9CQUFvQixHQUFtQjtBQUN0RCxNQUFJLE1BQU07QUFDVixXQUFTLE9BQU8sR0FBRyxPQUFPLEdBQUcsUUFBUTtBQUNwQyxVQUFNLE9BQU87QUFDYixVQUFNLElBRUosUUFBUSwyQkFBMkIsSUFBSSxFQUN2QyxRQUFRLDBCQUEwQixJQUFJLEVBRXRDLFFBQVEsMkJBQTJCLElBQUksRUFFdkMsUUFBUSxpQkFBaUIsSUFBSSxFQUU3QixRQUFRLHdCQUF3QixJQUFJLEVBQ3BDLFFBQVEsb0JBQW9CLElBQUksRUFDaEMsUUFBUSxnQkFBZ0IsSUFBSSxFQUM1QixRQUFRLGtCQUFrQixJQUFJLEVBQzlCLFFBQVEsZ0JBQWdCLElBQUksRUFDNUIsUUFBUSwrQkFBK0IsSUFBSSxFQUUzQyxRQUFRLGdCQUFnQixJQUFJLEVBQzVCLFFBQVEsZ0JBQWdCLElBQUk7QUFDOUIsUUFBSSxRQUFRLEtBQU07QUFBQSxFQUNuQjtBQUNBLFNBQU87QUFDUjtBQUdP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
