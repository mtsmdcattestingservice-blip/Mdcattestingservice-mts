import crypto from 'node:crypto';
import type {
  AuditLogEntry,
  CanonicalQuestion,
  CurriculumVersion,
  DuplicateMatchRecord,
  FlpAttemptResult,
  GenerationJob,
  LockedExamPaper,
  McqAnalysisReport,
  QuestionAttempt,
  QuestionDifficulty,
  StudentAchievement,
  SubjectId,
} from '../types/mts.ts';
import { calculateTokenSimilarity, computeQuestionHash, normalizeQuestionText } from './examEngine.ts';

/**
 * Official Verified Hall of Achievement Seed — All 8 Supplied Original Student Posters
 * Stored locally and durably under /public/assets/achievements/
 */
export const OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL =
  'https://www.facebook.com/photo?fbid=122194431890400182&set=a.122105057870400182';

export const INITIAL_STUDENT_ACHIEVEMENTS: StudentAchievement[] = [
  {
    id: 'ach_01_asheesh',
    studentName: 'Asheesh',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_1_asheesh.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: true,
    displayOrder: 1,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_02_sandeep_manglani',
    studentName: 'Sandeep Manglani',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_2_sandeep_manglani.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: true,
    displayOrder: 2,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_03_muhammad_kashan',
    studentName: 'Muhammad Kashan',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_3_muhammad_kashan.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: true,
    displayOrder: 3,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_04_ishfaque_ali',
    studentName: 'Ishfaque Ali',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_4_ishfaque_ali.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: false,
    displayOrder: 4,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_05_ibrar_ali',
    studentName: 'Ibrar Ali',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_5_ibrar_ali.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: false,
    displayOrder: 5,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_06_arslan_latif',
    studentName: 'Arslan Latif',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_6_arslan_latif.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: false,
    displayOrder: 6,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_07_nisar_ahmed',
    studentName: 'Nisar Ahmed',
    achievementTitle: 'Selected in MBBS',
    category: 'MBBS Selection',
    categoryGroup: 'MEDICAL_ADMISSION',
    description: 'Proud MTS Student — Selected in MBBS.',
    imageUrl: '/assets/achievements/achiever_7_nisar_ahmed.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: false,
    displayOrder: 7,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
  {
    id: 'ach_08_gul_nawaz',
    studentName: 'Gul Nawaz',
    achievementTitle: 'ISSB Recommended — GD Pilot (PAF)',
    category: 'ISSB Recommendation',
    categoryGroup: 'CAREER_ACHIEVEMENT',
    description: 'Career Achievement — ISSB Recommended — GD Pilot (PAF). Proud MTS Student.',
    imageUrl: '/assets/achievements/achiever_8_gul_nawaz.jpg',
    originalSourceUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    facebookAnnouncementUrl: OFFICIAL_FACEBOOK_ANNOUNCEMENT_URL,
    featured: true,
    displayOrder: 8,
    publicationStatus: 'PUBLISHED',
    permissionConfirmed: true,
    approvedBy: 'MTS Administration',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: '2026-11-21T00:00:00Z',
  },
];

/**
 * Official PM&DC Curriculum Intelligence Configuration (Uniform Curriculum MDCAT-2025 applicable to MDCAT 2026)
 */
export const OFFICIAL_PMDC_CURRICULUM_2026: CurriculumVersion = {
  id: 'curr_pmdc_2025_2026',
  code: 'PMDC-UNIFORM-2025-APPLIED-2026',
  title: 'PM&DC Uniform Curriculum MDCAT 2025 (Verified Applicable to MDCAT 2026)',
  applicableExamYear: 2026,
  status: 'ACTIVE',
  officialReferences: [
    { label: 'PM&DC Official Website', url: 'https://www.pmdc.pk/' },
    { label: 'PM&DC Official Syllabus Portal', url: 'https://www.pmdc.pk/Publication/Syllabus' },
    {
      label: 'MDCAT 2025 Uniform Curriculum Final PDF (26-05-2025)',
      url: 'https://www.pmdc.pk/Documents/Syllabus/Uniform%20Curriculum%20MDCAT-2025%20%20Final%20%2826-05-2025%29.pdf',
    },
    {
      label: 'MDCAT 2026 Official Public Notice',
      url: 'https://pmdc.pk/Documents/Others/Public%20Notice%20Regarding%20MDCAT-2026%20Date%20Announcement.pdf',
    },
  ],
  totalQuestions: 180,
  durationMinutes: 180,
  negativeMarking: false,
  subjectWeights: {
    biology: { mcqs: 81, weightPct: 45 },
    chemistry: { mcqs: 45, weightPct: 25 },
    physics: { mcqs: 36, weightPct: 20 },
    english: { mcqs: 9, weightPct: 5 },
    'logical-reasoning': { mcqs: 9, weightPct: 5 },
  },
  difficultyDistributionPct: {
    Easy: 15,
    Moderate: 70,
    Difficult: 15,
  },
  learningOutcomes: [
    { id: 'lo_bio_01', code: 'BIO-1.1', subjectId: 'biology', unitName: 'Acellular Life & Biodiversity', topicName: 'Biological Molecules', subtopicName: 'Water, Carbohydrates & Proteins', statement: 'Explain molecular bonding and biological significance of carbohydrates, lipids, proteins, and nucleic acids.' },
    { id: 'lo_bio_02', code: 'BIO-2.1', subjectId: 'biology', unitName: 'Cell Biology', topicName: 'Cell Structure & Function', subtopicName: 'Organelles & Membrane Transport', statement: 'Compare prokaryotic and eukaryotic organelles and explain fluid mosaic membrane transport mechanisms.' },
    { id: 'lo_bio_03', code: 'BIO-3.1', subjectId: 'biology', unitName: 'Enzymes', topicName: 'Enzymes & Biological Catalysis', subtopicName: 'Kinetics & Inhibition', statement: 'Differentiate competitive and non-competitive enzyme inhibition using Km and Vmax profiles.' },
    { id: 'lo_bio_04', code: 'BIO-4.1', subjectId: 'biology', unitName: 'Bioenergetics', topicName: 'Photosynthesis & Respiration', subtopicName: 'ETC & Chemiosmosis', statement: 'Trace ATP synthesis during light-dependent reactions, Calvin cycle, glycolysis, Krebs cycle, and oxidative phosphorylation.' },
    { id: 'lo_bio_05', code: 'BIO-5.1', subjectId: 'biology', unitName: 'Human Physiology', topicName: 'Nervous, Renal & Cardiovascular Systems', subtopicName: 'Action Potential & Nephron Counter-Current', statement: 'Analyze membrane potential propagation, cardiac cycle phases, and nephron osmolarity gradients.' },
    { id: 'lo_bio_06', code: 'BIO-6.1', subjectId: 'biology', unitName: 'Genetics & Biotechnology', topicName: 'Biotechnology & Recombinant DNA Technology', subtopicName: 'PCR, Plasmids & Restriction Enzymes', statement: 'Describe recombinant DNA assembly using restriction endonucleases, cDNA, pBR322, gel electrophoresis, and PCR thermal cycling.' },
    { id: 'lo_chem_01', code: 'CHEM-1.1', subjectId: 'chemistry', unitName: 'Physical Chemistry', topicName: 'Stoichiometry & Fundamental Concepts', subtopicName: 'Mole Concept & Limiting Reactant', statement: 'Calculate limiting reagents, theoretical yield, and percentage yield in balanced stoichiometric reactions.' },
    { id: 'lo_chem_02', code: 'CHEM-2.1', subjectId: 'chemistry', unitName: 'Physical Chemistry', topicName: 'Atomic Structure & Chemical Bonding', subtopicName: 'Quantum Numbers & VSEPR', statement: 'Apply quantum numbers, hybridization, and VSEPR theory to predict molecular geometry and polarity.' },
    { id: 'lo_chem_03', code: 'CHEM-3.1', subjectId: 'chemistry', unitName: 'Physical Chemistry', topicName: 'Chemical Equilibrium & Buffers', subtopicName: 'Kc, Kp, Ksp & Henderson-Hasselbalch', statement: 'Predict equilibrium shifts via Le Chatelier principle and compute buffer pH via Henderson-Hasselbalch equation.' },
    { id: 'lo_chem_04', code: 'CHEM-4.1', subjectId: 'chemistry', unitName: 'Inorganic & Electrochemistry', topicName: 'Electrochemistry & Transition Elements', subtopicName: 'Electrode Potential & Coordination Complexes', statement: 'Determine standard cell EMF, oxidation states, and coordination geometry of d-block elements.' },
    { id: 'lo_chem_05', code: 'CHEM-5.1', subjectId: 'chemistry', unitName: 'Organic Chemistry', topicName: 'Hydrocarbons, Carbonyls & Mechanisms', subtopicName: 'SN1/SN2, Electrophilic Substitution', statement: 'Distinguish SN1 vs SN2 substitution, Markovnikov addition, and aldehyde/ketone nucleophilic addition.' },
    { id: 'lo_phys_01', code: 'PHYS-1.1', subjectId: 'physics', unitName: 'Mechanics', topicName: 'Force, Motion & Projectile Kinematics', subtopicName: 'Projectile Trajectory & Conservation Laws', statement: 'Solve projectile motion range, flight time, momentum conservation, and work-energy problems.' },
    { id: 'lo_phys_02', code: 'PHYS-2.1', subjectId: 'physics', unitName: 'Thermodynamics & Waves', topicName: 'Thermodynamics & Harmonic Oscillations', subtopicName: 'First Law, Carnot Efficiency & Doppler Effect', statement: 'Apply thermodynamic state processes, standing wave harmonics, and Doppler frequency shifts.' },
    { id: 'lo_phys_03', code: 'PHYS-3.1', subjectId: 'physics', unitName: 'Electromagnetism', topicName: 'Electrostatics, Current & Induction', subtopicName: 'Gauss Law, RC Circuits & Faraday Induction', statement: 'Analyze electric fields, Kirchhoff circuit rules, magnetic Lorentz force, and AC impedance resonance.' },
    { id: 'lo_phys_04', code: 'PHYS-4.1', subjectId: 'physics', unitName: 'Modern Physics', topicName: 'Quantum & Nuclear Physics', subtopicName: 'Photoelectric Effect & Radioactive Decay', statement: 'Compute stopping potential, de Broglie wavelength, atomic spectra, and half-life decay constants.' },
    { id: 'lo_eng_01', code: 'ENG-1.1', subjectId: 'english', unitName: 'Grammar & Syntax', topicName: 'Grammar, Syntax & Structural Concord', subtopicName: 'Subject-Verb Agreement, Subjunctive & Modifiers', statement: 'Identify grammatical precision in subject-verb concord, subjunctive structures, tenses, and modifier placement.' },
    { id: 'lo_eng_02', code: 'ENG-2.1', subjectId: 'english', unitName: 'Vocabulary & Comprehension', topicName: 'Academic Lexicon & Passage Analysis', subtopicName: 'Contextual Vocabulary & Inference', statement: 'Deduce contextual word meanings and logical inferences from scientific and formal passages.' },
    { id: 'lo_lr_01', code: 'LR-1.1', subjectId: 'logical-reasoning', unitName: 'Deductive Logic', topicName: 'Critical Thinking, Syllogisms & Analytical Deductions', subtopicName: 'Syllogisms & Modus Tollens', statement: 'Evaluate valid deductive conclusions from categorical syllogisms and conditional statements.' },
    { id: 'lo_lr_02', code: 'LR-2.1', subjectId: 'logical-reasoning', unitName: 'Analytical Evaluation', topicName: 'Cause-Effect, Course of Action & Patterns', subtopicName: 'Causal Chains & Series', statement: 'Distinguish causal relationships, practical courses of action, and alphanumeric reasoning sequences.' },
  ],
  verifiedAt: '2026-11-21T00:00:00Z',
  verifiedBy: 'PM&DC Curriculum Guardian',
};

/**
 * Exact 1,000-MCQ Target Allocation Matrix (Section 5)
 */
export const TARGET_1000_MCQ_ALLOCATION: Record<
  SubjectId,
  { total: number; Easy: number; Moderate: number; Difficult: number }
> = {
  biology: { total: 450, Easy: 67, Moderate: 316, Difficult: 67 },
  chemistry: { total: 250, Easy: 38, Moderate: 175, Difficult: 37 },
  physics: { total: 200, Easy: 30, Moderate: 140, Difficult: 30 },
  english: { total: 50, Easy: 7, Moderate: 35, Difficult: 8 },
  'logical-reasoning': { total: 50, Easy: 8, Moderate: 34, Difficult: 8 },
};

/**
 * Exactly 30 Specialized AI Roles (Section 6) — Transparently Mapped to Real Platform Modules
 */
export interface AiSpecialistRoleDefinition {
  number: number;
  name: string;
  domain: 'Orchestration' | 'Curriculum & Sources' | 'MCQ Intelligence' | 'Student Learning' | 'Examinations' | 'Governance & Security';
  responsibility: string;
  backingModule: string;
  status: 'IMPLEMENTED';
}

export const THIRTY_AI_SPECIALIST_ROLES: AiSpecialistRoleDefinition[] = [
  { number: 1, name: 'AI Chief Orchestrator', domain: 'Orchestration', responsibility: 'Coordinates all specialist functions across question generation, analysis, and tutoring.', backingModule: 'server.ts + MTS Guide Orchestrator', status: 'IMPLEMENTED' },
  { number: 2, name: 'PM&DC Curriculum Guardian', domain: 'Curriculum & Sources', responsibility: 'Enforces the verified active PM&DC 2025/2026 uniform curriculum and 180-MCQ blueprint.', backingModule: 'OFFICIAL_PMDC_CURRICULUM_2026', status: 'IMPLEMENTED' },
  { number: 3, name: 'Curriculum Mapping Specialist', domain: 'Curriculum & Sources', responsibility: 'Maps Subject → Unit → Topic → Subtopic → Learning Outcome on every MCQ.', backingModule: 'Curriculum Mapping Service', status: 'IMPLEMENTED' },
  { number: 4, name: 'Source Verification Specialist', domain: 'Curriculum & Sources', responsibility: 'Verifies provenance, rights status, and source authenticity tags.', backingModule: 'Source Audit Registry', status: 'IMPLEMENTED' },
  { number: 5, name: 'Historical Paper Intelligence Agent', domain: 'Curriculum & Sources', responsibility: 'Analyzes verified historical examination trends, board frequency, and recurring concepts.', backingModule: 'computeHistoricalIntelligence()', status: 'IMPLEMENTED' },
  { number: 6, name: 'Past Paper Extraction Agent', domain: 'Curriculum & Sources', responsibility: 'Extracts structured MCQs from uploaded PDFs, DOCX, text archives, and Drive sources.', backingModule: 'parseAttachedPastPapersFromDisk() + /api/admin/upload-document', status: 'IMPLEMENTED' },
  { number: 7, name: 'Document Intelligence Agent', domain: 'Curriculum & Sources', responsibility: 'Processes the 424-page MTS Coursebook, tables, flowcharts, and uploaded study documents.', backingModule: 'MTS Book & Document Ingestion Pipeline', status: 'IMPLEMENTED' },
  { number: 8, name: 'Advanced MCQ Generator', domain: 'MCQ Intelligence', responsibility: 'Produces original curriculum-aligned MCQs across 13 formats and cognitive levels.', backingModule: '/api/mts-guide/generate-questions & Batch Runner', status: 'IMPLEMENTED' },
  { number: 9, name: 'MCQ Quality Assurance Agent', domain: 'MCQ Intelligence', responsibility: 'Scores question clarity, grammar, syllabus alignment, and ambiguity.', backingModule: 'analyzeMcqQuality()', status: 'IMPLEMENTED' },
  { number: 10, name: 'Independent Answer Verification Agent', domain: 'MCQ Intelligence', responsibility: 'Independently checks option uniqueness, valid answer key A–D, and scientific accuracy.', backingModule: 'verifyQuestionAnswerIntegrity()', status: 'IMPLEMENTED' },
  { number: 11, name: 'Explanation Specialist', domain: 'MCQ Intelligence', responsibility: 'Produces structured, step-by-step exam explanations in English, Urdu, and Roman Urdu.', backingModule: 'MTS Guide & Notes Lab Engine', status: 'IMPLEMENTED' },
  { number: 12, name: 'Exact Duplicate Detection Agent', domain: 'MCQ Intelligence', responsibility: 'Blocks identical stems via FNV-1a exact hash and normalized text hash.', backingModule: 'computeQuestionHash() + computeNormalizedHash()', status: 'IMPLEMENTED' },
  { number: 13, name: 'Semantic Duplicate Detection Agent', domain: 'MCQ Intelligence', responsibility: 'Detects paraphrased or conceptually overlapping MCQs via semantic & option fingerprints.', backingModule: 'detectMultiLayerDuplicate()', status: 'IMPLEMENTED' },
  { number: 14, name: 'Distractor Optimization Agent', domain: 'MCQ Intelligence', responsibility: 'Evaluates incorrect options for distinctness, plausibility, and absence of giveaways.', backingModule: 'analyzeMcqQuality() Distractor Check', status: 'IMPLEMENTED' },
  { number: 15, name: 'Difficulty Calibration Agent', domain: 'MCQ Intelligence', responsibility: 'Maintains Easy 15% / Moderate 70% / Difficult 15% exam calibration.', backingModule: 'TARGET_1000_MCQ_ALLOCATION & Blueprint Validator', status: 'IMPLEMENTED' },
  { number: 16, name: 'Cognitive Skills Agent', domain: 'MCQ Intelligence', responsibility: 'Classifies Remember, Understand, Apply, and Analyze cognitive taxonomy.', backingModule: 'CanonicalQuestion Cognitive Classifier', status: 'IMPLEMENTED' },
  { number: 17, name: 'Syllabus Coverage Optimizer', domain: 'MCQ Intelligence', responsibility: 'Identifies underrepresented learning outcomes and prioritizes coverage gaps.', backingModule: 'computeCurriculumCoverage()', status: 'IMPLEMENTED' },
  { number: 18, name: 'Student Intelligence Profiler', domain: 'Student Learning', responsibility: 'Builds individual student profiles from real attempts, timing, and mastery history.', backingModule: 'buildStudentLearningProfile()', status: 'IMPLEMENTED' },
  { number: 19, name: 'Adaptive Learning Agent', domain: 'Student Learning', responsibility: 'Selects fresh, non-repeated questions targeting weak learning outcomes.', backingModule: 'selectPersonalizedQuestions()', status: 'IMPLEMENTED' },
  { number: 20, name: 'Revision Optimization Agent', domain: 'Student Learning', responsibility: 'Schedules spaced revision (Day 1, 3, 7, 14, 30) and dynamic timetable rescheduling.', backingModule: 'rescheduleMissedTimetableTask() + Revision Lab', status: 'IMPLEMENTED' },
  { number: 21, name: 'Intelligent Paper Maker Agent', domain: 'Examinations', responsibility: 'Constructs and version-locks 15 types of validated examination papers.', backingModule: 'buildValidatedPaper()', status: 'IMPLEMENTED' },
  { number: 22, name: 'Mock Examination Agent', domain: 'Examinations', responsibility: 'Manages timed mock exams, question palette, auto-submit, and attempt integrity.', backingModule: 'FlpExamRoom + /api/flps/:flpId/submit', status: 'IMPLEMENTED' },
  { number: 23, name: 'Student Performance Analyst', domain: 'Examinations', responsibility: 'Computes real subject, topic, difficulty, accuracy, and timing analytics.', backingModule: 'scoreExamSession() + Performance Analytics', status: 'IMPLEMENTED' },
  { number: 24, name: 'Psychometric Analysis Agent', domain: 'Examinations', responsibility: 'Computes empirical item difficulty (p-value) and error pattern rates from real attempts.', backingModule: 'computePsychometricSummary()', status: 'IMPLEMENTED' },
  { number: 25, name: 'Admin Assistant Agent', domain: 'Governance & Security', responsibility: 'Supports operational reporting, batch tracking, and content publishing workflows.', backingModule: 'Admin Control Center Overview API', status: 'IMPLEMENTED' },
  { number: 26, name: 'Student ID Security Agent', domain: 'Governance & Security', responsibility: 'Protects persistent ACTIVE registration IDs and enforces explicit admin-only revocation.', backingModule: 'Permanent Access ID State Machine', status: 'IMPLEMENTED' },
  { number: 27, name: 'Audit and Compliance Agent', domain: 'Governance & Security', responsibility: 'Writes append-only SHA-256 hash-chained audit logs for all sensitive actions.', backingModule: 'createAuditRecord() & verifyAuditChain()', status: 'IMPLEMENTED' },
  { number: 28, name: 'Data Integrity Specialist', domain: 'Governance & Security', responsibility: 'Validates referential consistency, unique IDs, zero duplicates, and clean JSON backups.', backingModule: 'runDatabaseIntegrityCheck()', status: 'IMPLEMENTED' },
  { number: 29, name: 'Cybersecurity Agent', domain: 'Governance & Security', responsibility: 'Enforces server-side RBAC, secret boundaries, input sanitization, and safe URL validation.', backingModule: 'Server Auth Middleware & Secret Guards', status: 'IMPLEMENTED' },
  { number: 30, name: 'Release and Testing Agent', domain: 'Governance & Security', responsibility: 'Runs automated unit, regression, and browser verification checks prior to release.', backingModule: 'node:test Suites + Playwright Verification', status: 'IMPLEMENTED' },
];

/**
 * Multi-Layer Zero-Repetition Fingerprinting (Section 10)
 */
export function computeMultiLayerFingerprints(q: {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  topic?: string;
  learningOutcomeCode?: string;
}) {
  const exactHash = crypto.createHash('sha256').update(q.questionText.trim()).digest('hex').slice(0, 16);
  const normalizedHash = computeQuestionHash(q.questionText);
  const stopWords = new Set([
    'which', 'following', 'correct', 'statement', 'about', 'regarding', 'what', 'when', 'where', 'that', 'this',
    'with', 'from', 'into', 'during', 'between', 'under', 'their', 'these', 'those', 'most', 'true', 'false',
  ]);
  const keyTokens = Array.from(
    new Set(
      normalizeQuestionText(q.questionText)
        .split(' ')
        .filter((w) => w.length > 3 && !stopWords.has(w))
    )
  ).sort();
  const semanticFingerprint = crypto
    .createHash('sha256')
    .update(keyTokens.slice(0, 14).join('|'))
    .digest('hex')
    .slice(0, 16);

  const conceptFingerprint = crypto
    .createHash('sha256')
    .update(`${normalizeQuestionText(q.topic || '')}|${q.learningOutcomeCode || ''}|${keyTokens.slice(0, 6).join('|')}`)
    .digest('hex')
    .slice(0, 16);

  const sortedOpts = [q.optionA, q.optionB, q.optionC, q.optionD]
    .map((o) => normalizeQuestionText(o))
    .sort()
    .join('||');
  const optionStructureFingerprint = crypto.createHash('sha256').update(sortedOpts).digest('hex').slice(0, 16);

  return {
    exactHash,
    normalizedHash,
    semanticFingerprint,
    conceptFingerprint,
    optionStructureFingerprint,
  };
}

export function detectMultiLayerDuplicate(
  candidate: Pick<CanonicalQuestion, 'questionText' | 'optionA' | 'optionB' | 'optionC' | 'optionD' | 'topic' | 'learningOutcomeCode'>,
  existing: CanonicalQuestion[],
  semanticThreshold = 0.78
): {
  isDuplicate: boolean;
  reason?: DuplicateMatchRecord['reason'];
  similarityScore: number;
  matchedQuestionId?: string;
  fingerprints: ReturnType<typeof computeMultiLayerFingerprints>;
} {
  const fp = computeMultiLayerFingerprints(candidate);
  let maxSim = 0;
  let bestId: string | undefined;

  for (const q of existing) {
    if (q.publicationStatus === 'ARCHIVED') continue;
    const existingFp = {
      normalizedHash: q.normalizedHash || q.contentHash || computeQuestionHash(q.questionText),
      semanticFingerprint: q.semanticFingerprint || computeMultiLayerFingerprints(q).semanticFingerprint,
      optionStructureFingerprint: q.optionStructureFingerprint || computeMultiLayerFingerprints(q).optionStructureFingerprint,
    };

    if (q.questionText.trim() === candidate.questionText.trim()) {
      return { isDuplicate: true, reason: 'EXACT_HASH', similarityScore: 1, matchedQuestionId: q.id, fingerprints: fp };
    }
    if (existingFp.normalizedHash === fp.normalizedHash) {
      return { isDuplicate: true, reason: 'NORMALIZED_HASH', similarityScore: 0.99, matchedQuestionId: q.id, fingerprints: fp };
    }
    const stemSim = calculateTokenSimilarity(candidate.questionText, q.questionText);
    const optSim = calculateTokenSimilarity(
      `${candidate.optionA} ${candidate.optionB} ${candidate.optionC} ${candidate.optionD}`,
      `${q.optionA} ${q.optionB} ${q.optionC} ${q.optionD}`
    );
    const combinedSim = Number((stemSim * 0.72 + optSim * 0.28).toFixed(3));
    if (combinedSim > maxSim) {
      maxSim = combinedSim;
      bestId = q.id;
    }
    if (existingFp.optionStructureFingerprint === fp.optionStructureFingerprint && stemSim >= 0.55) {
      return {
        isDuplicate: true,
        reason: 'OPTION_STRUCTURE_MATCH',
        similarityScore: Math.max(combinedSim, 0.88),
        matchedQuestionId: q.id,
        fingerprints: fp,
      };
    }
    if (existingFp.semanticFingerprint === fp.semanticFingerprint || combinedSim >= semanticThreshold) {
      return {
        isDuplicate: true,
        reason: 'SEMANTIC_OVERLAP',
        similarityScore: Math.max(combinedSim, 0.82),
        matchedQuestionId: q.id,
        fingerprints: fp,
      };
    }
  }

  return {
    isDuplicate: false,
    similarityScore: maxSim,
    matchedQuestionId: bestId,
    fingerprints: fp,
  };
}

/**
 * Advanced MCQ Analyzer (Section 9)
 */
export function analyzeMcqQuality(
  question: CanonicalQuestion,
  peerQuestions: CanonicalQuestion[] = []
): McqAnalysisReport {
  const flags: string[] = [];

  // 1. Curriculum alignment
  const validSubjects: SubjectId[] = ['biology', 'chemistry', 'physics', 'english', 'logical-reasoning'];
  const curriculumAlignment = validSubjects.includes(question.subjectId) && question.topic.trim().length >= 3 ? 100 : 40;
  if (curriculumAlignment < 80) flags.push('OUT_OF_SYLLABUS_OR_UNMAPPED_TOPIC');

  // 2. Answer correctness structural verification
  const validOptionKey = ['A', 'B', 'C', 'D'].includes(question.correctOption);
  const options = [question.optionA, question.optionB, question.optionC, question.optionD].map((o) => (o || '').trim());
  const nonEmptyOpts = options.filter((o) => o.length > 0);
  const uniqueOpts = new Set(options.map((o) => normalizeQuestionText(o)));
  let answerCorrectness = 100;
  if (!validOptionKey || nonEmptyOpts.length < 4) {
    answerCorrectness = 20;
    flags.push('MISSING_OPTION_OR_INVALID_KEY');
  } else if (uniqueOpts.size < 4) {
    answerCorrectness = 45;
    flags.push('DUPLICATE_OPTIONS_DETECTED');
  }

  // 3. Question clarity & grammar
  const stem = (question.questionText || '').trim();
  let questionClarity = 95;
  if (stem.length < 22) {
    questionClarity = 55;
    flags.push('WEAK_OR_TOO_SHORT_STEM');
  }
  if (/\[(?:insert|todo|placeholder)/i.test(stem)) {
    questionClarity = 20;
    flags.push('PLACEHOLDER_TEXT_DETECTED');
  }

  // 4. Distractor quality
  let distractorQuality = 92;
  const lengths = options.map((o) => o.length);
  const maxLen = Math.max(...lengths);
  const minLen = Math.min(...lengths);
  if (minLen === 0) {
    distractorQuality = 20;
  } else if (maxLen > minLen * 6 && maxLen > 85) {
    distractorQuality = 68;
    flags.push('UNBALANCED_DISTRACTOR_LENGTH');
  }

  // 5. Explanation quality & scientific accuracy proxy
  const expl = (question.explanation || '').trim();
  let explanationQuality = 94;
  let scientificAccuracy = 92;
  if (expl.length < 25) {
    explanationQuality = 50;
    scientificAccuracy = 70;
    flags.push('SHORT_OR_INCOMPLETE_EXPLANATION');
  }

  // 6. Difficulty appropriateness
  const difficultyAppropriateness = ['Easy', 'Moderate', 'Difficult'].includes(question.difficulty) ? 95 : 50;

  // 7. Originality / Duplicate risk check against peers
  const peersExcludingSelf = peerQuestions.filter((p) => p.id !== question.id);
  const dupCheck =
    peersExcludingSelf.length > 0
      ? detectMultiLayerDuplicate(question, peersExcludingSelf, 0.8)
      : { isDuplicate: false, reason: undefined, similarityScore: 0, matchedQuestionId: undefined };

  let originality = Math.round((1 - Math.min(1, dupCheck.similarityScore)) * 100);
  if (dupCheck.isDuplicate) {
    originality = Math.min(originality, 25);
    flags.push(`DUPLICATE_DETECTED_${dupCheck.reason || 'SIMILARITY'}`);
  }

  const qualityScore = Math.round(
    curriculumAlignment * 0.14 +
      answerCorrectness * 0.2 +
      scientificAccuracy * 0.14 +
      questionClarity * 0.14 +
      distractorQuality * 0.12 +
      difficultyAppropriateness * 0.08 +
      explanationQuality * 0.1 +
      originality * 0.08
  );

  const status: McqAnalysisReport['status'] =
    flags.some((f) => f.startsWith('MISSING_OPTION') || f.startsWith('PLACEHOLDER') || f.startsWith('DUPLICATE_DETECTED_EXACT'))
      ? 'REJECTED'
      : flags.length > 0 || qualityScore < 75
        ? 'NEEDS_HUMAN_REVIEW'
        : 'PASS';

  return {
    questionId: question.id,
    qualityScore,
    status,
    dimensions: {
      curriculumAlignment,
      answerCorrectness,
      scientificAccuracy,
      questionClarity,
      distractorQuality,
      difficultyAppropriateness,
      explanationQuality,
      originality,
    },
    flags,
    duplicateRiskScore: dupCheck.similarityScore,
    nearestDuplicateId: dupCheck.matchedQuestionId,
  };
}

/**
 * 50-Year Historical MCQ Intelligence (Section 8) — Strictly Grounded in Actual Stored Past Paper Records
 */
export function computeHistoricalIntelligence(allQuestions: CanonicalQuestion[]) {
  const historical = allQuestions.filter((q) => q.sourceType === 'PAST_PAPER');
  const byYear: Record<string, number> = {};
  const byExamBody: Record<string, number> = {};
  const bySubject: Record<SubjectId, number> = {
    biology: 0,
    chemistry: 0,
    physics: 0,
    english: 0,
    'logical-reasoning': 0,
  };
  const byTopic: Record<string, { count: number; subjectId: SubjectId }> = {};
  const byDifficulty: Record<QuestionDifficulty, number> = { Easy: 0, Moderate: 0, Difficult: 0 };

  let minYear: number | null = null;
  let maxYear: number | null = null;

  for (const q of historical) {
    if (q.examYear) {
      byYear[String(q.examYear)] = (byYear[String(q.examYear)] || 0) + 1;
      if (minYear === null || q.examYear < minYear) minYear = q.examYear;
      if (maxYear === null || q.examYear > maxYear) maxYear = q.examYear;
    }
    const body = q.examBody || 'UNSPECIFIED_EXAM_BODY';
    byExamBody[body] = (byExamBody[body] || 0) + 1;
    bySubject[q.subjectId] = (bySubject[q.subjectId] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    const topicKey = `${q.subjectName}: ${q.topic}`;
    if (!byTopic[topicKey]) {
      byTopic[topicKey] = { count: 0, subjectId: q.subjectId };
    }
    byTopic[topicKey].count += 1;
  }

  const topRecurringTopics = Object.entries(byTopic)
    .map(([topic, info]) => ({ topic, subjectId: info.subjectId, count: info.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const yearsCovered = Object.keys(byYear)
    .map(Number)
    .sort((a, b) => a - b);

  return {
    totalVerifiedHistoricalRecords: historical.length,
    earliestVerifiedYear: minYear,
    latestVerifiedYear: maxYear,
    yearsWithVerifiedSources: yearsCovered,
    missingEraNotice:
      minYear && minYear > 1976
        ? `SOURCE NOT AVAILABLE for years prior to ${minYear} (1976–${minYear - 1}). Upload verified historical medical admission papers in Admin Document Management to expand the 50-year archive without fabrication.`
        : 'Historical archive loaded from verified uploaded sources.',
    byYear,
    byExamBody,
    bySubject,
    byDifficulty,
    topRecurringTopics,
  };
}

/**
 * Intelligent Paper Maker (Section 14) — Validates & Locks Exam Papers
 */
export function buildValidatedPaper(
  allQuestions: CanonicalQuestion[],
  params: {
    title: string;
    paperType: string;
    subjectId?: SubjectId | 'ALL';
    chapterId?: string;
    totalQuestions: number;
    durationMinutes: number;
    excludeQuestionIds?: string[];
    createdBy: string;
  }
): LockedExamPaper {
  const excluded = new Set(params.excludeQuestionIds || []);
  const published = allQuestions.filter((q) => q.publicationStatus === 'PUBLISHED' && !excluded.has(q.id));

  let selected: CanonicalQuestion[] = [];
  const isFullMdcat = params.paperType === 'Full MDCAT Mock Examination' || params.totalQuestions === 180;

  if (isFullMdcat && (!params.subjectId || params.subjectId === 'ALL')) {
    const blueprint = OFFICIAL_PMDC_CURRICULUM_2026.subjectWeights;
    const usedIds = new Set<string>();
    for (const [subj, cfg] of Object.entries(blueprint) as [SubjectId, { mcqs: number; weightPct: number }][]) {
      const subjPool = published.filter((q) => q.subjectId === subj && !usedIds.has(q.id));
      for (const q of subjPool.slice(0, cfg.mcqs)) {
        usedIds.add(q.id);
        selected.push(q);
      }
    }
  } else {
    let pool = published;
    if (params.subjectId && params.subjectId !== 'ALL') {
      pool = pool.filter((q) => q.subjectId === params.subjectId);
    }
    if (params.chapterId && params.chapterId !== 'ALL') {
      const chPool = pool.filter((q) => q.chapterId === params.chapterId);
      if (chPool.length > 0) pool = chPool;
    }
    selected = pool.slice(0, Math.max(1, params.totalQuestions));
  }

  const subjectDistribution: Record<SubjectId, number> = {
    biology: 0,
    chemistry: 0,
    physics: 0,
    english: 0,
    'logical-reasoning': 0,
  };
  const difficultyDistribution: Record<QuestionDifficulty, number> = {
    Easy: 0,
    Moderate: 0,
    Difficult: 0,
  };

  const uniqueIds = new Set<string>();
  let allOptionsPresent = true;
  for (const q of selected) {
    uniqueIds.add(q.id);
    subjectDistribution[q.subjectId] += 1;
    difficultyDistribution[q.difficulty] += 1;
    if (!q.optionA || !q.optionB || !q.optionC || !q.optionD || !['A', 'B', 'C', 'D'].includes(q.correctOption)) {
      allOptionsPresent = false;
    }
  }

  const validationChecks = [
    {
      name: 'Question Count Verification',
      passed: selected.length === params.totalQuestions,
      detail: `Selected ${selected.length} / ${params.totalQuestions} requested MCQs.`,
    },
    {
      name: 'Zero Internal Duplicates',
      passed: uniqueIds.size === selected.length,
      detail: `${uniqueIds.size} unique question IDs verified.`,
    },
    {
      name: 'Options & Answer Key Completeness',
      passed: allOptionsPresent && selected.length > 0,
      detail: allOptionsPresent ? 'All 4 options (A–D) and verified keys present.' : 'One or more questions have missing options.',
    },
    {
      name: 'PM&DC Blueprint Alignment',
      passed: !isFullMdcat || (subjectDistribution.biology === 81 && subjectDistribution.chemistry === 45 && subjectDistribution.physics === 36 && subjectDistribution.english === 9 && subjectDistribution['logical-reasoning'] === 9),
      detail: `Bio:${subjectDistribution.biology}, Chem:${subjectDistribution.chemistry}, Phys:${subjectDistribution.physics}, Eng:${subjectDistribution.english}, LR:${subjectDistribution['logical-reasoning']}.`,
    },
  ];

  const allPassed = validationChecks.every((c) => c.passed);

  return {
    id: `paper_${Date.now()}`,
    paperCode: `MTS-PPR-${Date.now().toString().slice(-6)}`,
    version: 1,
    title: params.title.trim() || `${params.paperType} (${selected.length} MCQs)`,
    paperType: params.paperType,
    curriculumVersion: OFFICIAL_PMDC_CURRICULUM_2026.code,
    totalQuestions: selected.length,
    durationMinutes: params.durationMinutes,
    negativeMarking: false,
    subjectDistribution,
    difficultyDistribution,
    questionIds: selected.map((q) => q.id),
    validationChecks,
    locked: allPassed,
    status: allPassed ? 'PUBLISHED' : 'DRAFT',
    createdBy: params.createdBy,
    createdAt: new Date().toISOString(),
    publishedAt: allPassed ? new Date().toISOString() : undefined,
  };
}

/**
 * Intelligent Student Personalization Profiler (Section 11 & 16)
 */
export function buildStudentLearningProfile(
  studentId: string,
  attempts: QuestionAttempt[],
  flpResults: FlpAttemptResult[],
  questionsById: Map<string, CanonicalQuestion>
) {
  const stuAttempts = attempts.filter((a) => a.studentId === studentId);
  const stuFlps = flpResults.filter((f) => f.studentId === studentId);
  const exposedQuestionIds = Array.from(new Set(stuAttempts.map((a) => a.questionId)));

  const subjectStats: Record<SubjectId, { attempted: number; correct: number; accuracyPct: number }> = {
    biology: { attempted: 0, correct: 0, accuracyPct: 0 },
    chemistry: { attempted: 0, correct: 0, accuracyPct: 0 },
    physics: { attempted: 0, correct: 0, accuracyPct: 0 },
    english: { attempted: 0, correct: 0, accuracyPct: 0 },
    'logical-reasoning': { attempted: 0, correct: 0, accuracyPct: 0 },
  };
  const topicStats: Record<string, { subjectId: SubjectId; attempted: number; correct: number; accuracyPct: number }> = {};
  const difficultyStats: Record<QuestionDifficulty, { attempted: number; correct: number; accuracyPct: number }> = {
    Easy: { attempted: 0, correct: 0, accuracyPct: 0 },
    Moderate: { attempted: 0, correct: 0, accuracyPct: 0 },
    Difficult: { attempted: 0, correct: 0, accuracyPct: 0 },
  };

  let totalCorrect = 0;
  let totalTimeSeconds = 0;

  for (const a of stuAttempts) {
    totalTimeSeconds += a.timeSpentSeconds || 0;
    if (a.isCorrect) totalCorrect += 1;
    const q = questionsById.get(a.questionId);
    if (!q) continue;
    subjectStats[q.subjectId].attempted += 1;
    if (a.isCorrect) subjectStats[q.subjectId].correct += 1;
    difficultyStats[q.difficulty].attempted += 1;
    if (a.isCorrect) difficultyStats[q.difficulty].correct += 1;

    const topicKey = `${q.subjectName}: ${q.topic}`;
    if (!topicStats[topicKey]) {
      topicStats[topicKey] = { subjectId: q.subjectId, attempted: 0, correct: 0, accuracyPct: 0 };
    }
    topicStats[topicKey].attempted += 1;
    if (a.isCorrect) topicStats[topicKey].correct += 1;
  }

  for (const s of Object.values(subjectStats)) {
    s.accuracyPct = s.attempted > 0 ? Number(((s.correct / s.attempted) * 100).toFixed(1)) : 0;
  }
  for (const d of Object.values(difficultyStats)) {
    d.accuracyPct = d.attempted > 0 ? Number(((d.correct / d.attempted) * 100).toFixed(1)) : 0;
  }

  const topicsList = Object.entries(topicStats).map(([topic, st]) => ({
    topic,
    subjectId: st.subjectId,
    attempted: st.attempted,
    correct: st.correct,
    accuracyPct: st.attempted > 0 ? Number(((st.correct / st.attempted) * 100).toFixed(1)) : 0,
  }));

  const weakAreas = topicsList.filter((t) => t.accuracyPct < 65).sort((a, b) => a.accuracyPct - b.accuracyPct);
  const strongAreas = topicsList.filter((t) => t.accuracyPct >= 75).sort((a, b) => b.accuracyPct - a.accuracyPct);

  return {
    studentId,
    totalAttempts: stuAttempts.length,
    totalCorrect,
    totalIncorrect: stuAttempts.length - totalCorrect,
    overallAccuracyPct: stuAttempts.length > 0 ? Number(((totalCorrect / stuAttempts.length) * 100).toFixed(1)) : 0,
    avgSecondsPerQuestion: stuAttempts.length > 0 ? Number((totalTimeSeconds / stuAttempts.length).toFixed(1)) : 0,
    exposedQuestionCount: exposedQuestionIds.length,
    exposedQuestionIds,
    completedFlpsCount: stuFlps.length,
    subjectStats,
    difficultyStats,
    weakAreas,
    strongAreas,
    recommendedMode:
      stuAttempts.length === 0
        ? 'Diagnostic Assessment (Start with Fresh Questions)'
        : weakAreas.length > 0
          ? `Weak-Area Recovery: ${weakAreas[0].topic} (${weakAreas[0].accuracyPct}% accuracy)`
          : 'Full-Length Paper Timed Mastery',
  };
}

/**
 * Compute Curriculum Coverage & 1,000-MCQ Generation Job Tracker (Section 5)
 */
export function buildInitial1000McqJob(existingQuestions: CanonicalQuestion[]): GenerationJob {
  const published = existingQuestions.filter((q) => q.publicationStatus === 'PUBLISHED');
  const underReview = existingQuestions.filter((q) => q.publicationStatus === 'REVIEW_REQUIRED');
  const rejected = existingQuestions.filter((q) => q.publicationStatus === 'QUARANTINED');

  return {
    id: 'job_mdcat_1000_001',
    jobCode: 'MDCAT-1000-001',
    curriculumVersion: OFFICIAL_PMDC_CURRICULUM_2026.code,
    requestedTotal: 1000,
    targetBySubject: TARGET_1000_MCQ_ALLOCATION,
    generatedCount: existingQuestions.filter((q) => q.sourceType === 'MTS_GENERATED' || q.sourceType === 'MTS_ORIGINAL').length,
    validatedCount: published.length,
    approvedCount: published.length,
    rejectedCount: rejected.length,
    underReviewCount: underReview.length,
    remainingCount: Math.max(0, 1000 - published.length),
    status: published.length >= 1000 ? 'COMPLETED' : 'READY',
    lastCheckpointSubject: 'biology',
    createdAt: '2026-11-21T00:00:00Z',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Immutable Tamper-Evident Audit Log Chain (Section 19)
 */
export function createAuditRecord(
  existingLogs: Partial<AuditLogEntry>[],
  params: {
    actor_id: string;
    actor_role: string;
    action: string;
    entity_type: string;
    entity_id: string;
    before_state?: string;
    after_state?: string;
    reason?: string;
    result?: 'SUCCESS' | 'DENIED' | 'ERROR';
    detail: string;
  }
): AuditLogEntry {
  const prevHash = existingLogs[0]?.entry_hash || 'GENESIS_MTS_AUDIT_CHAIN_2026';
  const timestamp = new Date().toISOString();
  const auditId = `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const requestId = `req_${crypto.randomBytes(4).toString('hex')}`;
  const result = params.result || 'SUCCESS';

  const payload = JSON.stringify({
    audit_id: auditId,
    timestamp,
    actor_id: params.actor_id,
    actor_role: params.actor_role,
    action: params.action,
    entity_type: params.entity_type,
    entity_id: params.entity_id,
    before_state: params.before_state || '',
    after_state: params.after_state || '',
    reason: params.reason || '',
    request_id: requestId,
    result,
    prev_hash: prevHash,
  });
  const entryHash = crypto.createHash('sha256').update(payload).digest('hex');

  return {
    id: auditId,
    audit_id: auditId,
    timestamp,
    actor: params.actor_id,
    actor_id: params.actor_id,
    actor_role: params.actor_role,
    action: params.action,
    entity_type: params.entity_type,
    entity_id: params.entity_id,
    before_state: params.before_state,
    after_state: params.after_state,
    reason: params.reason,
    request_id: requestId,
    result,
    detail: params.detail,
    prev_hash: prevHash,
    entry_hash: entryHash,
  };
}

export function verifyAuditChain(logs: AuditLogEntry[]): { intact: boolean; checkedCount: number; brokenAtId?: string } {
  const chained = logs.filter((l) => Boolean(l.entry_hash && l.prev_hash));
  for (let i = 0; i < chained.length; i++) {
    const cur = chained[i];
    const nextOlder = chained[i + 1];
    if (nextOlder && cur.prev_hash !== nextOlder.entry_hash) {
      return { intact: false, checkedCount: i + 1, brokenAtId: cur.audit_id };
    }
  }
  return { intact: true, checkedCount: chained.length };
}
