// The archive. One entry per work. Everything the index and the reading page
// need lives here; the prose lives in essays/<slug>.md.
//
// The line under an article's title is built from the same fields on every
// entry, in one order: year · type · course · language · words. `course`
// (the class a piece was written for, `courses` for its name in other
// languages) is the only one a work may leave out. The language slot is the
// original's language, or "Translated from …" on a translated edition.
// `words` is the length of the original and is shown on every edition.

window.WORKS = [
  {
    slug: 'why-the-shake',
    title: 'Why the Shake? An Exploratory fNIRS Study of Action Understanding in Humans and Dogs',
    titles: { zh: '为何摇晃？一项关于人和狗的动作理解的探索性 fNIRS 研究', ko: '왜 흔드는가? 인간과 개의 행동 이해에 관한 탐색적 fNIRS 연구' },
    subtitle: null,
    category: 'cognitive-science',
    language: 'en',
    year: '2026',
    type: 'Final research report',
    template: 'academic',
    course: 'Data Analysis in Brain and Cognitive Science',
    courses: { zh: '脑与认知科学中的数据分析', ko: '뇌인지과학 데이터 분석' },
    words: '5,464 words',
    blurb: 'A pilot study of four participants: whether intention clarity, imitability and '
         + 'prefrontal fNIRS responses differ by agent and by familiarity. The analysis '
         + 'pipeline was written from scratch.',
    blurbs: {
      zh: '一项四名被试的预实验：意图清晰度、可模仿性与前额叶 fNIRS 反应，是否随施动者'
        + '（人／狗）与熟悉度而变化。分析流程从零写起。',
      ko: '네 명의 참가자를 대상으로 한 예비 연구: 의도 명료성, 모방 가능성, 전전두엽 fNIRS '
        + '반응이 행위자(인간／개)와 친숙도에 따라 달라지는가. 분석 파이프라인은 처음부터 직접 작성했다.'
    },
    content: 'essays/why-the-shake.md'
  },
  {
    slug: 'queer-lit',
    title: 'Am I the Realest Asian Writer/Critic Yet?',
    titles: { zh: '我算得上最地道的亚裔作家或评论家了吗？', ko: '나는 이제 가장 진짜다운 아시아계 작가이자 비평가인가?' },
    subtitle: null,
    category: 'literary-criticism',
    language: 'en',
    year: '2025',
    type: 'Course essay',
    template: 'academic',
    course: 'Asian American Queer Literature',
    courses: { zh: '亚裔美国酷儿文学', ko: '아시아계 미국 퀴어 문학' },
    words: '2,203 words',
    blurb: 'A reading of Maxine Hong Kingston’s “White Tigers” and Frank Chin’s argument about authenticity in Asian American literature.',
    blurbs: {
      zh: '细读汤婷婷的〈白虎〉，重访 Frank Chin 对亚裔美国文学「真实性」的争论。',
      ko: '맥신 홍 킹스턴의 「백호」를 읽으며 아시아계 미국 문학의 진정성에 관한 프랭크 친의 주장을 다시 살핀다.'
    },
    content: 'essays/queer-lit.md'
  },
  {
    slug: 'huayan-gender',
    title: '화엄경 세계관과 현대 사회의 젠더 정체성',
    titles: { zh: '华严经的世界观与当代社会的性别认同', ko: '화엄경 세계관과 현대 사회의 젠더 정체성' },
    subtitle: null,
    category: 'philosophy',
    language: 'ko',
    year: '2024',
    type: 'Final term paper',
    template: 'academic',
    course: '화엄철학',
    courses: { en: 'Huayan Philosophy', zh: '华严哲学' },
    quote: '“We live in a house of mirrors and think we are looking out the windows.” — Fritz Perls',
    quotes: { zh: '“我们住在一间满是镜子的房子里，却以为自己正透过窗户向外看。”——弗里茨·珀尔斯' },
    words: '14,382 characters',
    blurb: '以华严的十宗判教与「性空缘起」重读性别：如果「我」本无自性，那么性别认同是在'
         + '哪一种意义上被构成的，又是在哪一种意义上可以不被构成。',
    blurbs: {
      en: 'Reading gender through Huayan’s tenfold classification of teachings and dependent '
        + 'origination by nature-emptiness: if the “I” has no own-nature, in what sense is '
        + 'gender identity constituted—and in what sense can it fail to be constituted at all?',
      zh: '以华严的十宗判教与「性空缘起」重读性别：如果「我」本无自性，那么性别认同是在'
        + '哪一种意义上被构成的，又是在哪一种意义上可以不被构成。',
      ko: '화엄의 십종判教와 「성공연기性空緣起」로 젠더를 다시 읽는다: 「나」에 본래 '
        + '자성이 없다면, 젠더 정체성은 어떤 의미에서 구성되며 또 어떤 의미에서 '
        + '구성되지 않을 수 있는가.'
    },
    content: 'essays/huayan-gender.md'
  },
  {
    slug: 'seon-bulgyo',
    title: '평행의 환몽（幻夢）: 선(禪)과 화엄 철학, 그리고 세속화된 방편으로서의 사주',
    /* One paper, three titles. The archive and the reading page pick the row
       for the reader's interface language. */
    titles: {
      en: 'Parallel Dreams (幻夢): Zen, Huayan Philosophy, and Bazi as Secularized Skillful Means',
      zh: '平行幻夢：禅、华严哲学与作为世俗化方便的八字',
      ko: '평행의 환몽（幻夢）: 선(禪)과 화엄 철학, 그리고 세속화된 방편으로서의 사주'
    },
    subtitle: '언어가 멈추는 자리와 세속화된 방편에 대하여',
    subtitles: {
      en: 'On Where Language Halts and Secularized Upāya',
      zh: '论语言止步之处与世俗化的方便',
      ko: '언어가 멈추는 자리와 세속화된 방편에 대하여'
    },
    category: 'philosophy',
    language: 'ko',
    year: '2024',
    type: 'Final term paper',
    template: 'academic',
    course: '선불교',
    courses: { en: 'Zen Buddhism', zh: '禅佛教' },
    words: '6,490 characters',
    blurb: '从《原人论》出发，经华严的「事事无碍」走到禅的「本来面目」，最后把八字读作'
         + '一场与人生互为镜像的幻梦与世俗化方便——一条关于如何在语言失效处仍能言说的路径。',
    blurbs: {
      en: 'Beginning from Zongmi’s Yuanren lun, passing through Huayan’s “non-obstruction among '
        + 'phenomena” to Zen’s “original face,” and ending by reading the Bazi chart as a '
        + 'parallel dream and secularized skillful means—a path for speaking where language has failed.',
      zh: '从《原人论》出发，经华严的「事事无碍」走到禅的「本来面目」，最后把八字读作'
        + '一场与人生互为镜像的幻梦与世俗化方便——一条关于如何在语言失效处仍能言说的路径。',
      ko: '〈원인론〉에서 출발해 화엄의 「사사무애」를 거쳐 선의 「본래면목」에 이르고, '
        + '마지막으로 사주팔자를 인생과 서로 비추는 환몽이자 세속화된 방편으로 읽는다.'
    },
    content: 'essays/seon-bulgyo.md'
  },
  {
    slug: 'hermeneutics',
    title: 'Hermeneutics and Second-Person Philosophy',
    titles: { zh: '诠释学与第二人称哲学', ko: '해석학과 2인칭 철학' },
    subtitle: null,
    category: 'philosophy',
    language: 'en',
    year: '2024',
    type: 'Final examination essay',
    template: 'academic',
    course: 'Hermeneutics',
    courses: { zh: '诠释学', ko: '해석학' },
    words: '2,709 words',
    blurb: 'Heidegger’s inheritance and criticism of Husserl’s phenomenological method, '
         + 'and second-person philosophy as a framework that cannot be derived from either '
         + 'first- or third-person premises.',
    blurbs: {
      zh: '海德格尔对胡塞尔现象学方法的继承与批判，以及「第二人称哲学」作为一个既不能由'
        + '第一人称、也不能由第三人称前提推导出来的框架。',
      ko: '후설의 현상학적 방법에 대한 하이데거의 계승과 비판, 그리고 1인칭 전제에서도 '
        + '3인칭 전제에서도 도출될 수 없는 틀로서의 “2인칭 철학”.'
    },
    content: 'essays/hermeneutics.md'
  },
  {
    slug: 'rural-women',
    title: "Analyzing the Complex Dynamics of China's Rural Areas and the Challenges Faced by Rural Women",
    titles: { zh: '中国农村社会的复杂运行机制与农村女性面临的挑战', ko: '중국 농촌 사회의 복합적 작동 방식과 농촌 여성이 직면한 과제' },
    subtitle: null,
    category: 'anthropology',
    language: 'en',
    year: '2023',
    type: 'Course essay',
    template: 'academic',
    course: 'Gender and Culture',
    courses: { zh: '性别与文化', ko: '젠더와 문화' },
    words: '2,622 words',
    blurb: '以被拐卖妇女作为象征性缩影，论证「正常」农村女性的处境本身已到了与非法状态'
         + '不可比较的地步——而父权制最先确立的地方是家庭，不是市场。',
    blurbs: {
      en: 'Taking trafficked women as a symbolic epitome, the essay argues that the predicament '
        + 'of “ordinary” rural women has already reached a point that cannot be compared with '
        + 'illegality at all—and that patriarchy established itself first in the household, '
        + 'not in the market.',
      zh: '以被拐卖妇女作为象征性缩影，论证「正常」农村女性的处境本身已到了与非法状态'
        + '不可比较的地步——而父权制最先确立的地方是家庭，不是市场。',
      ko: '인신매매된 여성을 상징적 축약으로 삼아, “정상적인” 농촌 여성의 처지 자체가 이미 '
        + '불법 상태와 비교할 수 없는 지점에 이르렀음을 논증한다—그리고 가부장제가 가장 먼저 '
        + '확립된 곳은 시장이 아니라 가정이었다.'
    },
    content: 'essays/rural-women.md'
  },
  {
    slug: '2022',
    title: '2022',
    subtitle: null,
    category: 'fiction',
    language: 'zh',
    year: '2025',
    type: 'Fiction — unfinished',
    template: 'literary',
    words: '2,040 characters',
    blurb: '哈尔滨，冬天。一个正在准备考试的人在一间自习室与一座澡堂之间活着，'
         + '与世界互为陌生。',
    blurbs: {
      en: 'Harbin, winter. Someone preparing for an exam lives between a study room and '
        + 'a public bathhouse, a stranger to the world and the world to her.',
      ko: '하얼빈의 겨울. 시험을 준비하는 한 사람이 자습실과 목욕탕 사이에서 살아간다. '
        + '세계와도, 세계에게도 낯선 사람.'
    },
    note: 'The character is Chen Min. She is not me.',
    notes: { zh: '小说里的人是陈旻。她不是我。', ko: '소설 속 인물은 천민이다. 천민은 내가 아니다.' },
    /* Said at the foot of the text, not in the metadata: the reader should
       arrive at the last line and be told there is no more of it. */
    endNote: {
      zh: '未完待续……',
      en: 'To be continued…',
      ko: '다음에 계속…'
    },
    content: 'essays/2022.md'
  }
];

