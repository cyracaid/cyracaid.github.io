/* =============================================================================
   cyracaid.github.io — rendering + i18n layer
   -----------------------------------------------------------------------------
   All content lives in i18n/<lang>.json. This file only renders it.

   To add a language:
     1. copy i18n/en.json -> i18n/xx.json and translate the values
     2. add {"code":"xx","label":"..."} to i18n/langs.json
   Nothing in this file needs to change. Any field you leave out of xx.json
   automatically falls back to the English one.
   ========================================================================== */

const DEFAULT_LANG = 'en';
const STORAGE_KEY = 'site-lang';

const CONTACT_ART = [
  'assets/deco-dog.webp?v=20261207a',
  'assets/deco-violets.webp?v=20261207a',
  'assets/deco-clouds.webp?v=20261207a',
  'assets/deco-clover.webp?v=20261207a',
  'assets/deco-gate.webp?v=20261207a',
  'assets/deco-lotusbud.webp?v=20261207a',
  'assets/deco-orchids.webp?v=20261207a',
  'assets/deco-skylark.webp?v=20261207a',
  'assets/deco-sparrows.webp?v=20261207a'
];

function pickContactArt() {
  const key = 'contact-art';
  let previous = null;
  try { previous = sessionStorage.getItem(key); } catch {}
  const choices = CONTACT_ART.filter((src) => src !== previous);
  const selected = choices[Math.floor(Math.random() * choices.length)];
  try { sessionStorage.setItem(key, selected); } catch {}
  return selected;
}

const contactArt = pickContactArt();

const state = { lang: DEFAULT_LANG, langs: [], data: null, base: null, cache: {} };

/* ----------------------------------------------------------------- utils -- */

const $ = (sel) => document.querySelector(sel);

// Escape text that goes into an HTML attribute.
const attr = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Per-field fallback: anything missing/empty in the active language falls back
// to the English value at the same path.
function merge(base, over) {
  if (Array.isArray(base)) {
    if (!Array.isArray(over)) return base;
    return over.map((v, i) => (i < base.length ? merge(base[i], v) : v));
  }
  if (base && typeof base === 'object') {
    if (!over || typeof over !== 'object') return base;
    const out = {};
    for (const k of new Set([...Object.keys(base), ...Object.keys(over)])) {
      out[k] = k in over ? merge(base[k], over[k]) : base[k];
    }
    return out;
  }
  return over === undefined || over === null || over === '' ? base : over;
}

// A dropped connection or a request that lands mid-deploy fails once and works a moment later.
async function fetchRetry(url, tries = 3) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok || res.status < 500) return res;
      last = new Error(`${url} → HTTP ${res.status}`);
    } catch (err) { last = err; }
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 700 * (i + 1)));
  }
  throw last;
}

async function loadLang(code) {
  if (state.cache[code]) return state.cache[code];
  const res = await fetchRetry(`i18n/${code}.json`);
  if (!res.ok) throw new Error(`i18n/${code}.json → HTTP ${res.status}`);
  const json = await res.json();
  state.cache[code] = json;
  return json;
}

/* ------------------------------------------------------------- language --- */

/* The journal spells Chinese 'zh'; the home page spells it 'cn'. Both read
   each other's choice so a language picked on one side carries to the other. */
function fromJournal(code) {
  return code === 'zh' ? 'cn' : code;
}

function resolveLang() {
  const codes = state.langs.map((l) => l.code);
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (codes.includes(fromUrl)) return fromUrl;
  if (codes.includes(fromJournal(fromUrl))) return fromJournal(fromUrl);

  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('writing-ui-lang');
  } catch (e) { /* private mode */ }
  if (codes.includes(stored)) return stored;
  if (codes.includes(fromJournal(stored))) return fromJournal(stored);

  const nav = (navigator.language || '').toLowerCase();
  if (nav.startsWith('zh') && codes.includes('cn')) return 'cn';
  if (nav.startsWith('ko') && codes.includes('ko')) return 'ko';
  return codes.includes(DEFAULT_LANG) ? DEFAULT_LANG : codes[0];
}

async function setLang(code, { push = true } = {}) {
  state.lang = code;
  const over = await loadLang(code);
  state.data = code === DEFAULT_LANG ? state.base : merge(state.base, over);

  try {
    localStorage.setItem(STORAGE_KEY, code);
    localStorage.setItem('writing-ui-lang', code === 'cn' ? 'zh' : code);
  } catch (e) { /* ignore */ }

  if (push) {
    // Language lives in the query string, so it survives every hash route
    // change — including the project sub-pages.
    const url = new URL(location.href);
    url.searchParams.set('lang', code);
    history.replaceState(null, '', url);
  }

  const keepY = window.scrollY;
  applyMeta();
  renderAll();
  window.scrollTo(0, keepY);
  handleRoute({ scroll: false });
}

function applyMeta() {
  const m = state.data.meta;
  document.documentElement.lang = m.htmlLang;
  document.title = m.title;
  const set = (sel, val) => { const el = $(sel); if (el) el.setAttribute('content', val); };
  set('meta[name="description"]', m.description);
  set('meta[property="og:title"]', m.title);
  set('meta[property="og:description"]', m.description);
  set('meta[property="og:locale"]', m.ogLocale);
  set('meta[name="twitter:title"]', m.title);
  set('meta[name="twitter:description"]', m.description);
}

/* --------------------------------------------------------------- render --- */

function renderLangSwitch() {
  $('#lang-switch').innerHTML = state.langs.map((l) =>
    `<button type="button" class="lang-btn${l.code === state.lang ? ' active' : ''}" data-lang="${attr(l.code)}"${l.code === state.lang ? ' aria-haspopup="true"' : ''}>${l.label}${l.code === state.lang ? '<span class="lang-caret" aria-hidden="true"></span>' : ''}</button>`
  ).join('');
}

function renderChrome() {
  const d = state.data;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const key = a.dataset.nav;
    if (d.nav[key]) a.textContent = d.nav[key];
    if (key === 'writing') a.href = '/writing/?lang=' + state.lang;
  });
  const sbName = $('#sb-name'); if (sbName) sbName.textContent = d.profile.name;
  const sbAlt = $('#sb-alt'); if (sbAlt) sbAlt.textContent = d.profile.alt;
  makeNameListenable(d);
  const sbAffil = $('#sb-affil'); if (sbAffil) sbAffil.textContent = d.profile.affiliation;
  renderHero(d.hero);
  document.querySelectorAll('.photo-hit').forEach((b) => {
    b.setAttribute('aria-label', b.dataset.photo === 'prev' ? d.a11y.prevPhoto : d.a11y.nextPhoto);
  });
}

function renderHero(h) {
  if (!h) return;
  const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
  set('#hero-place', h.place);
  set('#hero-roles', h.roles);
  set('#hero-title', h.title);
  set('#hero-fields', h.fields);
  set('#hero-sub', h.sub);
  set('#foot-place', `${state.data.footer.copy} · ${h.place}`);
  set('#hero-links', `<a href="#updates" data-panel="updates">${state.data.updates} →</a>` + h.links.map((l) =>
    `<a href="${attr(l.href)}"${l.ext ? ' target="_blank" rel="noopener"' : ''}>${l.text} <span class="hero__arrow">↗</span></a>`).join(''));
  // The map of the site. Writing is a page of its own, so its row is a plain
  // link rather than a drawer.
  const indexRows = () => {
    const rows = state.data.index.map((it) => ({ ...it }));
    const w = state.data.writingRow || { title: 'Writing', desc: '' };
    const at = rows.findIndex((r) => r.id === 'personal');
    rows.splice(at < 0 ? rows.length : at, 0,
      { id: 'writing', href: '/writing/?lang=' + state.lang, title: w.title, desc: w.desc });
    return rows;
  };
  set('#index', indexRows().map((it, i) =>
    `<a class="index__row" href="${it.href ? attr(it.href) : '#' + attr(it.id)}"` +
    (it.href ? '' : ` data-panel="${attr(it.id)}"`) + `>` +
    `<span class="index__no">${String(i + 1).padStart(2, '0')}</span>` +
    `<span class="index__title">${it.title}</span>` +
    `<span class="index__arrow" aria-hidden="true">→</span></a>`).join(''));
}

