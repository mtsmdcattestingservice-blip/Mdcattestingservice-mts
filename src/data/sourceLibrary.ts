import type { SubjectId } from '../types/mts.ts';

export type AcademicSourceTag =
  | 'PUNJAB'
  | 'SINDH'
  | 'FEDERAL'
  | 'MTS'
  | 'SYLLABUS'
  | 'PAST PAPER'
  | 'MTS ENHANCED';

export interface SourceHierarchyEntry {
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  tag: AcademicSourceTag;
  title: string;
  authority: string;
  availabilityStatus: 'UPLOADED_LOCAL' | 'CURRICULUM_ALIGNED' | 'ARCHIVE_INDEXED' | 'MTS_BOARD_CURATED';
  localAssetPath?: string;
  subjectScope: Array<SubjectId | 'all'>;
  description: string;
}

export const MTS_SOURCE_HIERARCHY: SourceHierarchyEntry[] = [
  {
    level: 1,
    tag: 'SYLLABUS',
    title: 'PM&DC Official MDCAT 2026 Curriculum & Learning Outcomes',
    authority: 'Pakistan Medical & Dental Council (PM&DC)',
    availabilityStatus: 'CURRICULUM_ALIGNED',
    subjectScope: ['all'],
    description:
      'Governing national exam blueprint (180 MCQs, 180 minutes, zero negative marking, Biology 81, Chemistry 45, Physics 36, English 9, Logical Reasoning 9).',
  },
  {
    level: 2,
    tag: 'PUNJAB',
    title: 'Punjab Textbook Board (PTB) FSc Part I & II Curriculum Reference',
    authority: 'Punjab Curriculum & Textbook Board (PCTB / UHS Alignment)',
    availabilityStatus: 'CURRICULUM_ALIGNED',
    subjectScope: ['biology', 'chemistry', 'physics', 'english'],
    description:
      'Standardized Punjab board terminology, definitions, biochemical pathways, and UHS MDCAT recall focus mapped per chapter.',
  },
  {
    level: 3,
    tag: 'SINDH',
    title: 'Sindh Textbook Board (STB) Jamshoro FSc Curriculum Reference',
    authority: 'Sindh Textbook Board (DUHS / LUMHS / NTS Alignment)',
    availabilityStatus: 'CURRICULUM_ALIGNED',
    subjectScope: ['biology', 'chemistry', 'physics', 'english'],
    description:
      'Sindh board definitions, quantitative values, enzyme/organ system explanations, and provincial MDCAT distinctions.',
  },
  {
    level: 4,
    tag: 'FEDERAL',
    title: 'Federal / National Book Foundation (NBF / FBISE) Curriculum Reference',
    authority: 'National Curriculum of Pakistan / Federal Board (SZABMU Alignment)',
    availabilityStatus: 'CURRICULUM_ALIGNED',
    subjectScope: ['biology', 'chemistry', 'physics', 'english'],
    description:
      'Updated NBF molecular terminology, clinical correlations, and modern conceptual explanations aligned with federal MDCAT.',
  },
  {
    level: 5,
    tag: 'MTS',
    title: 'MTS Uploaded Master Study Notes & Danish MTS Coursebook',
    authority: 'MDCAT Testing Service (MTS) Academic Board',
    availabilityStatus: 'UPLOADED_LOCAL',
    localAssetPath: '/assets/aistudio/MDCAT_0e5b6675.pdf',
    subjectScope: ['all'],
    description:
      'Primary uploaded workspace source files: MDCAT Complete Study Notes (61 chapters, 2,225 pages) & MTS Comprehensive Coursebook (Danish MTS Edition).',
  },
  {
    level: 6,
    tag: 'PAST PAPER',
    title: 'Verified MDCAT Solved Past Papers Archives (1998–2026)',
    authority: 'UHS, ETEA, DUHS, LUMHS, NTS, PMC, SZABMU & MTS Verified Archive',
    availabilityStatus: 'ARCHIVE_INDEXED',
    localAssetPath: '/assets/aistudio/MDCAT_Complete_Solved_Past_Papers_Archive__1998-2026__-_2_000_Chapterwise_MCQs_9a75cec4',
    subjectScope: ['all'],
    description:
      'Chapterwise verified past-paper banks across Biology (1998–2025), Chemistry (2000–2025), Physics (2000–2025), English & Logical Reasoning (2008–2025), plus 39,533+ verified QBank items.',
  },
  {
    level: 7,
    tag: 'MTS ENHANCED',
    title: 'MTS Academic Synthesis, Exam Traps & Memory Locks',
    authority: 'MDCAT Testing Service (MTS) Editorial & Assessment Engine',
    availabilityStatus: 'MTS_BOARD_CURATED',
    subjectScope: ['all'],
    description:
      'Clearly labeled exam-focused syntheses, board-difference resolutions, distractor warnings, and active recall hooks built strictly atop verified sources.',
  },
];

export interface WorkspaceSourceInventoryItem {
  id: string;
  fileName: string;
  assetPath: string;
  sourceTag: AcademicSourceTag;
  subjectScope: SubjectId | 'all';
  category: 'STUDY_BOOK' | 'COMPLETE_NOTES' | 'MCQ_BANK' | 'PAST_PAPERS' | 'CURRICULUM_LINKS';
  verified: boolean;
  notes: string;
}