window.CATEGORIES = [
  { key: 'literary-criticism', en: 'Literary Criticism', zh: '文学评论', ko: '문학 비평' },
  { key: 'fiction',           en: 'Fiction',           zh: '小说',   ko: '소설' },
  { key: 'philosophy',        en: 'Philosophy',        zh: '哲学',   ko: '철학' },
  { key: 'cognitive-science', en: 'Cognitive Science', zh: '认知科学', ko: '인지과학' },
  { key: 'anthropology',      en: 'Anthropology',      zh: '人类学', ko: '인류학' }
];

window.LANGS = { en: 'English', zh: '中文', ko: '한국어' };

/* Language names as each UI language writes them, so a Chinese reader sees
   「读的是中文，原文是韩文」 rather than two tokens of the same alphabet. */
window.LANG_NAMES = {
  en: { en: 'English', zh: 'Chinese', ko: 'Korean' },
  zh: { en: '英文', zh: '中文', ko: '韩文' },
  ko: { en: '영어', zh: '중국어', ko: '한국어' }
};

/* Short codes used inside meta lines, e.g. "원문 EN · 번역본". */
window.LANG_SHORT = { en: 'EN', zh: '中文', ko: '한국어' };

/* ---------------------------------------------------------------------------
   Translations
   ---------------------------------------------------------------------------
   Each work carries `originalLang` (the language it was written in). A
   translation is an object in `translations`, keyed by target language, each
   holding at minimum a `content` path to a Markdown file.

       translations: {
         en: { content: 'translations/<slug>.en.md', translator: 'Gemini', title: '...' }
       }

   Rendered only when the reader's language matches a key. The colophon notice
   (and its "read the original" link) is generated from these fields, so nothing
   has to be hand-maintained per page. Add a language here and the index badge,
   the notice, and the original-language link all follow.
   ------------------------------------------------------------------------ */

