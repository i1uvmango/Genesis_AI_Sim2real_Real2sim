(() => {
  const S = window.STATUS, G = window.GENERATED || { docs: [], built: '' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svg = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const parse = iso => new Date(iso + 'T00:00:00');
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const md = iso => { const d = parse(iso); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = d => addDays(d, -((d.getDay() + 6) % 7));

  /* ---------- docs index ---------- */
  const byDate = {};
  G.docs.forEach(d => (byDate[d.date] = byDate[d.date] || []).push(d));
  const dates = Object.keys(byDate).sort().reverse();
  const latest = dates[0] || iso(new Date());
  const byPath = Object.fromEntries(G.docs.map(d => [d.path, d]));
  // link to one report (a doc, or {date, k}): its own view when its date has several reports, else the date page
  const docHref = doc => {
    const l = byDate[doc.date] || [], j = doc.k != null ? +doc.k : l.indexOf(doc);
    return l.length > 1 && l[j] ? `#/d/${doc.date}/${j}` : `#/d/${doc.date}`;
  };
  const LOCAL = location.protocol === 'file:';
  const RAW = `https://raw.githubusercontent.com/${G.repo}/${G.branch}/`;
  const BLOB = `https://github.com/${G.repo}/blob/${G.branch}/`;

  /* ---------- theme ---------- */
  const root = document.documentElement;
  try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch (e) {}
  $('#theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
  });

  /* ---------- sidebar ---------- */
  $('#brand-title').textContent = S.meta.title;
  const side = $('#side');
  $('#side-toggle').addEventListener('click', () => side.classList.toggle('open'));
  // every report of the date, not only the first one; each title opens that report
  $('#recent').innerHTML = dates.slice(0, 12).map(d =>
    `<div class="rg"><a class="rd" href="#/d/${d}" data-d="${d}">${md(d)}</a>` +
    byDate[d].map(x => `<a class="rdoc" href="${docHref(x)}">${esc(x.title.split(':')[0])}</a>`).join('') +
    '</div>').join('');

  /* ---------- pull to refresh (touch only): at the very top, drag down and let go past the mark to reload ---------- */
  {
    const ptr = document.createElement('div');
    ptr.className = 'ptr'; ptr.setAttribute('aria-hidden', 'true');
    ptr.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
    document.body.appendChild(ptr);
    const icon = ptr.firstChild, MARK = 64;   // spinner travel (px) needed to reload = finger drag of about 130 px
    let y0 = null, x0 = 0, pulling = false, pull = 0, busy = false;
    const set = d => {
      pull = d;
      ptr.style.transform = `translate(-50%, ${Math.min(d, MARK * 1.5) - 48}px)`;
      ptr.style.opacity = Math.min(1, d / 32);
      icon.style.transform = `rotate(${d * 4}deg)`;
      ptr.classList.toggle('ready', d >= MARK);
    };
    addEventListener('touchstart', e => {
      y0 = null;
      if (busy || e.touches.length !== 1 || scrollY > 0 || side.classList.contains('open')) return;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; pulling = false;
    }, { passive: true });
    addEventListener('touchmove', e => {
      if (y0 == null) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!pulling) {
        if (Math.hypot(dx, dy) < 10) return;
        if (dy <= 0 || Math.abs(dx) > dy || scrollY > 0) { y0 = null; return; }   // scrolling up or swiping sideways (week strip, tabs)
        pulling = true; ptr.classList.add('drag');
      }
      set(Math.max(0, dy * 0.5));   // the spinner follows at half the finger speed
    }, { passive: true });
    const end = () => {
      if (y0 == null || !pulling) { y0 = null; return; }
      y0 = null; pulling = false; ptr.classList.remove('drag');
      if (pull >= MARK) { busy = true; icon.style.transform = ''; ptr.classList.add('spin'); location.reload(); }
      else set(0);
    };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
  }

  /* ---------- tooltip ---------- */
  const tip = $('#tip');
  const showTip = (html, ev) => {
    tip.innerHTML = html; tip.classList.add('show');
    const r = tip.getBoundingClientRect();
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const hideTip = () => tip.classList.remove('show');
  const hover = (el, html) => {
    el.addEventListener('pointerenter', e => showTip(html, e));
    el.addEventListener('pointermove', e => showTip(html, e));
    el.addEventListener('pointerleave', hideTip);
  };

  /* ---------- plain-word hints: the first use of each status.js term in a block gets a dotted underline and an easy tooltip ---------- */
  const TERM_SKIP = 'a,code,pre,h1,h2,h3,h4,button,svg,abbr,sup,.tag,.cap,.switch,.hero-tags,.vid-tag,.gloss,.doc-links,.recap-date,.kicker,.katex';
  const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const termRe = t => new RegExp(/^[A-Za-z0-9]/.test(t) ? `(?<![A-Za-z0-9])${reEsc(t)}(?![A-Za-z0-9])` : reEsc(t));
  const TERMS = (S.terms || []).map(x => ({ ...x, res: [x.k, ...(x.alt || [])].map(termRe) }))
    .sort((a, b) => b.k.length - a.k.length);                    // ArtiFixer3D+ before ArtiFixer
  const termify = (root, skip = '') => {
    if (!root) return;
    const sel = TERM_SKIP + skip;
    TERMS.forEach(({ k, easy, res }) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT,
        { acceptNode: n => n.parentElement && n.parentElement.closest(sel) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      for (let n; (n = w.nextNode());) {
        const m = res.map(r => r.exec(n.data)).filter(Boolean).sort((a, b) => a.index - b.index)[0];
        if (!m) continue;
        const hit = n.splitText(m.index); hit.splitText(m[0].length);
        const ab = document.createElement('abbr'); ab.className = 'term'; ab.tabIndex = 0; ab.textContent = hit.data; hit.replaceWith(ab);
        const html = `<b>${esc(k)}</b> ${esc(easy)}`;
        hover(ab, html); ab.addEventListener('click', e => showTip(html, e));      // tap on touch screens
        break;
      }
    });
  };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.term, sup.fn')) hideTip(); });

  /* ---------- TOC + scrollspy (rebuilt per page) ---------- */
  let heads = [];
  const buildToc = (label, items) => {
    $('#toc-label').textContent = label;
    heads = items.map(i => i.el);
    $('#toc').innerHTML = items.map((i, k) => `<a href="#" class="lv${i.lv}" data-k="${k}">${esc(i.text)}</a>`).join('');
    $$('#toc a').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const el = heads[+a.dataset.k];
      scrollTo({ top: el.getBoundingClientRect().top + scrollY - 24, behavior: 'smooth' });
      side.classList.remove('open');
    }));
    spy();
  };
  let ticking = false;
  const spy = () => {
    let k = 0;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top < 140) k = i; });
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) k = heads.length - 1;
    $$('#toc a').forEach((a, i) => {
      const on = i === k;
      if (on && !a.classList.contains('on')) {
        const r = a.getBoundingClientRect(), sr = side.getBoundingClientRect();
        if (r.top < sr.top + 60 || r.bottom > sr.bottom - 40) a.scrollIntoView({ block: 'center' });
      }
      a.classList.toggle('on', on);
    });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { spy(); ticking = false; }); } }, { passive: true });

  /* ---------- week strip ---------- */
  const week = (host, selected) => {
    let start = monday(parse(selected || latest));
    const draw = () => {
      const end = addDays(start, 6);
      const days = [...Array(7)].map((_, i) => addDays(start, i));
      const hasPrev = dates.some(d => d < iso(start)), hasNext = dates.some(d => d > iso(end));
      host.innerHTML = `
        <div class="week-head">
          <button class="wk-nav" data-step="-7" ${hasPrev ? '' : 'disabled'} aria-label="이전 주">‹</button>
          <div class="wk-label">${start.getFullYear()}년 ${md(iso(start))}부터 ${md(iso(end))}</div>
          <button class="wk-nav" data-step="7" ${hasNext ? '' : 'disabled'} aria-label="다음 주">›</button>
          <button class="wk-latest" ${iso(start) === iso(monday(parse(latest))) ? 'disabled' : ''}>최신 주</button>
        </div>
        <div class="week-days">${days.map(d => {
          const k = iso(d), list = byDate[k] || [];
          const cls = ['day', list.length ? 'has' : 'empty', k === selected ? 'sel' : ''].join(' ');
          const inner = `<div class="dw">${WD[d.getDay()]}</div><div class="dn">${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}</div>
            ${list.length ? `<div class="dc">문서 ${list.length}개</div><div class="dt">${list.map(x => `<span>${esc(x.title)}</span>`).join('')}</div>` : '<div class="dc">기록 없음</div>'}`;
          return list.length ? `<a class="${cls}" href="#/d/${k}">${inner}</a>` : `<div class="${cls}">${inner}</div>`;
        }).join('')}</div>`;
      $$('.wk-nav', host).forEach(b => b.addEventListener('click', () => { start = addDays(start, +b.dataset.step); draw(); }));
      $('.wk-latest', host).addEventListener('click', () => { start = monday(parse(latest)); draw(); });
      // narrow screens scroll the week sideways: bring the selected day into view
      const wd = $('.week-days', host), sd = $('.day.sel', wd);
      if (sd) { const over = sd.getBoundingClientRect().right - wd.getBoundingClientRect().right; if (over > 0) wd.scrollLeft += over + 8; }
    };
    draw();
  };

  /* ---------- markdown ---------- */
  const assetUrl = p => (LOCAL ? '../' : RAW) + p;
  const isMedia = p => /\.(png|jpe?g|gif|webp|svg|mp4|webm|mov)$/i.test(p.split('#')[0]);
  const fixRepo = box => $$('[src^="@repo/"], [href^="@repo/"]', box).forEach(el => {
    const attr = el.hasAttribute('src') ? 'src' : 'href';
    const p = el.getAttribute(attr).slice(6), path = decodeURIComponent(p.split('#')[0]);
    if (attr === 'href' && /\.md$/i.test(path) && byPath[path]) { el.setAttribute('href', docHref(byPath[path])); return; }
    el.setAttribute(attr, isMedia(p) || LOCAL ? assetUrl(p) : BLOB + p);
    if (attr === 'href') el.target = '_blank';
  });
  const tilde = t => t.replace(/(^|[^~\\])~(?!~)/g, '$1\\~');
  const inline = t => (window.marked ? marked.parseInline(tilde(t), { gfm: true }) : esc(t));
  /* recap of one report: its own summary block (결과 / 미해결 / 판단 필요) and the next steps the author wrote */
  const recapHtml = (doc, compact) => {
    const r = doc.recap || {}, col = (cls, title, items) => items && items.length
      ? `<div class="now-col ${cls}"><h4>${title}</h4><ul>${items.map(i => `<li>${inline(i)}</li>`).join('')}</ul></div>` : '';
    const cols = (compact ? '' : col('doing', '결과', r.result)) + col('open', '미해결', r.open) + col('decide', '판단 필요', r.decide) + col('next', 'Next step', r.next);
    const raw = !cols && r.raw && window.marked ? `<div class="md-body recap-raw">${marked.parse(tilde(r.raw), { gfm: true })}</div>` : '';
    return `<div class="recap-head"><span class="recap-date">${md(doc.date)}</span><a class="recap-title" href="${docHref(doc)}">${esc(doc.title)}</a></div>
      ${doc.summary ? `<p class="recap-sum">${inline(doc.summary)}</p>` : ''}
      ${r.easy && r.easy.length ? `<p class="recap-easy"><b>쉽게 말하면</b> ${inline(r.easy.join(' '))}</p>` : ''}
      ${cols ? `<div class="now recap-cols">${cols}</div>` : raw || '<p class="small">이 보고서에는 요약 블록이 없음.</p>'}
      <a class="recap-more" href="${docHref(doc)}">전체 문서 보기</a>`;
  };
  const renderMd = (text, prefix) => {
    const box = document.createElement('div');
    box.className = 'md-body';
    // reports use '~' for ranges (21.78~23.33); GFM would turn a pair of them into strikethrough
    const safe = text.split(/(```[\s\S]*?```)/).map((part, i) => i % 2 ? part
      : part.split(/(`[^`\n]*`)/).map((q, j) => j % 2 ? q : q.replace(/(^|[^~\\])~(?!~)/g, '$1\\~')).join('')).join('');
    box.innerHTML = window.marked ? marked.parse(safe, { gfm: true }) : `<pre>${esc(text)}</pre>`;
    fixRepo(box);
    $$('img', box).forEach(img => {
      if (/\.(mp4|webm|mov)(\?|$)/i.test(img.getAttribute('src') || '')) {
        const v = document.createElement('video');
        Object.assign(v, { src: img.getAttribute('src'), controls: true, muted: true, playsInline: true, preload: 'metadata' });
        img.replaceWith(v);
      } else img.loading = 'lazy';
    });
    $$('p', box).forEach(p => {
      const a = p.children.length === 1 && p.firstElementChild.tagName === 'A' ? p.firstElementChild : null;
      if (a && /github\.com\/user-attachments\/assets\//.test(a.href) && p.textContent.trim() === a.textContent.trim()) {
        const v = document.createElement('video');
        Object.assign(v, { src: a.href, controls: true, muted: true, playsInline: true, preload: 'metadata' });
        p.replaceWith(v);
      }
    });
    $$('a[href^="http"]', box).forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    $$('table', box).forEach(t => { t.classList.add('d-table'); const w = document.createElement('div'); w.className = 'tbl'; t.replaceWith(w); w.appendChild(t); });
    $$('h2, h3', box).forEach((h, i) => { h.id = `${prefix}-h${i}`; });
    const mer = $$('code.language-mermaid', box);
    if (mer.length) {
      mer.forEach(c => { const d = document.createElement('div'); d.className = 'mermaid'; d.textContent = c.textContent; c.parentElement.replaceWith(d); });
      loadMermaid().then(m => m.run({ nodes: $$('.mermaid', box) })).catch(() => {});
    }
    return box;
  };
  let mermaidP;
  const loadMermaid = () => mermaidP || (mermaidP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js';
    s.onload = () => {
      const dark = getComputedStyle(root).colorScheme === 'dark';
      mermaid.initialize({ startOnLoad: false, theme: 'base', themeVariables: dark
        ? { primaryColor: '#1d2130', primaryTextColor: '#e9eaee', primaryBorderColor: '#9fb0e8', lineColor: '#7d8391', fontFamily: 'Pretendard Variable, sans-serif' }
        : { primaryColor: '#eceff6', primaryTextColor: '#16181d', primaryBorderColor: '#14286e', lineColor: '#8a909c', fontFamily: 'Pretendard Variable, sans-serif' } });
      res(mermaid);
    };
    s.onerror = rej;
    document.head.appendChild(s);
  }));

  /* ---------- date page ---------- */
  // A date with one report shows it. A date with several shows a card per report (#/d/date); picking one shows
  // that report alone (#/d/date/k) under a bar that stays at the top: back to the cards, and the other reports.
  const kindName = doc => doc.kind === 'tech' ? '기술 문서' : '보고서';
  const renderDate = (d, k) => {
    const app = $('#app'), list = byDate[d] || [], day = parse(d);
    const i = dates.indexOf(d), older = dates[i + 1], newer = dates[i - 1];
    const pick = list.length > 1 && k == null, one = list.length > 1 && list[k] ? +k : null;
    app.innerHTML = `
      <section class="grid week-sec"><div class="l-page week" data-week></div></section>
      ${one != null ? `<div class="grid doc-bar"><div class="l-page doc-bar-row">
        <a class="back" href="#/d/${d}">← <span class="bk-long">${md(d)} </span>문서 목록</a>
        <nav class="doc-tabs" aria-label="이날의 다른 문서">${list.map((x, j) =>
          `<a href="#/d/${d}/${j}" class="${j === one ? 'on' : ''}" title="${esc(x.title)}">${esc(x.title.split(':')[0])}</a>`).join('')}</nav>
      </div></div>` : `<header class="grid date-head"><div class="l-body">
        <p class="kicker">기록</p>
        <h1>${day.getFullYear()}년 ${md(d)} ${WD[day.getDay()]}요일</h1>
        <p class="subtitle">${list.length ? `문서 ${list.length}개${pick ? ' — 볼 문서를 고르세요' : ''}` : '이날의 기록이 없음'}</p>
      </div></header>`}
      <main class="grid docs${one != null ? ' solo' : ''}" id="docs"></main>
      <nav class="grid pager"><div class="l-body pager-row">
        ${older ? `<a href="#/d/${older}" class="pg old"><span>이전 기록</span>${md(older)}</a>` : '<span></span>'}
        ${newer ? `<a href="#/d/${newer}" class="pg new"><span>다음 기록</span>${md(newer)}</a>` : '<span></span>'}
      </div></nav>`;
    week($('[data-week]', app), d);
    if (older && one == null) {
      const box = document.createElement('details'); box.className = 'l-body prev-recap';
      box.innerHTML = `<summary><b>지난 기록 Recap</b> ${md(older)}, 문서 ${byDate[older].length}개</summary>` + byDate[older].map(x => `<div class="recap-card">${recapHtml(x, true)}</div>`).join('');
      fixRepo(box); $('#docs').appendChild(box);
    }
    const toc = [];
    if (pick) {
      const cards = document.createElement('div'); cards.className = 'l-page pick';
      cards.innerHTML = list.map((x, j) => `<a class="pick-card" href="#/d/${d}/${j}">
        <span class="doc-kind">${kindName(x)}</span><h3>${esc(x.title)}</h3>
        ${x.summary ? `<p>${inline(x.summary)}</p>` : ''}
        <span class="pick-file">${esc(x.path.split('/').pop())}</span><span class="pick-go">문서 보기 →</span></a>`).join('');
      $('#docs').appendChild(cards);
      $$('.pick-card', cards).forEach((c, j) => toc.push({ el: c, text: list[j].title.split(':')[0], lv: 1 }));
    }
    (pick ? [] : one != null ? [[list[one], one]] : list.map((x, j) => [x, j])).forEach(([doc, j]) => {
      const art = document.createElement('article');
      art.className = 'l-body doc';
      art.innerHTML = `
        <div class="doc-kind">${kindName(doc)}</div>
        <h1 class="doc-title" id="doc${j}">${esc(doc.title)}</h1>
        <div class="doc-links"><a href="${esc(doc.url)}" target="_blank" rel="noopener">GitHub에서 원문 보기</a><span>${esc(doc.path.split('/').pop())}</span></div>`;
      const body = renderMd(doc.md, `doc${j}`);
      art.appendChild(body); termify(body);
      $('#docs').appendChild(art);
      toc.push({ el: $('.doc-title', art), text: doc.title.split(':')[0], lv: 1 });
      $$('h2', body).forEach(h => toc.push({ el: h, text: h.textContent, lv: 2 }));
    });
    buildToc(md(d), toc);
  };

  /* ---------- home page ---------- */
  const renderHome = () => {
    const app = $('#app');
    app.innerHTML = '';
    app.appendChild($('#tpl-home').content.cloneNode(true));
    const M = S.meta;
    $('#title').textContent = M.title;
    $('#subtitle').textContent = M.subtitle;
    week($('[data-week]', app), null);

    /* recap: the latest five reports' own summaries, one at a time (index 0 = newest) */
    const rdocs = G.docs.slice(0, 5), nav = $('#recap-tabs'), card = $('#recap-card'); let ri = 0;
    const showRecap = () => {
      const x = rdocs[ri];
      nav.innerHTML = `<button class="rc-nav" data-step="1" ${ri >= rdocs.length - 1 ? 'disabled' : ''} aria-label="더 이전 미팅">‹</button>
        <div class="rc-now"><b>${md(x.date)}</b><span>${esc(x.title.split(':')[0])}</span><i>${ri === 0 ? '가장 최근' : `${ri}번 전`} · ${ri + 1} / ${rdocs.length}</i></div>
        <button class="rc-nav" data-step="-1" ${ri <= 0 ? 'disabled' : ''} aria-label="더 최근 미팅">›</button>`;
      $$('.rc-nav', nav).forEach(b => b.addEventListener('click', () => { ri = Math.min(rdocs.length - 1, Math.max(0, ri + +b.dataset.step)); showRecap(); }));
      card.innerHTML = recapHtml(x, false); fixRepo(card); termify(card);
    };
    if (rdocs.length) showRecap();

    /* teaser video: caption layer follows playback, the file itself carries no text */
    const tv = $('#teaser-video'), tag = $('#teaser-tag'), tg = $('#teaser-toggle');
    const cue = () => { const c = [...S.teaser].reverse().find(x => tv.currentTime >= x.t) || S.teaser[0];
      tag.innerHTML = `<b>${esc(c.label)}</b>${esc(c.note)}`; };
    tv.addEventListener('timeupdate', cue); cue();
    tg.addEventListener('click', () => { if (tv.paused) tv.play(); else tv.pause(); });
    const tgl = () => { tg.textContent = tv.paused ? '재생' : '일시정지'; tg.setAttribute('aria-label', tv.paused ? '영상 재생' : '영상 일시정지'); };
    tv.addEventListener('play', tgl); tv.addEventListener('pause', tgl);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { tv.removeAttribute('autoplay'); tv.pause(); tgl(); }

    /* pipeline */
    const LABEL = { done: '완료', doing: '진행 중', next: '예정', decide: '판단 필요' };
    const P = S.pipeline;
    $('#pipe').innerHTML = `<div class="pipe-row">${P.map((p, i) => `
      ${i ? '<div class="pipe-arrow" aria-hidden="true"><span></span></div>' : ''}
      <button class="pipe-step ${p.status}" data-i="${i}">
        <span class="ps-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="ps-name">${esc(p.name)}</span>
        <span class="ps-sub">${esc(p.sub)}</span>
        <span class="ps-metric">${esc(p.metric)}</span>
        <span class="ps-state"><i class="s ${p.status}"></i>${LABEL[p.status]}</span>
      </button>`).join('')}</div>
      <div class="pipe-loop" aria-hidden="true"><span>폐루프: 궤적으로 차가 움직이면 새 위치에서 다시 렌더</span></div>`;
    const pd = $('#pipe-detail');
    $$('.pipe-step').forEach(b => b.addEventListener('click', () => {
      const p = P[+b.dataset.i], was = b.classList.contains('sel');
      $$('.pipe-step').forEach(x => x.classList.remove('sel'));
      if (was) { pd.classList.remove('open'); return; }
      b.classList.add('sel');
      pd.innerHTML = `<h4>${esc(p.name)}</h4><div class="meta">${LABEL[p.status]}, ${esc(p.metric)}</div><p>${esc(p.detail)}</p>`;
      pd.classList.add('open');
    }));
    const loopEl = $('.pipe-loop'), rowEl = $('.pipe-row');
    const placeLoop = () => {
      const steps = $$('.pipe-step'), a = steps[3], b = steps[steps.length - 1];
      if (!a || !b) return;
      const rr = rowEl.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const wide = rb.top - ra.top < 10;
      loopEl.style.display = wide ? 'block' : 'none';
      if (wide) { loopEl.style.left = (ra.left - rr.left + ra.width / 2) + 'px'; loopEl.style.width = (rb.left - ra.left + rb.width / 2 - ra.width / 2) + 'px'; }
    };
    placeLoop(); addEventListener('resize', placeLoop);

    $('#stats').innerHTML = S.stats.map(s =>
      `<div class="stat"><div class="v">${esc(s.value)}<small>${esc(s.unit)}</small></div><div class="l">${esc(s.label)}</div><div class="n">${esc(s.note)}</div></div>`).join('');

    /* roadmap */
    const nodes = {};
    $('#roadmap-body').innerHTML = S.roadmap.map(t => `
      <div class="track"><div class="track-name">${esc(t.track)}</div><div class="track-line">
        ${t.nodes.map(n => { nodes[n.id] = n; return `<button class="node ${n.status}" data-id="${n.id}"><span class="dot"></span>${esc(n.name)}</button>`; }).join('')}
      </div></div>`).join('');
    const detail = $('#node-detail');
    $$('.node').forEach(b => b.addEventListener('click', () => {
      const n = nodes[b.dataset.id], was = b.classList.contains('sel');
      $$('.node').forEach(x => x.classList.remove('sel'));
      if (was) { detail.classList.remove('open'); return; }
      b.classList.add('sel');
      detail.innerHTML = `<h4>${esc(n.name)}</h4><div class="meta">${LABEL[n.status]}, ${esc(n.date)}</div><p>${esc(n.detail)}</p>${n.metric ? `<div class="metric">${esc(n.metric)}</div>` : ''}`;
      detail.classList.add('open');
    }));

    /* now */
    const col = (cls, title, items) => `<div class="now-col ${cls}"><h4>${title}</h4><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`;
    $('#now-body').innerHTML = col('doing', '진행 중', S.now.doing) + col('open', '미해결', S.now.open) + col('decide', '판단 필요', S.now.decide);

    /* figure 1 */
    (() => {
      const W = 700, H = 270, L = 44, R = 30, T = 30, B = 44, lo = 17, hi = 24;
      const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'fine-tune 단계별 평가 PSNR' });
      const x = i => L + (W - L - R) * (i / (S.evalStages.length - 1));
      const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
      for (let v = lo; v <= hi; v++) {
        svg('line', { class: 'grid-line', x1: L, x2: W - R, y1: y(v), y2: y(v) }, s);
        if (v % 2 === 0 || v === hi) svg('text', { class: 'axis-label', x: L - 10, y: y(v) + 4, 'text-anchor': 'end' }, s).textContent = v;
      }
      svg('text', { class: 'axis-label', x: L - 10, y: T - 14, 'text-anchor': 'end' }, s).textContent = 'dB';
      const pts = S.evalStages.map((d, i) => [x(i), y(d.psnr)]);
      const path = svg('path', { class: 'series-line', d: 'M' + pts.map(p => p.join(',')).join('L') }, s);
      S.evalStages.forEach((d, i) => {
        svg('text', { class: 'axis-label', x: x(i), y: H - 14, 'text-anchor': 'middle' }, s).textContent = d.name;
        svg('text', { class: 'val', x: x(i), y: y(d.psnr) - 14, 'text-anchor': 'middle' }, s).textContent = d.psnr.toFixed(2);
        if (i > 0) {
          const dv = d.psnr - S.evalStages[i - 1].psnr;
          svg('text', { class: 'delta', x: (x(i) + x(i - 1)) / 2, y: (y(d.psnr) + y(S.evalStages[i - 1].psnr)) / 2 + 22, 'text-anchor': 'middle' }, s).textContent = `+${dv.toFixed(2)}`;
        }
        svg('circle', { class: 'pt', cx: x(i), cy: y(d.psnr), r: 6 }, s);
        const hit = svg('circle', { class: 'hit', cx: x(i), cy: y(d.psnr), r: 22 }, s);
        hover(hit, `<b>${esc(d.name)}</b><br>평가 PSNR ${d.psnr.toFixed(2)} dB<br>학습 clip ${esc(d.clips)}<br>학습 iter ${esc(d.iter)}<br>학습 시간 ${esc(d.time)}`);
      });
      $('#chart-eval').appendChild(s);
      const len = path.getTotalLength();
      path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    })();

    /* figure 3 */
    (() => {
      const meth = S.unseenMethods, colors = ['var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)'];
      $('#legend-unseen').innerHTML = meth.map((m, i) => `<span><i style="background:${colors[i]}"></i>${esc(m)}</span>`).join('');
      const W = 700, RH = 36, LBL = 220, R = 20, T = 8, B = 50, lo = 13, hi = 22, H = T + RH * S.unseen.length + B;
      const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '처음 보는 장면의 주행 PSNR' });
      const x = v => LBL + (W - LBL - R) * (v - lo) / (hi - lo);
      for (let v = lo; v <= hi; v++) {
        svg('line', { class: 'grid-line', x1: x(v), x2: x(v), y1: T, y2: H - B + 4 }, s);
        svg('text', { class: 'axis-label', x: x(v), y: H - B + 22, 'text-anchor': 'middle' }, s).textContent = v;
      }
      svg('text', { class: 'axis-label', x: W - R, y: H - 2, 'text-anchor': 'end' }, s).textContent = '주행 PSNR (dB)';
      S.unseen.forEach((r, k) => {
        const cy = T + RH * k + RH / 2, g = svg('g', { class: 'row' }, s);
        svg('rect', { class: 'row-hl', x: 0, y: cy - RH / 2, width: W, height: RH, rx: 4 }, g);
        svg('text', { class: 'row-label', x: LBL - 14, y: cy + 4, 'text-anchor': 'end' }, g).textContent = r.scene;
        const vals = r.v.filter(v => v != null);
        svg('line', { class: 'row-line', x1: x(Math.min(...vals)), x2: x(Math.max(...vals)), y1: cy, y2: cy }, g);
        r.v.forEach((v, i) => {
          if (v == null) return;
          const c = svg('circle', { cx: x(v), cy, r: 6.5, fill: colors[i], stroke: 'var(--bg)', 'stroke-width': 2 }, g);
          svg('circle', { cx: x(v), cy, r: 6.5, fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': .8, 'pointer-events': 'none' }, g);
          const gain = r.v[0] != null && i > 0 ? `<br>Waymo 가중치 대비 +${(v - r.v[0]).toFixed(2)} dB` : '';
          hover(c, `<b>${esc(r.scene)}</b><br>${esc(meth[i])}: ${v.toFixed(2)} dB${gain}`);
        });
      });
      $('#chart-unseen').appendChild(s);
    })();

    /* compare + wipe */
    const compare = (swId, wipeId, opts, startIdx) => {
      const sw = $(swId), wp = $(wipeId), topImg = $('.top img', wp), tag = $(wipeId + '-tag');
      sw.innerHTML = opts.map((o, i) => `<button role="tab" data-i="${i}">${esc(o.label)}</button>`).join('');
      const pick = i => {
        $$('button', sw).forEach(b => b.classList.toggle('on', +b.dataset.i === i));
        topImg.src = opts[i].src; topImg.alt = opts[i].label; tag.textContent = opts[i].label;
      };
      $$('button', sw).forEach(b => b.addEventListener('click', () => pick(+b.dataset.i)));
      pick(startIdx);
      const set = cx => {
        const r = wp.getBoundingClientRect();
        const p = Math.min(98, Math.max(2, (cx - r.left) / r.width * 100));
        $('.top', wp).style.clipPath = `inset(0 0 0 ${p}%)`;
        $('.handle', wp).style.left = p + '%';
      };
      let drag = false;
      wp.addEventListener('pointerdown', e => { drag = true; wp.setPointerCapture(e.pointerId); set(e.clientX); });
      wp.addEventListener('pointermove', e => { if (drag) set(e.clientX); });
      wp.addEventListener('pointerup', () => { drag = false; });
      wp.addEventListener('pointercancel', () => { drag = false; });
    };
    compare('#sw-ft', '#wipe-ft', [
      { label: 'Waymo 가중치', src: 'media/ft_waymo.jpg' },
      { label: 'ft229 (우리 fine-tune)', src: 'media/ft_ours.jpg' },
      { label: 'ft229 + Difix3D+', src: 'media/ft_ours_difix.jpg' },
      { label: 'ft456 + ArtiFixer', src: 'media/fx_artifixer.jpg' }
    ], 1);
    compare('#sw-fx', '#wipe-fx', [
      { label: 'STORM 원본', src: 'media/fx_storm.jpg' },
      { label: 'Difix3D+', src: 'media/fx_difix.jpg' },
      { label: 'ArtiFixer 1.3B', src: 'media/fx_af.jpg' }
    ], 0);

    $('#timing').innerHTML = '<thead><tr><th>단계</th><th>단위</th><th>시간 (RTX 4090 실측)</th><th>비고</th></tr></thead><tbody>' +
      S.timing.map(t => `<tr><td>${esc(t.step)}</td><td>${esc(t.unit)}</td><td class="num">${esc(t.value)}</td><td>${esc(t.note)}</td></tr>`).join('') + '</tbody>';

    /* archive: every dated report, newest first, with search */
    const SHOWN = 10, tl = $('#timeline'), more = $('#more'), q = $('#doc-search');
    let all = false;
    const drawTl = () => {
      const k = q.value.trim().toLowerCase();
      const hit = G.docs.filter(u => !k || (u.title + ' ' + u.summary).toLowerCase().includes(k));
      const list = k || all ? hit : hit.slice(0, SHOWN); let month = '';
      tl.innerHTML = list.map(u => {
        const mo = u.date.slice(0, 7), head = mo !== month ? `<li class="month">${mo.slice(0, 4)}년 ${+mo.slice(5)}월</li>` : ''; month = mo;
        return head + `<li class="${u.kind}"><div class="d">${md(u.date)}</div>
          <div><div class="t"><a href="${docHref(u)}">${esc(u.title)}</a></div>${u.summary ? `<div class="s">${esc(u.summary)}</div>` : ''}</div></li>`;
      }).join('') || '<li class="month">찾는 기록이 없음</li>';
      more.hidden = !!k || all || hit.length <= SHOWN; more.textContent = `이전 기록 ${hit.length - SHOWN}개 더 보기`;
    };
    q.addEventListener('input', drawTl); more.addEventListener('click', () => { all = true; drawTl(); }); drawTl();

    $('#gloss').innerHTML = S.glossary.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    $('#refs').innerHTML = S.references.map(([t, v]) => `<li>${esc(t)}. ${esc(v)}</li>`).join('');
    $('#built').textContent = `날짜별 기록 자동 생성: ${G.built || '없음'}`;
    $$('sup.fn').forEach(f => hover(f, esc(f.dataset.fn)));
    termify($('main', app), ',.recap-card,#timeline,.node-detail');   // the recap card is termified on its own each time it changes

    /* reveal */
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = $$('main > section, main > figure, main > aside');
    targets.forEach(t => t.classList.add('reveal'));
    const rev = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      const p = $('.series-line', e.target);
      if (p) { if (!reduce) p.style.transition = 'stroke-dashoffset 1.2s ease'; requestAnimationFrame(() => { p.style.strokeDashoffset = 0; }); }
      rev.unobserve(e.target);
    }), { threshold: 0.12 });
    targets.forEach(t => rev.observe(t));

    buildToc('이 페이지', $$('main section[id] > h2').map(h => ({ el: h, text: h.textContent, lv: 2 })));
  };

  /* ---------- router ---------- */
  const route = () => {
    const m = location.hash.match(/^#\/d\/(\d{4}-\d{2}-\d{2})(?:\/(\d+))?/);
    hideTip();
    const d = m ? m[1] : null, k = m && m[2] != null ? m[2] : null;
    if (d) renderDate(d, k); else renderHome();
    const here = d && docHref({ date: d, k });
    $$('#recent a.rd').forEach(a => a.classList.toggle('on', a.dataset.d === d));
    $$('#recent a.rdoc').forEach(a => a.classList.toggle('on', a.getAttribute('href') === here));
    side.classList.remove('open');
    // jump (not glide) to the top of the new page; the page-wide smooth scrolling is switched off just for this
    root.style.scrollBehavior = 'auto'; scrollTo(0, 0); root.style.scrollBehavior = '';
    spy();
  };
  addEventListener('hashchange', route);
  route();
})();
