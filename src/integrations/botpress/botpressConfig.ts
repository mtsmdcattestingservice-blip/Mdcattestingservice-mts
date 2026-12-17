export const BOTPRESS_BOT_ID = '4fba0195-97cf-4edd-a446-afebb6ef8ba2' as const;
export const BOTPRESS_BASE_URL = 'https://vdk-viber-runtime-prod.bot.botpress.host' as const;
export const BOTPRESS_CSS_URL = `${BOTPRESS_BASE_URL}/edge/webchat.css` as const;
export const BOTPRESS_JS_URL = `${BOTPRESS_BASE_URL}/edge/webchat.js` as const;
export const BOTPRESS_CONFIG_URL = `${BOTPRESS_BASE_URL}/edge/bots/${BOTPRESS_BOT_ID}/config` as const;
export const BOTPRESS_EDGE_URL = `${BOTPRESS_BASE_URL}/edge/?botId=${BOTPRESS_BOT_ID}` as const;

export const MTS_ZENO_PRODUCT = {
  brand: 'MDCAT TESTING SERVICE',
  shortBrand: 'MTS',
  name: 'MTS Zeno',
  publicTitle: 'Zeno by MTS — Your AI-Powered MDCAT Guide',
  tagline: 'Your AI-Powered MDCAT Guide',
  motto: 'Learn. Prepare. Excel.',
  greeting: 'Assalamu Alaikum! I’m Zeno, your MTS AI Guide.',
  supportingText:
    'Ask me about MDCAT preparation, Biology, Chemistry, Physics, English, Logical Reasoning, MTS tests, study planning, and more.',
  avatarUrl: '/assets/aistudio/2fa3df12-36a8-4c2a-b8b3-64aa5d043408_6f84881a.png',
  unavailableMessage: 'Zeno is temporarily unavailable. Please try again shortly.',
} as const;

export interface ZenoFeatureCard {
  id: string;
  number: string;
  title: string;
  description: string;
}

export const ZENO_FEATURE_CARDS: readonly ZenoFeatureCard[] = [
  {
    id: 'mdcat-questions',
    number: '01',
    title: 'MDCAT Questions',
    description:
      'Discuss chapter-level Biology, Chemistry, Physics, English, and Logical Reasoning questions aligned with PM&DC exam expectations.',
  },
  {
    id: 'concept-explanations',
    number: '02',
    title: 'Concept Explanations',
    description:
      'Break down complex mechanisms, physiological pathways, organic reactions, and physics laws into clear, structured academic steps.',
  },
  {
    id: 'study-guidance',
    number: '03',
    title: 'Study Guidance',
    description:
      'Build focused daily revision schedules, prioritize high-yield chapters, and balance syllabus review with timed MCQ practice.',
  },
  {
    id: 'mts-platform-help',
    number: '04',
    title: 'MTS Platform Help',
    description:
      'Get clear answers on MTS Digital Books, Student Access IDs, JazzCash enrollment steps, and how to use your study workspace.',
  },
  {
    id: 'test-qbank-guidance',
    number: '05',
    title: 'Test & QBank Guidance',
    description:
      'Learn how to approach chapterwise practice banks, 180-MCQ Full-Length Practice Papers, and post-test mistake analysis.',
  },
  {
    id: 'exam-preparation-support',
    number: '06',
    title: 'Exam Preparation Support',
    description:
      'Stay structured throughout your MDCAT journey with calm, exam-focused guidance on pacing, accuracy, and revision strategy.',
  },
] as const;

export interface ZenoQuickPrompt {
  id: string;
  label: string;
  category: string;
}

export const ZENO_QUICK_PROMPTS: readonly ZenoQuickPrompt[] = [
  {
    id: 'prompt-biology',
    label: 'Explain a Biology concept',
    category: 'Biology',
  },
  {
    id: 'prompt-prepare',
    label: 'Help me prepare for MDCAT',
    category: 'Strategy',
  },
  {
    id: 'prompt-physics',
    label: 'Give me a Physics concept explanation',
    category: 'Physics',
  },
  {
    id: 'prompt-chemistry',
    label: 'Explain this Chemistry topic',
    category: 'Chemistry',
  },
  {
    id: 'prompt-revise',
    label: 'How should I revise today?',
    category: 'Revision',
  },
  {
    id: 'prompt-mts-test',
    label: 'Help me understand an MTS test',
    category: 'MTS Tests',
  },
] as const;
