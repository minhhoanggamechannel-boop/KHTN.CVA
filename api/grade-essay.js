
/* =====================================================
   STUDY STUDIO — WORD MATCH + RUBRIC GRADING SERVER
   api/grade-essay.js

   - Firebase authentication
   - Verify attempt ownership
   - Read private answer keys on server only
   - MCQ / TRUE-FALSE / SHORT grading
   - ESSAY grading by reference answer or rubric
   - Vietnamese accent preservation
   - Ignore word order, capitalization and punctuation
   - Show matched / missing / extra words
   - Save results securely
   - Release grading lock after failure
===================================================== */

"use strict";

const admin = require("firebase-admin");
const crypto = require("crypto");

/* =====================================================
   1. FIREBASE CONFIGURATION
===================================================== */

function getFirebaseAdmin() {
  if (admin.apps.length) return admin;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (!raw) {
    throw new Error("Missing Firebase service account.");
  }

  const serviceAccount = JSON.parse(raw);

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  return admin;
}

function send(res, status, data) {
  return res.status(status).json(data);
}

/* =====================================================
   2. TEXT HELPERS
===================================================== */

function normalize(value) {
  return String(value ?? "")
    .toLocaleLowerCase("vi")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenize(value) {
  const normalized = normalize(value);
  return normalized ? normalized.split(" ") : [];
}

function parseBoolean(value) {
  if (value === true || value === false) {
    return value;
  }

  if (typeof value === "string") {
    const v = value.toLowerCase().trim();

    if (["true", "1", "đúng", "dung"].includes(v)) {
      return true;
    }

    if (["false", "0", "sai"].includes(v)) {
      return false;
    }
  }

  return null;
}

function getMaxPoints(question) {
  const value = Number(question.points);

  return Number.isFinite(value) && value > 0
    ? value
    : 0;
}

function roundNumber(value, digits = 2) {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

/* =====================================================
   3. ANSWER KEY HELPERS
===================================================== */

function getExpectedAnswer(key) {
  if (key && typeof key === "object" && !Array.isArray(key)) {
    return (
      key.referenceAnswer ??
      key.answer ??
      key.correct ??
      key.correctAnswer ??
      key.value ??
      ""
    );
  }

  return key ?? "";
}

function getAcceptedAnswers(key) {
  if (Array.isArray(key)) {
    return key.map(String);
  }

  if (key && typeof key === "object") {
    const values = [
      key.acceptedAnswers,
      key.answer,
      key.correct,
      key.correctAnswer,
      key.value,
      key.accepted
    ];

    return values
      .flatMap(value =>
        Array.isArray(value) ? value : [value]
      )
      .filter(value =>
        value !== undefined && value !== null
      )
      .map(String);
  }

  return key === undefined || key === null
    ? []
    : [String(key)];
}

/* =====================================================
   4. OBJECTIVE GRADING
===================================================== */

function gradeObjective(question, studentAnswer, key) {
  const maxPoints = getMaxPoints(question);

  if (!key) {
    return {
      questionId: question.id,
      type: question.type,
      maxPoints,
      earnedPoints: 0,
      status: "ungraded",
      feedback: "Chưa có đáp án chấm cho câu hỏi này."
    };
  }

  // MULTIPLE CHOICE
  if (question.type === "mcq") {
    const correctIndex = Number(key.correctOption);

    const expectedLetter =
      Number.isInteger(correctIndex) &&
      correctIndex >= 0 &&
      correctIndex < 26
        ? String.fromCharCode(65 + correctIndex)
        : "";

    const actual = normalize(studentAnswer);

    const correct =
      expectedLetter !== "" &&
      actual === normalize(expectedLetter);

    return {
      questionId: question.id,
      type: "mcq",
      maxPoints,
      earnedPoints: correct ? maxPoints : 0,
      status: correct ? "correct" : "incorrect",
      feedback: correct
        ? "Chính xác!"
        : "Đáp án chưa chính xác."
    };
  }

  // TRUE / FALSE
  if (question.type === "tf") {
    const statements = safeArray(key.statements);

    const submitted =
      studentAnswer &&
      typeof studentAnswer === "object" &&
      !Array.isArray(studentAnswer)
        ? studentAnswer
        : {};

    if (!statements.length) {
      return {
        questionId: question.id,
        type: "tf",
        maxPoints,
        earnedPoints: 0,
        status: "ungraded",
        feedback: "Chưa có đáp án đúng/sai."
      };
    }

    let correctCount = 0;
    let gradedCount = 0;

    for (const statement of statements) {
      const actual = parseBoolean(
        submitted[statement.id]
      );

      const expected = parseBoolean(
        statement.answer
      );

      if (expected === null) continue;

      gradedCount++;

      if (actual !== null && actual === expected) {
        correctCount++;
      }
    }

    if (!gradedCount) {
      return {
        questionId: question.id,
        type: "tf",
        maxPoints,
        earnedPoints: 0,
        status: "ungraded",
        feedback: "Đáp án đúng/sai chưa hợp lệ."
      };
    }

    const earnedPoints = roundNumber(
      maxPoints * correctCount / gradedCount,
      2
    );

    return {
      questionId: question.id,
      type: "tf",
      maxPoints,
      earnedPoints,
      status:
        correctCount === gradedCount
          ? "correct"
          : correctCount > 0
            ? "partial"
            : "incorrect",
      feedback: `${correctCount}/${gradedCount} ý đúng.`
    };
  }

  // SHORT ANSWER
  if (question.type === "short") {
    const accepted = getAcceptedAnswers(key)
      .map(normalize)
      .filter(Boolean);

    const actual = normalize(studentAnswer);

    const correct =
      actual.length > 0 &&
      accepted.includes(actual);

    return {
      questionId: question.id,
      type: "short",
      maxPoints,
      earnedPoints: correct ? maxPoints : 0,
      status: correct ? "correct" : "incorrect",
      feedback: correct
        ? "Câu trả lời chính xác."
        : "Câu trả lời chưa khớp với đáp án được chấp nhận."
    };
  }

  return null;
}

/* =====================================================
   5. WORD COMPARISON
===================================================== */

function compareWords(referenceAnswer, studentAnswer) {
  const expectedWords = tokenize(referenceAnswer);
  const actualWords = tokenize(studentAnswer);

  if (!expectedWords.length) {
    return {
      graded: false,
      percentage: 0,
      precision: 0,
      recall: 0,
      matchedCount: 0,
      expectedCount: 0,
      actualCount: actualWords.length,
      matchedWords: [],
      missingWords: [],
      extraWords: []
    };
  }

  const expectedCounts = new Map();
  const actualCounts = new Map();

  for (const word of expectedWords) {
    expectedCounts.set(
      word,
      (expectedCounts.get(word) || 0) + 1
    );
  }

  for (const word of actualWords) {
    actualCounts.set(
      word,
      (actualCounts.get(word) || 0) + 1
    );
  }

  const matchedWords = [];
  const missingWords = [];
  const extraWords = [];

  let matchedCount = 0;

  for (const [word, expectedCount] of expectedCounts) {
    const actualCount = actualCounts.get(word) || 0;

    const matched = Math.min(expectedCount, actualCount);
    const missing = expectedCount - matched;

    matchedCount += matched;

    for (let i = 0; i < matched; i++) {
      matchedWords.push(word);
    }

    for (let i = 0; i < missing; i++) {
      missingWords.push(word);
    }
  }

  for (const [word, actualCount] of actualCounts) {
    const expectedCount = expectedCounts.get(word) || 0;
    const extra = Math.max(0, actualCount - expectedCount);

    for (let i = 0; i < extra; i++) {
      extraWords.push(word);
    }
  }

  const precision = actualWords.length
    ? matchedCount / actualWords.length
    : 0;

  const recall = expectedWords.length
    ? matchedCount / expectedWords.length
    : 0;

  const f1 =
    precision + recall > 0
      ? 2 * precision * recall / (precision + recall)
      : 0;

  return {
    graded: true,
    percentage: roundNumber(f1 * 100, 1),
    precision: roundNumber(precision * 100, 1),
    recall: roundNumber(recall * 100, 1),
    matchedCount,
    expectedCount: expectedWords.length,
    actualCount: actualWords.length,
    matchedWords,
    missingWords,
    extraWords
  };
}

/* =====================================================
   6. RUBRIC HELPERS
===================================================== */

function getRubricCriteria(rubric) {
  if (Array.isArray(rubric)) {
    return rubric;
  }

  if (!rubric || typeof rubric !== "object") {
    return [];
  }

  if (Array.isArray(rubric.criteria)) {
    return rubric.criteria;
  }

  if (Array.isArray(rubric.items)) {
    return rubric.items;
  }

  if (Array.isArray(rubric.points)) {
    return rubric.points;
  }

  return [];
}

function getCriterionText(criterion) {
  if (typeof criterion === "string") {
    return criterion;
  }

  if (!criterion || typeof criterion !== "object") {
    return "";
  }

  const keywords =
    criterion.keywords ??
    criterion.requiredKeywords ??
    criterion.acceptedKeywords;

  if (Array.isArray(keywords) && keywords.length) {
    return keywords.join(" ");
  }

  return String(
    criterion.description ??
    criterion.text ??
    criterion.title ??
    criterion.name ??
    criterion.criterion ??
    ""
  );
}

function getCriterionPoints(criterion) {
  if (!criterion || typeof criterion !== "object") {
    return 1;
  }

  const value = Number(
    criterion.maxPoints ??
    criterion.points ??
    criterion.score ??
    criterion.weight
  );

  return Number.isFinite(value) && value > 0
    ? value
    : 1;
}

/* =====================================================
   7. ESSAY RUBRIC GRADING
===================================================== */

function gradeEssayByRubric(
  question,
  studentAnswer,
  rubric
) {
  const maxPoints = getMaxPoints(question);
  const criteria = getRubricCriteria(rubric);

  if (!criteria.length) return null;

  const actualAnswer = String(studentAnswer ?? "").trim();

  if (!actualAnswer) {
    return {
      questionId: question.id,
      type: "essay",
      maxPoints,
      earnedPoints: 0,
      percentage: 0,
      passed: false,
      status: "incorrect",
      feedback: "Em chưa trả lời câu hỏi này.",
      criterionResults: [],
      gradingMethod: "rubric-word-matching"
    };
  }

  const validCriteria = criteria
    .map((criterion, index) => ({
      criterion,
      index,
      text: getCriterionText(criterion),
      points: getCriterionPoints(criterion)
    }))
    .filter(item => item.text.trim());

  if (!validCriteria.length) return null;

  const totalRubricPoints = validCriteria.reduce(
    (sum, item) => sum + item.points,
    0
  );

  let earnedRubricPoints = 0;

  const criterionResults = [];

  for (const item of validCriteria) {
    const comparison = compareWords(
      item.text,
      actualAnswer
    );

    const criterionEarned = roundNumber(
      item.points * comparison.percentage / 100,
      2
    );

    earnedRubricPoints += criterionEarned;

    criterionResults.push({
      criterionIndex: item.index,
      criterion:
        typeof item.criterion === "string"
          ? item.criterion
          : String(
              item.criterion.title ??
              item.criterion.name ??
              item.criterion.text ??
              item.criterion.description ??
              `Tiêu chí ${item.index + 1}`
            ),
      maxPoints: item.points,
      earnedPoints: criterionEarned,
      percentage: comparison.percentage,
      status:
        comparison.percentage >= 80
          ? "passed"
          : "not-passed",
      matchedWords: comparison.matchedWords,
      missingWords: comparison.missingWords
    });
  }

  const percentage = totalRubricPoints > 0
    ? roundNumber(
        earnedRubricPoints / totalRubricPoints * 100,
        1
      )
    : 0;

  const earnedPoints = roundNumber(
    maxPoints * percentage / 100,
    2
  );

  const passed = percentage >= 80;

  return {
    questionId: question.id,
    type: "essay",
    maxPoints,
    earnedPoints,
    percentage,
    passed,
    status:
      percentage >= 80
        ? "correct"
        : percentage > 0
          ? "partial"
          : "incorrect",
    feedback: passed
      ? "Đạt yêu cầu theo các tiêu chí chấm."
      : "Chưa đạt yêu cầu. Em cần bổ sung các ý còn thiếu.",
    criterionResults,
    gradingMethod: "rubric-word-matching"
  };
}

/* =====================================================
   8. ESSAY REFERENCE ANSWER GRADING
===================================================== */

function gradeEssay(question, studentAnswer, key, rubric) {
  const maxPoints = getMaxPoints(question);
  const actualAnswer = String(studentAnswer ?? "").trim();

  // Ưu tiên chấm theo rubric nếu có.
  const rubricResult = gradeEssayByRubric(
    question,
    actualAnswer,
    rubric
  );

  if (rubricResult) {
    return rubricResult;
  }

  if (!actualAnswer) {
    return {
      questionId: question.id,
      type: "essay",
      maxPoints,
      earnedPoints: 0,
      status: "incorrect",
      feedback: "Em chưa trả lời câu hỏi này.",
      percentage: 0,
      passed: false,
      matchedWords: [],
      missingWords: [],
      extraWords: [],
      gradingMethod: "exact-word-matching"
    };
  }

  const referenceAnswer = String(
    key?.referenceAnswer ??
    getExpectedAnswer(key) ??
    ""
  ).trim();

  if (!referenceAnswer) {
    return {
      questionId: question.id,
      type: "essay",
      maxPoints,
      earnedPoints: 0,
      status: "ungraded",
      feedback: "Giáo viên chưa nhập đáp án chuẩn hoặc tiêu chí chấm.",
      percentage: 0,
      passed: false,
      matchedWords: [],
      missingWords: [],
      extraWords: [],
      gradingMethod: "exact-word-matching"
    };
  }

  const comparison = compareWords(
    referenceAnswer,
    actualAnswer
  );

  const percentage = comparison.percentage;

  const earnedPoints = roundNumber(
    maxPoints * percentage / 100,
    2
  );

  const passed = percentage >= 80;

  let feedback;

  if (percentage >= 90) {
    feedback = "Rất tốt! Bài làm khớp gần như đầy đủ đáp án.";
  } else if (passed) {
    feedback = "Đạt yêu cầu. Em còn một số từ cần ghi nhớ.";
  } else if (percentage >= 50) {
    feedback = "Chưa đạt. Em cần ôn lại những từ còn thiếu.";
  } else {
    feedback = "Chưa đạt. Em nên học lại đáp án chuẩn.";
  }

  return {
    questionId: question.id,
    type: "essay",
    maxPoints,
    earnedPoints,
    status:
      percentage >= 80
        ? "correct"
        : percentage > 0
          ? "partial"
          : "incorrect",
    percentage,
    passed,
    feedback,
    matchedCount: comparison.matchedCount,
    expectedCount: comparison.expectedCount,
    actualCount: comparison.actualCount,
    precision: comparison.precision,
    recall: comparison.recall,
    matchedWords: comparison.matchedWords,
    missingWords: comparison.missingWords,
    extraWords: comparison.extraWords,
    gradingMethod: "exact-word-matching"
  };
}

/* =====================================================
   9. CLAIM ATTEMPT FOR GRADING
===================================================== */

async function claimAttempt(db, attemptRef, uid, token) {
  return db.runTransaction(async transaction => {
    const snapshot = await transaction.get(attemptRef);

    if (!snapshot.exists) {
      return { error: "NOT_FOUND" };
    }

    const attempt = snapshot.data();

    if (attempt.studentId !== uid) {
      return { error: "FORBIDDEN" };
    }

    if (attempt.status === "graded") {
      return {
        alreadyGraded: true,
        result: attempt.result || null
      };
    }

    if (attempt.status !== "submitted") {
      return { error: "NOT_READY" };
    }

    transaction.update(attemptRef, {
      status: "grading",
      gradingToken: token,
      gradingStartedAt:
        admin.firestore.FieldValue.serverTimestamp()
    });

    return {
      success: true,
      attempt
    };
  });
}

/* =====================================================
   10. RELEASE ATTEMPT AFTER FAILURE
===================================================== */

async function releaseAttempt(attemptRef, token) {
  try {
    await admin.firestore().runTransaction(
      async transaction => {
        const snapshot = await transaction.get(attemptRef);

        if (!snapshot.exists) return;

        const data = snapshot.data();

        if (
          data.status === "grading" &&
          data.gradingToken === token
        ) {
          transaction.update(attemptRef, {
            status: "submitted",
            gradingToken:
              admin.firestore.FieldValue.delete(),
            gradingFailedAt:
              admin.firestore.FieldValue.serverTimestamp()
          });
        }
      }
    );
  } catch (error) {
    console.error(
      "Could not release grading lock:",
      error
    );
  }
}

/* =====================================================
   11. MAIN API HANDLER
===================================================== */

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return send(res, 405, {
      success: false,
      message: "Method not allowed."
    });
  }

  let attemptRef = null;
  let gradingToken = null;

  try {
    /* -----------------------------------------------
       A. VERIFY FIREBASE USER
    ----------------------------------------------- */

    const authorization =
      req.headers.authorization || "";

    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7).trim()
      : "";

    if (!token) {
      return send(res, 401, {
        success: false,
        message: "Bạn cần đăng nhập để chấm bài."
      });
    }

    const firebase = getFirebaseAdmin();

    const decoded = await firebase
      .auth()
      .verifyIdToken(token);

    const uid = decoded.uid;

    /* -----------------------------------------------
       B. VALIDATE REQUEST
    ----------------------------------------------- */

    const attemptId = req.body?.attemptId;

    if (
      typeof attemptId !== "string" ||
      attemptId.length < 5 ||
      attemptId.length > 150
    ) {
      return send(res, 400, {
        success: false,
        message: "Mã bài làm không hợp lệ."
      });
    }

    const db = firebase.firestore();

    attemptRef = db
      .collection("attempts")
      .doc(attemptId);

    /* -----------------------------------------------
       C. CLAIM ATTEMPT
    ----------------------------------------------- */

    gradingToken = crypto.randomUUID();

    const claim = await claimAttempt(
      db,
      attemptRef,
      uid,
      gradingToken
    );

    if (claim.error === "NOT_FOUND") {
      return send(res, 404, {
        success: false,
        message: "Không tìm thấy bài làm."
      });
    }

    if (claim.error === "FORBIDDEN") {
      return send(res, 403, {
        success: false,
        message: "Bạn không có quyền chấm bài này."
      });
    }

    if (claim.error === "NOT_READY") {
      return send(res, 409, {
        success: false,
        message: "Bài làm đang được xử lý hoặc chưa sẵn sàng."
      });
    }

    if (claim.alreadyGraded) {
      return send(res, 200, {
        success: true,
        result: claim.result,
        alreadyGraded: true
      });
    }

    const attempt = claim.attempt;

    /* -----------------------------------------------
       D. LOAD EXAM
    ----------------------------------------------- */

    if (
      typeof attempt.examId !== "string" ||
      !attempt.examId
    ) {
      throw new Error("Invalid exam ID.");
    }

    const examSnap = await db
      .collection("examSets")
      .doc(attempt.examId)
      .get();

    if (!examSnap.exists) {
      throw new Error("Exam not found.");
    }

    const exam = examSnap.data();

    if (exam.status !== "published") {
      throw new Error("Exam is not published.");
    }

    const questions = safeArray(exam.questions);

    if (!questions.length) {
      throw new Error("Exam has no questions.");
    }

    /* -----------------------------------------------
       E. LOAD PRIVATE ANSWER KEYS
    ----------------------------------------------- */

    const keySnap = await db
      .collection("examAnswerKeys")
      .doc(attempt.examId)
      .get();

    if (!keySnap.exists) {
      throw new Error("Answer keys not found.");
    }

    const answerKeys = keySnap.data() || {};

    const answers =
      attempt.answers &&
      typeof attempt.answers === "object"
        ? attempt.answers
        : {};

    const allAnswerKeys =
      answerKeys.answers &&
      typeof answerKeys.answers === "object"
        ? answerKeys.answers
        : {};

    const allRubrics =
      answerKeys.rubrics &&
      typeof answerKeys.rubrics === "object"
        ? answerKeys.rubrics
        : {};

    /* -----------------------------------------------
       F. GRADE ALL QUESTIONS
    ----------------------------------------------- */

    const questionResults = [];

    for (const question of questions) {
      if (!question || !question.id) continue;

      const studentAnswer = answers[question.id];
      const key = allAnswerKeys[question.id];
      const rubric = allRubrics[question.id];

      if (question.type === "essay") {
        questionResults.push(
          gradeEssay(
            question,
            studentAnswer,
            key,
            rubric
          )
        );

        continue;
      }

      const result = gradeObjective(
        question,
        studentAnswer,
        key
      );

      if (result) {
        questionResults.push(result);
      }
    }

    if (!questionResults.length) {
      throw new Error("No questions could be graded.");
    }

    /* -----------------------------------------------
       G. CALCULATE TOTAL SCORE
    ----------------------------------------------- */

    const gradedResults = questionResults.filter(
      item => item.status !== "ungraded"
    );

    const totalPoints = gradedResults.reduce(
      (sum, item) => sum + item.maxPoints,
      0
    );

    const earnedPoints = gradedResults.reduce(
      (sum, item) => sum + item.earnedPoints,
      0
    );

    const percentage = totalPoints > 0
      ? roundNumber(
          earnedPoints / totalPoints * 100,
          1
        )
      : 0;

    const essayResults = questionResults.filter(
      item => item.type === "essay"
    );

    const essayPassed = essayResults.filter(
      item => item.status === "correct"
    ).length;

    const result = {
      earnedPoints: roundNumber(earnedPoints, 2),
      totalPoints: roundNumber(totalPoints, 2),
      percentage,
      knowledgeCoveragePercent: percentage,
      questionResults,

      essaySummary: {
        total: essayResults.length,
        passed: essayPassed,
        notPassed: essayResults.length - essayPassed
      },

      ungradedQuestions: questionResults.filter(
        item => item.status === "ungraded"
      ).length,

      gradedAt: new Date().toISOString(),

      gradingMethod: "word-matching-and-rubric"
    };

    /* -----------------------------------------------
       H. SAVE RESULT
    ----------------------------------------------- */

    await db.runTransaction(async transaction => {
      const latest = await transaction.get(attemptRef);

      if (!latest.exists) {
        throw new Error("Attempt disappeared.");
      }

      const latestData = latest.data();

      if (
        latestData.status !== "grading" ||
        latestData.gradingToken !== gradingToken
      ) {
        throw new Error("Grading lock was lost.");
      }

      transaction.update(attemptRef, {
        status: "graded",
        score: percentage,
        result,
        gradedAt:
          admin.firestore.FieldValue.serverTimestamp(),
        gradingToken:
          admin.firestore.FieldValue.delete()
      });
    });

    return send(res, 200, {
      success: true,
      result
    });

  } catch (error) {
    console.error(
      "Study Studio grading error:",
      error
    );

    if (attemptRef && gradingToken) {
      await releaseAttempt(
        attemptRef,
        gradingToken
      );
    }

    return send(res, 500, {
      success: false,
      message:
        "Chưa thể chấm bài lúc này. Bài làm của em vẫn được giữ lại.",
      code: "GRADING_FAILED"
    });
  }
};
