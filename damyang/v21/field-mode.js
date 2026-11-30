// 261127 허간 결정: 현장 모드를 다시 만들었다.
//  - 켜면 홈 화면 전체(머리·하단 탭·새참이 버튼 포함)가 현장 화면으로 바뀐다. 기록·피해 화면에 다녀와도 홈으로 오면 현장 화면이 다시 나온다.
//  - 끄기는 현장 화면 위쪽 '끄기'. 켬/끔은 이 기기에 저장한다.
//  - 근거: 효신 13·14(현장에서 큰 버튼 몇 개로 사진·메모), 효신 목업 '농작업 현장' 화면. 허간: "엄청 심플하게", "촌스러운 배경색 지양".
//  - 예전 방식(앱 전체 125% 확대, 화면 머리 스위치, shell.js fieldHome)은 쓰지 않는다: FarmField.enabled 는 늘 false, switchMarkup 은 빈 문자열.
//  - 사진 찍기는 flow.js 의 [data-field-entry] 처리기를 그대로 쓴다(기록 화면을 채워 연다).
//  - 261130 메모 쓰기는 이 화면 위 '쉬운 메모' 시트(아래 openSheet)로 연다. 저장은 FarmFlow.quickSave(기록 화면과 같은 형식·키).
(() => {
  'use strict';
  const root = document.documentElement;
  const NS = window.FarmTrial?.ns || 'damyang-public-v21-';
  const KEY = NS + 'field-on';
  root.classList.remove('field-mode');
  try { localStorage.removeItem(NS + 'field-mode'); } catch { /* 예전 확대 값은 쓰지 않는다. */ }

  let on = false;
  try { on = localStorage.getItem(KEY) === 'on'; } catch { /* 이번 방문 동안만 기억한다. */ }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const svg = d => `<svg class="fm-ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/>'),
    memo: svg('<path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="1.8"/>'),
    alert: svg('<path d="M12 4l9 16H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v4M12 17v.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
    arrow: svg('<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
    down: svg('<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  };
  // shell.js go()는 pushState로 화면을 바꿔 hashchange가 나지 않는다. 실제 그려진 화면(body[data-screen])을 기준으로 삼는다.
  // 앱 홈(shell.js가 data-screen="home"을 그린 때)에서만 현장 화면을 띄운다. 보험 화면(estimate) 등 다른 페이지에서는 띄우지 않는다.
  const isHome = () => document.body?.dataset.screen === 'home' && !!document.getElementById('main-area');
  // 다른 페이지(보험 화면 위 막대 등)에 붙이는 진입 버튼. 누르면 현장 모드를 켜고 앱 홈으로 간다.
  // data-field-href 가 있으면 그 주소로, 없으면 ../index.html(같은 주소 조건 유지)#home 으로 간다.
  const entryMarkup = (href = '') => `<button type="button" class="field-entry" data-field-open${href ? ` data-field-href="${esc(href)}"` : ''}>현장 모드</button>`;
  const APP = ['bar', 'main-area', 'mobile-nav', 'sidebar'];

  function todayTask(ctx, rows) {
    try { return (window.FarmSaecham?.briefing?.(ctx, rows) || []).find(t => !t.done) || null; } catch { return null; }
  }
  function latestOwn(rows) {
    return rows.filter(r => !r.sample && Number.isFinite(Date.parse(r.created)))
      .sort((a, b) => Date.parse(b.created) - Date.parse(a.created))[0] || null;
  }
  function html() {
    const flow = window.FarmFlow;
    const ctx = flow?.context?.() || {};
    const rows = flow?.records?.() || [];
    const task = todayTask(ctx, rows);
    const last = latestOwn(rows);
    const md = d => d ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일` : '';
    const today = new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Seoul'}).format(new Date());
    return `<div class="fm-inner">
      <div class="fm-top"><span class="fm-badge"><i aria-hidden="true"></i>현장 모드</span>
        <button type="button" class="fm-off" data-fm-off>끄기</button></div>
      <p class="fm-date">${esc(today)}</p>
      <h1 id="fm-title" class="fm-sr">현장 모드</h1>
      <button type="button" class="fm-house" data-fm-house aria-label="${esc(ctx.house)} 동 바꾸기"><strong>${esc(ctx.house || '동 미선택')}</strong>${ICON.down}<span>${esc(ctx.crop || '')}</span></button>
      ${task ? `<button type="button" class="fm-task" data-fm-task><span><small>오늘 할 일</small><strong>${esc(task.title)}</strong></span>${ICON.arrow}</button>` : ''}
      <div class="fm-big">
        <button type="button" class="fm-camera" data-field-entry="camera">${ICON.camera}<strong>사진 찍기</strong><small>찍으면 기록 화면이 열려요</small></button>
        <button type="button" class="fm-memo" data-fm-memo aria-haspopup="dialog" aria-controls="fm-memo-sheet">${ICON.memo}<strong>메모 쓰기</strong><small>자주 쓰는 말을 눌러 적어요</small></button>
      </div>
      <a class="fm-damage" href="#damage">${ICON.alert}<span>피해 생겼어요</span>${ICON.arrow}</a>
      <p class="fm-safety">응급조치를 먼저 하고, 안전할 때 찍어요. 저장 버튼을 직접 눌러야 저장돼요.</p>
      <nav class="fm-links" aria-label="현장 모드 바로가기">
        ${last ? `<a href="#journal" data-fm-last="${esc(last.id)}"><span><small>방금 남긴 기록 · ${esc(md(last.date))}</small><strong>${esc((last.memo || last.task || '사진 기록').slice(0, 40))}</strong></span>${ICON.arrow}</a>` : ''}
        <a href="#journal"><span><strong>일지 전체 보기</strong></span>${ICON.arrow}</a>
      </nav>
    </div>`;
  }
  function screen() {
    let s = document.getElementById('field-screen');
    if (!s) {
      s = document.createElement('section');
      s.id = 'field-screen';
      s.className = 'field-screen';
      s.setAttribute('aria-labelledby', 'fm-title');
      s.hidden = true;
      document.body.appendChild(s);
    }
    return s;
  }
  function sync(focus) {
    const s = screen();
    const show = on && isHome();
    if (show) s.innerHTML = html();
    s.hidden = !show;
    root.classList.toggle('fm-on', show);
    for (const id of APP) { const el = document.getElementById(id); if (el) el.inert = show; }
    if (show && focus) s.querySelector('.fm-camera')?.focus();
    syncSwitches(); // 화면을 다시 그릴 때(이동·재진입·다른 탭에서 켬/끔)도 스위치를 실제 상태에 맞춘다
  }
  // 사진·메모: flow.js가 같은 누름 안에서 기록 화면을 열고 카메라·메모 칸에 포커스를 준다. 그 전에 화면을 내리고 잠금을 푼다.
  function stepAway() {
    const s = document.getElementById('field-screen');
    if (s) s.hidden = true;
    root.classList.remove('fm-on');
    for (const id of APP) { const el = document.getElementById(id); if (el) el.inert = false; }
    setTimeout(() => sync(false), 0);
  }
  function setOn(value) {
    on = value;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* 이번 방문 동안만 */ }
    sync(true);
    syncSwitches(); // 261130 레드팀 RT-003: 현장 화면 '끄기'로 꺼도 머리 스위치(aria-checked·읽는 이름·모양)가 켜짐으로 남던 것
    window.announceFarmStatus?.(on ? '현장 모드를 켰어요. 큰 버튼으로 사진과 메모를 남겨요.' : '현장 모드를 껐어요.');
    if (!on) setTimeout(() => (document.querySelector('.h21-field') || document.querySelector('[data-field-open]'))?.focus(), 0);
  }
  // 머리 막대 스위치(role=switch)의 켜짐/꺼짐 표시를 지금 상태에 맞춘다.
  function syncSwitches() {
    for (const b of document.querySelectorAll('.field-switch[role="switch"]')) {
      b.setAttribute('aria-checked', String(on));
      b.setAttribute('aria-label', `현장 모드 ${on ? '켜짐' : '꺼짐'}`);
    }
  }

  // 261130 허간 "메모 쓰기도 조금 더 쉬운 버전으로": 현장 화면 위에 바로 여는 쉬운 메모 시트.
  //  - 날짜·동·종류 입력 없음: 오늘·지금 동·일반 작업으로 정한다(동은 '동 바꾸기'로 기존 동 선택 창을 연다).
  //  - 자주 쓰는 말 버튼을 누르면 메모에 문장을 넣고, 한 번 더 누르면 뺀다. 사진은 기록 화면과 같은 FarmPhoto로 한 장.
  //  - '이대로 기록 저장'을 눌렀을 때만 FarmFlow.quickSave(기록 화면과 같은 형식·저장 키)로 저장한다. 자동 저장·새 저장소·외부 전송 없음.
  //  - 저장 전 쓴 내용은 이 탭이 열려 있는 동안만 기억한다(닫았다 다시 열면 이어서 쓴다. 새로고침하면 사라진다).
  //  - 피해는 다루지 않는다(현장 화면의 '피해 생겼어요' 흐름 그대로).
  const PHRASES = ['물 줬어요.', '환기했어요.', '약 쳤어요.', '수확했어요.', '이상 없어요.', '잎·열매에 이상이 있어요.', '비닐·시설을 손봤어요.'];
  const NEED = '관찰한 내용을 적거나 사진 한 장을 골라 주세요.';
  const easy = {memo: '', photo: '', data: '', photoTitle: ''};
  let savedId = '';
  const todayLabel = () => new Intl.DateTimeFormat('ko-KR', {month: 'long', day: 'numeric', timeZone: 'Asia/Seoul'}).format(new Date());
  const tidy = s => s.replace(/[ \t]{2,}/g, ' ').replace(/^\s+|\s+$/g, '');
  function sheet() {
    let d = document.getElementById('fm-memo-sheet');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'fm-memo-sheet';
      d.className = 'fm-sheet';
      d.setAttribute('aria-labelledby', 'fms-title');
      d.addEventListener('close', () => { savedId = ''; sync(false); });
      d.addEventListener('click', sheetClick);
      d.addEventListener('input', e => { if (e.target.id === 'fms-text') { easy.memo = e.target.value; paintSheet(); } });
      d.addEventListener('change', e => {
        if (e.target.name === 'photoSample') { window.FarmPhoto?.chooseSample(easy, e.target.value); paintSheet(); }
      });
      document.body.appendChild(d);
    }
    return d;
  }
  function whereLine() {
    const ctx = window.FarmFlow?.context?.() || {};
    return `<strong>${esc(ctx.house || '동 미선택')}</strong><span>오늘(${esc(todayLabel())}) · 일반 작업</span>`;
  }
  function writeMarkup() {
    const pics = window.FarmFlow?.samplePictures?.() || [];
    return `<div class="fms-inner">
      <div class="fms-top"><h2 id="fms-title">메모 쓰기</h2><button type="button" class="fms-close" data-fms-close>닫기</button></div>
      <div class="fms-where"><p data-fms-where>${whereLine()}</p><button type="button" class="fms-house" data-fms-house aria-haspopup="dialog">동 바꾸기</button></div>
      <label class="fms-label" for="fms-text">무엇을 했나요? 무엇을 봤나요?</label>
      <textarea id="fms-text" class="fms-text" rows="4" maxlength="2000" aria-describedby="fms-mic" placeholder="예: 2번 줄 잎 끝이 말랐어요">${esc(easy.memo)}</textarea>
      <p id="fms-mic" class="fms-mic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg><span>키보드의 마이크 버튼으로 말해도 돼요</span></p>
      <div class="fms-chips" role="group" aria-labelledby="fms-chips-title"><p id="fms-chips-title" class="fms-sub">자주 쓰는 말</p>
        ${PHRASES.map(t => `<button type="button" class="fms-chip" data-fms-phrase="${esc(t)}" aria-pressed="false">${esc(t.replace(/\.$/, ''))}</button>`).join('')}</div>
      <section class="fms-photo" aria-labelledby="fms-photo-title"><p id="fms-photo-title" class="fms-sub">사진 <small>선택 · 한 장</small></p>${window.FarmPhoto?.markup?.() || ''}
        ${pics.length ? `<details class="fms-samples"><summary>예시 사진 고르기</summary><div class="fms-pics">${pics.map(p => `<label class="fms-pic"><img src="${esc(p.path)}" alt=""><span><input type="radio" name="photoSample" value="${esc(p.key)}"${easy.photo === p.key ? ' checked' : ''}>${esc(p.name)}</span></label>`).join('')}</div></details>` : ''}</section>
      <button type="button" class="fms-more" data-fms-more>자세히 쓰기 <small>날짜·종류·수량까지</small></button>
      <div class="fms-actions fms-bar">
        <p class="fms-need" id="fms-need">${NEED}</p>
        <p class="fms-error" id="fms-error" role="alert" hidden></p>
        <button type="button" class="fms-save" data-fms-save aria-describedby="fms-need">이대로 기록 저장</button>
      </div>
    </div>`;
  }
  function doneMarkup(r, house) {
    const pic = r.photo === 'local' ? r.data : (window.FarmFlow?.samplePictures?.() || []).find(p => p.key === r.photo)?.path;
    return `<div class="fms-inner fms-done">
      <div class="fms-mark" aria-hidden="true">✓</div>
      <h2 id="fms-title" tabindex="-1">저장했어요</h2>
      <p class="fms-done-where">${esc(house)} · ${esc(Number(r.date.slice(5, 7)))}월 ${esc(Number(r.date.slice(8, 10)))}일 일지 · 일반 작업</p>
      <div class="fms-done-card">${pic ? `<img src="${esc(pic)}" alt="첨부 사진">` : ''}<p>${esc(r.memo?.trim() ? r.memo : '현장 사진 1장')}</p></div>
      <p class="fms-notice">이 기록은 농협이나 보험사에 전달되지 않아요</p>
      <div class="fms-actions">
        <button type="button" class="fms-save" data-fms-open>일지에서 보기</button>
        <button type="button" class="fms-more" data-fms-close>현장 화면으로</button>
      </div>
    </div>`;
  }
  function paintSheet() {
    const d = document.getElementById('fm-memo-sheet');
    const save = d?.querySelector('[data-fms-save]');
    if (!save) return;
    const memo = d.querySelector('#fms-text')?.value || '';
    const busy = window.FarmPhoto?.busy?.(easy);
    const ready = !!(memo.trim() || easy.photo) && !busy;
    save.setAttribute('aria-disabled', String(!ready));
    d.querySelector('#fms-need').hidden = !!(memo.trim() || easy.photo);
    const err = d.querySelector('#fms-error');
    if (err && !err.hidden && err.textContent === NEED && (memo.trim() || easy.photo)) err.hidden = true;
    for (const b of d.querySelectorAll('[data-fms-phrase]')) b.setAttribute('aria-pressed', String(memo.includes(b.dataset.fmsPhrase)));
  }
  function openSheet() {
    const d = sheet();
    savedId = '';
    d.innerHTML = writeMarkup();
    const photo = d.querySelector('.fms-photo');
    if (window.FarmPhoto && photo?.querySelector('.journal-photo-tools')) {
      window.FarmPhoto.bind(photo, easy, () => { setTimeout(paintSheet); return undefined; }, () => setTimeout(paintSheet));
    }
    paintSheet();
    if (!d.open) d.showModal();
    d.querySelector('#fms-text')?.focus();
  }
  function sheetError(message) {
    const err = document.querySelector('#fm-memo-sheet #fms-error');
    if (!err) return;
    err.textContent = message; err.hidden = !message;
    if (message) document.querySelector('#fm-memo-sheet #fms-need').hidden = true;
  }
  function sheetClick(e) {
    const d = e.currentTarget;
    const phrase = e.target.closest('[data-fms-phrase]');
    if (phrase) {
      const ta = d.querySelector('#fms-text'), t = phrase.dataset.fmsPhrase;
      ta.value = ta.value.includes(t) ? tidy(ta.value.replace(t, ' ')) : (ta.value.trim() ? ta.value.replace(/\s+$/, '') + ' ' + t : t);
      easy.memo = ta.value; paintSheet();
      window.announceFarmStatus?.(ta.value.includes(t) ? `'${t}'를 메모에 넣었어요.` : `'${t}'를 메모에서 뺐어요.`);
      return;
    }
    if (e.target.closest('[data-fms-close]')) { d.close(); return; }
    if (e.target.closest('[data-fms-house]')) { document.getElementById('house-switch')?.click(); return; }
    if (e.target.closest('[data-fms-save]')) {
      const ta = d.querySelector('#fms-text');
      easy.memo = ta.value;
      if (window.FarmPhoto?.busy?.(easy)) { sheetError('사진을 준비한 뒤 저장해 주세요.'); return; }
      if (!easy.memo.trim() && !easy.photo) { sheetError(NEED); ta.focus(); return; }
      const res = window.FarmFlow?.quickSave?.(easy) || {ok: false, error: '지금은 저장할 수 없어요. 자세히 쓰기로 저장해 주세요.'};
      if (!res.ok) { sheetError(res.error); return; }
      Object.assign(easy, {memo: '', photo: '', data: '', photoTitle: ''});
      savedId = res.id;
      d.innerHTML = doneMarkup(res.record, res.house);
      d.querySelector('#fms-title')?.focus();
      window.announceFarmStatus?.('농장 일지에 저장했어요.');
      return;
    }
    if (e.target.closest('[data-fms-more]')) {
      easy.memo = d.querySelector('#fms-text').value;
      const carry = {...easy};
      Object.assign(easy, {memo: '', photo: '', data: '', photoTitle: ''});
      d.close(); stepAway();
      window.FarmFlow?.openRecordWith?.(carry);
      return;
    }
    if (e.target.closest('[data-fms-open]')) {
      const id = savedId;
      d.close(); stepAway();
      window.FarmFlow?.openInJournal?.(id);
    }
  }

  document.addEventListener('click', e => {
    const opener = e.target.closest('[data-field-open]');
    if (opener) {
      e.preventDefault();
      const inApp = !!(document.getElementById('main-area') && window.FarmFlow);
      // 스위치가 '켜짐'일 때 누르면 끈다(스위치로 보이는 버튼은 켜고 끌 수 있어야 한다).
      if (opener.matches('[role="switch"]') && on) {
        if (inApp) setOn(false);
        else { on = false; try { localStorage.setItem(KEY, 'off'); } catch { /* */ } syncSwitches(); window.announceFarmStatus?.('현장 모드를 껐어요.'); }
        syncSwitches();
        return;
      }
      if (inApp) {
        setOn(true); syncSwitches();
        if (!isHome()) location.hash = '#home'; // 기록 화면 등에서 켜면 홈(현장 화면)으로
        return;
      }
      on = true;
      try { localStorage.setItem(KEY, 'on'); } catch { /* 이번 방문 동안만 */ }
      location.href = opener.dataset.fieldHref || new URL('../index.html' + location.search + '#home', location.href).href;
      return;
    }
    const s = document.getElementById('field-screen');
    if (!s || s.hidden || !s.contains(e.target)) return;
    if (e.target.closest('[data-fm-memo]')) { openSheet(); return; }
    if (e.target.closest('[data-field-entry]')) { stepAway(); return; }
    if (e.target.closest('[data-fm-off]')) { setOn(false); return; }
    if (e.target.closest('[data-fm-house]')) { document.getElementById('house-switch')?.click(); return; }
    if (e.target.closest('[data-fm-task]')) { window.FarmSaecham?.openSheet?.(); return; }
    const last = e.target.closest('[data-fm-last]');
    if (last && window.FarmFlow?.openRecent) { e.preventDefault(); stepAway(); window.FarmFlow.openRecent(last.dataset.fmLast); }
  }, true);
  new MutationObserver(() => sync(false)).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-screen'] });
  // 홈에 들어올 때·동을 바꾼 뒤·다른 탭에서 켜고 끌 때 다시 그린다.
  window.addEventListener('hashchange', () => setTimeout(() => sync(true), 0));
  window.addEventListener('pageshow', () => sync(false));
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { try { on = localStorage.getItem(KEY) === 'on'; } catch { /* */ } sync(false); } });
  document.addEventListener('close', e => {
    if (e.target.id === 'switcher' || /^sc-/.test(e.target.id)) setTimeout(() => sync(false), 0);
    // 쉬운 메모 시트에서 '동 바꾸기'를 한 뒤: 시트 맨 위 동 이름을 바뀐 동으로, 포커스는 시트의 '동 바꾸기'로
    if (e.target.id === 'switcher') setTimeout(() => {
      const d = document.getElementById('fm-memo-sheet'), where = d?.open && d.querySelector('[data-fms-where]');
      if (where) { where.innerHTML = whereLine(); d.querySelector('[data-fms-house]')?.focus(); }
    }, 0);
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => sync(true)); else sync(true);

  // 예전 호출부 호환(shell.js·estimate·saecham.js): 이름은 남기되 예전 확대·스위치는 그리지 않는다.
  // 261127 허간: 머리 막대 오른쪽 위에 예전처럼 '현장 모드 꺼짐/켜짐' 스위치. 누르면 현장 화면을 켜고 앱 홈으로(entryMarkup과 같은 동작)
  const switchMarkup = (href = '') => `<button type="button" class="field-switch" data-field-open${href ? ` data-field-href="${esc(href)}"` : ''} role="switch" aria-checked="${on}" aria-label="현장 모드 ${on ? '켜짐' : '꺼짐'}"><span class="field-switch-label">현장 모드</span><span class="field-switch-track" aria-hidden="true"><span class="field-switch-knob"></span></span></button>`;
  window.FarmField = Object.freeze({ switchMarkup, entryMarkup, enabled: false, get on() { return on; }, setOn, sync });
})();
