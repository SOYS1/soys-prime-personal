/* 全站统一页眉交互：抽屉、主题同步、sticky 锚点高度、横滑提示 */
(() => {
  const header = document.getElementById('site-header');
  if (!header || header.dataset.bound === '1') return;
  header.dataset.bound = '1';

  const drawer = document.getElementById('header-drawer');
  const triggers = [document.getElementById('header-more'), document.getElementById('sections-toggle')].filter(Boolean);
  if (!drawer) return;
  // sticky 页眉的 backdrop-filter 会成为 fixed 后代的包含块，故将抽屉挂到 body 以保证全屏覆盖。
  if (drawer.parentElement !== document.body) document.body.appendChild(drawer);
  drawer.style.setProperty('--header-h', Math.ceil(header.getBoundingClientRect().height) + 'px');
  const panel = drawer.querySelector('.drawer-panel');
  const focusable = () => [...panel.querySelectorAll('a[href], button:not([disabled]), input, select')];

  let opener = null;
  function syncTriggers(open) {
    triggers.forEach((t) => t.setAttribute('aria-expanded', String(open)));
  }
  function openDrawer(trigger) {
    opener = trigger || triggers[0];
    drawer.hidden = false;
    document.body.classList.add('drawer-open');
    syncTriggers(true);
    const first = focusable()[0];
    if (first) first.focus();
  }
  function closeDrawer(restore = true) {
    if (drawer.hidden) return;
    drawer.hidden = true;
    document.body.classList.remove('drawer-open');
    syncTriggers(false);
    if (restore && opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }
  triggers.forEach((t) => t.addEventListener('click', () => {
    if (drawer.hidden) openDrawer(t); else closeDrawer(true);
  }));
  drawer.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-drawer]')) closeDrawer(true);
    else if (e.target.closest('a[href]')) closeDrawer(false);
  });
  document.addEventListener('keydown', (e) => {
    if (drawer.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(true); return; }
    if (e.key === 'Tab') {
      const items = focusable();
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 780 && !drawer.hidden) closeDrawer(false);
  });

  const themeButtons = [...document.querySelectorAll('[data-theme-toggle]')];
  const status = document.getElementById('theme-status');
  function applyTheme(next, announce) {
    const dark = next === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    themeButtons.forEach((b) => {
      b.setAttribute('aria-pressed', String(dark));
      const label = b.querySelector('[data-theme-label]');
      if (label) label.textContent = dark ? '浅色模式（当前深色）' : '深色模式（当前浅色）';
      else b.setAttribute('aria-label', dark ? '切换到浅色模式' : '切换到深色模式');
    });
    if (announce && status) status.textContent = dark ? '已切换到深色模式' : '已切换到浅色模式';
  }
  applyTheme(document.documentElement.dataset.theme, false);
  themeButtons.forEach((b) => b.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('soys-theme', next); } catch (error) {}
    applyTheme(next, true);
  }));
  window.addEventListener('storage', (e) => {
    if (e.key === 'soys-theme' && (e.newValue === 'dark' || e.newValue === 'light')) applyTheme(e.newValue, true);
  });

  const root = document.documentElement;
  const setHeaderHeight = () => {
    const h = Math.ceil(header.getBoundingClientRect().height);
    if (h > 0) root.style.setProperty('--header-h', h + 'px');
  };
  setHeaderHeight();
  if (window.ResizeObserver) new ResizeObserver(setHeaderHeight).observe(header);
  else window.addEventListener('resize', setHeaderHeight);

  const scroller = document.getElementById('header-sub-scroll');
  const updateScrollHint = () => {
    if (!scroller) return;
    const overflow = scroller.scrollWidth - scroller.clientWidth > 4;
    scroller.classList.toggle('is-scrollable', overflow);
    scroller.classList.toggle('is-at-end', overflow && scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4);
  };
  if (scroller) {
    updateScrollHint();
    scroller.addEventListener('scroll', updateScrollHint, { passive: true });
    window.addEventListener('resize', updateScrollHint);
  }
})();
