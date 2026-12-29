(() => {
  if (globalThis.__videoMirror12) return;
  globalThis.__videoMirror12 = true;
  let mode = 0, received = false;
  const roots = new Set(), styles = new WeakMap();
  const css = () => `video { ${mode & 3 ? `scale: ${mode & 1 ? -1 : 1} ${mode & 2 ? -1 : 1} !important;` : ''} ${mode & 4 ? 'filter: invert(1) !important;' : ''} }`;
  function scan(root) {
    if (!roots.has(root)) {
      roots.add(root);
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css());
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
      styles.set(root,sheet);
    }
    for (const el of root.querySelectorAll('*')) {
      if (el.hasAttribute('data-vm-overlay')) continue;
      let shadow;
      try { shadow = chrome.dom.openOrClosedShadowRoot(el); } catch {}
      if (shadow) scan(shadow);
    }
  }
  function refresh() {
    for (const root of roots) if (root !== document && !root.host.isConnected) roots.delete(root);
    scan(document);
    for (const root of roots) styles.get(root).replaceSync(css());
    return [...roots].reduce((n,r)=>n+r.querySelectorAll('video').length,0);
  }
  function apply(next) { mode=next; globalThis.__vmCurrentMode=mode; return refresh(); }
  chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(msg?.type !== 'apply') return;
    received=true; reply({ok:true,count:apply(msg.mode)});
  });
  chrome.runtime.sendMessage({type:'get'}).then(r=>{if(!received && Number.isInteger(r?.mode)) apply(r.mode);}).catch(()=>{});
  setInterval(()=>{if(mode) refresh();},1500);
})();