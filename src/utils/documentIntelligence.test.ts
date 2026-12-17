import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAcademicDocument,
  computeContentSha256,
  extractNotesSourceInventory,
  formatChapterCoverageLabel,
  parseSeparateExplanationsMap,
  type ChapterTaxonomyEntry,
} from './documentIntelligence';

const SAMPLE_CHAPTERS: ChapterTaxonomyEntry[] = [
  {
    chapterId: 'bio-ch-01',
    subjectId: 'biology',
    subjectName: 'Biology',
    classLevel: 'Class 11',
    chapterNumber: 1,
    chapterTitle: 'Cell Structure and Function',
    keywords: ['mitochondria', 'ribosome', 'plasma membrane', 'nucleus', 'golgi'],
  },
  {
    chapterId: 'bio-ch-11',
    subjectId: 'biology',
    subjectName: 'Biology',
    classLevel: 'Class 12',
    chapterNumber: 11,
    chapterTitle: 'Gaseous Exchange',
    keywords: ['alveoli', 'surfactant', 'trachea', 'bronchi', 'diaphragm', 'respiration'],
  },
  {
    chapterId: 'chem-ch-01',
    subjectId: 'chemistry',
    subjectName: 'Chemistry',
    classLevel: 'Class 11',
    chapterNumber: 1,
    chapterTitle: 'Fundamental Concepts of Chemistry',
    keywords: ['mole', 'stoichiometry', 'avogadro', 'limiting reactant'],
  },
];

test('formatChapterCoverageLabel enforces Section 5 exact chapter coverage display', () => {
  assert.equal(formatChapterCoverageLabel(0), '0 / 500');
  assert.equal(formatChapterCoverageLabel(150), '150 / 500');
  assert.equal(formatChapterCoverageLabel(287), '287 / 500');
  assert.equal(formatChapterCoverageLabel(500), '500 / 500');
  assert.equal(formatChapterCoverageLabel(720), '720 verified');
  assert.equal(formatChapterCoverageLabel(1250), '1,250 verified');
});

test('analyzeAcademicDocument merges separate Answer Key & Explanation without fabricating missing explanations', () => {
  const questionText = `
1. Which organelle is the primary site of aerobic ATP synthesis in eukaryotic cells?
A) Ribosome
B) Mitochondria
C) Lysosome
D) Peroxisome

2. What prevents alveolar collapse at the end of expiration?
A) Mucus
B) Surfactant
C) Pleural fluid
D) Hemoglobin

3. Which enzyme catalyzes carbon fixation in the Calvin cycle?
A) RuBisCO
B) Hexokinase
C) Lipase
D) Pepsin

4. Which structure regulates osmotic pressure in guard cells?
A) Potassium ions
B) Calcium carbonate
C) Cellulose fibrils
D) Lignin

5. Which blood vessel carries oxygenated blood from the lungs to the left atrium?
A) Pulmonary artery
B) Pulmonary vein
C) Superior vena cava
D) Coronary sinus
  `.trim();

  const separateAnswerKey = `
1. B
2. B
3. A
4. A
5. B
  `.trim();

  const separateExplanations = `
1. Mitochondria perform oxidative phosphorylation across the inner cristae membrane to generate ATP.
2. Type II pneumocytes secrete pulmonary surfactant, reducing alveolar surface tension.
  `.trim();

  const explMap = parseSeparateExplanationsMap(separateExplanations);
  assert.equal(Object.keys(explMap).length, 2);

  const report = analyzeAcademicDocument({
    fileName: 'Biology_Chapter_11_Gaseous_Exchange_Chapter_Test.pdf',
    fileType: 'application/pdf',
    fileSizeBytes: 24500,
    rawText: questionText,
    separateAnswerKeyText: separateAnswerKey,
    separateExplanationText: separateExplanations,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [],
    existingUploads: [],
  });

  assert.equal(report.detectedType, 'CHAPTER_TEST');
  assert.equal(report.mcqCount, 5);
  assert.equal(report.validMcqCount, 5);
  assert.equal(report.answerCount, 5);
  assert.equal(report.explanationCount, 2);
  assert.equal(report.missingExplanationCount, 3);
  assert.equal(report.extractedQuestions[0].correctOption, 'B');
  assert.equal(report.extractedQuestions[0].explanationFound, true);
  assert.equal(report.extractedQuestions[2].explanationFound, false);
  assert.equal(report.extractedQuestions[2].explanation, '');
  assert.ok(
    report.extractionWarnings.some((w) => w.includes('EXPLANATION NOT FOUND')),
    'Must warn when explanations are missing instead of fabricating them'
  );
});