window.WORKS.forEach(function (w) {
  if (!w.originalLang) w.originalLang = w.language;
  if (!w.translations) w.translations = {};
});

function translation(slug, file, title, extra, lang) {
  lang = lang || 'en';
  var w = window.WORKS.filter(function (x) { return x.slug === slug; })[0];
  if (!w) throw new Error('works.js: unknown slug ' + slug);
  w.translations[lang] = {
    content: 'translations/' + file,
    translator: 'Gemini',
    title: title,
    titleLang: lang
  };
  if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) w.translations[lang][k] = extra[k];
}

translation('2022', '2022.en.md', '2022', {
  /* Same text as the original, so it shows no subtitle; but the English page
     must not keep the Chinese lede or the Chinese category label. */
  blurb: 'Harbin, winter. Someone preparing for an exam lives between a study room and '
    + 'a public bathhouse, a stranger to the world and the world to her.',
  type: 'Novella — unfinished'
});
translation(
  'seon-bulgyo',
  'seon-bulgyo.en.md',
  'Parallel Dreams (幻夢): Zen, Huayan Philosophy, and Bazi as Secularized Skillful Means',
  {
    subtitle: 'On Where Language Halts and Secularized Upāya'
  }
);
translation('huayan-gender', 'huayan-gender.en.md',
  'The Huayan Worldview and Gender Identity in Contemporary Society', {
  /* its subtitle is that same English title — do not print it twice */
  subtitle: '',
  translator: 'Gemini / Codex'
});

translation('2022', '2022.ko.md', '2022', {
  translator: 'Codex',
  type: '미완성 소설'
}, 'ko');

window.WORKS.forEach(function (work) {
  if (work.originalLang === 'en') {
    translation(work.slug, work.slug + '.ko.md', work.titles.ko, {
      translator: 'Codex'
    }, 'ko');
  }
  if (work.originalLang !== 'zh') {
    translation(work.slug, work.slug + '.zh.md', work.titles.zh, {
      translator: 'Codex'
    }, 'zh');
  }
});