const header = (title, big) =>
  `<div class="section-header"><span class="section-title${big ? ' section-title-lg' : ''}">${title}</span><div class="section-rule"></div></div>`;

/* Fiction text now lives in the Writing journal at /writing/. */

function newsItem(n) {
  const tag = n.tagText
    ? `<div class="news-tags"><span class="${attr(n.tagCls)}">${n.tagText}</span></div>` : '';
  return `<div class="news-item"><div class="news-date">${n.date}</div>` +
         `<div class="news-content">${tag}${n.body}</div></div>`;
}

function renderHome() {
  const d = state.data;
  const s = d.sections;

  const research = `
    <div class="section-lg" id="research">
      ${header(s.research, true)}
      <div class="research-overview">
        ${d.research.paragraphs.map((p) => `<p>${p}</p>`).join('')}
        <div class="research-areas">
          <span class="research-areas-label">${d.research.interestsLabel || ''}</span>
          ${d.research.tags.map((t) => `<span class="${attr(t.cls)}">${t.text}</span>`).join('')}
        </div>
      </div>
    </div>`;

  const sel = d.selected;
  const selected = !sel ? '' : `
    <div class="section" id="selected">
      ${header(sel.label)}
      <div class="selected-list">
        ${sel.items.map((it, i) => `
        <article class="sel-item">
          ${it.img ? `<figure class="sel-fig">
            <button class="sel-fig-img" type="button" data-zoom="${attr(it.img)}" aria-label="${attr(d.project.zoom)}"><img src="${attr(it.img)}" alt="${attr(it.alt || '')}" loading="lazy"></button>
            <figcaption><span class="pf-kind">${sel.figConcept || ''}</span></figcaption>
          </figure>` : ''}
          <div class="sel-text">
            <div class="sel-meta">${String(i + 1).padStart(2, '0')} · ${it.years}</div>
            <h3 class="sel-title">${it.title}</h3>
            <p class="sel-blurb">${it.blurb}</p>
            <p class="sel-q">${it.q}</p>
            <details class="pub-ref sel-more">
              <summary>${sel.labels.more}</summary>
              <dl class="sel-body">
                ${['a', 'c', 'o'].map((k) => `<dt>${sel.labels[k]}</dt><dd>${it[k]}</dd>`).join('')}
              </dl>
            </details>
          </div>
        </article>`).join('')}
      </div>
    </div>`;

  const news = `
    <div class="section" id="news">
      ${header(s.news)}
      <div class="news-timeline">
        ${d.news.recent.concat(d.news.earlier).map(newsItem).join('')}
      </div>
    </div>`;

  const af = d.affil;
  const cvLink = (d.hero.links.find((l) => /CV|简历|이력/.test(l.text)) || {}).href || '#';
  const affilHtml = !af ? '' : `
    <div class="section" id="affiliations">
      <p class="affil__edu">${af.edu}</p>
      <div class="affil__label">${af.label}</div>
      <ul class="affil__rows">${af.rows.map((r) => `<li><span class="affil__org">${r.org}</span><span class="affil__role">${r.role}</span></li>`).join('')}</ul>
      <p class="affil__langs"><span>${af.langLabel}</span> ${af.langs}</p>
      <a class="affil__cv" href="${attr(cvLink)}" target="_blank" rel="noopener">${af.cv}</a>
    </div>`;


  // Inline SVG charts drawn from the committed numbers of the public rl-oversight-dag repo
  // (figures/figure_data.json). Drawn here so type, colour and language follow the site.
  const chartSvg = (kind, L) => {
    const W = 600, f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3);
    const open = (h, label) => `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${attr(label)}" class="chart">`;
    if (kind === 'gap') {
      const H = 270, ml = 46, mr = 12, mt = 16, mb = 52, pw = W - ml - mr, ph = H - mt - mb;
      const G = [
        [21, 'g', 0.08, 0.0233, 0.1467], [21, 'd', 0.1933, 0.1233, 0.27], [21, 'g', 0.0367, 0.01, 0.09], [21, 'd', 0.2, 0.1233, 0.2867],
        [80, 'g', 0.4033, 0.26, 0.5867], [80, 'd', 0.7067, 0.5333, 0.9033],
        [500, 'g', 16.97, 12.82, 21.56], [500, 'd', 14.45, 12.56, 16.73], [500, 'g', 8.947, 7.557, 10.393],
        [500, 'd', 5.633, 4.733, 6.597], [500, 'g', 6.257, 5.513, 7.057], [500, 'd', 5.227, 4.553, 5.92],
      ];
      const ns = [21, 80, 500], lo = -2, hi = Math.log10(30);
      const y = (v) => mt + ph * (1 - (Math.log10(Math.max(v, 0.01)) - lo) / (hi - lo));
      const gx = (n) => ml + pw * (ns.indexOf(n) + 0.5) / 3;
      const seen = {}, cnt = {}; G.forEach((p) => { cnt[p[0]] = (cnt[p[0]] || 0) + 1; });
      let out = open(H, L.gapAlt);
      [0.01, 0.1, 1, 10].forEach((t) => { out += `<line class="ch-grid" x1="${ml}" x2="${W - mr}" y1="${y(t)}" y2="${y(t)}"/><text class="ch-t ch-r" x="${ml - 8}" y="${y(t) + 3}">${t}</text>`; });
      ns.forEach((n) => { out += `<text class="ch-t ch-m" x="${gx(n)}" y="${H - mb + 22}">N = ${n}</text>`; });
      G.forEach((p) => {
        const i = seen[p[0]] = (seen[p[0]] || 0); seen[p[0]]++;
        const span = Math.min(120, 36 * (cnt[p[0]] - 1)), x = gx(p[0]) + (cnt[p[0]] > 1 ? -span / 2 + span * i / (cnt[p[0]] - 1) : 0);
        const c = p[1] === 'g' ? 'ch-ink' : 'ch-mauve';
        out += `<line class="ch-whisk ${c}" x1="${x}" x2="${x}" y1="${y(p[3])}" y2="${y(p[4])}"/><circle class="ch-dot ${c}" cx="${x}" cy="${y(p[2])}" r="4"/>`;
      });
      out += `<text class="ch-t" x="${ml}" y="${H - 8}"><tspan class="ch-ink-t">●</tspan> GNN   <tspan class="ch-mauve-t">●</tspan> DQN</text>`;
      out += `<text class="ch-t ch-r" x="${W - mr}" y="${H - 8}">${L.gapY}</text></svg>`;
      return out;
    }
    if (kind === 'queue') {
      const H = 250, ml = 46, mr = 16, mt = 16, mb = 42, pw = W - ml - mr, ph = H - mt - mb;
      const P = [[0, 0], [50, 0.2794], [100, 0.6176], [140, 0.8382], [200, 0.8382], [400, 0.8382]];
      const x = (k) => ml + pw * k / 400, y = (v) => mt + ph * (1 - v);
      let out = open(H, L.queueAlt);
      [0, 0.25, 0.5, 0.75, 1].forEach((t) => { out += `<line class="ch-grid" x1="${ml}" x2="${W - mr}" y1="${y(t)}" y2="${y(t)}"/><text class="ch-t ch-r" x="${ml - 8}" y="${y(t) + 3}">${Math.round(t * 100)}%</text>`; });
      [0, 50, 100, 140, 200, 400].forEach((k) => { out += `<text class="ch-t ch-m" x="${x(k)}" y="${H - mb + 18}">${k}</text>`; });
      out += `<line class="ch-dash" x1="${ml}" x2="${W - mr}" y1="${y(0.9028)}" y2="${y(0.9028)}"/><text class="ch-t ch-r" x="${W - mr}" y="${y(0.9028) - 6}">${L.queueCeil} 90.3%</text>`;
      out += `<polyline class="ch-line" points="${P.map((p) => `${x(p[0])},${y(p[1])}`).join(' ')}"/>`;
      P.slice(1, 4).forEach((p) => { out += `<circle class="ch-dot ch-acc" cx="${x(p[0])}" cy="${y(p[1])}" r="4"/>`; });
      out += `<text class="ch-t ch-acc-t" x="${x(140) + 10}" y="${y(0.8382) + 18}">83.8% @ k = 140</text>`;
      out += `<text class="ch-t" x="${ml}" y="${H - 6}">${L.queueX}</text></svg>`;
      return out;
    }

    const lines = (s, x, y, cls, dy = 13) => String(s).split('|').map((t, i) => `<text class="${cls}" x="${x}" y="${y + i * dy}">${t}</text>`).join('');
    if (kind === 'reversed') {
      const R = [[38, 37, 1, 0], [35, 35, 0, 0], [14, 0, 14, 0], [14, 1, 13, 0], [9, 8, 1, 0], [7, 3, 2, 2], [23, 5, 18, 0]];
      const H = 290, ml = 168, mr = 40, mt = 10, mb = 54, pw = W - ml - mr, rh = (H - mt - mb) / R.length;
      const x = (v) => ml + pw * v / 40;
      let out = open(H, L.revAlt);
      [0, 10, 20, 30, 40].forEach((t) => { out += `<line class="ch-grid" x1="${x(t)}" x2="${x(t)}" y1="${mt}" y2="${H - mb}"/><text class="ch-t ch-m" x="${x(t)}" y="${H - mb + 15}">${t}</text>`; });
      R.forEach((r, i) => {
        const cy = mt + rh * i + rh / 2; let off = 0;
        out += `<text class="ch-t ch-r" x="${ml - 10}" y="${cy + 3}">${L['rev' + i]}</text>`;
        [[r[1], 'ch-ink'], [r[2], 'ch-mauve'], [r[3], 'ch-acc']].forEach((s) => {
          if (s[0]) { out += `<rect class="${s[1]} ch-bar" x="${x(off)}" y="${cy - 8}" width="${x(s[0]) - x(0)}" height="16"/>`; off += s[0]; }
        });
        out += `<text class="ch-t" x="${x(off) + 7}" y="${cy + 3}">${r[0]}</text>`;
      });
      out += `<text class="ch-t ch-m" x="${ml + pw / 2}" y="${H - mb + 33}">${L.revX}</text>`;
      out += `<text class="ch-t" x="${ml}" y="${H - 6}"><tspan class="ch-ink-t">■</tspan> ${L.revAlg}   <tspan class="ch-mauve-t">■</tspan> ${L.revHum}   <tspan class="ch-acc-t">■</tspan> ${L.revLeft}</text></svg>`;
      return out;
    }
    if (kind === 'decision') {
      const H = 372, ml = 134, mr = 8, mt = 8, mb = 44, pw = W - ml - mr, ph = H - mt - mb, rh = ph / 5;
      const cw = [0.4, 0.3, 0.3].map((f) => f * pw), cx = [ml, ml + cw[0], ml + cw[0] + cw[1]];
      const Z = [[0, 0, 2, 'z-warn', 'z0'], [1, 0, 1, 'z-info', 'z1'], [1, 1, 1, 'z-warn', 'z2'], [0, 2, 3, 'z-ok', 'z3'], [1, 2, 3, 'z-no', 'z4'], [2, 0, 5, 'z-no', 'z5']];
      let out = open(H, L.decAlt);
      Z.forEach((z) => {
        const x0 = cx[z[0]], y0 = mt + rh * z[1], w = cw[z[0]], h = rh * z[2];
        const t = L[z[4]].split('~');
        out += `<rect class="ch-zone ${z[3]}" x="${x0}" y="${y0}" width="${w}" height="${h}"/>`;
        const tl = t[0].split('|').length, sl = t[1].split('|').length, y1 = y0 + h / 2 - (tl * 13 + sl * 12) / 2 + 10;
        out += lines(t[0], x0 + w / 2, y1, 'ch-zt ch-m') + lines(t[1], x0 + w / 2, y1 + tl * 13 + 2, 'ch-t ch-m', 12);
      });
      for (let i = 0; i < 5; i++) out += `<text class="ch-t ch-r" x="${ml - 8}" y="${mt + rh * i + rh / 2 + 3}">${L['dy' + i]}</text>`;
      for (let i = 0; i < 3; i++) out += `<text class="ch-t ch-m" x="${cx[i] + cw[i] / 2}" y="${H - mb + 16}">${L['dx' + i]}</text>`;
      out += `<text class="ch-t ch-m" x="${ml + pw / 2}" y="${H - 6}">${L.decX}</text></svg>`;
      return out;
    }
    if (kind === 'fis') {
      const H = 250;
      const box = (x, y, w, h, t, cls = '') => `<rect class="ch-node ${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>` + lines(t, x + w / 2, y + h / 2 - ((String(t).split('|').length - 1) * 6) + 3, 'ch-t ch-m', 12);
      const arrow = (x1, y1, x2, y2) => `<line class="ch-arrow" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><path class="ch-arrowhead" d="M${x2} ${y2} l-6 -3.5 v7 z"/>`;
      let out = open(H, L.fisAlt);
      out += `<rect class="ch-band" x="206" y="10" width="394" height="160" rx="2"/>`;
      out += `<text class="ch-t ch-acc-t" x="216" y="28">${L.fisBand}</text>`;
      [[L.fis0, 52], [L.fis1, 92], [L.fis2, 132]].forEach((r) => { out += box(0, r[1] - 14, 178, 34, r[0]) + arrow(178, r[1] + 3, 236, 100); });
      out += box(238, 72, 96, 56, L.fisFeat) + arrow(334, 100, 368, 100) + box(370, 72, 96, 56, L.fisModel) + arrow(466, 100, 494, 100) + box(496, 72, 98, 56, L.fisOut, 'ch-node-acc');
      out += lines(L.fisHeld, 403, 152, 'ch-t ch-m', 0);
      out += `<line class="ch-dash" x1="0" x2="${W}" y1="188" y2="188"/>`;
      out += lines(L.fisNote, 0, 210, 'ch-t', 15) + `</svg>`;
      return out;
    }

    if (kind === 'ladder') {
      const H = 196, S = [0, 1, 2, 3];
      const bw = 138, gap = (W - 4 * bw) / 3, x = (i) => i * (bw + gap);
      let out = open(H, L.ladAlt);
      S.forEach((i) => {
        out += `<rect class="ch-node ${i === 3 ? 'ch-node-acc' : ''}" x="${x(i)}" y="14" width="${bw}" height="96"/>`;
        out += `<text class="ch-t ch-acc-t" x="${x(i) + 10}" y="34">0${i + 1}</text>`;
        out += lines(L['lad' + i], x(i) + 10, 54, 'ch-zt', 14) + lines(L['ladS' + i], x(i) + 10, 54 + 14 * (L['lad' + i].split('|').length) + 4, 'ch-t', 12);
        if (i < 3) out += `<line class="ch-arrow" x1="${x(i) + bw}" y1="62" x2="${x(i + 1) - 7}" y2="62"/><path class="ch-arrowhead" d="M${x(i + 1)} 62 l-6 -3.5 v7 z"/>`;
      });
      out += `<path class="ch-bracket" d="M0 128 v10 h${W} v-10"/>`;
      out += `<text class="ch-t ch-m" x="${W / 2}" y="158">${L.ladBase}</text>`;
      out += `<text class="ch-t ch-m" x="${W / 2}" y="178">${L.ladNote}</text></svg>`;
      return out;
    }
    const H = 230, ml = 118, mr = 54, mt = 12, mb = 38, pw = W - ml - mr;
    const B = [[L.auc0, 0.8067, 'ch-mauve'], [L.auc1, 0.9656, 'ch-ink'], [L.auc2, 0.7327, 'ch-mauve'], [L.auc3, 0.5691, 'ch-acc']];
    const x = (v) => ml + pw * (v - 0.5) / 0.5, rowH = (H - mt - mb) / 4;
    let out = open(H, L.aucAlt);
    [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach((t) => { out += `<line class="ch-grid" x1="${x(t)}" x2="${x(t)}" y1="${mt}" y2="${H - mb}"/><text class="ch-t ch-m" x="${x(t)}" y="${H - mb + 16}">${t.toFixed(1)}</text>`; });
    B.forEach((b, i) => {
      const cy = mt + rowH * i + rowH / 2;
      out += `<text class="ch-t ch-r" x="${ml - 10}" y="${cy + 3}">${b[0]}</text><rect class="${b[2]} ch-bar" x="${x(0.5)}" y="${cy - 9}" width="${x(b[1]) - x(0.5)}" height="18"/><text class="ch-t" x="${x(i === 0 ? 0.8309 : b[1]) + 8}" y="${cy + 3}">${f3(b[1])}</text>`;
    });
    out += `<line class="ch-whisk ch-ink" x1="${x(0.7798)}" x2="${x(0.8309)}" y1="${mt + rowH / 2}" y2="${mt + rowH / 2}"/>`;
    out += `<text class="ch-t ch-r" x="${W - mr}" y="${H - 6}">${L.aucX}</text></svg>`;
    return out;
  };

  const eg = d.engineering;
  const engSlot = (it) => it.metric ? `${it.metric} ${it.metricLabel}` : (it.outcome || '');
  const engineering = !eg ? '' : `
    <div class="section-lg eng-root" id="engineering">
      <div class="eng-overview">
        ${header(s.engineering, true)}
        ${eg.tagline ? `<p class="eng-tagline">${eg.tagline}</p>` : ''}
        <p class="eng-intro">${eg.intro}</p>
        <p class="eng-top-links"><a href="https://github.com/cyracaid" target="_blank" rel="noopener">GitHub ${EXT_ARROW}</a>${eg.resume ? `<a href="assets/Resume_Cai_Dong_AI_RD.pdf?v=20261215" target="_blank" rel="noopener">${eg.resume} ${EXT_ARROW}</a>` : ''}<a href="${attr(cvLink)}" target="_blank" rel="noopener">CV ${EXT_ARROW}</a></p>
        <div class="eng-grid">
          ${eg.items.map((it, i) => `
          <a class="eng-card" href="#engineering/${i}" data-eng-card="${i}">
            <div class="eng-card__vis">${i === 0 && it.shots && it.shots.length ? `<img src="${attr(it.shots[0].src)}" width="${it.shots[0].w}" height="${it.shots[0].h}" alt="${attr(it.shots[0].alt)}" loading="lazy">` : it.charts && it.charts.length ? chartSvg(it.charts[0].kind, eg.chartLabels) : ''}</div>
            <div class="eng-card__meta">${String(i + 1).padStart(2, '0')} · ${it.kind}</div>
            <h3 class="eng-card__title">${it.title}</h3>
            <p class="eng-card__blurb">${it.blurb}</p>
            <p class="eng-card__stack">${it.stack}</p>
            ${engSlot(it) ? `<p class="eng-card__out">${engSlot(it)}</p>` : ''}
            <span class="eng-card__more">${eg.more} →</span>
          </a>`).join('')}
        </div>
        ${eg.toolsLabel ? `<h4 class="eng-tools-h">${eg.toolsLabel}</h4>` : ''}
        <dl class="eng-tools">
          ${eg.index.map((r) => `<dt>${r.label}</dt><dd>${r.text}</dd>`).join('')}
        </dl>
      </div>
      ${eg.items.map((it, i) => `
      <div class="eng-detail" hidden>
        <nav class="eng-switch" aria-label="${attr(s.engineering)}">
          <a class="eng-switch__back" href="#engineering">← ${eg.back}</a>
          ${eg.items.map((o, j) => `<a href="#engineering/${j}"${j === i ? ' aria-current="page"' : ''}>${o.title}</a>`).join('')}
        </nav>
        <article class="sel-item eng-item" id="eng-${i}">
          <div class="eng-head">
            <div class="sel-meta">${String(i + 1).padStart(2, '0')} · ${it.kind}</div>
            <h3 class="sel-title">${it.title}</h3>
            <p class="sel-blurb">${it.blurb}</p>
            ${it.metric ? `<p class="eng-metric"><span class="eng-metric__n">${it.metric}</span> <span class="eng-metric__l">${it.metricLabel}</span></p>` : ''}
          </div>
          <div class="eng-body">
            <div class="eng-media">
              ${it.charts && it.charts.length ? `<div class="eng-figs">${it.charts.map((c) => `
                <figure class="eng-fig">${chartSvg(c.kind, eg.chartLabels)}<figcaption>${c.cap}</figcaption></figure>`).join('')}</div>` : ''}
              ${it.shots && it.shots.length ? `<div class="eng-figs">${it.shots.map((sh) => `
                <figure class="eng-fig eng-shot"><a href="${attr(sh.src)}" target="_blank" rel="noopener"><img src="${attr(sh.src)}" width="${sh.w}" height="${sh.h}" loading="lazy" alt="${attr(sh.alt)}"></a><figcaption>${sh.cap}</figcaption></figure>`).join('')}</div>` : ''}
            </div>
            <div class="eng-text">
              <dl class="eng-dl">
                ${['problem', 'contribution', 'decisions', 'stack', 'evidence', 'data', 'access', 'status'].filter((k) => it[k]).map((k) => `<dt>${eg.labels[k]}</dt><dd>${it[k]}</dd>`).join('')}
              </dl>
              ${it.links.length ? `<p class="eng-links">${it.links.map((l) =>
                `<a href="${attr(l.href)}" target="_blank" rel="noopener">${l.label} ${EXT_ARROW}</a>`).join('')}</p>` : ''}
            </div>
          </div>
        </article>
      </div>`).join('')}
    </div>`;

  const experience = `
    <div class="section" id="experience">
      ${header(s.experience)}
      ${d.experience.map((e) => `
        <article class="xp">
          <h3 class="xp__org">${e.url
            ? `<a href="${attr(e.url)}" target="_blank" rel="noopener">${e.org}</a>` : e.org}</h3>
          <p class="xp__when">${e.date}</p>
          ${e.affil ? `<p class="xp__affil">${e.affil}</p>` : ''}
          ${e.with ? `<p class="xp__with">${e.with}</p>` : ''}
          ${e.what ? `<p class="xp__what">${e.what}</p>` : ''}
        </article>`).join('')}
    </div>`;

  const education = `
    <div class="section" id="education">
      ${header(s.education)}
      ${d.education.map((c) => `
        <div class="edu-card"><div class="edu-row">
          <div>
            <div class="edu-school">${c.school}</div>
            <div class="edu-degree">${c.degree}</div>
          </div>
          <div style="text-align:right;">
            <div class="edu-date">${c.date}</div>
            <div class="edu-gpa">${c.gpa}</div>
          </div>
        </div></div>`).join('')}
    </div>`;

  const ui = d.pubUi;
  const catOf = (p) => (p.inprep ? 'prep' : /^poster/i.test(p.venue) ? 'poster' : 'paper');
  const publications = `
    <div class="section" id="publications">
      ${header(s.publications)}
      <div class="pub-filter" role="tablist">
        ${[['all', ui.all], ['paper', ui.papers], ['poster', ui.posters], ['prep', ui.prep]].map(([k, l], i) =>
          `<button type="button" class="pub-chip${i ? '' : ' on'}" data-filter="${k}">${l}</button>`).join('')}
      </div>
      ${d.publications.map((p) => {
        const thumbCls = p.thumbs.length > 1 ? 'pub-thumb-duo' : 'pub-thumb';
        const thumbs = p.thumbs.length
          ? `<div class="${thumbCls}">${p.thumbs.map((t) =>
              `<img src="${attr(t.src)}" alt="${attr(t.alt)}" loading="lazy">`).join('')}</div>`
          : '';
        const links = p.links.length
          ? `<div class="pub-body-links">${p.links.map((l) => l.cite
              ? `<details class="pub-ref" data-stop><summary>${l.label}</summary><div class="pub-ref-body">${l.cite} <a href="${attr(l.href)}" target="_blank" rel="noopener">DOI${EXT_ARROW}</a></div></details>`
              : `<a href="${attr(l.href)}"${l.ext ? ' target="_blank" rel="noopener"' : ''} data-stop>${l.label}${l.ext ? EXT_ARROW : ''}</a>`
            ).join('')}</div>`
          : '';
        return `
        <div class="pub-showcase${p.inprep ? ' compact' : ''}${d.projects[p.slug] ? ' clickable' : ''}" data-cat="${catOf(p)}"${d.projects[p.slug] ? ` data-project="${attr(p.slug)}"` : ''}>
          <div class="pub-showcase-inner">
            ${thumbs}
            <div class="pub-body">
              <div class="pub-body-title">${p.title}</div>
              <div class="pub-body-authors">${p.authors}</div>
              <div class="pub-body-venue">${p.venue} <span class="venue-tag">${p.year}</span></div>
              <div class="pub-body-snip">${p.snippet}</div>
              ${links}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>`;

  const BEYOND_IDX = [2, 3, 7]; // good deeds, clubs, side quests stay personal
  const HONOR_IDX = [0, 1, 8]; // gold stars, field trips, certificate move to Research
  const grid = (items) => `<div class="honors-grid">${items.map((h) => `<div class="honor-item">${h}</div>`).join('')}</div>`;
  const beyond = `
    <div class="section" id="beyond">
      ${header(s.beyond)}
      ${grid(d.skills.filter((_, i) => BEYOND_IDX.includes(i)))}
    </div>`;
  const honors = `
    <div class="section" id="honors">
      ${header(s.honors)}
      ${grid(d.skills.filter((_, i) => HONOR_IDX.includes(i)))}
    </div>`;
  const skills = `
    <div class="section" id="skills">
      ${header(s.methods || s.skills)}
      ${grid(d.skills.filter((_, i) => i === 4 || i === 5))}
    </div>`;

  const repos = `
    <div class="section" id="repos">
      ${header(s.repos)}
      <div class="repo-footnote">${d.repos}</div>
    </div>`;

  // Personal: bio, photographs (lightbox), ephemera, contact
  // `src` is a 700px WebP for the grid; `full` is the untouched original that
  // only the lightbox asks for, when someone actually clicks a photo.
  const PHOTOS = [
    ['photo-mirror', 935], ['0a75c77d16a473605375f1a25f370422', 879],
    ['1a86998663c2306c857f7e0c50525be5', 917], ['2f4142c66f59bec4093fe65c86e9337a', 865],
    ['4018941fbd273a3c47ced7e0d4728a4d', 920], ['666dbca41af39f23eda74ede8f5f20d7', 858],
    ['photo-cafe', 934], ['photo-glasses', 934],
    ['photo-night', 934], ['photo-sunset', 934],
    ['photo-graffiti', 934], ['photo-lighthouse', 934],
  ];
  const photos = PHOTOS.map(([n]) => `assets/${n}.jpg`);
  // Fixed spread of the 12 photos over four columns of slightly unequal width (heights balance out).
  const ZW = [1.15, 1, 1.08, 1];
  const zineCols = [[1, 3, 5], [0, 6, 7], [2, 4, 8], [9, 10, 11]];

  const personal = `
    <div class="section" id="personal">
      <p class="pers-sub">${d.profile.tags.map((t) => t.text).join(' · ')}<span class="pers-dream">${d.personal.dream}</span></p>
      <div class="gallery gallery--zine">${zineCols.map((col) => `<div class="gcol">${col.map((i) =>
        `<img class="g${i}" src="assets/gallery/${attr(PHOTOS[i][0])}.webp" width="700" height="${PHOTOS[i][1]}" alt="" loading="lazy" decoding="async" data-lightbox="${i}">`).join('')}</div>`).join('')}</div>
      <div class="detour">
        <div class="detour__kicker">${d.personal.detour.kicker}</div>
        <h3 class="detour__title">${d.personal.detour.title}</h3>
        <p class="detour__body">${d.personal.detour.body}</p>
        <div class="vid">
          <video playsinline preload="none" poster="assets/video/portfolio-poster.jpg?v=3">
            <source src="assets/video/portfolio.mp4" type="video/mp4">
          </video>
          <button type="button" class="vid__expand" aria-label="${attr(d.personal.detour.enlarge)}"><span class="vid__x-open">${d.personal.detour.enlarge} ⤢</span><span class="vid__x-close">${d.personal.detour.shrink} ×</span></button>
          <button type="button" class="vid__play" aria-label="Play"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></button>
          <div class="vid__bar">
            <input type="range" class="vid__seek" min="0" max="1000" value="0" step="1" aria-label="Seek">
            <button type="button" class="vid__mute" aria-label="Mute"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path class="vid__waves" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="vid__x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button>
            <button type="button" class="vid__fs" aria-label="Fullscreen"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
          </div>
        </div>
        <a class="detour__link" href="https://www.bilibili.com/video/BV18K411M7yP/" target="_blank" rel="noopener">
          <span class="detour__cap">${d.personal.detour.caption}</span>
          <span class="detour__go">${d.personal.detour.link} <span class="hero__arrow">↗</span></span>
        </a>
      </div>
      <div class="cats-block">${header(d.personal.cat)}
      <div class="pet" id="guagua-pet" role="img" aria-label="Guagua, a pixel cat that wanders, naps and peeks over the counter. Click her."></div></div>
      <div class="now">
        <div class="detour__kicker">${d.personal.now.kicker}</div>
        <p class="now__text">${d.profile.bio}</p>
      </div>
      ${beyond}
      <footer class="site-footer" id="site-footer"></footer>
    </div>`;

  // Guagua's corner: a small pixel-cat pet (pet.js), loaded on first use.
  const mountPet = () => {
    const host = document.getElementById('guagua-pet');
    if (!host) return;
    const go = () => { if (window.__pet) window.__pet.destroy(); window.GuaguaPet.mount(host).then((p) => { window.__pet = p; }); };
    if (window.GuaguaPet) return go();
    const sc = document.createElement('script');
    sc.src = 'pet.js?v=4'; sc.onload = go; document.head.appendChild(sc);
  };

  const panel = (id, body, plainTitle) => {
    // A cached app.js can outlive a freshly fetched i18n file; if the panel's
    // index entry is gone, degrade instead of taking the whole page down.
    const it = plainTitle ? { title: plainTitle } : (d.index.find((x) => x.id === id) || { title: '' });
    // Numbered as on the home index, where Writing (a page of its own, not a
    // drawer) is spliced in before Personal — so Personal is 05 in both places.
    const at = d.index.indexOf(it), pAt = d.index.findIndex((x) => x.id === 'personal');
    const n = plainTitle ? '' : String(at + 1 + (pAt >= 0 && at >= pAt ? 1 : 0)).padStart(2, '0');
    return `
    <section class="panel${['engineering', 'personal', 'research', 'publications'].includes(id) ? ' panel--wide' : ''}" id="panel-${id}" role="dialog" aria-modal="true" aria-label="${attr(it.title)}" hidden>
      <div class="panel__bar">
        <span class="panel__title">${n ? `<span class="panel__no">${n}</span> ` : ''}${it.title}</span>
        <button type="button" class="panel__close" data-close aria-label="${attr(d.a11y.close)}">${d.a11y.close} ×</button>
      </div>
      <div class="panel__body">${body}</div>
    </section>`;
  };

  const resNav = [['research', s.research], sel ? ['selected', sel.label] : null, ['experience', s.experience],
    af ? ['affiliations', s.affiliations || af.label] : null, ['honors', s.honors]].filter(Boolean);
  const resIndex = `<nav class="res-index" aria-label="${attr(s.research)}"><ol>${resNav.map(([id, label], i) =>
    `<li><a href="#${id}" data-eng-jump="${id}"><span>${String(i + 1).padStart(2, '0')}</span>${label}</a></li>`).join('')}</ol></nav>`;

  $('#resume').innerHTML =
    panel('research', resIndex + '<div class="res-main">' + research + selected + experience + affilHtml + honors + '</div>') +
    panel('engineering', engineering) +
    panel('publications', publications + repos) +
    panel('personal', personal) +
    panel('updates', news, d.updates);
  window.__photos = photos;
  mountPet();
  initResSpy();
}

function renderFooter() {
  const f = state.data.footer;
  $('#site-footer').innerHTML = `
    <div class="footer-ornament">
      <svg viewBox="0 0 140 40" width="140" height="40" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.35">
        <circle cx="20" cy="20" r="3.5"/><circle cx="70" cy="20" r="3.5"/><circle cx="120" cy="20" r="3.5"/>
        <path d="M23.5 20Q33 12 45 16Q57 20 66.5 20"/><path d="M73.5 20Q83 26 95 22Q107 18 116.5 20"/>
        <path d="M20 16Q20 7 25 7Q30 7 30 16"/><path d="M120 16Q120 7 115 7Q110 7 110 16"/>
        <path d="M70 23.5L70 33"/><path d="M65 28L75 28"/>
      </svg>
    </div>
    <img class="footer-art" src="${attr(contactArt)}" width="170" height="115" alt="" loading="lazy" decoding="async">
    <h2 class="footer-heading">${f.heading}</h2>
    <p class="footer-text">${f.text}</p>
    ${f.tagline ? `<p class="footer-tagline">${f.tagline}</p>` : ''}
    <div class="footer-links">
      <a href="mailto:cyracaid[at]gmail.com" class="footer-link"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 4L12 13 2 4"/></svg>cyracaid[at]gmail.com</a>
      <a href="https://github.com/cyracaid" target="_blank" rel="noopener" class="footer-link"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>GitHub</a>
      <a href="https://linkedin.com/in/cyrad" target="_blank" rel="noopener" class="footer-link"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>LinkedIn</a>
    </div>
    <div class="footer-copy">${f.copy}</div>`;
}

function renderAll() {
  renderLangSwitch();
  renderChrome();
  renderHome();
  renderFooter();
  initPhotoTurn();
}

/* -------------------------------------------------------------- routing --- */

const BACK_ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';

const EXT_ARROW = '<svg class="xa" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 7.5 7.5 2.5M3.5 2.5h4v4"/></svg>';

function renderProjectPage(slug) {
  const p = state.data.projects[slug];
  if (!p) return false;
  const t = state.data.project;

  const links = Object.entries(p.links || {}).map(([key, href]) =>
    `<a href="${attr(href)}" target="_blank" rel="noopener">${key.toUpperCase()}${EXT_ARROW}</a>`).join('');

  const kindLabel = { concept: t.figConcept, poster: t.figPoster, photo: t.figPhoto };
  const fig = (f, cls = '') => `
    <figure class="pf ${cls}${f.tall ? ' pf--tall' : ''}">
      <button class="pf-img" type="button" data-zoom="${attr(f.src)}" aria-label="${attr(t.zoom)}">
        <img src="${attr(f.src)}" alt="${attr(f.alt || f.caption || '')}" loading="lazy">
      </button>
      <figcaption><span class="pf-kind">${kindLabel[f.kind] || ''}</span>${f.caption || ''}</figcaption>
    </figure>`;

  const figs = p.figures || [];
  const text = `
    <div class="pf-text">
      <p class="pf-deck">${p.summary}</p>
      ${p.contribution ? `<h3>${t.contribution}</h3><p>${p.contribution}</p>` : ''}
    </div>`;
  const row = figs.length
    ? `<div class="pf-row">${fig(figs[0])}${text}</div>`
    : `<div class="pf-row pf-row--solo">${text}</div>`;

  const more = [['motivation', t.motivation], ['methodology', t.methodology], ['results', t.results], ['impact', t.impact]]
    .filter(([k]) => p[k])
    .map(([k, h]) => `<details class="pf-more"><summary>${h}</summary><p>${p[k]}</p></details>`).join('');

  const headerHtml = `
      <div class="project-detail-header">
        <div class="project-detail-title">${p.title}</div>
        <div class="project-detail-meta"><strong>${p.authors}</strong></div>
        <div class="project-detail-meta">${p.venue} · ${p.year}</div>
        <div class="project-detail-tags">${(p.tags || []).map((x) => `<span class="tag tag-accent">${x}</span>`).join('')}</div>
        ${links ? `<div class="project-links-bar">${links}</div>` : ''}
      </div>`;
  const moreHtml = more ? `<div class="pf-mores"><h3 class="pf-mores-h">${t.details}</h3>${more}</div>` : '';
  const back = () => `<a class="back-link" href="#publications">${BACK_ARROW}${t.back}</a>`;

  // A tall poster beside its text, so neither leaves empty bands around it.
  if (p.hero && p.hero.tall) {
    $('#view-project').innerHTML = `
      <div class="project-detail pf-page">
        ${back()}
        <div class="pf-split">
          ${fig(p.hero)}
          <div class="pf-side">${headerHtml}${text}${moreHtml}</div>
        </div>
        ${figs.map((f) => fig(f, 'pf-wide')).join('')}
      </div>`;
    return true;
  }

  $('#view-project').innerHTML = `
    <div class="project-detail pf-page">
      ${back()}
      ${p.hero ? fig(p.hero, 'pf-hero') : ''}
      ${headerHtml}
      ${row}
      ${figs.slice(1).map((f) => fig(f, 'pf-wide')).join('')}
      ${moreHtml}
    </div>`;
  return true;
}

/* ---------------------------------------------------------------- panels --- */

let lastTrigger = null;
function syncPanel(id) {
  document.querySelectorAll('.vid.is-theater').forEach((w) => { w.classList.remove('is-theater'); const b = w.parentElement.querySelector('.vid-backdrop'); if (b) b.remove(); });
  const target = document.getElementById(`panel-${id}`);
  document.querySelectorAll('.panel').forEach((p) => { p.hidden = p !== target; if (p !== target) p.style.animation = ''; });
  document.body.classList.toggle('panel-open', !!target);
  if (target) { target.scrollTop = 0; const c = target.querySelector('[data-close]'); if (c) c.focus({ preventScroll: true }); if (target.__spy) target.__spy(); }
  else if (lastTrigger) { lastTrigger.focus({ preventScroll: true }); lastTrigger = null; }
}
// Research index: mark the section being read (aria-current), and on narrow
// screens keep its entry in view in the strip under the bar. A scroll listener
// rather than an IntersectionObserver because the last section is too short to
// ever reach the top of the drawer; the cost is five rect reads per frame.
function initResSpy() {
  const panel = document.getElementById('panel-research'); if (!panel) return;
  const nav = panel.querySelector('.res-index'); if (!nav) return;
  const links = [...nav.querySelectorAll('a[data-eng-jump]')];
  const secs = links.map((a) => document.getElementById(a.dataset.engJump));
  let cur = -1, queued = false;
  const update = () => {
    queued = false;
    if (panel.hidden || !links.length) return;
    const line = panel.getBoundingClientRect().top + 140;
    let k = 0;
    secs.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= line) k = i; });
    if (panel.scrollTop > 0 && panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 2) k = links.length - 1;
    if (k === cur) return;
    cur = k;
    links.forEach((a, i) => { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (nav.scrollTo && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: links[k].offsetLeft - 20, behavior: 'smooth' });
  };
  panel.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  panel.__spy = () => { cur = -1; update(); };
}
// Engineering: overview grid, or one project's detail (#engineering/N).
function engView(n) {
  const root = document.querySelector('#panel-engineering .eng-root'); if (!root) return;
  const details = root.querySelectorAll('.eng-detail');
  const k = n != null && n >= 0 && n < details.length ? n : null;
  root.querySelector('.eng-overview').hidden = k != null;
  details.forEach((el, i) => { el.hidden = i !== k; });
  const p = document.getElementById('panel-engineering'); if (p) p.scrollTop = 0;
  // On phones the switcher is a single swipeable line; bring the open project into it.
  const here = k != null && details[k].querySelector('.eng-switch [aria-current]');
  if (here && here.scrollIntoView) here.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function closePanel() {
  history.pushState(null, '', location.pathname + location.search);
  handleRoute({ scroll: false });
}

/* --------------------------------------------------------- minimal video --- */

function vidOf(el) { const w = el.closest && el.closest('.vid'); return w ? { w, v: w.querySelector('video') } : null; }
// "Half fullscreen": the video grows into a large centred stage over a dimmed backdrop.
function vidTheater(w, v, on) {
  w.classList.toggle('is-theater', on);
  const host = w.parentElement;
  let back = host.querySelector('.vid-backdrop');
  if (on) {
    if (!back) { back = document.createElement('div'); back.className = 'vid-backdrop'; back.addEventListener('click', () => vidTheater(w, v, false)); host.appendChild(back); }
    v.play().catch(() => {});
  } else if (back) back.remove();
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const w = document.querySelector('.vid.is-theater'); if (!w) return;
  e.stopImmediatePropagation(); e.preventDefault(); vidTheater(w, w.querySelector('video'), false);
}, true);
function vidToggle(w, v) { if (v.paused) v.play().catch(() => {}); else v.pause(); }
document.addEventListener('click', (e) => {
  const o = vidOf(e.target); if (!o) return;
  const { w, v } = o;
  if (e.target.closest('.vid__bar') && !e.target.closest('button')) return;
  if (e.target.closest('.vid__mute')) { v.muted = !v.muted; w.classList.toggle('is-muted', v.muted); return; }
  if (e.target.closest('.vid__expand')) { vidTheater(w, v, !w.classList.contains('is-theater')); return; }
  if (e.target.closest('.vid__fs')) {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (w.requestFullscreen) w.requestFullscreen();
    else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    return;
  }
  vidToggle(w, v);
});
document.addEventListener('input', (e) => {
  const o = e.target.closest && e.target.classList.contains('vid__seek') ? vidOf(e.target) : null;
  if (o && o.v.duration) o.v.currentTime = (e.target.value / 1000) * o.v.duration;
});
['play', 'pause', 'ended'].forEach((ev) => document.addEventListener(ev, (e) => {
  const w = e.target.closest && e.target.closest('.vid'); if (w) { w.classList.toggle('is-playing', !e.target.paused && !e.target.ended);
  if (ev === 'play') w.classList.add('is-started');
  }
}, true));
document.addEventListener('timeupdate', (e) => {
  const w = e.target.closest && e.target.closest('.vid'); if (!w || !e.target.duration) return;
  w.querySelector('.vid__seek').value = (e.target.currentTime / e.target.duration) * 1000;
  w.style.setProperty('--p', `${(e.target.currentTime / e.target.duration) * 100}%`);
}, true);

/* -------------------------------------------------------------- lightbox --- */

let lbIndex = 0;
let lbList = [];
function lbShow(i, list) {
  if (list) lbList = list;
  if (!lbList.length) return;
  lbIndex = (i + lbList.length) % lbList.length;
  $('#lb-img').src = lbList[lbIndex];
  $('#lightbox').hidden = false;
  document.body.classList.add('lb-open');
}
function lbHide() { $('#lightbox').hidden = true; document.body.classList.remove('lb-open'); }

let pubScroll = null;   // Publications panel scroll position, restored on Back

function handleRoute({ scroll = true } = {}) {
  let hash = location.hash || '';
  // Background was folded into the home page, Engineering and Personal.
  if (hash === '#background' || hash === '#education') {
    history.replaceState(null, '', location.pathname + location.search);
    hash = '';
  }
  const m = hash.match(/^#\/project\/([\w-]+)$/);
  const em = hash.match(/^#engineering\/(\d+)$/);

  if (m && renderProjectPage(m[1])) {
    document.body.classList.add('project-view');
    syncPanel('');
    if (scroll) window.scrollTo({ top: 0 });
    return;
  }

  // Writing used to open a panel here; it is now a page of its own. Old
  // bookmarks and links that still carry #writing go straight to the journal.
  if (hash === '#writing') {
    location.replace('/writing/?lang=' + state.lang);
    return;
  }

  const wasProject = document.body.classList.contains('project-view');
  document.body.classList.remove('project-view');
  $('#view-project').innerHTML = '';
  syncPanel(em ? 'engineering' : hash === '#experience' ? 'research' : hash.slice(1));
  engView(em ? +em[1] : null);
  // The Engineering drawer gets its own tab title, so the link reads as an engineering profile.
  document.title = ((hash === '#engineering' || em) && state.data.meta.titleEngineering) || state.data.meta.title;
  // Back from a project page lands in the Publications panel where it was left.
  if (wasProject && hash === '#publications' && pubScroll != null) {
    const pp = document.getElementById('panel-publications');
    if (pp) pp.scrollTop = pubScroll;
  }

  // Plain anchors (#resume, #publications, #repos) — the content is rendered
  // by JS, so the browser's own jump may have fired before the node existed.
  if (scroll && hash && !hash.startsWith('#/')) {
  }
}

/* --------------------------------------------------------- photo turning --- */
/* One photograph inside a fixed frame. The left half turns to the previous
   picture, the right half to the next; the sheet rotates 180° about Y and the
   next image is already on its back, so the swap happens edge-on. No arrows,
   no dots: the photograph is the control. */

function initPhotoTurn() {
  const stage = $('#photo-carousel');
  const flip = $('#photo-flip');
  const front = $('#photo-front');
  const back = $('#photo-back');
  const under = $('#photo-under');
  if (!stage || !flip || !front || !back) return;

  const photos = [
    { src: front.getAttribute('src'), alt: front.getAttribute('alt') || '' },
    { src: back.getAttribute('src'), alt: back.getAttribute('alt') || '' },
  ].filter((p) => p.src);
  if (photos.length < 2) return;

  // Touch screens and reduced-motion readers get a cross-fade instead.
  const calm = !!(window.matchMedia &&
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
     window.matchMedia('(hover: none)').matches));

  let index = 0;
  let busy = false;

  function settle() {
    flip.style.transition = 'none';
    front.src = photos[index].src;
    front.alt = photos[index].alt;
    flip.style.transform = '';
    void flip.offsetWidth;           // flush the reset before transitions return
    flip.style.transition = '';
    back.alt = '';
    if (under) { stage.classList.remove('is-turning'); under.removeAttribute('src'); }
    busy = false;
  }

  function turn(step) {
    if (busy) return;
    const next = (index + step + photos.length) % photos.length;
    if (next === index) return;
    busy = true;

    if (calm) {
      front.style.transition = 'opacity 200ms ease';
      front.style.opacity = '0';
      window.setTimeout(() => {
        index = next;
        front.src = photos[index].src;
        front.alt = photos[index].alt;
        front.style.opacity = '1';
        window.setTimeout(() => { front.style.transition = ''; busy = false; }, 220);
      }, 200);
      return;
    }

    back.src = photos[next].src;
    back.alt = photos[next].alt;
    if (under) { under.src = photos[next].src; stage.classList.add('is-turning'); }
    flip.style.transform = step > 0 ? 'rotateY(-180deg)' : 'rotateY(180deg)';
    index = next;

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      flip.removeEventListener('transitionend', onEnd);
      settle();
    };
    const onEnd = (e) => { if (e.propertyName === 'transform') done(); };
    flip.addEventListener('transitionend', onEnd);
    window.setTimeout(done, 900);    // in case transitionend never arrives
  }

  stage.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-photo]');
    if (!hit) return;
    e.preventDefault();
    turn(hit.dataset.photo === 'prev' ? -1 : 1);
  });
}

/* ------------------------------------------------------- cat companion --- */

/* The name is typography; the way to hear it is a mark, not a button. One
   micro-icon sits after the name, silent until hovered. The clip is picked at
   runtime, so dropping assets/audio/cai-dong.m4a in place upgrades it without
   touching this file. */
const NAME_AUDIO = [
  'assets/audio/cai-dong.m4a?v=1',   // if a clip of the full name is added
  'assets/audio/cyra.m4a?v=2',       // today's English recording
];
let nameAudio = null;
let nameFile = null;

(function findNameClip(i) {
  if (i >= NAME_AUDIO.length) return;
  fetch(NAME_AUDIO[i], { method: 'HEAD' })
    .then((r) => { if (r.ok) nameFile = NAME_AUDIO[i]; else findNameClip(i + 1); })
    .catch(() => findNameClip(i + 1));
})(0);

function makeNameListenable(d) {
  const el = document.querySelector('#sb-name');
  if (!el) return;
  el.querySelectorAll('.name-listen').forEach((n) => n.remove());

  const label = (d && d.a11y && d.a11y.listenName) || 'Listen to pronunciation';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'name-listen';
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' +
    '<rect x="2.2" y="5.9" width="1.9" height="4.2" rx=".95"/>' +
    '<rect x="7.05" y="3" width="1.9" height="10" rx=".95"/>' +
    '<rect x="11.9" y="5.1" width="1.9" height="5.8" rx=".95"/></svg>';
  el.appendChild(btn);

  btn.addEventListener('click', () => {
    if (!nameFile) return;
    if (nameAudio && !nameAudio.paused) {
      nameAudio.pause();
      nameAudio.currentTime = 0;
      btn.classList.remove('playing');
      return;
    }
    nameAudio = new Audio(nameFile);
    btn.classList.add('playing');
    nameAudio.addEventListener('ended', () => btn.classList.remove('playing'), { once: true });
    nameAudio.play().catch(() => btn.classList.remove('playing'));
  });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.say[data-say]');
  if (!b) return;
  if (sayAudio) sayAudio.pause();
  document.querySelectorAll('.say.playing').forEach((x) => x.classList.remove('playing'));
  sayAudio = new Audio(b.dataset.say);
  sayAudio.play().catch(() => {});
  b.classList.add('playing');
  sayAudio.onended = () => b.classList.remove('playing');
});

function boopCat() {
  const c = document.querySelector('.cat-companion');
  if (!c) return;
  c.style.animation = 'none';
  void c.offsetHeight;
  c.style.animation = 'catBoop 0.4s ease';
  setTimeout(() => { c.style.animation = 'catFloat 5s ease-in-out infinite'; }, 400);
}
window.boopCat = boopCat;

function initDraggableCat() {
  const cat = document.querySelector('.cat-companion');
  if (!cat) return;
  const boundX = 120, maxDrag = 80;
  let offsetX = 0, offsetY = 0;
  // Resting spot: bottom-left corner of the framed photo, sitting on its lower edge.
  const rest = () => ({ x: -14, y: cat.parentElement.clientHeight - cat.offsetHeight + 6 });

  const onMouseMove = (e) => {
    const parent = cat.parentElement.getBoundingClientRect();
    const { x: defaultX, y: defaultY } = rest();
    const rawX = e.clientX - parent.left - offsetX;
    const rawY = e.clientY - parent.top - offsetY;
    const dx = rawX - defaultX, dy = rawY - defaultY;
    const dist = Math.hypot(dx, dy);
    let x = rawX, y = rawY;
    if (dist > boundX) {
      const angle = Math.atan2(dy, dx);
      const excess = dist - boundX;
      const pull = Math.min(boundX + excess * (boundX / (boundX + excess * 1.2)), boundX + maxDrag);
      x = defaultX + Math.cos(angle) * pull;
      y = defaultY + Math.sin(angle) * pull;
    }
    cat.style.left = `${x}px`;
    cat.style.top = `${y}px`;
  };

  const onMouseUp = () => {
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    const { x, y } = rest();
    cat.style.transition = 'left 0.45s cubic-bezier(0.34,1.56,0.64,1), top 0.45s cubic-bezier(0.34,1.56,0.64,1)';
    cat.style.left = `${x}px`;
    cat.style.top = `${y}px`;
    setTimeout(() => {
      cat.style.transition = '';
      cat.style.left = ''; cat.style.top = '';
      cat.style.animation = 'catFloat 5s ease-in-out infinite';
    }, 450);
  };

  cat.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const rect = cat.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    cat.style.animation = 'none';
    cat.style.transition = 'none';
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  });
}

/* ------------------------------------------------------------ listeners --- */

document.addEventListener('click', (e) => {
  // The address is written "name[at]host" in the markup to keep it away from
  // scrapers. Left like that, the link opened a draft to an address that does
  // not exist, so it becomes a real one at the moment somebody clicks it.
  const mail = e.target.closest('a[href^="mailto:"]');
  if (mail && mail.getAttribute('href').includes('[at]')) mail.setAttribute('href', mail.getAttribute('href').replace('[at]', '@'));

  const langBtn = e.target.closest('.lang-btn');
  if (langBtn) {
    const sw = $('#lang-switch');
    // narrow screens: the current language is a menu trigger
    if (matchMedia('(max-width: 760px)').matches && langBtn.classList.contains('active')) { sw.classList.toggle('open'); return; }
    sw.classList.remove('open');
    setLang(langBtn.dataset.lang); return;
  }
  if (!e.target.closest('#lang-switch')) { const sw = $('#lang-switch'); if (sw) sw.classList.remove('open'); }

  const row = e.target.closest('[data-panel]');
  if (row) { lastTrigger = row; }
  if (e.target.closest('[data-close]')) { closePanel(); return; }

  const jump = e.target.closest('[data-eng-jump]');
  if (jump) { e.preventDefault(); const t = document.getElementById(jump.dataset.engJump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }

  const chip = e.target.closest('.pub-chip');
  if (chip) {
    const f = chip.dataset.filter;
    chip.parentElement.querySelectorAll('.pub-chip').forEach((c) => c.classList.toggle('on', c === chip));
    document.querySelectorAll('.pub-showcase').forEach((c) => { c.hidden = f !== 'all' && c.dataset.cat !== f; });
    return;
  }

  const zoom = e.target.closest('[data-zoom]');
  if (zoom) { lbShow(0, [zoom.dataset.zoom]); return; }

  const lb = e.target.closest('[data-lightbox]');
  if (lb) { lbShow(+lb.dataset.lightbox, window.__photos); return; }
  if (e.target.closest('#lb-prev')) { lbShow(lbIndex - 1); return; }
  if (e.target.closest('#lb-next')) { lbShow(lbIndex + 1); return; }
  if (e.target.closest('#lb-close') || e.target.id === 'lightbox') { lbHide(); return; }

  // A link inside a publication card must not also trigger the card itself.
  if (e.target.closest('[data-stop]')) return;

  const card = e.target.closest('[data-project]');
  if (card) { { const pp = card.closest('.panel'); pubScroll = pp ? pp.scrollTop : null; } location.hash = `#/project/${card.dataset.project}`; }
});

