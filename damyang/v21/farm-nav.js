/* Routes shared by the farm shell and the two insurance documents. */
(() => {
  'use strict';
  const items = [
    {id:'home', label:'홈', icon:'<path d="m2.5 10 9.5-8 9.5 8v10h-7v-6h-5v6h-7z"/>'},
    {id:'journal', label:'농장 일지', icon:'<rect x="4" y="3" width="15" height="18" rx="2"/><path d="M8 3v18m3-13h5m-5 4h4"/>'},
    {id:'insurance', label:'보험', icon:'<path d="M12 2.5 20 6v6c0 4.5-3.7 7.6-8 9.5C7.7 19.6 4 16.5 4 12V6z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>'},
    {id:'shop', label:'쇼핑', icon:'<path d="M4.5 7.5h15l1 13h-17zM8.5 8V6a3.5 3.5 0 0 1 7 0v2"/>'},

    {id:'news', label:'소식', icon:'<path d="M4 5.5h12.5v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M16.5 9H20v9.5a2 2 0 0 1-4 0M7.5 9h5.5m-5.5 3.5h5.5M7.5 16h3.5"/>'}
  ];
  // 설정 아이콘은 홈 위쪽 톱니 버튼에서 쓴다
  const settingsIcon = '<path d="m9.5 3 .6-1h3.8l.6 1 .6 1.6 1.6.9 1.7-.3 1.2.1 1.8 3.1-.6 1.2-1.1 1.2v2l1.1 1.2.6 1.2-1.8 3.1-1.2.1-1.7-.3-1.6.9-.6 1.6-.6 1h-3.8l-.6-1-.6-1.6-1.6-.9-1.7.3-1.2-.1-1.8-3.1.6-1.2 1.1-1.2v-2L3.2 9.9l-.6-1.2 1.8-3.1 1.2-.1 1.7.3 1.6-.9Z"/><circle cx="12" cy="12" r="3"/>';
  const contextKeys = {
    atlas:/^\d{1,2}$/, view:/^field$/, branch:/^[a-z0-9-]{1,50}$/,
    mallPreview:/^[a-z0-9-]{1,50}$/, frame:/^(?:[4-9]|[1-5]\d|6[0-6])$/,
    atlasRun:/^[\w.-]{1,90}$/, typeSize:/^(?:large|basic)$/, trial:/^1$/
  };
  const editorPages = {journal:6, shop:27, settings:5};
  function copyContext(source, dest) {
    for (const [name, allowed] of Object.entries(contextKeys)) {
      const value = source?.get(name);
      if (value && allowed.test(value)) dest.set(name, value);
    }
    return dest;
  }
  function paramsFor(params, visit) {
    const result = copyContext(params, new URLSearchParams());
    if (visit && /^[a-zA-Z0-9-]{5,60}$/.test(visit)) result.set('visit', visit);
    return result;
  }
  function insuranceHref({base='', params, visit} = {}) {
    const query = paramsFor(params, visit);
    const house = window.FarmFlow?.context().id || params?.get('house');
    if (/^[1-9]$/.test(house)) query.set('house', house);
    query.set('from', 'tab');
    return base + 'estimate/index.html?' + query;
  }
  function farmHref(id, {base='', params, visit} = {}) {
    if (!base) return '#' + id;
    const query = paramsFor(params, visit);
    if (query.has('frame') && query.has('atlasRun')) {
      if (editorPages[id]) {
        query.set('p', String(editorPages[id]));
        query.set('tab', id);
        return base + 'atlas/screen.html?' + query;
      }
      query.set('atlas', '3');
    }
    const search = query.toString();
    return base + 'index.html' + (search ? '?' + search : '') + '#' + id;
  }
  function render(options) {
    return items.map(({id,label,icon}) => {
      const href = id === 'insurance' ? insuranceHref(options) : farmHref(id,options);
      const current = id === options.section ? ' aria-current="page"' : '';
      return `<a data-nav="${id}" href="${href.replaceAll('&','&amp;')}"${current}><span class="n-icon"><svg aria-hidden="true" class="shell-icon" viewBox="0 0 24 24">${icon}</svg></span><span class="n-label">${label}</span></a>`;
    }).join('');
  }


  // 261130 허간: "과거 메뉴 탭이었던 원형이 살아있는 경우가 있다. 완벽하게 삭제해", "농장 일지 탭에서 보험 넘어갈 때 농장 일지 텍스트가 사라져".
  //  하단 메뉴는 원형 배경·움직이는 원 없이 다섯 이름을 늘 보인다(선택 탭은 진한 녹색). 예전 움직이는 원(.nav-bubble)과
  //  넘어갈 때 이전 탭 이름을 지우던 표시(nav-leave/nav-enter)는 더는 만들지 않고, 남아 있으면(이전 화면·되살린 페이지) 지운다.
  function decorate(nav) {
    nav.classList.remove('has-bubble');
    for (const b of nav.querySelectorAll('.nav-bubble')) b.remove();
    for (const a of nav.querySelectorAll('.nav-leave, .nav-enter')) a.classList.remove('nav-leave', 'nav-enter');
  }
  function watch() {
    const nav = document.getElementById('mobile-nav');
    if (!nav || nav.dataset.watched) return;
    nav.dataset.watched = '1';
    new MutationObserver(() => decorate(nav)).observe(nav, {childList: true});
    decorate(nav);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
  addEventListener('load', watch);
  addEventListener('pageshow', () => { const nav = document.getElementById('mobile-nav'); if (nav) decorate(nav); });

  // 메뉴를 그린 화면 코드가 바로 부른다(처음 그릴 때 감시가 아직 붙지 않았을 수 있어서).
  // 예전 움직이는 원은 그린 다음 프레임에 메뉴에 붙어 맨 아래 여백(queueFit)을 한 번 더 재게 했다. 원을 지운 뒤에도 같은 때 한 번 더 잰다(화면이 다 그려진 뒤 값).
  function refresh() { watch(); const nav = document.getElementById('mobile-nav'); if (nav) decorate(nav); requestAnimationFrame(() => queueFit()); }
  // 261130 허간: "모든 화면의 가장 아래는 아래 메뉴 위가 되어야" — 끝까지 내렸을 때 마지막 내용이 하단 메뉴 위 12px에서 끝나게 한다.
  //  메뉴 높이·위치는 일반판·체험판·현장 모드·폰 틀마다 달라 숫자로 적지 않고, 실제 메뉴 위치와 화면 끝을 재서 맨 아래 여백(::after)을 맞춘다.
  const NAV_GAP = 12;
  // 마지막으로 보이는 상자: 바탕·테두리가 보이는 상자는 그 상자 끝, 아니면 그 안의 마지막 상자 끝
  function lastBox(el) {
    for (let i = el.children.length - 1; i >= 0; i--) {
      const c = el.children[i], cs = getComputedStyle(c);
      if (c.hidden || cs.display === 'none' || cs.position === 'fixed' || cs.position === 'absolute' || cs.visibility === 'hidden') continue;
      if (c.getBoundingClientRect().height > 0) return c;
    }
    return null;
  }
  const painted = el => { const cs = getComputedStyle(el); return cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none' || parseFloat(cs.borderBottomWidth) > 0 || cs.boxShadow !== 'none'; };
  function fitBottom() {
    const root = document.documentElement, nav = document.getElementById('mobile-nav');
    const ins = document.querySelector('.insurance-viewport'), sc = ins || document.getElementById('main-area');
    const clear = () => { for (const k of ['--nav-clear', '--nav-ins', '--nav-ins-after']) root.style.removeProperty(k); };
    if (!nav || !sc || nav.hidden || !nav.getClientRects().length) return clear();
    const n = nav.getBoundingClientRect(), s = sc.getBoundingClientRect();
    if (!n.height || n.top < s.top + (s.bottom - s.top) / 2) return clear(); // 아래에 떠 있는 메뉴일 때만
    const screen = lastBox(sc); if (!screen) return clear();
    const box = painted(screen) ? screen : (lastBox(screen) || screen);
    // 끝까지 내렸을 때 그 상자의 아래끝 = 지금 위치 − 남은 스크롤
    const remaining = Math.max(0, sc.scrollHeight - sc.clientHeight - sc.scrollTop);
    const endBottom = box.getBoundingClientRect().bottom - remaining, want = n.top - NAV_GAP;
    if (ins && getComputedStyle(sc, '::after').position === 'fixed') { // 보험·폰 틀: ::after 가 상태 표시줄이라 본문(main) 아래 안쪽 여백으로 맞춘다
      const cur = parseFloat(getComputedStyle(screen).paddingBottom) || 0;
      root.style.setProperty('--nav-ins', Math.max(0, Math.round(cur + endBottom - want)) + 'px');
      root.style.removeProperty('--nav-clear');
    } else if (ins) { // 보험·휴대폰: ::after 가 맨 아래 여백이다
      const cur = parseFloat(getComputedStyle(sc, '::after').height) || 0;
      root.style.setProperty('--nav-ins-after', Math.max(0, Math.round(cur + endBottom - want)) + 'px');
      root.style.removeProperty('--nav-ins');
    } else {
      const cur = parseFloat(getComputedStyle(sc, '::after').height) || 0;
      root.style.setProperty('--nav-clear', Math.max(0, Math.round(cur + endBottom - want)) + 'px');
    }
  }
  let fitQueued = 0;
  const queueFit = () => { if (fitQueued) return; fitQueued = requestAnimationFrame(() => { fitQueued = 0; fitBottom(); }); };
  addEventListener('resize', queueFit); addEventListener('load', queueFit); addEventListener('hashchange', queueFit);
  document.addEventListener('DOMContentLoaded', () => {
    queueFit();
    const sc = document.querySelector('.insurance-viewport') || document.getElementById('main-area');
    if (sc) new MutationObserver(queueFit).observe(sc, {childList: true});
    const nav = document.getElementById('mobile-nav');
    if (nav) new MutationObserver(queueFit).observe(nav, {childList: true, attributes: true, attributeFilter: ['hidden', 'class']});
    new MutationObserver(queueFit).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  });
  window.FarmNav = {items, settingsIcon, copyContext, insuranceHref, farmHref, render, refresh};
})();
