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
      rawLine: row.heading.rawLine,
      lineWithoutTag: row.heading.rawLine.replace(/[ \t]+#(?:精读|略读)[ \t]*$/, "")
    });
  }
  return hits;
}
function computeMigrationKeyRemaps(content, existingKeys, migrationWriteKeys) {
  const pre = scanMarkdownHeadings(content);
  const preNorms = new Set(pre.map((h) => h.normalized));
  const post = scanCleanHeadings(content);
  const remaps = [];
  for (const oldKey of existingKeys) {
    if (migrationWriteKeys.has(oldKey)) continue;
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
    const postRow = post.find((row) => row.heading.line === targetLine);
    if (!postRow) continue;
    const newKey = entryKeyFor(postRow.cleanNormalized, postRow.occurrence);
    if (newKey !== oldKey) remaps.push({ oldKey, newKey });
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
  const suffixRe = /^(.*?)#(\d+)$/;
  for (const filePath of files) {
    const fileHits = hits.filter((h) => h.path === filePath);
    const content = contentsByPath.get(filePath);
    if (typeof content !== "string") continue;
    const literalNorms = new Set(
      scanCleanHeadings(content).map((row) => row.cleanNormalized)
    );
    for (const hit of fileHits) {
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
    const collisionKeys = new Set(
      this.scan.collisions.map((c) => `${c.path}${c.key}`)
    );
    const migratable = this.scan.hits.filter(
      (hit) => !collisionKeys.has(`${hit.path}${hit.key}`)
    );
    const preEdits = migratable.map((hit) => ({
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
    const remapSummary = await this.remapExistingKeys(apply);
    if (remapSummary) lines.push(remapSummary);
    return lines.join("\n");
  }
  /**
   * 键重映射（reviewer Blocker：迁移改变文本世界后，既有手工键会错位）。
   * 标签删除完成后，按执行时的新鲜内容把受影响的既有键改指正确标题。
   */
  async remapExistingKeys(apply) {
    var _a;
    const remapEdits = [];
    for (const [path, content] of apply.freshContents) {
      const existing = this.plugin.store.data[path];
      if (!existing) continue;
      const writeKeys = new Set(
        this.scan.hits.filter((h) => h.path === path).map((h) => h.key)
      );
      const remaps = computeMigrationKeyRemaps(content, Object.keys(existing), writeKeys);
      for (const remap of remaps) {
        const depth = asDepth(existing[remap.oldKey]);
        if (!depth) continue;
        if (writeKeys.has(remap.newKey)) continue;
        remapEdits.push({ path, key: remap.oldKey, depth: null });
        remapEdits.push({ path, key: remap.newKey, depth });
      }
    }
    if (remapEdits.length === 0) return null;
    const remapped = await this.plugin.store.mutate(remapEdits);
    if (!remapped.ok) {
      return `\u26A0 \u65E2\u6709\u952E\u91CD\u6620\u5C04\u5931\u8D25\uFF1A${(_a = remapped.error) != null ? _a : "\u672A\u77E5\u9519\u8BEF"}\uFF08\u4E0D\u5F71\u54CD\u8FC1\u79FB\u672C\u4F53\uFF09`;
    }
    return `\u65E2\u6709\u952E\u91CD\u6620\u5C04\uFF1A${remapEdits.length / 2} \u6761\u5DF2\u8DDF\u968F\u65B0\u6587\u672C \u2713`;
  }
  onClose() {
    this.contentEl.empty();
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsic3JjL21haW4udHMiLCAic3JjL2NtLWV4dGVuc2lvbi50cyIsICJzcmMvY29yZS50cyIsICJzcmMvbWFya2Rvd24tc2Nhbi50cyIsICJzcmMvZGF0YS1zdG9yZS50cyIsICJzcmMvbWlncmF0aW9uLnRzIiwgInNyYy9vdXRsaW5lLnRzIiwgInNyYy9zZXR0aW5ncy50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiByZWFkaW5nLWRlcHRoIFx1NjNEMlx1NEVGNlx1NTE2NVx1NTNFM1x1RkYxQVx1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NjNBNVx1N0VCRlx1MzAwMVx1NEUwOVx1NTkwNFx1NkUzMlx1NjdEM1x1NEUwQVx1ODI3MlxuICogXHVGRjA4XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGL1x1N0YxNlx1OEY5MVx1NkEyMVx1NUYwRiBMaXZlIFByZXZpZXcvXHU1OTI3XHU3RUIyXHVGRjA5XHUzMDAxXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAxXHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHUzMDAxXHU4QkJFXHU3RjZFXHU5ODc1XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRWRpdG9yIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgeyBNYXJrZG93blZpZXcsIE1vZGFsLCBOb3RpY2UsIFBsdWdpbiwgVEZpbGUgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRWRpdG9yVmlldyB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgeyByZERhdGFWZXJzaW9uRWZmZWN0LCByZEludmFsaWRhdGVQYXRoRWZmZWN0LCByZWFkaW5nRGVwdGhFeHRlbnNpb24gfSBmcm9tIFwiLi9jbS1leHRlbnNpb25cIjtcbmltcG9ydCB7IERBVEFfRklMRSwgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBhc0RlcHRoLCBkaWZmU2NhbkFnYWluc3REYXRhLCBub3JtYWxpemVIZWFkaW5nS2V5LCBub3JtYWxpemVXaGl0ZXNwYWNlIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgY29tcHV0ZU1pZ3JhdGlvbktleVJlbWFwcywgc2NhbkF0eExpbmVzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuaW1wb3J0IHsgcmVtb3ZlVGFnc1dpdGhCYWNrdXAsIHNjYW5WYXVsdEZvck1pZ3JhdGlvbiB9IGZyb20gXCIuL21pZ3JhdGlvblwiO1xuaW1wb3J0IHR5cGUgeyBNaWdyYXRpb25BcHBseVJlc3VsdCwgTWlncmF0aW9uU2NhbiB9IGZyb20gXCIuL21pZ3JhdGlvblwiO1xuaW1wb3J0IHsgT3V0bGluZUNvbG9yZXIgfSBmcm9tIFwiLi9vdXRsaW5lXCI7XG5pbXBvcnQgdHlwZSB7IENvbG9yVmFyaWFibGVIYW5kbGUsIFJlYWRpbmdEZXB0aFNldHRpbmdzIH0gZnJvbSBcIi4vc2V0dGluZ3NcIjtcbmltcG9ydCB7XG5cdERFRkFVTFRfU0VUVElOR1MsXG5cdGluc3RhbGxDb2xvclZhcmlhYmxlcyxcblx0UmVhZGluZ0RlcHRoU2V0dGluZ1RhYixcbn0gZnJvbSBcIi4vc2V0dGluZ3NcIjtcblxuY29uc3QgREVQVEhfTEFCRUw6IFJlY29yZDxEZXB0aCwgc3RyaW5nPiA9IHsgaW50ZW5zaXZlOiBcIlx1N0NCRVx1OEJGQlwiLCBza2ltOiBcIlx1NzU2NVx1OEJGQlwiIH07XG5cbmludGVyZmFjZSBFZGl0b3JXaXRoQ20gZXh0ZW5kcyBFZGl0b3Ige1xuXHRjbT86IEVkaXRvclZpZXc7XG59XG5cbi8qKlxuICogXHU2ODA3XHU5ODk4XHU1MTQzXHU3RDIwXHU3Njg0IG9jY3VycmVuY2UgXHU4OUUzXHU2NzkwXHVGRjFBXHU0RjE4XHU1MTQ4IGRhdGEtbGluZSBcdTIxOTQgbWV0YWRhdGFDYWNoZSBcdTg4NENcdTUzRjdcdTg4NjhcdUZGMDhcdTY1RTBcdTcyQjZcdTYwMDFcdTdDQkVcdTc4NkVcdTUwM0NcdUZGMDlcdUZGMENcbiAqIFx1N0YzQVx1NTkzMVx1NjVGNlx1OTAwMFx1NTMxNlx1NTIzMCBjaHVuayBcdTUxODVcdThCQTFcdTY1NzBcdTMwMDJcbiAqL1xuZnVuY3Rpb24gcmVzb2x2ZU9jY3VycmVuY2UoXG5cdGhlYWRpbmc6IEhUTUxFbGVtZW50LFxuXHRvY2N1cnJlbmNlQnlMaW5lOiBNYXA8bnVtYmVyLCBudW1iZXI+IHwgbnVsbCxcblx0ZmFsbGJhY2s6IE1hcDxIVE1MRWxlbWVudCwgbnVtYmVyPixcbik6IG51bWJlciB7XG5cdGNvbnN0IHJhd0xpbmUgPSBoZWFkaW5nLmdldEF0dHJpYnV0ZShcImRhdGEtbGluZVwiKTtcblx0aWYgKHJhd0xpbmUgIT09IG51bGwpIHtcblx0XHRjb25zdCBsaW5lID0gcGFyc2VJbnQocmF3TGluZSwgMTApO1xuXHRcdGlmICghTnVtYmVyLmlzTmFOKGxpbmUpICYmIG9jY3VycmVuY2VCeUxpbmU/LmhhcyhsaW5lKSkge1xuXHRcdFx0cmV0dXJuIG9jY3VycmVuY2VCeUxpbmUuZ2V0KGxpbmUpID8/IDE7XG5cdFx0fVxuXHR9XG5cdHJldHVybiBmYWxsYmFjay5nZXQoaGVhZGluZykgPz8gMTtcbn1cblxuLyoqIFx1NjVFMCBkYXRhLWxpbmUgLyBcdTY1RTBcdTdGMTNcdTVCNThcdTczQUZcdTU4ODNcdUZGMDhcdTVENENcdTUxNjVcdTU3NTcvaG92ZXIgXHU5ODg0XHU4OUM4XHVGRjA5XHU3Njg0XHU5MDAwXHU1MzE2XHU2NUI5XHU2ODQ4XHVGRjFBY2h1bmsgXHU1MTg1XHU2MzA5IERPTSBcdTVFOEZcdThCQTFcdTY1NzBcdTMwMDIgKi9cbmZ1bmN0aW9uIGNodW5rTG9jYWxPY2N1cnJlbmNlcyhlbDogSFRNTEVsZW1lbnQpOiBNYXA8SFRNTEVsZW1lbnQsIG51bWJlcj4ge1xuXHRjb25zdCBvY2N1cnJlbmNlT2YgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBudW1iZXI+KCk7XG5cdGNvbnN0IGNvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cdGZvciAoY29uc3QgaCBvZiBlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcImgxLCBoMiwgaDMsIGg0LCBoNSwgaDZcIikpIHtcblx0XHRjb25zdCB0ZXh0ID0gbm9ybWFsaXplV2hpdGVzcGFjZShoLnRleHRDb250ZW50ID8/IFwiXCIpO1xuXHRcdGNvbnN0IG4gPSAoY291bnRzLmdldCh0ZXh0KSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldCh0ZXh0LCBuKTtcblx0XHRvY2N1cnJlbmNlT2Yuc2V0KGgsIG4pO1xuXHR9XG5cdHJldHVybiBvY2N1cnJlbmNlT2Y7XG59XG5cbi8qKlxuICogXHU1QjlBXHU0RjREXHUzMDBDXHU1MTQ5XHU2ODA3XHU2MjQwXHU1NzI4XHU3QUUwXHU4MjgyXHUzMDBEXHU3Njg0XHU2ODA3XHU5ODk4XHVGRjFBXHU1MTY4XHU2NTg3XHU2MjZCXHU2M0NGXHU1NDBFXHU1M0Q2XHU1MTQ5XHU2ODA3XHU4ODRDXHU0RTRCXHU1MjREXHVGRjA4XHU1NDJCXHVGRjA5XHU3Njg0XHU2NzAwXHU1NDBFXHU0RTAwXHU0RTJBIEFUWCBcdTY4MDdcdTk4OThcdUZGMENcbiAqIG9jY3VycmVuY2UgXHU2MzA5XHU1MTY4XHU2NTg3XHU4QkExXHU2NTcwXHVGRjA4XHU1MTQ5XHU2ODA3XHU1NDBFXHU5NzYyXHU1M0VGXHU4MEZEXHU4RkQ4XHU2NzA5XHU1NDBDXHU2NTg3XHU2NzJDXHU2ODA3XHU5ODk4XHVGRjA5XHUzMDAyXG4gKi9cbmZ1bmN0aW9uIGxvY2F0ZVNlY3Rpb25IZWFkaW5nKFxuXHRjb250ZW50OiBzdHJpbmcsXG5cdGN1cnNvckxpbmU6IG51bWJlcixcbik6IHsgdGFyZ2V0OiBSZXR1cm5UeXBlPHR5cGVvZiBzY2FuQXR4TGluZXM+W251bWJlcl07IG9jY3VycmVuY2U6IG51bWJlciB9IHwgbnVsbCB7XG5cdGNvbnN0IGxpbmVzID0gY29udGVudC5zcGxpdChcIlxcblwiKTtcblx0Y29uc3QgYWxsID0gc2NhbkF0eExpbmVzKGxpbmVzLmxlbmd0aCwgKGkpID0+IGxpbmVzW2ldKTtcblx0bGV0IHRhcmdldDogKHR5cGVvZiBhbGwpW251bWJlcl0gfCBudWxsID0gbnVsbDtcblx0Zm9yIChjb25zdCBoIG9mIGFsbCkge1xuXHRcdGlmIChoLmxpbmUgPiBjdXJzb3JMaW5lKSBicmVhaztcblx0XHR0YXJnZXQgPSBoO1xuXHR9XG5cdGlmICghdGFyZ2V0KSByZXR1cm4gbnVsbDtcblx0bGV0IG9jY3VycmVuY2UgPSAwO1xuXHRmb3IgKGNvbnN0IGggb2YgYWxsKSB7XG5cdFx0aWYgKGgubm9ybWFsaXplZCA9PT0gdGFyZ2V0Lm5vcm1hbGl6ZWQpIG9jY3VycmVuY2UrKztcblx0XHRpZiAoaCA9PT0gdGFyZ2V0KSBicmVhaztcblx0fVxuXHRyZXR1cm4geyB0YXJnZXQsIG9jY3VycmVuY2U6IE1hdGgubWF4KG9jY3VycmVuY2UsIDEpIH07XG59XG5cblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgUmVhZGluZ0RlcHRoUGx1Z2luIGV4dGVuZHMgUGx1Z2luIHtcblx0c2V0dGluZ3M6IFJlYWRpbmdEZXB0aFNldHRpbmdzID0geyAuLi5ERUZBVUxUX1NFVFRJTkdTIH07XG5cdHJlYWRvbmx5IHN0b3JlID0gbmV3IERlcHRoU3RvcmUodGhpcy5hcHApO1xuXHRwcml2YXRlIHJlYWRvbmx5IG91dGxpbmUgPSBuZXcgT3V0bGluZUNvbG9yZXIoKTtcblx0cHJpdmF0ZSBjb2xvclZhcmlhYmxlczogQ29sb3JWYXJpYWJsZUhhbmRsZSB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIHJlbG9hZFRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRUaW1lb3V0PiB8IG51bGwgPSBudWxsO1xuXG5cdG5vdGlmeShtZXNzYWdlOiBzdHJpbmcpOiB2b2lkIHtcblx0XHRuZXcgTm90aWNlKG1lc3NhZ2UpO1xuXHR9XG5cblx0YXN5bmMgb25sb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGF3YWl0IHRoaXMubG9hZFNldHRpbmdzKCk7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcyA9IGluc3RhbGxDb2xvclZhcmlhYmxlcygoKSA9PiB0aGlzLnNldHRpbmdzKTtcblxuXHRcdGF3YWl0IHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0dGhpcy5zdG9yZS5vbkNoYW5nZSgoKSA9PiB0aGlzLnJlZnJlc2hBbGwoKSk7XG5cblx0XHR0aGlzLnJlZ2lzdGVyRWRpdG9yRXh0ZW5zaW9uKFxuXHRcdFx0cmVhZGluZ0RlcHRoRXh0ZW5zaW9uKHtcblx0XHRcdFx0bG9va3VwRGVwdGg6IChwYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKSA9PiB0aGlzLnN0b3JlLmxvb2t1cERlcHRoKHBhdGgsIHRleHQsIG9jY3VycmVuY2UpLFxuXHRcdFx0XHRwYXRoRm9yVmlldzogKHZpZXcpID0+IHRoaXMucGF0aEZvclZpZXcodmlldyksXG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3Rlck1hcmtkb3duUG9zdFByb2Nlc3NvcigoZWwsIGN0eCkgPT4gdGhpcy5jb2xvclByZXZpZXdIZWFkaW5ncyhlbCwgY3R4LnNvdXJjZVBhdGgpKTtcblxuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwibW9kaWZ5XCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRlbHNlIGlmIChmaWxlIGluc3RhbmNlb2YgVEZpbGUpIHRoaXMuc3RvcmUuaW52YWxpZGF0ZU5vcm1zKGZpbGUucGF0aCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLnZhdWx0Lm9uKFwiZGVsZXRlXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmIChmaWxlLnBhdGggPT09IERBVEFfRklMRSkgdGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC52YXVsdC5vbihcInJlbmFtZVwiLCAoZmlsZSwgb2xkUGF0aCkgPT4ge1xuXHRcdFx0XHRpZiAoZmlsZS5wYXRoID09PSBEQVRBX0ZJTEUgfHwgb2xkUGF0aCA9PT0gREFUQV9GSUxFKSB7XG5cdFx0XHRcdFx0dGhpcy5zY2hlZHVsZVJlbG9hZCgpO1xuXHRcdFx0XHRcdHJldHVybjtcblx0XHRcdFx0fVxuXHRcdFx0XHR0aGlzLnN0b3JlLmludmFsaWRhdGVOb3JtcyhvbGRQYXRoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVuYW1lUGF0aChvbGRQYXRoLCBmaWxlLnBhdGgpLnRoZW4oXG5cdFx0XHRcdFx0KHJlc3VsdCkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFyZXN1bHQub2sgJiYgcmVzdWx0LmVycm9yKSB7XG5cdFx0XHRcdFx0XHRcdHRoaXMubm90aWZ5KGBcdTZFMDVcdTUzNTVcdThERUZcdTVGODRcdTk1MkVcdTY2RjRcdTY1QjBcdTU5MzFcdThEMjVcdUZGMUEke3Jlc3VsdC5lcnJvcn1gKTtcblx0XHRcdFx0XHRcdH1cblx0XHRcdFx0XHR9LFxuXHRcdFx0XHRcdChlKSA9PiB7XG5cdFx0XHRcdFx0XHQvLyBJTyBcdTVDNDJcdTVGMDJcdTVFMzhcdUZGMDhleGlzdHMvcmVhZC93cml0ZSBcdTYyRDJcdTdFRERcdUZGMDlcdTRFNUZcdTg5ODFcdTg0M0RcdTUyMzBcdTc1MjhcdTYyMzdcdTUzRUZcdTg5QzFcdTc2ODRcdTkwMUFcdTc3RTVcdUZGMENcblx0XHRcdFx0XHRcdC8vIFx1NEUwRFx1ODBGRFx1NjIxMFx1NEUzQVx1NjcyQVx1NTkwNFx1NzQwNlx1NzY4NCBQcm9taXNlIHJlamVjdGlvblx1MzAwMlxuXHRcdFx0XHRcdFx0dGhpcy5ub3RpZnkoYFx1NkUwNVx1NTM1NVx1OERFRlx1NUY4NFx1OTUyRVx1NjZGNFx1NjVCMFx1NTkzMVx1OEQyNVx1RkYxQSR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9YCk7XG5cdFx0XHRcdFx0fSxcblx0XHRcdFx0KTtcblx0XHRcdH0pLFxuXHRcdCk7XG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAudmF1bHQub24oXCJjcmVhdGVcIiwgKGZpbGUpID0+IHtcblx0XHRcdFx0aWYgKGZpbGUucGF0aCA9PT0gREFUQV9GSUxFKSB0aGlzLnNjaGVkdWxlUmVsb2FkKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXHRcdHRoaXMucmVnaXN0ZXJFdmVudChcblx0XHRcdHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUub24oXCJjaGFuZ2VkXCIsIChmaWxlKSA9PiB7XG5cdFx0XHRcdGlmICghKGZpbGUgaW5zdGFuY2VvZiBURmlsZSkpIHJldHVybjtcblx0XHRcdFx0dGhpcy5zdG9yZS5pbnZhbGlkYXRlTm9ybXMoZmlsZS5wYXRoKTtcblx0XHRcdFx0Ly8gXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU1M0Q4XHU1MzE2XHU0RjFBXHU2NTM5XHU1M0Q4XHU5NTJFXHU4OUUzXHU2NzkwXHVGRjA4I04gXHU1NDBFXHU3RjAwXHU0RjlEXHU2MzZFXHVGRjA5XHVGRjBDXHU2QjYzXHU1NzI4XHU2NjNFXHU3OTNBXHU3Njg0XHU4OEM1XHU5OTcwXG5cdFx0XHRcdC8vIFx1NEUwRVx1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1Nzc0MFx1ODI3Mlx1OTBGRFx1ODk4MVx1OTFDRFx1NUVGQVx1RkYxQmRvY0NoYW5nZWQgXHU2NzJDXHU4RUFCXHU0RjFBXHU4OUU2XHU1M0QxIENNIFx1OTFDRFx1NUVGQVx1RkYwQ1xuXHRcdFx0XHQvLyBcdThGRDlcdTkxQ0NcdTRFM0JcdTg5ODFcdTg5ODZcdTc2RDZcdTMwMENcdTY0QTRcdTk1MDAvXHU1OTE2XHU5MEU4XHU0RkVFXHU2NTM5XHUzMDBEXHU3QjQ5XHU0RTBEXHU3RUNGXHU3RjE2XHU4RjkxXHU1NjY4XHU3Njg0XHU4REVGXHU1Rjg0XHUzMDAyXG5cdFx0XHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHRcdFx0dGhpcy5yZXJlbmRlclByZXZpZXdzKCk7XG5cdFx0XHRcdHRoaXMub3V0bGluZS5zY2FuUGFuZWxzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5yZWdpc3RlckV2ZW50KFxuXHRcdFx0dGhpcy5hcHAud29ya3NwYWNlLm9uKFwiYWN0aXZlLWxlYWYtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJsYXlvdXQtY2hhbmdlXCIsICgpID0+IHtcblx0XHRcdFx0dGhpcy5vdXRsaW5lLnNjYW5QYW5lbHMoKTtcblx0XHRcdFx0dGhpcy5pbnZhbGlkYXRlQ21QYXRocygpO1xuXHRcdFx0fSksXG5cdFx0KTtcblx0XHR0aGlzLnJlZ2lzdGVyRXZlbnQoXG5cdFx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub24oXCJmaWxlLW9wZW5cIiwgKCkgPT4ge1xuXHRcdFx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHRcdFx0XHR0aGlzLmludmFsaWRhdGVDbVBhdGhzKCk7XG5cdFx0XHR9KSxcblx0XHQpO1xuXG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcInRvZ2dsZS1yZWFkaW5nLWRlcHRoXCIsXG5cdFx0XHRuYW1lOiBcIlx1NTIwN1x1NjM2Mlx1NUY1M1x1NTI0RFx1NjgwN1x1OTg5OFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiLFxuXHRcdFx0Y2hlY2tDYWxsYmFjazogKGNoZWNraW5nKSA9PiB7XG5cdFx0XHRcdGNvbnN0IHZpZXcgPSB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0QWN0aXZlVmlld09mVHlwZShNYXJrZG93blZpZXcpO1xuXHRcdFx0XHRpZiAoIXZpZXcpIHJldHVybiBmYWxzZTtcblx0XHRcdFx0aWYgKCFjaGVja2luZykgdm9pZCB0aGlzLnRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXcpO1xuXHRcdFx0XHRyZXR1cm4gdHJ1ZTtcblx0XHRcdH0sXG5cdFx0fSk7XG5cdFx0dGhpcy5hZGRDb21tYW5kKHtcblx0XHRcdGlkOiBcIm1pZ3JhdGUtaGVhZGluZy10YWdzXCIsXG5cdFx0XHRuYW1lOiBcIlx1OEZDMVx1NzlGQiAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU1MjMwXHU2RTA1XHU1MzU1XCIsXG5cdFx0XHRjYWxsYmFjazogKCkgPT4gdm9pZCB0aGlzLnJ1bk1pZ3JhdGlvbigpLFxuXHRcdH0pO1xuXG5cdFx0dGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBSZWFkaW5nRGVwdGhTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cblx0XHR0aGlzLmFwcC53b3Jrc3BhY2Uub25MYXlvdXRSZWFkeSgoKSA9PiB7XG5cdFx0XHR0aGlzLm91dGxpbmUuYXR0YWNoKHRoaXMuYXBwLCB0aGlzLnN0b3JlKTtcblx0XHRcdHRoaXMucmVmcmVzaEFsbCgpO1xuXHRcdH0pO1xuXHR9XG5cblx0b251bmxvYWQoKTogdm9pZCB7XG5cdFx0dGhpcy5jb2xvclZhcmlhYmxlcz8uZGlzcG9zZSgpO1xuXHRcdHRoaXMub3V0bGluZS5kZXRhY2goKTtcblx0XHRpZiAodGhpcy5yZWxvYWRUaW1lciAhPT0gbnVsbCkgY2xlYXJUaW1lb3V0KHRoaXMucmVsb2FkVGltZXIpO1xuXHR9XG5cblx0YXN5bmMgbG9hZFNldHRpbmdzKCk6IFByb21pc2U8dm9pZD4ge1xuXHRcdHRoaXMuc2V0dGluZ3MgPSB7XG5cdFx0XHQuLi5ERUZBVUxUX1NFVFRJTkdTLFxuXHRcdFx0Li4uKChhd2FpdCB0aGlzLmxvYWREYXRhKCkpIGFzIFBhcnRpYWw8UmVhZGluZ0RlcHRoU2V0dGluZ3M+IHwgbnVsbCksXG5cdFx0fTtcblx0fVxuXG5cdGFzeW5jIHNhdmVTZXR0aW5ncygpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRhd2FpdCB0aGlzLnNhdmVEYXRhKHRoaXMuc2V0dGluZ3MpO1xuXHRcdHRoaXMuY29sb3JWYXJpYWJsZXM/LnJlZnJlc2goKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTUxOTlcdTUxNjVcdTVGODhcdTVGRUJcdUZGMENcdTk2MzJcdTYyOTZcdTU0MDhcdTVFNzZcdTU0MENcdTZCNjVcdTkwMjBcdTYyMTBcdTc2ODRcdThGREVcdTdFRUQgbW9kaWZ5IFx1NEU4Qlx1NEVGNlx1MzAwMiAqL1xuXHRwcml2YXRlIHNjaGVkdWxlUmVsb2FkKCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLnJlbG9hZFRpbWVyICE9PSBudWxsKSBjbGVhclRpbWVvdXQodGhpcy5yZWxvYWRUaW1lcik7XG5cdFx0dGhpcy5yZWxvYWRUaW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuXHRcdFx0dGhpcy5yZWxvYWRUaW1lciA9IG51bGw7XG5cdFx0XHR2b2lkIHRoaXMuc3RvcmUucmVsb2FkKCk7XG5cdFx0fSwgMzAwKTtcblx0fVxuXG5cdC8qKiBcdTY1NzBcdTYzNkVcdTVGRUJcdTcxNjdcdTUzRDhcdTUzMTZcdTU0MEVcdTc2ODRcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUyMzdcdTY1QjBcdTMwMDIgKi9cblx0cHJpdmF0ZSByZWZyZXNoQWxsKCk6IHZvaWQge1xuXHRcdHRoaXMucmVmcmVzaEVkaXRvcnMoKTtcblx0XHR0aGlzLnJlcmVuZGVyUHJldmlld3MoKTtcblx0XHR0aGlzLm91dGxpbmUuc2NhblBhbmVscygpO1xuXHR9XG5cblx0cHJpdmF0ZSBpdGVyYXRlTWFya2Rvd25WaWV3cyhmbjogKHZpZXc6IE1hcmtkb3duVmlldykgPT4gdm9pZCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGVhZiBvZiB0aGlzLmFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwibWFya2Rvd25cIikpIHtcblx0XHRcdGNvbnN0IHZpZXcgPSBsZWFmLnZpZXcgYXMgTWFya2Rvd25WaWV3O1xuXHRcdFx0aWYgKHZpZXcpIGZuKHZpZXcpO1xuXHRcdH1cblx0fVxuXG5cdC8qKiBDTSBcdTg4QzVcdTk5NzBcdTkxQ0RcdTVFRkFcdUZGMUFcdTY1NzBcdTYzNkVcdTcyNDhcdTY3MkMgZWZmZWN0IFx1OUE3MVx1NTJBOFx1MzAwMiAqL1xuXHRwcml2YXRlIHJlZnJlc2hFZGl0b3JzKCk6IHZvaWQge1xuXHRcdHRoaXMuaXRlcmF0ZU1hcmtkb3duVmlld3MoKHZpZXcpID0+IHtcblx0XHRcdGNvbnN0IGNtID0gKHZpZXcuZWRpdG9yIGFzIEVkaXRvcldpdGhDbSB8IHVuZGVmaW5lZCk/LmNtO1xuXHRcdFx0Y20/LmRpc3BhdGNoKHsgZWZmZWN0czogcmREYXRhVmVyc2lvbkVmZmVjdC5vZih0aGlzLnN0b3JlLnZlcnNpb24pIH0pO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqIFx1NTIwN1x1NjM2Mlx1N0IxNFx1OEJCMC9cdTkxQ0RcdTU0N0RcdTU0MERcdTU0MEVcdThCQTkgQ00gXHU5MUNEXHU2NUIwXHU4OUUzXHU2NzkwXHU4MUVBXHU1REYxXHU1QkY5XHU1RTk0XHU3Njg0XHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHUzMDAyICovXG5cdHByaXZhdGUgaW52YWxpZGF0ZUNtUGF0aHMoKTogdm9pZCB7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Y29uc3QgY20gPSAodmlldy5lZGl0b3IgYXMgRWRpdG9yV2l0aENtIHwgdW5kZWZpbmVkKT8uY207XG5cdFx0XHRjbT8uZGlzcGF0Y2goeyBlZmZlY3RzOiByZEludmFsaWRhdGVQYXRoRWZmZWN0Lm9mKG51bGwpIH0pO1xuXHRcdH0pO1xuXHR9XG5cblx0LyoqXG5cdCAqIEVkaXRvclZpZXcgXHUyMTkyIFx1NjU4N1x1NEVGNlx1OERFRlx1NUY4NFx1MzAwMlx1NEUwRFx1N0YxM1x1NUI1OFx1RkYxQVx1NjU4N1x1NEVGNlx1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRSB2aWV3LmZpbGUucGF0aCBcdTUzRDhcdTUzMTZcdUZGMENcblx0ICogXHU3RjEzXHU1QjU4XHU0RjFBXHU3RUQ5XHU5MUNEXHU1NDdEXHU1NDBEXHU1NDBFXHU3Njg0XHU3QjE0XHU4QkIwXHU3RUU3XHU3RUVEXHU3NTI4XHU2NUU3XHU4REVGXHU1Rjg0XHU2N0U1XHU2RTA1XHU1MzU1XHVGRjFCXHU1M0Y2XHU2NTcwXHU5MUNGXHU3RUE3XHU1Rjg4XHU1QzBGXHVGRjBDXHU2QkNGXHU2QjIxXHU5MUNEXHU1RUZBXHU4OEM1XHU5OTcwXG5cdCAqIFx1NjVGNlx1OTA0RFx1NTM4Nlx1NEUwMFx1OTA0RFx1NzY4NFx1NjIxMFx1NjcyQ1x1NTNFRlx1NUZGRFx1NzU2NVx1RkYwOFx1OTFDRFx1NUVGQVx1NjcyQ1x1OEVBQlx1NjYyRlx1NTE2OFx1NjU4N1x1Njg2M1x1NjI2Qlx1NjNDRlx1RkYwOVx1MzAwMlxuXHQgKi9cblx0cHJpdmF0ZSBwYXRoRm9yVmlldyhjbTogRWRpdG9yVmlldyk6IHN0cmluZyB8IG51bGwge1xuXHRcdGxldCBmb3VuZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0aWYgKGZvdW5kKSByZXR1cm47XG5cdFx0XHRpZiAoKHZpZXcuZWRpdG9yIGFzIEVkaXRvcldpdGhDbSB8IHVuZGVmaW5lZCk/LmNtID09PSBjbSAmJiB2aWV3LmZpbGUpIHtcblx0XHRcdFx0Zm91bmQgPSB2aWV3LmZpbGUucGF0aDtcblx0XHRcdH1cblx0XHR9KTtcblx0XHRyZXR1cm4gZm91bmQ7XG5cdH1cblxuXHQvKiogXHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU5MUNEXHU2RTMyXHU2N0QzXHVGRjFBXHU0RjE4XHU1MTQ4XHU1Qjk4XHU2NUI5IHJlcmVuZGVyKClcdUZGMDhPYnNpZGlhbiAxLjkrXHVGRjA5XHVGRjBDXHU5MDAwXHU1MzE2XHU1MjMwIGxlZ2FjeSByZW5kZXJlci5yZXJlbmRlclx1MzAwMiAqL1xuXHRwcml2YXRlIHJlcmVuZGVyUHJldmlld3MoKTogdm9pZCB7XG5cdFx0dGhpcy5pdGVyYXRlTWFya2Rvd25WaWV3cygodmlldykgPT4ge1xuXHRcdFx0Ly8gU0FGRVRZOiBNYXJrZG93blByZXZpZXdWaWV3IFx1N0M3Qlx1NTc4Qlx1NThGMFx1NjYwRVx1NkVERVx1NTQwRVx1NEU4RVx1NUI5RVx1NzNCMFx1MjAxNFx1MjAxNHJlcmVuZGVyKCkgXHU1Qjk4XHU2NUI5XHU2NUI5XHU2Q0Q1XG5cdFx0XHQvLyBcdTRFMEUgbGVnYWN5IHJlbmRlcmVyLnJlcmVuZGVyIFx1OTBGRFx1NTcyOFx1OEZEMFx1ODg0Q1x1NjVGNlx1NEY3Rlx1NzUyOFx1NTkxQVx1NUU3NFx1RkYxQlx1NEUyNFx1ODAwNVx1OTBGRFx1N0YzQVx1NTkzMVx1NjVGNlx1OTc1OVx1OUVEOFx1OERGM1x1OEZDN1x1MzAwMlxuXHRcdFx0Y29uc3QgcHJldmlldyA9IHZpZXcucHJldmlld01vZGUgYXMgdW5rbm93biBhcyB7XG5cdFx0XHRcdHJlcmVuZGVyPzogKGZvcmNlPzogYm9vbGVhbikgPT4gdm9pZDtcblx0XHRcdFx0cmVuZGVyZXI/OiB7IHJlcmVuZGVyPzogKGZvcmNlPzogYm9vbGVhbikgPT4gdm9pZCB9O1xuXHRcdFx0fTtcblx0XHRcdGlmICh0eXBlb2YgcHJldmlldz8ucmVyZW5kZXIgPT09IFwiZnVuY3Rpb25cIikgcHJldmlldy5yZXJlbmRlcih0cnVlKTtcblx0XHRcdGVsc2UgaWYgKHR5cGVvZiBwcmV2aWV3Py5yZW5kZXJlcj8ucmVyZW5kZXIgPT09IFwiZnVuY3Rpb25cIikgcHJldmlldy5yZW5kZXJlci5yZXJlbmRlcih0cnVlKTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgcG9zdHByb2Nlc3Nvclx1RkYxQVx1N0VEOVx1NTQ3RFx1NEUyRFx1NkUwNVx1NTM1NVx1NzY4NFx1NjgwN1x1OTg5OFx1NTE0M1x1N0QyMFx1NTJBMFx1N0M3Qlx1MzAwMlxuXHQgKiBvY2N1cnJlbmNlIFx1NEYxOFx1NTE0OFx1NzUyOCBkYXRhLWxpbmVcdUZGMDhcdTZFOTBcdTg4NENcdTUzRjdcdUZGMDlcdThERTggY2h1bmsgXHU3Q0JFXHU3ODZFXHU4QkExXHU2NTcwXHUyMDE0XHUyMDE0XG5cdCAqIERPTS1vcmRlciBcdTY1QjlcdTY4NDhcdTU3MjhcdThERjNcdTUyMzBcdTY1ODdcdTRFRjZcdTRFMkRcdTZCQjVcdTY1RjZcdTk5OTZcdTRFMkEgY2h1bmsgXHU0RTBEXHU1NDJCXHU1MjREXHU5NzYyXHU3Njg0XHU1NDBDXHU1NDBEXHU2ODA3XHU5ODk4XHVGRjBDXG5cdCAqIG9jY3VycmVuY2UgXHU0RjFBXHU5NTE5XHU0RjREXHU0RTE0XHU0RTBEXHU5MUNEXHU4REQxXHU0RkVFXHU2QjYzXHVGRjFCXHU4ODRDXHU1M0Y3XHU1NkRFXHU5MDAwL1x1NjM2Mlx1NjU4N1x1NEVGNlx1NTM3M1x1NjVCMFx1NEUwMFx1OEY2RVx1NkUzMlx1NjdEM1x1RkYwQ1x1OEJBMVx1NjU3MFx1OTFDRFx1N0Y2RVx1MzAwMlxuXHQgKiBcdTY1RTAgZGF0YS1saW5lXHVGRjA4XHU1RDRDXHU1MTY1XHU1NzU3L2hvdmVyIFx1OTg4NFx1ODlDOFx1RkYwOVx1OTAwMFx1NTMxNlx1NEUzQSBjaHVuayBcdTUxODVcdThCQTFcdTY1NzBcdTIwMTRcdTIwMTRcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTUzRUZcdTgwRkRcdTk1MTlcdTgyNzJcdUZGMENcblx0ICogXHU0RjQ2XHU4QkU1XHU1NzNBXHU2NjZGXHU0RTBCXHU2NzJDXHU2NzY1XHU1QzMxXHU2Q0ExXHU2NzA5XHU1M0VGXHU5NzYwXHU3Njg0XHU1MTY4XHU1QzQwXHU1RThGXHU1M0Y3XHU2NzY1XHU2RTkwXHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGNvbG9yUHJldmlld0hlYWRpbmdzKGVsOiBIVE1MRWxlbWVudCwgc291cmNlUGF0aDogc3RyaW5nKTogdm9pZCB7XG5cdFx0aWYgKCF0aGlzLnN0b3JlLmRhdGFbc291cmNlUGF0aF0pIHJldHVybjtcblx0XHRjb25zdCBoZWFkaW5nczogSFRNTEVsZW1lbnRbXSA9IFtdO1xuXHRcdGZvciAoY29uc3QgaCBvZiBlbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcImgxLCBoMiwgaDMsIGg0LCBoNSwgaDZcIikpIGhlYWRpbmdzLnB1c2goaCk7XG5cdFx0aWYgKGhlYWRpbmdzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGNvbnN0IGZhbGxiYWNrID0gY2h1bmtMb2NhbE9jY3VycmVuY2VzKGVsKTtcblx0XHRjb25zdCBvY2N1cnJlbmNlQnlMaW5lID0gdGhpcy5vY2N1cnJlbmNlVGFibGVGb3JGaWxlKHNvdXJjZVBhdGgpO1xuXHRcdGZvciAoY29uc3QgaGVhZGluZyBvZiBoZWFkaW5ncykge1xuXHRcdFx0Y29uc3QgdGV4dCA9IG5vcm1hbGl6ZVdoaXRlc3BhY2UoaGVhZGluZy50ZXh0Q29udGVudCA/PyBcIlwiKTtcblx0XHRcdGlmICh0ZXh0Lmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cdFx0XHRoZWFkaW5nLmNsYXNzTGlzdC5yZW1vdmUoXCJyZC1pbnRlbnNpdmVcIiwgXCJyZC1za2ltXCIpO1xuXHRcdFx0Y29uc3Qgb2NjdXJyZW5jZSA9IHJlc29sdmVPY2N1cnJlbmNlKGhlYWRpbmcsIG9jY3VycmVuY2VCeUxpbmUsIGZhbGxiYWNrKTtcblx0XHRcdGNvbnN0IGRlcHRoID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChzb3VyY2VQYXRoLCB0ZXh0LCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaGVhZGluZy5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBoZWFkaW5nLmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxuXG5cdC8qKlxuXHQgKiBcdTY1ODdcdTRFRjZcdTc2ODRcdTMwMENcdTZFOTBcdTg4NENcdTUzRjcgXHUyMTkyIFx1NTQwQ1x1NjU4N1x1NjcyQ1x1NjgwN1x1OTg5OFx1NUU4Rlx1NTNGN1x1MzAwRFx1ODg2OFx1RkYwQ1x1Njc2NVx1ODFFQSBtZXRhZGF0YUNhY2hlIFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU3MFx1N0VDNFxuXHQgKiBcdUZGMDhcdTU0MkJcdTdDQkVcdTc4NkVcdTRGNERcdTdGNkVcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdUZGMDlcdTMwMDJcdTdGMTNcdTVCNThcdTdGM0FcdTU5MzFcdTY1RjZcdThGRDRcdTU2REUgbnVsbFx1RkYwQ1x1OEMwM1x1NzUyOFx1NjVCOVx1OTAwMFx1NTMxNlx1NTIzMCBjaHVuayBcdTUxODVcdThCQTFcdTY1NzBcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgb2NjdXJyZW5jZVRhYmxlRm9yRmlsZShzb3VyY2VQYXRoOiBzdHJpbmcpOiBNYXA8bnVtYmVyLCBudW1iZXI+IHwgbnVsbCB7XG5cdFx0Y29uc3QgZmlsZSA9IHRoaXMuYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChzb3VyY2VQYXRoKTtcblx0XHRpZiAoIShmaWxlIGluc3RhbmNlb2YgVEZpbGUpKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBjYWNoZSA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUpO1xuXHRcdGNvbnN0IGhlYWRpbmdzID0gY2FjaGU/LmhlYWRpbmdzO1xuXHRcdGlmICghaGVhZGluZ3MgfHwgaGVhZGluZ3MubGVuZ3RoID09PSAwKSByZXR1cm4gbnVsbDtcblx0XHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRcdGNvbnN0IHRhYmxlID0gbmV3IE1hcDxudW1iZXIsIG51bWJlcj4oKTtcblx0XHRmb3IgKGNvbnN0IGggb2YgaGVhZGluZ3MpIHtcblx0XHRcdGNvbnN0IG5vcm0gPSBub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZyk7XG5cdFx0XHRjb25zdCBuID0gKGNvdW50cy5nZXQobm9ybSkgPz8gMCkgKyAxO1xuXHRcdFx0Y291bnRzLnNldChub3JtLCBuKTtcblx0XHRcdHRhYmxlLnNldChoLnBvc2l0aW9uLnN0YXJ0LmxpbmUsIG4pO1xuXHRcdH1cblx0XHRyZXR1cm4gdGFibGU7XG5cdH1cblxuXHQvKipcblx0ICogXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHVGRjFBXHU1MTQ5XHU2ODA3XHU2MjQwXHU1NzI4XHU4ODRDXHU1NDExXHU1MjREXHU2MjdFXHU2NzAwXHU4RkQxXHU3Njg0IEFUWCBcdTY4MDdcdTk4OThcdUZGMDhcdTYyNDBcdTU3MjhcdTdBRTBcdTgyODJcdThCRURcdTRFNDlcdUZGMDlcdUZGMENcblx0ICogXHU2MzA5IFx1NjVFMCBcdTIxOTIgXHU3Q0JFXHU4QkZCIFx1MjE5MiBcdTc1NjVcdThCRkIgXHUyMTkyIFx1NjVFMCBcdTVGQUFcdTczQUZcdTUxOTlcdTU2REVcdTZFMDVcdTUzNTVcdTMwMDJcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTRFMEJcdTZDQTFcdTY3MDlcdTUxNDlcdTY4MDdcdUZGMENcblx0ICogXHU5MDAwXHU1NkRFXHU2NTg3XHU0RUY2XHU3QjJDXHU0RTAwXHU0RTJBXHU2ODA3XHU5ODk4XHU0RUNEXHU3MTM2XHU0RTBEXHU3QjI2XHU1NDA4XHU3NkY0XHU4OUM5XHUyMDE0XHUyMDE0XHU5NjA1XHU4QkZCXHU2QTIxXHU1RjBGXHU2M0QwXHU3OTNBXHU1M0JCXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHU2MjY3XHU4ODRDXHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGFzeW5jIHRvZ2dsZUN1cnJlbnRIZWFkaW5nKHZpZXc6IE1hcmtkb3duVmlldyk6IFByb21pc2U8dm9pZD4ge1xuXHRcdGNvbnN0IGZpbGUgPSB2aWV3LmZpbGU7XG5cdFx0aWYgKCFmaWxlKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcIlx1NUY1M1x1NTI0RFx1NkNBMVx1NjcwOVx1NjI1M1x1NUYwMFx1NzY4NFx1N0IxNFx1OEJCMFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0aWYgKHRoaXMuc3RvcmUubG9hZEVycm9yKSB7XG5cdFx0XHR0aGlzLm5vdGlmeShcInJlYWRpbmctZGVwdGguanNvbiBcdTVERjJcdTYzNUZcdTU3NEZcdUZGMENcdTVERjJcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdTMwMDJcdThCRjdcdTUxNDhcdTYyNEJcdTVERTVcdTRGRUVcdTU5MERcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm47XG5cdFx0fVxuXHRcdGlmICh2aWV3LmdldE1vZGUoKSA9PT0gXCJwcmV2aWV3XCIpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU4QkY3XHU1NzI4XHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGXHVGRjA4XHU1MTQ5XHU2ODA3XHU1NzI4XHU2N0QwXHU0RTJBXHU3QUUwXHU4MjgyXHU1MTg1XHVGRjA5XHU2MjY3XHU4ODRDXHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBlZGl0b3IgPSB2aWV3LmVkaXRvcjtcblx0XHRpZiAoIWVkaXRvciB8fCB0eXBlb2YgZWRpdG9yLmdldFZhbHVlICE9PSBcImZ1bmN0aW9uXCIpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU3RjE2XHU4RjkxXHU1NjY4XHU0RTBEXHU1M0VGXHU3NTI4XHVGRjBDXHU2NUUwXHU2Q0Q1XHU1QjlBXHU0RjREXHU1RjUzXHU1MjREXHU2ODA3XHU5ODk4XHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCBsb2NhdGVkID0gbG9jYXRlU2VjdGlvbkhlYWRpbmcoZWRpdG9yLmdldFZhbHVlKCksIGVkaXRvci5nZXRDdXJzb3IoKS5saW5lKTtcblx0XHRpZiAoIWxvY2F0ZWQpIHtcblx0XHRcdHRoaXMubm90aWZ5KFwiXHU1MTQ5XHU2ODA3XHU0RTRCXHU1MjREXHU2Q0ExXHU2NzA5XHU2ODA3XHU5ODk4XHVGRjBDXHU2NUUwXHU2Q0Q1XHU3ODZFXHU1QjlBXHU3QUUwXHU4MjgyXHUzMDAyXCIpO1xuXHRcdFx0cmV0dXJuO1xuXHRcdH1cblx0XHRjb25zdCB7IHRhcmdldCwgb2NjdXJyZW5jZSB9ID0gbG9jYXRlZDtcblx0XHQvLyBjYW5vbmljYWxLZXlcdUZGMUFcdTZFMDVcdTUzNTVcdTkxQ0NcdTgyRTVcdTVERjJcdTY3MDlcdThCRTVcdTY4MDdcdTk4OThcdTc2ODRcdTk1MkVcdUZGMDhcdTUzRUZcdTgwRkRcdTY2MkZcdTYyNEJcdTUxOTlcdTc2ODRcdTk3NUVcdTg5QzRcdTgzMDNcdTVGNjJcdTVGMEZcdUZGMDlcdUZGMENcblx0XHQvLyBcdTY2RjRcdTY1QjBcdTVGQzVcdTk4N0JcdTYyNTNcdTU2REVcdTU0MENcdTRFMDBcdTRFMkFcdTk1MkVcdUZGMENcdTRFMERcdTgwRkRcdTUyMzZcdTkwMjBcdTVFNzNcdTg4NENcdTk1MkVcdTMwMDJcblx0XHRjb25zdCBrZXkgPSB0aGlzLnN0b3JlLmNhbm9uaWNhbEtleShmaWxlLnBhdGgsIHRhcmdldC5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRjb25zdCBjdXJyZW50ID0gdGhpcy5zdG9yZS5sb29rdXBEZXB0aChmaWxlLnBhdGgsIHRhcmdldC5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRsZXQgbmV4dDogRGVwdGggfCBudWxsID0gbnVsbDtcblx0XHRpZiAoY3VycmVudCA9PT0gbnVsbCkgbmV4dCA9IFwiaW50ZW5zaXZlXCI7XG5cdFx0ZWxzZSBpZiAoY3VycmVudCA9PT0gXCJpbnRlbnNpdmVcIikgbmV4dCA9IFwic2tpbVwiO1xuXHRcdGNvbnN0IHJlc3VsdCA9IGF3YWl0IHRoaXMuc3RvcmUubXV0YXRlKFt7IHBhdGg6IGZpbGUucGF0aCwga2V5LCBkZXB0aDogbmV4dCB9XSk7XG5cdFx0aWYgKCFyZXN1bHQub2spIHtcblx0XHRcdHRoaXMubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NTE5OVx1NTE2NVx1NTkzMVx1OEQyNVx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Y29uc3QgbGFiZWwgPSBuZXh0ID09PSBudWxsID8gXCJcdTY1RTBcIiA6IERFUFRIX0xBQkVMW25leHRdO1xuXHRcdHRoaXMubm90aWZ5KGBcdTMwMEMke3RhcmdldC5yYXdUZXh0fVx1MzAwRFx1MjE5MiAke2xhYmVsfWApO1xuXHR9XG5cblx0LyoqIFx1OEZDMVx1NzlGQlx1NTQ3RFx1NEVFNFx1NTE2NVx1NTNFM1x1RkYxQVx1NTE0OFx1NjI2Qlx1NjNDRlx1RkYwQ1x1NTE4RFx1NzUyOFx1Nzg2RVx1OEJBNFx1NUYzOVx1N0E5N1x1NUM1NVx1NzkzQSBkcnktcnVuIFx1NjJBNVx1NTQ0QVx1MzAwMiAqL1xuXHRwcml2YXRlIGFzeW5jIHJ1bk1pZ3JhdGlvbigpOiBQcm9taXNlPHZvaWQ+IHtcblx0XHRjb25zdCBzY2FuID0gYXdhaXQgc2NhblZhdWx0Rm9yTWlncmF0aW9uKHRoaXMuYXBwKTtcblx0XHRpZiAoc2Nhbi5oaXRzLmxlbmd0aCA9PT0gMCkge1xuXHRcdFx0dGhpcy5ub3RpZnkoXCJcdTZDQTFcdTY3MDlcdTYyN0VcdTUyMzBcdTY4MDdcdTk4OThcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NFx1N0IxNFx1OEJCMFx1MzAwMlwiKTtcblx0XHRcdHJldHVybjtcblx0XHR9XG5cdFx0Ly8gU0FGRVRZOiBcdTRFMEUgZGF0YS1zdG9yZSBcdTRFMDBcdTgxRjRcdUZGMENhZGFwdGVyIFx1NzY4NCBleGlzdHMvcmVhZCBcdTY2MkZcdTVCOThcdTY1QjlcdTY1ODdcdTY4NjNcdTUzMTYgQVBJXHUzMDAyXG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYXBwLnZhdWx0LmFkYXB0ZXIgYXMgdW5rbm93biBhcyB7XG5cdFx0XHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0XHRcdHJlYWQocGF0aDogc3RyaW5nKTogUHJvbWlzZTxzdHJpbmc+O1xuXHRcdH07XG5cdFx0Y29uc3QgY3VycmVudFJhdyA9IChhd2FpdCBhZGFwdGVyLmV4aXN0cyhEQVRBX0ZJTEUpKSA/IGF3YWl0IGFkYXB0ZXIucmVhZChEQVRBX0ZJTEUpIDogbnVsbDtcblx0XHRjb25zdCBkaWZmID0gZGlmZlNjYW5BZ2FpbnN0RGF0YShzY2FuLm1hdGNoZXMsIGN1cnJlbnRSYXcpO1xuXHRcdG5ldyBNaWdyYXRpb25Nb2RhbCh0aGlzLmFwcCwgdGhpcywgc2NhbiwgZGlmZikub3BlbigpO1xuXHR9XG59XG5cbi8qKlxuICogXHU4RkMxXHU3OUZCXHU3ODZFXHU4QkE0XHU1RjM5XHU3QTk3XHVGRjFBXHU1QzU1XHU3OTNBIGRyeS1ydW4gXHU2MkE1XHU1NDRBXHVGRjA4XHU4QkExXHU2NTcwXHUzMDAxXHU0RTBFXHU3M0IwXHU2NzA5XHU2RTA1XHU1MzU1XHU3Njg0XHU1QkY5XHU2QkQ0XHUzMDAxXHU1REVFXHU1RjAyXHU2NjBFXHU3RUM2XHVGRjA5XHVGRjBDXG4gKiBcdTc4NkVcdThCQTRcdTU0MEVcdTYyNjdcdTg4NENcdTMwMENcdTU5MDdcdTRFRkQgXHUyMTkyIFx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RSBcdTIxOTIgXHU1NDA4XHU1RTc2XHU4RkRCXHU2RTA1XHU1MzU1XHUzMDBEXHUzMDAyXHU2MjY3XHU4ODRDXHU3RUQzXHU2NzlDXHU1MzlGXHU1NzMwXHU1QzU1XHU3OTNBXHVGRjBDXHU0RTBEXHU4MUVBXHU1MkE4XHU1MTczXHU3QTk3XHUzMDAyXG4gKi9cbmNsYXNzIE1pZ3JhdGlvbk1vZGFsIGV4dGVuZHMgTW9kYWwge1xuXHRwcml2YXRlIHJ1bm5pbmcgPSBmYWxzZTtcblxuXHRjb25zdHJ1Y3Rvcihcblx0XHRhcHA6IGltcG9ydChcIm9ic2lkaWFuXCIpLkFwcCxcblx0XHRwcml2YXRlIHJlYWRvbmx5IHBsdWdpbjogUmVhZGluZ0RlcHRoUGx1Z2luLFxuXHRcdHByaXZhdGUgcmVhZG9ubHkgc2NhbjogTWlncmF0aW9uU2Nhbixcblx0XHRwcml2YXRlIHJlYWRvbmx5IGRpZmY6IFJldHVyblR5cGU8dHlwZW9mIGRpZmZTY2FuQWdhaW5zdERhdGE+LFxuXHQpIHtcblx0XHRzdXBlcihhcHApO1xuXHR9XG5cblx0b25PcGVuKCk6IHZvaWQge1xuXHRcdGNvbnN0IHsgY29udGVudEVsIH0gPSB0aGlzO1xuXHRcdGNvbnRlbnRFbC5lbXB0eSgpO1xuXHRcdGNvbnRlbnRFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdThGQzFcdTc5RkIgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVwiIH0pO1xuXG5cdFx0Y29uc3QgcmVwb3J0ID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1taWdyYXRpb24tcmVwb3J0XCIgfSk7XG5cdFx0Y29uc3QgbGluZXM6IHN0cmluZ1tdID0gW107XG5cdFx0bGluZXMucHVzaChcblx0XHRcdGBcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdUZGMUEke3RoaXMuc2Nhbi5maWxlQ291bnR9IFx1NEUyQVx1NjU4N1x1NEVGNlx1RkYwQ1x1N0NCRVx1OEJGQiAke3RoaXMuc2Nhbi5pbnRlbnNpdmVDb3VudH0gXHU4MjgyXHVGRjBDXHU3NTY1XHU4QkZCICR7dGhpcy5zY2FuLnNraW1Db3VudH0gXHU4MjgyXHVGRjA4XHU1MTcxICR7dGhpcy5zY2FuLmhpdHMubGVuZ3RofSBcdTY3NjFcdUZGMDlgLFxuXHRcdCk7XG5cdFx0aWYgKHRoaXMuZGlmZi5wYXJzZUVycm9yKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU3M0IwXHU2NzA5IHJlYWRpbmctZGVwdGguanNvbiBcdTYzNUZcdTU3NEZcdUZGMUEke3RoaXMuZGlmZi5wYXJzZUVycm9yfWApO1xuXHRcdFx0bGluZXMucHVzaChcIiAgXHU4RkMxXHU3OUZCXHU0RTBEXHU0RjFBXHU1MTk5XHU1MTY1XHU2RTA1XHU1MzU1XHVGRjBDXHU4QkY3XHU1MTQ4XHU0RkVFXHU1OTBEXHU2MjE2XHU1MjIwXHU5NjY0XHU4QkU1XHU2NTg3XHU0RUY2XHUzMDAyXCIpO1xuXHRcdH0gZWxzZSB7XG5cdFx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0XHR0aGlzLmRpZmYubWF0Y2hlc0V4aXN0aW5nXG5cdFx0XHRcdFx0PyBcIlx1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NUJGOVx1NkJENFx1RkYxQVx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1NURGMlx1NTE2OFx1OTBFOFx1NTMwNVx1NTQyQiBcdTI3MTNcIlxuXHRcdFx0XHRcdDogYFx1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NUJGOVx1NkJENFx1RkYxQSR7dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RofSBcdTY3NjFcdTdGM0FcdTU5MzFcdTYyMTZcdTRFMERcdTRFMDBcdTgxRjRcdUZGMENcdTVDMDZcdTU0MDhcdTVFNzZcdTUxOTlcdTUxNjVgLFxuXHRcdFx0KTtcblx0XHRcdGlmICh0aGlzLmRpZmYuZXh0cmFJbkpzb24ubGVuZ3RoID4gMCkge1xuXHRcdFx0XHRsaW5lcy5wdXNoKGAgIFx1NkUwNVx1NTM1NVx1NEUyRFx1NTNFNlx1NjcwOSAke3RoaXMuZGlmZi5leHRyYUluSnNvbi5sZW5ndGh9IFx1Njc2MVx1NjVFMFx1NUJGOVx1NUU5NFx1NjgwN1x1N0I3RVx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NEZERFx1NzU1OVx1NEUwRFx1NTJBOFx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0XHRsaW5lcy5wdXNoKFwiXCIpO1xuXHRcdGxpbmVzLnB1c2goXCJcdTc4NkVcdThCQTRcdTU0MEVcdTVDMDZcdUZGMUFcdTI0NjAgXHU1OTA3XHU0RUZEXHU4OEFCXHU2NTM5XHU2NTg3XHU0RUY2XHU1MjMwIHJlYWRpbmctZGVwdGgtYmFja3VwLzxcdTY1RjZcdTk1RjRcdTYyMzM+L1wiKTtcblx0XHRsaW5lcy5wdXNoKFwiICAgICAgICAgICBcdTI0NjEgXHU1MjIwXHU5NjY0XHU2ODA3XHU5ODk4XHU4ODRDXHU1QzNFXHU3Njg0ICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcIik7XG5cdFx0bGluZXMucHVzaChcIiAgICAgICAgICAgXHUyNDYyIFx1NjI4QVx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1NTQwOFx1NUU3Nlx1OEZEQiByZWFkaW5nLWRlcHRoLmpzb25cIik7XG5cdFx0aWYgKHRoaXMuc2Nhbi5jb2xsaXNpb25zLmxlbmd0aCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goXCJcIik7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgJHt0aGlzLnNjYW4uY29sbGlzaW9ucy5sZW5ndGh9IFx1Njc2MVx1NEUwRVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1NjQ5RVx1OTUyRVx1RkYwQ1x1NUMwNlx1ODhBQlx1OERGM1x1OEZDN1x1RkYwOFx1NEUwRFx1NTE5OVx1NTE2NVx1NkUwNVx1NTM1NVx1RkYwOVx1RkYxQWApO1xuXHRcdFx0Zm9yIChjb25zdCBjIG9mIHRoaXMuc2Nhbi5jb2xsaXNpb25zLnNsaWNlKDAsIDUpKSB7XG5cdFx0XHRcdGxpbmVzLnB1c2goYCAgJHtjLnBhdGh9IDo6ICR7Yy5rZXl9XHVGRjA4XHU1QjU3XHU5NzYyXHU2ODA3XHU5ODk4XHU0RTBFXHUzMDBDJHtjLmJhc2V9XHUzMDBEXHU3QjJDICR7Yy5vY2N1cnJlbmNlfSBcdTZCMjFcdTY1RTBcdTZDRDVcdTUzM0FcdTUyMDZcdUZGMDlgKTtcblx0XHRcdH1cblx0XHRcdGxpbmVzLnB1c2goXCIgIFx1NTk4Mlx1OTcwMFx1NTIxMlx1NTIwNlx1OEZEOVx1NEU5Qlx1N0FFMFx1ODI4Mlx1RkYwQ1x1OEJGN1x1NTE0OFx1N0VEOVx1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1NjUzOVx1NTQwRFx1NEVFNVx1NkQ4OFx1OTY2NFx1NkI2N1x1NEU0OVx1MzAwMlwiKTtcblx0XHR9XG5cdFx0cmVwb3J0LnNldFRleHQobGluZXMuam9pbihcIlxcblwiKSk7XG5cblx0XHRpZiAodGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3QgZGV0YWlsID0gY29udGVudEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1taWdyYXRpb24tcmVwb3J0XCIgfSk7XG5cdFx0XHRkZXRhaWwuc2V0VGV4dChcblx0XHRcdFx0dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWRcblx0XHRcdFx0XHQuc2xpY2UoMCwgMjApXG5cdFx0XHRcdFx0Lm1hcCgobSkgPT4gYCR7bS5wYXRofSA6OiAke20ua2V5fVx1RkYwOFx1NjI2Qlx1NjNDRj0ke20uc2Nhbm5lZH1cdUZGMENcdTczQjBcdTY3MDk9JHttLmV4aXN0aW5nID8/IFwiXHU2NUUwXCJ9XHVGRjA5YClcblx0XHRcdFx0XHQuam9pbihcIlxcblwiKSArXG5cdFx0XHRcdFx0KHRoaXMuZGlmZi5taXNzaW5nT3JNaXNtYXRjaGVkLmxlbmd0aCA+IDIwXG5cdFx0XHRcdFx0XHQ/IGBcXG5cdTIwMjZcdTIwMjYgXHU1MTcxICR7dGhpcy5kaWZmLm1pc3NpbmdPck1pc21hdGNoZWQubGVuZ3RofSBcdTY3NjFgXG5cdFx0XHRcdFx0XHQ6IFwiXCIpLFxuXHRcdFx0KTtcblx0XHR9XG5cblx0XHRjb25zdCByb3cgPSBjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLWNvbmZpcm0tYnV0dG9uc1wiIH0pO1xuXHRcdGNvbnN0IGNvbmZpcm0gPSByb3cuY3JlYXRlRWwoXCJidXR0b25cIiwgeyB0ZXh0OiBcIlx1Nzg2RVx1OEJBNFx1OEZDMVx1NzlGQlwiLCBjbHM6IFwibW9kLXdhcm5pbmdcIiB9KTtcblx0XHRjb25zdCBjYW5jZWwgPSByb3cuY3JlYXRlRWwoXCJidXR0b25cIiwgeyB0ZXh0OiBcIlx1NTNENlx1NkQ4OFwiIH0pO1xuXHRcdGlmICh0aGlzLmRpZmYucGFyc2VFcnJvcikge1xuXHRcdFx0Y29uZmlybS5kaXNhYmxlZCA9IHRydWU7XG5cdFx0fVxuXHRcdGNhbmNlbC5hZGRFdmVudExpc3RlbmVyKFwiY2xpY2tcIiwgKCkgPT4gdGhpcy5jbG9zZSgpKTtcblx0XHRjb25maXJtLmFkZEV2ZW50TGlzdGVuZXIoXCJjbGlja1wiLCAoKSA9PiB7XG5cdFx0XHRpZiAodGhpcy5ydW5uaW5nKSByZXR1cm47XG5cdFx0XHR0aGlzLnJ1bm5pbmcgPSB0cnVlO1xuXHRcdFx0Y29uZmlybS5kaXNhYmxlZCA9IHRydWU7XG5cdFx0XHRjb25maXJtLnNldFRleHQoXCJcdThGQzFcdTc5RkJcdTRFMkRcdTIwMjZcIik7XG5cdFx0XHR2b2lkIHRoaXMuZXhlY3V0ZSgpLnRoZW4oKHN1bW1hcnkpID0+IHtcblx0XHRcdFx0Y29uZmlybS5zZXRUZXh0KFwiXHU1REYyXHU1QjhDXHU2MjEwXCIpO1xuXHRcdFx0XHRjb250ZW50RWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLW1pZ3JhdGlvbi1yZXBvcnRcIiB9KS5zZXRUZXh0KHN1bW1hcnkpO1xuXHRcdFx0fSk7XG5cdFx0fSk7XG5cdH1cblxuXHRwcml2YXRlIGFzeW5jIGV4ZWN1dGUoKTogUHJvbWlzZTxzdHJpbmc+IHtcblx0XHRjb25zdCBsaW5lczogc3RyaW5nW10gPSBbXTtcblxuXHRcdC8vIFx1OTg3QVx1NUU4Rlx1NjYyRlx1NjcwOVx1NjEwRlx1OEJCRVx1OEJBMVx1NzY4NFx1RkYwOHJldmlld2VyIFx1NTkwRFx1NzNCMFx1NzY4NFx1OTAwNlx1NUU4Rlx1NzA3RVx1OTZCRVx1RkYxQVx1NTE0OFx1NTIyMFx1NjgwN1x1N0I3RVx1NTQwRVx1NTQwOFx1NUU3Nlx1NTkzMVx1OEQyNVx1RkYwQ1xuXHRcdC8vIFx1NjgwN1x1N0I3RVx1NURGMlx1NEUyMlx1MzAwMVx1NkUwNVx1NTM1NVx1NkNBMVx1NTE5OVx1RkYwQ1x1OTFDRFx1OEREMVx1OEZDMVx1NzlGQlx1NEU1Rlx1NjI3RVx1NEUwRFx1NTZERVx1NTAxOVx1OTAwOVx1RkYwOVx1RkYxQVxuXHRcdC8vICAxLiBcdTUxNDhcdTlBOENcdThCQzFcdTZFMDVcdTUzNTVcdTVGNTNcdTUyNERcdTUzRUZcdTUxOTlcdUZGMDhkcnktcnVuIFx1NEU0Qlx1NTQwRVx1NTNFRlx1ODBGRFx1ODhBQlx1NEVCQVx1NjUzOVx1NTc0Rlx1RkYwOVx1RkYxQlxuXHRcdC8vICAyLiBcdTc1MjhcdTYyNjdcdTg4NENcdTY1RjZcdTc2ODRcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTUxNDhcdTU0MDhcdTVFNzZcdThGREJcdTZFMDVcdTUzNTVcdTIwMTRcdTIwMTRcdTk1MkVcdTYzMDlcdTMwMENcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTU0MEVcdTMwMERcdTY1ODdcdTY3MkNcdThCQTFcdTdCOTdcdUZGMENcblx0XHQvLyAgICAgXHU2NTg3XHU0RUY2XHU1QzFBXHU2NzJBXHU2NTM5XHU1MTk5XHU2NUY2XHU2NjgyXHU1OTMxXHU5MTREXHU1QzVFXHU5ODg0XHU2NzFGXHVGRjFCXG5cdFx0Ly8gIDMuIFx1NTE4RFx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1RkYwQ1x1Nzc0MFx1ODI3Mlx1N0FDQlx1NTM3M1x1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdC8vIFx1NEVGQlx1NEY1NVx1NEUwMFx1NkI2NVx1NTkzMVx1OEQyNVx1OTBGRFx1NEUwRFx1NEYxQVx1ODQzRFx1NTE2NVx1MzAwQ1x1NjgwN1x1N0I3RVx1NkNBMVx1NEU4Nlx1NEUxNFx1NkUwNVx1NTM1NVx1NkNBMVx1NjcwOVx1MzAwRFx1NzY4NFx1NEUwRFx1NTNFRlx1NjA2Mlx1NTkwRFx1NzJCNlx1NjAwMVx1MzAwMlxuXHRcdGNvbnN0IHByb2JlID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUubXV0YXRlKFtdKTtcblx0XHRpZiAoIXByb2JlLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU4RkMxXHU3OUZCXHU0RTJEXHU2QjYyXHVGRjFBJHtwcm9iZS5lcnJvciA/PyBcInJlYWRpbmctZGVwdGguanNvbiBcdTVGNTNcdTUyNERcdTRFMERcdTUzRUZcdTUxOTlcIn1gKTtcblx0XHRcdGxpbmVzLnB1c2goXCJcdTY3MkFcdTUyMjBcdTk2NjRcdTRFRkJcdTRGNTVcdTY4MDdcdTdCN0VcdTMwMDJcdTRGRUVcdTU5MERcdTZFMDVcdTUzNTVcdTU0MEVcdTkxQ0RcdTY1QjBcdThGRDBcdTg4NENcdThGQzFcdTc5RkJcdTUzNzNcdTUzRUZcdTMwMDJcIik7XG5cdFx0XHRyZXR1cm4gbGluZXMuam9pbihcIlxcblwiKTtcblx0XHR9XG5cblx0XHQvLyBcdTY0OUVcdTk1MkVcdTY3NjFcdTc2RUVcdThERjNcdThGQzdcdUZGMUFcdTUxOTlcdThGREJcdTUzQkJcdTRFNUZcdTRGMUFcdTdFRDFcdTUyMzBcdTk1MTlcdThCRUZcdTc2ODRcdTY4MDdcdTk4OThcdUZGMDhcdTZEODhcdTZCNjdcdTg5QzRcdTUyMTlcdUZGMUFcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdTRGMThcdTUxNDhcdUZGMDlcdTMwMDJcblx0XHRjb25zdCBjb2xsaXNpb25LZXlzID0gbmV3IFNldChcblx0XHRcdHRoaXMuc2Nhbi5jb2xsaXNpb25zLm1hcCgoYykgPT4gYCR7Yy5wYXRofSR7Yy5rZXl9YCksXG5cdFx0KTtcblx0XHRjb25zdCBtaWdyYXRhYmxlID0gdGhpcy5zY2FuLmhpdHMuZmlsdGVyKFxuXHRcdFx0KGhpdCkgPT4gIWNvbGxpc2lvbktleXMuaGFzKGAke2hpdC5wYXRofSR7aGl0LmtleX1gKSxcblx0XHQpO1xuXHRcdC8vIFx1NTQwOFx1NUU3Nlx1NzUyOCBkcnktcnVuIFx1NzY4NFx1NTQ3RFx1NEUyRFx1RkYxQVx1OTUyRVx1NzUzMVx1NjI2Qlx1NjNDRlx1NjVGNlx1NTUyRlx1NEUwMFx1Nzg2RVx1NUI5QVx1RkYwQ1x1NjI2N1x1ODg0Q1x1NUM0Mlx1OTFDRFx1NjI2Qlx1NTNFQVx1NEUzQVx1NjgyMVx1OUE4Q1x1NEUwMFx1ODFGNFx1NjAyN1x1MzAwMlxuXHRcdC8vIGNhbm9uaWNhbEtleSBcdTRGRERcdThCQzFcdTRFMEVcdTZFMDVcdTUzNTVcdTRFMkRcdTUzRUZcdTgwRkRcdTVCNThcdTU3MjhcdTc2ODRcdTk3NUVcdTg5QzRcdTgzMDNcdTk1MkVcdTU0MDhcdTZENDFcdUZGMENcdTRFMERcdTUyMzZcdTkwMjBcdTVFNzNcdTg4NENcdTk1MkVcdTMwMDJcblx0XHQvLyBcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdTc2ODRcdTY1ODdcdTRFRjZcdTRFMERcdTRGMUFcdTRFQTdcdTUxRkEgYXBwbGllZEhpdHNcdUZGMENcdTUxNzZcdTY3NjFcdTc2RUVcdTU3MjhcdTUyMjBcdTk2NjRcdTUyNERcdTVERjJcdTUxOTlcdTUxNjVcdTRFNUZcdTY1RTBcdTU5QThcdTIwMTRcdTIwMTRcblx0XHQvLyBcdTUyMjBcdTY4MDdcdTdCN0VcdTU5MzFcdThEMjVcdTY1RjZcdTVCODNcdTRFRUNcdTY2MkZcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMENcdTkxQ0RcdThERDFcdThGQzFcdTc5RkJcdTRGMUFcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdTVFNzZcdTRGRUVcdTZCNjNcdTMwMDJcblx0XHRjb25zdCBwcmVFZGl0cyA9IG1pZ3JhdGFibGUubWFwKChoaXQpID0+ICh7XG5cdFx0XHRwYXRoOiBoaXQucGF0aCxcblx0XHRcdGtleTogdGhpcy5wbHVnaW4uc3RvcmUuY2Fub25pY2FsS2V5KGhpdC5wYXRoLCBoaXQuY2xlYW5Ob3JtYWxpemVkLCBoaXQub2NjdXJyZW5jZSksXG5cdFx0XHRkZXB0aDogaGl0LmRlcHRoIGFzIERlcHRoLFxuXHRcdH0pKTtcblx0XHRjb25zdCBtZXJnZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUocHJlRWRpdHMpO1xuXHRcdGlmICghbWVyZ2VkLm9rKSB7XG5cdFx0XHRsaW5lcy5wdXNoKGBcdTI2QTAgXHU4RkMxXHU3OUZCXHU0RTJEXHU2QjYyXHVGRjFBXHU2RTA1XHU1MzU1XHU1NDA4XHU1RTc2XHU1OTMxXHU4RDI1XHVGRjA4JHttZXJnZWQuZXJyb3IgPz8gXCJcdTY3MkFcdTc3RTVcdTk1MTlcdThCRUZcIn1cdUZGMDlcdUZGMENcdTY3MkFcdTUyMjBcdTk2NjRcdTRFRkJcdTRGNTVcdTY4MDdcdTdCN0VcdTMwMDJgKTtcblx0XHRcdHJldHVybiBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHRcdH1cblx0XHRsaW5lcy5wdXNoKG1lcmdlZC5jaGFuZ2VkID8gXCJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdUZGMUFcdTVERjJcdTUxOTlcdTUxNjUgXHUyNzEzXCIgOiBcIlx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1RkYxQVx1NTE4NVx1NUJCOVx1NjcyQVx1NTNEOFx1NTMxNlx1RkYwOFx1NjcyQ1x1NUMzMVx1NEUwMFx1ODFGNFx1RkYwOVx1MjcxM1wiKTtcblxuXHRcdGNvbnN0IGFwcGx5ID0gYXdhaXQgcmVtb3ZlVGFnc1dpdGhCYWNrdXAodGhpcy5hcHAsIHRoaXMuc2Nhbi5oaXRzKTtcblx0XHRsaW5lcy5wdXNoKFxuXHRcdFx0YFx1NTkwN1x1NEVGRCAke2FwcGx5LmJhY2tlZFVwRmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNiBcdTIxOTIgJHthcHBseS5iYWNrdXBEaXJ9L1xcblx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RSAke2FwcGx5LnJlbW92ZWRUYWdzfSBcdTU5MDRcdUZGMDhcdTY1MzlcdTUxOTkgJHthcHBseS5tb2RpZmllZEZpbGVzfSBcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMDlgLFxuXHRcdCk7XG5cdFx0aWYgKGFwcGx5LnN0YWxlU2tpcHBlZCA+IDApIHtcblx0XHRcdGxpbmVzLnB1c2goYFx1MjZBMCAke2FwcGx5LnN0YWxlU2tpcHBlZH0gXHU2NzYxXHU1NkUwXHU2MjZCXHU2M0NGXHU1NDBFXHU2NTg3XHU0RUY2XHU4OEFCXHU3RjE2XHU4RjkxXHU4MDBDXHU4REYzXHU4RkM3XHVGRjA4XHU2ODA3XHU3QjdFXHU0RUNEXHU1NzI4XHVGRjBDXHU1M0VGXHU5MUNEXHU2NUIwXHU4RkQwXHU4ODRDXHU4RkMxXHU3OUZCXHVGRjA5YCk7XG5cdFx0fVxuXHRcdGlmIChhcHBseS5lcnJvcnMubGVuZ3RoID4gMCkge1xuXHRcdFx0bGluZXMucHVzaChgXHUyNkEwICR7YXBwbHkuZXJyb3JzLmxlbmd0aH0gXHU0RTJBXHU5NTE5XHU4QkVGXHVGRjFBYCk7XG5cdFx0XHRsaW5lcy5wdXNoKGFwcGx5LmVycm9ycy5zbGljZSgwLCAxMCkuam9pbihcIlxcblwiKSk7XG5cdFx0fVxuXG5cdFx0Y29uc3QgcmVtYXBTdW1tYXJ5ID0gYXdhaXQgdGhpcy5yZW1hcEV4aXN0aW5nS2V5cyhhcHBseSk7XG5cdFx0aWYgKHJlbWFwU3VtbWFyeSkgbGluZXMucHVzaChyZW1hcFN1bW1hcnkpO1xuXHRcdHJldHVybiBsaW5lcy5qb2luKFwiXFxuXCIpO1xuXHR9XG5cblx0LyoqXG5cdCAqIFx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1RkYwOHJldmlld2VyIEJsb2NrZXJcdUZGMUFcdThGQzFcdTc5RkJcdTY1MzlcdTUzRDhcdTY1ODdcdTY3MkNcdTRFMTZcdTc1NENcdTU0MEVcdUZGMENcdTY1RTJcdTY3MDlcdTYyNEJcdTVERTVcdTk1MkVcdTRGMUFcdTk1MTlcdTRGNERcdUZGMDlcdTMwMDJcblx0ICogXHU2ODA3XHU3QjdFXHU1MjIwXHU5NjY0XHU1QjhDXHU2MjEwXHU1NDBFXHVGRjBDXHU2MzA5XHU2MjY3XHU4ODRDXHU2NUY2XHU3Njg0XHU2NUIwXHU5QzlDXHU1MTg1XHU1QkI5XHU2MjhBXHU1M0Q3XHU1RjcxXHU1NENEXHU3Njg0XHU2NUUyXHU2NzA5XHU5NTJFXHU2NTM5XHU2MzA3XHU2QjYzXHU3ODZFXHU2ODA3XHU5ODk4XHUzMDAyXG5cdCAqL1xuXHRwcml2YXRlIGFzeW5jIHJlbWFwRXhpc3RpbmdLZXlzKGFwcGx5OiBNaWdyYXRpb25BcHBseVJlc3VsdCk6IFByb21pc2U8c3RyaW5nIHwgbnVsbD4ge1xuXHRcdGNvbnN0IHJlbWFwRWRpdHM6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgZGVwdGg6IERlcHRoIHwgbnVsbCB9PiA9IFtdO1xuXHRcdGZvciAoY29uc3QgW3BhdGgsIGNvbnRlbnRdIG9mIGFwcGx5LmZyZXNoQ29udGVudHMpIHtcblx0XHRcdGNvbnN0IGV4aXN0aW5nID0gdGhpcy5wbHVnaW4uc3RvcmUuZGF0YVtwYXRoXTtcblx0XHRcdGlmICghZXhpc3RpbmcpIGNvbnRpbnVlO1xuXHRcdFx0Y29uc3Qgd3JpdGVLZXlzID0gbmV3IFNldChcblx0XHRcdFx0dGhpcy5zY2FuLmhpdHMuZmlsdGVyKChoKSA9PiBoLnBhdGggPT09IHBhdGgpLm1hcCgoaCkgPT4gaC5rZXkpLFxuXHRcdFx0KTtcblx0XHRcdGNvbnN0IHJlbWFwcyA9IGNvbXB1dGVNaWdyYXRpb25LZXlSZW1hcHMoY29udGVudCwgT2JqZWN0LmtleXMoZXhpc3RpbmcpLCB3cml0ZUtleXMpO1xuXHRcdFx0Zm9yIChjb25zdCByZW1hcCBvZiByZW1hcHMpIHtcblx0XHRcdFx0Y29uc3QgZGVwdGggPSBhc0RlcHRoKGV4aXN0aW5nW3JlbWFwLm9sZEtleV0pO1xuXHRcdFx0XHRpZiAoIWRlcHRoKSBjb250aW51ZTtcblx0XHRcdFx0Ly8gXHU3NkVFXHU2ODA3XHU5NTJFXHU0RTBFXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFXHU1MUIyXHU3QTgxXHU2NUY2XHU4QkE5XHU0RjREXHVGRjFBXHU2ODA3XHU3QjdFXHU2NjJGXHU4RkMxXHU3OUZCXHU3Njg0XHU3NzFGXHU1MDNDXHU2RTkwXHVGRjBDXG5cdFx0XHRcdC8vIFx1OTFDRFx1NjYyMFx1NUMwNFx1N0VERFx1NEUwRFx1ODBGRFx1ODk4Nlx1NzZENlx1NUI4M1x1RkYxQlx1OEJBOVx1NEY0RFx1NzY4NFx1NjVFN1x1OTUyRVx1NjIxMFx1NEUzQVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTNFRlx1NkUwNVx1NzQwNlx1MzAwMlxuXHRcdFx0XHRpZiAod3JpdGVLZXlzLmhhcyhyZW1hcC5uZXdLZXkpKSBjb250aW51ZTtcblx0XHRcdFx0cmVtYXBFZGl0cy5wdXNoKHsgcGF0aCwga2V5OiByZW1hcC5vbGRLZXksIGRlcHRoOiBudWxsIH0pO1xuXHRcdFx0XHRyZW1hcEVkaXRzLnB1c2goeyBwYXRoLCBrZXk6IHJlbWFwLm5ld0tleSwgZGVwdGggfSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmIChyZW1hcEVkaXRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG5cdFx0Y29uc3QgcmVtYXBwZWQgPSBhd2FpdCB0aGlzLnBsdWdpbi5zdG9yZS5tdXRhdGUocmVtYXBFZGl0cyk7XG5cdFx0aWYgKCFyZW1hcHBlZC5vaykge1xuXHRcdFx0cmV0dXJuIGBcdTI2QTAgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHU1OTMxXHU4RDI1XHVGRjFBJHtyZW1hcHBlZC5lcnJvciA/PyBcIlx1NjcyQVx1NzdFNVx1OTUxOVx1OEJFRlwifVx1RkYwOFx1NEUwRFx1NUY3MVx1NTRDRFx1OEZDMVx1NzlGQlx1NjcyQ1x1NEY1M1x1RkYwOWA7XG5cdFx0fVxuXHRcdHJldHVybiBgXHU2NUUyXHU2NzA5XHU5NTJFXHU5MUNEXHU2NjIwXHU1QzA0XHVGRjFBJHtyZW1hcEVkaXRzLmxlbmd0aCAvIDJ9IFx1Njc2MVx1NURGMlx1OERERlx1OTY4Rlx1NjVCMFx1NjU4N1x1NjcyQyBcdTI3MTNgO1xuXHR9XG5cblx0b25DbG9zZSgpOiB2b2lkIHtcblx0XHR0aGlzLmNvbnRlbnRFbC5lbXB0eSgpO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBMaXZlIFByZXZpZXdcdUZGMDhcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdUZGMDlcdTRFMEFcdTgyNzJcdUZGMUFDb2RlTWlycm9yIDYgVmlld1BsdWdpblx1RkYwQ1x1NjMwOSBBVFggXHU2ODA3XHU5ODk4XHU4ODRDXG4gKiBcdTc2ODRcdTg4NENcdTdFQTcgZGVjb3JhdGlvbiBcdTRFMEFcdTgyNzJcdTMwMDJcdTUxNjhcdTY1ODdcdTY4NjNcdTYyNkJcdTYzQ0ZcdTRFMDBcdTZCMjFcdTRFRTVcdTZCNjNcdTc4NkVcdTU5MDRcdTc0MDYgZnJvbnRtYXR0ZXIvXHU0RUUzXHU3ODAxXHU1NkY0XHU2ODBGXG4gKiBcdTRFMEVcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTc2ODRcdTUxRkFcdTczQjBcdTZCMjFcdTVFOEZcdUZGMUJcdTYyNkJcdTYzQ0ZcdTkwM0JcdThGOTFcdTRFMEUgbWFya2Rvd24tc2Nhbi50cyBcdTU0MENcdTZFOTBcdTRGNDZcdTRFMERcdTRGOURcdThENTZcdTY1ODdcdTRFRjYgSU9cdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBFeHRlbnNpb24gfSBmcm9tIFwiQGNvZGVtaXJyb3Ivc3RhdGVcIjtcbmltcG9ydCB7IFJhbmdlU2V0QnVpbGRlciwgU3RhdGVFZmZlY3QsIFN0YXRlRmllbGQgfSBmcm9tIFwiQGNvZGVtaXJyb3Ivc3RhdGVcIjtcbmltcG9ydCB0eXBlIHsgRGVjb3JhdGlvblNldCwgUGx1Z2luVmFsdWUsIFZpZXdVcGRhdGUgfSBmcm9tIFwiQGNvZGVtaXJyb3Ivdmlld1wiO1xuaW1wb3J0IHsgRGVjb3JhdGlvbiwgRWRpdG9yVmlldywgVmlld1BsdWdpbiB9IGZyb20gXCJAY29kZW1pcnJvci92aWV3XCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoIH0gZnJvbSBcIi4vY29yZVwiO1xuaW1wb3J0IHsgc2NhbkF0eExpbmVzIH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuXG4vKiogXHU2NTcwXHU2MzZFXHU1RkVCXHU3MTY3XHU3MjQ4XHU2NzJDXHVGRjFBXHU1MTk5XHU1MTY1L1x1NTkxNlx1OTBFOFx1NEZFRVx1NjUzOVx1NTQwRVx1OTAxMlx1NTg5RVx1RkYwQ1x1OUE3MVx1NTJBOFx1ODhDNVx1OTk3MFx1OTFDRFx1NUVGQVx1MzAwMiAqL1xuZXhwb3J0IGNvbnN0IHJkRGF0YVZlcnNpb25FZmZlY3QgPSBTdGF0ZUVmZmVjdC5kZWZpbmU8bnVtYmVyPigpO1xuXG4vKiogXHU2NTg3XHU0RUY2XHU4REVGXHU1Rjg0XHU4OUUzXHU2NzkwXHU3RjEzXHU1QjU4XHU1OTMxXHU2NTQ4XHU0RkUxXHU1M0Y3XHVGRjFBXHU1MjA3XHU2MzYyXHU3QjE0XHU4QkIwL1x1OTFDRFx1NTQ3RFx1NTQwRFx1NTQwRVx1ODlFNlx1NTNEMVx1OTFDRFx1NjVCMFx1ODlFM1x1Njc5MFx1NUY1M1x1NTI0RFx1NjU4N1x1NEVGNlx1MzAwMiAqL1xuZXhwb3J0IGNvbnN0IHJkSW52YWxpZGF0ZVBhdGhFZmZlY3QgPSBTdGF0ZUVmZmVjdC5kZWZpbmU8bnVsbD4oKTtcblxuZXhwb3J0IHR5cGUgTG9va3VwRGVwdGhGbiA9IChwYXRoOiBzdHJpbmcsIG5vcm1hbGl6ZWRUZXh0OiBzdHJpbmcsIG9jY3VycmVuY2U6IG51bWJlcikgPT4gRGVwdGggfCBudWxsO1xuZXhwb3J0IHR5cGUgUGF0aEZvclZpZXdGbiA9ICh2aWV3OiBFZGl0b3JWaWV3KSA9PiBzdHJpbmcgfCBudWxsO1xuXG5pbnRlcmZhY2UgU2NhbkNvbmZpZyB7XG5cdGxvb2t1cERlcHRoOiBMb29rdXBEZXB0aEZuO1xuXHRwYXRoRm9yVmlldzogUGF0aEZvclZpZXdGbjtcbn1cblxuY29uc3QgdmVyc2lvbkZpZWxkID0gU3RhdGVGaWVsZC5kZWZpbmU8bnVtYmVyPih7XG5cdGNyZWF0ZTogKCkgPT4gMCxcblx0dXBkYXRlKHZhbHVlLCB0cikge1xuXHRcdGZvciAoY29uc3QgZWZmZWN0IG9mIHRyLmVmZmVjdHMpIHtcblx0XHRcdGlmIChlZmZlY3QuaXMocmREYXRhVmVyc2lvbkVmZmVjdCkpIHJldHVybiBlZmZlY3QudmFsdWU7XG5cdFx0fVxuXHRcdHJldHVybiB2YWx1ZTtcblx0fSxcbn0pO1xuXG5jb25zdCBpbnZhbGlkYXRlRmllbGQgPSBTdGF0ZUZpZWxkLmRlZmluZTxudW1iZXI+KHtcblx0Y3JlYXRlOiAoKSA9PiAwLFxuXHR1cGRhdGUodmFsdWUsIHRyKSB7XG5cdFx0Zm9yIChjb25zdCBlZmZlY3Qgb2YgdHIuZWZmZWN0cykge1xuXHRcdFx0aWYgKGVmZmVjdC5pcyhyZEludmFsaWRhdGVQYXRoRWZmZWN0KSkgcmV0dXJuIHZhbHVlICsgMTtcblx0XHR9XG5cdFx0cmV0dXJuIHZhbHVlO1xuXHR9LFxufSk7XG5cbmNvbnN0IGludGVuc2l2ZUxpbmUgPSBEZWNvcmF0aW9uLmxpbmUoeyBjbGFzczogXCJyZC1pbnRlbnNpdmVcIiB9KTtcbmNvbnN0IHNraW1MaW5lID0gRGVjb3JhdGlvbi5saW5lKHsgY2xhc3M6IFwicmQtc2tpbVwiIH0pO1xuXG4vKipcbiAqIFx1NzUyOFx1NTE3MVx1NEVBQlx1NzY4NCBzY2FuQXR4TGluZXMgXHU2MjZCXHU2M0NGIENNIFRleHQgXHU1RTc2XHU0RUE3XHU1MUZBXHU2ODA3XHU5ODk4XHU4ODRDXHU4OEM1XHU5OTcwXHUzMDAyXG4gKiBvY2N1cnJlbmNlIFx1NUZDNVx1OTg3Qlx1NjMwOVx1NTE2OFx1NjU4N1x1OEJBMVx1NjU3MFx1RkYwQ1x1NTZFMFx1NkI2NFx1NjI2Qlx1NjNDRlx1ODMwM1x1NTZGNFx1NjYyRlx1NjU3NFx1NEUyQVx1NjU4N1x1Njg2M1x1ODAwQ1x1OTc1RVx1NTNFRlx1ODlDNlx1NTMzQVx1RkYxQlxuICogXHU2ODA3XHU5ODk4XHU4ODRDXHU1M0VBXHU2NzA5XHU4OEM1XHU5OTcwXHU4RjkzXHU1MUZBXHU3Njg0XHU4ODRDXHU2NTcwXHU2NjJGXHU2ODA3XHU5ODk4XHU5MUNGXHU3RUE3XHVGRjBDXHU1OTI3XHU2NTg3XHU2ODYzXHU2MjEwXHU2NzJDXHU1M0VGXHU2M0E1XHU1M0Q3XHUzMDAyXG4gKi9cbmZ1bmN0aW9uIGJ1aWxkRGVjb3JhdGlvbnModmlldzogRWRpdG9yVmlldywgY29uZmlnOiBTY2FuQ29uZmlnKTogRGVjb3JhdGlvblNldCB7XG5cdGNvbnN0IGRvYyA9IHZpZXcuc3RhdGUuZG9jO1xuXHRjb25zdCBwYXRoID0gY29uZmlnLnBhdGhGb3JWaWV3KHZpZXcpO1xuXHRjb25zdCBidWlsZGVyID0gbmV3IFJhbmdlU2V0QnVpbGRlcjxEZWNvcmF0aW9uPigpO1xuXHRpZiAoIXBhdGgpIHJldHVybiBidWlsZGVyLmZpbmlzaCgpO1xuXG5cdGNvbnN0IGhlYWRpbmdzID0gc2NhbkF0eExpbmVzKGRvYy5saW5lcywgKGkpID0+IGRvYy5saW5lKGkgKyAxKS50ZXh0KTtcblx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0Zm9yIChjb25zdCBoZWFkaW5nIG9mIGhlYWRpbmdzKSB7XG5cdFx0Y29uc3Qgb2NjdXJyZW5jZSA9IChjb3VudHMuZ2V0KGhlYWRpbmcubm9ybWFsaXplZCkgPz8gMCkgKyAxO1xuXHRcdGNvdW50cy5zZXQoaGVhZGluZy5ub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRjb25zdCBkZXB0aCA9IGNvbmZpZy5sb29rdXBEZXB0aChwYXRoLCBoZWFkaW5nLm5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdGlmIChkZXB0aCAhPT0gXCJpbnRlbnNpdmVcIiAmJiBkZXB0aCAhPT0gXCJza2ltXCIpIGNvbnRpbnVlO1xuXHRcdC8vIENNIFx1ODg0Q1x1NTNGNyAxLWJhc2VkXHVGRjBDXHU2MjZCXHU2M0NGXHU3RDIyXHU1RjE1IDAtYmFzZWRcdTMwMDJcblx0XHRjb25zdCBsaW5lID0gZG9jLmxpbmUoaGVhZGluZy5saW5lICsgMSk7XG5cdFx0YnVpbGRlci5hZGQobGluZS5mcm9tLCBsaW5lLmZyb20sIGRlcHRoID09PSBcImludGVuc2l2ZVwiID8gaW50ZW5zaXZlTGluZSA6IHNraW1MaW5lKTtcblx0fVxuXHRyZXR1cm4gYnVpbGRlci5maW5pc2goKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlYWRpbmdEZXB0aEV4dGVuc2lvbihjb25maWc6IFNjYW5Db25maWcpOiBFeHRlbnNpb24ge1xuXHRjb25zdCBwbHVnaW4gPSBWaWV3UGx1Z2luLmZyb21DbGFzcyhcblx0XHRjbGFzcyBpbXBsZW1lbnRzIFBsdWdpblZhbHVlIHtcblx0XHRcdGRlY29yYXRpb25zOiBEZWNvcmF0aW9uU2V0O1xuXHRcdFx0cHJpdmF0ZSBidWlsdFZlcnNpb24gPSAtMTtcblx0XHRcdHByaXZhdGUgYnVpbHRJbnZhbGlkYXRpb24gPSAtMTtcblxuXHRcdFx0Y29uc3RydWN0b3IodmlldzogRWRpdG9yVmlldykge1xuXHRcdFx0XHR0aGlzLmRlY29yYXRpb25zID0gdGhpcy5yZWJ1aWxkKHZpZXcpO1xuXHRcdFx0fVxuXG5cdFx0XHR1cGRhdGUodXBkYXRlOiBWaWV3VXBkYXRlKTogdm9pZCB7XG5cdFx0XHRcdGNvbnN0IHZlcnNpb24gPSB1cGRhdGUuc3RhdGUuZmllbGQodmVyc2lvbkZpZWxkKTtcblx0XHRcdFx0Y29uc3QgaW52YWxpZGF0aW9uID0gdXBkYXRlLnN0YXRlLmZpZWxkKGludmFsaWRhdGVGaWVsZCk7XG5cdFx0XHRcdGlmIChcblx0XHRcdFx0XHR1cGRhdGUuZG9jQ2hhbmdlZCB8fFxuXHRcdFx0XHRcdHZlcnNpb24gIT09IHRoaXMuYnVpbHRWZXJzaW9uIHx8XG5cdFx0XHRcdFx0aW52YWxpZGF0aW9uICE9PSB0aGlzLmJ1aWx0SW52YWxpZGF0aW9uXG5cdFx0XHRcdCkge1xuXHRcdFx0XHRcdHRoaXMuZGVjb3JhdGlvbnMgPSB0aGlzLnJlYnVpbGQodXBkYXRlLnZpZXcpO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cblx0XHRcdHByaXZhdGUgcmVidWlsZCh2aWV3OiBFZGl0b3JWaWV3KTogRGVjb3JhdGlvblNldCB7XG5cdFx0XHRcdHRoaXMuYnVpbHRWZXJzaW9uID0gdmlldy5zdGF0ZS5maWVsZCh2ZXJzaW9uRmllbGQpO1xuXHRcdFx0XHR0aGlzLmJ1aWx0SW52YWxpZGF0aW9uID0gdmlldy5zdGF0ZS5maWVsZChpbnZhbGlkYXRlRmllbGQpO1xuXHRcdFx0XHRyZXR1cm4gYnVpbGREZWNvcmF0aW9ucyh2aWV3LCBjb25maWcpO1xuXHRcdFx0fVxuXHRcdH0sXG5cdFx0eyBkZWNvcmF0aW9uczogKHYpID0+IHYuZGVjb3JhdGlvbnMgfSxcblx0KTtcblx0cmV0dXJuIFt2ZXJzaW9uRmllbGQsIGludmFsaWRhdGVGaWVsZCwgcGx1Z2luXTtcbn1cbiIsICIvKipcbiAqIHJlYWRpbmctZGVwdGggXHU3RUFGXHU5MDNCXHU4RjkxXHU2ODM4XHU1RkMzXHVGRjFBXHU2NTcwXHU2MzZFXHU2QTIxXHU1NzhCXHUzMDAxXHU4OUM0XHU4MzAzXHU1MzE2XHUzMDAxXHU5NTJFXHU4OUUzXHU2NzkwXHUzMDAxXHU4QkZCLVx1NjUzOS1cdTUxOTlcdTU0MDhcdTVFNzZcdTMwMDFcbiAqIFx1OEZDMVx1NzlGQlx1NjI2Qlx1NjNDRlx1N0VEM1x1Njc5Q1x1NEUwRVx1NzNCMFx1NjcwOVx1NkUwNVx1NTM1NVx1NzY4NFx1NUJGOVx1NkJENFx1MzAwMlx1NEUwRFx1NEY5RFx1OEQ1NiBPYnNpZGlhbiAvIERPTVx1RkYwQ1x1NTNFRlx1NTM1NVx1NkQ0Qlx1MzAwMlxuICovXG5cbmV4cG9ydCB0eXBlIERlcHRoID0gXCJpbnRlbnNpdmVcIiB8IFwic2tpbVwiO1xuXG4vKipcbiAqIFx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgKFx1NjgwN1x1OTg5OFx1OTUyRSBcdTIxOTIgXHU2REYxXHU1RUE2KVx1MzAwMlx1NjgwN1x1OTg5OFx1OTUyRVx1NEUzQVx1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQ1x1RkYwQ1x1OTFDRFx1NTkwRFx1NjgwN1x1OTg5OFx1N0IyQyBOIFx1NkIyMVx1NTFGQVx1NzNCMFx1NUUyNiBgI05gIFx1NTQwRVx1N0YwMFx1MzAwMlxuICogXHU1MDNDXHU3QzdCXHU1NzhCXHU2NjJGIHVua25vd24gXHU4MDBDXHU0RTBEXHU2NjJGIERlcHRoXHVGRjFBXHU1OTE2XHU5MEU4XHU2MjRCXHU1MTk5XHU3Njg0XHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHU1MzlGXHU2ODM3XHU0RkREXHU3NTU5XHU1NzI4XHU1MTg1XHU1QjU4XHU0RTBFXHU1MTk5XHU1NkRFXHU0RTJEXHVGRjBDXG4gKiBcdTRFMERcdTg4QUJcdTk3NTlcdTlFRDhcdTRFMjJcdTVGMDNcdUZGMDhcdTRFMjJcdTU5MzFcdTdCNDlcdTRFOEVcdTYzRDJcdTRFRjZcdTY2RkZcdTc1MjhcdTYyMzdcdTUyMjBcdTY1NzBcdTYzNkVcdUZGMDlcdUZGMUJcdThCRkJcdTUzRDYvXHU2RTMyXHU2N0QzXHU4RkI5XHU3NTRDXHU3NTI4IGFzRGVwdGggXHU2ODIxXHU5QThDXHUzMDAyXG4gKi9cbmV4cG9ydCB0eXBlIERlcHRoRGF0YSA9IFJlY29yZDxzdHJpbmcsIFJlY29yZDxzdHJpbmcsIHVua25vd24+PjtcblxuZXhwb3J0IGNvbnN0IERFUFRIX0NZQ0xFOiAoRGVwdGggfCBudWxsKVtdID0gW251bGwsIFwiaW50ZW5zaXZlXCIsIFwic2tpbVwiXTtcblxuLyoqIFx1ODlDNFx1ODMwM1x1NTMxNlx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1RkYxQVx1NTM4Qlx1N0YyOVx1NjI0MFx1NjcwOVx1OEZERVx1N0VFRFx1N0E3QVx1NzY3RFx1NEUzQVx1NTM1NVx1NEUyQVx1N0E3QVx1NjgzQ1x1NUU3Nlx1NTNCQlx1OTk5Nlx1NUMzRVx1N0E3QVx1NzY3RFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZVdoaXRlc3BhY2Uoczogc3RyaW5nKTogc3RyaW5nIHtcblx0cmV0dXJuIHMucmVwbGFjZSgvXFxzKy9nLCBcIiBcIikudHJpbSgpO1xufVxuXG4vKipcbiAqIFx1NTI2NVx1NzlCQlx1ODg0Q1x1NTE4NSBNYXJrZG93biBcdTY4MDdcdThCQjBcdUZGMENcdTkwM0NcdThGRDFcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEYgRE9NIFx1NzY4NCB0ZXh0Q29udGVudFx1MjAxNFx1MjAxNFxuICogXHU3RjE2XHU4RjkxXHU2QTIxXHU1RjBGL1x1NTIwN1x1NjM2Mlx1NTQ3RFx1NEVFNFx1NjJGRlx1NTIzMFx1NzY4NFx1NjYyRlx1NTM5Rlx1NTlDQlx1NkU5MFx1NzgwMVx1NjU4N1x1NjcyQ1x1RkYwQ1x1OTYwNVx1OEJGQlx1NkEyMVx1NUYwRlx1NjJGRlx1NTIzMFx1NzY4NFx1NjYyRlx1NkUzMlx1NjdEM1x1NTQwRVx1NjU4N1x1NjcyQ1x1RkYwQ1xuICogXHU0RTI0XHU4RkI5XHU1RkM1XHU5ODdCXHU2NTM2XHU2NTVCXHU1MjMwXHU1NDBDXHU0RTAwXHU0RTJBXHU5NTJFXHVGRjBDXHU1NDI2XHU1MjE5IGAjIyAqKkEqKmAgXHU4RkQ5XHU3QzdCXHU2ODA3XHU5ODk4XHU4REU4XHU2QTIxXHU1RjBGXHU1MzM5XHU5MTREXHU0RTBEXHU0RTBBXHUzMDAyXG4gKiBcdTUzRUFcdTg5ODZcdTc2RDZcdTVFMzhcdTg5QzFcdTVGM0FcdThDMDMvXHU5NEZFXHU2M0E1L1x1NEVFM1x1NzgwMS9cdTlBRDhcdTRFQUUvXHU1MjIwXHU5NjY0XHU3RUJGXHVGRjFCSFRNTCBcdTY4MDdcdTdCN0VcdTdCNDlcdTY3ODFcdTdBRUZcdThGOTNcdTUxNjVcdTYzMDlcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHN0cmlwSW5saW5lTWFya2Rvd24oczogc3RyaW5nKTogc3RyaW5nIHtcblx0bGV0IG91dCA9IHM7XG5cdGZvciAobGV0IHBhc3MgPSAwOyBwYXNzIDwgNDsgcGFzcysrKSB7XG5cdFx0Y29uc3QgcHJldiA9IG91dDtcblx0XHRvdXQgPSBvdXRcblx0XHRcdC8vIFx1NTZGRVx1NzI0N1x1NEUwRVx1OTRGRVx1NjNBNVx1RkYxQSFbYWx0XSh1cmwpIFx1MjE5MiBhbHRcdUZGMUJbdGV4dF0odXJsKSBcdTIxOTIgdGV4dFxuXHRcdFx0LnJlcGxhY2UoLyFcXFsoW15cXF1dKilcXF1cXChbXildKlxcKS9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvXFxbKFteXFxdXSopXFxdXFwoW14pXSpcXCkvZywgXCIkMVwiKVxuXHRcdFx0Ly8gXHU1RjE1XHU3NTI4XHU1RjBGXHU5NEZFXHU2M0E1XHVGRjFBW3RleHRdW3JlZl0gXHUyMTkyIHRleHRcblx0XHRcdC5yZXBsYWNlKC9cXFsoW15cXF1dKilcXF1cXFtbXlxcXV0qXFxdL2csIFwiJDFcIilcblx0XHRcdC8vIFx1ODg0Q1x1NTE4NVx1NEVFM1x1NzgwMVx1RkYwOFx1NEVGQlx1NjEwRlx1OTU3Rlx1NUVBNlx1NTNDRFx1NUYxNVx1NTNGN1x1NEUzMlx1RkYwOVxuXHRcdFx0LnJlcGxhY2UoL2ArKFteYF0qPylgKy9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTVGM0FcdThDMDNcdUZGMUFcdTY3MDBcdTUxODVcdTVDNDJcdTUxNDhcdTUyNjVcdUZGMENcdTVGQUFcdTczQUZcdTU5MDRcdTc0MDZcdTVENENcdTU5NTdcblx0XHRcdC5yZXBsYWNlKC9cXCpcXCpcXCooW14qXSspXFwqXFwqXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXCpcXCooW14qXSspXFwqXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9cXCooW14qXSspXFwqL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9fX18oW15fXSspX19fL2csIFwiJDFcIilcblx0XHRcdC5yZXBsYWNlKC9fXyhbXl9dKylfXy9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvKD88IVtcXHddKV8oW15fXSspXyg/IVtcXHddKS9nLCBcIiQxXCIpXG5cdFx0XHQvLyBcdTlBRDhcdTRFQUVcdTRFMEVcdTUyMjBcdTk2NjRcdTdFQkZcblx0XHRcdC5yZXBsYWNlKC89PShbXj1dKyk9PS9nLCBcIiQxXCIpXG5cdFx0XHQucmVwbGFjZSgvfn4oW15+XSspfn4vZywgXCIkMVwiKTtcblx0XHRpZiAob3V0ID09PSBwcmV2KSBicmVhaztcblx0fVxuXHRyZXR1cm4gb3V0O1xufVxuXG4vKiogXHU4OUM0XHU4MzAzXHU1MzE2ICsgXHU1MjY1XHU4ODRDXHU1MTg1XHU2ODA3XHU4QkIwXHU3Njg0XHU1QjhDXHU2NTc0XHU5NTJFXHU3QkExXHU3RUJGXHVGRjFBXHU2MjQwXHU2NzA5XHU1MzM5XHU5MTREL1x1NTE5OVx1NTE2NVx1OERFRlx1NUY4NFx1NTE3MVx1NzUyOFx1OEZEOVx1NEUwMFx1NEUyQVx1NTFGRFx1NjU3MFx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIG5vcm1hbGl6ZUhlYWRpbmdLZXkoczogc3RyaW5nKTogc3RyaW5nIHtcblx0cmV0dXJuIG5vcm1hbGl6ZVdoaXRlc3BhY2Uoc3RyaXBJbmxpbmVNYXJrZG93bihzKSk7XG59XG5cbi8qKiAgbnVsbC1cdTUzOUZcdTU3OEJcdTVCRjlcdThDNjFcdUZGMUFcdTZFMDVcdTUzNTVcdTk1MkVcdTUzRUZcdTRFRTVcdTY2MkZcdTRFRkJcdTYxMEZcdTc1MjhcdTYyMzdcdTY1ODdcdTY3MkNcdUZGMDhcdTU0MkIgX19wcm90b19fXHVGRjA5XHVGRjBDXHU2NjZFXHU5MDFBXHU1QkY5XHU4QzYxXHU1QjU3XHU5NzYyXHU5MUNGXHU0RjFBXHU4OEFCXHU1NDFFXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gZW1wdHlSZWNvcmQ8Vj4oKTogUmVjb3JkPHN0cmluZywgVj4ge1xuXHRyZXR1cm4gT2JqZWN0LmNyZWF0ZShudWxsKSBhcyBSZWNvcmQ8c3RyaW5nLCBWPjtcbn1cblxuLyoqIFx1NkRGMVx1NjJGN1x1OEQxRCBEZXB0aERhdGEgXHU0RTNBIG51bGwtXHU1MzlGXHU1NzhCXHU1QkI5XHU1NjY4XHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gY2xvbmVEZXB0aERhdGEoZGF0YTogRGVwdGhEYXRhKTogRGVwdGhEYXRhIHtcblx0Y29uc3Qgb3V0OiBEZXB0aERhdGEgPSBlbXB0eVJlY29yZDxSZWNvcmQ8c3RyaW5nLCBEZXB0aD4+KCk7XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEpKSB7XG5cdFx0Y29uc3QgY29weSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIGNvcHlba2V5XSA9IGRlcHRoO1xuXHRcdG91dFtwYXRoXSA9IGNvcHk7XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuY29uc3QgT0NDX1NVRkZJWCA9IC9eKC4qPykoPzojKFxcZCspKSQvO1xuXG4vKipcbiAqIFx1NjI4QVx1NkUwNVx1NTM1NVx1OTUyRVx1ODlFM1x1Njc5MFx1NEUzQSB7IHRleHQsIG9jY3VycmVuY2UgfVx1MzAwMlxuICoga25vd25Ob3Jtc1x1RkYxQVx1OEJFNVx1NjU4N1x1NEVGNlx1NjI0MFx1NjcwOVx1NjgwN1x1OTg5OFx1RkYwOFx1ODlDNFx1ODMwM1x1NTMxNlx1NTQwRVx1RkYwOVx1NzY4NFx1NjU4N1x1NjcyQ1x1OTZDNlx1NTQwOFx1MzAwMlxuICogXHU4OUM0XHU1MjE5XHVGRjFBXG4gKiAgMS4gXHU5NTJFXHU2NTc0XHU0RjUzXHU4MEZEXHU3NkY0XHU2M0E1XHU1MzM5XHU5MTREXHU2N0QwXHU0RTJBXHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHU2NUY2XHVGRjBDXHU2MzA5XHU1QjU3XHU5NzYyXHU5NTJFXHU1OTA0XHU3NDA2XHVGRjA4b2NjdXJyZW5jZSAxXHVGRjA5XHUyMDE0XHUyMDE0XG4gKiAgICAgXHU3QjE0XHU4QkIwXHU5MUNDXHU3NzFGXHU3Njg0XHU1QjU4XHU1NzI4XHUzMDBDeHgjMlx1MzAwRFx1OEZEOVx1NjgzN1x1NzY4NFx1NjgwN1x1OTg5OFx1NjVGNlx1NEYxOFx1NTE0OFx1NUI1N1x1OTc2Mlx1NTMzOVx1OTE0RFx1RkYxQlxuICogIDIuIFx1NTQyNlx1NTIxOVx1ODJFNVx1OTUyRVx1NEVFNSBgIzxcdTY1NzBcdTVCNTc+YCBcdTdFRDNcdTVDM0VcdUZGMENcdTUyNjVcdTYzODlcdTU0MEVcdTdGMDBcdUZGMENcdTY1NzBcdTVCNTdcdTUzNzNcdTdCMkNcdTUxRTBcdTZCMjFcdTUxRkFcdTczQjBcdUZGMUJcbiAqICAzLiBcdTU0MjZcdTUyMTlcdTYzMDlcdTg4RjhcdTY1ODdcdTY3MkNcdTU5MDRcdTc0MDZcdUZGMENvY2N1cnJlbmNlIDFcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlc29sdmVFbnRyeUtleShcblx0a2V5OiBzdHJpbmcsXG5cdGtub3duTm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiB7IHRleHQ6IHN0cmluZzsgb2NjdXJyZW5jZTogbnVtYmVyIH0ge1xuXHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZShrZXkpO1xuXHRjb25zdCBtID0gT0NDX1NVRkZJWC5leGVjKG5vcm0pO1xuXHRpZiAobSkge1xuXHRcdGNvbnN0IGJhc2UgPSBub3JtYWxpemVXaGl0ZXNwYWNlKG1bMV0pO1xuXHRcdGNvbnN0IG4gPSBwYXJzZUludChtWzJdLCAxMCk7XG5cdFx0Ly8gXHU2RDg4XHU2QjY3XHU4OUM0XHU1MjE5XHVGRjA4cmV2aWV3ZXIgQmxvY2tlclx1RkYxQVx1OTc1OVx1OUVEOFx1OTUxOVx1N0VEMVx1NEUwRFx1NTNFRlx1NjNBNVx1NTNEN1x1RkYwOVx1RkYxQVxuXHRcdC8vIFx1NTQwRVx1N0YwMFx1NTdGQVx1NjU3MFx1NTcyOFx1NjU4N1x1NEVGNlx1NEUyRFx1NUI1OFx1NTcyOFx1NjVGNlx1RkYwQ2B4I05gIFx1NkMzOFx1OEZEQ1x1NjMwOVx1MzAwQ3ggXHU3Njg0XHU3QjJDIE4gXHU2QjIxXHU1MUZBXHU3M0IwXHUzMDBEXHU4OUUzXHU2NzkwXHUyMDE0XHUyMDE0XG5cdFx0Ly8gXHU1MzczXHU0RjdGXHU2NTg3XHU0RUY2XHU5MUNDXHU2MDcwXHU1OTdEXHU2NzA5XHU2ODA3XHU5ODk4XHU1QjU3XHU5NzYyXHU1M0VCIHgjTlx1MzAwMlx1OEZEOVx1NEZERFx1OEJDMVx1OEZDMVx1NzlGQi9cdTU0N0RcdTRFRTRcdTUxOTlcdTUxNjVcdTc2ODRcdTk1MkVcblx0XHQvLyBcdTZDMzhcdTRFMERcdTdFRDFcdTk1MTlcdTVCRjlcdThDNjFcdUZGMUJcdTRFRTNcdTRFRjdcdTY2MkZcdTMwMENcdTVCNTdcdTk3NjIgeCNOIFx1NjgwN1x1OTg5OFx1NEUwRVx1OTFDRFx1NTkwRCB4IFx1NTE3MVx1NUI1OFx1MzAwRFx1NjVGNlx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFxuXHRcdC8vIFx1NjVFMFx1NkNENVx1NzUyOFx1OTUyRVx1ODg2OFx1NzkzQVx1RkYwOFx1OEZDMVx1NzlGQlx1NUM0Mlx1NjhDMFx1NkQ0Qlx1NUU3Nlx1OEI2Nlx1NTQ0QVx1RkYwQ1x1NzUyOFx1NjIzN1x1OTcwMFx1NjUzOVx1NjgwN1x1OTg5OFx1OTA3Rlx1NUYwMFx1RkYwOVx1MzAwMlxuXHRcdGlmIChiYXNlLmxlbmd0aCA+IDAgJiYgbiA+PSAyICYmIGtub3duTm9ybXMuaGFzKGJhc2UpKSB7XG5cdFx0XHRyZXR1cm4geyB0ZXh0OiBiYXNlLCBvY2N1cnJlbmNlOiBuIH07XG5cdFx0fVxuXHR9XG5cdGlmIChrbm93bk5vcm1zLmhhcyhub3JtKSkge1xuXHRcdHJldHVybiB7IHRleHQ6IG5vcm0sIG9jY3VycmVuY2U6IDEgfTtcblx0fVxuXHRyZXR1cm4geyB0ZXh0OiBub3JtLCBvY2N1cnJlbmNlOiAxIH07XG59XG5cbi8qKiBcdTc1MUZcdTYyMTBcdTVCNThcdTUwQThcdTk1MkVcdUZGMUFcdTdCMkMgMSBcdTZCMjFcdTUxRkFcdTczQjBcdTRFMERcdTVFMjZcdTU0MEVcdTdGMDBcdUZGMENcdTdCMkMgTiBcdTZCMjFcdUZGMDhOXHUyMjY1Mlx1RkYwOVx1NUUyNiBgI05gXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gZW50cnlLZXlGb3IodGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpOiBzdHJpbmcge1xuXHRjb25zdCBub3JtID0gbm9ybWFsaXplV2hpdGVzcGFjZSh0ZXh0KTtcblx0cmV0dXJuIG9jY3VycmVuY2UgPj0gMiA/IGAke25vcm19IyR7b2NjdXJyZW5jZX1gIDogbm9ybTtcbn1cblxuLyoqIFx1NkRGMVx1NUVBNlx1NTAzQ1x1NTQwOFx1NkNENVx1NjVGNlx1OEZENFx1NTZERVx1NUI4M1x1RkYwQ1x1NTQyNlx1NTIxOSBudWxsXHUzMDAyICovXG5leHBvcnQgZnVuY3Rpb24gYXNEZXB0aCh2OiB1bmtub3duKTogRGVwdGggfCBudWxsIHtcblx0cmV0dXJuIHYgPT09IFwiaW50ZW5zaXZlXCIgfHwgdiA9PT0gXCJza2ltXCIgPyB2IDogbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQYXJzZWREZXB0aEZpbGUge1xuXHQvKiogXHU4OUUzXHU2NzkwXHU1MUZBXHU3Njg0XHU2NzYxXHU3NkVFXHVGRjFCXHU5NzVFXHU2Q0Q1XHU2REYxXHU1RUE2XHU1MDNDXHU2MzA5IGludGVuc2l2ZSBcdTUzNjBcdTRGNERcdTRGRERcdTc1NTlcdUZGMDhcdTk1MkVcdTRFMERcdTRFMjJcdUZGMDlcdUZGMENcdTZFMzJcdTY3RDNcdTVDNDJcdTVGRkRcdTc1NjVcdTMwMDIgKi9cblx0ZGF0YTogRGVwdGhEYXRhO1xuXHQvKiogSlNPTiBcdThCRURcdTZDRDVcdTk1MTlcdThCRUZcdTYyMTZcdTY4MzlcdTdFRDNcdTY3ODRcdTk1MTlcdThCRUZcdTRGRTFcdTYwNkZcdUZGMUJudWxsIFx1ODg2OFx1NzkzQVx1ODlFM1x1Njc5MFx1NjIxMFx1NTI5Rlx1MzAwMiAqL1xuXHRlcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0LyoqIFx1NkRGMVx1NUVBNlx1NTAzQ1x1OTc1RVx1NkNENVx1NzY4NFx1Njc2MVx1NzZFRVx1NkUwNVx1NTM1NVx1RkYwOHBhdGggOjoga2V5XHVGRjA5XHVGRjBDXHU4QkJFXHU3RjZFXHU5ODc1XHU3NTI4XHU0RThFXHU2M0QwXHU3OTNBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHUzMDAyICovXG5cdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xufVxuXG4vKiogXHU1QkJEXHU1QkI5XHU4OUUzXHU2NzkwIHJlYWRpbmctZGVwdGguanNvblx1RkYxQVx1NEVGQlx1NEY1NVx1NUYwMlx1NUUzOFx1OTBGRFx1ODQzRFx1NTE2NSBlcnJvclx1RkYwQ1x1N0VERFx1NEUwRFx1NjI5Qlx1NTFGQVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlRGVwdGhGaWxlKHJhdzogc3RyaW5nKTogUGFyc2VkRGVwdGhGaWxlIHtcblx0bGV0IHBhcnNlZDogdW5rbm93bjtcblx0dHJ5IHtcblx0XHRwYXJzZWQgPSBKU09OLnBhcnNlKHJhdyk7XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXR1cm4geyBkYXRhOiB7fSwgZXJyb3I6IGBKU09OIFx1OEJFRFx1NkNENVx1OTUxOVx1OEJFRlx1RkYxQSR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9YCwgaW52YWxpZERlcHRoS2V5czogW10gfTtcblx0fVxuXHRpZiAodHlwZW9mIHBhcnNlZCAhPT0gXCJvYmplY3RcIiB8fCBwYXJzZWQgPT09IG51bGwgfHwgQXJyYXkuaXNBcnJheShwYXJzZWQpKSB7XG5cdFx0cmV0dXJuIHsgZGF0YToge30sIGVycm9yOiBcIlx1NjgzOVx1ODI4Mlx1NzBCOVx1NUZDNVx1OTg3Qlx1NjYyRlx1NUJGOVx1OEM2MVx1RkYxQVx1N0IxNFx1OEJCMFx1OERFRlx1NUY4NCBcdTIxOTIgXHU2ODA3XHU5ODk4XHU2RTA1XHU1MzU1XCIsIGludmFsaWREZXB0aEtleXM6IFtdIH07XG5cdH1cblx0Y29uc3QgZGF0YTogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgRGVwdGg+PigpO1xuXHRjb25zdCBpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhwYXJzZWQgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG5cdFx0aWYgKHR5cGVvZiBlbnRyaWVzICE9PSBcIm9iamVjdFwiIHx8IGVudHJpZXMgPT09IG51bGwgfHwgQXJyYXkuaXNBcnJheShlbnRyaWVzKSkge1xuXHRcdFx0cmV0dXJuIHtcblx0XHRcdFx0ZGF0YToge30sXG5cdFx0XHRcdGVycm9yOiBgXHUzMDBDJHtwYXRofVx1MzAwRFx1NzY4NFx1NTAzQ1x1NUZDNVx1OTg3Qlx1NjYyRlx1NUJGOVx1OEM2MVx1RkYxQVx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQyBcdTIxOTIgaW50ZW5zaXZlL3NraW1gLFxuXHRcdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBbXSxcblx0XHRcdH07XG5cdFx0fVxuXHRcdGNvbnN0IGNsZWFuRW50cmllcyA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcyBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcblx0XHRcdC8vIFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1RkYxQVx1NkUzMlx1NjdEM1x1NUM0Mlx1NUZGRFx1NzU2NVx1NUI4M1x1RkYwOGFzRGVwdGggXHU0RTNBIG51bGxcdUZGMDlcdUZGMENcblx0XHRcdC8vIFx1NEY0Nlx1OTUyRVx1NEUwRVx1NTM5Rlx1NTAzQ1x1NEUwRFx1NEUyMlx1RkYwQ1x1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1NjJGQ1x1NTE5OVx1NTQwRVx1NTIxMlx1NTIwNlx1ODFFQVx1NTJBOFx1NjA2Mlx1NTkwRFx1MzAwMlxuXHRcdFx0Y2xlYW5FbnRyaWVzW2tleV0gPSBkZXB0aDtcblx0XHRcdGlmICghYXNEZXB0aChkZXB0aCkpIGludmFsaWREZXB0aEtleXMucHVzaChgJHtwYXRofSA6OiAke2tleX1gKTtcblx0XHR9XG5cdFx0ZGF0YVtwYXRoXSA9IGNsZWFuRW50cmllcztcblx0fVxuXHRyZXR1cm4geyBkYXRhLCBlcnJvcjogbnVsbCwgaW52YWxpZERlcHRoS2V5cyB9O1xufVxuXG4vKiogXHU1RThGXHU1MjE3XHU1MzE2XHU0RTNBXHU3QTMzXHU1QjlBXHU2ODNDXHU1RjBGXHVGRjFBXHU5NTJFXHU2MzkyXHU1RThGXHUzMDAxXHU0RTI0XHU3QTdBXHU2ODNDXHU3RjI5XHU4RkRCXHUzMDAxXHU2NzJCXHU1QzNFXHU2MzYyXHU4ODRDXHVGRjBDXHU1MUNGXHU1QzExXHU1NDBDXHU2QjY1XHU1MUIyXHU3QTgxXHU1NjZBXHU5N0YzXHUzMDAyICovXG4vKiogXHU1QjU3XHU3QjI2XHU0RTMyXHU1QjU3XHU1MTc4XHU1RThGXHU2QkQ0XHU4RjgzXHU1NjY4XHVGRjFBXHU1RThGXHU1MjE3XHU1MzE2XHU2MzkyXHU1RThGXHU1M0VBXHU1OTA0XHU3NDA2XHU1QjU3XHU3QjI2XHU0RTMyXHU5NTJFXHVGRjBDXHU1QjU3XHU1MTc4XHU1RThGXHU1MzczXHU5ODg0XHU2NzFGXHU5ODdBXHU1RThGXHUzMDAyICovXG5mdW5jdGlvbiBjb21wYXJlU3RyaW5ncyhhOiBzdHJpbmcsIGI6IHN0cmluZyk6IG51bWJlciB7XG5cdGlmIChhIDwgYikgcmV0dXJuIC0xO1xuXHRpZiAoYSA+IGIpIHJldHVybiAxO1xuXHRyZXR1cm4gMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNlcmlhbGl6ZURlcHRoRGF0YShkYXRhOiBEZXB0aERhdGEpOiBzdHJpbmcge1xuXHRjb25zdCBzb3J0ZWQ6IERlcHRoRGF0YSA9IHt9O1xuXHRmb3IgKGNvbnN0IHBhdGggb2YgT2JqZWN0LmtleXMoZGF0YSkuc29ydChjb21wYXJlU3RyaW5ncykpIHtcblx0XHRjb25zdCBlbnRyaWVzID0gZGF0YVtwYXRoXTtcblx0XHRjb25zdCBzb3J0ZWRFbnRyaWVzID0gZW1wdHlSZWNvcmQ8dW5rbm93bj4oKTtcblx0XHRmb3IgKGNvbnN0IGtleSBvZiBPYmplY3Qua2V5cyhlbnRyaWVzKS5zb3J0KGNvbXBhcmVTdHJpbmdzKSkge1xuXHRcdFx0c29ydGVkRW50cmllc1trZXldID0gZW50cmllc1trZXldO1xuXHRcdH1cblx0XHRzb3J0ZWRbcGF0aF0gPSBzb3J0ZWRFbnRyaWVzO1xuXHR9XG5cdHJldHVybiBKU09OLnN0cmluZ2lmeShzb3J0ZWQsIG51bGwsIDIpICsgXCJcXG5cIjtcbn1cblxuLyoqXG4gKiBcdTU3MjggYmFzZSBcdTRFMEFcdTUzOUZcdTU3MzBcdTVFOTRcdTc1MjggZWRpdHNcdUZGMUFcbiAqICAtIGRlcHRoIFx1NEUzQSBudWxsIFx1NjVGNlx1NTIyMFx1OTY2NFx1OEJFNVx1OTUyRVx1RkYwQ1x1N0E3QVx1NjU4N1x1NEVGNlx1NzY4NFx1Njc2MVx1NzZFRVx1ODg2OFx1NEUwMFx1NUU3Nlx1NTIyMFx1OTY2NFx1RkYxQlxuICogIC0gZGVwdGggXHU5NzVFXHU3QTdBXHU2NUY2XHU1MTk5XHU1MTY1XHVGRjA4XHU4OTg2XHU3NkQ2XHU2NUU3XHU1MDNDXHVGRjA5XHUzMDAyXG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL1x1NTQwQ1x1NkI2NVx1RkYwOVx1NTE5OVx1NTE2NVx1NzY4NFx1MzAwMVx1NEUwRFx1NTcyOCBlZGl0cyBcdTkxQ0NcdTc2ODRcdTY3NjFcdTc2RUVcdTUzOUZcdTY4MzdcdTRGRERcdTc1NTlcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGFwcGx5RWRpdHMoXG5cdGJhc2U6IERlcHRoRGF0YSxcblx0ZWRpdHM6IFJlYWRvbmx5QXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBkZXB0aDogRGVwdGggfCBudWxsIH0+LFxuKTogdm9pZCB7XG5cdGZvciAoY29uc3QgZWRpdCBvZiBlZGl0cykge1xuXHRcdGlmIChlZGl0LmRlcHRoID09PSBudWxsKSB7XG5cdFx0XHRjb25zdCBlbnRyaWVzID0gYmFzZVtlZGl0LnBhdGhdO1xuXHRcdFx0aWYgKCFlbnRyaWVzKSBjb250aW51ZTtcblx0XHRcdGRlbGV0ZSBlbnRyaWVzW2VkaXQua2V5XTtcblx0XHRcdGlmIChPYmplY3Qua2V5cyhlbnRyaWVzKS5sZW5ndGggPT09IDApIGRlbGV0ZSBiYXNlW2VkaXQucGF0aF07XG5cdFx0fSBlbHNlIHtcblx0XHRcdGlmICghYmFzZVtlZGl0LnBhdGhdKSBiYXNlW2VkaXQucGF0aF0gPSB7fTtcblx0XHRcdGJhc2VbZWRpdC5wYXRoXVtlZGl0LmtleV0gPSBlZGl0LmRlcHRoO1xuXHRcdH1cblx0fVxufVxuXG4vKipcbiAqIFx1OERFRlx1NUY4NFx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYwOFx1NjU4N1x1NEVGNlx1NjIxNlx1NjU4N1x1NEVGNlx1NTkzOVx1RkYwOVx1RkYxQVx1OEZENFx1NTZERVx1OTFDRFx1NjYyMFx1NUMwNFx1NTQwRVx1NzY4NFx1NjVCMFx1NUJGOVx1OEM2MVx1MzAwMlxuICogIC0gXHU3Q0JFXHU3ODZFXHU1NDdEXHU0RTJEIG9sZFBhdGggXHU3Njg0XHU5NTJFXHU2NTM5XHU0RTNBIG5ld1BhdGhcdUZGMUJcbiAqICAtIG9sZFBhdGggXHU2NjJGXHU2NTg3XHU0RUY2XHU1OTM5XHU2NUY2XHVGRjA4XHU5NTJFXHU0RUU1IGBvbGRQYXRoL2AgXHU1RjAwXHU1OTM0XHVGRjA5XHVGRjBDXHU2NTc0XHU2OEY1XHU1QjUwXHU2ODExXHU1RTczXHU3OUZCXHUzMDAyXG4gKiBcdTc2RUVcdTY4MDdcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjYqKlx1NTQwOFx1NUU3Nlx1ODAwQ1x1NEUwRFx1NjYyRlx1ODk4Nlx1NzZENioqXHVGRjFBXHU0RTBEXHU1MkE4XHU3Njg0XHU2NzYxXHU3NkVFXHU0RTBFXHU3OUZCXHU1MTY1XHU3Njg0XHU2NzYxXHU3NkVFXHU5MEZEXHU0RkREXHU3NTU5XHVGRjBDXG4gKiBcdTU0MENcdTRFMDBcdTY4MDdcdTk4OThcdTk1MkVcdTUxQjJcdTdBODFcdTY1RjZcdTc5RkJcdTUxNjVcdTc2ODRcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdUZGMDlcdTRGMThcdTUxNDhcdTMwMDJcdTRFMjRcdTkwNERcdTYyNkJcdTYzQ0ZcdTRGRERcdThCQzFcdTRFMEVcdThGOTNcdTUxNjVcdTk1MkVcdTVFOEZcdTY1RTBcdTUxNzNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlbWFwUGF0aChkYXRhOiBEZXB0aERhdGEsIG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogRGVwdGhEYXRhIHtcblx0Y29uc3QgcHJlZml4ID0gYCR7b2xkUGF0aH0vYDtcblx0Y29uc3QgaXNNb3ZlZCA9IChwYXRoOiBzdHJpbmcpOiBib29sZWFuID0+IHBhdGggPT09IG9sZFBhdGggfHwgcGF0aC5zdGFydHNXaXRoKHByZWZpeCk7XG5cdGlmICghT2JqZWN0LmtleXMoZGF0YSkuc29tZShpc01vdmVkKSkgcmV0dXJuIGRhdGE7XG5cblx0Y29uc3QgbW92ZWRUYXJnZXRzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcblx0Zm9yIChjb25zdCBwYXRoIG9mIE9iamVjdC5rZXlzKGRhdGEpKSB7XG5cdFx0aWYgKHBhdGggPT09IG9sZFBhdGgpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCk7XG5cdFx0ZWxzZSBpZiAocGF0aC5zdGFydHNXaXRoKHByZWZpeCkpIG1vdmVkVGFyZ2V0cy5zZXQocGF0aCwgbmV3UGF0aCArIHBhdGguc2xpY2Uob2xkUGF0aC5sZW5ndGgpKTtcblx0fVxuXG5cdGNvbnN0IG91dDogRGVwdGhEYXRhID0gZW1wdHlSZWNvcmQ8UmVjb3JkPHN0cmluZywgdW5rbm93bj4+KCk7XG5cdC8vIFx1N0IyQ1x1NEUwMFx1OTA0RFx1RkYxQVx1NjcyQVx1NzlGQlx1NTJBOFx1NzY4NFx1NTM5Rlx1NjgzN1x1NEZERFx1NzU1OVx1MzAwMlxuXHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyhkYXRhKSkge1xuXHRcdGlmICghbW92ZWRUYXJnZXRzLmhhcyhwYXRoKSkgb3V0W3BhdGhdID0gZW50cmllcztcblx0fVxuXHQvLyBcdTdCMkNcdTRFOENcdTkwNERcdUZGMUFcdTc5RkJcdTUxNjVcdTc2ODRcdTU0MDhcdTVFNzZcdTUyMzBcdTc2RUVcdTY4MDdcdUZGMENcdTU0MENcdTk1MkVcdTg5ODZcdTc2RDZcdUZGMDhcdTY1ODdcdTRFRjZcdTY3MDBcdTY1QjBcdTVGNTJcdTVDNUVcdTRGMThcdTUxNDhcdUZGMDlcdUZGMENcdTRGNDZcdTdFRERcdTRFMERcdTRFMjJcdTRFMERcdTUyQThcdTc2ODRcdTk1MkVcdTMwMDJcblx0Zm9yIChjb25zdCBbcGF0aCwgdGFyZ2V0XSBvZiBtb3ZlZFRhcmdldHMpIHtcblx0XHRpZiAoIW91dFt0YXJnZXRdKSBvdXRbdGFyZ2V0XSA9IGVtcHR5UmVjb3JkPHVua25vd24+KCk7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YVtwYXRoXSkpIHtcblx0XHRcdG91dFt0YXJnZXRdW2tleV0gPSBkZXB0aDtcblx0XHR9XG5cdH1cblx0cmV0dXJuIG91dDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTY2FuTWF0Y2gge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGtleTogc3RyaW5nO1xuXHRkZXB0aDogRGVwdGg7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uRGlmZiB7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTVGOTdcdTUyMzBcdUZGMDhcdTY4MDdcdTk4OThcdTVFMjZcdTY4MDdcdTdCN0VcdUZGMDlcdTc2ODRcdTYwM0JcdTY1NzBcdTMwMDIgKi9cblx0c2Nhbm5lZDogbnVtYmVyO1xuXHRzY2FubmVkSW50ZW5zaXZlOiBudW1iZXI7XG5cdHNjYW5uZWRTa2ltOiBudW1iZXI7XG5cdC8qKiBcdTYyNkJcdTYzQ0ZcdTUyMzBcdTc2ODRcdTY3NjFcdTc2RUVcdTU3MjhcdTczQjBcdTY3MDkgSlNPTiBcdTRFMkRcdTU3NDdcdTVERjJcdTUzMDVcdTU0MkJcdTRFMTRcdTZERjFcdTVFQTZcdTRFMDBcdTgxRjRcdUZGMDhcdTRFMERcdTYzOTJcdTY1QTUgSlNPTiBcdTY3MDlcdTk4OURcdTU5MTZcdTY3NjFcdTc2RUVcdUZGMDlcdTMwMDIgKi9cblx0bWF0Y2hlc0V4aXN0aW5nOiBib29sZWFuO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1MjMwXHU0RjQ2IEpTT04gXHU3RjNBXHU1OTMxXHU2MjE2XHU2REYxXHU1RUE2XHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHUzMDAyICovXG5cdG1pc3NpbmdPck1pc21hdGNoZWQ6IEFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgc2Nhbm5lZDogRGVwdGg7IGV4aXN0aW5nOiBEZXB0aCB8IG51bGwgfT47XG5cdC8qKiBKU09OIFx1OTFDQ1x1NjcwOVx1NEY0Nlx1NjI2Qlx1NjNDRlx1NkNBMVx1ODk4Nlx1NzZENlx1NTIzMFx1NzY4NFx1Njc2MVx1NzZFRVx1RkYwOFx1NTNFRlx1ODBGRFx1NjYyRlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NjIxNlx1NjI0Qlx1NTE5OVx1Njc2MVx1NzZFRVx1RkYwOVx1MzAwMiAqL1xuXHRleHRyYUluSnNvbjogQXJyYXk8eyBwYXRoOiBzdHJpbmc7IGtleTogc3RyaW5nOyBleGlzdGluZzogdW5rbm93biB9Pjtcblx0LyoqIEpTT04gXHU2MzVGXHU1NzRGXHU2NUY2XHU3Njg0XHU5NTE5XHU4QkVGXHU0RkUxXHU2MDZGXHVGRjA4XHU2QjY0XHU2NUY2XHU3M0IwXHU2NzA5XHU1MTg1XHU1QkI5XHU4OUM2XHU0RTNBXHU3QTdBXHVGRjA5XHUzMDAyICovXG5cdHBhcnNlRXJyb3I6IHN0cmluZyB8IG51bGw7XG59XG5cbi8qKiBcdTVCRjlcdTZCRDRcdThGQzFcdTc5RkJcdTYyNkJcdTYzQ0ZcdTdFRDNcdTY3OUNcdTRFMEVcdTczQjBcdTY3MDkgSlNPTiBcdTUxODVcdTVCQjlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBkaWZmU2NhbkFnYWluc3REYXRhKFxuXHRzY2FuOiBTY2FuTWF0Y2hbXSxcblx0Y3VycmVudFJhdzogc3RyaW5nIHwgbnVsbCxcbik6IE1pZ3JhdGlvbkRpZmYge1xuXHRsZXQgY3VycmVudDogRGVwdGhEYXRhID0ge307XG5cdGxldCBwYXJzZUVycm9yOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcblx0aWYgKGN1cnJlbnRSYXcgIT09IG51bGwpIHtcblx0XHRjb25zdCBwYXJzZWQgPSBwYXJzZURlcHRoRmlsZShjdXJyZW50UmF3KTtcblx0XHRjdXJyZW50ID0gcGFyc2VkLmRhdGE7XG5cdFx0cGFyc2VFcnJvciA9IHBhcnNlZC5lcnJvcjtcblx0fVxuXHQvLyBKU09OIFx1NUU4Rlx1NTIxN1x1NTMxNlx1NjJGQ1x1OTUyRVx1RkYxQVx1OERFRlx1NUY4NFx1NEUwRVx1NjgwN1x1OTg5OFx1OTBGRFx1NTQyQlx1NzUyOFx1NjIzN1x1NjU4N1x1NjcyQ1x1RkYwQ1x1N0E3QVx1NjgzQ1x1NjJGQ1x1NjNBNVx1NEYxQVx1NEVBN1x1NzUxRlx1OERFOFx1OTUyRVx1NkI2N1x1NEU0OVx1MzAwMlxuXHRjb25zdCBwYWlyS2V5ID0gKHBhdGg6IHN0cmluZywga2V5OiBzdHJpbmcpOiBzdHJpbmcgPT4gSlNPTi5zdHJpbmdpZnkoW3BhdGgsIGtleV0pO1xuXHRjb25zdCBzY2FubmVkS2V5cyA9IG5ldyBNYXA8c3RyaW5nLCBEZXB0aD4oKTtcblx0Zm9yIChjb25zdCBtIG9mIHNjYW4pIHNjYW5uZWRLZXlzLnNldChwYWlyS2V5KG0ucGF0aCwgbS5rZXkpLCBtLmRlcHRoKTtcblxuXHRjb25zdCBtaXNzaW5nT3JNaXNtYXRjaGVkOiBNaWdyYXRpb25EaWZmW1wibWlzc2luZ09yTWlzbWF0Y2hlZFwiXSA9IFtdO1xuXHRmb3IgKGNvbnN0IG0gb2Ygc2Nhbikge1xuXHRcdGNvbnN0IGV4aXN0aW5nID0gY3VycmVudFttLnBhdGhdPy5bbS5rZXldO1xuXHRcdGNvbnN0IGV4ID0gZXhpc3RpbmcgIT09IHVuZGVmaW5lZCA/IGFzRGVwdGgoZXhpc3RpbmcpIDogbnVsbDtcblx0XHRpZiAoZXggIT09IG0uZGVwdGgpIHtcblx0XHRcdG1pc3NpbmdPck1pc21hdGNoZWQucHVzaCh7IHBhdGg6IG0ucGF0aCwga2V5OiBtLmtleSwgc2Nhbm5lZDogbS5kZXB0aCwgZXhpc3Rpbmc6IGV4IH0pO1xuXHRcdH1cblx0fVxuXHRjb25zdCBleHRyYUluSnNvbjogTWlncmF0aW9uRGlmZltcImV4dHJhSW5Kc29uXCJdID0gW107XG5cdGZvciAoY29uc3QgW3BhdGgsIGVudHJpZXNdIG9mIE9iamVjdC5lbnRyaWVzKGN1cnJlbnQpKSB7XG5cdFx0Zm9yIChjb25zdCBba2V5LCBkZXB0aF0gb2YgT2JqZWN0LmVudHJpZXMoZW50cmllcykpIHtcblx0XHRcdGlmICghc2Nhbm5lZEtleXMuaGFzKHBhaXJLZXkocGF0aCwga2V5KSkpIHtcblx0XHRcdFx0ZXh0cmFJbkpzb24ucHVzaCh7IHBhdGgsIGtleSwgZXhpc3Rpbmc6IGRlcHRoIH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRsZXQgc2Nhbm5lZEludGVuc2l2ZSA9IDA7XG5cdGxldCBzY2FubmVkU2tpbSA9IDA7XG5cdGZvciAoY29uc3QgbSBvZiBzY2FuKSB7XG5cdFx0aWYgKG0uZGVwdGggPT09IFwiaW50ZW5zaXZlXCIpIHNjYW5uZWRJbnRlbnNpdmUrKztcblx0XHRlbHNlIHNjYW5uZWRTa2ltKys7XG5cdH1cblx0cmV0dXJuIHtcblx0XHRzY2FubmVkOiBzY2FuLmxlbmd0aCxcblx0XHRzY2FubmVkSW50ZW5zaXZlLFxuXHRcdHNjYW5uZWRTa2ltLFxuXHRcdG1hdGNoZXNFeGlzdGluZzogbWlzc2luZ09yTWlzbWF0Y2hlZC5sZW5ndGggPT09IDAsXG5cdFx0bWlzc2luZ09yTWlzbWF0Y2hlZCxcblx0XHRleHRyYUluSnNvbixcblx0XHRwYXJzZUVycm9yLFxuXHR9O1xufVxuIiwgIi8qKlxuICogTWFya2Rvd24gXHU2ODA3XHU5ODk4XHU2MjZCXHU2M0NGXHVGRjFBQVRYIFx1NjgwN1x1OTg5OFx1OEJDNlx1NTIyQlx1RkYwOFx1OERGM1x1OEZDNyBmcm9udG1hdHRlciBcdTRFMEVcdTRFRTNcdTc4MDFcdTU2RjRcdTY4MEZcdUZGMDlcdTMwMDFcbiAqIFx1OTVFRFx1NTQwOCAjIFx1NUU4Rlx1NTIxN1x1NTI2NVx1NzlCQlx1MzAwMVx1NTFGQVx1NzNCMFx1NkIyMVx1NUU4Rlx1N0YxNlx1NTNGN1x1MzAwMVx1ODg0Q1x1NUMzRSAjXHU3Q0JFXHU4QkZCLyNcdTc1NjVcdThCRkIgXHU2ODA3XHU3QjdFXHU2M0QwXHU1M0Q2XHUzMDAyXHU3RUFGXHU5MDNCXHU4RjkxXHVGRjBDXHU1M0VGXHU1MzU1XHU2RDRCXHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgRGVwdGggfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQgeyBlbnRyeUtleUZvciwgbm9ybWFsaXplSGVhZGluZ0tleSwgcmVzb2x2ZUVudHJ5S2V5IH0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgaW50ZXJmYWNlIFNjYW5uZWRIZWFkaW5nIHtcblx0LyoqIDAtYmFzZWQgXHU4ODRDXHU1M0Y3XHUzMDAyICovXG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0LyoqIFx1NTNCQlx1NjM4OSAjIFx1NTNGN1x1NEUwRVx1OTVFRFx1NTQwOFx1NUU4Rlx1NTIxN1x1NTQwRVx1NzY4NFx1NjgwN1x1OTg5OFx1NTM5Rlx1NjU4N1x1RkYwOFx1NURGMiB0cmltXHVGRjA5XHUzMDAyICovXG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHQvKiogXHU1NDBDXHU0RTAwXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU1NzI4XHU2NTg3XHU0RUY2XHU1MTg1XHU3QjJDXHU1MUUwXHU2QjIxXHU1MUZBXHU3M0IwXHVGRjA4MSBcdThENzdcdUZGMDlcdUZGMENcdTYzMDlcdTY1ODdcdTRFRjZcdTk4N0FcdTVFOEZcdTdGMTZcdTUzRjdcdTMwMDIgKi9cblx0b2NjdXJyZW5jZTogbnVtYmVyO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbmNvbnN0IEFUWCA9IC9eIHswLDN9KCN7MSw2fSlbIFxcdF0rKC4qPylbIFxcdF0qJC87XG5jb25zdCBGRU5DRV9PUEVOID0gL14gezAsM30oYHszLH18fnszLH0pLztcbmNvbnN0IEZFTkNFX0NMT1NFID0gL14gezAsM30oYCt8fispWyBcXHRdKiQvO1xuY29uc3QgRk1fREVMSU0gPSAvXigtLS18XFwuXFwuXFwuKVxccyokLztcbmNvbnN0IEZNX09QRU4gPSAvXi0tLVxccyokLztcblxuLyoqIFx1NTI2NVx1NzlCQiBBVFggXHU5NUVEXHU1NDA4XHU1RThGXHU1MjE3XHVGRjFBXHU4ODRDXHU1QzNFXHU3QTdBXHU3NjdEICsgXHU3RUFGICMgXHU0RTMyXHVGRjA4IyBcdTUyNERcdTVGQzVcdTk4N0JcdTY3MDlcdTdBN0FcdTc2N0RcdUZGMDlcdTMwMDIgKi9cbmV4cG9ydCBmdW5jdGlvbiBzdHJpcENsb3NpbmdTZXF1ZW5jZSh0ZXh0OiBzdHJpbmcpOiBzdHJpbmcge1xuXHRjb25zdCBtID0gL14oLio/KVsgXFx0XSsjK1sgXFx0XSokLy5leGVjKHRleHQpO1xuXHRpZiAoIW0pIHJldHVybiB0ZXh0O1xuXHRyZXR1cm4gbVsxXS5yZXBsYWNlKC9bIFxcdF0rJC8sIFwiXCIpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJhd0F0eEhlYWRpbmcge1xuXHQvKiogXHU4QzAzXHU3NTI4XHU2NUI5XHU3RUQ5XHU3Njg0XHU4ODRDXHU1M0Y3XHU1MzlGXHU2ODM3XHU5MDBGXHU0RjIwXHVGRjA4XHU1QjU3XHU3QjI2XHU0RTMyXHU2MjZCXHU2M0NGXHU0RTNBIDAtYmFzZWRcdUZGMENDTSBcdTRFM0EgMS1iYXNlZFx1RkYwOVx1MzAwMiAqL1xuXHRsaW5lOiBudW1iZXI7XG5cdGxldmVsOiBudW1iZXI7XG5cdHJhd1RleHQ6IHN0cmluZztcblx0bm9ybWFsaXplZDogc3RyaW5nO1xuXHRyYXdMaW5lOiBzdHJpbmc7XG59XG5cbi8qKlxuICogXHU5MDEwXHU4ODRDXHU2MjZCXHU2M0NGIEFUWCBcdTY4MDdcdTk4OThcdTc2ODRcdTU1MkZcdTRFMDBcdTVCOUVcdTczQjBcdUZGMENcdTRGOUJcdTVCNTdcdTdCMjZcdTRFMzJcdTUxODVcdTVCQjlcdTRFMEUgQ29kZU1pcnJvciBUZXh0IFx1NTE3MVx1NzUyOFx1MzAwMlxuICogXHU4REYzXHU4RkM3XHU2NTg3XHU0RUY2XHU1RjAwXHU1OTM0XHU3Njg0IFlBTUwgZnJvbnRtYXR0ZXIgXHU0RTBFIGZlbmNlZCBjb2RlIGJsb2NrIFx1NTE4NVx1OTBFOFx1RkYxQlxuICogU2V0ZXh0IFx1NjgwN1x1OTg5OFx1RkYwOD09PSAvIC0tLSBcdTRFMEJcdTUyMTJcdTdFQkZcdTVGMEZcdUZGMDlcdTRFMERcdTU5MDRcdTc0MDZcdTIwMTRcdTIwMTRcdTY1NTlcdTY3NTBcdTdCMTRcdThCQjBcdTc1MjggQVRYXHUzMDAyXG4gKiBsaW5lTnVtYmVyT2ZcdUZGMUFcdTYyOEFcdTg4NENcdTVFOEZcdTUzRjdcdUZGMDgwIFx1OEQ3N1x1RkYwOVx1NjYyMFx1NUMwNFx1NEUzQVx1OEMwM1x1NzUyOFx1NjVCOVx1NzY4NFx1ODg0Q1x1NTNGN1x1NEY1M1x1N0NGQlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkF0eExpbmVzKFxuXHRsaW5lQ291bnQ6IG51bWJlcixcblx0bGluZVRleHQ6IChpbmRleDogbnVtYmVyKSA9PiBzdHJpbmcsXG4pOiBSYXdBdHhIZWFkaW5nW10ge1xuXHRjb25zdCBoZWFkaW5nczogUmF3QXR4SGVhZGluZ1tdID0gW107XG5cdGxldCBpbkZyb250bWF0dGVyID0gZmFsc2U7XG5cdGxldCBmcm9udG1hdHRlckRvbmUgPSBmYWxzZTtcblx0bGV0IGZlbmNlQ2hhciA9IFwiXCI7XG5cdGxldCBmZW5jZUxlbiA9IDA7XG5cblx0Zm9yIChsZXQgaSA9IDA7IGkgPCBsaW5lQ291bnQ7IGkrKykge1xuXHRcdC8vIFx1NTNCQlx1NjM4OVx1ODg0Q1x1NUMzRSBcXHJcdUZGMUF2YXVsdC9cdTdGMTZcdThGOTFcdTU2NjhcdTVDNDJcdTkwMUFcdTVFMzhcdTVERjJcdTYzNjJcdTg4NENcdTg5QzRcdTgzMDNcdTUzMTZcdUZGMENcdTk2MzJcdTVGQTFcdTYyNEJcdTVERTVcdTY3ODRcdTkwMjBcdTc2ODQgQ1JMRiBcdTUxODVcdTVCQjlcdTMwMDJcblx0XHRjb25zdCBsaW5lID0gbGluZVRleHQoaSkucmVwbGFjZSgvXFxyKyQvLCBcIlwiKTtcblx0XHRpZiAoIWZyb250bWF0dGVyRG9uZSkge1xuXHRcdFx0aWYgKGkgPT09IDAgJiYgRk1fT1BFTi50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdGluRnJvbnRtYXR0ZXIgPSB0cnVlO1xuXHRcdFx0XHRjb250aW51ZTtcblx0XHRcdH1cblx0XHRcdGlmIChpbkZyb250bWF0dGVyKSB7XG5cdFx0XHRcdGlmIChGTV9ERUxJTS50ZXN0KGxpbmUpKSB7XG5cdFx0XHRcdFx0aW5Gcm9udG1hdHRlciA9IGZhbHNlO1xuXHRcdFx0XHRcdGZyb250bWF0dGVyRG9uZSA9IHRydWU7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRmcm9udG1hdHRlckRvbmUgPSB0cnVlO1xuXHRcdH1cblx0XHRpZiAoZmVuY2VMZW4gPiAwKSB7XG5cdFx0XHQvLyBcdTU2RjRcdTY4MEZcdTUxODVcdUZGMUFcdTUzRUFcdThCQTRcdTU0MENcdTVCNTdcdTdCMjZcdTMwMDFcdTk1N0ZcdTVFQTZcdTRFMERcdTdGMjlcdTZDMzRcdTc2ODRcdTk1RURcdTU0MDhcdTU2RjRcdTY4MEZcdTMwMDJcblx0XHRcdGNvbnN0IGNsb3NlUnVuID0gRkVOQ0VfQ0xPU0UuZXhlYyhsaW5lKTtcblx0XHRcdGlmIChjbG9zZVJ1biAmJiBjbG9zZVJ1blsxXVswXSA9PT0gZmVuY2VDaGFyICYmIGNsb3NlUnVuWzFdLmxlbmd0aCA+PSBmZW5jZUxlbikge1xuXHRcdFx0XHRmZW5jZUxlbiA9IDA7XG5cdFx0XHRcdGZlbmNlQ2hhciA9IFwiXCI7XG5cdFx0XHR9XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0Y29uc3QgZmVuY2UgPSBGRU5DRV9PUEVOLmV4ZWMobGluZSk7XG5cdFx0aWYgKGZlbmNlKSB7XG5cdFx0XHRmZW5jZUNoYXIgPSBmZW5jZVsxXVswXTtcblx0XHRcdGZlbmNlTGVuID0gZmVuY2VbMV0ubGVuZ3RoO1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IG0gPSBBVFguZXhlYyhsaW5lKTtcblx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdGNvbnN0IHJhd1RleHQgPSBzdHJpcENsb3NpbmdTZXF1ZW5jZShtWzJdKS50cmltKCk7XG5cdFx0aGVhZGluZ3MucHVzaCh7XG5cdFx0XHRsaW5lOiBpLFxuXHRcdFx0bGV2ZWw6IG1bMV0ubGVuZ3RoLFxuXHRcdFx0cmF3VGV4dCxcblx0XHRcdG5vcm1hbGl6ZWQ6IG5vcm1hbGl6ZUhlYWRpbmdLZXkocmF3VGV4dCksXG5cdFx0XHRyYXdMaW5lOiBsaW5lLFxuXHRcdH0pO1xuXHR9XG5cdHJldHVybiBoZWFkaW5ncztcbn1cblxuLyoqIFx1NjI2Qlx1NjNDRlx1NUI1N1x1N0IyNlx1NEUzMlx1NTE4NVx1NUJCOVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHVGRjA4MC1iYXNlZCBcdTg4NENcdTUzRjdcdUZGMDlcdUZGMENcdTVFNzZcdThCQTFcdTdCOTcgb2NjdXJyZW5jZVx1MzAwMiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQ6IHN0cmluZyk6IFNjYW5uZWRIZWFkaW5nW10ge1xuXHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdGNvbnN0IHJhdyA9IHNjYW5BdHhMaW5lcyhsaW5lcy5sZW5ndGgsIChpKSA9PiBsaW5lc1tpXSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhyYXcubWFwKChoKSA9PiAoeyAuLi5oLCBrZXk6IGgubm9ybWFsaXplZCB9KSkpLm1hcChcblx0XHQoeyBrZXk6IF9rZXksIC4uLnJlc3QgfSkgPT4gcmVzdCxcblx0KTtcbn1cblxuLyoqIFx1NjMwOSBrZXkgXHU1QjU3XHU2QkI1XHU1NzI4XHU2NTg3XHU0RUY2XHU5ODdBXHU1RThGXHU0RTBCXHU3RjE2XHU1M0Y3IG9jY3VycmVuY2VcdUZGMDgxIFx1OEQ3N1x1RkYwOVx1MzAwMlx1OEY5M1x1NTE2NVx1OTg3Qlx1NURGMlx1NjMwOVx1ODg0Q1x1NTNGN1x1NTM0N1x1NUU4Rlx1MzAwMiAqL1xuZnVuY3Rpb24gYXNzaWduT2NjdXJyZW5jZXM8VCBleHRlbmRzIHsga2V5OiBzdHJpbmcgfT4oXG5cdGl0ZW1zOiBUW10sXG4pOiAoVCAmIHsgb2NjdXJyZW5jZTogbnVtYmVyIH0pW10ge1xuXHRjb25zdCBjb3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXHRyZXR1cm4gaXRlbXMubWFwKChpdGVtKSA9PiB7XG5cdFx0Y29uc3QgbiA9IChjb3VudHMuZ2V0KGl0ZW0ua2V5KSA/PyAwKSArIDE7XG5cdFx0Y291bnRzLnNldChpdGVtLmtleSwgbik7XG5cdFx0cmV0dXJuIHsgLi4uaXRlbSwgb2NjdXJyZW5jZTogbiB9O1xuXHR9KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25UYWdIaXQge1xuXHRwYXRoOiBzdHJpbmc7XG5cdGxpbmU6IG51bWJlcjtcblx0bGV2ZWw6IG51bWJlcjtcblx0ZGVwdGg6IERlcHRoO1xuXHQvKiogXHU1M0JCXHU2Mzg5XHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1NDBFXHU3Njg0XHU2ODA3XHU5ODk4XHU2NTg3XHU2NzJDXHVGRjA4dHJpbSBcdTU0MEVcdTMwMDFcdTg5QzRcdTgzMDNcdTUzMTZcdTUyNERcdUZGMDlcdTMwMDIgKi9cblx0Y2xlYW5UZXh0OiBzdHJpbmc7XG5cdGNsZWFuTm9ybWFsaXplZDogc3RyaW5nO1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG5cdC8qKiBcdTVCNThcdTUwQThcdTk1MkVcdUZGMDhcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTVFMjYgI04gXHU1NDBFXHU3RjAwXHVGRjA5XHUzMDAyICovXG5cdGtleTogc3RyaW5nO1xuXHQvKiogXHU2MjZCXHU2M0NGXHU2NUY2XHU3Njg0XHU1MzlGXHU2NTg3XHU2NTc0XHU4ODRDXHVGRjA4XHU1NDJCXHU2ODA3XHU3QjdFXHVGRjA5XHVGRjBDXHU3NTI4XHU0RThFXHU2NTM5XHU1MTk5XHU1MjREXHU0RTAwXHU4MUY0XHU2MDI3XHU2ODIxXHU5QThDXHUzMDAyICovXG5cdHJhd0xpbmU6IHN0cmluZztcblx0LyoqIFx1NTIyMFx1OTY2NFx1ODg0Q1x1NUMzRVx1NjgwN1x1N0I3RVx1NTQwRVx1NzY4NFx1NjU3NFx1ODg0Q1x1NTE4NVx1NUJCOVx1MzAwMiAqL1xuXHRsaW5lV2l0aG91dFRhZzogc3RyaW5nO1xufVxuXG5jb25zdCBUUkFJTElOR19UQUcgPSAvXiggezAsM30jezEsNn1bIFxcdF0rLis/KVsgXFx0XSsjKFx1N0NCRVx1OEJGQnxcdTc1NjVcdThCRkIpWyBcXHRdKiQvO1xuXG5leHBvcnQgaW50ZXJmYWNlIENsZWFuSGVhZGluZ1JvdyB7XG5cdGhlYWRpbmc6IFNjYW5uZWRIZWFkaW5nO1xuXHQvKiogXHU4ODRDXHU1QzNFXHU2ODA3XHU3QjdFXHU1MzM5XHU5MTREXHVGRjA4XHU2NUUwXHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU0RTNBIG51bGxcdUZGMDlcdTMwMDIgKi9cblx0dGFnTWF0Y2g6IFJlZ0V4cEV4ZWNBcnJheSB8IG51bGw7XG5cdGNsZWFuVGV4dDogc3RyaW5nO1xuXHRjbGVhbk5vcm1hbGl6ZWQ6IHN0cmluZztcblx0LyoqIFx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NjU4N1x1NjcyQ1x1NEUxNlx1NzU0Q1x1NEUyRFx1NzY4NFx1NTFGQVx1NzNCMFx1NkIyMVx1NjU3MFx1MzAwMiAqL1xuXHRvY2N1cnJlbmNlOiBudW1iZXI7XG59XG5cbi8qKlxuICogXHU2MjZCXHU2M0NGXHU1MTY4XHU5MEU4XHU2ODA3XHU5ODk4XHU3Njg0XHUzMDBDXHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU1NDBFXHUzMDBEXHU1RjYyXHU2MDAxXHVGRjFBXHU2NUUwXHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU1MzlGXHU2ODM3XHUzMDAxXHU1RTI2XHU2ODA3XHU3QjdFXHU2ODA3XHU5ODk4XHU1M0JCXHU2ODA3XHU3QjdFXHVGRjBDXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NEUxNlx1NzU0Q1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1OEZDMVx1NzlGQlx1OTUyRVx1MzAwMVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OTBGRFx1NEVFNVx1NkI2NFx1NEUzQVx1NTFDNlx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2NhbkNsZWFuSGVhZGluZ3MoY29udGVudDogc3RyaW5nKTogQ2xlYW5IZWFkaW5nUm93W10ge1xuXHRjb25zdCBoZWFkaW5ncyA9IHNjYW5NYXJrZG93bkhlYWRpbmdzKGNvbnRlbnQpO1xuXHRjb25zdCByb3dzID0gaGVhZGluZ3MubWFwKChoZWFkaW5nKSA9PiB7XG5cdFx0Y29uc3QgdGFnTWF0Y2ggPSBUUkFJTElOR19UQUcuZXhlYyhoZWFkaW5nLnJhd0xpbmUpO1xuXHRcdGNvbnN0IGNsZWFuVGV4dCA9IHRhZ01hdGNoXG5cdFx0XHQ/IHN0cmlwQ2xvc2luZ1NlcXVlbmNlKFxuXHRcdFx0XHRcdHRhZ01hdGNoWzFdLnJlcGxhY2UoL14gezAsM30jezEsNn1bIFxcdF0rLywgXCJcIiksXG5cdFx0XHRcdCkudHJpbSgpXG5cdFx0XHQ6IGhlYWRpbmcucmF3VGV4dDtcblx0XHRyZXR1cm4ge1xuXHRcdFx0aGVhZGluZyxcblx0XHRcdHRhZ01hdGNoLFxuXHRcdFx0Y2xlYW5UZXh0LFxuXHRcdFx0Y2xlYW5Ob3JtYWxpemVkOiBub3JtYWxpemVIZWFkaW5nS2V5KGNsZWFuVGV4dCksXG5cdFx0fTtcblx0fSk7XG5cdHJldHVybiBhc3NpZ25PY2N1cnJlbmNlcyhcblx0XHRyb3dzLm1hcCgocm93KSA9PiAoeyAuLi5yb3csIGtleTogcm93LmNsZWFuTm9ybWFsaXplZCB9KSksXG5cdCkubWFwKCh7IGtleTogX2tleSwgb2NjdXJyZW5jZSwgLi4ucmVzdCB9KSA9PiAoeyAuLi5yZXN0LCBvY2N1cnJlbmNlIH0pKTtcbn1cblxuLyoqXG4gKiBcdTYyNkJcdTYzQ0ZcdTRFMDBcdTdCQzdcdTdCMTRcdThCQjBcdTRFMkRcdTg4NENcdTVDM0VcdTVFMjYgI1x1N0NCRVx1OEJGQi8jXHU3NTY1XHU4QkZCIFx1NjgwN1x1N0I3RVx1NzY4NCBBVFggXHU2ODA3XHU5ODk4XHUzMDAyXG4gKiBvY2N1cnJlbmNlIFx1NjMwOVx1MzAwQ1x1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1NTQwRVx1MzAwRFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1N0YxNlx1NTNGN1x1MjAxNFx1MjAxNFx1NEUwRVx1OEZDMVx1NzlGQlx1NUI4Q1x1NjIxMFx1NTQwRVx1NzY4NFx1NkUzMlx1NjdEM1x1OEJBMVx1NjU3MFx1NEUwMFx1ODFGNFx1MzAwMlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudDogc3RyaW5nLCBwYXRoOiBzdHJpbmcpOiBNaWdyYXRpb25UYWdIaXRbXSB7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgcm93IG9mIHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpKSB7XG5cdFx0aWYgKCFyb3cudGFnTWF0Y2gpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGRlcHRoOiBEZXB0aCA9IHJvdy50YWdNYXRjaFsyXSA9PT0gXCJcdTdDQkVcdThCRkJcIiA/IFwiaW50ZW5zaXZlXCIgOiBcInNraW1cIjtcblx0XHRoaXRzLnB1c2goe1xuXHRcdFx0cGF0aCxcblx0XHRcdGxpbmU6IHJvdy5oZWFkaW5nLmxpbmUsXG5cdFx0XHRsZXZlbDogcm93LmhlYWRpbmcubGV2ZWwsXG5cdFx0XHRkZXB0aCxcblx0XHRcdGNsZWFuVGV4dDogcm93LmNsZWFuVGV4dCxcblx0XHRcdGNsZWFuTm9ybWFsaXplZDogcm93LmNsZWFuTm9ybWFsaXplZCxcblx0XHRcdG9jY3VycmVuY2U6IHJvdy5vY2N1cnJlbmNlLFxuXHRcdFx0a2V5OiBlbnRyeUtleUZvcihyb3cuY2xlYW5Ob3JtYWxpemVkLCByb3cub2NjdXJyZW5jZSksXG5cdFx0XHRyYXdMaW5lOiByb3cuaGVhZGluZy5yYXdMaW5lLFxuXHRcdFx0bGluZVdpdGhvdXRUYWc6IHJvdy5oZWFkaW5nLnJhd0xpbmUucmVwbGFjZSgvWyBcXHRdKyMoPzpcdTdDQkVcdThCRkJ8XHU3NTY1XHU4QkZCKVsgXFx0XSokLywgXCJcIiksXG5cdFx0fSk7XG5cdH1cblx0cmV0dXJuIGhpdHM7XG59XG5cbi8qKlxuICogXHU2NUUyXHU2NzA5XHU2RTA1XHU1MzU1XHU5NTJFXHU1NzI4XHU4RkMxXHU3OUZCXHU1NDBFXHU3Njg0XHU5MUNEXHU2NjIwXHU1QzA0XHVGRjA4cmV2aWV3ZXIgQmxvY2tlclx1RkYxQVx1OEZDMVx1NzlGQlx1ODk4Nlx1NzZENi9cdTk1MTlcdTRGNERcdTY1RTJcdTY3MDlcdTYyNEJcdTVERTVcdTUyMTJcdTUyMDZcdUZGMDlcdTMwMDJcbiAqIFx1OEY5M1x1NTE2NVx1RkYxQVx1NjU4N1x1NEVGNlx1NTE4NVx1NUJCOVx1RkYwOFx1OEZDMVx1NzlGQlx1NTI0RFx1RkYwOVx1MzAwMVx1OEJFNVx1NjU4N1x1NEVGNlx1NTcyOFx1NkUwNVx1NTM1NVx1NEUyRFx1NURGMlx1NjcwOVx1NzY4NFx1OTUyRVx1MzAwMlxuICogXHU5MDNCXHU4RjkxXHVGRjFBXHU2MzA5XHUzMDBDXHU4RkMxXHU3OUZCXHU1MjREXHU0RTE2XHU3NTRDXHUzMDBEXHVGRjA4XHU1RTI2XHU2ODA3XHU3QjdFXHU2NTg3XHU2NzJDXHVGRjA5XHU4OUUzXHU2NzkwXHU2NUUyXHU2NzA5XHU5NTJFXHU2MzA3XHU1NDExXHU1NEVBXHU0RTAwXHU4ODRDXHU2ODA3XHU5ODk4XHVGRjBDXG4gKiBcdTUxOERcdTY3RTVcdThCRTVcdTg4NENcdTU3MjhcdTMwMENcdThGQzFcdTc5RkJcdTU0MEVcdTRFMTZcdTc1NENcdTMwMERcdTc2ODRcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdUZGMENcdTRFQTdcdTUxRkEgXHU2NUU3XHU5NTJFXHUyMTkyXHU2NUIwXHU5NTJFIFx1NjYyMFx1NUMwNFx1RkYxQlxuICogXHU0RTBFXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFXHU1MUIyXHU3QTgxXHU3Njg0XHU2NUUyXHU2NzA5XHU5NTJFXHU4QkE5XHU0RjREXHVGRjA4XHU4RkMxXHU3OUZCXHU0RUU1XHU2ODA3XHU3QjdFXHU0RTNBXHU1MUM2XHVGRjA5XHVGRjBDXHU2NUUwXHU1QkY5XHU1RTk0XHU2ODA3XHU5ODk4XHU3Njg0XHU5NTJFXHU0RTBEXHU1MkE4XHVGRjA4XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTWlncmF0aW9uS2V5UmVtYXBzKFxuXHRjb250ZW50OiBzdHJpbmcsXG5cdGV4aXN0aW5nS2V5czogcmVhZG9ubHkgc3RyaW5nW10sXG5cdG1pZ3JhdGlvbldyaXRlS2V5czogUmVhZG9ubHlTZXQ8c3RyaW5nPixcbik6IEFycmF5PHsgb2xkS2V5OiBzdHJpbmc7IG5ld0tleTogc3RyaW5nIH0+IHtcblx0Y29uc3QgcHJlID0gc2Nhbk1hcmtkb3duSGVhZGluZ3MoY29udGVudCk7XG5cdGNvbnN0IHByZU5vcm1zID0gbmV3IFNldChwcmUubWFwKChoKSA9PiBoLm5vcm1hbGl6ZWQpKTtcblx0Y29uc3QgcG9zdCA9IHNjYW5DbGVhbkhlYWRpbmdzKGNvbnRlbnQpO1xuXHRjb25zdCByZW1hcHM6IEFycmF5PHsgb2xkS2V5OiBzdHJpbmc7IG5ld0tleTogc3RyaW5nIH0+ID0gW107XG5cdGZvciAoY29uc3Qgb2xkS2V5IG9mIGV4aXN0aW5nS2V5cykge1xuXHRcdGlmIChtaWdyYXRpb25Xcml0ZUtleXMuaGFzKG9sZEtleSkpIGNvbnRpbnVlOyAvLyBcdThGQzFcdTc5RkJcdTUxOTlcdTUxNjVcdTk1MkVcdTRFRTVcdTY4MDdcdTdCN0VcdTRFM0FcdTUxQzZcdUZGMENcdTRFMERcdTkxQ0RcdTY2MjBcdTVDMDRcblx0XHRjb25zdCB7IHRleHQsIG9jY3VycmVuY2UgfSA9IHJlc29sdmVFbnRyeUtleShvbGRLZXksIHByZU5vcm1zKTtcblx0XHQvLyBcdTU3MjhcdThGQzFcdTc5RkJcdTUyNERcdTRFMTZcdTc1NENcdTRFMkRcdTVCOUFcdTRGNERcdThCRTVcdTk1MkVcdTYzMDdcdTU0MTFcdTc2ODRcdTY4MDdcdTk4OThcdTg4NENcdTMwMDJcblx0XHRsZXQgc2VlbiA9IDA7XG5cdFx0bGV0IHRhcmdldExpbmUgPSAtMTtcblx0XHRmb3IgKGNvbnN0IGggb2YgcHJlKSB7XG5cdFx0XHRpZiAoaC5ub3JtYWxpemVkID09PSB0ZXh0KSB7XG5cdFx0XHRcdHNlZW4rKztcblx0XHRcdFx0aWYgKHNlZW4gPT09IG9jY3VycmVuY2UpIHtcblx0XHRcdFx0XHR0YXJnZXRMaW5lID0gaC5saW5lO1xuXHRcdFx0XHRcdGJyZWFrO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0YXJnZXRMaW5lIDwgMCkgY29udGludWU7IC8vIFx1NURGMlx1NzEzNlx1NTkzMVx1NjU0OFx1NzY4NFx1OTUyRVx1NEUwRFx1NTJBOFxuXHRcdGNvbnN0IHBvc3RSb3cgPSBwb3N0LmZpbmQoKHJvdykgPT4gcm93LmhlYWRpbmcubGluZSA9PT0gdGFyZ2V0TGluZSk7XG5cdFx0aWYgKCFwb3N0Um93KSBjb250aW51ZTtcblx0XHRjb25zdCBuZXdLZXkgPSBlbnRyeUtleUZvcihwb3N0Um93LmNsZWFuTm9ybWFsaXplZCwgcG9zdFJvdy5vY2N1cnJlbmNlKTtcblx0XHRpZiAobmV3S2V5ICE9PSBvbGRLZXkpIHJlbWFwcy5wdXNoKHsgb2xkS2V5LCBuZXdLZXkgfSk7XG5cdH1cblx0cmV0dXJuIHJlbWFwcztcbn1cbiIsICIvKipcbiAqIFx1NjU3MFx1NjM2RVx1NUM0Mlx1RkYxQXJlYWRpbmctZGVwdGguanNvbiBcdTc2ODRcdThCRkJcdTUzRDZcdTMwMDFcdTcwRURcdTY2RjRcdTY1QjBcdTRFMEVcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1MzAwMlxuICogXHU1MzU1XHU0RTAwXHU2NzQzXHU1QTAxXHU2NjJGIHZhdWx0IFx1NjgzOVx1NzZFRVx1NUY1NVx1NzY4NCByZWFkaW5nLWRlcHRoLmpzb25cdUZGMUJcdTY3MkNcdTZBMjFcdTU3NTdcdTUxODVcdTVCNThcdTRFMkRcdTc2ODRcbiAqIGRhdGEgXHU1M0VBXHU2NjJGXHU1QjgzXHU3Njg0XHU4OUUzXHU2NzkwXHU1RkVCXHU3MTY3XHVGRjBDXHU2MjQwXHU2NzA5XHU1MTk5XHU1MTY1XHU5MEZEXHU1MTQ4XHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU1MThEXHU1NDA4XHU1RTc2XHVGRjBDXHU5MDdGXHU1MTREXHU4OTg2XHU3NkQ2XG4gKiBcdTU5MTZcdTkwRThcdUZGMDhNdXNlL09ic2lkaWFuIFN5bmNcdUZGMDlcdTUyMUFcdTUxOTlcdTUxNjVcdTc2ODRcdTUyMTJcdTUyMDZcdTMwMDJcbiAqXG4gKiBcdTVFNzZcdTUzRDFcdTZBMjFcdTU3OEJcdUZGMUFcdTYyNDBcdTY3MDkgSU9cdUZGMDhcdTRFOEJcdTRFRjZcdTg5RTZcdTUzRDFcdTc2ODQgcmVsb2FkIFx1NEUwRVx1NjNEMlx1NEVGNlx1NTE5OVx1NTE2NVx1RkYwOVx1OTBGRFx1N0VDRlx1OEZDN1x1NTQwQ1x1NEUwMFx1Njc2MVxuICogXHU0RTMyXHU4ODRDXHU5NjFGXHU1MjE3XHVGRjFCXHU1RkVCXHU3MTY3XHU2M0QwXHU0RUE0XHU1RTI2XHU1MzU1XHU4QzAzXHU0RkVFXHU4QkEyXHU1M0Y3XHVGRjBDXHU2NjVBXHU1MjMwXHU3Njg0XHU2NUU3XHU4QkZCXHU1M0Q2XHU0RTBEXHU4MEZEXHU4OTg2XHU3NkQ2XHU2NUIwXHU1RkVCXHU3MTY3XHUzMDAyXG4gKi9cbmltcG9ydCB0eXBlIHsgQXBwLCBIZWFkaW5nQ2FjaGUsIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IERlcHRoLCBEZXB0aERhdGEgfSBmcm9tIFwiLi9jb3JlXCI7XG5pbXBvcnQge1xuXHRhcHBseUVkaXRzLFxuXHRhc0RlcHRoLFxuXHRjbG9uZURlcHRoRGF0YSxcblx0ZW1wdHlSZWNvcmQsXG5cdGVudHJ5S2V5Rm9yLFxuXHRub3JtYWxpemVIZWFkaW5nS2V5LFxuXHRwYXJzZURlcHRoRmlsZSxcblx0cmVtYXBQYXRoLFxuXHRyZXNvbHZlRW50cnlLZXksXG5cdHNlcmlhbGl6ZURlcHRoRGF0YSxcbn0gZnJvbSBcIi4vY29yZVwiO1xuXG5leHBvcnQgY29uc3QgREFUQV9GSUxFID0gXCJyZWFkaW5nLWRlcHRoLmpzb25cIjtcblxuaW50ZXJmYWNlIEFkYXB0ZXJXaXRoSU8ge1xuXHRleGlzdHMocGF0aDogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuPjtcblx0cmVhZChwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHN0cmluZz47XG5cdHdyaXRlKHBhdGg6IHN0cmluZywgZGF0YTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbn1cblxuLyoqIFx1NEUwMFx1NEUyQVx1NjU4N1x1NEVGNlx1NTE4NVx1MzAwQ1x1ODlDNFx1ODMwM1x1NTMxNlx1NjU4N1x1NjcyQyBcdTIxOTIgKFx1NTFGQVx1NzNCMFx1NkIyMVx1NjU3MCBcdTIxOTIgXHU2REYxXHU1RUE2KVx1MzAwRFx1NzY4NFx1NjdFNVx1NjI3RVx1N0QyMlx1NUYxNVx1MzAwMiAqL1xuZXhwb3J0IHR5cGUgRmlsZUxvb2t1cCA9IE1hcDxzdHJpbmcsIE1hcDxudW1iZXIsIERlcHRoPj47XG5cbmZ1bmN0aW9uIGJ1aWxkTG9va3VwKFxuXHRlbnRyaWVzOiBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPixcblx0bm9ybXM6IFJlYWRvbmx5U2V0PHN0cmluZz4sXG4pOiBGaWxlTG9va3VwIHtcblx0Y29uc3QgbG9va3VwOiBGaWxlTG9va3VwID0gbmV3IE1hcCgpO1xuXHRmb3IgKGNvbnN0IFtrZXksIHJhd0RlcHRoXSBvZiBPYmplY3QuZW50cmllcyhlbnRyaWVzKSkge1xuXHRcdC8vIFx1OTc1RVx1NkNENVx1NkRGMVx1NUVBNlx1NTAzQ1x1RkYwOFx1NTkxNlx1OTBFOFx1NjI0Qlx1NTE5OVx1N0IxNFx1OEJFRlx1RkYwOVx1NEZERFx1NzU1OVx1NTcyOFx1NjU3MFx1NjM2RVx1NEUyRFx1NEY0Nlx1NEUwRFx1NTNDMlx1NEUwRVx1NkUzMlx1NjdEM1x1MzAwMlxuXHRcdGNvbnN0IGRlcHRoID0gYXNEZXB0aChyYXdEZXB0aCk7XG5cdFx0aWYgKCFkZXB0aCkgY29udGludWU7XG5cdFx0Y29uc3QgeyB0ZXh0LCBvY2N1cnJlbmNlIH0gPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0aWYgKCFsb29rdXAuaGFzKHRleHQpKSBsb29rdXAuc2V0KHRleHQsIG5ldyBNYXAoKSk7XG5cdFx0bG9va3VwLmdldCh0ZXh0KT8uc2V0KG9jY3VycmVuY2UsIGRlcHRoKTtcblx0fVxuXHRyZXR1cm4gbG9va3VwO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEludmFsaWRFbnRyeSB7XG5cdHBhdGg6IHN0cmluZztcblx0a2V5OiBzdHJpbmc7XG5cdGRlcHRoOiB1bmtub3duO1xuXHRyZWFzb246IFwibWlzc2luZy1maWxlXCIgfCBcIm1pc3NpbmctaGVhZGluZ1wiO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE11dGF0ZVJlc3VsdCB7XG5cdG9rOiBib29sZWFuO1xuXHRjaGFuZ2VkOiBib29sZWFuO1xuXHRlcnJvcj86IHN0cmluZztcbn1cblxuLyoqXG4gKiBcdTZFMDVcdTUzNTVcdTc2ODRcdThCRkJcdTUzRDYvXHU1MTk5XHU1MTY1L1x1NjdFNVx1OEJFMlx1NEUyRFx1NUZDM1x1MzAwMlx1NzUxRlx1NTQ3RFx1NTQ2OFx1NjcxRlx1RkYxQVxuICogIHJlbG9hZCgpIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1NUVGQVx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2NyBcdTIxOTIgbm90aWZ5KCkgXHU5MDFBXHU3N0U1XHU2RTMyXHU2N0QzXHU1QzQyXHU1MjM3XHU2NUIwXHUzMDAyXG4gKiAgbXV0YXRlKCkvcmVuYW1lUGF0aCgpIFx1NEUzMlx1ODg0Q1x1NjI2N1x1ODg0Q1x1RkYwQ1x1NkJDRlx1NkIyMVx1OTBGRFx1NTE0OFx1OTFDRFx1OEJGQlx1NzhDMVx1NzZEOFx1NTE4RFx1NTQwOFx1NUU3Nlx1NTE5OVx1NTE2NVx1MzAwMlxuICovXG5leHBvcnQgY2xhc3MgRGVwdGhTdG9yZSB7XG5cdC8qKiBcdTY3MDBcdThGRDFcdTRFMDBcdTZCMjFcdTYyMTBcdTUyOUZcdTg5RTNcdTY3OTBcdTc2ODRcdTY1NzBcdTYzNkVcdUZGMDhKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NEUzQSB7fSBcdTRFMTQgbG9hZEVycm9yIFx1OTc1RVx1N0E3QVx1RkYwOVx1MzAwMiAqL1xuXHRkYXRhOiBEZXB0aERhdGEgPSB7fTtcblx0LyoqIFx1NzhDMVx1NzZEOFx1NjU4N1x1NEVGNiBKU09OIFx1NjM1Rlx1NTc0Rlx1NjVGNlx1NzY4NFx1OTUxOVx1OEJFRlx1NEZFMVx1NjA2Rlx1RkYxQm51bGwgXHU4ODY4XHU3OTNBXHU2NzAwXHU4RkQxXHU0RTAwXHU2QjIxXHU4QkZCXHU1M0Q2XHU2QjYzXHU1RTM4XHU2MjE2XHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5cdC8qKiBcdTZERjFcdTVFQTZcdTUwM0NcdTk3NUVcdTZDRDVcdTc2ODRcdTY3NjFcdTc2RUVcdUZGMDhwYXRoIDo6IGtleVx1RkYwOVx1RkYwQ1x1OEJCRVx1N0Y2RVx1OTg3NVx1NjNEMFx1NzkzQVx1NzUyOFx1NjIzN1x1NEZFRVx1NTkwRFx1MzAwMiAqL1xuXHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXSA9IFtdO1xuXHQvKiogXHU2NTg3XHU0RUY2XHU1RjUzXHU1MjREXHU2NjJGXHU1NDI2XHU1QjU4XHU1NzI4XHUzMDAyICovXG5cdGV4aXN0c09uRGlzayA9IGZhbHNlO1xuXHQvKiogXHU2QkNGXHU2QjIxXHU1MTg1XHU1QjU4XHU1RkVCXHU3MTY3XHU1M0Q4XHU1MzE2XHVGRjA4XHU1NDJCXHU1MUZBXHU5NTE5XHVGRjA5XHU5MEZEICsxXHVGRjBDXHU0RjlCXHU2RTMyXHU2N0QzXHU1QzQyXHU2QkQ0XHU1QkY5XHU4MTBGXHU2ODA3XHU4QkIwXHUzMDAyICovXG5cdHZlcnNpb24gPSAwO1xuXG5cdHByaXZhdGUgcmVhZG9ubHkgbGlzdGVuZXJzID0gbmV3IFNldDwoKSA9PiB2b2lkPigpO1xuXHQvKiogSU8gXHU0RTMyXHU4ODRDXHU1MzE2XHU5NjFGXHU1MjE3XHVGRjFBcmVsb2FkIFx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1RkYwQ1x1NEVGQlx1NEY1NVx1NjVGNlx1NTIzQlx1NjcwMFx1NTkxQVx1NEUwMFx1NEUyQVx1NTcyOFx1OTAxNCBJT1x1MzAwMiAqL1xuXHRwcml2YXRlIGlvQ2hhaW46IFByb21pc2U8dW5rbm93bj4gPSBQcm9taXNlLnJlc29sdmUoKTtcblx0LyoqIFx1NTM1NVx1OEMwM1x1NEZFRVx1OEJBMlx1NTNGN1x1RkYxQVx1NUZFQlx1NzE2N1x1NjNEMFx1NEVBNFx1NTNFQVx1ODBGRFx1NTI0RFx1OEZEQlx1RkYwQ1x1NjY1QVx1NTIzMFx1NzY4NFx1NjVFNyBJTyBcdTdFRDNcdTY3OUNcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTcyQjZcdTYwMDFcdTMwMDIgKi9cblx0cHJpdmF0ZSByZXZpc2lvbiA9IDA7XG5cdHByaXZhdGUgY29tbWl0dGVkUmV2aXNpb24gPSAwO1xuXHQvKiogXHU4REVGXHU1Rjg0IFx1MjE5MiBcdThCRTVcdTY1ODdcdTRFRjZcdTY4MDdcdTk4OThcdTg5QzRcdTgzMDNcdTUzMTZcdTY1ODdcdTY3MkNcdTk2QzZcdTU0MDhcdUZGMDhtZXRhZGF0YUNhY2hlIFx1OUE3MVx1NTJBOFx1RkYwQ1x1NjMwOVx1OTcwMFx1NTkzMVx1NjU0OFx1RkYwOVx1MzAwMiAqL1xuXHRwcml2YXRlIHJlYWRvbmx5IG5vcm1DYWNoZSA9IG5ldyBNYXA8c3RyaW5nLCBTZXQ8c3RyaW5nPj4oKTtcblx0LyoqIFx1OERFRlx1NUY4NCBcdTIxOTIgXHU4QkU1XHU2NTg3XHU0RUY2XHU2NzYxXHU3NkVFXHU3Njg0XHU2N0U1XHU2MjdFXHU3RDIyXHU1RjE1XHVGRjA4XHU5NjhGIGRhdGEgXHU1RkVCXHU3MTY3XHU5MUNEXHU1RUZBXHVGRjA5XHUzMDAyICovXG5cdHByaXZhdGUgbG9va3VwQ2FjaGUgPSBuZXcgTWFwPHN0cmluZywgRmlsZUxvb2t1cD4oKTtcblx0cHJpdmF0ZSBsb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblxuXHRjb25zdHJ1Y3Rvcihwcml2YXRlIHJlYWRvbmx5IGFwcDogQXBwKSB7fVxuXG5cdHByaXZhdGUgYWRhcHRlcigpOiBBZGFwdGVyV2l0aElPIHtcblx0XHQvLyBTQUZFVFk6IG9ic2lkaWFuIFx1N0M3Qlx1NTc4Qlx1NThGMFx1NjYwRVx1OTFDQyBGaWxlU3lzdGVtQWRhcHRlciBcdTUzRUFcdTY2QjRcdTk3MzJcdTkwRThcdTUyMDZcdTY1QjlcdTZDRDVcdUZGMENcblx0XHQvLyBcdTRGNDYgZXhpc3RzL3JlYWQvd3JpdGUgXHU2NjJGXHU1Qjk4XHU2NUI5XHU2NTg3XHU2ODYzXHU1MzE2XHU3Njg0XHU1MTZDXHU1RjAwIEFQSVx1RkYwQ1x1OEZEMFx1ODg0Q1x1NjVGNlx1NUZDNVx1NzEzNlx1NUI1OFx1NTcyOFx1RkYxQlxuXHRcdC8vIFx1OEZEOVx1OTFDQ1x1NTNFQVx1NjYyRlx1NjI4QVx1NThGMFx1NjYwRVx1NjUzNlx1N0E4NFx1NTIzMFx1NjcyQ1x1NjNEMlx1NEVGNlx1NUI5RVx1OTY0NVx1NEY3Rlx1NzUyOFx1NzY4NFx1NEUwOVx1NEUyQVx1NjVCOVx1NkNENVx1MzAwMlxuXHRcdHJldHVybiB0aGlzLmFwcC52YXVsdC5hZGFwdGVyIGFzIHVua25vd24gYXMgQWRhcHRlcldpdGhJTztcblx0fVxuXG5cdG9uQ2hhbmdlKGxpc3RlbmVyOiAoKSA9PiB2b2lkKTogKCkgPT4gdm9pZCB7XG5cdFx0dGhpcy5saXN0ZW5lcnMuYWRkKGxpc3RlbmVyKTtcblx0XHRyZXR1cm4gKCkgPT4gdGhpcy5saXN0ZW5lcnMuZGVsZXRlKGxpc3RlbmVyKTtcblx0fVxuXG5cdHByaXZhdGUgbm90aWZ5KCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3QgbGlzdGVuZXIgb2YgdGhpcy5saXN0ZW5lcnMpIGxpc3RlbmVyKCk7XG5cdH1cblxuXHRwcml2YXRlIGVucXVldWVJTzxUPih0YXNrOiAoKSA9PiBQcm9taXNlPFQ+KTogUHJvbWlzZTxUPiB7XG5cdFx0Y29uc3QgcnVuID0gdGhpcy5pb0NoYWluLnRoZW4odGFzaywgdGFzayk7XG5cdFx0dGhpcy5pb0NoYWluID0gcnVuLmNhdGNoKCgpID0+IHVuZGVmaW5lZCk7XG5cdFx0cmV0dXJuIHJ1bjtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTUzNTVcdThDMDNcdTYzRDBcdTRFQTRcdTVGRUJcdTcxNjdcdUZGMUFyZXYgXHU2NjJGIElPIFx1NTQyRlx1NTJBOFx1NjVGNlx1NzY4NFx1NEZFRVx1OEJBMlx1NTNGN1x1RkYwQ1x1ODJFNVx1NjcxRlx1OTVGNFx1NURGMlx1NjcwOVx1NjZGNFx1NjVCMFx1NzY4NFx1NjNEMFx1NEVBNFx1RkYwQ1xuXHQgKiBcdTY3MkNcdTZCMjFcdThCRkJcdTUzRDZcdTdFRDNcdTY3OUNcdTc2RjRcdTYzQTVcdTRGNUNcdTVFOUZcdTIwMTRcdTIwMTRcdTY2NUFcdTUyMzBcdTc2ODRcdTY1RTdcdTY1NzBcdTYzNkVcdTZDMzhcdThGRENcdTRFMERcdTgwRkRcdTg5ODZcdTc2RDZcdTY1QjBcdTVGRUJcdTcxNjdcdTMwMDJcblx0ICovXG5cdHByaXZhdGUgY29tbWl0U25hcHNob3QoXG5cdFx0cmV2OiBudW1iZXIsXG5cdFx0c25hcHNob3Q6IHtcblx0XHRcdGRhdGE6IERlcHRoRGF0YTtcblx0XHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRcdGludmFsaWREZXB0aEtleXM6IHN0cmluZ1tdO1xuXHRcdFx0ZXhpc3RzT25EaXNrOiBib29sZWFuO1xuXHRcdH0sXG5cdCk6IGJvb2xlYW4ge1xuXHRcdGlmIChyZXYgPCB0aGlzLmNvbW1pdHRlZFJldmlzaW9uKSByZXR1cm4gZmFsc2U7XG5cdFx0Y29uc3QgY2hhbmdlZCA9XG5cdFx0XHRzZXJpYWxpemVEZXB0aERhdGEoc25hcHNob3QuZGF0YSkgIT09IHNlcmlhbGl6ZURlcHRoRGF0YSh0aGlzLmRhdGEpIHx8XG5cdFx0XHRzbmFwc2hvdC5sb2FkRXJyb3IgIT09IHRoaXMubG9hZEVycm9yIHx8XG5cdFx0XHRzbmFwc2hvdC5leGlzdHNPbkRpc2sgIT09IHRoaXMuZXhpc3RzT25EaXNrIHx8XG5cdFx0XHRzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzLmpvaW4oXCJcXG5cIikgIT09IHRoaXMuaW52YWxpZERlcHRoS2V5cy5qb2luKFwiXFxuXCIpO1xuXHRcdHRoaXMuY29tbWl0dGVkUmV2aXNpb24gPSByZXY7XG5cdFx0aWYgKCFjaGFuZ2VkKSByZXR1cm4gZmFsc2U7XG5cdFx0dGhpcy5kYXRhID0gc25hcHNob3QuZGF0YTtcblx0XHR0aGlzLmxvYWRFcnJvciA9IHNuYXBzaG90LmxvYWRFcnJvcjtcblx0XHR0aGlzLmludmFsaWREZXB0aEtleXMgPSBzbmFwc2hvdC5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdHRoaXMuZXhpc3RzT25EaXNrID0gc25hcHNob3QuZXhpc3RzT25EaXNrO1xuXHRcdHRoaXMudmVyc2lvbisrO1xuXHRcdHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0dGhpcy5ub3RpZnkoKTtcblx0XHRyZXR1cm4gdHJ1ZTtcblx0fVxuXG5cdC8qKiBcdThCRkJcdTUzRDZcdTc4QzFcdTc2RDhcdTVGNTNcdTUyNERcdTUxODVcdTVCQjlcdUZGMDhcdTRFMERcdTVCNThcdTU3MjhcdThGRDRcdTU2REUgbnVsbFx1RkYwOVx1RkYxQklPIFx1OTUxOVx1OEJFRlx1NTQxMVx1NEUwQVx1NjI5Qlx1MzAwMiAqL1xuXHRwcml2YXRlIGFzeW5jIHJlYWRSYXcoKTogUHJvbWlzZTxzdHJpbmcgfCBudWxsPiB7XG5cdFx0Y29uc3QgYWRhcHRlciA9IHRoaXMuYWRhcHRlcigpO1xuXHRcdGlmICghKGF3YWl0IGFkYXB0ZXIuZXhpc3RzKERBVEFfRklMRSkpKSByZXR1cm4gbnVsbDtcblx0XHRyZXR1cm4gYWRhcHRlci5yZWFkKERBVEFfRklMRSk7XG5cdH1cblxuXHRwcml2YXRlIHNuYXBzaG90RnJvbVJhdyhyYXc6IHN0cmluZyB8IG51bGwpOiB7XG5cdFx0ZGF0YTogRGVwdGhEYXRhO1xuXHRcdGxvYWRFcnJvcjogc3RyaW5nIHwgbnVsbDtcblx0XHRpbnZhbGlkRGVwdGhLZXlzOiBzdHJpbmdbXTtcblx0XHRleGlzdHNPbkRpc2s6IGJvb2xlYW47XG5cdH0ge1xuXHRcdGlmIChyYXcgPT09IG51bGwpIHtcblx0XHRcdHJldHVybiB7IGRhdGE6IHt9LCBsb2FkRXJyb3I6IG51bGwsIGludmFsaWREZXB0aEtleXM6IFtdLCBleGlzdHNPbkRpc2s6IGZhbHNlIH07XG5cdFx0fVxuXHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0cmV0dXJuIHtcblx0XHRcdGRhdGE6IHBhcnNlZC5kYXRhLFxuXHRcdFx0bG9hZEVycm9yOiBwYXJzZWQuZXJyb3IsXG5cdFx0XHRpbnZhbGlkRGVwdGhLZXlzOiBwYXJzZWQuaW52YWxpZERlcHRoS2V5cyxcblx0XHRcdGV4aXN0c09uRGlzazogdHJ1ZSxcblx0XHR9O1xuXHR9XG5cblx0LyoqIFx1NEVDRVx1NzhDMVx1NzZEOFx1OTFDRFx1OEJGQlx1NUU3Nlx1NjZGNFx1NjVCMFx1NTE4NVx1NUI1OFx1NUZFQlx1NzE2N1x1RkYxQlx1NEUwRVx1NTE5OVx1NEU4Qlx1NTJBMVx1NTE3MVx1NzUyOFx1NEUzMlx1ODg0Q1x1OTYxRlx1NTIxN1x1MzAwMiAqL1xuXHRyZWxvYWQoKTogUHJvbWlzZTx2b2lkPiB7XG5cdFx0cmV0dXJuIHRoaXMuZW5xdWV1ZUlPKGFzeW5jICgpID0+IHtcblx0XHRcdGNvbnN0IHJldiA9ICsrdGhpcy5yZXZpc2lvbjtcblx0XHRcdGxldCByYXc6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0bGV0IGlvRXJyb3I6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuXHRcdFx0dHJ5IHtcblx0XHRcdFx0cmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHR9IGNhdGNoIChlKSB7XG5cdFx0XHRcdGlvRXJyb3IgPSBgXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjFBJHsoZSBhcyBFcnJvcikubWVzc2FnZX1gO1xuXHRcdFx0fVxuXHRcdFx0aWYgKGlvRXJyb3IpIHtcblx0XHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHtcblx0XHRcdFx0XHRkYXRhOiB7fSxcblx0XHRcdFx0XHRsb2FkRXJyb3I6IGlvRXJyb3IsXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoS2V5czogW10sXG5cdFx0XHRcdFx0ZXhpc3RzT25EaXNrOiBmYWxzZSxcblx0XHRcdFx0fSk7XG5cdFx0XHRcdHJldHVybjtcblx0XHRcdH1cblx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhyYXcpKTtcblx0XHR9KTtcblx0fVxuXG5cdHByaXZhdGUgcmVidWlsZExvb2t1cENhY2hlKCk6IHZvaWQge1xuXHRcdHRoaXMubG9va3VwQ2FjaGUgPSBuZXcgTWFwKCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSB0aGlzLnZlcnNpb247XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2XHU1MTg1XHU2ODA3XHU5ODk4XHU3Njg0XHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDXHU5NkM2XHU1NDA4XHVGRjA4XHU4ODRDXHU1MTg1IE1hcmtkb3duIFx1NURGMlx1NTI2NVx1NzlCQlx1RkYwOVx1RkYxQmZpbGUgXHU0RTBEXHU1QjU4XHU1NzI4XHU2MjE2XHU2NUUwXHU2Q0Q1XHU4QkZCXHU1M0Q2XHU2NUY2XHU0RTNBXHU3QTdBXHU5NkM2XHU1NDA4XHUzMDAyICovXG5cdG5vcm1zRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBSZWFkb25seVNldDxzdHJpbmc+IHtcblx0XHRjb25zdCBjYWNoZWQgPSB0aGlzLm5vcm1DYWNoZS5nZXQocGF0aCk7XG5cdFx0aWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcblx0XHRjb25zdCBub3JtcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuXHRcdGNvbnN0IGZpbGUgPSB0aGlzLmFwcC52YXVsdC5nZXRBYnN0cmFjdEZpbGVCeVBhdGgocGF0aCk7XG5cdFx0aWYgKGZpbGUpIHtcblx0XHRcdGNvbnN0IGNhY2hlID0gdGhpcy5hcHAubWV0YWRhdGFDYWNoZS5nZXRGaWxlQ2FjaGUoZmlsZSBhcyBURmlsZSk7XG5cdFx0XHRmb3IgKGNvbnN0IGggb2YgY2FjaGU/LmhlYWRpbmdzID8/IFtdKSB7XG5cdFx0XHRcdG5vcm1zLmFkZChub3JtYWxpemVIZWFkaW5nS2V5KGguaGVhZGluZykpO1xuXHRcdFx0fVxuXHRcdH1cblx0XHR0aGlzLm5vcm1DYWNoZS5zZXQocGF0aCwgbm9ybXMpO1xuXHRcdHJldHVybiBub3Jtcztcblx0fVxuXG5cdC8qKiBcdTdCMTRcdThCQjBcdTUxODVcdTVCQjkvXHU3RjEzXHU1QjU4XHU1M0Q4XHU1MzE2XHU1NDBFXHU4QzAzXHU3NTI4XHVGRjBDXHU0RjdGXHU4QkU1XHU2NTg3XHU0RUY2XHU3Njg0XHU2ODA3XHU5ODk4XHU5NkM2XHU1NDA4XHU1OTMxXHU2NTQ4XHUzMDAyICovXG5cdGludmFsaWRhdGVOb3JtcyhwYXRoOiBzdHJpbmcpOiB2b2lkIHtcblx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUocGF0aCk7XG5cdFx0dGhpcy5sb29rdXBDYWNoZVZlcnNpb24gPSAtMTtcblx0fVxuXG5cdHByaXZhdGUgbG9va3VwRm9yUGF0aChwYXRoOiBzdHJpbmcpOiBGaWxlTG9va3VwIHwgbnVsbCB7XG5cdFx0aWYgKHRoaXMubG9va3VwQ2FjaGVWZXJzaW9uICE9PSB0aGlzLnZlcnNpb24pIHRoaXMucmVidWlsZExvb2t1cENhY2hlKCk7XG5cdFx0bGV0IGxvb2t1cCA9IHRoaXMubG9va3VwQ2FjaGUuZ2V0KHBhdGgpO1xuXHRcdGlmIChsb29rdXApIHJldHVybiBsb29rdXA7XG5cdFx0Y29uc3QgZW50cmllcyA9IHRoaXMuZGF0YVtwYXRoXTtcblx0XHRpZiAoIWVudHJpZXMpIHJldHVybiBudWxsO1xuXHRcdGxvb2t1cCA9IGJ1aWxkTG9va3VwKGVudHJpZXMsIHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpKTtcblx0XHR0aGlzLmxvb2t1cENhY2hlLnNldChwYXRoLCBsb29rdXApO1xuXHRcdHJldHVybiBsb29rdXA7XG5cdH1cblxuXHQvKipcblx0ICogXHU2RTMyXHU2N0QzXHU1QzQyXHU2N0U1XHU4QkUyXHVGRjFBXHU2N0QwXHU2NTg3XHU0RUY2XHU0RTJEXHU4OUM0XHU4MzAzXHU1MzE2XHU2NTg3XHU2NzJDIHRleHQgXHU3Njg0XHU3QjJDIG9jY3VycmVuY2UgXHU2QjIxXHU1MUZBXHU3M0IwXHU3Njg0XHU2REYxXHU1RUE2XHUzMDAyXG5cdCAqIFx1NEUyNVx1NjgzQ1x1NjMwOSBvY2N1cnJlbmNlIFx1NTMzOVx1OTE0RFx1MjAxNFx1MjAxNHYyIFx1NTk1MVx1N0VBNlx1NjYyRlx1MzAwQ1x1NjVFMFx1NTQwRVx1N0YwMFx1OTUyRVx1NTNFQVx1NjMwN1x1N0IyQyAxIFx1NkIyMVx1NTFGQVx1NzNCMFx1MzAwRFx1RkYwQ1xuXHQgKiBcdTdFRERcdTRFMERcdTgwRkRcdTUxNUNcdTVFOTVcdTY3RDNcdTgyNzJcdTU0MENcdTY1ODdcdTY3MkNcdTc2ODRcdTUxNzZcdTRFRDZcdTkxQ0RcdTU5MERcdTY4MDdcdTk4OThcdTMwMDJcblx0ICovXG5cdGxvb2t1cERlcHRoKHBhdGg6IHN0cmluZywgdGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpOiBEZXB0aCB8IG51bGwge1xuXHRcdGNvbnN0IGxvb2t1cCA9IHRoaXMubG9va3VwRm9yUGF0aChwYXRoKTtcblx0XHRpZiAoIWxvb2t1cCkgcmV0dXJuIG51bGw7XG5cdFx0Y29uc3QgYnlPY2N1cnJlbmNlID0gbG9va3VwLmdldChub3JtYWxpemVIZWFkaW5nS2V5KHRleHQpKTtcblx0XHRpZiAoIWJ5T2NjdXJyZW5jZSkgcmV0dXJuIG51bGw7XG5cdFx0cmV0dXJuIGJ5T2NjdXJyZW5jZS5nZXQob2NjdXJyZW5jZSkgPz8gbnVsbDtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdThCRTVcdTY1ODdcdTRFRjZcdTRFMkRcdTRFMEUgaGVhZGluZyBcdTY1ODdcdTY3MkMgKyBvY2N1cnJlbmNlIFx1NUJGOVx1NUU5NFx1NzY4NCoqXHU1QjlFXHU5NjQ1XHU1QjU4XHU1MEE4XHU5NTJFKipcdTMwMDJcblx0ICogXHU2RTA1XHU1MzU1XHU5MUNDXHU1M0VGXHU4MEZEXHU4RUJBXHU3NzQwXHU5NzVFXHU4OUM0XHU4MzAzXHU1RjYyXHU1RjBGXHU3Njg0XHU5NTJFXHVGRjA4XHU1OTgyXHU2MjRCXHU1MTk5IGBhICBiYFx1RkYwOVx1RkYwQ1x1NTE5OVx1NTE2NVx1N0YxNlx1OEY5MVx1NjVGNlx1NUZDNVx1OTg3QlxuXHQgKiBcdTYyNTNcdTU2REVcdTU0MENcdTRFMDBcdTRFMkFcdTk1MkVcdTIwMTRcdTIwMTRcdTU0MjZcdTUyMTlcdTY2RjRcdTY1QjBcdTRGMUFcdTY1QjBcdTU4OUVcdTRFMDBcdTRFMkFcdTVFNzNcdTg4NENcdTk1MkVcdTgwMENcdTY1RTdcdTk1MkVcdTk3NTlcdTlFRDhcdTU5MzFcdTY1NDhcdTMwMDJcblx0ICogXHU2MjdFXHU0RTBEXHU1MjMwXHU2NUY2XHU4RkQ0XHU1NkRFXHU4OUM0XHU4MzAzXHU1RjYyXHU1RjBGXHVGRjA4XHU2NUIwXHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXG5cdCAqL1xuXHRjYW5vbmljYWxLZXkocGF0aDogc3RyaW5nLCBub3JtYWxpemVkVGV4dDogc3RyaW5nLCBvY2N1cnJlbmNlOiBudW1iZXIpOiBzdHJpbmcge1xuXHRcdGNvbnN0IGVudHJpZXMgPSB0aGlzLmRhdGFbcGF0aF07XG5cdFx0Y29uc3Qgbm9ybSA9IG5vcm1hbGl6ZUhlYWRpbmdLZXkobm9ybWFsaXplZFRleHQpO1xuXHRcdGlmIChlbnRyaWVzKSB7XG5cdFx0XHRjb25zdCBub3JtcyA9IHRoaXMubm9ybXNGb3JQYXRoKHBhdGgpO1xuXHRcdFx0Zm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZW50cmllcykpIHtcblx0XHRcdFx0Y29uc3QgcmVzb2x2ZWQgPSByZXNvbHZlRW50cnlLZXkoa2V5LCBub3Jtcyk7XG5cdFx0XHRcdGlmIChyZXNvbHZlZC50ZXh0ID09PSBub3JtICYmIHJlc29sdmVkLm9jY3VycmVuY2UgPT09IG9jY3VycmVuY2UpIHtcblx0XHRcdFx0XHRyZXR1cm4ga2V5O1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiBlbnRyeUtleUZvcihub3JtLCBvY2N1cnJlbmNlKTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdThCRkItXHU2NTM5LVx1NTE5OVx1NTQwOFx1NUU3Nlx1NEU4Qlx1NTJBMVx1RkYwOFx1NEUzMlx1ODg0Q1x1RkYwOVx1RkYxQVxuXHQgKiAgMS4gXHU5MUNEXHU4QkZCXHU3OEMxXHU3NkQ4XHU2NzAwXHU2NUIwXHU1MTg1XHU1QkI5XHU1RTc2XHU4OUUzXHU2NzkwXHVGRjFCXG5cdCAqICAyLiBKU09OIFx1NjM1Rlx1NTc0RiBcdTIxOTIgXHU2MkQyXHU3RUREXHU1MTk5XHU1MTY1XHVGRjA4XHU3RUREXHU0RTBEXHU3NTI4XHU3QTdBXHU2RTA1XHU1MzU1XHU4OTg2XHU3NkQ2XHU1MzlGXHU2NTg3XHU0RUY2XHVGRjA5XHVGRjFCXG5cdCAqICAzLiBcdTVFOTRcdTc1MjggZWRpdHNcdUZGMUJcdTdFRDNcdTY3OUNcdTRFMEVcdTc4QzFcdTc2RDhcdTRFMDBcdTgxRjRcdTY1RjZcdTRFMERcdTUxOTlcdTc2RDhcdUZGMUJcblx0ICogIDQuIFx1NTE5OVx1NzZEOFx1NTQwRVx1NzZGNFx1NjNBNVx1NEVFNVx1NjcwMFx1NjVCMFx1NTE4NVx1NUJCOVx1NjNEMFx1NEVBNFx1NUZFQlx1NzE2N1x1MzAwMlxuXHQgKi9cblx0bXV0YXRlKFxuXHRcdGVkaXRzOiBSZWFkb25seUFycmF5PHsgcGF0aDogc3RyaW5nOyBrZXk6IHN0cmluZzsgZGVwdGg6IERlcHRoIHwgbnVsbCB9Pixcblx0KTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRyZXR1cm4gdGhpcy5lbnF1ZXVlSU8oYXN5bmMgKCkgPT4ge1xuXHRcdFx0Y29uc3QgcmV2ID0gKyt0aGlzLnJldmlzaW9uO1xuXHRcdFx0Y29uc3QgcmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHRsZXQgYmFzZTogRGVwdGhEYXRhID0ge307XG5cdFx0XHRpZiAocmF3ICE9PSBudWxsKSB7XG5cdFx0XHRcdGNvbnN0IHBhcnNlZCA9IHBhcnNlRGVwdGhGaWxlKHJhdyk7XG5cdFx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0XHRyZXR1cm4ge1xuXHRcdFx0XHRcdFx0b2s6IGZhbHNlLFxuXHRcdFx0XHRcdFx0Y2hhbmdlZDogZmFsc2UsXG5cdFx0XHRcdFx0XHRlcnJvcjogYHJlYWRpbmctZGVwdGguanNvbiBcdTVERjJcdTYzNUZcdTU3NEZcdUZGMDgke3BhcnNlZC5lcnJvcn1cdUZGMDlcdUZGMENcdTVERjJcdTYyRDJcdTdFRERcdTUxOTlcdTUxNjVcdTRFRTVcdTUxNERcdTg5ODZcdTc2RDZcdTUzOUZcdTU5Q0JcdTUxODVcdTVCQjlcdTMwMDJcdThCRjdcdTUxNDhcdTYyNEJcdTVERTVcdTRGRUVcdTU5MERcdTYyMTZcdTUyMjBcdTk2NjRcdThCRTVcdTY1ODdcdTRFRjZcdTMwMDJgLFxuXHRcdFx0XHRcdH07XG5cdFx0XHRcdH1cblx0XHRcdFx0YmFzZSA9IGNsb25lRGVwdGhEYXRhKHBhcnNlZC5kYXRhKTtcblx0XHRcdH0gZWxzZSB7XG5cdFx0XHRcdGJhc2UgPSBlbXB0eVJlY29yZDxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPj4oKTtcblx0XHRcdH1cblx0XHRcdGFwcGx5RWRpdHMoYmFzZSwgZWRpdHMpO1xuXHRcdFx0Y29uc3Qgc2VyaWFsaXplZCA9IHNlcmlhbGl6ZURlcHRoRGF0YShiYXNlKTtcblx0XHRcdGlmIChyYXcgIT09IG51bGwgJiYgc2VyaWFsaXplZCA9PT0gcmF3KSB7XG5cdFx0XHRcdHRoaXMuY29tbWl0U25hcHNob3QocmV2LCB0aGlzLnNuYXBzaG90RnJvbVJhdyhyYXcpKTtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRhd2FpdCB0aGlzLmFkYXB0ZXIoKS53cml0ZShEQVRBX0ZJTEUsIHNlcmlhbGl6ZWQpO1xuXHRcdFx0dGhpcy5jb21taXRTbmFwc2hvdChyZXYsIHRoaXMuc25hcHNob3RGcm9tUmF3KHNlcmlhbGl6ZWQpKTtcblx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiB0cnVlIH07XG5cdFx0fSk7XG5cdH1cblxuXHQvKiogXHU2NTg3XHU0RUY2L1x1NjU4N1x1NEVGNlx1NTkzOVx1OTFDRFx1NTQ3RFx1NTQwRFx1RkYxQVx1NTQwQ1x1NkI2NVx1NjZGNFx1NjVCMFx1NkUwNVx1NTM1NVx1NEUyRFx1NzY4NFx1OERFRlx1NUY4NFx1OTUyRVx1MzAwMiAqL1xuXHRyZW5hbWVQYXRoKG9sZFBhdGg6IHN0cmluZywgbmV3UGF0aDogc3RyaW5nKTogUHJvbWlzZTxNdXRhdGVSZXN1bHQ+IHtcblx0XHRyZXR1cm4gdGhpcy5lbnF1ZXVlSU8oYXN5bmMgKCkgPT4ge1xuXHRcdFx0Y29uc3QgcmV2ID0gKyt0aGlzLnJldmlzaW9uO1xuXHRcdFx0Y29uc3QgcmF3ID0gYXdhaXQgdGhpcy5yZWFkUmF3KCk7XG5cdFx0XHRpZiAocmF3ID09PSBudWxsKSB7XG5cdFx0XHRcdHJldHVybiB7IG9rOiB0cnVlLCBjaGFuZ2VkOiBmYWxzZSB9O1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgcGFyc2VkID0gcGFyc2VEZXB0aEZpbGUocmF3KTtcblx0XHRcdGlmIChwYXJzZWQuZXJyb3IpIHtcblx0XHRcdFx0Ly8gXHU2MzVGXHU1NzRGXHU2NTg3XHU0RUY2XHU0RTBEXHU3OEIwXHVGRjFBXHU3NTI4XHU2MjM3XHU0RkVFXHU1OTBEXHU1NDBFXHU2NzYxXHU3NkVFXHU0RUNEXHU1NzI4XHU2NUU3XHU4REVGXHU1Rjg0XHVGRjBDXHU2MjEwXHU0RTNBXHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHU1M0VGXHU2RTA1XHU3NDA2XHUzMDAyXG5cdFx0XHRcdHJldHVybiB7IG9rOiBmYWxzZSwgY2hhbmdlZDogZmFsc2UsIGVycm9yOiBwYXJzZWQuZXJyb3IgfTtcblx0XHRcdH1cblx0XHRcdGNvbnN0IHJlbWFwcGVkID0gcmVtYXBQYXRoKHBhcnNlZC5kYXRhLCBvbGRQYXRoLCBuZXdQYXRoKTtcblx0XHRcdGlmIChyZW1hcHBlZCA9PT0gcGFyc2VkLmRhdGEpIHtcblx0XHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH07XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBzZXJpYWxpemVkID0gc2VyaWFsaXplRGVwdGhEYXRhKHJlbWFwcGVkKTtcblx0XHRcdGF3YWl0IHRoaXMuYWRhcHRlcigpLndyaXRlKERBVEFfRklMRSwgc2VyaWFsaXplZCk7XG5cdFx0XHR0aGlzLm5vcm1DYWNoZS5kZWxldGUob2xkUGF0aCk7XG5cdFx0XHR0aGlzLmNvbW1pdFNuYXBzaG90KHJldiwgdGhpcy5zbmFwc2hvdEZyb21SYXcoc2VyaWFsaXplZCkpO1xuXHRcdFx0cmV0dXJuIHsgb2s6IHRydWUsIGNoYW5nZWQ6IHRydWUgfTtcblx0XHR9KTtcblx0fVxuXG5cdC8qKlxuXHQgKiBcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMUFKU09OIFx1OTFDQ1x1NjcwOVx1OEJCMFx1NUY1NVx1RkYwQ1x1NEY0Nlx1NjU4N1x1NEVGNlx1NEUwRFx1NUI1OFx1NTcyOFx1RkYwQ1x1NjIxNlx1NjU4N1x1NEVGNlx1NTE4NVx1NjI3RVx1NEUwRFx1NTIzMFx1NUJGOVx1NUU5NFx1NjgwN1x1OTg5OFx1MzAwMlxuXHQgKiBcdTRGOURcdThENTYgbWV0YWRhdGFDYWNoZVx1RkYxQlx1N0YxM1x1NUI1OFx1NjcyQVx1NUMzMVx1N0VFQVx1NzY4NFx1NjU4N1x1NEVGNlx1NEUwRFx1NTIyNFx1NkI3Qlx1NTIxMVx1MjAxNFx1MjAxNFxuXHQgKiBcdTUzRUFcdTY3MDlcdTc4NkVcdTVCOUFcdTYyNkJcdTRFMERcdTUyMzBcdTY4MDdcdTk4OThcdTYyNERcdTdCOTcgbWlzc2luZy1oZWFkaW5nXHUzMDAyXG5cdCAqL1xuXHRjb2xsZWN0SW52YWxpZEVudHJpZXMoKTogSW52YWxpZEVudHJ5W10ge1xuXHRcdGNvbnN0IG91dDogSW52YWxpZEVudHJ5W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IFtwYXRoLCBlbnRyaWVzXSBvZiBPYmplY3QuZW50cmllcyh0aGlzLmRhdGEpKSB7XG5cdFx0XHRjb25zdCBmaWxlID0gdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKHBhdGgpO1xuXHRcdFx0aWYgKCFmaWxlKSB7XG5cdFx0XHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0XHRcdFx0b3V0LnB1c2goeyBwYXRoLCBrZXksIGRlcHRoLCByZWFzb246IFwibWlzc2luZy1maWxlXCIgfSk7XG5cdFx0XHRcdH1cblx0XHRcdFx0Y29udGludWU7XG5cdFx0XHR9XG5cdFx0XHRjb25zdCBjYWNoZSA9IHRoaXMuYXBwLm1ldGFkYXRhQ2FjaGUuZ2V0RmlsZUNhY2hlKGZpbGUgYXMgVEZpbGUpO1xuXHRcdFx0aWYgKCFjYWNoZSkgY29udGludWU7IC8vIFx1N0YxM1x1NUI1OFx1NjcyQVx1NUMzMVx1N0VFQVx1RkYxQVx1NEUwQlx1NkIyMVx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1NTE4RFx1NzcwQlx1MzAwMlxuXHRcdFx0Y29uc3QgaGVhZGluZ3MgPSAoY2FjaGUuaGVhZGluZ3MgPz8gW10pIGFzIEhlYWRpbmdDYWNoZVtdO1xuXHRcdFx0Y29uc3Qgbm9ybXMgPSBuZXcgU2V0KGhlYWRpbmdzLm1hcCgoaCkgPT4gbm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpKSk7XG5cdFx0XHRjb25zdCBtYXhPY2N1cnJlbmNlID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRcdGZvciAoY29uc3QgaCBvZiBoZWFkaW5ncykge1xuXHRcdFx0XHRjb25zdCBub3JtID0gbm9ybWFsaXplSGVhZGluZ0tleShoLmhlYWRpbmcpO1xuXHRcdFx0XHRtYXhPY2N1cnJlbmNlLnNldChub3JtLCAobWF4T2NjdXJyZW5jZS5nZXQobm9ybSkgPz8gMCkgKyAxKTtcblx0XHRcdH1cblx0XHRcdGZvciAoY29uc3QgW2tleSwgZGVwdGhdIG9mIE9iamVjdC5lbnRyaWVzKGVudHJpZXMpKSB7XG5cdFx0XHRcdGNvbnN0IHsgdGV4dCwgb2NjdXJyZW5jZSB9ID0gcmVzb2x2ZUVudHJ5S2V5KGtleSwgbm9ybXMpO1xuXHRcdFx0XHRjb25zdCBhdmFpbGFibGUgPSBtYXhPY2N1cnJlbmNlLmdldCh0ZXh0KSA/PyAwO1xuXHRcdFx0XHRpZiAoYXZhaWxhYmxlIDwgb2NjdXJyZW5jZSkge1xuXHRcdFx0XHRcdG91dC5wdXNoKHsgcGF0aCwga2V5LCBkZXB0aCwgcmVhc29uOiBcIm1pc3NpbmctaGVhZGluZ1wiIH0pO1xuXHRcdFx0XHR9XG5cdFx0XHR9XG5cdFx0fVxuXHRcdHJldHVybiBvdXQ7XG5cdH1cblxuXHQvKiogXHU0RTAwXHU5NTJFXHU2RTA1XHU3NDA2XHU1OTMxXHU2NTQ4XHU2NzYxXHU3NkVFXHVGRjFBXHU4RDcwIG11dGF0ZSBcdTU0MDhcdTVFNzZcdTZENDFcdTdBMEJcdUZGMENcdTUzRUFcdTUyMjBcdTk2NjRcdTc4NkVcdThCQTRcdTc2ODRcdTU5MzFcdTY1NDhcdTk1MkVcdTMwMDIgKi9cblx0Y2xlYW51cEludmFsaWRFbnRyaWVzKCk6IFByb21pc2U8TXV0YXRlUmVzdWx0PiB7XG5cdFx0Y29uc3QgaW52YWxpZCA9IHRoaXMuY29sbGVjdEludmFsaWRFbnRyaWVzKCk7XG5cdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgb2s6IHRydWUsIGNoYW5nZWQ6IGZhbHNlIH0pO1xuXHRcdHJldHVybiB0aGlzLm11dGF0ZShcblx0XHRcdGludmFsaWQubWFwKChlbnRyeSkgPT4gKHsgcGF0aDogZW50cnkucGF0aCwga2V5OiBlbnRyeS5rZXksIGRlcHRoOiBudWxsIH0pKSxcblx0XHQpO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBcdThGQzFcdTc5RkJcdUZGMUFcdTYyNkJcdTYzQ0ZcdTUxNjggdmF1bHQgXHU2ODA3XHU5ODk4XHU4ODRDXHU1QzNFXHU3Njg0ICNcdTdDQkVcdThCRkIvI1x1NzU2NVx1OEJGQiBcdTY4MDdcdTdCN0VcdUZGMENcdTc1MUZcdTYyMTBcdTZFMDVcdTUzNTVcdTY3NjFcdTc2RUVcdUZGMUJcbiAqIFx1Nzg2RVx1OEJBNFx1NTQwRVx1NTkwN1x1NEVGRFx1NTM5Rlx1NjU4N1x1NEVGNlx1MzAwMVx1NTIyMFx1OTY2NFx1NjgwN1x1N0I3RVx1MzAwMVx1NjI4QVx1Njc2MVx1NzZFRVx1NTQwOFx1NUU3Nlx1OEZEQiByZWFkaW5nLWRlcHRoLmpzb25cdTMwMDJcbiAqIFx1NTkwN1x1NEVGRFx1NzZFRVx1NUY1NVx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC1iYWNrdXAvPFx1NjVGNlx1OTVGNFx1NjIzMz4vIFx1NEUwQlx1RkYwQ1x1NEZERFx1NzU1OVx1NTM5Rlx1OERFRlx1NUY4NFx1N0VEM1x1Njc4NFx1MzAwMlxuICpcbiAqIFx1NTE3M1x1OTUyRVx1NkI2M1x1Nzg2RVx1NjAyN1x1N0VBNlx1Njc1Rlx1RkYwOHJldmlld2VyIFx1NTkwRFx1NzNCMFx1NTQwRVx1NEZFRVx1NTkwRFx1RkYwOVx1RkYxQVxuICogIC0gXHU1OTA3XHU0RUZEXHU0RTBFXHU2NTM5XHU1MTk5XHU1RkM1XHU5ODdCXHU4QkZCXHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHVGRjA4XHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHVGRjA5XHVGRjBDXHU1NDI2XHU1MjE5XHU1OTA3XHU0RUZEXHU0RTBEXHU2NjJGXHU4OEFCXHU2NTM5XHU1MjREXHU3Njg0XHU3NzFGXHU4RUFCXHVGRjFCXG4gKiAgLSByZW1vdmVkS2V5cyBcdTUzRUFcdTU3MjggdmF1bHQubW9kaWZ5IFx1NjIxMFx1NTI5Rlx1NTQwRVx1OEJCMFx1NUY1NVx1RkYwQ1x1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1NzY4NFx1Njc2MVx1NzZFRVx1N0VERFx1NEUwRFx1OEZEQlx1NkUwNVx1NTM1NVx1RkYxQlxuICogIC0gXHU2MjZCXHU2M0NGXHVGRjA4ZHJ5LXJ1blx1RkYwOVx1NEUwRVx1NjI2N1x1ODg0Q1x1NEU0Qlx1OTVGNFx1NjU4N1x1NEVGNlx1NTNFRlx1ODBGRFx1ODhBQlx1N0YxNlx1OEY5MVx1RkYxQVx1NjI2N1x1ODg0Q1x1NjVGNlx1NUJGOVx1NkJDRlx1NEUyQVx1NjU4N1x1NEVGNlx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1RkYwQ1xuICogICAgXHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHU0RTBFIGRyeS1ydW4gXHU1NDdEXHU0RTJEXHU0RTBEXHU0RTAwXHU4MUY0XHU3Njg0XHU2NzYxXHU3NkVFXHU4REYzXHU4RkM3XHU1RTc2XHU2MkE1XHU1NDRBXHVGRjFCXG4gKiAgLSBcdTYyNkJcdTYzQ0ZcdTVGQzVcdTk4N0JcdTYzOTJcdTk2NjRcdTU5MDdcdTRFRkRcdTc2RUVcdTVGNTVcdTgxRUFcdThFQUJcdUZGMENcdTU0MjZcdTUyMTlcdTRFOENcdTZCMjFcdThGQzFcdTc5RkJcdTRGMUFcdTY1MzlcdTUxOTlcdTY1RTdcdTU5MDdcdTRFRkRcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAsIFRGaWxlIH0gZnJvbSBcIm9ic2lkaWFuXCI7XG5pbXBvcnQgdHlwZSB7IFNjYW5NYXRjaCB9IGZyb20gXCIuL2NvcmVcIjtcbmltcG9ydCB7IHNjYW5DbGVhbkhlYWRpbmdzLCBzY2FuTWlncmF0aW9uVGFncyB9IGZyb20gXCIuL21hcmtkb3duLXNjYW5cIjtcbmltcG9ydCB0eXBlIHsgTWlncmF0aW9uVGFnSGl0IH0gZnJvbSBcIi4vbWFya2Rvd24tc2NhblwiO1xuXG5leHBvcnQgY29uc3QgQkFDS1VQX1JPT1QgPSBcInJlYWRpbmctZGVwdGgtYmFja3VwXCI7XG5cbmV4cG9ydCBpbnRlcmZhY2UgTWlncmF0aW9uQ29sbGlzaW9uIHtcblx0cGF0aDogc3RyaW5nO1xuXHRrZXk6IHN0cmluZztcblx0LyoqIFx1OEJFNVx1OTUyRVx1NjMwOVx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1OEJFRFx1NEU0OVx1NEYxQVx1N0VEMVx1NTIzMFx1NzY4NFx1NjgwN1x1OTg5OFx1NjU4N1x1NjcyQ1x1MzAwMiAqL1xuXHRiYXNlOiBzdHJpbmc7XG5cdG9jY3VycmVuY2U6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBNaWdyYXRpb25TY2FuIHtcblx0aGl0czogTWlncmF0aW9uVGFnSGl0W107XG5cdC8qKiBcdTY3MDlcdTU0N0RcdTRFMkRcdTY4MDdcdTdCN0VcdTc2ODRcdTY1ODdcdTRFRjZcdTY1NzBcdTMwMDIgKi9cblx0ZmlsZUNvdW50OiBudW1iZXI7XG5cdGludGVuc2l2ZUNvdW50OiBudW1iZXI7XG5cdHNraW1Db3VudDogbnVtYmVyO1xuXHRtYXRjaGVzOiBTY2FuTWF0Y2hbXTtcblx0LyoqIFx1NEYxQVx1NEUwRVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1NjQ5RVx1OTUyRVx1NzY4NFx1OEZDMVx1NzlGQlx1NTE5OVx1NTE2NVx1RkYwOHgjTiBcdTU0MENcdTY1RjZcdTY2MkYgeCBcdTc2ODRcdTdCMkMgTiBcdTZCMjFcdTRFMEVcdTVCNTdcdTk3NjJcdTY4MDdcdTk4OThcdUZGMDlcdTIwMTRcdTIwMTRcdTU0MDhcdTVFNzZcdTY1RjZcdThERjNcdThGQzdcdTMwMDIgKi9cblx0Y29sbGlzaW9uczogTWlncmF0aW9uQ29sbGlzaW9uW107XG59XG5cbi8qKiBcdTYyNkJcdTYzQ0ZcdTUxNjggdmF1bHQgXHU3Njg0XHU4RkMxXHU3OUZCXHU1MDE5XHU5MDA5XHUzMDAyXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHU3Njg0XHU2NTg3XHU0RUY2XHU5NzU5XHU5RUQ4XHU4REYzXHU4RkM3XHVGRjFCXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHU2QzM4XHU0RTBEXHU2MjZCXHU2M0NGXHUzMDAyICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2NhblZhdWx0Rm9yTWlncmF0aW9uKGFwcDogQXBwKTogUHJvbWlzZTxNaWdyYXRpb25TY2FuPiB7XG5cdGNvbnN0IGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGNvbnN0IGZpbGVzID0gbmV3IFNldDxzdHJpbmc+KCk7XG5cdC8vIFx1NjI2Qlx1NjNDRlx1OTYzNlx1NkJCNVx1NUMzMVx1N0YxM1x1NUI1OFx1NTE4NVx1NUJCOVx1RkYxQVx1NjQ5RVx1OTUyRVx1NjhDMFx1NkQ0Qlx1NEUwRVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OTBGRFx1ODk4MVx1NzUyOFx1RkYwQ1x1OTA3Rlx1NTE0RFx1NEU4Q1x1NkIyMVx1OEJGQlx1NTNENlx1MzAwMlxuXHRjb25zdCBjb250ZW50c0J5UGF0aCA9IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCk7XG5cdGZvciAoY29uc3QgZmlsZSBvZiBhcHAudmF1bHQuZ2V0TWFya2Rvd25GaWxlcygpKSB7XG5cdFx0aWYgKGZpbGUucGF0aCA9PT0gQkFDS1VQX1JPT1QgfHwgZmlsZS5wYXRoLnN0YXJ0c1dpdGgoYCR7QkFDS1VQX1JPT1R9L2ApKSB7XG5cdFx0XHRjb250aW51ZTtcblx0XHR9XG5cdFx0bGV0IGNvbnRlbnQ6IHN0cmluZztcblx0XHR0cnkge1xuXHRcdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUpO1xuXHRcdH0gY2F0Y2gge1xuXHRcdFx0Y29udGludWU7XG5cdFx0fVxuXHRcdGNvbnN0IGZpbGVIaXRzID0gc2Nhbk1pZ3JhdGlvblRhZ3MoY29udGVudCwgZmlsZS5wYXRoKTtcblx0XHRpZiAoZmlsZUhpdHMubGVuZ3RoID4gMCkge1xuXHRcdFx0aGl0cy5wdXNoKC4uLmZpbGVIaXRzKTtcblx0XHRcdGZpbGVzLmFkZChmaWxlLnBhdGgpO1xuXHRcdFx0Y29udGVudHNCeVBhdGguc2V0KGZpbGUucGF0aCwgY29udGVudCk7XG5cdFx0fVxuXHR9XG5cdGxldCBpbnRlbnNpdmVDb3VudCA9IDA7XG5cdGxldCBza2ltQ291bnQgPSAwO1xuXHRjb25zdCBtYXRjaGVzOiBTY2FuTWF0Y2hbXSA9IFtdO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKGhpdC5kZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaW50ZW5zaXZlQ291bnQrKztcblx0XHRlbHNlIHNraW1Db3VudCsrO1xuXHRcdG1hdGNoZXMucHVzaCh7IHBhdGg6IGhpdC5wYXRoLCBrZXk6IGhpdC5rZXksIGRlcHRoOiBoaXQuZGVwdGggfSk7XG5cdH1cblx0Ly8gXHU2NDlFXHU5NTJFXHU2OEMwXHU2RDRCXHVGRjFBXHU4RkMxXHU3OUZCXHU1MTk5XHU1MTY1XHU5NTJFIHgjTiBcdTU3MjhcdTY1ODdcdTRFRjZcdTRFMkRcdTU0MENcdTY1RjZcdTY2MkZcdTMwMEN4IFx1NzY4NFx1N0IyQyBOIFx1NkIyMVx1MzAwRFx1NEUwRVx1NUI1N1x1OTc2Mlx1NjgwN1x1OTg5OFx1NjVGNlx1RkYwQ1xuXHQvLyBcdTZEODhcdTZCNjdcdTg5QzRcdTUyMTlcdUZGMDhcdTUxRkFcdTczQjBcdTVFOEZcdTUzRjdcdTRGMThcdTUxNDhcdUZGMDlcdTRGMUFcdThCQTlcdTVCODNcdTZDMzhcdThGRENcdTdFRDFcdTUyMzAgeFx1MjAxNFx1MjAxNFx1OEZEOVx1NzlDRFx1Njc2MVx1NzZFRVx1NTE5OVx1NTE2NVx1NTM3M1x1OTUxOVx1N0VEMVx1RkYwQ1x1NUZDNVx1OTg3Qlx1OERGM1x1OEZDN1x1MzAwMlxuXHRjb25zdCBjb2xsaXNpb25zOiBNaWdyYXRpb25Db2xsaXNpb25bXSA9IFtdO1xuXHRjb25zdCBzdWZmaXhSZSA9IC9eKC4qPykjKFxcZCspJC87XG5cdGZvciAoY29uc3QgZmlsZVBhdGggb2YgZmlsZXMpIHtcblx0XHRjb25zdCBmaWxlSGl0cyA9IGhpdHMuZmlsdGVyKChoKSA9PiBoLnBhdGggPT09IGZpbGVQYXRoKTtcblx0XHRjb25zdCBjb250ZW50ID0gY29udGVudHNCeVBhdGguZ2V0KGZpbGVQYXRoKTtcblx0XHRpZiAodHlwZW9mIGNvbnRlbnQgIT09IFwic3RyaW5nXCIpIGNvbnRpbnVlO1xuXHRcdGNvbnN0IGxpdGVyYWxOb3JtcyA9IG5ldyBTZXQoXG5cdFx0XHRzY2FuQ2xlYW5IZWFkaW5ncyhjb250ZW50KS5tYXAoKHJvdykgPT4gcm93LmNsZWFuTm9ybWFsaXplZCksXG5cdFx0KTtcblx0XHRmb3IgKGNvbnN0IGhpdCBvZiBmaWxlSGl0cykge1xuXHRcdFx0Y29uc3QgbSA9IHN1ZmZpeFJlLmV4ZWMoaGl0LmtleSk7XG5cdFx0XHRpZiAoIW0pIGNvbnRpbnVlO1xuXHRcdFx0Ly8gXHU1RTI2XHU1NDBFXHU3RjAwXHU3Njg0XHU4RkMxXHU3OUZCXHU5NTJFXHU0RTAwXHU1QjlBXHU2NzY1XHU4MUVBXHU1MUZBXHU3M0IwXHU1RThGXHU1M0Y3IFx1MjI2NTJcdUZGMUJcdTZCNjRcdTY1RjZcdTgyRTVcdTY1ODdcdTRFRjZcdTRFMkRcdThGRDhcdTVCNThcdTU3MjhcdTVCNTdcdTk3NjJcdTU0MENcdTU0MERcdTY4MDdcdTk4OThcdUZGMENcblx0XHRcdC8vIFx1OEJFNVx1OTUyRVx1NkMzOFx1OTUxOVx1N0VEMVx1RkYwOFx1NkQ4OFx1NkI2N1x1ODlDNFx1NTIxOVx1RkYxQVx1NTFGQVx1NzNCMFx1NUU4Rlx1NTNGN1x1NEYxOFx1NTE0OFx1RkYwOVx1MjAxNFx1MjAxNFx1NTIyNFx1NEUzQVx1NjQ5RVx1OTUyRVx1MzAwMlxuXHRcdFx0aWYgKGxpdGVyYWxOb3Jtcy5oYXMoaGl0LmtleSkpIHtcblx0XHRcdFx0Y29sbGlzaW9ucy5wdXNoKHtcblx0XHRcdFx0XHRwYXRoOiBoaXQucGF0aCxcblx0XHRcdFx0XHRrZXk6IGhpdC5rZXksXG5cdFx0XHRcdFx0YmFzZTogbVsxXSxcblx0XHRcdFx0XHRvY2N1cnJlbmNlOiBwYXJzZUludChtWzJdLCAxMCksXG5cdFx0XHRcdH0pO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXHRyZXR1cm4ge1xuXHRcdGhpdHMsXG5cdFx0ZmlsZUNvdW50OiBmaWxlcy5zaXplLFxuXHRcdGludGVuc2l2ZUNvdW50LFxuXHRcdHNraW1Db3VudCxcblx0XHRtYXRjaGVzLFxuXHRcdGNvbGxpc2lvbnMsXG5cdH07XG59XG5cbmZ1bmN0aW9uIHRpbWVzdGFtcCgpOiBzdHJpbmcge1xuXHRjb25zdCBkID0gbmV3IERhdGUoKTtcblx0Y29uc3QgcGFkID0gKG46IG51bWJlcik6IHN0cmluZyA9PiBTdHJpbmcobikucGFkU3RhcnQoMiwgXCIwXCIpO1xuXHRyZXR1cm4gKFxuXHRcdGAke2QuZ2V0RnVsbFllYXIoKX0ke3BhZChkLmdldE1vbnRoKCkgKyAxKX0ke3BhZChkLmdldERhdGUoKSl9YCArXG5cdFx0YC0ke3BhZChkLmdldEhvdXJzKCkpfSR7cGFkKGQuZ2V0TWludXRlcygpKX0ke3BhZChkLmdldFNlY29uZHMoKSl9YFxuXHQpO1xufVxuXG5pbnRlcmZhY2UgQWRhcHRlcldpdGhJTyB7XG5cdGV4aXN0cyhwYXRoOiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4+O1xuXHRyZWFkKHBhdGg6IHN0cmluZyk6IFByb21pc2U8c3RyaW5nPjtcblx0d3JpdGUocGF0aDogc3RyaW5nLCBkYXRhOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuXHRta2RpcihwYXRoOiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIE1pZ3JhdGlvbkFwcGx5UmVzdWx0IHtcblx0YmFja3VwRGlyOiBzdHJpbmc7XG5cdGJhY2tlZFVwRmlsZXM6IG51bWJlcjtcblx0bW9kaWZpZWRGaWxlczogbnVtYmVyO1xuXHRyZW1vdmVkVGFnczogbnVtYmVyO1xuXHQvKiogXHU2ODA3XHU3QjdFXHU2MjEwXHU1MjlGXHU1MjIwXHU5NjY0XHU3Njg0XHU4ODRDXHVGRjFBYCR7cGF0aH06JHtsaW5lfWBcdUZGMENcdTRGOUJcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTdDQkVcdTc4NkVcdThGQzdcdTZFRTRcdTMwMDIgKi9cblx0cmVtb3ZlZEtleXM6IFNldDxzdHJpbmc+O1xuXHQvKiogXHU1MjIwXHU5NjY0XHU2MjEwXHU1MjlGXHU3Njg0XHU2NUIwXHU5QzlDXHU1NDdEXHU0RTJEXHVGRjA4XHU3NTI4XHU0RThFXHU1NDA4XHU1RTc2XHU2RTA1XHU1MzU1XHVGRjFCXHU4ODRDXHU1M0Y3XHU0RTBFXHU5NTJFXHU2MzA5XHU2MjY3XHU4ODRDXHU2NUY2XHU3Njg0XHU2NTg3XHU0RUY2XHU3MkI2XHU2MDAxXHU4QkExXHU3Qjk3XHVGRjA5XHUzMDAyICovXG5cdGFwcGxpZWRIaXRzOiBNaWdyYXRpb25UYWdIaXRbXTtcblx0LyoqIFx1NjI2N1x1ODg0Q1x1NjVGNlx1NTQwNFx1NjU4N1x1NEVGNlx1NzY4NFx1NjVCMFx1OUM5Q1x1NTE4NVx1NUJCOVx1RkYwOFx1NzUyOFx1NEU4RVx1OTUyRVx1OTFDRFx1NjYyMFx1NUMwNFx1OEJBMVx1N0I5N1x1RkYxQlx1NEVDNVx1NTQyQlx1NUI5RVx1OTY0NVx1NTNDMlx1NEUwRVx1NTkwNFx1NzQwNlx1NzY4NFx1NjU4N1x1NEVGNlx1RkYwOVx1MzAwMiAqL1xuXHRmcmVzaENvbnRlbnRzOiBNYXA8c3RyaW5nLCBzdHJpbmc+O1xuXHQvKiogXHU2MjZCXHU2M0NGXHU1NDBFXHU2NTg3XHU0RUY2XHU4OEFCXHU2NTM5XHU1MkE4XHU1QkZDXHU4MUY0XHU4REYzXHU4RkM3XHU3Njg0XHU2NzYxXHU3NkVFXHU2NTcwXHUzMDAyICovXG5cdHN0YWxlU2tpcHBlZDogbnVtYmVyO1xuXHRlcnJvcnM6IHN0cmluZ1tdO1xufVxuXG4vKiogXHU5MDEwXHU3RUE3XHU1MjFCXHU1RUZBXHU3NkVFXHU1RjU1XHVGRjFBXHU0RTBEXHU0RjlEXHU4RDU2IGFkYXB0ZXIubWtkaXIgXHU2NjJGXHU1NDI2XHU5MDEyXHU1RjUyXHU3Njg0XHU1QjlFXHU3M0IwXHU3RUM2XHU4MjgyXHUzMDAyICovXG5hc3luYyBmdW5jdGlvbiBlbnN1cmVEaXIoYWRhcHRlcjogQWRhcHRlcldpdGhJTywgcGF0aDogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG5cdGNvbnN0IHBhcnRzID0gcGF0aC5zcGxpdChcIi9cIikuZmlsdGVyKChwKSA9PiBwLmxlbmd0aCA+IDApO1xuXHRsZXQgY3VycmVudCA9IFwiXCI7XG5cdGZvciAoY29uc3QgcGFydCBvZiBwYXJ0cykge1xuXHRcdGN1cnJlbnQgPSBjdXJyZW50Lmxlbmd0aCA9PT0gMCA/IHBhcnQgOiBgJHtjdXJyZW50fS8ke3BhcnR9YDtcblx0XHRpZiAoIShhd2FpdCBhZGFwdGVyLmV4aXN0cyhjdXJyZW50KSkpIHtcblx0XHRcdGF3YWl0IGFkYXB0ZXIubWtkaXIoY3VycmVudCk7XG5cdFx0fVxuXHR9XG59XG5cbi8qKiBcdTRFMjRcdTRFMkFcdTU0N0RcdTRFMkRcdTY2MkZcdTU0MjZcdTYzMDdcdTU0MTFcdTU0MENcdTRFMDBcdTY3NjFcdThGQzFcdTc5RkJcdTY3NjFcdTc2RUVcdUZGMDhcdTg4NENcdTUzRjcgKyBcdTZERjFcdTVFQTYgKyBcdTk1MkVcdUZGMDlcdTMwMDIgKi9cbmZ1bmN0aW9uIHNhbWVIaXQoYTogTWlncmF0aW9uVGFnSGl0LCBiOiBNaWdyYXRpb25UYWdIaXQpOiBib29sZWFuIHtcblx0cmV0dXJuIGEubGluZSA9PT0gYi5saW5lICYmIGEuZGVwdGggPT09IGIuZGVwdGggJiYgYS5rZXkgPT09IGIua2V5ICYmIGEucmF3TGluZSA9PT0gYi5yYXdMaW5lO1xufVxuXG4vKipcbiAqIFx1NjI2N1x1ODg0Q1x1OEZDMVx1NzlGQlx1NzY4NFx1NjU4N1x1NEVGNlx1NEZBN1x1NjRDRFx1NEY1Q1x1RkYxQVx1NTkwN1x1NEVGRCBcdTIxOTIgXHU5MDEwXHU2NTg3XHU0RUY2XHU1MjIwXHU5NjY0XHU2ODA3XHU3QjdFXHU4ODRDXHU1QzNFXHUzMDAyXG4gKiBcdTZCQ0ZcdTRFMkFcdTY1ODdcdTRFRjZcdTUzRUFcdThCRkJcdTRFMDBcdTZCMjFcdUZGMUFcdTU5MDdcdTRFRkRcdTc2ODRcdTVGRUJcdTcxNjdcdTRFMEVcdTY1MzlcdTUxOTlcdTc2ODRcdTVFOTVcdTY3MkNcdTY2MkZcdTU0MENcdTRFMDBcdTRFRkRcdTUxODVcdTVCQjlcdUZGMENcbiAqIFx1NEUwRFx1NUI1OFx1NTcyOFx1MzAwQ1x1NTkwN1x1NEVGRCBBIFx1NzI0OFx1NjcyQ1x1MzAwMVx1NTE5OVx1NTE2NSBCIFx1NzI0OFx1NjcyQ1x1MzAwRFx1NzY4NFx1N0E5N1x1NTNFM1x1MzAwMlxuICogXHU4RkQ0XHU1NkRFXHU5NTE5XHU4QkVGXHU1MjE3XHU4ODY4XHU4MDBDXHU0RTBEXHU2NjJGXHU2MjlCXHU1MUZBXHUyMDE0XHUyMDE0XHU5MEU4XHU1MjA2XHU2NTg3XHU0RUY2XHU1OTMxXHU4RDI1XHU2NUY2XHU1MTc2XHU0RjU5XHU2NTg3XHU0RUY2XHU3RUU3XHU3RUVEXHVGRjFCXG4gKiBcdTZFMDVcdTUzNTVcdTU0MDhcdTVFNzZcdTc1MzEgbWFpbi50cyBcdTc1MjggYXBwbGllZEhpdHMgXHU2MjY3XHU4ODRDXHUzMDAyXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiByZW1vdmVUYWdzV2l0aEJhY2t1cChcblx0YXBwOiBBcHAsXG5cdGhpdHM6IE1pZ3JhdGlvblRhZ0hpdFtdLFxuKTogUHJvbWlzZTxNaWdyYXRpb25BcHBseVJlc3VsdD4ge1xuXHQvLyBTQUZFVFk6IFx1NEUwRSBkYXRhLXN0b3JlIFx1NzZGOFx1NTQwQ1x1RkYwQ2FkYXB0ZXIgXHU3Njg0IGV4aXN0cy9yZWFkL3dyaXRlL21rZGlyIFx1NjYyRlxuXHQvLyBcdTVCOThcdTY1QjlcdTY1ODdcdTY4NjNcdTUzMTYgQVBJXHVGRjFCbWtkaXIgXHU3NTI4XHU0RThFXHU1MjFCXHU1RUZBXHU1OTA3XHU0RUZEXHU3NkVFXHU1RjU1XHUzMDAyXG5cdGNvbnN0IGFkYXB0ZXIgPSBhcHAudmF1bHQuYWRhcHRlciBhcyB1bmtub3duIGFzIEFkYXB0ZXJXaXRoSU87XG5cdGNvbnN0IGJhY2t1cERpciA9IGAke0JBQ0tVUF9ST09UfS8ke3RpbWVzdGFtcCgpfWA7XG5cdGNvbnN0IHJlc3VsdDogTWlncmF0aW9uQXBwbHlSZXN1bHQgPSB7XG5cdFx0YmFja3VwRGlyLFxuXHRcdGJhY2tlZFVwRmlsZXM6IDAsXG5cdFx0bW9kaWZpZWRGaWxlczogMCxcblx0XHRyZW1vdmVkVGFnczogMCxcblx0XHRyZW1vdmVkS2V5czogbmV3IFNldDxzdHJpbmc+KCksXG5cdFx0YXBwbGllZEhpdHM6IFtdLFxuXHRcdGZyZXNoQ29udGVudHM6IG5ldyBNYXA8c3RyaW5nLCBzdHJpbmc+KCksXG5cdFx0c3RhbGVTa2lwcGVkOiAwLFxuXHRcdGVycm9yczogW10sXG5cdH07XG5cblx0Y29uc3QgYnlQYXRoID0gbmV3IE1hcDxzdHJpbmcsIE1pZ3JhdGlvblRhZ0hpdFtdPigpO1xuXHRmb3IgKGNvbnN0IGhpdCBvZiBoaXRzKSB7XG5cdFx0aWYgKCFieVBhdGguaGFzKGhpdC5wYXRoKSkgYnlQYXRoLnNldChoaXQucGF0aCwgW10pO1xuXHRcdGJ5UGF0aC5nZXQoaGl0LnBhdGgpPy5wdXNoKGhpdCk7XG5cdH1cblxuXHRmb3IgKGNvbnN0IFtwYXRoLCBmaWxlSGl0c10gb2YgYnlQYXRoKSB7XG5cdFx0YXdhaXQgYXBwbHlUb0ZpbGUoYXBwLCBhZGFwdGVyLCBiYWNrdXBEaXIsIHBhdGgsIGZpbGVIaXRzLCByZXN1bHQpO1xuXHR9XG5cdHJldHVybiByZXN1bHQ7XG59XG5cbi8qKiBcdTU5MDRcdTc0MDZcdTUzNTVcdTRFMkFcdTY1ODdcdTRFRjZcdUZGMUFcdThCRkJcdTUzRDZcdTRFMDBcdTZCMjEgXHUyMTkyIFx1OTFDRFx1NjI2Qlx1NjgyMVx1OUE4QyBcdTIxOTIgXHU1OTA3XHU0RUZEIFx1MjE5MiBcdTUyMjBcdTk2NjRcdTY4MDdcdTdCN0VcdTMwMDJcdTk1MTlcdThCRUZcdTUzRUFcdTUxNjUgcmVzdWx0XHVGRjBDXHU0RTBEXHU2MjlCXHU1MUZBXHUzMDAyICovXG5hc3luYyBmdW5jdGlvbiBhcHBseVRvRmlsZShcblx0YXBwOiBBcHAsXG5cdGFkYXB0ZXI6IEFkYXB0ZXJXaXRoSU8sXG5cdGJhY2t1cERpcjogc3RyaW5nLFxuXHRwYXRoOiBzdHJpbmcsXG5cdGZpbGVIaXRzOiBNaWdyYXRpb25UYWdIaXRbXSxcblx0cmVzdWx0OiBNaWdyYXRpb25BcHBseVJlc3VsdCxcbik6IFByb21pc2U8dm9pZD4ge1xuXHRjb25zdCBmaWxlID0gYXBwLnZhdWx0LmdldEFic3RyYWN0RmlsZUJ5UGF0aChwYXRoKTtcblx0aWYgKCFmaWxlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XHVGRjBDXHU4REYzXHU4RkM3YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0Ly8gXHU1MzU1XHU2QjIxXHU4QkZCXHU1M0Q2XHVGRjFBXHU1OTA3XHU0RUZEXHU0RTBFXHU2NTM5XHU1MTk5XHU1MTcxXHU3NTI4XHU1NDBDXHU0RTAwXHU0RUZEXHU1MTg1XHU1QkI5XHU1RkVCXHU3MTY3XHUzMDAyXG5cdGxldCBjb250ZW50OiBzdHJpbmc7XG5cdHRyeSB7XG5cdFx0Y29udGVudCA9IGF3YWl0IGFwcC52YXVsdC5yZWFkKGZpbGUgYXMgVEZpbGUpO1xuXHR9IGNhdGNoIChlKSB7XG5cdFx0cmVzdWx0LmVycm9ycy5wdXNoKGAke3BhdGh9XHVGRjFBXHU4QkZCXHU1M0Q2XHU1OTMxXHU4RDI1XHVGRjA4JHsoZSBhcyBFcnJvcikubWVzc2FnZX1cdUZGMDlcdUZGMENcdThERjNcdThGQzdgKTtcblx0XHRyZXR1cm47XG5cdH1cblxuXHQvLyBkcnktcnVuIFx1NEU0Qlx1NTQwRVx1NjU4N1x1NEVGNlx1NTNFRlx1ODBGRFx1ODhBQlx1N0YxNlx1OEY5MVx1OEZDN1x1RkYxQVx1OTFDRFx1NjVCMFx1NjI2Qlx1NjNDRlx1RkYwQ1x1OTAxMFx1Njc2MVx1NkJENFx1NUJGOVx1MzAwMlxuXHQvLyBcdTY1QjBcdTlDOUNcdTU0N0RcdTRFMkRcdTdGM0EvXHU1M0Q4XHU3Njg0XHU2NzYxXHU3NkVFXHU4REYzXHU4RkM3XHVGRjA4XHU0RTBEXHU1MjIwXHU2ODA3XHU3QjdFXHU0RTVGXHU0RTBEXHU4RkRCXHU2RTA1XHU1MzU1XHVGRjA5XHVGRjFCXG5cdC8vIFx1NEUwMFx1ODFGNFx1Njc2MVx1NzZFRVx1NzY4NFx1ODg0Q1x1NTNGN1x1MzAwMVx1OTUyRVx1MzAwMW9jY3VycmVuY2UgXHU0RUU1XHU2NUIwXHU5QzlDXHU2MjZCXHU2M0NGXHU0RTNBXHU1MUM2XHUzMDAyXG5cdGNvbnN0IGZyZXNoSGl0cyA9IHNjYW5NaWdyYXRpb25UYWdzKGNvbnRlbnQsIHBhdGgpO1xuXHRjb25zdCB1c2FibGU6IE1pZ3JhdGlvblRhZ0hpdFtdID0gW107XG5cdGZvciAoY29uc3Qgc3RhbGUgb2YgZmlsZUhpdHMpIHtcblx0XHRjb25zdCBmcmVzaCA9IGZyZXNoSGl0cy5maW5kKChoKSA9PiBzYW1lSGl0KGgsIHN0YWxlKSk7XG5cdFx0aWYgKGZyZXNoKSB7XG5cdFx0XHR1c2FibGUucHVzaChmcmVzaCk7XG5cdFx0fSBlbHNlIHtcblx0XHRcdHJlc3VsdC5zdGFsZVNraXBwZWQrKztcblx0XHRcdHJlc3VsdC5lcnJvcnMucHVzaChcblx0XHRcdFx0YCR7cGF0aH06JHtzdGFsZS5saW5lICsgMX0gXHU2MjZCXHU2M0NGXHU1NDBFXHU1MTg1XHU1QkI5XHU1REYyXHU1M0Q4XHU1MzE2XHVGRjBDXHU4QkU1XHU2NzYxXHU4REYzXHU4RkM3XHVGRjA4XHU1M0VGXHU5MUNEXHU2NUIwXHU4RkQwXHU4ODRDXHU4RkMxXHU3OUZCXHVGRjA5YCxcblx0XHRcdCk7XG5cdFx0fVxuXHR9XG5cdGlmICh1c2FibGUubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdHJlc3VsdC5mcmVzaENvbnRlbnRzLnNldChwYXRoLCBjb250ZW50KTtcblxuXHR0cnkge1xuXHRcdC8vIFx1NTkwN1x1NEVGRFx1NEZERFx1NzU1OVx1NTM5Rlx1NzZFRVx1NUY1NVx1N0VEM1x1Njc4NFx1RkYxQlx1NUZFQlx1NzE2N1x1NUMzMVx1NjYyRlx1NTM3M1x1NUMwNlx1ODhBQlx1NjUzOVx1NTE5OVx1NzY4NFx1NTE4NVx1NUJCOVx1NjcyQ1x1OEVBQlx1MzAwMlxuXHRcdGNvbnN0IGJhY2t1cFBhdGggPSBgJHtiYWNrdXBEaXJ9LyR7cGF0aH1gO1xuXHRcdGNvbnN0IHBhcmVudCA9IGJhY2t1cFBhdGguc2xpY2UoMCwgYmFja3VwUGF0aC5sYXN0SW5kZXhPZihcIi9cIikpO1xuXHRcdGF3YWl0IGVuc3VyZURpcihhZGFwdGVyLCBwYXJlbnQpO1xuXHRcdGF3YWl0IGFkYXB0ZXIud3JpdGUoYmFja3VwUGF0aCwgY29udGVudCk7XG5cdFx0cmVzdWx0LmJhY2tlZFVwRmlsZXMrKztcblx0fSBjYXRjaCAoZSkge1xuXHRcdHJlc3VsdC5lcnJvcnMucHVzaChgJHtwYXRofVx1RkYxQVx1NTkwN1x1NEVGRFx1NTkzMVx1OEQyNVx1RkYwOCR7KGUgYXMgRXJyb3IpLm1lc3NhZ2V9XHVGRjA5XHVGRjBDXHU4QkU1XHU2NTg3XHU0RUY2XHU4REYzXHU4RkM3XHU0RTBEXHU2NTM5YCk7XG5cdFx0cmV0dXJuO1xuXHR9XG5cblx0dHJ5IHtcblx0XHRjb25zdCBsaW5lcyA9IGNvbnRlbnQuc3BsaXQoXCJcXG5cIik7XG5cdFx0Y29uc3QgcGVuZGluZzogTWlncmF0aW9uVGFnSGl0W10gPSBbXTtcblx0XHRmb3IgKGNvbnN0IGZyZXNoIG9mIHVzYWJsZSkge1xuXHRcdFx0aWYgKGxpbmVzW2ZyZXNoLmxpbmVdICE9PSBmcmVzaC5yYXdMaW5lKSB7XG5cdFx0XHRcdC8vIFx1NTM1NVx1NkIyMVx1OEJGQlx1NTNENlx1NzY4NFx1NTE4NVx1NUJCOVx1NEUwRFx1NUU5NFx1NTE4RFx1NTNEOFx1NTMxNlx1RkYxQlx1OTYzMlx1NUZBMVx1NjAyN1x1NEZERFx1NzU1OVx1NjgyMVx1OUE4Q1x1RkYwQ1x1NTkzMVx1OEQyNVx1NTNFQVx1NUY3MVx1NTRDRFx1OEJFNVx1ODg0Q1x1MzAwMlxuXHRcdFx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH06JHtmcmVzaC5saW5lICsgMX0gXHU4ODRDXHU1MTg1XHU1QkI5XHU1RjAyXHU1RTM4XHVGRjBDXHU4QkU1XHU2ODA3XHU3QjdFXHU2NzJBXHU1MjIwXHU5NjY0YCk7XG5cdFx0XHRcdGNvbnRpbnVlO1xuXHRcdFx0fVxuXHRcdFx0bGluZXNbZnJlc2gubGluZV0gPSBmcmVzaC5saW5lV2l0aG91dFRhZztcblx0XHRcdHBlbmRpbmcucHVzaChmcmVzaCk7XG5cdFx0fVxuXHRcdGlmIChwZW5kaW5nLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXHRcdGF3YWl0IGFwcC52YXVsdC5tb2RpZnkoZmlsZSBhcyBURmlsZSwgbGluZXMuam9pbihcIlxcblwiKSk7XG5cdFx0cmVzdWx0Lm1vZGlmaWVkRmlsZXMrKztcblx0XHQvLyBcdTUzRUFcdTY3MDkgbW9kaWZ5IFx1NjIxMFx1NTI5Rlx1NTQwRVx1NjI0RFx1OEJCMFx1OEQyNlx1MjAxNFx1MjAxNFx1NjUzOVx1NTE5OVx1NTkzMVx1OEQyNVx1NzY4NFx1Njc2MVx1NzZFRVx1N0VERFx1NEUwRFx1OEZEQlx1NTE2NVx1NkUwNVx1NTM1NVx1NTQwOFx1NUU3Nlx1MzAwMlxuXHRcdGZvciAoY29uc3QgZnJlc2ggb2YgcGVuZGluZykge1xuXHRcdFx0cmVzdWx0LnJlbW92ZWRUYWdzKys7XG5cdFx0XHRyZXN1bHQucmVtb3ZlZEtleXMuYWRkKGAke3BhdGh9OiR7ZnJlc2gubGluZX1gKTtcblx0XHRcdHJlc3VsdC5hcHBsaWVkSGl0cy5wdXNoKGZyZXNoKTtcblx0XHR9XG5cdH0gY2F0Y2ggKGUpIHtcblx0XHRyZXN1bHQuZXJyb3JzLnB1c2goYCR7cGF0aH1cdUZGMUFcdTY1MzlcdTUxOTlcdTU5MzFcdThEMjVcdUZGMDgkeyhlIGFzIEVycm9yKS5tZXNzYWdlfVx1RkYwOWApO1xuXHR9XG59XG4iLCAiLyoqXG4gKiBcdTU5MjdcdTdFQjJcdUZGMDhPdXRsaW5lXHVGRjA5XHU5NzYyXHU2NzdGXHU0RTBBXHU4MjcyXHVGRjFBXHU5NzVFXHU1Qjk4XHU2NUI5IERPTSBcdTk2QzZcdTYyMTBcdUZGMENcdTVDM0RcdTUyOUJcdTgwMENcdTRFM0FcdTMwMDJcbiAqIFx1N0VEM1x1Njc4NFx1NTA0N1x1OEJCRVx1RkYxQS5vdXRsaW5lL3RyZWUtaXRlbS1pbm5lciBcdTYyN0ZcdThGN0RcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkNcdTMwMDFcdTk4N0FcdTVFOEZcdTRFMEVcdTY1ODdcdTRFRjZcdTRFMDBcdTgxRjRcdTMwMDJcbiAqIFx1NEVGQlx1NEY1NVx1NEUwMFx1NzNBRlx1NUJGOVx1NEUwRFx1NEUwQVx1NUMzMVx1OERGM1x1OEZDN1x1OEJFNVx1OTc2Mlx1Njc3Rlx1MjAxNFx1MjAxNFx1NEUwRFx1NUY5N1x1NjJBNVx1OTUxOVx1NTIzN1x1NUM0Rlx1RkYwQ1x1NTI5Rlx1ODBGRFx1OTY0RFx1N0VBN1x1NEUzQVx1NEUwRFx1NEUwQVx1ODI3Mlx1MzAwMlxuICovXG5pbXBvcnQgdHlwZSB7IEFwcCB9IGZyb20gXCJvYnNpZGlhblwiO1xuaW1wb3J0IHR5cGUgeyBEZXB0aFN0b3JlIH0gZnJvbSBcIi4vZGF0YS1zdG9yZVwiO1xuaW1wb3J0IHsgbm9ybWFsaXplSGVhZGluZ0tleSB9IGZyb20gXCIuL2NvcmVcIjtcblxuZXhwb3J0IGNsYXNzIE91dGxpbmVDb2xvcmVyIHtcblx0cHJpdmF0ZSByZWFkb25seSBvYnNlcnZlcnMgPSBuZXcgTWFwPEhUTUxFbGVtZW50LCBNdXRhdGlvbk9ic2VydmVyPigpO1xuXHRwcml2YXRlIGFwcDogQXBwIHwgbnVsbCA9IG51bGw7XG5cdHByaXZhdGUgc3RvcmU6IERlcHRoU3RvcmUgfCBudWxsID0gbnVsbDtcblxuXHRhdHRhY2goYXBwOiBBcHAsIHN0b3JlOiBEZXB0aFN0b3JlKTogdm9pZCB7XG5cdFx0dGhpcy5hcHAgPSBhcHA7XG5cdFx0dGhpcy5zdG9yZSA9IHN0b3JlO1xuXHRcdHRoaXMuc2NhblBhbmVscygpO1xuXHR9XG5cblx0ZGV0YWNoKCk6IHZvaWQge1xuXHRcdGZvciAoY29uc3Qgb2JzZXJ2ZXIgb2YgdGhpcy5vYnNlcnZlcnMudmFsdWVzKCkpIG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHR0aGlzLm9ic2VydmVycy5jbGVhcigpO1xuXHRcdHRoaXMuYXBwID0gbnVsbDtcblx0XHR0aGlzLnN0b3JlID0gbnVsbDtcblx0fVxuXG5cdC8qKiBcdTkxQ0RcdTY1QjBcdTYyNkJcdTYzQ0ZcdTYyNDBcdTY3MDkgb3V0bGluZSBcdTk3NjJcdTY3N0ZcdUZGMDhcdTUyMDdcdTYzNjJcdTY1ODdcdTRFRjYvXHU1RTAzXHU1QzQwXHU1M0Q4XHU1MzE2L1x1NjU3MFx1NjM2RVx1NTNEOFx1NTMxNlx1NjVGNlx1OEMwM1x1NzUyOFx1RkYwOVx1MzAwMiAqL1xuXHRzY2FuUGFuZWxzKCk6IHZvaWQge1xuXHRcdGNvbnN0IGFwcCA9IHRoaXMuYXBwO1xuXHRcdGlmICghYXBwKSByZXR1cm47XG5cdFx0Zm9yIChjb25zdCBsZWFmIG9mIGFwcC53b3Jrc3BhY2UuZ2V0TGVhdmVzT2ZUeXBlKFwib3V0bGluZVwiKSkge1xuXHRcdFx0Y29uc3QgY29udGFpbmVyID0gbGVhZi52aWV3Py5jb250YWluZXJFbDtcblx0XHRcdGlmICghY29udGFpbmVyKSBjb250aW51ZTtcblx0XHRcdHRoaXMuZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyKTtcblx0XHRcdHRoaXMuY29sb3JQYW5lbChjb250YWluZXIpO1xuXHRcdH1cblx0XHR0aGlzLnN3ZWVwRGV0YWNoZWQoKTtcblx0fVxuXG5cdHByaXZhdGUgZW5zdXJlT2JzZXJ2ZXIoY29udGFpbmVyOiBIVE1MRWxlbWVudCk6IHZvaWQge1xuXHRcdGlmICh0aGlzLm9ic2VydmVycy5oYXMoY29udGFpbmVyKSkgcmV0dXJuO1xuXHRcdGxldCBzY2hlZHVsZWQgPSBmYWxzZTtcblx0XHRjb25zdCBvYnNlcnZlciA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKCgpID0+IHtcblx0XHRcdC8vIFx1NTQwOFx1NUU3Nlx1NEUwMFx1OEY2RSBET00gXHU2Mjk2XHU1MkE4XHU0RTNBXHU0RTAwXHU2QjIxXHU5MUNEXHU2MjZCXHUzMDAyXG5cdFx0XHRpZiAoc2NoZWR1bGVkKSByZXR1cm47XG5cdFx0XHRzY2hlZHVsZWQgPSB0cnVlO1xuXHRcdFx0c2V0VGltZW91dCgoKSA9PiB7XG5cdFx0XHRcdHNjaGVkdWxlZCA9IGZhbHNlO1xuXHRcdFx0XHRpZiAoY29udGFpbmVyLmlzQ29ubmVjdGVkICE9PSBmYWxzZSkgdGhpcy5jb2xvclBhbmVsKGNvbnRhaW5lcik7XG5cdFx0XHR9LCAxNTApO1xuXHRcdH0pO1xuXHRcdG9ic2VydmVyLm9ic2VydmUoY29udGFpbmVyLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KTtcblx0XHR0aGlzLm9ic2VydmVycy5zZXQoY29udGFpbmVyLCBvYnNlcnZlcik7XG5cdH1cblxuXHRwcml2YXRlIHN3ZWVwRGV0YWNoZWQoKTogdm9pZCB7XG5cdFx0Zm9yIChjb25zdCBbY29udGFpbmVyLCBvYnNlcnZlcl0gb2YgdGhpcy5vYnNlcnZlcnMpIHtcblx0XHRcdGlmIChjb250YWluZXIuaXNDb25uZWN0ZWQgPT09IGZhbHNlKSB7XG5cdFx0XHRcdG9ic2VydmVyLmRpc2Nvbm5lY3QoKTtcblx0XHRcdFx0dGhpcy5vYnNlcnZlcnMuZGVsZXRlKGNvbnRhaW5lcik7XG5cdFx0XHR9XG5cdFx0fVxuXHR9XG5cblx0LyoqIFx1N0VEOVx1NTM1NVx1NEUyQSBvdXRsaW5lIFx1OTc2Mlx1Njc3Rlx1NzY4NFx1Njc2MVx1NzZFRVx1NEUwQVx1ODI3Mlx1MzAwMlx1NjI0MFx1NjcwOSBET00gXHU2N0U1XHU4QkUyXHU5MEZEXHU1MDVBXHU0RTg2XHU3RUQzXHU2Nzg0XHU5NjMyXHU1RkExXHUzMDAyICovXG5cdHByaXZhdGUgY29sb3JQYW5lbChjb250YWluZXI6IEhUTUxFbGVtZW50KTogdm9pZCB7XG5cdFx0Y29uc3QgYXBwID0gdGhpcy5hcHA7XG5cdFx0Y29uc3Qgc3RvcmUgPSB0aGlzLnN0b3JlO1xuXHRcdGlmICghYXBwIHx8ICFzdG9yZSkgcmV0dXJuO1xuXHRcdGNvbnN0IHBhdGggPSBhcHAud29ya3NwYWNlLmdldEFjdGl2ZUZpbGUoKT8ucGF0aDtcblxuXHRcdGNvbnN0IGl0ZW1zID0gY29udGFpbmVyLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEVsZW1lbnQ+KFwiLnRyZWUtaXRlbS1pbm5lclwiKTtcblx0XHRpZiAoaXRlbXMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cdFx0Y29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblx0XHRmb3IgKGNvbnN0IGlubmVyIG9mIGl0ZW1zKSB7XG5cdFx0XHQvLyBcdTRFMEFcdTgyNzJcdTc2RUVcdTY4MDdcdTkwMDkgaW5uZXIgXHU3Njg0XHU2NzAwXHU4RkQxXHU1M0VGXHU3NzQwXHU4MjcyXHU3OTU2XHU1MTQ4XHVGRjA4dHJlZS1pdGVtLXNlbGYgXHU0RjE4XHU1MTQ4XHVGRjA5XHUzMDAyXG5cdFx0XHQvLyBcdTRFMERcdTkwMDkgLnRyZWUtaXRlbVx1MjAxNFx1MjAxNFx1NUI4M1x1NjYyRlx1NUQ0Q1x1NTk1N1x1NUJCOVx1NTY2OFx1RkYwQ1x1NjdEM1x1ODI3Mlx1NEYxQVx1NkNFMlx1NTNDQVx1NUI1MFx1OTg3OVx1RkYxQlxuXHRcdFx0Ly8gXHU0RTVGXHU0RTBEXHU3RUQ5IGlubmVyIFx1NzZGNFx1NjNBNVx1NTJBMFx1N0M3Qlx1MjAxNFx1MjAxNENTUyBcdTUzRUFcdTVCOUFcdTRFNDlcdTRFODZcdTc5NTZcdTUxNDhcdTRFMjRcdTY3NjFcdThERUZcdTVGODRcdTMwMDJcblx0XHRcdGNvbnN0IGhvc3QgPSBpbm5lci5jbG9zZXN0PEhUTUxFbGVtZW50PihcIi50cmVlLWl0ZW0tc2VsZlwiKTtcblx0XHRcdGlmICghaG9zdCkgY29udGludWU7XG5cdFx0XHQvLyBcdTY1RTBcdTY3NjFcdTRFRjZcdTUxNDhcdTZFMDVcdTk2NjRcdTY1RTdcdTdDN0JcdUZGMUFcdTZFMDVcdTUzNTVcdTUyMjBcdTk2NjQvXHU2MzVGXHU1NzRGL1x1NTIwN1x1NjM2Mlx1NjU4N1x1NEVGNlx1NTQwRVx1RkYwQ1x1NjVFOVx1OTAwMFx1NEYxQVx1NzU1OVx1NEUwQlx1NkI4Qlx1NzU1OVx1OTg5Q1x1ODI3Mlx1MzAwMlxuXHRcdFx0aG9zdC5jbGFzc0xpc3QucmVtb3ZlKFwicmQtaW50ZW5zaXZlXCIsIFwicmQtc2tpbVwiKTtcblx0XHRcdGlmICghcGF0aCB8fCAhc3RvcmUuZGF0YVtwYXRoXSkgY29udGludWU7XG5cdFx0XHRjb25zdCB0ZXh0ID0gaW5uZXIudGV4dENvbnRlbnQgPz8gXCJcIjtcblx0XHRcdGNvbnN0IG5vcm1hbGl6ZWQgPSBub3JtYWxpemVIZWFkaW5nS2V5KHRleHQpO1xuXHRcdFx0aWYgKG5vcm1hbGl6ZWQubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblx0XHRcdGNvbnN0IG9jY3VycmVuY2UgPSAoY291bnRzLmdldChub3JtYWxpemVkKSA/PyAwKSArIDE7XG5cdFx0XHRjb3VudHMuc2V0KG5vcm1hbGl6ZWQsIG9jY3VycmVuY2UpO1xuXHRcdFx0Y29uc3QgZGVwdGggPSBzdG9yZS5sb29rdXBEZXB0aChwYXRoLCBub3JtYWxpemVkLCBvY2N1cnJlbmNlKTtcblx0XHRcdGlmIChkZXB0aCA9PT0gXCJpbnRlbnNpdmVcIikgaG9zdC5jbGFzc0xpc3QuYWRkKFwicmQtaW50ZW5zaXZlXCIpO1xuXHRcdFx0ZWxzZSBpZiAoZGVwdGggPT09IFwic2tpbVwiKSBob3N0LmNsYXNzTGlzdC5hZGQoXCJyZC1za2ltXCIpO1xuXHRcdH1cblx0fVxufVxuIiwgIi8qKlxuICogXHU4QkJFXHU3RjZFXHVGRjFBXHU3Q0JFXHU4QkZCL1x1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NS9cdTZERjFcdTRFM0JcdTk4OThcdTUyMDZcdTUyMkJcdUZGMDlcdUZGMENcdTRFRTUgQ1NTIFx1NTNEOFx1OTFDRlx1NkNFOFx1NTE2NSBib2R5XHVGRjBDXG4gKiBcdTk2MDVcdThCRkJcdTZBMjFcdTVGMEZcdTMwMDFcdTdGMTZcdThGOTFcdTZBMjFcdTVGMEZcdTMwMDFcdTU5MjdcdTdFQjJcdTRFMDlcdTU5MDRcdTZFMzJcdTY3RDNcdTUxNzFcdTc1MjhcdTU0MENcdTRFMDBcdTdFQzRcdTUzRDhcdTkxQ0ZcdTMwMDJcbiAqL1xuaW1wb3J0IHR5cGUgeyBBcHAgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB7IFBsdWdpblNldHRpbmdUYWIsIFNldHRpbmcgfSBmcm9tIFwib2JzaWRpYW5cIjtcbmltcG9ydCB0eXBlIHsgRGVwdGhTdG9yZSB9IGZyb20gXCIuL2RhdGEtc3RvcmVcIjtcblxuLyoqIFx1OEJCRVx1N0Y2RVx1OTg3NVx1NEY5RFx1OEQ1Nlx1NzY4NFx1NjNEMlx1NEVGNlx1NTk1MVx1N0VBNlx1RkYxQW1haW4udHMgXHU3Njg0XHU2M0QyXHU0RUY2XHU3QzdCXHU1QjlFXHU3M0IwXHU1QjgzXHVGRjA4XHU5MDdGXHU1MTREXHU1RkFBXHU3M0FGXHU1QkZDXHU1MTY1XHVGRjA5XHUzMDAyICovXG5leHBvcnQgaW50ZXJmYWNlIFJlYWRpbmdEZXB0aEhvc3Qge1xuXHRzZXR0aW5nczogUmVhZGluZ0RlcHRoU2V0dGluZ3M7XG5cdHJlYWRvbmx5IHN0b3JlOiBEZXB0aFN0b3JlO1xuXHRzYXZlU2V0dGluZ3MoKTogUHJvbWlzZTx2b2lkPjtcblx0bm90aWZ5KG1lc3NhZ2U6IHN0cmluZyk6IHZvaWQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVhZGluZ0RlcHRoU2V0dGluZ3Mge1xuXHRpbnRlbnNpdmVMaWdodDogc3RyaW5nO1xuXHRpbnRlbnNpdmVEYXJrOiBzdHJpbmc7XG5cdHNraW1MaWdodDogc3RyaW5nO1xuXHRza2ltRGFyazogc3RyaW5nO1xufVxuXG5leHBvcnQgY29uc3QgREVGQVVMVF9TRVRUSU5HUzogUmVhZGluZ0RlcHRoU2V0dGluZ3MgPSB7XG5cdGludGVuc2l2ZUxpZ2h0OiBcIiNjOTJhMmFcIixcblx0aW50ZW5zaXZlRGFyazogXCIjZmY4Nzg3XCIsXG5cdHNraW1MaWdodDogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxuXHRza2ltRGFyazogXCJ2YXIoLS10ZXh0LWZhaW50KVwiLFxufTtcblxuLyoqXG4gKiBcdTRGRERcdTVCODhcdTc2ODRcdTk4OUNcdTgyNzJcdTUwM0NcdTY4MjFcdTlBOENcdUZGMUFoZXhcdTMwMDFyZ2IoKS9oc2woKVx1MzAwMXZhcigtLXgpXHUzMDAxXHU5ODlDXHU4MjcyXHU1MTczXHU5NTJFXHU1QjU3XHUzMDAyXG4gKiBcdTYyRDJcdTdFRERcdTVGMTVcdTUzRjcvXHU1MjA2XHU1M0Y3L1x1NUMxNlx1NjJFQ1x1NTNGNy9cdTgyQjFcdTYyRUNcdTUzRjcvXHU1M0NEXHU2NTlDXHU2NzYwXHU0RTBFXHU2Q0U4XHU5MUNBXHU3QjI2XHVGRjBDXHU5NjMyXHU2QjYyIENTUyBcdTZDRThcdTUxNjVcdTkwMDNcdTUxRkFcdTUzRDhcdTkxQ0ZcdTUwM0NcdTRFMEFcdTRFMEJcdTY1ODdcdTIwMTRcdTIwMTRcbiAqIGAvKmAgXHU0RjFBXHU2MjhBXHU2Q0U4XHU1MTY1XHU2ODM3XHU1RjBGXHU1NDBFXHU5NzYyXHU3Njg0XHU1OEYwXHU2NjBFXHU1NDFFXHU4RkRCXHU2Q0U4XHU5MUNBXHVGRjBDYG5vdC1hLWNvbG9yYCBcdThGRDlcdTdDN0JcdTU3ODNcdTU3M0VcdTUwM0NcdTRFNUZcdTRGMUFcdThGREJcdTY1ODdcdTRFRjZcdUZGMENcbiAqIFx1NEUyNFx1ODAwNVx1OTBGRFx1NjJFNlx1NEUwQlx1MzAwMlx1OTc1RVx1NUI1N1x1N0IyNlx1NEUzMlx1OEY5M1x1NTE2NVx1RkYwOFx1NjM1Rlx1NTc0Rlx1NzY4NCBkYXRhLmpzb25cdUZGMDlcdTc2RjRcdTYzQTVcdTYyRDJcdTdFRERcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGlzU2FmZUNvbG9yVmFsdWUodmFsdWU6IHVua25vd24pOiBib29sZWFuIHtcblx0aWYgKHR5cGVvZiB2YWx1ZSAhPT0gXCJzdHJpbmdcIikgcmV0dXJuIGZhbHNlO1xuXHRjb25zdCB2ID0gdmFsdWUudHJpbSgpO1xuXHRpZiAodi5sZW5ndGggPT09IDAgfHwgdi5sZW5ndGggPiA2NCkgcmV0dXJuIGZhbHNlO1xuXHRpZiAoL1tcIic7PD57fVxcXFxdLy50ZXN0KHYpKSByZXR1cm4gZmFsc2U7XG5cdGlmICgvXFwvXFwqfFxcKlxcLy8udGVzdCh2KSkgcmV0dXJuIGZhbHNlO1xuXHQvLyBcdTU0MDhcdTZDRDVcdTVGNjJcdTYwMDFcdTc2N0RcdTU0MERcdTUzNTVcdUZGMUEjaGV4XHUzMDAxcmdiKCkvaHNsKCkgXHU3QjQ5XHU1MUZEXHU2NTcwXHUzMDAxdmFyKClcdTMwMDFDU1MgXHU2ODA3XHU4QkM2XHU3QjI2XHUzMDAyXG5cdGlmICgvXiNbMC05YS1mQS1GXXszLDh9JC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXihyZ2J8cmdiYXxoc2x8aHNsYXxod2J8bGFifGxjaHxva2xhYnxva2xjaHxjb2xvcilcXChbXFxkXFxzLiwlKClhLXpBLVotXStcXCkkL2kudGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXnZhclxcKC0tW1xcdy1dKyhcXHMqLFxccypbXildKyk/XFwpJC8udGVzdCh2KSkgcmV0dXJuIHRydWU7XG5cdGlmICgvXlthLXpBLVpdKyQvLnRlc3QodikpIHJldHVybiB0cnVlO1xuXHRyZXR1cm4gZmFsc2U7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdC8qKiBcdThCQkVcdTdGNkVcdTUzRDhcdTUzMTZcdTU0MEVcdTkxQ0RcdTZFMzJcdTY3RDNcdTUzRDhcdTkxQ0ZcdUZGMDhcdTRFMERcdTkxQ0RcdTYzMDIgPHN0eWxlPiBcdTUxNDNcdTdEMjBcdUZGMDlcdTMwMDIgKi9cblx0cmVmcmVzaCgpOiB2b2lkO1xuXHQvKiogXHU1Mzc4XHU4RjdEXHU2NUY2XHU3OUZCXHU5NjY0IDxzdHlsZT4gXHU1MTQzXHU3RDIwXHUzMDAyICovXG5cdGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuLyoqXG4gKiBcdTZDRThcdTUxNjUgYm9keSBcdTRGNUNcdTc1MjhcdTU3REZcdTc2ODQgQ1NTIFx1NTNEOFx1OTFDRlx1NUU3Nlx1OEZENFx1NTZERVx1NjNBN1x1NTIzNlx1NTNFNVx1NjdDNFx1MzAwMlxuICogXHU4QkJFXHU3RjZFXHU5NzVFXHU2Q0Q1XHU1MDNDXHU2NUY2XHU4QkU1XHU5ODc5XHU1NkRFXHU5MDAwXHU5RUQ4XHU4QkE0XHU4MjcyXHVGRjBDXHU0RTBEXHU4QkE5XHU5NTE5XHU4QkVGXHU3Njg0IENTUyBcdThGREJcdTUxNjVcdTY1ODdcdTY4NjNcdTMwMDJcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGluc3RhbGxDb2xvclZhcmlhYmxlcyhcblx0Z2V0U2V0dGluZ3M6ICgpID0+IFJlYWRpbmdEZXB0aFNldHRpbmdzLFxuKTogQ29sb3JWYXJpYWJsZUhhbmRsZSB7XG5cdGNvbnN0IHN0eWxlRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KFwic3R5bGVcIik7XG5cdHN0eWxlRWwuaWQgPSBcInJlYWRpbmctZGVwdGgtY29sb3JzXCI7XG5cdGRvY3VtZW50LmhlYWQuYXBwZW5kQ2hpbGQoc3R5bGVFbCk7XG5cblx0Y29uc3QgcmVuZGVyID0gKCk6IHZvaWQgPT4ge1xuXHRcdGNvbnN0IHMgPSBnZXRTZXR0aW5ncygpO1xuXHRcdGNvbnN0IHBpY2sgPSAodmFsdWU6IHN0cmluZywgZmFsbGJhY2s6IHN0cmluZyk6IHN0cmluZyA9PlxuXHRcdFx0aXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgPyB2YWx1ZS50cmltKCkgOiBmYWxsYmFjaztcblx0XHRzdHlsZUVsLnRleHRDb250ZW50ID0gW1xuXHRcdFx0YGJvZHkudGhlbWUtbGlnaHQgeyAtLXJkLWludGVuc2l2ZTogJHtwaWNrKHMuaW50ZW5zaXZlTGlnaHQsIERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltTGlnaHQsIERFRkFVTFRfU0VUVElOR1Muc2tpbUxpZ2h0KX07IH1gLFxuXHRcdFx0YGJvZHkudGhlbWUtZGFyayB7IC0tcmQtaW50ZW5zaXZlOiAke3BpY2socy5pbnRlbnNpdmVEYXJrLCBERUZBVUxUX1NFVFRJTkdTLmludGVuc2l2ZURhcmspfTtgLFxuXHRcdFx0YCAgLS1yZC1za2ltOiAke3BpY2socy5za2ltRGFyaywgREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyayl9OyB9YCxcblx0XHRdLmpvaW4oXCJcXG5cIik7XG5cdH07XG5cdHJlbmRlcigpO1xuXG5cdHJldHVybiB7XG5cdFx0cmVmcmVzaDogcmVuZGVyLFxuXHRcdGRpc3Bvc2U6ICgpID0+IHtcblx0XHRcdHN0eWxlRWwucmVtb3ZlKCk7XG5cdFx0fSxcblx0fTtcbn1cblxuZXhwb3J0IGNsYXNzIFJlYWRpbmdEZXB0aFNldHRpbmdUYWIgZXh0ZW5kcyBQbHVnaW5TZXR0aW5nVGFiIHtcblx0cHJpdmF0ZSBpbnZhbGlkTGlzdEVsOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXHRwcml2YXRlIGRhdGFTdGF0dXNFbDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblx0cHJpdmF0ZSB1bnN1YnNjcmliZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cblx0Y29uc3RydWN0b3IoXG5cdFx0YXBwOiBBcHAsXG5cdFx0cHJpdmF0ZSByZWFkb25seSBwbHVnaW46IFJlYWRpbmdEZXB0aEhvc3QsXG5cdCkge1xuXHRcdC8vIFBsdWdpblNldHRpbmdUYWIgXHU5NzAwXHU4OTgxXHU3NzFGXHU1QjlFXHU3Njg0XHU2M0QyXHU0RUY2XHU1QjlFXHU0RjhCXHU1MDVBXHU2Q0U4XHU1MThDXHU5NTJFXHVGRjFCXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU4OTg2XHU3NkQ2XHU1QjgzXHU3Njg0XHU1MTY4XHU5MEU4XHU1QjU3XHU2QkI1XHUzMDAyXG5cdFx0Ly8gU0FGRVRZOiBSZWFkaW5nRGVwdGhQbHVnaW4gXHU3RUQzXHU2Nzg0XHU0RTBBXHU1NDBDXHU2NUY2XHU2RUUxXHU4REIzXHU0RTI0XHU4MDA1XHVGRjBDXHU2QjY0XHU1OTA0XHU0RUM1XHU1NzI4XHU3RjE2XHU4QkQxXHU2NzFGXHU2MjUzXHU5MDFBXHU3QzdCXHU1NzhCXHVGRjFCXG5cdFx0Ly8gXHU4RkQwXHU4ODRDXHU2NUY2XHU0RjIwXHU1MTY1XHU3Njg0XHU2QzM4XHU4RkRDXHU2NjJGXHU2M0QyXHU0RUY2XHU2NzJDXHU0RjUzXHVGRjBDXHU0RTBEXHU1M0VGXHU4MEZEXHU2NjJGXHU1M0VBXHU1QjlFXHU3M0IwXHU1QkJGXHU0RTNCXHU1OTUxXHU3RUE2XHU3Njg0XHU1MTc2XHU0RUQ2XHU1QkY5XHU4QzYxXHUzMDAyXG5cdFx0c3VwZXIoYXBwLCBwbHVnaW4gYXMgbmV2ZXIpO1xuXHR9XG5cblx0ZGlzcGxheSgpOiB2b2lkIHtcblx0XHRjb25zdCB7IGNvbnRhaW5lckVsIH0gPSB0aGlzO1xuXHRcdGNvbnRhaW5lckVsLmVtcHR5KCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IHRoaXMucGx1Z2luLnN0b3JlLm9uQ2hhbmdlKCgpID0+IHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKSk7XG5cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgyXCIsIHsgdGV4dDogXCJSZWFkaW5nIERlcHRoIFx1OTYwNVx1OEJGQlx1NkRGMVx1NUVBNlwiIH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1N0NCRVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkQ0NVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgI2M5MmEyYVx1MzAwMlx1NjUyRlx1NjMwMSBoZXhcdTMwMDFyZ2IoKVx1MzAwMXZhcigtLXgpIFx1N0I0OSBDU1MgXHU5ODlDXHU4MjcyXHU1MDNDXHUzMDAyXCIpXG5cdFx0XHQuYWRkVGV4dCgodGV4dCkgPT4ge1xuXHRcdFx0XHR0ZXh0LnNldFBsYWNlaG9sZGVyKERFRkFVTFRfU0VUVElOR1MuaW50ZW5zaXZlTGlnaHQpXG5cdFx0XHRcdFx0LnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZUxpZ2h0ID0gdmFsdWU7XG5cdFx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR9KTtcblx0XHRcdFx0dGhpcy5hZGRTd2F0Y2godGV4dC5pbnB1dEVsLCAoKSA9PiB0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVMaWdodCk7XG5cdFx0XHR9KTtcblxuXHRcdG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuXHRcdFx0LnNldE5hbWUoXCJcdTdDQkVcdThCRkJcdTk4OUNcdTgyNzJcdUZGMDhcdTZERjFcdTgyNzJcdTRFM0JcdTk4OThcdUZGMDlcIilcblx0XHRcdC5zZXREZXNjKFwiXHU5RUQ4XHU4QkE0ICNmZjg3ODdcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5zZXRWYWx1ZSh0aGlzLnBsdWdpbi5zZXR0aW5ncy5pbnRlbnNpdmVEYXJrKVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLmludGVuc2l2ZURhcmspO1xuXHRcdFx0fSk7XG5cblx0XHRuZXcgU2V0dGluZyhjb250YWluZXJFbClcblx0XHRcdC5zZXROYW1lKFwiXHU3NTY1XHU4QkZCXHU5ODlDXHU4MjcyXHVGRjA4XHU2RDQ1XHU4MjcyXHU0RTNCXHU5ODk4XHVGRjA5XCIpXG5cdFx0XHQuc2V0RGVzYyhcIlx1OUVEOFx1OEJBNCB2YXIoLS10ZXh0LWZhaW50KVx1RkYwQ1x1OERERlx1OTY4Rlx1NEUzQlx1OTg5OFx1NzY4NFx1NUYzMVx1NTMxNlx1NjU4N1x1NjcyQ1x1ODI3Mlx1MzAwMlwiKVxuXHRcdFx0LmFkZFRleHQoKHRleHQpID0+IHtcblx0XHRcdFx0dGV4dC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLnNraW1MaWdodClcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KVxuXHRcdFx0XHRcdC5vbkNoYW5nZShhc3luYyAodmFsdWUpID0+IHtcblx0XHRcdFx0XHRcdGlmICghaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkpIHJldHVybjtcblx0XHRcdFx0XHRcdHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1MaWdodCA9IHZhbHVlO1xuXHRcdFx0XHRcdFx0YXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG5cdFx0XHRcdFx0fSk7XG5cdFx0XHRcdHRoaXMuYWRkU3dhdGNoKHRleHQuaW5wdXRFbCwgKCkgPT4gdGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbUxpZ2h0KTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NzU2NVx1OEJGQlx1OTg5Q1x1ODI3Mlx1RkYwOFx1NkRGMVx1ODI3Mlx1NEUzQlx1OTg5OFx1RkYwOVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTlFRDhcdThCQTQgdmFyKC0tdGV4dC1mYWludClcdTMwMDJcIilcblx0XHRcdC5hZGRUZXh0KCh0ZXh0KSA9PiB7XG5cdFx0XHRcdHRleHQuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5za2ltRGFyaylcblx0XHRcdFx0XHQuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmspXG5cdFx0XHRcdFx0Lm9uQ2hhbmdlKGFzeW5jICh2YWx1ZSkgPT4ge1xuXHRcdFx0XHRcdFx0aWYgKCFpc1NhZmVDb2xvclZhbHVlKHZhbHVlKSkgcmV0dXJuO1xuXHRcdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3Muc2tpbURhcmsgPSB2YWx1ZTtcblx0XHRcdFx0XHRcdGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuXHRcdFx0XHRcdH0pO1xuXHRcdFx0XHR0aGlzLmFkZFN3YXRjaCh0ZXh0LmlucHV0RWwsICgpID0+IHRoaXMucGx1Z2luLnNldHRpbmdzLnNraW1EYXJrKTtcblx0XHRcdH0pO1xuXG5cdFx0bmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NjA2Mlx1NTkwRFx1OUVEOFx1OEJBNFx1OTg5Q1x1ODI3MlwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTU2REJcdTk4NzlcdTk4OUNcdTgyNzJcdTUxNjhcdTkwRThcdTkxQ0RcdTdGNkVcdTRFM0FcdTlFRDhcdThCQTRcdTUwM0NcdTMwMDJcIilcblx0XHRcdC5hZGRCdXR0b24oKGJ1dHRvbikgPT5cblx0XHRcdFx0YnV0dG9uLnNldEJ1dHRvblRleHQoXCJcdTkxQ0RcdTdGNkVcIikub25DbGljayhhc3luYyAoKSA9PiB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4uc2V0dGluZ3MgPSB7IC4uLkRFRkFVTFRfU0VUVElOR1MgfTtcblx0XHRcdFx0XHRhd2FpdCB0aGlzLnBsdWdpbi5zYXZlU2V0dGluZ3MoKTtcblx0XHRcdFx0XHR0aGlzLmRpc3BsYXkoKTtcblx0XHRcdFx0fSksXG5cdFx0XHQpO1xuXG5cdFx0Y29udGFpbmVyRWwuY3JlYXRlRWwoXCJoM1wiLCB7IHRleHQ6IFwiXHU2NTcwXHU2MzZFXHU2NTg3XHU0RUY2XCIgfSk7XG5cdFx0dGhpcy5kYXRhU3RhdHVzRWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBpbnZhbGlkRGVwdGggPSB0aGlzLnBsdWdpbi5zdG9yZS5pbnZhbGlkRGVwdGhLZXlzO1xuXHRcdGlmIChpbnZhbGlkRGVwdGgubGVuZ3RoID4gMCkge1xuXHRcdFx0Y29uc3Qgd2FybiA9IGNvbnRhaW5lckVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1zZXR0aW5ncy1lcnJvclwiIH0pO1xuXHRcdFx0d2Fybi5zZXRUZXh0KFxuXHRcdFx0XHRgXHU0RUU1XHU0RTBCXHU2NzYxXHU3NkVFXHU3Njg0XHU2REYxXHU1RUE2XHU1MDNDXHU0RTBEXHU2NjJGIGludGVuc2l2ZS9za2ltXHVGRjA4XHU2RTMyXHU2N0QzXHU0RTJEXHU4OEFCXHU1RkZEXHU3NTY1XHVGRjBDXHU0RkVFXHU1OTBEXHU2MkZDXHU1MTk5XHU1NDBFXHU4MUVBXHU1MkE4XHU3NTFGXHU2NTQ4XHVGRjA5XHVGRjFBXFxuYCArXG5cdFx0XHRcdFx0aW52YWxpZERlcHRoLnNsaWNlKDAsIDEwKS5qb2luKFwiXFxuXCIpICtcblx0XHRcdFx0XHQoaW52YWxpZERlcHRoLmxlbmd0aCA+IDEwID8gYFxcblx1MjAyNlx1MjAyNiBcdTUxNzEgJHtpbnZhbGlkRGVwdGgubGVuZ3RofSBcdTY3NjFgIDogXCJcIiksXG5cdFx0XHQpO1xuXHRcdH1cblx0XHRjb250YWluZXJFbC5jcmVhdGVFbChcImgzXCIsIHsgdGV4dDogXCJcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcIiB9KTtcblx0XHR0aGlzLmludmFsaWRMaXN0RWwgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRjb25zdCBjbGVhbnVwUm93ID0gbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG5cdFx0XHQuc2V0TmFtZShcIlx1NEUwMFx1OTUyRVx1NkUwNVx1NzQwNlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVwiKVxuXHRcdFx0LnNldERlc2MoXCJcdTRFQ0UgcmVhZGluZy1kZXB0aC5qc29uIFx1NEUyRFx1NTIyMFx1OTY2NFx1NEUwQVx1OTc2Mlx1NTIxN1x1NTFGQVx1NzY4NFx1NTE2OFx1OTBFOFx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1RkYwOFx1OEJGQi1cdTY1MzktXHU1MTk5XHU1NDA4XHU1RTc2XHVGRjBDXHU0RTBEXHU1RjcxXHU1NENEXHU1MTc2XHU0RUQ2XHU2NzYxXHU3NkVFXHVGRjA5XHUzMDAyXCIpO1xuXHRcdGNsZWFudXBSb3cuYWRkQnV0dG9uKChidXR0b24pID0+XG5cdFx0XHRidXR0b24uc2V0QnV0dG9uVGV4dChcIlx1NkUwNVx1NzQwNlwiKS5vbkNsaWNrKGFzeW5jICgpID0+IHtcblx0XHRcdFx0Y29uc3QgcmVzdWx0ID0gYXdhaXQgdGhpcy5wbHVnaW4uc3RvcmUuY2xlYW51cEludmFsaWRFbnRyaWVzKCk7XG5cdFx0XHRcdGlmICghcmVzdWx0Lm9rKSB7XG5cdFx0XHRcdFx0dGhpcy5wbHVnaW4ubm90aWZ5KHJlc3VsdC5lcnJvciA/PyBcIlx1NkUwNVx1NzQwNlx1NTkzMVx1OEQyNVwiKTtcblx0XHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0XHR0aGlzLnBsdWdpbi5ub3RpZnkocmVzdWx0LmNoYW5nZWQgPyBcIlx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NURGMlx1NkUwNVx1NzQwNlx1MzAwMlwiIDogXCJcdTZDQTFcdTY3MDlcdTk3MDBcdTg5ODFcdTZFMDVcdTc0MDZcdTc2ODRcdTY3NjFcdTc2RUVcdTMwMDJcIik7XG5cdFx0XHRcdH1cblx0XHRcdFx0dGhpcy5yZW5kZXJEYXRhU2VjdGlvbigpO1xuXHRcdFx0fSksXG5cdFx0KTtcblxuXHRcdGNvbnRhaW5lckVsLmNyZWF0ZUVsKFwiaDNcIiwgeyB0ZXh0OiBcIlx1OEJGNFx1NjYwRVwiIH0pO1xuXHRcdGNvbnN0IGhlbHAgPSBjb250YWluZXJFbC5jcmVhdGVEaXYoKTtcblx0XHRoZWxwLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHR0ZXh0OiBcIlx1NkUwNVx1NTM1NVx1NEZERFx1NUI1OFx1NTcyOCB2YXVsdCBcdTY4MzlcdTc2RUVcdTVGNTUgcmVhZGluZy1kZXB0aC5qc29uXHVGRjFBXHU3QjE0XHU4QkIwXHU4REVGXHU1Rjg0IFx1MjE5MiBcdTY4MDdcdTk4OThcdTY1ODdcdTY3MkMgXHUyMTkyIGludGVuc2l2ZVx1RkYwOFx1N0NCRVx1OEJGQlx1RkYwOS8gc2tpbVx1RkYwOFx1NzU2NVx1OEJGQlx1RkYwOVx1MzAwMlx1NjgwN1x1OTg5OFx1NjUzOVx1NTQwRFx1NTQwRVx1Njc2MVx1NzZFRVx1ODFFQVx1NTJBOFx1NTkzMVx1NjU0OFx1NUU3Nlx1NTFGQVx1NzNCMFx1NTcyOFx1NEUwQVx1NjVCOVx1NTIxN1x1ODg2OFx1RkYxQlx1N0IxNFx1OEJCMFx1NjU4N1x1NEVGNlx1NjUzOVx1NTQwRC9cdTc5RkJcdTUyQThcdTY1RjZcdThERUZcdTVGODRcdTk1MkVcdTRGMUFcdTgxRUFcdTUyQThcdThEREZcdTk2OEZcdTMwMDJcIixcblx0XHR9KTtcblxuXHRcdHRoaXMucmVuZGVyRGF0YVNlY3Rpb24oKTtcblx0fVxuXG5cdHByaXZhdGUgYWRkU3dhdGNoKGlucHV0OiBIVE1MSW5wdXRFbGVtZW50LCBnZXRDb2xvcjogKCkgPT4gc3RyaW5nKTogdm9pZCB7XG5cdFx0Y29uc3Qgc3dhdGNoID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudChcInNwYW5cIik7XG5cdFx0c3dhdGNoLmNsYXNzTmFtZSA9IFwicmQtY29sb3ItcHJldmlld1wiO1xuXHRcdGNvbnN0IHBhaW50ID0gKCk6IHZvaWQgPT4ge1xuXHRcdFx0Y29uc3QgdmFsdWUgPSBnZXRDb2xvcigpLnRyaW0oKTtcblx0XHRcdHN3YXRjaC5zdHlsZS5iYWNrZ3JvdW5kID0gaXNTYWZlQ29sb3JWYWx1ZSh2YWx1ZSkgJiYgdmFsdWUuc3RhcnRzV2l0aChcIiNcIikgPyB2YWx1ZSA6IFwidHJhbnNwYXJlbnRcIjtcblx0XHR9O1xuXHRcdHBhaW50KCk7XG5cdFx0aW5wdXQuYWRkRXZlbnRMaXN0ZW5lcihcImlucHV0XCIsIHBhaW50KTtcblx0XHRpbnB1dC5pbnNlcnRBZGphY2VudEVsZW1lbnQoXCJhZnRlcmVuZFwiLCBzd2F0Y2gpO1xuXHR9XG5cblx0LyoqIFx1NkUzMlx1NjdEM1x1NjU3MFx1NjM2RVx1NjU4N1x1NEVGNlx1NzJCNlx1NjAwMVx1NEUwRVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1NTIxN1x1ODg2OFx1RkYwOFx1OTY4RiBzdG9yZSBcdTUzRDhcdTUzMTZcdTgxRUFcdTUyQThcdTUyMzdcdTY1QjBcdUZGMDlcdTMwMDIgKi9cblx0cHJpdmF0ZSByZW5kZXJEYXRhU2VjdGlvbigpOiB2b2lkIHtcblx0XHRjb25zdCBzdG9yZSA9IHRoaXMucGx1Z2luLnN0b3JlO1xuXHRcdGlmICh0aGlzLmRhdGFTdGF0dXNFbCkge1xuXHRcdFx0dGhpcy5kYXRhU3RhdHVzRWwuZW1wdHkoKTtcblx0XHRcdGlmIChzdG9yZS5sb2FkRXJyb3IpIHtcblx0XHRcdFx0Y29uc3QgZXJyID0gdGhpcy5kYXRhU3RhdHVzRWwuY3JlYXRlRGl2KHsgY2xzOiBcInJkLXNldHRpbmdzLWVycm9yXCIgfSk7XG5cdFx0XHRcdGVyci5zZXRUZXh0KFxuXHRcdFx0XHRcdGByZWFkaW5nLWRlcHRoLmpzb24gXHU2NUUwXHU2Q0Q1XHU4OUUzXHU2NzkwXHVGRjFBJHtzdG9yZS5sb2FkRXJyb3J9XFxuYCArXG5cdFx0XHRcdFx0XHRcIlx1NjNEMlx1NEVGNlx1NEUwRFx1NEYxQVx1NTE5OVx1NTE2NVx1OEJFNVx1NjU4N1x1NEVGNlx1RkYwQ1x1NEVFNVx1NTE0RFx1ODk4Nlx1NzZENlx1NTM5Rlx1NTlDQlx1NTE4NVx1NUJCOVx1MzAwMlx1OEJGN1x1NjI0Qlx1NURFNVx1NEZFRVx1NTkwRFx1NTQwRVx1OTFDRFx1NjVCMFx1NjI1M1x1NUYwMFx1OEJCRVx1N0Y2RVx1OTg3NVx1MzAwMlwiLFxuXHRcdFx0XHQpO1xuXHRcdFx0fSBlbHNlIGlmICghc3RvcmUuZXhpc3RzT25EaXNrKSB7XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogXCJyZWFkaW5nLWRlcHRoLmpzb24gXHU1QzFBXHU0RTBEXHU1QjU4XHU1NzI4XHUyMDE0XHUyMDE0XHU5OTk2XHU2QjIxXHU0RjdGXHU3NTI4XHU1MjA3XHU2MzYyXHU1NDdEXHU0RUU0XHU2MjE2XHU4RkMxXHU3OUZCXHU1NDdEXHU0RUU0XHU2NUY2XHU0RjFBXHU4MUVBXHU1MkE4XHU1MjFCXHU1RUZBXHUzMDAyXCIsXG5cdFx0XHRcdH0pO1xuXHRcdFx0fSBlbHNlIHtcblx0XHRcdFx0bGV0IGZpbGVzID0gMDtcblx0XHRcdFx0bGV0IGVudHJpZXMgPSAwO1xuXHRcdFx0XHRmb3IgKGNvbnN0IHZhbHVlIG9mIE9iamVjdC52YWx1ZXMoc3RvcmUuZGF0YSkgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5bXSkge1xuXHRcdFx0XHRcdGZpbGVzKys7XG5cdFx0XHRcdFx0ZW50cmllcyArPSBPYmplY3Qua2V5cyh2YWx1ZSkubGVuZ3RoO1xuXHRcdFx0XHR9XG5cdFx0XHRcdHRoaXMuZGF0YVN0YXR1c0VsLmNyZWF0ZUVsKFwicFwiLCB7XG5cdFx0XHRcdFx0dGV4dDogYFx1NURGMlx1NTJBMFx1OEY3RFx1RkYxQSR7ZmlsZXN9IFx1NEUyQVx1NjU4N1x1NEVGNlx1MzAwMSR7ZW50cmllc30gXHU2NzYxXHU1MjEyXHU1MjA2XHUzMDAyYCxcblx0XHRcdFx0fSk7XG5cdFx0XHR9XG5cdFx0fVxuXHRcdGlmICh0aGlzLmludmFsaWRMaXN0RWwpIHtcblx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5lbXB0eSgpO1xuXHRcdFx0aWYgKHN0b3JlLmxvYWRFcnJvcikge1xuXHRcdFx0XHR0aGlzLmludmFsaWRMaXN0RWwuY3JlYXRlRWwoXCJwXCIsIHsgdGV4dDogXCJcdUZGMDhcdTY1NzBcdTYzNkVcdTY1ODdcdTRFRjZcdTYzNUZcdTU3NEZcdTY3MUZcdTk1RjRcdTRFMERcdTUyMjRcdTVCOUFcdTU5MzFcdTY1NDhcdTY3NjFcdTc2RUVcdUZGMDlcIiB9KTtcblx0XHRcdFx0cmV0dXJuO1xuXHRcdFx0fVxuXHRcdFx0Y29uc3QgaW52YWxpZCA9IHN0b3JlLmNvbGxlY3RJbnZhbGlkRW50cmllcygpO1xuXHRcdFx0aWYgKGludmFsaWQubGVuZ3RoID09PSAwKSB7XG5cdFx0XHRcdHRoaXMuaW52YWxpZExpc3RFbC5jcmVhdGVFbChcInBcIiwgeyB0ZXh0OiBcIlx1NkNBMVx1NjcwOVx1NTkzMVx1NjU0OFx1Njc2MVx1NzZFRVx1MzAwMlwiIH0pO1xuXHRcdFx0XHRyZXR1cm47XG5cdFx0XHR9XG5cdFx0XHRmb3IgKGNvbnN0IGVudHJ5IG9mIGludmFsaWQpIHtcblx0XHRcdFx0Y29uc3Qgcm93ID0gdGhpcy5pbnZhbGlkTGlzdEVsLmNyZWF0ZURpdih7IGNsczogXCJyZC1pbnZhbGlkLWVudHJ5XCIgfSk7XG5cdFx0XHRcdGNvbnN0IHJlYXNvbiA9IGVudHJ5LnJlYXNvbiA9PT0gXCJtaXNzaW5nLWZpbGVcIiA/IFwiXHU2NTg3XHU0RUY2XHU0RTBEXHU1QjU4XHU1NzI4XCIgOiBcIlx1NjgwN1x1OTg5OFx1NEUwRFx1NUI1OFx1NTcyOFwiO1xuXHRcdFx0XHRyb3cuc2V0VGV4dChgJHtlbnRyeS5wYXRofSA6OiAke2VudHJ5LmtleX1cdUZGMDgke2VudHJ5LmRlcHRofVx1RkYwQyR7cmVhc29ufVx1RkYwOWApO1xuXHRcdFx0fVxuXHRcdH1cblx0fVxuXG5cdGhpZGUoKTogdm9pZCB7XG5cdFx0dGhpcy51bnN1YnNjcmliZT8uKCk7XG5cdFx0dGhpcy51bnN1YnNjcmliZSA9IG51bGw7XG5cdH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBS0EsSUFBQUEsbUJBQTJEOzs7QUNDM0QsbUJBQXlEO0FBRXpELGtCQUFtRDs7O0FDUzVDLFNBQVMsb0JBQW9CLEdBQW1CO0FBQ3RELFNBQU8sRUFBRSxRQUFRLFFBQVEsR0FBRyxFQUFFLEtBQUs7QUFDcEM7QUFRTyxTQUFTLG9CQUFvQixHQUFtQjtBQUN0RCxNQUFJLE1BQU07QUFDVixXQUFTLE9BQU8sR0FBRyxPQUFPLEdBQUcsUUFBUTtBQUNwQyxVQUFNLE9BQU87QUFDYixVQUFNLElBRUosUUFBUSwyQkFBMkIsSUFBSSxFQUN2QyxRQUFRLDBCQUEwQixJQUFJLEVBRXRDLFFBQVEsMkJBQTJCLElBQUksRUFFdkMsUUFBUSxpQkFBaUIsSUFBSSxFQUU3QixRQUFRLHdCQUF3QixJQUFJLEVBQ3BDLFFBQVEsb0JBQW9CLElBQUksRUFDaEMsUUFBUSxnQkFBZ0IsSUFBSSxFQUM1QixRQUFRLGtCQUFrQixJQUFJLEVBQzlCLFFBQVEsZ0JBQWdCLElBQUksRUFDNUIsUUFBUSwrQkFBK0IsSUFBSSxFQUUzQyxRQUFRLGdCQUFnQixJQUFJLEVBQzVCLFFBQVEsZ0JBQWdCLElBQUk7QUFDOUIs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
