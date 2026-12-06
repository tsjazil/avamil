(function () {
  'use strict';

  /* ---------- storage (safe) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('awamil:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('awamil:' + k, JSON.stringify(v)); } catch (e) { } }
  };

  /* ---------- build flat index ---------- */
  const EXS = [];          // global examples in order
  const LESSON_ORDER = []; // lesson ids in order
  const lessonChapter = {};
  AW.chapters.forEach(ch => ch.groups.forEach(g => g.lessons.forEach(id => {
    const L = AW.lessons[id];
    LESSON_ORDER.push(id);
    lessonChapter[id] = ch;
    L.first = EXS.length + 1;
    L.examples.forEach((ex, i) => {
      ex.n = EXS.length + 1; ex.lesson = id; ex.k = i + 1; ex.chapter = ch.id;
      ex.text = ex.w.map(w => w[0]).join(' ');
      EXS.push(ex);
    });
  })));
  const N = EXS.length;

  const norm = s => (s || '').replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
  EXS.forEach(ex => {
    const L = AW.lessons[ex.lesson];
    ex.hay = norm([ex.text, ex.h, ex.tr, L.ar, L.en, ex.tbl.map(r => r.join(' ')).join(' ')].join(' | '));
  });

  /* ---------- state ---------- */
  let learned = new Set(store.get('learned', []));
  let practice = store.get('practice', false);
  let arScale = store.get('arScale', 1);
  let showRoles = store.get('showRoles', true);
  let level = store.get('level', 'beginner');
  const irabText = t => (level === 'beginner' && window.beginnerIrab) ? beginnerIrab(t) : t;
  function applyLevel() {
    document.querySelectorAll('.lvl-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
    document.body.dataset.level = level;
    const ls = document.getElementById('levelSel'); if (ls) ls.value = level;
  }
  function setLevel(v) {
    if (v === level) return;
    level = v; store.set('level', v); applyLevel();
    if (/^#\/e\//.test(location.hash)) { const y = window.scrollY; route(); window.scrollTo(0, y); }
  }
  document.querySelectorAll('.lvl-btn').forEach(b => b.onclick = () => setLevel(b.dataset.level));
  document.getElementById('levelSel').onchange = e => setLevel(e.target.value);
  applyLevel();
  const FONTS = [
    ['Scheherazade New', 'Scheherazade New — clear classic Naskh'],
    ['Noto Naskh Arabic', 'Noto Naskh — crisp modern Naskh'],
    ['Amiri', 'Amiri — printed-book (kutub) style'],
    ['Lateef', 'Lateef — large, very legible'],
    ['Markazi Text', 'Markazi — elegant text face'],
    ['IBM Plex Sans Arabic', 'IBM Plex Sans — clean sans-serif'],
    ['Noto Sans Arabic', 'Noto Sans — simple sans-serif'],
    ['Cairo', 'Cairo — modern geometric sans']
  ];
  const DEF_AR = 'Scheherazade New', DEF_AR2 = 'Noto Naskh Arabic';
  let fontAr = store.get('fontAr', DEF_AR), fontAr2 = store.get('fontAr2', DEF_AR2);
  /* role labels for every word, computed once */
  EXS.forEach(ex => ex.w.forEach(w => { w.roles = window.wordRoles ? wordRoles(w[0], w[1]) : []; }));
  const saveLearned = () => store.set('learned', [...learned]);

  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const main = $('#main');

  /* ---------- theme / prefs ---------- */
  function applyTheme(t) {
    if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
  }
  applyTheme(store.get('theme', null));
  $('#themeBtn').onclick = () => {
    const cur = document.documentElement.getAttribute('data-theme') ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    applyTheme(next); store.set('theme', next);
  };
  function applyScale() {
    document.documentElement.style.setProperty('--ar-scale', arScale);
    const sv = $('#sizeVal'); if (sv) sv.textContent = Math.round(arScale * 100) + '%';
  }
  applyScale();
  const bump = d => { arScale = Math.min(1.6, Math.max(0.7, +(arScale + d).toFixed(2))); applyScale(); store.set('arScale', arScale); };
  $('#fontUp').onclick = () => bump(0.1); $('#fontDown').onclick = () => bump(-0.1);
  $('#sizeUp').onclick = () => bump(0.1); $('#sizeDown').onclick = () => bump(-0.1);

  /* ---------- font picker ---------- */
  const stack = f => `"${f}", "Scheherazade New", "Noto Naskh Arabic", serif`;
  function applyFonts() {
    document.documentElement.style.setProperty('--ar', stack(fontAr));
    document.documentElement.style.setProperty('--ar2', stack(fontAr2));
  }
  applyFonts();
  const opts = sel => FONTS.map(f => `<option value="${f[0]}" ${f[0] === sel ? 'selected' : ''} style="font-family:'${f[0]}'">${f[1]}</option>`).join('');
  function fillSettings() {
    $('#fontAr').innerHTML = opts(fontAr); $('#fontAr2').innerHTML = opts(fontAr2);
    $('#rolesChk').checked = showRoles; applyScale();
  }
  $('#fontAr').onchange = e => { fontAr = e.target.value; store.set('fontAr', fontAr); applyFonts(); };
  $('#fontAr2').onchange = e => { fontAr2 = e.target.value; store.set('fontAr2', fontAr2); applyFonts(); };
  $('#rolesChk').onchange = e => setRoles(e.target.checked);
  $('#setReset').onclick = () => {
    fontAr = DEF_AR; fontAr2 = DEF_AR2; arScale = 1; store.set('fontAr', fontAr); store.set('fontAr2', fontAr2); store.set('arScale', 1);
    applyFonts(); setRoles(true); fillSettings();
  };
  const settings = $('#settings');
  function openSettings() { fillSettings(); settings.hidden = false; }
  $('#settingsBtn').onclick = openSettings;
  $('#setClose').onclick = () => settings.hidden = true;
  settings.onclick = e => { if (e.target === settings) settings.hidden = true; };
  function setRoles(v) {
    showRoles = v; store.set('showRoles', v);
    const sn = main.querySelector('.sentence'); if (sn) sn.classList.toggle('with-roles', v);
    const rb = $('#rolesBtn'); if (rb) rb.textContent = v ? 'Hide labels' : 'Show labels';
    const ck = $('#rolesChk'); if (ck) ck.checked = v;
  }
  function applyPractice() {
    document.body.classList.toggle('practice', practice);
    const b = $('#practiceBtn'); b.classList.toggle('on', practice); b.setAttribute('aria-pressed', practice);
    document.querySelectorAll('.ir.shown').forEach(e => e.classList.remove('shown'));
  }
  $('#practiceBtn').onclick = () => { practice = !practice; store.set('practice', practice); applyPractice(); };
  applyPractice();

  /* ---------- mobile nav ---------- */
  $('#menuBtn').onclick = () => document.body.classList.toggle('nav-open');
  $('#scrim').onclick = () => document.body.classList.remove('nav-open');

  /* ---------- sidebar ---------- */
  function lessonDone(id) { const L = AW.lessons[id]; return L.examples.filter(e => learned.has(e.n)).length; }
  function renderSidebar(activeLesson) {
    const done = learned.size;
    let h = `<div class="sb-progress">Progress: <b>${done}</b> / ${N} examples learned<div class="bar"><i style="width:${(done / N * 100).toFixed(1)}%"></i></div></div>`;
    h += `<a class="sb-link ${activeLesson === '__home' ? 'active' : ''}" href="#/">⌂ <span style="flex:1">Overview & map</span></a>`;
    h += `<a class="sb-link ${activeLesson === '__all' ? 'active' : ''}" href="#/all">☰ <span style="flex:1">All ${N} examples</span></a>`;
    AW.chapters.forEach(ch => {
      h += `<div class="sb-ch"><span class="sb-ch-title"><span class="ar">${ch.ar}</span>${esc(ch.en)}</span>`;
      ch.groups.forEach(g => {
        h += `<div class="sb-grp">${esc(g.en)}</div>`;
        g.lessons.forEach(id => {
          const L = AW.lessons[id]; const tot = L.examples.length; const d = lessonDone(id);
          const cnt = tot ? `<span class="cnt ${d === tot ? 'done' : ''}">${d}/${tot}</span>` : '<span class="cnt">·</span>';
          h += `<a class="sb-link ${id === activeLesson ? 'active' : ''}" href="#/l/${id}">${cnt}<span class="ar">${L.ar}</span></a>`;
        });
      });
      h += `</div>`;
    });
    h += `<div class="sb-extra"><div class="sb-grp">Shortcuts</div><div style="padding:4px 10px;font-size:12px;color:var(--muted);line-height:1.9">
      <kbd>Ctrl K</kbd> or <kbd>/</kbd> jump · <kbd>→</kbd> <kbd>←</kbd> next / prev<br><kbd>P</kbd> practice · <kbd>R</kbd> reveal all · <kbd>M</kbd> mark learned · <kbd>L</kbd> role labels · <kbd>B</kbd> beginner/advanced</div></div>`;
    $('#sidebar').innerHTML = h;
  }

  /* ---------- views ---------- */
  function viewHome() {
    renderSidebar('__home');
    const last = store.get('lastEx', 0);
    const cards = AW.chapters.map(ch => {
      const items = ch.groups.flatMap(g => g.lessons).map(id => {
        const L = AW.lessons[id];
        return `<li><a href="#/l/${id}"><span>${esc(L.en.replace(/^.*?· /, ''))}</span><span class="ar">${L.ar}</span></a></li>`;
      }).join('');
      return `<div class="card ch-card"><span class="ar">${ch.ar}</span><h3>${esc(ch.en)}</h3><ul>${items}</ul></div>`;
    }).join('');
    const L = id => `href="#/l/${id}"`;
    main.innerHTML = `
      <section class="card hero">
        <div class="ar-title">الْعَوَامِلُ لِلْإِمَامِ الْبِرْكِوِيِّ</div>
        <h1 style="margin-top:4px">A structured study of al-ʿAwāmil</h1>
        <p>Al-Birgivī (d. 981 AH) said every student of iʿrāb needs to know 100 things: 60 governors, 30 governed words and 10 kinds of iʿrāb. Work through the book chapter by chapter, or jump straight to any example. Every example has its ʿāmil–maʿmūl table and a full word-by-word iʿrāb.</p>
        <div class="stats">
          <div class="stat"><b>60</b><span>ʿAwāmil (governors)</span></div>
          <div class="stat"><b>30</b><span>Maʿmūlāt (governed)</span></div>
          <div class="stat"><b>10</b><span>Signs of iʿrāb</span></div>
          <div class="stat prog"><b>${learned.size}<small style="font-size:14px;color:var(--muted)">/${N}</small></b><span>Examples learned</span></div>
        </div>
        <div class="hero-actions">
          <a class="btn primary" href="#/l/b1intro">Start from the beginning →</a>
          ${last ? `<a class="btn" href="#/e/${last}">Continue: example ${last}</a>` : ''}
          <a class="btn" href="#/all">Browse all examples</a>
          <button class="btn" id="homeJump">⌕ Jump to example…</button>
        </div>
      </section>
      <h2>Chapters</h2>
      <div class="ch-grid">${cards}</div>
      <h2>Map of the book</h2>
      <div class="card tree ar"><ul>
        <li><span class="node k1">الْعَامِلُ <small>60</small></span><ul>
          <li><span class="node">لَفْظِيٌّ</span><ul>
            <li><span class="node">سَمَاعِيٌّ <small>49</small></span><ul>
              <li><a class="node" ${L('jarr')}>حُرُوفُ الْجَرِّ <small>20</small></a></li>
              <li><a class="node" ${L('nawasikh')}>تَنْصِبُ الِاسْمَ وَتَرْفَعُ الْخَبَرَ <small>8</small></a></li>
              <li><a class="node" ${L('mala')}>مَا وَلَا الْمُشَبَّهَتَانِ بِلَيْسَ <small>2</small></a></li>
              <li><a class="node" ${L('nawasib')}>نَوَاصِبُ الْمُضَارِعِ <small>4</small></a></li>
              <li><a class="node" ${L('jawazim')}>جَوَازِمُ الْمُضَارِعِ <small>15</small></a></li></ul></li>
            <li><span class="node">قِيَاسِيٌّ <small>9</small></span><ul>
              <li><a class="node" ${L('fiil')}>الْفِعْلُ</a> <a class="node" ${L('fail')}>اسْمُ الْفَاعِلِ</a> <a class="node" ${L('mafuul')}>اسْمُ الْمَفْعُولِ</a></li>
              <li><a class="node" ${L('mushabbaha')}>الصِّفَةُ الْمُشَبَّهَةُ</a> <a class="node" ${L('tafdil')}>اسْمُ التَّفْضِيلِ</a> <a class="node" ${L('masdar')}>الْمَصْدَرُ</a></li>
              <li><a class="node" ${L('mudaf')}>الْمُضَافُ</a> <a class="node" ${L('mubham')}>الْمُبْهَمُ التَّامُّ</a> <a class="node" ${L('manal')}>مَعْنَى الْفِعْلِ</a></li></ul></li></ul></li>
          <li><a class="node" ${L('manawi')}>مَعْنَوِيٌّ <small>2</small></a></li></ul></li>
        <li><span class="node k1">الْمَعْمُولُ <small>30</small></span><ul>
          <li><span class="node">بِالْأَصَالَةِ <small>25</small></span><ul>
            <li><a class="node" ${L('marfu')}>مَرْفُوعٌ <small>9</small></a> <a class="node" ${L('mansub')}>مَنْصُوبٌ <small>13</small></a> <a class="node" ${L('majrur')}>مَجْرُورٌ <small>2</small> · مَجْزُومٌ <small>1</small></a></li></ul></li>
          <li><span class="node">بِالتَّبَعِيَّةِ <small>5</small></span><ul>
            <li><a class="node" ${L('sifa')}>الصِّفَةُ</a> <a class="node" ${L('atf')}>الْعَطْفُ</a> <a class="node" ${L('takid')}>التَّأْكِيدُ</a> <a class="node" ${L('badal')}>الْبَدَلُ</a> <a class="node" ${L('bayan')}>عَطْفُ الْبَيَانِ</a></li></ul></li></ul></li>
        <li><span class="node k1">الْإِعْرَابُ <small>10</small></span><ul>
          <li><a class="node" ${L('b3intro')}>حَرَكَاتٌ ٣ · حُرُوفٌ ٤ · حَذْفٌ ٣</a></li>
          <li><a class="node" ${L('harakat')}>بِالْحَرَكَاتِ الْمَحْضَةِ</a> <a class="node" ${L('huruf')}>بِالْحُرُوفِ الْمَحْضَةِ</a></li>
          <li><a class="node" ${L('harakat_hadhf')}>بِالْحَرَكَاتِ مَعَ الْحَذْفِ</a> <a class="node" ${L('huruf_hadhf')}>بِالْحُرُوفِ مَعَ الْحَذْفِ</a></li>
          <li><a class="node" ${L('lafzi')}>لَفْظِيٌّ · تَقْدِيرِيٌّ · مَحَلِّيٌّ</a></li></ul></li>
      </ul></div>`;
    $('#homeJump').onclick = openPalette;
  }

  function sentenceHTML(ex) {
    return (ex.q ? '<span class="qb">﴿</span>' : '') + ex.w.map(w => esc(w[0])).join(' ') + (ex.q ? '<span class="qb">﴾</span>' : '');
  }

  function lessonProgress(L) {
    const d = L.examples.filter(e => learned.has(e.n)).length, t = L.examples.length;
    return { d, t, pct: t ? Math.round(d / t * 100) : 0 };
  }

  function viewLesson(id) {
    const L = AW.lessons[id];
    if (!L) return viewNotFound();
    const ch = lessonChapter[id];
    renderSidebar(id);
    const idx = LESSON_ORDER.indexOf(id);
    const prevL = AW.lessons[LESSON_ORDER[idx - 1]], nextL = AW.lessons[LESSON_ORDER[idx + 1]];
    const P = lessonProgress(L);
    const firstTodo = L.examples.find(e => !learned.has(e.n)) || L.examples[0];
    const kindWord = ['b3intro', 'harakat', 'huruf', 'harakat_hadhf', 'huruf_hadhf', 'lafzi'].includes(id) ? 'kinds' : 'items';
    let h = `<div class="crumbs"><a href="#/">Home</a><span class="sep">›</span><span>${esc(ch.en)}</span></div>
      <div class="lesson-head">
        <div><h1><span class="ar">${L.ar}</span>${esc(L.en)}</h1>
          ${L.count ? `<span class="badge">${L.count} ${kindWord} · ${L.examples.length} examples</span>` : ''}</div>
        ${P.t ? `<div class="lesson-prog"><b style="color:var(--ink)">${P.d}</b> of ${P.t} examples learned<div class="bar"><i style="width:${P.pct}%"></i></div>
          <div style="margin-top:10px"><a class="btn primary" href="#/e/${firstTodo.n}">${P.d === 0 ? 'Start the examples →' : P.d === P.t ? 'Review the examples →' : 'Continue →'}</a></div></div>` : ''}
      </div>
      <h2><span class="step">1</span>Read the matn</h2>
      <div class="card matn">${L.matn.map(p => `<p>${p}</p>`).join('')}</div>
      <h2><span class="step">2</span>Understand it</h2><div class="note">${L.note}</div>`;
    if (L.defs) {
      h += `<h2>Definitions (from the edition’s notes)</h2><div class="card"><table class="defs">${L.defs.map(d =>
        `<tr><td><div class="def-ar">${d[1]}</div><div class="def-en">${esc(d[2])}</div></td><td class="term">${d[0]}</td></tr>`).join('')}</table></div>`;
    }
    if (L.table) {
      h += `<h2>Summary table</h2><div class="card" style="overflow-x:auto"><table class="ref">${L.table.map((r, i) =>
        `<tr>${r.map(c => i === 0 ? `<th>${c}</th>` : `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
    }
    if (L.examples.length) {
      h += `<h2><span class="step">3</span>Practise with the examples (${L.examples.length})</h2><div class="ex-list">${L.examples.map(ex => `
        <a class="card ex-item" href="#/e/${ex.n}">
          <span class="ex-num">#${ex.n}</span>
          <span class="ex-body"><div class="h">${ex.h}</div><div class="s">${sentenceHTML(ex)}</div><div class="t">${esc(ex.tr)}</div></span>
          <span class="check ${learned.has(ex.n) ? 'on' : ''}" title="${learned.has(ex.n) ? 'Learned' : 'Not learned yet'}">✓</span></a>`).join('')}</div>`;
    }
    h += `<div class="pager">
      ${prevL ? `<a class="btn ghost" href="#/l/${prevL.id}"><bdi>←</bdi> <bdi class="ar">${prevL.ar}</bdi></a>` : '<span></span>'}
      ${nextL ? `<a class="btn" href="#/l/${nextL.id}">Next lesson: <bdi class="ar">${nextL.ar}</bdi> <bdi>→</bdi></a>` : ''}
    </div>`;
    main.innerHTML = h;
  }

  const ROLE = { a: 'ʿĀmil', m: 'Maʿmūl', am: 'ʿĀmil + Maʿmūl' };

  function viewExample(n) {
    const ex = EXS[n - 1];
    if (!ex) return viewNotFound();
    const L = AW.lessons[ex.lesson]; const ch = lessonChapter[ex.lesson];
    store.set('lastEx', n);
    renderSidebar(ex.lesson);
    const prev = EXS[n - 2], next = EXS[n];
    const chips = w => w.roles.map(r => `<i class="chip ${r.t}">${esc(r.r)}</i>`).join('');
    const words = ex.w.map((w, i) => `<button class="w ${w[3] || ''}" data-i="${i}"><span class="wt">${esc(w[0])}</span><span class="wl">${chips(w)}</span></button>`).join(' ');
    const hasAm = ex.w.some(w => w[3] === 'am');
    const P = lessonProgress(L);
    main.innerHTML = `
      <div class="crumbs"><a href="#/">Home</a><span class="sep">›</span><span>${esc(ch.en.split(' — ')[0])}</span><span class="sep">›</span>
        <a href="#/l/${L.id}" class="ar" style="font-size:17px">${L.ar}</a></div>
      <div class="ex-head">
        <div><div class="focus">${ex.h}</div><div class="num">Example <b>${ex.k}</b> of ${L.examples.length} in this lesson · <b>#${n}</b> of ${N} overall</div></div>
        <div class="ex-tools">
          <label class="jump">Go to # <input id="jumpIn" type="number" inputmode="numeric" min="1" max="${N}" value="${n}"></label>
          <button class="btn ${learned.has(n) ? 'learned' : ''}" id="markBtn">${learned.has(n) ? '✓ Learned' : 'Mark learned'}</button>
        </div>
      </div>
      <div class="card sentence-card">
        <div class="sentence ${showRoles ? 'with-roles' : ''}">${ex.q ? '<span class="qb">﴿</span>' : ''}${words}${ex.q ? '<span class="qb">﴾</span>' : ''}</div>
        <div class="translation">${esc(ex.tr)}</div>
        <div class="legend">
          <span class="key"><span class="sq" style="background:var(--amil)"></span>ʿĀmil</span>
          <span class="key"><span class="sq" style="background:var(--mamul)"></span>Maʿmūl</span>
          ${hasAm ? '<span class="key"><span class="sq" style="background:var(--both)"></span>Both</span>' : ''}
          <span class="lt"><i class="chip n">اسم</i></span><span class="lt"><i class="chip v">فعل</i></span><span class="lt"><i class="chip p">حرف</i></span>
          <button class="btn roles-toggle" id="rolesBtn">${showRoles ? 'Hide labels' : 'Show labels'}</button>
        </div>
      </div>
      <h2><span class="step">1</span>ʿĀmil · Maʿmūl · ʿAmal</h2>
      <div class="card" style="overflow-x:auto"><table class="tbl">
        <tr><th>الْمِثَالُ</th><th>الْعَامِلُ</th><th>الْمَعْمُولُ</th><th>الْعَمَلُ / الْإِعْرَابُ</th></tr>
        ${ex.tbl.map((r, i) => `<tr>${i === 0 ? `<td rowspan="${ex.tbl.length}" class="ar" style="font-family:var(--ar);font-size:1.2em">${ex.text}</td>` : ''}<td class="c-a">${r[0]}</td><td class="c-m">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}
      </table></div>
      <h2><span class="step">2</span>Full iʿrāb — word by word</h2>
      <div class="level-hint">${level === 'beginner'
        ? `<span><b>Beginner iʿrāb:</b> what each word is, its case and its sign.</span><button class="btn" data-go="advanced">Show advanced detail</button>`
        : `<span><b>Advanced iʿrāb:</b> adds taʿalluq, the position of clauses, maḥall, reasons and alternative views.</span><button class="btn" data-go="beginner">Back to beginner</button>`}</div>
      <div class="practice-hint"><span>Practice mode: say each word’s iʿrāb aloud, then tap it to check.</span><button class="btn" id="revealAll">Reveal all <kbd>R</kbd></button></div>
      <div class="irab">${ex.w.map((w, i) => `
        <div class="ir ${w[3] || ''}" data-i="${i}" id="ir${i}">
          <div class="ir-left"><div class="ir-word">${esc(w[0])}</div><div class="ir-chips">${chips(w)}</div></div>
          <div class="ir-text">${esc(irabText(w[1]))}</div>
          <div class="ir-en">${w[3] ? `<span class="ir-role ${w[3]}">${ROLE[w[3]]}</span>` : ''}${esc(w[2])}</div>
        </div>`).join('')}</div>
      ${ex.note && level === 'advanced' ? `<h2>Note</h2><div class="note">${ex.note}</div>` : ''}
      <h2>All examples in this lesson</h2>
      <div class="dots">${L.examples.map(e => `<a href="#/e/${e.n}" class="${e.n === n ? 'cur' : learned.has(e.n) ? 'done' : ''}" title="${esc(e.tr)}">${e.k}</a>`).join('')}</div>
      <div class="study-bar">
        ${prev ? `<a class="btn ghost" href="#/e/${prev.n}" title="Previous (←)"><bdi>←</bdi><span class="lbl">Previous</span></a>` : '<span></span>'}
        <div class="mid"><span><span class="lbl"><bdi class="ar">${L.ar}</bdi> · </span><b id="lpD">${P.d}</b>/${P.t} learned</span><div class="bar"><i id="lpBar" style="width:${P.pct}%"></i></div></div>
        <div class="right">
          ${next ? `<button class="btn primary" id="learnNext" title="Mark learned and go to the next example">${learned.has(n) ? '' : '✓ <span class="lbl">Learned ·</span> '}Next <bdi>→</bdi></button>`
                 : `<a class="btn primary" href="#/">Finished · Home</a>`}
        </div>
      </div>`;

    const select = i => {
      main.querySelectorAll('.w.sel, .ir.sel').forEach(e => e.classList.remove('sel'));
      const wb = main.querySelector(`.w[data-i="${i}"]`), row = $('#ir' + i);
      wb && wb.classList.add('sel'); row.classList.add('sel', 'shown');
      row.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    main.querySelectorAll('.w').forEach(b => b.onclick = () => select(+b.dataset.i));
    main.querySelectorAll('.ir').forEach(r => r.onclick = () => {
      r.classList.add('shown');
      main.querySelectorAll('.w.sel, .ir.sel').forEach(e => e.classList.remove('sel'));
      r.classList.add('sel'); const wb = main.querySelector(`.w[data-i="${r.dataset.i}"]`); wb && wb.classList.add('sel');
    });
    const ra = $('#revealAll'); if (ra) ra.onclick = revealAll;
    main.querySelectorAll('[data-go]').forEach(b => b.onclick = () => setLevel(b.dataset.go));
    $('#rolesBtn').onclick = () => setRoles(!showRoles);
    $('#markBtn').onclick = () => toggleLearned(n);
    const ln = $('#learnNext'); if (ln) ln.onclick = () => { if (!learned.has(n)) { learned.add(n); saveLearned(); } location.hash = '#/e/' + (n + 1); };
    const ji = $('#jumpIn');
    ji.onkeydown = e => { if (e.key === 'Enter') { const v = parseInt(ji.value, 10); if (v >= 1 && v <= N) location.hash = '#/e/' + v; } };
    ji.onchange = () => { const v = parseInt(ji.value, 10); if (v >= 1 && v <= N && v !== n) location.hash = '#/e/' + v; };
  }
  function revealAll() { main.querySelectorAll('.ir').forEach(r => r.classList.add('shown')); }
  function toggleLearned(n) {
    learned.has(n) ? learned.delete(n) : learned.add(n); saveLearned();
    const on = learned.has(n);
    const b = $('#markBtn'); if (b) { b.textContent = on ? '✓ Learned' : 'Mark learned'; b.classList.toggle('learned', on); }
    const L = AW.lessons[EXS[n - 1].lesson]; const P = lessonProgress(L);
    const d = $('#lpD'); if (d) d.textContent = P.d; const bar = $('#lpBar'); if (bar) bar.style.width = P.pct + '%';
    const ln = $('#learnNext'); if (ln) ln.innerHTML = (on ? '' : '✓ <span class="lbl">Learned ·</span> ') + 'Next <bdi>→</bdi>';
    renderSidebar(EXS[n - 1].lesson);
    const cur = main.querySelector('.dots a.cur'); if (cur) cur.classList.toggle('done', on);
  }

  function viewAll() {
    renderSidebar('__all');
    const chOpts = AW.chapters.map(c => `<option value="${c.id}">${esc(c.en.split(' — ')[0])}</option>`).join('');
    main.innerHTML = `
      <div class="crumbs"><a href="#/">Home</a><span class="sep">›</span><span>All examples</span></div>
      <h1>All ${N} examples</h1>
      <p style="color:var(--muted);margin-top:0">Filter by Arabic (with or without ḥarakāt), English, or the ʿāmil’s name. Click a row to open it.</p>
      <div class="filters">
        <input id="fq" placeholder="Filter… e.g. لم, inna, kasra, مفعول" value="${esc(store.get('allQ', ''))}">
        <select id="fc"><option value="">All chapters</option>${chOpts}</select>
        <select id="fl"><option value="">All</option><option value="todo">Not learned yet</option><option value="done">Learned</option></select>
      </div>
      <div class="card" style="overflow-x:auto"><table class="all-table"><tbody id="allBody"></tbody></table></div>`;
    const draw = () => {
      const q = norm($('#fq').value.trim()); const c = $('#fc').value; const f = $('#fl').value;
      store.set('allQ', $('#fq').value);
      const rows = EXS.filter(ex => (!c || ex.chapter === c) && (!q || ex.hay.includes(q)) &&
        (!f || (f === 'done' ? learned.has(ex.n) : !learned.has(ex.n))));
      $('#allBody').innerHTML = rows.length ? rows.map(ex => `<tr data-n="${ex.n}">
        <td class="n ${learned.has(ex.n) ? 'done' : ''}">${learned.has(ex.n) ? '✓ ' : ''}${ex.n}</td>
        <td class="s">${sentenceHTML(ex)}<div class="t" style="direction:ltr;text-align:left;font-family:var(--ui)">${esc(ex.tr)}</div></td>
        <td class="h">${ex.h}<div class="l" style="direction:ltr;text-align:right;font-family:var(--ui)">${esc(AW.lessons[ex.lesson].en.split(' · ')[0])}</div></td></tr>`).join('')
        : '<tr><td style="padding:20px;color:var(--muted)">No examples match.</td></tr>';
      main.querySelectorAll('#allBody tr[data-n]').forEach(tr => tr.onclick = () => location.hash = '#/e/' + tr.dataset.n);
    };
    $('#fq').oninput = draw; $('#fc').onchange = draw; $('#fl').onchange = draw;
    draw();
  }

  function viewNotFound() {
    renderSidebar('');
    main.innerHTML = `<h1>Not found</h1><p>That page doesn’t exist. <a href="#/">Go home</a> or press <kbd>Ctrl K</kbd> to jump to an example (1–${N}).</p>`;
  }

  /* ---------- router ---------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [a, b] = h.split('/');
    document.body.classList.remove('nav-open');
    main.classList.toggle('has-studybar', a === 'e');
    if (!a) viewHome();
    else if (a === 'l') viewLesson(b);
    else if (a === 'e') viewExample(parseInt(b, 10));
    else if (a === 'all') viewAll();
    else viewNotFound();
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);

  /* ---------- palette ---------- */
  const pal = $('#palette'), palIn = $('#palInput'), palRes = $('#palResults');
  let palItems = [], palSel = 0;
  function openPalette() { pal.hidden = false; palIn.value = ''; drawPal(); setTimeout(() => palIn.focus(), 0); }
  function closePalette() { pal.hidden = true; }
  function drawPal() {
    const raw = palIn.value.trim(); const q = norm(raw);
    let res = [];
    if (/^#?\d+$/.test(raw)) {
      const v = parseInt(raw.replace('#', ''), 10);
      if (EXS[v - 1]) res.push({ ex: EXS[v - 1] });
      EXS.forEach(ex => { if (ex.n !== v && String(ex.n).startsWith(String(v))) res.push({ ex }); });
    } else if (q) {
      AW.chapters.forEach(ch => ch.groups.forEach(g => g.lessons.forEach(id => {
        const L = AW.lessons[id];
        if (norm(L.ar + ' ' + L.en).includes(q)) res.push({ lesson: L });
      })));
      EXS.forEach(ex => { if (ex.hay.includes(q)) res.push({ ex }); });
    } else {
      const last = store.get('lastEx', 0);
      if (last && EXS[last - 1]) res.push({ ex: EXS[last - 1] });
      res = res.concat(LESSON_ORDER.map(id => ({ lesson: AW.lessons[id] })));
    }
    palItems = res.slice(0, 60); palSel = 0;
    palRes.innerHTML = palItems.length ? palItems.map((r, i) => r.ex
      ? `<div class="pal-item ${i === 0 ? 'on' : ''}" data-i="${i}"><span class="n">#${r.ex.n}</span><div><div class="s">${sentenceHTML(r.ex)}</div><div class="meta"><span>${esc(r.ex.tr)}</span><span class="ar">${r.ex.h}</span></div></div></div>`
      : `<div class="pal-item ${i === 0 ? 'on' : ''}" data-i="${i}"><span class="n">§</span><div><div class="s" style="color:var(--accent)">${r.lesson.ar}</div><div class="meta"><span>${esc(r.lesson.en)}</span><span>lesson</span></div></div></div>`).join('')
      : `<div class="pal-empty">Nothing found. Try a number between 1 and ${N}.</div>`;
    palRes.querySelectorAll('.pal-item').forEach(el => {
      el.onclick = () => go(+el.dataset.i);
      el.onmousemove = () => { if (palSel !== +el.dataset.i) { palSel = +el.dataset.i; markPal(); } };
    });
  }
  function markPal() { palRes.querySelectorAll('.pal-item').forEach((el, i) => el.classList.toggle('on', i === palSel)); const on = palRes.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' }); }
  function go(i) { const r = palItems[i]; if (!r) return; closePalette(); location.hash = r.ex ? '#/e/' + r.ex.n : '#/l/' + r.lesson.id; }
  palIn.oninput = drawPal;
  palIn.onkeydown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); markPal(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); markPal(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(palSel); }
    else if (e.key === 'Escape') closePalette();
  };
  pal.onclick = e => { if (e.target === pal) closePalette(); };
  $('#searchBtn').onclick = openPalette;

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.hidden ? openPalette() : closePalette(); return; }
    if (!pal.hidden) return;
    if (!settings.hidden) { if (e.key === 'Escape') settings.hidden = true; return; }
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const m = location.hash.match(/^#\/e\/(\d+)/); const n = m ? +m[1] : 0;
    if (e.key === '/') { e.preventDefault(); openPalette(); }
    else if (e.key === 'p' || e.key === 'P') $('#practiceBtn').click();
    else if (n && e.key === 'ArrowRight' && n < N) location.hash = '#/e/' + (n + 1);
    else if (n && e.key === 'ArrowLeft' && n > 1) location.hash = '#/e/' + (n - 1);
    else if (n && (e.key === 'r' || e.key === 'R')) revealAll();
    else if (n && (e.key === 'm' || e.key === 'M')) toggleLearned(n);
    else if (n && (e.key === 'l' || e.key === 'L')) setRoles(!showRoles);
    else if (e.key === 'b' || e.key === 'B') setLevel(level === 'beginner' ? 'advanced' : 'beginner');
  });

  route();
})();
