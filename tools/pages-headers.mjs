/* Cloudflare Pages' `_headers` file, read the way Pages reads it, but stricter (WO-1.5).

   Used by tools/serve.mjs, so localhost sends the same headers the live site does, and by
   tools/tests/headers.test.mjs, which holds the file to its policy. No dependency.

   The format (developers.cloudflare.com/pages/configuration/headers): a URL pattern on its own line,
   starting at column 0; under it, indented, `Name: value` lines, or `! Name` to detach a header an
   earlier rule set. A `#` line is a comment. A request gets the headers of every rule it matches, in
   file order, and a header set twice is joined with ", ". `*` is a splat that matches anything,
   `:name` one path segment. Up to 100 rules; each line up to 2,000 characters.

   STRICTER THAN PAGES, ON PURPOSE. Pages ignores what it cannot parse and says nothing, which is a
   green file and no header on the wire. So this parser throws instead, on: a header line before any
   rule, a line that is neither a rule, a header, a comment nor blank, a header without a colon, a
   comment between the lines of one rule (Pages documents comments only outside a rule), a line over
   2,000 characters and more than 100 rules. Only path patterns are supported (`/…`); a rule for an
   absolute URL is refused, because this site has none and the server could not honour one.

   A ParseError carries the 1-based line number. */

export class ParseError extends Error {
  constructor(line, message) { super(`_headers line ${line}: ${message}`); this.line = line; }
}

export const MAX_RULES = 100;
export const MAX_LINE = 2000;

/* Returns [{ pattern, line, set: [[name, value]], detach: [name] }], in file order. */
export function parseHeaders(text) {
  const rules = [];
  let rule = null;          // the rule whose header lines we are in, or null after a blank line
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const n = i + 1;
    if (raw.length > MAX_LINE) throw new ParseError(n, `longer than ${MAX_LINE} characters (${raw.length})`);
    const trimmed = raw.trim();
    if (trimmed === '') { rule = null; return; }
    if (trimmed.startsWith('#')) {
      if (rule) throw new ParseError(n, 'a comment inside a rule; put it above the rule (Pages documents comments only outside one)');
      return;
    }
    const indented = /^\s/.test(raw);
    if (!indented) {
      if (!trimmed.startsWith('/')) throw new ParseError(n, `"${trimmed}" is neither a path rule, an indented header nor a comment`);
      if (/\s/.test(trimmed)) throw new ParseError(n, `a rule's pattern has no spaces: "${trimmed}"`);
      rule = { pattern: trimmed, line: n, set: [], detach: [] };
      rules.push(rule);
      if (rules.length > MAX_RULES) throw new ParseError(n, `more than ${MAX_RULES} rules`);
      return;
    }
    if (!rule) throw new ParseError(n, 'an indented header with no rule above it (a blank line ends a rule)');
    if (trimmed.startsWith('!')) {
      const name = trimmed.slice(1).trim();
      if (!/^[A-Za-z0-9-]+$/.test(name)) throw new ParseError(n, `bad detach "${trimmed}"`);
      rule.detach.push(name.toLowerCase());
      return;
    }
    const colon = trimmed.indexOf(':');
    if (colon < 1) throw new ParseError(n, `a header needs "Name: value": "${trimmed}"`);
    const name = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (!/^[A-Za-z0-9-]+$/.test(name)) throw new ParseError(n, `bad header name "${name}"`);
    if (value === '') throw new ParseError(n, `header "${name}" has no value`);
    rule.set.push([name, value]);
  });
  return rules;
}

/* A Pages URL pattern as a RegExp over a pathname. */
export function patternToRegExp(pattern) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') { re += '.*'; continue; }
    if (c === ':' && /[A-Za-z]/.test(pattern[i + 1] || '')) {
      while (/[A-Za-z0-9_]/.test(pattern[i + 1] || '')) i++;
      re += '[^/]+';
      continue;
    }
    re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/* The headers Pages would add to a response for `pathname`, as { lower-case name: value }. A header
   set by two matching rules comes back joined with ", ", as Pages joins it. */
export function headersFor(rules, pathname) {
  const out = new Map();
  for (const r of rules) {
    if (!patternToRegExp(r.pattern).test(pathname)) continue;
    for (const name of r.detach) out.delete(name);
    for (const [name, value] of r.set) {
      const k = name.toLowerCase();
      out.set(k, out.has(k) ? `${out.get(k)}, ${value}` : value);
    }
  }
  return Object.fromEntries(out);
}

/* A Content-Security-Policy value as { directive: [sources] }. Throws on a directive named twice,
   which a browser would silently ignore after the first. */
export function parseCsp(value) {
  const out = {};
  for (const part of value.split(';')) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const name = words[0].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(out, name)) throw new Error(`CSP names ${name} twice`);
    out[name] = words.slice(1);
  }
  return out;
}