test('analyzeAcademicDocument detects duplicate documents via SHA-256 and exact/near duplicate MCQs', () => {
  const docText = `
1. Which organelle is the primary site of aerobic ATP synthesis in eukaryotic cells?
A) Ribosome
B) Mitochondria
C) Lysosome
D) Peroxisome
Answer: B

2. Which organelle is the primary site of aerobic ATP synthesis inside eukaryotic cells?
A) Ribosome
B) Mitochondria
C) Lysosome
D) Peroxisome
Answer: B

3. Which enzyme breaks down starch into maltose in the oral cavity?
A) Salivary amylase
B) Trypsin
C) Maltase
D) Lipase
Answer: A

4. Which hormone decreases blood glucose concentration?
A) Insulin
B) Glucagon
C) Cortisol
D) Adrenaline
Answer: A

5. Which nitrogenous base is exclusive to RNA?
A) Thymine
B) Uracil
C) Cytosine
D) Guanine
Answer: B
  `.trim();

  const expectedChecksum = computeContentSha256(`${docText}::::`);

  const report = analyzeAcademicDocument({
    fileName: 'Biology_QBank_Cell_Structure.txt',
    fileType: 'text/plain',
    fileSizeBytes: 1200,
    rawText: docText,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [
      {
        id: 'existing-q-1',
        questionText: 'Which organelle is the primary site of aerobic ATP synthesis in eukaryotic cells?',
      },
    ],
    existingUploads: [
      {
        id: 'upl-prev-01',
        title: 'Biology Cell Structure Bank v1',
        sha256Checksum: expectedChecksum,
        version: 1,
      },
    ],
  });

  assert.equal(report.detectedType, 'QUESTION_BANK');
  assert.equal(report.possibleDuplicateDocument.detected, true);
  assert.equal(report.possibleDuplicateDocument.existingUploadId, 'upl-prev-01');
  assert.equal(report.exactDuplicateMcqCount, 1);
  assert.equal(report.nearDuplicateMcqCount, 1);
  assert.equal(report.extractedQuestions[0].duplicateStatus, 'EXACT_DUPLICATE');
  assert.equal(report.extractedQuestions[1].duplicateStatus, 'NEAR_DUPLICATE');
  assert.equal(report.extractedQuestions[2].duplicateStatus, 'UNIQUE');
});

test('analyzeAcademicDocument classifies FLP, PAST_PAPER, ANSWER_KEY, and NOTES accurately', () => {
  const flpText = Array.from({ length: 6 }, (_, i) => {
    const n = i + 1;
    return `${n}. Biology enzyme ATP mitochondria and Physics newton momentum question ${n}?\nA) Opt1\nB) Opt2\nC) Opt3\nD) Opt4\nAnswer: A`;
  }).join('\n\n');

  const flpReport = analyzeAcademicDocument({
    fileName: 'MTS_Grand_FLP_01_180_MCQs.pdf',
    fileType: 'application/pdf',
    fileSizeBytes: 82000,
    rawText: flpText,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [],
    existingUploads: [],
  });
  assert.equal(flpReport.detectedType, 'FLP');

  const pastPaperReport = analyzeAcademicDocument({
    fileName: 'UHS_MDCAT_2024_Past_Paper.pdf',
    fileType: 'application/pdf',
    fileSizeBytes: 42000,
    rawText: flpText,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [],
    existingUploads: [],
  });
  assert.equal(pastPaperReport.detectedType, 'PAST_PAPER');

  const answerKeyOnly = '1. A\n2. B\n3. C\n4. D\n5. A\n6. C';
  const keyReport = analyzeAcademicDocument({
    fileName: 'FLP_01_Answer_Key.txt',
    fileType: 'text/plain',
    fileSizeBytes: 128,
    rawText: answerKeyOnly,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [],
    existingUploads: [],
  });
  assert.equal(keyReport.detectedType, 'ANSWER_KEY');

  const notesText = `
# Gaseous Exchange in Humans

1. Mechanics of Breathing
Inspiration is defined as an active process where external intercostal muscles contract and the diaphragm flattens, increasing thoracic volume.
Expiration is normally a passive process driven by elastic recoil of the lungs.
Mechanism: Negative pressure ventilation draws air from atmosphere into alveoli.

2. Alveolar Surfactant & Exam Traps
Pulmonary surfactant is a lipoprotein mixture secreted by Type II pneumocytes.
Remember: Surfactant reduces surface tension and prevents alveolar collapse in premature infants.
Comparison: Inspiration vs Expiration table shows opposite pressure gradients.
Figure 11.2 shows the respiratory membrane cross-section.
  `.trim();

  const notesReport = analyzeAcademicDocument({
    fileName: 'Class_12_Biology_Gaseous_Exchange_Notes.pdf',
    fileType: 'application/pdf',
    fileSizeBytes: 16400,
    rawText: notesText,
    chapters: SAMPLE_CHAPTERS,
    existingQuestions: [],
    existingUploads: [],
  });

  assert.equal(notesReport.detectedType, 'NOTES');
  assert.equal(notesReport.detectedChapterId, 'bio-ch-11');
  assert.ok(notesReport.notesInventory !== null);
  assert.ok(notesReport.notesInventory.sourceSectionsCount >= 2);
  assert.equal(notesReport.notesInventory.coveragePct, 100);
  assert.ok(notesReport.notesInventory.definitionsDetected >= 1);
  assert.ok(notesReport.notesInventory.tablesDetected >= 1);
  assert.ok(notesReport.notesInventory.diagramsDetected >= 1);
  assert.ok(notesReport.notesInventory.examTrapsDetected >= 1);

  const directInv = extractNotesSourceInventory(notesText);
  assert.equal(directInv.missingSections.length, 0);
});
