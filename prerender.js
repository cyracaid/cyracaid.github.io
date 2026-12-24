#!/usr/bin/env node
/* =============================================================================
   prerender.js — bakes content into static HTML so nothing depends on JS.
   -----------------------------------------------------------------------------
   Two jobs, both idempotent:

   1. index.html  — renders the English version of the main site (via app.js in
      a headless DOM) and writes that markup back into the page shell. app.js
      still overwrites it on load, so visitors always see live i18n JSON.
   2. writing/<slug>/index.html — compiles each essay's Markdown to HTML and
      writes it into the article body, plus the article head and TOC. The
      reading pages used to be an empty shell until JS ran; now the text is in
      the file, so links open with content, crawlers read it, and no-JS readers
      see the prose.

   Run after editing i18n/en.json or any writing/essays/*.md:
       npm install jsdom          # once
       node prerender.js

   Skipping it is safe for visitors (JS always re-renders), but the static copy
   is what search engines and text-only previews actually read.
   ========================================================================== */

const { JSDOM, VirtualConsole } = require('jsdom');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const FILE = path.join(ROOT, 'index.html');
const WRITING = path.join(ROOT, 'writing');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.md': 'text/plain', '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  const file = path.join(ROOT, decodeURIComponent(p === '/' ? 'index.html' : p));
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain' });
    res.end(buf);
  });
});

// Index of the closing tag that matches an already-opened <tag>, counting nesting.
function findClose(html, from, tag) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1, m;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index;
  }
  return -1;
}

// Replace everything inside <tag ...> ... </tag> identified by an opening marker.
// Returns the new html, or throws with a readable message.
function replaceInner(html, openMarker, tag, inner) {
  const start = html.indexOf(openMarker);
  if (start === -1) throw new Error(`marker not found: ${openMarker}`);
  const from = start + openMarker.length;
  const stop = findClose(html, from, tag);
  if (stop === -1) throw new Error(`no matching </${tag}> for ${openMarker}`);
  return html.slice(0, from) + '\n' + inner + '\n' + html.slice(stop);
}

