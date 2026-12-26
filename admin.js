
/* =========================================================
   STUDY STUDIO — ADMIN DASHBOARD
   Version 3.0
   - Quản lý đề thi lớp 4 và lớp 9
   - MCQ / TF / SHORT / ESSAY
   - Lưu đề và đáp án bằng Firestore Batch
   - Rubric tự luận tương thích EssayChecker v2.0
   - CRUD / Print / Backup / Restore
========================================================= */

(() => {
  "use strict";

  const db = window.studyDB;
  const auth = window.studyAuth;

  if (!db || !auth) {
    console.error("Admin: Firebase chưa được khởi tạo.");
    return;
  }

  const $ = id => document.getElementById(id);

  const EXAMS = "examSets";
  const KEYS = "examAnswerKeys";

  const SUBJECTS = {
    "4": [
      { value: "math4", label: "Toán 4" },
      { value: "vietnamese4", label: "Tiếng Việt 4" },
      { value: "english4", label: "Tiếng Anh 4" },
      { value: "science4", label: "Khoa học 4" },
      { value: "historyGeography4", label: "Lịch sử và Địa lí 4" }
    ],
    "9": [
      { value: "khtn9", label: "Khoa học tự nhiên 9" },
      { value: "history9", label: "Lịch sử 9" },
      { value: "geography9", label: "Địa lí 9" }
    ]
  };

  const TYPE_NAMES = {
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  const LETTERS = ["A", "B", "C", "D"];
  const TF_LETTERS = ["a", "b", "c", "d"];

  let isAdmin = false;
  let currentUser = null;
  let exams = [];

  let editingId = null;
  let questionList = [];
  let answerData = {};
  let rubricData = {};
  let editingQuestionIndex = null;
  let saving = false;

  /* =======================================================
     1. UTILITIES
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

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function makeId(prefix = "q") {
    return prefix + "_" +
      Date.now() + "_" +
      Math.random().toString(36).slice(2, 9);
  }

  function notify(message, type = "info") {
    const colors = {
      success: "#059669",
      error: "#e11d48",
      info: "#7c3aed"
    };

    const target = $("ssAdminMessage");

    if (target) {
      target.textContent = message;
      target.style.color = colors[type] || colors.info;
    } else {
      alert(message);
    }
  }

  function getSubjectLabel(value) {
    for (const grade of Object.values(SUBJECTS)) {
      const found = grade.find(item => item.value === value);
      if (found) return found.label;
    }

    return value || "Chưa xác định";
  }

  function getQuestionTotalPoints() {
    return questionList.reduce(
      (sum, question) => sum + (Number(question.points) || 0),
      0
    );
  }

  function getServerTimestamp() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  /* =======================================================
     2. CSS
  ======================================================= */

  function addStyles() {
    if ($("ssAdminStyles")) return;

    const style = document.createElement("style");
    style.id = "ssAdminStyles";

    style.textContent = `
      #ssAdminButton {
        position:fixed;
        right:22px;
        bottom:22px;
        z-index:900;
        border:0;
        border-radius:18px;
        padding:14px 20px;
        background:linear-gradient(135deg,#8b5cf6,#10b981);
        color:white;
        font-weight:800;
        box-shadow:0 8px 25px #8b5cf655;
        cursor:pointer;
        display:none;
      }

      #ssAdminPanel {
        position:fixed;
        inset:0;
        z-index:950;
        background:#f7f5ff;
        display:none;
        overflow:auto;
        padding:22px;
      }

      #ssAdminPanel.ss-open {
        display:block;
      }

      .ss-admin-wrap {
        max-width:1100px;
        margin:auto;
      }

      .ss-admin-card {
        background:white;
        border:1px solid #e9e5f5;
        border-radius:22px;
        padding:20px;
        margin:14px 0;
        box-shadow:0 5px 20px #312e8110;
      }

      .ss-admin-grid {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:14px;
      }

      .ss-admin-input,
      .ss-admin-textarea,
      .ss-admin-select {
        display:block;
        width:100%;
        border:1px solid #ddd6fe;
        border-radius:12px;
        padding:11px 13px;
        background:white;
        outline:none;
        font:inherit;
        margin-top:6px;
        color:#334155;
        box-sizing:border-box;
      }

      .ss-admin-textarea {
        min-height:95px;
        resize:vertical;
      }

      .ss-admin-input:focus,
      .ss-admin-textarea:focus,
      .ss-admin-select:focus {
        border-color:#8b5cf6;
        box-shadow:0 0 0 3px #8b5cf622;
      }

      .ss-admin-btn {
        border:0;
        border-radius:12px;
        padding:10px 15px;
        font-weight:800;
        cursor:pointer;
        margin:3px;
      }

      .ss-admin-btn:disabled {
        opacity:.5;
        cursor:not-allowed;
      }

      .ss-admin-primary {
        background:#8b5cf6;
        color:white;
      }

      .ss-admin-green {
        background:#d1fae5;
        color:#047857;
      }

      .ss-admin-gray {
        background:#f1f5f9;
        color:#475569;
      }

      .ss-admin-red {
        background:#ffe4e6;
        color:#be123c;
      }

      .ss-admin-note {
        background:#f5f3ff;
        color:#6d28d9;
        padding:13px;
        border-radius:13px;
        font-size:12px;
        line-height:1.7;
      }

      .ss-admin-exam {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        flex-wrap:wrap;
        border:1px solid #ede9fe;
        border-radius:15px;
        padding:14px;
        margin:10px 0;
      }

      .ss-admin-status {
        display:inline-block;
        border-radius:99px;
        padding:4px 10px;
        background:#f1f5f9;
        font-size:11px;
        font-weight:800;
      }

      .ss-admin-status.published {
        background:#d1fae5;
        color:#047857;
      }

      .ss-question-card {
        border:1px solid #e9e5f5;
        border-radius:16px;
        padding:14px;
        margin:10px 0;
        background:#fff;
      }

      .ss-question-top {
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:10px;
        flex-wrap:wrap;
      }

      .ss-type-badge {
        display:inline-block;
        padding:5px 10px;
        border-radius:99px;
        background:#f3f0ff;
        color:#6d28d9;
        font-size:11px;
        font-weight:900;
      }

      .ss-option-row {
        display:grid;
        grid-template-columns:35px 1fr;
        align-items:center;
        gap:8px;
        margin:8px 0;
      }

      .ss-option-letter {
        background:#f3f0ff;
        color:#6d28d9;
        border-radius:9px;
        padding:9px;
        text-align:center;
        font-weight:900;
      }

      .ss-admin-hidden {
        display:none!important;
      }

      .ss-admin-help {
        color:#64748b;
        font-size:12px;
        line-height:1.6;
        margin-top:6px;
      }

      @media(max-width:700px) {
        #ssAdminPanel {
          padding:12px;
        }

        .ss-admin-grid {
          grid-template-columns:1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* =======================================================
     3. CREATE DASHBOARD
  ======================================================= */

  function createPanel() {
    if ($("ssAdminPanel")) return;

    const button = document.createElement("button");
    button.id = "ssAdminButton";
    button.textContent = "⚙️ ADMIN";
    button.addEventListener("click", openDashboard);

    document.body.appendChild(button);

    const panel = document.createElement("section");
    panel.id = "ssAdminPanel";

    panel.innerHTML = `
      <div class="ss-admin-wrap">

        <header style="display:flex;justify-content:space-between;
          align-items:center;gap:12px;flex-wrap:wrap">

          <div>
            <div style="font-size:11px;font-weight:900;
              color:#8b5cf6;letter-spacing:2px">
              STUDY STUDIO
            </div>

            <h1 style="font-size:27px;font-weight:900;color:#312e81">
              Admin Dashboard
            </h1>

            <p style="font-size:12px;color:#64748b">
              Quản lý ngân hàng đề và đáp án
            </p>
          </div>

          <button class="ss-admin-btn ss-admin-gray"
            id="ssAdminClose">
            Đóng ✕
          </button>

        </header>

        <div class="ss-admin-card">
          <div class="ss-admin-grid">

            <div>
              <b>Ngân hàng đề</b>
              <div id="ssAdminExamCount"
                style="font-size:27px;font-weight:900;color:#7c3aed">
                0
              </div>
            </div>

            <div>
              <b>Trạng thái quản trị</b>
              <div style="font-size:15px;font-weight:900;
                color:#059669;margin-top:9px">
                Đã xác thực Admin
              </div>
            </div>

          </div>
        </div>

        <div class="ss-admin-note">
          Nội dung đề được lưu trong <b>examSets</b>.
          Đáp án và rubric được lưu riêng trong
          <b>examAnswerKeys</b>.
          Học sinh không được phép đọc collection đáp án.
        </div>

        <div class="ss-admin-card">

          <div style="display:flex;justify-content:space-between;
            gap:10px;flex-wrap:wrap;align-items:center">

            <h2 style="font-weight:900;font-size:19px">
              Danh sách đề thi
            </h2>

            <button class="ss-admin-btn ss-admin-primary"
              id="ssAdminNewExam">
              + Tạo đề mới
            </button>

          </div>

          <div id="ssAdminExamList" style="margin-top:15px">
            Đang tải...
          </div>

        </div>

        <div class="ss-admin-card" id="ssAdminEditor"
          style="display:none">

          <h2 id="ssAdminEditorTitle"
            style="font-size:21px;font-weight:900;margin-bottom:16px">
            Tạo đề thi mới
          </h2>

          <label><b>Tên đề thi</b></label>

          <input id="ssExamTitle" class="ss-admin-input"
            maxlength="150"
            placeholder="Ví dụ: Đề kiểm tra KHTN 9 - Đề 1">

          <div class="ss-admin-grid" style="margin-top:14px">

            <div>
              <label><b>Khối lớp</b></label>

              <select id="ssExamGrade" class="ss-admin-select">
                <option value="4">Lớp 4</option>
                <option value="9">Lớp 9</option>
              </select>
            </div>

            <div>
              <label><b>Môn học</b></label>
              <select id="ssExamSubject" class="ss-admin-select"></select>
            </div>

          </div>

          <div class="ss-admin-note" style="margin-top:14px">
            Một đề thi có thể kết hợp nhiều dạng câu hỏi.
            Đáp án sẽ được lưu riêng, không xuất hiện trong dữ liệu
            học sinh tải về.
          </div>

          <div style="margin-top:20px">

            <h3 style="font-size:18px;font-weight:900;color:#312e81">
              ✏️ Soạn câu hỏi
            </h3>

            <div style="margin-top:12px">

              <label><b>Dạng câu hỏi</b></label>

              <select id="ssQuestionType" class="ss-admin-select">
                <option value="mcq">Trắc nghiệm</option>
                <option value="tf">Đúng / Sai</option>
                <option value="short">Trả lời ngắn</option>
                <option value="essay">Tự luận</option>
              </select>

            </div>

            <div id="ssQuestionForm" style="margin-top:14px"></div>

            <button id="ssAddQuestionBtn"
              class="ss-admin-btn ss-admin-primary"
              style="margin-top:12px">
              + Thêm câu hỏi vào đề
            </button>

            <button id="ssCancelQuestionEdit"
              class="ss-admin-btn ss-admin-gray ss-admin-hidden"
              style="margin-top:12px">
              Hủy sửa câu hỏi
            </button>

          </div>

          <div style="margin-top:22px">

            <h3 style="font-size:18px;font-weight:900;color:#312e81">
              📚 Danh sách câu hỏi
            </h3>

            <div id="ssQuestionList" style="margin-top:10px"></div>

            <div id="ssQuestionTotal"
              style="font-weight:800;color:#6d28d9;margin-top:12px">
              Tổng điểm: 0
            </div>

          </div>

          <div style="margin-top:20px;border-top:1px solid #eee;
            padding-top:18px">

            <button class="ss-admin-btn ss-admin-primary"
              id="ssSaveDraft">
              💾 Lưu bản nháp
            </button>

            <button class="ss-admin-btn ss-admin-green"
              id="ssPublishExam">
              ✓ Lưu và xuất bản
            </button>

            <button class="ss-admin-btn ss-admin-gray"
              id="ssCancelExam">
              Hủy tạo đề
            </button>

          </div>

          <p id="ssAdminMessage"
            style="font-size:13px;margin-top:12px;font-weight:700"></p>

        </div>

        <div class="ss-admin-card">

          <h2 style="font-size:18px;font-weight:900">
            Sao lưu dữ liệu
          </h2>

          <p class="ss-admin-help">
            Tệp sao lưu chứa cả nội dung đề, đáp án và rubric.
            Không chia sẻ tệp này công khai.
          </p>

          <button class="ss-admin-btn ss-admin-green"
            id="ssExportBackup">
            ↓ Xuất bản sao JSON
          </button>

          <label class="ss-admin-btn ss-admin-gray"
            style="display:inline-block">

            ↑ Nhập bản sao JSON

            <input id="ssImportFile"
              type="file"
              accept=".json,application/json"
              style="display:none">

          </label>

        </div>

      </div>
    `;

    document.body.appendChild(panel);

    $("ssAdminClose").addEventListener("click", closeDashboard);
    $("ssAdminNewExam").addEventListener("click", newExam);

    $("ssExamGrade").addEventListener("change", updateSubjectOptions);
    $("ssQuestionType").addEventListener("change", renderQuestionForm);

    $("ssAddQuestionBtn").addEventListener("click", addQuestionFromForm);
    $("ssCancelQuestionEdit").addEventListener("click", cancelQuestionEdit);

    $("ssSaveDraft").addEventListener("click", () => saveExam(false));
    $("ssPublishExam").addEventListener("click", () => saveExam(true));
    $("ssCancelExam").addEventListener("click", cancelEdit);

    $("ssExportBackup").addEventListener("click", exportBackup);
    $("ssImportFile").addEventListener("change", importBackup);

    updateSubjectOptions();
    renderQuestionForm();
  }

  /* =======================================================
     4. SUBJECT OPTIONS
  ======================================================= */

  function updateSubjectOptions() {
    const grade = $("ssExamGrade").value;
    const subjectSelect = $("ssExamSubject");

    const subjects = SUBJECTS[grade] || [];

    subjectSelect.innerHTML = subjects.map(subject => `
      <option value="${escapeHTML(subject.value)}">
        ${escapeHTML(subject.label)}
      </option>
    `).join("");
  }

  /* =======================================================
     5. QUESTION FORM
  ======================================================= */

  function renderQuestionForm() {
    const type = $("ssQuestionType").value;
    const host = $("ssQuestionForm");

    let html = `
      <div>
        <label><b>Nội dung câu hỏi</b></label>

        <textarea id="ssQPrompt"
          class="ss-admin-textarea"
          maxlength="10000"
          placeholder="Nhập nội dung câu hỏi..."></textarea>
      </div>
    `;

    if (type === "mcq") {
      html += `
        <div style="margin-top:12px">

          <label><b>Các phương án lựa chọn</b></label>

          ${LETTERS.map(letter => `
            <div class="ss-option-row">

              <div class="ss-option-letter">${letter}</div>

              <input id="ssOption${letter}"
                class="ss-admin-input"
                maxlength="2000"
                placeholder="Nhập phương án ${letter}">

            </div>
          `).join("")}

        </div>

        <div style="margin-top:12px">

          <label><b>Đáp án đúng</b></label>

          <select id="ssCorrectAnswer" class="ss-admin-select">
            ${LETTERS.map(letter => `
              <option value="${letter}">${letter}</option>
            `).join("")}
          </select>

        </div>
      `;
    }

    if (type === "tf") {
      html += `
        <div style="margin-top:12px">

          <label><b>Các nhận định và đáp án</b></label>

          ${TF_LETTERS.map(letter => `
            <div class="ss-question-card">

              <b>Ý ${letter})</b>

              <input id="ssTFText${letter}"
                class="ss-admin-input"
                maxlength="3000"
                placeholder="Nhập nội dung ý ${letter}">

              <select id="ssTFAnswer${letter}"
                class="ss-admin-select">

                <option value="true">Đúng</option>
                <option value="false">Sai</option>

              </select>

            </div>
          `).join("")}

        </div>
      `;
    }

    if (type === "short") {
      html += `
        <div style="margin-top:12px">

          <label><b>Đáp án chuẩn</b></label>

          <input id="ssShortAnswer"
            class="ss-admin-input"
            maxlength="3000"
            placeholder="Nhập đáp án chính xác">

        </div>

        <div style="margin-top:12px">

          <label><b>Đáp án khác được chấp nhận</b></label>

          <textarea id="ssShortAlternatives"
            class="ss-admin-textarea"
            placeholder="Mỗi đáp án thay thế viết trên một dòng"></textarea>

        </div>
      `;
    }

    if (type === "essay") {
      html += `
        <div style="margin-top:12px">

          <label><b>Đáp án / bài làm tham khảo</b></label>

          <textarea id="ssEssayAnswer"
            class="ss-admin-textarea"
            placeholder="Nhập nội dung tham khảo..."></textarea>

        </div>

        <div style="margin-top:12px">

          <label><b>Rubric chấm điểm (JSON)</b></label>

          <textarea id="ssEssayRubric"
            class="ss-admin-textarea"
            style="min-height:190px"
            placeholder='{
  "threshold": 0.8,
  "criteria": [
    {
      "name": "Ý chính thứ nhất",
      "points": 1,
      "keywords": [
        ["từ khóa 1", "cách diễn đạt khác"],
        ["từ khóa 2"]
      ]
    },
    {
      "name": "Ý chính thứ hai",
      "points": 1,
      "keywords": [
        ["từ khóa 3"],
        ["từ khóa 4"]
      ]
    }
  ]
}'></textarea>

          <p class="ss-admin-help">
            Rubric phải là JSON hợp lệ. Mỗi tiêu chí có tên, điểm và
            danh sách nhóm từ khóa. Các từ trong cùng một nhóm là
            những cách diễn đạt thay thế cho nhau.
          </p>

        </div>
      `;
    }

    html += `
      <div style="margin-top:12px">

        <label><b>Số điểm</b></label>

        <input id="ssQPoints"
          type="number"
          min="0.1"
          max="100"
          step="0.1"
          value="1"
          class="ss-admin-input">

      </div>
    `;

    host.innerHTML = html;
  }

  /* =======================================================
     6. RUBRIC VALIDATION
  ======================================================= */

  function validateRubric(rubric, questionPoints) {
    if (!rubric || typeof rubric !== "object") {
      throw new Error("Rubric phải là một đối tượng JSON.");
    }

    if (!Array.isArray(rubric.criteria) || !rubric.criteria.length) {
      throw new Error("Rubric cần có danh sách criteria.");
    }

    const threshold = rubric.threshold === undefined
      ? 0.8
      : Number(rubric.threshold);

    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new Error("threshold phải nằm trong khoảng từ 0 đến 1.");
    }

    let totalPoints = 0;

    const criteria = rubric.criteria.map((criterion, index) => {
      if (!criterion || typeof criterion !== "object") {
        throw new Error(`Tiêu chí ${index + 1} không hợp lệ.`);
      }

      const name = String(criterion.name || "").trim();
      const points = Number(criterion.points);

      if (!name) {
        throw new Error(`Tiêu chí ${index + 1} chưa có tên.`);
      }

      if (!Number.isFinite(points) || points <= 0) {
        throw new Error(`Điểm tiêu chí ${index + 1} không hợp lệ.`);
      }

      const keywords = criterion.keywords || criterion.groups;

      if (!Array.isArray(keywords) || !keywords.length) {
        throw new Error(
          `Tiêu chí "${name}" cần có danh sách keywords.`
        );
      }

      const cleanKeywords = keywords.map(group => {
        const alternatives = Array.isArray(group)
          ? group
          : typeof group === "string" ? [group] : [];

        const clean = alternatives
          .map(value => String(value).trim())
          .filter(Boolean);

        if (!clean.length) {
          throw new Error(
            `Có nhóm từ khóa trống trong tiêu chí "${name}".`
          );
        }

        return clean;
      });

      const result = {
        name,
        points,
        keywords: cleanKeywords
      };

      if (criterion.description) {
        result.description = String(criterion.description);
      }

      if (criterion.threshold !== undefined) {
        const ownThreshold = Number(criterion.threshold);

        if (
          !Number.isFinite(ownThreshold) ||
          ownThreshold < 0 ||
          ownThreshold > 1
        ) {
          throw new Error(
            `threshold của "${name}" phải từ 0 đến 1.`
          );
        }

        result.threshold = ownThreshold;
      }

      totalPoints += points;

      return result;
    });

    if (Math.abs(totalPoints - questionPoints) > 0.001) {
      throw new Error(
        `Tổng điểm rubric (${totalPoints}) phải bằng điểm câu hỏi (${questionPoints}).`
      );
    }

    return {
      threshold,
      criteria
    };
  }

  /* =======================================================
     7. ADD / UPDATE QUESTION
  ======================================================= */

  function addQuestionFromForm() {
    try {
      const type = $("ssQuestionType").value;
      const prompt = $("ssQPrompt").value.trim();
      const points = Number($("ssQPoints").value);

      if (!prompt) {
        throw new Error("Em chưa nhập nội dung câu hỏi.");
      }

      if (
        !Number.isFinite(points) ||
        points <= 0 ||
        points > 100
      ) {
        throw new Error("Số điểm phải lớn hơn 0 và không quá 100.");
      }

      const oldQuestion = editingQuestionIndex !== null
        ? questionList[editingQuestionIndex]
        : null;

      const id = oldQuestion?.id || makeId("q");

      const question = {
        id,
        type,
        prompt,
        points
      };

      let newAnswer;
      let newRubric = null;

      if (type === "mcq") {
        const options = LETTERS.map(letter =>
          $("ssOption" + letter).value.trim()
        );

        if (options.some(option => !option)) {
          throw new Error("Hãy nhập đủ bốn phương án A, B, C, D.");
        }

        question.options = options;
        newAnswer = $("ssCorrectAnswer").value;
      }

      if (type === "tf") {
        const statements = [];
        const answers = {};

        TF_LETTERS.forEach(letter => {
          const text = $("ssTFText" + letter).value.trim();

          if (!text) return;

          statements.push({
            id: letter,
            text
          });

          answers[letter] =
            $("ssTFAnswer" + letter).value === "true";
        });

        if (statements.length < 2) {
          throw new Error("Dạng Đúng/Sai cần ít nhất hai nhận định.");
        }

        question.statements = statements;
        newAnswer = answers;
      }

      if (type === "short") {
        const answer = $("ssShortAnswer").value.trim();

        if (!answer) {
          throw new Error("Hãy nhập đáp án chuẩn.");
        }

        const accepted = $("ssShortAlternatives").value
          .split("\n")
          .map(value => value.trim())
          .filter(Boolean);

        newAnswer = {
          answer,
          accepted
        };
      }

      if (type === "essay") {
        const reference = $("ssEssayAnswer").value.trim();
        const rubricText = $("ssEssayRubric").value.trim();

        if (!rubricText) {
          throw new Error("Hãy nhập rubric chấm điểm.");
        }

        let parsedRubric;

        try {
          parsedRubric = JSON.parse(rubricText);
        } catch (error) {
          throw new Error("Rubric JSON không hợp lệ. Hãy kiểm tra dấu ngoặc và dấu phẩy.");
        }

        newRubric = validateRubric(parsedRubric, points);

        newAnswer = reference;
      }

      /*
        Ghi đè toàn bộ dữ liệu đáp án cũ.
        Điều này tránh sót đáp án khi đổi dạng câu hỏi.
      */
      questionList[editingQuestionIndex ?? questionList.length] = question;

      if (editingQuestionIndex === null) {
        questionList.push(question);
      }

      answerData[id] = newAnswer;

      if (newRubric) {
        rubricData[id] = newRubric;
      } else {
        delete rubricData[id];
      }

      editingQuestionIndex = null;

      renderQuestionList();
      resetQuestionForm();

      notify("Đã cập nhật câu hỏi thành công.", "success");

    } catch (error) {
      alert(error.message);
    }
  }

  /* =======================================================
     8. RESET / CANCEL QUESTION FORM
  ======================================================= */

  function resetQuestionForm() {
    $("ssQuestionType").value = "mcq";
    renderQuestionForm();

    $("ssAddQuestionBtn").textContent = "+ Thêm câu hỏi vào đề";
    $("ssCancelQuestionEdit").classList.add("ss-admin-hidden");
  }

  function cancelQuestionEdit() {
    editingQuestionIndex = null;
    resetQuestionForm();
  }

  /* =======================================================
     9. RENDER QUESTION LIST
  ======================================================= */

  function renderQuestionList() {
    const host = $("ssQuestionList");
    if (!host) return;

    if (!questionList.length) {
      host.innerHTML = `
        <div class="ss-admin-note">
          Chưa có câu hỏi nào. Hãy thêm câu hỏi đầu tiên.
        </div>
      `;
    } else {
      host.innerHTML = questionList.map((question, index) => `
        <div class="ss-question-card">

          <div class="ss-question-top">

            <div>
              <span class="ss-type-badge">
                ${escapeHTML(TYPE_NAMES[question.type] || question.type)}
              </span>

              <b style="margin-left:7px">
                Câu ${index + 1}
              </b>
            </div>

            <div>
              <button class="ss-admin-btn ss-admin-primary"
                data-edit-question="${index}">
                Sửa
              </button>

              <button class="ss-admin-btn ss-admin-red"
                data-delete-question="${index}">
                Xóa
              </button>
            </div>

          </div>

          <p style="margin-top:10px;line-height:1.7">
            ${escapeHTML(question.prompt)}
          </p>

          <div style="font-size:12px;color:#64748b;margin-top:7px">
            ${Number(question.points) || 0} điểm
          </div>

        </div>
      `).join("");
    }

    host.querySelectorAll("[data-edit-question]").forEach(button => {
      button.addEventListener("click", () =>
        editQuestion(Number(button.dataset.editQuestion))
      );
    });

    host.querySelectorAll("[data-delete-question]").forEach(button => {
      button.addEventListener("click", () =>
        deleteQuestion(Number(button.dataset.deleteQuestion))
      );
    });

    const total = $("ssQuestionTotal");

    if (total) {
      total.textContent =
        `Tổng số câu: ${questionList.length} • Tổng điểm: ${getQuestionTotalPoints()}`;
    }
  }

  /* =======================================================
     10. EDIT QUESTION
  ======================================================= */

  function editQuestion(index) {
    const question = questionList[index];
    if (!question) return;

    editingQuestionIndex = index;

    $("ssQuestionType").value = question.type;
    renderQuestionForm();

    $("ssQPrompt").value = question.prompt || "";
    $("ssQPoints").value = question.points || 1;

    const answer = answerData[question.id];

    if (question.type === "mcq") {
      LETTERS.forEach((letter, i) => {
        $("ssOption" + letter).value =
          question.options?.[i] || "";
      });

      $("ssCorrectAnswer").value =
        typeof answer === "string" ? answer : "A";
    }

    if (question.type === "tf") {
      TF_LETTERS.forEach(letter => {
        const statement = question.statements?.find(
          item => item.id === letter
        );

        $("ssTFText" + letter).value = statement?.text || "";

        $("ssTFAnswer" + letter).value =
          answer?.[letter] === false ? "false" : "true";
      });
    }

    if (question.type === "short") {
      $("ssShortAnswer").value =
        typeof answer === "string"
          ? answer
          : answer?.answer || "";

      $("ssShortAlternatives").value =
        Array.isArray(answer?.accepted)
          ? answer.accepted.join("\n")
          : "";
    }

    if (question.type === "essay") {
      $("ssEssayAnswer").value =
        typeof answer === "string" ? answer : "";

      $("ssEssayRubric").value =
        rubricData[question.id]
          ? JSON.stringify(rubricData[question.id], null, 2)
          : "";
    }

    $("ssAddQuestionBtn").textContent = "✓ Cập nhật câu hỏi";
    $("ssCancelQuestionEdit").classList.remove("ss-admin-hidden");

    $("ssQuestionForm").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  /* =======================================================
     11. DELETE QUESTION
  ======================================================= */

  function deleteQuestion(index) {
    const question = questionList[index];
    if (!question) return;

    if (!confirm("Xóa câu hỏi này khỏi đề?")) return;

    delete answerData[question.id];
    delete rubricData[question.id];

    questionList.splice(index, 1);

    if (editingQuestionIndex === index) {
      editingQuestionIndex = null;
      resetQuestionForm();
    } else if (
      editingQuestionIndex !== null &&
      editingQuestionIndex > index
    ) {
      editingQuestionIndex--;
    }

    renderQuestionList();
  }

  /* =======================================================
     12. ADMIN AUTHORIZATION
  ======================================================= */

  async function checkAdmin(user) {
    currentUser = user || null;
    isAdmin = false;

    if (!user) {
      updateButton();
      closeDashboard();
      return;
    }

    try {
      const doc = await db.collection("admins").doc(user.uid).get();

      isAdmin = doc.exists;

    } catch (error) {
      console.error("Không thể xác minh Admin:", error);
      isAdmin = false;
    }

    updateButton();

    if (!isAdmin) {
      closeDashboard();
    }
  }

  function updateButton() {
    const button = $("ssAdminButton");

    if (button) {
      button.style.display = isAdmin ? "block" : "none";
    }
  }

  /* =======================================================
     13. LOAD EXAMS
  ======================================================= */

  async function loadExams() {
    if (!isAdmin) return;

    const host = $("ssAdminExamList");

    if (host) {
      host.textContent = "Đang tải dữ liệu...";
    }

    try {
      const snapshot = await db.collection(EXAMS)
        .orderBy("updatedAt", "desc")
        .get();

      exams = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      renderExams();

    } catch (error) {
      console.error("Load exams:", error);

      if (host) {
        host.textContent =
          "Không tải được danh sách đề. Hãy kiểm tra Firestore Rules.";
      }
    }
  }

  /* =======================================================
     14. RENDER EXAMS
  ======================================================= */

  function renderExams() {
    const host = $("ssAdminExamList");
    const count = $("ssAdminExamCount");

    if (!host) return;

    if (count) {
      count.textContent = exams.length;
    }

    if (!exams.length) {
      host.innerHTML = `
        <div style="padding:20px;text-align:center;color:#94a3b8">
          Chưa có đề thi. Hãy tạo đề đầu tiên!
        </div>
      `;

      return;
    }

    host.innerHTML = exams.map(exam => `
      <div class="ss-admin-exam">

        <div>

          <b>${escapeHTML(exam.title)}</b>

          <div style="font-size:11px;color:#64748b;margin-top:5px">
            ${escapeHTML(getSubjectLabel(exam.subject))}
            • Lớp ${escapeHTML(exam.grade || "")}
            • ${(exam.questions || []).length} câu
          </div>

          <span class="ss-admin-status
            ${exam.status === "published" ? "published" : ""}">

            ${exam.status === "published" ? "Đã xuất bản" : "Bản nháp"}

          </span>

        </div>

        <div>

          <button class="ss-admin-btn ss-admin-primary"
            data-action="edit"
            data-id="${escapeHTML(exam.id)}">
            Sửa
          </button>

          <button class="ss-admin-btn ss-admin-gray"
            data-action="duplicate"
            data-id="${escapeHTML(exam.id)}">
            Nhân bản
          </button>

          <button class="ss-admin-btn ss-admin-green"
            data-action="print"
            data-id="${escapeHTML(exam.id)}">
            In đề
          </button>

          <button class="ss-admin-btn ss-admin-green"
            data-action="key"
            data-id="${escapeHTML(exam.id)}">
            In đáp án
          </button>

          <button class="ss-admin-btn ss-admin-red"
            data-action="delete"
            data-id="${escapeHTML(exam.id)}">
            Xóa
          </button>

        </div>

      </div>
    `).join("");

    host.querySelectorAll("[data-action]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") editExam(id);
        if (action === "duplicate") duplicateExam(id);
        if (action === "print") printDocument(id, false);
        if (action === "key") printDocument(id, true);
        if (action === "delete") deleteExam(id);
      });
    });
  }

  /* =======================================================
     15. NEW EXAM
  ======================================================= */

  function newExam() {
    editingId = null;
    questionList = [];
    answerData = {};
    rubricData = {};
    editingQuestionIndex = null;

    $("ssAdminEditorTitle").textContent = "Tạo đề thi mới";
    $("ssExamTitle").value = "";

    $("ssExamGrade").value = "9";
    updateSubjectOptions();

    $("ssExamSubject").value = "khtn9";

    $("ssAdminMessage").textContent = "";
    $("ssAdminEditor").style.display = "block";

    resetQuestionForm();
    renderQuestionList();

    $("ssAdminEditor").scrollIntoView({
      behavior: "smooth"
    });
  }

  /* =======================================================
     16. EDIT EXAM
  ======================================================= */

  async function editExam(id) {
    if (!isAdmin) return;

    const exam = exams.find(item => item.id === id);
    if (!exam) return;

    try {
      const keyDoc = await db.collection(KEYS).doc(id).get();

      if (!keyDoc.exists) {
        throw new Error("Không tìm thấy tài liệu đáp án.");
      }

      const keys = keyDoc.data();

      editingId = id;

      questionList = Array.isArray(exam.questions)
        ? clone(exam.questions)
        : [];

      answerData = clone(keys.answers || {});
      rubricData = clone(keys.rubrics || {});

      editingQuestionIndex = null;

      $("ssAdminEditorTitle").textContent = "Chỉnh sửa đề thi";

      $("ssExamTitle").value = exam.title || "";
      $("ssExamGrade").value = String(exam.grade || "9");

      updateSubjectOptions();

      $("ssExamSubject").value = exam.subject || "khtn9";

      $("ssAdminMessage").textContent = "";
      $("ssAdminEditor").style.display = "block";

      resetQuestionForm();
      renderQuestionList();

      $("ssAdminEditor").scrollIntoView({
        behavior: "smooth"
      });

    } catch (error) {
      alert("Không thể mở đề: " + error.message);
    }
  }

  /* =======================================================
     17. VALIDATE EXAM
  ======================================================= */

  function validateExam() {
    const title = $("ssExamTitle").value.trim();
    const grade = $("ssExamGrade").value;
    const subject = $("ssExamSubject").value;

    if (!title) {
      throw new Error("Em chưa nhập tên đề.");
    }

    if (title.length > 150) {
      throw new Error("Tên đề không được dài quá 150 ký tự.");
    }

    if (!SUBJECTS[grade]?.some(item => item.value === subject)) {
      throw new Error("Môn học không phù hợp với khối lớp.");
    }

    if (!questionList.length) {
      throw new Error("Đề thi cần có ít nhất một câu hỏi.");
    }

    if (editingQuestionIndex !== null) {
      throw new Error(
        "Em hãy cập nhật hoặc hủy sửa câu hỏi trước khi lưu đề."
      );
    }

    for (const question of questionList) {
      if (!answerData.hasOwnProperty(question.id)) {
        throw new Error(
          `Câu hỏi "${question.prompt}" chưa có đáp án.`
        );
      }

      if (
        question.type === "essay" &&
        !rubricData[question.id]
      ) {
        throw new Error(
          `Câu tự luận "${question.prompt}" chưa có rubric.`
        );
      }
    }

    return {
      title,
      grade,
      subject
    };
  }

  /* =======================================================
     18. SAVE EXAM — ATOMIC BATCH
  ======================================================= */

  async function saveExam(publish = false) {
    if (!isAdmin || !currentUser) {
      alert("Không có quyền Admin.");
      return;
    }

    if (saving) return;

    saving = true;

    const draftButton = $("ssSaveDraft");
    const publishButton = $("ssPublishExam");

    draftButton.disabled = true;
    publishButton.disabled = true;

    try {
      const {title, grade, subject} = validateExam();

      notify("Đang lưu đề và đáp án...", "info");

      const examRef = editingId
        ? db.collection(EXAMS).doc(editingId)
        : db.collection(EXAMS).doc();

      const keyRef = db.collection(KEYS).doc(examRef.id);

      const batch = db.batch();
      const now = getServerTimestamp();

      const publicQuestions = questionList.map(question => {
        const clean = {
          id: question.id,
          type: question.type,
          prompt: question.prompt,
          points: Number(question.points)
        };

        if (question.type === "mcq") {
          clean.options = [...question.options];
        }

        if (question.type === "tf") {
          clean.statements = clone(question.statements);
        }

        return clean;
      });

      const examData = {
        title,
        grade,
        subject,
        questions: publicQuestions,
        status: publish ? "published" : "draft",
        updatedAt: now
      };

      if (!editingId) {
        examData.createdAt = now;
        examData.createdBy = currentUser.uid;
      }

      const keyData = {
        answers: clone(answerData),
        rubrics: clone(rubricData),
        updatedAt: now
      };

      batch.set(examRef, examData, {merge: true});
      batch.set(keyRef, keyData, {merge: true});

      await batch.commit();

      editingId = examRef.id;

      notify(
        publish
          ? "Đã lưu và xuất bản đề thành công!"
          : "Đã lưu đề ở trạng thái bản nháp.",
        "success"
      );

      await loadExams();

    } catch (error) {
      console.error("Save exam error:", error);

      notify(
        "Không thể lưu: " + (error.message || "Lỗi không xác định."),
        "error"
      );

    } finally {
      saving = false;

      draftButton.disabled = false;
      publishButton.disabled = false;
    }
  }

  /* =======================================================
     19. CANCEL EXAM EDIT
  ======================================================= */

  function cancelEdit() {
    if (
      questionList.length &&
      !confirm("Hủy chỉnh sửa? Những thay đổi chưa lưu sẽ bị mất.")
    ) {
      return;
    }

    editingId = null;
    questionList = [];
    answerData = {};
    rubricData = {};
    editingQuestionIndex = null;

    $("ssAdminEditor").style.display = "none";
  }

  /* =======================================================
     20. DUPLICATE EXAM
  ======================================================= */

  async function duplicateExam(id) {
    if (!isAdmin) return;

    const exam = exams.find(item => item.id === id);
    if (!exam) return;

    try {
      const keyDoc = await db.collection(KEYS).doc(id).get();

      if (!keyDoc.exists) {
        throw new Error("Không tìm thấy đáp án.");
      }

      const newRef = db.collection(EXAMS).doc();
      const newKeyRef = db.collection(KEYS).doc(newRef.id);

      const copy = clone(exam);
      delete copy.id;
      delete copy.createdAt;
      delete copy.createdBy;

      copy.title = (exam.title || "Đề thi") + " (Bản sao)";
      copy.status = "draft";
      copy.createdAt = getServerTimestamp();
      copy.updatedAt = getServerTimestamp();
      copy.createdBy = currentUser.uid;

      const keyCopy = clone(keyDoc.data());
      keyCopy.updatedAt = getServerTimestamp();

      const batch = db.batch();

      batch.set(newRef, copy);
      batch.set(newKeyRef, keyCopy);

      await batch.commit();

      await loadExams();

      alert("Đã nhân bản đề thi thành công.");

    } catch (error) {
      console.error(error);
      alert("Không thể nhân bản: " + error.message);
    }
  }

  /* =======================================================
     21. DELETE EXAM
  ======================================================= */

  async function deleteExam(id) {
    if (!isAdmin) return;

    if (!confirm("Xóa đề thi này và đáp án đi kèm?")) {
      return;
    }

    try {
      const batch = db.batch();

      batch.delete(db.collection(EXAMS).doc(id));
      batch.delete(db.collection(KEYS).doc(id));

      await batch.commit();

      await loadExams();

      alert("Đã xóa đề thi và đáp án.");

    } catch (error) {
      console.error(error);
      alert("Không thể xóa: " + error.message);
    }
  }

  /* =======================================================
     22. PRINT EXAM / ANSWER KEY
  ======================================================= */

  async function printDocument(id, showAnswers) {
    if (!isAdmin) return;

    try {
      const exam = exams.find(item => item.id === id);

      if (!exam) {
        throw new Error("Không tìm thấy đề.");
      }

      let keys = {
        answers: {},
        rubrics: {}
      };

      if (showAnswers) {
        const snap = await db.collection(KEYS).doc(id).get();

        if (!snap.exists) {
          throw new Error("Không tìm thấy đáp án.");
        }

        keys = snap.data();
      }

      const content = (exam.questions || []).map((question, index) => {
        let detail = "";

        if (question.type === "mcq") {
          detail = `
            <ol type="A">
              ${(question.options || []).map(option => `
                <li>${escapeHTML(option)}</li>
              `).join("")}
            </ol>
          `;
        }

        if (question.type === "tf") {
          detail = `
            <ul>
              ${(question.statements || []).map(item => `
                <li>
                  ${escapeHTML(item.id)}.
                  ${escapeHTML(item.text)}
                </li>
              `).join("")}
            </ul>
          `;
        }

        if (question.type === "short") {
          detail = `
            <p>Trả lời: ................................................</p>
          `;
        }

        if (question.type === "essay") {
          detail = `
            <p style="min-height:100px">
              ........................................................................
            </p>
          `;
        }

        let answerHTML = "";

        if (showAnswers) {
          const answer = keys.answers?.[question.id];
          const rubric = keys.rubrics?.[question.id];

          answerHTML = `
            <div class="answer">
              <b>Đáp án:</b>
              <pre>${escapeHTML(
                typeof answer === "object"
                  ? JSON.stringify(answer, null, 2)
                  : answer ?? "Chưa có"
              )}</pre>

              ${
                rubric
                  ? `
                    <b>Rubric:</b>
                    <pre>${escapeHTML(
                      JSON.stringify(rubric, null, 2)
                    )}</pre>
                  `
                  : ""
              }
            </div>
          `;
        }

        return `
          <article style="margin:20px 0;break-inside:avoid">

            <b>
              Câu ${index + 1}
              (${escapeHTML(TYPE_NAMES[question.type] || question.type)}
              — ${escapeHTML(question.points)} điểm).
            </b>

            <p>${escapeHTML(question.prompt)}</p>

            ${detail}

            ${answerHTML}

          </article>
        `;
      }).join("");

      const win = window.open("", "_blank");

      if (!win) {
        throw new Error("Trình duyệt đã chặn cửa sổ in.");
      }

      win.document.write(`
        <!DOCTYPE html>
        <html lang="vi">
        <head>
          <meta charset="UTF-8">
          <title>${escapeHTML(exam.title)}</title>

          <style>
            body {
              font-family:Arial,sans-serif;
              max-width:800px;
              margin:35px auto;
              padding:0 20px;
              color:#111;
              line-height:1.7;
            }

            h1 {
              text-align:center;
              font-size:22px;
            }

            li {
              margin:5px 0;
            }

            pre {
              white-space:pre-wrap;
              font-family:Arial,sans-serif;
            }

            .answer {
              background:#f5f5f5;
              padding:10px;
              margin-top:10px;
            }

            @media print {
              button {display:none}
            }
          </style>
        </head>

        <body>

          <h1>${escapeHTML(exam.title)}</h1>

          <p style="text-align:center">
            ${escapeHTML(getSubjectLabel(exam.subject))}
            • Lớp ${escapeHTML(exam.grade)}
          </p>

          ${content}

          <button onclick="window.print()">
            In / Save as PDF
          </button>

        </body>
        </html>
      `);

      win.document.close();

    } catch (error) {
      alert(error.message);
    }
  }

  /* =======================================================
     23. EXPORT BACKUP
  ======================================================= */

  async function exportBackup() {
    if (!isAdmin) return;

    try {
      const output = [];

      for (const exam of exams) {
        const snap = await db.collection(KEYS)
          .doc(exam.id)
          .get();

        output.push({
          exam: {
            ...exam
          },
          answerKey: snap.exists ? snap.data() : null
        });
      }

      const backup = {
        format: "StudyStudioBackup",
        version: 3,
        exportedAt: new Date().toISOString(),
        exams: output
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        {type: "application/json"}
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "study-studio-backup.json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

    } catch (error) {
      console.error(error);
      alert("Không thể sao lưu: " + error.message);
    }
  }

  /* =======================================================
     24. IMPORT BACKUP
  ======================================================= */

  async function importBackup(event) {
    if (!isAdmin) return;

    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());

      const items = Array.isArray(parsed)
        ? parsed
        : parsed.exams;

      if (!Array.isArray(items)) {
        throw new Error("Tệp sao lưu không đúng định dạng.");
      }

      if (!confirm(
        `Nhập ${items.length} đề thi? Các đề mới sẽ được lưu dưới dạng bản nháp.`
      )) {
        return;
      }

      /*
        Mỗi đề cần hai thao tác ghi.
        Chia thành từng batch tối đa 400 thao tác để
        không vượt giới hạn Firestore Batch.
      */
      const validItems = items.filter(item =>
        item &&
        item.exam &&
        item.answerKey &&
        Array.isArray(item.exam.questions)
      );

      if (!validItems.length) {
        throw new Error("Không tìm thấy đề hợp lệ trong tệp.");
      }

      for (let start = 0; start < validItems.length; start += 200) {
        const chunk = validItems.slice(start, start + 200);
        const batch = db.batch();

        chunk.forEach(item => {
          const exam = clone(item.exam);
          const answerKey = clone(item.answerKey);

          delete exam.id;

          exam.status = "draft";
          exam.createdAt = getServerTimestamp();
          exam.updatedAt = getServerTimestamp();
          exam.createdBy = currentUser.uid;

          const examRef = db.collection(EXAMS).doc();
          const keyRef = db.collection(KEYS).doc(examRef.id);

          batch.set(examRef, exam);
          batch.set(keyRef, answerKey);
        });

        await batch.commit();
      }

      await loadExams();

      alert(
        `Đã nhập ${validItems.length} đề thi thành công. Tất cả được lưu ở trạng thái bản nháp.`
      );

    } catch (error) {
      console.error(error);
      alert("Không thể nhập bản sao lưu: " + error.message);

    } finally {
      event.target.value = "";
    }
  }

  /* =======================================================
     25. DASHBOARD OPEN / CLOSE
  ======================================================= */

  function openDashboard() {
    if (!isAdmin) return;

    $("ssAdminPanel").classList.add("ss-open");
    loadExams();
  }

  function closeDashboard() {
    const panel = $("ssAdminPanel");

    if (panel) {
      panel.classList.remove("ss-open");
    }
  }

  /* =======================================================
     26. PUBLIC API
  ======================================================= */

  window.StudyAdmin = {
    open: openDashboard,
    close: closeDashboard,
    newExam,
    editExam,
    saveExam: () => saveExam(false),
    saveAndPublish: () => saveExam(true),
    cancelEdit,
    duplicateExam,
    deleteExam,
    printExam: id => printDocument(id, false),
    printKey: id => printDocument(id, true),
    exportBackup,
    importBackup
  };

  /* =======================================================
     27. INITIALIZATION
  ======================================================= */

  function init() {
    addStyles();
    createPanel();

    auth.onAuthStateChanged(checkAdmin);

    console.log(
      "Study Studio: Admin Dashboard v3.0 đã sẵn sàng."
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