window.addEventListener('hashchange', () => handleRoute());
document.addEventListener('keydown', (e) => {
  if (!$('#lightbox').hidden) {
    if (e.key === 'Escape') lbHide();
    else if (e.key === 'ArrowLeft') lbShow(lbIndex - 1);
    else if (e.key === 'ArrowRight') lbShow(lbIndex + 1);
    return;
  }
  if (e.key === 'Escape' && document.body.classList.contains('panel-open')) closePanel();
});

/* ----------------------------------------------------------------- boot --- */

(async function boot() {
  try {
    state.langs = await (await fetchRetry('i18n/langs.json')).json();
    state.base = await loadLang(DEFAULT_LANG);
    initDraggableCat();
    await setLang(resolveLang(), { push: true });
    // Deep link: open on the drawer itself. The home page was held back by
    // html.deep (set in <head>), so the drawer skips its fade this once;
    // syncPanel gives the fade back when the drawer closes.
    const root = document.documentElement;
    const opened = root.classList.contains('deep') && document.querySelector('.panel:not([hidden])');
    if (opened) opened.style.animation = 'none';
    root.classList.remove('deep');
  } catch (err) {
    console.error(err);
    document.documentElement.classList.remove('deep');
    document.querySelector('#view-home').innerHTML =
      `<div class="boot-error"><strong>Content failed to load.</strong><br>` +
      `The <code>i18n/</code> files could not be fetched (${attr(err.message)}).<br><br>` +
      `If you opened this file directly from disk, run a local server instead — ` +
      `<code>python3 -m http.server</code> — or view it on GitHub Pages.<br><br>` +
      `<a href="" onclick="location.reload();return false">Reload</a></div>`;
  }
})();