// Same as replaceInner, but without the padding newlines: for inline elements
// (spans, h1) a stray whitespace text node is a visible leading space.
function replaceInline(html, openMarker, tag, inner) {
  const start = html.indexOf(openMarker);
  if (start === -1) throw new Error(`marker not found: ${openMarker}`);
  const from = start + openMarker.length;
  const stop = findClose(html, from, tag);
  if (stop === -1) throw new Error(`no matching </${tag}> for ${openMarker}`);
  return html.slice(0, from) + inner + html.slice(stop);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LANGS = { en: 'English', zh: '中文', ko: '한국어' };
// Discipline labels as the index shows them. The baked head used to print the
// raw key, so a crawler read "philosophy" and a reader saw it for a moment.
const CATEGORY = {
  fiction: 'Fiction',
  'literary-criticism': 'Literary Criticism',
  philosophy: 'Philosophy',
  'cognitive-science': 'Cognitive Science',
  anthropology: 'Anthropology',
};
const HTML_LANG = { en: 'en', zh: 'zh-Hans', ko: 'ko' };
// Language names as the page's own language writes them (Korean page says
// "한국어", not "Korean"). Mirrors window.LANG_NAMES in works.js.
const NATIVE_NAME = {
  en: { en: 'English', zh: 'Chinese', ko: 'Korean' },
  zh: { en: '英文', zh: '中文', ko: '韩文' },
  ko: { en: '영어', zh: '중국어', ko: '한국어' }
};

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  let failed = 0;

  /* ---------------------------------------------------------------- home --- */

  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});

  const dom = new JSDOM(fs.readFileSync(FILE, 'utf8'), {
    url: base + '?lang=en',
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.fetch = (input, init) => globalThis.fetch(new URL(input, base).href, init);
      // Bake a fixed fallback illustration. The live page picks on arrival.
      w.Math.random = () => 0;
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
    },
  });

  await wait(1200);
  const doc = dom.window.document;

  if (!doc.querySelector('#resume .panel')) {
    console.error('prerender failed: app.js did not render. Check i18n/en.json.');
    process.exit(1);
  }

  let html = fs.readFileSync(FILE, 'utf8');
  const resumeBody = doc.querySelector('#resume').innerHTML;
  html = replaceInner(html, '<div id="resume">', 'div', resumeBody);
  console.log('baked #resume', `(${resumeBody.length} chars)`);

  // The five-row map under the hero is built by app.js too; leaving it empty
  // meant a blank band (and nothing to click without JS) until the script ran.
  const indexNav = doc.querySelector('#index');
  if (indexNav && indexNav.children.length) {
    html = replaceInner(html, '<nav class="index" id="index" aria-label="Sections">', 'nav', indexNav.innerHTML);
    console.log('baked #index', `(${indexNav.children.length} rows)`);
  } else {
    console.warn('  ! #index did not render');
  }

  // Crawlable links to the other languages. app.js replaces these with buttons.
  const langs = JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n/langs.json'), 'utf8'));
  const nav = langs.map((l) =>
    `<a class="lang-btn${l.code === 'en' ? ' active' : ''}" href="?lang=${l.code}">${l.label}</a>`).join('');
  html = html.replace(/(<div class="nav-right" id="lang-switch">)[\s\S]*?(<\/div>)/, `$1${nav}$2`);

  // The hero is also rewritten by app.js once i18n/en.json arrives, so an empty
  // <p class="hero__sub"></p> here meant the headline block grew after ~1s and
  // pushed the whole first screen (and the index map) down — a 0.18 layout shift
  // on the most-viewed screen. Bake it: first paint and hydration agree.
  const HERO = [
    ['<span id="hero-place">', 'span'],
    ['<span id="hero-roles">', 'span'],
    ['<h1 class="hero__title" id="hero-title">', 'h1'],
    ['<div class="hero__fields" id="hero-fields">', 'div'],
    ['<p class="hero__sub" id="hero-sub">', 'p'],
    ['<span id="foot-place">', 'span'],
    ['<div class="hero__links" id="hero-links">', 'div'],
  ];
  for (const [marker, tag] of HERO) {
    const el = doc.querySelector('#' + marker.match(/id="([^"]+)"/)[1]);
    if (!el) { console.warn('  ! hero part missing:', marker); continue; }
    html = replaceInline(html, marker, tag, el.innerHTML.trim());
  }
  const sbn = doc.querySelector('#sb-name .name-listen');
  if (sbn) sbn.remove();               // runtime-only mark, never baked
  console.log('baked hero', `(${HERO.length} parts)`);

  fs.writeFileSync(FILE, html);
  console.log('index.html updated —', html.split('\n').length, 'lines');
  dom.window.close();

  /* ------------------------------------------------------- writing pages --- */

  // works.js is a plain <script> payload, so evaluate it rather than relying on
  // jsdom's script-tag execution (which silently skips files with certain
  // byte sequences).
  const sandbox = new JSDOM('', { url: base + 'writing/', runScripts: 'dangerously' }).window;
  sandbox.eval(fs.readFileSync(path.join(WRITING, 'works.js'), 'utf8'));
  sandbox.eval(fs.readFileSync(path.join(WRITING, 'writing.js'), 'utf8'));
  const works = sandbox.WORKS;

  if (!Array.isArray(works) || !works.length) {
    console.error('writing: works.js did not define window.WORKS');
    process.exit(1);
  }

  const doorFile = path.join(WRITING, 'index.html');
  sandbox.WRITING.setLang('en');
  const intro = sandbox.WRITING.introText(works);
  const doorPage = fs.readFileSync(doorFile, 'utf8').replace(
    /(<p class="door__lede" id="entrance-lede">)[\s\S]*?(<\/p>)/,
    (_, open, close) => open + esc(intro) + close);
  fs.writeFileSync(doorFile, doorPage);

  for (const work of works) {
    const pageFile = path.join(WRITING, work.slug, 'index.html');
    if (!fs.existsSync(pageFile)) {
      console.warn('  ! no page for', work.slug);
      continue;
    }

    const original = work.originalLang || work.language;
    const src = path.join(WRITING, work.content);
    if (!fs.existsSync(src)) {
      console.warn('  ! missing markdown:', work.content);
      failed++;
      continue;
    }

    const md = fs.readFileSync(src, 'utf8');
    const parsed = sandbox.WRITING.renderMarkdown(md);
    let bodyHtml = parsed.html;
    let heads = parsed.heads;
    // mirror writing.js: a leading heading that repeats the title is dropped
    if (heads.length && heads[0].title.trim().toLowerCase() === String(work.title).trim().toLowerCase()) {
      bodyHtml = bodyHtml.replace(/^<h2[^>]*>[\s\S]*?<\/h2>\s*/, '');
      heads = heads.slice(1);
    }
    const endNote = work.endNote && (work.endNote[original] || work.endNote.en);
    const bodyWithNote = endNote
      ? bodyHtml + '\n<p class="article-endnote">' + esc(endNote) + '</p>'
      : bodyHtml;
    let page = fs.readFileSync(pageFile, 'utf8');

    // article head — same markup writing.js produces. The baked page is the
    // original-language edition, so reading language == source language here.
    // Same slots, same order as writing.js: year · type · course · language · length.
    const metaBits = [work.year, work.type, work.course,
      (NATIVE_NAME[original] || {})[original] || original, work.words].filter(Boolean);
    const cat = CATEGORY[work.category] || work.category;
    const headHtml =
      '<div class="article-head__kicker">' +
        '<a href="../archive/">Writing</a><span class="dot">·</span>' + esc(cat) +
      '</div>' +
      '<h1 class="article-title"' + (String(work.title).length > 60 ? ' data-long' : '') + '>' +
        esc(work.title) + '</h1>' +
      (work.subtitle ? '<p class="article-sub">' + esc(work.subtitle).replace(/\n/g, '<br>') + '</p>' : '') +
      '<div class="article-meta">' + metaBits.map(esc).join('<span class="dot">·</span>') + '</div>' +
      (work.quote ? '<p class="article-quote">' + esc(work.quote) + '</p>' : '');

    page = replaceInner(page, '<header class="article-head" id="article-head">', 'header', headHtml);
    page = replaceInner(page, '<div class="article-body" id="article-body">', 'div', bodyWithNote);

    // <html lang> declares the language of the prose actually on the page — the
    // original — not the interface language. Both a11y tooling and browser
    // auto-translate read this attribute, so it cannot lie.
    page = page.replace(/<html\s+lang="[^"]*"/, `<html lang="${HTML_LANG[original] || original}"`);

    // TOC only for academic pieces with enough real sections
    if (work.template === 'academic' && heads.length >= 3) {
      const toc = '<p class="toc__label">Contents</p><ol>' +
        heads.map((h, n) =>
          `<li><a href="#${h.id}"><span class="n">${String(n + 1).padStart(2, '0')}</span>${esc(h.title)}</a></li>`
        ).join('') + '</ol>';
      page = page.replace('<nav class="toc" id="toc" style="display:none" aria-label="Contents"></nav>',
        `<nav class="toc" id="toc" aria-label="Contents">${toc}</nav>`);
    }

    // A noscript line that names the real source file, not a generic apology.
    page = page.replace(
      /<noscript>[\s\S]*?<\/noscript>/,
      `<noscript><p>The text below is a static copy. The live page re-renders it from <code>writing/${esc(work.content)}</code>.</p></noscript>`
    );

    fs.writeFileSync(pageFile, page);
    console.log(`baked writing/${work.slug}/ — ${bodyHtml.length} chars, ${heads.length} sections`);
  }

  /* ------------------------------------------------------ writing archive --- */

  // The archive list must not depend on JavaScript: bake the rendered filters
  // and the numbered list into writing/archive/index.html. The live page still
  // re-renders from works.js on load.
  {
    const archiveFile = path.join(WRITING, 'archive', 'index.html');
    const before = fs.readFileSync(archiveFile, 'utf8');
    const idxDom = new JSDOM(before, {
      url: base + 'writing/archive/',
      runScripts: 'dangerously',
      resources: 'usable',
      pretendToBeVisual: true,
      virtualConsole: vc,
      beforeParse(w) {
        w.matchMedia = () => ({
          matches: false, media: '', onchange: null,
          addListener() {}, removeListener() {},
          addEventListener() {}, removeEventListener() {}, dispatchEvent() { return false; },
        });
        w.scrollTo = () => {};
      },
    });

    await wait(700);
    const idxDoc = idxDom.window.document;
    const worksEl = idxDoc.getElementById('works');
    const filtersEl = idxDoc.getElementById('filters');

    if (!worksEl || !worksEl.children.length) {
      console.error('writing archive: did not render, leaving the page alone');
      failed++;
    } else {
      let page = before;
      page = replaceInner(
        page,
        '<div class="filters" id="filters" role="group" aria-label="Filter by discipline">',
        'div', filtersEl.innerHTML.trim());
      page = replaceInner(page, '<ol class="works" id="works">', 'ol', worksEl.innerHTML.trim());
      // the date range is computed from the works, so it has to be baked too
      const kicker = idxDoc.getElementById('index-kicker');
      if (kicker) {
        page = page.replace(
          /(<p class="index__kicker" id="index-kicker">)[\s\S]*?(<\/p>)/,
          `$1${esc(kicker.textContent.trim())}$2`);
      }
      fs.writeFileSync(archiveFile, page);
      console.log('baked writing/archive/ —', worksEl.children.length, 'works');
    }
    idxDom.window.close();
  }

  /* ------------------------------------------------- asset cache busting --- */

  // Every page asks for writing.css / works.js / writing.js with ?v=; the tag
  // is the file's own hash, so a change can never be served against a cached
  // copy. Bumped by hand once, it went stale on the very next edit.
  {
    const crypto = require('crypto');
    const stamp = (file) =>
      crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 8);

    const journal = {};
    for (const name of ['writing.css', 'works.js', 'writing.js']) {
      journal[name] = stamp(path.join(WRITING, name));
    }

    const pages = [path.join(WRITING, 'index.html'), path.join(WRITING, 'archive', 'index.html')]
      .concat(works.map((w) => path.join(WRITING, w.slug, 'index.html')))
      .filter((f) => fs.existsSync(f));

    let touched = 0;
    for (const page of pages) {
      const before = fs.readFileSync(page, 'utf8');
      const after = before.replace(/\b(writing\.css|works\.js|writing\.js)\?v=[^"]*/g,
        (m, name) => `${name}?v=${journal[name]}`);
      if (after !== before) { fs.writeFileSync(page, after); touched++; }
    }
    console.log('versioned assets on', touched, 'journal pages');

    // the home shell carries its own two assets
    const home = fs.readFileSync(FILE, 'utf8');
    const homeNext = home
      .replace(/\b(app\.js)\?v=[^"]*/g, `$1?v=${stamp(path.join(ROOT, 'app.js'))}`)
      .replace(/\b(styles\.css)\?v=[^"]*/g, `$1?v=${stamp(path.join(ROOT, 'styles.css'))}`);
    if (homeNext !== home) {
      fs.writeFileSync(FILE, homeNext);
      console.log('versioned app.js + styles.css');
    }
  }

  server.close();
  console.log(failed ? `\ndone with ${failed} problem(s)` : '\nAll pages baked.');
});
