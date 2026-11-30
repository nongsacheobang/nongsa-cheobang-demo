/* 261130 PRD 3(체험본 ?trial=1 전용): 보험 결과 아래 '손해평가 참고 자료(농가 작성)'.
   - 결과 화면에 보이는 금액·계산 조건을 글자 그대로 옮기고, 선택한 동의 사고 전후 일지·접수 기록·빠진 항목을 모은다.
   - 공식 서식이나 제출 완료가 아니다. 산식 계산 결과이며 손해평가 결과가 아니고 지급을 보장하지 않는다. 앱은 자동 제출하지 않는다.
   - PDF는 브라우저 인쇄 창의 'PDF로 저장', HTML은 이 기기에서 만든 파일 한 개(사진은 파일 안에 넣음). 서버·외부 전송 없음. */
(() => {
  'use strict';
  if (!window.FarmTrial?.on) return;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const kst = d => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'}).format(d);
  const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const md = d => d ? Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8, 10)) + '일' : '';
  const ymd = d => d ? d.slice(0, 4) + '년 ' + md(d) : '미입력';
  const short = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
  const FARM = '김민수의 딸기 농장 · 전남 담양 (가상 농가)';
  // flow.js의 시연 피해 기록(seeds)과 같은 값. 보험 화면에는 flow.js가 없어 여기 둔다(바꾸면 함께 바꾼다)
  const PICS = {aisle: {path: 'flow-assets/aisle.webp?v=261127d', name: '통로 전체 물 고임'}, film: {path: 'flow-assets/film.webp?v=261127d', name: '비닐 하단 물자국'}};
  const SEEDS = [
    {id: 'example-2', houseId: '2', memo: '통로 가운데 물이 고였어요.', date: '2026-11-22', time: '16:40', photo: 'aisle'},
    {id: 'example-1', houseId: '1', memo: '비닐 아래에 물자국이 남았어요.', date: '2026-11-22', time: '09:10', photo: 'film'}
  ].map(r => ({...r, season: '작기 미확인', kind: 'damage', sample: true, cause: '', fire: '', receiptAt: '', office: ''}));
  const TYPE = {work: '일반 작업', damage: '피해 기록', pest: '병·벌레 기록'};
  const typeOf = r => TYPE[r.entryType] ? r.entryType : r.cause === '병해충' ? 'pest' : r.kind === 'damage' ? 'damage' : 'work';   // journal-edit.js typeOf와 같은 규칙
  function records(house) {
    let rows = [...SEEDS, ...(window.FarmJournalSamples || [])].filter(r => r.houseId === house && r.season === '작기 미확인');
    try {
      const pre = window.FarmTrial.ns + 'flow-records-' + house + '-unconfirmed/';
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!k?.startsWith(pre)) continue;
        try { const r = JSON.parse(localStorage.getItem(k)); if (r?.houseId === house && r.season === '작기 미확인' && typeof r.id === 'string' && typeof r.date === 'string' && typeof r.time === 'string') { rows = rows.filter(x => x.id !== r.id); rows.push(r); } } catch {}
      }
    } catch {}
    return rows;
  }
  const photosOf = r => r.photo === 'local' && /^data:image\/(jpeg|png|webp);base64,/i.test(r.data || '') ? [{src: r.data, name: r.photoTitle || '첨부한 사진'}]
    : PICS[r.photo] ? [{src: '../' + PICS[r.photo].path, name: PICS[r.photo].name}]
    : (r.photos || []).map(k => window.FarmDiaryPhotos?.[k]).filter(Boolean).map(p => ({src: '../' + p.path, name: p.name}));

  /* ---------- 결과 화면에서 읽기(값을 다시 계산하지 않고 보이는 글자를 옮긴다) ---------- */
  function gather() {
    const s = window.InsuranceEstimate.state(), p = s.inputs, crop = s.tab === 'crop', today = kst(new Date());
    const houseTxt = ($('season-house')?.textContent || '').trim(), house = (houseTxt.match(/(\d)\s*동/) || [])[1] || '';
    const plant = ($('plant-label')?.textContent || '').trim();
    const facts = [...($('facts')?.children || [])].map(d => [d.querySelector('dt')?.textContent.trim(), d.querySelector('dd')?.textContent.replace(/\s+/g, ' ').trim()]).filter(x => x[0]);
    const fact = k => facts.find(f => f[0] === k)?.[1] || '';
    const costs = !crop && !$('cost-lines')?.hidden ? [...$('cost-lines').querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent.replace(/\s+/g, ' ').trim())) : [];
    const scope = ($('example-scope')?.textContent || '').trim();
    const acc = p.accidentDate || '';
    const from = acc ? addDays(acc, -7) : addDays(today, -14), to0 = acc ? addDays(acc, 7) : today, to = to0 > today ? today : to0;
    const rows = records(house).filter(r => r.date >= from && r.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    // 사진(최대 6장): 피해·병해충 기록 사진 먼저, 그다음 사고일에 가까운 기록 순. 같은 기록은 2장까지
    const near = r => Math.abs(Date.parse(r.date) - Date.parse(acc || today));
    const photos = []; for (const r of [...rows].sort((a, b) => (typeOf(a) === 'work') - (typeOf(b) === 'work') || near(a) - near(b))) for (const ph of photosOf(r).slice(0, 2)) if (photos.length < 6) photos.push({...ph, date: r.date});
    photos.sort((a, b) => a.date.localeCompare(b.date));
    const dmg = rows.filter(r => typeOf(r) !== 'work'), last = dmg[dmg.length - 1];
    const miss = [];
    if (!/^\d{4}\.\d{2}\.\d{2}$/.test(plant)) miss.push('정식일(작기 일정) — 보험 첫 화면 \'작기 날짜 입력\'');
    if (!dmg.length) miss.push('기간 안 피해 기록 — 피해 기록 화면에서 남기기');
    else {
      const at = md(last.date) + ' 피해 기록';
      if (!last.cause) miss.push('피해 원인 — ' + at);
      if (!last.discoveredAt && !last.accidentAt) miss.push('피해 발견 시각 — ' + at);
      if (!photosOf(last).length) miss.push('피해 사진 — ' + at);
      if (!last.receiptAt) miss.push('농축협 접수 일시 — ' + at);
      if (!last.office) miss.push('접수처 — ' + at);
    }
    if (!rows.length) miss.push('기간 안 영농 일지');
    const cause = scope.includes(' · ') ? scope.split(' · ').slice(1).join(' · ').replace(/^\d+월\s*\d+일\s*/, '') || '미입력' : '미입력';
    return {
      today, house, houseTxt: houseTxt || '동 미확인', plant: plant || '미확인', crop, tabName: crop ? '작물 보험금' : '시설물 보험금', scope,
      amount: ($('amount')?.textContent || '').trim(), title: ($('estimate-title')?.textContent || '').replace(/\s+/g, ' ').trim(), facts, costs,
      acc, cause: /사고일 미입력/.test(cause) ? '미입력' : cause,
      found: crop ? (p.includeAlert ? '모름 · 같은 재해의 특보일도 후보로 계산(결과 화면 조건)' : '시각 미입력 · 입력한 사고일 하나로 계산') : '미입력',
      area: crop ? fact('피해 면적 비율') || '미입력' : fact('피해와 수리') || '미입력', areaLabel: crop ? '피해 면적·비율' : '피해와 수리',
      from, to, rows, photos, dmg, miss,
      name: today.slice(2).replace(/-/g, '') + '_손해평가참고자료_하우스' + (house || '미확인') + '동_v01'
    };
  }

  /* ---------- 리포트 본문(앱 안 보기 · 인쇄 · 내려받은 HTML이 같은 글자를 쓴다) ---------- */
  const dl = list => '<dl class="rp-dl">' + list.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('') + '</dl>';
  function article(D, src = x => x) {
    const recRows = D.rows.map(r => `<tr><td>${esc(md(r.date))} <small>${esc(r.time || '')}</small></td><td>${esc(TYPE[typeOf(r)])}${r.sample ? '<small>시연 기록</small>' : ''}</td><td>${esc(short(r.memo, 34) || '메모 없음')}</td><td>${photosOf(r).length ? photosOf(r).length + '장' : '없음'}</td></tr>`).join('');
    const rcpt = D.dmg.length ? D.dmg.map(r => `<tr><td>${esc(md(r.date))} ${esc(TYPE[typeOf(r)])}${r.sample ? '<small>시연 기록</small>' : ''}</td><td>${esc(r.receiptAt ? r.receiptAt.replace('T', ' ') : '미입력')}</td><td>${esc(r.office || '미입력')}</td></tr>`).join('')
      : '<tr><td>기간 안 피해 기록 없음</td><td>미입력</td><td>미입력</td></tr>';
    return `<article class="rp" lang="ko">
  <header class="rp-cover">
    <p class="rp-tags"><span>시연용 예시 데이터</span><span>공식 서식 아님</span><span>제출 완료 아님</span></p>
    <h1 id="rp-title" tabindex="-1">손해평가 참고 자료 <small>(농가 작성)</small></h1>
    ${dl([['농가', FARM], ['대상 동', D.houseTxt + ' · 정식일 ' + D.plant], ['보험금 계산 예시', D.scope + ' (결과 화면 조건 · 시연 예시)'], ['일지 기간', ymd(D.from) + ' ~ ' + ymd(D.to)], ['작성일', ymd(D.today)]])}
    <p class="rp-warn">농가가 손해평가·접수 상담 때 참고로 보여 주려고 정리한 자료예요. <b>산식 계산 결과이며 손해평가 결과가 아니고, 보험금 지급을 보장하지 않아요.</b> 앱은 이 자료를 농축협이나 보험사에 자동 제출하지 않아요.</p>
  </header>
  <section><h2>1. 사고 개요</h2>${dl([['사고일', ymd(D.acc)], ['원인', D.cause], ['발견 시각', D.found], [D.areaLabel, D.area]])}<p class="rp-src">출처: 보험 결과 화면의 계산 조건(${esc(D.tabName)})</p></section>
  <section><h2>2. 보험금 예상 범위</h2>
    <p class="rp-amount"><span>${esc(D.title)}</span><strong>${esc(D.amount || '계산 보류')}</strong></p>
    <h3>계산에 쓴 조건</h3>${dl(D.facts)}
    ${D.costs.length ? `<h3>견적에서 빠지는 자기부담금</h3><table class="rp-table"><thead><tr><th>견적</th><th>자기부담금</th><th>계산 금액</th></tr></thead><tbody>${D.costs.map(c => '<tr>' + c.map(x => `<td>${esc(x)}</td>`).join('') + '</tr>').join('')}</tbody></table>` : ''}
    <p class="rp-warn rp-warn-sm">산식 계산 결과이며 손해평가 결과가 아니에요. 보험금 지급을 보장하지 않으며, 실제 지급 여부와 금액은 손해평가 뒤 보험사가 정해요.</p></section>
  <section class="rp-page2"><h2>3. 영농 기록 요약</h2><p class="rp-src">${esc(D.houseTxt)} · ${esc(md(D.from))} ~ ${esc(md(D.to))} · <b class="rp-count">${D.rows.length}건</b></p>
    ${D.rows.length ? `<table class="rp-table rp-rec"><thead><tr><th>날짜</th><th>종류</th><th>메모 요약</th><th>사진</th></tr></thead><tbody>${recRows}</tbody></table>` : '<p class="rp-empty">이 기간에 남긴 일지가 없어요.</p>'}
    ${D.photos.length ? `<h3>사진 (최대 6장)</h3><div class="rp-photos">${D.photos.map(ph => `<figure><img src="${esc(src(ph.src))}" alt="${esc(ph.name)}"><figcaption>${esc(md(ph.date))} · ${esc(ph.name)}</figcaption></figure>`).join('')}</div>` : ''}</section>
  <section><h2>4. 농축협 접수 기록</h2><table class="rp-table"><thead><tr><th>기록</th><th>접수 일시</th><th>접수처</th></tr></thead><tbody>${rcpt}</tbody></table><p class="rp-src">농가가 직접 적은 값이에요. 비어 있으면 '미입력'으로 적었어요.</p></section>
  <section><h2>5. 기록 준비도 · 빠진 항목</h2>${D.miss.length ? `<ul class="rp-miss">${D.miss.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>빠진 항목이 없어요.</p>'}<p class="rp-src">빈 칸을 그대로 적었어요. 준비도 점수는 넣지 않았어요.</p></section>
  <section class="rp-sign"><h2>6. 확인란</h2><p>위 내용은 농가가 직접 기록한 자료와 앱의 참고 계산을 옮긴 것임을 확인합니다.</p>
    <div class="rp-boxes"><div><span>확인한 날짜</span><i></i></div><div><span>농가 이름</span><i></i></div><div><span>서명</span><i></i></div></div>
    <p class="rp-nosend"><b>앱은 이 자료를 자동 제출하지 않습니다.</b> 필요하면 농가가 직접 보여 주거나 전달하세요.</p></section>
  <footer class="rp-foot">농사처방 체험판 · 시연용 예시 데이터로 만든 참고 자료 · ${esc(D.name)}</footer>
</article>`;
  }

  /* ---------- 앱 안 전체 화면 보기 ---------- */
  let opener = null, data = null;
  function open() {
    data = gather();
    let o = $('ins-report');
    if (!o) {
      o = document.createElement('div'); o.id = 'ins-report'; o.className = 'rp-overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'rp-title');
      document.body.append(o);
      o.addEventListener('click', e => { const b = e.target.closest('[data-rp]'); if (!b) return; ({close, print: printPdf, html: saveHtml})[b.dataset.rp]?.(b); });
      o.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    }
    o.innerHTML = `<div class="rp-bar"><button type="button" class="rp-back" data-rp="close"><span aria-hidden="true">‹</span> 결과로</button><div class="rp-acts"><button type="button" class="rp-btn" data-rp="print">PDF로 저장</button><button type="button" class="rp-btn" data-rp="html">HTML 내려받기</button></div></div>
      <p class="rp-help">PDF로 저장: 인쇄 창에서 대상을 'PDF로 저장'으로 고르세요. 파일은 이 기기에만 저장되고, 앱은 어디에도 보내지 않아요.</p>
      <p class="rp-status" role="status" aria-live="polite"></p>
      <div class="rp-paper">${article(data)}</div>`;
    opener = document.activeElement;
    document.documentElement.classList.add('rp-open');
    o.hidden = false; o.scrollTop = 0;
    $('rp-title')?.focus({preventScroll: true});
  }
  function close() {
    const o = $('ins-report'); if (!o || o.hidden) return;
    o.hidden = true; document.documentElement.classList.remove('rp-open');
    (opener && opener.isConnected ? opener : $('rv-report-open'))?.focus({preventScroll: true});
  }
  const say = t => { const s = document.querySelector('#ins-report .rp-status'); if (s) s.textContent = t; };
  function printPdf() {
    const title = document.title; document.title = data.name;   // 'PDF로 저장' 파일 이름 기본값
    const back = () => { document.title = title; window.removeEventListener('afterprint', back); };
    window.addEventListener('afterprint', back);
    try { window.print(); } catch { say('인쇄 창을 열지 못했어요. 브라우저 메뉴의 인쇄를 써 주세요.'); }
    setTimeout(back, 1500);
  }
  // 사진을 파일 안에 넣는다(같은 주소의 그림을 그려서 data URL로). 외부 요청 없음
  async function inline(src) {
    if (/^data:/.test(src)) return src;
    const img = new Image(); img.src = src; await img.decode();
    const k = Math.min(1, 720 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .82);
  }
  async function saveHtml(btn) {
    if (btn.disabled) return; btn.disabled = true; say('HTML 파일을 만드는 중이에요…');
    try {
      const map = new Map();
      for (const ph of data.photos) { try { map.set(ph.src, await inline(ph.src)); } catch { map.set(ph.src, ''); } }
      const doc = `<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>${esc(data.name)}</title><style>${PAPER_CSS}\n${DOC_CSS}</style></head>\n<body><main class="rp-paper">${article(data, s => map.get(s) || '')}</main></body></html>\n`;
      const url = URL.createObjectURL(new Blob([doc], {type: 'text/html;charset=utf-8'})), a = document.createElement('a');
      a.href = url; a.download = data.name + '.html'; a.hidden = true; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      say(data.name + '.html 파일을 만들었어요. 이 기기에만 저장돼요.');
    } catch { say('파일을 만들지 못했어요. 다시 눌러 주세요.'); }
    btn.disabled = false;
  }

  /* ---------- 결과 화면 아래 진입 버튼(결과가 있을 때만) ---------- */
  function sync() {
    const res = $('result'); if (!res || !window.InsuranceEstimate) return;
    let box = $('rv-report');
    if (!box) {
      box = document.createElement('section'); box.id = 'rv-report'; box.className = 'rv-report'; box.setAttribute('aria-labelledby', 'rv-report-title');
      box.innerHTML = '<h2 id="rv-report-title">손해평가 참고 자료 <small>(농가 작성)</small></h2><p>이 결과 화면 값과 선택한 동의 일지를 A4 자료로 모아 봐요. 공식 서식이 아니고, 앱이 자동 제출하지 않아요.</p><button type="button" class="rv-report-open" id="rv-report-open">참고 자료 보기</button>';
      res.append(box);
      $('rv-report-open').addEventListener('click', open);
    }
    const ready = window.InsuranceEstimate.state().result.status === 'ready';
    box.hidden = !(ready && document.documentElement.classList.contains('ins-result-view') && !res.hidden);
    if (box.hidden) close();
  }

  // 종이 모양(앱 안 보기·인쇄·내려받은 HTML 공용). Noto Sans KR은 기기에 있으면 쓰고, 없으면 기본 글꼴(외부 글꼴을 불러오지 않음)
  const PAPER_CSS = `.rp-paper{box-sizing:border-box;max-width:794px;margin:0 auto;padding:28px 28px 24px;background:#fff;color:#1d221f;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;font-size:14px;line-height:1.55;word-break:keep-all;overflow-wrap:anywhere}
.rp-paper *{box-sizing:border-box}.rp h1{margin:6px 0 10px;font-size:22px;line-height:1.3;letter-spacing:-.02em;color:#1d221f}.rp h1 small{font-size:15px;font-weight:600;color:#4a544e}.rp h1:focus{outline:none}
.rp h2{margin:0 0 8px;padding-bottom:6px;border-bottom:2px solid #3f5747;font-size:16px;color:#2f4a3a}.rp h3{margin:12px 0 6px;font-size:14px;color:#2f3a33}
.rp section{margin-top:18px}.rp-tags{display:flex;flex-wrap:wrap;gap:6px;margin:0}.rp-tags span{padding:2px 8px;border:1px solid #b25400;border-radius:6px;color:#8a3f00;font-size:12px;font-weight:700}
.rp-dl{margin:0;display:grid;grid-template-columns:minmax(88px,30%) 1fr;border-top:1px solid #dfe5e1}.rp-dl div{display:contents}.rp-dl dt,.rp-dl dd{margin:0;padding:6px 8px;border-bottom:1px solid #dfe5e1}.rp-dl dt{background:#f3f6f4;color:#4a544e;font-weight:700;font-size:13px}
.rp-warn{margin:12px 0 0;padding:10px 12px;border:1px solid #f0dca8;border-radius:8px;background:#fff8e6;color:#3a2d00;font-size:13px}.rp-warn-sm{font-size:12.5px}
.rp-src{margin:6px 0 0;color:#5d6861;font-size:12.5px}.rp-amount{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;margin:0;padding:10px 12px;border-radius:8px;background:#eef3ef}.rp-amount span{color:#2f3a33;font-weight:700}.rp-amount strong{font-size:20px;color:#2f4a3a}
.rp-table{width:100%;border-collapse:collapse;font-size:12.5px}.rp-table th,.rp-table td{padding:5px 6px;border:1px solid #dfe5e1;text-align:left;vertical-align:top}.rp-table th{background:#f3f6f4;color:#4a544e}.rp-table small{display:block;color:#687069;font-size:11px}.rp-table tr{break-inside:avoid}
.rp-rec td:first-child{white-space:nowrap}.rp-rec td:last-child{white-space:nowrap}
.rp-photos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.rp-photos figure{margin:0;break-inside:avoid}.rp-photos img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px;background:#eef1ef}.rp-photos figcaption{margin-top:3px;color:#5d6861;font-size:11px}
.rp-miss{margin:0;padding-left:20px}.rp-miss li{margin:2px 0}.rp-empty{color:#5d6861}
.rp-boxes{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:8px}.rp-boxes div{display:grid;gap:4px}.rp-boxes span{color:#4a544e;font-size:12.5px;font-weight:700}.rp-boxes i{display:block;height:44px;border:1px solid #9fb2a5;border-radius:6px}
.rp-nosend{margin:12px 0 0;padding:8px 12px;border-left:4px solid #3f5747;background:#f3f6f4}.rp-foot{margin-top:18px;padding-top:8px;border-top:1px solid #dfe5e1;color:#687069;font-size:11px}
.rp h2,.rp h3{break-after:avoid}.rp-boxes,.rp-photos,.rp-amount,.rp-nosend{break-inside:avoid}
.rp-rec td:first-child small,.rp-table td:nth-child(2) small,.rp-table td:first-child small{display:inline;margin-left:3px}
@media print{.rp-table thead{display:table-row-group}.rp-paper{padding:0 1mm;font-size:12px;line-height:1.45}.rp h1{font-size:20px;margin:4px 0 8px}.rp section{margin-top:12px}.rp h2{font-size:14px;margin-bottom:6px;padding-bottom:4px}.rp-dl dt,.rp-dl dd{padding:4px 8px}.rp-dl dt{font-size:11.5px}.rp-table{font-size:11px}.rp-table th,.rp-table td{padding:3px 5px}.rp-photos{grid-template-columns:repeat(6,1fr);gap:5px}.rp-photos figcaption{font-size:9.5px}.rp-boxes i{height:36px}.rp-warn{padding:8px 10px;font-size:12px}.rp-foot{margin-top:10px}}
@media (max-width:520px){.rp-paper{padding:18px 14px}.rp-photos{grid-template-columns:repeat(2,1fr)}.rp-boxes{grid-template-columns:1fr}.rp-dl{grid-template-columns:minmax(76px,34%) 1fr}}`;
  // 내려받은 HTML 단독 문서용(인쇄 A4 포함)
  const DOC_CSS = `body{margin:0;background:#eef1ef}@media print{@page{size:A4;margin:12mm}body{background:#fff}.rp-paper{max-width:none}}`;
  const style = document.createElement('style'); style.id = 'rp-style'; style.textContent = PAPER_CSS; document.head.append(style);

  window.InsReport = Object.freeze({sync, open, close, gather});
  sync();
  window.addEventListener('popstate', () => setTimeout(sync, 0));
})();
