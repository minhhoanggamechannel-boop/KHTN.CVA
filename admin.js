
/* =========================================================
   STUDY STUDIO — ADMIN DASHBOARD
   Version 2.0
   - Tạo đề bằng biểu mẫu trực quan
   - 4 dạng: MCQ / TF / SHORT / ESSAY
   - Chọn lớp -> tự động lọc môn học
   - Một đề có thể chứa nhiều dạng câu hỏi
   - examSets: nội dung đề
   - examAnswerKeys: đáp án và rubric (Admin only)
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

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);

  let isAdmin = false;
  let currentUser = null;
  let exams = [];
  let editingId = null;

  // Dữ liệu đang được chỉnh sửa trong trình tạo đề
  let questionList = [];
  let answerData = {};
  let rubricData = {};
  let editingQuestionIndex = null;

  /* =====================================================
     1. CSS
  ===================================================== */

  function addStyles() {
    if ($("ssAdminStyles")) return;

    const style = document.createElement("style");
    style.id = "ssAdminStyles";

    style.textContent = `
      #ssAdminButton {
        position:fixed;right:22px;bottom:22px;z-index:900;
        border:0;border-radius:18px;padding:14px 20px;
        background:linear-gradient(135deg,#8b5cf6,#10b981);
        color:white;font-weight:800;
        box-shadow:0 8px 25px #8b5cf655;
        cursor:pointer;display:none;
      }

      #ssAdminPanel {
        position:fixed;inset:0;z-index:950;
        background:#f7f5ff;display:none;overflow:auto;
        padding:22px;
      }

      #ssAdminPanel.ss-open {display:block}
      .ss-admin-wrap {max-width:1100px;margin:auto}

      .ss-admin-card {
        background:white;border:1px solid #e9e5f5;
        border-radius:22px;padding:20px;margin:14px 0;
        box-shadow:0 5px 20px #312e8110;
      }

      .ss-admin-grid {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:14px;
      }

      .ss-admin-input,.ss-admin-textarea,.ss-admin-select {
        display:block;width:100%;
        border:1px solid #ddd6fe;border-radius:12px;
        padding:11px 13px;background:white;
        outline:none;font:inherit;margin-top:6px;
        color:#334155;
      }

      .ss-admin-textarea {
        min-height:95px;resize:vertical;
      }

      .ss-admin-input:focus,
      .ss-admin-textarea:focus,
      .ss-admin-select:focus {
        border-color:#8b5cf6;
        box-shadow:0 0 0 3px #8b5cf622;
      }

      .ss-admin-btn {
        border:0;border-radius:12px;padding:10px 15px;
        font-weight:800;cursor:pointer;margin:3px;
      }

      .ss-admin-primary {background:#8b5cf6;color:white}
      .ss-admin-green {background:#d1fae5;color:#047857}
      .ss-admin-gray {background:#f1f5f9;color:#475569}
      .ss-admin-red {background:#ffe4e6;color:#be123c}

      .ss-admin-note {
        background:#f5f3ff;color:#6d28d9;
        padding:13px;border-radius:13px;
        font-size:12px;line-height:1.7;
      }

      .ss-admin-exam {
        display:flex;align-items:center;
        justify-content:space-between;gap:12px;
        flex-wrap:wrap;border:1px solid #ede9fe;
        border-radius:15px;padding:14px;margin:10px 0;
      }

      .ss-admin-status {
        display:inline-block;border-radius:99px;
        padding:4px 10px;background:#f1f5f9;
        font-size:11px;font-weight:800;
      }

      .ss-admin-status.published {
        background:#d1fae5;color:#047857;
      }

      .ss-question-card {
        border:1px solid #e9e5f5;border-radius:16px;
        padding:14px;margin:10px 0;background:#fff;
      }

      .ss-question-top {
        display:flex;justify-content:space-between;
        align-items:center;gap:10px;flex-wrap:wrap;
      }

      .ss-type-badge {
        display:inline-block;padding:5px 10px;
        border-radius:99px;background:#f3f0ff;
        color:#6d28d9;font-size:11px;font-weight:900;
      }

      .ss-option-row {
        display:grid;grid-template-columns:35px 1fr;
        align-items:center;gap:8px;margin:8px 0;
      }

      .ss-option-letter {
        background:#f3f0ff;color:#6d28d9;
        border-radius:9px;padding:9px;text-align:center;
        font-weight:900;
      }

      .ss-admin-hidden {display:none!important}

      @media(max-width:700px) {
        #ssAdminPanel {padding:12px}
        .ss-admin-grid {grid-template-columns:1fr}
      }
    `;

    document.head.appendChild(style);
  }

  /* =====================================================
     2. TẠO GIAO DIỆN ADMIN
  ===================================================== */

  function createPanel() {
    if ($("ssAdminPanel")) return;

    const button = document.createElement("button");
    button.id = "ssAdminButton";
    button.textContent = "⚙️ ADMIN";
    button.onclick = openDashboard;
    document.body.appendChild(button);

    const panel = document.createElement("section");
    panel.id = "ssAdminPanel";

    panel.innerHTML = `
      <div class="ss-admin-wrap">

        <header style="display:flex;justify-content:space-between;
          align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <div style="font-size:11px;font-weight:900;
              color:#8b5cf6;letter-spacing:2px">STUDY STUDIO</div>
            <h1 style="font-size:27px;font-weight:900;color:#312e81">
              Admin Dashboard
            </h1>
            <p style="font-size:12px;color:#64748b">
              Quản lý ngân hàng đề và đáp án
            </p>
          </div>
          <button class="ss-admin-btn ss-admin-gray"
            onclick="StudyAdmin.close()">Đóng ✕</button>
        </header>

        <div class="ss-admin-card">
          <div class="ss-admin-grid">
            <div>
              <b>Ngân hàng đề</b>
              <div id="ssAdminExamCount"
                style="font-size:27px;font-weight:900;color:#7c3aed">0</div>
            </div>
            <div>
              <b>Trạng thái quản trị</b>
              <div style="font-size:15px;font-weight:900;
                color:#059669;margin-top:9px">Đã xác thực Admin</div>
            </div>
          </div>
        </div>

        <div class="ss-admin-note">
          Đề thi và đáp án được lưu ở hai collection riêng biệt.
          Học sinh chỉ được tải nội dung đề đã xuất bản.
        </div>

        <div class="ss-admin-card">
          <div style="display:flex;justify-content:space-between;
            gap:10px;flex-wrap:wrap;align-items:center">
            <h2 style="font-weight:900;font-size:19px">Danh sách đề thi</h2>
            <button class="ss-admin-btn ss-admin-primary"
              onclick="StudyAdmin.newExam()">+ Tạo đề mới</button>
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
            Chọn dạng câu hỏi bên dưới. Mỗi câu sẽ có biểu mẫu riêng.
            Một đề thi có thể kết hợp cả bốn dạng câu hỏi.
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
              📚 Danh sách câu hỏi trong đề
            </h3>
            <div id="ssQuestionList" style="margin-top:10px"></div>
          </div>

          <div style="margin-top:20px;border-top:1px solid #eee;
            padding-top:18px">
            <button class="ss-admin-btn ss-admin-primary"
              onclick="StudyAdmin.saveExam()">💾 Lưu bản nháp</button>
            <button class="ss-admin-btn ss-admin-green"
              onclick="StudyAdmin.saveAndPublish()">✓ Lưu và xuất bản</button>
            <button class="ss-admin-btn ss-admin-gray"
              onclick="StudyAdmin.cancelEdit()">Hủy tạo đề</button>
          </div>

          <p id="ssAdminMessage"
            style="font-size:13px;margin-top:12px;font-weight:700"></p>
        </div>

        <div class="ss-admin-card">
          <h2 style="font-size:18px;font-weight:900">Sao lưu dữ liệu</h2>
          <button class="ss-admin-btn ss-admin-green"
            onclick="StudyAdmin.exportBackup()">↓ Xuất bản sao JSON</button>

          <label class="ss-admin-btn ss-admin-gray"
            style="display:inline-block">
            ↑ Nhập bản sao JSON
            <input type="file" accept=".json,application/json"
              style="display:none"
              onchange="StudyAdmin.importBackup(event)">
          </label>
        </div>
      </div>
    `;

    document.body.appendChild(panel);

    $("ssExamGrade").addEventListener("change", updateSubjectOptions);
    $("ssQuestionType").addEventListener("change", renderQuestionForm);
    $("ssAddQuestionBtn").addEventListener("click", addQuestionFromForm);
    $("ssCancelQuestionEdit").addEventListener("click", cancelQuestionEdit);

    updateSubjectOptions();
    renderQuestionForm();
  }

  /* =====================================================
     3. CHỌN LỚP VÀ MÔN HỌC
  ===================================================== */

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

  function getSubjectLabel(value) {
    for (const grade of Object.values(SUBJECTS)) {
      const found = grade.find(item => item.value === value);
      if (found) return found.label;
    }
    return value || "";
  }

  /* =====================================================
     4. BIỂU MẪU THEO DẠNG CÂU HỎI
  ===================================================== */

  function renderQuestionForm() {
    const type = $("ssQuestionType").value;
    const host = $("ssQuestionForm");

    let html = `
      <div>
        <label><b>Nội dung câu hỏi</b></label>
        <textarea id="ssQPrompt" class="ss-admin-textarea"
          placeholder="Nhập nội dung câu hỏi..."></textarea>
      </div>
    `;

    if (type === "mcq") {
      html += `
        <div style="margin-top:12px">
          <label><b>Các phương án lựa chọn</b></label>
          ${["A","B","C","D"].map(letter => `
            <div class="ss-option-row">
              <div class="ss-option-letter">${letter}</div>
              <input id="ssOption${letter}" class="ss-admin-input"
                placeholder="Nhập phương án ${letter}">
            </div>
          `).join("")}
        </div>
        <div style="margin-top:12px">
          <label><b>Đáp án đúng</b></label>
          <select id="ssCorrectAnswer" class="ss-admin-select">
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
            <option value="D">D</option>
          </select>
        </div>
      `;
    }

    if (type === "tf") {
      html += `
        <div style="margin-top:12px">
          <label><b>Các nhận định và đáp án</b></label>
          ${["a","b","c","d"].map(letter => `
            <div class="ss-question-card">
              <b>Ý ${letter})</b>
              <input id="ssTFText${letter}" class="ss-admin-input"
                placeholder="Nhập nội dung ý ${letter}">
              <select id="ssTFAnswer${letter}" class="ss-admin-select">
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
          <input id="ssShortAnswer" class="ss-admin-input"
            placeholder="Nhập đáp án chính xác">
        </div>
        <div style="margin-top:12px">
          <label><b>Đáp án khác được chấp nhận</b></label>
          <textarea id="ssShortAlternatives" class="ss-admin-textarea"
            placeholder="Mỗi đáp án thay thế viết trên một dòng"></textarea>
        </div>
      `;
    }

    if (type === "essay") {
      html += `
        <div style="margin-top:12px">
          <label><b>Đáp án / bài làm tham khảo</b></label>
          <textarea id="ssEssayAnswer" class="ss-admin-textarea"
            placeholder="Nhập nội dung tham khảo..."></textarea>
        </div>
        <div style="margin-top:12px">
          <label><b>Thang điểm và tiêu chí chấm (rubric)</b></label>
          <textarea id="ssEssayRubric" class="ss-admin-textarea"
            placeholder="Ví dụ:
- Ý 1: 1 điểm
- Ý 2: 1 điểm
- Diễn đạt: 0,5 điểm"></textarea>
        </div>
      `;
    }

    html += `
      <div style="margin-top:12px">
        <label><b>Số điểm</b></label>
        <input id="ssQPoints" type="number" min="0.1" step="0.1"
          value="1" class="ss-admin-input">
      </div>
    `;

    host.innerHTML = html;
  }

  /* =====================================================
     5. THÊM / SỬA CÂU HỎI
  ===================================================== */

  function addQuestionFromForm() {
    try {
      const type = $("ssQuestionType").value;
      const prompt = $("ssQPrompt").value.trim();
      const points = Number($("ssQPoints").value);

      if (!prompt) throw new Error("Em chưa nhập nội dung câu hỏi.");
      if (!Number.isFinite(points) || points <= 0) {
        throw new Error("Số điểm phải lớn hơn 0.");
      }

      const id = editingQuestionIndex !== null
        ? questionList[editingQuestionIndex].id
        : "q_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);

      let question = {
        id,
        type,
        prompt,
        points
      };

      if (type === "mcq") {
        const options = ["A","B","C","D"].map(letter =>
          $("ssOption" + letter).value.trim()
        );

        if (options.some(option => !option)) {
          throw new Error("Hãy nhập đủ 4 phương án A, B, C, D.");
        }

        question.options = options;
        answerData[id] = $("ssCorrectAnswer").value;
        delete rubricData[id];
      }

      if (type === "tf") {
        const statements = [];
        const answers = {};

        ["a","b","c","d"].forEach(letter => {
          const text = $("ssTFText" + letter).value.trim();

          if (text) {
            statements.push({
              id: letter,
              text
            });
            answers[letter] =
              $("ssTFAnswer" + letter).value === "true";
          }
        });

        if (statements.length < 2) {
          throw new Error("Dạng Đúng/Sai cần ít nhất 2 nhận định.");
        }

        question.statements = statements;
        answerData[id] = answers;
        delete rubricData[id];
      }

      if (type === "short") {
        const answer = $("ssShortAnswer").value.trim();

        if (!answer) throw new Error("Hãy nhập đáp án chuẩn.");

        const alternatives = $("ssShortAlternatives").value
          .split("\n")
          .map(value => value.trim())
          .filter(Boolean);

        answerData[id] = {
          answer,
          accepted: alternatives
        };
        delete rubricData[id];
      }

      if (type === "essay") {
        const reference = $("ssEssayAnswer").value.trim();
        const rubric = $("ssEssayRubric").value.trim();

        if (!rubric) {
          throw new Error("Hãy nhập thang điểm hoặc tiêu chí chấm.");
        }

        answerData[id] = reference;
        rubricData[id] = rubric;
      }

      if (editingQuestionIndex !== null) {
        questionList[editingQuestionIndex] = question;
        editingQuestionIndex = null;
      } else {
        questionList.push(question);
      }

      renderQuestionList();
      resetQuestionForm();

      $("ssAdminMessage").textContent = "Đã thêm câu hỏi vào đề.";
      $("ssAdminMessage").style.color = "#059669";

    } catch (error) {
      alert(error.message);
    }
  }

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

  function renderQuestionList() {
    const host = $("ssQuestionList");
    if (!host) return;

    if (!questionList.length) {
      host.innerHTML = `
        <div class="ss-admin-note">
          Chưa có câu hỏi nào. Hãy chọn dạng câu hỏi và thêm câu đầu tiên.
        </div>`;
      return;
    }

    host.innerHTML = questionList.map((question, index) => `
      <div class="ss-question-card">
        <div class="ss-question-top">
          <div>
            <span class="ss-type-badge">
              ${escapeHTML(TYPE_NAMES[question.type] || question.type)}
            </span>
            <b style="margin-left:7px">Câu ${index + 1}</b>
          </div>
          <div>
            <button class="ss-admin-btn ss-admin-primary"
              data-edit-question="${index}">Sửa</button>
            <button class="ss-admin-btn ss-admin-red"
              data-delete-question="${index}">Xóa</button>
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
  }

  function editQuestion(index) {
    const question = questionList[index];
    if (!question) return;

    editingQuestionIndex = index;
    $("ssQuestionType").value = question.type;
    renderQuestionForm();

    $("ssQPrompt").value = question.prompt || "";
    $("ssQPoints").value = question.points || 1;

    if (question.type === "mcq") {
      ["A","B","C","D"].forEach((letter, i) => {
        $("ssOption" + letter).value = question.options?.[i] || "";
      });
      $("ssCorrectAnswer").value = answerData[question.id] || "A";
    }

    if (question.type === "tf") {
      ["a","b","c","d"].forEach(letter => {
        const statement = question.statements?.find(item =>
          item.id === letter
        );
        $("ssTFText" + letter).value = statement?.text || "";
        $("ssTFAnswer" + letter).value =
          answerData[question.id]?.[letter] === false ? "false" : "true";
      });
    }

    if (question.type === "short") {
      const data = answerData[question.id];
      $("ssShortAnswer").value =
        typeof data === "string" ? data : data?.answer || "";
      $("ssShortAlternatives").value =
        Array.isArray(data?.accepted) ? data.accepted.join("\n") : "";
    }

    if (question.type === "essay") {
      $("ssEssayAnswer").value =
        typeof answerData[question.id] === "string"
          ? answerData[question.id] : "";
      $("ssEssayRubric").value = rubricData[question.id] || "";
    }

    $("ssAddQuestionBtn").textContent = "✓ Cập nhật câu hỏi";
    $("ssCancelQuestionEdit").classList.remove("ss-admin-hidden");
    $("ssQuestionForm").scrollIntoView({behavior:"smooth",block:"center"});
  }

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
    }

    renderQuestionList();
  }

  /* =====================================================
     6. KIỂM TRA QUYỀN ADMIN
  ===================================================== */

  async function checkAdmin(user) {
    if (!user) {
      isAdmin = false;
      currentUser = null;
      updateButton();
      return;
    }

    currentUser = user;

    try {
      const doc = await db.collection("admins").doc(user.uid).get();
      isAdmin = doc.exists;
    } catch (error) {
      console.error("Không thể xác minh Admin:", error);
      isAdmin = false;
    }

    updateButton();
  }

  function updateButton() {
    const button = $("ssAdminButton");
    if (button) button.style.display = isAdmin ? "block" : "none";
  }

  /* =====================================================
     7. TẢI VÀ HIỂN THỊ DANH SÁCH ĐỀ
  ===================================================== */

  async function loadExams() {
    if (!isAdmin) return;

    const host = $("ssAdminExamList");
    if (host) host.textContent = "Đang tải dữ liệu...";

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
      console.error(error);
      if (host) {
        host.textContent =
          "Không tải được đề. Hãy kiểm tra Firestore Rules.";
      }
    }
  }

  function renderExams() {
    const host = $("ssAdminExamList");
    const count = $("ssAdminExamCount");
    if (!host) return;

    if (count) count.textContent = exams.length;

    if (!exams.length) {
      host.innerHTML = `
        <div style="padding:20px;text-align:center;color:#94a3b8">
          Chưa có đề thi. Hãy tạo đề đầu tiên!
        </div>`;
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
            data-action="edit" data-id="${escapeHTML(exam.id)}">Sửa</button>
          <button class="ss-admin-btn ss-admin-gray"
            data-action="duplicate" data-id="${escapeHTML(exam.id)}">Nhân bản</button>
          <button class="ss-admin-btn ss-admin-green"
            data-action="print" data-id="${escapeHTML(exam.id)}">In đề</button>
          <button class="ss-admin-btn ss-admin-green"
            data-action="key" data-id="${escapeHTML(exam.id)}">In đáp án</button>
          <button class="ss-admin-btn ss-admin-red"
            data-action="delete" data-id="${escapeHTML(exam.id)}">Xóa</button>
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

  /* =====================================================
     8. TẠO ĐỀ MỚI
  ===================================================== */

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

    $("ssAdminEditor").scrollIntoView({behavior:"smooth"});
  }

  /* =====================================================
     9. CHỈNH SỬA ĐỀ CŨ
  ===================================================== */

  async function editExam(id) {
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
        ? JSON.parse(JSON.stringify(exam.questions)) : [];
      answerData = {...(keys.answers || {})};
      rubricData = {...(keys.rubrics || {})};
      editingQuestionIndex = null;

      $("ssAdminEditorTitle").textContent = "Chỉnh sửa đề thi";
      $("ssExamTitle").value = exam.title || "";
      $("ssExamGrade").value = String(exam.grade || "9");
      updateSubjectOptions();
      $("ssExamSubject").value = exam.subject || "khtn9";

      resetQuestionForm();
      renderQuestionList();

      $("ssAdminMessage").textContent = "";
      $("ssAdminEditor").style.display = "block";
      $("ssAdminEditor").scrollIntoView({behavior:"smooth"});

    } catch (error) {
      alert("Không thể mở đề: " + error.message);
    }
  }

  /* =====================================================
     10. LƯU / XUẤT BẢN
  ===================================================== */

  async function saveExam(publish = false) {
    if (!isAdmin || !currentUser) {
      alert("Không có quyền Admin.");
      return;
    }

    const message = $("ssAdminMessage");

    try {
      const title = $("ssExamTitle").value.trim();
      const grade = $("ssExamGrade").value;
      const subject = $("ssExamSubject").value;

      if (!title) throw new Error("Em chưa nhập tên đề.");
      if (!questionList.length) {
        throw new Error("Đề thi cần có ít nhất một câu hỏi.");
      }

      if (editingQuestionIndex !== null) {
        throw new Error("Em hãy cập nhật hoặc hủy sửa câu hỏi trước khi lưu đề.");
      }

      message.textContent = "Đang lưu...";
      message.style.color = "#7c3aed";

      const id = editingId || db.collection(EXAMS).doc().id;
      const now = firebase.firestore.FieldValue.serverTimestamp();

      // Chỉ lưu nội dung câu hỏi, không lưu đáp án tại đây.
      const publicQuestions = questionList.map(question => ({
        ...question
      }));

      await db.collection(EXAMS).doc(id).set({
        title,
        subject,
        grade,
        questions: publicQuestions,
        status: publish ? "published" : "draft",
        updatedAt: now,
        createdBy: currentUser.uid
      }, {merge:true});

      // Đáp án và rubric được lưu riêng.
      await db.collection(KEYS).doc(id).set({
        answers: {...answerData},
        rubrics: {...rubricData},
        updatedAt: now
      }, {merge:true});

      editingId = id;
      message.textContent = publish
        ? "✓ Đã lưu và xuất bản đề thành công!"
        : "✓ Đã lưu đề ở trạng thái bản nháp.";

      message.style.color = "#059669";

      await loadExams();

    } catch (error) {
      console.error("Lỗi lưu đề:", error);
      message.textContent = "Không thể lưu: " + error.message;
      message.style.color = "#e11d48";
    }
  }

  function cancelEdit() {
    editingId = null;
    questionList = [];
    answerData = {};
    rubricData = {};
    editingQuestionIndex = null;
    $("ssAdminEditor").style.display = "none";
  }

  /* =====================================================
     11. NHÂN BẢN / XÓA
  ===================================================== */

  async function duplicateExam(id) {
    const exam = exams.find(item => item.id === id);
    if (!exam) return;

    try {
      const keyDoc = await db.collection(KEYS).doc(id).get();
      if (!keyDoc.exists) throw new Error("Thiếu đáp án.");

      const copy = {...exam};
      delete copy.id;

      copy.title = exam.title + " (Bản sao)";
      copy.status = "draft";
      copy.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

      const newRef = await db.collection(EXAMS).add(copy);

      const keyCopy = {...keyDoc.data()};
      keyCopy.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

      await db.collection(KEYS).doc(newRef.id).set(keyCopy);

      await loadExams();
      alert("Đã nhân bản đề thi.");
    } catch (error) {
      alert("Không thể nhân bản: " + error.message);
    }
  }

  async function deleteExam(id) {
    if (!confirm("Xóa đề thi này và đáp án đi kèm?")) return;

    try {
      await db.collection(EXAMS).doc(id).delete();
      await db.collection(KEYS).doc(id).delete();
      await loadExams();
    } catch (error) {
      alert("Không thể xóa: " + error.message);
    }
  }

  /* =====================================================
     12. IN ĐỀ / IN ĐÁP ÁN
  ===================================================== */

  async function printDocument(id, showAnswers) {
    try {
      const exam = exams.find(item => item.id === id);
      if (!exam) throw new Error("Không tìm thấy đề.");

      let keys = {answers:{},rubrics:{}};

      if (showAnswers) {
        const snap = await db.collection(KEYS).doc(id).get();
        if (!snap.exists) throw new Error("Không tìm thấy đáp án.");
        keys = snap.data();
      }

      const content = (exam.questions || []).map((q, index) => {
        let detail = "";

        if (q.type === "mcq") {
          detail = `<ol type="A">${(q.options || []).map(option =>
            `<li>${escapeHTML(option)}</li>`).join("")}</ol>`;
        }

        if (q.type === "tf") {
          detail = `<ul>${(q.statements || []).map(item =>
            `<li>${escapeHTML(item.id)}. ${escapeHTML(item.text)}</li>`
          ).join("")}</ul>`;
        }

        if (q.type === "short") {
          detail = `<p>Trả lời: ................................................</p>`;
        }

        if (q.type === "essay") {
          detail = `<p style="min-height:100px">........................................................................</p>`;
        }

        let answer = "";

        if (showAnswers) {
          const value = keys.answers?.[q.id];
          answer = `
            <p><b>Đáp án:</b> ${escapeHTML(
              typeof value === "object" ? JSON.stringify(value) : value ?? "Chưa có"
            )}</p>
            ${keys.rubrics?.[q.id]
              ? `<p><b>Rubric:</b> ${escapeHTML(keys.rubrics[q.id])}</p>`
              : ""}
          `;
        }

        return `
          <article style="margin:20px 0;break-inside:avoid">
            <b>Câu ${index + 1} (${escapeHTML(TYPE_NAMES[q.type] || q.type)} — ${escapeHTML(q.points)} điểm).</b>
            <p>${escapeHTML(q.prompt)}</p>
            ${detail}
            ${answer}
          </article>`;
      }).join("");

      const win = window.open("", "_blank");
      if (!win) throw new Error("Trình duyệt đã chặn cửa sổ in.");

      win.document.write(`
        <!DOCTYPE html>
        <html lang="vi">
        <head>
          <meta charset="UTF-8">
          <title>${escapeHTML(exam.title)}</title>
          <style>
            body{font-family:Arial,sans-serif;max-width:800px;
              margin:35px auto;padding:0 20px;color:#111;line-height:1.7}
            h1{text-align:center;font-size:22px}
            li{margin:5px 0}
            @media print{button{display:none}}
          </style>
        </head>
        <body>
          <h1>${escapeHTML(exam.title)}</h1>
          <p style="text-align:center">
            ${escapeHTML(getSubjectLabel(exam.subject))} • Lớp ${escapeHTML(exam.grade)}
          </p>
          ${content}
          <button onclick="window.print()">In / Save as PDF</button>
        </body>
        </html>
      `);

      win.document.close();

    } catch (error) {
      alert(error.message);
    }
  }

  /* =====================================================
     13. SAO LƯU / KHÔI PHỤC
  ===================================================== */

  async function exportBackup() {
    try {
      const output = [];

      for (const exam of exams) {
        const snap = await db.collection(KEYS).doc(exam.id).get();

        output.push({
          exam,
          answerKey: snap.exists ? snap.data() : null
        });
      }

      const blob = new Blob(
        [JSON.stringify(output, null, 2)],
        {type:"application/json"}
      );

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "study-studio-backup.json";
      a.click();
      URL.revokeObjectURL(url);

    } catch (error) {
      alert("Không thể sao lưu: " + error.message);
    }
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const data = JSON.parse(await file.text());

      if (!Array.isArray(data)) {
        throw new Error("Tệp sao lưu không đúng định dạng.");
      }

      for (const item of data) {
        if (!item.exam || !item.answerKey) continue;

        const id = db.collection(EXAMS).doc().id;
        const exam = {...item.exam};
        delete exam.id;

        exam.status = "draft";
        exam.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

        await db.collection(EXAMS).doc(id).set(exam);
        await db.collection(KEYS).doc(id).set(item.answerKey);
      }

      await loadExams();
      alert("Đã nhập bản sao lưu. Các đề được nhập ở trạng thái bản nháp.");

    } catch (error) {
      alert("Không thể nhập: " + error.message);
    }

    event.target.value = "";
  }

  /* =====================================================
     14. PUBLIC API
  ===================================================== */

  function openDashboard() {
    if (!isAdmin) return;
    $("ssAdminPanel").classList.add("ss-open");
    loadExams();
  }

  function closeDashboard() {
    $("ssAdminPanel").classList.remove("ss-open");
  }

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

  /* =====================================================
     15. KHỞI ĐỘNG
  ===================================================== */

  function init() {
    addStyles();
    createPanel();
    auth.onAuthStateChanged(checkAdmin);

    console.log("Study Studio: Admin Dashboard v2.0 ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

})();
