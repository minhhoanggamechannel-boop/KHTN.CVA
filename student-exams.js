
/* =========================================================
   STUDY STUDIO — STUDENT EXAMS
   Version 2.1
   - Tải đề Admin theo đúng môn và khối
   - Hỗ trợ lớp 4 và lớp 9
   - Hỗ trợ 4 dạng câu hỏi
   - Nộp bài lên Firestore
   - Không tải đáp án Admin về máy học sinh
========================================================= */

(() => {
  "use strict";

  const db = window.studyDB;
  const auth = window.studyAuth;

  if (!db || !auth) {
    console.error("Student Exams: Firebase chưa sẵn sàng.");
    return;
  }

  const $ = id => document.getElementById(id);

  const SUBJECTS = {
    math4: { grade: "4", label: "Toán 4" },
    vietnamese4: { grade: "4", label: "Tiếng Việt 4" },
    english4: { grade: "4", label: "Tiếng Anh 4" },
    science4: { grade: "4", label: "Khoa học 4" },
    historyGeography4: {
      grade: "4",
      label: "Lịch sử và Địa lí 4"
    },
    khtn9: {
      grade: "9",
      label: "Khoa học tự nhiên 9"
    },
    history9: {
      grade: "9",
      label: "Lịch sử 9"
    },
    geography9: {
      grade: "9",
      label: "Địa lí 9"
    }
  };

  const TYPES = {
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);

  let selectedExam = null;
  let submitting = false;
  let loadVersion = 0;
  let lastSubject = "khtn9";

  function addStyles() {
    if ($("ssStudentExamStyles")) return;

    const style = document.createElement("style");
    style.id = "ssStudentExamStyles";

    style.textContent = `
      .ss-published-section {
        margin: 22px 0;
        padding: 18px;
        border: 1px solid #ddd6fe;
        border-radius: 20px;
        background: linear-gradient(135deg,#faf8ff,#f0fdfa);
      }

      .ss-published-card {
        background: white;
        border: 1px solid #e9e5f5;
        border-radius: 15px;
        padding: 16px;
        margin-top: 12px;
      }

      .ss-published-btn {
        border: 0;
        border-radius: 12px;
        padding: 11px 16px;
        background: #7c3aed;
        color: white;
        font-weight: 800;
        cursor: pointer;
      }

      .ss-published-btn:disabled {
        opacity: .55;
        cursor: not-allowed;
      }

      .ss-exam-question {
        background: white;
        border: 1px solid #e9e5f5;
        border-radius: 16px;
        padding: 16px;
        margin: 14px 0;
      }

      .ss-exam-option {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        padding: 11px;
        border: 1px solid #e9e5f5;
        border-radius: 12px;
        margin: 8px 0;
        cursor: pointer;
      }

      .ss-exam-option:has(input:checked) {
        background: #f3f0ff;
        border-color: #8b5cf6;
      }

      .ss-exam-input {
        width: 100%;
        border: 1px solid #ddd6fe;
        border-radius: 12px;
        padding: 12px;
        margin-top: 8px;
        outline: none;
        font: inherit;
      }

      .ss-exam-input:focus {
        border-color: #8b5cf6;
        box-shadow: 0 0 0 3px #8b5cf622;
      }

      .ss-exam-back {
        background: #f1f5f9;
        color: #475569;
        border: 0;
        border-radius: 12px;
        padding: 11px 16px;
        font-weight: 700;
        cursor: pointer;
      }
    `;

    document.head.appendChild(style);
  }

  /* =====================================================
     1. TẢI ĐỀ
  ===================================================== */

  async function loadIntoBank(subject) {
    const container = $("bankContent");
    if (!container) return;

    const current = SUBJECTS[subject];

    if (!current) {
      console.warn("Student Exams: Mã môn không hợp lệ:", subject);
      return;
    }

    lastSubject = subject;

    addStyles();

    const version = ++loadVersion;

    let section = $("ssPublishedExamSection");

    if (!section) {
      section = document.createElement("section");
      section.id = "ssPublishedExamSection";
      section.className = "ss-published-section";
      container.appendChild(section);
    }

    section.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="text-2xl">📋</span>

        <div>
          <h3 class="font-extrabold text-lg text-slate-800">
            Đề kiểm tra do giáo viên tạo
          </h3>

          <p class="text-xs text-slate-500">
            Đề dành riêng cho ${escapeHTML(current.label)}
          </p>
        </div>
      </div>

      <p class="text-sm text-slate-500 mt-3">
        Đang tải đề thi...
      </p>
    `;

    try {
      const snapshot = await db.collection("examSets")
        .where("grade", "==", current.grade)
        .where("subject", "==", subject)
        .where("status", "==", "published")
        .get();

      if (version !== loadVersion) return;

      const exams = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      renderExamList(exams, current, section);

    } catch (error) {
      console.error("Student Exams:", error);

      if (version !== loadVersion) return;

      section.innerHTML = `
        <h3 class="font-extrabold text-lg">
          📋 Đề kiểm tra do giáo viên tạo
        </h3>

        <p class="text-sm text-rose-600 mt-3">
          Không tải được đề thi:
          ${escapeHTML(error.message)}
        </p>

        <p class="text-xs text-slate-500 mt-2">
          Nếu Firebase yêu cầu tạo chỉ mục, hãy kiểm tra liên kết
          trong Console.
        </p>
      `;
    }
  }

  function renderExamList(exams, current, section) {
    if (!exams.length) {
      section.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="text-2xl">📋</span>

          <h3 class="font-extrabold text-lg">
            Đề kiểm tra do giáo viên tạo
          </h3>
        </div>

        <p class="text-sm text-slate-500 mt-3">
          Hiện chưa có đề được xuất bản cho
          ${escapeHTML(current.label)}.
        </p>
      `;

      return;
    }

    section.innerHTML = `
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 class="font-extrabold text-lg">
            📋 Đề kiểm tra do giáo viên tạo
          </h3>

          <p class="text-xs text-slate-500 mt-1">
            ${exams.length} đề đã xuất bản
          </p>
        </div>

        <span class="text-xs font-bold text-violet-700 bg-violet-100 rounded-full px-3 py-2">
          ${escapeHTML(current.label)}
        </span>
      </div>

      ${exams.map((exam, index) => `
        <article class="ss-published-card">

          <div class="flex justify-between items-start gap-3">
            <div>
              <h4 class="font-extrabold text-slate-800">
                ${index + 1}. ${escapeHTML(exam.title || "Đề kiểm tra")}
              </h4>

              <p class="text-xs text-slate-500 mt-2">
                ${
                  Array.isArray(exam.questions)
                    ? exam.questions.length
                    : 0
                } câu hỏi
                • Lớp ${escapeHTML(exam.grade)}
              </p>
            </div>

            <span class="text-xs text-emerald-700 bg-emerald-50 rounded-full px-2 py-1">
              Đã xuất bản
            </span>
          </div>

          <button
            type="button"
            class="ss-published-btn mt-4"
            data-exam-index="${index}"
          >
            Bắt đầu làm bài →
          </button>

        </article>
      `).join("")}
    `;

    section.querySelectorAll("[data-exam-index]")
      .forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.examIndex);
          const exam = exams[index];

          if (exam) startExam(exam);
        });
      });
  }

  /* =====================================================
     2. HIỂN THỊ ĐỀ
  ===================================================== */

  function startExam(exam) {
    if (
      !Array.isArray(exam.questions) ||
      !exam.questions.length
    ) {
      alert("Đề thi này chưa có câu hỏi.");
      return;
    }

    selectedExam = exam;
    submitting = false;

    const content = $("bankContent");
    if (!content) return;

    if ($("bankTitle")) {
      $("bankTitle").textContent =
        exam.title || "Làm bài kiểm tra";
    }

    content.innerHTML = `
      <div class="ss-published-card">

        <button
          type="button"
          id="ssExamBack"
          class="ss-exam-back"
        >
          ← Quay lại ngân hàng đề
        </button>

        <h3 class="font-extrabold text-xl mt-4">
          ${escapeHTML(exam.title || "Đề kiểm tra")}
        </h3>

        <p class="text-sm text-slate-500 mt-2">
          ${escapeHTML(
            SUBJECTS[exam.subject]?.label || exam.subject
          )}
          • Lớp ${escapeHTML(exam.grade)}
        </p>

        <p class="text-sm text-slate-500 mt-1">
          Tổng số câu: ${exam.questions.length}
        </p>

      </div>

      <form id="ssStudentExamForm">

        ${exam.questions.map((question, index) =>
          renderQuestion(question, index)
        ).join("")}

        <div class="ss-published-card">

          <button
            type="submit"
            id="ssStudentSubmit"
            class="ss-published-btn w-full"
          >
            Nộp bài
          </button>

          <p class="text-xs text-slate-500 mt-3">
            Hãy kiểm tra bài làm trước khi nộp.
            Sau khi nộp, bài làm sẽ được lưu để chờ chấm.
          </p>

        </div>

      </form>
    `;

    $("ssExamBack")?.addEventListener("click", backToBank);

    $("ssStudentExamForm")?.addEventListener(
      "submit",
      submitExam
    );

    content.scrollTop = 0;
  }

  function renderQuestion(q, index) {
    const id = String(q.id ?? `q${index + 1}`);
    const safeId = escapeHTML(id);
    const type = q.type;

    let body = "";

    if (type === "mcq") {
      const options = Array.isArray(q.options)
        ? q.options
        : [];

      body = options.map((option, i) => {
        const letter = String.fromCharCode(65 + i);

        const optionText = typeof option === "object"
          ? option.text ?? option.label ?? ""
          : option;

        return `
          <label class="ss-exam-option">

            <input
              type="radio"
              name="answer_${safeId}"
              value="${letter}"
            >

            <span>
              <b>${letter}.</b>
              ${escapeHTML(optionText)}
            </span>

          </label>
        `;
      }).join("");
    }

    else if (type === "tf") {
      body = (q.statements || []).map((statement, i) => {
        const statementId = typeof statement === "object"
          ? statement.id ?? String.fromCharCode(97 + i)
          : String.fromCharCode(97 + i);

        const statementText = typeof statement === "object"
          ? statement.text ?? ""
          : statement;

        const safeStatementId = escapeHTML(statementId);

        return `
          <div class="ss-published-card">

            <p class="text-sm leading-6">
              <b>${escapeHTML(statementId)}.</b>
              ${escapeHTML(statementText)}
            </p>

            <div class="flex gap-5 mt-3 text-sm">

              <label>
                <input
                  type="radio"
                  name="answer_${safeId}_${safeStatementId}"
                  value="true"
                >
                Đúng
              </label>

              <label>
                <input
                  type="radio"
                  name="answer_${safeId}_${safeStatementId}"
                  value="false"
                >
                Sai
              </label>

            </div>

          </div>
        `;
      }).join("");
    }

    else if (type === "short") {
      body = `
        <input
          class="ss-exam-input"
          name="answer_${safeId}"
          placeholder="Nhập câu trả lời của em"
        >
      `;
    }

    else if (type === "essay") {
      body = `
        <textarea
          class="ss-exam-input"
          name="answer_${safeId}"
          rows="7"
          placeholder="Nhập bài làm của em..."
        ></textarea>
      `;
    }

    else {
      body = `
        <p class="text-sm text-rose-600">
          Dạng câu hỏi chưa được hỗ trợ:
          ${escapeHTML(type)}
        </p>
      `;
    }

    return `
      <article class="ss-exam-question">

        <div class="flex justify-between gap-3">

          <b>Câu ${index + 1}</b>

          <span class="text-xs font-bold text-violet-600">
            ${escapeHTML(TYPES[type] || "Câu hỏi")}
            • ${escapeHTML(q.points ?? 0)} điểm
          </span>

        </div>

        <p class="mt-3 leading-7">
          ${escapeHTML(
            q.prompt ?? q.q ?? q.question ?? ""
          )}
        </p>

        <div class="mt-3">
          ${body}
        </div>

      </article>
    `;
  }

  /* =====================================================
     3. THU THẬP BÀI LÀM
  ===================================================== */

  function getFieldValue(form, name) {
    const fields = form.elements.namedItem(name);

    if (!fields) return "";

    if (
      typeof RadioNodeList !== "undefined" &&
      fields instanceof RadioNodeList
    ) {
      return fields.value || "";
    }

    return fields.value || "";
  }

  function collectAnswers(form) {
    const result = {};

    selectedExam.questions.forEach((q, index) => {
      const id = String(q.id ?? `q${index + 1}`);

      if (
        q.type === "mcq" ||
        q.type === "short" ||
        q.type === "essay"
      ) {
        result[id] = getFieldValue(
          form,
          `answer_${id}`
        ).trim();
      }

      else if (q.type === "tf") {
        const statements = {};

        (q.statements || []).forEach((statement, i) => {
          const statementId = typeof statement === "object"
            ? statement.id ?? String.fromCharCode(97 + i)
            : String.fromCharCode(97 + i);

          const value = getFieldValue(
            form,
            `answer_${id}_${statementId}`
          );

          statements[statementId] = value === ""
            ? null
            : value === "true";
        });

        result[id] = statements;
      }
    });

    return result;
  }

  /* =====================================================
     4. NỘP BÀI
  ===================================================== */

  async function submitExam(event) {
    event.preventDefault();

    if (submitting || !selectedExam) return;

    const user = auth.currentUser;

    if (!user) {
      alert("Em cần đăng nhập trước khi nộp bài.");
      return;
    }

    if (!confirm("Em chắc chắn muốn nộp bài?")) return;

    const form = $("ssStudentExamForm");
    const button = $("ssStudentSubmit");

    if (!form) return;

    submitting = true;

    if (button) {
      button.disabled = true;
      button.textContent = "Đang nộp bài...";
    }

    try {
      const answers = collectAnswers(form);

      const attempt = {
        examId: selectedExam.id,
        examTitle: selectedExam.title || "",
        grade: String(selectedExam.grade),
        subject: selectedExam.subject,
        studentId: user.uid,
        answers,
        status: "submitted",
        score: null,
        submittedAt:
          firebase.firestore.FieldValue.serverTimestamp()
      };

      await db.collection("attempts").add(attempt);

      selectedExam = null;

      $("bankContent").innerHTML = `
        <div class="ss-published-card text-center">

          <div class="text-5xl mb-3">🎉</div>

          <h3 class="font-extrabold text-xl text-emerald-600">
            Nộp bài thành công!
          </h3>

          <p class="text-sm text-slate-500 mt-3">
            Bài làm đã được lưu.
            Kết quả sẽ được cập nhật sau khi chấm.
          </p>

          <button
            type="button"
            id="ssReturnToBank"
            class="ss-published-btn mt-5"
          >
            Quay lại ngân hàng đề
          </button>

        </div>
      `;

      $("ssReturnToBank")?.addEventListener(
        "click",
        backToBank
      );

    } catch (error) {
      console.error("Nộp bài thất bại:", error);

      alert("Không thể nộp bài: " + error.message);

      if (button) {
        button.disabled = false;
        button.textContent = "Nộp bài";
      }

    } finally {
      submitting = false;
    }
  }

  /* =====================================================
     5. QUAY LẠI NGÂN HÀNG ĐỀ
  ===================================================== */

  function backToBank() {
    selectedExam = null;

    const subject = window.getCurrentStudySubject
      ? window.getCurrentStudySubject()
      : lastSubject;

    const mode = window.getCurrentBankMode
      ? window.getCurrentBankMode()
      : "mcq";

    lastSubject = SUBJECTS[subject]
      ? subject
      : lastSubject;

    if (typeof window.openBank === "function") {
      window.openBank(lastSubject, mode);
    } else {
      console.error(
        "Không tìm thấy hàm openBank trong app.js."
      );
    }
  }

  /* =====================================================
     6. KHỞI ĐỘNG
  ===================================================== */

  addStyles();

  window.StudentExams = {
    loadIntoBank,
    startExam
  };

  console.log("Study Studio: Student Exams v2.1 ready.");

})();
