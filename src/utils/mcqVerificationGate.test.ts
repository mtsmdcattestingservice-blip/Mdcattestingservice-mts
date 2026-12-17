import test from 'node:test';
import assert from 'node:assert/strict';
import { runMcqVerificationGate } from './mcqVerificationGate.ts';
import type { CanonicalQuestion } from '../types/mts.ts';

function makeQ(overrides: Partial<CanonicalQuestion> = {}): CanonicalQuestion {
  return {
    id: `q_${Math.random().toString(36).slice(2, 8)}`,
    subjectId: 'biology',
    subjectName: 'Biology',
    chapterId: 'pdf-biology-enzymes',
    chapterTitle: 'Enzymes',
    topic: 'Enzyme Kinetics',
    sourceType: 'ORIGINAL_PDF',
    sourceDocument: 'MDCAT Complete MCQs (MDCAT_SOURCE_V1)',
    authenticityStatus: 'VERIFIED',
    questionText: 'Which enzyme functions optimally at strongly acidic gastric pH 2.0?',
    optionA: 'Pepsin',
    optionB: 'Trypsin',
    optionC: 'Salivary amylase',
    optionD: 'Arginase',
    correctOption: 'A',
    explanation: 'Pepsin is activated from pepsinogen by gastric HCl and works optimally around pH 2.0.',
    difficulty: 'Moderate',
    cognitiveLevel: 'Understand',
    questionType: 'Conceptual',
    contentHash: 'hash_1',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('10-Gate MCQ Verification quarantines duplicate options, invalid keys, and subject/chapter mismatches', () => {
  const valid = makeQ({ id: 'q_ok' });
  const dupOpts = makeQ({
    id: 'q_dup_opts',
    questionText: 'Which bond holds two strands of DNA together in a double helix?',
    optionA: 'Hydrogen bond',
    optionB: 'Hydrogen bond',
    optionC: 'Peptide bond',
    optionD: 'Ester bond',
  });
  const wrongChapter = makeQ({
    id: 'q_wrong_ch',
    chapterTitle: 'Circulation',
    questionText: 'Which chamber of the human heart has the thickest muscular wall?',
    optionA: 'Left ventricle',
    optionB: 'Right ventricle',
    optionC: 'Left atrium',
    optionD: 'Right atrium',
  });
  const placeholderExp = makeQ({
    id: 'q_no_exp',
    questionText: 'Which cofactor binds covalently to the apoenzyme as a permanent component?',
    optionA: 'Prosthetic group',
    optionB: 'Coenzyme',
    optionC: 'Metal activator',
    optionD: 'Substrate',
    explanation: 'EXPLANATION NOT FOUND',
  });

  const report = runMcqVerificationGate([valid, dupOpts, wrongChapter, placeholderExp], {
    targetSubjectId: 'biology',
    targetChapterTitle: 'Enzymes',
  });

  assert.equal(report.verifiedCount, 1);
  assert.equal(report.quarantinedCount, 2);
  assert.equal(report.reviewRequiredCount, 1);
  assert.equal(report.verifiedQuestions[0].id, 'q_ok');
});

test('3-Layer Zero-Duplication Gate catches exact, normalized, and semantic duplicate MCQs', () => {
  const q1 = makeQ({
    id: 'q_1',
    questionText: 'Competitive inhibition of succinate dehydrogenase by malonic acid increases Km while keeping Vmax constant.',
    optionA: 'Increases Km, unchanged Vmax',
    optionB: 'Decreases Vmax, unchanged Km',
    optionC: 'Decreases both Km and Vmax',
    optionD: 'Increases both Km and Vmax',
    correctOption: 'A',
  });
  const qExact = makeQ({ ...q1, id: 'q_exact' });
  const qNorm = makeQ({
    ...q1,
    id: 'q_norm',
    questionText: 'Competitive inhibition of succinate dehydrogenase by malonic acid increases Km while keeping Vmax constant!!!',
  });
  const qSemantic = makeQ({
    ...q1,
    id: 'q_sem',
    questionText: 'Competitive inhibition of succinate dehydrogenase by malonic acid increases Km while keeping Vmax unchanged',
  });

  const report = runMcqVerificationGate([q1, qExact, qNorm, qSemantic], {
    targetSubjectId: 'biology',
    targetChapterTitle: 'Enzymes',
  });

  assert.equal(report.verifiedCount, 1);
  assert.equal(report.duplicateCount, 3);
  assert.equal(report.exactDuplicateCount, 1);
  assert.equal(report.normalizedDuplicateCount, 1);
  assert.equal(report.semanticDuplicateCount, 1);
});
