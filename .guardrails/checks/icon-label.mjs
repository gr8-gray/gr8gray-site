import { blankComments, blankFrontmatter, lineOf } from '../lib/jsmask.mjs';
import { readSource, selectFiles } from '../lib/walk.mjs';

const RULE = 'GK-ICON-LABEL';
const FILES = /\.(astro|html|jsx|tsx)$/;
const CONTENT_ATTRS = ['set:html', 'set:text', 'dangerouslySetInnerHTML'];
// Packages whose exports are icon components (matched against the import source, subpaths included).
const ICON_PACKAGE = /^(?:lucide(?:-[\w]+)?|@lucide\/[\w-]+|react-icons|@heroicons\/[\w-]+|heroicons|astro-icon|@tabler\/icons[\w-]*|@phosphor-icons\/[\w-]+|phosphor-[\w-]+|@radix-ui\/react-icons|@iconify[\w/-]*|@fortawesome\/[\w-]+|@mdi\/[\w-]+|react-bootstrap-icons|bootstrap-icons|@fluentui\/react-icons|unplugin-icons|~icons)(?:\/|$)/;
const ICON_COMPONENT = /^(Icon|\w*Icon\w*)$/;

// Parses the tag opening at text[start] === '<'. Handles quotes and {braces} (with nested strings), so a `>`
// inside them does not end the tag. Returns null when this is not a tag.
function parseTag(text, start) {
  const m = /^<([A-Za-z][\w.:-]*)/.exec(text.slice(start, start + 80));
  if (!m) return null;
  const attrs = new Map(); // name -> literal value, or null when not a plain string
  let spread = false;
  let i = start + m[0].length;
  const n = text.length;
  const skipString = (q) => { i++; while (i < n && text[i] !== q) i += text[i] === '\\' ? 2 : 1; i++; };
  const skipBraces = () => {
    let depth = 0;
    do {
      const c = text[i];
      if (c === '"' || c === "'" || c === '`') { skipString(c); continue; }
      if (c === '{') depth++;
      else if (c === '}') depth--;
      i++;
    } while (i < n && depth > 0);
  };
  while (i < n) {
    const c = text[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '>') return { name: m[1], attrs, spread, end: i + 1, selfClosing: false };
    if (c === '/' && text[i + 1] === '>') return { name: m[1], attrs, spread, end: i + 2, selfClosing: true };
    if (c === '{') {
      const from = i;
      skipBraces();
      const inner = text.slice(from + 1, i - 1).trim();
      if (inner.startsWith('...')) spread = true;
      else if (/^[\w$]+$/.test(inner)) attrs.set(inner, null); // {title} shorthand
      continue;
    }
    const nm = /^[^\s=/>{"']+/.exec(text.slice(i, i + 80));
    if (!nm) { i++; continue; }
    i += nm[0].length;
    let value = null;
    let j = i;
    while (/\s/.test(text[j] ?? '')) j++;
    if (text[j] === '=') {
      i = j + 1;
      while (/\s/.test(text[i] ?? '')) i++;
      const q = text[i];
      if (q === '"' || q === "'") { const s = i; skipString(q); value = text.slice(s + 1, i - 1); }
      else if (q === '{') skipBraces();
      else while (i < n && !/[\s>]/.test(text[i])) i++;
    }
    attrs.set(nm[0], value);
  }
  return null;
}

// Local names bound by imports from icon packages: default, named (with aliases) and namespace imports.
function iconImports(source) {
  const names = new Set();
  for (const m of source.matchAll(/\bimport\s+(?:type\s+)?([^'";]+?)\s+from\s+['"]([^'"]+)['"]/g)) {
    if (!ICON_PACKAGE.test(m[2])) continue;
    const clause = m[1];
    const named = /\{([^}]*)\}/.exec(clause);
    if (named) {
      for (const part of named[1].split(',')) {
        const id = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim();
        if (/^[\w$]+$/.test(id)) names.add(id);
      }
    }
    const ns = /\*\s+as\s+([\w$]+)/.exec(clause);
    if (ns) names.add(ns[1]);
    const def = /^([\w$]+)\s*(?:,|$)/.exec(clause.trim());
    if (def) names.add(def[1]);
  }
  return names;
}

// True when children are empty or hold only svg/icon components, i.e. nothing that could be visible text.
function iconOnly(children, icons) {
  let s = children.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<svg\b(?:[^>]*\/>|[\s\S]*?<\/svg\s*>)/gi, () => '');
  s = s.replace(/<([A-Z][\w.]*)\b[^>]*?\/>|<([A-Z][\w.]*)\b[^>]*>[\s\S]*?<\/\2\s*>/g, (all, a, b) => {
    const name = a ?? b;
    if (!icons.has(name.split('.')[0]) && !ICON_COMPONENT.test(name.split('.').pop()) && !/^Icons?\./.test(name)) return all;
    return '';
  });
  return s.replace(/<\/?span\b[^>]*>/gi, '').trim() === '';
}

const present = (attrs, name) => attrs.has(name) && attrs.get(name) !== '';

// Code comments and astro frontmatter can mention tags (`<script>`); blank them before scanning markup.
function prepare(file, text) {
  if (file.endsWith('.astro')) return blankFrontmatter(text);
  if (/\.(jsx|tsx)$/.test(file)) return blankComments(text);
  return text;
}

function elementFindings(source, file) {
  const icons = iconImports(source); // read before frontmatter is blanked
  const text = prepare(file, source);
  const findings = [];
  for (let i = text.indexOf('<'); i !== -1; i = text.indexOf('<', i + 1)) {
    if (text.startsWith('<!--', i)) { const e = text.indexOf('-->', i); if (e < 0) break; i = e; continue; }
    const tag = parseTag(text, i);
    if (!tag) continue;
    if (tag.name === 'script' || tag.name === 'style') {
      if (tag.selfClosing) continue;
      const e = text.indexOf(`</${tag.name}`, tag.end);
      if (e < 0) break;
      i = e;
      continue;
    }
    if ((tag.name !== 'a' && tag.name !== 'button') || tag.spread) continue;
    if (tag.name === 'a' && !tag.attrs.has('href')) continue; // named anchor target
    if (CONTENT_ATTRS.some((a) => tag.attrs.has(a))) continue; // content set elsewhere, cannot tell
    let children = '';
    if (!tag.selfClosing) {
      const close = text.indexOf(`</${tag.name}`, tag.end);
      if (close < 0) continue;
      children = text.slice(tag.end, close);
    }
    if (!iconOnly(children, icons)) continue;
    const missing = ['aria-label', 'title'].filter((a) => !present(tag.attrs, a));
    if (missing.length) findings.push({ rule: RULE, file, line: lineOf(text, i), msg: `<${tag.name}> has no visible text (empty or icon-only) and is missing ${missing.join(' and ')}` });
  }
  return findings;
}

export async function run(root, opts = {}) {
  return selectFiles(root, opts, (f) => FILES.test(f)).flatMap((file) => elementFindings(readSource(root, file, opts), file));
}
