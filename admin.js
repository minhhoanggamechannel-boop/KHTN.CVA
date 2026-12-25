/* =========================================================
   STUDY STUDIO — ADMIN DASHBOARD
   Version 1.0
   Collections:
   - examSets       : nội dung đề
   - examAnswerKeys : đáp án + rubric (Admin only)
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

  const EXAMS = "examSets";
  const KEYS = "examAnswerKeys";

  /* ---------- GIAO DIỆN ---------- */

  function addStyles() {
    if ($("ssAdminStyles")) return;

    const style = document.createElement("style");
    style.id = "ssAdminStyles";

    style.textContent = `
      #ssAdminButton {
        position:fixed;right:22px;bottom:22px;z-index:900;
        border:0;border-radius:18px;padding:14px 20px;
        background:linear-gradient(135deg,#8b5cf6,#10b981);
        color:white;font-weight:800;box-shadow:0 8px 25px #8b5cf655;
        cursor:pointer;display:none;
      }

      #ssAdminPanel {
        position:fixed;inset:0;z-index:950;
        background:#f7f5ff;display:none;overflow:auto;
        padding:22px;
      }

      #ssAdminPanel.ss-open { display:block; }

      .ss-admin-wrap {max-width:1100px;margin:auto}
      .ss-admin-card {
        background:white;border:1px solid #e9e5f5;
        border-radius:22px;padding:20px;margin:14px 0;
        box-shadow:0 5px 20px #312e8110;
      }

      .ss-admin-grid {
        display:grid;grid-template-columns:repeat(2,minmax(0,1fr));
        gap:14px;
      }

      .ss-admin-input,.ss-admin-textarea,.ss-admin-select {
        width:100%;border:1px solid #ddd6fe;border-radius:12px;
        padding:11px 13px;background:white;outline:none;
        font:inherit;margin-top:6px;
      }

      .ss-admin-textarea {
        min-height:180px;resize:vertical;
        font-family:monospace;font-size:12px;
      }

      .ss-admin-input:focus,.ss-admin-textarea:focus {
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

      .ss-admin-exam {
        display:flex;align-items:center;justify-content:space-between;
        gap:12px;flex-wrap:wrap;border:1px solid #ede9fe;
        border-radius:15px;padding:14px;margin:10px 0;
      }

      .ss-admin-status {
        display:inline-block;border-radius:99px;padding:4px 10px;
        background:#f1f5f9;font-size:11px;font-weight:800;
      }

      .ss-admin-status.published {
        background:#d1fae5;color:#047857;
      }

      .ss-admin-note {
        background:#f5f3ff;color:#6d28d9;padding:13px;
        border-radius:13px;font-size:12px;line-height:1.7;
      }

      @media(max-width:700px) {
        #ssAdminPanel {padding:12px}
        .ss-admin-grid {grid-template-columns:1fr}
      }
    `;

    document.head.appendChild(style);
  }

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
            onclick="StudyAdmin.close()">
            Đóng ✕
          </button>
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
          Không đặt đáp án hoặc rubric trong tài liệu đề công khai.
        </div>

        <div class="ss-admin-card">
          <div style="display:flex;justify-content:space-between;
            gap:10px;flex-wrap:wrap;align-items:center">
            <h2 style="font-weight:900;font-size:19px">
              Danh sách đề thi
            </h2>

            <button class="ss-admin-btn ss-admin-primary"
              onclick="StudyAdmin.newExam()">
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
            style="font-size:20px;font-weight:900;margin-bottom:15px">
            Tạo đề thi
          </h2>

          <label>Tên đề thi</label>
          <input id="ssExamTitle" class="ss-admin-input"
            placeholder="Ví dụ: Đề kiểm tra KHTN 9 - Đề 1">

          <div class="ss-admin-grid" style="margin-top:12px">
            <div>
              <label>Môn học</label>
              <select id="ssExamSubject" class="ss-admin-select">
                <option value="khtn9">Khoa học tự nhiên 9</option>
                <option value="history9">Lịch sử 9</option>
                <option value="geography9">Địa lí 9</option>
              </select>
            </div>

            <div>
              <label>Khối lớp</label>
              <select id="ssExamGrade" class="ss-admin-select">
                <option value="9">Lớp 9</option>
                <option value="4">Lớp 4</option>
              </select>
            </div>
          </div>

          <div style="margin-top:15px">
            <label>Nội dung câu hỏi (JSON)</label>
            <textarea id="ssExamQuestions"
              class="ss-admin-textarea"
              placeholder="Nhập danh sách câu hỏi dạng JSON"></textarea>
          </div>

          <div style="margin-top:15px">
            <label>Đáp án và rubric (JSON — chỉ Admin)</label>
            <textarea id="ssExamKeys"
              class="ss-admin-textarea"
              placeholder="Nhập đáp án và thang điểm dạng JSON"></textarea>
          </div>

          <div class="ss-admin-note" style="margin-top:12px">
            Dữ liệu câu hỏi và đáp án phải là JSON hợp lệ.
            Đáp án được lưu riêng, không công khai cho học sinh.
          </div>

          <div style="margin-top:16px">
            <button class="ss-admin-btn ss-admin-primary"
              onclick="StudyAdmin.saveExam()">
              💾 Lưu đề
            </button>

            <button class="ss-admin-btn ss-admin-green"
              onclick="StudyAdmin.saveAndPublish()">
              ✓ Lưu và xuất bản
            </button>

            <button class="ss-admin-btn ss-admin-gray"
              onclick="StudyAdmin.cancelEdit()">
              Hủy
            </button>
          </div>

          <p id="ssAdminMessage"
            style="font-size:12px;margin-top:12px"></p>
        </div>

        <div class="ss-admin-card">
          <h2 style="font-size:18px;font-weight:900">
            Sao lưu dữ liệu
          </h2>

          <button class="ss-admin-btn ss-admin-green"
            onclick="StudyAdmin.exportBackup()">
            ↓ Xuất bản sao JSON
          </button>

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
  }

  /* ---------- KIỂM TRA QUYỀN ADMIN ---------- */

  async function checkAdmin(user) {
    if (!user) {
      isAdmin = false;
      currentUser = null;
      updateButton();
      return;
    }

    currentUser = user;

    try {
      const doc = await db.collection("admins")
        .doc(user.uid).get();

      isAdmin = doc.exists;
    } catch (error) {
      console.error("Không thể xác minh Admin:", error);
      isAdmin = false;
    }

    updateButton();
  }

  function updateButton() {
    const button = $("ssAdminButton");
    if (button) {
      button.style.display = isAdmin ? "block" : "none";
    }
  }

  /* ---------- TẢI DANH SÁCH ĐỀ ---------- */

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
            ${escapeHTML(exam.subject || "")}
            • Lớp ${escapeHTML(exam.grade || "")}
          </div>
          <span class="ss-admin-status
            ${exam.status === "published" ? "published" : ""}">
            ${exam.status === "published" ? "Đã xuất bản" : "Bản nháp"}
          </span>
        </div>

        <div>
          <button class="ss-admin-btn ss-admin-primary"
            onclick="StudyAdmin.editExam('${exam.id}')">
            Sửa
          </button>

          <button class="ss-admin-btn ss-admin-gray"
            onclick="StudyAdmin.duplicateExam('${exam.id}')">
            Nhân bản
          </button>

          <button class="ss-admin-btn ss-admin-green"
            onclick="StudyAdmin.printExam('${exam.id}')">
            In đề
          </button>

          <button class="ss-admin-btn ss-admin-green"
            onclick="StudyAdmin.printKey('${exam.id}')">
            In đáp án
          </button>

          <button class="ss-admin-btn ss-admin-red"
            onclick="StudyAdmin.deleteExam('${exam.id}')">
            Xóa
          </button>
        </div>
      </div>
    `).join("");
  }

  /* ---------- TẠO / SỬA ĐỀ ---------- */

  function newExam() {
    editingId = null;

    $("ssAdminEditorTitle").textContent = "Tạo đề thi mới";
    $("ssExamTitle").value = "";
    $("ssExamSubject").value = "khtn9";
    $("ssExamGrade").value = "9";

    $("ssExamQuestions").value = JSON.stringify({
      questions: [
        {
          id: "q1",
          type: "mcq",
          prompt: "Nhập nội dung câu hỏi",
          options: ["A", "B", "C", "D"],
          points: 1
        }
      ]
    }, null, 2);

    $("ssExamKeys").value = JSON.stringify({
      answers: {
        q1: "A"
      },
      rubrics: {}
    }, null, 2);

    $("ssAdminEditor").style.display = "block";
    $("ssAdminMessage").textContent = "";
    $("ssAdminEditor").scrollIntoView({behavior:"smooth"});
  }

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

      $("ssAdminEditorTitle").textContent = "Chỉnh sửa đề thi";
      $("ssExamTitle").value = exam.title || "";
      $("ssExamSubject").value = exam.subject || "khtn9";
      $("ssExamGrade").value = String(exam.grade || "9");

      $("ssExamQuestions").value = JSON.stringify({
        questions: exam.questions || []
      }, null, 2);

      $("ssExamKeys").value = JSON.stringify(keys, null, 2);

      $("ssAdminEditor").style.display = "block";
      $("ssAdminMessage").textContent = "";
      $("ssAdminEditor").scrollIntoView({behavior:"smooth"});
    } catch (error) {
      alert("Không thể mở đề: " + error.message);
    }
  }

  function readEditor() {
    const title = $("ssExamTitle").value.trim();

    if (!title) {
      throw new Error("Em chưa nhập tên đề.");
    }

    let questionData;
    let keyData;

    try {
      questionData = JSON.parse($("ssExamQuestions").value);
      keyData = JSON.parse($("ssExamKeys").value);
    } catch {
      throw new Error("JSON chưa hợp lệ. Hãy kiểm tra dấu ngoặc và dấu phẩy.");
    }

    if (!Array.isArray(questionData.questions)) {
      throw new Error('Phần câu hỏi cần có dạng {"questions": []}.');
    }

    if (!keyData || typeof keyData !== "object") {
      throw new Error("Dữ liệu đáp án không hợp lệ.");
    }

    return {
      title,
      subject: $("ssExamSubject").value,
      grade: $("ssExamGrade").value,
      questions: questionData.questions,
      keyData
    };
  }

  async function saveExam(publish = false) {
    if (!isAdmin || !currentUser) {
      alert("Không có quyền Admin.");
      return;
    }

    const message = $("ssAdminMessage");

    try {
      const data = readEditor();

      message.textContent = "Đang lưu...";

      const id = editingId ||
        db.collection(EXAMS).doc().id;

      const now = firebase.firestore.FieldValue.serverTimestamp();

      await db.collection(EXAMS).doc(id).set({
        title: data.title,
        subject: data.subject,
        grade: data.grade,
        questions: data.questions,
        status: publish ? "published" : "draft",
        updatedAt: now,
        createdBy: currentUser.uid
      }, { merge: true });

      await db.collection(KEYS).doc(id).set({
        answers: data.keyData.answers || {},
        rubrics: data.keyData.rubrics || {},
        updatedAt: now
      }, { merge: true });

      editingId = id;
      message.textContent = "Đã lưu đề thành công!";

      await loadExams();
    } catch (error) {
      console.error(error);
      message.textContent = error.message;
    }
  }

  function cancelEdit() {
    editingId = null;
    $("ssAdminEditor").style.display = "none";
  }

  /* ---------- NHÂN BẢN / XÓA ---------- */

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

      await db.collection(KEYS).doc(newRef.id).set({
        ...keyDoc.data(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });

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

  /* ---------- IN / LƯU PDF ---------- */

  async function printDocument(id, showAnswers) {
    try {
      const exam = exams.find(item => item.id === id);
      if (!exam) throw new Error("Không tìm thấy đề.");

      let keys = {};

      if (showAnswers) {
        const snap = await db.collection(KEYS).doc(id).get();
        if (!snap.exists) throw new Error("Không tìm thấy đáp án.");
        keys = snap.data();
      }

      const questions = exam.questions || [];

      const content = questions.map((q, index) => {
        const options = Array.isArray(q.options)
          ? `<ol type="A">${q.options.map(v =>
              `<li>${escapeHTML(v)}</li>`).join("")}</ol>`
          : "";

        const answer = showAnswers
          ? `<p><b>Đáp án:</b> ${
              escapeHTML(keys.answers?.[q.id] ?? "Chưa có")
            }</p>`
          : "";

        return `
          <article style="margin:20px 0;break-inside:avoid">
            <b>Câu ${index + 1}.</b>
            ${escapeHTML(q.prompt || "")}
            ${options}
            ${answer}
          </article>`;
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
            body{font-family:Arial,sans-serif;max-width:800px;
              margin:35px auto;padding:0 20px;color:#111;line-height:1.7}
            h1{text-align:center;font-size:22px}
            li{margin:4px 0}
            @media print{button{display:none}}
          </style>
        </head>
        <body>
          <h1>${escapeHTML(exam.title)}</h1>
          <p style="text-align:center">
            ${escapeHTML(exam.subject)} • Lớp ${escapeHTML(exam.grade)}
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

  /* ---------- BACKUP ---------- */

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

  /* ---------- PUBLIC API ---------- */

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

  /* ---------- KHỞI TẠO ---------- */

  function init() {
    addStyles();
    createPanel();

    auth.onAuthStateChanged(checkAdmin);

    console.log("Study Studio: Admin module ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
