/* ==========================================================================
   Shared behaviour for the journal: index rendering, filters, language
   switch, and the reading-page renderer. No dependencies, no animation libs.
   ========================================================================== */

(function () {
  'use strict';

  var UI = {
    en: {
      kicker: 'Index · 2022 — 2026',
      title: 'Writing',
      intro: 'Six pieces, in two languages, written across four disciplines. They are here to be read, not downloaded.',
      all: 'All',
      read: 'Read',
      words: 'words',
      chars: 'characters',
      empty: 'Nothing in this discipline yet.',
      contents: 'Contents',
      previous: 'Previous',
      next: 'Next',
      authorNote: 'Author’s note',
      original: 'Original submission (PDF)',
      refs: 'References',
      genre: 'genres',
      inDiscipline: 'in this discipline',
      openJournal: 'Open the journal'
    },
    zh: {
      kicker: '目录 · 2022 — 2026',
      title: '写作',
      intro: '六篇，两种语言，四个学科。它们在这里是为了被阅读，不是为了被下载。',
      all: '全部',
      read: '阅读',
      words: '词',
      chars: '字',
      empty: '这一学科暂时还没有作品。',
      contents: '目录',
      previous: '上一篇',
      next: '下一篇',
      authorNote: '作者附记',
      original: '原始提交稿（PDF）',
      refs: '参考文献',
      genre: '篇',
      inDiscipline: '收录',
      openJournal: '打开日记'
    },
    ko: {
      kicker: '색인 · 2022 — 2026',
      title: '글쓰기',
      intro: '두 언어로 쓰인 여섯 편의 글, 네 개의 분과. 읽히기 위해 놓였습니다.',
      all: '전체',
      read: '읽기',
      words: '단어',
      chars: '자',
      empty: '이 분과에는 아직 글이 없습니다.',
      contents: '목차',
      previous: '이전 글',
      next: '다음 글',
      authorNote: '글쓴이의 말',
      original: '원본 제출본 (PDF)',
      refs: '참고 문헌',
      genre: '편',
      inDiscipline: '수록',
      openJournal: '일기 열기'
    }
  };

  var lang = (function () {
    try { return localStorage.getItem('writing-ui-lang') || 'en'; }
    catch (e) { return 'en'; }
  })();

  function t(key) { return (UI[lang] || UI.en)[key]; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function catLabel(key) {
    var c = (window.CATEGORIES || []).filter(function (x) { return x.key === key; })[0];
    return c ? c[lang] || c.en : key;
  }

  function langLabel(code) {
    return (window.LANGS || {})[code] || code;
  }

  /* ---------------- shared chrome ---------------- */

  // reading-page state, kept so a UI-language switch can re-render the chrome
  var currentWork = null;
  var currentHeads = [];

  function initChrome() {
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    var sw = document.getElementById('langswitch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
        b.addEventListener('click', function () {
          lang = b.dataset.lang;
          try { localStorage.setItem('writing-ui-lang', lang); } catch (e) {}
          Array.prototype.forEach.call(sw.querySelectorAll('button'), function (x) {
            x.setAttribute('aria-pressed', String(x.dataset.lang === lang));
          });
          document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
          if (document.body.dataset.page === 'index') renderIndex();
          if (document.body.dataset.page === 'reading') {
            // the article keeps its own language; only the chrome re-labels
            document.documentElement.dataset.alang = currentWork
              ? (currentWork.titleLang || currentWork.language) : lang;
            renderReadingUI();
          }
          Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
            var k = el.dataset.t; if (UI[lang][k]) el.textContent = UI[lang][k];
          });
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

  function renderIndex() {
    var works = window.WORKS || [];
    var host = document.getElementById('groups');
    var filt = document.getElementById('filters');
    if (!host) return;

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
        var metaBits = [w.year, langLabel(w.language), w.type];
        if (w.words) metaBits.push(w.words);
        return '' +
          '<a class="entry" href="' + esc(w.slug) + '/" data-alang="' + esc(w.titleLang || w.language) + '">' +
            '<div class="entry__meta">' +
              '<span class="entry__lang">' + esc(w.language) + '</span>' +
              metaBits.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('<span class="dot">·</span>') +
            '</div>' +
            '<h2 class="entry__title">' + esc(w.title) + '</h2>' +
            (w.subtitle ? '<p class="entry__sub">' + esc(w.subtitle) + '</p>' : '') +
            '<p class="entry__blurb">' + esc(w.blurb) + '</p>' +
            '<span class="entry__read">' + esc(t('read')) + ' <i>&rarr;</i></span>' +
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

    // per-entry article language, so Chinese/Korean titles set in their own serif
    Array.prototype.forEach.call(host.querySelectorAll('.entry'), function (el) {
      el.addEventListener('mouseenter', function () {
        document.documentElement.dataset.alang = el.dataset.alang;
      });
      el.addEventListener('mouseleave', function () {
        document.documentElement.dataset.alang = lang;
      });
      el.addEventListener('focus', function () {
        document.documentElement.dataset.alang = el.dataset.alang;
      });
    });

    document.documentElement.dataset.alang = lang;
    Array.prototype.forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var k = el.dataset.t; if (UI[lang][k]) el.textContent = UI[lang][k];
    });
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

  function initReadingPage() {
    var slug = slugFromPath();
    var works = window.WORKS || [];
    var idx = -1;
    for (var i = 0; i < works.length; i++) if (works[i].slug === slug) { idx = i; break; }
    if (idx < 0) { idx = 0; }
    var work = works[idx];
    if (!work) return;

    document.documentElement.dataset.alang = work.language;
    document.title = work.title + ' — Cai Dong';
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', work.blurb);

    // head content
    var head = document.getElementById('article-head');
    if (head) {
      head.innerHTML = '' +
        '<div class="article-head__kicker">' +
          '<a href="../">Writing</a><span class="dot">·</span>' + esc(catLabel(work.category)) +
        '</div>' +
        '<h1 class="article-title">' + esc(work.title) + '</h1>' +
        (work.subtitle ? '<p class="article-sub">' + esc(work.subtitle) + '</p>' : '') +
        '<div class="article-meta">' +
          [work.year, langLabel(work.language), work.type]
            .concat(work.meta || []).filter(Boolean)
            .join('<span class="dot">·</span>') +
          (work.words ? '<span class="dot">·</span>' + esc(work.words) : '') +
        '</div>' +
        (work.quote ? '<p class="article-quote">' + esc(work.quote) + '</p>' : '');
    }

    // body
    var bodyEl = document.getElementById('article-body');
    var tocEl = document.getElementById('toc');

    // reading pages live at /writing/<slug>/, so essays/ sits one level up
    fetch('../' + work.content, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var r = renderMarkdown(text);
        bodyEl.innerHTML = r.html;

        // remember what we rendered so a UI-language switch can re-label it
        currentWork = work;
        currentHeads = r.heads;
        renderReadingUI();

        initProgress();
        initFadeIn(bodyEl);
      })
      .catch(function (err) {
        try { console.error('journal: could not render', work.content, err && err.stack || err); } catch (e) {}
        bodyEl.innerHTML = '<p style="color:var(--ink-soft)">This text could not be loaded. ' +
          'It is kept at <code>' + esc(work.content) + '</code>.</p>';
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

    // author note + original submission
    var noteEl = document.getElementById('author-note');
    if (noteEl) {
      var noteHtml = '';
      if (work.note) {
        noteHtml += '<span class="note-label">' + esc(t('authorNote')) + '</span>'
          + esc(work.note);
      }
      if (work.original) {
        noteHtml += (noteHtml ? '<br>' : '')
          + '<a class="note-original" href="' + esc(work.original) + '" target="_blank"'
          + ' rel="noopener">' + esc(t('original')) + ' <span aria-hidden="true">↗</span></a>';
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

  // The entrance is a sequence, not a set of states: the cover swings open,
  // the whole object then moves toward the reader, and the archive fades up
  // behind it. Click-driven only; a second click is ignored while it runs.
  function initDoor() {
    var door = document.getElementById('door');
    var stage = document.getElementById('door-stage');
    if (!door || !stage) return;

    var reduced = false;
    try {
      reduced = !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { reduced = false; }

    // With reduced motion the door is not a gate: the archive is simply
    // there, and the journal is a still object above it.
    if (reduced) {
      document.body.dataset.door = 'open';
      stage.setAttribute('aria-hidden', 'true');
      stage.setAttribute('tabindex', '-1');
      return;
    }

    var running = false;

    function finish() {
      door.dataset.phase = 'done';
      document.body.dataset.door = 'open';
      // Once the book has finished its dive the door stops occupying the
      // page: the archive was already underneath it all along.
      setTimeout(function () {
        door.style.display = 'none';
        window.scrollTo(0, 0);
      }, reduced ? 0 : 460);
    }

    function open() {
      if (running) return;
      running = true;
      stage.setAttribute('aria-expanded', 'true');

      // one frame in the resting state, so the transition has a start value
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          door.dataset.phase = 'open';
          setTimeout(function () {
            door.dataset.phase = 'dive';
            setTimeout(finish, 560);
          }, 720);
        });
      });
    }

    stage.addEventListener('click', function (e) {
      e.preventDefault();
      try { sessionStorage.setItem('writing-door-seen', '1'); } catch (e) {}
      open();
    });

    // Keyboard: Enter/Space on the button fire click natively.
    stage.setAttribute('aria-expanded', 'false');
    stage.setAttribute('aria-label', t('openJournal'));

    // If the reader arrives with the archive already open (a return visit),
    // don't put the door back in front of them.
    try {
      if (sessionStorage.getItem('writing-door-seen') === '1') {
        door.style.display = 'none';
        document.body.dataset.door = 'open';
        stage.setAttribute('aria-hidden', 'true');
        stage.setAttribute('tabindex', '-1');
      }
    } catch (e) {}
  }

  /* ---------------- boot ---------------- */

  document.addEventListener('DOMContentLoaded', function () {
    initChrome();
    if (document.body.dataset.page === 'index') { renderIndex(); initDoor(); }
    if (document.body.dataset.page === 'reading') initReadingPage();
  });
})();
