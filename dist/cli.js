#!/usr/bin/env node
import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b2) => (typeof require !== "undefined" ? require : a)[b2]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __commonJS = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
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
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/yaml/dist/nodes/identity.js
var require_identity = __commonJS({
  "node_modules/yaml/dist/nodes/identity.js"(exports) {
    "use strict";
    var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
    var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
    var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
    var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
    var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
    var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
    var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
    var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
    var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
    var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
    var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
    var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
    var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
    function isCollection(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case MAP:
          case SEQ:
            return true;
        }
      return false;
    }
    function isNode(node) {
      if (node && typeof node === "object")
        switch (node[NODE_TYPE]) {
          case ALIAS:
          case MAP:
          case SCALAR:
          case SEQ:
            return true;
        }
      return false;
    }
    var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
    exports.ALIAS = ALIAS;
    exports.DOC = DOC;
    exports.MAP = MAP;
    exports.NODE_TYPE = NODE_TYPE;
    exports.PAIR = PAIR;
    exports.SCALAR = SCALAR;
    exports.SEQ = SEQ;
    exports.hasAnchor = hasAnchor;
    exports.isAlias = isAlias;
    exports.isCollection = isCollection;
    exports.isDocument = isDocument;
    exports.isMap = isMap;
    exports.isNode = isNode;
    exports.isPair = isPair;
    exports.isScalar = isScalar;
    exports.isSeq = isSeq;
  }
});

// node_modules/yaml/dist/visit.js
var require_visit = __commonJS({
  "node_modules/yaml/dist/visit.js"(exports) {
    "use strict";
    var identity = require_identity();
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove node");
    function visit(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        visit_(null, node, visitor_, Object.freeze([]));
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    function visit_(key, node, visitor, path) {
      const ctrl = callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visit_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = visit_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = visit_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = visit_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    async function visitAsync(node, visitor) {
      const visitor_ = initVisitor(visitor);
      if (identity.isDocument(node)) {
        const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
        if (cd === REMOVE)
          node.contents = null;
      } else
        await visitAsync_(null, node, visitor_, Object.freeze([]));
    }
    visitAsync.BREAK = BREAK;
    visitAsync.SKIP = SKIP;
    visitAsync.REMOVE = REMOVE;
    async function visitAsync_(key, node, visitor, path) {
      const ctrl = await callVisitor(key, node, visitor, path);
      if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
        replaceNode(key, path, ctrl);
        return visitAsync_(key, ctrl, visitor, path);
      }
      if (typeof ctrl !== "symbol") {
        if (identity.isCollection(node)) {
          path = Object.freeze(path.concat(node));
          for (let i = 0; i < node.items.length; ++i) {
            const ci = await visitAsync_(i, node.items[i], visitor, path);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              node.items.splice(i, 1);
              i -= 1;
            }
          }
        } else if (identity.isPair(node)) {
          path = Object.freeze(path.concat(node));
          const ck = await visitAsync_("key", node.key, visitor, path);
          if (ck === BREAK)
            return BREAK;
          else if (ck === REMOVE)
            node.key = null;
          const cv = await visitAsync_("value", node.value, visitor, path);
          if (cv === BREAK)
            return BREAK;
          else if (cv === REMOVE)
            node.value = null;
        }
      }
      return ctrl;
    }
    function initVisitor(visitor) {
      if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
        return Object.assign({
          Alias: visitor.Node,
          Map: visitor.Node,
          Scalar: visitor.Node,
          Seq: visitor.Node
        }, visitor.Value && {
          Map: visitor.Value,
          Scalar: visitor.Value,
          Seq: visitor.Value
        }, visitor.Collection && {
          Map: visitor.Collection,
          Seq: visitor.Collection
        }, visitor);
      }
      return visitor;
    }
    function callVisitor(key, node, visitor, path) {
      if (typeof visitor === "function")
        return visitor(key, node, path);
      if (identity.isMap(node))
        return visitor.Map?.(key, node, path);
      if (identity.isSeq(node))
        return visitor.Seq?.(key, node, path);
      if (identity.isPair(node))
        return visitor.Pair?.(key, node, path);
      if (identity.isScalar(node))
        return visitor.Scalar?.(key, node, path);
      if (identity.isAlias(node))
        return visitor.Alias?.(key, node, path);
      return void 0;
    }
    function replaceNode(key, path, node) {
      const parent = path[path.length - 1];
      if (identity.isCollection(parent)) {
        parent.items[key] = node;
      } else if (identity.isPair(parent)) {
        if (key === "key")
          parent.key = node;
        else
          parent.value = node;
      } else if (identity.isDocument(parent)) {
        parent.contents = node;
      } else {
        const pt2 = identity.isAlias(parent) ? "alias" : "scalar";
        throw new Error(`Cannot replace node with ${pt2} parent`);
      }
    }
    exports.visit = visit;
    exports.visitAsync = visitAsync;
  }
});

// node_modules/yaml/dist/doc/directives.js
var require_directives = __commonJS({
  "node_modules/yaml/dist/doc/directives.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    var escapeChars = {
      "!": "%21",
      ",": "%2C",
      "[": "%5B",
      "]": "%5D",
      "{": "%7B",
      "}": "%7D"
    };
    var escapeTagName = (tn2) => tn2.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
    var Directives = class _Directives {
      constructor(yaml, tags) {
        this.docStart = null;
        this.docEnd = false;
        this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
        this.tags = Object.assign({}, _Directives.defaultTags, tags);
      }
      clone() {
        const copy = new _Directives(this.yaml, this.tags);
        copy.docStart = this.docStart;
        return copy;
      }
      /**
       * During parsing, get a Directives instance for the current document and
       * update the stream state according to the current version's spec.
       */
      atDocument() {
        const res = new _Directives(this.yaml, this.tags);
        switch (this.yaml.version) {
          case "1.1":
            this.atNextDocument = true;
            break;
          case "1.2":
            this.atNextDocument = false;
            this.yaml = {
              explicit: _Directives.defaultYaml.explicit,
              version: "1.2"
            };
            this.tags = Object.assign({}, _Directives.defaultTags);
            break;
        }
        return res;
      }
      /**
       * @param onError - May be called even if the action was successful
       * @returns `true` on success
       */
      add(line, onError) {
        if (this.atNextDocument) {
          this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
          this.tags = Object.assign({}, _Directives.defaultTags);
          this.atNextDocument = false;
        }
        const parts = line.trim().split(/[ \t]+/);
        const name = parts.shift();
        switch (name) {
          case "%TAG": {
            if (parts.length !== 2) {
              onError(0, "%TAG directive should contain exactly two parts");
              if (parts.length < 2)
                return false;
            }
            const [handle, prefix] = parts;
            this.tags[handle] = prefix;
            return true;
          }
          case "%YAML": {
            this.yaml.explicit = true;
            if (parts.length !== 1) {
              onError(0, "%YAML directive should contain exactly one part");
              return false;
            }
            const [version] = parts;
            if (version === "1.1" || version === "1.2") {
              this.yaml.version = version;
              return true;
            } else {
              const isValid = /^\d+\.\d+$/.test(version);
              onError(6, `Unsupported YAML version ${version}`, isValid);
              return false;
            }
          }
          default:
            onError(0, `Unknown directive ${name}`, true);
            return false;
        }
      }
      /**
       * Resolves a tag, matching handles to those defined in %TAG directives.
       *
       * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
       *   `'!local'` tag, or `null` if unresolvable.
       */
      tagName(source, onError) {
        if (source === "!")
          return "!";
        if (source[0] !== "!") {
          onError(`Not a valid tag: ${source}`);
          return null;
        }
        if (source[1] === "<") {
          const verbatim = source.slice(2, -1);
          if (verbatim === "!" || verbatim === "!!") {
            onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
            return null;
          }
          if (source[source.length - 1] !== ">")
            onError("Verbatim tags must end with a >");
          return verbatim;
        }
        const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
        if (!suffix)
          onError(`The ${source} tag has no suffix`);
        const prefix = this.tags[handle];
        if (prefix) {
          try {
            return prefix + decodeURIComponent(suffix);
          } catch (error) {
            onError(String(error));
            return null;
          }
        }
        if (handle === "!")
          return source;
        onError(`Could not resolve tag: ${source}`);
        return null;
      }
      /**
       * Given a fully resolved tag, returns its printable string form,
       * taking into account current tag prefixes and defaults.
       */
      tagString(tag) {
        for (const [handle, prefix] of Object.entries(this.tags)) {
          if (tag.startsWith(prefix))
            return handle + escapeTagName(tag.substring(prefix.length));
        }
        return tag[0] === "!" ? tag : `!<${tag}>`;
      }
      toString(doc) {
        const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
        const tagEntries = Object.entries(this.tags);
        let tagNames;
        if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
          const tags = {};
          visit.visit(doc.contents, (_key, node) => {
            if (identity.isNode(node) && node.tag)
              tags[node.tag] = true;
          });
          tagNames = Object.keys(tags);
        } else
          tagNames = [];
        for (const [handle, prefix] of tagEntries) {
          if (handle === "!!" && prefix === "tag:yaml.org,2002:")
            continue;
          if (!doc || tagNames.some((tn2) => tn2.startsWith(prefix)))
            lines.push(`%TAG ${handle} ${prefix}`);
        }
        return lines.join("\n");
      }
    };
    Directives.defaultYaml = { explicit: false, version: "1.2" };
    Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
    exports.Directives = Directives;
  }
});

// node_modules/yaml/dist/doc/anchors.js
var require_anchors = __commonJS({
  "node_modules/yaml/dist/doc/anchors.js"(exports) {
    "use strict";
    var identity = require_identity();
    var visit = require_visit();
    function anchorIsValid(anchor) {
      if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
        const sa = JSON.stringify(anchor);
        const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
        throw new Error(msg);
      }
      return true;
    }
    function anchorNames(root) {
      const anchors = /* @__PURE__ */ new Set();
      visit.visit(root, {
        Value(_key, node) {
          if (node.anchor)
            anchors.add(node.anchor);
        }
      });
      return anchors;
    }
    function findNewAnchor(prefix, exclude) {
      for (let i = 1; true; ++i) {
        const name = `${prefix}${i}`;
        if (!exclude.has(name))
          return name;
      }
    }
    function createNodeAnchors(doc, prefix) {
      const aliasObjects = [];
      const sourceObjects = /* @__PURE__ */ new Map();
      let prevAnchors = null;
      return {
        onAnchor: (source) => {
          aliasObjects.push(source);
          prevAnchors ?? (prevAnchors = anchorNames(doc));
          const anchor = findNewAnchor(prefix, prevAnchors);
          prevAnchors.add(anchor);
          return anchor;
        },
        /**
         * With circular references, the source node is only resolved after all
         * of its child nodes are. This is why anchors are set only after all of
         * the nodes have been created.
         */
        setAnchors: () => {
          for (const source of aliasObjects) {
            const ref = sourceObjects.get(source);
            if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
              ref.node.anchor = ref.anchor;
            } else {
              const error = new Error("Failed to resolve repeated object (this should not happen)");
              error.source = source;
              throw error;
            }
          }
        },
        sourceObjects
      };
    }
    exports.anchorIsValid = anchorIsValid;
    exports.anchorNames = anchorNames;
    exports.createNodeAnchors = createNodeAnchors;
    exports.findNewAnchor = findNewAnchor;
  }
});

// node_modules/yaml/dist/doc/applyReviver.js
var require_applyReviver = __commonJS({
  "node_modules/yaml/dist/doc/applyReviver.js"(exports) {
    "use strict";
    function applyReviver(reviver, obj, key, val) {
      if (val && typeof val === "object") {
        if (Array.isArray(val)) {
          for (let i = 0, len = val.length; i < len; ++i) {
            const v0 = val[i];
            const v1 = applyReviver(reviver, val, String(i), v0);
            if (v1 === void 0)
              delete val[i];
            else if (v1 !== v0)
              val[i] = v1;
          }
        } else if (val instanceof Map) {
          for (const k of Array.from(val.keys())) {
            const v0 = val.get(k);
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              val.delete(k);
            else if (v1 !== v0)
              val.set(k, v1);
          }
        } else if (val instanceof Set) {
          for (const v0 of Array.from(val)) {
            const v1 = applyReviver(reviver, val, v0, v0);
            if (v1 === void 0)
              val.delete(v0);
            else if (v1 !== v0) {
              val.delete(v0);
              val.add(v1);
            }
          }
        } else {
          for (const [k, v0] of Object.entries(val)) {
            const v1 = applyReviver(reviver, val, k, v0);
            if (v1 === void 0)
              delete val[k];
            else if (v1 !== v0)
              val[k] = v1;
          }
        }
      }
      return reviver.call(obj, key, val);
    }
    exports.applyReviver = applyReviver;
  }
});

// node_modules/yaml/dist/nodes/toJS.js
var require_toJS = __commonJS({
  "node_modules/yaml/dist/nodes/toJS.js"(exports) {
    "use strict";
    var identity = require_identity();
    function toJS(value, arg, ctx) {
      if (Array.isArray(value))
        return value.map((v2, i) => toJS(v2, String(i), ctx));
      if (value && typeof value.toJSON === "function") {
        if (!ctx || !identity.hasAnchor(value))
          return value.toJSON(arg, ctx);
        const data = { aliasCount: 0, count: 1, res: void 0 };
        ctx.anchors.set(value, data);
        ctx.onCreate = (res2) => {
          data.res = res2;
          delete ctx.onCreate;
        };
        const res = value.toJSON(arg, ctx);
        if (ctx.onCreate)
          ctx.onCreate(res);
        return res;
      }
      if (typeof value === "bigint" && !ctx?.keep)
        return Number(value);
      return value;
    }
    exports.toJS = toJS;
  }
});

// node_modules/yaml/dist/nodes/Node.js
var require_Node = __commonJS({
  "node_modules/yaml/dist/nodes/Node.js"(exports) {
    "use strict";
    var applyReviver = require_applyReviver();
    var identity = require_identity();
    var toJS = require_toJS();
    var NodeBase = class {
      constructor(type) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: type });
      }
      /** Create a copy of this node.  */
      clone() {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** A plain JavaScript representation of this node. */
      toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        if (!identity.isDocument(doc))
          throw new TypeError("A document argument is required");
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc,
          keep: true,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this, "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
    };
    exports.NodeBase = NodeBase;
  }
});

// node_modules/yaml/dist/nodes/Alias.js
var require_Alias = __commonJS({
  "node_modules/yaml/dist/nodes/Alias.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var visit = require_visit();
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var Alias = class extends Node.NodeBase {
      constructor(source) {
        super(identity.ALIAS);
        this.source = source;
        Object.defineProperty(this, "tag", {
          set() {
            throw new Error("Alias nodes cannot have tags");
          }
        });
      }
      /**
       * Resolve the value of this alias within `doc`, finding the last
       * instance of the `source` anchor before this node.
       */
      resolve(doc, ctx) {
        if (ctx?.maxAliasCount === 0)
          throw new ReferenceError("Alias resolution is disabled");
        let nodes;
        if (ctx?.aliasResolveCache) {
          nodes = ctx.aliasResolveCache;
        } else {
          nodes = [];
          visit.visit(doc, {
            Node: (_key, node) => {
              if (identity.isAlias(node) || identity.hasAnchor(node))
                nodes.push(node);
            }
          });
          if (ctx)
            ctx.aliasResolveCache = nodes;
        }
        let found = void 0;
        for (const node of nodes) {
          if (node === this)
            break;
          if (node.anchor === this.source)
            found = node;
        }
        if (found && ctx) {
          const { anchors: anchors2, doc: doc2, maxAliasCount } = ctx;
          let data = anchors2.get(found);
          if (!data) {
            toJS.toJS(found, null, ctx);
            data = anchors2.get(found);
          }
          if (data?.res === void 0) {
            const msg = "This should not happen: Alias anchor was not resolved?";
            throw new ReferenceError(msg);
          }
          if (maxAliasCount >= 0) {
            data.count += 1;
            if (data.aliasCount === 0)
              data.aliasCount = getAliasCount(doc2, found, anchors2);
            if (data.count * data.aliasCount > maxAliasCount) {
              const msg = "Excessive alias count indicates a resource exhaustion attack";
              throw new ReferenceError(msg);
            }
          }
        }
        return found;
      }
      toJSON(_arg, ctx) {
        if (!ctx)
          return { source: this.source };
        const source = this.resolve(ctx.doc, ctx);
        if (!source) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new ReferenceError(msg);
        }
        return ctx.anchors.get(source).res;
      }
      toString(ctx, _onComment, _onChompKeep) {
        const src = `*${this.source}`;
        if (ctx) {
          anchors.anchorIsValid(this.source);
          if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
            const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
            throw new Error(msg);
          }
          if (ctx.implicitKey)
            return `${src} `;
        }
        return src;
      }
    };
    function getAliasCount(doc, node, anchors2) {
      if (identity.isAlias(node)) {
        const source = node.resolve(doc);
        const anchor = anchors2 && source && anchors2.get(source);
        return anchor ? anchor.count * anchor.aliasCount : 0;
      } else if (identity.isCollection(node)) {
        let count = 0;
        for (const item of node.items) {
          const c = getAliasCount(doc, item, anchors2);
          if (c > count)
            count = c;
        }
        return count;
      } else if (identity.isPair(node)) {
        const kc = getAliasCount(doc, node.key, anchors2);
        const vc = getAliasCount(doc, node.value, anchors2);
        return Math.max(kc, vc);
      }
      return 1;
    }
    exports.Alias = Alias;
  }
});

// node_modules/yaml/dist/nodes/Scalar.js
var require_Scalar = __commonJS({
  "node_modules/yaml/dist/nodes/Scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Node = require_Node();
    var toJS = require_toJS();
    var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
    var Scalar = class extends Node.NodeBase {
      constructor(value) {
        super(identity.SCALAR);
        this.value = value;
      }
      toJSON(arg, ctx) {
        return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
      }
      toString() {
        return String(this.value);
      }
    };
    Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
    Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
    Scalar.PLAIN = "PLAIN";
    Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
    Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
    exports.Scalar = Scalar;
    exports.isScalarValue = isScalarValue;
  }
});

// node_modules/yaml/dist/doc/createNode.js
var require_createNode = __commonJS({
  "node_modules/yaml/dist/doc/createNode.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var defaultTagPrefix = "tag:yaml.org,2002:";
    function findTagObject(value, tagName, tags) {
      if (tagName) {
        const match = tags.filter((t) => t.tag === tagName);
        const tagObj = match.find((t) => !t.format) ?? match[0];
        if (!tagObj)
          throw new Error(`Tag ${tagName} not found`);
        return tagObj;
      }
      return tags.find((t) => t.identify?.(value) && !t.format);
    }
    function createNode(value, tagName, ctx) {
      if (identity.isDocument(value))
        value = value.contents;
      if (identity.isNode(value))
        return value;
      if (identity.isPair(value)) {
        const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
        map.items.push(value);
        return map;
      }
      if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
        value = value.valueOf();
      }
      const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema2, sourceObjects } = ctx;
      let ref = void 0;
      if (aliasDuplicateObjects && value && typeof value === "object") {
        ref = sourceObjects.get(value);
        if (ref) {
          ref.anchor ?? (ref.anchor = onAnchor(value));
          return new Alias.Alias(ref.anchor);
        } else {
          ref = { anchor: null, node: null };
          sourceObjects.set(value, ref);
        }
      }
      if (tagName?.startsWith("!!"))
        tagName = defaultTagPrefix + tagName.slice(2);
      let tagObj = findTagObject(value, tagName, schema2.tags);
      if (!tagObj) {
        if (value && typeof value.toJSON === "function") {
          value = value.toJSON();
        }
        if (!value || typeof value !== "object") {
          const node2 = new Scalar.Scalar(value);
          if (ref)
            ref.node = node2;
          return node2;
        }
        tagObj = value instanceof Map ? schema2[identity.MAP] : Symbol.iterator in Object(value) ? schema2[identity.SEQ] : schema2[identity.MAP];
      }
      if (onTagObj) {
        onTagObj(tagObj);
        delete ctx.onTagObj;
      }
      const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
      if (tagName)
        node.tag = tagName;
      else if (!tagObj.default)
        node.tag = tagObj.tag;
      if (ref)
        ref.node = node;
      return node;
    }
    exports.createNode = createNode;
  }
});

// node_modules/yaml/dist/nodes/Collection.js
var require_Collection = __commonJS({
  "node_modules/yaml/dist/nodes/Collection.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var identity = require_identity();
    var Node = require_Node();
    function collectionFromPath(schema2, path, value) {
      let v2 = value;
      for (let i = path.length - 1; i >= 0; --i) {
        const k = path[i];
        if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
          const a = [];
          a[k] = v2;
          v2 = a;
        } else {
          v2 = /* @__PURE__ */ new Map([[k, v2]]);
        }
      }
      return createNode.createNode(v2, void 0, {
        aliasDuplicateObjects: false,
        keepUndefined: false,
        onAnchor: () => {
          throw new Error("This should not happen, please report a bug.");
        },
        schema: schema2,
        sourceObjects: /* @__PURE__ */ new Map()
      });
    }
    var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
    var Collection = class extends Node.NodeBase {
      constructor(type, schema2) {
        super(type);
        Object.defineProperty(this, "schema", {
          value: schema2,
          configurable: true,
          enumerable: false,
          writable: true
        });
      }
      /**
       * Create a copy of this collection.
       *
       * @param schema - If defined, overwrites the original's schema
       */
      clone(schema2) {
        const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
        if (schema2)
          copy.schema = schema2;
        copy.items = copy.items.map((it2) => identity.isNode(it2) || identity.isPair(it2) ? it2.clone(schema2) : it2);
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /**
       * Adds a value to the collection. For `!!map` and `!!omap` the value must
       * be a Pair instance or a `{ key, value }` object, which may not have a key
       * that already exists in the map.
       */
      addIn(path, value) {
        if (isEmptyPath(path))
          this.add(value);
        else {
          const [key, ...rest] = path;
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.addIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
      /**
       * Removes a value from the collection.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.delete(key);
        const node = this.get(key, true);
        if (identity.isCollection(node))
          return node.deleteIn(rest);
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (rest.length === 0)
          return !keepScalar && identity.isScalar(node) ? node.value : node;
        else
          return identity.isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
      }
      hasAllNullValues(allowScalar) {
        return this.items.every((node) => {
          if (!identity.isPair(node))
            return false;
          const n = node.value;
          return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
        });
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       */
      hasIn(path) {
        const [key, ...rest] = path;
        if (rest.length === 0)
          return this.has(key);
        const node = this.get(key, true);
        return identity.isCollection(node) ? node.hasIn(rest) : false;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        const [key, ...rest] = path;
        if (rest.length === 0) {
          this.set(key, value);
        } else {
          const node = this.get(key, true);
          if (identity.isCollection(node))
            node.setIn(rest, value);
          else if (node === void 0 && this.schema)
            this.set(key, collectionFromPath(this.schema, rest, value));
          else
            throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
        }
      }
    };
    exports.Collection = Collection;
    exports.collectionFromPath = collectionFromPath;
    exports.isEmptyPath = isEmptyPath;
  }
});

// node_modules/yaml/dist/stringify/stringifyComment.js
var require_stringifyComment = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyComment.js"(exports) {
    "use strict";
    var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
    function indentComment(comment, indent) {
      if (/^\n+$/.test(comment))
        return comment.substring(1);
      return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
    }
    var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
    exports.indentComment = indentComment;
    exports.lineComment = lineComment;
    exports.stringifyComment = stringifyComment;
  }
});

// node_modules/yaml/dist/stringify/foldFlowLines.js
var require_foldFlowLines = __commonJS({
  "node_modules/yaml/dist/stringify/foldFlowLines.js"(exports) {
    "use strict";
    var FOLD_FLOW = "flow";
    var FOLD_BLOCK = "block";
    var FOLD_QUOTED = "quoted";
    function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
      if (!lineWidth || lineWidth < 0)
        return text;
      if (lineWidth < minContentWidth)
        minContentWidth = 0;
      const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
      if (text.length <= endStep)
        return text;
      const folds = [];
      const escapedFolds = {};
      let end = lineWidth - indent.length;
      if (typeof indentAtStart === "number") {
        if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
          folds.push(0);
        else
          end = lineWidth - indentAtStart;
      }
      let split = void 0;
      let prev = void 0;
      let overflow = false;
      let i = -1;
      let escStart = -1;
      let escEnd = -1;
      if (mode === FOLD_BLOCK) {
        i = consumeMoreIndentedLines(text, i, indent.length);
        if (i !== -1)
          end = i + endStep;
      }
      for (let ch; ch = text[i += 1]; ) {
        if (mode === FOLD_QUOTED && ch === "\\") {
          escStart = i;
          switch (text[i + 1]) {
            case "x":
              i += 3;
              break;
            case "u":
              i += 5;
              break;
            case "U":
              i += 9;
              break;
            default:
              i += 1;
          }
          escEnd = i;
        }
        if (ch === "\n") {
          if (mode === FOLD_BLOCK)
            i = consumeMoreIndentedLines(text, i, indent.length);
          end = i + indent.length + endStep;
          split = void 0;
        } else {
          if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
            const next = text[i + 1];
            if (next && next !== " " && next !== "\n" && next !== "	")
              split = i;
          }
          if (i >= end) {
            if (split) {
              folds.push(split);
              end = split + endStep;
              split = void 0;
            } else if (mode === FOLD_QUOTED) {
              while (prev === " " || prev === "	") {
                prev = ch;
                ch = text[i += 1];
                overflow = true;
              }
              const j2 = i > escEnd + 1 ? i - 2 : escStart - 1;
              if (escapedFolds[j2])
                return text;
              folds.push(j2);
              escapedFolds[j2] = true;
              end = j2 + endStep;
              split = void 0;
            } else {
              overflow = true;
            }
          }
        }
        prev = ch;
      }
      if (overflow && onOverflow)
        onOverflow();
      if (folds.length === 0)
        return text;
      if (onFold)
        onFold();
      let res = text.slice(0, folds[0]);
      for (let i2 = 0; i2 < folds.length; ++i2) {
        const fold = folds[i2];
        const end2 = folds[i2 + 1] || text.length;
        if (fold === 0)
          res = `
${indent}${text.slice(0, end2)}`;
        else {
          if (mode === FOLD_QUOTED && escapedFolds[fold])
            res += `${text[fold]}\\`;
          res += `
${indent}${text.slice(fold + 1, end2)}`;
        }
      }
      return res;
    }
    function consumeMoreIndentedLines(text, i, indent) {
      let end = i;
      let start = i + 1;
      let ch = text[start];
      while (ch === " " || ch === "	") {
        if (i < start + indent) {
          ch = text[++i];
        } else {
          do {
            ch = text[++i];
          } while (ch && ch !== "\n");
          end = i;
          start = i + 1;
          ch = text[start];
        }
      }
      return end;
    }
    exports.FOLD_BLOCK = FOLD_BLOCK;
    exports.FOLD_FLOW = FOLD_FLOW;
    exports.FOLD_QUOTED = FOLD_QUOTED;
    exports.foldFlowLines = foldFlowLines;
  }
});

// node_modules/yaml/dist/stringify/stringifyString.js
var require_stringifyString = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyString.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var foldFlowLines = require_foldFlowLines();
    var getFoldOptions = (ctx, isBlock) => ({
      indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
      lineWidth: ctx.options.lineWidth,
      minContentWidth: ctx.options.minContentWidth
    });
    var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
    function lineLengthOverLimit(str, lineWidth, indentLength) {
      if (!lineWidth || lineWidth < 0)
        return false;
      const limit = lineWidth - indentLength;
      const strLen = str.length;
      if (strLen <= limit)
        return false;
      for (let i = 0, start = 0; i < strLen; ++i) {
        if (str[i] === "\n") {
          if (i - start > limit)
            return true;
          start = i + 1;
          if (strLen - start <= limit)
            return false;
        }
      }
      return true;
    }
    function doubleQuotedString(value, ctx) {
      const json3 = JSON.stringify(value);
      if (ctx.options.doubleQuotedAsJSON)
        return json3;
      const { implicitKey } = ctx;
      const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      let str = "";
      let start = 0;
      for (let i = 0, ch = json3[i]; ch; ch = json3[++i]) {
        if (ch === " " && json3[i + 1] === "\\" && json3[i + 2] === "n") {
          str += json3.slice(start, i) + "\\ ";
          i += 1;
          start = i;
          ch = "\\";
        }
        if (ch === "\\")
          switch (json3[i + 1]) {
            case "u":
              {
                str += json3.slice(start, i);
                const code = json3.substr(i + 2, 4);
                switch (code) {
                  case "0000":
                    str += "\\0";
                    break;
                  case "0007":
                    str += "\\a";
                    break;
                  case "000b":
                    str += "\\v";
                    break;
                  case "001b":
                    str += "\\e";
                    break;
                  case "0085":
                    str += "\\N";
                    break;
                  case "00a0":
                    str += "\\_";
                    break;
                  case "2028":
                    str += "\\L";
                    break;
                  case "2029":
                    str += "\\P";
                    break;
                  default:
                    if (code.substr(0, 2) === "00")
                      str += "\\x" + code.substr(2);
                    else
                      str += json3.substr(i, 6);
                }
                i += 5;
                start = i + 1;
              }
              break;
            case "n":
              if (implicitKey || json3[i + 2] === '"' || json3.length < minMultiLineLength) {
                i += 1;
              } else {
                str += json3.slice(start, i) + "\n\n";
                while (json3[i + 2] === "\\" && json3[i + 3] === "n" && json3[i + 4] !== '"') {
                  str += "\n";
                  i += 2;
                }
                str += indent;
                if (json3[i + 2] === " ")
                  str += "\\";
                i += 1;
                start = i + 1;
              }
              break;
            default:
              i += 1;
          }
      }
      str = start ? str + json3.slice(start) : json3;
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
    }
    function singleQuotedString(value, ctx) {
      if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
        return doubleQuotedString(value, ctx);
      const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
      const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
      return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function quotedString(value, ctx) {
      const { singleQuote } = ctx.options;
      let qs;
      if (singleQuote === false)
        qs = doubleQuotedString;
      else {
        const hasDouble = value.includes('"');
        const hasSingle = value.includes("'");
        if (hasDouble && !hasSingle)
          qs = singleQuotedString;
        else if (hasSingle && !hasDouble)
          qs = doubleQuotedString;
        else
          qs = singleQuote ? singleQuotedString : doubleQuotedString;
      }
      return qs(value, ctx);
    }
    var blockEndNewlines;
    try {
      blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
    } catch {
      blockEndNewlines = /\n+(?!\n|$)/g;
    }
    function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
      const { blockQuote, commentString, lineWidth } = ctx.options;
      if (!blockQuote || /\n[\t ]+$/.test(value)) {
        return quotedString(value, ctx);
      }
      const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
      const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
      if (!value)
        return literal ? "|\n" : ">\n";
      let chomp;
      let endStart;
      for (endStart = value.length; endStart > 0; --endStart) {
        const ch = value[endStart - 1];
        if (ch !== "\n" && ch !== "	" && ch !== " ")
          break;
      }
      let end = value.substring(endStart);
      const endNlPos = end.indexOf("\n");
      if (endNlPos === -1) {
        chomp = "-";
      } else if (value === end || endNlPos !== end.length - 1) {
        chomp = "+";
        if (onChompKeep)
          onChompKeep();
      } else {
        chomp = "";
      }
      if (end) {
        value = value.slice(0, -end.length);
        if (end[end.length - 1] === "\n")
          end = end.slice(0, -1);
        end = end.replace(blockEndNewlines, `$&${indent}`);
      }
      let startWithSpace = false;
      let startEnd;
      let startNlPos = -1;
      for (startEnd = 0; startEnd < value.length; ++startEnd) {
        const ch = value[startEnd];
        if (ch === " ")
          startWithSpace = true;
        else if (ch === "\n")
          startNlPos = startEnd;
        else
          break;
      }
      let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
      if (start) {
        value = value.substring(start.length);
        start = start.replace(/\n+/g, `$&${indent}`);
      }
      const indentSize = indent ? "2" : "1";
      let header = (startWithSpace ? indentSize : "") + chomp;
      if (comment) {
        header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
        if (onComment)
          onComment();
      }
      if (!literal) {
        const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
        let literalFallback = false;
        const foldOptions = getFoldOptions(ctx, true);
        if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
          foldOptions.onOverflow = () => {
            literalFallback = true;
          };
        }
        const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
        if (!literalFallback)
          return `>${header}
${indent}${body}`;
      }
      value = value.replace(/\n+/g, `$&${indent}`);
      return `|${header}
${indent}${start}${value}${end}`;
    }
    function plainString(item, ctx, onComment, onChompKeep) {
      const { type, value } = item;
      const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
      if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
        return quotedString(value, ctx);
      }
      if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
        return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
      }
      if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes("\n")) {
        return blockString(item, ctx, onComment, onChompKeep);
      }
      if (containsDocumentMarker(value)) {
        if (indent === "") {
          ctx.forceBlockIndent = true;
          return blockString(item, ctx, onComment, onChompKeep);
        } else if (implicitKey && indent === indentStep) {
          return quotedString(value, ctx);
        }
      }
      const str = value.replace(/\n+/g, `$&
${indent}`);
      if (actualString) {
        const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
        const { compat, tags } = ctx.doc.schema;
        if (tags.some(test) || compat?.some(test))
          return quotedString(value, ctx);
      }
      return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
    }
    function stringifyString(item, ctx, onComment, onChompKeep) {
      const { implicitKey, inFlow } = ctx;
      const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
      let { type } = item;
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
          type = Scalar.Scalar.QUOTE_DOUBLE;
      }
      const _stringify = (_type) => {
        switch (_type) {
          case Scalar.Scalar.BLOCK_FOLDED:
          case Scalar.Scalar.BLOCK_LITERAL:
            return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
          case Scalar.Scalar.QUOTE_DOUBLE:
            return doubleQuotedString(ss.value, ctx);
          case Scalar.Scalar.QUOTE_SINGLE:
            return singleQuotedString(ss.value, ctx);
          case Scalar.Scalar.PLAIN:
            return plainString(ss, ctx, onComment, onChompKeep);
          default:
            return null;
        }
      };
      let res = _stringify(type);
      if (res === null) {
        const { defaultKeyType, defaultStringType } = ctx.options;
        const t = implicitKey && defaultKeyType || defaultStringType;
        res = _stringify(t);
        if (res === null)
          throw new Error(`Unsupported default string type ${t}`);
      }
      return res;
    }
    exports.stringifyString = stringifyString;
  }
});

// node_modules/yaml/dist/stringify/stringify.js
var require_stringify = __commonJS({
  "node_modules/yaml/dist/stringify/stringify.js"(exports) {
    "use strict";
    var anchors = require_anchors();
    var identity = require_identity();
    var stringifyComment = require_stringifyComment();
    var stringifyString = require_stringifyString();
    function createStringifyContext(doc, options) {
      const opt2 = Object.assign({
        blockQuote: true,
        commentString: stringifyComment.stringifyComment,
        defaultKeyType: null,
        defaultStringType: "PLAIN",
        directives: null,
        doubleQuotedAsJSON: false,
        doubleQuotedMinMultiLineLength: 40,
        falseStr: "false",
        flowCollectionPadding: true,
        indentSeq: true,
        lineWidth: 80,
        minContentWidth: 20,
        nullStr: "null",
        simpleKeys: false,
        singleQuote: null,
        trailingComma: false,
        trueStr: "true",
        verifyAliasOrder: true
      }, doc.schema.toStringOptions, options);
      let inFlow;
      switch (opt2.collectionStyle) {
        case "block":
          inFlow = false;
          break;
        case "flow":
          inFlow = true;
          break;
        default:
          inFlow = null;
      }
      return {
        anchors: /* @__PURE__ */ new Set(),
        doc,
        flowCollectionPadding: opt2.flowCollectionPadding ? " " : "",
        indent: "",
        indentStep: typeof opt2.indent === "number" ? " ".repeat(opt2.indent) : "  ",
        inFlow,
        options: opt2
      };
    }
    function getTagObject(tags, item) {
      if (item.tag) {
        const match = tags.filter((t) => t.tag === item.tag);
        if (match.length > 0)
          return match.find((t) => t.format === item.format) ?? match[0];
      }
      let tagObj = void 0;
      let obj;
      if (identity.isScalar(item)) {
        obj = item.value;
        let match = tags.filter((t) => t.identify?.(obj));
        if (match.length > 1) {
          const testMatch = match.filter((t) => t.test);
          if (testMatch.length > 0)
            match = testMatch;
        }
        tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
      } else {
        obj = item;
        tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
      }
      if (!tagObj) {
        const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
        throw new Error(`Tag not resolved for ${name} value`);
      }
      return tagObj;
    }
    function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
      if (!doc.directives)
        return "";
      const props = [];
      const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
      if (anchor && anchors.anchorIsValid(anchor)) {
        anchors$1.add(anchor);
        props.push(`&${anchor}`);
      }
      const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
      if (tag)
        props.push(doc.directives.tagString(tag));
      return props.join(" ");
    }
    function stringify2(item, ctx, onComment, onChompKeep) {
      if (identity.isPair(item))
        return item.toString(ctx, onComment, onChompKeep);
      if (identity.isAlias(item)) {
        if (ctx.doc.directives)
          return item.toString(ctx);
        if (ctx.resolvedAliases?.has(item)) {
          throw new TypeError(`Cannot stringify circular structure without alias nodes`);
        } else {
          if (ctx.resolvedAliases)
            ctx.resolvedAliases.add(item);
          else
            ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
          item = item.resolve(ctx.doc);
        }
      }
      let tagObj = void 0;
      const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
      tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
      const props = stringifyProps(node, tagObj, ctx);
      if (props.length > 0)
        ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
      const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
      if (!props)
        return str;
      return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
    }
    exports.createStringifyContext = createStringifyContext;
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/stringify/stringifyPair.js
var require_stringifyPair = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyPair.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
      const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
      let keyComment = identity.isNode(key) && key.comment || null;
      if (simpleKeys) {
        if (keyComment) {
          throw new Error("With simple keys, key nodes cannot have comments");
        }
        if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
          const msg = "With simple keys, collection cannot be used as a key value";
          throw new Error(msg);
        }
      }
      let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
      ctx = Object.assign({}, ctx, {
        allNullValues: false,
        implicitKey: !explicitKey && (simpleKeys || !allNullValues),
        indent: indent + indentStep
      });
      let keyCommentDone = false;
      let chompKeep = false;
      let str = stringify2.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
      if (!explicitKey && !ctx.inFlow && str.length > 1024) {
        if (simpleKeys)
          throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
        explicitKey = true;
      }
      if (ctx.inFlow) {
        if (allNullValues || value == null) {
          if (keyCommentDone && onComment)
            onComment();
          return str === "" ? "?" : explicitKey ? `? ${str}` : str;
        }
      } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
        str = `? ${str}`;
        if (keyComment && !keyCommentDone) {
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        } else if (chompKeep && onChompKeep)
          onChompKeep();
        return str;
      }
      if (keyCommentDone)
        keyComment = null;
      if (explicitKey) {
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
        str = `? ${str}
${indent}:`;
      } else {
        str = `${str}:`;
        if (keyComment)
          str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      }
      let vsb, vcb, valueComment;
      if (identity.isNode(value)) {
        vsb = !!value.spaceBefore;
        vcb = value.commentBefore;
        valueComment = value.comment;
      } else {
        vsb = false;
        vcb = null;
        valueComment = null;
        if (value && typeof value === "object")
          value = doc.createNode(value);
      }
      ctx.implicitKey = false;
      if (!explicitKey && !keyComment && identity.isScalar(value))
        ctx.indentAtStart = str.length + 1;
      chompKeep = false;
      if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
        ctx.indent = ctx.indent.substring(2);
      }
      let valueCommentDone = false;
      const valueStr = stringify2.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
      let ws = " ";
      if (keyComment || vsb || vcb) {
        ws = vsb ? "\n" : "";
        if (vcb) {
          const cs = commentString(vcb);
          ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
        }
        if (valueStr === "" && !ctx.inFlow) {
          if (ws === "\n" && valueComment)
            ws = "\n\n";
        } else {
          ws += `
${ctx.indent}`;
        }
      } else if (!explicitKey && identity.isCollection(value)) {
        const vs0 = valueStr[0];
        const nl0 = valueStr.indexOf("\n");
        const hasNewline = nl0 !== -1;
        const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
        if (hasNewline || !flow) {
          let hasPropsLine = false;
          if (hasNewline && (vs0 === "&" || vs0 === "!")) {
            let sp0 = valueStr.indexOf(" ");
            if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
              sp0 = valueStr.indexOf(" ", sp0 + 1);
            }
            if (sp0 === -1 || nl0 < sp0)
              hasPropsLine = true;
          }
          if (!hasPropsLine)
            ws = `
${ctx.indent}`;
        }
      } else if (valueStr === "" || valueStr[0] === "\n") {
        ws = "";
      }
      str += ws + valueStr;
      if (ctx.inFlow) {
        if (valueCommentDone && onComment)
          onComment();
      } else if (valueComment && !valueCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
      } else if (chompKeep && onChompKeep) {
        onChompKeep();
      }
      return str;
    }
    exports.stringifyPair = stringifyPair;
  }
});

// node_modules/yaml/dist/log.js
var require_log = __commonJS({
  "node_modules/yaml/dist/log.js"(exports) {
    "use strict";
    var node_process = __require("process");
    function debug(logLevel, ...messages) {
      if (logLevel === "debug")
        console.log(...messages);
    }
    function warn(logLevel, warning) {
      if (logLevel === "debug" || logLevel === "warn") {
        if (typeof node_process.emitWarning === "function")
          node_process.emitWarning(warning);
        else
          console.warn(warning);
      }
    }
    exports.debug = debug;
    exports.warn = warn;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/merge.js
var require_merge = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/merge.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var MERGE_KEY = "<<";
    var merge = {
      identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
      default: "key",
      tag: "tag:yaml.org,2002:merge",
      test: /^<<$/,
      resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
        addToJSMap: addMergeToJSMap
      }),
      stringify: () => MERGE_KEY
    };
    var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
    function addMergeToJSMap(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (identity.isSeq(source))
        for (const it2 of source.items)
          mergeValue(ctx, map, it2);
      else if (Array.isArray(source))
        for (const it2 of source)
          mergeValue(ctx, map, it2);
      else
        mergeValue(ctx, map, source);
    }
    function mergeValue(ctx, map, value) {
      const source = resolveAliasValue(ctx, value);
      if (!identity.isMap(source))
        throw new Error("Merge sources must be maps or map aliases");
      const srcMap = source.toJSON(null, ctx, Map);
      for (const [key, value2] of srcMap) {
        if (map instanceof Map) {
          if (!map.has(key))
            map.set(key, value2);
        } else if (map instanceof Set) {
          map.add(key);
        } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
          Object.defineProperty(map, key, {
            value: value2,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      }
      return map;
    }
    function resolveAliasValue(ctx, value) {
      return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
    }
    exports.addMergeToJSMap = addMergeToJSMap;
    exports.isMergeKey = isMergeKey;
    exports.merge = merge;
  }
});

// node_modules/yaml/dist/nodes/addPairToJSMap.js
var require_addPairToJSMap = __commonJS({
  "node_modules/yaml/dist/nodes/addPairToJSMap.js"(exports) {
    "use strict";
    var log = require_log();
    var merge = require_merge();
    var stringify2 = require_stringify();
    var identity = require_identity();
    var toJS = require_toJS();
    function addPairToJSMap(ctx, map, { key, value }) {
      if (identity.isNode(key) && key.addToJSMap)
        key.addToJSMap(ctx, map, value);
      else if (merge.isMergeKey(ctx, key))
        merge.addMergeToJSMap(ctx, map, value);
      else {
        const jsKey = toJS.toJS(key, "", ctx);
        if (map instanceof Map) {
          map.set(jsKey, toJS.toJS(value, jsKey, ctx));
        } else if (map instanceof Set) {
          map.add(jsKey);
        } else {
          const stringKey = stringifyKey(key, jsKey, ctx);
          const jsValue = toJS.toJS(value, stringKey, ctx);
          if (stringKey in map)
            Object.defineProperty(map, stringKey, {
              value: jsValue,
              writable: true,
              enumerable: true,
              configurable: true
            });
          else
            map[stringKey] = jsValue;
        }
      }
      return map;
    }
    function stringifyKey(key, jsKey, ctx) {
      if (jsKey === null)
        return "";
      if (typeof jsKey !== "object")
        return String(jsKey);
      if (identity.isNode(key) && ctx?.doc) {
        const strCtx = stringify2.createStringifyContext(ctx.doc, {});
        strCtx.anchors = /* @__PURE__ */ new Set();
        for (const node of ctx.anchors.keys())
          strCtx.anchors.add(node.anchor);
        strCtx.inFlow = true;
        strCtx.inStringifyKey = true;
        const strKey = key.toString(strCtx);
        if (!ctx.mapKeyWarned) {
          let jsonStr = JSON.stringify(strKey);
          if (jsonStr.length > 40)
            jsonStr = jsonStr.substring(0, 36) + '..."';
          log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
          ctx.mapKeyWarned = true;
        }
        return strKey;
      }
      return JSON.stringify(jsKey);
    }
    exports.addPairToJSMap = addPairToJSMap;
  }
});

// node_modules/yaml/dist/nodes/Pair.js
var require_Pair = __commonJS({
  "node_modules/yaml/dist/nodes/Pair.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyPair = require_stringifyPair();
    var addPairToJSMap = require_addPairToJSMap();
    var identity = require_identity();
    function createPair(key, value, ctx) {
      const k = createNode.createNode(key, void 0, ctx);
      const v2 = createNode.createNode(value, void 0, ctx);
      return new Pair(k, v2);
    }
    var Pair = class _Pair {
      constructor(key, value = null) {
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
        this.key = key;
        this.value = value;
      }
      clone(schema2) {
        let { key, value } = this;
        if (identity.isNode(key))
          key = key.clone(schema2);
        if (identity.isNode(value))
          value = value.clone(schema2);
        return new _Pair(key, value);
      }
      toJSON(_, ctx) {
        const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        return addPairToJSMap.addPairToJSMap(ctx, pair, this);
      }
      toString(ctx, onComment, onChompKeep) {
        return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
      }
    };
    exports.Pair = Pair;
    exports.createPair = createPair;
  }
});

// node_modules/yaml/dist/stringify/stringifyCollection.js
var require_stringifyCollection = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyCollection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyCollection(collection, ctx, options) {
      const flow = ctx.inFlow ?? collection.flow;
      const stringify3 = flow ? stringifyFlowCollection : stringifyBlockCollection;
      return stringify3(collection, ctx, options);
    }
    function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
      const { indent, options: { commentString } } = ctx;
      const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
      let chompKeep = false;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment2 = null;
        if (identity.isNode(item)) {
          if (!chompKeep && item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
          if (item.comment)
            comment2 = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (!chompKeep && ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
          }
        }
        chompKeep = false;
        let str2 = stringify2.stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
        if (comment2)
          str2 += stringifyComment.lineComment(str2, itemIndent, commentString(comment2));
        if (chompKeep && comment2)
          chompKeep = false;
        lines.push(blockItemPrefix + str2);
      }
      let str;
      if (lines.length === 0) {
        str = flowChars.start + flowChars.end;
      } else {
        str = lines[0];
        for (let i = 1; i < lines.length; ++i) {
          const line = lines[i];
          str += line ? `
${indent}${line}` : "\n";
        }
      }
      if (comment) {
        str += "\n" + stringifyComment.indentComment(commentString(comment), indent);
        if (onComment)
          onComment();
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
      const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
      itemIndent += indentStep;
      const itemCtx = Object.assign({}, ctx, {
        indent: itemIndent,
        inFlow: true,
        type: null
      });
      let reqNewline = false;
      let linesAtValue = 0;
      const lines = [];
      for (let i = 0; i < items.length; ++i) {
        const item = items[i];
        let comment = null;
        if (identity.isNode(item)) {
          if (item.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, item.commentBefore, false);
          if (item.comment)
            comment = item.comment;
        } else if (identity.isPair(item)) {
          const ik = identity.isNode(item.key) ? item.key : null;
          if (ik) {
            if (ik.spaceBefore)
              lines.push("");
            addCommentBefore(ctx, lines, ik.commentBefore, false);
            if (ik.comment)
              reqNewline = true;
          }
          const iv = identity.isNode(item.value) ? item.value : null;
          if (iv) {
            if (iv.comment)
              comment = iv.comment;
            if (iv.commentBefore)
              reqNewline = true;
          } else if (item.value == null && ik?.comment) {
            comment = ik.comment;
          }
        }
        if (comment)
          reqNewline = true;
        let str = stringify2.stringify(item, itemCtx, () => comment = null);
        reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
        if (i < items.length - 1) {
          str += ",";
        } else if (ctx.options.trailingComma) {
          if (ctx.options.lineWidth > 0) {
            reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
          }
          if (reqNewline) {
            str += ",";
          }
        }
        if (comment)
          str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
        lines.push(str);
        linesAtValue = lines.length;
      }
      const { start, end } = flowChars;
      if (lines.length === 0) {
        return start + end;
      } else {
        if (!reqNewline) {
          const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
          reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
        }
        if (reqNewline) {
          let str = start;
          for (const line of lines)
            str += line ? `
${indentStep}${indent}${line}` : "\n";
          return `${str}
${indent}${end}`;
        } else {
          return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
        }
      }
    }
    function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
      if (comment && chompKeep)
        comment = comment.replace(/^\n+/, "");
      if (comment) {
        const ic = stringifyComment.indentComment(commentString(comment), indent);
        lines.push(ic.trimStart());
      }
    }
    exports.stringifyCollection = stringifyCollection;
  }
});

// node_modules/yaml/dist/nodes/YAMLMap.js
var require_YAMLMap = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLMap.js"(exports) {
    "use strict";
    var stringifyCollection = require_stringifyCollection();
    var addPairToJSMap = require_addPairToJSMap();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    function findPair(items, key) {
      const k = identity.isScalar(key) ? key.value : key;
      for (const it2 of items) {
        if (identity.isPair(it2)) {
          if (it2.key === key || it2.key === k)
            return it2;
          if (identity.isScalar(it2.key) && it2.key.value === k)
            return it2;
        }
      }
      return void 0;
    }
    var YAMLMap = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:map";
      }
      constructor(schema2) {
        super(identity.MAP, schema2);
        this.items = [];
      }
      /**
       * A generic collection parsing method that can be extended
       * to other node classes that inherit from YAMLMap
       */
      static from(schema2, obj, ctx) {
        const { keepUndefined, replacer } = ctx;
        const map = new this(schema2);
        const add = (key, value) => {
          if (typeof replacer === "function")
            value = replacer.call(obj, key, value);
          else if (Array.isArray(replacer) && !replacer.includes(key))
            return;
          if (value !== void 0 || keepUndefined)
            map.items.push(Pair.createPair(key, value, ctx));
        };
        if (obj instanceof Map) {
          for (const [key, value] of obj)
            add(key, value);
        } else if (obj && typeof obj === "object") {
          for (const key of Object.keys(obj))
            add(key, obj[key]);
        }
        if (typeof schema2.sortMapEntries === "function") {
          map.items.sort(schema2.sortMapEntries);
        }
        return map;
      }
      /**
       * Adds a value to the collection.
       *
       * @param overwrite - If not set `true`, using a key that is already in the
       *   collection will throw. Otherwise, overwrites the previous value.
       */
      add(pair, overwrite) {
        let _pair;
        if (identity.isPair(pair))
          _pair = pair;
        else if (!pair || typeof pair !== "object" || !("key" in pair)) {
          _pair = new Pair.Pair(pair, pair?.value);
        } else
          _pair = new Pair.Pair(pair.key, pair.value);
        const prev = findPair(this.items, _pair.key);
        const sortEntries = this.schema?.sortMapEntries;
        if (prev) {
          if (!overwrite)
            throw new Error(`Key ${_pair.key} already set`);
          if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
            prev.value.value = _pair.value;
          else
            prev.value = _pair.value;
        } else if (sortEntries) {
          const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
          if (i === -1)
            this.items.push(_pair);
          else
            this.items.splice(i, 0, _pair);
        } else {
          this.items.push(_pair);
        }
      }
      delete(key) {
        const it2 = findPair(this.items, key);
        if (!it2)
          return false;
        const del = this.items.splice(this.items.indexOf(it2), 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const it2 = findPair(this.items, key);
        const node = it2?.value;
        return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? void 0;
      }
      has(key) {
        return !!findPair(this.items, key);
      }
      set(key, value) {
        this.add(new Pair.Pair(key, value), true);
      }
      /**
       * @param ctx - Conversion context, originally set in Document#toJS()
       * @param {Class} Type - If set, forces the returned collection type
       * @returns Instance of Type, Map, or Object
       */
      toJSON(_, ctx, Type) {
        const map = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const item of this.items)
          addPairToJSMap.addPairToJSMap(ctx, map, item);
        return map;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        for (const item of this.items) {
          if (!identity.isPair(item))
            throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
        }
        if (!ctx.allNullValues && this.hasAllNullValues(false))
          ctx = Object.assign({}, ctx, { allNullValues: true });
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "",
          flowChars: { start: "{", end: "}" },
          itemIndent: ctx.indent || "",
          onChompKeep,
          onComment
        });
      }
    };
    exports.YAMLMap = YAMLMap;
    exports.findPair = findPair;
  }
});

// node_modules/yaml/dist/schema/common/map.js
var require_map = __commonJS({
  "node_modules/yaml/dist/schema/common/map.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLMap = require_YAMLMap();
    var map = {
      collection: "map",
      default: true,
      nodeClass: YAMLMap.YAMLMap,
      tag: "tag:yaml.org,2002:map",
      resolve(map2, onError) {
        if (!identity.isMap(map2))
          onError("Expected a mapping for this tag");
        return map2;
      },
      createNode: (schema2, obj, ctx) => YAMLMap.YAMLMap.from(schema2, obj, ctx)
    };
    exports.map = map;
  }
});

// node_modules/yaml/dist/nodes/YAMLSeq.js
var require_YAMLSeq = __commonJS({
  "node_modules/yaml/dist/nodes/YAMLSeq.js"(exports) {
    "use strict";
    var createNode = require_createNode();
    var stringifyCollection = require_stringifyCollection();
    var Collection = require_Collection();
    var identity = require_identity();
    var Scalar = require_Scalar();
    var toJS = require_toJS();
    var YAMLSeq = class extends Collection.Collection {
      static get tagName() {
        return "tag:yaml.org,2002:seq";
      }
      constructor(schema2) {
        super(identity.SEQ, schema2);
        this.items = [];
      }
      add(value) {
        this.items.push(value);
      }
      /**
       * Removes a value from the collection.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       *
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return false;
        const del = this.items.splice(idx, 1);
        return del.length > 0;
      }
      get(key, keepScalar) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          return void 0;
        const it2 = this.items[idx];
        return !keepScalar && identity.isScalar(it2) ? it2.value : it2;
      }
      /**
       * Checks if the collection includes a value with the key `key`.
       *
       * `key` must contain a representation of an integer for this to succeed.
       * It may be wrapped in a `Scalar`.
       */
      has(key) {
        const idx = asItemIndex(key);
        return typeof idx === "number" && idx < this.items.length;
      }
      /**
       * Sets a value in this collection. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       *
       * If `key` does not contain a representation of an integer, this will throw.
       * It may be wrapped in a `Scalar`.
       */
      set(key, value) {
        const idx = asItemIndex(key);
        if (typeof idx !== "number")
          throw new Error(`Expected a valid index, not ${key}.`);
        const prev = this.items[idx];
        if (identity.isScalar(prev) && Scalar.isScalarValue(value))
          prev.value = value;
        else
          this.items[idx] = value;
      }
      toJSON(_, ctx) {
        const seq = [];
        if (ctx?.onCreate)
          ctx.onCreate(seq);
        let i = 0;
        for (const item of this.items)
          seq.push(toJS.toJS(item, String(i++), ctx));
        return seq;
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        return stringifyCollection.stringifyCollection(this, ctx, {
          blockItemPrefix: "- ",
          flowChars: { start: "[", end: "]" },
          itemIndent: (ctx.indent || "") + "  ",
          onChompKeep,
          onComment
        });
      }
      static from(schema2, obj, ctx) {
        const { replacer } = ctx;
        const seq = new this(schema2);
        if (obj && Symbol.iterator in Object(obj)) {
          let i = 0;
          for (let it2 of obj) {
            if (typeof replacer === "function") {
              const key = obj instanceof Set ? it2 : String(i++);
              it2 = replacer.call(obj, key, it2);
            }
            seq.items.push(createNode.createNode(it2, void 0, ctx));
          }
        }
        return seq;
      }
    };
    function asItemIndex(key) {
      let idx = identity.isScalar(key) ? key.value : key;
      if (idx && typeof idx === "string")
        idx = Number(idx);
      return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
    }
    exports.YAMLSeq = YAMLSeq;
  }
});

// node_modules/yaml/dist/schema/common/seq.js
var require_seq = __commonJS({
  "node_modules/yaml/dist/schema/common/seq.js"(exports) {
    "use strict";
    var identity = require_identity();
    var YAMLSeq = require_YAMLSeq();
    var seq = {
      collection: "seq",
      default: true,
      nodeClass: YAMLSeq.YAMLSeq,
      tag: "tag:yaml.org,2002:seq",
      resolve(seq2, onError) {
        if (!identity.isSeq(seq2))
          onError("Expected a sequence for this tag");
        return seq2;
      },
      createNode: (schema2, obj, ctx) => YAMLSeq.YAMLSeq.from(schema2, obj, ctx)
    };
    exports.seq = seq;
  }
});

// node_modules/yaml/dist/schema/common/string.js
var require_string = __commonJS({
  "node_modules/yaml/dist/schema/common/string.js"(exports) {
    "use strict";
    var stringifyString = require_stringifyString();
    var string = {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify(item, ctx, onComment, onChompKeep) {
        ctx = Object.assign({ actualString: true }, ctx);
        return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
      }
    };
    exports.string = string;
  }
});

// node_modules/yaml/dist/schema/common/null.js
var require_null = __commonJS({
  "node_modules/yaml/dist/schema/common/null.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var nullTag = {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^(?:~|[Nn]ull|NULL)?$/,
      resolve: () => new Scalar.Scalar(null),
      stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
    };
    exports.nullTag = nullTag;
  }
});

// node_modules/yaml/dist/schema/core/bool.js
var require_bool = __commonJS({
  "node_modules/yaml/dist/schema/core/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var boolTag = {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
      resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
      stringify({ source, value }, ctx) {
        if (source && boolTag.test.test(source)) {
          const sv = source[0] === "t" || source[0] === "T";
          if (value === sv)
            return source;
        }
        return value ? ctx.options.trueStr : ctx.options.falseStr;
      }
    };
    exports.boolTag = boolTag;
  }
});

// node_modules/yaml/dist/stringify/stringifyNumber.js
var require_stringifyNumber = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyNumber.js"(exports) {
    "use strict";
    function stringifyNumber({ format, minFractionDigits, tag, value }) {
      if (typeof value === "bigint")
        return String(value);
      const num = typeof value === "number" ? value : Number(value);
      if (!isFinite(num))
        return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
      let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
      if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
        let i = n.indexOf(".");
        if (i < 0) {
          i = n.length;
          n += ".";
        }
        let d = minFractionDigits - (n.length - i - 1);
        while (d-- > 0)
          n += "0";
      }
      return n;
    }
    exports.stringifyNumber = stringifyNumber;
  }
});

// node_modules/yaml/dist/schema/core/float.js
var require_float = __commonJS({
  "node_modules/yaml/dist/schema/core/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str));
        const dot = str.indexOf(".");
        if (dot !== -1 && str[str.length - 1] === "0")
          node.minFractionDigits = str.length - dot - 1;
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/core/int.js
var require_int = __commonJS({
  "node_modules/yaml/dist/schema/core/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value) && value >= 0)
        return prefix + value.toString(radix);
      return stringifyNumber.stringifyNumber(node);
    }
    var intOct = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^0o[0-7]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 2, 8, opt2),
      stringify: (node) => intStringify(node, 8, "0o")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 0, 10, opt2),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: (value) => intIdentify(value) && value >= 0,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^0x[0-9a-fA-F]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 2, 16, opt2),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/core/schema.js
var require_schema = __commonJS({
  "node_modules/yaml/dist/schema/core/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema2 = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.boolTag,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float
    ];
    exports.schema = schema2;
  }
});

// node_modules/yaml/dist/schema/json/schema.js
var require_schema2 = __commonJS({
  "node_modules/yaml/dist/schema/json/schema.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var map = require_map();
    var seq = require_seq();
    function intIdentify(value) {
      return typeof value === "bigint" || Number.isInteger(value);
    }
    var stringifyJSON = ({ value }) => JSON.stringify(value);
    var jsonScalars = [
      {
        identify: (value) => typeof value === "string",
        default: true,
        tag: "tag:yaml.org,2002:str",
        resolve: (str) => str,
        stringify: stringifyJSON
      },
      {
        identify: (value) => value == null,
        createNode: () => new Scalar.Scalar(null),
        default: true,
        tag: "tag:yaml.org,2002:null",
        test: /^null$/,
        resolve: () => null,
        stringify: stringifyJSON
      },
      {
        identify: (value) => typeof value === "boolean",
        default: true,
        tag: "tag:yaml.org,2002:bool",
        test: /^true$|^false$/,
        resolve: (str) => str === "true",
        stringify: stringifyJSON
      },
      {
        identify: intIdentify,
        default: true,
        tag: "tag:yaml.org,2002:int",
        test: /^-?(?:0|[1-9][0-9]*)$/,
        resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
        stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
      },
      {
        identify: (value) => typeof value === "number",
        default: true,
        tag: "tag:yaml.org,2002:float",
        test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
        resolve: (str) => parseFloat(str),
        stringify: stringifyJSON
      }
    ];
    var jsonError = {
      default: true,
      tag: "",
      test: /^/,
      resolve(str, onError) {
        onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
        return str;
      }
    };
    var schema2 = [map.map, seq.seq].concat(jsonScalars, jsonError);
    exports.schema = schema2;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/binary.js
var require_binary = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/binary.js"(exports) {
    "use strict";
    var node_buffer = __require("buffer");
    var Scalar = require_Scalar();
    var stringifyString = require_stringifyString();
    var binary = {
      identify: (value) => value instanceof Uint8Array,
      // Buffer inherits from Uint8Array
      default: false,
      tag: "tag:yaml.org,2002:binary",
      /**
       * Returns a Buffer in node and an Uint8Array in browsers
       *
       * To use the resulting buffer as an image, you'll want to do something like:
       *
       *   const blob = new Blob([buffer], { type: 'image/jpeg' })
       *   document.querySelector('#photo').src = URL.createObjectURL(blob)
       */
      resolve(src, onError) {
        if (typeof node_buffer.Buffer === "function") {
          return node_buffer.Buffer.from(src, "base64");
        } else if (typeof atob === "function") {
          const str = atob(src.replace(/[\n\r]/g, ""));
          const buffer = new Uint8Array(str.length);
          for (let i = 0; i < str.length; ++i)
            buffer[i] = str.charCodeAt(i);
          return buffer;
        } else {
          onError("This environment does not support reading binary tags; either Buffer or atob is required");
          return src;
        }
      },
      stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
        if (!value)
          return "";
        const buf = value;
        let str;
        if (typeof node_buffer.Buffer === "function") {
          str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
        } else if (typeof btoa === "function") {
          let s = "";
          for (let i = 0; i < buf.length; ++i)
            s += String.fromCharCode(buf[i]);
          str = btoa(s);
        } else {
          throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
        }
        type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
        if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
          const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
          const n = Math.ceil(str.length / lineWidth);
          const lines = new Array(n);
          for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
            lines[i] = str.substr(o, lineWidth);
          }
          str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? "\n" : " ");
        }
        return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
      }
    };
    exports.binary = binary;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/pairs.js
var require_pairs = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/pairs.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLSeq = require_YAMLSeq();
    function resolvePairs(seq, onError) {
      if (identity.isSeq(seq)) {
        for (let i = 0; i < seq.items.length; ++i) {
          let item = seq.items[i];
          if (identity.isPair(item))
            continue;
          else if (identity.isMap(item)) {
            if (item.items.length > 1)
              onError("Each pair must have its own sequence indicator");
            const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
            if (item.commentBefore)
              pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
            if (item.comment) {
              const cn = pair.value ?? pair.key;
              cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
            }
            item = pair;
          }
          seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
        }
      } else
        onError("Expected a sequence for this tag");
      return seq;
    }
    function createPairs(schema2, iterable, ctx) {
      const { replacer } = ctx;
      const pairs2 = new YAMLSeq.YAMLSeq(schema2);
      pairs2.tag = "tag:yaml.org,2002:pairs";
      let i = 0;
      if (iterable && Symbol.iterator in Object(iterable))
        for (let it2 of iterable) {
          if (typeof replacer === "function")
            it2 = replacer.call(iterable, String(i++), it2);
          let key, value;
          if (Array.isArray(it2)) {
            if (it2.length === 2) {
              key = it2[0];
              value = it2[1];
            } else
              throw new TypeError(`Expected [key, value] tuple: ${it2}`);
          } else if (it2 && it2 instanceof Object) {
            const keys = Object.keys(it2);
            if (keys.length === 1) {
              key = keys[0];
              value = it2[key];
            } else {
              throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
            }
          } else {
            key = it2;
          }
          pairs2.items.push(Pair.createPair(key, value, ctx));
        }
      return pairs2;
    }
    var pairs = {
      collection: "seq",
      default: false,
      tag: "tag:yaml.org,2002:pairs",
      resolve: resolvePairs,
      createNode: createPairs
    };
    exports.createPairs = createPairs;
    exports.pairs = pairs;
    exports.resolvePairs = resolvePairs;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/omap.js
var require_omap = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/omap.js"(exports) {
    "use strict";
    var identity = require_identity();
    var toJS = require_toJS();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var pairs = require_pairs();
    var YAMLOMap = class _YAMLOMap extends YAMLSeq.YAMLSeq {
      constructor() {
        super();
        this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
        this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
        this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
        this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
        this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
        this.tag = _YAMLOMap.tag;
      }
      /**
       * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
       * but TypeScript won't allow widening the signature of a child method.
       */
      toJSON(_, ctx) {
        if (!ctx)
          return super.toJSON(_);
        const map = /* @__PURE__ */ new Map();
        if (ctx?.onCreate)
          ctx.onCreate(map);
        for (const pair of this.items) {
          let key, value;
          if (identity.isPair(pair)) {
            key = toJS.toJS(pair.key, "", ctx);
            value = toJS.toJS(pair.value, key, ctx);
          } else {
            key = toJS.toJS(pair, "", ctx);
          }
          if (map.has(key))
            throw new Error("Ordered maps must not include duplicate keys");
          map.set(key, value);
        }
        return map;
      }
      static from(schema2, iterable, ctx) {
        const pairs$1 = pairs.createPairs(schema2, iterable, ctx);
        const omap2 = new this();
        omap2.items = pairs$1.items;
        return omap2;
      }
    };
    YAMLOMap.tag = "tag:yaml.org,2002:omap";
    var omap = {
      collection: "seq",
      identify: (value) => value instanceof Map,
      nodeClass: YAMLOMap,
      default: false,
      tag: "tag:yaml.org,2002:omap",
      resolve(seq, onError) {
        const pairs$1 = pairs.resolvePairs(seq, onError);
        const seenKeys = [];
        for (const { key } of pairs$1.items) {
          if (identity.isScalar(key)) {
            if (seenKeys.includes(key.value)) {
              onError(`Ordered maps must not include duplicate keys: ${key.value}`);
            } else {
              seenKeys.push(key.value);
            }
          }
        }
        return Object.assign(new YAMLOMap(), pairs$1);
      },
      createNode: (schema2, iterable, ctx) => YAMLOMap.from(schema2, iterable, ctx)
    };
    exports.YAMLOMap = YAMLOMap;
    exports.omap = omap;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/bool.js
var require_bool2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/bool.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function boolStringify({ value, source }, ctx) {
      const boolObj = value ? trueTag : falseTag;
      if (source && boolObj.test.test(source))
        return source;
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
    var trueTag = {
      identify: (value) => value === true,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
      resolve: () => new Scalar.Scalar(true),
      stringify: boolStringify
    };
    var falseTag = {
      identify: (value) => value === false,
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
      resolve: () => new Scalar.Scalar(false),
      stringify: boolStringify
    };
    exports.falseTag = falseTag;
    exports.trueTag = trueTag;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/float.js
var require_float2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/float.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var stringifyNumber = require_stringifyNumber();
    var floatNaN = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
      resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
      stringify: stringifyNumber.stringifyNumber
    };
    var floatExp = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "EXP",
      test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
      resolve: (str) => parseFloat(str.replace(/_/g, "")),
      stringify(node) {
        const num = Number(node.value);
        return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
      }
    };
    var float = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
      resolve(str) {
        const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
        const dot = str.indexOf(".");
        if (dot !== -1) {
          const f = str.substring(dot + 1).replace(/_/g, "");
          if (f[f.length - 1] === "0")
            node.minFractionDigits = f.length;
        }
        return node;
      },
      stringify: stringifyNumber.stringifyNumber
    };
    exports.float = float;
    exports.floatExp = floatExp;
    exports.floatNaN = floatNaN;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/int.js
var require_int2 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/int.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
    function intResolve(str, offset, radix, { intAsBigInt }) {
      const sign = str[0];
      if (sign === "-" || sign === "+")
        offset += 1;
      str = str.substring(offset).replace(/_/g, "");
      if (intAsBigInt) {
        switch (radix) {
          case 2:
            str = `0b${str}`;
            break;
          case 8:
            str = `0o${str}`;
            break;
          case 16:
            str = `0x${str}`;
            break;
        }
        const n2 = BigInt(str);
        return sign === "-" ? BigInt(-1) * n2 : n2;
      }
      const n = parseInt(str, radix);
      return sign === "-" ? -1 * n : n;
    }
    function intStringify(node, radix, prefix) {
      const { value } = node;
      if (intIdentify(value)) {
        const str = value.toString(radix);
        return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
      }
      return stringifyNumber.stringifyNumber(node);
    }
    var intBin = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "BIN",
      test: /^[-+]?0b[0-1_]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 2, 2, opt2),
      stringify: (node) => intStringify(node, 2, "0b")
    };
    var intOct = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "OCT",
      test: /^[-+]?0[0-7_]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 1, 8, opt2),
      stringify: (node) => intStringify(node, 8, "0")
    };
    var int = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^[-+]?[0-9][0-9_]*$/,
      resolve: (str, _onError, opt2) => intResolve(str, 0, 10, opt2),
      stringify: stringifyNumber.stringifyNumber
    };
    var intHex = {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "HEX",
      test: /^[-+]?0x[0-9a-fA-F_]+$/,
      resolve: (str, _onError, opt2) => intResolve(str, 2, 16, opt2),
      stringify: (node) => intStringify(node, 16, "0x")
    };
    exports.int = int;
    exports.intBin = intBin;
    exports.intHex = intHex;
    exports.intOct = intOct;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/set.js
var require_set = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/set.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSet = class _YAMLSet extends YAMLMap.YAMLMap {
      constructor(schema2) {
        super(schema2);
        this.tag = _YAMLSet.tag;
      }
      add(key) {
        let pair;
        if (identity.isPair(key))
          pair = key;
        else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
          pair = new Pair.Pair(key.key, null);
        else
          pair = new Pair.Pair(key, null);
        const prev = YAMLMap.findPair(this.items, pair.key);
        if (!prev)
          this.items.push(pair);
      }
      /**
       * If `keepPair` is `true`, returns the Pair matching `key`.
       * Otherwise, returns the value of that Pair's key.
       */
      get(key, keepPair) {
        const pair = YAMLMap.findPair(this.items, key);
        return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
      }
      set(key, value) {
        if (typeof value !== "boolean")
          throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
        const prev = YAMLMap.findPair(this.items, key);
        if (prev && !value) {
          this.items.splice(this.items.indexOf(prev), 1);
        } else if (!prev && value) {
          this.items.push(new Pair.Pair(key));
        }
      }
      toJSON(_, ctx) {
        return super.toJSON(_, ctx, Set);
      }
      toString(ctx, onComment, onChompKeep) {
        if (!ctx)
          return JSON.stringify(this);
        if (this.hasAllNullValues(true))
          return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
        else
          throw new Error("Set items must all have null values");
      }
      static from(schema2, iterable, ctx) {
        const { replacer } = ctx;
        const set2 = new this(schema2);
        if (iterable && Symbol.iterator in Object(iterable))
          for (let value of iterable) {
            if (typeof replacer === "function")
              value = replacer.call(iterable, value, value);
            set2.items.push(Pair.createPair(value, null, ctx));
          }
        return set2;
      }
    };
    YAMLSet.tag = "tag:yaml.org,2002:set";
    var set = {
      collection: "map",
      identify: (value) => value instanceof Set,
      nodeClass: YAMLSet,
      default: false,
      tag: "tag:yaml.org,2002:set",
      createNode: (schema2, iterable, ctx) => YAMLSet.from(schema2, iterable, ctx),
      resolve(map, onError) {
        if (identity.isMap(map)) {
          if (map.hasAllNullValues(true))
            return Object.assign(new YAMLSet(), map);
          else
            onError("Set items must all have null values");
        } else
          onError("Expected a mapping for this tag");
        return map;
      }
    };
    exports.YAMLSet = YAMLSet;
    exports.set = set;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/timestamp.js
var require_timestamp = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/timestamp.js"(exports) {
    "use strict";
    var stringifyNumber = require_stringifyNumber();
    function parseSexagesimal(str, asBigInt) {
      const sign = str[0];
      const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
      const num = (n) => asBigInt ? BigInt(n) : Number(n);
      const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
      return sign === "-" ? num(-1) * res : res;
    }
    function stringifySexagesimal(node) {
      let { value } = node;
      let num = (n) => n;
      if (typeof value === "bigint")
        num = (n) => BigInt(n);
      else if (isNaN(value) || !isFinite(value))
        return stringifyNumber.stringifyNumber(node);
      let sign = "";
      if (value < 0) {
        sign = "-";
        value *= num(-1);
      }
      const _60 = num(60);
      const parts = [value % _60];
      if (value < 60) {
        parts.unshift(0);
      } else {
        value = (value - parts[0]) / _60;
        parts.unshift(value % _60);
        if (value >= 60) {
          value = (value - parts[0]) / _60;
          parts.unshift(value);
        }
      }
      return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
    }
    var intTime = {
      identify: (value) => typeof value === "bigint" || Number.isInteger(value),
      default: true,
      tag: "tag:yaml.org,2002:int",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
      resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
      stringify: stringifySexagesimal
    };
    var floatTime = {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      format: "TIME",
      test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
      resolve: (str) => parseSexagesimal(str, false),
      stringify: stringifySexagesimal
    };
    var timestamp = {
      identify: (value) => value instanceof Date,
      default: true,
      tag: "tag:yaml.org,2002:timestamp",
      // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
      // may be omitted altogether, resulting in a date format. In such a case, the time part is
      // assumed to be 00:00:00Z (start of day, UTC).
      test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
      resolve(str) {
        const match = str.match(timestamp.test);
        if (!match)
          throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
        const [, year, month, day, hour, minute, second] = match.map(Number);
        const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
        let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
        const tz = match[8];
        if (tz && tz !== "Z") {
          let d = parseSexagesimal(tz, false);
          if (Math.abs(d) < 30)
            d *= 60;
          date -= 6e4 * d;
        }
        return new Date(date);
      },
      stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
    };
    exports.floatTime = floatTime;
    exports.intTime = intTime;
    exports.timestamp = timestamp;
  }
});

// node_modules/yaml/dist/schema/yaml-1.1/schema.js
var require_schema3 = __commonJS({
  "node_modules/yaml/dist/schema/yaml-1.1/schema.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var binary = require_binary();
    var bool = require_bool2();
    var float = require_float2();
    var int = require_int2();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var set = require_set();
    var timestamp = require_timestamp();
    var schema2 = [
      map.map,
      seq.seq,
      string.string,
      _null.nullTag,
      bool.trueTag,
      bool.falseTag,
      int.intBin,
      int.intOct,
      int.int,
      int.intHex,
      float.floatNaN,
      float.floatExp,
      float.float,
      binary.binary,
      merge.merge,
      omap.omap,
      pairs.pairs,
      set.set,
      timestamp.intTime,
      timestamp.floatTime,
      timestamp.timestamp
    ];
    exports.schema = schema2;
  }
});

// node_modules/yaml/dist/schema/tags.js
var require_tags = __commonJS({
  "node_modules/yaml/dist/schema/tags.js"(exports) {
    "use strict";
    var map = require_map();
    var _null = require_null();
    var seq = require_seq();
    var string = require_string();
    var bool = require_bool();
    var float = require_float();
    var int = require_int();
    var schema2 = require_schema();
    var schema$1 = require_schema2();
    var binary = require_binary();
    var merge = require_merge();
    var omap = require_omap();
    var pairs = require_pairs();
    var schema$2 = require_schema3();
    var set = require_set();
    var timestamp = require_timestamp();
    var schemas = /* @__PURE__ */ new Map([
      ["core", schema2.schema],
      ["failsafe", [map.map, seq.seq, string.string]],
      ["json", schema$1.schema],
      ["yaml11", schema$2.schema],
      ["yaml-1.1", schema$2.schema]
    ]);
    var tagsByName = {
      binary: binary.binary,
      bool: bool.boolTag,
      float: float.float,
      floatExp: float.floatExp,
      floatNaN: float.floatNaN,
      floatTime: timestamp.floatTime,
      int: int.int,
      intHex: int.intHex,
      intOct: int.intOct,
      intTime: timestamp.intTime,
      map: map.map,
      merge: merge.merge,
      null: _null.nullTag,
      omap: omap.omap,
      pairs: pairs.pairs,
      seq: seq.seq,
      set: set.set,
      timestamp: timestamp.timestamp
    };
    var coreKnownTags = {
      "tag:yaml.org,2002:binary": binary.binary,
      "tag:yaml.org,2002:merge": merge.merge,
      "tag:yaml.org,2002:omap": omap.omap,
      "tag:yaml.org,2002:pairs": pairs.pairs,
      "tag:yaml.org,2002:set": set.set,
      "tag:yaml.org,2002:timestamp": timestamp.timestamp
    };
    function getTags(customTags, schemaName, addMergeTag) {
      const schemaTags = schemas.get(schemaName);
      if (schemaTags && !customTags) {
        return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
      }
      let tags = schemaTags;
      if (!tags) {
        if (Array.isArray(customTags))
          tags = [];
        else {
          const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
        }
      }
      if (Array.isArray(customTags)) {
        for (const tag of customTags)
          tags = tags.concat(tag);
      } else if (typeof customTags === "function") {
        tags = customTags(tags.slice());
      }
      if (addMergeTag)
        tags = tags.concat(merge.merge);
      return tags.reduce((tags2, tag) => {
        const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
        if (!tagObj) {
          const tagName = JSON.stringify(tag);
          const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
          throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
        }
        if (!tags2.includes(tagObj))
          tags2.push(tagObj);
        return tags2;
      }, []);
    }
    exports.coreKnownTags = coreKnownTags;
    exports.getTags = getTags;
  }
});

// node_modules/yaml/dist/schema/Schema.js
var require_Schema = __commonJS({
  "node_modules/yaml/dist/schema/Schema.js"(exports) {
    "use strict";
    var identity = require_identity();
    var map = require_map();
    var seq = require_seq();
    var string = require_string();
    var tags = require_tags();
    var sortMapEntriesByKey = (a, b2) => a.key < b2.key ? -1 : a.key > b2.key ? 1 : 0;
    var Schema = class _Schema {
      constructor({ compat, customTags, merge, resolveKnownTags, schema: schema2, sortMapEntries, toStringDefaults }) {
        this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
        this.name = typeof schema2 === "string" && schema2 || "core";
        this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
        this.tags = tags.getTags(customTags, this.name, merge);
        this.toStringOptions = toStringDefaults ?? null;
        Object.defineProperty(this, identity.MAP, { value: map.map });
        Object.defineProperty(this, identity.SCALAR, { value: string.string });
        Object.defineProperty(this, identity.SEQ, { value: seq.seq });
        this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
      }
      clone() {
        const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
        copy.tags = this.tags.slice();
        return copy;
      }
    };
    exports.Schema = Schema;
  }
});

// node_modules/yaml/dist/stringify/stringifyDocument.js
var require_stringifyDocument = __commonJS({
  "node_modules/yaml/dist/stringify/stringifyDocument.js"(exports) {
    "use strict";
    var identity = require_identity();
    var stringify2 = require_stringify();
    var stringifyComment = require_stringifyComment();
    function stringifyDocument(doc, options) {
      const lines = [];
      let hasDirectives = options.directives === true;
      if (options.directives !== false && doc.directives) {
        const dir = doc.directives.toString(doc);
        if (dir) {
          lines.push(dir);
          hasDirectives = true;
        } else if (doc.directives.docStart)
          hasDirectives = true;
      }
      if (hasDirectives)
        lines.push("---");
      const ctx = stringify2.createStringifyContext(doc, options);
      const { commentString } = ctx.options;
      if (doc.commentBefore) {
        if (lines.length !== 1)
          lines.unshift("");
        const cs = commentString(doc.commentBefore);
        lines.unshift(stringifyComment.indentComment(cs, ""));
      }
      let chompKeep = false;
      let contentComment = null;
      if (doc.contents) {
        if (identity.isNode(doc.contents)) {
          if (doc.contents.spaceBefore && hasDirectives)
            lines.push("");
          if (doc.contents.commentBefore) {
            const cs = commentString(doc.contents.commentBefore);
            lines.push(stringifyComment.indentComment(cs, ""));
          }
          ctx.forceBlockIndent = !!doc.comment;
          contentComment = doc.contents.comment;
        }
        const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
        let body = stringify2.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
        if (contentComment)
          body += stringifyComment.lineComment(body, "", commentString(contentComment));
        if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
          lines[lines.length - 1] = `--- ${body}`;
        } else
          lines.push(body);
      } else {
        lines.push(stringify2.stringify(doc.contents, ctx));
      }
      if (doc.directives?.docEnd) {
        if (doc.comment) {
          const cs = commentString(doc.comment);
          if (cs.includes("\n")) {
            lines.push("...");
            lines.push(stringifyComment.indentComment(cs, ""));
          } else {
            lines.push(`... ${cs}`);
          }
        } else {
          lines.push("...");
        }
      } else {
        let dc = doc.comment;
        if (dc && chompKeep)
          dc = dc.replace(/^\n+/, "");
        if (dc) {
          if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
            lines.push("");
          lines.push(stringifyComment.indentComment(commentString(dc), ""));
        }
      }
      return lines.join("\n") + "\n";
    }
    exports.stringifyDocument = stringifyDocument;
  }
});

// node_modules/yaml/dist/doc/Document.js
var require_Document = __commonJS({
  "node_modules/yaml/dist/doc/Document.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var Collection = require_Collection();
    var identity = require_identity();
    var Pair = require_Pair();
    var toJS = require_toJS();
    var Schema = require_Schema();
    var stringifyDocument = require_stringifyDocument();
    var anchors = require_anchors();
    var applyReviver = require_applyReviver();
    var createNode = require_createNode();
    var directives = require_directives();
    var Document = class _Document {
      constructor(value, replacer, options) {
        this.commentBefore = null;
        this.comment = null;
        this.errors = [];
        this.warnings = [];
        Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
        let _replacer = null;
        if (typeof replacer === "function" || Array.isArray(replacer)) {
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const opt2 = Object.assign({
          intAsBigInt: false,
          keepSourceTokens: false,
          logLevel: "warn",
          prettyErrors: true,
          strict: true,
          stringKeys: false,
          uniqueKeys: true,
          version: "1.2"
        }, options);
        this.options = opt2;
        let { version } = opt2;
        if (options?._directives) {
          this.directives = options._directives.atDocument();
          if (this.directives.yaml.explicit)
            version = this.directives.yaml.version;
        } else
          this.directives = new directives.Directives({ version });
        this.setSchema(version, options);
        this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
      }
      /**
       * Create a deep copy of this Document and its contents.
       *
       * Custom Node values that inherit from `Object` still refer to their original instances.
       */
      clone() {
        const copy = Object.create(_Document.prototype, {
          [identity.NODE_TYPE]: { value: identity.DOC }
        });
        copy.commentBefore = this.commentBefore;
        copy.comment = this.comment;
        copy.errors = this.errors.slice();
        copy.warnings = this.warnings.slice();
        copy.options = Object.assign({}, this.options);
        if (this.directives)
          copy.directives = this.directives.clone();
        copy.schema = this.schema.clone();
        copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
        if (this.range)
          copy.range = this.range.slice();
        return copy;
      }
      /** Adds a value to the document. */
      add(value) {
        if (assertCollection(this.contents))
          this.contents.add(value);
      }
      /** Adds a value to the document. */
      addIn(path, value) {
        if (assertCollection(this.contents))
          this.contents.addIn(path, value);
      }
      /**
       * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
       *
       * If `node` already has an anchor, `name` is ignored.
       * Otherwise, the `node.anchor` value will be set to `name`,
       * or if an anchor with that name is already present in the document,
       * `name` will be used as a prefix for a new unique anchor.
       * If `name` is undefined, the generated anchor will use 'a' as a prefix.
       */
      createAlias(node, name) {
        if (!node.anchor) {
          const prev = anchors.anchorNames(this);
          node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
        }
        return new Alias.Alias(node.anchor);
      }
      createNode(value, replacer, options) {
        let _replacer = void 0;
        if (typeof replacer === "function") {
          value = replacer.call({ "": value }, "", value);
          _replacer = replacer;
        } else if (Array.isArray(replacer)) {
          const keyToStr = (v2) => typeof v2 === "number" || v2 instanceof String || v2 instanceof Number;
          const asStr = replacer.filter(keyToStr).map(String);
          if (asStr.length > 0)
            replacer = replacer.concat(asStr);
          _replacer = replacer;
        } else if (options === void 0 && replacer) {
          options = replacer;
          replacer = void 0;
        }
        const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
        const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(
          this,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          anchorPrefix || "a"
        );
        const ctx = {
          aliasDuplicateObjects: aliasDuplicateObjects ?? true,
          keepUndefined: keepUndefined ?? false,
          onAnchor,
          onTagObj,
          replacer: _replacer,
          schema: this.schema,
          sourceObjects
        };
        const node = createNode.createNode(value, tag, ctx);
        if (flow && identity.isCollection(node))
          node.flow = true;
        setAnchors();
        return node;
      }
      /**
       * Convert a key and a value into a `Pair` using the current schema,
       * recursively wrapping all values as `Scalar` or `Collection` nodes.
       */
      createPair(key, value, options = {}) {
        const k = this.createNode(key, null, options);
        const v2 = this.createNode(value, null, options);
        return new Pair.Pair(k, v2);
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      delete(key) {
        return assertCollection(this.contents) ? this.contents.delete(key) : false;
      }
      /**
       * Removes a value from the document.
       * @returns `true` if the item was found and removed.
       */
      deleteIn(path) {
        if (Collection.isEmptyPath(path)) {
          if (this.contents == null)
            return false;
          this.contents = null;
          return true;
        }
        return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
      }
      /**
       * Returns item at `key`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      get(key, keepScalar) {
        return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
      }
      /**
       * Returns item at `path`, or `undefined` if not found. By default unwraps
       * scalar values from their surrounding node; to disable set `keepScalar` to
       * `true` (collections are always returned intact).
       */
      getIn(path, keepScalar) {
        if (Collection.isEmptyPath(path))
          return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
        return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
      }
      /**
       * Checks if the document includes a value with the key `key`.
       */
      has(key) {
        return identity.isCollection(this.contents) ? this.contents.has(key) : false;
      }
      /**
       * Checks if the document includes a value at `path`.
       */
      hasIn(path) {
        if (Collection.isEmptyPath(path))
          return this.contents !== void 0;
        return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      set(key, value) {
        if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, [key], value);
        } else if (assertCollection(this.contents)) {
          this.contents.set(key, value);
        }
      }
      /**
       * Sets a value in this document. For `!!set`, `value` needs to be a
       * boolean to add/remove the item from the set.
       */
      setIn(path, value) {
        if (Collection.isEmptyPath(path)) {
          this.contents = value;
        } else if (this.contents == null) {
          this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
        } else if (assertCollection(this.contents)) {
          this.contents.setIn(path, value);
        }
      }
      /**
       * Change the YAML version and schema used by the document.
       * A `null` version disables support for directives, explicit tags, anchors, and aliases.
       * It also requires the `schema` option to be given as a `Schema` instance value.
       *
       * Overrides all previously set schema options.
       */
      setSchema(version, options = {}) {
        if (typeof version === "number")
          version = String(version);
        let opt2;
        switch (version) {
          case "1.1":
            if (this.directives)
              this.directives.yaml.version = "1.1";
            else
              this.directives = new directives.Directives({ version: "1.1" });
            opt2 = { resolveKnownTags: false, schema: "yaml-1.1" };
            break;
          case "1.2":
          case "next":
            if (this.directives)
              this.directives.yaml.version = version;
            else
              this.directives = new directives.Directives({ version });
            opt2 = { resolveKnownTags: true, schema: "core" };
            break;
          case null:
            if (this.directives)
              delete this.directives;
            opt2 = null;
            break;
          default: {
            const sv = JSON.stringify(version);
            throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
          }
        }
        if (options.schema instanceof Object)
          this.schema = options.schema;
        else if (opt2)
          this.schema = new Schema.Schema(Object.assign(opt2, options));
        else
          throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
      }
      // json & jsonArg are only used from toJSON()
      toJS({ json: json3, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
        const ctx = {
          anchors: /* @__PURE__ */ new Map(),
          doc: this,
          keep: !json3,
          mapAsMap: mapAsMap === true,
          mapKeyWarned: false,
          maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
        };
        const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
        if (typeof onAnchor === "function")
          for (const { count, res: res2 } of ctx.anchors.values())
            onAnchor(res2, count);
        return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
      }
      /**
       * A JSON representation of the document `contents`.
       *
       * @param jsonArg Used by `JSON.stringify` to indicate the array index or
       *   property name.
       */
      toJSON(jsonArg, onAnchor) {
        return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
      }
      /** A YAML representation of the document. */
      toString(options = {}) {
        if (this.errors.length > 0)
          throw new Error("Document with errors cannot be stringified");
        if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
          const s = JSON.stringify(options.indent);
          throw new Error(`"indent" option must be a positive integer, not ${s}`);
        }
        return stringifyDocument.stringifyDocument(this, options);
      }
    };
    function assertCollection(contents) {
      if (identity.isCollection(contents))
        return true;
      throw new Error("Expected a YAML collection as document contents");
    }
    exports.Document = Document;
  }
});

// node_modules/yaml/dist/errors.js
var require_errors = __commonJS({
  "node_modules/yaml/dist/errors.js"(exports) {
    "use strict";
    var YAMLError = class extends Error {
      constructor(name, pos, code, message) {
        super();
        this.name = name;
        this.code = code;
        this.message = message;
        this.pos = pos;
      }
    };
    var YAMLParseError = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLParseError", pos, code, message);
      }
    };
    var YAMLWarning = class extends YAMLError {
      constructor(pos, code, message) {
        super("YAMLWarning", pos, code, message);
      }
    };
    var prettifyError = (src, lc) => (error) => {
      if (error.pos[0] === -1)
        return;
      error.linePos = error.pos.map((pos) => lc.linePos(pos));
      const { line, col } = error.linePos[0];
      error.message += ` at line ${line}, column ${col}`;
      let ci = col - 1;
      let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
      if (ci >= 60 && lineStr.length > 80) {
        const trimStart = Math.min(ci - 39, lineStr.length - 79);
        lineStr = "\u2026" + lineStr.substring(trimStart);
        ci -= trimStart - 1;
      }
      if (lineStr.length > 80)
        lineStr = lineStr.substring(0, 79) + "\u2026";
      if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
        let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
        if (prev.length > 80)
          prev = prev.substring(0, 79) + "\u2026\n";
        lineStr = prev + lineStr;
      }
      if (/[^ ]/.test(lineStr)) {
        let count = 1;
        const end = error.linePos[1];
        if (end?.line === line && end.col > col) {
          count = Math.max(1, Math.min(end.col - col, 80 - ci));
        }
        const pointer = " ".repeat(ci) + "^".repeat(count);
        error.message += `:

${lineStr}
${pointer}
`;
      }
    };
    exports.YAMLError = YAMLError;
    exports.YAMLParseError = YAMLParseError;
    exports.YAMLWarning = YAMLWarning;
    exports.prettifyError = prettifyError;
  }
});

// node_modules/yaml/dist/compose/resolve-props.js
var require_resolve_props = __commonJS({
  "node_modules/yaml/dist/compose/resolve-props.js"(exports) {
    "use strict";
    function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
      let spaceBefore = false;
      let atNewline = startOnNewline;
      let hasSpace = startOnNewline;
      let comment = "";
      let commentSep = "";
      let hasNewline = false;
      let reqSpace = false;
      let tab = null;
      let anchor = null;
      let tag = null;
      let newlineAfterProp = null;
      let comma = null;
      let found = null;
      let start = null;
      for (const token of tokens) {
        if (reqSpace) {
          if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
            onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
          reqSpace = false;
        }
        if (tab) {
          if (atNewline && token.type !== "comment" && token.type !== "newline") {
            onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
          }
          tab = null;
        }
        switch (token.type) {
          case "space":
            if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
              tab = token;
            }
            hasSpace = true;
            break;
          case "comment": {
            if (!hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = token.source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += commentSep + cb;
            commentSep = "";
            atNewline = false;
            break;
          }
          case "newline":
            if (atNewline) {
              if (comment)
                comment += token.source;
              else if (!found || indicator !== "seq-item-ind")
                spaceBefore = true;
            } else
              commentSep += token.source;
            atNewline = true;
            hasNewline = true;
            if (anchor || tag)
              newlineAfterProp = token;
            hasSpace = true;
            break;
          case "anchor":
            if (anchor)
              onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
            if (token.source.endsWith(":"))
              onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
            anchor = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          case "tag": {
            if (tag)
              onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
            tag = token;
            start ?? (start = token.offset);
            atNewline = false;
            hasSpace = false;
            reqSpace = true;
            break;
          }
          case indicator:
            if (anchor || tag)
              onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
            if (found)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
            found = token;
            atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
            hasSpace = false;
            break;
          case "comma":
            if (flow) {
              if (comma)
                onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
              comma = token;
              atNewline = false;
              hasSpace = false;
              break;
            }
          // else fallthrough
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
            atNewline = false;
            hasSpace = false;
        }
      }
      const last = tokens[tokens.length - 1];
      const end = last ? last.offset + last.source.length : offset;
      if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
        onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      }
      if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      return {
        comma,
        found,
        spaceBefore,
        comment,
        hasNewline,
        anchor,
        tag,
        newlineAfterProp,
        end,
        start: start ?? end
      };
    }
    exports.resolveProps = resolveProps;
  }
});

// node_modules/yaml/dist/compose/util-contains-newline.js
var require_util_contains_newline = __commonJS({
  "node_modules/yaml/dist/compose/util-contains-newline.js"(exports) {
    "use strict";
    function containsNewline(key) {
      if (!key)
        return null;
      switch (key.type) {
        case "alias":
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          if (key.source.includes("\n"))
            return true;
          if (key.end) {
            for (const st2 of key.end)
              if (st2.type === "newline")
                return true;
          }
          return false;
        case "flow-collection":
          for (const it2 of key.items) {
            for (const st2 of it2.start)
              if (st2.type === "newline")
                return true;
            if (it2.sep) {
              for (const st2 of it2.sep)
                if (st2.type === "newline")
                  return true;
            }
            if (containsNewline(it2.key) || containsNewline(it2.value))
              return true;
          }
          return false;
        default:
          return true;
      }
    }
    exports.containsNewline = containsNewline;
  }
});

// node_modules/yaml/dist/compose/util-flow-indent-check.js
var require_util_flow_indent_check = __commonJS({
  "node_modules/yaml/dist/compose/util-flow-indent-check.js"(exports) {
    "use strict";
    var utilContainsNewline = require_util_contains_newline();
    function flowIndentCheck(indent, fc, onError) {
      if (fc?.type === "flow-collection") {
        const end = fc.end[0];
        if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
          const msg = "Flow end indicator should be more indented than parent";
          onError(end, "BAD_INDENT", msg, true);
        }
      }
    }
    exports.flowIndentCheck = flowIndentCheck;
  }
});

// node_modules/yaml/dist/compose/util-map-includes.js
var require_util_map_includes = __commonJS({
  "node_modules/yaml/dist/compose/util-map-includes.js"(exports) {
    "use strict";
    var identity = require_identity();
    function mapIncludes(ctx, items, search) {
      const { uniqueKeys } = ctx.options;
      if (uniqueKeys === false)
        return false;
      const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b2) => a === b2 || identity.isScalar(a) && identity.isScalar(b2) && a.value === b2.value;
      return items.some((pair) => isEqual(pair.key, search));
    }
    exports.mapIncludes = mapIncludes;
  }
});

// node_modules/yaml/dist/compose/resolve-block-map.js
var require_resolve_block_map = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-map.js"(exports) {
    "use strict";
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    var utilMapIncludes = require_util_map_includes();
    var startColMsg = "All mapping items must start at the same column";
    function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
      const map = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      let offset = bm.offset;
      let commentEnd = null;
      for (const collItem of bm.items) {
        const { start, key, sep, value } = collItem;
        const keyProps = resolveProps.resolveProps(start, {
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: bm.indent,
          startOnNewline: true
        });
        const implicitKey = !keyProps.found;
        if (implicitKey) {
          if (key) {
            if (key.type === "block-seq")
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
            else if ("indent" in key && key.indent !== bm.indent)
              onError(offset, "BAD_INDENT", startColMsg);
          }
          if (!keyProps.anchor && !keyProps.tag && !sep) {
            commentEnd = keyProps.end;
            if (keyProps.comment) {
              if (map.comment)
                map.comment += "\n" + keyProps.comment;
              else
                map.comment = keyProps.comment;
            }
            continue;
          }
          if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
            onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
          }
        } else if (keyProps.found?.indent !== bm.indent) {
          onError(offset, "BAD_INDENT", startColMsg);
        }
        ctx.atKey = true;
        const keyStart = keyProps.end;
        const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
        ctx.atKey = false;
        if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: bm.indent,
          startOnNewline: !key || key.type === "block-scalar"
        });
        offset = valueProps.end;
        if (valueProps.found) {
          if (implicitKey) {
            if (value?.type === "block-map" && !valueProps.hasNewline)
              onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
            if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
              onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
          if (ctx.schema.compat)
            utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
          offset = valueNode.range[2];
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        } else {
          if (implicitKey)
            onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
          if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          map.items.push(pair);
        }
      }
      if (commentEnd && commentEnd < offset)
        onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
      map.range = [bm.offset, offset, commentEnd ?? offset];
      return map;
    }
    exports.resolveBlockMap = resolveBlockMap;
  }
});

// node_modules/yaml/dist/compose/resolve-block-seq.js
var require_resolve_block_seq = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-seq.js"(exports) {
    "use strict";
    var YAMLSeq = require_YAMLSeq();
    var resolveProps = require_resolve_props();
    var utilFlowIndentCheck = require_util_flow_indent_check();
    function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
      const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
      const seq = new NodeClass(ctx.schema);
      if (ctx.atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = bs.offset;
      let commentEnd = null;
      for (const { start, value } of bs.items) {
        const props = resolveProps.resolveProps(start, {
          indicator: "seq-item-ind",
          next: value,
          offset,
          onError,
          parentIndent: bs.indent,
          startOnNewline: true
        });
        if (!props.found) {
          if (props.anchor || props.tag || value) {
            if (value?.type === "block-seq")
              onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
            else
              onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
          } else {
            commentEnd = props.end;
            if (props.comment)
              seq.comment = props.comment;
            continue;
          }
        }
        const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
        offset = node.range[2];
        seq.items.push(node);
      }
      seq.range = [bs.offset, offset, commentEnd ?? offset];
      return seq;
    }
    exports.resolveBlockSeq = resolveBlockSeq;
  }
});

// node_modules/yaml/dist/compose/resolve-end.js
var require_resolve_end = __commonJS({
  "node_modules/yaml/dist/compose/resolve-end.js"(exports) {
    "use strict";
    function resolveEnd(end, offset, reqSpace, onError) {
      let comment = "";
      if (end) {
        let hasSpace = false;
        let sep = "";
        for (const token of end) {
          const { source, type } = token;
          switch (type) {
            case "space":
              hasSpace = true;
              break;
            case "comment": {
              if (reqSpace && !hasSpace)
                onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
              const cb = source.substring(1) || " ";
              if (!comment)
                comment = cb;
              else
                comment += sep + cb;
              sep = "";
              break;
            }
            case "newline":
              if (comment)
                sep += source;
              hasSpace = true;
              break;
            default:
              onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
          }
          offset += source.length;
        }
      }
      return { comment, offset };
    }
    exports.resolveEnd = resolveEnd;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-collection.js
var require_resolve_flow_collection = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Pair = require_Pair();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    var utilContainsNewline = require_util_contains_newline();
    var utilMapIncludes = require_util_map_includes();
    var blockMsg = "Block collections are not allowed within flow collections";
    var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
    function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
      const isMap = fc.start.source === "{";
      const fcName = isMap ? "flow map" : "flow sequence";
      const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
      const coll = new NodeClass(ctx.schema);
      coll.flow = true;
      const atRoot = ctx.atRoot;
      if (atRoot)
        ctx.atRoot = false;
      if (ctx.atKey)
        ctx.atKey = false;
      let offset = fc.offset + fc.start.source.length;
      for (let i = 0; i < fc.items.length; ++i) {
        const collItem = fc.items[i];
        const { start, key, sep, value } = collItem;
        const props = resolveProps.resolveProps(start, {
          flow: fcName,
          indicator: "explicit-key-ind",
          next: key ?? sep?.[0],
          offset,
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (!props.found) {
          if (!props.anchor && !props.tag && !sep && !value) {
            if (i === 0 && props.comma)
              onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
            else if (i < fc.items.length - 1)
              onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
            if (props.comment) {
              if (coll.comment)
                coll.comment += "\n" + props.comment;
              else
                coll.comment = props.comment;
            }
            offset = props.end;
            continue;
          }
          if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
            onError(
              key,
              // checked by containsNewline()
              "MULTILINE_IMPLICIT_KEY",
              "Implicit keys of flow sequence pairs need to be on a single line"
            );
        }
        if (i === 0) {
          if (props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        } else {
          if (!props.comma)
            onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
          if (props.comment) {
            let prevItemComment = "";
            loop: for (const st2 of start) {
              switch (st2.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st2.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
            if (prevItemComment) {
              let prev = coll.items[coll.items.length - 1];
              if (identity.isPair(prev))
                prev = prev.value ?? prev.key;
              if (prev.comment)
                prev.comment += "\n" + prevItemComment;
              else
                prev.comment = prevItemComment;
              props.comment = props.comment.substring(prevItemComment.length + 1);
            }
          }
        }
        if (!isMap && !sep && !props.found) {
          const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
          coll.items.push(valueNode);
          offset = valueNode.range[2];
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else {
          ctx.atKey = true;
          const keyStart = props.end;
          const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
          if (isBlock(key))
            onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
          ctx.atKey = false;
          const valueProps = resolveProps.resolveProps(sep ?? [], {
            flow: fcName,
            indicator: "map-value-ind",
            next: value,
            offset: keyNode.range[2],
            onError,
            parentIndent: fc.indent,
            startOnNewline: false
          });
          if (valueProps.found) {
            if (!isMap && !props.found && ctx.options.strict) {
              if (sep)
                for (const st2 of sep) {
                  if (st2 === valueProps.found)
                    break;
                  if (st2.type === "newline") {
                    onError(st2, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                    break;
                  }
                }
              if (props.start < valueProps.found.offset - 1024)
                onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
            }
          } else if (value) {
            if ("source" in value && value.source?.[0] === ":")
              onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
            else
              onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
          }
          const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
          if (valueNode) {
            if (isBlock(value))
              onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
          } else if (valueProps.comment) {
            if (keyNode.comment)
              keyNode.comment += "\n" + valueProps.comment;
            else
              keyNode.comment = valueProps.comment;
          }
          const pair = new Pair.Pair(keyNode, valueNode);
          if (ctx.options.keepSourceTokens)
            pair.srcToken = collItem;
          if (isMap) {
            const map = coll;
            if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
              onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
            map.items.push(pair);
          } else {
            const map = new YAMLMap.YAMLMap(ctx.schema);
            map.flow = true;
            map.items.push(pair);
            const endRange = (valueNode ?? keyNode).range;
            map.range = [keyNode.range[0], endRange[1], endRange[2]];
            coll.items.push(map);
          }
          offset = valueNode ? valueNode.range[2] : valueProps.end;
        }
      }
      const expectedEnd = isMap ? "}" : "]";
      const [ce2, ...ee2] = fc.end;
      let cePos = offset;
      if (ce2?.source === expectedEnd)
        cePos = ce2.offset + ce2.source.length;
      else {
        const name = fcName[0].toUpperCase() + fcName.substring(1);
        const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
        onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
        if (ce2 && ce2.source.length !== 1)
          ee2.unshift(ce2);
      }
      if (ee2.length > 0) {
        const end = resolveEnd.resolveEnd(ee2, cePos, ctx.options.strict, onError);
        if (end.comment) {
          if (coll.comment)
            coll.comment += "\n" + end.comment;
          else
            coll.comment = end.comment;
        }
        coll.range = [fc.offset, cePos, end.offset];
      } else {
        coll.range = [fc.offset, cePos, cePos];
      }
      return coll;
    }
    exports.resolveFlowCollection = resolveFlowCollection;
  }
});

// node_modules/yaml/dist/compose/compose-collection.js
var require_compose_collection = __commonJS({
  "node_modules/yaml/dist/compose/compose-collection.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var resolveBlockMap = require_resolve_block_map();
    var resolveBlockSeq = require_resolve_block_seq();
    var resolveFlowCollection = require_resolve_flow_collection();
    function resolveCollection(CN, ctx, token, onError, tagName, tag) {
      const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
      const Coll = coll.constructor;
      if (tagName === "!" || tagName === Coll.tagName) {
        coll.tag = Coll.tagName;
        return coll;
      }
      if (tagName)
        coll.tag = tagName;
      return coll;
    }
    function composeCollection(CN, ctx, token, props, onError) {
      const tagToken = props.tag;
      const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
      if (token.type === "block-seq") {
        const { anchor, newlineAfterProp: nl } = props;
        const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
        if (lastProp && (!nl || nl.offset < lastProp.offset)) {
          const message = "Missing newline after block sequence props";
          onError(lastProp, "MISSING_CHAR", message);
        }
      }
      const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
      if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
      let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
      if (!tag) {
        const kt2 = ctx.schema.knownTags[tagName];
        if (kt2?.collection === expType) {
          ctx.schema.tags.push(Object.assign({}, kt2, { default: false }));
          tag = kt2;
        } else {
          if (kt2) {
            onError(tagToken, "BAD_COLLECTION_TYPE", `${kt2.tag} used for ${expType} collection, but expects ${kt2.collection ?? "scalar"}`, true);
          } else {
            onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
          }
          return resolveCollection(CN, ctx, token, onError, tagName);
        }
      }
      const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
      const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
      const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
      node.range = coll.range;
      node.tag = tagName;
      if (tag?.format)
        node.format = tag.format;
      return node;
    }
    exports.composeCollection = composeCollection;
  }
});

// node_modules/yaml/dist/compose/resolve-block-scalar.js
var require_resolve_block_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-block-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    function resolveBlockScalar(ctx, scalar, onError) {
      const start = scalar.offset;
      const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
      if (!header)
        return { value: "", type: null, comment: "", range: [start, start, start] };
      const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
      const lines = scalar.source ? splitLines(scalar.source) : [];
      let chompStart = lines.length;
      for (let i = lines.length - 1; i >= 0; --i) {
        const content = lines[i][1];
        if (content === "" || content === "\r")
          chompStart = i;
        else
          break;
      }
      if (chompStart === 0) {
        const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
        let end2 = start + header.length;
        if (scalar.source)
          end2 += scalar.source.length;
        return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
      }
      let trimIndent = scalar.indent + header.indent;
      let offset = scalar.offset + header.length;
      let contentStart = 0;
      for (let i = 0; i < chompStart; ++i) {
        const [indent, content] = lines[i];
        if (content === "" || content === "\r") {
          if (header.indent === 0 && indent.length > trimIndent)
            trimIndent = indent.length;
        } else {
          if (indent.length < trimIndent) {
            const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
            onError(offset + indent.length, "MISSING_CHAR", message);
          }
          if (header.indent === 0)
            trimIndent = indent.length;
          contentStart = i;
          if (trimIndent === 0 && !ctx.atRoot) {
            const message = "Block scalar values in collections must be indented";
            onError(offset, "BAD_INDENT", message);
          }
          break;
        }
        offset += indent.length + content.length + 1;
      }
      for (let i = lines.length - 1; i >= chompStart; --i) {
        if (lines[i][0].length > trimIndent)
          chompStart = i + 1;
      }
      let value = "";
      let sep = "";
      let prevMoreIndented = false;
      for (let i = 0; i < contentStart; ++i)
        value += lines[i][0].slice(trimIndent) + "\n";
      for (let i = contentStart; i < chompStart; ++i) {
        let [indent, content] = lines[i];
        offset += indent.length + content.length + 1;
        const crlf = content[content.length - 1] === "\r";
        if (crlf)
          content = content.slice(0, -1);
        if (content && indent.length < trimIndent) {
          const src = header.indent ? "explicit indentation indicator" : "first line";
          const message = `Block scalar lines must not be less indented than their ${src}`;
          onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
          indent = "";
        }
        if (type === Scalar.Scalar.BLOCK_LITERAL) {
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
        } else if (indent.length > trimIndent || content[0] === "	") {
          if (sep === " ")
            sep = "\n";
          else if (!prevMoreIndented && sep === "\n")
            sep = "\n\n";
          value += sep + indent.slice(trimIndent) + content;
          sep = "\n";
          prevMoreIndented = true;
        } else if (content === "") {
          if (sep === "\n")
            value += "\n";
          else
            sep = "\n";
        } else {
          value += sep + content;
          sep = " ";
          prevMoreIndented = false;
        }
      }
      switch (header.chomp) {
        case "-":
          break;
        case "+":
          for (let i = chompStart; i < lines.length; ++i)
            value += "\n" + lines[i][0].slice(trimIndent);
          if (value[value.length - 1] !== "\n")
            value += "\n";
          break;
        default:
          value += "\n";
      }
      const end = start + header.length + scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    function parseBlockScalarHeader({ offset, props }, strict, onError) {
      if (props[0].type !== "block-scalar-header") {
        onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
        return null;
      }
      const { source } = props[0];
      const mode = source[0];
      let indent = 0;
      let chomp = "";
      let error = -1;
      for (let i = 1; i < source.length; ++i) {
        const ch = source[i];
        if (!chomp && (ch === "-" || ch === "+"))
          chomp = ch;
        else {
          const n = Number(ch);
          if (!indent && n)
            indent = n;
          else if (error === -1)
            error = offset + i;
        }
      }
      if (error !== -1)
        onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
      let hasSpace = false;
      let comment = "";
      let length = source.length;
      for (let i = 1; i < props.length; ++i) {
        const token = props[i];
        switch (token.type) {
          case "space":
            hasSpace = true;
          // fallthrough
          case "newline":
            length += token.source.length;
            break;
          case "comment":
            if (strict && !hasSpace) {
              const message = "Comments must be separated from other tokens by white space characters";
              onError(token, "MISSING_CHAR", message);
            }
            length += token.source.length;
            comment = token.source.substring(1);
            break;
          case "error":
            onError(token, "UNEXPECTED_TOKEN", token.message);
            length += token.source.length;
            break;
          /* istanbul ignore next should not happen */
          default: {
            const message = `Unexpected token in block scalar header: ${token.type}`;
            onError(token, "UNEXPECTED_TOKEN", message);
            const ts = token.source;
            if (ts && typeof ts === "string")
              length += ts.length;
          }
        }
      }
      return { mode, indent, chomp, comment, length };
    }
    function splitLines(source) {
      const split = source.split(/\n( *)/);
      const first = split[0];
      const m = first.match(/^( *)/);
      const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
      const lines = [line0];
      for (let i = 1; i < split.length; i += 2)
        lines.push([split[i], split[i + 1]]);
      return lines;
    }
    exports.resolveBlockScalar = resolveBlockScalar;
  }
});

// node_modules/yaml/dist/compose/resolve-flow-scalar.js
var require_resolve_flow_scalar = __commonJS({
  "node_modules/yaml/dist/compose/resolve-flow-scalar.js"(exports) {
    "use strict";
    var Scalar = require_Scalar();
    var resolveEnd = require_resolve_end();
    function resolveFlowScalar(scalar, strict, onError) {
      const { offset, type, source, end } = scalar;
      let _type;
      let value;
      const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
      switch (type) {
        case "scalar":
          _type = Scalar.Scalar.PLAIN;
          value = plainValue(source, _onError);
          break;
        case "single-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_SINGLE;
          value = singleQuotedValue(source, _onError);
          break;
        case "double-quoted-scalar":
          _type = Scalar.Scalar.QUOTE_DOUBLE;
          value = doubleQuotedValue(source, _onError);
          break;
        /* istanbul ignore next should not happen */
        default:
          onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
          return {
            value: "",
            type: null,
            comment: "",
            range: [offset, offset + source.length, offset + source.length]
          };
      }
      const valueEnd = offset + source.length;
      const re2 = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
      return {
        value,
        type: _type,
        comment: re2.comment,
        range: [offset, valueEnd, re2.offset]
      };
    }
    function plainValue(source, onError) {
      let badChar = "";
      switch (source[0]) {
        /* istanbul ignore next should not happen */
        case "	":
          badChar = "a tab character";
          break;
        case ",":
          badChar = "flow indicator character ,";
          break;
        case "%":
          badChar = "directive indicator character %";
          break;
        case "|":
        case ">": {
          badChar = `block scalar indicator ${source[0]}`;
          break;
        }
        case "@":
        case "`": {
          badChar = `reserved character ${source[0]}`;
          break;
        }
      }
      if (badChar)
        onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
      return unfoldLines(source);
    }
    function singleQuotedValue(source, onError) {
      if (source[source.length - 1] !== "'" || source.length === 1)
        onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
      return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
    }
    function unfoldLines(source) {
      const line = /(.*?)\r?\n/sy;
      let match = line.exec(source);
      if (!match)
        return source;
      let trimEnd, trimBoth;
      try {
        trimEnd = new RegExp("(?<![ 	])[ 	]+$");
        trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
      } catch {
        trimEnd = /[ \t]+$/;
        trimBoth = /^[ \t]+|[ \t]+$/g;
      }
      let res = match[1].replace(trimEnd, "");
      let sep = " ";
      let pos = line.lastIndex;
      while (match = line.exec(source)) {
        const lm = match[1].replace(trimBoth, "");
        if (lm === "") {
          if (sep === "\n")
            res += sep;
          else
            sep = "\n";
        } else {
          res += sep + lm;
          sep = " ";
        }
        pos = line.lastIndex;
      }
      const last = /[ \t]*(.*)/sy;
      last.lastIndex = pos;
      match = last.exec(source);
      return res + sep + (match?.[1] ?? "");
    }
    function doubleQuotedValue(source, onError) {
      let res = "";
      for (let i = 1; i < source.length - 1; ++i) {
        const ch = source[i];
        if (ch === "\r" && source[i + 1] === "\n")
          continue;
        if (ch === "\n") {
          const { fold, offset } = foldNewline(source, i);
          res += fold;
          i = offset;
        } else if (ch === "\\") {
          let next = source[++i];
          const cc = escapeCodes[next];
          if (cc)
            res += cc;
          else if (next === "\n") {
            next = source[i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "\r" && source[i + 1] === "\n") {
            next = source[++i + 1];
            while (next === " " || next === "	")
              next = source[++i + 1];
          } else if (next === "x" || next === "u" || next === "U") {
            const length = next === "x" ? 2 : next === "u" ? 4 : 8;
            res += parseCharCode(source, i + 1, length, onError);
            i += length;
          } else {
            const raw = source.substr(i - 1, 2);
            onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
            res += raw;
          }
        } else if (ch === " " || ch === "	") {
          const wsStart = i;
          let next = source[i + 1];
          while (next === " " || next === "	")
            next = source[++i + 1];
          if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
            res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
        } else {
          res += ch;
        }
      }
      if (source[source.length - 1] !== '"' || source.length === 1)
        onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
      return res;
    }
    function foldNewline(source, offset) {
      let fold = "";
      let ch = source[offset + 1];
      while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
        if (ch === "\r" && source[offset + 2] !== "\n")
          break;
        if (ch === "\n")
          fold += "\n";
        offset += 1;
        ch = source[offset + 1];
      }
      if (!fold)
        fold = " ";
      return { fold, offset };
    }
    var escapeCodes = {
      "0": "\0",
      // null character
      a: "\x07",
      // bell character
      b: "\b",
      // backspace
      e: "\x1B",
      // escape character
      f: "\f",
      // form feed
      n: "\n",
      // line feed
      r: "\r",
      // carriage return
      t: "	",
      // horizontal tab
      v: "\v",
      // vertical tab
      N: "\x85",
      // Unicode next line
      _: "\xA0",
      // Unicode non-breaking space
      L: "\u2028",
      // Unicode line separator
      P: "\u2029",
      // Unicode paragraph separator
      " ": " ",
      '"': '"',
      "/": "/",
      "\\": "\\",
      "	": "	"
    };
    function parseCharCode(source, offset, length, onError) {
      const cc = source.substr(offset, length);
      const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
      const code = ok ? parseInt(cc, 16) : NaN;
      try {
        return String.fromCodePoint(code);
      } catch {
        const raw = source.substr(offset - 2, length + 2);
        onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        return raw;
      }
    }
    exports.resolveFlowScalar = resolveFlowScalar;
  }
});

// node_modules/yaml/dist/compose/compose-scalar.js
var require_compose_scalar = __commonJS({
  "node_modules/yaml/dist/compose/compose-scalar.js"(exports) {
    "use strict";
    var identity = require_identity();
    var Scalar = require_Scalar();
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    function composeScalar(ctx, token, tagToken, onError) {
      const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
      const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
      let tag;
      if (ctx.options.stringKeys && ctx.atKey) {
        tag = ctx.schema[identity.SCALAR];
      } else if (tagName)
        tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
      else if (token.type === "scalar")
        tag = findScalarTagByTest(ctx, value, token, onError);
      else
        tag = ctx.schema[identity.SCALAR];
      let scalar;
      try {
        const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
        scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
        scalar = new Scalar.Scalar(value);
      }
      scalar.range = range;
      scalar.source = value;
      if (type)
        scalar.type = type;
      if (tagName)
        scalar.tag = tagName;
      if (tag.format)
        scalar.format = tag.format;
      if (comment)
        scalar.comment = comment;
      return scalar;
    }
    function findScalarTagByName(schema2, value, tagName, tagToken, onError) {
      if (tagName === "!")
        return schema2[identity.SCALAR];
      const matchWithTest = [];
      for (const tag of schema2.tags) {
        if (!tag.collection && tag.tag === tagName) {
          if (tag.default && tag.test)
            matchWithTest.push(tag);
          else
            return tag;
        }
      }
      for (const tag of matchWithTest)
        if (tag.test?.test(value))
          return tag;
      const kt2 = schema2.knownTags[tagName];
      if (kt2 && !kt2.collection) {
        schema2.tags.push(Object.assign({}, kt2, { default: false, test: void 0 }));
        return kt2;
      }
      onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
      return schema2[identity.SCALAR];
    }
    function findScalarTagByTest({ atKey, directives, schema: schema2 }, value, token, onError) {
      const tag = schema2.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema2[identity.SCALAR];
      if (schema2.compat) {
        const compat = schema2.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema2[identity.SCALAR];
        if (tag.tag !== compat.tag) {
          const ts = directives.tagString(tag.tag);
          const cs = directives.tagString(compat.tag);
          const msg = `Value may be parsed as either ${ts} or ${cs}`;
          onError(token, "TAG_RESOLVE_FAILED", msg, true);
        }
      }
      return tag;
    }
    exports.composeScalar = composeScalar;
  }
});

// node_modules/yaml/dist/compose/util-empty-scalar-position.js
var require_util_empty_scalar_position = __commonJS({
  "node_modules/yaml/dist/compose/util-empty-scalar-position.js"(exports) {
    "use strict";
    function emptyScalarPosition(offset, before, pos) {
      if (before) {
        pos ?? (pos = before.length);
        for (let i = pos - 1; i >= 0; --i) {
          let st2 = before[i];
          switch (st2.type) {
            case "space":
            case "comment":
            case "newline":
              offset -= st2.source.length;
              continue;
          }
          st2 = before[++i];
          while (st2?.type === "space") {
            offset += st2.source.length;
            st2 = before[++i];
          }
          break;
        }
      }
      return offset;
    }
    exports.emptyScalarPosition = emptyScalarPosition;
  }
});

// node_modules/yaml/dist/compose/compose-node.js
var require_compose_node = __commonJS({
  "node_modules/yaml/dist/compose/compose-node.js"(exports) {
    "use strict";
    var Alias = require_Alias();
    var identity = require_identity();
    var composeCollection = require_compose_collection();
    var composeScalar = require_compose_scalar();
    var resolveEnd = require_resolve_end();
    var utilEmptyScalarPosition = require_util_empty_scalar_position();
    var CN = { composeNode, composeEmptyNode };
    function composeNode(ctx, token, props, onError) {
      const atKey = ctx.atKey;
      const { spaceBefore, comment, anchor, tag } = props;
      let node;
      let isSrcToken = true;
      switch (token.type) {
        case "alias":
          node = composeAlias(ctx, token, onError);
          if (anchor || tag)
            onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
          break;
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "block-scalar":
          node = composeScalar.composeScalar(ctx, token, tag, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
          break;
        case "block-map":
        case "block-seq":
        case "flow-collection":
          try {
            node = composeCollection.composeCollection(CN, ctx, token, props, onError);
            if (anchor)
              node.anchor = anchor.source.substring(1);
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            onError(token, "RESOURCE_EXHAUSTION", message);
          }
          break;
        default: {
          const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
          onError(token, "UNEXPECTED_TOKEN", message);
          isSrcToken = false;
        }
      }
      node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
      if (anchor && node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
        const msg = "With stringKeys, all keys must be strings";
        onError(tag ?? token, "NON_STRING_KEY", msg);
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        if (token.type === "scalar" && token.source === "")
          node.comment = comment;
        else
          node.commentBefore = comment;
      }
      if (ctx.options.keepSourceTokens && isSrcToken)
        node.srcToken = token;
      return node;
    }
    function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
      const token = {
        type: "scalar",
        offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
        indent: -1,
        source: ""
      };
      const node = composeScalar.composeScalar(ctx, token, tag, onError);
      if (anchor) {
        node.anchor = anchor.source.substring(1);
        if (node.anchor === "")
          onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
      }
      if (spaceBefore)
        node.spaceBefore = true;
      if (comment) {
        node.comment = comment;
        node.range[2] = end;
      }
      return node;
    }
    function composeAlias({ options }, { offset, source, end }, onError) {
      const alias = new Alias.Alias(source.substring(1));
      if (alias.source === "")
        onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
      if (alias.source.endsWith(":"))
        onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
      const valueEnd = offset + source.length;
      const re2 = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
      alias.range = [offset, valueEnd, re2.offset];
      if (re2.comment)
        alias.comment = re2.comment;
      return alias;
    }
    exports.composeEmptyNode = composeEmptyNode;
    exports.composeNode = composeNode;
  }
});

// node_modules/yaml/dist/compose/compose-doc.js
var require_compose_doc = __commonJS({
  "node_modules/yaml/dist/compose/compose-doc.js"(exports) {
    "use strict";
    var Document = require_Document();
    var composeNode = require_compose_node();
    var resolveEnd = require_resolve_end();
    var resolveProps = require_resolve_props();
    function composeDoc(options, directives, { offset, start, value, end }, onError) {
      const opts = Object.assign({ _directives: directives }, options);
      const doc = new Document.Document(void 0, opts);
      const ctx = {
        atKey: false,
        atRoot: true,
        directives: doc.directives,
        options: doc.options,
        schema: doc.schema
      };
      const props = resolveProps.resolveProps(start, {
        indicator: "doc-start",
        next: value ?? end?.[0],
        offset,
        onError,
        parentIndent: 0,
        startOnNewline: true
      });
      if (props.found) {
        doc.directives.docStart = true;
        if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
          onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
      }
      doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
      const contentEnd = doc.contents.range[2];
      const re2 = resolveEnd.resolveEnd(end, contentEnd, false, onError);
      if (re2.comment)
        doc.comment = re2.comment;
      doc.range = [offset, contentEnd, re2.offset];
      return doc;
    }
    exports.composeDoc = composeDoc;
  }
});

// node_modules/yaml/dist/compose/composer.js
var require_composer = __commonJS({
  "node_modules/yaml/dist/compose/composer.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var directives = require_directives();
    var Document = require_Document();
    var errors = require_errors();
    var identity = require_identity();
    var composeDoc = require_compose_doc();
    var resolveEnd = require_resolve_end();
    function getErrorPos(src) {
      if (typeof src === "number")
        return [src, src + 1];
      if (Array.isArray(src))
        return src.length === 2 ? src : [src[0], src[1]];
      const { offset, source } = src;
      return [offset, offset + (typeof source === "string" ? source.length : 1)];
    }
    function parsePrelude(prelude) {
      let comment = "";
      let atComment = false;
      let afterEmptyLine = false;
      for (let i = 0; i < prelude.length; ++i) {
        const source = prelude[i];
        switch (source[0]) {
          case "#":
            comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
            atComment = true;
            afterEmptyLine = false;
            break;
          case "%":
            if (prelude[i + 1]?.[0] !== "#")
              i += 1;
            atComment = false;
            break;
          default:
            if (!atComment)
              afterEmptyLine = true;
            atComment = false;
        }
      }
      return { comment, afterEmptyLine };
    }
    var Composer = class {
      constructor(options = {}) {
        this.doc = null;
        this.atDirectives = false;
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
        this.onError = (source, code, message, warning) => {
          const pos = getErrorPos(source);
          if (warning)
            this.warnings.push(new errors.YAMLWarning(pos, code, message));
          else
            this.errors.push(new errors.YAMLParseError(pos, code, message));
        };
        this.directives = new directives.Directives({ version: options.version || "1.2" });
        this.options = options;
      }
      decorate(doc, afterDoc) {
        const { comment, afterEmptyLine } = parsePrelude(this.prelude);
        if (comment) {
          const dc = doc.contents;
          if (afterDoc) {
            doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
          } else if (afterEmptyLine || doc.directives.docStart || !dc) {
            doc.commentBefore = comment;
          } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
            let it2 = dc.items[0];
            if (identity.isPair(it2))
              it2 = it2.key;
            const cb = it2.commentBefore;
            it2.commentBefore = cb ? `${comment}
${cb}` : comment;
          } else {
            const cb = dc.commentBefore;
            dc.commentBefore = cb ? `${comment}
${cb}` : comment;
          }
        }
        if (afterDoc) {
          for (let i = 0; i < this.errors.length; ++i)
            doc.errors.push(this.errors[i]);
          for (let i = 0; i < this.warnings.length; ++i)
            doc.warnings.push(this.warnings[i]);
        } else {
          doc.errors = this.errors;
          doc.warnings = this.warnings;
        }
        this.prelude = [];
        this.errors = [];
        this.warnings = [];
      }
      /**
       * Current stream status information.
       *
       * Mostly useful at the end of input for an empty stream.
       */
      streamInfo() {
        return {
          comment: parsePrelude(this.prelude).comment,
          directives: this.directives,
          errors: this.errors,
          warnings: this.warnings
        };
      }
      /**
       * Compose tokens into documents.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *compose(tokens, forceDoc = false, endOffset = -1) {
        for (const token of tokens)
          yield* this.next(token);
        yield* this.end(forceDoc, endOffset);
      }
      /** Advance the composer by one CST token. */
      *next(token) {
        if (node_process.env.LOG_STREAM)
          console.dir(token, { depth: null });
        switch (token.type) {
          case "directive":
            this.directives.add(token.source, (offset, message, warning) => {
              const pos = getErrorPos(token);
              pos[0] += offset;
              this.onError(pos, "BAD_DIRECTIVE", message, warning);
            });
            this.prelude.push(token.source);
            this.atDirectives = true;
            break;
          case "document": {
            const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
            if (this.atDirectives && !doc.directives.docStart)
              this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
            this.decorate(doc, false);
            if (this.doc)
              yield this.doc;
            this.doc = doc;
            this.atDirectives = false;
            break;
          }
          case "byte-order-mark":
          case "space":
            break;
          case "comment":
          case "newline":
            this.prelude.push(token.source);
            break;
          case "error": {
            const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
            const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
            if (this.atDirectives || !this.doc)
              this.errors.push(error);
            else
              this.doc.errors.push(error);
            break;
          }
          case "doc-end": {
            if (!this.doc) {
              const msg = "Unexpected doc-end without preceding document";
              this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
              break;
            }
            this.doc.directives.docEnd = true;
            const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
            this.decorate(this.doc, true);
            if (end.comment) {
              const dc = this.doc.comment;
              this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
            }
            this.doc.range[2] = end.offset;
            break;
          }
          default:
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
        }
      }
      /**
       * Call at end of input to yield any remaining document.
       *
       * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
       * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
       */
      *end(forceDoc = false, endOffset = -1) {
        if (this.doc) {
          this.decorate(this.doc, true);
          yield this.doc;
          this.doc = null;
        } else if (forceDoc) {
          const opts = Object.assign({ _directives: this.directives }, this.options);
          const doc = new Document.Document(void 0, opts);
          if (this.atDirectives)
            this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
          doc.range = [0, endOffset, endOffset];
          this.decorate(doc, false);
          yield doc;
        }
      }
    };
    exports.Composer = Composer;
  }
});

// node_modules/yaml/dist/parse/cst-scalar.js
var require_cst_scalar = __commonJS({
  "node_modules/yaml/dist/parse/cst-scalar.js"(exports) {
    "use strict";
    var resolveBlockScalar = require_resolve_block_scalar();
    var resolveFlowScalar = require_resolve_flow_scalar();
    var errors = require_errors();
    var stringifyString = require_stringifyString();
    function resolveAsScalar(token, strict = true, onError) {
      if (token) {
        const _onError = (pos, code, message) => {
          const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
          if (onError)
            onError(offset, code, message);
          else
            throw new errors.YAMLParseError([offset, offset + 1], code, message);
        };
        switch (token.type) {
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
          case "block-scalar":
            return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
        }
      }
      return null;
    }
    function createScalarToken(value, context) {
      const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey,
        indent: indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      const end = context.end ?? [
        { type: "newline", offset: -1, indent, source: "\n" }
      ];
      switch (source[0]) {
        case "|":
        case ">": {
          const he2 = source.indexOf("\n");
          const head = source.substring(0, he2);
          const body = source.substring(he2 + 1) + "\n";
          const props = [
            { type: "block-scalar-header", offset, indent, source: head }
          ];
          if (!addEndtoBlockProps(props, end))
            props.push({ type: "newline", offset: -1, indent, source: "\n" });
          return { type: "block-scalar", offset, indent, props, source: body };
        }
        case '"':
          return { type: "double-quoted-scalar", offset, indent, source, end };
        case "'":
          return { type: "single-quoted-scalar", offset, indent, source, end };
        default:
          return { type: "scalar", offset, indent, source, end };
      }
    }
    function setScalarValue(token, value, context = {}) {
      let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
      let indent = "indent" in token ? token.indent : null;
      if (afterKey && typeof indent === "number")
        indent += 2;
      if (!type)
        switch (token.type) {
          case "single-quoted-scalar":
            type = "QUOTE_SINGLE";
            break;
          case "double-quoted-scalar":
            type = "QUOTE_DOUBLE";
            break;
          case "block-scalar": {
            const header = token.props[0];
            if (header.type !== "block-scalar-header")
              throw new Error("Invalid block scalar header");
            type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
            break;
          }
          default:
            type = "PLAIN";
        }
      const source = stringifyString.stringifyString({ type, value }, {
        implicitKey: implicitKey || indent === null,
        indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
        inFlow,
        options: { blockQuote: true, lineWidth: -1 }
      });
      switch (source[0]) {
        case "|":
        case ">":
          setBlockScalarValue(token, source);
          break;
        case '"':
          setFlowScalarValue(token, source, "double-quoted-scalar");
          break;
        case "'":
          setFlowScalarValue(token, source, "single-quoted-scalar");
          break;
        default:
          setFlowScalarValue(token, source, "scalar");
      }
    }
    function setBlockScalarValue(token, source) {
      const he2 = source.indexOf("\n");
      const head = source.substring(0, he2);
      const body = source.substring(he2 + 1) + "\n";
      if (token.type === "block-scalar") {
        const header = token.props[0];
        if (header.type !== "block-scalar-header")
          throw new Error("Invalid block scalar header");
        header.source = head;
        token.source = body;
      } else {
        const { offset } = token;
        const indent = "indent" in token ? token.indent : -1;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, "end" in token ? token.end : void 0))
          props.push({ type: "newline", offset: -1, indent, source: "\n" });
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type: "block-scalar", indent, props, source: body });
      }
    }
    function addEndtoBlockProps(props, end) {
      if (end)
        for (const st2 of end)
          switch (st2.type) {
            case "space":
            case "comment":
              props.push(st2);
              break;
            case "newline":
              props.push(st2);
              return true;
          }
      return false;
    }
    function setFlowScalarValue(token, source, type) {
      switch (token.type) {
        case "scalar":
        case "double-quoted-scalar":
        case "single-quoted-scalar":
          token.type = type;
          token.source = source;
          break;
        case "block-scalar": {
          const end = token.props.slice(1);
          let oa = source.length;
          if (token.props[0].type === "block-scalar-header")
            oa -= token.props[0].source.length;
          for (const tok of end)
            tok.offset += oa;
          delete token.props;
          Object.assign(token, { type, source, end });
          break;
        }
        case "block-map":
        case "block-seq": {
          const offset = token.offset + source.length;
          const nl = { type: "newline", offset, indent: token.indent, source: "\n" };
          delete token.items;
          Object.assign(token, { type, source, end: [nl] });
          break;
        }
        default: {
          const indent = "indent" in token ? token.indent : -1;
          const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st2) => st2.type === "space" || st2.type === "comment" || st2.type === "newline") : [];
          for (const key of Object.keys(token))
            if (key !== "type" && key !== "offset")
              delete token[key];
          Object.assign(token, { type, indent, source, end });
        }
      }
    }
    exports.createScalarToken = createScalarToken;
    exports.resolveAsScalar = resolveAsScalar;
    exports.setScalarValue = setScalarValue;
  }
});

// node_modules/yaml/dist/parse/cst-stringify.js
var require_cst_stringify = __commonJS({
  "node_modules/yaml/dist/parse/cst-stringify.js"(exports) {
    "use strict";
    var stringify2 = (cst) => "type" in cst ? stringifyToken(cst) : stringifyItem(cst);
    function stringifyToken(token) {
      switch (token.type) {
        case "block-scalar": {
          let res = "";
          for (const tok of token.props)
            res += stringifyToken(tok);
          return res + token.source;
        }
        case "block-map":
        case "block-seq": {
          let res = "";
          for (const item of token.items)
            res += stringifyItem(item);
          return res;
        }
        case "flow-collection": {
          let res = token.start.source;
          for (const item of token.items)
            res += stringifyItem(item);
          for (const st2 of token.end)
            res += st2.source;
          return res;
        }
        case "document": {
          let res = stringifyItem(token);
          if (token.end)
            for (const st2 of token.end)
              res += st2.source;
          return res;
        }
        default: {
          let res = token.source;
          if ("end" in token && token.end)
            for (const st2 of token.end)
              res += st2.source;
          return res;
        }
      }
    }
    function stringifyItem({ start, key, sep, value }) {
      let res = "";
      for (const st2 of start)
        res += st2.source;
      if (key)
        res += stringifyToken(key);
      if (sep)
        for (const st2 of sep)
          res += st2.source;
      if (value)
        res += stringifyToken(value);
      return res;
    }
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/parse/cst-visit.js
var require_cst_visit = __commonJS({
  "node_modules/yaml/dist/parse/cst-visit.js"(exports) {
    "use strict";
    var BREAK = /* @__PURE__ */ Symbol("break visit");
    var SKIP = /* @__PURE__ */ Symbol("skip children");
    var REMOVE = /* @__PURE__ */ Symbol("remove item");
    function visit(cst, visitor) {
      if ("type" in cst && cst.type === "document")
        cst = { start: cst.start, value: cst.value };
      _visit(Object.freeze([]), cst, visitor);
    }
    visit.BREAK = BREAK;
    visit.SKIP = SKIP;
    visit.REMOVE = REMOVE;
    visit.itemAtPath = (cst, path) => {
      let item = cst;
      for (const [field, index] of path) {
        const tok = item?.[field];
        if (tok && "items" in tok) {
          item = tok.items[index];
        } else
          return void 0;
      }
      return item;
    };
    visit.parentCollection = (cst, path) => {
      const parent = visit.itemAtPath(cst, path.slice(0, -1));
      const field = path[path.length - 1][0];
      const coll = parent?.[field];
      if (coll && "items" in coll)
        return coll;
      throw new Error("Parent collection not found");
    };
    function _visit(path, item, visitor) {
      let ctrl = visitor(item, path);
      if (typeof ctrl === "symbol")
        return ctrl;
      for (const field of ["key", "value"]) {
        const token = item[field];
        if (token && "items" in token) {
          for (let i = 0; i < token.items.length; ++i) {
            const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
            if (typeof ci === "number")
              i = ci - 1;
            else if (ci === BREAK)
              return BREAK;
            else if (ci === REMOVE) {
              token.items.splice(i, 1);
              i -= 1;
            }
          }
          if (typeof ctrl === "function" && field === "key")
            ctrl = ctrl(item, path);
        }
      }
      return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
    }
    exports.visit = visit;
  }
});

// node_modules/yaml/dist/parse/cst.js
var require_cst = __commonJS({
  "node_modules/yaml/dist/parse/cst.js"(exports) {
    "use strict";
    var cstScalar = require_cst_scalar();
    var cstStringify = require_cst_stringify();
    var cstVisit = require_cst_visit();
    var BOM = "\uFEFF";
    var DOCUMENT = "";
    var FLOW_END = "";
    var SCALAR = "";
    var isCollection = (token) => !!token && "items" in token;
    var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
    function prettyToken(token) {
      switch (token) {
        case BOM:
          return "<BOM>";
        case DOCUMENT:
          return "<DOC>";
        case FLOW_END:
          return "<FLOW_END>";
        case SCALAR:
          return "<SCALAR>";
        default:
          return JSON.stringify(token);
      }
    }
    function tokenType(source) {
      switch (source) {
        case BOM:
          return "byte-order-mark";
        case DOCUMENT:
          return "doc-mode";
        case FLOW_END:
          return "flow-error-end";
        case SCALAR:
          return "scalar";
        case "---":
          return "doc-start";
        case "...":
          return "doc-end";
        case "":
        case "\n":
        case "\r\n":
          return "newline";
        case "-":
          return "seq-item-ind";
        case "?":
          return "explicit-key-ind";
        case ":":
          return "map-value-ind";
        case "{":
          return "flow-map-start";
        case "}":
          return "flow-map-end";
        case "[":
          return "flow-seq-start";
        case "]":
          return "flow-seq-end";
        case ",":
          return "comma";
      }
      switch (source[0]) {
        case " ":
        case "	":
          return "space";
        case "#":
          return "comment";
        case "%":
          return "directive-line";
        case "*":
          return "alias";
        case "&":
          return "anchor";
        case "!":
          return "tag";
        case "'":
          return "single-quoted-scalar";
        case '"':
          return "double-quoted-scalar";
        case "|":
        case ">":
          return "block-scalar-header";
      }
      return null;
    }
    exports.createScalarToken = cstScalar.createScalarToken;
    exports.resolveAsScalar = cstScalar.resolveAsScalar;
    exports.setScalarValue = cstScalar.setScalarValue;
    exports.stringify = cstStringify.stringify;
    exports.visit = cstVisit.visit;
    exports.BOM = BOM;
    exports.DOCUMENT = DOCUMENT;
    exports.FLOW_END = FLOW_END;
    exports.SCALAR = SCALAR;
    exports.isCollection = isCollection;
    exports.isScalar = isScalar;
    exports.prettyToken = prettyToken;
    exports.tokenType = tokenType;
  }
});

// node_modules/yaml/dist/parse/lexer.js
var require_lexer = __commonJS({
  "node_modules/yaml/dist/parse/lexer.js"(exports) {
    "use strict";
    var cst = require_cst();
    function isEmpty(ch) {
      switch (ch) {
        case void 0:
        case " ":
        case "\n":
        case "\r":
        case "	":
          return true;
        default:
          return false;
      }
    }
    var hexDigits = new Set("0123456789ABCDEFabcdef");
    var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
    var flowIndicatorChars = new Set(",[]{}");
    var invalidAnchorChars = new Set(" ,[]{}\n\r	");
    var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
    var Lexer = class {
      constructor() {
        this.atEnd = false;
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        this.buffer = "";
        this.flowKey = false;
        this.flowLevel = 0;
        this.indentNext = 0;
        this.indentValue = 0;
        this.lineEndPos = null;
        this.next = null;
        this.pos = 0;
      }
      /**
       * Generate YAML tokens from the `source` string. If `incomplete`,
       * a part of the last line may be left as a buffer for the next call.
       *
       * @returns A generator of lexical tokens
       */
      *lex(source, incomplete = false) {
        if (source) {
          if (typeof source !== "string")
            throw TypeError("source is not a string");
          this.buffer = this.buffer ? this.buffer + source : source;
          this.lineEndPos = null;
        }
        this.atEnd = !incomplete;
        let next = this.next ?? "stream";
        while (next && (incomplete || this.hasChars(1)))
          next = yield* this.parseNext(next);
      }
      atLineEnd() {
        let i = this.pos;
        let ch = this.buffer[i];
        while (ch === " " || ch === "	")
          ch = this.buffer[++i];
        if (!ch || ch === "#" || ch === "\n")
          return true;
        if (ch === "\r")
          return this.buffer[i + 1] === "\n";
        return false;
      }
      charAt(n) {
        return this.buffer[this.pos + n];
      }
      continueScalar(offset) {
        let ch = this.buffer[offset];
        if (this.indentNext > 0) {
          let indent = 0;
          while (ch === " ")
            ch = this.buffer[++indent + offset];
          if (ch === "\r") {
            const next = this.buffer[indent + offset + 1];
            if (next === "\n" || !next && !this.atEnd)
              return offset + indent + 1;
          }
          return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
        }
        if (ch === "-" || ch === ".") {
          const dt2 = this.buffer.substr(offset, 3);
          if ((dt2 === "---" || dt2 === "...") && isEmpty(this.buffer[offset + 3]))
            return -1;
        }
        return offset;
      }
      getLine() {
        let end = this.lineEndPos;
        if (typeof end !== "number" || end !== -1 && end < this.pos) {
          end = this.buffer.indexOf("\n", this.pos);
          this.lineEndPos = end;
        }
        if (end === -1)
          return this.atEnd ? this.buffer.substring(this.pos) : null;
        if (this.buffer[end - 1] === "\r")
          end -= 1;
        return this.buffer.substring(this.pos, end);
      }
      hasChars(n) {
        return this.pos + n <= this.buffer.length;
      }
      setNext(state) {
        this.buffer = this.buffer.substring(this.pos);
        this.pos = 0;
        this.lineEndPos = null;
        this.next = state;
        return null;
      }
      peek(n) {
        return this.buffer.substr(this.pos, n);
      }
      *parseNext(next) {
        switch (next) {
          case "stream":
            return yield* this.parseStream();
          case "line-start":
            return yield* this.parseLineStart();
          case "block-start":
            return yield* this.parseBlockStart();
          case "doc":
            return yield* this.parseDocument();
          case "flow":
            return yield* this.parseFlowCollection();
          case "quoted-scalar":
            return yield* this.parseQuotedScalar();
          case "block-scalar":
            return yield* this.parseBlockScalar();
          case "plain-scalar":
            return yield* this.parsePlainScalar();
        }
      }
      *parseStream() {
        let line = this.getLine();
        if (line === null)
          return this.setNext("stream");
        if (line[0] === cst.BOM) {
          yield* this.pushCount(1);
          line = line.substring(1);
        }
        if (line[0] === "%") {
          let dirEnd = line.length;
          let cs = line.indexOf("#");
          while (cs !== -1) {
            const ch = line[cs - 1];
            if (ch === " " || ch === "	") {
              dirEnd = cs - 1;
              break;
            } else {
              cs = line.indexOf("#", cs + 1);
            }
          }
          while (true) {
            const ch = line[dirEnd - 1];
            if (ch === " " || ch === "	")
              dirEnd -= 1;
            else
              break;
          }
          const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
          yield* this.pushCount(line.length - n);
          this.pushNewline();
          return "stream";
        }
        if (this.atLineEnd()) {
          const sp = yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - sp);
          yield* this.pushNewline();
          return "stream";
        }
        yield cst.DOCUMENT;
        return yield* this.parseLineStart();
      }
      *parseLineStart() {
        const ch = this.charAt(0);
        if (!ch && !this.atEnd)
          return this.setNext("line-start");
        if (ch === "-" || ch === ".") {
          if (!this.atEnd && !this.hasChars(4))
            return this.setNext("line-start");
          const s = this.peek(3);
          if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
            yield* this.pushCount(3);
            this.indentValue = 0;
            this.indentNext = 0;
            return s === "---" ? "doc" : "stream";
          }
        }
        this.indentValue = yield* this.pushSpaces(false);
        if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
          this.indentNext = this.indentValue;
        return yield* this.parseBlockStart();
      }
      *parseBlockStart() {
        const [ch0, ch1] = this.peek(2);
        if (!ch1 && !this.atEnd)
          return this.setNext("block-start");
        if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
          const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
          this.indentNext = this.indentValue + 1;
          this.indentValue += n;
          return "block-start";
        }
        return "doc";
      }
      *parseDocument() {
        yield* this.pushSpaces(true);
        const line = this.getLine();
        if (line === null)
          return this.setNext("doc");
        let n = yield* this.pushIndicators();
        switch (line[n]) {
          case "#":
            yield* this.pushCount(line.length - n);
          // fallthrough
          case void 0:
            yield* this.pushNewline();
            return yield* this.parseLineStart();
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel = 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            return "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "doc";
          case '"':
          case "'":
            return yield* this.parseQuotedScalar();
          case "|":
          case ">":
            n += yield* this.parseBlockScalarHeader();
            n += yield* this.pushSpaces(true);
            yield* this.pushCount(line.length - n);
            yield* this.pushNewline();
            return yield* this.parseBlockScalar();
          default:
            return yield* this.parsePlainScalar();
        }
      }
      *parseFlowCollection() {
        let nl, sp;
        let indent = -1;
        do {
          nl = yield* this.pushNewline();
          if (nl > 0) {
            sp = yield* this.pushSpaces(false);
            this.indentValue = indent = sp;
          } else {
            sp = 0;
          }
          sp += yield* this.pushSpaces(true);
        } while (nl + sp > 0);
        const line = this.getLine();
        if (line === null)
          return this.setNext("flow");
        if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
          const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
          if (!atFlowEndMarker) {
            this.flowLevel = 0;
            yield cst.FLOW_END;
            return yield* this.parseLineStart();
          }
        }
        let n = 0;
        while (line[n] === ",") {
          n += yield* this.pushCount(1);
          n += yield* this.pushSpaces(true);
          this.flowKey = false;
        }
        n += yield* this.pushIndicators();
        switch (line[n]) {
          case void 0:
            return "flow";
          case "#":
            yield* this.pushCount(line.length - n);
            return "flow";
          case "{":
          case "[":
            yield* this.pushCount(1);
            this.flowKey = false;
            this.flowLevel += 1;
            return "flow";
          case "}":
          case "]":
            yield* this.pushCount(1);
            this.flowKey = true;
            this.flowLevel -= 1;
            return this.flowLevel ? "flow" : "doc";
          case "*":
            yield* this.pushUntil(isNotAnchorChar);
            return "flow";
          case '"':
          case "'":
            this.flowKey = true;
            return yield* this.parseQuotedScalar();
          case ":": {
            const next = this.charAt(1);
            if (this.flowKey || isEmpty(next) || next === ",") {
              this.flowKey = false;
              yield* this.pushCount(1);
              yield* this.pushSpaces(true);
              return "flow";
            }
          }
          // fallthrough
          default:
            this.flowKey = false;
            return yield* this.parsePlainScalar();
        }
      }
      *parseQuotedScalar() {
        const quote = this.charAt(0);
        let end = this.buffer.indexOf(quote, this.pos + 1);
        if (quote === "'") {
          while (end !== -1 && this.buffer[end + 1] === "'")
            end = this.buffer.indexOf("'", end + 2);
        } else {
          while (end !== -1) {
            let n = 0;
            while (this.buffer[end - 1 - n] === "\\")
              n += 1;
            if (n % 2 === 0)
              break;
            end = this.buffer.indexOf('"', end + 1);
          }
        }
        const qb = this.buffer.substring(0, end);
        let nl = qb.indexOf("\n", this.pos);
        if (nl !== -1) {
          while (nl !== -1) {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = qb.indexOf("\n", cs);
          }
          if (nl !== -1) {
            end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
          }
        }
        if (end === -1) {
          if (!this.atEnd)
            return this.setNext("quoted-scalar");
          end = this.buffer.length;
        }
        yield* this.pushToIndex(end + 1, false);
        return this.flowLevel ? "flow" : "doc";
      }
      *parseBlockScalarHeader() {
        this.blockScalarIndent = -1;
        this.blockScalarKeep = false;
        let i = this.pos;
        while (true) {
          const ch = this.buffer[++i];
          if (ch === "+")
            this.blockScalarKeep = true;
          else if (ch > "0" && ch <= "9")
            this.blockScalarIndent = Number(ch) - 1;
          else if (ch !== "-")
            break;
        }
        return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
      }
      *parseBlockScalar() {
        let nl = this.pos - 1;
        let indent = 0;
        let ch;
        loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case "\n":
              nl = i2;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i2 + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === "\n")
                break;
            }
            // fallthrough
            default:
              break loop;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("block-scalar");
        if (indent >= this.indentNext) {
          if (this.blockScalarIndent === -1)
            this.indentNext = indent;
          else {
            this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
          }
          do {
            const cs = this.continueScalar(nl + 1);
            if (cs === -1)
              break;
            nl = this.buffer.indexOf("\n", cs);
          } while (nl !== -1);
          if (nl === -1) {
            if (!this.atEnd)
              return this.setNext("block-scalar");
            nl = this.buffer.length;
          }
        }
        let i = nl + 1;
        ch = this.buffer[i];
        while (ch === " ")
          ch = this.buffer[++i];
        if (ch === "	") {
          while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
            ch = this.buffer[++i];
          nl = i - 1;
        } else if (!this.blockScalarKeep) {
          do {
            let i2 = nl - 1;
            let ch2 = this.buffer[i2];
            if (ch2 === "\r")
              ch2 = this.buffer[--i2];
            const lastChar = i2;
            while (ch2 === " ")
              ch2 = this.buffer[--i2];
            if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
              nl = i2;
            else
              break;
          } while (true);
        }
        yield cst.SCALAR;
        yield* this.pushToIndex(nl + 1, true);
        return yield* this.parseLineStart();
      }
      *parsePlainScalar() {
        const inFlow = this.flowLevel > 0;
        let end = this.pos - 1;
        let i = this.pos - 1;
        let ch;
        while (ch = this.buffer[++i]) {
          if (ch === ":") {
            const next = this.buffer[i + 1];
            if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
              break;
            end = i;
          } else if (isEmpty(ch)) {
            let next = this.buffer[i + 1];
            if (ch === "\r") {
              if (next === "\n") {
                i += 1;
                ch = "\n";
                next = this.buffer[i + 1];
              } else
                end = i;
            }
            if (next === "#" || inFlow && flowIndicatorChars.has(next))
              break;
            if (ch === "\n") {
              const cs = this.continueScalar(i + 1);
              if (cs === -1)
                break;
              i = Math.max(i, cs - 2);
            }
          } else {
            if (inFlow && flowIndicatorChars.has(ch))
              break;
            end = i;
          }
        }
        if (!ch && !this.atEnd)
          return this.setNext("plain-scalar");
        yield cst.SCALAR;
        yield* this.pushToIndex(end + 1, true);
        return inFlow ? "flow" : "doc";
      }
      *pushCount(n) {
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos += n;
          return n;
        }
        return 0;
      }
      *pushToIndex(i, allowEmpty) {
        const s = this.buffer.slice(this.pos, i);
        if (s) {
          yield s;
          this.pos += s.length;
          return s.length;
        } else if (allowEmpty)
          yield "";
        return 0;
      }
      *pushIndicators() {
        let n = 0;
        loop: while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            // this is an error
            case "?":
            // this is an error outside flow collections
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
        return n;
      }
      *pushTag() {
        if (this.charAt(1) === "<") {
          let i = this.pos + 2;
          let ch = this.buffer[i];
          while (!isEmpty(ch) && ch !== ">")
            ch = this.buffer[++i];
          return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
        } else {
          let i = this.pos + 1;
          let ch = this.buffer[i];
          while (ch) {
            if (tagChars.has(ch))
              ch = this.buffer[++i];
            else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
              ch = this.buffer[i += 3];
            } else
              break;
          }
          return yield* this.pushToIndex(i, false);
        }
      }
      *pushNewline() {
        const ch = this.buffer[this.pos];
        if (ch === "\n")
          return yield* this.pushCount(1);
        else if (ch === "\r" && this.charAt(1) === "\n")
          return yield* this.pushCount(2);
        else
          return 0;
      }
      *pushSpaces(allowTabs) {
        let i = this.pos - 1;
        let ch;
        do {
          ch = this.buffer[++i];
        } while (ch === " " || allowTabs && ch === "	");
        const n = i - this.pos;
        if (n > 0) {
          yield this.buffer.substr(this.pos, n);
          this.pos = i;
        }
        return n;
      }
      *pushUntil(test) {
        let i = this.pos;
        let ch = this.buffer[i];
        while (!test(ch))
          ch = this.buffer[++i];
        return yield* this.pushToIndex(i, false);
      }
    };
    exports.Lexer = Lexer;
  }
});

// node_modules/yaml/dist/parse/line-counter.js
var require_line_counter = __commonJS({
  "node_modules/yaml/dist/parse/line-counter.js"(exports) {
    "use strict";
    var LineCounter = class {
      constructor() {
        this.lineStarts = [];
        this.addNewLine = (offset) => this.lineStarts.push(offset);
        this.linePos = (offset) => {
          let low = 0;
          let high = this.lineStarts.length;
          while (low < high) {
            const mid = low + high >> 1;
            if (this.lineStarts[mid] < offset)
              low = mid + 1;
            else
              high = mid;
          }
          if (this.lineStarts[low] === offset)
            return { line: low + 1, col: 1 };
          if (low === 0)
            return { line: 0, col: offset };
          const start = this.lineStarts[low - 1];
          return { line: low, col: offset - start + 1 };
        };
      }
    };
    exports.LineCounter = LineCounter;
  }
});

// node_modules/yaml/dist/parse/parser.js
var require_parser = __commonJS({
  "node_modules/yaml/dist/parse/parser.js"(exports) {
    "use strict";
    var node_process = __require("process");
    var cst = require_cst();
    var lexer = require_lexer();
    function includesToken(list, type) {
      for (let i = 0; i < list.length; ++i)
        if (list[i].type === type)
          return true;
      return false;
    }
    function findNonEmptyIndex(list) {
      for (let i = 0; i < list.length; ++i) {
        switch (list[i].type) {
          case "space":
          case "comment":
          case "newline":
            break;
          default:
            return i;
        }
      }
      return -1;
    }
    function isFlowToken(token) {
      switch (token?.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
        case "flow-collection":
          return true;
        default:
          return false;
      }
    }
    function getPrevProps(parent) {
      switch (parent.type) {
        case "document":
          return parent.start;
        case "block-map": {
          const it2 = parent.items[parent.items.length - 1];
          return it2.sep ?? it2.start;
        }
        case "block-seq":
          return parent.items[parent.items.length - 1].start;
        /* istanbul ignore next should not happen */
        default:
          return [];
      }
    }
    function getFirstKeyStartProps(prev) {
      if (prev.length === 0)
        return [];
      let i = prev.length;
      loop: while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
      while (prev[++i]?.type === "space") {
      }
      return prev.splice(i, prev.length);
    }
    function arrayPushArray(target, source) {
      if (source.length < 1e5)
        Array.prototype.push.apply(target, source);
      else
        for (let i = 0; i < source.length; ++i)
          target.push(source[i]);
    }
    function fixFlowSeqItems(fc) {
      if (fc.start.type === "flow-seq-start") {
        for (const it2 of fc.items) {
          if (it2.sep && !it2.value && !includesToken(it2.start, "explicit-key-ind") && !includesToken(it2.sep, "map-value-ind")) {
            if (it2.key)
              it2.value = it2.key;
            delete it2.key;
            if (isFlowToken(it2.value)) {
              if (it2.value.end)
                arrayPushArray(it2.value.end, it2.sep);
              else
                it2.value.end = it2.sep;
            } else
              arrayPushArray(it2.start, it2.sep);
            delete it2.sep;
          }
        }
      }
    }
    var Parser = class {
      /**
       * @param onNewLine - If defined, called separately with the start position of
       *   each new line (in `parse()`, including the start of input).
       */
      constructor(onNewLine) {
        this.atNewLine = true;
        this.atScalar = false;
        this.indent = 0;
        this.offset = 0;
        this.onKeyLine = false;
        this.stack = [];
        this.source = "";
        this.type = "";
        this.lexer = new lexer.Lexer();
        this.onNewLine = onNewLine;
      }
      /**
       * Parse `source` as a YAML stream.
       * If `incomplete`, a part of the last line may be left as a buffer for the next call.
       *
       * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
       *
       * @returns A generator of tokens representing each directive, document, and other structure.
       */
      *parse(source, incomplete = false) {
        if (this.onNewLine && this.offset === 0)
          this.onNewLine(0);
        for (const lexeme of this.lexer.lex(source, incomplete))
          yield* this.next(lexeme);
        if (!incomplete)
          yield* this.end();
      }
      /**
       * Advance the parser by the `source` of one lexical token.
       */
      *next(source) {
        this.source = source;
        if (node_process.env.LOG_TOKENS)
          console.log("|", cst.prettyToken(source));
        if (this.atScalar) {
          this.atScalar = false;
          yield* this.step();
          this.offset += source.length;
          return;
        }
        const type = cst.tokenType(source);
        if (!type) {
          const message = `Not a YAML token: ${source}`;
          yield* this.pop({ type: "error", offset: this.offset, message, source });
          this.offset += source.length;
        } else if (type === "scalar") {
          this.atNewLine = false;
          this.atScalar = true;
          this.type = "scalar";
        } else {
          this.type = type;
          yield* this.step();
          switch (type) {
            case "newline":
              this.atNewLine = true;
              this.indent = 0;
              if (this.onNewLine)
                this.onNewLine(this.offset + source.length);
              break;
            case "space":
              if (this.atNewLine && source[0] === " ")
                this.indent += source.length;
              break;
            case "explicit-key-ind":
            case "map-value-ind":
            case "seq-item-ind":
              if (this.atNewLine)
                this.indent += source.length;
              break;
            case "doc-mode":
            case "flow-error-end":
              return;
            default:
              this.atNewLine = false;
          }
          this.offset += source.length;
        }
      }
      /** Call at end of input to push out any remaining constructions */
      *end() {
        while (this.stack.length > 0)
          yield* this.pop();
      }
      get sourceToken() {
        const st2 = {
          type: this.type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
        return st2;
      }
      *step() {
        const top = this.peek(1);
        if (this.type === "doc-end" && top?.type !== "doc-end") {
          while (this.stack.length > 0)
            yield* this.pop();
          this.stack.push({
            type: "doc-end",
            offset: this.offset,
            source: this.source
          });
          return;
        }
        if (!top)
          return yield* this.stream();
        switch (top.type) {
          case "document":
            return yield* this.document(top);
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return yield* this.scalar(top);
          case "block-scalar":
            return yield* this.blockScalar(top);
          case "block-map":
            return yield* this.blockMap(top);
          case "block-seq":
            return yield* this.blockSequence(top);
          case "flow-collection":
            return yield* this.flowCollection(top);
          case "doc-end":
            return yield* this.documentEnd(top);
        }
        yield* this.pop();
      }
      peek(n) {
        return this.stack[this.stack.length - n];
      }
      *pop(error) {
        const token = error ?? this.stack.pop();
        if (!token) {
          const message = "Tried to pop an empty stack";
          yield { type: "error", offset: this.offset, source: "", message };
        } else if (this.stack.length === 0) {
          yield token;
        } else {
          const top = this.peek(1);
          if (token.type === "block-scalar") {
            token.indent = "indent" in top ? top.indent : 0;
          } else if (token.type === "flow-collection" && top.type === "document") {
            token.indent = 0;
          }
          if (token.type === "flow-collection")
            fixFlowSeqItems(token);
          switch (top.type) {
            case "document":
              top.value = token;
              break;
            case "block-scalar":
              top.props.push(token);
              break;
            case "block-map": {
              const it2 = top.items[top.items.length - 1];
              if (it2.value) {
                top.items.push({ start: [], key: token, sep: [] });
                this.onKeyLine = true;
                return;
              } else if (it2.sep) {
                it2.value = token;
              } else {
                Object.assign(it2, { key: token, sep: [] });
                this.onKeyLine = !it2.explicitKey;
                return;
              }
              break;
            }
            case "block-seq": {
              const it2 = top.items[top.items.length - 1];
              if (it2.value)
                top.items.push({ start: [], value: token });
              else
                it2.value = token;
              break;
            }
            case "flow-collection": {
              const it2 = top.items[top.items.length - 1];
              if (!it2 || it2.value)
                top.items.push({ start: [], key: token, sep: [] });
              else if (it2.sep)
                it2.value = token;
              else
                Object.assign(it2, { key: token, sep: [] });
              return;
            }
            /* istanbul ignore next should not happen */
            default:
              yield* this.pop();
              yield* this.pop(token);
          }
          if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
            const last = token.items[token.items.length - 1];
            if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st2) => st2.type !== "comment" || st2.indent < token.indent))) {
              if (top.type === "document")
                top.end = last.start;
              else
                top.items.push({ start: last.start });
              token.items.splice(-1, 1);
            }
          }
        }
      }
      *stream() {
        switch (this.type) {
          case "directive-line":
            yield { type: "directive", offset: this.offset, source: this.source };
            return;
          case "byte-order-mark":
          case "space":
          case "comment":
          case "newline":
            yield this.sourceToken;
            return;
          case "doc-mode":
          case "doc-start": {
            const doc = {
              type: "document",
              offset: this.offset,
              start: []
            };
            if (this.type === "doc-start")
              doc.start.push(this.sourceToken);
            this.stack.push(doc);
            return;
          }
        }
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML stream`,
          source: this.source
        };
      }
      *document(doc) {
        if (doc.value)
          return yield* this.lineEnd(doc);
        switch (this.type) {
          case "doc-start": {
            if (findNonEmptyIndex(doc.start) !== -1) {
              yield* this.pop();
              yield* this.step();
            } else
              doc.start.push(this.sourceToken);
            return;
          }
          case "anchor":
          case "tag":
          case "space":
          case "comment":
          case "newline":
            doc.start.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(doc);
        if (bv)
          this.stack.push(bv);
        else {
          yield {
            type: "error",
            offset: this.offset,
            message: `Unexpected ${this.type} token in YAML document`,
            source: this.source
          };
        }
      }
      *scalar(scalar) {
        if (this.type === "map-value-ind") {
          const prev = getPrevProps(this.peek(2));
          const start = getFirstKeyStartProps(prev);
          let sep;
          if (scalar.end) {
            sep = scalar.end;
            sep.push(this.sourceToken);
            delete scalar.end;
          } else
            sep = [this.sourceToken];
          const map = {
            type: "block-map",
            offset: scalar.offset,
            indent: scalar.indent,
            items: [{ start, key: scalar, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else
          yield* this.lineEnd(scalar);
      }
      *blockScalar(scalar) {
        switch (this.type) {
          case "space":
          case "comment":
          case "newline":
            scalar.props.push(this.sourceToken);
            return;
          case "scalar":
            scalar.source = this.source;
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine) {
              let nl = this.source.indexOf("\n") + 1;
              while (nl !== 0) {
                this.onNewLine(this.offset + nl);
                nl = this.source.indexOf("\n", nl) + 1;
              }
            }
            yield* this.pop();
            break;
          /* istanbul ignore next should not happen */
          default:
            yield* this.pop();
            yield* this.step();
        }
      }
      *blockMap(map) {
        const it2 = map.items[map.items.length - 1];
        switch (this.type) {
          case "newline":
            this.onKeyLine = false;
            if (it2.value) {
              const end = "end" in it2.value ? it2.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                map.items.push({ start: [this.sourceToken] });
            } else if (it2.sep) {
              it2.sep.push(this.sourceToken);
            } else {
              it2.start.push(this.sourceToken);
            }
            return;
          case "space":
          case "comment":
            if (it2.value) {
              map.items.push({ start: [this.sourceToken] });
            } else if (it2.sep) {
              it2.sep.push(this.sourceToken);
            } else {
              if (this.atIndentedComment(it2.start, map.indent)) {
                const prev = map.items[map.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it2.start);
                  end.push(this.sourceToken);
                  map.items.pop();
                  return;
                }
              }
              it2.start.push(this.sourceToken);
            }
            return;
        }
        if (this.indent >= map.indent) {
          const atMapIndent = !this.onKeyLine && this.indent === map.indent;
          const atNextItem = atMapIndent && (it2.sep || it2.explicitKey) && this.type !== "seq-item-ind";
          let start = [];
          if (atNextItem && it2.sep && !it2.value) {
            const nl = [];
            for (let i = 0; i < it2.sep.length; ++i) {
              const st2 = it2.sep[i];
              switch (st2.type) {
                case "newline":
                  nl.push(i);
                  break;
                case "space":
                  break;
                case "comment":
                  if (st2.indent > map.indent)
                    nl.length = 0;
                  break;
                default:
                  nl.length = 0;
              }
            }
            if (nl.length >= 2)
              start = it2.sep.splice(nl[1]);
          }
          switch (this.type) {
            case "anchor":
            case "tag":
              if (atNextItem || it2.value) {
                start.push(this.sourceToken);
                map.items.push({ start });
                this.onKeyLine = true;
              } else if (it2.sep) {
                it2.sep.push(this.sourceToken);
              } else {
                it2.start.push(this.sourceToken);
              }
              return;
            case "explicit-key-ind":
              if (!it2.sep && !it2.explicitKey) {
                it2.start.push(this.sourceToken);
                it2.explicitKey = true;
              } else if (atNextItem || it2.value) {
                start.push(this.sourceToken);
                map.items.push({ start, explicitKey: true });
              } else {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [this.sourceToken], explicitKey: true }]
                });
              }
              this.onKeyLine = true;
              return;
            case "map-value-ind":
              if (it2.explicitKey) {
                if (!it2.sep) {
                  if (includesToken(it2.start, "newline")) {
                    Object.assign(it2, { key: null, sep: [this.sourceToken] });
                  } else {
                    const start2 = getFirstKeyStartProps(it2.start);
                    this.stack.push({
                      type: "block-map",
                      offset: this.offset,
                      indent: this.indent,
                      items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                    });
                  }
                } else if (it2.value) {
                  map.items.push({ start: [], key: null, sep: [this.sourceToken] });
                } else if (includesToken(it2.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                } else if (isFlowToken(it2.key) && !includesToken(it2.sep, "newline")) {
                  const start2 = getFirstKeyStartProps(it2.start);
                  const key = it2.key;
                  const sep = it2.sep;
                  sep.push(this.sourceToken);
                  delete it2.key;
                  delete it2.sep;
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: start2, key, sep }]
                  });
                } else if (start.length > 0) {
                  it2.sep = it2.sep.concat(start, this.sourceToken);
                } else {
                  it2.sep.push(this.sourceToken);
                }
              } else {
                if (!it2.sep) {
                  Object.assign(it2, { key: null, sep: [this.sourceToken] });
                } else if (it2.value || atNextItem) {
                  map.items.push({ start, key: null, sep: [this.sourceToken] });
                } else if (includesToken(it2.sep, "map-value-ind")) {
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start: [], key: null, sep: [this.sourceToken] }]
                  });
                } else {
                  it2.sep.push(this.sourceToken);
                }
              }
              this.onKeyLine = true;
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (atNextItem || it2.value) {
                map.items.push({ start, key: fs, sep: [] });
                this.onKeyLine = true;
              } else if (it2.sep) {
                this.stack.push(fs);
              } else {
                Object.assign(it2, { key: fs, sep: [] });
                this.onKeyLine = true;
              }
              return;
            }
            default: {
              const bv = this.startBlockValue(map);
              if (bv) {
                if (bv.type === "block-seq") {
                  if (!it2.explicitKey && it2.sep && !includesToken(it2.sep, "newline")) {
                    yield* this.pop({
                      type: "error",
                      offset: this.offset,
                      message: "Unexpected block-seq-ind on same line with key",
                      source: this.source
                    });
                    return;
                  }
                } else if (atMapIndent) {
                  map.items.push({ start });
                }
                this.stack.push(bv);
                return;
              }
            }
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *blockSequence(seq) {
        const it2 = seq.items[seq.items.length - 1];
        switch (this.type) {
          case "newline":
            if (it2.value) {
              const end = "end" in it2.value ? it2.value.end : void 0;
              const last = Array.isArray(end) ? end[end.length - 1] : void 0;
              if (last?.type === "comment")
                end?.push(this.sourceToken);
              else
                seq.items.push({ start: [this.sourceToken] });
            } else
              it2.start.push(this.sourceToken);
            return;
          case "space":
          case "comment":
            if (it2.value)
              seq.items.push({ start: [this.sourceToken] });
            else {
              if (this.atIndentedComment(it2.start, seq.indent)) {
                const prev = seq.items[seq.items.length - 2];
                const end = prev?.value?.end;
                if (Array.isArray(end)) {
                  arrayPushArray(end, it2.start);
                  end.push(this.sourceToken);
                  seq.items.pop();
                  return;
                }
              }
              it2.start.push(this.sourceToken);
            }
            return;
          case "anchor":
          case "tag":
            if (it2.value || this.indent <= seq.indent)
              break;
            it2.start.push(this.sourceToken);
            return;
          case "seq-item-ind":
            if (this.indent !== seq.indent)
              break;
            if (it2.value || includesToken(it2.start, "seq-item-ind"))
              seq.items.push({ start: [this.sourceToken] });
            else
              it2.start.push(this.sourceToken);
            return;
        }
        if (this.indent > seq.indent) {
          const bv = this.startBlockValue(seq);
          if (bv) {
            this.stack.push(bv);
            return;
          }
        }
        yield* this.pop();
        yield* this.step();
      }
      *flowCollection(fc) {
        const it2 = fc.items[fc.items.length - 1];
        if (this.type === "flow-error-end") {
          let top;
          do {
            yield* this.pop();
            top = this.peek(1);
          } while (top?.type === "flow-collection");
        } else if (fc.end.length === 0) {
          switch (this.type) {
            case "comma":
            case "explicit-key-ind":
              if (!it2 || it2.sep)
                fc.items.push({ start: [this.sourceToken] });
              else
                it2.start.push(this.sourceToken);
              return;
            case "map-value-ind":
              if (!it2 || it2.value)
                fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
              else if (it2.sep)
                it2.sep.push(this.sourceToken);
              else
                Object.assign(it2, { key: null, sep: [this.sourceToken] });
              return;
            case "space":
            case "comment":
            case "newline":
            case "anchor":
            case "tag":
              if (!it2 || it2.value)
                fc.items.push({ start: [this.sourceToken] });
              else if (it2.sep)
                it2.sep.push(this.sourceToken);
              else
                it2.start.push(this.sourceToken);
              return;
            case "alias":
            case "scalar":
            case "single-quoted-scalar":
            case "double-quoted-scalar": {
              const fs = this.flowScalar(this.type);
              if (!it2 || it2.value)
                fc.items.push({ start: [], key: fs, sep: [] });
              else if (it2.sep)
                this.stack.push(fs);
              else
                Object.assign(it2, { key: fs, sep: [] });
              return;
            }
            case "flow-map-end":
            case "flow-seq-end":
              fc.end.push(this.sourceToken);
              return;
          }
          const bv = this.startBlockValue(fc);
          if (bv)
            this.stack.push(bv);
          else {
            yield* this.pop();
            yield* this.step();
          }
        } else {
          const parent = this.peek(2);
          if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
            yield* this.pop();
            yield* this.step();
          } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            fixFlowSeqItems(fc);
            const sep = fc.end.splice(1, fc.end.length);
            sep.push(this.sourceToken);
            const map = {
              type: "block-map",
              offset: fc.offset,
              indent: fc.indent,
              items: [{ start, key: fc, sep }]
            };
            this.onKeyLine = true;
            this.stack[this.stack.length - 1] = map;
          } else {
            yield* this.lineEnd(fc);
          }
        }
      }
      flowScalar(type) {
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        return {
          type,
          offset: this.offset,
          indent: this.indent,
          source: this.source
        };
      }
      startBlockValue(parent) {
        switch (this.type) {
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar":
            return this.flowScalar(this.type);
          case "block-scalar-header":
            return {
              type: "block-scalar",
              offset: this.offset,
              indent: this.indent,
              props: [this.sourceToken],
              source: ""
            };
          case "flow-map-start":
          case "flow-seq-start":
            return {
              type: "flow-collection",
              offset: this.offset,
              indent: this.indent,
              start: this.sourceToken,
              items: [],
              end: []
            };
          case "seq-item-ind":
            return {
              type: "block-seq",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken] }]
            };
          case "explicit-key-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            start.push(this.sourceToken);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, explicitKey: true }]
            };
          }
          case "map-value-ind": {
            this.onKeyLine = true;
            const prev = getPrevProps(parent);
            const start = getFirstKeyStartProps(prev);
            return {
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start, key: null, sep: [this.sourceToken] }]
            };
          }
        }
        return null;
      }
      atIndentedComment(start, indent) {
        if (this.type !== "comment")
          return false;
        if (this.indent <= indent)
          return false;
        return start.every((st2) => st2.type === "newline" || st2.type === "space");
      }
      *documentEnd(docEnd) {
        if (this.type !== "doc-mode") {
          if (docEnd.end)
            docEnd.end.push(this.sourceToken);
          else
            docEnd.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
        }
      }
      *lineEnd(token) {
        switch (this.type) {
          case "comma":
          case "doc-start":
          case "doc-end":
          case "flow-seq-end":
          case "flow-map-end":
          case "map-value-ind":
            yield* this.pop();
            yield* this.step();
            break;
          case "newline":
            this.onKeyLine = false;
          // fallthrough
          case "space":
          case "comment":
          default:
            if (token.end)
              token.end.push(this.sourceToken);
            else
              token.end = [this.sourceToken];
            if (this.type === "newline")
              yield* this.pop();
        }
      }
    };
    exports.Parser = Parser;
  }
});

// node_modules/yaml/dist/public-api.js
var require_public_api = __commonJS({
  "node_modules/yaml/dist/public-api.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var errors = require_errors();
    var log = require_log();
    var identity = require_identity();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    function parseOptions(options) {
      const prettyErrors = options.prettyErrors !== false;
      const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter() || null;
      return { lineCounter: lineCounter$1, prettyErrors };
    }
    function parseAllDocuments(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      const docs = Array.from(composer$1.compose(parser$1.parse(source)));
      if (prettyErrors && lineCounter2)
        for (const doc of docs) {
          doc.errors.forEach(errors.prettifyError(source, lineCounter2));
          doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
        }
      if (docs.length > 0)
        return docs;
      return Object.assign([], { empty: true }, composer$1.streamInfo());
    }
    function parseDocument(source, options = {}) {
      const { lineCounter: lineCounter2, prettyErrors } = parseOptions(options);
      const parser$1 = new parser.Parser(lineCounter2?.addNewLine);
      const composer$1 = new composer.Composer(options);
      let doc = null;
      for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
        if (!doc)
          doc = _doc;
        else if (doc.options.logLevel !== "silent") {
          doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
          break;
        }
      }
      if (prettyErrors && lineCounter2) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter2));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter2));
      }
      return doc;
    }
    function parse3(src, reviver, options) {
      let _reviver = void 0;
      if (typeof reviver === "function") {
        _reviver = reviver;
      } else if (options === void 0 && reviver && typeof reviver === "object") {
        options = reviver;
      }
      const doc = parseDocument(src, options);
      if (!doc)
        return null;
      doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
      if (doc.errors.length > 0) {
        if (doc.options.logLevel !== "silent")
          throw doc.errors[0];
        else
          doc.errors = [];
      }
      return doc.toJS(Object.assign({ reviver: _reviver }, options));
    }
    function stringify2(value, replacer, options) {
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === void 0 && replacer) {
        options = replacer;
      }
      if (typeof options === "string")
        options = options.length;
      if (typeof options === "number") {
        const indent = Math.round(options);
        options = indent < 1 ? void 0 : indent > 8 ? { indent: 8 } : { indent };
      }
      if (value === void 0) {
        const { keepUndefined } = options ?? replacer ?? {};
        if (!keepUndefined)
          return void 0;
      }
      if (identity.isDocument(value) && !_replacer)
        return value.toString(options);
      return new Document.Document(value, _replacer, options).toString(options);
    }
    exports.parse = parse3;
    exports.parseAllDocuments = parseAllDocuments;
    exports.parseDocument = parseDocument;
    exports.stringify = stringify2;
  }
});

// node_modules/yaml/dist/index.js
var require_dist = __commonJS({
  "node_modules/yaml/dist/index.js"(exports) {
    "use strict";
    var composer = require_composer();
    var Document = require_Document();
    var Schema = require_Schema();
    var errors = require_errors();
    var Alias = require_Alias();
    var identity = require_identity();
    var Pair = require_Pair();
    var Scalar = require_Scalar();
    var YAMLMap = require_YAMLMap();
    var YAMLSeq = require_YAMLSeq();
    var cst = require_cst();
    var lexer = require_lexer();
    var lineCounter = require_line_counter();
    var parser = require_parser();
    var publicApi = require_public_api();
    var visit = require_visit();
    exports.Composer = composer.Composer;
    exports.Document = Document.Document;
    exports.Schema = Schema.Schema;
    exports.YAMLError = errors.YAMLError;
    exports.YAMLParseError = errors.YAMLParseError;
    exports.YAMLWarning = errors.YAMLWarning;
    exports.Alias = Alias.Alias;
    exports.isAlias = identity.isAlias;
    exports.isCollection = identity.isCollection;
    exports.isDocument = identity.isDocument;
    exports.isMap = identity.isMap;
    exports.isNode = identity.isNode;
    exports.isPair = identity.isPair;
    exports.isScalar = identity.isScalar;
    exports.isSeq = identity.isSeq;
    exports.Pair = Pair.Pair;
    exports.Scalar = Scalar.Scalar;
    exports.YAMLMap = YAMLMap.YAMLMap;
    exports.YAMLSeq = YAMLSeq.YAMLSeq;
    exports.CST = cst;
    exports.Lexer = lexer.Lexer;
    exports.LineCounter = lineCounter.LineCounter;
    exports.Parser = parser.Parser;
    exports.parse = publicApi.parse;
    exports.parseAllDocuments = publicApi.parseAllDocuments;
    exports.parseDocument = publicApi.parseDocument;
    exports.stringify = publicApi.stringify;
    exports.visit = visit.visit;
    exports.visitAsync = visit.visitAsync;
  }
});

// src/core/levels.ts
function rank(level) {
  return LEVELS.indexOf(level);
}
function isLevel(value) {
  return typeof value === "string" && LEVELS.includes(value);
}
function levelFromLabels(labels) {
  const found = labels.filter((l3) => l3.startsWith(LABEL_PREFIX)).map((l3) => l3.slice(LABEL_PREFIX.length)).filter(isLevel);
  if (found.length === 0) return void 0;
  const assessed = found.filter((l3) => l3 !== "exempt");
  if (assessed.length === 0) return "exempt";
  return assessed.reduce((a, b2) => rank(b2) > rank(a) ? b2 : a);
}
var LEVELS, LEVEL_SPECS, LABEL_PREFIX;
var init_levels = __esm({
  "src/core/levels.ts"() {
    "use strict";
    LEVELS = ["exempt", "light", "medium", "comprehensive"];
    LEVEL_SPECS = {
      light: {
        mcq: 1,
        explain: 1,
        debug: 0,
        passMark: 0.7,
        minExplanationChars: 40,
        maxConcepts: 2,
        timeLimitMin: 10,
        description: "Basic conceptual understanding"
      },
      medium: {
        mcq: 2,
        explain: 1,
        debug: 0,
        passMark: 0.8,
        minExplanationChars: 120,
        maxConcepts: 3,
        timeLimitMin: 20,
        description: "Explain implementation and architectural decisions"
      },
      comprehensive: {
        mcq: 2,
        explain: 1,
        debug: 1,
        passMark: 0.85,
        minExplanationChars: 250,
        maxConcepts: 4,
        timeLimitMin: 30,
        description: "Deep understanding, debugging and practical exercises"
      }
    };
    LABEL_PREFIX = "learning:";
  }
});

// src/core/policy.ts
import { existsSync, readFileSync } from "node:fs";
import { join, matchesGlob } from "node:path";
function parsePolicy(text) {
  const raw = (0, import_yaml.parse)(text) ?? {};
  const policy = { ...DEFAULT_POLICY, minExplanationChars: {} };
  if (typeof raw.allowExempt === "boolean") policy.allowExempt = raw.allowExempt;
  if (raw.defaultLevel !== void 0) {
    if (!isLevel(raw.defaultLevel)) throw new Error(`policy.defaultLevel is not a level: ${String(raw.defaultLevel)}`);
    policy.defaultLevel = raw.defaultLevel;
  }
  const min = raw.minExplanationChars;
  if (min && typeof min === "object") {
    for (const [k, v2] of Object.entries(min)) {
      if (isLevel(k) && k !== "exempt" && typeof v2 === "number") policy.minExplanationChars[k] = v2;
    }
  }
  for (const key of ["paths", "ignorePaths"]) {
    const v2 = raw[key];
    if (v2 === void 0 || v2 === null) continue;
    const list = typeof v2 === "string" ? [v2] : v2;
    if (!Array.isArray(list) || list.some((x) => typeof x !== "string" || !x.trim())) throw new Error(`policy.${key} must be a glob or a list of globs`);
    if (list.length) policy[key] = list.map((x) => x.trim().replace(/^\.?\//, ""));
  }
  return policy;
}
function globMatch(file, glob) {
  if (matchesGlob(file, glob)) return true;
  if (!glob.includes("**")) return false;
  const hidden = file.split("/").map((seg) => seg.startsWith(".") ? `\0${seg.slice(1)}` : seg).join("/");
  return matchesGlob(hidden, glob);
}
function inScope(policy, file) {
  if (file === STATE_DIR || file.startsWith(`${STATE_DIR}/`)) return false;
  if (policy.paths?.length && !policy.paths.some((g) => globMatch(file, g))) return false;
  return !policy.ignorePaths?.some((g) => globMatch(file, g));
}
function filterDiff(diff, policy) {
  const blocks = diff.split(/^(?=diff --git )/m).filter((b2) => b2.startsWith("diff --git "));
  const files = [], skipped = [], kept = [];
  for (const b2 of blocks) {
    const head = b2.slice(0, b2.indexOf("\n") === -1 ? void 0 : b2.indexOf("\n"));
    const m = head.match(/^diff --git a\/(.+) b\/(.+)$/);
    const plus = b2.match(/^\+\+\+ b\/(.+)$/m)?.[1], minus = b2.match(/^--- a\/(.+)$/m)?.[1];
    const file = plus ?? minus ?? m?.[2] ?? head.slice(11);
    const old = minus ?? m?.[1];
    if (inScope(policy, file) || old && old !== file && inScope(policy, old)) {
      files.push(file);
      kept.push(b2);
    } else skipped.push(file);
  }
  if (!blocks.length) return { diff, files: [...diff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((x) => x[1]), skipped: [] };
  return { diff: kept.join(""), files, skipped };
}
function loadPolicy(repoRoot2) {
  const path = join(repoRoot2, POLICY_FILE);
  return existsSync(path) ? parsePolicy(readFileSync(path, "utf8")) : { ...DEFAULT_POLICY, minExplanationChars: {} };
}
var import_yaml, STATE_DIR, POLICY_FILE, DEFAULT_POLICY, hasPathFilter;
var init_policy = __esm({
  "src/core/policy.ts"() {
    "use strict";
    import_yaml = __toESM(require_dist(), 1);
    init_levels();
    STATE_DIR = ".continuous-intelligence";
    POLICY_FILE = join(STATE_DIR, "policy.yml");
    DEFAULT_POLICY = { allowExempt: false, minExplanationChars: {} };
    hasPathFilter = (p) => Boolean(p.paths?.length || p.ignorePaths?.length);
  }
});

// src/core/record.ts
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { join as join2 } from "node:path";
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value).filter(([, v2]) => v2 !== void 0).sort(([a], [b2]) => a < b2 ? -1 : a > b2 ? 1 : 0);
    return `{${entries.map(([k, v2]) => `${JSON.stringify(k)}:${canonicalJson(v2)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
function mac(record, secret2) {
  const { sig: _sig, ...body } = record;
  return createHmac("sha256", secret2).update(canonicalJson(body)).digest("hex");
}
function signRecord(record, secret2) {
  if (!secret2) throw new Error("A signing secret is required (CI_SECRET).");
  return { ...record, sig: mac(record, secret2) };
}
function verifySignature(record, secret2) {
  if (!secret2 || typeof record.sig !== "string" || !/^[0-9a-f]{64}$/.test(record.sig)) return false;
  return timingSafeEqual(Buffer.from(record.sig, "hex"), Buffer.from(mac(record, secret2), "hex"));
}
var recordPath, sha256;
var init_record = __esm({
  "src/core/record.ts"() {
    "use strict";
    init_policy();
    recordPath = (pr) => join2(STATE_DIR, "records", `pr-${pr}.json`);
    sha256 = (text) => createHash("sha256").update(text, "utf8").digest("hex");
  }
});

// src/providers/claude-cli.ts
import { spawn } from "node:child_process";
function runClaude(prompt, schema2) {
  const args = [
    "-p",
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(schema2),
    "--tools",
    "",
    "--strict-mcp-config",
    "--no-session-persistence"
  ];
  if (process.env.CI_CLAUDE_MODEL) args.push("--model", process.env.CI_CLAUDE_MODEL);
  return new Promise((resolve2, reject) => {
    const child = spawn(bin(), args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => out += d);
    child.stderr.on("data", (d) => err += d);
    child.on("error", (e) => reject(new Error(`could not start '${bin()}': ${e.message}`)));
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error(`claude exited ${code}: ${(err || out).slice(0, 500)}`));
      try {
        const env = JSON.parse(out);
        if (env.is_error) return reject(new Error(`claude error: ${env.result}`));
        if (env.structured_output !== void 0) return resolve2(env.structured_output);
        const text = env.result ?? "";
        resolve2(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
      } catch (e) {
        reject(new Error(`could not parse claude output: ${e.message}`));
      }
    });
    child.stdin.end(prompt);
  });
}
var MAX_DIFF_CHARS, bin, clip, conceptSchema, questionSchema, gradeSchema, courseworkSchema, courseSchema, claudeCliProvider;
var init_claude_cli = __esm({
  "src/providers/claude-cli.ts"() {
    "use strict";
    init_levels();
    MAX_DIFF_CHARS = 6e4;
    bin = () => process.env.CI_CLAUDE_BIN || "claude";
    clip = (diff) => diff.length > MAX_DIFF_CHARS ? diff.slice(0, MAX_DIFF_CHARS) + "\n[diff truncated]" : diff;
    conceptSchema = {
      type: "object",
      required: ["concepts"],
      properties: { concepts: { type: "array", items: {
        type: "object",
        required: ["id", "title", "summary", "files"],
        properties: { id: { type: "string", description: "kebab-case slug" }, title: { type: "string" }, summary: { type: "string" }, files: { type: "array", items: { type: "string" } } }
      } } }
    };
    questionSchema = {
      type: "object",
      required: ["questions"],
      properties: { questions: { type: "array", items: {
        type: "object",
        required: ["conceptId", "kind", "prompt"],
        properties: {
          conceptId: { type: "string" },
          kind: { enum: ["mcq", "explain", "debug"] },
          prompt: { type: "string" },
          choices: { type: "array", items: { type: "string" } },
          answerIndex: { type: "integer" },
          rubric: { type: "array", items: { type: "string" } }
        }
      } } }
    };
    gradeSchema = { type: "object", required: ["score", "feedback"], properties: { score: { type: "number", minimum: 0, maximum: 1 }, feedback: { type: "string" } } };
    courseworkSchema = {
      type: "object",
      required: ["lessons"],
      properties: { lessons: { type: "array", items: {
        type: "object",
        required: ["conceptId", "title", "markdown"],
        properties: { conceptId: { type: "string" }, title: { type: "string" }, markdown: { type: "string" } }
      } } }
    };
    courseSchema = { type: "object", required: ["markdown"], properties: { markdown: { type: "string" } } };
    claudeCliProvider = {
      name: "claude-cli",
      async extractConcepts({ diff }) {
        const res = await runClaude(
          `You review a pull request to decide what its author must understand before merging it.
List the 1-6 most important technical concepts the change depends on (protocols, security properties, algorithms, framework semantics, architectural decisions). Skip trivia such as formatting or naming. Use stable kebab-case ids (for example "oauth2", "jwt", "react-hooks").

DIFF:
${clip(diff)}`,
          conceptSchema
        );
        return res.concepts;
      },
      async generateCoursework(concepts, level, { diff }) {
        const res = await runClaude(
          `You are a patient senior engineer tutoring the author of this pull request before they are assessed at level "${level}" (${LEVEL_SPECS[level].description}).
Write one lesson per concept (Markdown, 250-500 words each). Ground each lesson in THIS diff: quote the relevant lines, explain what the code does and why, name the pitfalls and failure modes, and include one small worked example. Teach understanding; do not write quiz questions or answers. Use the given concept ids exactly.

CONCEPTS:
${JSON.stringify(concepts, null, 2)}

DIFF:
${clip(diff)}`,
          courseworkSchema
        );
        return res.lessons;
      },
      async generateQuestions(concepts, level, { diff }, exclude = []) {
        const s = LEVEL_SPECS[level];
        const res = await runClaude(
          `Write a personalized assessment for the author of this pull request. Level: ${level} (${s.description}).
For EACH concept write exactly ${s.mcq} "mcq" question(s) (4 choices, one correct, answerIndex 0-based), ${s.explain} "explain" question(s)${s.debug ? ` and ${s.debug} "debug" question(s) (a realistic failure in THIS code to diagnose)` : ""}. Ground every question in the actual diff, not generic trivia. For explain/debug questions give a rubric: 3-5 points a good answer covers.
` + (exclude.length ? `This is a retake: do NOT reuse or lightly reword any of these earlier questions:
${exclude.map((p) => `- ${p}`).join("\n")}
` : "") + `
CONCEPTS:
${JSON.stringify(concepts, null, 2)}

DIFF:
${clip(diff)}`,
          questionSchema
        );
        const counters = /* @__PURE__ */ new Map();
        return res.questions.map((q2) => {
          const key = `${q2.conceptId}:${q2.kind}`;
          const n = (counters.get(key) ?? 0) + 1;
          counters.set(key, n);
          return { ...q2, id: `${key}${n}` };
        });
      },
      async gradeFreeText(q2, answer) {
        return await runClaude(
          `Grade a developer's answer strictly but fairly. Score 0-1 for how well it demonstrates real understanding (not keyword matching). Give one or two sentences of feedback naming anything important that is missing or wrong.

QUESTION: ${q2.prompt}
RUBRIC: ${(q2.rubric ?? []).join("; ")}
ANSWER: ${answer}`,
          gradeSchema
        );
      },
      async generateCourse(concepts, misses) {
        const res = await runClaude(
          `Write a short, targeted course (Markdown, under 900 words) that closes this developer's knowledge gaps before they retake the assessment. Teach the underlying concepts with small examples; do not give away the exact quiz answers.

CONCEPTS:
${JSON.stringify(concepts)}

MISSED:
${JSON.stringify(misses.map((m) => ({ q: m.question.prompt, answer: m.answer, feedback: m.feedback })))}`,
          courseSchema
        );
        return res.markdown;
      }
    };
  }
});

// src/providers/catalog.ts
var CATALOG, GENERIC;
var init_catalog = __esm({
  "src/providers/catalog.ts"() {
    "use strict";
    CATALOG = [
      {
        id: "oauth2",
        title: "OAuth 2.0 authorization code flow",
        summary: "Redirect the user to the authorization server, receive a one-time code on the callback, and exchange it server-side for tokens.",
        patterns: [/oauth/i, /authorization_code/, /redirect_uri/, /access_token/, /\/callback\b/],
        mcq: [
          {
            prompt: "Why must the `state` parameter be checked on the OAuth callback?",
            choices: ["It speeds up the token exchange", "It prevents CSRF by binding the callback to the session that started the login", "It encrypts the authorization code", "It is required to refresh tokens"],
            answerIndex: 1
          },
          {
            prompt: "Where should the authorization code be exchanged for tokens in a web app with a backend?",
            choices: ["In browser JavaScript, so the backend never sees tokens", "On the backend, using the client secret over a direct HTTPS call", "Inside the redirect URL query string", "It does not need to be exchanged"],
            answerIndex: 1
          }
        ],
        explain: {
          prompt: "In your own words, walk through the authorization code flow this PR implements, from the login redirect to having a session. Include what `state` protects against and why the code exchange happens server-side.",
          rubric: [["redirect", "authorize"], ["code"], ["state", "csrf"], ["exchange", "token endpoint", "/token"], ["secret", "server", "backend"]]
        },
        debug: {
          prompt: "Users report 'invalid_grant' errors on about 5% of logins, mostly when they double-click 'Sign in' or refresh the callback page. What is happening and how would you fix it?",
          rubric: [["single-use", "one-time", "used once", "reuse", "replay"], ["code"], ["refresh", "double", "twice", "retry"], ["redirect", "idempotent", "consume", "mark"]]
        },
        lesson: "Authorization codes are single-use and short-lived. The `state` value ties the callback to the browser session that started login (CSRF defence). Exchange the code on the server with the client secret, then create your own session; never expose the client secret to the browser."
      },
      {
        id: "jwt",
        title: "JSON Web Token verification",
        summary: "Validate signature, algorithm, issuer, audience and expiry before trusting any JWT claim.",
        patterns: [/\bjwt\b/i, /jsonwebtoken/, /\bjwks\b/i, /id_token/, /\bjose\b/],
        mcq: [
          {
            prompt: "Which check stops an attacker from submitting a token with `alg: none`?",
            choices: ["Checking `exp`", "Pinning the accepted algorithms when verifying", "Base64-decoding the header", "Storing the token in an HttpOnly cookie"],
            answerIndex: 1
          },
          {
            prompt: "What does verifying the `aud` claim protect against?",
            choices: ["Tokens issued for a different application being accepted by yours", "Expired tokens", "Clock skew", "Token theft over HTTP"],
            answerIndex: 0
          }
        ],
        explain: {
          prompt: "Explain which JWT checks this PR performs before trusting the user identity, and why decoding a JWT is not the same as verifying it.",
          rubric: [["signature", "sign"], ["exp", "expir"], ["aud", "audience"], ["iss", "issuer"], ["decode", "base64", "anyone can read"]]
        },
        debug: {
          prompt: "After the identity provider rotated its signing keys, every login fails with 'invalid signature' until the server restarts. Why, and what is the fix?",
          rubric: [["jwks", "public key", "keys"], ["cache", "cached", "stale"], ["kid", "key id"], ["refetch", "refresh", "rotate", "reload"]]
        },
        lesson: "A JWT is only base64; anyone can read it. Trust comes from verifying the signature with the issuer's current public key (JWKS, selected by `kid`), pinning algorithms, and checking `iss`, `aud` and `exp`. Cache JWKS but refetch on an unknown `kid`."
      },
      {
        id: "pkce",
        title: "PKCE (Proof Key for Code Exchange)",
        summary: "Bind the authorization code to the client that requested it with a code verifier and challenge.",
        patterns: [/code_verifier/, /code_challenge/, /\bpkce\b/i],
        mcq: [{ prompt: "What does PKCE prevent?", choices: ["Token expiry", "An intercepted authorization code being redeemed by another client", "XSS", "Clock skew"], answerIndex: 1 }],
        explain: { prompt: "Explain how the code verifier and code challenge work together in this PR.", rubric: [["verifier"], ["challenge"], ["sha256", "s256", "hash"], ["intercept", "steal", "redeem"]] },
        debug: { prompt: "Token exchange fails with 'invalid code_verifier' only in production behind a load balancer. Why?", rubric: [["session", "store", "stored"], ["instance", "server", "node", "sticky"], ["verifier"]] },
        lesson: "Generate a random code_verifier per login, send its S256 hash as code_challenge, and present the verifier at token exchange. Store the verifier in shared session storage so any instance can complete the flow."
      },
      {
        id: "sql-parameterization",
        title: "Parameterized SQL queries",
        summary: "Pass user input as bound parameters, never by string concatenation.",
        patterns: [/\bSELECT\b.+\bFROM\b/i, /\bINSERT\s+INTO\b/i, /\.query\(/, /\bprepare\(/],
        mcq: [{ prompt: "Why are bound parameters safe from SQL injection?", choices: ["They escape quotes", "The value is sent separately from the SQL text and is never parsed as SQL", "They are faster", "The ORM validates them"], answerIndex: 1 }],
        explain: { prompt: "Explain how the queries in this PR handle user input.", rubric: [["parameter", "placeholder", "bind", "$1", "?"], ["inject"], ["concat", "interpolat", "template"]] },
        debug: { prompt: "A search endpoint uses a bound parameter but `ORDER BY ${sort}` still allows injection. Why, and how do you fix it?", rubric: [["identifier", "column"], ["allowlist", "whitelist", "allowed"], ["cannot", "can't", "not bind", "only values"]] },
        lesson: "Placeholders bind values, not identifiers. For column names or sort directions, map user input through an allowlist."
      },
      {
        id: "async-concurrency",
        title: "Async control flow and error handling",
        summary: "Await promises deliberately, run independent work concurrently, and never drop rejections.",
        patterns: [/Promise\.(all|race|allSettled|any)\(/],
        mcq: [{ prompt: "What happens to a rejected promise that is never awaited or caught?", choices: ["It is silently retried", "It becomes an unhandled rejection, which can crash Node", "It resolves to undefined", "Nothing"], answerIndex: 1 }],
        explain: { prompt: "Explain the async flow in this PR: what runs sequentially, what runs concurrently, and how errors propagate.", rubric: [["await"], ["concurren", "parallel", "promise.all"], ["error", "reject", "catch", "throw"]] },
        debug: { prompt: "A handler sometimes responds before its database write finishes. What is the likely bug?", rubric: [["await", "missing await", "not awaited"], ["promise"], ["return"]] },
        lesson: "Every promise needs an owner: await it, return it, or attach a catch. Use Promise.all for independent work and remember it fails fast."
      },
      {
        id: "password-hashing",
        title: "Password hashing",
        summary: "Store passwords with a slow, salted, adaptive hash (argon2id, scrypt, bcrypt).",
        patterns: [/bcrypt/, /argon2/, /scrypt/, /password/i],
        mcq: [{ prompt: "Why is SHA-256 a poor choice for password storage?", choices: ["It is broken", "It is fast, so offline guessing is cheap", "It produces long hashes", "It cannot be salted"], answerIndex: 1 }],
        explain: { prompt: "Explain how this PR stores and checks passwords.", rubric: [["salt"], ["slow", "cost", "work factor", "adaptive"], ["argon2", "bcrypt", "scrypt"], ["compare", "verify", "constant"]] },
        debug: { prompt: "After raising the bcrypt cost, login p99 latency spikes and the event loop stalls. Why?", rubric: [["cpu", "sync", "synchronous", "blocking"], ["event loop"], ["async", "worker", "thread"]] },
        lesson: "Use argon2id or bcrypt with a tuned cost, the async API, and a constant-time comparison. Rehash on login when the cost changes."
      }
    ];
    GENERIC = {
      id: "change-intent",
      title: "Intent and design of this change",
      summary: "What the change does, why it is built this way, and how it could fail.",
      patterns: [],
      mcq: [{ prompt: "Before merging AI-written code, which matters most?", choices: ["That it compiles", "That you can explain what it does, why, and how it fails", "That it is short", "That the AI was confident"], answerIndex: 1 }],
      explain: { prompt: "Describe what this change does, the main design decision it makes, and one way it could fail in production.", rubric: [["because", "so that", "why"], ["fail", "error", "break", "risk", "edge"]] },
      debug: { prompt: "Pick the riskiest file in this diff. Describe a bug it could plausibly contain and how you would detect it.", rubric: [["test", "log", "monitor", "assert"], ["input", "null", "error", "race", "edge"]] },
      lesson: "Read the diff top to bottom and write a two-sentence summary for each file. If you cannot, ask the AI to explain that part, then verify the explanation against the code."
    };
  }
});

// src/providers/offline.ts
function addedLinesByFile(diff) {
  const out = /* @__PURE__ */ new Map();
  let file = "";
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ ")) {
      file = line.slice(4).replace(/^b\//, "");
      out.set(file, "");
      continue;
    }
    if (file && line.startsWith("+") && !line.startsWith("+++")) out.set(file, out.get(file) + line.slice(1) + "\n");
  }
  return out;
}
function rubricScore(answer, rubric) {
  const text = answer.toLowerCase();
  const missing = rubric.filter((group) => !group.some((t) => text.includes(t.toLowerCase()))).map((g) => g[0]);
  const covered = rubric.length - missing.length;
  const needed = Math.max(1, Math.ceil(rubric.length * 0.6));
  return { score: Math.min(1, covered / needed), missing };
}
var byId, concept, offlineProvider;
var init_offline = __esm({
  "src/providers/offline.ts"() {
    "use strict";
    init_levels();
    init_catalog();
    byId = new Map([...CATALOG, GENERIC].map((e) => [e.id, e]));
    concept = (e, files) => ({ id: e.id, title: e.title, summary: e.summary, files });
    offlineProvider = {
      name: "offline",
      async extractConcepts({ diff }) {
        const added = addedLinesByFile(diff);
        const found = [];
        for (const entry of CATALOG) {
          const files = [...added].filter(([, text]) => entry.patterns.some((p) => p.test(text))).map(([f]) => f);
          if (files.length) found.push(concept(entry, files));
        }
        return found.length ? found : [concept(GENERIC, [...added.keys()])];
      },
      async generateCoursework(concepts) {
        return concepts.map((c) => {
          const e = byId.get(c.id) ?? GENERIC;
          const files = c.files.length ? `

**Where it appears in this PR:** ${c.files.map((f) => `\`${f}\``).join(", ")}` : "";
          return { conceptId: c.id, title: e.title, markdown: `${e.summary}

${e.lesson}${files}` };
        });
      },
      async generateQuestions(concepts, level) {
        const spec = LEVEL_SPECS[level];
        const qs = [];
        for (const c of concepts) {
          const e = byId.get(c.id) ?? GENERIC;
          e.mcq.slice(0, spec.mcq).forEach((m, i) => qs.push({ id: `${c.id}:mcq${i + 1}`, conceptId: c.id, kind: "mcq", prompt: m.prompt, choices: m.choices, answerIndex: m.answerIndex }));
          if (spec.explain) qs.push({ id: `${c.id}:explain1`, conceptId: c.id, kind: "explain", prompt: e.explain.prompt, rubric: e.explain.rubric.map((g) => g.join(" / ")) });
          if (spec.debug) qs.push({ id: `${c.id}:debug1`, conceptId: c.id, kind: "debug", prompt: e.debug.prompt, rubric: e.debug.rubric.map((g) => g.join(" / ")) });
        }
        return qs;
      },
      async gradeFreeText(q2, answer) {
        const e = byId.get(q2.conceptId) ?? GENERIC;
        const rubric = q2.kind === "debug" ? e.debug.rubric : e.explain.rubric;
        const { score, missing } = rubricScore(answer, rubric);
        return { score, feedback: missing.length ? `Not covered: ${missing.join(", ")}` : "Covers the key points." };
      },
      async generateCourse(concepts, misses) {
        const parts = concepts.map((c) => {
          const e = byId.get(c.id) ?? GENERIC;
          const own = misses.filter((m) => m.question.conceptId === c.id);
          const gaps = own.map((m) => `- **${m.question.prompt}**
  - ${m.feedback}`).join("\n");
          return `## ${e.title}

${e.summary}

${e.lesson}

${gaps ? `### Your gaps

${gaps}
` : ""}`;
        });
        return `# Remedial course

${parts.join("\n")}`;
      }
    };
  }
});

// src/providers/index.ts
function getProvider(name) {
  switch (name ?? process.env.CI_PROVIDER ?? "claude") {
    case "claude":
    case "claude-cli":
      return claudeCliProvider;
    case "offline":
      return offlineProvider;
    default:
      throw new Error(`Unknown provider "${name}". Use claude or offline.`);
  }
}
var init_providers = __esm({
  "src/providers/index.ts"() {
    "use strict";
    init_claude_cli();
    init_offline();
  }
});

// src/core/obsidian.ts
import { existsSync as existsSync2, mkdirSync, readFileSync as readFileSync2, writeFileSync } from "node:fs";
import { dirname, join as join3 } from "node:path";
function readNote(vault, conceptId) {
  const file = join3(vault, notePath(conceptId));
  if (!existsSync2(file)) return null;
  const text = readFileSync2(file, "utf8");
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const body = fm ? text.slice(fm[0].length) : text;
  const start = body.indexOf(EXPLANATION_HEADING);
  let explanation = "";
  if (start >= 0) {
    const rest = body.slice(start + EXPLANATION_HEADING.length);
    const end = rest.search(/\n## /);
    explanation = (end >= 0 ? rest.slice(0, end) : rest).trim();
  }
  return { frontmatter: fm ? (0, import_yaml2.parse)(fm[1]) ?? {} : {}, explanation };
}
function priorEvidence(vault, conceptId, level, minChars) {
  const note = readNote(vault, conceptId);
  if (!note || note.frontmatter.demonstrated !== true) return null;
  const noteLevel = note.frontmatter.level;
  if (!isLevel(noteLevel) || rank(noteLevel) < rank(level)) return null;
  const hash = sha256(note.explanation);
  if (note.frontmatter.explanationSha256 !== hash || note.explanation.length < minChars) return null;
  return { notePath: notePath(conceptId), sha256: hash, chars: note.explanation.length };
}
function writeConceptNote(vault, args) {
  const explanation = args.explanation.trim();
  const hash = sha256(explanation);
  const fm = {
    concept: args.concept.id,
    title: args.concept.title,
    demonstrated: true,
    level: args.level,
    pr: args.pr,
    date: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    explanationSha256: hash,
    tags: ["continuous-intelligence", `level/${args.level}`]
  };
  const qa = args.qa.map((x) => `### ${x.q}

${x.a}${x.feedback ? `

> ${x.feedback}` : ""}`).join("\n\n");
  const text = `---
${(0, import_yaml2.stringify)(fm).trim()}
---
# ${args.concept.title}

${args.concept.summary}

${EXPLANATION_HEADING}

${explanation}

## Assessment answers (PR #${args.pr})

${qa}
`;
  const file = join3(vault, notePath(args.concept.id));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return { notePath: notePath(args.concept.id), sha256: hash, chars: explanation.length };
}
function writeCourse(vault, pr, markdown) {
  const rel = `${VAULT_FOLDER}/Courses/pr-${pr}-${(/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-")}.md`;
  const file = join3(vault, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, markdown);
  return file;
}
var import_yaml2, VAULT_FOLDER, notePath, EXPLANATION_HEADING;
var init_obsidian = __esm({
  "src/core/obsidian.ts"() {
    "use strict";
    import_yaml2 = __toESM(require_dist(), 1);
    init_levels();
    init_record();
    VAULT_FOLDER = "ContinuousIntelligence";
    notePath = (conceptId) => `${VAULT_FOLDER}/${conceptId}.md`;
    EXPLANATION_HEADING = "## My explanation";
  }
});

// src/core/assessment.ts
function planConcepts(vault, concepts, level, minChars) {
  const toAssess = [];
  const priorKnowledge = [];
  const evidence = [];
  for (const c of concepts.slice(0, LEVEL_SPECS[level].maxConcepts)) {
    const prior = vault ? priorEvidence(vault, c.id, level, minChars) : null;
    if (prior) {
      priorKnowledge.push(c.id);
      evidence.push({ concept: c.id, source: "prior", ...prior });
    } else toAssess.push(c);
  }
  return { toAssess, priorKnowledge, priorEvidence: evidence };
}
async function gradeOne(provider, q2, raw) {
  if (q2.kind === "mcq") {
    const idx = Number(raw);
    const ok = Number.isInteger(idx) && idx === q2.answerIndex;
    return {
      question: q2,
      answer: q2.choices?.[idx] ?? String(raw ?? ""),
      score: ok ? 1 : 0,
      feedback: ok ? "Correct." : `Incorrect. Correct answer: ${q2.choices?.[q2.answerIndex]}`
    };
  }
  const answer = String(raw ?? "").trim();
  if (!answer) return { question: q2, answer, score: 0, feedback: "No answer given." };
  const g = await provider.gradeFreeText(q2, answer);
  return { question: q2, answer, score: Math.max(0, Math.min(1, g.score)), feedback: g.feedback };
}
async function gradeAll(provider, questions, answers) {
  return Promise.all(questions.map((q2) => gradeOne(provider, q2, answers[q2.id])));
}
function evaluate(level, policy, toAssess, graded) {
  const passMark = LEVEL_SPECS[level].passMark;
  const minChars = minExplanationChars(policy, level);
  const score = graded.length ? graded.reduce((s, r) => s + r.score, 0) / graded.length : 1;
  const explanations = /* @__PURE__ */ new Map();
  for (const r of graded) if (r.question.kind !== "mcq") {
    explanations.set(r.question.conceptId, [explanations.get(r.question.conceptId), r.answer].filter(Boolean).join("\n\n"));
  }
  const shortConcepts = toAssess.filter((c) => (explanations.get(c.id) ?? "").trim().length < minChars).map((c) => c.id);
  return {
    score,
    passed: score >= passMark && shortConcepts.length === 0,
    passMark,
    minChars,
    shortConcepts,
    explanations,
    misses: graded.filter((r) => r.score < 0.7)
  };
}
function finalize(args) {
  const { outcome: o } = args;
  const evidence = [...args.priorEvidence];
  if (o.passed) {
    for (const c of args.toAssess) {
      const qa = args.graded.filter((r) => r.question.conceptId === c.id).map((r) => ({ q: r.question.prompt, a: r.answer, feedback: r.feedback }));
      const explanation = (o.explanations.get(c.id) ?? "").trim();
      evidence.push({ concept: c.id, source: "assessment", ...args.vault ? writeConceptNote(args.vault, { concept: c, level: args.level, pr: args.pr, explanation, qa }) : { notePath: args.evidenceRef?.(c.id) ?? "record", sha256: sha256(explanation), chars: explanation.length } });
    }
  }
  return signRecord({
    version: 1,
    pr: args.pr,
    level: args.level,
    learner: args.learner,
    codeCommit: args.codeCommit,
    concepts: args.toAssess.map((c) => c.id),
    priorKnowledge: args.priorKnowledge,
    score: Math.round(o.score * 1e3) / 1e3,
    passed: o.passed,
    evidence: o.passed ? evidence : [],
    provider: args.provider,
    ts: (/* @__PURE__ */ new Date()).toISOString()
  }, args.secret);
}
var minExplanationChars;
var init_assessment = __esm({
  "src/core/assessment.ts"() {
    "use strict";
    init_levels();
    init_record();
    init_obsidian();
    minExplanationChars = (policy, level) => policy.minExplanationChars[level] ?? LEVEL_SPECS[level].minExplanationChars;
  }
});

// node_modules/marked/lib/marked.esm.js
function G() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
function ge(l3) {
  $ = l3;
}
function j(l3) {
  let e = [];
  return (t) => {
    let n = Math.max(0, Math.min(3, t - 1)), r = e[n];
    return r || (r = l3(n), e[n] = r), r;
  };
}
function h(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, s) => {
    let o = typeof s == "string" ? s : s.source;
    return o = o.replace(b.caret, "$1"), t = t.replace(r, o), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
function P(l3, e) {
  if (e) {
    if (b.escapeTest.test(l3)) return l3.replace(b.escapeReplace, Fe);
  } else if (b.escapeTestNoEncode.test(l3)) return l3.replace(b.escapeReplaceNoEncode, Fe);
  return l3;
}
function Qe(l3) {
  return b.numericCharacterReference.test(l3) ? l3.replace(b.numericCharacterReferenceOrAmpersand, (e, t, n) => {
    if (t === void 0 && n === void 0) return "&amp;";
    let r = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
    return r === 0 || r > 1114111 || r >= 55296 && r <= 57343 ? "\uFFFD" : r === 38 ? "&amp;" : String.fromCodePoint(r);
  }) : l3;
}
function we(l3) {
  try {
    l3 = encodeURI(l3).replace(b.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function pe(l3, e) {
  let t = l3.replace(b.findPipe, (s, o, i) => {
    let a = false, p = o;
    for (; --p >= 0 && i[p] === "\\"; ) a = !a;
    return a ? "|" : " |";
  }), n = t.split(b.splitPipe), r = 0;
  if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) n[r] = n[r].trim().replace(b.slashPipe, "|");
  return n;
}
function z(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s = l3.charAt(n - r - 1);
    if (s === e && !t) r++;
    else if (s !== e && t) r++;
    else break;
  }
  return l3.slice(0, n - r);
}
function Pe(l3) {
  let e = l3.split(`
`), t = e.length - 1;
  for (; t >= 0 && b.blankLine.test(e[t]); ) t--;
  return e.length - t <= 2 ? l3 : e.slice(0, t + 1).join(`
`);
}
function K(l3, e = false) {
  let t = e ? b.multipleSpaceGlobal : b.multipleSpaceTabGlobal;
  return l3.trim().replace(t, " ").toLowerCase().toUpperCase().toLowerCase();
}
function ye(l3, e) {
  if (l3.indexOf(e[0]) === -1 && l3.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++) if (l3[n] === "\\") n++;
  else if (l3[n] === e[0]) t++;
  else if (l3[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
function Se(l3) {
  let e = { "*": -1, _: -1 }, t = -1, n = l3.length;
  for (let r = 0; r < n; r++) {
    let s = l3[r];
    if (s !== "*" && s !== "_" && s !== "~") continue;
    let o = r === 0 ? `
` : l3[r - 1], i = r + 1;
    for (; i < n && l3[i] === s; ) i++;
    o !== " " && o !== "	" && o !== `
` && o !== "\r" && o !== "\f" && (s === "~" ? t = r : e[s] = r), r = i - 1;
  }
  return { maskedSrc: l3, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: t };
}
function We(l3, e) {
  let t = Se(e), n = U.get(l3);
  n ? n.push(t) : U.set(l3, [t]);
}
function Ue(l3) {
  let e = U.get(l3);
  e && (e.pop(), e.length === 0 && U.delete(l3));
}
function ce(l3, e, t) {
  let n = U.get(l3)?.at(-1);
  return n && n.maskedSrc === e ? n.lastPossibleEmStrongCloserIndex[t] : Se(e).lastPossibleEmStrongCloserIndex[t];
}
function he(l3, e) {
  let t = U.get(l3)?.at(-1);
  return t && t.maskedSrc === e ? t.lastPossibleDelCloserIndex : Se(e).lastPossibleDelCloserIndex;
}
function X(l3, e = 0) {
  let t = e, n = "";
  for (let r of l3) if (r === "	") {
    let s = 4 - t % 4;
    n += " ".repeat(s), t += s;
  } else n += r, t++;
  return n;
}
function Ke(l3) {
  let e, t = false;
  return l3.map((n) => {
    if (t) return n;
    let { depth: r, expanded: s, keptIndent: o, content: i } = tn(n, e?.depth ?? 1 / 0);
    if (e?.depth !== r && (e = void 0), e) {
      let p = b.blockquoteFenceClose.exec(i)?.[1];
      return !p || p[0] !== e.marker[0] || p.length < e.marker.length ? o : (e = void 0, s);
    }
    if (t = b.blockquoteListItemStart.test(i), t) return n;
    let a = b.blockquoteFenceOpen.exec(i)?.[1];
    return a && (e = { marker: a, depth: r }), s;
  }).join(`
`);
}
function tn(l3, e) {
  let t = 0, n = 0, r = 0, s = 0, o = "";
  for (; r < e; ) {
    let u = t, d = n;
    for (; l3[u] === " " || l3[u] === "	"; ) d += Ge(l3[u], d), u++;
    if (l3[u] !== ">" || d - s > 3) break;
    o += " ".repeat(d - n) + ">", r++, t = u + 1, n = d + 1, s = l3[t] === " " || l3[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: l3, keptIndent: l3, content: l3 };
  let i = "", a = "";
  for (; (l3[t] === " " || l3[t] === "	") && n < s + 4; ) {
    let u = Ge(l3[t], n);
    i += " ".repeat(u), a += n < s && u > 1 ? " ".repeat(u) : l3[t], n += u, t++;
  }
  let p = l3.slice(t);
  return { depth: r, expanded: o + i + p, keptIndent: o + a + p, content: " ".repeat(Math.max(0, n - s)) + p };
}
function Ge(l3, e) {
  return l3 === "	" ? 4 - e % 4 : 1;
}
function nn(l3, e) {
  let t = "";
  for (let n = 0; n < l3.length; n++) {
    if (l3[n] === "`") {
      let r = e.inline.code.exec(l3.slice(n));
      if (r) {
        t += r[0], n += r[0].length - 1;
        continue;
      }
    }
    if (l3[n] === "\\" && (l3[n + 1] === "[" || l3[n + 1] === "]")) {
      t += l3[n + 1], n++;
      continue;
    }
    t += l3[n];
  }
  return t;
}
function Xe(l3, e, t, n, r) {
  let s = e.href, o = e.title || null, i = nn(l3[1], r), a = l3[0].charAt(0) === "!", p = n.state.inLink, u = n.state.linkEmitted, d = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let k = n.inlineTokens(i), g = n.state.linkEmitted;
  if (n.state.linkEmitted = u, n.state.inLink = p, !a) {
    if (g) {
      n.state.inRawBlock = d;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: a ? "image" : "link", raw: t, href: s, title: o, text: i, tokens: k };
}
function rn(l3, e, t, n) {
  let r = l3.match(t.other.indentCodeCompensation);
  if (r === null) return e;
  let s = r[1].length;
  return e.split(`
`).map((o) => {
    let i = o.match(t.other.beginningSpace);
    if (i === null) return o;
    let [a] = i, p = a.indexOf("	");
    if (p !== -1 && p < s) {
      if (n) return " ".repeat(4 - s) + o.slice(p + 1);
      if (l3[s] === "~") return o;
    }
    return o.slice(Math.min(a.length, s));
  }).join(`
`);
}
function Ve(l3, e, t, n) {
  if (!e.includes("<")) return false;
  for (let r = 0; r < e.length; r++) {
    if (e[r] === "\\") {
      r++;
      continue;
    }
    if (e[r] === "`") {
      let i = n.inline.code.exec(e.slice(r));
      if (i) {
        r += i[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s = l3.slice(t + r), o = n.inline.tag.exec(s) || n.inline.autolink.exec(s);
    if (o) {
      if (o[0].length > e.length - r) return true;
      r += o[0].length - 1;
    }
  }
  return false;
}
function _e(l3, e = false) {
  let t;
  for (let n = 0; n < l3.length; n++) {
    let r = l3[n], s = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let o = P(r.text, true);
      o !== r.text && (s = { ...r, text: o });
    } else if (r.type === "link" && r.autolink) {
      let o = P(r.text, true), i = r.tokens, a = i && (i.length === 1 && i[0].type === "text" && i[0].text === r.text ? o !== r.text ? [{ ...i[0], text: o }] : i : _e(i, true));
      (o !== r.text || a !== i) && (s = a !== i ? { ...r, text: o, tokens: a } : { ...r, text: o });
    } else if ("tokens" in r && r.tokens) {
      let o = _e(r.tokens, e);
      o !== r.tokens && (s = { ...r, tokens: o });
    }
    s !== r ? (t || (t = l3.slice(0, n)), t.push(s)) : t && t.push(r);
  }
  return t || l3;
}
function v(l3, e) {
  if (Array.isArray(e)) for (let t = 0; t < e.length; t++) l3.push(e[t]);
  else l3.push(e);
}
function O(l3, e) {
  return F.parse(l3, e);
}
function sn(l3, e) {
  return F.parseInline(l3, e);
}
function on(...l3) {
  return F.use(...l3), O.defaults = F.defaults, ge(O.defaults), O;
}
var $, N, ze, Me, b, Ye, et, tt, ee, nt, fe, me, te, Be, De, rt, xe, st, be, it, ot, Re, at, qe, lt, ut, Le, pt, Oe, ct, ht, dt, gt, kt, He, ft, E, Q, ne, mt, xt, ve, bt, Rt, Ot, Ze, Tt, wt, Pt, yt, je, St, _t, $t, Ct, It, Lt, At, Et, zt, Mt, Bt, Dt, qt, Ht, vt, Ne, le, ue, Zt, jt, Nt, Ft, Gt, Qt, Wt, Ae, Ut, Kt, Ee, Xt, Vt, Te, Jt, ke, Yt, re, W, en, Fe, U, C, y, M, q, S, B, se, F, Xn, Vn, Jn, Yn, tr, nr;
var init_marked_esm = __esm({
  "node_modules/marked/lib/marked.esm.js"() {
    $ = G();
    N = { exec: () => null };
    ze = ((l3 = "") => {
      try {
        return !!new RegExp("(?<=1)(?<!1)" + l3);
      } catch {
        return false;
      }
    })();
    Me = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
    b = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\][ \t]+\S/, listReplaceTask: /^\[[ xX]\][ \t]+/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: new RegExp(Me + "(?:\\n|$)"), tableDelimiter: /[:|]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: j((l3) => new RegExp(`^ {0,${l3}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}#{1,6}(?:\\s|$)`)), pedanticHeadingBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}#`)), htmlBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:</?(?:${me})(?:[ \\t]+|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/ };
    Ye = /^(?:[ \t]*(?:\n|$))+/;
    et = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
    tt = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
    ee = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
    nt = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
    fe = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
    me = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
    te = h(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", me).getRegex();
    Be = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
    De = h(Be).replace(/bull/g, fe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, te).getRegex();
    rt = h(Be).replace(/bull/g, fe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, te).getRegex();
    xe = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
    st = /^[^\n]+/;
    be = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
    it = h(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", be).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
    ot = h(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, fe).getRegex();
    Re = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
    at = h("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Re).replace("tag", me).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
    qe = (l3) => h(xe).replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", l3).replace("html", te).getRegex();
    lt = qe(b.listInterruptsParagraph);
    ut = qe(/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/);
    Le = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
    pt = h(/^(first)(?:next)*/).replace("first", h(Le).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", h(Le).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, ut).getRegex();
    Oe = { blockquote: pt, code: et, def: it, fences: tt, heading: nt, hr: ee, html: at, lheading: De, list: ot, newline: Ye, paragraph: lt, table: N, text: st };
    ct = h(Me + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", te).getRegex();
    ht = { ...Oe, lheading: rt, table: ct, paragraph: h(xe).replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", b.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", b.listInterruptsParagraph).replace("html", te).getRegex() };
    dt = { ...Oe, html: h(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Re).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: N, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: h(xe).replace("hr", ee).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", De).getRegex() };
    gt = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
    kt = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
    He = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
    ft = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
    E = /[\p{P}\p{S}]/u;
    Q = /[\s\p{P}\p{S}]/u;
    ne = /[^\s\p{P}\p{S}]/u;
    mt = h(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, Q).getRegex();
    xt = /[\p{Pi}\p{Ps}"']/u;
    ve = /(?!~)[\p{P}\p{S}]/u;
    bt = /(?!~)[\s\p{P}\p{S}]/u;
    Rt = /(?:[^\s\p{P}\p{S}]|~)/u;
    Ot = h(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", ze ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
    Ze = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
    Tt = h(Ze, "u").replace(/punct/g, E).getRegex();
    wt = h(Ze, "u").replace(/punct/g, ve).getRegex();
    Pt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
    yt = h(Pt, "u").replace(/openQuote/g, xt).replace(/punct/g, E).getRegex();
    je = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
    St = h(je, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
    _t = h(je, "gu").replace(/notPunctSpace/g, Rt).replace(/punctSpace/g, bt).replace(/punct/g, ve).getRegex();
    $t = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
    Ct = h($t, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
    It = h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
    Lt = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
    At = h(Lt, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
    Et = h(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, E).getRegex();
    zt = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
    Mt = h(zt, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
    Bt = h(/\\(punct)/, "gu").replace(/punct/g, E).getRegex();
    Dt = h(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, E).getRegex();
    qt = h(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
    Ht = h(Re).replace("(?:-->|$)", "-->").getRegex();
    vt = h("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Ht).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
    Ne = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
    le = h(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", Ne).getRegex();
    ue = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
    Zt = h(/\((?:char)*\)/).replace("char", ue).getRegex();
    jt = h(/\((?:char|p1)*\)/).replace("char", ue).replace("p1", Zt).getRegex();
    Nt = h(/\((?:char|p2)*\)/).replace("char", ue).replace("p2", jt).getRegex();
    Ft = h(/(?!<)(?:char|p3)+/).replace("char", ue).replace("p3", Nt).getRegex();
    Gt = h(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", le).replace("href", h(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", Ft).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^)\\])*\)/).getRegex();
    Qt = h(/^!?\[(label)\]\[(ref)\]/).replace("label", le).replace("ref", be).getRegex();
    Wt = h(/^!?\[(ref)\](?:\[\])?/).replace("ref", be).getRegex();
    Ae = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
    Ut = h(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", Ne).getRegex();
    Kt = h("reflink|nolink(?!\\()", "g").replace("reflink", h(/^!?\[(label)\]\[(ref)\]/).replace("label", Ut).replace("ref", Ae).getRegex()).replace("nolink", h(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ae).getRegex()).getRegex();
    Ee = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
    Xt = /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
    Vt = h(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, Xt).getRegex();
    Te = { _backpedal: N, anyPunctuation: Bt, anyPunctuationOutsideCode: Dt, autolink: qt, blockSkip: Ot, br: He, code: kt, del: N, delLDelim: N, delRDelim: N, emStrongLDelim: Tt, emStrongRDelimAst: St, emStrongRDelimUnd: It, escape: gt, link: Gt, nolink: Wt, punctuation: mt, reflink: Qt, reflinkSearch: Kt, tag: vt, text: ft, url: N };
    Jt = { ...Te, emStrongLDelim: yt, emStrongRDelimAst: Ct, emStrongRDelimUnd: At, link: h(/^!?\[(label)\]\((.*?)\)/).replace("label", le).getRegex(), reflink: h(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", le).getRegex() };
    ke = { ...Te, emStrongRDelimAst: _t, emStrongLDelim: wt, delLDelim: Et, delRDelim: Mt, url: h(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", Vt).replace("protocol", Ee).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: h(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocol", Ee).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", ze ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex() };
    Yt = { ...ke, br: h(He).replace("{2,}", "*").getRegex(), text: h(ke.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
    re = { normal: Oe, gfm: ht, pedantic: dt };
    W = { normal: Te, gfm: ke, breaks: Yt, pedantic: Jt };
    en = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    Fe = (l3) => en[l3];
    U = /* @__PURE__ */ new WeakMap();
    C = class {
      options;
      rules;
      lexer;
      constructor(e) {
        this.options = e || $;
      }
      space(e) {
        let t = this.rules.block.newline.exec(e);
        if (t && t[0].length > 0) return { type: "space", raw: t[0] };
      }
      code(e) {
        let t = this.rules.block.code.exec(e);
        if (t) {
          let n = this.options.pedantic ? t[0] : Pe(t[0]), r = n.replace(this.rules.other.codeRemoveIndent, "");
          return { type: "code", raw: n, codeBlockStyle: "indented", text: r };
        }
      }
      fences(e) {
        let t = this.rules.block.fences.exec(e);
        if (t) {
          let n = t[0], r = rn(n, t[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
          t[3] !== void 0 && (r === "" || r.endsWith(`
`)) && (r += `
`);
          let s = t[2];
          if (s) {
            let o = 0, i = s.length;
            for (; o < i && (s[o] === " " || s[o] === "	"); ) o++;
            for (; i > o && (s[i - 1] === " " || s[i - 1] === "	"); ) i--;
            s = s.slice(o, i).replace(this.rules.inline.anyPunctuation, "$1");
          }
          return { type: "code", raw: n, lang: s, text: r };
        }
      }
      heading(e) {
        let t = this.rules.block.heading.exec(e);
        if (t) {
          let n = t[2].trim();
          if (this.rules.other.endingHash.test(n)) {
            let r = z(n, "#");
            (this.options.pedantic || !r || this.rules.other.endingSpaceTabChar.test(r)) && (n = r.trim());
          }
          return { type: "heading", raw: z(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
        }
      }
      hr(e) {
        let t = this.rules.block.hr.exec(e);
        if (t) return { type: "hr", raw: z(t[0], `
`) };
      }
      blockquote(e) {
        let t = this.rules.block.blockquote.exec(e);
        if (t) {
          let n = z(t[0], `
`).split(`
`), r = "", s = "", o = [];
          for (; n.length > 0; ) {
            let i = false, a = [], p;
            for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) a.push(n[p]), i = true;
            else if (!i) a.push(n[p]);
            else break;
            n = n.slice(p);
            let u = a.join(`
`), k = (this.lexer.state.top && !this.lexer.state.inBlockquote && u.includes("	") ? Ke(a) : u).replace(this.rules.other.blockquoteMarkerWhitespace, (w, f, m) => m.startsWith(" ") ? f + " " + m.slice(1) : f + X(m, f.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
            r = r ? `${r}
${u}` : u, s = s ? `${s}
${k}` : k;
            let g = this.lexer.state.top, c = this.lexer.state.inBlockquote, R = this.lexer.state.lastToken;
            if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(k, o, true), this.lexer.state.top = g, this.lexer.state.inBlockquote = c, n.length === 0) break;
            let x = o.at(-1);
            if (x?.type === "code" || x?.type === "heading" || x?.type === "hr" || x?.type === "html" || x?.type === "table") break;
            if (x?.type === "blockquote") {
              let w = x, f = n.join(`
`), m = w.raw + `
` + f.replace(this.rules.other.blockquoteSetextReplace2, "");
              this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = o.at(-2);
              let _ = this.blockquote(m);
              this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = R, o[o.length - 1] = _;
              let T = m.substring(_.raw.length).replace(/^\n/, ""), H = T ? T.split(`
`).length : 0, D = H ? n.slice(0, -H) : n;
              if (D.length > 0 && (r = `${r}
${D.join(`
`)}`), s = s.substring(0, s.length - w.text.length) + _.text, n = n.slice(D.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
              break;
            } else if (x?.type === "list") {
              let w = x, f = w.raw + `
` + n.join(`
`);
              this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = o.at(-2);
              let m = this.list(f);
              this.lexer.state.top = g, this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = R, o[o.length - 1] = m;
              let _ = m.raw.length > w.raw.length ? f.slice(w.raw.length + 1, m.raw.length).split(`
`).length : 0;
              if (_ > 0) {
                let T = n.slice(0, _).join(`
`);
                r = `${r}
${T}`, s = `${s}
${T}`;
              }
              if (n = n.slice(_), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
              continue;
            }
          }
          return { type: "blockquote", raw: r, tokens: o, text: s };
        }
      }
      list(e) {
        let t = this.rules.block.list.exec(e);
        if (t) {
          if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
          let n = e, r = () => n.length - e.length, s = t[1].trim(), o = s.length > 1, i = { type: "list", raw: "", ordered: o, start: o ? +s.slice(0, -1) : "", loose: false, items: [] };
          s = o ? `\\d{1,9}\\${s.slice(-1)}` : `\\${s}`, this.options.pedantic && (s = o ? s : "[*+-]");
          let a = this.rules.other.listItemRegex(s), p = false;
          for (; e; ) {
            let g = false, c = "";
            if (!(t = a.exec(e)) || this.rules.block.hr.test(e)) break;
            let R = r();
            e = e.substring(t[0].length);
            let x = t[2].split(`
`, 1)[0], w = t[1].length, f = this.options.pedantic ? X(x, w) : x.replace(this.rules.other.leadingSpaceTab, (D) => X(D, w)), m = e.split(`
`, 1)[0], _ = !f.trim(), T = 0;
            if (this.options.pedantic ? (T = 2, c = f.trimStart()) : _ ? T = w + 1 : (T = f.search(this.rules.other.nonSpaceChar), T = T > 4 ? 1 : T, c = f.slice(T), f = c, T += w), _ && this.rules.other.blankLine.test(m) && (e = e.substring(m.length + 1), g = true), !g) {
              let D = this.rules.other.nextBulletRegex(T), V = this.rules.other.hrRegex(T), ie = this.rules.other.fencesBeginRegex(T), Z = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(T) : this.rules.other.headingBeginRegex(T), J = this.rules.other.htmlBeginRegex(T), oe = this.rules.other.blockquoteBeginRegex(T), ae = false;
              for (; e; ) {
                let $e = e.split(`
`, 1)[0], L;
                if (m = $e, this.options.pedantic ? (m = m.replace(this.rules.other.listReplaceNesting, "  "), L = m) : L = m.replace(this.rules.other.leadingSpaceTab, (I) => X(I)), ie.test(m) || Z.test(m) || J.test(m) || oe.test(m) || D.test(m) || V.test(m)) break;
                if (L.search(this.rules.other.nonSpaceChar) >= T || !m.trim()) c += `
` + L.slice(T), ae = false;
                else {
                  if (_) break;
                  let I = f;
                  if (!this.options.pedantic && !c.includes(`
`) && !f.includes("	")) {
                    let A;
                    for (; !V.test(I) && (A = this.rules.other.nestedBlockMarker.exec(I)); ) I = I.slice(A[0].length);
                    if (!I.trim()) break;
                  }
                  if (I.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || ie.test(I) || Z.test(I) || J.test(I) || V.test(I)) break;
                  if (!this.options.pedantic && !ae) {
                    let A = f.replace(this.rules.other.nestedContainerMarkers, "");
                    if (this.rules.block.fences.test(A) || this.rules.block.heading.test(A) || this.rules.block.hr.test(A)) break;
                  }
                  let Ce = !this.options.pedantic && /^ {0,3}(?:=+|-+) *$/.test(m) && this.rules.block.lheading.test(`${f}
${m}`) ? `    ${L.replace(/^ {0,3}/, "")}` : m, de = !this.options.pedantic && !ae && L.startsWith("    ") ? this.rules.block.list.exec(f) : null;
                  if (de?.[2]) {
                    let A = de[1].length, Ie = de[2].replace(this.rules.other.leadingSpaceTab, (Je) => X(Je, A)), Y = Ie.search(this.rules.other.nonSpaceChar);
                    Y > 0 && Y <= 4 && !this.rules.other.nestedBlockMarker.test(Ie.slice(Y)) && L.search(this.rules.other.nonSpaceChar) >= A + Y && this.rules.other.listInterruptsParagraph.test(L.slice(A + Y)) && (Ce = `    ${L}`);
                  }
                  c += `
` + Ce, ae = true;
                }
                _ = !m.trim(), e = e.substring($e.length + 1), f = L.slice(T);
              }
            }
            let H = n.slice(R, r());
            i.loose || (p ? i.loose = true : this.rules.other.doubleBlankLine.test(H) && (p = true)), i.items.push({ type: "list_item", raw: H, task: !!this.options.gfm && this.rules.other.listIsTask.test(c), loose: false, text: c, tokens: [] });
          }
          let u = i.items.at(-1);
          if (u) u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
          else return;
          i.raw = n.slice(0, r()).trimEnd();
          let d = [], k = this.lexer.state.top;
          for (let g of i.items) if (this.lexer.state.top = false, d.push(this.lexer.inlineQueue.length), g.tokens = this.lexer.blockTokens(g.text, []), !i.loose) {
            let c = g.tokens.filter((x) => x.type === "space"), R = c.length > 0 && c.some((x) => this.rules.other.anyLine.test(x.raw));
            i.loose = R;
          }
          this.lexer.state.top = k;
          for (let g = 0; g < i.items.length; g++) {
            let c = i.items[g], R = c.tokens[0];
            if (c.task && (R?.type === "text" || R?.type === "paragraph")) {
              c.text = c.text.replace(this.rules.other.listReplaceTask, ""), R.raw = R.raw.replace(this.rules.other.listReplaceTask, ""), R.text = R.text.replace(this.rules.other.listReplaceTask, "");
              let x = this.lexer.inlineQueue;
              for (let f = d[g]; f < x.length; f++) if (x[f].tokens === R.tokens) {
                x[f].src = x[f].src.replace(this.rules.other.listReplaceTask, "");
                break;
              }
              let w = this.rules.other.listTaskCheckbox.exec(c.raw);
              if (w) {
                let f = { type: "checkbox", raw: w[0] + " ", checked: w[0] !== "[ ]" };
                c.checked = f.checked, i.loose ? c.tokens[0] && ["paragraph", "text"].includes(c.tokens[0].type) && "tokens" in c.tokens[0] && c.tokens[0].tokens ? (c.tokens[0].raw = f.raw + c.tokens[0].raw, c.tokens[0].text = f.raw + c.tokens[0].text, c.tokens[0].tokens.unshift(f)) : c.tokens.unshift({ type: "paragraph", raw: f.raw, text: f.raw, tokens: [f] }) : c.tokens.unshift(f);
              }
            } else c.task && (c.task = false);
          }
          if (i.loose) for (let g of i.items) {
            g.loose = true;
            for (let c of g.tokens) c.type === "text" && (c.type = "paragraph");
          }
          return i;
        }
      }
      html(e) {
        let t = this.rules.block.html.exec(e);
        if (t) {
          if (this.lexer.state.lastToken?.type === "paragraph" && !this.rules.other.htmlBeginRegex(4).test(e)) return;
          let n = Pe(t[0]);
          return { type: "html", block: true, raw: n, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: n };
        }
      }
      def(e) {
        let t = this.rules.block.def.exec(e);
        if (t) {
          if (!this.rules.other.startAngleBracket.test(t[2]) && ye(t[2], "()") !== -1) return;
          let n = K(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
          return { type: "def", tag: n, raw: z(t[0], `
`), href: r, title: s };
        }
      }
      table(e) {
        let t, n;
        if (this.options.gfm && !this.options.pedantic) {
          let i = this.rules.other.tableHeader.exec(e);
          if (!i || !this.rules.other.tableDelimiter.test(i[2]) || (t = pe(i[1]), n = i[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
        }
        let r = this.rules.block.table.exec(e);
        if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
        t ??= pe(r[1]), n ??= r[2].replace(this.rules.other.tableAlignChars, "").split("|");
        let s = r[3]?.trim() ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], o = { type: "table", raw: z(r[0], `
`), header: [], align: [], rows: [] };
        if (t.length === n.length) {
          for (let i of n) this.rules.other.tableAlignRight.test(i) ? o.align.push("right") : this.rules.other.tableAlignCenter.test(i) ? o.align.push("center") : this.rules.other.tableAlignLeft.test(i) ? o.align.push("left") : o.align.push(null);
          for (let i = 0; i < t.length; i++) o.header.push({ text: t[i], tokens: this.lexer.inline(t[i]), header: true, align: o.align[i] });
          for (let i of s) o.rows.push(pe(i, o.header.length).map((a, p) => ({ text: a, tokens: this.lexer.inline(a), header: false, align: o.align[p] })));
          return o;
        }
      }
      lheading(e) {
        let t = this.rules.block.lheading.exec(e);
        if (t) {
          let n = t[1].trim();
          return { type: "heading", raw: z(t[0], `
`), depth: t[2].charAt(0) === "=" ? 1 : 2, text: n, tokens: this.lexer.inline(n) };
        }
      }
      paragraph(e) {
        let t = this.rules.block.paragraph.exec(e);
        if (t) {
          let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
          return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
        }
      }
      text(e) {
        let t = this.rules.block.text.exec(e);
        if (t) {
          let n = t[0], r = t[0], s = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
          return s && (n += s[0], r += s[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
        }
      }
      escape(e) {
        if (e.charCodeAt(0) !== 92) return;
        let t = this.rules.inline.escape.exec(e);
        if (t) return { type: "escape", raw: t[0], text: t[1] };
      }
      tag(e) {
        if (e.charCodeAt(0) !== 60) return;
        let t = this.rules.inline.tag.exec(e);
        if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
      }
      link(e) {
        if (this.lexer.state.linkParenPossible === false) return;
        let t = e.charCodeAt(0);
        if (t !== 91 && t !== 33) return;
        let n = this.rules.inline.link.exec(e);
        if (n) {
          let r = n[0].charAt(0) === "!" ? 2 : 1;
          if (!this.options.pedantic && Ve(e, n[1], r, this.rules)) return;
          let s = n[2].trim();
          if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s)) {
            if (!this.rules.other.endAngleBracket.test(s)) return;
            let p = z(s.slice(0, -1), "\\");
            if ((s.length - p.length) % 2 === 0) return;
          } else {
            let p = ye(n[2], "()");
            if (p === -2) return;
            if (p > -1) {
              let d = (n[0].indexOf("!") === 0 ? 5 : 4) + n[1].length + p;
              n[2] = n[2].substring(0, p), n[0] = n[0].substring(0, d).trim(), n[3] = "";
            }
          }
          let o = z(n[0].slice(0, -1), "\\");
          if ((n[0].length - o.length) % 2 === 0) return;
          let i = n[2], a = "";
          if (this.options.pedantic) {
            let p = this.rules.other.pedanticHrefTitle.exec(i);
            p && (i = p[1], a = p[3]);
          } else a = n[3] ? n[3].slice(1, -1) : "";
          return this.options.pedantic && (i = i.trim()), this.rules.other.startAngleBracket.test(i) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s) ? i = i.slice(1) : i = i.slice(1, -1)), Xe(n, { href: i && i.replace(this.rules.inline.anyPunctuation, "$1"), title: a && a.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
        }
      }
      reflink(e, t) {
        let n = e.charCodeAt(0);
        if (n !== 91 && n !== 33) return;
        let r;
        if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
          let s = r[0].charAt(0) === "!" ? 2 : 1;
          if (!this.options.pedantic && Ve(e, r[1], s, this.rules)) return;
          let o = t[K(r[2] || r[1], this.options.pedantic)];
          if (!o) {
            let i = r[0].charAt(0);
            return { type: "text", raw: i, text: i };
          }
          return Xe(r, o, r[0], this.lexer, this.rules);
        }
      }
      emStrong(e, t, n = "") {
        let r = this.rules.inline.emStrongLDelim.exec(e);
        if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
        let s = r[0][0], o = n === s, i = t.length - e.length, a = i;
        for (; !this.options.pedantic && a > 0 && t[a - 1] === s; ) a--;
        let p = [...t.slice(Math.max(0, a - 2), a)].at(-1) ?? "", u = p === "*" || p === "_" || !!this.rules.inline.punctuation.exec(p);
        a < i && (n = p);
        let d = a < i ? u : n === "*" || n === "_" || !!this.rules.inline.punctuation.exec(n);
        if (r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
        let k = r[1] || r[3] || "";
        if (!k || !n || d) {
          let g = [...r[0]].length - 1, c, R, x = g, w = 0, f = i - a + g, m = !this.options.pedantic && !!p.trim() && (!!k || s === "*" && !u);
          if (s !== "*" && s !== "_") return;
          let _ = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, T = ce(this, t, s), H = t.length - e.length + g;
          if (T < H) return;
          t = t.slice(-1 * e.length + g);
          let D = T - H;
          for (_.lastIndex = 0; (r = _.exec(t)) !== null && !(r.index > D); ) {
            if (c = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !c) continue;
            R = [...c].length;
            let V = R > x - g;
            if (r[3] || r[4]) {
              x += R;
              continue;
            } else if ((r[5] || r[6] || m && V) && f % 3 && !((f + R) % 3)) {
              if (o && (r[5] || r[6])) break;
              w += R;
              continue;
            }
            if (x -= R, x > 0) continue;
            R = Math.min(R, R + x + w);
            let ie = [...r[0]][0].length, Z = e.slice(0, g + r.index + ie + R);
            if (Math.min(g, R) % 2) {
              let oe = Z.slice(1, -1);
              return { type: "em", raw: Z, text: oe, tokens: this.lexer.inlineTokens(oe) };
            }
            let J = Z.slice(2, -2);
            return { type: "strong", raw: Z, text: J, tokens: this.lexer.inlineTokens(J) };
          }
        }
      }
      codespan(e) {
        if (e.charCodeAt(0) !== 96) return;
        let t = this.rules.inline.code.exec(e);
        if (t) {
          let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
          return r && s && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
        }
      }
      br(e) {
        let t = e.charCodeAt(0);
        if (t !== 32 && t !== 92 && t !== 10) return;
        let n = this.rules.inline.br.exec(e);
        if (n) return { type: "br", raw: n[0] };
      }
      del(e, t, n = "") {
        if (e.charCodeAt(0) !== 126) return;
        let r = this.rules.inline.delLDelim.exec(e);
        if (!r) return;
        if (!(r[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
          let o = [...r[0]].length - 1, i, a, p = o, u = this.rules.inline.delRDelim, d = he(this, t), k = t.length - e.length + o;
          if (d < k) return;
          t = t.slice(-1 * e.length + o);
          let g = d - k;
          for (u.lastIndex = 0; (r = u.exec(t)) !== null && !(r.index > g); ) {
            if (i = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !i || (a = [...i].length, a !== o)) continue;
            if (r[3] || r[4]) {
              p += a;
              continue;
            }
            if (p -= a, p > 0) continue;
            a = Math.min(a, a + p);
            let c = [...r[0]][0].length, R = e.slice(0, o + r.index + c + a), x = R.slice(o, -o);
            return { type: "del", raw: R, text: x, tokens: this.lexer.inlineTokens(x) };
          }
        }
      }
      autolink(e) {
        if (e.charCodeAt(0) !== 60) return;
        let t = this.rules.inline.autolink.exec(e);
        if (t) {
          let n, r;
          return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
        }
      }
      url(e) {
        let t;
        if (t = this.rules.inline.url.exec(e)) {
          let n, r;
          if (t[2] === "@") n = t[0], r = "mailto:" + n;
          else {
            let s;
            do
              s = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
            while (s !== t[0]);
            n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
          }
          return { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
        }
      }
      inlineText(e) {
        let t = this.rules.inline.text.exec(e);
        if (t) {
          let n = this.lexer.state.inRawBlock;
          return { type: "text", raw: t[0], text: n ? t[0] : Qe(t[0]), escaped: n };
        }
      }
    };
    y = class l {
      tokens;
      options;
      state;
      inlineQueue;
      tokenizer;
      constructor(e) {
        this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || $, this.options.tokenizer = this.options.tokenizer || new C(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
        let t = { other: b, block: re.normal, inline: W.normal };
        this.options.pedantic ? (t.block = re.pedantic, t.inline = W.pedantic) : this.options.gfm && (t.block = re.gfm, this.options.breaks ? t.inline = W.breaks : t.inline = W.gfm), this.tokenizer.rules = t;
      }
      static get rules() {
        return { block: re, inline: W };
      }
      static lex(e, t) {
        return new l(t).lex(e);
      }
      static lexInline(e, t) {
        let n = new l(t);
        return e.includes("\r") && (e = e.replace(b.carriageReturn, `
`)), n.inlineTokens(e);
      }
      lex(e) {
        e = e.replace(b.carriageReturn, `
`), this.blockTokens(e, this.tokens);
        for (let t = 0; t < this.inlineQueue.length; t++) {
          let n = this.inlineQueue[t];
          this.state.inRawBlock = false, this.inlineTokens(n.src, n.tokens);
        }
        return this.inlineQueue = [], this.tokens;
      }
      blockTokens(e, t = [], n = false) {
        this.tokenizer.lexer = this;
        let r = this.state.lastToken;
        this.options.pedantic && (e = e.replace(b.tabCharGlobal, "    ").replace(b.spaceLine, ""));
        let s = 1 / 0, o, i = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === C.prototype.paragraph;
        for (; e; ) {
          if (e.length < s) s = e.length;
          else {
            this.infiniteLoopError(e.charCodeAt(0));
            break;
          }
          this.state.lastToken = t.at(-1);
          let a;
          if (this.options.extensions?.block?.some((u) => (a = u.call({ lexer: this }, e, t)) ? (e = e.substring(a.raw.length), t.push(a), true) : false)) continue;
          if (a = this.tokenizer.space(e)) {
            e = e.substring(a.raw.length);
            let u = t.at(-1);
            a.raw.length === 1 && u !== void 0 ? u.raw += `
` : t.push(a);
            continue;
          }
          if (a = this.tokenizer.code(e)) {
            e = e.substring(a.raw.length);
            let u = t.at(-1);
            u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.at(-1).src = u.text) : t.push(a);
            continue;
          }
          if (a = this.tokenizer.fences(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.heading(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.hr(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.blockquote(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.list(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.html(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.def(e)) {
            e = e.substring(a.raw.length);
            let u = t.at(-1);
            u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.raw, this.inlineQueue.at(-1).src = u.text) : (this.tokens.links[a.tag] || (this.tokens.links[a.tag] = { href: a.href, title: a.title }), t.push(a));
            continue;
          }
          if (a = this.tokenizer.table(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          if (a = this.tokenizer.lheading(e)) {
            e = e.substring(a.raw.length), t.push(a);
            continue;
          }
          let p = e;
          if (this.options.extensions?.startBlock) {
            let u = 1 / 0, d = e.slice(1), k;
            this.options.extensions.startBlock.forEach((g) => {
              k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
            }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
          }
          if (this.state.top && (a = this.tokenizer.paragraph(p))) {
            let u = t.at(-1);
            (n || u === o && i) && u?.type === "paragraph" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text, o = u) : (t.push(a), o = a), n = p.length !== e.length, e = e.substring(a.raw.length);
            continue;
          }
          if (a = this.tokenizer.text(e)) {
            e = e.substring(a.raw.length);
            let u = t.at(-1);
            u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text) : t.push(a);
            continue;
          }
          if (e) {
            this.infiniteLoopError(e.charCodeAt(0));
            break;
          }
        }
        return this.state.top = true, this.state.lastToken = r, t;
      }
      inline(e, t = []) {
        return this.inlineQueue.push({ src: e, tokens: t }), t;
      }
      linkInText(e) {
        if (!e.includes("[")) return false;
        let t = this.tokenizer.rules.inline.link;
        for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return true;
        for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
          let r = n[0], s = r.lastIndexOf("[");
          if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, K(r.slice(s + 1, -1), this.options.pedantic))) && !(s > 1 && this.linkInText(r.slice(1, s - 1)))) return true;
        }
        return false;
      }
      inlineTokens(e, t = []) {
        this.tokenizer.lexer = this;
        let n = this.state.linkParenPossible;
        this.state.linkParenPossible = e.includes(")");
        try {
          return this.#t(e, t);
        } finally {
          this.state.linkParenPossible = n;
        }
      }
      #t(e, t) {
        let n = e.includes("*") || e.includes("_") || e.includes("~"), r = n || this.options.hooks?.emStrongMask || this.tokenizer.emStrong !== C.prototype.emStrong || this.tokenizer.del !== C.prototype.del ? this.#r(e) : e;
        if (!n) return this.#e(e, r, t);
        We(this.tokenizer, r);
        try {
          return this.#e(e, r, t);
        } finally {
          Ue(this.tokenizer);
        }
      }
      #e(e, t, n) {
        let r = false, s = "", o = 1 / 0;
        for (; e; ) {
          if (e.length < o) o = e.length;
          else {
            this.infiniteLoopError(e.charCodeAt(0));
            break;
          }
          r || (s = ""), r = false;
          let i;
          if (this.options.extensions?.inline?.some((u) => (i = u.call({ lexer: this }, e, n)) ? (e = e.substring(i.raw.length), n.push(i), true) : false)) continue;
          if (i = this.tokenizer.escape(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.tag(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.link(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.reflink(e, this.tokens.links)) {
            e = e.substring(i.raw.length);
            let u = n.at(-1);
            i.type === "text" && u?.type === "text" ? (u.raw += i.raw, u.text += i.text) : n.push(i);
            continue;
          }
          let a = e[0];
          if (a === "*" || a === "_") {
            let u = t.length - e.length;
            if (ce(this.tokenizer, t, a) <= u) {
              let k = 1;
              for (; k < e.length && e.charCodeAt(k) === a.charCodeAt(0); ) k++;
              let g = e.substring(0, k), c = n.at(-1);
              c?.type === "text" && !c.escaped ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: false }), e = e.substring(k), s = a, r = true;
              continue;
            }
          } else if (a === "~") {
            let u = t.length - e.length;
            if (he(this.tokenizer, t) <= u) {
              let k = 1;
              for (; k < e.length && e.charCodeAt(k) === 126; ) k++;
              let g = e.substring(0, k), c = n.at(-1);
              c?.type === "text" && !c.escaped ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: false }), e = e.substring(k), s = a, r = true;
              continue;
            }
          }
          if (i = this.tokenizer.emStrong(e, t, s)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.codespan(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.br(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.del(e, t, s)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (i = this.tokenizer.autolink(e)) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          if (!this.state.inLink && (i = this.tokenizer.url(e))) {
            e = e.substring(i.raw.length), n.push(i);
            continue;
          }
          let p = e;
          if (this.options.extensions?.startInline) {
            let u = 1 / 0, d = e.slice(1), k;
            this.options.extensions.startInline.forEach((g) => {
              k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
            }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
          }
          if (i = this.tokenizer.inlineText(p)) {
            e = e.substring(i.raw.length), i.raw.slice(-1) !== "_" && (s = i.raw.slice(-1)), r = true;
            let u = n.at(-1);
            u?.type === "text" ? (u.raw += i.raw, u.text += i.text) : n.push(i);
            continue;
          }
          if (e) {
            this.infiniteLoopError(e.charCodeAt(0));
            break;
          }
        }
        return n;
      }
      #n(e) {
        let { blockSkip: t, tag: n, autolink: r } = this.tokenizer.rules.inline, s = "", o = 0, i;
        for (t.lastIndex = 0; i = t.exec(e); ) {
          let a = i.index + (i[2] ? i[2].length : 0), p = i.index + i[0].length;
          if (e.charAt(a) === "<") {
            let u = e.slice(a), d = n.exec(u) || r.exec(u);
            if (!d) {
              t.lastIndex = a + 1;
              continue;
            }
            p = a + d[0].length, t.lastIndex = p;
          }
          s += e.slice(o, a) + "[" + "a".repeat(p - a - 2) + "]", o = p;
        }
        return s + e.slice(o);
      }
      #r(e) {
        let t = e;
        if (this.tokens.links && e.includes("[")) {
          let n = this.tokenizer.rules.inline.reflinkSearch, r = (s) => {
            let o = s.lastIndexOf("[");
            if (!Object.hasOwn(this.tokens.links, K(s.slice(o + 1, -1), this.options.pedantic))) return s;
            if (o > 1 && s.charAt(0) !== "!") {
              let i = s.slice(1, o - 1);
              if (this.linkInText(i)) return "[" + i.replace(n, r) + "][" + "a".repeat(s.length - o - 2) + "]";
            }
            return "[" + "a".repeat(s.length - 2) + "]";
          };
          t = t.replace(n, r);
        }
        return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s) => s ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replace(/`/g, "+") + r : n), t = this.#n(t), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
      }
      infiniteLoopError(e) {
        let t = "Infinite loop on byte: " + e;
        if (this.options.silent) console.error(t);
        else throw new Error(t);
      }
    };
    M = class {
      options;
      parser;
      constructor(e) {
        this.options = e || $;
      }
      space(e) {
        return "";
      }
      code({ text: e, lang: t, escaped: n }) {
        let r = (t || "").trim().match(b.notSpaceStart)?.[0], s = e ? e.replace(b.endingNewline, "") + `
` : "";
        return r ? '<pre><code class="language-' + P(r) + '">' + (n ? s : P(s, true)) + `</code></pre>
` : "<pre><code>" + (n ? s : P(s, true)) + `</code></pre>
`;
      }
      blockquote({ tokens: e }) {
        return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
      }
      html({ text: e }) {
        return e;
      }
      def(e) {
        return "";
      }
      heading({ tokens: e, depth: t }) {
        return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
      }
      hr(e) {
        return `<hr>
`;
      }
      list(e) {
        let t = e.ordered, n = e.start, r = "";
        for (let i = 0; i < e.items.length; i++) {
          let a = e.items[i];
          r += this.listitem(a);
        }
        let s = t ? "ol" : "ul", o = t && n !== 1 ? ' start="' + n + '"' : "";
        return "<" + s + o + `>
` + r + "</" + s + `>
`;
      }
      listitem(e) {
        return `<li>${this.parser.parse(e.tokens)}</li>
`;
      }
      checkbox({ checked: e }) {
        return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
      }
      paragraph({ tokens: e }) {
        return `<p>${this.parser.parseInline(e)}</p>
`;
      }
      table(e) {
        let t = "", n = "";
        for (let s = 0; s < e.header.length; s++) n += this.tablecell(e.header[s]);
        t += this.tablerow({ text: n });
        let r = "";
        for (let s = 0; s < e.rows.length; s++) {
          let o = e.rows[s];
          n = "";
          for (let i = 0; i < o.length; i++) n += this.tablecell(o[i]);
          r += this.tablerow({ text: n });
        }
        return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
      }
      tablerow({ text: e }) {
        return `<tr>
${e}</tr>
`;
      }
      tablecell(e) {
        let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
        return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
      }
      strong({ tokens: e }) {
        return `<strong>${this.parser.parseInline(e)}</strong>`;
      }
      em({ tokens: e }) {
        return `<em>${this.parser.parseInline(e)}</em>`;
      }
      codespan({ text: e }) {
        return `<code>${P(e, true)}</code>`;
      }
      br(e) {
        return "<br>";
      }
      del({ tokens: e }) {
        return `<del>${this.parser.parseInline(e)}</del>`;
      }
      link({ href: e, title: t, text: n, tokens: r, autolink: s }) {
        let o = s ? P(n, true) : this.parser.parseInline(r), i = we(e);
        if (i === null) return o;
        e = P(i, s);
        let a = '<a href="' + e + '"';
        return t && (a += ' title="' + P(t) + '"'), a += ">" + o + "</a>", a;
      }
      image({ href: e, title: t, text: n, tokens: r }) {
        r && (n = this.parser.parseInline(_e(r), this.parser.textRenderer));
        let s = we(e);
        if (s === null) return P(n);
        e = s;
        let o = `<img src="${P(e)}" alt="${P(n)}"`;
        return t && (o += ` title="${P(t)}"`), o += ">", o;
      }
      text(e) {
        return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : P(e.text);
      }
    };
    q = class {
      parser;
      strong({ text: e, tokens: t }) {
        return t ? this.parser.parseInline(t, this) : e;
      }
      em({ text: e, tokens: t }) {
        return t ? this.parser.parseInline(t, this) : e;
      }
      codespan({ text: e }) {
        return e;
      }
      del({ text: e, tokens: t }) {
        return t ? this.parser.parseInline(t, this) : e;
      }
      html({ text: e }) {
        return e;
      }
      text({ text: e }) {
        return e;
      }
      link({ text: e, tokens: t }) {
        return t ? this.parser.parseInline(t, this) : e;
      }
      image({ text: e, tokens: t }) {
        return t ? this.parser.parseInline(t, this) : e;
      }
      br() {
        return `
`;
      }
      checkbox({ raw: e }) {
        return e;
      }
    };
    S = class l2 {
      options;
      renderer;
      textRenderer;
      constructor(e) {
        this.options = e || $, this.options.renderer = this.options.renderer || new M(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new q(), this.textRenderer.parser = this;
      }
      static parse(e, t) {
        return new l2(t).parse(e);
      }
      static parseInline(e, t) {
        return new l2(t).parseInline(e);
      }
      parse(e) {
        this.renderer.parser = this;
        let t = "";
        for (let n = 0; n < e.length; n++) {
          let r = e[n], s = this.options.extensions?.renderers;
          if (s && Object.hasOwn(s, r.type) && s[r.type]) {
            let i = r, a = s[i.type].call({ parser: this }, i);
            if (a !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(i.type)) {
              t += a === false ? "" : a ?? "";
              continue;
            }
          }
          let o = r;
          switch (o.type) {
            case "space": {
              t += this.renderer.space(o);
              break;
            }
            case "hr": {
              t += this.renderer.hr(o);
              break;
            }
            case "heading": {
              t += this.renderer.heading(o);
              break;
            }
            case "code": {
              t += this.renderer.code(o);
              break;
            }
            case "table": {
              t += this.renderer.table(o);
              break;
            }
            case "blockquote": {
              t += this.renderer.blockquote(o);
              break;
            }
            case "list": {
              t += this.renderer.list(o);
              break;
            }
            case "checkbox": {
              t += this.renderer.checkbox(o);
              break;
            }
            case "html": {
              t += this.renderer.html(o);
              break;
            }
            case "def": {
              t += this.renderer.def(o);
              break;
            }
            case "paragraph": {
              t += this.renderer.paragraph(o);
              break;
            }
            case "text": {
              t += this.renderer.text(o);
              break;
            }
            default: {
              let i = 'Token with "' + o.type + '" type was not found.';
              if (this.options.silent) return console.error(i), "";
              throw new Error(i);
            }
          }
        }
        return t;
      }
      parseInline(e, t = this.renderer) {
        this.renderer.parser = this;
        let n = "";
        for (let r = 0; r < e.length; r++) {
          let s = e[r], o = this.options.extensions?.renderers;
          if (o && Object.hasOwn(o, s.type) && o[s.type]) {
            let a = o[s.type].call({ parser: this }, s);
            if (a !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s.type)) {
              n += a === false ? "" : a ?? "";
              continue;
            }
          }
          let i = s;
          switch (i.type) {
            case "escape": {
              n += t.text(i);
              break;
            }
            case "html": {
              n += t.html(i);
              break;
            }
            case "link": {
              n += t.link(i);
              break;
            }
            case "image": {
              n += t.image(i);
              break;
            }
            case "checkbox": {
              n += t.checkbox(i);
              break;
            }
            case "strong": {
              n += t.strong(i);
              break;
            }
            case "em": {
              n += t.em(i);
              break;
            }
            case "codespan": {
              n += t.codespan(i);
              break;
            }
            case "br": {
              n += t.br(i);
              break;
            }
            case "del": {
              n += t.del(i);
              break;
            }
            case "text": {
              n += t.text(i);
              break;
            }
            default: {
              let a = 'Token with "' + i.type + '" type was not found.';
              if (this.options.silent) return console.error(a), "";
              throw new Error(a);
            }
          }
        }
        return n;
      }
    };
    B = class {
      options;
      block;
      constructor(e) {
        this.options = e || $;
      }
      static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
      static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
      preprocess(e) {
        return e;
      }
      postprocess(e) {
        return e;
      }
      processAllTokens(e) {
        return e;
      }
      emStrongMask(e) {
        return e;
      }
      provideLexer(e = this.block) {
        return e ? y.lex : y.lexInline;
      }
      provideParser(e = this.block) {
        return e ? S.parse : S.parseInline;
      }
    };
    se = class {
      defaults = G();
      options = this.setOptions;
      parse = this.parseMarkdown(true);
      parseInline = this.parseMarkdown(false);
      Parser = S;
      Renderer = M;
      TextRenderer = q;
      Lexer = y;
      Tokenizer = C;
      Hooks = B;
      constructor(...e) {
        this.use(...e);
      }
      walkTokens(e, t) {
        let n = [];
        for (let r of e) switch (v(n, t.call(this, r)), r.type) {
          case "table": {
            let s = r;
            for (let o of s.header) v(n, this.walkTokens(o.tokens, t));
            for (let o of s.rows) for (let i of o) v(n, this.walkTokens(i.tokens, t));
            break;
          }
          case "list": {
            let s = r;
            v(n, this.walkTokens(s.items, t));
            break;
          }
          default: {
            let s = r;
            this.defaults.extensions?.childTokens?.[s.type] ? this.defaults.extensions.childTokens[s.type].forEach((o) => {
              if (s[o]) {
                let i = s[o].flat(1 / 0);
                v(n, this.walkTokens(i, t));
              }
            }) : s.tokens && v(n, this.walkTokens(s.tokens, t));
          }
        }
        return n;
      }
      use(...e) {
        let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
        return e.forEach((n) => {
          let r = { ...n };
          if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s) => {
            if (!s.name) throw new Error("extension name required");
            if ("renderer" in s && s.renderer) {
              let o = s.renderer, i = t.renderers[s.name];
              i ? t.renderers[s.name] = function(...a) {
                let p = o.apply(this, a);
                return p === false && (p = i.apply(this, a)), p;
              } : t.renderers[s.name] = o;
            }
            if ("tokenizer" in s && s.tokenizer) {
              if (!s.level || s.level !== "block" && s.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
              let o = t[s.level];
              o ? o.unshift(s.tokenizer) : t[s.level] = [s.tokenizer], s.start && (s.level === "block" ? t.startBlock ? t.startBlock.push(s.start) : t.startBlock = [s.start] : s.level === "inline" && (t.startInline ? t.startInline.push(s.start) : t.startInline = [s.start]));
            }
            "childTokens" in s && s.childTokens && (t.childTokens[s.name] = s.childTokens);
          }), r.extensions = t), n.renderer) {
            let s = this.defaults.renderer || new M(this.defaults);
            for (let o in n.renderer) {
              if (!(o in s)) throw new Error(`renderer '${o}' does not exist`);
              if (["options", "parser"].includes(o)) continue;
              let i = o, a = n.renderer[i];
              if (a === void 0) continue;
              let p = s[i];
              s[i] = (...u) => {
                let d = a.apply(s, u);
                return d === false && (d = p.apply(s, u)), d === false ? "" : d ?? "";
              };
            }
            r.renderer = s;
          }
          if (n.tokenizer) {
            let s = this.defaults.tokenizer || new C(this.defaults);
            for (let o in n.tokenizer) {
              if (!(o in s)) throw new Error(`tokenizer '${o}' does not exist`);
              if (["options", "rules", "lexer"].includes(o)) continue;
              let i = o, a = n.tokenizer[i];
              if (a === void 0) continue;
              let p = s[i];
              s[i] = (...u) => {
                let d = a.apply(s, u);
                return d === false && (d = p.apply(s, u)), d;
              };
            }
            r.tokenizer = s;
          }
          if (n.hooks) {
            let s = this.defaults.hooks || new B();
            for (let o in n.hooks) {
              if (!(o in s)) throw new Error(`hook '${o}' does not exist`);
              if (["options", "block"].includes(o)) continue;
              let i = o, a = n.hooks[i];
              if (a === void 0) continue;
              let p = s[i];
              B.passThroughHooks.has(o) ? s[i] = (u) => {
                if (s.options.async && B.passThroughHooksRespectAsync.has(o)) return (async () => {
                  let k = await a.call(s, u);
                  return p.call(s, k);
                })();
                let d = a.call(s, u);
                return p.call(s, d);
              } : s[i] = (...u) => {
                if (s.options.async) return (async () => {
                  let k = await a.apply(s, u);
                  return k === false && (k = await p.apply(s, u)), k;
                })();
                let d = a.apply(s, u);
                return d === false && (d = p.apply(s, u)), d;
              };
            }
            r.hooks = s;
          }
          if (n.walkTokens) {
            let s = this.defaults.walkTokens, o = n.walkTokens;
            r.walkTokens = function(i) {
              let a = [];
              return v(a, o.call(this, i)), s && v(a, s.call(this, i)), a;
            };
          }
          this.defaults = { ...this.defaults, ...r };
        }), this;
      }
      setOptions(e) {
        return this.defaults = { ...this.defaults, ...e }, this;
      }
      lexer(e, t) {
        return y.lex(e, t ?? this.defaults);
      }
      parser(e, t) {
        return S.parse(e, t ?? this.defaults);
      }
      parseMarkdown(e) {
        return (n, r) => {
          let s = { ...r }, o = { ...this.defaults, ...s }, i = this.onError(!!o.silent, !!o.async);
          if (this.defaults.async === true && s.async === false) return i(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
          if (typeof n > "u" || n === null) return i(new Error("marked(): input parameter is undefined or null"));
          if (typeof n != "string") return i(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
          if (o.hooks && (o.hooks.options = o, o.hooks.block = e), o.async) return (async () => {
            let a = o.hooks ? await o.hooks.preprocess(n) : n, u = await (o.hooks ? await o.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(a, o), d = o.hooks ? await o.hooks.processAllTokens(u) : u;
            o.walkTokens && await Promise.all(this.walkTokens(d, o.walkTokens));
            let g = await (o.hooks ? await o.hooks.provideParser(e) : e ? S.parse : S.parseInline)(d, o);
            return o.hooks ? await o.hooks.postprocess(g) : g;
          })().catch(i);
          try {
            o.hooks && (n = o.hooks.preprocess(n));
            let p = (o.hooks ? o.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(n, o);
            o.hooks && (p = o.hooks.processAllTokens(p)), o.walkTokens && this.walkTokens(p, o.walkTokens);
            let d = (o.hooks ? o.hooks.provideParser(e) : e ? S.parse : S.parseInline)(p, o);
            return o.hooks && (d = o.hooks.postprocess(d)), d;
          } catch (a) {
            return i(a);
          }
        };
      }
      onError(e, t) {
        return (n) => {
          let r = n instanceof Error ? n : new Error(String(n));
          if (r.message += `
Please report this to https://github.com/markedjs/marked.`, e) {
            let s = "<p>An error occurred:</p><pre>" + P(r.message + "", true) + "</pre>";
            return t ? Promise.resolve(s) : s;
          }
          if (t) return Promise.reject(r);
          throw r;
        };
      }
    };
    F = new se();
    O.options = O.setOptions = function(l3) {
      return F.setOptions(l3), O.defaults = F.defaults, ge(O.defaults), O;
    };
    O.getDefaults = G;
    O.defaults = $;
    O.use = on;
    O.walkTokens = function(l3, e) {
      return F.walkTokens(l3, e);
    };
    O.parseInline = sn;
    O.Parser = S;
    O.parser = S.parse;
    O.Renderer = M;
    O.TextRenderer = q;
    O.Lexer = y;
    O.lexer = y.lex;
    O.Tokenizer = C;
    O.Hooks = B;
    O.parse = O;
    Xn = O.options;
    Vn = O.setOptions;
    Jn = O.walkTokens;
    Yn = O.parseInline;
    tr = S.parse;
    nr = y.lex;
  }
});

// src/tutor/ui.ts
function renderIndex(sessions, notice) {
  const rows = sessions.map((s) => `<div class="card"><a href="/s/${s.id}"><strong>${esc(s.repo)} #${s.pr}</strong></a> ${s.title ? `\u2014 ${esc(s.title)}` : ""}
    <div class="meta"><span class="badge">${esc(s.level)}</span><span>${esc(s.status)}</span></div></div>`).join("");
  return shell("Continuous Intelligence Tutor", `<header><div class="eyebrow">Continuous Intelligence Continuous Development</div><h1>Tutor</h1></header>
    ${notice ? `<div class="banner bad">${esc(notice)}</div>` : ""}${rows || `<p class="muted">No sessions yet. They appear when a PR check registers one.</p>`}`);
}
function renderSessionPage(id) {
  return shell("Continuous Intelligence Tutor", `<div id="app"><p class="muted"><span class="spin"></span>Loading\u2026</p></div>
<script>
const ID=${JSON.stringify(id)};
let S=null, view=null, timer=null;
const $=(h)=>{const t=document.createElement("template");t.innerHTML=h.trim();return t.content};
const esc=(s)=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","'":"&#39;"})[c]);
// Inline \`code\` in model-written prompts, choices and feedback (escaped first).
const fmt=(s)=>esc(s).replace(/\`([^\`]+)\`/g,"<code>$1</code>");
const pct=(n)=>Math.round((n??0)*100)+"%";
const key=(k)=>"ci-tutor:"+ID+":"+k;
const store={get(k){try{return JSON.parse(localStorage.getItem(key(k))||"null")}catch{return null}},set(k,v){try{localStorage.setItem(key(k),JSON.stringify(v))}catch{}}};

async function load(){
  const r=await fetch("/api/s/"+ID,{cache:"no-store"}); S=await r.json(); render();
  clearTimeout(timer); if(S.status==="generating"||S.status==="grading") timer=setTimeout(load,1500);
}
function header(){
  const step = S.status==="passed"?3 : (view==="assess"||S.status==="grading")?2 : 1;
  const cls=(n)=> n<step?"done":n===step?"on":"";
  return \`<header><div class="eyebrow">Continuous Intelligence Tutor</div><h1>\${esc(S.title||"Pull request")} <span class="muted">#\${S.pr}</span></h1>
  <div class="meta"><span>\${esc(S.repo)}</span><span class="badge">learning:\${esc(S.level)}</span><span>\${esc(S.levelDescription)}</span>
  <span>pass mark \${pct(S.passMark)}</span><span>commit <code>\${esc(S.headSha.slice(0,7))}</code></span><span>tutor: \${esc(S.provider)}</span></div></header>
  <nav class="steps"><span class="\${cls(1)}">1 \xB7 Learn</span><span class="\${cls(2)}">2 \xB7 Assess</span><span class="\${cls(3)}">3 \xB7 Merge-ready</span></nav>\`;
}
function concepts(){
  if(!S.concepts.length) return "";
  return \`<div class="card"><h2>What this PR asks you to understand</h2><ul class="concepts">\${S.concepts.map(c=>\`<li><strong>\${esc(c.title)}</strong>\${c.prior?' <span class="badge">already demonstrated in your vault</span>':""}<br><span class="muted">\${fmt(c.summary)}</span></li>\`).join("")}</ul></div>\`;
}
function busy(){ return \`<div class="card"><p><span class="spin"></span>\${esc(S.activity||"Working\u2026")}</p><p class="muted">Your Claude subscription is generating this on your machine. This usually takes under a minute.</p></div>\`; }
function lessons(){
  const read=store.get("read")||{};
  const all=S.lessons.every(l=>read[l.conceptId]);
  return S.lessons.map(l=>\`<article class="card lesson"><h2>\${esc(l.title)}</h2>\${l.html}
    <label class="check"><input type="checkbox" data-read="\${esc(l.conceptId)}" \${read[l.conceptId]?"checked":""}> I've studied this</label></article>\`).join("")
   + \`<div class="card"><button id="start" \${all?"":"disabled"}>Start the assessment</button> <span class="muted">\${all?"":"Tick each lesson once you've studied it."}</span></div>\`;
}
function lastFailed(){ const h=S.history.at(-1); return h && !h.passed ? h : null; }
function results(h){
  return h.results.map(r=>\`<div class="result"><div class="mark \${r.score>=0.7?"good":"poor"}">\${pct(r.score)}</div><div><div>\${fmt(r.prompt)}</div>
    <div class="muted">Your answer: \${esc(r.answer).slice(0,600)}</div><div>\${fmt(r.feedback)}</div></div></div>\`).join("");
}
function failed(h){
  return \`<div class="banner bad"><h2>Attempt \${h.n}: \${pct(h.score)} \u2014 not yet</h2><p>You need \${pct(S.passMark)}\${h.shortConcepts?.length?", and explanations of at least "+S.minChars+" characters per concept":""}. Study the course below, then retake with fresh questions.</p></div>
    <div class="card"><h2>Your answers</h2>\${results(h)}</div>
    \${h.remedialHtml?\`<article class="card lesson"><h2>Your targeted course</h2>\${h.remedialHtml}\${h.remedialPath?\`<p class="muted">Saved to Obsidian: \${esc(h.remedialPath)}</p>\`:""}</article>\`:""}
    <div class="card"><button id="retake">Start the retake</button></div>\`;
}
function assess(){
  const a=S.attempt, d=store.get("draft-"+a.n)||{};
  const qs=a.questions.map((q,i)=>{
    const head=\`<div class="kind">Question \${i+1} of \${a.questions.length} \xB7 \${q.kind==="mcq"?"multiple choice":q.kind==="debug"?"debugging exercise":"explain in your own words"}</div><h3>\${fmt(q.prompt)}</h3>\`;
    if(q.kind==="mcq") return \`<div class="q">\${head}\${q.choices.map((c,j)=>\`<label class="choice"><input type="radio" name="\${esc(q.id)}" value="\${j}" \${String(d[q.id])===String(j)?"checked":""}><span>\${fmt(c)}</span></label>\`).join("")}</div>\`;
    return \`<div class="q">\${head}<textarea name="\${esc(q.id)}" data-explain="\${q.kind==="explain"?1:0}" placeholder="Explain it as you would to a teammate reviewing this PR.">\${esc(d[q.id]||"")}</textarea><div class="count" data-count="\${esc(q.id)}"></div></div>\`;
  }).join("");
  return \`<form id="quiz" class="card"><h2>Assessment \xB7 attempt \${a.n}</h2><p class="muted">Explanations are saved to your Obsidian vault as evidence when you pass. Minimum \${S.minChars} characters of explanation per concept.</p>\${qs}
    <p style="margin-top:20px"><button type="submit">Submit for grading</button> <button type="button" class="secondary" id="back">Back to the lessons</button></p></form>\`;
}
function passed(){
  const p=S.push||{}, r=S.record||{};
  return \`<div class="banner ok"><h2>Passed: \${pct(r.score)} at \${esc(r.level)}</h2><p>Your knowledge is recorded in Obsidian and the signed record is bound to commit <code>\${esc(S.headSha.slice(0,7))}</code>.</p></div>
    <div class="card"><h2>\${p.ok?"Record pushed":"Push the record yourself"}</h2><p>\${esc(p.message||"")}</p>
    \${p.ok?"":\`<p>Save this as <code>.continuous-intelligence/records/pr-\${S.pr}.json</code> on the PR branch, commit and push:</p><pre><code>\${esc(p.recordJson||"")}</code></pre>\`}</div>
    <div class="card"><h2>Evidence</h2><ul>\${(r.evidence||[]).map(e=>\`<li><strong>\${esc(e.concept)}</strong> \u2014 \${esc(e.notePath)} <span class="muted">(\${esc(e.source)}, \${e.chars} chars)</span></li>\`).join("")}</ul></div>
    \${S.history.length?\`<div class="card"><h2>Your answers</h2>\${results(S.history.at(-1))}</div>\`:""}\`;
}
function render(){
  const app=document.getElementById("app");
  let body="";
  if(S.error && S.status==="error") body=\`<div class="banner bad"><h2>The tutor hit a problem</h2><p>\${esc(S.error)}</p></div>\`;
  else if(S.status==="generating"||S.status==="grading") body=concepts()+busy();
  else if(S.status==="passed") body=passed();
  else if(S.status==="ready"){
    if(!view) view = lastFailed() ? "failed" : (store.get("view")==="assess" ? "assess" : "learn");
    body = view==="failed" ? failed(lastFailed()) : view==="assess" ? assess() : concepts()+lessons();
  }
  app.replaceChildren($(header()+body));
  wire();
}
function counts(){
  document.querySelectorAll("[data-count]").forEach(el=>{const t=document.querySelector('textarea[name="'+CSS.escape(el.dataset.count)+'"]');
    const n=t.value.trim().length, need=t.dataset.explain==="1"; el.textContent=n+" characters"+(need?" \xB7 minimum "+S.minChars+" per concept":""); el.classList.toggle("short",need&&n<S.minChars);});
}
function wire(){
  document.querySelectorAll("[data-read]").forEach(cb=>cb.onchange=()=>{const r=store.get("read")||{};r[cb.dataset.read]=cb.checked;store.set("read",r);render();});
  const go=(v)=>{view=v;store.set("view",v);render();scrollTo(0,0)};
  document.getElementById("start")?.addEventListener("click",()=>go("assess"));
  document.getElementById("retake")?.addEventListener("click",()=>go("assess"));
  document.getElementById("back")?.addEventListener("click",()=>go("learn"));
  const f=document.getElementById("quiz"); if(!f) return;
  const save=()=>{const d={};new FormData(f).forEach((v,k)=>d[k]=v);store.set("draft-"+S.attempt.n,d);counts();};
  f.addEventListener("input",save); counts();
  f.addEventListener("submit",async(e)=>{e.preventDefault();
    const answers={};
    for(const q of S.attempt.questions){const v=new FormData(f).get(q.id); if(v===null||v===""){alertBox("Answer every question before submitting.");return;} answers[q.id]=q.kind==="mcq"?Number(v):String(v);}
    f.querySelector("button[type=submit]").disabled=true;
    const r=await fetch("/api/s/"+ID+"/submit",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({attempt:S.attempt.n,answers})});
    if(!r.ok){alertBox((await r.json()).error||"Submit failed");f.querySelector("button[type=submit]").disabled=false;return;}
    view=null; store.set("view",null); load();
  });
}
function alertBox(msg){const f=document.getElementById("quiz");f.querySelector(".banner")?.remove();f.prepend($(\`<div class="banner bad">\${esc(msg)}</div>\`));scrollTo(0,0);}
load();
</script>`);
}
var esc, md, renderMarkdown, CSS, shell;
var init_ui = __esm({
  "src/tutor/ui.ts"() {
    "use strict";
    init_marked_esm();
    esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    md = new se({ gfm: true, renderer: { html: ({ text }) => esc(text) } });
    renderMarkdown = (text) => md.parse(text, { async: false });
    CSS = `
:root{--bg:#f7f6f3;--panel:#fff;--ink:#1d1d1f;--muted:#6b6b70;--line:#e4e2dc;--accent:#4f46e5;--accent-ink:#fff;--ok:#15803d;--ok-bg:#ecfdf3;--bad:#b42318;--bad-bg:#fef3f2;--code:#f1efe9}
@media (prefers-color-scheme:dark){:root{--bg:#121214;--panel:#1b1b1f;--ink:#ececf1;--muted:#9a9aa5;--line:#2c2c33;--accent:#8b85ff;--accent-ink:#0d0d12;--ok:#4ade80;--ok-bg:#0f2a1a;--bad:#f97066;--bad-bg:#2d1513;--code:#24242b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 16px 80px}
header .eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-size:26px;line-height:1.25;margin:4px 0 6px}h2{font-size:20px;margin:0 0 8px}h3{font-size:17px}
.meta{color:var(--muted);font-size:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.badge{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:1px 10px;font-size:13px;background:var(--panel)}
.steps{display:flex;gap:6px;margin:22px 0;flex-wrap:wrap}.steps span{flex:1;min-width:110px;text-align:center;padding:8px;border-radius:8px;background:var(--panel);border:1px solid var(--line);color:var(--muted);font-size:14px}
.steps span.on{border-color:var(--accent);color:var(--ink);font-weight:600}.steps span.done{color:var(--ok)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:20px 22px;margin:14px 0}
.lesson{border-left:3px solid var(--accent)}.lesson pre{background:var(--code);padding:12px;border-radius:8px;overflow:auto;font-size:14px}
code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.92em;overflow-wrap:anywhere}pre{max-width:100%;overflow:auto}main{overflow-wrap:break-word}pre code{background:none;padding:0}
label.check{display:flex;gap:8px;align-items:center;margin-top:12px;font-weight:600;cursor:pointer}
button{font:inherit;font-weight:600;border:0;border-radius:8px;padding:10px 18px;background:var(--accent);color:var(--accent-ink);cursor:pointer}
button[disabled]{opacity:.45;cursor:not-allowed}button.secondary{background:transparent;color:var(--ink);border:1px solid var(--line)}
.q{margin:18px 0 0;padding-top:18px;border-top:1px solid var(--line)}.q:first-child{border:0;padding:0;margin:0}
.q .kind{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.choice{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin:6px 0;cursor:pointer}
.choice:has(input:checked){border-color:var(--accent)}
textarea{width:100%;min-height:150px;font:inherit;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink)}
.count{font-size:13px;color:var(--muted);text-align:right}.count.short{color:var(--bad)}
.result{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.result:first-of-type{border:0}
.mark{font-weight:700;min-width:48px}.good{color:var(--ok)}.poor{color:var(--bad)}
.banner{border-radius:12px;padding:18px 22px;margin:14px 0;border:1px solid var(--line)}.banner.ok{background:var(--ok-bg);border-color:var(--ok)}.banner.bad{background:var(--bad-bg);border-color:var(--bad)}
.spin{display:inline-block;width:16px;height:16px;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:s 1s linear infinite;vertical-align:-3px;margin-right:8px}@keyframes s{to{transform:rotate(360deg)}}
.muted{color:var(--muted)}a{color:var(--accent)}ul.concepts{padding-left:18px}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
`;
    shell = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;
  }
});

// src/tutor/deeptutor.ts
import { chmodSync, existsSync as existsSync5, mkdirSync as mkdirSync4 } from "node:fs";
import { join as join7 } from "node:path";
async function recordQuizResults(dt2, workspace, sessionId2, turnId, answers) {
  const res = await fetch(`${dt2.o.apiUrl}/api/sessions/${sessionId2}/quiz-results`, {
    method: "POST",
    body: JSON.stringify({ answers, turn_id: turnId }),
    headers: { "content-type": "application/json", "x-deeptutor-workspace": workspace, ...dt2.o.token ? { authorization: `Bearer ${dt2.o.token}` } : {} }
  });
  if (!res.ok) throw new Error(`DeepTutor quiz-results \u2192 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return await res.json();
}
function cleanVerdict(line) {
  return line.replace(/\*\*/g, "").replace(/^\s*[✅⚠️❌\uFE0F]+\s*/u, "").replace(/^(correct|incorrect|partially correct|partly correct)\b\s*(\([^)]*\))?\s*[:.\-–—]?\s*/i, "").trim();
}
var TURN_IDLE_MS, DeepTutor;
var init_deeptutor = __esm({
  "src/tutor/deeptutor.ts"() {
    "use strict";
    TURN_IDLE_MS = 4 * 6e4;
    DeepTutor = class {
      constructor(o) {
        this.o = o;
      }
      o;
      wsCache = /* @__PURE__ */ new Map();
      headers(ws) {
        return {
          "content-type": "application/json",
          ...ws ? { "x-deeptutor-workspace": ws } : {},
          ...this.o.token ? { authorization: `Bearer ${this.o.token}` } : {}
        };
      }
      async api(path, init = {}) {
        const res = await fetch(`${this.o.apiUrl}${path}`, { ...init, headers: { ...this.headers(init.ws), ...init.headers } });
        const text = await res.text();
        if (!res.ok) throw new Error(`DeepTutor ${init.method ?? "GET"} ${path} \u2192 ${res.status}: ${text.slice(0, 300)}`);
        return text ? JSON.parse(text) : {};
      }
      wsUrl(path, workspace) {
        const u = new URL(path, this.o.apiUrl.replace(/^http/, "ws"));
        if (workspace) u.searchParams.set("dt_workspace", workspace);
        if (this.o.token) u.searchParams.set("token", this.o.token);
        return u.toString();
      }
      async health() {
        try {
          return (await fetch(`${this.o.apiUrl}/health/ready`)).ok;
        } catch {
          return false;
        }
      }
      /** One DeepTutor workspace per repository: its own sessions, question notebook and history. */
      ensureWorkspace(repo) {
        return this.ensureNamedWorkspace(
          `ci: ${repo}`,
          repo.replace(/[^\w.-]+/g, "__"),
          `Learning workspace for pull requests in ${repo}. The learner must understand the code they merge.`
        );
      }
      /** Finds or registers a workspace by display name; its folder lives under <workspaces>/ci/<slug>. */
      async ensureNamedWorkspace(name, slug2, instructions) {
        const cached = this.wsCache.get(name);
        if (cached) return cached;
        const list = await this.api("/api/settings/workspace/registrations");
        let id = list.workspaces.find((w) => w.display_name === name && !w.archived)?.workspace_id;
        if (!id) {
          const hostDir = join7(this.o.workspaceHostDir, "ci", slug2);
          if (!existsSync5(hostDir)) mkdirSync4(hostDir, { recursive: true, mode: 511 });
          try {
            chmodSync(hostDir, 511);
          } catch {
          }
          const res = await this.api("/api/settings/workspace/registrations", {
            method: "POST",
            body: JSON.stringify({ name, path: `${this.containerRoot()}/ci/${slug2}`, instructions })
          });
          id = res.workspace.workspace_id;
        }
        this.wsCache.set(name, id);
        return id;
      }
      containerRoot() {
        return this.o.workspaceContainerDir ?? "/workspace";
      }
      /** Question-bank upsert (no chat session needed with origin_type "external_import"). */
      upsertEntry(workspace, entry) {
        return this.api("/api/question-notebook/entries/upsert", { method: "POST", ws: workspace, body: JSON.stringify(entry) });
      }
      async listEntries(workspace, query) {
        const q2 = new URLSearchParams({ limit: "200", ...query });
        return (await this.api(`/api/question-notebook/entries?${q2}`, { ws: workspace })).items;
      }
      /** A spaced-repetition review (SM-2 in DeepTutor's Practice). self_report skips answer checking. */
      practiceReview(workspace, entryId, version, rating, requestId) {
        return this.api(`/api/question-notebook/practice/questions/${entryId}/review`, {
          method: "POST",
          ws: workspace,
          body: JSON.stringify({ answer: "", self_report: true, request_id: requestId, version, rating })
        });
      }
      /** Hard-deletes a session (e.g. an exam-generation chat that holds answer keys): DeepTutor purges only from its recycle bin. */
      async purgeSession(workspace, sessionId2) {
        await this.api(`/api/sessions/${sessionId2}`, { method: "DELETE", ws: workspace }).catch(() => void 0);
        await this.api(`/api/sessions/${sessionId2}/purge`, { method: "DELETE", ws: workspace });
      }
      /**
       * Runs one unified turn (protocol 2.0) and waits for it to finish. Retries turns that Claude's
       * safety classifier rejects. Those are intermittent false positives on security-heavy code reviews.
       */
      async runTurn(workspace, req) {
        for (let attempt = 1; ; attempt++) {
          try {
            return await this.runTurnOnce(workspace, req);
          } catch (e) {
            const msg = e.message;
            if (attempt >= 3 || !/safeguards|safety classifier/i.test(msg)) throw e;
            await new Promise((r) => setTimeout(r, 2e3 * attempt));
          }
        }
      }
      runTurnOnce(workspace, req) {
        return new Promise((resolve2, reject) => {
          const ws = new WebSocket(this.wsUrl("/ws", workspace));
          const out = { sessionId: req.sessionId ?? "", turnId: "", text: "", qaPairs: [] };
          let settled = false, lastError = "";
          let idle;
          const finish = (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(idle);
            try {
              ws.close();
            } catch {
            }
            if (err) reject(err);
            else resolve2(out);
          };
          const arm = () => {
            clearTimeout(idle);
            idle = setTimeout(() => finish(new Error(`DeepTutor ${req.capability} turn went silent for ${TURN_IDLE_MS / 1e3}s`)), TURN_IDLE_MS);
          };
          arm();
          ws.onopen = () => ws.send(JSON.stringify({
            type: "start_turn",
            protocol_version: "2.0",
            content: req.content,
            capability: req.capability,
            knowledge_bases: [],
            tools: [],
            ...req.sessionId ? { session_id: req.sessionId } : {},
            ...req.config ? { config: req.config } : {}
          }));
          ws.onmessage = (m) => {
            arm();
            const e = JSON.parse(String(m.data));
            if (e.session_id && e.session_id !== out.sessionId) {
              out.sessionId = e.session_id;
              req.onSession?.(e.session_id);
            }
            if (e.turn_id) out.turnId = e.turn_id;
            if (e.type === "result") {
              const md2 = e.metadata ?? {};
              out.text = md2.response ?? out.text;
              out.qaPairs = (md2.summary?.results ?? []).map((r) => r.qa_pair).filter(Boolean);
            }
            if (e.type === "error") lastError = String(e.content || JSON.stringify(e.metadata ?? {})).slice(0, 400);
            if (e.type === "done") {
              const status = e.metadata?.status;
              if (status && status !== "completed") finish(new Error(`DeepTutor ${req.capability} turn ${status}: ${lastError || "no detail"}`));
              else if (req.capability === "deep_question" && !out.qaPairs.length) finish(new Error(`DeepTutor produced no quiz: ${lastError || "empty result"}`));
              else finish();
            }
          };
          ws.onerror = () => finish(new Error(`cannot reach DeepTutor at ${this.o.apiUrl}`));
          ws.onclose = (ev) => finish(new Error(`DeepTutor closed the ${req.capability} turn before it finished (code ${ev.code})${lastError ? `: ${lastError}` : ""}`));
        });
      }
      /** DeepTutor's AI judge (on your Claude subscription). Returns 1 / 0.5 / 0 from its ✅ ⚠️ ❌ verdict. */
      judge(workspace, q2, userAnswer) {
        return new Promise((resolve2, reject) => {
          const ws = new WebSocket(this.wsUrl("/ws/questions/judge", workspace));
          let text = "";
          const timer = setTimeout(() => {
            ws.close();
            reject(new Error("DeepTutor judge timed out"));
          }, 5 * 6e4);
          ws.onopen = () => ws.send(JSON.stringify({
            question: q2.question,
            question_type: q2.question_type,
            options: q2.options ?? null,
            correct_answer: q2.correct_answer,
            explanation: q2.explanation ?? "",
            user_answer: userAnswer,
            language: "en"
          }));
          ws.onmessage = (m) => {
            const e = JSON.parse(String(m.data));
            if (e.type === "text") text += e.content;
            if (e.type === "error") {
              clearTimeout(timer);
              ws.close();
              reject(new Error(`judge: ${e.content}`));
            }
            if (e.type === "done") {
              clearTimeout(timer);
              ws.close();
              const lines = text.trim().split("\n");
              const first = lines.find((l3) => /[✅⚠❌]/.test(l3)) ?? "";
              if (!first) return reject(new Error(`judge gave no verdict: ${text.trim().slice(0, 120)}`));
              const score = first.includes("\u2705") ? 1 : first.includes("\u26A0") ? 0.5 : 0;
              resolve2({ score, feedback: cleanVerdict(first).slice(0, 300) });
            }
          };
          ws.onerror = () => {
            clearTimeout(timer);
            reject(new Error("cannot reach DeepTutor judge"));
          };
          ws.onclose = () => {
            clearTimeout(timer);
            reject(new Error("DeepTutor judge closed before giving a verdict"));
          };
        });
      }
      chatLink(workspace, sessionId2) {
        return `${this.o.uiUrl.replace(/\/+$/, "")}/chat/${sessionId2}?dt_workspace=${workspace}`;
      }
    };
  }
});

// src/providers/deeptutor.ts
function deepTutorProvider(dt2, base, p, state, onChange) {
  async function turn(content, fresh = false) {
    const workspace = state.dt?.workspace ?? await dt2.ensureWorkspace(p.repo);
    const run = (sessionId2) => dt2.runTurn(workspace, { capability: "chat", content, sessionId: sessionId2 });
    let r;
    try {
      r = await run(fresh ? void 0 : state.dt?.sessionId || void 0);
    } catch (e) {
      if (fresh || !state.dt?.sessionId || !/exceeds its budget|start a new conversation/i.test(e.message)) throw e;
      r = await run(void 0);
    }
    if (!state.dt?.sessionId) {
      state.dt = { workspace, sessionId: r.sessionId, link: dt2.chatLink(workspace, r.sessionId) };
      onChange();
    }
    return r.text;
  }
  const linkLine = () => `

---
**Keep learning in DeepTutor:** [open this lesson and ask follow-up questions](${state.dt.link})`;
  return {
    name: "deeptutor",
    extractConcepts: (input) => base.extractConcepts(input),
    generateQuestions: (c, level, input, exclude) => base.generateQuestions(c, level, input, exclude),
    async generateCoursework(concepts, level, input) {
      const text = await turn(
        `I wrote pull request #${p.pr} "${p.title ?? ""}" in ${p.repo}, largely with AI help. Before I can merge it I must pass a "${level}" knowledge assessment (${LEVEL_SPECS[level].description}).

Teach me these concepts, grounded in the actual diff below: quote the relevant lines, explain what the code does and why, the design decisions, the pitfalls and failure modes, and give a small worked example for each. Use one "## " heading per concept. Don't quiz me.

Concepts:
${concepts.map((c) => `- ${c.title}: ${c.summary}`).join("\n")}

\`\`\`diff
${clip2(input.diff)}
\`\`\``
      );
      return [{ conceptId: "deeptutor-lesson", title: `DeepTutor lesson: ${p.title ?? `PR #${p.pr}`}`, markdown: text + linkLine() }];
    },
    async gradeFreeText(q2, answer) {
      try {
        return await dt2.judge(state.dt?.workspace ?? await dt2.ensureWorkspace(p.repo), {
          question_id: q2.id,
          question: q2.prompt,
          question_type: "written",
          options: null,
          correct_answer: (q2.rubric ?? []).join("; ") || "A correct, complete explanation grounded in the PR's code.",
          explanation: ""
        }, answer);
      } catch {
        return base.gradeFreeText(q2, answer);
      }
    },
    async generateCourse(_concepts, misses, input) {
      const text = await turn(`I wrote pull request #${p.pr} "${p.title ?? ""}" in ${p.repo} and didn't pass its knowledge assessment yet. These are the answers I got wrong or only partly right, with the grader's feedback:

` + misses.map((m) => `- Q: ${m.question.prompt}
  My answer: ${m.answer || "(blank)"}
  Feedback: ${m.feedback}`).join("\n") + `

Teach me what I misunderstood, with examples from this PR's code (the diff is below). Don't quiz me. Write it as a lesson page: no preamble, no first person, don't mention tools or access, and don't offer to continue.` + (input?.diff ? `

\`\`\`diff
${clip2(input.diff)}
\`\`\`` : ""), true);
      return text + linkLine();
    }
  };
}
async function recordAttempt(dt2, state, attemptN, graded) {
  const letters = "ABCDEFGH";
  return recordQuizResults(dt2, state.workspace, state.sessionId, `ci-attempt-${attemptN}`, graded.map((g) => {
    const q2 = g.question;
    const options = Object.fromEntries((q2.choices ?? []).map((c, i) => [letters[i], c]));
    const userIdx = q2.choices ? q2.choices.indexOf(g.answer) : -1;
    return {
      question_id: `${q2.id}#${attemptN}`,
      question: q2.prompt,
      question_type: q2.kind === "mcq" ? "choice" : "written",
      options,
      user_answer: q2.kind === "mcq" ? userIdx >= 0 ? letters[userIdx] : g.answer : g.answer,
      correct_answer: q2.kind === "mcq" ? letters[q2.answerIndex ?? 0] : (q2.rubric ?? []).join("; "),
      explanation: "",
      difficulty: "",
      is_correct: g.score >= 0.7
    };
  }));
}
var MAX_DIFF, clip2;
var init_deeptutor2 = __esm({
  "src/providers/deeptutor.ts"() {
    "use strict";
    init_levels();
    init_deeptutor();
    MAX_DIFF = 4e4;
    clip2 = (d) => d.length > MAX_DIFF ? `${d.slice(0, MAX_DIFF)}
[diff truncated]` : d;
  }
});

// src/app/exam.ts
import { randomBytes } from "node:crypto";
import { mkdirSync as mkdirSync5, rmSync, writeFileSync as writeFileSync4, chmodSync as chmodSync2 } from "node:fs";
import { join as join8 } from "node:path";
function examSlots(concepts, level) {
  const s = LEVEL_SPECS[level];
  return concepts.flatMap((c) => [
    ...Array.from({ length: s.mcq }, () => ({ conceptId: c.id, type: "choice" })),
    ...Array.from({ length: s.explain }, () => ({ conceptId: c.id, type: "written" })),
    ...Array.from({ length: s.debug }, () => ({ conceptId: c.id, type: "coding" }))
  ]);
}
function fromQaPairs(qa, slots) {
  if (qa.length !== slots.length) throw new Error(`mimic returned ${qa.length} questions, expected ${slots.length}`);
  const counters = /* @__PURE__ */ new Map();
  return qa.map((q2, i) => {
    const slot = slots[i];
    if (q2.question_type !== slot.type) throw new Error(`question ${i + 1} is ${q2.question_type}, expected ${slot.type}`);
    const kind = KIND[slot.type];
    const key = `${slot.conceptId}:${kind}`;
    const n = (counters.get(key) ?? 0) + 1;
    counters.set(key, n);
    const base = { id: `${key}${n}`, conceptId: slot.conceptId, kind, prompt: q2.question };
    if (kind !== "mcq") return { ...base, rubric: [q2.correct_answer, q2.explanation].filter((x) => !!x && !!x.trim()) };
    const keys = Object.keys(q2.options ?? {}).sort();
    const answerIndex = keys.indexOf(q2.correct_answer.trim());
    if (keys.length < 2 || answerIndex < 0) throw new Error(`question ${i + 1} has no valid answer key`);
    return { ...base, choices: keys.map((k) => q2.options[k]), answerIndex };
  });
}
var providerExamService, KIND, refSchema, MimicExamService;
var init_exam = __esm({
  "src/app/exam.ts"() {
    "use strict";
    init_levels();
    init_claude_cli();
    providerExamService = (p) => ({
      name: p.name,
      async generate(concepts, level, input, exclude) {
        return { questions: await p.generateQuestions(concepts, level, input, exclude), source: p.name };
      }
    });
    KIND = { choice: "mcq", written: "explain", coding: "debug" };
    refSchema = {
      type: "object",
      required: ["questions"],
      properties: { questions: { type: "array", items: {
        type: "object",
        required: ["conceptId", "question_type", "question_text", "answer"],
        properties: { conceptId: { type: "string" }, question_type: { enum: ["choice", "written", "coding"] }, question_text: { type: "string" }, answer: { type: "string" } }
      } } }
    };
    MimicExamService = class {
      constructor(dt2, fallback, log = () => {
      }) {
        this.dt = dt2;
        this.fallback = fallback;
        this.log = log;
      }
      dt;
      fallback;
      log;
      name = "deeptutor-mimic";
      forge() {
        return this.dt.ensureNamedWorkspace(
          "ci: exam-forge",
          "_exam-forge",
          "Exam generation for continuous-intelligence. Holds answer keys while an exam is built; sessions are deleted afterwards. Not for learners."
        );
      }
      async reference(concepts, level, input, exclude) {
        const slots = examSlots(concepts, level);
        const res = await runClaude(
          `Write a REFERENCE exam for the author of this pull request, at level "${level}" (${LEVEL_SPECS[level].description}). Another system will produce a fresh exam in the same style from it, so make each question specific to THIS diff.
Produce exactly these ${slots.length} questions, in this order:
${slots.map((s, i) => `${i + 1}. conceptId "${s.conceptId}", question_type "${s.type}"`).join("\n")}
- "choice": include four options in the question text as "A) ... B) ... C) ... D) ...", exactly one correct; answer = the letter.
- "written": ask the author to explain a decision or behaviour in the diff; answer = the key points a good answer covers.
- "coding": describe a realistic failure in THIS code to diagnose and fix; answer = the diagnosis and the fix.
` + (exclude.length ? `This is a retake. Do not reuse or lightly reword these earlier questions:
${exclude.map((p) => `- ${p.slice(0, 200)}`).join("\n")}
` : "") + `
CONCEPTS:
${concepts.map((c) => `- ${c.id}: ${c.title}. ${c.summary}`).join("\n")}

DIFF:
${clip(input.diff)}`,
          refSchema
        );
        const qs = res.questions;
        if (qs.length !== slots.length || qs.some((q2, i) => q2.question_type !== slots[i].type)) throw new Error("reference exam does not match the level's slots");
        return qs.map((q2, i) => ({ ...q2, conceptId: slots[i].conceptId }));
      }
      async generate(concepts, level, input, exclude) {
        const slots = examSlots(concepts, level);
        const id = randomBytes(8).toString("hex");
        const hostDir = join8(this.dt.o.workspaceHostDir, "ci", "_exam-forge", id);
        let forge = "";
        const sessions = [];
        try {
          const ref = await this.reference(concepts, level, input, exclude);
          forge = await this.forge();
          mkdirSync5(hostDir, { recursive: true, mode: 511 });
          chmodSync2(hostDir, 511);
          writeFileSync4(join8(hostDir, "ref_questions.json"), JSON.stringify({ questions: ref.map((q2) => ({
            question_text: q2.question_text,
            question_type: q2.question_type,
            difficulty: q2.question_type === "coding" ? "hard" : "medium",
            answer: q2.answer
          })) }));
          const turn = await this.dt.runTurn(forge, {
            capability: "deep_question",
            content: "Mimic this exam paper, keeping every question about the same code.",
            config: { mode: "mimic", paper_path: `${this.dt.containerRoot()}/ci/_exam-forge/${id}`, max_questions: slots.length },
            onSession: (sid) => sessions.push(sid)
          });
          return { questions: fromQaPairs(turn.qaPairs, slots), source: this.name };
        } catch (e) {
          const note = `mimic exam failed (${e.message.slice(0, 160)}); used ${this.fallback.name} questions`;
          this.log(note);
          return { questions: await this.fallback.generateQuestions(concepts, level, input, exclude), source: this.fallback.name, note };
        } finally {
          rmSync(hostDir, { recursive: true, force: true });
          for (const sid of sessions) await this.dt.purgeSession(forge, sid).catch((e) => this.log(`could not purge exam session ${sid}: ${e.message}`));
        }
      }
    };
  }
});

// src/app/github.ts
import { createHmac as createHmac3, createSign, timingSafeEqual as timingSafeEqual3 } from "node:crypto";
function appJwt(appId, privateKey, now = Math.floor(Date.now() / 1e3)) {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: appId }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey);
  return `${head}.${body}.${b64url(sig)}`;
}
function verifyWebhook(secret2, body, header) {
  if (!header?.startsWith("sha256=")) return false;
  const want = Buffer.from(`sha256=${createHmac3("sha256", secret2).update(body).digest("hex")}`);
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual3(want, got);
}
var b64url, GitHubApp;
var init_github = __esm({
  "src/app/github.ts"() {
    "use strict";
    b64url = (b2) => Buffer.from(b2).toString("base64url");
    GitHubApp = class {
      constructor(o) {
        this.o = o;
      }
      o;
      tokens = /* @__PURE__ */ new Map();
      async raw(path, init) {
        const res = await fetch(`${this.o.apiUrl.replace(/\/+$/, "")}${path}`, {
          ...init,
          headers: {
            authorization: init.auth,
            accept: init.accept ?? "application/vnd.github+json",
            "x-github-api-version": "2022-11-28",
            "user-agent": "continuous-intelligence",
            ...init.body ? { "content-type": "application/json" } : {}
          }
        });
        if (!res.ok && res.status !== 404) throw new Error(`GitHub ${init.method ?? "GET"} ${path} \u2192 ${res.status}: ${(await res.text()).slice(0, 300)}`);
        return res;
      }
      async installationToken(installationId) {
        const c = this.tokens.get(installationId);
        if (c && c.exp - Date.now() > 6e4) return c.token;
        const res = await this.raw(`/app/installations/${installationId}/access_tokens`, { method: "POST", auth: `Bearer ${appJwt(this.o.appId, this.o.privateKey)}` });
        if (res.status === 404) throw new Error(`installation ${installationId} not found`);
        const j2 = await res.json();
        this.tokens.set(installationId, { token: j2.token, exp: Date.parse(j2.expires_at) });
        return j2.token;
      }
      /** A client bound to one installation. */
      forInstallation(installationId) {
        const call = async (path, init = {}) => this.raw(path, { ...init, auth: `token ${await this.installationToken(installationId)}` });
        return {
          async pull(repo, n) {
            const p = await (await call(`/repos/${repo}/pulls/${n}`)).json();
            return {
              number: p.number,
              title: p.title ?? "",
              author: p.user?.login ?? "",
              authorType: p.user?.type ?? "User",
              headSha: p.head.sha,
              headRef: p.head.ref,
              baseSha: p.base.sha,
              baseRef: p.base.ref,
              labels: (p.labels ?? []).map((l3) => l3.name),
              state: p.state ?? "open",
              draft: !!p.draft
            };
          },
          async diff(repo, n) {
            return (await call(`/repos/${repo}/pulls/${n}`, { accept: "application/vnd.github.diff" })).text();
          },
          /** File contents at a ref, or undefined when it doesn't exist. */
          async content(repo, path, ref) {
            const res = await call(`/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`);
            if (res.status === 404) return void 0;
            const j2 = await res.json();
            return j2.content ? Buffer.from(j2.content, j2.encoding ?? "base64").toString("utf8") : void 0;
          },
          async createCheckRun(repo, input) {
            const j2 = await (await call(`/repos/${repo}/check-runs`, { method: "POST", body: JSON.stringify(input) })).json();
            return j2.id;
          },
          async updateCheckRun(repo, id, input) {
            await call(`/repos/${repo}/check-runs/${id}`, { method: "PATCH", body: JSON.stringify(input) });
          }
        };
      }
    };
  }
});

// src/app/ledger.ts
import { createHash as createHash2 } from "node:crypto";
function statusFrom(conceptId, passes, level, now = Date.now() / 1e3) {
  const qualifying = passes.filter((p) => rank(p.level) >= rank(level));
  const live = qualifying.filter((p) => !p.lapsed);
  const latest = qualifying.reduce((a, b2) => !a || (b2.lastEventAt ?? b2.at) > (a.lastEventAt ?? a.at) ? b2 : a, void 0);
  if (!live.length || latest?.lapsed) {
    return { conceptId, known: false, refresher: false, lapsed: qualifying.length > 0 };
  }
  const best = live.reduce((a, b2) => rank(b2.level) > rank(a.level) || b2.level === a.level && b2.at > a.at ? b2 : a);
  const dueAt = Math.max(...live.map((p) => p.dueAt ?? p.at + 3 * 86400));
  return {
    conceptId,
    known: true,
    level: best.level,
    passedAt: new Date(best.at * 1e3).toISOString(),
    where: best.where,
    dueAt,
    refresher: dueAt <= now,
    lapsed: false
  };
}
var LEVELS2, asLevel, PASS_PREFIX, MemoryLedger, lapsedState, DeepTutorLedger;
var init_ledger = __esm({
  "src/app/ledger.ts"() {
    "use strict";
    init_levels();
    LEVELS2 = ["light", "medium", "comprehensive"];
    asLevel = (s) => LEVELS2.includes(s) ? s : void 0;
    PASS_PREFIX = "ci-pass:";
    MemoryLedger = class {
      name = "memory";
      passes = /* @__PURE__ */ new Map();
      answers = [];
      key = (learner, c) => `${learner.toLowerCase()}|${c}`;
      async lookup(learner, ids, level) {
        return new Map(ids.map((id) => [id, statusFrom(id, this.passes.get(this.key(learner, id)) ?? [], level)]));
      }
      async recordPass(learner, ctx, concepts, level) {
        const at2 = Date.now() / 1e3;
        for (const c of concepts) {
          const k = this.key(learner, c.id);
          this.passes.set(k, [...this.passes.get(k) ?? [], { conceptId: c.id, level, at: at2, where: `${ctx.repo}#${ctx.pr}`, dueAt: at2 + 3 * 86400, lapsed: false }]);
        }
      }
      async recordAnswers(learner, ctx, attempt, graded) {
        this.answers.push({ learner, ctx, attempt, graded });
      }
      /** Test hook: simulate a lapse or an overdue review. */
      tweak(learner, conceptId, fn) {
        for (const p of this.passes.get(this.key(learner, conceptId)) ?? []) fn(p);
      }
    };
    lapsedState = (s) => !!s && (s.lapses ?? 0) > 0 && (s.streak ?? 0) === 0 && s.review_count > 0;
    DeepTutorLedger = class {
      constructor(dt2) {
        this.dt = dt2;
      }
      dt;
      name = "deeptutor";
      workspace(learner) {
        const login = learner.toLowerCase();
        return this.dt.ensureNamedWorkspace(
          `ci: learner @${login}`,
          `_learner__${login.replace(/[^\w.-]+/g, "_")}`,
          `What @${login} has proven they understand, across every repository. Passed concepts are reviewed on DeepTutor's spaced-repetition schedule.`
        );
      }
      async link(learner) {
        return `${this.dt.o.uiUrl.replace(/\/+$/, "")}/?dt_workspace=${await this.workspace(learner)}`;
      }
      async lookup(learner, ids, level) {
        const ws = await this.workspace(learner);
        const out = /* @__PURE__ */ new Map();
        await Promise.all(ids.map(async (id) => {
          const items = await this.dt.listEntries(ws, { knowledge_point_id: id });
          const passes = items.filter((i) => i.question_id.startsWith(PASS_PREFIX) && i.is_correct).map((i) => ({
            conceptId: id,
            level: asLevel(i.difficulty) ?? "light",
            at: i.created_at,
            where: i.material_title,
            dueAt: i.practice?.due_at ?? void 0,
            lapsed: lapsedState(i.practice),
            lastEventAt: i.practice?.last_review_at ?? i.created_at
          })).filter((p) => asLevel(p.level));
          out.set(id, statusFrom(id, passes, level));
        }));
        return out;
      }
      async recordPass(learner, ctx, concepts, level, score) {
        const ws = await this.workspace(learner);
        for (const c of concepts) {
          const entry = await this.dt.upsertEntry(ws, {
            origin_type: "external_import",
            origin_ref: `github:${ctx.repo}#${ctx.pr}@${ctx.headSha}`,
            turn_id: "",
            question_id: `${PASS_PREFIX}${c.id}|${level}`,
            question: `Proved "${c.title}" at ${level} level in ${ctx.repo}#${ctx.pr} (exam score ${Math.round(score * 100)}%).`,
            question_type: "written",
            correct_answer: c.summary,
            explanation: `Passed in ${ctx.repo}#${ctx.pr} at commit ${ctx.headSha.slice(0, 7)}.`,
            user_answer: "passed",
            is_correct: true,
            result: "correct",
            source: "import",
            assessment_type: "quiz",
            difficulty: level,
            knowledge_point_id: c.id,
            material_id: ctx.repo,
            material_title: `${ctx.repo}#${ctx.pr}`
          });
          const state = entry.practice ?? { version: 0, review_count: 0 };
          if (!state.review_count) {
            const rid = `ci-pass-${createHash2("sha256").update(`${ws}|${entry.id}|${ctx.headSha}`).digest("hex").slice(0, 32)}`;
            await this.dt.practiceReview(ws, entry.id, state.version ?? 0, "good", rid);
          }
        }
      }
      async recordAnswers(learner, ctx, attempt, graded, level) {
        const ws = await this.workspace(learner);
        const letters = "ABCDEFGH";
        for (const g of graded) {
          const q2 = g.question;
          const mcq = q2.kind === "mcq";
          const options = Object.fromEntries((q2.choices ?? []).map((c, i) => [letters[i], c]));
          const userIdx = q2.choices ? q2.choices.indexOf(g.answer) : -1;
          await this.dt.upsertEntry(ws, {
            origin_type: "external_import",
            origin_ref: `github:${ctx.repo}#${ctx.pr}@${ctx.headSha}`,
            turn_id: `attempt-${attempt}`,
            question_id: q2.id,
            question: q2.prompt,
            question_type: mcq ? "choice" : "written",
            options,
            correct_answer: mcq ? letters[q2.answerIndex ?? 0] : (q2.rubric ?? []).join("; "),
            explanation: g.feedback,
            user_answer: mcq ? userIdx >= 0 ? letters[userIdx] : g.answer : g.answer,
            is_correct: g.score >= 0.7,
            result: g.score >= 0.7 ? "correct" : g.score > 0 ? "partial" : "incorrect",
            source: "import",
            assessment_type: "quiz",
            difficulty: level,
            knowledge_point_id: q2.conceptId,
            material_id: ctx.repo,
            material_title: `${ctx.repo}#${ctx.pr}`
          });
        }
      }
    };
  }
});

// src/app/registry.ts
import { existsSync as existsSync6, mkdirSync as mkdirSync6, readFileSync as readFileSync4, renameSync as renameSync2, writeFileSync as writeFileSync5 } from "node:fs";
import { dirname as dirname3 } from "node:path";
function providerExtractor(provider) {
  return {
    name: `${provider.name}-registry`,
    async extract(diff, files, registry, source) {
      const found = await provider.extractConcepts({ diff, files });
      return canonicalize(found.map((c) => ({ ...c, isNew: !registry.has(c.id), reason: "catalog pattern" })), registry, source);
    }
  };
}
function canonicalize(concepts, registry, source) {
  const out = /* @__PURE__ */ new Map();
  for (const c of concepts) {
    const known = registry.has(c.id);
    const id = known ? c.id : registry.add(c, source);
    if (!out.has(id)) out.set(id, { ...c, id, isNew: !known && id === slug(c.id) });
  }
  return [...out.values()];
}
var slug, ConceptRegistry, schema, claudeRegistryExtractor;
var init_registry = __esm({
  "src/app/registry.ts"() {
    "use strict";
    init_catalog();
    init_claude_cli();
    slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    ConceptRegistry = class {
      constructor(file) {
        this.file = file;
        if (existsSync6(file)) this.entries = JSON.parse(readFileSync4(file, "utf8"));
        else {
          const now = (/* @__PURE__ */ new Date()).toISOString();
          this.entries = CATALOG.map((c) => ({ id: c.id, title: c.title, summary: c.summary, addedAt: now, source: "seed" }));
          this.save();
        }
      }
      file;
      entries;
      list() {
        return this.entries;
      }
      has(id) {
        return this.entries.some((e) => e.id === id);
      }
      get(id) {
        return this.entries.find((e) => e.id === id);
      }
      /** Adds new concepts. Returns the canonical id (an existing id when the slug already matches one). */
      add(c, source) {
        const id = slug(c.id);
        const existing = this.entries.find((e) => e.id === id || slug(e.title) === slug(c.title));
        if (existing) return existing.id;
        this.entries.push({ id, title: c.title, summary: c.summary, addedAt: (/* @__PURE__ */ new Date()).toISOString(), source });
        this.save();
        return id;
      }
      save() {
        mkdirSync6(dirname3(this.file), { recursive: true });
        writeFileSync5(`${this.file}.tmp`, JSON.stringify(this.entries, null, 2));
        renameSync2(`${this.file}.tmp`, this.file);
      }
    };
    schema = {
      type: "object",
      required: ["concepts"],
      properties: { concepts: { type: "array", items: {
        type: "object",
        required: ["id", "isNew", "title", "summary", "files", "reason"],
        properties: {
          id: { type: "string" },
          isNew: { type: "boolean" },
          title: { type: "string" },
          summary: { type: "string" },
          files: { type: "array", items: { type: "string" } },
          reason: { type: "string" }
        }
      } } }
    };
    claudeRegistryExtractor = {
      name: "claude-registry",
      async extract(diff, _files, registry, source) {
        const res = await runClaude(
          `You map a pull request onto a learner's CONCEPT REGISTRY so we can tell which concepts the author already proved they know.
List the 1-6 most important technical concepts the change depends on (protocols, security properties, algorithms, framework semantics, architectural decisions). Skip trivia.
For each one, REUSE an id from the registry whenever the registry concept covers it (same underlying idea, even if this PR uses it in a new place). Only when nothing in the registry fits, propose a NEW kebab-case id at the same granularity as the registry (a reusable idea such as "session-fixation", never something PR-specific such as "admin-sso-callback") and set isNew=true. Summaries describe the idea as used in THIS diff. Give a one-line reason for each mapping.

REGISTRY:
${registry.list().map((e) => `- ${e.id}: ${e.title}`).join("\n")}

DIFF:
${clip(diff)}`,
          schema
        );
        return canonicalize(res.concepts, registry, source);
      }
    };
  }
});

// src/app/store.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { mkdirSync as mkdirSync7, readdirSync as readdirSync2, readFileSync as readFileSync5, renameSync as renameSync3, writeFileSync as writeFileSync6 } from "node:fs";
import { join as join9 } from "node:path";
var assessedLevel, GateStore;
var init_store = __esm({
  "src/app/store.ts"() {
    "use strict";
    assessedLevel = (g) => g.level === "exempt" ? "light" : g.level;
    GateStore = class {
      constructor(dir) {
        this.dir = dir;
        mkdirSync7(dir, { recursive: true });
        for (const f of readdirSync2(dir).filter((f2) => f2.endsWith(".json"))) {
          try {
            const g = JSON.parse(readFileSync5(join9(dir, f), "utf8"));
            this.gates.set(g.id, g);
          } catch {
          }
        }
      }
      dir;
      gates = /* @__PURE__ */ new Map();
      static newId() {
        return randomBytes2(12).toString("hex");
      }
      get(id) {
        return this.gates.get(id);
      }
      all() {
        return [...this.gates.values()];
      }
      find(repo, pr, headSha) {
        return this.all().find((g) => g.repo === repo && g.pr === pr && g.headSha === headSha);
      }
      forPr(repo, pr) {
        return this.all().filter((g) => g.repo === repo && g.pr === pr);
      }
      save(g) {
        g.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        this.gates.set(g.id, g);
        const file = join9(this.dir, `${g.id}.json`);
        writeFileSync6(`${file}.tmp`, JSON.stringify(g, null, 2));
        renameSync3(`${file}.tmp`, file);
      }
    };
  }
});

// src/app/ui.ts
function renderHome(notice) {
  return shell("continuous-intelligence", `<header><div class="eyebrow">Continuous Intelligence Continuous Development</div><h1>GitHub App</h1></header>
    ${notice ? `<div class="banner bad">${esc(notice)}</div>` : ""}
    <p class="muted">Open a pull request's <strong>continuous-intelligence</strong> check and follow its Details link to take its exam.</p>`);
}
function renderMissingWeb() {
  return shell("continuous-intelligence", `<header><h1>Exam app not built</h1></header>
    <p>Run <code>npm run build</code> in the continuous-intelligence checkout, then reload this page.</p>`);
}
var init_ui2 = __esm({
  "src/app/ui.ts"() {
    "use strict";
    init_ui();
  }
});

// src/app/server.ts
import { createServer as createServer2 } from "node:http";
import { createHash as createHash3 } from "node:crypto";
import { existsSync as existsSync7, mkdirSync as mkdirSync8, readFileSync as readFileSync6, writeFileSync as writeFileSync7 } from "node:fs";
import { dirname as dirname4, extname, join as join10, normalize } from "node:path";
import { fileURLToPath } from "node:url";
function readBody2(req) {
  return new Promise((resolve2, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY2) {
        reject(new Error("body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve2(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function limiter(n) {
  let active = 0;
  const waiting = [];
  return async (fn) => {
    if (active >= n) await new Promise((r) => waiting.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      waiting.shift()?.();
    }
  };
}
function publicView2(g, o) {
  const open = g.exam.attempts.at(-1);
  const current = open && !open.graded ? open : void 0;
  const lv = g.level === "exempt" ? void 0 : assessedLevel(g);
  const kinds = (qs) => qs.reduce((m, q2) => (m[q2.kind] = (m[q2.kind] ?? 0) + 1, m), {});
  const conceptById = new Map(g.concepts.map((c) => [c.id, c]));
  return {
    id: g.id,
    repo: g.repo,
    pr: g.pr,
    title: g.title,
    author: g.author,
    headSha: g.headSha,
    status: g.status,
    reason: g.reason,
    error: g.error,
    level: g.level,
    levelReason: g.levelReason,
    levelDescription: g.level === "exempt" ? "" : LEVEL_SPECS[g.level].description,
    passMark: g.level === "exempt" ? 0 : LEVEL_SPECS[g.level].passMark,
    localhost: isLocal(o.publicUrl),
    learnerLink: o.learnerLink,
    concepts: g.concepts.map((c) => {
      const k = g.known.find((s) => s.conceptId === c.id);
      const passedHere = g.status === "passed" && g.owed.includes(c.id);
      return {
        id: c.id,
        title: c.title,
        summary: c.summary,
        isNew: c.isNew,
        owed: g.owed.includes(c.id) && !passedHere,
        passedHere,
        required: (g.required ?? []).includes(c.id),
        known: (k?.known ?? false) && !passedHere,
        knownLevel: k?.level,
        passedAt: k?.passedAt,
        where: k?.where,
        refresher: k?.refresher ?? false,
        lapsed: k?.lapsed ?? false
      };
    }),
    course: {
      status: g.course.status,
      error: g.course.error,
      lessons: g.course.lessons.map((l3) => ({ title: l3.title, html: renderMarkdown(l3.markdown.replace(/^\s*#{1,2} [^\n]*\n+/, "")) }))
    },
    deeptutor: g.dt?.link,
    scope: { paths: g.policy.paths ?? [], ignorePaths: g.policy.ignorePaths ?? [], files: g.files, skipped: g.skipped ?? [] },
    now: (/* @__PURE__ */ new Date()).toISOString(),
    timeLimitMin: Math.round(timeLimitMs(g, o.timeLimitMs) / 6e3) / 10,
    minChars: lv ? minExplanationChars(g.policy, lv) : 0,
    exam: {
      status: g.exam.status,
      activity: g.exam.activity,
      error: g.exam.error,
      practice: !!g.exam.practice,
      // Questions stay hidden until the author presses Begin, which starts the clock.
      open: current ? {
        n: current.n,
        source: current.source,
        startedAt: current.startedAt,
        deadline: current.deadline,
        count: current.questions.length,
        kinds: kinds(current.questions),
        topics: [...new Set(current.questions.map((q2) => conceptById.get(q2.conceptId)?.title ?? q2.conceptId))],
        draft: current.startedAt ? current.draft ?? {} : {},
        questions: current.startedAt ? current.questions.map(({ id, conceptId, kind, prompt, choices }) => ({ id, conceptId, conceptTitle: conceptById.get(conceptId)?.title ?? conceptId, kind, promptHtml: renderMarkdown(prompt), choices })) : []
      } : null,
      history: g.exam.attempts.filter((a) => a.graded).map((a) => ({
        n: a.n,
        score: a.score,
        passed: a.passed,
        source: a.source,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        autoSubmitted: !!a.autoSubmitted,
        remedialError: a.remedialError,
        shortConcepts: a.shortConcepts?.map((id) => conceptById.get(id)?.title ?? id),
        remedialHtml: a.remedial ? renderMarkdown(a.remedial.replace(/^\s*#{1,2} [^\n]*\n+/, "")) : void 0,
        results: a.graded.map((r) => ({
          promptHtml: renderMarkdown(r.question.prompt),
          conceptTitle: conceptById.get(r.question.conceptId)?.title ?? r.question.conceptId,
          kind: r.question.kind,
          answer: r.answer,
          score: r.score,
          feedback: r.feedback
        }))
      }))
    }
  };
}
function createApp(o) {
  const log = o.log ?? ((m) => console.log(`[app] ${m}`));
  const checkName = o.checkName ?? CHECK_NAME;
  const store = new GateStore(join10(o.home, "gates"));
  const registry = new ConceptRegistry(join10(o.home, "registry.json"));
  const heavy = limiter(o.concurrency ?? 2);
  const seen = /* @__PURE__ */ new Set();
  const pending = /* @__PURE__ */ new Set();
  const queues = /* @__PURE__ */ new Map();
  const providers = /* @__PURE__ */ new Map();
  const prov = (g) => {
    let p = providers.get(g.id);
    if (!p) {
      p = o.providerFor(g, () => store.save(g));
      providers.set(g.id, p);
    }
    return p;
  };
  const gh = (g) => o.github.forInstallation(g.installationId);
  const link = (g) => `${o.publicUrl.replace(/\/+$/, "")}/g/${g.id}`;
  function enqueue(key, job) {
    const prev = queues.get(key) ?? Promise.resolve();
    const next = prev.then(job).catch((e) => log(`${key}: ${e.stack ?? e}`));
    queues.set(key, next);
    pending.add(next);
    void next.finally(() => pending.delete(next));
  }
  function background(job) {
    const p = job().catch((e) => log(`background: ${e.stack ?? e}`));
    pending.add(p);
    void p.finally(() => pending.delete(p));
  }
  async function idle() {
    while (pending.size) await Promise.allSettled([...pending]);
  }
  function describePaths(p) {
    const inc = p.paths?.length ? p.paths.map((x) => `\`${x}\``).join(", ") : "any file";
    return p.ignorePaths?.length ? `${inc} except ${p.ignorePaths.map((x) => `\`${x}\``).join(", ")}` : inc;
  }
  function checkUpdate(g) {
    const owed = g.concepts.filter((c) => g.owed.includes(c.id));
    const row = (c) => {
      const k = g.known.find((s) => s.conceptId === c.id);
      const status = !(g.required ?? []).includes(c.id) ? `not required at ${g.level} (beyond its ${LEVEL_SPECS[assessedLevel(g)].maxConcepts} key concepts)` : g.status === "passed" && g.owed.includes(c.id) ? `passed in this PR (${g.passedLevel ?? g.level})` : g.owed.includes(c.id) ? k?.lapsed ? "owed (lapsed in practice)" : "owed" : k?.known ? `known: ${k.level}, proven in ${k.where}${k.refresher ? " \xB7 refresher due" : ""}` : "passed in this PR";
      return `| ${c.title} (\`${c.id}\`) | ${status} |`;
    };
    const table = g.concepts.length ? `| Topic | Status |
|---|---|
${g.concepts.map(row).join("\n")}
` : "";
    const warn = isLocal(o.publicUrl) ? `
> \u26A0\uFE0F This link only opens on the computer running continuous-intelligence.
` : "";
    const level = `Level: ${g.level} (${g.levelReason}).`;
    const scope = g.skipped?.length && hasPathFilter(g.policy) ? `

Only changes in ${describePaths(g.policy)} are examined (${g.skipped.slice(0, 5).map((f) => `\`${f}\``).join(", ")}${g.skipped.length > 5 ? ` and ${g.skipped.length - 5} more` : ""} skipped).` : "";
    const details = `
<details><summary>Details</summary>

${level}${g.status === "owed" ? ` Pass mark ${pct(LEVEL_SPECS[assessedLevel(g)].passMark)}.` : ""}${scope}

${table}</details>
`;
    const topics = (cs) => cs.map((c) => `- ${c.title}`).join("\n");
    const done = (conclusion, title, summary) => ({
      status: "completed",
      conclusion,
      details_url: link(g),
      output: { title: title.slice(0, 250), summary },
      actions: [{ label: "Re-evaluate", identifier: "reevaluate", description: "Check again what you already know" }]
    });
    switch (g.status) {
      case "analyzing":
        return { status: "in_progress", details_url: link(g), output: { title: "Reading your changes\u2026", summary: "This takes about a minute." } };
      case "owed":
        return done(
          "action_required",
          "Take a short exam to merge",
          `This pull request uses ${owed.length === 1 ? "an idea" : `${owed.length} ideas`} you haven't been tested on yet:

${topics(owed)}

**[Take the exam](${link(g)})**. A short lesson is there too if you want it first. Pass, and this check turns green.
${warn}${details}`
        );
      case "passed":
        return done(
          "success",
          "Exam passed. Ready to merge",
          `You showed you understand the ideas in this pull request. It's saved, so you won't be asked about them again.

[See your results](${link(g)})
${warn}${details}`
        );
      case "satisfied":
        return done(
          "success",
          "Nothing new to learn. Ready to merge",
          `You've already passed exams on the ideas in this pull request, so there's nothing to do.${g.known.some((k) => k.refresher) ? " Some are due for an optional refresher." : ""}

[Practice (optional)](${link(g)})
${warn}${details}`
        );
      case "not_applicable":
        return done("neutral", g.reason ?? "No exam needed", `${g.reason ?? ""}`);
      case "error":
        return done("action_required", "Something went wrong. Click Re-evaluate to try again", `${g.error ?? ""}

[Open the page](${link(g)})
${warn}`);
      default:
        return {};
    }
  }
  async function pushCheck(g) {
    if (g.status === "superseded") return;
    const upd = checkUpdate(g);
    try {
      if (!g.checkRunId) {
        g.checkRunId = await gh(g).createCheckRun(g.repo, { name: checkName, head_sha: g.headSha, external_id: g.id, status: "in_progress", ...upd });
        store.save(g);
      } else await gh(g).updateCheckRun(g.repo, g.checkRunId, upd);
    } catch (e) {
      log(`${g.repo}#${g.pr} check update failed: ${e.message}`);
    }
  }
  function resolveLevel(labels, policy) {
    const fromLabels = levelFromLabels(labels);
    const fallback = policy.defaultLevel && policy.defaultLevel !== "exempt" ? policy.defaultLevel : "medium";
    if (fromLabels === "exempt") {
      return policy.allowExempt ? { level: "exempt", reason: "label learning:exempt, allowed by the base branch policy", exempt: true } : { level: fallback, reason: `learning:exempt is not allowed by the base branch policy, so the default (${fallback}) applies`, exempt: false };
    }
    if (fromLabels) return { level: fromLabels, reason: `label learning:${fromLabels}`, exempt: false };
    return { level: fallback, reason: policy.defaultLevel ? "base branch policy default" : "default level", exempt: false };
  }
  async function analyze(g) {
    try {
      g.status = "analyzing";
      g.error = void 0;
      store.save(g);
      await pushCheck(g);
      const client = gh(g);
      const policyText = await client.content(g.repo, POLICY_FILE, g.baseSha);
      g.policy = policyText ? parsePolicy(policyText) : { ...DEFAULT_POLICY, minExplanationChars: {} };
      const lv = resolveLevel(g.labels, g.policy);
      g.level = lv.level;
      g.levelReason = lv.reason;
      if (lv.exempt) return finish(g, "not_applicable", "No exam needed: this pull request is marked learning:exempt.", "exempt");
      const scoped = filterDiff(await client.diff(g.repo, g.pr), g.policy);
      if (scoped.diff !== g.diff) {
        g.diff = scoped.diff;
        g.concepts = [];
      }
      g.files = scoped.files;
      g.skipped = scoped.skipped;
      if (!g.files.length) {
        const names = scoped.skipped.slice(0, 5).join(", ") + (scoped.skipped.length > 5 ? ` and ${scoped.skipped.length - 5} more` : "");
        const settingsOnly = scoped.skipped.length > 0 && scoped.skipped.every((f) => f.startsWith(`${STATE_DIR}/`));
        return finish(g, "not_applicable", settingsOnly ? "No exam needed: this pull request only changes continuous-intelligence's settings." : `No exam needed: this pull request only changes files outside the examined paths (${names || "no files"}).`, "paths");
      }
      if (!g.concepts.length) g.concepts = await extractCached(g);
      if (!g.concepts.length) throw new Error("no concepts were extracted from the diff");
      await reckon(g);
    } catch (e) {
      g.status = "error";
      g.error = e.message;
      store.save(g);
      log(`${g.repo}#${g.pr} error: ${g.error}`);
      await pushCheck(g);
    }
  }
  async function extractCached(g) {
    const file = join10(o.home, "extractions", `${createHash3("sha256").update(g.diff).digest("hex")}.json`);
    if (existsSync7(file)) return JSON.parse(readFileSync6(file, "utf8"));
    const concepts = await heavy(() => o.extractor.extract(g.diff, g.files, registry, `${g.repo}#${g.pr}`));
    mkdirSync8(dirname4(file), { recursive: true });
    writeFileSync7(file, JSON.stringify(concepts, null, 2));
    return concepts;
  }
  async function reckon(g) {
    const level = assessedLevel(g);
    const status = await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level);
    g.known = [...status.values()];
    if (g.status === "passed" && rank(g.level) <= rank(g.passedLevel ?? "light")) {
      store.save(g);
      return pushCheck(g);
    }
    g.required = g.concepts.slice(0, LEVEL_SPECS[level].maxConcepts).map((c) => c.id);
    g.owed = g.required.filter((id) => !status.get(id)?.known);
    const open = g.exam.attempts.at(-1);
    if (open && !open.graded && !g.exam.practice && open.questions.some((q2) => !g.owed.includes(q2.conceptId))) {
      g.exam.attempts.pop();
      g.exam.status = "none";
    }
    await finish(g, g.owed.length ? "owed" : "satisfied");
  }
  function finish(g, status, reason, by) {
    g.status = status;
    g.reason = reason;
    g.notApplicableBy = status === "not_applicable" ? by : void 0;
    store.save(g);
    log(`${g.repo}#${g.pr} @${g.headSha.slice(0, 7)} \u2192 ${status}${g.owed.length ? ` (owed: ${g.owed.join(", ")})` : ""}`);
    return pushCheck(g);
  }
  async function syncPull(installationId, repo, n, opts = {}) {
    const client = o.github.forInstallation(installationId);
    const pull = await client.pull(repo, n);
    if (pull.state !== "open") return;
    for (const old of store.forPr(repo, n)) {
      if (old.headSha !== pull.headSha && old.status !== "superseded") {
        old.status = "superseded";
        old.reason = `superseded by ${pull.headSha.slice(0, 7)}`;
        store.save(old);
      }
    }
    let g = store.find(repo, n, pull.headSha);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (!g) {
      g = {
        id: GateStore.newId(),
        repo,
        installationId,
        pr: n,
        title: pull.title,
        author: pull.author,
        headSha: pull.headSha,
        headRef: pull.headRef,
        baseSha: pull.baseSha,
        labels: pull.labels,
        level: "medium",
        levelReason: "",
        policy: { ...DEFAULT_POLICY, minExplanationChars: {} },
        diff: "",
        files: [],
        status: "analyzing",
        concepts: [],
        known: [],
        required: [],
        owed: [],
        course: { status: "none", lessons: [] },
        exam: { status: "none", attempts: [] },
        createdAt: now,
        updatedAt: now
      };
      store.save(g);
      if (pull.authorType === "Bot") return finish(g, "not_applicable", `No exam needed: ${pull.author} is a bot.`, "bot");
      if (o.owner && pull.author.toLowerCase() !== o.owner.toLowerCase()) {
        return finish(g, "not_applicable", `No exam needed: only @${o.owner}'s pull requests are examined, and this one is by @${pull.author}.`, "owner");
      }
      return analyze(g);
    }
    g.title = pull.title;
    g.labels = pull.labels;
    g.baseSha = pull.baseSha;
    if (g.status === "not_applicable" && (g.notApplicableBy === "exempt" || g.notApplicableBy === "paths" || /learning:exempt/.test(g.reason ?? ""))) return analyze(g);
    if (opts.reanalyze || g.status === "error" || g.status === "analyzing") return analyze(g);
    if (g.status === "not_applicable") return;
    const before = g.level;
    const lv = resolveLevel(g.labels, g.policy);
    g.level = lv.level;
    g.levelReason = lv.reason;
    if (lv.exempt) return finish(g, "not_applicable", "No exam needed: this pull request is marked learning:exempt.", "exempt");
    if (before !== g.level && g.exam.attempts.at(-1) && !g.exam.attempts.at(-1).graded) {
      g.exam.attempts.pop();
      g.exam.status = "none";
    }
    await reckon(g);
  }
  function onWebhook(event, p) {
    const repo = p.repository?.full_name;
    const inst = p.installation?.id;
    if (!repo || !inst) return;
    if (event === "pull_request" && PR_ACTIONS.has(p.action)) {
      enqueue(`${repo}#${p.number}`, () => syncPull(inst, repo, p.number));
    } else if (event === "check_run" && String(p.check_run?.app?.id) === String(o.appId) && (p.action === "rerequested" || p.action === "requested_action" && p.requested_action?.identifier === "reevaluate")) {
      const g = store.get(p.check_run.external_id) ?? store.all().find((x) => x.checkRunId === p.check_run.id);
      if (g) enqueue(`${g.repo}#${g.pr}`, () => syncPull(inst, repo, g.pr, { reanalyze: g.status === "error" }));
    }
  }
  function startCourse(g) {
    if (g.course.status === "generating" || g.course.status === "ready") return;
    g.course = { status: "generating", lessons: [] };
    store.save(g);
    background(async () => {
      try {
        const focus = g.owed.length ? g.concepts.filter((c) => g.owed.includes(c.id)) : g.concepts;
        g.course.lessons = await heavy(() => prov(g).generateCoursework(focus, assessedLevel(g), { diff: g.diff, files: g.files }));
        g.course.status = "ready";
      } catch (e) {
        g.course.status = "error";
        g.course.error = e.message;
      }
      store.save(g);
    });
  }
  function examConcepts(g) {
    if (!g.exam.practice) return g.concepts.filter((c) => g.owed.includes(c.id));
    const req = g.concepts.filter((c) => (g.required ?? []).includes(c.id));
    const refresh = req.filter((c) => g.known.find((k) => k.conceptId === c.id)?.refresher);
    return refresh.length ? refresh : req;
  }
  async function makeAttempt(g) {
    const exclude = g.exam.attempts.flatMap((a) => a.questions.map((q2) => q2.prompt));
    g.exam.status = "generating";
    g.exam.activity = "Writing your exam from the diff";
    g.exam.error = void 0;
    store.save(g);
    const exam = await heavy(() => o.exams.generate(examConcepts(g), assessedLevel(g), { diff: g.diff, files: g.files }, exclude));
    g.exam.attempts.push({ n: g.exam.attempts.length + 1, questions: exam.questions, source: exam.source, note: exam.note });
    g.exam.status = "ready";
    g.exam.activity = void 0;
    store.save(g);
  }
  function startExam(g) {
    if (!["owed", "satisfied", "passed"].includes(g.status)) return `this check is ${g.status}`;
    if (g.exam.status === "generating" || g.exam.status === "grading") return void 0;
    const open = g.exam.attempts.at(-1);
    if (open && !open.graded) return void 0;
    g.exam.practice = g.status !== "owed";
    background(async () => {
      try {
        const last = g.exam.attempts.at(-1);
        if (last?.graded && !last.passed && !last.remedial) {
          g.exam.status = "generating";
          g.exam.activity = "Writing a lesson on what you missed";
          store.save(g);
          const misses = last.graded.filter((r) => r.score < 0.7);
          try {
            last.remedial = await heavy(() => prov(g).generateCourse(examConcepts(g), misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files }));
            delete last.remedialError;
          } catch (e) {
            last.remedialError = e.message;
          }
          store.save(g);
        }
        await makeAttempt(g);
      } catch (e) {
        g.exam.status = "error";
        g.exam.error = e.message;
        g.exam.activity = void 0;
        store.save(g);
      }
    });
    return void 0;
  }
  async function grade(g, answers) {
    const attempt = g.exam.attempts.at(-1);
    const level = assessedLevel(g);
    const ctx = { repo: g.repo, pr: g.pr, headSha: g.headSha };
    try {
      g.exam.activity = "Grading your answers";
      store.save(g);
      const graded = await heavy(() => gradeAll(prov(g), attempt.questions, answers));
      const covered = examConcepts(g);
      const out = evaluate(level, g.policy, covered, graded);
      Object.assign(attempt, { graded, score: out.score, passed: out.passed, shortConcepts: out.shortConcepts });
      store.save(g);
      await o.ledger.recordAnswers(g.author, ctx, attempt.n, graded, level).catch((e) => log(`could not record answers: ${e.message}`));
      if (out.passed) {
        await o.ledger.recordPass(g.author, ctx, covered, level, out.score);
        g.exam.status = "ready";
        g.exam.activity = void 0;
        if (!g.exam.practice) {
          g.passedLevel = level;
          g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()];
          await finish(g, "passed");
        } else {
          g.known = [...(await o.ledger.lookup(g.author, g.concepts.map((c) => c.id), level)).values()];
          store.save(g);
        }
        return;
      }
      g.exam.activity = "Writing a lesson on what you missed";
      store.save(g);
      try {
        attempt.remedial = await heavy(() => prov(g).generateCourse(covered, out.misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })), { diff: g.diff, files: g.files }));
      } catch (e) {
        attempt.remedialError = e.message;
        log(`${g.repo}#${g.pr} remedial lesson failed: ${attempt.remedialError}`);
      }
      store.save(g);
      g.exam.activity = "Preparing fresh questions for your retake";
      await makeAttempt(g);
    } catch (e) {
      g.exam.status = "error";
      g.exam.error = e.message;
      g.exam.activity = void 0;
      store.save(g);
      log(`${g.repo}#${g.pr} exam error: ${g.exam.error}`);
    }
  }
  const timers = /* @__PURE__ */ new Map();
  function armDeadline(g) {
    const a = g.exam.attempts.at(-1);
    if (!a?.deadline || a.graded) return;
    clearTimeout(timers.get(g.id));
    const ms = Math.max(0, Date.parse(a.deadline) - Date.now());
    const t = setTimeout(() => {
      timers.delete(g.id);
      const cur = g.exam.attempts.at(-1);
      if (cur !== a || a.graded || g.exam.status !== "ready" || g.status === "superseded") return;
      a.autoSubmitted = true;
      a.submittedAt = (/* @__PURE__ */ new Date()).toISOString();
      g.exam.status = "grading";
      store.save(g);
      log(`${g.repo}#${g.pr} attempt ${a.n}: time ran out, grading saved answers`);
      background(() => grade(g, a.draft ?? {}));
    }, ms);
    t.unref?.();
    timers.set(g.id, t);
  }
  function begin(g, n) {
    const a = g.exam.attempts.at(-1);
    if (g.exam.status !== "ready" || !a || a.graded) return `exam is ${g.exam.status}`;
    if (n !== a.n) return `attempt ${n} is not the open attempt (${a.n})`;
    if (!a.startedAt) {
      const now = Date.now();
      a.startedAt = new Date(now).toISOString();
      a.deadline = new Date(now + timeLimitMs(g, o.timeLimitMs)).toISOString();
      store.save(g);
      armDeadline(g);
    }
    return void 0;
  }
  const GRACE_MS = 15e3;
  const pastDeadline = (a) => !!a.deadline && Date.now() > Date.parse(a.deadline) + GRACE_MS;
  for (const g of store.all()) {
    if (g.course.status === "generating") {
      g.course.status = "none";
      store.save(g);
    }
    if (g.exam.status === "generating") {
      g.exam.status = "none";
      g.exam.activity = void 0;
      store.save(g);
    }
    if (g.exam.status === "grading") {
      const a = g.exam.attempts.at(-1);
      if (a) {
        delete a.graded;
      }
      g.exam.status = "ready";
      g.exam.activity = void 0;
      store.save(g);
    }
    if (g.status === "analyzing") enqueue(`${g.repo}#${g.pr}`, () => analyze(g));
    if (g.exam.status === "ready") armDeadline(g);
  }
  const webDir = o.webDir ?? join10(dirname4(fileURLToPath(import.meta.url)), "web");
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
  function serveWeb(res, rel) {
    const file = normalize(join10(webDir, rel));
    if (!file.startsWith(webDir)) return json2(res, 404, { error: "not found" });
    if (!existsSync7(file)) return rel === "index.html" ? send2(res, 200, renderMissingWeb(), "text/html") : json2(res, 404, { error: "not found" });
    res.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "cache-control": rel === "index.html" ? "no-store" : "public, max-age=31536000, immutable"
    });
    res.end(readFileSync6(file));
  }
  async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://app");
    const path = url.pathname;
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "GET" && path === "/healthz") return json2(res, 200, { ok: true, ledger: o.ledger.name, exams: o.exams.name, extractor: o.extractor.name });
    if (req.method === "GET" && path === "/") return send2(res, 200, renderHome(), "text/html");
    if (req.method === "GET" && path.startsWith("/assets/")) return serveWeb(res, path.slice(1));
    if (req.method === "POST" && path === "/webhook") {
      const body = await readBody2(req);
      if (!verifyWebhook(o.webhookSecret, body, req.headers["x-hub-signature-256"])) return json2(res, 401, { error: "bad signature" });
      const delivery = String(req.headers["x-github-delivery"] ?? "");
      if (delivery && seen.has(delivery)) return json2(res, 200, { duplicate: true });
      if (delivery) seen.add(delivery);
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        return json2(res, 400, { error: "invalid JSON" });
      }
      onWebhook(String(req.headers["x-github-event"] ?? ""), payload);
      return json2(res, 202, { accepted: true });
    }
    const m = /^\/(api\/)?g\/([0-9a-f]{24})(?:\/(course|exam|submit|begin|answers))?$/.exec(path);
    if (m) {
      const g = store.get(m[2]);
      if (!g) return m[1] ? json2(res, 404, { error: "unknown check" }) : send2(res, 404, renderHome("Unknown or expired link."), "text/html");
      if (req.method === "GET" && !m[1] && !m[3]) return serveWeb(res, "index.html");
      if (req.method === "GET" && m[1] && !m[3]) {
        return json2(res, 200, publicView2(g, { publicUrl: o.publicUrl, timeLimitMs: o.timeLimitMs, learnerLink: await o.ledger.link?.(g.author).catch(() => void 0) }));
      }
      if (req.method === "POST" && m[1] && (m[3] === "begin" || m[3] === "answers")) {
        let body;
        try {
          body = JSON.parse(await readBody2(req));
        } catch {
          return json2(res, 400, { error: "invalid JSON" });
        }
        if (m[3] === "begin") {
          const err = begin(g, body.attempt);
          return err ? json2(res, 409, { error: err }) : json2(res, 200, { startedAt: g.exam.attempts.at(-1).startedAt, deadline: g.exam.attempts.at(-1).deadline });
        }
        const a = g.exam.attempts.at(-1);
        if (g.exam.status !== "ready" || !a || a.graded || body.attempt !== a.n || !a.startedAt) return json2(res, 409, { error: "no exam in progress" });
        if (pastDeadline(a)) return json2(res, 409, { error: "time is up" });
        a.draft = body.answers ?? {};
        store.save(g);
        return json2(res, 200, { saved: true });
      }
      if (req.method === "POST" && m[1] && m[3] === "course") {
        startCourse(g);
        return json2(res, 202, { status: g.course.status });
      }
      if (req.method === "POST" && m[1] && m[3] === "exam") {
        const err = startExam(g);
        return err ? json2(res, 409, { error: err }) : json2(res, 202, { status: g.exam.status });
      }
      if (req.method === "POST" && m[1] && m[3] === "submit") {
        let body;
        try {
          body = JSON.parse(await readBody2(req));
        } catch {
          return json2(res, 400, { error: "invalid JSON" });
        }
        const open = g.exam.attempts.at(-1);
        if (g.status === "superseded") return json2(res, 409, { error: "a newer commit was pushed; open the latest check" });
        if (g.exam.status !== "ready" || !open || open.graded) return json2(res, 409, { error: `exam is ${g.exam.status}` });
        if (body.attempt !== open.n) return json2(res, 409, { error: `attempt ${body.attempt} is not the open attempt (${open.n})` });
        if (!open.startedAt) return json2(res, 409, { error: "press Begin before submitting" });
        if (pastDeadline(open)) return json2(res, 409, { error: "time is up: your saved answers are being graded" });
        clearTimeout(timers.get(g.id));
        timers.delete(g.id);
        open.submittedAt = (/* @__PURE__ */ new Date()).toISOString();
        open.draft = body.answers ?? open.draft;
        g.exam.status = "grading";
        store.save(g);
        background(() => grade(g, body.answers ?? {}));
        return json2(res, 202, { status: "grading" });
      }
    }
    return json2(res, 404, { error: "not found" });
  }
  const server = createServer2((req, res) => {
    handle(req, res).catch((e) => {
      log(`request error: ${e.message}`);
      if (!res.headersSent) json2(res, 500, { error: "internal error" });
    });
  });
  return { server, store, registry, idle };
}
var CHECK_NAME, MAX_BODY2, PR_ACTIONS, send2, json2, isLocal, pct, timeLimitMs;
var init_server = __esm({
  "src/app/server.ts"() {
    "use strict";
    init_assessment();
    init_levels();
    init_policy();
    init_ui();
    init_github();
    init_registry();
    init_store();
    init_ui2();
    CHECK_NAME = "continuous-intelligence";
    MAX_BODY2 = 10 * 1024 * 1024;
    PR_ACTIONS = /* @__PURE__ */ new Set(["opened", "reopened", "synchronize", "labeled", "unlabeled", "ready_for_review", "edited"]);
    send2 = (res, code, body, type = "application/json") => {
      res.writeHead(code, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.end(body);
    };
    json2 = (res, code, v2) => send2(res, code, JSON.stringify(v2));
    isLocal = (url) => {
      try {
        return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(new URL(url).hostname);
      } catch {
        return false;
      }
    };
    pct = (n) => `${Math.round((n ?? 0) * 100)}%`;
    timeLimitMs = (g, override) => override ?? (g.level === "exempt" ? 0 : LEVEL_SPECS[assessedLevel(g)].timeLimitMin * 6e4);
  }
});

// src/app/compose.ts
var compose_exports = {};
__export(compose_exports, {
  composeApp: () => composeApp
});
function composeApp(c) {
  const github = new GitHubApp({ apiUrl: c.githubApi, appId: c.appId, privateKey: c.privateKey });
  const common = { github, appId: c.appId, webhookSecret: c.webhookSecret, publicUrl: c.publicUrl, home: c.home, owner: c.owner, log: c.log, timeLimitMs: c.timeLimitMs };
  let o;
  if (c.mode === "offline") {
    o = {
      ...common,
      extractor: providerExtractor(offlineProvider),
      ledger: c.ledger ?? new MemoryLedger(),
      exams: providerExamService(offlineProvider),
      providerFor: () => offlineProvider
    };
  } else {
    if (!c.deeptutor) throw new Error("live mode needs DeepTutor options");
    const dt2 = new DeepTutor(c.deeptutor);
    const base = getProvider("claude");
    o = {
      ...common,
      extractor: claudeRegistryExtractor,
      ledger: c.ledger ?? new DeepTutorLedger(dt2),
      exams: new MimicExamService(dt2, base, c.log),
      providerFor: (g, save) => deepTutorProvider(dt2, base, { repo: g.repo, pr: g.pr, title: g.title }, g, save)
    };
  }
  return { ...createApp(o), options: o };
}
var init_compose = __esm({
  "src/app/compose.ts"() {
    "use strict";
    init_providers();
    init_deeptutor2();
    init_offline();
    init_deeptutor();
    init_exam();
    init_github();
    init_ledger();
    init_registry();
    init_server();
  }
});

// src/app/register.ts
var register_exports = {};
__export(register_exports, {
  registerApp: () => registerApp
});
import { randomBytes as randomBytes3 } from "node:crypto";
import { chmodSync as chmodSync3, mkdirSync as mkdirSync9, writeFileSync as writeFileSync8 } from "node:fs";
import { createServer as createServer3 } from "node:http";
import { join as join11 } from "node:path";
function registerApp(o, onReady) {
  const state = randomBytes3(16).toString("hex");
  const base = `http://127.0.0.1:${o.port}`;
  const manifest = {
    name: o.name,
    url: o.homepage,
    description: "Continuous Intelligence Continuous Development: a required check that passes when the PR's author has proven they understand the concepts it depends on.",
    hook_attributes: { url: o.webhookUrl, active: true },
    redirect_url: `${base}/callback`,
    public: false,
    default_permissions: { checks: "write", pull_requests: "read", contents: "read", metadata: "read" },
    default_events: ["pull_request", "check_run"]
  };
  return new Promise((resolve2, reject) => {
    const server = createServer3(async (req, res) => {
      const url = new URL(req.url ?? "/", base);
      if (url.pathname === "/") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(`<!doctype html><meta charset="utf-8"><title>Register continuous-intelligence</title>
<body style="font:16px system-ui;max-width:640px;margin:40px auto">
<h1>Register the GitHub App</h1><p>Sending the App manifest to GitHub for <b>${esc2(o.org)}</b>\u2026</p>
<form id="f" method="post" action="https://github.com/organizations/${encodeURIComponent(o.org)}/settings/apps/new?state=${state}">
<input type="hidden" name="manifest" value="${esc2(JSON.stringify(manifest))}"><button>Continue to GitHub</button></form>
<script>document.getElementById("f").submit()</script></body>`);
      }
      if (url.pathname === "/callback") {
        try {
          if (url.searchParams.get("state") !== state) throw new Error("state mismatch: this callback was not started here");
          const code = url.searchParams.get("code") ?? "";
          const r = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(code)}/conversions`, {
            method: "POST",
            headers: { accept: "application/vnd.github+json", "user-agent": "continuous-intelligence" }
          });
          if (!r.ok) throw new Error(`GitHub manifest conversion \u2192 ${r.status}: ${(await r.text()).slice(0, 300)}`);
          const app = await r.json();
          mkdirSync9(o.outDir, { recursive: true, mode: 448 });
          chmodSync3(o.outDir, 448);
          writeFileSync8(join11(o.outDir, "private-key.pem"), app.pem, { mode: 384 });
          writeFileSync8(join11(o.outDir, "webhook-secret"), app.webhook_secret, { mode: 384 });
          writeFileSync8(join11(o.outDir, "app.json"), JSON.stringify({
            id: app.id,
            slug: app.slug,
            name: app.name,
            html_url: app.html_url,
            client_id: app.client_id,
            org: o.org,
            webhook_url: o.webhookUrl,
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          }, null, 2), { mode: 384 });
          const install = `https://github.com/apps/${app.slug}/installations/new`;
          res.writeHead(302, { location: install });
          res.end();
          server.close();
          resolve2({ id: app.id, slug: app.slug, name: app.name, htmlUrl: app.html_url, dir: o.outDir });
        } catch (e) {
          res.writeHead(500, { "content-type": "text/plain" });
          res.end(e.message);
          server.close();
          reject(e);
        }
        return;
      }
      res.writeHead(404);
      res.end();
    });
    server.on("error", reject);
    server.listen(o.port, "127.0.0.1", () => onReady(`${base}/`));
  });
}
var esc2;
var init_register = __esm({
  "src/app/register.ts"() {
    "use strict";
    esc2 = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
});

// src/dev/fake-github.ts
var fake_github_exports = {};
__export(fake_github_exports, {
  createFakeGitHub: () => createFakeGitHub
});
import { createHash as createHash4, createHmac as createHmac4, createVerify, randomBytes as randomBytes4, randomUUID } from "node:crypto";
import { createServer as createServer4 } from "node:http";
function createFakeGitHub(o) {
  const log = o.log ?? ((m) => console.log(`[fake-github] ${m}`));
  const repos = /* @__PURE__ */ new Map();
  const tokens = /* @__PURE__ */ new Map();
  let nextCheck = 1e3, nextInstallation = 41;
  let webhookUrl = o.webhookUrl;
  const deliveries = [];
  function verifyJwt(auth) {
    const m = /^Bearer (.+)\.(.+)\.(.+)$/.exec(auth ?? "");
    if (!m) return false;
    const ok = createVerify("RSA-SHA256").update(`${m[1]}.${m[2]}`).verify(o.publicKey, Buffer.from(m[3], "base64url"));
    const claims = JSON.parse(Buffer.from(m[2], "base64url").toString());
    return ok && String(claims.iss) === String(o.appId) && claims.exp > Date.now() / 1e3;
  }
  function tokenRepo(auth, repo) {
    const t = tokens.get((auth ?? "").replace(/^token /, ""));
    return !!t && !!repo && t.exp > Date.now() && t.installationId === repo.installationId;
  }
  async function webhook(event, payload) {
    const body = JSON.stringify(payload);
    const sig = `sha256=${createHmac4("sha256", o.webhookSecret).update(body).digest("hex")}`;
    try {
      const r = await fetch(webhookUrl, { method: "POST", body, headers: {
        "content-type": "application/json",
        "x-github-event": event,
        "x-github-delivery": randomUUID(),
        "x-hub-signature-256": sig
      } });
      deliveries.push({ event, action: payload.action, status: r.status });
    } catch (e) {
      deliveries.push({ event, action: payload.action, status: 0 });
      log(`webhook failed: ${e.message}`);
    }
  }
  const pullJson = (r, p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    draft: p.draft,
    user: { login: p.author, type: p.authorType },
    head: { sha: p.headSha, ref: p.headRef },
    base: { sha: p.baseSha, ref: p.baseRef },
    labels: p.labels.map((name) => ({ name })),
    html_url: `https://github.example/${r.fullName}/pull/${p.number}`
  });
  const repoJson = (r) => ({ full_name: r.fullName, name: r.fullName.split("/")[1], owner: { login: r.fullName.split("/")[0] } });
  const prEvent = (r, p, action, extra = {}) => webhook("pull_request", { action, number: p.number, pull_request: pullJson(r, p), repository: repoJson(r), installation: { id: r.installationId }, sender: { login: p.author }, ...extra });
  function mergeState(r, p) {
    const latest = /* @__PURE__ */ new Map();
    for (const c of r.checks.filter((c2) => c2.head_sha === p.headSha)) latest.set(`${c.name}|${c.app_id}`, c);
    const required = r.required.map((q2) => {
      const run = latest.get(`${q2.context}|${q2.integration_id}`);
      const ok = !!run && run.status === "completed" && ["success", "neutral", "skipped"].includes(run.conclusion ?? "");
      return {
        context: q2.context,
        integration_id: q2.integration_id,
        ok,
        status: run?.status ?? "expected",
        conclusion: run?.conclusion ?? null,
        title: run?.output?.title,
        details_url: run?.details_url
      };
    });
    return { number: p.number, head_sha: p.headSha, mergeable: required.every((q2) => q2.ok), required };
  }
  function readBody3(req) {
    return new Promise((res, rej) => {
      const c = [];
      req.on("data", (d) => c.push(d));
      req.on("end", () => res(Buffer.concat(c).toString()));
      req.on("error", rej);
    });
  }
  const send3 = (res, code, v2, type = "application/json") => {
    res.writeHead(code, { "content-type": type });
    res.end(typeof v2 === "string" ? v2 : JSON.stringify(v2));
  };
  async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://gh");
    const path = url.pathname, method = req.method ?? "GET";
    const body = method === "GET" ? "" : await readBody3(req);
    const j2 = () => body ? JSON.parse(body) : {};
    let m;
    if (method === "POST" && (m = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path))) {
      if (!verifyJwt(req.headers.authorization)) return send3(res, 401, { message: "Bad credentials" });
      const id = Number(m[1]);
      if (![...repos.values()].some((r) => r.installationId === id)) return send3(res, 404, { message: "Not Found" });
      const token = `ghs_${randomBytes4(18).toString("hex")}`;
      tokens.set(token, { installationId: id, exp: Date.now() + 36e5 });
      return send3(res, 201, { token, expires_at: new Date(Date.now() + 36e5).toISOString() });
    }
    if (m = /^\/repos\/([^/]+\/[^/]+)\/(.+)$/.exec(path)) {
      const r = repos.get(m[1]);
      if (!tokenRepo(req.headers.authorization, r)) return send3(res, r ? 401 : 404, { message: r ? "Bad credentials" : "Not Found" });
      const rest = m[2];
      let k;
      if (method === "GET" && (k = /^pulls\/(\d+)$/.exec(rest))) {
        const p = r.pulls.get(Number(k[1]));
        if (!p) return send3(res, 404, { message: "Not Found" });
        return String(req.headers.accept).includes("diff") ? send3(res, 200, p.diff, "text/plain") : send3(res, 200, pullJson(r, p));
      }
      if (method === "GET" && (k = /^contents\/(.+)$/.exec(rest))) {
        const content = r.files.get(url.searchParams.get("ref") ?? "")?.get(k[1]);
        return content === void 0 ? send3(res, 404, { message: "Not Found" }) : send3(res, 200, { encoding: "base64", content: Buffer.from(content).toString("base64") });
      }
      if (method === "POST" && rest === "check-runs") {
        const b2 = j2();
        const c = {
          id: nextCheck++,
          app_id: String(o.appId),
          name: b2.name,
          head_sha: b2.head_sha,
          status: b2.status ?? "queued",
          conclusion: b2.conclusion ?? null,
          details_url: b2.details_url,
          external_id: b2.external_id,
          output: b2.output,
          actions: b2.actions,
          started_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        r.checks.push(c);
        log(`${r.fullName} check ${c.id} created: ${c.status}${c.conclusion ? `/${c.conclusion}` : ""} ${c.output?.title ?? ""}`);
        return send3(res, 201, c);
      }
      if (method === "PATCH" && (k = /^check-runs\/(\d+)$/.exec(rest))) {
        const c = r.checks.find((x) => x.id === Number(k[1]));
        if (!c) return send3(res, 404, { message: "Not Found" });
        if (c.app_id !== String(o.appId)) return send3(res, 403, { message: "Only the App that created a check run can update it" });
        Object.assign(c, j2());
        if (c.status === "completed") c.completed_at = (/* @__PURE__ */ new Date()).toISOString();
        log(`${r.fullName} check ${c.id} \u2192 ${c.status}${c.conclusion ? `/${c.conclusion}` : ""} ${c.output?.title ?? ""}`);
        return send3(res, 200, c);
      }
      if (method === "GET" && (k = /^commits\/([0-9a-f]{40})\/check-runs$/.exec(rest))) {
        const runs = r.checks.filter((c) => c.head_sha === k[1]);
        return send3(res, 200, { total_count: runs.length, check_runs: runs });
      }
      return send3(res, 404, { message: "Not Found" });
    }
    if (method === "POST" && path === "/_fake/repos") {
      const b2 = j2();
      const baseSha = sha(b2.fullName);
      const r = {
        fullName: b2.fullName,
        installationId: nextInstallation++,
        pulls: /* @__PURE__ */ new Map(),
        files: /* @__PURE__ */ new Map([[baseSha, new Map(Object.entries(b2.files ?? {}))]]),
        checks: [],
        required: b2.requireCheck ? [{ context: b2.requireCheck, integration_id: String(o.appId) }] : [],
        nextPr: 1
      };
      r.mainSha = baseSha;
      repos.set(r.fullName, r);
      return send3(res, 201, { fullName: r.fullName, installationId: r.installationId, mainSha: baseSha });
    }
    if (m = /^\/_fake\/repos\/([^/]+\/[^/]+)\/(.*)$/.exec(path)) {
      const r = repos.get(m[1]);
      if (!r) return send3(res, 404, { message: "no such repo" });
      const rest = m[2];
      const mainSha = r.mainSha;
      let k;
      if (method === "POST" && rest === "pulls") {
        const b2 = j2();
        const p2 = {
          number: r.nextPr++,
          title: b2.title,
          author: b2.author,
          authorType: b2.authorType ?? "User",
          headRef: b2.headRef ?? `feature/${r.nextPr}`,
          baseRef: "main",
          headSha: sha(b2.diff),
          baseSha: mainSha,
          diff: b2.diff,
          labels: b2.labels ?? [],
          state: "open",
          draft: false
        };
        r.files.set(p2.headSha, new Map([...r.files.get(mainSha) ?? /* @__PURE__ */ new Map(), ...Object.entries(b2.files ?? {})]));
        r.pulls.set(p2.number, p2);
        await prEvent(r, p2, "opened");
        return send3(res, 201, { number: p2.number, headSha: p2.headSha });
      }
      const p = (k = /^pulls\/(\d+)/.exec(rest)) ? r.pulls.get(Number(k[1])) : void 0;
      if (!p) return send3(res, 404, { message: "no such pull" });
      if (method === "POST" && /^pulls\/\d+\/push$/.test(rest)) {
        const b2 = j2();
        const before = p.headSha;
        p.diff = b2.diff;
        p.headSha = sha(b2.diff);
        r.files.set(p.headSha, new Map([...r.files.get(before) ?? /* @__PURE__ */ new Map(), ...Object.entries(b2.files ?? {})]));
        await prEvent(r, p, "synchronize", { before, after: p.headSha });
        return send3(res, 200, { headSha: p.headSha });
      }
      if (method === "POST" && /^pulls\/\d+\/labels$/.test(rest)) {
        const b2 = j2();
        for (const l3 of b2.add ?? []) if (!p.labels.includes(l3)) {
          p.labels.push(l3);
          await prEvent(r, p, "labeled", { label: { name: l3 } });
        }
        for (const l3 of b2.remove ?? []) if (p.labels.includes(l3)) {
          p.labels = p.labels.filter((x) => x !== l3);
          await prEvent(r, p, "unlabeled", { label: { name: l3 } });
        }
        return send3(res, 200, { labels: p.labels });
      }
      if (method === "POST" && /^pulls\/\d+\/rerun$/.test(rest)) {
        const b2 = j2();
        const run = [...r.checks].reverse().find((c) => c.head_sha === p.headSha);
        if (!run) return send3(res, 404, { message: "no check run" });
        const kind = b2.kind ?? "requested_action";
        await webhook("check_run", {
          action: kind,
          check_run: {
            id: run.id,
            head_sha: run.head_sha,
            external_id: run.external_id,
            name: run.name,
            app: { id: Number(o.appId) },
            pull_requests: [{ number: p.number }]
          },
          ...kind === "requested_action" ? { requested_action: { identifier: "reevaluate" } } : {},
          repository: repoJson(r),
          installation: { id: r.installationId }
        });
        return send3(res, 200, { ok: true });
      }
      if (method === "GET" && /^pulls\/\d+\/merge-state$/.test(rest)) return send3(res, 200, mergeState(r, p));
      if (method === "GET" && /^pulls\/\d+\/checks$/.test(rest)) return send3(res, 200, r.checks.filter((c) => c.head_sha === p.headSha));
    }
    if (method === "GET" && path === "/_fake/deliveries") return send3(res, 200, deliveries);
    return send3(res, 404, { message: "Not Found" });
  }
  const server = createServer4((req, res) => {
    handle(req, res).catch((e) => {
      log(`error: ${e.stack}`);
      if (!res.headersSent) send3(res, 500, { message: String(e) });
    });
  });
  return { server, repos, setWebhookUrl: (u) => {
    webhookUrl = u;
  } };
}
var sha;
var init_fake_github = __esm({
  "src/dev/fake-github.ts"() {
    "use strict";
    sha = (s) => createHash4("sha1").update(s + randomBytes4(4).toString("hex")).digest("hex");
  }
});

// src/cli/main.ts
import { existsSync as existsSync8, mkdirSync as mkdirSync10, readFileSync as readFileSync7, writeFileSync as writeFileSync9 } from "node:fs";
import { homedir, hostname } from "node:os";
import { dirname as dirname5, join as join12, resolve } from "node:path";
import { randomBytes as randomBytes5 } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

// src/core/binding.ts
init_policy();

// src/core/git.ts
import { execFileSync } from "node:child_process";
function git(cwd, args) {
  return execFileSync("git", ["-c", "safe.directory=*", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}
function tryGit(cwd, args) {
  try {
    return { ok: true, out: git(cwd, args) };
  } catch (e) {
    const err = e;
    return { ok: false, err: (err.stderr || err.message).trim() };
  }
}

// src/core/binding.ts
function checkBinding(repo, codeCommit, head = "HEAD") {
  if (!/^[0-9a-f]{40}$/.test(codeCommit)) return { ok: false, reason: `record codeCommit is not a full SHA: ${codeCommit}` };
  const exists = tryGit(repo, ["cat-file", "-e", `${codeCommit}^{commit}`]);
  if (!exists.ok) return { ok: false, reason: `assessed commit ${codeCommit.slice(0, 7)} is not in this history (rebased or force-pushed?)` };
  const anc = tryGit(repo, ["merge-base", "--is-ancestor", codeCommit, head]);
  if (!anc.ok) return { ok: false, reason: `assessed commit ${codeCommit.slice(0, 7)} is not an ancestor of ${head}` };
  const diff = tryGit(repo, ["diff", "--name-only", codeCommit, head]);
  if (!diff.ok) return { ok: false, reason: `git diff failed: ${diff.err}` };
  const changed = diff.out.split("\n").filter(Boolean).filter((f) => !f.startsWith(`${STATE_DIR}/`));
  if (changed.length > 0) {
    const list = changed.slice(0, 5).join(", ") + (changed.length > 5 ? ", \u2026" : "");
    return { ok: false, reason: `code changed after the assessment (${list}); reassess the current commit` };
  }
  return { ok: true };
}

// src/cli/main.ts
init_levels();
init_policy();
init_record();

// src/core/verify.ts
init_levels();
init_record();
function requiredLevel(input) {
  return input.labelLevel ?? input.policy.defaultLevel;
}
function fail(summary, failures, notes, requiredLevel2) {
  return { ok: false, summary, failures, notes, requiredLevel: requiredLevel2 };
}
function preflight(input) {
  const level = requiredLevel(input);
  const notes = [];
  if (!level) {
    return fail("No learning level", ["Add a label: learning:light, learning:medium, learning:comprehensive or learning:exempt."], notes);
  }
  notes.push(`Required level: ${level}${input.labelLevel ? " (from label)" : " (policy default)"}`);
  if (level === "exempt") {
    return input.policy.allowExempt ? { ok: true, summary: "Exempt by repository policy", failures: [], notes, requiredLevel: level } : fail("Exemption not permitted", ["learning:exempt is not allowed by .continuous-intelligence/policy.yml (allowExempt: false)."], notes, level);
  }
  if (input.recordError) return fail("Unreadable assessment record", [input.recordError], notes, level);
  if (!input.record) {
    return fail("Awaiting assessment", [`No assessment record for PR #${input.pr}. Run: continuous-intelligence assess --pr ${input.pr}`], notes, level);
  }
  const r = input.record;
  if (!verifySignature(r, input.secret)) {
    return fail("Record signature invalid", ["The assessment record was edited after signing, or was signed with a different secret."], notes, level);
  }
  return { record: r, level };
}
function checkAssessment(input) {
  const pre = preflight(input);
  if ("ok" in pre) return pre;
  const { record: r, level } = pre;
  const failures = [];
  const notes = [`Required level: ${level}`, `Learner: ${r.learner}`, `Provider: ${r.provider}`];
  if (r.pr !== input.pr) failures.push(`Record is for PR #${r.pr}, not #${input.pr}.`);
  if (!isLevel(r.level) || r.level === "exempt") failures.push(`Record level "${String(r.level)}" is not an assessed level.`);
  else if (rank(r.level) < rank(level)) failures.push(`Assessed at ${r.level}, but this PR requires ${level}.`);
  const passMark = isLevel(r.level) && r.level !== "exempt" ? LEVEL_SPECS[r.level].passMark : 1;
  const pct2 = (n) => `${Math.round(n * 100)}%`;
  if (!r.passed || !(r.score >= passMark)) {
    failures.push(`Assessment not passed: scored ${pct2(r.score)}, needs ${pct2(passMark)}. Run: continuous-intelligence course --pr ${input.pr}, then reassess.`);
  }
  if (r.concepts.length === 0 && r.priorKnowledge.length === 0) failures.push("Record covers no concepts.");
  const binding = input.binding(r.codeCommit);
  if (!binding.ok) failures.push(`Stale assessment: ${binding.reason}`);
  else notes.push(`Bound to commit ${r.codeCommit.slice(0, 7)}`);
  return failures.length ? fail("Assessment requirement not met", failures, notes, level) : { ok: true, summary: `Passed ${r.level} assessment with ${pct2(r.score)}`, failures, notes, requiredLevel: level };
}
function checkEvidence(input) {
  const pre = preflight(input);
  if ("ok" in pre) return pre;
  const { record: r, level } = pre;
  const failures = [];
  const notes = [`Required level: ${level}`];
  const min = input.policy.minExplanationChars[level] ?? LEVEL_SPECS[level].minExplanationChars;
  if (!r.passed) failures.push("No verified knowledge: the assessment has not been passed yet.");
  for (const concept2 of [...r.concepts, ...r.priorKnowledge]) {
    const ev = r.evidence.find((e) => e.concept === concept2);
    if (!ev) {
      failures.push(`No Obsidian evidence for concept "${concept2}".`);
      continue;
    }
    if (!/^[0-9a-f]{64}$/.test(ev.sha256)) failures.push(`Evidence for "${concept2}" has no valid content hash.`);
    if (ev.chars < min) failures.push(`Explanation for "${concept2}" is ${ev.chars} chars; ${level} requires ${min}.`);
    if (ev.source === "prior" && !r.priorKnowledge.includes(concept2)) failures.push(`Evidence for "${concept2}" claims prior knowledge but the record does not list it.`);
    notes.push(`${concept2}: ${ev.notePath} (${ev.source}, ${ev.chars} chars)`);
  }
  return failures.length ? fail("Knowledge evidence incomplete", failures, notes, level) : { ok: true, summary: `Verified knowledge recorded for ${r.concepts.length + r.priorKnowledge.length} concept(s)`, failures, notes, requiredLevel: level };
}

// src/cli/main.ts
init_providers();
init_obsidian();
init_assessment();

// src/tutor/server.ts
init_assessment();
init_levels();
init_obsidian();
import { createServer } from "node:http";
import { join as join6 } from "node:path";

// src/core/session.ts
init_record();
import { createHmac as createHmac2, timingSafeEqual as timingSafeEqual2 } from "node:crypto";
var SIGNATURE_HEADER = "x-ci-signature";
var sessionId = (repo, pr, headSha) => sha256(`${repo}|${pr}|${headSha}`).slice(0, 16);
var tutorLink = (baseUrl, id) => `${baseUrl.replace(/\/+$/, "")}/s/${id}`;
var signBody = (body, secret2) => createHmac2("sha256", secret2).update(body).digest("hex");
function verifyBody(body, signature, secret2) {
  if (!secret2 || !signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual2(Buffer.from(signature, "hex"), Buffer.from(signBody(body, secret2), "hex"));
}

// src/tutor/push.ts
import { existsSync as existsSync3, mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { dirname as dirname2, join as join4 } from "node:path";
init_record();
function pushRecord(workRoot, p, record) {
  const recordJson = JSON.stringify(record, null, 2) + "\n";
  const dir = join4(workRoot, p.repo.replace(/[^\w.-]+/g, "__"));
  try {
    if (!existsSync3(join4(dir, ".git"))) {
      mkdirSync2(dirname2(dir), { recursive: true });
      git(workRoot, ["clone", "--quiet", "--no-checkout", p.cloneUrl, dir]);
    } else {
      git(dir, ["remote", "set-url", "origin", p.cloneUrl]);
    }
    const remoteRef = `refs/remotes/origin/${p.headRef}`;
    git(dir, ["fetch", "--quiet", "origin", `+refs/heads/${p.headRef}:${remoteRef}`]);
    const remoteHead = git(dir, ["rev-parse", remoteRef]);
    if (remoteHead !== p.headSha) {
      const b2 = checkBinding(dir, p.headSha, remoteHead);
      if (!b2.ok) return { ok: false, recordJson, message: `The PR branch changed after this assessment was generated (${b2.reason}). Re-run the checks to get a new tutor session.` };
    }
    git(dir, ["checkout", "--quiet", "--force", "--detach", remoteHead]);
    const file = join4(dir, recordPath(p.pr));
    mkdirSync2(dirname2(file), { recursive: true });
    writeFileSync2(file, recordJson);
    git(dir, ["add", recordPath(p.pr)]);
    const email = tryGit(dir, ["config", "user.email"]);
    const name = tryGit(dir, ["config", "user.name"]);
    git(dir, [
      "-c",
      `user.name=${name.ok && name.out ? name.out : record.learner}`,
      "-c",
      `user.email=${email.ok && email.out ? email.out : "continuous-intelligence@localhost"}`,
      "commit",
      "--quiet",
      "-m",
      `Record continuous-intelligence assessment for #${p.pr}`,
      "-m",
      `Level ${record.level}, score ${Math.round(record.score * 100)}%, assessed commit ${p.headSha.slice(0, 7)}.`
    ]);
    const commit = git(dir, ["rev-parse", "HEAD"]);
    git(dir, ["push", "--quiet", "origin", `HEAD:refs/heads/${p.headRef}`]);
    return { ok: true, commit, message: `Pushed ${commit.slice(0, 7)} to ${p.headRef}. The PR checks will re-run and pass.` };
  } catch (e) {
    const err = e;
    return { ok: false, recordJson, message: `Could not push the record: ${(err.stderr || err.message).trim().slice(0, 400)}` };
  }
}

// src/tutor/store.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync3, readdirSync, readFileSync as readFileSync3, renameSync, writeFileSync as writeFileSync3 } from "node:fs";
import { join as join5 } from "node:path";
var SessionStore = class {
  constructor(dir) {
    this.dir = dir;
    mkdirSync3(dir, { recursive: true });
    for (const f of readdirSync(dir).filter((f2) => f2.endsWith(".json"))) {
      try {
        const s = JSON.parse(readFileSync3(join5(dir, f), "utf8"));
        if (s.status === "generating" || s.status === "grading") {
          s.status = "error";
          s.error = "The tutor restarted during this step. Re-run the PR checks to regenerate.";
        }
        this.cache.set(s.id, s);
      } catch {
      }
    }
  }
  dir;
  cache = /* @__PURE__ */ new Map();
  get(id) {
    return this.cache.get(id);
  }
  list() {
    return [...this.cache.values()].sort((a, b2) => b2.updatedAt.localeCompare(a.updatedAt));
  }
  save(s) {
    s.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    this.cache.set(s.id, s);
    const file = join5(this.dir, `${s.id}.json`);
    writeFileSync3(`${file}.tmp`, JSON.stringify(s, null, 2));
    renameSync(`${file}.tmp`, file);
  }
  has(id) {
    return this.cache.has(id) || existsSync4(join5(this.dir, `${id}.json`));
  }
};

// src/tutor/server.ts
init_ui();
var MAX_BODY = 5 * 1024 * 1024;
function readBody(req) {
  return new Promise((resolve2, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve2(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
var send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(body);
};
var json = (res, code, value) => send(res, code, JSON.stringify(value));
function validPayload(p) {
  return typeof p.repo === "string" && Number.isInteger(p.pr) && typeof p.headSha === "string" && /^[0-9a-f]{40}$/.test(p.headSha) && typeof p.headRef === "string" && typeof p.cloneUrl === "string" && isLevel(p.level) && p.level !== "exempt" && typeof p.diff === "string" && Array.isArray(p.files) && typeof p.policy === "object";
}
function publicView(s) {
  const p = s.payload;
  const current = s.attempts.at(-1);
  const open = current && !current.graded ? current : void 0;
  return {
    id: s.id,
    status: s.status,
    activity: s.activity,
    error: s.error,
    provider: s.provider,
    repo: p.repo,
    pr: p.pr,
    title: p.title,
    learner: p.learner,
    headSha: p.headSha,
    headRef: p.headRef,
    level: p.level,
    levelDescription: LEVEL_SPECS[p.level].description,
    passMark: LEVEL_SPECS[p.level].passMark,
    minChars: minExplanationChars(p.policy, p.level),
    concepts: (s.toAssess.length || s.priorKnowledge.length ? s.concepts.filter((c) => s.priorKnowledge.includes(c.id) || s.toAssess.some((t) => t.id === c.id)) : s.concepts).map((c) => ({ id: c.id, title: c.title, summary: c.summary, files: c.files, prior: s.priorKnowledge.includes(c.id) })),
    lessons: s.lessons.map((l3) => ({ conceptId: l3.conceptId, title: l3.title, html: renderMarkdown(l3.markdown.replace(/^\s*#{1,2} [^\n]*\n+/, "")) })),
    attempt: open ? { n: open.n, questions: open.questions.map(({ id, conceptId, kind, prompt, choices }) => ({ id, conceptId, kind, prompt, choices })) } : null,
    history: s.attempts.filter((a) => a.graded).map((a) => ({
      n: a.n,
      score: a.score,
      passed: a.passed,
      shortConcepts: a.shortConcepts,
      results: a.graded.map((g) => ({ prompt: g.question.prompt, kind: g.question.kind, conceptId: g.question.conceptId, answer: g.answer, score: g.score, feedback: g.feedback })),
      remedialHtml: a.remedial ? renderMarkdown(a.remedial) : void 0,
      remedialPath: a.remedialPath
    })),
    deeptutor: s.dt,
    record: s.record ? { score: s.record.score, level: s.record.level, concepts: s.record.concepts, priorKnowledge: s.record.priorKnowledge, evidence: s.record.evidence } : void 0,
    push: s.push
  };
}
function createTutor(opts) {
  const store = new SessionStore(join6(opts.home, "sessions"));
  const log = opts.log ?? ((m) => console.log(`[tutor] ${m}`));
  const busy = /* @__PURE__ */ new Set();
  const providers = /* @__PURE__ */ new Map();
  const prov = (s) => {
    if (!opts.providerFor) return opts.provider;
    let pr = providers.get(s.id);
    if (!pr) {
      pr = opts.providerFor(s, () => store.save(s));
      providers.set(s.id, pr);
    }
    return pr;
  };
  const input = (s) => ({ diff: s.payload.diff, files: s.payload.files });
  async function step(s, activity, fn) {
    s.activity = activity;
    store.save(s);
    log(`${s.id} ${activity}`);
    await fn();
  }
  function complete(s, graded, outcome) {
    s.record = finalize({
      vault: opts.vault,
      evidenceRef: (c) => opts.evidenceRef?.(s, c) ?? "record",
      pr: s.payload.pr,
      level: s.payload.level,
      learner: s.payload.learner,
      codeCommit: s.payload.headSha,
      provider: prov(s).name,
      secret: opts.secret,
      toAssess: s.toAssess,
      priorKnowledge: s.priorKnowledge,
      priorEvidence: s.priorEvidence,
      graded,
      outcome
    });
    s.activity = "Pushing the signed record to the PR branch";
    store.save(s);
    s.push = pushRecord(join6(opts.home, "repos"), s.payload, s.record);
    log(`${s.id} ${s.push.message}`);
    s.status = "passed";
    s.activity = void 0;
    store.save(s);
  }
  async function generate(s) {
    busy.add(s.id);
    try {
      const { level, policy } = s.payload;
      await step(s, "Identifying the concepts this PR depends on", async () => {
        s.concepts = await prov(s).extractConcepts(input(s));
      });
      const plan = planConcepts(opts.vault, s.concepts, level, minExplanationChars(policy, level));
      Object.assign(s, { toAssess: plan.toAssess, priorKnowledge: plan.priorKnowledge, priorEvidence: plan.priorEvidence });
      if (s.toAssess.length === 0) {
        complete(s, [], evaluate(level, policy, [], []));
        return;
      }
      await step(s, "Writing your coursework from the diff", async () => {
        s.lessons = await prov(s).generateCoursework(s.toAssess, level, input(s));
      });
      await step(s, "Preparing your assessment", async () => {
        s.attempts.push({ n: 1, questions: await prov(s).generateQuestions(s.toAssess, level, input(s)) });
      });
      s.status = "ready";
      s.activity = void 0;
      store.save(s);
    } catch (e) {
      s.status = "error";
      s.error = e.message;
      s.activity = void 0;
      store.save(s);
      log(`${s.id} error: ${s.error}`);
    } finally {
      busy.delete(s.id);
    }
  }
  async function grade(s, answers) {
    busy.add(s.id);
    const attempt = s.attempts.at(-1);
    try {
      const { level, policy } = s.payload;
      let graded = [];
      await step(s, "Grading your answers", async () => {
        graded = await gradeAll(prov(s), attempt.questions, answers);
      });
      const outcome = evaluate(level, policy, s.toAssess, graded);
      Object.assign(attempt, { graded, score: outcome.score, passed: outcome.passed, shortConcepts: outcome.shortConcepts });
      if (opts.onGraded) {
        try {
          await opts.onGraded(s, attempt.n, graded);
        } catch (e) {
          log(`${s.id} could not record attempt: ${e.message}`);
        }
      }
      if (outcome.passed) {
        complete(s, graded, outcome);
        return;
      }
      await step(s, "Writing a course for the gaps in your answers", async () => {
        attempt.remedial = await prov(s).generateCourse(s.toAssess, outcome.misses.map((m) => ({ question: m.question, answer: m.answer, feedback: m.feedback })));
        if (opts.vault) {
          try {
            attempt.remedialPath = writeCourse(opts.vault, s.payload.pr, attempt.remedial);
          } catch {
          }
        }
      });
      await step(s, "Preparing fresh questions for your retake", async () => {
        const asked = s.attempts.flatMap((a) => a.questions.map((q2) => q2.prompt));
        s.attempts.push({ n: attempt.n + 1, questions: await prov(s).generateQuestions(s.toAssess, level, input(s), asked) });
      });
      s.status = "ready";
      s.activity = void 0;
      store.save(s);
    } catch (e) {
      s.status = "error";
      s.error = e.message;
      s.activity = void 0;
      store.save(s);
      log(`${s.id} error: ${s.error}`);
    } finally {
      busy.delete(s.id);
    }
  }
  async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://tutor");
    const path = url.pathname;
    const m = /^\/(api\/)?s\/([0-9a-f]{16})(\/submit)?$/.exec(path);
    if (path === "/favicon.ico") {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === "GET" && path === "/healthz") return json(res, 200, { ok: true, provider: opts.provider.name });
    if (req.method === "GET" && path === "/") return send(res, 200, renderIndex(store.list().map(publicView)), "text/html");
    if (req.method === "POST" && path === "/api/sessions") {
      const body = await readBody(req);
      if (!verifyBody(body, req.headers[SIGNATURE_HEADER], opts.secret)) return json(res, 401, { error: "bad signature" });
      let p;
      try {
        p = JSON.parse(body);
      } catch {
        return json(res, 400, { error: "invalid JSON" });
      }
      if (!validPayload(p)) return json(res, 400, { error: "invalid session payload" });
      const id = sessionId(p.repo, p.pr, p.headSha);
      const url2 = tutorLink(opts.publicUrl, id);
      const existing = store.get(id);
      if (existing && existing.status !== "error") return json(res, 200, { id, url: url2, status: existing.status, created: false });
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const s = {
        id,
        payload: p,
        status: "generating",
        concepts: [],
        toAssess: [],
        priorKnowledge: [],
        priorEvidence: [],
        lessons: [],
        attempts: [],
        provider: "",
        createdAt: now,
        updatedAt: now
      };
      s.provider = prov(s).name;
      store.save(s);
      log(`${id} registered ${p.repo}#${p.pr} @ ${p.headSha.slice(0, 7)} (${p.level}) \u2192 ${url2}`);
      void generate(s);
      return json(res, 201, { id, url: url2, status: s.status, created: true });
    }
    if (m) {
      const s = store.get(m[2]);
      if (!s) return m[1] ? json(res, 404, { error: "unknown session" }) : send(res, 404, renderIndex([], "Unknown tutor session."), "text/html");
      if (req.method === "GET" && !m[1] && !m[3]) return send(res, 200, renderSessionPage(s.id), "text/html");
      if (req.method === "GET" && m[1] && !m[3]) return json(res, 200, publicView(s));
      if (req.method === "POST" && m[1] && m[3]) {
        let body;
        try {
          body = JSON.parse(await readBody(req));
        } catch {
          return json(res, 400, { error: "invalid JSON" });
        }
        const open = s.attempts.at(-1);
        if (s.status !== "ready" || busy.has(s.id) || !open || open.graded) return json(res, 409, { error: `session is ${s.status}` });
        if (body.attempt !== open.n) return json(res, 409, { error: `attempt ${body.attempt} is not the open attempt (${open.n})` });
        s.status = "grading";
        store.save(s);
        void grade(s, body.answers ?? {});
        return json(res, 202, { status: "grading" });
      }
    }
    return json(res, 404, { error: "not found" });
  }
  const server = createServer((req, res) => {
    handle(req, res).catch((e) => {
      log(`request error: ${e.message}`);
      if (!res.headersSent) json(res, 500, { error: "internal error" });
    });
  });
  return { server, store };
}

// src/cli/main.ts
init_deeptutor();
init_deeptutor2();
var CONFIG_DIR = join12(homedir(), ".config", "continuous-intelligence");
var SECRET_FILE = join12(CONFIG_DIR, "secret");
var HELP = `continuous-intelligence \u2014 Continuous Intelligence Continuous Development

Commands:
  concepts  [--base <ref>] [--provider claude|offline] [--json]
  assess    --pr <n> [--level light|medium|comprehensive] [--base <ref>] [--vault <dir>]
            [--provider claude|offline] [--answers <file.json>] [--learner <name>]
  course    --pr <n> [--vault <dir>] [--provider ...]     targeted lesson from your last failed attempt
  status    --pr <n> [--level <level>]                     run both merge checks locally
  tutor     --backend deeptutor --deeptutor-workspaces <dir> [--deeptutor-api http://127.0.0.1:8001] [--deeptutor-ui http://127.0.0.1:3782]
            bridge to ONE shared DeepTutor instance for every repo (DeepTutor tracks learning; no Obsidian)
  tutor     [--backend local] [--port 7420] [--host 127.0.0.1] [--public-url <url>] [--vault <dir>] [--provider ...]
            browser tutor: PR checks register sessions; you learn and pass the assessment at the URL
  tutor     install-service --vault <dir> [--port] [--host]   run the tutor as a systemd --user service
  secret    init                                           create the local signing secret
  app       --app-id <id> --private-key <pem file> --webhook-secret <s> [--github-api https://api.github.com]
            [--owner <login>] [--port 7430] [--public-url <url>] [--deeptutor-workspaces <dir>] [--offline]
            the GitHub App: one required check per PR, linking to its Course and Exam (DeepTutor)
  app register --org <org> --webhook-url <smee url> [--name <app name>]   create the real App (GitHub manifest flow)
  fake-github --app-id <id> --public-key <pem file> --webhook-url <url> --webhook-secret <s> [--port 7431]
            local stand-in for github.com (PRs, check runs, webhooks, a required-check ruleset)

Environment: CI_SECRET (signing secret), CI_OBSIDIAN_VAULT, CI_PROVIDER, CI_CLAUDE_MODEL,
             CI_TUTOR_PORT, CI_TUTOR_HOST, CI_TUTOR_URL, CI_TUTOR_HOME`;
var { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pr: { type: "string" },
    level: { type: "string" },
    base: { type: "string" },
    vault: { type: "string" },
    provider: { type: "string" },
    answers: { type: "string" },
    learner: { type: "string" },
    json: { type: "boolean" },
    "app-id": { type: "string" },
    "private-key": { type: "string" },
    "webhook-secret": { type: "string" },
    "github-api": { type: "string" },
    owner: { type: "string" },
    offline: { type: "boolean" },
    "public-key": { type: "string" },
    "webhook-url": { type: "string" },
    home: { type: "string" },
    org: { type: "string" },
    name: { type: "string" },
    port: { type: "string" },
    backend: { type: "string" },
    "deeptutor-api": { type: "string" },
    "deeptutor-ui": { type: "string" },
    "deeptutor-workspaces": { type: "string" },
    host: { type: "string" },
    "public-url": { type: "string" },
    help: { type: "boolean", short: "h" }
  }
});
var repoRoot = () => git(process.cwd(), ["rev-parse", "--show-toplevel"]);
var die = (msg) => {
  console.error(`error: ${msg}`);
  process.exit(2);
};
function secret() {
  if (process.env.CI_SECRET) return process.env.CI_SECRET;
  if (existsSync8(SECRET_FILE)) return readFileSync7(SECRET_FILE, "utf8").trim();
  return die(`no signing secret. Run 'continuous-intelligence secret init' or set CI_SECRET.`);
}
function prNumber() {
  const n = Number(opt.pr);
  return Number.isInteger(n) && n > 0 ? n : die("--pr <number> is required");
}
function vaultDir() {
  const v2 = opt.vault ?? process.env.CI_OBSIDIAN_VAULT;
  if (!v2) return die("no Obsidian vault. Pass --vault <dir> or set CI_OBSIDIAN_VAULT.");
  const dir = resolve(v2.replace(/^~(?=\/)/, homedir()));
  return existsSync8(dir) ? dir : die(`vault not found: ${dir}`);
}
function diffInput(root) {
  const base = opt.base ?? (tryGit(root, ["rev-parse", "--verify", "origin/main"]).ok ? "origin/main" : "main");
  const mb = tryGit(root, ["merge-base", base, "HEAD"]);
  if (!mb.ok) die(`cannot find merge base with ${base}: ${mb.err}`);
  const range = [mb.ok ? mb.out : base, "HEAD", "--", ".", `:(exclude)${STATE_DIR}`];
  const diff = git(root, ["diff", ...range]);
  if (!diff) die(`no changes between ${base} and HEAD`);
  return { diff, files: git(root, ["diff", "--name-only", ...range]).split("\n").filter(Boolean) };
}
async function ask(rl, answers, q2, n, total) {
  const head = `
[${n}/${total}] (${q2.kind}) ${q2.prompt}`;
  if (answers) {
    const a = answers[q2.id];
    if (a === void 0) die(`answers file has no entry for ${q2.id}`);
    console.log(`${head}
  \u2192 ${typeof a === "number" ? q2.choices?.[a] ?? a : String(a).slice(0, 80) + (String(a).length > 80 ? "\u2026" : "")}`);
    return String(a);
  }
  console.log(head);
  if (q2.kind === "mcq") {
    q2.choices.forEach((c, i) => console.log(`   ${i + 1}) ${c}`));
    for (; ; ) {
      const raw = (await rl.question("Your answer (number): ")).trim();
      const i = Number(raw) - 1;
      if (Number.isInteger(i) && i >= 0 && i < q2.choices.length) return String(i);
    }
  }
  console.log("Write your answer. Finish with an empty line.");
  const lines = [];
  for (; ; ) {
    const line = await rl.question("> ");
    if (!line.trim()) {
      if (lines.length) break;
      else continue;
    }
    lines.push(line);
  }
  return lines.join("\n");
}
async function cmdConcepts() {
  const root = repoRoot();
  const concepts = await getProvider(opt.provider).extractConcepts(diffInput(root));
  if (opt.json) return console.log(JSON.stringify(concepts, null, 2));
  for (const c of concepts) console.log(`- ${c.id}: ${c.title}
    ${c.summary}
    files: ${c.files.join(", ")}`);
}
async function cmdAssess() {
  const root = repoRoot();
  const pr = prNumber();
  const policy = loadPolicy(root);
  const levelArg = opt.level ?? (policy.defaultLevel !== "exempt" ? policy.defaultLevel : void 0) ?? "medium";
  if (!isLevel(levelArg) || levelArg === "exempt") die(`--level must be light, medium or comprehensive`);
  const level = levelArg;
  const spec = LEVEL_SPECS[level];
  const dirty = git(root, ["status", "--porcelain"]).split("\n").filter(Boolean).filter((l3) => !l3.slice(3).startsWith(`${STATE_DIR}/`));
  if (dirty.length) die(`commit your code first; the assessment is bound to a commit.
${dirty.join("\n")}`);
  const codeCommit = git(root, ["rev-parse", "HEAD"]);
  const vault = vaultDir();
  const provider = getProvider(opt.provider);
  const answers = opt.answers ? JSON.parse(readFileSync7(opt.answers, "utf8")) : null;
  const learner = opt.learner ?? (tryGit(root, ["config", "user.name"]).ok ? git(root, ["config", "user.name"]) : "unknown");
  const input = diffInput(root);
  console.log(`Continuous Intelligence \xB7 PR #${pr} \xB7 level ${level} (${spec.description}) \xB7 provider ${provider.name}`);
  console.log(`Analyzing ${input.files.length} changed file(s)\u2026`);
  const concepts = await provider.extractConcepts(input);
  const plan = planConcepts(vault, concepts, level, minExplanationChars(policy, level));
  console.log(`Concepts: ${concepts.slice(0, spec.maxConcepts).map((c) => c.id).join(", ")}`);
  if (plan.priorKnowledge.length) console.log(`Already demonstrated in your vault (skipped): ${plan.priorKnowledge.join(", ")}`);
  const questions = plan.toAssess.length ? await provider.generateQuestions(plan.toAssess, level, input) : [];
  const rl = answers ? null : createInterface({ input: process.stdin, output: process.stdout });
  const graded = [];
  try {
    for (const [i, q2] of questions.entries()) {
      const r = await gradeOne(provider, q2, await ask(rl, answers, q2, i + 1, questions.length));
      graded.push(r);
      console.log(`  ${r.score >= 0.7 ? "\u2713" : "\u2717"} ${Math.round(r.score * 100)}% \u2014 ${r.feedback}`);
    }
  } finally {
    rl?.close();
  }
  const outcome = evaluate(level, policy, plan.toAssess, graded);
  const record = finalize({ vault, pr, level, learner, codeCommit, provider: provider.name, secret: secret(), ...plan, graded, outcome });
  const recFile = join12(root, recordPath(pr));
  mkdirSync10(dirname5(recFile), { recursive: true });
  writeFileSync9(recFile, JSON.stringify(record, null, 2) + "\n");
  const stateIgnore = join12(root, STATE_DIR, ".gitignore");
  if (!existsSync8(stateIgnore)) writeFileSync9(stateIgnore, "attempts/\n");
  mkdirSync10(join12(root, STATE_DIR, "attempts"), { recursive: true });
  writeFileSync9(join12(root, STATE_DIR, "attempts", `pr-${pr}.json`), JSON.stringify({
    provider: provider.name,
    level,
    concepts: plan.toAssess,
    misses: outcome.misses
  }, null, 2));
  console.log(`
Score ${Math.round(outcome.score * 100)}% (pass mark ${Math.round(outcome.passMark * 100)}%) \u2192 ${outcome.passed ? "PASSED" : "NOT PASSED"}`);
  if (outcome.shortConcepts.length) console.log(`Explanations under ${outcome.minChars} chars for: ${outcome.shortConcepts.join(", ")}`);
  console.log(`Record: ${recordPath(pr)}`);
  if (outcome.passed) {
    console.log(`Knowledge notes written to ${vault}/ContinuousIntelligence/`);
    console.log(`Next: git add ${recordPath(pr)} && git commit -m "Record assessment for #${pr}" && git push`);
  } else {
    console.log(`Next: continuous-intelligence course --pr ${pr}   then reassess.`);
    process.exitCode = 1;
  }
}
async function cmdTutor() {
  if (positionals[1] === "install-service") return installService();
  const port = Number(opt.port ?? process.env.CI_TUTOR_PORT ?? 7420);
  const host = opt.host ?? process.env.CI_TUTOR_HOST ?? "127.0.0.1";
  const home = resolve(process.env.CI_TUTOR_HOME ?? join12(homedir(), ".local", "share", "continuous-intelligence"));
  const publicUrl = opt["public-url"] ?? process.env.CI_TUTOR_URL ?? `http://${host === "0.0.0.0" ? hostname() : host}:${port}`;
  const backend = opt.backend ?? process.env.CI_TUTOR_BACKEND ?? "local";
  let server;
  if (backend === "deeptutor") {
    const deeptutor = new DeepTutor({
      apiUrl: opt["deeptutor-api"] ?? process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001",
      uiUrl: opt["deeptutor-ui"] ?? process.env.CI_DEEPTUTOR_UI ?? "http://127.0.0.1:3782",
      workspaceHostDir: resolve(opt["deeptutor-workspaces"] ?? process.env.CI_DEEPTUTOR_WORKSPACES ?? die("pass --deeptutor-workspaces <host dir mounted at /workspace in the DeepTutor container>")),
      token: process.env.CI_DEEPTUTOR_TOKEN
    });
    if (!await deeptutor.health()) die(`DeepTutor is not reachable at ${deeptutor.o.apiUrl}`);
    const base = getProvider(opt.provider ?? "claude");
    ({ server } = createTutor({
      provider: base,
      secret: secret(),
      home,
      publicUrl,
      providerFor: (s, save) => deepTutorProvider(deeptutor, base, s.payload, s, save),
      onGraded: async (s, n, graded) => {
        if (!s.dt) return;
        const r = await recordAttempt(deeptutor, s.dt, n, graded);
        console.log(`[tutor] ${s.id} attempt ${n} recorded in DeepTutor notebook (${r.notebook_count} entries)`);
      },
      evidenceRef: (s, c) => `${s.dt?.link ?? "deeptutor"}#${c}`
    }));
  } else if (backend === "local") {
    const provider = getProvider(opt.provider);
    ({ server } = createTutor({ provider, vault: vaultDir(), secret: secret(), home, publicUrl }));
  } else return die(`--backend must be deeptutor or local`);
  server.listen(port, host, () => {
    console.log(`continuous-intelligence tutor (${backend}) on http://${host}:${port}  (links: ${publicUrl}, data: ${home})`);
  });
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
function installService() {
  const unitDir = join12(homedir(), ".config", "systemd", "user");
  mkdirSync10(unitDir, { recursive: true });
  const cli = resolve(process.argv[1]);
  const vault = opt.vault ?? process.env.CI_OBSIDIAN_VAULT ?? die("pass --vault <dir> so the service knows your Obsidian vault");
  const args = [`--vault ${resolve(vault)}`, opt.port && `--port ${opt.port}`, opt.host && `--host ${opt.host}`, opt["public-url"] && `--public-url ${opt["public-url"]}`].filter(Boolean).join(" ");
  const unit = `[Unit]
Description=continuous-intelligence tutor (uses your Claude subscription)
After=network-online.target

[Service]
ExecStart=${process.execPath} ${cli} tutor ${args}
Environment=PATH=${process.env.PATH}
Restart=on-failure

[Install]
WantedBy=default.target
`;
  writeFileSync9(join12(unitDir, "continuous-intelligence-tutor.service"), unit);
  console.log(`Wrote ${join12(unitDir, "continuous-intelligence-tutor.service")}
Enable it:   systemctl --user daemon-reload && systemctl --user enable --now continuous-intelligence-tutor
Keep it running after logout:   loginctl enable-linger $USER`);
}
async function cmdCourse() {
  const root = repoRoot();
  const pr = prNumber();
  const file = join12(root, STATE_DIR, "attempts", `pr-${pr}.json`);
  if (!existsSync8(file)) die(`no attempt for PR #${pr}; run assess first`);
  const attempt = JSON.parse(readFileSync7(file, "utf8"));
  if (!attempt.misses.length) return console.log("Your last attempt has no gaps to study.");
  const md2 = await getProvider(opt.provider ?? (attempt.provider === "claude-cli" ? "claude" : attempt.provider)).generateCourse(attempt.concepts, attempt.misses);
  const out = writeCourse(vaultDir(), pr, md2);
  console.log(md2);
  console.log(`
Saved to ${out}`);
}
function cmdStatus() {
  const root = repoRoot();
  const pr = prNumber();
  const policy = loadPolicy(root);
  const file = join12(root, recordPath(pr));
  const record = existsSync8(file) ? JSON.parse(readFileSync7(file, "utf8")) : null;
  const labelLevel = opt.level && isLevel(opt.level) ? opt.level : void 0;
  const input = { pr, labelLevel, policy, record, secret: secret(), binding: (c) => checkBinding(root, c) };
  let ok = true;
  for (const [name, fn] of [["Human assessment", checkAssessment], ["Knowledge evidence", checkEvidence]]) {
    const r = fn(input);
    ok &&= r.ok;
    console.log(`${r.ok ? "\u2713" : "\u2717"} ${name}: ${r.summary}`);
    for (const f of r.failures) console.log(`    - ${f}`);
  }
  if (!ok) process.exitCode = 1;
}
function cmdSecret() {
  if (positionals[1] !== "init") die("usage: continuous-intelligence secret init");
  if (existsSync8(SECRET_FILE)) return console.log(`Secret already exists at ${SECRET_FILE}`);
  mkdirSync10(CONFIG_DIR, { recursive: true, mode: 448 });
  writeFileSync9(SECRET_FILE, randomBytes5(32).toString("hex") + "\n", { mode: 384 });
  console.log(`Created ${SECRET_FILE}
Add it to the repository: gh secret set CI_SECRET < ${SECRET_FILE}`);
}
async function cmdApp() {
  if (positionals[1] === "register") return appRegister();
  const { composeApp: composeApp2 } = await Promise.resolve().then(() => (init_compose(), compose_exports));
  const port = Number(opt.port ?? process.env.CI_APP_PORT ?? 7430);
  const host = opt.host ?? process.env.CI_APP_HOST ?? "127.0.0.1";
  const home = resolve(opt.home ?? process.env.CI_APP_HOME ?? join12(homedir(), ".local", "share", "continuous-intelligence", "app"));
  const keyFile = opt["private-key"] ?? process.env.CI_APP_PRIVATE_KEY ?? die("pass --private-key <App private key .pem>");
  const live = !opt.offline;
  const deeptutor = live ? {
    apiUrl: opt["deeptutor-api"] ?? process.env.CI_DEEPTUTOR_API ?? "http://127.0.0.1:8001",
    uiUrl: opt["deeptutor-ui"] ?? process.env.CI_DEEPTUTOR_UI ?? "http://127.0.0.1:3782",
    workspaceHostDir: resolve(opt["deeptutor-workspaces"] ?? process.env.CI_DEEPTUTOR_WORKSPACES ?? die("pass --deeptutor-workspaces <host dir mounted at /workspace in DeepTutor>")),
    token: process.env.CI_DEEPTUTOR_TOKEN
  } : void 0;
  const { server } = composeApp2({
    githubApi: opt["github-api"] ?? process.env.CI_GITHUB_API ?? "https://api.github.com",
    appId: opt["app-id"] ?? process.env.CI_APP_ID ?? die("pass --app-id"),
    privateKey: readFileSync7(keyFile, "utf8"),
    webhookSecret: opt["webhook-secret"] ?? process.env.CI_WEBHOOK_SECRET ?? die("pass --webhook-secret"),
    publicUrl: opt["public-url"] ?? process.env.CI_APP_URL ?? `http://${host}:${port}`,
    home,
    owner: opt.owner ?? process.env.CI_APP_OWNER,
    mode: live ? "live" : "offline",
    deeptutor
  });
  server.listen(port, host, () => console.log(`continuous-intelligence app (${live ? "DeepTutor + claude" : "offline"}) on http://${host}:${port}  webhook: /webhook  data: ${home}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
async function appRegister() {
  const { registerApp: registerApp2 } = await Promise.resolve().then(() => (init_register(), register_exports));
  const org = opt.org ?? die("pass --org <github org>");
  const out = resolve(opt.home ?? join12(CONFIG_DIR, "app"));
  const r = await registerApp2({
    org,
    webhookUrl: opt["webhook-url"] ?? die("pass --webhook-url <e.g. a smee.io channel>"),
    name: opt.name ?? `continuous-intelligence-${org}`,
    homepage: opt["public-url"] ?? "https://github.com/factory-level/continuous-intelligence",
    port: Number(opt.port ?? 7432),
    outDir: out
  }, (url) => console.log(`Open ${url} in a browser signed in to GitHub (an owner of ${org}) and click "Create GitHub App".`));
  console.log(`Registered ${r.name} (id ${r.id}, slug ${r.slug}). Credentials saved in ${r.dir}.
Install it: https://github.com/apps/${r.slug}/installations/new`);
}
async function cmdFakeGithub() {
  const { createFakeGitHub: createFakeGitHub2 } = await Promise.resolve().then(() => (init_fake_github(), fake_github_exports));
  const port = Number(opt.port ?? 7431);
  const { server } = createFakeGitHub2({
    appId: opt["app-id"] ?? die("pass --app-id"),
    publicKey: readFileSync7(opt["public-key"] ?? die("pass --public-key <App public key .pem>"), "utf8"),
    webhookUrl: opt["webhook-url"] ?? die("pass --webhook-url"),
    webhookSecret: opt["webhook-secret"] ?? die("pass --webhook-secret")
  });
  server.listen(port, "127.0.0.1", () => console.log(`fake GitHub on http://127.0.0.1:${port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
var commands = { app: cmdApp, "fake-github": cmdFakeGithub, tutor: cmdTutor, concepts: cmdConcepts, assess: cmdAssess, course: cmdCourse, status: cmdStatus, secret: cmdSecret };
var cmd = positionals[0];
if (opt.help || !cmd || !commands[cmd]) {
  console.log(HELP);
  process.exit(cmd && !opt.help ? 2 : 0);
}
try {
  await commands[cmd]();
} catch (e) {
  die(e.message);
}
