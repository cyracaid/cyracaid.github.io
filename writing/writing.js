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
      intro: '{n} {pieceLabel} in {langs} {languageLabel}.',
      all: 'All',
      empty: 'Nothing in this discipline yet.',
      indexTitle: 'Index',
      writingTitle: 'Writing',
      interfaceLanguage: 'Interface language',
      selectedLabel: 'Selected writings',
      indexLink: 'Index',
      journalLink: 'Journal',
      contents: 'Contents',
      loading: 'Loading article…',
      loadError: 'This article could not be loaded.',
      previous: 'Previous',
      next: 'Next',
      authorNote: 'Author’s note',
      genre: 'genres',
      translatedFrom: 'Translated from {lang}',
      openJournal: 'Open the journal',
      /* colophon, reading page (used only when reading a translation) */
      colophon: 'Translated from the original {lang} by {translator}, aiming to stay faithful to the original text.',
      readOriginal: 'Read original',
      /* reading in a language with no published translation yet */
      noTranslation: 'No {lang} translation of this piece yet. The original is shown below.',
      backToOriginal: 'Back to the original'
    },
    zh: {
      intro: '{n} 篇文章，{langs} 种语言。',
      all: '全部',
      empty: '这一学科暂时还没有作品。',
      indexTitle: '目录',
      writingTitle: '写作',
      interfaceLanguage: '界面语言',
      types: {'Fiction — unfinished': '未完小说', 'Course essay': '课程论文', 'Final examination essay': '期末考试论文', 'Final term paper': '期末论文', 'Final research report': '期末研究报告'},
      selectedLabel: '选篇',
      indexLink: '目录',
      journalLink: '手记',
      contents: '目录',
      loading: '正在加载正文…',
      loadError: '正文加载失败。',
      previous: '上一篇',
      next: '下一篇',
      authorNote: '作者附记',
      genre: '篇',
      translatedFrom: '译自{lang}',
      openJournal: '打开手记',
      colophon: '本文由 {translator} 译自{lang}原文，力求忠实于原作。',
      readOriginal: '阅读原文',
      noTranslation: '本篇尚无{lang}译本，以下为原文。',
      backToOriginal: '返回原文'
    },
    ko: {
      intro: '{langs}개 언어로 쓴 글 {n}편.',
      all: '전체',
      empty: '이 분과에는 아직 글이 없습니다.',
      indexTitle: '목차',
      writingTitle: '글쓰기',
      interfaceLanguage: '인터페이스 언어',
      types: {'Fiction — unfinished': '미완성 소설', 'Course essay': '수업 에세이', 'Final examination essay': '기말시험 에세이', 'Final term paper': '기말 논문', 'Final research report': '최종 연구 보고서'},
      selectedLabel: '선집',
      indexLink: '목차',
      journalLink: '저널',
      contents: '목차',
      loading: '본문을 불러오는 중…',
      loadError: '본문을 불러오지 못했습니다.',
      previous: '이전 글',
      next: '다음 글',
      authorNote: '글쓴이의 말',
      genre: '편',
      translatedFrom: '{lang} 원문 번역',
      openJournal: '저널 열기',
      colophon: '{translator}가 {lang} 원문을 바탕으로 원문에 충실하게 번역했습니다.',
      readOriginal: '원문 보기',
      noTranslation: '이 글의 {lang} 번역본은 아직 없습니다. 아래는 원문입니다.',
      backToOriginal: '원문으로 돌아가기'
    }
  };

  /* 'cn' is the home page's spelling of Chinese; accept both, and read the
     choice made there so the journal opens in the same language. */
  function normalizeLang(code) {
    if (code === 'cn' || code === 'zh-CN' || code === 'zh-cn') return 'zh';
    return code;
  }

  function resolveLang() {
    var codes = ['en', 'zh', 'ko'];
    var fromUrl = '';
    try { fromUrl = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    fromUrl = normalizeLang(fromUrl);
    if (codes.indexOf(fromUrl) !== -1) return fromUrl;
    var stored = '';
    try {
      stored = localStorage.getItem('site-lang') || localStorage.getItem('writing-ui-lang');
    } catch (e) {}
    stored = normalizeLang(stored);
    if (codes.indexOf(stored) !== -1) return stored;
    var nav = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase();
    if (nav.indexOf('zh') === 0) return 'zh';
    if (nav.indexOf('ko') === 0) return 'ko';
    return 'en';
  }

  var lang = resolveLang();
  // Whatever edition opened, remember it: the home page reads the same choice.
  try {
    localStorage.setItem('writing-ui-lang', lang);
    localStorage.setItem('site-lang', lang === 'zh' ? 'cn' : lang);
  } catch (e) {}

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

  /* Per-language fields: `blurbs.<lang>`, `courses.<lang>`. Fall back to the
     canonical English value stored directly on the work.
     Blurbs are not written for every language, so a Korean reader on a
     Chinese-canonical entry falls through `blurbs.en` before `w.blurb`. */
  function localizedBlurb(w) {
    if (w.blurbs) {
      if (w.blurbs[lang]) return w.blurbs[lang];
      var orig = w.originalLang || w.language;
      if (w.blurbs[orig]) return w.blurbs[orig];
      // `blurb` is the text in the work's own language. A Chinese reader on
      // '2022' was being handed the English blurb because that entry only
      // carries en/ko translations beside its Chinese canonical text.
      if (w.blurb) return w.blurb;
      if (w.blurbs.en) return w.blurbs.en;
    }
    return w.blurb || '';
  }

  function localizedCourse(w) {
    return (w.courses && w.courses[lang]) || w.course || '';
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
  var readingRequest = 0;

  function selectLanguage(code) {
    lang = code;
    try {
      localStorage.setItem('writing-ui-lang', lang);
      localStorage.setItem('site-lang', lang === 'zh' ? 'cn' : lang);
    } catch (e) {}
    var url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
  }

  function withLang(path) {
    return path + '?lang=' + lang;
  }

  function localizedTitle(work) {
    var tr = translationOf(work, lang);
    return (tr && tr.title) || (work.titles && work.titles[lang]) || work.title;
  }

  // The one navigation word that differs between the two writing pages.
  function labelNav() {
    var sw = document.getElementById('langswitch');
    if (sw) sw.setAttribute('aria-label', t('interfaceLanguage'));
    var masthead = document.getElementById('masthead');
    if (masthead) masthead.lang = BCP47[lang];
    document.querySelectorAll('.masthead__mark').forEach(function (link) {
      link.href = withLang('../../');
      var label = link.querySelector('.mark__en');
      if (label) label.textContent = t('writingTitle');
    });
    var a = document.getElementById('nav-index');
    if (a) { a.textContent = t('indexLink'); a.href = withLang('archive/'); }
    var b = document.getElementById('nav-journal');
    if (b) { b.textContent = t('journalLink'); b.href = withLang('../'); }
  }

  function initChrome() {
    // No <html lang> here: the language of the prose is decided once the edition
    // is known (initReadingPage). The entrance and the index have no single
    // prose language, so those documents declare the interface language.
    if (document.body.dataset.page !== 'reading') setDocLang(lang);

    var sw = document.getElementById('langswitch');
    if (sw) {
      Array.prototype.forEach.call(sw.querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
        b.addEventListener('click', function () {
          if (b.dataset.lang === lang) return;
          selectLanguage(b.dataset.lang);
          Array.prototype.forEach.call(sw.querySelectorAll('button'), function (x) {
            x.setAttribute('aria-pressed', String(x.dataset.lang === lang));
          });
          var page = document.body.dataset.page;
          if (page === 'door') {
            renderIntro(window.WORKS || []);
            labelNav();
            labelDoor();
            setDocLang(lang);
          } else if (page === 'index') {
            labelNav();
            labelIndex();
            renderIndex();
            setDocLang(lang);
          } else if (page === 'reading' && currentWork) {
            // re-fetches whichever edition this language needs; initReadingPage
            // re-sets <html lang> to the language actually on screen
            initReadingPage(currentWork);
          }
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

  /* ---------------- the entrance ---------------- */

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

  function introText(works) {
    var s = stats(works);
    if (lang !== 'en') return t('intro', { n: s.pieces, langs: s.langs });
    var numbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    var count = numbers[s.pieces] || String(s.pieces);
    return t('intro', {
      n: count.charAt(0).toUpperCase() + count.slice(1),
      pieceLabel: s.pieces === 1 ? 'piece' : 'pieces',
      langs: numbers[s.langs] || String(s.langs),
      languageLabel: s.langs === 1 ? 'language' : 'languages'
    });
  }

  function renderIntro(works) {
    var el = document.getElementById('entrance-lede');
    if (el) el.textContent = introText(works);
  }

  /* ---------------- the archive ---------------- */

  var activeFilter = 'all';

  function yearRange(works) {
    var ys = [];
    works.forEach(function (w) {
      var y = parseInt(w.year, 10);
      if (!isNaN(y)) ys.push(y);
    });
    if (!ys.length) return '';
    var a = Math.min.apply(null, ys), b = Math.max.apply(null, ys);
    return a === b ? String(a) : a + ' — ' + b;
  }

  function labelIndex() {
    document.title = t('indexTitle') + ' — Cai Dong';
    var title = document.getElementById('index-title');
    if (title) title.textContent = t('indexTitle');
    var kicker = document.getElementById('index-kicker');
    if (kicker) {
      var range = yearRange(window.WORKS || []);
      kicker.textContent = t('selectedLabel') + (range ? ' · ' + range : '');
    }
  }

  /* One flat numbered list. The number belongs to the work, not to the current
     filter, so FICTION still starts at 01 after a click on PHILOSOPHY. */
  function renderIndex() {
    var works = window.WORKS || [];
    var host = document.getElementById('works');
    var filt = document.getElementById('filters');
    if (!host || !filt) return;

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

    var shown = works.filter(function (w) {
      return activeFilter === 'all' || w.category === activeFilter;
    });

    host.innerHTML = shown.map(function (w) {
      var n = works.indexOf(w) + 1;
      var orig = w.originalLang || w.language;
      // In a language that has a published translation, the whole row speaks it:
      // title, subtitle, and the serif that title is set in. The kicker still
      // names the language it was written in.
      var tr = translationOf(w, lang);
      var title = localizedTitle(w);
      var subtitle = (tr && tr.subtitle !== undefined) ? tr.subtitle
        : ((w.subtitles && w.subtitles[lang]) || w.subtitle || '');
      var titleLang = (tr && tr.titleLang) || ((w.titles && w.titles[lang]) ? lang : orig);
      var longTitle = String(title || '').length > 60 ? ' data-long' : '';
      return '<li class="work">' +
        '<a class="work__link" href="../' + esc(w.slug) + '/?lang=' + lang + '" data-alang="' + esc(titleLang) + '">' +
          '<span class="work__n">' + String(n).padStart(2, '0') + '</span>' +
          '<span class="work__body">' +
            '<span class="work__kicker">' + esc(catLabel(w.category)) + ' · ' +
              esc(langLabel(orig)) + '</span>' +
            '<h2 class="work__title"' + longTitle + '>' + esc(title) + '</h2>' +
            (subtitle ? '<span class="work__sub">' + esc(subtitle).replace(/\n/g, '<br>') + '</span>' : '') +
          '</span>' +
          '<span class="work__year">' + esc(w.year) + '</span>' +
        '</a>' +
      '</li>';
    }).join('');

    if (!shown.length) {
      host.innerHTML = '<li class="works__empty">' + esc(t('empty')) + '</li>';
    }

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

  function referenceText(text) {
    return text.split(/(https?:\/\/[^\s<>"“”]+|\bDOI:\s*10\.\d{4,9}\/[^\s<>"“”]+)/gi)
      .map(function (part, index) {
        if (index % 2 === 0) return inline(part);
        var prefix = (part.match(/^DOI:\s*/i) || [''])[0];
        var value = part.slice(prefix.length).replace(/[.,;。；，]+$/, '');
        var href = prefix ? 'https://doi.org/' + value : value;
        return esc(prefix) + '<a href="' + esc(href) + '">' + esc(value) + '</a>' +
          esc(part.slice(prefix.length + value.length));
      }).join('');
  }

  function renderMarkdown(md) {
    var lines = md.replace(/\r\n/g, '\n').split('\n');
    var out = [], buf = [], inRefs = false;
    var hIndex = 0, heads = [];

    function flush() {
      if (!buf.length) return;
      var text = buf.join(' ').trim();
      if (text && inRefs) {
        var marker = text.match(/^(\[\d+\]|\d+[\].)])\s*/);
        var entry = text.slice(marker ? marker[0].length : 0).replace(/^[-*+]\s+/, '');
        out.push(marker
          ? '<li class="refs__numbered"><span class="refs__marker">' + esc(marker[1]) +
            '</span><span>' + referenceText(entry) + '</span></li>'
          : '<li>' + referenceText(entry) + '</li>');
      } else if (text) {
        out.push('<p>' + inline(text) + '</p>');
      }
      buf = [];
    }

    function cells(line) {
      if (!line || !line.trim().startsWith('|') || !line.trim().endsWith('|')) return [];
      return line.trim().slice(1, -1).split('|').map(function (cell) { return cell.trim(); });
    }

    function tableRow(row, tag) {
      var attr = tag === 'th' ? ' scope="col"' : '';
      return '<tr>' + row.map(function (cell) {
        return '<' + tag + attr + '>' + inline(cell) + '</' + tag + '>';
      }).join('') + '</tr>';
    }

    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      var trimmed = ln.trim();

      if (!trimmed) { flush(); continue; }

      var figure = !inRefs && trimmed.match(/^!\[(.+)\]\((\.\.\/img\/[\w/-]+\.(?:png|jpe?g|webp))\)$/i);
      if (figure) {
        flush();
        out.push('<figure class="article-figure"><img src="' + esc(figure[2]) +
          '" alt="" loading="lazy" decoding="async"><figcaption>' + inline(figure[1]) + '</figcaption></figure>');
        continue;
      }

      if (!inRefs && trimmed.startsWith('|')) {
        var header = cells(trimmed);
        var delimiter = cells(lines[i + 1]);
        if (header.length && delimiter.length === header.length &&
            delimiter.every(function (cell) { return /^:?-{3,}:?$/.test(cell); })) {
          flush();
          out.push('<div class="article-table"><table><thead>' + tableRow(header, 'th') +
            '</thead><tbody>');
          i++;
          var row = cells(lines[i + 1]);
          while (row.length === header.length) {
            out.push(tableRow(row, 'td'));
            i++;
            row = cells(lines[i + 1]);
          }
          out.push('</tbody></table></div>');
          continue;
        }
      }

      var h = trimmed.match(/^(#{2,3})\s+(.*)$/);
      if (h) {
        flush();
        hIndex++;
        var title = h[2].trim();
        var isRefs = /^(References|Works Cited|Bibliography|참고\s*문헌|参考文献|引用文献)[:：]?$/i.test(title);
        var id = (title.toLowerCase().replace(/[^\w\u4e00-\u9fa5\uac00-\ud7a3]+/g, '-')
                  .replace(/^-+|-+$/g, '')) || ('s' + hIndex);
        if (inRefs) out.push('</ul></section>');
        inRefs = isRefs;
        if (isRefs) {
          out.push('<section class="references" aria-labelledby="' + id + '"><h2 id="' + id + '">' +
            inline(title) + '</h2><ul class="refs" role="list">');
        } else {
          out.push('<h2 id="' + id + '">' + inline(title) + '</h2>');
        }
        heads.push({ id: id, title: title });
        continue;
      }

      if (inRefs && /^(?:[-*+]\s+|\[\d+\]|\d+[\].)]\s*)/.test(trimmed)) flush();

      if (!inRefs && trimmed.charAt(0) === '>') {
        flush();
        out.push('<blockquote><p>' + inline(trimmed.replace(/^>\s?/, '')) + '</p></blockquote>');
        continue;
      }

      buf.push(trimmed);
    }
    flush();
    if (inRefs) out.push('</ul></section>');

    return { html: out.join('\n'), heads: heads };
  }

  /* Colophon: only rendered when the reader is not looking at the source text.
     Returns '' for the original, so the article body stays untouched. */
  function colophonFor(work, shownLang) {
    var orig = work.originalLang;
    if (shownLang === orig && lang === orig) return '';
    var tr = shownLang === orig ? null : translationOf(work, shownLang);

    if (!tr) {
      // No translation published for this language: say so rather than pretend.
      return '<aside class="colophon colophon--fallback" lang="' + BCP47[lang] + '">' +
        '<p>' + esc(t('noTranslation', { lang: langLabel(lang) })) + '</p>' +
        '</aside>';
    }

    var translator = tr.translator || 'Gemini';
    var body = esc(t('colophon', { lang: langLabel(orig), translator: translator }));
    // "Read original" puts the original text back in front of the reader. It
    // used to point at a "#orig" anchor that existed nowhere; switching the
    // edition is what the reader actually wants, and it keeps them on the
    // page they were reading.
    return '<aside class="colophon" lang="' + BCP47[lang] + '">' +
      '<p>' + body + ' ' +
        '<a class="colophon__link" href="#" data-read-original="' + esc(orig) + '">'
        + esc(t('readOriginal')) + ' <span aria-hidden="true">&rarr;</span></a>' +

      '</p>' +
    '</aside>';
  }

  /* Fields differ per language: a translation may carry its own `blurb`,
     `type`, `course`. The title row already reads from `tr`; the
     description tag, the meta line and the head did not, so an English page
     could still announce a Chinese lede. Resolve all of them in one place. */
  function fieldOf(work, tr, key, fallback) {
    if (tr && tr[key] != null) return tr[key];
    if (key === 'blurb') return localizedBlurb(work);
    if (key === 'course') return localizedCourse(work);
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

    currentWork = work;
    var request = ++readingRequest;
    labelNav();
    var nav = document.querySelector('.masthead__nav > a');
    if (nav) { nav.textContent = catLabel(work.category); nav.href = withLang('../archive/'); }
    var shown = readingLang(work);
    var tr = shown === work.originalLang ? null : translationOf(work, shown);
    // A work may carry its title in several languages even when only one of
    // them has a published edition; the reader's language picks the row.
    var titleText = localizedTitle(work);
    var subtitle = (tr && tr.subtitle !== undefined) ? tr.subtitle
      : ((work.subtitles && work.subtitles[lang]) || work.subtitle || '');
    var alang = (tr && tr.titleLang) || ((work.titles && work.titles[lang]) ? lang : work.originalLang);

    document.documentElement.dataset.alang = alang;
    setDocLang(shown);
    document.title = ((tr && (tr.docTitle || tr.title)) || titleText) + ' — Cai Dong';
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', fieldOf(work, tr, 'blurb'));

    // head content
    var head = document.getElementById('article-head');
    if (head) {
      // One line, the same slots in the same order on every piece:
      // year · type · course · language · length. Only the course can be
      // absent (not every piece was written for one).
      // Language is one slot: the original names its language and nothing
      // more; a translation says what it was translated from.
      var typeKey = fieldOf(work, tr, 'type');
      var langBit = shown === work.originalLang
        ? langLabel(shown)
        : t('translatedFrom', { lang: lang === 'zh' ? langLabel(work.originalLang) : langShort(work.originalLang) });
      var metaBits = [work.year, (UI[lang].types || {})[typeKey] || typeKey, fieldOf(work, tr, 'course'), langBit];
      // The length is the original's, on every edition: it sits right after
      // the language, and its unit (words or characters) says whose it is.
      var words = work.words;
      if (words) metaBits.push(words.replace(/ words$/, lang === 'zh' ? ' 词' : lang === 'ko' ? '단어' : ' words')
        .replace(/ characters$/, lang === 'zh' ? ' 字' : lang === 'ko' ? '자' : ' characters'));
      metaBits = metaBits.filter(Boolean);

      var longTitle = String(titleText).length > 60 ? ' data-long' : '';
      var quote = (work.quotes && work.quotes[lang]) || work.quote;
      head.innerHTML = '' +
        '<div class="article-head__kicker" lang="' + BCP47[lang] + '">' +
          '<a href="' + withLang('../archive/') + '">' + esc(t('writingTitle')) + '</a><span class="dot">·</span>' + esc(catLabel(work.category)) +
        '</div>' +
        '<h1 class="article-title" lang="' + BCP47[alang] + '"' + longTitle + '>' + esc(titleText) + '</h1>' +
        (subtitle ? '<p class="article-sub">' + esc(subtitle).replace(/\n/g, '<br>') + '</p>' : '') +
        '<div class="article-meta" lang="' + BCP47[lang] + '">' + metaBits.map(esc).join('<span class="dot">·</span>') + '</div>' +
        (quote ? '<p class="article-quote">' + esc(quote) + '</p>' : '');
    }

    // body
    var bodyEl = document.getElementById('article-body');
    if (!bodyEl) return;
    var src = (tr && tr.content) || work.content;
    var currentEdition = bodyEl.dataset.edition || work.originalLang;
    if (shown !== currentEdition || bodyEl.getAttribute('aria-busy') === 'true') {
      bodyEl.setAttribute('aria-busy', 'true');
      bodyEl.innerHTML = '<p role="status" lang="' + BCP47[lang] + '">' + esc(t('loading')) + '</p>';
      currentHeads = [];
      renderReadingUI();
    }

    // Reading pages live at /writing/<slug>/, so the markdown sits one level up.
    // `src` is already stored as a writing/-relative path (essays/… or
    // translations/…). Resolve against this page's URL so the request is
    // unambiguous regardless of how the browser resolves relative paths.
    var mdUrl = new URL('../' + src, location.href).href;
    fetch(mdUrl, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        if (request !== readingRequest) return;
        var r = renderMarkdown(text);
        // The essay opens with its own title; the head already carries it, so
        // the duplicate line and its contents entry are dropped. Compared
        // against every title the work has, because the heading shown may be
        // a translation of the heading printed in the body.
        var heads = r.heads;
        var bodyHtml = r.html;
        var allTitles = [titleText, work.title, tr && tr.title]
          .filter(Boolean)
          .map(function (x) { return String(x).trim().toLowerCase(); });
        if (heads.length && allTitles.indexOf(heads[0].title.trim().toLowerCase()) !== -1) {
          bodyHtml = bodyHtml.replace(/^<h2[^>]*>[\s\S]*?<\/h2>\s*/, '');
          heads = heads.slice(1);
        }
        var endNote = '';
        if (work.endNote) {
          endNote = work.endNote[lang] || work.endNote[work.originalLang] || work.endNote.en || '';
        }
        bodyEl.innerHTML = colophonFor(work, shown) + bodyHtml +
          (endNote ? '<p class="article-endnote">' + esc(endNote) + '</p>' : '');

        bodyEl.dataset.edition = shown;
        bodyEl.removeAttribute('aria-busy');
        currentWork = work;
        currentHeads = heads;
        renderReadingUI();

        // "Read original" — put the source text back on screen.
        var back = bodyEl.querySelector('[data-read-original]');
        if (back) {
          back.addEventListener('click', function (e) {
            e.preventDefault();
            var target = back.getAttribute('data-read-original');
            if (!target || target === lang) return;
            selectLanguage(target);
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
        if (request !== readingRequest) return;
        try { console.error('journal: could not render', src, err && err.stack || err); } catch (e) {}
        bodyEl.removeAttribute('aria-busy');
        bodyEl.innerHTML = '<p role="alert" lang="' + BCP47[lang] + '">' + esc(t('loadError')) + '</p>';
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
    } else if (tocEl) {
      tocEl.style.display = 'none';
      tocEl.textContent = '';
    }

    // author note. The original was submitted as a PDF, but the piece lives
    // here in HTML now: there is no download link to take a reader out of the
    // page they are reading.
    var noteEl = document.getElementById('author-note');
    if (noteEl) {
      var noteHtml = '';
      if (work.note) {
        noteHtml += '<span class="note-label">' + esc(t('authorNote')) + '</span>'
          + esc((work.notes && work.notes[lang]) || work.note);
      }
      if (noteHtml) {
        noteEl.lang = BCP47[lang];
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
      pager.lang = BCP47[lang];
      var ph = prev ? '<a class="prev" href="../' + esc(prev.slug) + '/?lang=' + lang + '">' +
          '<span class="dir">' + esc(t('previous')) + '</span>' +
          '<span class="t">' + esc(localizedTitle(prev)) + '</span></a>'
        : '<span></span>';
      var nh = next ? '<a class="next" href="../' + esc(next.slug) + '/?lang=' + lang + '">' +
          '<span class="dir">' + esc(t('next')) + '</span>' +
          '<span class="t">' + esc(localizedTitle(next)) + '</span></a>'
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

  // The entrance is a sequence, and then a door: the cover swings open and
  // stays open, the opened book comes toward the reader and dissolves, and the
  // archive — a separate page — is already arriving underneath.
  var OPEN_MS = 700;    // covers the 680ms flap transition in writing.css
  var DIVE_MS = 1010;   // covers the 900ms zoom + the 420ms dissolve

  // The visible label is the button's accessible name, and it is written by the
  // UI language — so it has to be re-stated whenever that changes, not only at
  // boot.
  function labelDoor() {
    document.title = t('writingTitle') + ' — Cai Dong';
    var title = document.getElementById('door-title');
    if (title) title.textContent = t('writingTitle');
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

    // How far the open book has to grow to cover the viewport. Measured from
    // the stage's untransformed box — getBoundingClientRect() would already
    // include the opening scale and give a smaller, wrong answer.
    function diveScale() {
      var w = stage.offsetWidth;
      var h = stage.offsetHeight;
      if (!w || !h) return 2.6;
      var spreadW = w * 1.95;   // the board laid almost flat, plus the page block
      var spreadH = h * 1.04;
      var s = Math.max(window.innerWidth / spreadW, window.innerHeight / spreadH);
      // Capped on purpose: a 2x zoom makes the compositor rescale a huge layer
      // (soft edges, visible stutter). 1.45 keeps the page sharp; the dissolve
      // does the rest of the work.
      return Math.min(Math.max(s, 1.2), 1.45);
    }

    function toArchive() {
      window.location.assign(withLang('archive/'));
    }

    // Reduced motion: no theatre, but the journal is still the way in, so the
    // object stays a button and simply goes to the index.
    if (reduced) {
      stage.addEventListener('click', function (e) {
        e.preventDefault();
        toArchive();
      });
      return;
    }

    var running = false;

    function finish() {
      door.dataset.phase = 'done';
      // The book has dissolved into the page; hand the reader to the index.
      toArchive();
    }

    function open() {
      if (running) return;
      running = true;
      stage.setAttribute('aria-expanded', 'true');
      door.style.setProperty('--dive-scale', diveScale().toFixed(3));
      door.dataset.phase = 'open';
      window.setTimeout(function () {
        door.dataset.phase = 'dive';
        window.setTimeout(finish, DIVE_MS);
      }, OPEN_MS);
    }

    stage.addEventListener('click', function (e) {
      e.preventDefault();
      open();
    });

    // Keyboard: Enter/Space on the button fire click natively.
    stage.setAttribute('aria-expanded', 'false');

    // Coming back from the index restores this page from the back/forward
    // cache — with the book already dived and the stage faded out. Put the
    // journal back, without animating the return.
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      door.classList.add('is-reset');
      door.style.display = '';
      if (door.dataset) delete door.dataset.phase;
      stage.setAttribute('aria-expanded', 'false');
      running = false;
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { door.classList.remove('is-reset'); });
      });
    });
  }

  /* Hooks for the prerenderer, which has no user interaction to rely on. */
  window.WRITING = {
    setLang: function (code) { if (UI[code]) lang = code; },
    readingLang: readingLang,
    translationOf: translationOf,
    renderMarkdown: renderMarkdown,
    colophonFor: colophonFor,
    stats: stats,
    introText: introText,
    getLang: function () { return lang; }
  };

  /* ---------------- boot ---------------- */

  document.addEventListener('DOMContentLoaded', function () {
    initChrome();
    var page = document.body.dataset.page;
    if (page === 'door') {
      renderIntro(window.WORKS || []);
      labelNav();
      labelDoor();
      initDoor();
    }
    if (page === 'index') {
      labelNav();
      labelIndex();
      renderIndex();
    }
    if (page === 'reading') initReadingPage();
  });
})();
