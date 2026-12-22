// Tiny template runtime: {{holes}}, <sc-for>, <sc-if>, events and keyed DOM updates.
(function () {
  const SVG = 'http://www.w3.org/2000/svg';
  const EVENTS = { onclick: 'click', onchange: 'input' };
  const get = (path, scope) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  const HOLE = /\{\{\s*([\w$.]+)\s*\}\}/g, WHOLE = /^\{\{\s*([\w$.]+)\s*\}\}$/;
  const value = (s, scope) => {
    const m = WHOLE.exec(s);
    return m ? get(m[1], scope) : s.replace(HOLE, (_, p) => { const v = get(p, scope); return v == null ? '' : v; });
  };
  let ids = 0;
  function compile(node) {
    if (node.nodeType === 3) return /\S/.test(node.data) ? { id: ++ids, text: node.data } : null;
    if (node.nodeType !== 1) return null;
    const n = { id: ++ids, tag: node.localName, ns: node.namespaceURI, attrs: [...node.attributes].map((a) => [a.name, a.value]) };
    n.kids = [...node.childNodes].map(compile).filter(Boolean);
    return n;
  }
  const attr = (n, name) => (n.attrs.find((a) => a[0] === name) || [])[1];
  function expand(nodes, scope, prefix, out) {
    for (const n of nodes) {
      if (n.tag === 'sc-for') {
        const as = attr(n, 'as');
        (value(attr(n, 'list'), scope) || []).forEach((item, i) => expand(n.kids, { ...scope, [as]: item, $index: i }, prefix + n.id + '.' + i + '/', out));
      } else if (n.tag === 'sc-if') {
        if (value(attr(n, 'value'), scope)) expand(n.kids, scope, prefix, out);
      } else out.push({ key: prefix + n.id, n, scope });
    }
    return out;
  }
  function patch(parent, nodes, scope) {
    const old = parent.__kids || new Map(), next = new Map();
    let cursor = parent.firstChild;
    for (const { key, n, scope: s } of expand(nodes, scope, '', [])) {
      let el = old.get(key);
      if (!el) el = n.tag ? document.createElementNS(n.ns, n.tag) : document.createTextNode('');
      old.delete(key); next.set(key, el);
      if (el === cursor) cursor = cursor.nextSibling; else parent.insertBefore(el, cursor);
      if (!n.tag) { const t = String(value(n.text, s) ?? ''); if (el.data !== t) el.data = t; continue; }
      update(el, n, s);
      patch(el, n.kids, s);
    }
    old.forEach((el) => el.remove());
    parent.__kids = next;
  }
  function update(el, n, scope) {
    const prev = el.__attrs || (el.__attrs = {});
    for (const [name, raw] of n.attrs) {
      if (name.startsWith('hint-')) continue;
      const v = value(raw, scope);
      if (name === 'ref') { if (!el.__ref) { el.__ref = true; refs.push(() => v(el)); } continue; }
      if (EVENTS[name]) {
        if (!(name in prev)) el.addEventListener(EVENTS[name], (e) => el.__attrs[name] && el.__attrs[name](e));
        prev[name] = v; continue;
      }
      if (name === 'value') { if (el.value !== String(v)) el.value = v; continue; }
      if (prev[name] === v && name in prev) continue;
      prev[name] = v;
      if (v == null || (v === false && !name.startsWith('aria-'))) el.removeAttribute(name); else el.setAttribute(name, v);
    }
  }
  let refs = [];
  window.DCLogic = class {
    constructor(props) { this.props = props || {}; }
    setState(o) {
      Object.assign(this.state, typeof o === 'function' ? o(this.state) : o);
      if (this.__queued || !this.__render) return;
      this.__queued = true;
      requestAnimationFrame(() => { this.__queued = false; this.__render(); });
    }
  };
  window.mount = function (Component, template, root) {
    const tree = [...template.content.childNodes].map(compile).filter(Boolean), c = new Component({});
    c.__render = () => { patch(root, tree, c.renderVals()); const r = refs; refs = []; r.forEach((f) => f()); };
    c.__render();
    return c;
  };
})();
