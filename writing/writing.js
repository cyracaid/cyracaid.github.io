/* ==========================================================================
   Shared behaviour for the journal: index rendering, filters, language
   switch, and the reading-page renderer. No dependencies, no animation libs.

   Reading language is separate from source language. A piece is written in one
   language (`work.originalLang`); `work.translations[lang]` holds published
   translations. When the reader's language is not the original, the piece is
   fetched from the translation file and a colophon notice is inserted above
   the first paragraph. Nothing about that notice is hand-written per page.
   ========================================================================== */

(function () {
  'use strict';

  var UI = {
    en: {
      intro: '{n} pieces, in {langs} languages, written across {d} disciplines. They are here to be read, not downloaded.',
      all: 'All',
      read: 'Read',
      empty: 'Nothing in this discipline yet.',
      contents: 'Contents',
      previous: 'Previous',
      next: 'Next',
      authorNote: 'Author’s note',
      genre: 'genres',
      readingIn: 'Read in {lang}',
      sourceLang: 'Original {lang}',
      inDiscipline: 'in this discipline',
      openJournal: 'Open the journal',
      /* language-of-origin labels, index */
      originalTag: 'Original · {lang}',
      translatedTag: 'Originally in {lang} · Translated',
      /* colophon, reading page (used only when reading a translation) */
      colophon: 'Translated from the original {lang} by {translator}, aiming to stay faithful to the original text.',
      readOriginal: 'Read original',
      /* reading in a language with no published translation yet */
      noTranslation: 'No {lang} translation of this piece yet. The original is shown below.',
      backToOriginal: 'Back to the original'
    },
    zh: {
      intro: '共 {n} 篇，{langs} 种语言，横跨 {d} 个学科。它们在这里是为了被阅读，不是为了被下载。',
      all: '全部',
      read: '阅读',
      empty: '这一学科暂时还没有作品。',
      contents: '目录',
      previous: '上一篇',
      next: '下一篇',
      authorNote: '作者附记',
      genre: '篇',
      readingIn: '读的是{lang}',
      sourceLang: '原文{lang}',
      inDiscipline: '收录',
      openJournal: '打开日记',
      originalTag: '原文 · {lang}',
      translatedTag: '原文为{lang} · 译本',
      colophon: '本文由 {translator} 译自{lang}原文，力求忠实于原作。',
      readOriginal: '阅读原文',
      noTranslation: '本篇尚无{lang}译本，以下为原文。',
      backToOriginal: '返回原文'
    },
    ko: {
      intro: '{langs}개 언어로 쓰인 {n} 편의 글, {d} 개의 분과. 읽히기 위해 놓였습니다.',
      all: '전체',
      read: '읽기',
      empty: '이 분과에는 아직 글이 없습니다.',
      contents: '목차',
      previous: '이전 글',
      next: '다음 글',
      authorNote: '글쓴이의 말',
      genre: '편',
      readingIn: '{lang}로 읽기',
      sourceLang: '원문 {lang}',
      inDiscipline: '수록',
      openJournal: '일기 열기',
      originalTag: '원문 · {lang}',
      translatedTag: '원문 {lang} · 번역본',
      colophon: '{translator}가 {lang} 원문을 바탕으로 원문에 충실하게 번역했습니다.',
      readOriginal: '원문 보기',
      noTranslation: '이 글의 {lang} 번역본은 아직 없습니다. 아래는 원문입니다.',
      backToOriginal: '원문으로 돌아가기'
    }
  };

  function resolveLang() {
    var codes = ['en', 'zh', 'ko'];
    var fromUrl = '';
    try { fromUrl = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    if (codes.indexOf(fromUrl) !== -1) return fromUrl;
    var stored = '';
    try { stored = localStorage.getItem('writing-ui-lang'); } catch (e) {}
    if (codes.indexOf(stored) !== -1) return stored;
    var nav = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase();
    if (nav.indexOf('zh') === 0) return 'zh';
    if (nav.indexOf('ko') === 0) return 'ko';
    return 'en';
  }

  var lang = resolveLang();

  function t(key, vars) {
    var s = (UI[lang] || UI.en)[key];
    if (s == null) s = UI.en[key];
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (_, k) {
      return vars[k] == null ? '' : vars[k];
    });
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function catLabel(key) {
    var c = (window.CATEGORIES || []).filter(function (x) { return x.key === key; })[0];
    return c ? c[lang] || c.en : key;
  }

  /* <html lang> for the prose currently on screen — not for the interface.
     These were being conflated: an English reader on a Korean original was
     served a document declaring itself English, so a browser translated it,
     hyphenated it with English rules and read it aloud in English. */
  var BCP47 = { en: 'en', zh: 'zh-Hans', ko: 'ko' };
  function setDocLang(code) {
    document.documentElement.lang = BCP47[code] || code || 'en';
  }

  function langLabel(code) {
    var names = (window.LANG_NAMES || {})[lang];
    return (names && names[code]) || (window.LANGS || {})[code] || code;
  }

  function langShort(code) {
    // The prose's own language says its own name; the interface language only
    // supplies names for *other* languages. An English page states "Original 한국어",
    // never "Original Korean", and never "Original 中文" either.
    var names = (window.LANG_NAMES || {})[code];
    return (names && names[code]) || (window.LANGS || {})[code] || code;
  }

  /* Per-language fields: `blurbs.<lang>`, `metaByLang.<lang>`. Fall back to the
     canonical English value stored directly on the work.
     Blurbs are not written for every language, so a Korean reader on a
     Chinese-canonical entry falls through `blurbs.en` before `w.blurb`. */
  function localizedBlurb(w) {
    if (w.blurbs) {
      if (w.blurbs[lang]) return w.blurbs[lang];
      var orig = w.originalLang || w.language;
      if (w.blurbs[orig]) return w.blurbs[orig];
      if (w.blurbs.en) return w.blurbs.en;
    }
    return w.blurb || '';
  }

  function localizedMeta(w) {
    if (w.metaByLang && w.metaByLang[lang]) return w.metaByLang[lang];
    return w.meta || [];
  }

  /* Translation object for `code`, or null when none is published. */
  function translationOf(work, code) {
    if (!work || !work.translations) return null;
    return work.translations[code] || null;
  }

  /* The language a reader should actually see for this work. */
  function readingLang(work) {
    if (lang === work.originalLang) return work.originalLang;
    return translationOf(work, lang) ? lang : work.originalLang;
  }

  /* ---------------- shared chrome ---------------- */

  // reading-page state, kept so a UI-language switch can re-render the chrome
  var currentWork = null;
  var currentHeads = [];

  function initChrome() {
    // No <html lang> here: the language of the prose is decided once the edition
    // is known (initReadingPage). On the index, there is no single prose language,
    // so the document declares the interface language instead.
    if (document.body.dataset.page !== 'reading') setDocLang(lang);
    var sw = document.getElementById('langswitch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
        b.addEventListener('click', function () {
          if (b.dataset.lang === lang) return;
          lang = b.dataset.lang;
          try { localStorage.setItem('writing-ui-lang', lang); } catch (e) {}
          Array.prototype.forEach.call(sw.querySelectorAll('button'), function (x) {
            x.setAttribute('aria-pressed', String(x.dataset.lang === lang));
          });
          if (document.body.dataset.page === 'index') renderIndex();
          if (document.body.dataset.page === 'reading') {
            // The reading page re-fetches whichever edition this language needs;
            // initReadingPage() re-sets <html lang> to the language actually shown.
            if (currentWork) initReadingPage(currentWork);
          } else {
            setDocLang(lang);
          }
          if (document.getElementById('door')) labelDoor();
        });
      });
    }

    var mh = document.getElementById('masthead');
    if (mh) {
      var onScroll = function () {
        mh.dataset.scrolled = window.scrollY > 8 ? 'true' : 'false';
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }

  /* ---------------- index ---------------- */

  var activeFilter = 'all';

  /* Counts come from the data, never from hand-written copy. */
  function stats(works) {
    var langsSeen = {}, discSeen = {}, nl = 0, nd = 0;
    works.forEach(function (w) {
      var l = w.originalLang || w.language;
      if (!langsSeen[l]) { langsSeen[l] = 1; nl++; }
      if (!discSeen[w.category]) { discSeen[w.category] = 1; nd++; }
    });
    return { pieces: works.length, langs: nl, disciplines: nd };
  }

  /* English reads "six pieces", not "6 pieces"; the numerals are the point of
     the sentence, and a journal spells them. zh/ko keep their own numerals. */
  var NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six',
    'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  function numWord(n) {
    if (lang !== 'en') return String(n);
    return (n >= 0 && n < NUM_WORDS.length) ? NUM_WORDS[n] : String(n);
  }

  function renderIntro(works) {
    var el = document.getElementById('index-intro');
    if (!el) return;
    var s = stats(works);
    var line = t('intro', {
      n: numWord(s.pieces), langs: numWord(s.langs), d: numWord(s.disciplines)
    });
    el.textContent = line.charAt(0).toUpperCase() + line.slice(1);
  }

  function renderIndex() {
    var works = window.WORKS || [];
    var host = document.getElementById('groups');
    var filt = document.getElementById('filters');
    if (!host) return;

    renderIntro(works);

    // filters
    var cats = window.CATEGORIES || [];
    filt.innerHTML = [''].concat(cats.map(function (c) { return c.key; })).map(function (k) {
      var label = k ? catLabel(k) : t('all');
      var n = k ? works.filter(function (w) { return w.category === k; }).length : works.length;
      return '<button data-cat="' + (k || 'all') + '" aria-pressed="' +
        ((k || 'all') === activeFilter) + '">' + esc(label) + ' <span class="n">' + n + '</span></button>';
    }).join('');

    Array.prototype.forEach.call(filt.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        activeFilter = b.dataset.cat;
        renderIndex();
      });
    });

    // groups
    var shown = cats.filter(function (c) {
      return activeFilter === 'all' || c.key === activeFilter;
    });

    host.innerHTML = shown.map(function (c) {
      var items = works.filter(function (w) { return w.category === c.key; });
      if (!items.length) return '';
      var rows = items.map(function (w) {
        var orig = w.originalLang || w.language;
        var tr = translationOf(w, lang);
        // Source language is always on display; it never hides behind the UI language.
        var langNote = (lang === orig || !tr)
          ? t('originalTag', { lang: langShort(orig) })
          : t('translatedTag', { lang: langShort(orig) });
        var metaBits = [w.year, langNote, w.type];
        if (w.words) metaBits.push(w.words);
        // A seminar title is a sentence. It steps down in size rather than
        // being forced onto one line or broken mid-word.
        var longTitle = String(w.title || '').length > 62 ? ' data-long' : '';
        return '' +
          '<a class="entry" href="' + esc(w.slug) + '/" data-alang="' + esc(orig) + '">' +
            '<div class="entry__meta">' +
              metaBits.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('<span class="dot">·</span>') +
            '</div>' +
            '<div class="entry__text">' +
              '<h2 class="entry__title"' + longTitle + '>' + esc(w.title) + '</h2>' +
              (w.subtitle ? '<p class="entry__sub">' + esc(w.subtitle) + '</p>' : '') +
              '<p class="entry__blurb">' + esc(localizedBlurb(w)) + '</p>' +
            '</div>' +
            '<span class="entry__arrow" aria-hidden="true">&rarr;</span>' +
          '</a>';
      }).join('');

      return '<section class="group">' +
        '<div class="group__head">' +
          '<span class="group__name">' + esc(c[lang] || c.en) + '</span>' +
          '<span class="group__count">' + String(items.length).padStart(2, '0') + '</span>' +
          '<span class="group__note">' + esc(t('inDiscipline')) + '</span>' +
        '</div>' + rows +
      '</section>';
    }).join('');

    // Each entry sets its title in its own language's serif, decided once at
    // render time. Nothing changes face on hover: a face swap changes advance
    // widths, so the line would twitch and could reflow under the cursor.
    document.documentElement.dataset.alang = lang;
  }

  /* ---------------- reading page ---------------- */

  function slugFromPath() {
    var parts = location.pathname.replace(/\/+$/, '').split('/');
    return parts[parts.length - 1] || '';
  }

  function inline(s) {
    // minimal inline markdown, applied after escaping
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[\s(])_([^_]+)_/g, '$1<em>$2</em>');
  }

  function renderMarkdown(md) {
    var lines = md.replace(/\r\n/g, '\n').split('\n');
    var out = [], buf = [], inRefs = false, refs = [];
    var hIndex = 0, heads = [];

    function flush() {
      if (!buf.length) return;
      var text = buf.join(' ').trim();
      if (text) {
        if (inRefs) refs.push('<p>' + inline(text) + '</p>');
        else out.push('<p>' + inline(text) + '</p>');
      }
      buf = [];
    }

    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var trimmed = ln.trim();

      if (!trimmed) { flush(); continue; }

      var h = trimmed.match(/^(#{2,3})\s+(.*)$/);
      if (h) {
        flush();
        hIndex++;
        var title = h[2].trim();
        var isRefs = /^(References|Works Cited|Bibliography|참고\s*문헌|参考文献|引用文献)[:：]?$/i.test(title);
        var id = (title.toLowerCase().replace(/[^\w\u4e00-\u9fa5\uac00-\ud7a3]+/g, '-')
                  .replace(/^-+|-+$/g, '')) || ('s' + hIndex);
        if (isRefs) {
          inRefs = true;
          out.push('<h2 id="' + id + '">' + inline(title) + '</h2><div class="refs">');
        } else {
          if (inRefs) { out.push('</div>'); inRefs = false; }
          out.push('<h2 id="' + id + '">' + inline(title) + '</h2>');
        }
        heads.push({ id: id, title: title });
        continue;
      }

      if (trimmed.charAt(0) === '>') {
        flush();
        out.push('<blockquote><p>' + inline(trimmed.replace(/^>\s?/, '')) + '</p></blockquote>');
        continue;
      }

      buf.push(trimmed);
    }
    flush();
    if (inRefs) out.push('</div>');

    return { html: out.join('\n'), heads: heads };
  }

  /* Colophon: only rendered when the reader is not looking at the source text.
     Returns '' for the original, so the article body stays untouched. */
  function colophonFor(work, shownLang) {
    if (shownLang === work.originalLang) return '';
    var orig = work.originalLang;
    var tr = translationOf(work, shownLang);

    if (!tr) {
      // No translation published for this language: say so rather than pretend.
      return '<aside class="colophon colophon--fallback">' +
        '<p>' + esc(t('noTranslation', { lang: langLabel(shownLang) })) + '</p>' +
        '</aside>';
    }

    var translator = tr.translator || 'Gemini';
    var body = esc(t('colophon', { lang: langLabel(orig), translator: translator }));
    // "Read original" puts the original text back in front of the reader. It
    // used to point at a "#orig" anchor that existed nowhere; switching the
    // edition is what the reader actually wants, and it keeps them on the
    // page they were reading.
    return '<aside class="colophon">' +
      '<p>' + body + ' ' +
        '<a class="colophon__link" href="#" data-read-original="' + esc(orig) + '">'
        + esc(t('readOriginal')) + ' <span aria-hidden="true">&rarr;</span></a>' +

      '</p>' +
    '</aside>';
  }

  /* Fields differ per language: a translation may carry its own `blurb`,
     `type`, `words`, `meta`. The title row already reads from `tr`; the
     description tag, the meta line and the head did not, so an English page
     could still announce a Chinese lede. Resolve all of them in one place. */
  function fieldOf(work, tr, key, fallback) {
    if (tr && tr[key] != null) return tr[key];
    if (key === 'blurb') return localizedBlurb(work);
    if (key === 'meta') return localizedMeta(work);
    return work[key] != null ? work[key] : fallback;
  }

  function initReadingPage(workArg) {
    var slug = slugFromPath();
    var works = window.WORKS || [];
    var idx = -1;
    for (var i = 0; i < works.length; i++) if (works[i].slug === slug) { idx = i; break; }
    if (idx < 0) { idx = 0; }
    var work = workArg || works[idx];
    if (!work) return;

    var shown = readingLang(work);
    var tr = shown === work.originalLang ? null : translationOf(work, shown);
    var alang = (tr && tr.titleLang) || work.originalLang;

    document.documentElement.dataset.alang = alang;
    setDocLang(shown);
    document.title = ((tr && tr.title) || work.title) + ' — Cai Dong';
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', fieldOf(work, tr, 'blurb'));

    // head content
    var head = document.getElementById('article-head');
    if (head) {
      var metaBits = [work.year, t('readingIn', { lang: langLabel(shown) }), fieldOf(work, tr, 'type')]
        .concat(fieldOf(work, tr, 'meta'));
      // Source language is a fact about the piece, so it is stated even when
      // the reader is already reading the original — just said plainly.
      if (shown !== work.originalLang) metaBits.push(t('sourceLang', { lang: langShort(work.originalLang) }));
      metaBits = metaBits.filter(Boolean);
      var words = fieldOf(work, tr, 'words');
      if (words) metaBits.push(words);
      var titleText = (tr && tr.title) || work.title;
      var longTitle = String(titleText).length > 60 ? ' data-long' : '';
      head.innerHTML = '' +
        '<div class="article-head__kicker">' +
          '<a href="../">Writing</a><span class="dot">·</span>' + esc(catLabel(work.category)) +
        '</div>' +
        '<h1 class="article-title"' + longTitle + '>' + esc(titleText) + '</h1>' +
        (((tr && tr.subtitle) || work.subtitle)
          ? '<p class="article-sub">' + esc((tr && tr.subtitle) || work.subtitle) + '</p>' : '') +
        '<div class="article-meta">' + metaBits.join('<span class="dot">·</span>') + '</div>' +
        (work.quote ? '<p class="article-quote">' + esc(work.quote) + '</p>' : '');
    }

    // body
    var bodyEl = document.getElementById('article-body');
    if (!bodyEl) return;
    var src = (tr && tr.content) || work.content;

    // Reading pages live at /writing/<slug>/, so the markdown sits one level up.
    // `src` is already stored as a writing/-relative path (essays/… or
    // translations/…). Resolve against this page's URL so the request is
    // unambiguous regardless of how the browser resolves relative paths.
    var mdUrl = new URL('../' + src, location.href).href;
    fetch(mdUrl, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var r = renderMarkdown(text);
        bodyEl.innerHTML = colophonFor(work, shown) + r.html;

        currentWork = work;
        currentHeads = r.heads;
        renderReadingUI();

        // "Read original" — put the source text back on screen.
        var back = bodyEl.querySelector('[data-read-original]');
        if (back) {
          back.addEventListener('click', function (e) {
            e.preventDefault();
            var target = back.getAttribute('data-read-original');
            if (!target || target === lang) return;
            lang = target;
            try { localStorage.setItem('writing-ui-lang', lang); } catch (e) {}
            var sw = document.getElementById('langswitch');
            if (sw) {
              Array.prototype.forEach.call(sw.querySelectorAll('button'), function (x) {
                x.setAttribute('aria-pressed', String(x.dataset.lang === lang));
              });
            }
            initReadingPage(work);
            if (window.scrollY > 40) window.scrollTo(0, 0);
          });
        }

        initProgress();
        initFadeIn(bodyEl);
      })
      .catch(function (err) {
        try { console.error('journal: could not render', src, err && err.stack || err); } catch (e) {}
        bodyEl.innerHTML = '<p style="color:var(--ink-soft)">This text could not be loaded. ' +
          'It is kept at <code>' + esc(src) + '</code>.</p>';
      });
  }

  /* Interface chrome for a reading page: TOC, author note, pager.
     Re-run on UI-language change; the prose itself is never re-fetched. */
  function renderReadingUI() {
    var work = currentWork;
    if (!work) return;
    var works = window.WORKS || [];
    var tocEl = document.getElementById('toc');

    // TOC only for the academic template, and only if it has real sections
    if (tocEl && work.template === 'academic' && currentHeads.length >= 3) {
      tocEl.style.display = '';
      tocEl.setAttribute('aria-label', t('contents'));
      tocEl.innerHTML = '<p class="toc__label">' + esc(t('contents')) + '</p><ol>' +
        currentHeads.map(function (h, n) {
          return '<li><a href="#' + h.id + '"><span class="n">' +
            String(n + 1).padStart(2, '0') + '</span>' + esc(h.title) + '</a></li>';
        }).join('') + '</ol>';
    }

    // author note. The original was submitted as a PDF, but the piece lives
    // here in HTML now: there is no download link to take a reader out of the
    // page they are reading.
    var noteEl = document.getElementById('author-note');
    if (noteEl) {
      var noteHtml = '';
      if (work.note) {
        noteHtml += '<span class="note-label">' + esc(t('authorNote')) + '</span>'
          + esc(work.note);
      }
      if (noteHtml) {
        noteEl.style.display = '';
        noteEl.innerHTML = noteHtml;
      }
    }

    // pager
    var idx = works.indexOf(work);
    var prev = idx > 0 ? works[idx - 1] : null;
    var next = idx < works.length - 1 ? works[idx + 1] : null;
    var pager = document.getElementById('pager');
    if (pager) {
      var ph = prev ? '<a class="prev" href="../' + esc(prev.slug) + '/">' +
          '<span class="dir">' + esc(t('previous')) + '</span>' +
          '<span class="t">' + esc(prev.title) + '</span></a>'
        : '<span></span>';
      var nh = next ? '<a class="next" href="../' + esc(next.slug) + '/">' +
          '<span class="dir">' + esc(t('next')) + '</span>' +
          '<span class="t">' + esc(next.title) + '</span></a>'
        : '<span></span>';
      pager.innerHTML = ph + nh;
    }
  }

  function initProgress() {
    var bar = document.querySelector('.progress');
    if (!bar) return;
    var raf = 0;
    function update() {
      raf = 0;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
    }
    function onScroll() { if (!raf) raf = requestAnimationFrame(update); }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  function initFadeIn(bodyEl) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (e) { return; }
    var kids = bodyEl.children;
    for (var i = 0; i < kids.length; i++) {
      kids[i].style.opacity = '0';
      kids[i].style.transform = 'translateY(6px)';
      kids[i].style.transition = 'opacity .55s cubic-bezier(.22,.61,.36,1) ' +
        Math.min(i * 22, 260) + 'ms, transform .55s cubic-bezier(.22,.61,.36,1) ' +
        Math.min(i * 22, 260) + 'ms';
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        for (var j = 0; j < kids.length; j++) {
          kids[j].style.opacity = '1';
          kids[j].style.transform = 'none';
        }
      });
    });
  }

  /* ---------------- the door ---------------- */

  // The entrance is a sequence, not a set of states: the cover swings open and
  // stays open, the opened book comes toward the reader, and it dissolves into
  // the archive. It is never closed again on the way out — closing it was the
  // one thing the old sequence got wrong.
  var OPEN_MS = 880;    // covers the 860ms flap transition in writing.css
  var DIVE_MS = 1090;   // covers the 980ms zoom + the 340ms dissolve

  // The visible label is the button's accessible name, and it is written by the
  // UI language — so it has to be re-stated whenever that changes, not only at
  // boot. (It sat in the static HTML, which meant it never translated.)
  function labelDoor() {
    var stage = document.getElementById('door-stage');
    var label = document.getElementById('door-label');
    if (label) label.textContent = t('openJournal');
    if (stage) stage.setAttribute('aria-label', t('openJournal'));
  }

  function initDoor() {
    var door = document.getElementById('door');
    var stage = document.getElementById('door-stage');
    if (!door || !stage) return;

    var reduced = false;
    try {
      reduced = !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { reduced = false; }

    // With reduced motion the door is not a gate: the archive is simply there,
    // and the journal is a still object above it.
    if (reduced) {
      document.body.dataset.door = 'open';
      stage.setAttribute('aria-hidden', 'true');
      stage.setAttribute('tabindex', '-1');
      return;
    }

    // How far the open book has to grow to cover the viewport. Measured from
    // the stage's untransformed box — getBoundingClientRect() would already
    // include the opening scale and give a smaller, wrong answer.
    function diveScale() {
      var w = stage.offsetWidth;
      var h = stage.offsetHeight;
      if (!w || !h) return 2.6;
      var spreadW = w * 1.44;   // the board swung past 90°, plus the page block
      var spreadH = h * 1.04;
      var s = Math.max(window.innerWidth / spreadW, window.innerHeight / spreadH);
      return Math.min(Math.max(s, 1.7), 6);
    }

    var running = false;

    function finish() {
      door.dataset.phase = 'done';
      document.body.dataset.door = 'open';
      // Once the book has dissolved the door stops occupying the page: the
      // archive was underneath it all along.
      window.setTimeout(function () {
        door.style.display = 'none';
        window.scrollTo(0, 0);
      }, 460);
    }

    function open() {
      if (running) return;
      running = true;
      stage.setAttribute('aria-expanded', 'true');
      door.style.setProperty('--dive-scale', diveScale().toFixed(3));
      door.dataset.phase = 'open';
      window.setTimeout(function () {
        door.dataset.phase = 'dive';
        document.body.dataset.door = 'open';
        window.setTimeout(finish, DIVE_MS);
      }, OPEN_MS);
    }

    stage.addEventListener('click', function (e) {
      e.preventDefault();
      try { sessionStorage.setItem('writing-door-seen', '1'); } catch (err) {}
      open();
    });

    // Keyboard: Enter/Space on the button fire click natively.
    stage.setAttribute('aria-expanded', 'false');
    labelDoor();

    // If the reader arrives with the archive already open (a return visit),
    // don't put the door back in front of them.
    try {
      if (sessionStorage.getItem('writing-door-seen') === '1') {
        door.style.display = 'none';
        document.body.dataset.door = 'open';
        stage.setAttribute('aria-hidden', 'true');
        stage.setAttribute('tabindex', '-1');
      }
    } catch (err) {}
  }

  /* Hooks for the prerenderer, which has no user interaction to rely on. */
  window.WRITING = {
    setLang: function (code) { if (UI[code]) lang = code; },
    readingLang: readingLang,
    translationOf: translationOf,
    renderMarkdown: renderMarkdown,
    colophonFor: colophonFor,
    stats: stats,
    getLang: function () { return lang; }
  };

  /* ---------------- boot ---------------- */

  document.addEventListener('DOMContentLoaded', function () {
    initChrome();
    if (document.body.dataset.page === 'index') { renderIndex(); labelDoor(); initDoor(); }
    if (document.body.dataset.page === 'reading') initReadingPage();
  });
})();