export const WORKSPACE_SOURCE_LIBRARY: WorkspaceSourceInventoryItem[] = [
  {
    id: 'ws_mdcat_notes_61ch',
    fileName: 'MDCAT Complete Study Notes (61 Chapters, 2,225 Pages)',
    assetPath: '/assets/aistudio/MDCAT_0e5b6675.pdf',
    sourceTag: 'MTS',
    subjectScope: 'all',
    category: 'COMPLETE_NOTES',
    verified: true,
    notes: 'Indexed 61-chapter uploaded notes registry covering Biology, Chemistry, Physics, English & Logical Reasoning.',
  },
  {
    id: 'ws_danish_mts_book',
    fileName: 'MDCAT BOOK — Danish MTS Comprehensive Edition',
    assetPath: '/assets/aistudio/MDCAT_BOOK_DANISH_MTS_ad50ba70.pdf',
    sourceTag: 'MTS',
    subjectScope: 'all',
    category: 'STUDY_BOOK',
    verified: true,
    notes: 'Uploaded MTS core coursebook with chapter concepts and practice items.',
  },
  {
    id: 'ws_bulk_30k_qbank',
    fileName: 'MTS 30,000 MCQ Question Bank (5,394 Pages)',
    assetPath: '/assets/aistudio/MTS_30_000_MCQ_Question_Bank___complete_PDF__5_394_pages_fb069ec7.pdf',
    sourceTag: 'MTS',
    subjectScope: 'all',
    category: 'MCQ_BANK',
    verified: true,
    notes: '30,000 parsed & checksum-audited MCQs across 61 official MDCAT chapters.',
  },
  {
    id: 'ws_9150_ek_pdf',
    fileName: 'MDCAT Complete MCQs — 61 Chapters, 9,150 MCQs',
    assetPath: '/assets/aistudio/MDCAT_Complete_MCQs_-_Ek_PDF__61_Chapters__9150_MCQs_103f15d3.pdf',
    sourceTag: 'MTS',
    subjectScope: 'all',
    category: 'MCQ_BANK',
    verified: true,
    notes: '9,150 immutable verified baseline MCQs with answer keys and explanations.',
  },
  {
    id: 'ws_past_bio',
    fileName: 'MDCAT Past Papers — Biology Complete Chapterwise Solved Bank (1998–2025)',
    assetPath: '/assets/aistudio/MDCAT_Past_Papers_-_Biology_Complete_Chapterwise_Solved_Bank__1998-2025__43c6dca6',
    sourceTag: 'PAST PAPER',
    subjectScope: 'biology',
    category: 'PAST_PAPERS',
    verified: true,
    notes: 'UHS, ETEA, DUHS, LUMHS, NTS, PMC & SZABMU solved Biology past paper archive.',
  },
  {
    id: 'ws_past_chem',
    fileName: 'MDCAT Past Papers — Chemistry Complete Chapterwise Solved Bank (2000–2025)',
    assetPath: '/assets/aistudio/MDCAT_Past_Papers_-_Chemistry_Complete_Chapterwise_Solved_Bank__2000-2025__25865ddc',
    sourceTag: 'PAST PAPER',
    subjectScope: 'chemistry',
    category: 'PAST_PAPERS',
    verified: true,
    notes: 'Chapterwise solved Chemistry past papers with examiner rationales.',
  },
  {
    id: 'ws_past_phys',
    fileName: 'MDCAT Past Papers — Physics Complete Chapterwise Solved Bank (2000–2025)',
    assetPath: '/assets/aistudio/MDCAT_Past_Papers_-_Physics_Complete_Chapterwise_Solved_Bank__2000-2025__ed5ae9e8',
    sourceTag: 'PAST PAPER',
    subjectScope: 'physics',
    category: 'PAST_PAPERS',
    verified: true,
    notes: 'Chapterwise solved Physics numerical & conceptual past papers.',
  },
  {
    id: 'ws_past_eng_lr',
    fileName: 'MDCAT Past Papers — English & Logical Reasoning Solved Bank (2008–2025)',
    assetPath: '/assets/aistudio/MDCAT_Past_Papers_-_English___Logical_Reasoning_Solved_Bank__2008-2025__672212dc',
    sourceTag: 'PAST PAPER',
    subjectScope: 'english',
    category: 'PAST_PAPERS',
    verified: true,
    notes: 'Solved grammar, vocabulary, comprehension, and logical reasoning past papers.',
  },
  {
    id: 'ws_past_master',
    fileName: 'MDCAT Complete Solved Past Papers Archive (1998–2026) — 2,000 Chapterwise MCQs',
    assetPath: '/assets/aistudio/MDCAT_Complete_Solved_Past_Papers_Archive__1998-2026__-_2_000_Chapterwise_MCQs_9a75cec4',
    sourceTag: 'PAST PAPER',
    subjectScope: 'all',
    category: 'PAST_PAPERS',
    verified: true,
    notes: 'Cross-province solved MDCAT past paper archive.',
  },
  {
    id: 'ws_master_2000',
    fileName: 'MDCAT Master Question Bank — 2,000 High-Yield MCQs by Subject & Chapter',
    assetPath: '/assets/aistudio/MDCAT_Master_Question_Bank_-_2_000_High-Yield_MCQs_by_Subject___Chapter_c6b3215f',
    sourceTag: 'MTS',
    subjectScope: 'all',
    category: 'MCQ_BANK',
    verified: true,
    notes: 'High-yield subject & chapter structured MCQ framework.',
  },
  {
    id: 'ws_material_links',
    fileName: 'MTS Academic Material Links & Provincial Resource Directory',
    assetPath: '/assets/aistudio/all_material_links__a0f993d7',
    sourceTag: 'SYLLABUS',
    subjectScope: 'all',
    category: 'CURRICULUM_LINKS',
    verified: true,
    notes: 'Verified provincial resource links (Punjab, Sindh, Federal, KIPS/Past Paper directories).',
  },
];
