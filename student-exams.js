
/* =========================================================
   STUDY STUDIO — STUDENT EXAMS
   Version 3.0
   Firebase Exam Loading • Exam Taking • Voice Check
   Secure Submission • Student Attempts
========================================================= */

(function () {
  "use strict";

  /* =======================================================
     1. FIREBASE CONNECTION
  ======================================================= */

  const db = window.studyDB;
  const auth = window.studyAuth;

  if (!db || !auth) {
    console.error(
      "StudentExams: Firebase chưa được khởi tạo."
    );
    return;
  }

  const EXAM_COLLECTION = "examSets";
  const ATTEMPT_COLLECTION = "attempts";

  const SUBJECTS = {
    math4: {
      grade: "4",
      subject: "math4",
      name: "Toán 4"
    },

    vietnamese4: {
      grade: "4",
      subject: "vietnamese4",
      name: "Tiếng Việt 4"
    },

    english4: {
      grade: "4",
      subject: "english4",
      name: "Tiếng Anh 4"
    },

    science4: {
      grade: "4",
      subject: "science4",
      name: "Khoa học 4"
    },

    historyGeography4: {
      grade: "4",
      subject: "historyGeography4",
      name: "Lịch sử và Địa lí 4"
    },

    khtn9: {
      grade: "9",
      subject: "khtn9",
      name: "Khoa học tự nhiên 9"
    },

    history9: {
      grade: "9",
      subject: "history9",
      name: "Lịch sử 9"
    },

    geography9: {
      grade: "9",
      subject: "geography9",
      name: "Địa lí 9"
    }
  };

  const TYPES = {
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  let lastSubject = null;
  let lastMode = "mcq";

  let currentExam = null;
  let currentExamQuestions = [];

  let loadingVersion = 0;
  let examSubmitting = false;

  const voiceSessions = new Map();

  /* =======================================================
     2. UTILITIES
  ======================================================= */

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function normalizeText(value) {
    return String(value ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getCurrentUser() {
    return auth.currentUser || null;
  }

  function notify(message) {
    if (typeof window.showToast === "function") {
      window.showToast(message);
    } else {
      alert(message);
    }
  }

  function getRecognitionAPI() {
    return (
      window.SpeechRecognition ||
      window.webkitSpeechRecognition ||
      null
    );
  }

  function getSubjectInfo(subject) {
    return SUBJECTS[subject] || null;
  }

  function getElement(id) {
    return document.getElementById(id);
  }

  function makeId() {
    return (
      "q_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 8)
    );
  }

  function formatDate(timestamp) {
    if (!timestamp) return "Chưa xác định";

    try {
      const date = timestamp.toDate
        ? timestamp.toDate()
        : new Date(timestamp);

      return date.toLocaleString("vi-VN");
    } catch (error) {
      return "Chưa xác định";
    }
  }

  /* =======================================================
     3. VOICE CHECK
  ======================================================= */

  function cleanSpeechTranscript(text) {
    return String(text || "")
      .replace(
        /\b(ừm|ưm|ờ|à|uh|um|hmm|hừm)\b/gi,
        ""
      )
      .replace(/\s+([,.!?;:])/g, "$1")
      .replace(/([,.!?;:])([^\s])/g, "$1 $2")
      .replace(/[ \t]+/g, " ")
      .trim();
  }

  function formatSpeechCommands(text) {
    let value = String(text || "");

    const commands = [
      [/xuống dòng mới|xuống dòng/gi, "\n"],
      [/gạch đầu dòng|đầu dòng/gi, "\n- "],
      [/chấm than/gi, "!"],
      [/chấm hỏi/gi, "?"],
      [/hai chấm/gi, ":"],
      [/chấm phẩy/gi, ";"],
      [/dấu phẩy|phẩy/gi, ","],
      [/chấm câu|dấu chấm|chấm/gi, "."]
    ];

    commands.forEach(([pattern, replacement]) => {
      value = value.replace(pattern, replacement);
    });

    return cleanSpeechTranscript(value)
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function getVoiceElements(index) {
    return {
      input: getElement(`studentAnswer_${index}`),
      start: getElement(`studentVoiceStart_${index}`),
      stop: getElement(`studentVoiceStop_${index}`),
      status: getElement(`studentVoiceStatus_${index}`)
    };
  }

  function setVoiceStatus(index, message) {
    const elements = getVoiceElements(index);

    if (elements.status) {
      elements.status.textContent = message;
    }
  }

  function stopVoice(index) {
    const session = voiceSessions.get(index);

    if (!session) return;

    session.stopped = true;

    try {
      session.recognition.stop();
    } catch (error) {
      // Recognition đã dừng.
    }

    const elements = getVoiceElements(index);

    elements.start?.classList.remove("hidden");
    elements.stop?.classList.add("hidden");

    if (elements.status) {
      elements.status.textContent = "Đã dừng thu âm.";
    }

    voiceSessions.delete(index);
  }

  function stopAllVoice() {
    [...voiceSessions.keys()].forEach(index => {
      stopVoice(index);
    });
  }

  function startVoice(index) {
    const Recognition = getRecognitionAPI();
    const elements = getVoiceElements(index);

    if (!elements.input) {
      notify("Không tìm thấy ô nhập câu trả lời.");
      return;
    }

    if (!Recognition) {
      setVoiceStatus(
        index,
        "Trình duyệt chưa hỗ trợ Voice Check. Hãy thử Chrome hoặc Edge."
      );
      return;
    }

    if (voiceSessions.has(index)) {
      stopVoice(index);
      return;
    }

    stopAllVoice();

    const recognition = new Recognition();

    const session = {
      recognition,
      stopped: false,
      baseText: elements.input.value.trim(),
      finalText: "",
      interimText: ""
    };

    voiceSessions.set(index, session);

    recognition.lang = "vi-VN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    elements.start?.classList.add("hidden");
    elements.stop?.classList.remove("hidden");

    setVoiceStatus(index, "Đang nghe... Em hãy bắt đầu nói.");

    recognition.onresult = event => {
      if (
        session.stopped ||
        voiceSessions.get(index) !== session
      ) {
        return;
      }

      let finalText = "";
      let interimText = "";

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || "";

        if (result.isFinal) {
          finalText += transcript + " ";
        } else {
          interimText += transcript + " ";
        }
      }

      session.finalText = formatSpeechCommands(finalText);
      session.interimText = cleanSpeechTranscript(interimText);

      const combined = [
        session.baseText,
        session.finalText,
        session.interimText
      ].filter(Boolean).join("\n");

      elements.input.value = combined;
    };

    recognition.onerror = event => {
      if (session.stopped) return;

      const messages = {
        "not-allowed": "Micro chưa được cấp quyền.",
        "service-not-allowed": "Trình duyệt không cho phép sử dụng micro.",
        "no-speech": "Chưa nhận diện được giọng nói.",
        "audio-capture": "Không tìm thấy micro.",
        "network": "Lỗi mạng khi nhận diện giọng nói.",
        "aborted": "Đã hủy nhận diện giọng nói."
      };

      setVoiceStatus(
        index,
        messages[event.error] || `Lỗi: ${event.error}`
      );
    };

    recognition.onend = () => {
      if (voiceSessions.get(index) !== session) return;

      voiceSessions.delete(index);

      elements.start?.classList.remove("hidden");
      elements.stop?.classList.add("hidden");

      if (!session.stopped) {
        elements.input.value = [
          session.baseText,
          session.finalText
        ].filter(Boolean).join("\n");

        setVoiceStatus(index, "Đã hoàn thành nhận diện giọng nói.");
      }
    };

    try {
      recognition.start();
    } catch (error) {
      voiceSessions.delete(index);

      elements.start?.classList.remove("hidden");
      elements.stop?.classList.add("hidden");

      setVoiceStatus(
        index,
        "Không thể bật micro. Hãy thử lại."
      );
    }
  }

  /* =======================================================
     4. LOAD PUBLISHED EXAMS
  ======================================================= */

  async function loadIntoBank(subject) {
    const version = ++loadingVersion;

    lastSubject = subject;
    lastMode =
      typeof window.getCurrentBankMode === "function"
        ? window.getCurrentBankMode()
        : "mcq";

    const container = getElement("bankContent");

    if (!container) return;

    const info = getSubjectInfo(subject);

    if (!info) {
      console.warn("StudentExams: Môn học không hợp lệ:", subject);
      return;
    }

    const section = document.createElement("section");

    section.id = "firebaseExamSection";
    section.className = "mt-8 border-t pt-6";

    section.innerHTML = `
      <div class="flex items-center gap-3 mb-4">
        <div class="text-2xl">☁️</div>
        <div>
          <h3 class="font-extrabold text-lg text-slate-800">
            Đề thi từ hệ thống
          </h3>
          <p class="text-xs text-slate-500">
            Các đề đã được giáo viên xuất bản
          </p>
        </div>
      </div>

      <div class="text-sm text-slate-500 py-4">
        Đang tải đề thi...
      </div>
    `;

    container.appendChild(section);

    try {
      const snapshot = await db
        .collection(EXAM_COLLECTION)
        .where("grade", "==", info.grade)
        .where("subject", "==", info.subject)
        .where("status", "==", "published")
        .get();

      if (version !== loadingVersion) return;

      const exams = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      renderExamList(exams, section);

    } catch (error) {
      console.error("StudentExams: Lỗi tải đề:", error);

      if (version !== loadingVersion) return;

      section.innerHTML = `
        <div class="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <h3 class="font-bold text-rose-700">
            Không thể tải đề thi
          </h3>

          <p class="text-sm text-rose-600 mt-2">
            ${escapeHTML(error.message || "Đã xảy ra lỗi kết nối Firebase.")}
          </p>

          <button
            onclick="window.StudentExams.loadIntoBank('${escapeHTML(subject)}')"
            class="mt-3 rounded-xl bg-rose-600 text-white px-4 py-2 text-sm font-bold"
          >
            Thử tải lại
          </button>
        </div>
      `;
    }
  }

  /* =======================================================
     5. RENDER EXAM LIST
  ======================================================= */

  function renderExamList(exams, container) {
    if (!container) return;

    if (!exams.length) {
      container.innerHTML = `
        <div class="rounded-2xl border border-dashed p-5 text-center">
          <div class="text-3xl mb-3">📭</div>

          <h3 class="font-extrabold text-slate-700">
            Chưa có đề thi được xuất bản
          </h3>

          <p class="text-sm text-slate-500 mt-2">
            Khi giáo viên xuất bản đề, đề sẽ xuất hiện tại đây.
          </p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="space-y-3">
        ${exams.map(exam => `
          <article class="rounded-2xl border p-4 hover:border-violet-300 transition">
            <div class="flex flex-wrap justify-between gap-2">
              <div>
                <h4 class="font-extrabold text-slate-800">
                  ${escapeHTML(exam.title || "Đề thi chưa có tên")}
                </h4>

                <p class="text-xs text-slate-500 mt-2">
                  ${escapeHTML(exam.description || "Đề luyện tập")}
                </p>
              </div>

              <span class="text-xs font-bold rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 h-fit">
                Đã xuất bản
              </span>
            </div>

            <div class="flex flex-wrap gap-3 text-xs text-slate-500 mt-4">
              <span>📝 ${(exam.questions || []).length} câu</span>
              <span>📚 ${escapeHTML(exam.subject || "")}</span>
              ${
                exam.duration
                  ? `<span>⏱ ${escapeHTML(exam.duration)} phút</span>`
                  : ""
              }
            </div>

            <button
              onclick="window.StudentExams.startExam('${escapeHTML(exam.id)}')"
              class="mt-4 w-full sm:w-auto rounded-xl bg-violet-600 text-white px-5 py-3 text-sm font-bold"
            >
              Bắt đầu làm bài →
            </button>
          </article>
        `).join("")}
      </div>
    `;
  }

  /* =======================================================
     6. START EXAM
  ======================================================= */

  async function startExam(examId) {
    if (!examId) return;

    stopAllVoice();

    const user = getCurrentUser();

    if (!user) {
      notify("Em cần đăng nhập trước khi làm đề thi.");
      return;
    }

    try {
      const doc = await db
        .collection(EXAM_COLLECTION)
        .doc(examId)
        .get();

      if (!doc.exists) {
        notify("Đề thi không còn tồn tại.");
        return;
      }

      const exam = {
        id: doc.id,
        ...doc.data()
      };

      if (exam.status !== "published") {
        notify("Đề thi này chưa được xuất bản.");
        return;
      }

      const info = getSubjectInfo(lastSubject);

      if (
        !info ||
        exam.grade !== info.grade ||
        exam.subject !== info.subject
      ) {
        notify("Đề thi không thuộc môn học hiện tại.");
        return;
      }

      currentExam = exam;
      currentExamQuestions = Array.isArray(exam.questions)
        ? exam.questions
        : [];

      if (!currentExamQuestions.length) {
        notify("Đề thi chưa có câu hỏi.");
        return;
      }

      examSubmitting = false;

      renderExam();

    } catch (error) {
      console.error("StudentExams: Không thể mở đề:", error);

      notify(
        "Không thể mở đề thi. Hãy kiểm tra kết nối và quyền truy cập."
      );
    }
  }

  /* =======================================================
     7. EXAM HTML
  ======================================================= */

  function renderExam() {
    const container = getElement("bankContent");

    if (!container || !currentExam) return;

    const questions = currentExamQuestions;

    container.innerHTML = `
      <div class="space-y-5">

        <div class="rounded-2xl bg-violet-50 border border-violet-100 p-5">
          <button
            onclick="window.StudentExams.backToBank()"
            class="text-sm font-bold text-violet-600 mb-4"
          >
            ← Quay lại danh sách đề
          </button>

          <h2 class="font-extrabold text-xl text-slate-800">
            ${escapeHTML(currentExam.title || "Bài kiểm tra")}
          </h2>

          <p class="text-sm text-slate-600 mt-2">
            ${escapeHTML(currentExam.description || "")}
          </p>

          <div class="flex flex-wrap gap-3 mt-4 text-xs text-slate-500">
            <span>${questions.length} câu hỏi</span>
            ${
              currentExam.duration
                ? `<span>${escapeHTML(currentExam.duration)} phút</span>`
                : ""
            }
          </div>
        </div>

        <div class="space-y-4">
          ${questions.map((question, index) =>
            renderQuestion(question, index)
          ).join("")}
        </div>

        <div class="rounded-2xl border p-5">
          <p class="text-sm text-slate-500 mb-4">
            Hãy kiểm tra lại câu trả lời trước khi nộp bài.
          </p>

          <button
            id="submitStudentExamBtn"
            onclick="window.StudentExams.submitExam()"
            class="w-full rounded-xl bg-violet-600 text-white py-4 font-extrabold"
          >
            Nộp bài thi
          </button>
        </div>

      </div>
    `;

    const content = getElement("bankContent");

    if (content) {
      content.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  }

  /* =======================================================
     8. RENDER QUESTIONS
  ======================================================= */

  function renderQuestion(question, index) {
    const type = question.type || "mcq";

    const title = question.prompt || question.q || "";

    const points = Number(question.points || 0);

    let body = "";

    if (type === "mcq") {
      body = renderMCQQuestion(question, index);
    } else if (type === "tf") {
      body = renderTFQuestion(question, index);
    } else if (type === "short") {
      body = renderTextQuestion(question, index, false);
    } else if (type === "essay") {
      body = renderTextQuestion(question, index, true);
    } else {
      body = `
        <p class="text-sm text-rose-600">
          Loại câu hỏi chưa được hỗ trợ.
        </p>
      `;
    }

    return `
      <article class="student-exam-card border rounded-2xl p-4 sm:p-5">
        <div class="flex justify-between gap-3 mb-3">
          <h3 class="font-extrabold text-slate-800">
            Câu ${index + 1}
          </h3>

          <span class="text-xs text-violet-600 font-bold">
            ${points > 0 ? `${points} điểm` : ""}
          </span>
        </div>

        <p class="text-sm leading-7 text-slate-700 mb-4">
          ${escapeHTML(title)}
        </p>

        ${body}
      </article>
    `;
  }

  /* =======================================================
     9. MCQ
  ======================================================= */

  function renderMCQQuestion(question, index) {
    const options = Array.isArray(question.options)
      ? question.options
      : [];

    return `
      <div class="space-y-2">
        ${options.map((option, optionIndex) => {
          const value =
            typeof option === "object"
              ? option.value ?? option.text ?? option.label ?? ""
              : option;

          const label = String.fromCharCode(65 + optionIndex);

          return `
            <label class="student-exam-option flex items-start gap-3 border rounded-xl p-3 cursor-pointer hover:border-violet-300">
              <input
                type="radio"
                name="exam_mcq_${index}"
                value="${escapeHTML(label)}"
                class="mt-1 accent-violet-600"
              >

              <span class="text-sm leading-6">
                <strong>${label}.</strong>
                ${escapeHTML(value)}
              </span>
            </label>
          `;
        }).join("")}
      </div>
    `;
  }

  /* =======================================================
     10. TRUE / FALSE
  ======================================================= */

  function renderTFQuestion(question, index) {
    const statements = Array.isArray(question.statements)
      ? question.statements
      : [];

    return `
      <div class="space-y-3">
        ${statements.map((statement, statementIndex) => {
          const text =
            typeof statement === "object"
              ? statement.text ?? statement.statement ?? ""
              : statement;

          const id =
            typeof statement === "object"
              ? statement.id || `s${statementIndex}`
              : `s${statementIndex}`;

          const safeId = escapeHTML(id);

          return `
            <div class="rounded-xl bg-slate-50 p-3">
              <p class="text-sm leading-6 mb-3">
                <strong>${String.fromCharCode(97 + statementIndex)}.</strong>
                ${escapeHTML(text)}
              </p>

              <div class="flex gap-3">
                <label class="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="exam_tf_${index}_${safeId}"
                    value="true"
                    class="accent-violet-600"
                  >
                  Đúng
                </label>

                <label class="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="exam_tf_${index}_${safeId}"
                    value="false"
                    class="accent-violet-600"
                  >
                  Sai
                </label>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  /* =======================================================
     11. SHORT ANSWER / ESSAY
  ======================================================= */

  function renderTextQuestion(question, index, isEssay) {
    const placeholder = isEssay
      ? "Viết bài làm của em tại đây..."
      : "Nhập câu trả lời...";

    return `
      <div>
        <textarea
          id="studentAnswer_${index}"
          rows="${isEssay ? 7 : 3}"
          placeholder="${placeholder}"
          class="w-full border rounded-xl p-3 text-sm leading-7 outline-none focus:border-violet-500"
        ></textarea>

        <div class="flex flex-wrap gap-2 mt-3">
          <button
            id="studentVoiceStart_${index}"
            onclick="window.StudentExams.startVoice(${index})"
            class="rounded-xl bg-violet-600 text-white px-4 py-2.5 text-sm font-bold"
          >
            🎙 Voice Check
          </button>

          <button
            id="studentVoiceStop_${index}"
            onclick="window.StudentExams.stopVoice(${index})"
            class="hidden rounded-xl bg-rose-100 text-rose-700 px-4 py-2.5 text-sm font-bold"
          >
            ■ Dừng mic
          </button>
        </div>

        <p
          id="studentVoiceStatus_${index}"
          role="status"
          class="text-xs text-slate-500 mt-2"
        >
          Có thể đọc câu trả lời bằng tiếng Việt.
        </p>
      </div>
    `;
  }

  /* =======================================================
     12. COLLECT ANSWERS
  ======================================================= */

  function collectAnswers() {
    const answers = {};

    currentExamQuestions.forEach((question, index) => {
      const id = question.id || `question_${index}`;
      const type = question.type || "mcq";

      if (type === "mcq") {
        const selected = document.querySelector(
          `input[name="exam_mcq_${index}"]:checked`
        );

        answers[id] = selected ? selected.value : null;
      }

      if (type === "tf") {
        const result = {};

        (question.statements || []).forEach(
          (statement, statementIndex) => {
            const statementId =
              typeof statement === "object"
                ? statement.id || `s${statementIndex}`
                : `s${statementIndex}`;

            const selected = document.querySelector(
              `input[name="exam_tf_${index}_${CSS.escape(statementId)}"]:checked`
            );

            result[statementId] = selected
              ? selected.value === "true"
              : null;
          }
        );

        answers[id] = result;
      }

      if (type === "short" || type === "essay") {
        const input = getElement(`studentAnswer_${index}`);

        answers[id] = input
          ? input.value.trim()
          : "";
      }
    });

    return answers;
  }

  /* =======================================================
     13. VALIDATE ANSWERS
  ======================================================= */

  function countAnswered(answers) {
    let answered = 0;

    currentExamQuestions.forEach((question, index) => {
      const id = question.id || `question_${index}`;
      const type = question.type || "mcq";

      if (type === "mcq") {
        if (answers[id] !== null) answered++;
      }

      if (type === "tf") {
        const values = Object.values(answers[id] || {});

        if (values.some(value => value !== null)) {
          answered++;
        }
      }

      if (type === "short" || type === "essay") {
        if (String(answers[id] || "").trim()) {
          answered++;
        }
      }
    });

    return answered;
  }

  /* =======================================================
     14. SUBMIT EXAM
  ======================================================= */

  async function submitExam() {
    if (examSubmitting) return;

    const user = getCurrentUser();

    if (!user) {
      notify("Phiên đăng nhập đã hết. Em hãy đăng nhập lại.");
      return;
    }

    if (!currentExam) {
      notify("Không tìm thấy đề thi hiện tại.");
      return;
    }

    const answers = collectAnswers();

    const answered = countAnswered(answers);
    const total = currentExamQuestions.length;

    const confirmed = window.confirm(
      `Em đã trả lời ${answered}/${total} câu.\n\nEm có chắc chắn muốn nộp bài không?`
    );

    if (!confirmed) return;

    examSubmitting = true;

    stopAllVoice();

    const button = getElement("submitStudentExamBtn");

    if (button) {
      button.disabled = true;
      button.textContent = "Đang nộp bài...";
    }

    try {
      const payload = {
        examId: currentExam.id,
        examTitle: currentExam.title || "",
        grade: String(currentExam.grade),
        subject: currentExam.subject,
        studentId: user.uid,
        answers,
        totalQuestions: total,
        answeredQuestions: answered,
        status: "submitted",
        score: null,
        submittedAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      await db
        .collection(ATTEMPT_COLLECTION)
        .add(payload);

      renderSubmittedResult(answered, total);

      notify("Nộp bài thành công!");

    } catch (error) {
      console.error("StudentExams: Lỗi nộp bài:", error);

      examSubmitting = false;

      if (button) {
        button.disabled = false;
        button.textContent = "Nộp bài thi";
      }

      notify(
        "Không thể nộp bài. Hãy kiểm tra đăng nhập và Firestore Rules."
      );
    }
  }

  /* =======================================================
     15. SUBMITTED SCREEN
  ======================================================= */

  function renderSubmittedResult(answered, total) {
    const container = getElement("bankContent");

    if (!container) return;

    container.innerHTML = `
      <div class="rounded-3xl bg-emerald-50 border border-emerald-200 p-7 text-center">
        <div class="text-5xl mb-4">🎉</div>

        <h2 class="font-extrabold text-2xl text-emerald-800">
          Nộp bài thành công!
        </h2>

        <p class="text-sm text-emerald-700 mt-3">
          Hệ thống đã ghi nhận bài làm của em.
        </p>

        <div class="text-3xl font-extrabold text-emerald-700 my-5">
          ${answered}/${total}
        </div>

        <p class="text-xs text-emerald-700">
          Số câu đã trả lời
        </p>

        <p class="text-sm text-slate-600 mt-5">
          Điểm số sẽ được cập nhật sau khi bài thi được chấm.
        </p>

        <button
          onclick="window.StudentExams.backToBank()"
          class="mt-6 rounded-xl bg-emerald-600 text-white px-6 py-3 font-bold"
        >
          Quay lại ngân hàng đề
        </button>
      </div>
    `;
  }

  /* =======================================================
     16. BACK TO BANK
  ======================================================= */

  function backToBank() {
    stopAllVoice();

    currentExam = null;
    currentExamQuestions = [];
    examSubmitting = false;

    if (typeof window.openBank === "function") {
      window.openBank(lastSubject, lastMode);
    }
  }

  /* =======================================================
     17. EXAM ATTEMPT HISTORY
  ======================================================= */

  async function loadMyAttempts() {
    const user = getCurrentUser();

    if (!user) {
      notify("Em cần đăng nhập để xem lịch sử bài thi.");
      return [];
    }

    try {
      const snapshot = await db
        .collection(ATTEMPT_COLLECTION)
        .where("studentId", "==", user.uid)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

    } catch (error) {
      console.error("StudentExams: Lỗi tải lịch sử:", error);

      notify("Không thể tải lịch sử bài thi.");

      return [];
    }
  }

  /* =======================================================
     18. PUBLIC API
  ======================================================= */

  window.StudentExams = {
    loadIntoBank,
    startExam,
    submitExam,
    backToBank,

    startVoice,
    stopVoice,
    stopAllVoice,
    cleanSpeechTranscript,
    formatSpeechCommands,

    loadMyAttempts,

    getCurrentExam: () => currentExam
  };

  console.log(
    "Study Studio: Student Exams v3.0 đã sẵn sàng."
  );

})();
