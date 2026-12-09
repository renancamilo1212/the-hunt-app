/* ---------- no-flicker rendering ----------
   Tools rebuild their HTML on every change. Inside the tool views (and the overlay) innerHTML is diffed into the page instead:
   unchanged nodes stay, so sprites don't reload, scroll positions and focus survive, and only changed text/attributes repaint.
   Handlers on kept nodes are cleared first, so it behaves exactly like fresh nodes (tools re-wire after each render). */
(() => {
  if (store.get('morph', true) === false) return;
  const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'), tpl = document.createElement('template');
  const ON = ['onclick', 'onchange', 'oninput', 'onkeydown', 'onkeyup', 'onmousedown', 'onmouseup', 'onmousemove', 'onmouseenter', 'onmouseleave', 'onmouseover', 'onfocus', 'onblur', 'onerror', 'onload', 'onsubmit', 'oncontextmenu', 'ondblclick', 'onwheel', 'onscroll', 'ontoggle'];
  const inScope = el => el.isConnected && !!(el.closest('#views') || el.closest('#mini'));
  const same = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || a.id === b.id);
  function attrs(a, b) {
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  }
  function morph(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    attrs(a, b);
    for (const k of ON) if (a[k]) a[k] = null;
    kids(a, b);
    const t = a.nodeName, live = a === document.activeElement;
    if (t === 'INPUT' && (a.type === 'checkbox' || a.type === 'radio')) a.checked = b.hasAttribute('checked'); // even when focused: a reused tick box must not carry the last tick to the next row
    else if (t === 'INPUT' && a.type !== 'file' && !live) a.value = b.getAttribute('value') || '';
    else if (t === 'TEXTAREA' && !live) a.value = b.textContent;
    else if (t === 'SELECT' && !live) { const o = [...a.options].findIndex(o => o.hasAttribute('selected')); a.selectedIndex = o >= 0 ? o : a.options.length ? 0 : -1; }
  }
  function kids(a, b) {
    let x = a.firstChild, y = b.firstChild;
    while (y) {
      const ny = y.nextSibling;
      if (x && same(x, y)) { morph(x, y); x = x.nextSibling; } else a.insertBefore(y, x);
      y = ny;
    }
    while (x) { const nx = x.nextSibling; a.removeChild(x); x = nx; }
  }
  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true, enumerable: desc.enumerable, get: desc.get,
    set(html) {
      if (!inScope(this) || this.namespaceURI !== 'http://www.w3.org/1999/xhtml' || /^(TEMPLATE|SCRIPT|STYLE|TEXTAREA|PRE)$/.test(this.nodeName)) return desc.set.call(this, html);
      desc.set.call(tpl, String(html)); kids(this, tpl.content);
    }
  });
})();
