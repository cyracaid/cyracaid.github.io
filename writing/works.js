// The archive. One entry per work. Everything the index and the reading page
// need lives here; the prose lives in essays/<slug>.md.

window.WORKS = [
  {
    slug: '2022',
    title: '2022',
    subtitle: null,
    category: 'fiction',
    language: 'zh',
    year: '2022',
    type: 'Novella — unfinished',
    template: 'literary',
    words: '2,040 characters',
    blurb: '哈尔滨，冬天。一个正在准备考试的人在一间自习室与一座澡堂之间活着，'
         + '与世界互为陌生。',
    note: 'The character is Chen Min. She is not me.',
    content: 'essays/2022.md'
  },
  {
    slug: 'rural-women',
    title: "Analyzing the Complex Dynamics of China's Rural Areas and the Challenges Faced by Rural Women",
    subtitle: null,
    category: 'anthropology',
    language: 'en',
    titleLang: 'zh',
    year: '2023',
    type: 'Course essay',
    template: 'academic',
    meta: ['Gender and Culture', 'Dept. of Philosophy'],
    words: '2,622 words',
    blurb: '以被拐卖妇女作为象征性缩影，论证「正常」农村女性的处境本身已到了与非法状态'
         + '不可比较的地步——而父权制最先确立的地方是家庭，不是市场。',
    original: '../assets/writing-gender-rural-women.pdf',
    content: 'essays/rural-women.md'
  },
  {
    slug: 'hermeneutics',
    title: 'Hermeneutics and Second-Person Philosophy',
    subtitle: null,
    category: 'philosophy',
    language: 'en',
    year: '2024',
    type: 'Final examination essay',
    template: 'academic',
    meta: ['Spring 2024', 'Dept. of Philosophy'],
    words: '2,709 words',
    blurb: 'Heidegger’s inheritance and criticism of Husserl’s phenomenological method, '
         + 'and second-person philosophy as a framework that cannot be derived from either '
         + 'first- or third-person premises.',
    original: '../assets/writing-hermeneutics.pdf',
    content: 'essays/hermeneutics.md'
  },
  {
    slug: 'seon-bulgyo',
    title: '《원인론》에서 화엄, 그리고 선으로',
    subtitle: 'From the Yuanren lun to Huayan, and Onward to Seon',
    category: 'philosophy',
    language: 'ko',
    year: '2025',
    type: 'Final term paper',
    template: 'academic',
    meta: ['선불교', 'Dept. of Philosophy'],
    words: '6,490 characters',
    blurb: '从《原人论》出发，经华严的「事事无碍」走到禅的「本来面目」，最后把八字读作'
         + '一种被世俗化的方便——一条关于如何在语言失效处仍能言说的路径。',
    content: 'essays/seon-bulgyo.md'
  },
  {
    slug: 'huayan-gender',
    title: '화엄경 세계관과 현대 사회의 젠더 정체성',
    subtitle: 'The Huayan Worldview and Gender Identity in Contemporary Society',
    category: 'philosophy',
    language: 'ko',
    year: '2025',
    type: 'Final term paper',
    template: 'academic',
    meta: ['화엄철학', 'Dept. of Philosophy'],
    quote: '“We live in a house of mirrors and think we are looking out the windows.” — Fritz Perls',
    words: '14,382 characters',
    blurb: '以华严的十宗判教与「性空缘起」重读性别：如果「我」本无自性，那么性别认同是在'
         + '哪一种意义上被构成的，又是在哪一种意义上可以不被构成。',
    content: 'essays/huayan-gender.md'
  },
  {
    slug: 'why-the-shake',
    title: 'Why the Shake? An Exploratory fNIRS Study of Action Understanding in Humans and Dogs',
    subtitle: null,
    category: 'cognitive-science',
    language: 'en',
    year: '2026',
    type: 'Final research report',
    template: 'academic',
    meta: ['Data Analysis in Brain and Cognitive Science', 'June 2026'],
    words: '5,464 words',
    blurb: 'A pilot study of four participants: whether intention clarity, imitability and '
         + 'prefrontal fNIRS responses differ by agent and by familiarity. The analysis '
         + 'pipeline was written from scratch.',
    original: '../assets/writing-dogcog-fnirs.pdf',
    content: 'essays/why-the-shake.md'
  }
];

window.CATEGORIES = [
  { key: 'fiction',           en: 'Fiction',           zh: '小说',   ko: '소설' },
  { key: 'philosophy',        en: 'Philosophy',        zh: '哲学',   ko: '철학' },
  { key: 'cognitive-science', en: 'Cognitive Science', zh: '认知科学', ko: '인지과학' },
  { key: 'anthropology',      en: 'Anthropology',      zh: '人类学', ko: '인류학' }
];

window.LANGS = { en: 'English', zh: '中文', ko: '한국어' };
