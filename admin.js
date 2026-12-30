
/* =========================================================
   STUDY STUDIO — ADMIN SYSTEM
   OFFICIAL REBUILD VERSION 7.0
   ---------------------------------------------------------
   - Admin authentication
   - Admin dashboard
   - Exam search and management table
   - Grade 4 and Grade 9
   - MCQ / TRUE-FALSE / SHORT / ESSAY
   - Essay rubric with multiple scoring criteria
   - Save draft / Publish
   - Edit / Duplicate / Delete
   - Print exam / Answer key
   - Import / Export backup
========================================================= */

(() => {
  "use strict";

  /* =======================================================
     1. FIREBASE CONNECTION
  ======================================================= */

  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) {
    console.error(
      "Study Studio Admin: Firebase chưa được khởi tạo."
    );
    return;
  }

  const EXAM_COLLECTION = "examSets";
  const KEY_COLLECTION = "examAnswerKeys";
  const ADMIN_COLLECTION = "admins";

  /* =======================================================
     2. SUBJECTS
  ======================================================= */

  const SUBJECTS = {
    "4": [
      { id: "math4", name: "Toán 4" },
      { id: "vietnamese4", name: "Tiếng Việt 4" },
      { id: "english4", name: "Tiếng Anh 4" },
      { id: "science4", name: "Khoa học 4" },
      {
        id: "historyGeography4",
        name: "Lịch sử và Địa lí 4"
      }
    ],

    "9": [
      { id: "khtn9", name: "Khoa học tự nhiên 9" },
      { id: "history9", name: "Lịch sử 9" },
      { id: "geography9", name: "Địa lí 9" }
    ]
  };

  const QUESTION_TYPES = {
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  /* =======================================================
     3. STATE
  ======================================================= */

  let isAdmin = false;
  let currentUser = null;
  let exams = [];

  let questions = [];
  let answerKeys = {};
  let rubrics = {};

  let editingExamId = null;
  let editingCreatedAt = null;
  let editingCreatedBy = null;
  let editingQuestionId = null;

  let isSaving = false;
  let isLoading = false;

  /* =======================================================
     4. HELPERS
  ======================================================= */

  const $ = id => document.getElementById(id);

  function createId() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID().replace(/-/g, "");
    }

    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 12)
    );
  }

  function clean(value) {
    return String(value ?? "").trim();
  }

  function clone(value) {
    if (value === undefined) return undefined;
    if (value === null) return null;

    return JSON.parse(JSON.stringify(value));
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function validSubject(grade, subject) {
    return (SUBJECTS[String(grade)] || [])
      .some(item => item.id === subject);
  }

  function getSubjectName(grade, subject) {
    const item = (SUBJECTS[String(grade)] || [])
      .find(item => item.id === subject);

    return item?.name || subject || "Chưa xác định";
  }

  function getQuestionTypeName(type) {
    return QUESTION_TYPES[type] || "Không xác định";
  }

  function getTimestampValue(value) {
    if (!value) return 0;

    if (typeof value.toMillis === "function") {
      return value.toMillis();
    }

    if (typeof value.seconds === "number") {
      return value.seconds * 1000;
    }

    if (value instanceof Date) {
      return value.getTime();
    }

    if (typeof value === "number") {
      return value;
    }

    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  function serverTimestamp() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function notify(message, type = "info") {
    if (typeof window.showToast === "function") {
      window.showToast(message, type);
      return;
    }

    console.log(`[StudyAdmin:${type}]`, message);
    alert(message);
  }

  function showMessage(message, type = "success") {
    notify(message, type);
  }

  function formatError(error) {
    const code = error?.code || "";
    const message = error?.message || String(error);

    if (
      code.includes("permission-denied") ||
      code.includes("unauthorized")
    ) {
      return "Tài khoản không có quyền thực hiện thao tác này.";
    }

    if (code.includes("unavailable")) {
      return "Không thể kết nối Firebase. Hãy kiểm tra mạng.";
    }

    return message;
  }

  function inputStyle() {
    return `
      width:100%;
      box-sizing:border-box;
      padding:11px 12px;
      border:1px solid #cbd5e1;
      border-radius:10px;
      background:white;
      color:#1e293b;
      font:inherit;
      margin-top:5px;
      outline:none;
    `;
  }

  function buttonStyle(color = "#7c3aed") {
    return `
      border:0;
      border-radius:10px;
      padding:11px 16px;
      background:${color};
      color:white;
      font-weight:700;
      cursor:pointer;
      font:inherit;
    `;
  }

  function smallButton(color = "#64748b") {
    return `
      border:0;
      border-radius:8px;
      padding:8px 11px;
      background:${color};
      color:white;
      font-size:12px;
      font-weight:700;
      cursor:pointer;
      white-space:nowrap;
    `;
  }

  function setLoading(button, loading, text = "Đang xử lý...") {
    if (!button) return;

    if (loading) {
      button.dataset.originalText = button.textContent;
      button.textContent = text;
      button.disabled = true;
      button.style.opacity = "0.65";
    } else {
      button.textContent =
        button.dataset.originalText || button.textContent;

      button.disabled = false;
      button.style.opacity = "1";

      delete button.dataset.originalText;
    }
  }

  /* =======================================================
     5. ADMIN AUTHENTICATION
  ======================================================= */

  async function checkAdmin(user) {
    if (!user) {
      isAdmin = false;
      currentUser = null;
      removeAdminButton();
      return false;
    }

    try {
      const adminDoc = await db
        .collection(ADMIN_COLLECTION)
        .doc(user.uid)
        .get();

      isAdmin = adminDoc.exists;
      currentUser = isAdmin ? user : null;

      if (isAdmin) {
        createAdminButton();
      } else {
        removeAdminButton();
        closePanel();
      }

      return isAdmin;

    } catch (error) {
      console.error("Admin authentication error:", error);

      isAdmin = false;
      currentUser = null;

      removeAdminButton();

      return false;
    }
  }

  /* =======================================================
     6. ADMIN BUTTON
  ======================================================= */

  function createAdminButton() {
    let button = $("ssAdminButton");

    if (!button) {
      button = document.createElement("button");
      button.id = "ssAdminButton";
      button.type = "button";

      button.textContent = "⚙️ Quản trị";

      button.style.cssText = `
        position:fixed;
        right:18px;
        bottom:18px;
        z-index:99990;
        border:0;
        border-radius:14px;
        padding:13px 18px;
        background:linear-gradient(135deg,#7c3aed,#4f46e5);
        color:white;
        font-weight:800;
        font-size:14px;
        box-shadow:0 8px 25px rgba(79,70,229,.25);
        cursor:pointer;
      `;

      button.addEventListener("click", openPanel);

      document.body.appendChild(button);
    }

    button.style.display = isAdmin ? "block" : "none";
  }

  function removeAdminButton() {
    const button = $("ssAdminButton");

    if (button) {
      button.remove();
    }
  }

  /* =======================================================
     7. ADMIN PANEL
  ======================================================= */

  function createPanel() {
    let panel = $("ssAdminPanel");

    if (panel) {
      return panel;
    }

    panel = document.createElement("div");
    panel.id = "ssAdminPanel";

    panel.style.cssText = `
      position:fixed;
      inset:0;
      z-index:99991;
      display:none;
      overflow-y:auto;
      background:rgba(15,23,42,.65);
      padding:20px;
      box-sizing:border-box;
    `;

    panel.innerHTML = `
      <div id="ssAdminDashboard"
        style="
          width:min(1150px,100%);
          margin:20px auto;
          padding:22px;
          box-sizing:border-box;
          border-radius:22px;
          background:#fff;
          color:#1e293b;
          box-shadow:0 20px 70px rgba(0,0,0,.2);
        ">

        <div style="
          display:flex;
          align-items:center;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:12px;
          margin-bottom:22px;
        ">
          <div>
            <h2 style="
              margin:0;
              font-size:24px;
              font-weight:900;
              color:#4c1d95;
            ">
              ⚙️ STUDY STUDIO ADMIN
            </h2>

            <p style="
              margin:6px 0 0;
              color:#64748b;
              font-size:13px;
            ">
              Quản lý ngân hàng đề thi
            </p>
          </div>

          <button id="ssAdminClose"
            type="button"
            style="${buttonStyle("#dc2626")}">
            Đóng
          </button>
        </div>

        <div style="
          display:flex;
          flex-wrap:wrap;
          gap:10px;
          margin-bottom:18px;
        ">
          <button id="ssCreateExam"
            type="button"
            style="${buttonStyle("#7c3aed")}">
            ＋ Tạo đề thi
          </button>

          <button id="ssRefreshExams"
            type="button"
            style="${buttonStyle("#2563eb")}">
            ↻ Làm mới
          </button>

          <button id="ssExportBackup"
            type="button"
            style="${buttonStyle("#0f766e")}">
            Xuất sao lưu
          </button>

          <button id="ssImportBackupButton"
            type="button"
            style="${buttonStyle("#64748b")}">
            Nhập sao lưu
          </button>

          <input id="ssImportBackup"
            type="file"
            accept=".json,application/json"
            style="display:none">
        </div>

        <div id="ssExamEditor"></div>

        <section style="
          margin-top:20px;
          padding:17px;
          border:1px solid #e2e8f0;
          border-radius:16px;
          background:#fafaff;
        ">
          <h3 style="
            margin:0 0 13px;
            font-size:18px;
            font-weight:800;
          ">
            📚 Danh sách đề thi
          </h3>

          <input id="ssExamSearch"
            type="search"
            placeholder="Tìm theo tên đề, khối lớp hoặc môn học..."
            style="${inputStyle()}">

          <p id="ssExamCount"
            style="
              margin:10px 0;
              color:#64748b;
              font-size:13px;
            ">
            Đang tải danh sách...
          </p>

          <div id="ssExamList"
            style="
              width:100%;
              overflow-x:auto;
            ">
            <p style="color:#64748b">
              Đang tải đề thi...
            </p>
          </div>
        </section>
      </div>
    `;

    panel.addEventListener("click", event => {
      if (event.target === panel) {
        closePanel();
      }
    });

    document.body.appendChild(panel);

    $("ssAdminClose").addEventListener("click", closePanel);
    $("ssCreateExam").addEventListener("click", createNewExam);
    $("ssRefreshExams").addEventListener("click", loadExams);
    $("ssExportBackup").addEventListener("click", exportBackup);

    $("ssImportBackupButton").addEventListener("click", () => {
      $("ssImportBackup")?.click();
    });

    $("ssImportBackup").addEventListener("change", importBackup);

    $("ssExamSearch").addEventListener("input", renderExamList);

    return panel;
  }

  async function openPanel() {
    if (!isAdmin || !currentUser) {
      notify("Tài khoản không có quyền quản trị.", "error");
      return;
    }

    const panel = createPanel();

    panel.style.display = "block";
    document.body.style.overflow = "hidden";

    await loadExams();
  }

  function closePanel() {
    const panel = $("ssAdminPanel");

    if (panel) {
      panel.style.display = "none";
    }

    document.body.style.overflow = "";
  }

  /* =======================================================
     8. LOAD EXAMS
  ======================================================= */

  async function loadExams() {
    if (!isAdmin || !currentUser || isLoading) return;

    isLoading = true;

    const list = $("ssExamList");

    if (list) {
      list.innerHTML = `
        <p style="
          padding:18px;
          color:#64748b;
          text-align:center;
        ">
          Đang tải danh sách đề thi...
        </p>
      `;
    }

    try {
      const snapshot = await db
        .collection(EXAM_COLLECTION)
        .get();

      exams = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      exams.sort((a, b) => {
        return (
          getTimestampValue(b.updatedAt) -
          getTimestampValue(a.updatedAt)
        );
      });

      renderExamList();

    } catch (error) {
      console.error("Load exams error:", error);

      if (list) {
        list.innerHTML = `
          <div style="
            padding:15px;
            border-radius:12px;
            background:#fee2e2;
            color:#991b1b;
          ">
            <strong>Không thể tải danh sách đề thi.</strong>
            <p style="margin:7px 0 0">
              ${escapeHTML(formatError(error))}
            </p>
          </div>
        `;
      }

    } finally {
      isLoading = false;
    }
  }

  /* =======================================================
     9. RENDER EXAM LIST
     Phần tiếp theo nối ngay sau đây.
  ======================================================= */

      
  /* =======================================================
     9. RENDER EXAM LIST
  ======================================================= */

  function renderExamList() {
    const list = $("ssExamList");
    const count = $("ssExamCount");
    const search = clean($("ssExamSearch")?.value).toLowerCase();

    if (!list) return;

    const filtered = exams.filter(exam => {
      const title = clean(exam.title).toLowerCase();
      const grade = clean(exam.grade).toLowerCase();
      const subject = clean(exam.subject).toLowerCase();
      const subjectName = getSubjectName(
        exam.grade,
        exam.subject
      ).toLowerCase();

      const status = clean(exam.status).toLowerCase();

      return (
        title.includes(search) ||
        grade.includes(search) ||
        subject.includes(search) ||
        subjectName.includes(search) ||
        status.includes(search)
      );
    });

    if (count) {
      count.textContent =
        `Hiển thị ${filtered.length}/${exams.length} đề thi`;
    }

    if (!filtered.length) {
      list.innerHTML = `
        <div style="
          padding:25px;
          text-align:center;
          color:#64748b;
          border:1px dashed #cbd5e1;
          border-radius:12px;
        ">
          ${search
            ? "Không tìm thấy đề thi phù hợp."
            : "Chưa có đề thi nào. Hãy tạo đề thi đầu tiên."}
        </div>
      `;
      return;
    }

    const rows = filtered.map((exam, index) => {
      const questionCount = Array.isArray(exam.questions)
        ? exam.questions.length
        : Number(exam.questionCount || 0);

      const published = exam.status === "published";

      return `
        <tr style="border-bottom:1px solid #e2e8f0">
          <td style="padding:12px">${index + 1}</td>

          <td style="
            padding:12px;
            min-width:180px;
            font-weight:800;
          ">
            ${escapeHTML(exam.title || "Chưa đặt tên")}
          </td>

          <td style="padding:12px">
            Lớp ${escapeHTML(exam.grade || "?")}
          </td>

          <td style="padding:12px;min-width:150px">
            ${escapeHTML(
              getSubjectName(exam.grade, exam.subject)
            )}
          </td>

          <td style="padding:12px;text-align:center">
            ${questionCount}
          </td>

          <td style="padding:12px;text-align:center">
            ${Number(exam.duration || 45)} phút
          </td>

          <td style="padding:12px">
            <span style="
              display:inline-block;
              padding:5px 9px;
              border-radius:20px;
              font-size:12px;
              font-weight:800;
              background:${published ? "#dcfce7" : "#fef3c7"};
              color:${published ? "#166534" : "#92400e"};
            ">
              ${published ? "Đã xuất bản" : "Bản nháp"}
            </span>
          </td>

          <td style="padding:12px">
            <div style="
              display:flex;
              flex-wrap:wrap;
              gap:6px;
              min-width:250px;
            ">
              <button
                type="button"
                data-action="edit"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#2563eb")}">
                Sửa
              </button>

              <button
                type="button"
                data-action="duplicate"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#7c3aed")}">
                Nhân bản
              </button>

              <button
                type="button"
                data-action="print"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#0f766e")}">
                In đề
              </button>

              <button
                type="button"
                data-action="answer"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#0891b2")}">
                In đáp án
              </button>

              <button
                type="button"
                data-action="delete"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#dc2626")}">
                Xóa
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    list.innerHTML = `
      <table style="
        width:100%;
        min-width:950px;
        border-collapse:collapse;
        font-size:13px;
        background:white;
      ">
        <thead>
          <tr style="
            background:#ede9fe;
            color:#4c1d95;
            text-align:left;
          ">
            <th style="padding:12px">STT</th>
            <th style="padding:12px">Tên đề</th>
            <th style="padding:12px">Khối</th>
            <th style="padding:12px">Môn học</th>
            <th style="padding:12px">Số câu</th>
            <th style="padding:12px">Thời gian</th>
            <th style="padding:12px">Trạng thái</th>
            <th style="padding:12px">Thao tác</th>
          </tr>
        </thead>

        <tbody>${rows}</tbody>
      </table>
    `;

    list.querySelectorAll("[data-action]").forEach(button => {
      button.addEventListener("click", async () => {
        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") {
          await editExam(id);
        }

        if (action === "duplicate") {
          await duplicateExam(id);
        }

        if (action === "print") {
          await printExam(id, false);
        }

        if (action === "answer") {
          await printExam(id, true);
        }

        if (action === "delete") {
          await deleteExam(id);
        }
      });
    });
  }

  /* =======================================================
     10. EXAM EDITOR
  ======================================================= */

  function resetEditor() {
    editingExamId = null;
    editingCreatedAt = null;
    editingCreatedBy = null;
    editingQuestionId = null;

    questions = [];
    answerKeys = {};
    rubrics = {};
  }

  function createNewExam() {
    if (!isAdmin) return;

    resetEditor();

    const editor = $("ssExamEditor");
    if (!editor) return;

    editor.innerHTML = `
      <section style="
        padding:20px;
        border:1px solid #c4b5fd;
        border-radius:16px;
        background:#faf5ff;
      ">
        <div style="
          display:flex;
          align-items:center;
          justify-content:space-between;
          flex-wrap:wrap;
          gap:10px;
        ">
          <h3 style="
            margin:0;
            color:#5b21b6;
            font-size:20px;
            font-weight:900;
          ">
            ＋ Tạo đề thi mới
          </h3>

          <button id="ssCancelEditor"
            type="button"
            style="${smallButton("#64748b")}">
            Đóng trình tạo
          </button>
        </div>

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(210px,1fr));
          gap:14px;
          margin-top:18px;
        ">
          <label>
            <strong>Tên đề thi *</strong>
            <input id="ssExamTitle"
              placeholder="Ví dụ: Đề kiểm tra giữa kì..."
              style="${inputStyle()}">
          </label>

          <label>
            <strong>Khối lớp *</strong>
            <select id="ssExamGrade" style="${inputStyle()}">
              <option value="9">Lớp 9</option>
              <option value="4">Lớp 4</option>
            </select>
          </label>

          <label>
            <strong>Môn học *</strong>
            <select id="ssExamSubject" style="${inputStyle()}"></select>
          </label>

          <label>
            <strong>Thời gian làm bài (phút)</strong>
            <input id="ssExamDuration"
              type="number"
              min="1"
              max="300"
              value="45"
              style="${inputStyle()}">
          </label>
        </div>

        <label style="
          display:block;
          margin-top:14px;
        ">
          <strong>Mô tả / Hướng dẫn làm bài</strong>
          <textarea id="ssExamDescription"
            rows="3"
            placeholder="Nhập hướng dẫn cho học sinh..."
            style="${inputStyle()}"></textarea>
        </label>

        <div style="
          display:flex;
          flex-wrap:wrap;
          gap:10px;
          margin-top:20px;
        ">
          <button id="ssAddQuestion"
            type="button"
            style="${buttonStyle("#2563eb")}">
            ＋ Thêm câu hỏi
          </button>

          <button id="ssSaveDraft"
            type="button"
            style="${buttonStyle("#64748b")}">
            Lưu bản nháp
          </button>

          <button id="ssPublishExam"
            type="button"
            style="${buttonStyle("#059669")}">
            Lưu và xuất bản
          </button>
        </div>

        <div id="ssQuestionEditor"
          style="margin-top:20px">
        </div>
      </section>
    `;

    $("ssCancelEditor").addEventListener("click", () => {
      editor.innerHTML = "";
      resetEditor();
    });

    $("ssExamGrade").addEventListener(
      "change",
      updateSubjectOptions
    );

    $("ssAddQuestion").addEventListener(
      "click",
      () => addQuestion()
    );

    $("ssSaveDraft").addEventListener(
      "click",
      () => saveExam("draft")
    );

    $("ssPublishExam").addEventListener(
      "click",
      () => saveExam("published")
    );

    updateSubjectOptions();

    renderQuestions();

    editor.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function updateSubjectOptions(selectedSubject = "") {
    const grade = $("ssExamGrade")?.value || "9";
    const select = $("ssExamSubject");

    if (!select) return;

    const subjects = SUBJECTS[String(grade)] || [];

    select.innerHTML = subjects.map(subject => `
      <option
        value="${escapeHTML(subject.id)}"
        ${subject.id === selectedSubject ? "selected" : ""}
      >
        ${escapeHTML(subject.name)}
      </option>
    `).join("");
  }

  /* =======================================================
     11. QUESTION FORM
  ======================================================= */

  function addQuestion(type = "mcq") {
    if (!isAdmin) return;

    const question = {
      id: createId(),
      type,
      text: "",
      points: 1,
      options: type === "mcq"
        ? ["", "", "", ""]
        : [],
      rubric: {
        instructions: "",
        criteria: []
      }
    };

    questions.push(question);

    if (type === "mcq") {
      answerKeys[question.id] = {
        correctOption: 0
      };
    }

    if (type === "tf") {
      answerKeys[question.id] = {
        statements: [
          { id: "s1", text: "", answer: true },
          { id: "s2", text: "", answer: false }
        ]
      };
    }

    if (type === "short") {
      answerKeys[question.id] = {
        acceptedAnswers: [""],
        keywords: []
      };
    }

    if (type === "essay") {
      answerKeys[question.id] = {
        referenceAnswer: ""
      };

      rubrics[question.id] = {
        instructions: "",
        criteria: []
      };
    }

    renderQuestions();

    const questionCard = document.querySelector(
      `[data-question-id="${question.id}"]`
    );

    questionCard?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function renderQuestions() {
    const container = $("ssQuestionEditor");
    if (!container) return;

    if (!questions.length) {
      container.innerHTML = `
        <div style="
          padding:20px;
          border:1px dashed #c4b5fd;
          border-radius:12px;
          text-align:center;
          color:#64748b;
        ">
          Chưa có câu hỏi. Hãy nhấn “Thêm câu hỏi”.
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <h3 style="
        margin:0 0 12px;
        font-size:18px;
        color:#4c1d95;
      ">
        Danh sách câu hỏi (${questions.length})
      </h3>

      <div style="
        display:flex;
        flex-wrap:wrap;
        gap:7px;
        margin-bottom:16px;
      ">
        <button type="button" data-add-type="mcq"
          style="${smallButton("#2563eb")}">
          ＋ Trắc nghiệm
        </button>

        <button type="button" data-add-type="tf"
          style="${smallButton("#0891b2")}">
          ＋ Đúng/Sai
        </button>

        <button type="button" data-add-type="short"
          style="${smallButton("#0f766e")}">
          ＋ Trả lời ngắn
        </button>

        <button type="button" data-add-type="essay"
          style="${smallButton("#7c3aed")}">
          ＋ Tự luận
        </button>
      </div>

      ${questions.map((question, index) =>
        renderQuestionCard(question, index)
      ).join("")}
    `;

    container.querySelectorAll("[data-add-type]").forEach(button => {
      button.addEventListener("click", () => {
        addQuestion(button.dataset.addType);
      });
    });

    container.querySelectorAll("[data-remove-question]").forEach(button => {
      button.addEventListener("click", () => {
        deleteQuestion(button.dataset.removeQuestion);
      });
    });

    container.querySelectorAll("[data-move-up]").forEach(button => {
      button.addEventListener("click", () => {
        moveQuestion(button.dataset.moveUp, -1);
      });
    });

    container.querySelectorAll("[data-move-down]").forEach(button => {
      button.addEventListener("click", () => {
        moveQuestion(button.dataset.moveDown, 1);
      });
    });

    container.querySelectorAll("[data-add-criterion]").forEach(button => {
      button.addEventListener("click", () => {
        addCriterion(button.dataset.addCriterion);
      });
    });

    container.querySelectorAll("[data-remove-criterion]").forEach(button => {
      button.addEventListener("click", () => {
        removeCriterion(
          button.dataset.question,
          button.dataset.removeCriterion
        );
      });
    });

    bindQuestionInputs(container);
  }

  function renderQuestionCard(question, index) {
    const id = escapeHTML(question.id);
    const type = question.type;

    let specific = "";

    if (type === "mcq") {
      const key = answerKeys[question.id] || {
        correctOption: 0
      };

      specific = `
        <div style="margin-top:14px">
          <strong>Các phương án trả lời</strong>

          ${question.options.map((option, optionIndex) => `
            <div style="
              display:flex;
              align-items:center;
              gap:8px;
              margin-top:8px;
            ">
              <input
                type="radio"
                name="correct-${id}"
                data-field="correct-option"
                data-question="${id}"
                value="${optionIndex}"
                ${Number(key.correctOption) === optionIndex ? "checked" : ""}
                aria-label="Đáp án đúng ${optionIndex + 1}"
              >

              <input
                data-field="option"
                data-question="${id}"
                data-index="${optionIndex}"
                value="${escapeHTML(option)}"
                placeholder="Phương án ${optionIndex + 1}"
                style="${inputStyle()}">
            </div>
          `).join("")}

          <p style="
            margin:8px 0 0;
            color:#64748b;
            font-size:12px;
          ">
            Chọn nút tròn bên cạnh phương án đúng.
          </p>
        </div>
      `;
    }

    if (type === "tf") {
      const key = answerKeys[question.id] || {
        statements: []
      };

      specific = `
        <div style="margin-top:14px">
          <strong>Các nhận định đúng / sai</strong>

          ${(key.statements || []).map((statement, i) => `
            <div style="
              display:grid;
              grid-template-columns:minmax(0,1fr) 120px;
              gap:8px;
              margin-top:8px;
            ">
              <input
                data-field="tf-text"
                data-question="${id}"
                data-index="${i}"
                value="${escapeHTML(statement.text)}"
                placeholder="Nhập nhận định ${i + 1}"
                style="${inputStyle()}">

              <select
                data-field="tf-answer"
                data-question="${id}"
                data-index="${i}"
                style="${inputStyle()}">
                <option value="true" ${statement.answer === true ? "selected" : ""}>
                  Đúng
                </option>
                <option value="false" ${statement.answer === false ? "selected" : ""}>
                  Sai
                </option>
              </select>
            </div>
          `).join("")}

          <button type="button"
            data-add-tf="${id}"
            style="${smallButton("#0891b2")};margin-top:10px">
            ＋ Thêm nhận định
          </button>
        </div>
      `;
    }

    if (type === "short") {
      const key = answerKeys[question.id] || {
        acceptedAnswers: [""],
        keywords: []
      };

      specific = `
        <div style="margin-top:14px">
          <strong>Đáp án được chấp nhận</strong>

          ${(key.acceptedAnswers || []).map((answer, i) => `
            <input
              data-field="short-answer"
              data-question="${id}"
              data-index="${i}"
              value="${escapeHTML(answer)}"
              placeholder="Đáp án ${i + 1}"
              style="${inputStyle()}">
          `).join("")}

          <button type="button"
            data-add-short="${id}"
            style="${smallButton("#0f766e")};margin-top:8px">
            ＋ Thêm đáp án tương đương
          </button>

          <label style="display:block;margin-top:12px">
            <strong>Từ khóa chấm điểm (phân cách bằng dấu phẩy)</strong>
            <input
              data-field="short-keywords"
              data-question="${id}"
              value="${escapeHTML((key.keywords || []).join(", "))}"
              placeholder="Ví dụ: nguyên tử, proton, electron"
              style="${inputStyle()}">
          </label>
        </div>
      `;
    }

    if (type === "essay") {
      const rubric = rubrics[question.id] || {
        instructions: "",
        criteria: []
      };

      specific = `
        <div style="
          margin-top:15px;
          padding:14px;
          border:1px solid #ddd6fe;
          border-radius:12px;
          background:#faf5ff;
        ">
          <strong style="color:#5b21b6">
            Tiêu chí chấm điểm tự luận
          </strong>

          <label style="display:block;margin-top:10px">
            <span>Hướng dẫn chấm</span>
            <textarea
              rows="2"
              data-field="rubric-instructions"
              data-question="${id}"
              placeholder="Hướng dẫn chung cho người chấm..."
              style="${inputStyle()}">${escapeHTML(rubric.instructions)}</textarea>
          </label>

          <label style="display:block;margin-top:10px">
            <span>Đáp án tham khảo</span>
            <textarea
              rows="4"
              data-field="essay-reference"
              data-question="${id}"
              placeholder="Nhập đáp án tham khảo..."
              style="${inputStyle()}">${escapeHTML(
                answerKeys[question.id]?.referenceAnswer || ""
              )}</textarea>
          </label>

          <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            flex-wrap:wrap;
            gap:8px;
            margin-top:14px;
          ">
            <strong>Các ý được chấm điểm</strong>

            <button type="button"
              data-add-criterion="${id}"
              style="${smallButton("#7c3aed")}">
              ＋ Thêm ý
            </button>
          </div>

          ${(rubric.criteria || []).map((criterion, i) => `
            <div style="
              margin-top:10px;
              padding:12px;
              border:1px solid #e9d5ff;
              border-radius:10px;
              background:white;
            ">
              <div style="
                display:grid;
                grid-template-columns:minmax(0,1fr) 90px;
                gap:8px;
              ">
                <input
                  data-field="criterion-content"
                  data-question="${id}"
                  data-index="${i}"
                  value="${escapeHTML(criterion.content)}"
                  placeholder="Nội dung ý cần đạt"
                  style="${inputStyle()}">

                <input
                  data-field="criterion-points"
                  data-question="${id}"
                  data-index="${i}"
                  type="number"
                  min="0"
                  step="0.25"
                  value="${Number(criterion.points || 0)}"
                  style="${inputStyle()}">
              </div>

              <button type="button"
                data-question="${id}"
                data-remove-criterion="${escapeHTML(criterion.id)}"
                style="${smallButton("#dc2626")};margin-top:8px">
                Xóa ý này
              </button>
            </div>
          `).join("")}

          <p style="
            margin:10px 0 0;
            color:#64748b;
            font-size:12px;
          ">
            Tổng điểm các ý phải bằng điểm tối đa của câu hỏi.
          </p>
        </div>
      `;
    }

    return `
      <article
        data-question-id="${id}"
        style="
          padding:16px;
          margin-bottom:14px;
          border:1px solid #e2e8f0;
          border-radius:14px;
          background:white;
        "
      >
        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:8px;
        ">
          <strong style="color:#4c1d95">
            Câu ${index + 1} · ${escapeHTML(getQuestionTypeName(type))}
          </strong>

          <div style="display:flex;gap:6px">
            <button type="button"
              data-move-up="${id}"
              style="${smallButton("#64748b")}">
              ↑
            </button>

            <button type="button"
              data-move-down="${id}"
              style="${smallButton("#64748b")}">
              ↓
            </button>

            <button type="button"
              data-remove-question="${id}"
              style="${smallButton("#dc2626")}">
              Xóa câu
            </button>
          </div>
        </div>

        <label style="display:block;margin-top:12px">
          <strong>Nội dung câu hỏi *</strong>
          <textarea
            data-field="question-text"
            data-question="${id}"
            rows="3"
            placeholder="Nhập nội dung câu hỏi..."
            style="${inputStyle()}">${escapeHTML(question.text)}</textarea>
        </label>

        <label style="
          display:block;
          max-width:180px;
          margin-top:12px;
        ">
          <strong>Điểm tối đa</strong>
          <input
            data-field="question-points"
            data-question="${id}"
            type="number"
            min="0.25"
            step="0.25"
            value="${Number(question.points || 1)}"
            style="${inputStyle()}">
        </label>

        ${specific}
      </article>
    `;
  }

  /* =======================================================
     12. QUESTION INPUT BINDING
  ======================================================= */

  function bindQuestionInputs(container) {
    container.querySelectorAll("[data-field]").forEach(input => {
      const update = () => {
        const question = questions.find(
          item => item.id === input.dataset.question
        );

        if (!question) return;

        const field = input.dataset.field;
        const index = Number(input.dataset.index);

        if (field === "question-text") {
          question.text = input.value;
        }

        if (field === "question-points") {
          question.points = Number(input.value);
        }

        if (field === "option") {
          question.options[index] = input.value;
        }

        if (field === "correct-option") {
          answerKeys[question.id] = {
            ...answerKeys[question.id],
            correctOption: Number(input.value)
          };
        }

        if (field === "tf-text") {
          answerKeys[question.id].statements[index].text =
            input.value;
        }

        if (field === "tf-answer") {
          answerKeys[question.id].statements[index].answer =
            input.value === "true";
        }

        if (field === "short-answer") {
          answerKeys[question.id].acceptedAnswers[index] =
            input.value;
        }

        if (field === "short-keywords") {
          answerKeys[question.id].keywords =
            input.value.split(",")
              .map(clean)
              .filter(Boolean);
        }

        if (field === "rubric-instructions") {
          rubrics[question.id].instructions = input.value;
        }

        if (field === "essay-reference") {
          answerKeys[question.id].referenceAnswer =
            input.value;
        }

        if (field === "criterion-content") {
          rubrics[question.id].criteria[index].content =
            input.value;
        }

        if (field === "criterion-points") {
          rubrics[question.id].criteria[index].points =
            Number(input.value);
        }
      };

      input.addEventListener("input", update);
      input.addEventListener("change", update);
    });

    container.querySelectorAll("[data-add-tf]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.addTf;
        const key = answerKeys[id];

        if (!key) return;

        key.statements.push({
          id: `s${key.statements.length + 1}`,
          text: "",
          answer: true
        });

        renderQuestions();
      });
    });

    container.querySelectorAll("[data-add-short]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.addShort;

        answerKeys[id].acceptedAnswers.push("");

        renderQuestions();
      });
    });
  }

  /* =======================================================
     13. QUESTION ORDER / DELETE
  ======================================================= */

  function moveQuestion(id, direction) {
    const index = questions.findIndex(item => item.id === id);
    if (index < 0) return;

    const target = index + direction;

    if (target < 0 || target >= questions.length) {
      return;
    }

    const [item] = questions.splice(index, 1);
    questions.splice(target, 0, item);

    renderQuestions();
  }

  function deleteQuestion(id) {
    const question = questions.find(item => item.id === id);
    if (!question) return;

    if (!confirm("Em có chắc muốn xóa câu hỏi này không?")) {
      return;
    }

    questions = questions.filter(item => item.id !== id);

    delete answerKeys[id];
    delete rubrics[id];

    renderQuestions();
  }

  /* =======================================================
     14. ESSAY RUBRIC
  ======================================================= */

  function addCriterion(questionId) {
    const rubric = rubrics[questionId];
    if (!rubric) return;

    rubric.criteria.push({
      id: createId(),
      content: "",
      points: 0
    });

    renderQuestions();
  }

  function removeCriterion(questionId, criterionId) {
    const rubric = rubrics[questionId];
    if (!rubric) return;

    rubric.criteria = rubric.criteria.filter(
      item => item.id !== criterionId
    );

    renderQuestions();
  }

  /* =======================================================
     15. VALIDATE EXAM
  ======================================================= */

  function validateExam(status) {
    const title = clean($("ssExamTitle")?.value);
    const grade = String($("ssExamGrade")?.value || "");
    const subject = clean($("ssExamSubject")?.value);
    const duration = Number($("ssExamDuration")?.value);

    if (!title) {
      return "Em chưa nhập tên đề thi.";
    }

    if (!validSubject(grade, subject)) {
      return "Môn học không hợp lệ với khối lớp đã chọn.";
    }

    if (!Number.isFinite(duration) || duration < 1 || duration > 300) {
      return "Thời gian làm bài phải từ 1 đến 300 phút.";
    }

    if (!questions.length) {
      return "Đề thi cần có ít nhất một câu hỏi.";
    }

    for (let i = 0; i < questions.length; i++) {
      const question = questions[i];
      const number = i + 1;

      if (!clean(question.text)) {
        return `Câu ${number}: Em chưa nhập nội dung câu hỏi.`;
      }

      if (
        !Number.isFinite(Number(question.points)) ||
        Number(question.points) <= 0
      ) {
        return `Câu ${number}: Điểm phải lớn hơn 0.`;
      }

      if (question.type === "mcq") {
        if (
          !Array.isArray(question.options) ||
          question.options.length < 2 ||
          question.options.some(option => !clean(option))
        ) {
          return `Câu ${number}: Cần nhập đầy đủ các phương án.`;
        }

        const key = answerKeys[question.id];

        if (
          !key ||
          !Number.isInteger(Number(key.correctOption)) ||
          Number(key.correctOption) < 0 ||
          Number(key.correctOption) >= question.options.length
        ) {
          return `Câu ${number}: Em chưa chọn đáp án đúng.`;
        }
      }

      if (question.type === "tf") {
        const statements = answerKeys[question.id]?.statements || [];

        if (
          statements.length < 1 ||
          statements.some(item => !clean(item.text))
        ) {
          return `Câu ${number}: Cần nhập đầy đủ các nhận định đúng/sai.`;
        }
      }

      if (question.type === "short") {
        const answers =
          answerKeys[question.id]?.acceptedAnswers || [];

        if (!answers.some(answer => clean(answer))) {
          return `Câu ${number}: Cần nhập ít nhất một đáp án.`;
        }
      }

      if (question.type === "essay") {
        const rubric = rubrics[question.id];

        if (!rubric || !rubric.criteria.length) {
          return `Câu ${number}: Cần thêm ít nhất một ý chấm điểm.`;
        }

        if (
          rubric.criteria.some(item =>
            !clean(item.content) ||
            !Number.isFinite(Number(item.points)) ||
            Number(item.points) <= 0
          )
        ) {
          return `Câu ${number}: Nội dung và điểm của từng ý phải hợp lệ.`;
        }

        const rubricTotal = rubric.criteria.reduce(
          (sum, item) => sum + Number(item.points || 0),
          0
        );

        if (Math.abs(rubricTotal - Number(question.points)) > 0.001) {
          return (
            `Câu ${number}: Tổng điểm các ý (${rubricTotal}) ` +
            `phải bằng điểm tối đa của câu (${question.points}).`
          );
        }
      }
    }

    return "";
  }

  /* =======================================================
     16. PREPARE EXAM DATA
  ======================================================= */

  function prepareExamData(status) {
    const grade = String($("ssExamGrade").value);
    const subject = $("ssExamSubject").value;

    const safeQuestions = questions.map((question, index) => ({
      id: question.id,
      type: question.type,
      text: clean(question.text),
      // Student renderer in student-exams.js supports prompt/q/question.
      prompt: clean(question.text),
      points: Number(question.points),
      order: index + 1,
      ...(question.type === "mcq"
        ? {
            options: question.options.map(clean)
          }
        : {}),
      ...(question.type === "tf"
        ? {
            // Public exam contains statement text only; never expose answers.
            statements: (answerKeys[question.id]?.statements || []).map((item, i) => ({
              id: item.id || `s${i + 1}`,
              text: clean(item.text)
            }))
          }
        : {})
    }));

    const totalPoints = safeQuestions.reduce(
      (sum, question) => sum + question.points,
      0
    );

    return {
      title: clean($("ssExamTitle").value),
      description: clean($("ssExamDescription").value),
      grade,
      subject,
      subjectName: getSubjectName(grade, subject),
      duration: Number($("ssExamDuration").value),
      status,
      questions: safeQuestions,
      questionCount: safeQuestions.length,
      totalPoints,
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid
    };
  }

  function prepareAnswerKeyData() {
    const cleanKeys = {};

    questions.forEach(question => {
      const key = answerKeys[question.id] || {};

      if (question.type === "mcq") {
        cleanKeys[question.id] = {
          type: "mcq",
          correctOption: Number(key.correctOption)
        };
      }

      if (question.type === "tf") {
        cleanKeys[question.id] = {
          type: "tf",
          statements: (key.statements || []).map((item, index) => ({
            id: item.id || `s${index + 1}`,
            text: clean(item.text),
            answer: Boolean(item.answer)
          }))
        };
      }

      if (question.type === "short") {
        cleanKeys[question.id] = {
          type: "short",
          acceptedAnswers: (key.acceptedAnswers || [])
            .map(clean)
            .filter(Boolean),
          keywords: (key.keywords || [])
            .map(clean)
            .filter(Boolean)
        };
      }

      if (question.type === "essay") {
        cleanKeys[question.id] = {
          type: "essay",
          referenceAnswer: clean(key.referenceAnswer)
        };
      }
    });

    const cleanRubrics = {};

    questions.forEach(question => {
      if (question.type !== "essay") return;

      const rubric = rubrics[question.id] || {
        instructions: "",
        criteria: []
      };

      cleanRubrics[question.id] = {
        instructions: clean(rubric.instructions),
        criteria: rubric.criteria.map(item => ({
          id: item.id,
          content: clean(item.content),
          points: Number(item.points)
        }))
      };
    });

    return {
      answers: cleanKeys,
      rubrics: cleanRubrics,
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid
    };
  }

  /* =======================================================
     17. SAVE EXAM
  ======================================================= */

  async function saveExam(status = "draft") {
    if (!isAdmin || !currentUser || isSaving) return;

    const errorMessage = validateExam(status);

    if (errorMessage) {
      notify(errorMessage, "error");
      return;
    }

    const saveButton = status === "published"
      ? $("ssPublishExam")
      : $("ssSaveDraft");

    isSaving = true;
    setLoading(saveButton, true, "Đang lưu...");

    try {
      const examId = editingExamId || createId();

      const examRef = db
        .collection(EXAM_COLLECTION)
        .doc(examId);

      const keyRef = db
        .collection(KEY_COLLECTION)
        .doc(examId);

      const examData = prepareExamData(status);
      const keyData = prepareAnswerKeyData();

      if (!editingExamId) {
        examData.createdAt = serverTimestamp();
        examData.createdBy = currentUser.uid;
      } else {
        examData.createdAt = editingCreatedAt || serverTimestamp();
        examData.createdBy = editingCreatedBy || currentUser.uid;
      }

      const batch = db.batch();

      batch.set(examRef, examData, { merge: true });
      batch.set(keyRef, keyData, { merge: true });

      await batch.commit();

      editingExamId = examId;

      showMessage(
        status === "published"
          ? "Đã lưu và xuất bản đề thi."
          : "Đã lưu đề thi dưới dạng bản nháp."
      );

      await loadExams();

    } catch (error) {
      console.error("Save exam error:", error);
      notify(formatError(error), "error");

    } finally {
      isSaving = false;
      setLoading(saveButton, false);
    }
  }

  /* =======================================================
     18. EDIT EXAM
  ======================================================= */

  async function editExam(id) {
    if (!isAdmin) return;

    try {
      const [examDoc, keyDoc] = await Promise.all([
        db.collection(EXAM_COLLECTION).doc(id).get(),
        db.collection(KEY_COLLECTION).doc(id).get()
      ]);

      if (!examDoc.exists) {
        notify("Không tìm thấy đề thi.", "error");
        return;
      }

      const exam = examDoc.data();
      const keyData = keyDoc.exists ? keyDoc.data() : {};

      // Dựng giao diện trước, sau đó mới nạp dữ liệu đề cần sửa.
      // createNewExam() có reset state nên tuyệt đối không gọi lại sau khi nạp.
      createNewExam();

      editingExamId = id;
      editingCreatedAt = exam.createdAt || null;
      editingCreatedBy = exam.createdBy || null;

      questions = (exam.questions || []).map((question, index) => ({
        id: question.id || createId(),
        type: question.type || "mcq",
        text: question.text || "",
        points: Number(question.points || 1),
        options: Array.isArray(question.options)
          ? [...question.options]
          : ["", "", "", ""],
        order: question.order || index + 1
      }));

      const storedAnswers = keyData.answers || {};
      const storedRubrics = keyData.rubrics || {};

      questions.forEach(question => {
        const key = storedAnswers[question.id] || {};

        if (question.type === "mcq") {
          answerKeys[question.id] = {
            correctOption: Number(key.correctOption || 0)
          };
        }

        if (question.type === "tf") {
          answerKeys[question.id] = {
            statements: (key.statements || []).map((item, index) => ({
              id: item.id || `s${index + 1}`,
              text: item.text || "",
              answer: Boolean(item.answer)
            }))
          };
        }

        if (question.type === "short") {
          answerKeys[question.id] = {
            acceptedAnswers: [
              ...(key.acceptedAnswers || [""])
            ],
            keywords: [
              ...(key.keywords || [])
            ]
          };
        }

        if (question.type === "essay") {
          answerKeys[question.id] = {
            referenceAnswer: key.referenceAnswer || ""
          };

          const rubric = storedRubrics[question.id] || {};

          rubrics[question.id] = {
            instructions: rubric.instructions || "",
            criteria: (rubric.criteria || []).map(item => ({
              id: item.id || createId(),
              content: item.content || "",
              points: Number(item.points || 0)
            }))
          };
        }
      });

      editingExamId = id;
      editingCreatedAt = exam.createdAt || null;
      editingCreatedBy = exam.createdBy || null;

      $("ssExamTitle").value = exam.title || "";
      $("ssExamGrade").value = String(exam.grade || "9");

      updateSubjectOptions(exam.subject || "");

      $("ssExamDuration").value = Number(exam.duration || 45);
      $("ssExamDescription").value = exam.description || "";

      renderQuestions();

      const heading = $("ssExamEditor")?.querySelector("h3");

      if (heading) {
        heading.textContent = "✏️ Chỉnh sửa đề thi";
      }

      $("ssExamEditor")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    } catch (error) {
      console.error("Edit exam error:", error);
      notify(formatError(error), "error");
    }
  }

  /* =======================================================
     19. DUPLICATE EXAM
  ======================================================= */

  async function duplicateExam(id) {
    if (!isAdmin) return;

    try {
      const [examDoc, keyDoc] = await Promise.all([
        db.collection(EXAM_COLLECTION).doc(id).get(),
        db.collection(KEY_COLLECTION).doc(id).get()
      ]);

      if (!examDoc.exists) {
        notify("Không tìm thấy đề thi cần nhân bản.", "error");
        return;
      }

      const exam = examDoc.data();
      const keyData = keyDoc.exists ? keyDoc.data() : {};

      // Tạo giao diện trước; không gọi createNewExam() sau khi clone dữ liệu.
      createNewExam();

      questions = (exam.questions || []).map(question => {
        const newId = createId();

        const oldKey = keyData.answers?.[question.id] || {};

        if (question.type === "mcq") {
          answerKeys[newId] = {
            correctOption: Number(oldKey.correctOption || 0)
          };
        }

        if (question.type === "tf") {
          answerKeys[newId] = {
            statements: (oldKey.statements || []).map((item, index) => ({
              id: `s${index + 1}`,
              text: item.text || "",
              answer: Boolean(item.answer)
            }))
          };
        }

        if (question.type === "short") {
          answerKeys[newId] = {
            acceptedAnswers: clone(oldKey.acceptedAnswers || [""]),
            keywords: clone(oldKey.keywords || [])
          };
        }

        if (question.type === "essay") {
          answerKeys[newId] = {
            referenceAnswer: oldKey.referenceAnswer || ""
          };

          const oldRubric = keyData.rubrics?.[question.id] || {};

          rubrics[newId] = {
            instructions: oldRubric.instructions || "",
            criteria: (oldRubric.criteria || []).map(item => ({
              id: createId(),
              content: item.content || "",
              points: Number(item.points || 0)
            }))
          };
        }

        return {
          ...clone(question),
          id: newId
        };
      });

      // Bản sao là đề mới, không giữ ID hoặc metadata của đề gốc.
      editingExamId = null;
      editingCreatedAt = null;
      editingCreatedBy = null;

      $("ssExamTitle").value =
        `${exam.title || "Đề thi"} (Bản sao)`;

      $("ssExamGrade").value = String(exam.grade || "9");

      updateSubjectOptions(exam.subject || "");

      $("ssExamDuration").value = Number(exam.duration || 45);
      $("ssExamDescription").value = exam.description || "";

      renderQuestions();

      notify("Đã tạo bản sao. Hãy kiểm tra rồi lưu đề mới.");

    } catch (error) {
      console.error("Duplicate exam error:", error);
      notify(formatError(error), "error");
    }
  }

  /* =======================================================
     20. DELETE EXAM
  ======================================================= */

  async function deleteExam(id) {
    if (!isAdmin || !currentUser) return;

    const exam = exams.find(item => item.id === id);

    const title = exam?.title || "đề thi này";

    if (!confirm(
      `Em có chắc muốn xóa "${title}" không?\n\n` +
      "Thao tác này sẽ xóa cả đề thi và đáp án riêng của đề."
    )) {
      return;
    }

    try {
      const batch = db.batch();

      batch.delete(
        db.collection(EXAM_COLLECTION).doc(id)
      );

      batch.delete(
        db.collection(KEY_COLLECTION).doc(id)
      );

      await batch.commit();

      exams = exams.filter(item => item.id !== id);

      renderExamList();

      notify("Đã xóa đề thi.");

    } catch (error) {
      console.error("Delete exam error:", error);
      notify(formatError(error), "error");
    }
  }

  /* =======================================================
     21. PRINT EXAM / ANSWER KEY
  ======================================================= */

  async function printExam(id, printAnswers = false) {
    if (!isAdmin) return;

    try {
      const [examDoc, keyDoc] = await Promise.all([
        db.collection(EXAM_COLLECTION).doc(id).get(),
        printAnswers
          ? db.collection(KEY_COLLECTION).doc(id).get()
          : Promise.resolve(null)
      ]);

      if (!examDoc.exists) {
        notify("Không tìm thấy đề thi.", "error");
        return;
      }

      const exam = examDoc.data();
      const keyData = keyDoc?.exists ? keyDoc.data() : {};
      const keys = keyData.answers || {};
      const rubrics = keyData.rubrics || {};

      const questionsHTML = (exam.questions || [])
        .map((question, index) => {
          const key = keys[question.id] || {};

          let answerHTML = "";

          if (printAnswers) {
            if (question.type === "mcq") {
              const optionIndex = Number(key.correctOption || 0);
              const correctOption =
                question.options?.[optionIndex] || "";

              answerHTML = `
                <p>
                  <strong>Đáp án:</strong>
                  ${escapeHTML(String.fromCharCode(65 + optionIndex))}
                  ${escapeHTML(correctOption)}
                </p>
              `;
            }

            if (question.type === "tf") {
              answerHTML = `
                <div>
                  <strong>Đáp án:</strong>
                  <ul>
                    ${(key.statements || []).map((item, i) => `
                      <li>
                        Nhận định ${i + 1}:
                        ${item.answer ? "Đúng" : "Sai"}
                      </li>
                    `).join("")}
                  </ul>
                </div>
              `;
            }

            if (question.type === "short") {
              answerHTML = `
                <p>
                  <strong>Đáp án chấp nhận:</strong>
                  ${escapeHTML(
                    (key.acceptedAnswers || []).join(" / ")
                  )}
                </p>

                <p>
                  <strong>Từ khóa:</strong>
                  ${escapeHTML((key.keywords || []).join(", "))}
                </p>
              `;
            }

            if (question.type === "essay") {
              const rubric = rubrics[question.id] || {};

              answerHTML = `
                <p>
                  <strong>Đáp án tham khảo:</strong><br>
                  ${escapeHTML(key.referenceAnswer || "")
                    .replace(/\n/g, "<br>")}
                </p>

                <p>
                  <strong>Hướng dẫn chấm:</strong><br>
                  ${escapeHTML(rubric.instructions || "")
                    .replace(/\n/g, "<br>")}
                </p>

                <strong>Các ý chấm điểm:</strong>

                <ol>
                  ${(rubric.criteria || []).map(item => `
                    <li>
                      ${escapeHTML(item.content)}
                      — ${Number(item.points)} điểm
                    </li>
                  `).join("")}
                </ol>
              `;
            }
          }

          const optionsHTML =
            question.type === "mcq"
              ? `
                <ol type="A">
                  ${(question.options || []).map(option => `
                    <li>${escapeHTML(option)}</li>
                  `).join("")}
                </ol>
              `
              : "";

          const typeHTML = printAnswers
            ? ""
            : `
              <span style="color:#64748b;font-size:12px">
                (${escapeHTML(getQuestionTypeName(question.type))})
              </span>
            `;

          return `
            <article class="question">
              <p>
                <strong>Câu ${index + 1}.</strong>
                ${escapeHTML(question.text)}
                ${typeHTML}
                <strong>(${Number(question.points)} điểm)</strong>
              </p>

              ${optionsHTML}

              ${question.type === "tf" && !printAnswers
                ? `
                  <p>Đánh dấu Đúng hoặc Sai cho từng nhận định.</p>
                  <ol>
                    ${(question.statements || []).map(item => `
                      <li>${escapeHTML(item.text)}</li>
                    `).join("")}
                  </ol>
                `
                : ""
              }

              ${question.type === "short" && !printAnswers
                ? `<p>Trả lời: ........................................................</p>`
                : ""
              }

              ${question.type === "essay" && !printAnswers
                ? `<div style="height:100px"></div>`
                : ""
              }

              ${answerHTML}
            </article>
          `;
        })
        .join("");

      const printWindow = window.open(
        "",
        "_blank",
        "width=900,height=700"
      );

      if (!printWindow) {
        notify("Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên.", "error");
        return;
      }

      printWindow.document.open();

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="vi">
        <head>
          <meta charset="UTF-8">
          <title>${escapeHTML(exam.title || "Đề thi")}</title>

          <style>
            body {
              font-family: Arial, sans-serif;
              color: #111827;
              line-height: 1.6;
              padding: 28px;
            }

            h1, h2, p {
              margin-top: 0;
            }

            h1 {
              text-align: center;
              font-size: 22px;
            }

            .meta {
              text-align: center;
              margin-bottom: 24px;
            }

            .question {
              margin: 18px 0;
              page-break-inside: avoid;
            }

            li {
              margin: 5px 0;
            }

            @media print {
              body {
                padding: 0;
              }
            }
          </style>
        </head>

        <body>
          <h1>
            ${escapeHTML(
              printAnswers
                ? "ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM"
                : exam.title || "ĐỀ KIỂM TRA"
            )}
          </h1>

          <div class="meta">
            <p>
              Môn: ${escapeHTML(
                getSubjectName(exam.grade, exam.subject)
              )}
              — Lớp ${escapeHTML(exam.grade)}
            </p>

            <p>
              Thời gian: ${Number(exam.duration || 45)} phút
            </p>

            <p>
              Tổng điểm: ${Number(exam.totalPoints || 0)}
            </p>
          </div>

          ${exam.description
            ? `<p>${escapeHTML(exam.description)}</p>`
            : ""
          }

          ${questionsHTML}

          <script>
            window.onload = function() {
              window.print();
            };
          <\/script>
        </body>
        </html>
      `);

      printWindow.document.close();

    } catch (error) {
      console.error("Print exam error:", error);
      notify(formatError(error), "error");
    }
  }

  /* =======================================================
     22. EXPORT BACKUP
  ======================================================= */

  async function exportBackup() {
    if (!isAdmin || !currentUser) return;

    try {
      notify("Đang chuẩn bị dữ liệu sao lưu...");

      const snapshot = await db
        .collection(EXAM_COLLECTION)
        .get();

      const backupExams = [];

      for (const doc of snapshot.docs) {
        const keyDoc = await db
          .collection(KEY_COLLECTION)
          .doc(doc.id)
          .get();

        backupExams.push({
          id: doc.id,
          exam: doc.data(),
          answerKey: keyDoc.exists ? keyDoc.data() : null
        });
      }

      const backup = {
        app: "Study Studio",
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        exams: backupExams
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        `study-studio-backup-${Date.now()}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      notify("Đã xuất file sao lưu.");

    } catch (error) {
      console.error("Export backup error:", error);
      notify(formatError(error), "error");
    }
  }

  /* =======================================================
     23. IMPORT BACKUP
  ======================================================= */

  async function importBackup(event) {
    if (!isAdmin || !currentUser) return;

    const file = event.target.files?.[0];

    if (!file) return;

    try {
      const raw = await file.text();
      const backup = JSON.parse(raw);

      if (
        backup.app !== "Study Studio" ||
        !Array.isArray(backup.exams)
      ) {
        throw new Error("File sao lưu không đúng định dạng.");
      }

      if (!backup.exams.length) {
        throw new Error("File sao lưu không có đề thi.");
      }

      if (!confirm(
        `Tìm thấy ${backup.exams.length} đề thi.\n\n` +
        "Các đề có cùng ID sẽ được cập nhật. Tiếp tục nhập?"
      )) {
        event.target.value = "";
        return;
      }

      const records = backup.exams;

      // Firestore giới hạn tối đa 500 thao tác trong một batch.
      // Mỗi đề có hai thao tác: đề thi và đáp án.
      const chunkSize = 200;

      for (
        let start = 0;
        start < records.length;
        start += chunkSize
      ) {
        const chunk = records.slice(
          start,
          start + chunkSize
        );

        const batch = db.batch();

        chunk.forEach(record => {
          if (
            !record ||
            typeof record.id !== "string" ||
            !record.id.trim() ||
            !record.exam ||
            typeof record.exam !== "object"
          ) {
            return;
          }

          const exam = { ...record.exam };

          delete exam.createdAt;
          delete exam.updatedAt;

          exam.updatedAt = serverTimestamp();
          exam.updatedBy = currentUser.uid;

          if (!exam.createdBy) {
            exam.createdBy = currentUser.uid;
          }

          const examRef = db
            .collection(EXAM_COLLECTION)
            .doc(record.id);

          batch.set(examRef, exam, { merge: true });

          if (
            record.answerKey &&
            typeof record.answerKey === "object"
          ) {
            const keyRef = db
              .collection(KEY_COLLECTION)
              .doc(record.id);

            const keyData = {
              ...record.answerKey,
              updatedAt: serverTimestamp(),
              updatedBy: currentUser.uid
            };

            batch.set(keyRef, keyData, { merge: true });
          }
        });

        await batch.commit();
      }

      notify("Đã nhập dữ liệu sao lưu.");

      await loadExams();

    } catch (error) {
      console.error("Import backup error:", error);
      notify(
        "Không thể nhập file: " + formatError(error),
        "error"
      );

    } finally {
      event.target.value = "";
    }
  }

  /* =======================================================
     24. INITIALIZE
  ======================================================= */

  function initializeAdmin() {
    if (!auth || typeof auth.onAuthStateChanged !== "function") {
      console.error(
        "Study Studio Admin: Không tìm thấy Firebase Auth listener."
      );
      return;
    }

    auth.onAuthStateChanged(async user => {
      await checkAdmin(user);
    });
  }

  /* =======================================================
     25. PUBLIC API
  ======================================================= */

  window.StudyAdmin = {
    open: openPanel,
    close: closePanel,
    loadExams,
    createNewExam,
    editExam,
    saveExam,

    get isAdmin() {
      return isAdmin;
    },

    get currentUser() {
      return currentUser;
    }
  };

  /* =======================================================
     26. START
  ======================================================= */

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeAdmin,
      { once: true }
    );
  } else {
    initializeAdmin();
  }

  console.log("Study Studio Admin v7.0 initialized.");

})();
