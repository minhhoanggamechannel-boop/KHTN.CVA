
/* =========================================================
   STUDY STUDIO — ADMIN DASHBOARD
   ADMIN.JS — REBUILT VERSION 4.0

   Firebase Collections:
   - admins
   - examSets
   - examAnswerKeys

   Features:
   - Admin authentication
   - Create / Edit / Duplicate / Delete exams
   - MCQ / True-False / Short Answer / Essay
   - Separate answer keys and rubrics
   - Firestore batch writes
   - JSON backup import / export
   - Print exam and answer key
   - Safe question editing
========================================================= */

(() => {
  "use strict";

  /* =======================================================
     1. FIREBASE CONFIGURATION
  ======================================================= */

  const db = window.studyDB;
  const auth = window.studyAuth;

  const EXAM_COLLECTION = "examSets";
  const KEY_COLLECTION = "examAnswerKeys";
  const ADMIN_COLLECTION = "admins";

  if (!db || !auth) {
    console.error(
      "Study Admin: Firebase chưa sẵn sàng. Kiểm tra firebase-config.js."
    );
    return;
  }

  if (typeof firebase === "undefined" ||
      !firebase.firestore ||
      !firebase.firestore.FieldValue) {
    console.error("Study Admin: Firebase Firestore SDK chưa được tải.");
    return;
  }

  /* =======================================================
     2. STATE
  ======================================================= */

  let currentUser = null;
  let isAdmin = false;
  let authCheckVersion = 0;

  let exams = [];

  let editingExamId = null;
  let editingCreatedAt = null;
  let editingCreatedBy = null;

  let questions = [];
  let answerKeys = {};
  let rubrics = {};

  let editingQuestionId = null;
  let isSaving = false;

  const SUBJECTS = {
    "4": [
      { id: "math4", name: "Toán 4" },
      { id: "vietnamese4", name: "Tiếng Việt 4" },
      { id: "english4", name: "Tiếng Anh 4" },
      { id: "science4", name: "Khoa học 4" },
      { id: "historyGeography4", name: "Lịch sử và Địa lí 4" }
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
     3. HELPERS
  ======================================================= */

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function createId() {
    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 10)
    );
  }

  function clone(value) {
    if (value === undefined || value === null) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeString(value) {
    return String(value ?? "").trim();
  }

  function timestamp() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function notify(message, type = "info") {
    if (typeof window.showToast === "function") {
      window.showToast(message, type);
    } else {
      alert(message);
    }
  }

  function getSubjectName(grade, subject) {
    return (SUBJECTS[String(grade)] || [])
      .find(item => item.id === subject)?.name || subject || "";
  }

  function getQuestionTypeName(type) {
    return QUESTION_TYPES[type] || type;
  }

  function validateSubject(grade, subject) {
    return (SUBJECTS[String(grade)] || [])
      .some(item => item.id === subject);
  }

  function formatError(error) {
    return error?.message || String(error || "Lỗi không xác định.");
  }

  function setButtonLoading(button, loading, text) {
    if (!button) return;

    button.disabled = loading;

    if (loading) {
      button.dataset.originalText = button.textContent;
      button.textContent = text || "Đang xử lý...";
    } else if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }

  /* =======================================================
     4. ADMIN AUTHENTICATION
  ======================================================= */

  async function checkAdmin(user) {
    const version = ++authCheckVersion;

    currentUser = user || null;
    isAdmin = false;

    if (!user) {
      hideAdminButton();
      closePanel();
      return false;
    }

    try {
      const adminDoc = await db
        .collection(ADMIN_COLLECTION)
        .doc(user.uid)
        .get();

      // Prevent an older authentication request from
      // overwriting the latest user's state.
      if (version !== authCheckVersion ||
          !auth.currentUser ||
          auth.currentUser.uid !== user.uid) {
        return false;
      }

      isAdmin = adminDoc.exists;

      if (isAdmin) {
        showAdminButton();
      } else {
        hideAdminButton();
        closePanel();
      }

      return isAdmin;

    } catch (error) {
      console.error("Study Admin authentication error:", error);

      if (version === authCheckVersion) {
        isAdmin = false;
        hideAdminButton();
        closePanel();
      }

      return false;
    }
  }

  auth.onAuthStateChanged(user => {
    checkAdmin(user);
  });

  /* =======================================================
     5. ADMIN BUTTON
  ======================================================= */

  function createAdminButton() {
    if ($("ssAdminButton")) return;

    const button = document.createElement("button");

    button.id = "ssAdminButton";
    button.type = "button";
    button.textContent = "⚙️ Quản trị";

    button.style.cssText = `
      display:none;
      position:fixed;
      right:20px;
      bottom:20px;
      z-index:9998;
      border:0;
      border-radius:16px;
      padding:13px 19px;
      background:linear-gradient(135deg,#8b5cf6,#6366f1);
      color:white;
      font-weight:700;
      cursor:pointer;
      box-shadow:0 8px 25px rgba(99,102,241,.3);
    `;

    button.addEventListener("click", openPanel);

    document.body.appendChild(button);
  }

  function showAdminButton() {
    createAdminButton();

    const button = $("ssAdminButton");

    if (button) {
      button.style.display = "block";
    }
  }

  function hideAdminButton() {
    const button = $("ssAdminButton");

    if (button) {
      button.style.display = "none";
    }
  }

  /* =======================================================
     6. ADMIN PANEL
  ======================================================= */

  function createPanel() {
    if ($("ssAdminPanel")) return;

    const panel = document.createElement("div");

    panel.id = "ssAdminPanel";

    panel.style.cssText = `
      display:none;
      position:fixed;
      inset:0;
      z-index:9999;
      background:rgba(15,23,42,.75);
      overflow-y:auto;
      padding:20px;
      box-sizing:border-box;
    `;

    panel.innerHTML = `
      <div style="
        max-width:1150px;
        margin:20px auto;
        background:#fff;
        border-radius:24px;
        padding:25px;
        color:#1e293b;
        box-shadow:0 20px 70px rgba(0,0,0,.25);
        box-sizing:border-box;
      ">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:12px;
          margin-bottom:24px;
        ">
          <div>
            <h2 style="font-size:25px;font-weight:800;margin:0">
              🎓 Study Studio Admin
            </h2>
            <p style="color:#64748b;margin:5px 0 0">
              Quản lý ngân hàng đề thi
            </p>
          </div>

          <button id="ssAdminClose"
            style="
              border:0;
              background:#fee2e2;
              color:#991b1b;
              padding:10px 15px;
              border-radius:12px;
              cursor:pointer;
            ">
            Đóng ✕
          </button>
        </div>

        <div id="ssAdminMessage"
          style="margin-bottom:15px"></div>

        <div id="ssAdminDashboard"></div>

      </div>
    `;

    document.body.appendChild(panel);

    $("ssAdminClose").addEventListener("click", closePanel);

    panel.addEventListener("click", event => {
      if (event.target === panel) {
        closePanel();
      }
    });
  }

  async function openPanel() {
    if (!currentUser || !isAdmin) {
      notify("Tài khoản không có quyền quản trị.", "error");
      return;
    }

    createPanel();

    const panel = $("ssAdminPanel");

    if (!panel) {
      notify("Không thể tạo giao diện Admin.", "error");
      return;
    }

    panel.style.display = "block";

    renderDashboard();
    await loadExams();
  }

  function closePanel() {
    const panel = $("ssAdminPanel");

    if (panel) {
      panel.style.display = "none";
    }
  }

  function showMessage(message, type = "info") {
    const element = $("ssAdminMessage");

    if (!element) return;

    const colors = {
      info: "#dbeafe",
      success: "#dcfce7",
      error: "#fee2e2",
      warning: "#fef3c7"
    };

    element.innerHTML = `
      <div style="
        padding:12px 15px;
        border-radius:12px;
        background:${colors[type] || colors.info};
        color:#1e293b;
      ">
        ${escapeHTML(message)}
      </div>
    `;
  }

  /* =======================================================
     7. DASHBOARD
  ======================================================= */

  function renderDashboard() {
    const root = $("ssAdminDashboard");

    if (!root) return;

    root.innerHTML = `
      <div style="
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(200px,1fr));
        gap:15px;
        margin-bottom:22px;
      ">

        <button id="ssCreateExam"
          style="${buttonStyle("#7c3aed")}">
          ＋ Tạo đề thi mới
        </button>

        <button id="ssExportBackup"
          style="${buttonStyle("#0f766e")}">
          ↓ Xuất dữ liệu JSON
        </button>

        <button id="ssImportBackup"
          style="${buttonStyle("#2563eb")}">
          ↑ Nhập dữ liệu JSON
        </button>

        <button id="ssRefreshExams"
          style="${buttonStyle("#475569")}">
          ↻ Tải lại danh sách
        </button>

      </div>

      <div id="ssExamEditor"></div>

      <h3 style="
        font-size:20px;
        font-weight:800;
        margin:25px 0 15px;
      ">
        📚 Danh sách đề thi
      </h3>

      <div id="ssExamList">
        Đang tải dữ liệu...
      </div>

      <input id="ssBackupFile"
        type="file"
        accept=".json,application/json"
        hidden>
    `;

    $("ssCreateExam").addEventListener("click", createNewExam);
    $("ssExportBackup").addEventListener("click", exportBackup);

    $("ssImportBackup").addEventListener("click", () => {
      $("ssBackupFile").click();
    });

    $("ssBackupFile").addEventListener("change", importBackup);
    $("ssRefreshExams").addEventListener("click", loadExams);
  }

  function buttonStyle(color) {
    return `
      border:0;
      border-radius:13px;
      padding:14px;
      background:${color};
      color:white;
      font-weight:700;
      cursor:pointer;
    `;
  }

  function smallButton(color) {
    return `
      border:0;
      border-radius:9px;
      padding:9px 11px;
      background:${color};
      color:white;
      font-size:12px;
      font-weight:700;
      cursor:pointer;
    `;
  }

  function inputStyle() {
    return `
      display:block;
      width:100%;
      margin-top:6px;
      padding:11px;
      border:1px solid #cbd5e1;
      border-radius:10px;
      background:white;
      color:#1e293b;
      box-sizing:border-box;
    `;
  }

  /* =======================================================
     8. LOAD EXAMS
  ======================================================= */

  async function loadExams() {
    if (!isAdmin || !currentUser) return;

    const list = $("ssExamList");

    if (list) {
      list.innerHTML = "Đang tải đề thi...";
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
        const aTime = a.updatedAt?.toMillis?.() || 0;
        const bTime = b.updatedAt?.toMillis?.() || 0;
        return bTime - aTime;
      });

      renderExamList();

    } catch (error) {
      console.error("Load exams error:", error);

      if (list) {
        list.innerHTML = `
          <p style="color:#dc2626">
            Không thể tải đề thi: ${escapeHTML(formatError(error))}
          </p>
        `;
      }
    }
  }

  function renderExamList() {
    const list = $("ssExamList");

    if (!list) return;

    if (!exams.length) {
      list.innerHTML = `
        <div style="
          padding:25px;
          text-align:center;
          background:#f8fafc;
          border-radius:15px;
          color:#64748b;
        ">
          Chưa có đề thi nào. Hãy tạo đề thi đầu tiên!
        </div>
      `;
      return;
    }

    list.innerHTML = exams.map(exam => {
      const published = exam.status === "published";

      return `
        <div style="
          border:1px solid #e2e8f0;
          border-radius:16px;
          padding:17px;
          margin-bottom:12px;
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            flex-wrap:wrap;
            gap:12px;
          ">

            <div style="flex:1;min-width:200px">
              <h4 style="
                font-weight:800;
                font-size:17px;
                margin:0 0 7px;
              ">
                ${escapeHTML(exam.title || "Đề chưa có tên")}
              </h4>

              <p style="
                margin:0;
                color:#64748b;
                font-size:13px;
              ">
                Lớp ${escapeHTML(exam.grade || "")}
                · ${escapeHTML(getSubjectName(exam.grade, exam.subject))}
                · ${(exam.questions || []).length} câu
              </p>

              <p style="margin:7px 0 0">
                <span style="
                  background:${published ? "#dcfce7" : "#fef3c7"};
                  color:${published ? "#166534" : "#92400e"};
                  padding:4px 9px;
                  border-radius:20px;
                  font-size:12px;
                  font-weight:700;
                ">
                  ${published ? "Đã xuất bản" : "Bản nháp"}
                </span>
              </p>
            </div>

            <div style="
              display:flex;
              flex-wrap:wrap;
              gap:7px;
              align-items:center;
            ">
              <button data-action="edit"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#2563eb")}">
                Sửa
              </button>

              <button data-action="duplicate"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#0f766e")}">
                Nhân bản
              </button>

              <button data-action="print"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#64748b")}">
                In đề
              </button>

              <button data-action="print-key"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#7c3aed")}">
                In đáp án
              </button>

              <button data-action="delete"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#dc2626")}">
                Xóa
              </button>
            </div>

          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll("button[data-action]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") editExam(id);
        if (action === "duplicate") duplicateExam(id);
        if (action === "print") printExam(id, false);
        if (action === "print-key") printExam(id, true);
        if (action === "delete") deleteExam(id);
      });
    });
  }

  /* =======================================================
     9. CREATE / RESET EXAM
  ======================================================= */

  function createNewExam() {
    if (!isAdmin) return;

    editingExamId = null;
    editingCreatedAt = null;
    editingCreatedBy = null;

    questions = [];
    answerKeys = {};
    rubrics = {};

    editingQuestionId = null;

    renderEditor({
      title: "",
      grade: "9",
      subject: "khtn9",
      description: "",
      duration: 45,
      status: "draft"
    });
  }

  function resetQuestionEditor() {
    editingQuestionId = null;
  }

  /* =======================================================
     10. EXAM EDITOR
  ======================================================= */

  function renderEditor(exam) {
    const root = $("ssExamEditor");

    if (!root) return;

    const grade = String(exam.grade || "9");

    root.innerHTML = `
      <div style="
        border:2px solid #ddd6fe;
        background:#fafaff;
        padding:20px;
        border-radius:20px;
        margin-bottom:25px;
      ">

        <h3 style="
          font-size:21px;
          font-weight:800;
          margin:0 0 18px;
        ">
          ${editingExamId ? "✏️ Chỉnh sửa đề thi" : "＋ Tạo đề thi"}
        </h3>

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
          gap:13px;
        ">

          <label>
            <span>Tên đề thi</span>
            <input id="ssExamTitle"
              value="${escapeHTML(exam.title || "")}"
              placeholder="Ví dụ: Đề ôn tập học kì I"
              style="${inputStyle()}">
          </label>

          <label>
            <span>Khối lớp</span>
            <select id="ssExamGrade" style="${inputStyle()}">
              <option value="4" ${grade === "4" ? "selected" : ""}>Lớp 4</option>
              <option value="9" ${grade === "9" ? "selected" : ""}>Lớp 9</option>
            </select>
          </label>

          <label>
            <span>Môn học</span>
            <select id="ssExamSubject" style="${inputStyle()}"></select>
          </label>

          <label>
            <span>Thời gian (phút)</span>
            <input id="ssExamDuration"
              type="number"
              min="1"
              max="300"
              value="${Number(exam.duration) || 45}"
              style="${inputStyle()}">
          </label>

          <label>
            <span>Trạng thái</span>
            <select id="ssExamStatus" style="${inputStyle()}">
              <option value="draft"
                ${exam.status === "draft" ? "selected" : ""}>
                Bản nháp
              </option>
              <option value="published"
                ${exam.status === "published" ? "selected" : ""}>
                Xuất bản
              </option>
            </select>
          </label>

        </div>

        <label style="display:block;margin-top:13px">
          <span>Mô tả đề thi</span>
          <textarea id="ssExamDescription"
            rows="2"
            style="${inputStyle()}">${escapeHTML(exam.description || "")}</textarea>
        </label>

        <hr style="margin:22px 0;border-color:#e2e8f0">

        <h4 style="
          font-weight:800;
          font-size:18px;
          margin-bottom:13px;
        ">
          📝 Ngân hàng câu hỏi
        </h4>

        <div id="ssQuestionEditor"></div>
        <div id="ssQuestionList" style="margin-top:20px"></div>

        <div style="
          display:flex;
          flex-wrap:wrap;
          gap:10px;
          margin-top:22px;
        ">
          <button id="ssSaveDraft"
            style="${buttonStyle("#64748b")}">
            Lưu bản nháp
          </button>

          <button id="ssPublishExam"
            style="${buttonStyle("#059669")}">
            Lưu và xuất bản
          </button>

          <button id="ssCancelEditor"
            style="${buttonStyle("#dc2626")}">
            Hủy
          </button>
        </div>

      </div>
    `;

    updateSubjectOptions(grade, exam.subject);

    $("ssExamGrade").addEventListener("change", () => {
      const newGrade = $("ssExamGrade").value;
      const firstSubject = SUBJECTS[newGrade]?.[0]?.id || "";

      updateSubjectOptions(newGrade, firstSubject);
    });

    $("ssSaveDraft").addEventListener("click", () => {
      saveExam("draft");
    });

    $("ssPublishExam").addEventListener("click", () => {
      saveExam("published");
    });

    $("ssCancelEditor").addEventListener("click", () => {
      root.innerHTML = "";
      resetQuestionEditor();
    });

    renderQuestionForm();
    renderQuestionList();
  }

  function updateSubjectOptions(grade, selected) {
    const select = $("ssExamSubject");

    if (!select) return;

    const subjects = SUBJECTS[String(grade)] || [];

    select.innerHTML = subjects.map(subject => `
      <option value="${escapeHTML(subject.id)}"
        ${subject.id === selected ? "selected" : ""}>
        ${escapeHTML(subject.name)}
      </option>
    `).join("");
  }

  /* =======================================================
     11. QUESTION FORM
  ======================================================= */

  function renderQuestionForm(existingQuestion = null) {
    const root = $("ssQuestionEditor");

    if (!root) return;

    root.innerHTML = `
      <div style="
        background:white;
        border:1px solid #e2e8f0;
        border-radius:15px;
        padding:15px;
      ">

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
          gap:10px;
        ">

          <label>
            <span>Loại câu hỏi</span>
            <select id="ssQuestionType" style="${inputStyle()}">
              ${Object.entries(QUESTION_TYPES).map(([id, name]) => `
                <option value="${id}"
                  ${existingQuestion?.type === id ? "selected" : ""}>
                  ${escapeHTML(name)}
                </option>
              `).join("")}
            </select>
          </label>

          <label>
            <span>Điểm</span>
            <input id="ssQuestionPoints"
              type="number"
              min="0.1"
              max="100"
              step="0.1"
              value="${Number(existingQuestion?.points) || 1}"
              style="${inputStyle()}">
          </label>

        </div>

        <label style="display:block;margin-top:12px">
          <span>Nội dung câu hỏi</span>
          <textarea id="ssQuestionPrompt"
            rows="3"
            placeholder="Nhập nội dung câu hỏi..."
            style="${inputStyle()}">${escapeHTML(existingQuestion?.prompt || "")}</textarea>
        </label>

        <div id="ssQuestionExtra" style="margin-top:13px"></div>

        <button id="ssAddQuestion"
          style="${buttonStyle("#7c3aed")};margin-top:15px;width:100%">
          ${existingQuestion ? "Lưu chỉnh sửa câu hỏi" : "＋ Thêm câu hỏi"}
        </button>

        <button id="ssCancelQuestionEdit"
          style="
            ${buttonStyle("#64748b")};
            margin-top:8px;
            width:100%;
            display:${existingQuestion ? "block" : "none"};
          ">
          Hủy chỉnh sửa câu hỏi
        </button>

      </div>
    `;

    $("ssQuestionType").addEventListener("change", () => {
      renderQuestionExtra(null);
    });

    $("ssAddQuestion").addEventListener("click", addQuestion);

    $("ssCancelQuestionEdit").addEventListener("click", () => {
      resetQuestionEditor();
      renderQuestionForm();
    });

    renderQuestionExtra(existingQuestion);
  }

  function renderQuestionExtra(existing = null) {
    const root = $("ssQuestionExtra");

    if (!root) return;

    const type = $("ssQuestionType")?.value || "mcq";

    if (type === "mcq") {
      const options = existing?.options || ["", "", "", ""];

      root.innerHTML = `
        <p style="font-weight:700;margin-bottom:8px">
          Các phương án
        </p>

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
          gap:9px;
        ">
          ${["A", "B", "C", "D"].map((letter, index) => `
            <label>
              <span>Đáp án ${letter}</span>
              <input id="ssOption${letter}"
                value="${escapeHTML(options[index] || "")}"
                style="${inputStyle()}">
            </label>
          `).join("")}
        </div>

        <label style="display:block;margin-top:12px">
          <span>Đáp án đúng</span>
          <select id="ssCorrectAnswer" style="${inputStyle()}">
            ${["A", "B", "C", "D"].map(letter => `
              <option value="${letter}"
                ${existing?.answerData === letter ? "selected" : ""}>
                ${letter}
              </option>
            `).join("")}
          </select>
        </label>
      `;

      return;
    }

    if (type === "tf") {
      const statements = existing?.statements || [
        { id: createId(), text: "" },
        { id: createId(), text: "" }
      ];

      const answerData = existing?.answerData || {};

      root.innerHTML = `
        <p style="font-weight:700;margin-bottom:8px">
          Các nhận định
        </p>

        <div id="ssTFStatements">
          ${statements.map((statement, index) => {
            const answer = answerData[statement.id];

            return `
              <div style="
                display:grid;
                grid-template-columns:minmax(0,1fr) 125px;
                gap:9px;
                margin-bottom:9px;
              ">
                <input
                  data-tf-text
                  data-index="${index}"
                  value="${escapeHTML(statement.text || "")}"
                  placeholder="Nhận định ${index + 1}"
                  style="${inputStyle()}">

                <select
                  data-tf-answer
                  data-index="${index}"
                  style="${inputStyle()}">
                  <option value="true"
                    ${answer === true ? "selected" : ""}>
                    Đúng
                  </option>
                  <option value="false"
                    ${answer === false ? "selected" : ""}>
                    Sai
                  </option>
                </select>
              </div>
            `;
          }).join("")}
        </div>

        <button id="ssAddTFStatement"
          style="${smallButton("#2563eb")}">
          ＋ Thêm nhận định
        </button>
      `;

      $("ssAddTFStatement").addEventListener("click", () => {
        const current = readTFForm();

        if (current.length >= 20) {
          notify("Tối đa 20 nhận định.", "warning");
          return;
        }

        current.push({
          id: createId(),
          text: "",
          answer: true
        });

        renderTFStatements(current);
      });

      return;
    }

    if (type === "short") {
      root.innerHTML = `
        <label>
          <span>Đáp án mẫu</span>
          <input id="ssShortAnswer"
            value="${escapeHTML(existing?.answerData?.answer || "")}"
            placeholder="Nhập đáp án..."
            style="${inputStyle()}">
        </label>

        <label style="display:block;margin-top:10px">
          <span>Đáp án được chấp nhận (cách nhau bằng dấu |)</span>
          <textarea id="ssShortAccepted"
            rows="2"
            placeholder="Ví dụ: đáp án 1 | đáp án 2"
            style="${inputStyle()}">${escapeHTML(
              (existing?.answerData?.accepted || []).join(" | ")
            )}</textarea>
        </label>
      `;

      return;
    }

    if (type === "essay") {
      root.innerHTML = `
        <label>
          <span>Hướng dẫn chấm / đáp án tham khảo</span>
          <textarea id="ssEssayRubric"
            rows="5"
            placeholder="Nhập các ý cần đạt, thang điểm và lưu ý khi chấm..."
            style="${inputStyle()}">${escapeHTML(existing?.rubricData || "")}</textarea>
        </label>

        <p style="font-size:12px;color:#64748b;margin-top:7px">
          Câu tự luận được lưu kèm hướng dẫn chấm.
        </p>

        <label style="display:block;margin-top:10px">
          <span>Đáp án tham khảo (không bắt buộc)</span>
          <textarea id="ssEssayAnswer"
            rows="3"
            placeholder="Nhập bài làm tham khảo..."
            style="${inputStyle()}">${escapeHTML(existing?.answerData || "")}</textarea>
        </label>
      `;
    }
  }

  function readTFForm() {
    const root = $("ssTFStatements");

    if (!root) return [];

    const textInputs = [...root.querySelectorAll("[data-tf-text]")];
    const answerInputs = [...root.querySelectorAll("[data-tf-answer]")];

    return textInputs.map((input, index) => ({
      id: input.dataset.statementId || createId(),
      text: input.value,
      answer: answerInputs[index]?.value !== "false"
    }));
  }

  function renderTFStatements(statements) {
    const root = $("ssTFStatements");

    if (!root) return;

    root.innerHTML = statements.map((statement, index) => `
      <div style="
        display:grid;
        grid-template-columns:minmax(0,1fr) 125px;
        gap:9px;
        margin-bottom:9px;
      ">
        <input
          data-tf-text
          data-index="${index}"
          data-statement-id="${escapeHTML(statement.id || createId())}"
          value="${escapeHTML(statement.text || "")}"
          placeholder="Nhận định ${index + 1}"
          style="${inputStyle()}">

        <select
          data-tf-answer
          data-index="${index}"
          style="${inputStyle()}">
          <option value="true"
            ${statement.answer !== false ? "selected" : ""}>
            Đúng
          </option>
          <option value="false"
            ${statement.answer === false ? "selected" : ""}>
            Sai
          </option>
        </select>
      </div>
    `).join("");
  }

  /* =======================================================
     12. ADD / EDIT QUESTION
  ======================================================= */

  function addQuestion() {
    if (!isAdmin) return;

    const type = $("ssQuestionType")?.value;
    const prompt = normalizeString($("ssQuestionPrompt")?.value);
    const points = Number($("ssQuestionPoints")?.value);

    if (!prompt) {
      notify("Em chưa nhập nội dung câu hỏi.", "warning");
      return;
    }

    if (!Number.isFinite(points) || points <= 0 || points > 100) {
      notify("Điểm câu hỏi phải lớn hơn 0 và không quá 100.", "warning");
      return;
    }

    const id = editingQuestionId || createId();

    const question = {
      id,
      type,
      prompt,
      points
    };

    // Build new answer data separately.
    // Do not delete old answers until validation succeeds.
    let newAnswer = undefined;
    let newRubric = undefined;

    if (type === "mcq") {
      const options = ["A", "B", "C", "D"].map(letter =>
        normalizeString($(`ssOption${letter}`)?.value)
      );

      if (options.some(option => !option)) {
        notify("Vui lòng nhập đủ 4 phương án A, B, C, D.", "warning");
        return;
      }

      const correct = $("ssCorrectAnswer")?.value;

      if (!["A", "B", "C", "D"].includes(correct)) {
        notify("Vui lòng chọn đáp án đúng.", "warning");
        return;
      }

      question.options = options;
      newAnswer = correct;
    }

    else if (type === "tf") {
      const rows = readTFForm();

      if (rows.length < 2) {
        notify("Câu đúng/sai cần ít nhất 2 nhận định.", "warning");
        return;
      }

      const statements = [];
      const answers = {};

      for (let i = 0; i < rows.length; i++) {
        const text = normalizeString(rows[i].text);

        if (!text) {
          notify(`Nhận định ${i + 1} chưa có nội dung.`, "warning");
          return;
        }

        const statementId = rows[i].id || createId();

        statements.push({
          id: statementId,
          text
        });

        answers[statementId] = rows[i].answer === true;
      }

      question.statements = statements;
      newAnswer = answers;
    }

    else if (type === "short") {
      const answer = normalizeString($("ssShortAnswer")?.value);

      const accepted = normalizeString(
        $("ssShortAccepted")?.value
      )
        .split("|")
        .map(item => item.trim())
        .filter(Boolean);

      if (!answer) {
        notify("Vui lòng nhập đáp án mẫu.", "warning");
        return;
      }

      newAnswer = {
        answer,
        accepted
      };
    }

    else if (type === "essay") {
      const rubric = normalizeString($("ssEssayRubric")?.value);
      const answer = normalizeString($("ssEssayAnswer")?.value);

      if (!rubric) {
        notify("Vui lòng nhập hướng dẫn chấm tự luận.", "warning");
        return;
      }

      newRubric = rubric;
      newAnswer = answer;
    }

    else {
      notify("Loại câu hỏi không hợp lệ.", "error");
      return;
    }

    // All validation passed. Update question and answer together.
    const index = questions.findIndex(item => item.id === id);

    if (index >= 0) {
      questions[index] = question;
    } else {
      questions.push(question);
    }

    // Remove old answer/rubric only after validation.
    delete answerKeys[id];
    delete rubrics[id];

    answerKeys[id] = newAnswer;

    if (type === "essay") {
      rubrics[id] = newRubric;
    }

    resetQuestionEditor();

    renderQuestionForm();
    renderQuestionList();

    notify(
      index >= 0 ? "Đã cập nhật câu hỏi." : "Đã thêm câu hỏi.",
      "success"
    );
  }

  /* =======================================================
     13. QUESTION LIST
  ======================================================= */

  function renderQuestionList() {
    const root = $("ssQuestionList");

    if (!root) return;

    if (!questions.length) {
      root.innerHTML = `
        <p style="
          padding:18px;
          background:#f8fafc;
          border-radius:12px;
          text-align:center;
          color:#64748b;
        ">
          Chưa có câu hỏi nào.
        </p>
      `;
      return;
    }

    root.innerHTML = `
      <h4 style="font-weight:800;margin-bottom:12px">
        Danh sách câu hỏi (${questions.length})
      </h4>

      ${questions.map((question, index) => `
        <div style="
          border:1px solid #e2e8f0;
          background:white;
          border-radius:12px;
          padding:13px;
          margin-bottom:10px;
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            gap:10px;
            flex-wrap:wrap;
          ">

            <div style="flex:1;min-width:180px">
              <strong>
                Câu ${index + 1}.
                ${escapeHTML(question.prompt)}
              </strong>

              <p style="
                margin:6px 0 0;
                color:#64748b;
                font-size:12px;
              ">
                ${escapeHTML(getQuestionTypeName(question.type))}
                · ${Number(question.points) || 0} điểm
              </p>
            </div>

            <div style="display:flex;gap:7px">
              <button data-question-edit="${escapeHTML(question.id)}"
                style="${smallButton("#2563eb")}">
                Sửa
              </button>

              <button data-question-delete="${escapeHTML(question.id)}"
                style="${smallButton("#dc2626")}">
                Xóa
              </button>
            </div>

          </div>
        </div>
      `).join("")}
    `;

    root.querySelectorAll("[data-question-edit]").forEach(button => {
      button.addEventListener("click", () => {
        editQuestion(button.dataset.questionEdit);
      });
    });

    root.querySelectorAll("[data-question-delete]").forEach(button => {
      button.addEventListener("click", () => {
        deleteQuestion(button.dataset.questionDelete);
      });
    });
  }

  function editQuestion(id) {
    const question = questions.find(item => item.id === id);

    if (!question) return;

    editingQuestionId = id;

    const existing = {
      ...clone(question),
      answerData: clone(answerKeys[id]),
      rubricData: rubrics[id] || ""
    };

    renderQuestionForm(existing);

    $("ssQuestionEditor").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function deleteQuestion(id) {
    if (!confirm("Em có chắc muốn xóa câu hỏi này?")) return;

    questions = questions.filter(item => item.id !== id);

    delete answerKeys[id];
    delete rubrics[id];

    if (editingQuestionId === id) {
      resetQuestionEditor();
      renderQuestionForm();
    }

    renderQuestionList();

    notify("Đã xóa câu hỏi.", "success");
  }

  /* =======================================================
     14. VALIDATE EXAM
  ======================================================= */

  function validateExam(exam) {
    if (!exam.title) {
      return "Vui lòng nhập tên đề thi.";
    }

    if (!validateSubject(exam.grade, exam.subject)) {
      return "Môn học không phù hợp với khối lớp.";
    }

    if (!Number.isInteger(exam.duration) ||
        exam.duration < 1 ||
        exam.duration > 300) {
      return "Thời gian làm bài phải từ 1 đến 300 phút.";
    }

    if (!["draft", "published"].includes(exam.status)) {
      return "Trạng thái đề thi không hợp lệ.";
    }

    if (!questions.length) {
      return "Đề thi cần có ít nhất một câu hỏi.";
    }

    const ids = new Set();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      if (!q.id || ids.has(q.id)) {
        return `Câu ${i + 1} có mã câu hỏi bị trùng hoặc không hợp lệ.`;
      }

      ids.add(q.id);

      if (!q.prompt || !q.prompt.trim()) {
        return `Câu ${i + 1} chưa có nội dung.`;
      }

      if (!Number.isFinite(q.points) || q.points <= 0) {
        return `Câu ${i + 1} có điểm không hợp lệ.`;
      }

      if (q.type === "mcq") {
        if (!Array.isArray(q.options) ||
            q.options.length !== 4 ||
            q.options.some(option => !String(option).trim())) {
          return `Câu ${i + 1} chưa có đủ 4 phương án.`;
        }

        if (!["A", "B", "C", "D"].includes(answerKeys[q.id])) {
          return `Câu ${i + 1} chưa có đáp án đúng.`;
        }
      }

      else if (q.type === "tf") {
        if (!Array.isArray(q.statements) || q.statements.length < 2) {
          return `Câu ${i + 1} cần ít nhất 2 nhận định.`;
        }

        const statementIds = new Set();

        for (const statement of q.statements) {
          if (!statement.id ||
              statementIds.has(statement.id) ||
              !statement.text?.trim() ||
              typeof answerKeys[q.id]?.[statement.id] !== "boolean") {
            return `Câu ${i + 1} có nhận định chưa hoàn chỉnh.`;
          }

          statementIds.add(statement.id);
        }
      }

      else if (q.type === "short") {
        if (!answerKeys[q.id]?.answer?.trim()) {
          return `Câu ${i + 1} chưa có đáp án mẫu.`;
        }
      }

      else if (q.type === "essay") {
        if (!rubrics[q.id]?.trim()) {
          return `Câu ${i + 1} chưa có hướng dẫn chấm.`;
        }
      }

      else {
        return `Câu ${i + 1} có loại câu hỏi không hợp lệ.`;
      }
    }

    return null;
  }

  /* =======================================================
     15. SAVE EXAM
  ======================================================= */

  async function saveExam(status) {
    if (isSaving || !isAdmin || !currentUser) return;

    const title = normalizeString($("ssExamTitle")?.value);
    const grade = $("ssExamGrade")?.value;
    const subject = $("ssExamSubject")?.value;
    const duration = Number($("ssExamDuration")?.value);
    const description = normalizeString($("ssExamDescription")?.value);

    const exam = {
      title,
      grade,
      subject,
      duration,
      description,
      status
    };

    const validationError = validateExam(exam);

    if (validationError) {
      notify(validationError, "warning");
      return;
    }

    const examId = editingExamId || createId();

    const examData = {
      title,
      grade,
      subject,
      duration,
      description,
      status,
      questions: clone(questions),
      totalQuestions: questions.length,
      totalPoints: questions.reduce(
        (sum, question) => sum + Number(question.points || 0),
        0
      ),
      updatedAt: timestamp(),
      updatedBy: currentUser.uid,
      createdBy: editingCreatedBy || currentUser.uid
    };

    if (!editingExamId) {
      examData.createdAt = timestamp();
    } else if (editingCreatedAt) {
      examData.createdAt = editingCreatedAt;
    }

    const keyData = {
      examId,
      answers: clone(answerKeys),
      rubrics: clone(rubrics),
      updatedAt: timestamp(),
      updatedBy: currentUser.uid
    };

    isSaving = true;

    const draftButton = $("ssSaveDraft");
    const publishButton = $("ssPublishExam");

    setButtonLoading(draftButton, true, "Đang lưu...");
    setButtonLoading(publishButton, true, "Đang lưu...");

    try {
      const batch = db.batch();

      const examRef = db.collection(EXAM_COLLECTION).doc(examId);
      const keyRef = db.collection(KEY_COLLECTION).doc(examId);

      // Merge preserves existing metadata if an older record
      // does not contain createdAt in the local editing state.
      batch.set(examRef, examData, { merge: true });
      batch.set(keyRef, keyData, { merge: true });

      await batch.commit();

      editingExamId = examId;
      editingCreatedBy = examData.createdBy;

      if (!editingCreatedAt) {
        const savedDoc = await examRef.get();
        editingCreatedAt = savedDoc.data()?.createdAt || null;
      }

      showMessage(
        status === "published"
          ? "Đã lưu và xuất bản đề thi thành công."
          : "Đã lưu bản nháp thành công.",
        "success"
      );

      notify("Lưu đề thi thành công!", "success");

      await loadExams();

    } catch (error) {
      console.error("Save exam error:", error);

      notify(
        "Không thể lưu đề thi: " + formatError(error),
        "error"
      );

    } finally {
      isSaving = false;

      setButtonLoading(draftButton, false);
      setButtonLoading(publishButton, false);
    }
  }

  /* =======================================================
     16. EDIT EXAM
  ======================================================= */

  async function editExam(id) {
    if (!isAdmin || !currentUser) return;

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
      const key = keyDoc.exists ? keyDoc.data() : {};

      editingExamId = id;
      editingCreatedAt = exam.createdAt || null;
      editingCreatedBy = exam.createdBy || currentUser.uid;

      questions = clone(exam.questions || []);
      answerKeys = clone(key.answers || {});
      rubrics = clone(key.rubrics || {});

      // Keep only answers belonging to existing questions.
      const validIds = new Set(questions.map(item => item.id));

      Object.keys(answerKeys).forEach(keyId => {
        if (!validIds.has(keyId)) delete answerKeys[keyId];
      });

      Object.keys(rubrics).forEach(keyId => {
        if (!validIds.has(keyId)) delete rubrics[keyId];
      });

      renderEditor(exam);

      $("ssExamEditor").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    } catch (error) {
      console.error("Edit exam error:", error);
      notify("Không thể mở đề thi: " + formatError(error), "error");
    }
  }

  /* =======================================================
     17. DUPLICATE EXAM
  ======================================================= */

  async function duplicateExam(id) {
    if (!isAdmin || !currentUser) return;

    const source = exams.find(item => item.id === id);

    if (!source) {
      notify("Không tìm thấy đề thi cần nhân bản.", "error");
      return;
    }

    if (!confirm(`Nhân bản đề "${source.title}"?`)) return;

    try {
      const keyDoc = await db
        .collection(KEY_COLLECTION)
        .doc(id)
        .get();

      const newId = createId();

      const examData = {
        ...clone(source),
        title: `${source.title || "Đề thi"} (Bản sao)`,
        status: "draft",
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid,
        createdAt: timestamp(),
        updatedAt: timestamp()
      };

      delete examData.id;

      const oldKey = keyDoc.exists ? keyDoc.data() : {};

      const keyData = {
        examId: newId,
        answers: clone(oldKey.answers || {}),
        rubrics: clone(oldKey.rubrics || {}),
        updatedAt: timestamp(),
        updatedBy: currentUser.uid
      };

      const batch = db.batch();

      batch.set(
        db.collection(EXAM_COLLECTION).doc(newId),
        examData
      );

      batch.set(
        db.collection(KEY_COLLECTION).doc(newId),
        keyData
      );

      await batch.commit();

      notify("Đã nhân bản đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Duplicate exam error:", error);
      notify("Không thể nhân bản: " + formatError(error), "error");
    }
  }

  /* =======================================================
     18. DELETE EXAM
  ======================================================= */

  async function deleteExam(id) {
    if (!isAdmin || !currentUser) return;

    const exam = exams.find(item => item.id === id);

    if (!confirm(
      `Xóa đề "${exam?.title || id}" và đáp án tương ứng?`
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

      notify("Đã xóa đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Delete exam error:", error);
      notify("Không thể xóa đề: " + formatError(error), "error");
    }
  }

  /* =======================================================
     19. PRINT EXAM / ANSWER KEY
  ======================================================= */

  async function printExam(id, showAnswers = false) {
    if (!isAdmin) return;

    const exam = exams.find(item => item.id === id);

    if (!exam) {
      notify("Không tìm thấy đề thi.", "error");
      return;
    }

    let key = {
      answers: {},
      rubrics: {}
    };

    if (showAnswers) {
      try {
        const doc = await db
          .collection(KEY_COLLECTION)
          .doc(id)
          .get();

        if (doc.exists) {
          key = doc.data();
        }

      } catch (error) {
        notify("Không thể tải đáp án: " + formatError(error), "error");
        return;
      }
    }

    const content = (exam.questions || []).map((q, index) => {
      let html = `
        <div style="margin-bottom:18px;page-break-inside:avoid">
          <strong>
            Câu ${index + 1} (${Number(q.points) || 0} điểm):
          </strong>
          <p>${escapeHTML(q.prompt)}</p>
      `;

      if (q.type === "mcq") {
        html += "<ol type='A'>";

        (q.options || []).forEach(option => {
          html += `<li>${escapeHTML(option)}</li>`;
        });

        html += "</ol>";

        if (showAnswers) {
          html += `
            <p><b>Đáp án:</b>
              ${escapeHTML(key.answers?.[q.id] || "Chưa có")}
            </p>
          `;
        }
      }

      else if (q.type === "tf") {
        html += "<ol>";

        (q.statements || []).forEach(statement => {
          html += `<li>${escapeHTML(statement.text)}`;

          if (showAnswers) {
            const answer = key.answers?.[q.id]?.[statement.id];

            html += `
              — <b>
                ${answer === true
                  ? "Đúng"
                  : answer === false
                    ? "Sai"
                    : "Chưa có đáp án"}
              </b>
            `;
          }

          html += "</li>";
        });

        html += "</ol>";
      }

      else if (q.type === "short") {
        if (showAnswers) {
          html += `
            <p><b>Đáp án:</b>
              ${escapeHTML(key.answers?.[q.id]?.answer || "")}
            </p>
          `;
        } else {
          html += `<div style="height:70px"></div>`;
        }
      }

      else if (q.type === "essay") {
        if (showAnswers) {
          html += `
            <p><b>Đáp án tham khảo:</b>
              ${escapeHTML(key.answers?.[q.id] || "")}
            </p>
            <p><b>Hướng dẫn chấm:</b>
              ${escapeHTML(key.rubrics?.[q.id] || "")}
            </p>
          `;
        } else {
          html += `<div style="height:100px"></div>`;
        }
      }

      html += "</div>";

      return html;
    }).join("");

    const win = window.open("", "_blank");

    if (!win) {
      notify("Trình duyệt đang chặn cửa sổ in.", "warning");
      return;
    }

    win.document.open();

    win.document.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8">
        <title>${escapeHTML(exam.title)}</title>

        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 800px;
            margin: 35px auto;
            line-height: 1.6;
            color: #111;
          }

          h1 {
            text-align: center;
            font-size: 23px;
          }

          .meta {
            text-align: center;
            margin-bottom: 25px;
          }

          @media print {
            body {
              margin: 15mm;
            }
          }
        </style>
      </head>

      <body>
        <h1>${escapeHTML(exam.title)}</h1>

        <div class="meta">
          Lớp ${escapeHTML(exam.grade)}
          · ${escapeHTML(getSubjectName(exam.grade, exam.subject))}
          <br>
          Thời gian: ${Number(exam.duration)} phút
          <br>
          Họ và tên: .........................................
        </div>

        ${content}

        <script>
          window.onload = () => window.print();
        <\/script>
      </body>
      </html>
    `);

    win.document.close();
  }

  /* =======================================================
     20. EXPORT BACKUP
  ======================================================= */

  async function exportBackup() {
    if (!isAdmin || !currentUser) return;

    try {
      const [examSnapshot, keySnapshot] = await Promise.all([
        db.collection(EXAM_COLLECTION).get(),
        db.collection(KEY_COLLECTION).get()
      ]);

      const backup = {
        app: "Study Studio",
        version: 4,
        exportedAt: new Date().toISOString(),

        exams: examSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })),

        answerKeys: keySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json;charset=utf-8" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `study-studio-backup-${Date.now()}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      notify("Đã xuất bản sao lưu.", "success");

    } catch (error) {
      console.error("Export error:", error);
      notify("Không thể xuất dữ liệu: " + formatError(error), "error");
    }
  }

  /* =======================================================
     21. IMPORT BACKUP
  ======================================================= */

  async function importBackup(event) {
    if (!isAdmin || !currentUser) return;

    const file = event.target.files?.[0];

    if (!file) return;

    try {
      if (file.size > 15 * 1024 * 1024) {
        throw new Error("File sao lưu quá lớn (giới hạn 15 MB).");
      }

      const fileText = await file.text();
      const backup = JSON.parse(fileText);

      if (!Array.isArray(backup.exams) ||
          !Array.isArray(backup.answerKeys)) {
        throw new Error("File sao lưu không đúng định dạng.");
      }

      const keysById = new Map();

      backup.answerKeys.forEach(item => {
        if (item?.id) keysById.set(item.id, item);
      });

      // Validate every exam before writing anything.
      for (const exam of backup.exams) {
        if (!exam ||
            typeof exam.id !== "string" ||
            !exam.id.trim() ||
            typeof exam.title !== "string" ||
            !validateSubject(String(exam.grade), exam.subject) ||
            !Array.isArray(exam.questions)) {
          throw new Error(
            "Có đề thi không hợp lệ trong file sao lưu."
          );
        }

        if (exam.id.includes("/")) {
          throw new Error("ID đề thi không hợp lệ.");
        }
      }

      if (!confirm(
        `Nhập ${backup.exams.length} đề thi vào Firestore? Dữ liệu trùng ID sẽ được cập nhật.`
      )) {
        return;
      }

      // Each exam can produce two writes. 200 exams = max 400 writes.
      for (let start = 0; start < backup.exams.length; start += 200) {
        const chunk = backup.exams.slice(start, start + 200);
        const batch = db.batch();

        for (const exam of chunk) {
          const examData = { ...exam };

          delete examData.id;

          examData.updatedAt = timestamp();
          examData.updatedBy = currentUser.uid;

          const key = keysById.get(exam.id);

          batch.set(
            db.collection(EXAM_COLLECTION).doc(exam.id),
            examData,
            { merge: true }
          );

          if (key) {
            const keyData = { ...key };

            delete keyData.id;

            keyData.examId = exam.id;
            keyData.updatedAt = timestamp();
            keyData.updatedBy = currentUser.uid;

            batch.set(
              db.collection(KEY_COLLECTION).doc(exam.id),
              keyData,
              { merge: true }
            );
          }
        }

        await batch.commit();
      }

      notify("Nhập dữ liệu thành công.", "success");
      await loadExams();

    } catch (error) {
      console.error("Import error:", error);
      notify("Không thể nhập dữ liệu: " + formatError(error), "error");

    } finally {
      event.target.value = "";
    }
  }

  /* =======================================================
     22. PUBLIC API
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
     23. INITIALIZE
  ======================================================= */

  function initialize() {
    createAdminButton();

    if (auth.currentUser) {
      checkAdmin(auth.currentUser);
    }

    console.log("Study Studio Admin v4.0 ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true
    });
  } else {
    initialize();
  }

})();
