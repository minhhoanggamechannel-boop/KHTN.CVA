/* =========================================================
   STUDY STUDIO — TEACHER CENTER
   Version 1.0

   - Teacher-only access: admins/{uid}
   - Create student accounts through API
   - View submitted attempts
   - Compare answers with reference text
   - Save private grading draft
   - Publish result to one student and one attempt
========================================================= */

"use strict";

(() => {
  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) {
    console.error("Teacher Center: Firebase chưa sẵn sàng.");
    return;
  }

  const $ = id => document.getElementById(id);

  let isTeacher = false;
  let teacherUser = null;
  let attempts = [];
  let activeAttempt = null;
  let activeExam = null;
  let activeProfile = null;
  let lastAnalysis = {};

  const SUBJECTS = {
    math4: "Toán 4",
    vietnamese4: "Tiếng Việt 4",
    english4: "Tiếng Anh 4",
    science4: "Khoa học 4",
    historyGeography4: "Lịch sử và Địa lí 4",
    khtn9: "Khoa học tự nhiên 9",
    history9: "Lịch sử 9",
    geography9: "Địa lí 9"
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function notify(message) {
    if (typeof window.showToast === "function") {
      window.showToast(message);
    } else {
      alert(message);
    }
  }

  function serverTimestamp() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function answerToText(value) {
    if (value === null || value === undefined) return "Chưa trả lời";

    if (typeof value === "object") {
      return Object.entries(value)
        .map(([key, item]) => {
          if (item === true) return `${key}: Đúng`;
          if (item === false) return `${key}: Sai`;
          return `${key}: ${item ?? "Chưa trả lời"}`;
        })
        .join("\n");
    }

    return String(value);
  }

  function normalizeWords(value) {
    return String(value ?? "")
      .toLocaleLowerCase("vi")
      .normalize("NFC")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  // So khớp theo số lần xuất hiện của từng từ.
  // Đây là phép so khớp từ, không phải hiểu ngữ nghĩa.
  function compareText(studentText, referenceText) {
    const studentWords = normalizeWords(studentText);
    const referenceWords = normalizeWords(referenceText);

    const remaining = new Map();

    for (const word of referenceWords) {
      remaining.set(word, (remaining.get(word) || 0) + 1);
    }

    const matched = [];
    const extra = [];

    for (const word of studentWords) {
      const count = remaining.get(word) || 0;

      if (count > 0) {
        matched.push(word);
        remaining.set(word, count - 1);
      } else {
        extra.push(word);
      }
    }

    const missing = [];

    for (const [word, count] of remaining.entries()) {
      for (let i = 0; i < count; i++) {
        missing.push(word);
      }
    }

    const precision = studentWords.length
      ? matched.length / studentWords.length
      : 0;

    const recall = referenceWords.length
      ? matched.length / referenceWords.length
      : 0;

    const percentage = precision + recall
      ? (2 * precision * recall / (precision + recall)) * 100
      : 0;

    return {
      percentage: Math.round(percentage * 10) / 10,
      matched,
      missing,
      extra,
      studentWordCount: studentWords.length,
      referenceWordCount: referenceWords.length
    };
  }

  function formatTime(value) {
    if (!value) return "Chưa rõ";

    const date = value.toDate
      ? value.toDate()
      : new Date(value);

    if (Number.isNaN(date.getTime())) return "Chưa rõ";

    return date.toLocaleString("vi-VN");
  }

  /* =======================================================
     STYLES
  ======================================================= */

  function addStyles() {
    if ($("ssTeacherStyles")) return;

    const style = document.createElement("style");
    style.id = "ssTeacherStyles";

    style.textContent = `
      #ssTeacherButton {
        position:fixed;
        right:20px;
        bottom:82px;
        z-index:99997;
        border:0;
        border-radius:15px;
        padding:13px 17px;
        background:linear-gradient(135deg,#0f766e,#0d9488);
        color:white;
        font-weight:900;
        box-shadow:0 8px 24px #0f766e33;
        cursor:pointer;
      }

      #ssTeacherPanel {
        display:none;
        position:fixed;
        inset:0;
        z-index:100001;
        overflow:auto;
        padding:14px;
        box-sizing:border-box;
        background:#111827cc;
      }

      #ssTeacherPanel .ss-tc-shell {
        max-width:1180px;
        margin:12px auto;
        padding:clamp(15px,3vw,28px);
        border-radius:24px;
        background:#fff;
        color:#1e293b;
        box-shadow:0 20px 70px #0003;
      }

      .ss-tc-btn {
        border:0;
        border-radius:12px;
        padding:11px 15px;
        background:#7564d8;
        color:white;
        font-weight:800;
        cursor:pointer;
      }

      .ss-tc-btn:disabled {
        opacity:.55;
        cursor:not-allowed;
      }

      .ss-tc-secondary {
        border:0;
        border-radius:11px;
        padding:10px 13px;
        background:#f1f5f9;
        color:#334155;
        font-weight:800;
        cursor:pointer;
      }

      .ss-tc-input {
        width:100%;
        box-sizing:border-box;
        margin-top:6px;
        padding:11px 12px;
        border:1px solid #ddd6fe;
        border-radius:11px;
        background:white;
        color:#1e293b;
        font:inherit;
      }

      .ss-tc-card {
        padding:15px;
        margin:10px 0;
        border:1px solid #e8e5f2;
        border-radius:16px;
        background:#fff;
      }

      .ss-tc-muted {
        color:#64748b;
        font-size:13px;
      }

      .ss-tc-chip {
        display:inline-block;
        padding:5px 9px;
        border-radius:20px;
        background:#f1edff;
        color:#6d28d9;
        font-size:11px;
        font-weight:900;
      }

      .ss-tc-grid {
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));
        gap:12px;
      }

      .ss-tc-analysis {
        padding:12px;
        margin-top:10px;
        border-radius:12px;
        background:#f8fafc;
        font-size:13px;
        line-height:1.7;
        overflow-wrap:anywhere;
      }

      .ss-tc-green { color:#047857; }
      .ss-tc-red { color:#be123c; }
      .ss-tc-orange { color:#c2410c; }

      @media(max-width:600px) {
        #ssTeacherButton {
          right:12px;
          bottom:78px;
          font-size:12px;
          padding:11px 12px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* =======================================================
     BUTTON AND PANEL
  ======================================================= */

  function createButton() {
    if ($("ssTeacherButton")) return;

    const button = document.createElement("button");
    button.id = "ssTeacherButton";
    button.type = "button";
    button.textContent = "📝 Trung tâm chấm bài";
    button.style.display = "none";
    button.addEventListener("click", openPanel);

    document.body.appendChild(button);
  }

  function createPanel() {
    if ($("ssTeacherPanel")) return;

    const panel = document.createElement("div");
    panel.id = "ssTeacherPanel";

    panel.innerHTML = `
      <div class="ss-tc-shell">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          flex-wrap:wrap;
          margin-bottom:20px;
        ">
          <div>
            <div style="
              color:#0f766e;
              font-size:11px;
              font-weight:900;
              letter-spacing:2px;
            ">STUDY STUDIO</div>

            <h2 style="
              margin:5px 0;
              font-size:25px;
              font-weight:900;
            ">📝 Trung tâm chấm bài</h2>

            <p class="ss-tc-muted">
              Quản lý bài nộp, chấm điểm và trả kết quả.
            </p>
          </div>

          <button id="ssTeacherClose" class="ss-tc-secondary">
            Đóng ✕
          </button>
        </div>

        <div id="ssTeacherTabs" style="
          display:flex;
                    gap:8px;
          flex-wrap:wrap;
          margin-bottom:18px;
        ">
          <button class="ss-tc-btn" data-tab="attempts">
            📥 Bài đã nộp
          </button>
          <button class="ss-tc-secondary" data-tab="students">
            👥 Tạo tài khoản học sinh
          </button>
        </div>

        <div id="ssTeacherMessage"></div>
        <div id="ssTeacherContent"></div>

      </div>
    `;

    document.body.appendChild(panel);

    $("ssTeacherClose").addEventListener("click", closePanel);

    panel.addEventListener("click", event => {
      if (event.target === panel) closePanel();
    });

    $("ssTeacherTabs").addEventListener("click", event => {
      const button = event.target.closest("[data-tab]");
      if (!button) return;

      if (button.dataset.tab === "attempts") {
        showAttempts();
      } else {
        showCreateStudent();
      }

      setActiveTab(button.dataset.tab);
    });
  }

  function setActiveTab(tab) {
    document.querySelectorAll("#ssTeacherTabs [data-tab]")
      .forEach(button => {
        const active = button.dataset.tab === tab;
        button.className = active
          ? "ss-tc-btn"
          : "ss-tc-secondary";
      });
  }

  function openPanel() {
    if (!isTeacher || !teacherUser) {
      notify("Tài khoản không có quyền giáo viên.");
      return;
    }

    createPanel();
    $("ssTeacherPanel").style.display = "block";
    document.body.style.overflow = "hidden";

    setActiveTab("attempts");
    showAttempts();
  }

  function closePanel() {
    const panel = $("ssTeacherPanel");
    if (panel) panel.style.display = "none";
    document.body.style.overflow = "";
  }

  function showMessage(message, type = "info") {
    const root = $("ssTeacherMessage");
    if (!root) return;

    const colors = {
      info: ["#e0f2fe", "#075985"],
      success: ["#dcfce7", "#166534"],
      error: ["#fee2e2", "#991b1b"]
    };

    const color = colors[type] || colors.info;

    root.innerHTML = `
      <div style="
        padding:11px 14px;
        margin-bottom:14px;
        border-radius:12px;
        background:${color[0]};
        color:${color[1]};
        font-size:13px;
        font-weight:800;
      ">${escapeHTML(message)}</div>
    `;
  }

  /* =======================================================
     CREATE STUDENT
  ======================================================= */

  function showCreateStudent() {
    $("ssTeacherContent").innerHTML = `
      <div class="ss-tc-card">
        <h3 style="font-size:19px;font-weight:900">
          👤 Tạo tài khoản học sinh
        </h3>

        <p class="ss-tc-muted" style="margin:7px 0 18px">
          Giáo viên cấp username và mật khẩu cho học sinh.
          Học sinh không tự đăng ký.
        </p>

        <form id="ssCreateStudentForm">

          <div class="ss-tc-grid">
            <label style="font-size:13px;font-weight:800">
              Họ và tên học sinh
              <input
                class="ss-tc-input"
                id="ssNewStudentName"
                required
                minlength="2"
                maxlength="60"
                placeholder="Ví dụ: Nguyễn Văn An"
              >
            </label>

            <label style="font-size:13px;font-weight:800">
              Username
              <input
                class="ss-tc-input"
                id="ssNewStudentUsername"
                required
                minlength="3"
                maxlength="20"
                pattern="[a-zA-Z0-9._\-]{3,20}"
                placeholder="Ví dụ: nguyenvana"
              >
            </label>

            <label style="font-size:13px;font-weight:800">
              Mật khẩu
              <input
                class="ss-tc-input"
                id="ssNewStudentPassword"
                type="password"
                required
                minlength="6"
                maxlength="128"
                placeholder="Ít nhất 6 ký tự"
              >
            </label>

            <label style="font-size:13px;font-weight:800">
              Khối học
              <select class="ss-tc-input" id="ssNewStudentGrade">
                <option value="9">Khối 9</option>
                <option value="4">Khối 4</option>
              </select>
            </label>
          </div>

          <button
            id="ssCreateStudentSubmit"
            type="submit"
            class="ss-tc-btn"
            style="width:100%;margin-top:16px"
          >
            ＋ Tạo tài khoản
          </button>
        </form>

        <div id="ssCreatedStudentResult"></div>
      </div>
    `;

    $("ssCreateStudentForm").addEventListener(
      "submit",
      createStudent
    );
  }

  async function createStudent(event) {
    event.preventDefault();

    const button = $("ssCreateStudentSubmit");
    const resultBox = $("ssCreatedStudentResult");

    const displayName = $("ssNewStudentName").value.trim();
    const username = $("ssNewStudentUsername").value.trim().toLowerCase();
    const password = $("ssNewStudentPassword").value;
    const grade = $("ssNewStudentGrade").value;

    try {
      button.disabled = true;
      button.textContent = "Đang tạo tài khoản...";

      const idToken = await teacherUser.getIdToken();

      const response = await fetch("/api/manage-students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({
          action: "create",
          displayName,
          username,
          password,
          grade
        })
      });

      const raw = await response.text();
      let data;

      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          `Máy chủ trả về dữ liệu không hợp lệ (${response.status}): ${raw.slice(0, 200)}`
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Không thể tạo tài khoản học sinh."
        );
      }

      resultBox.innerHTML = `
        <div class="ss-tc-card" style="
          margin-top:15px;
          background:#ecfdf5;
          border-color:#a7f3d0;
        ">
          <h4 style="font-weight:900;color:#047857">
            ✓ Tạo tài khoản thành công
          </h4>

          <p style="margin-top:8px">
            Học sinh:
            <b>${escapeHTML(data.student.displayName)}</b>
          </p>

          <p>
            Username:
            <b>${escapeHTML(data.student.username)}</b>
          </p>

          <p>
            Khối:
            <b>${escapeHTML(data.student.grade)}</b>
          </p>

          <p class="ss-tc-muted" style="margin-top:8px">
            Hãy cung cấp username và mật khẩu cho học sinh.
          </p>
        </div>
      `;

      $("ssCreateStudentForm").reset();
      notify("Đã tạo tài khoản học sinh.");

    } catch (error) {
      console.error("Create student:", error);
      showMessage(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "＋ Tạo tài khoản";
    }
  }

  /* =======================================================
     MOVE ATTEMPT TO ADMIN TRASH
  ======================================================= */

  async function moveAttemptToTrash(attemptId) {
    if (!isTeacher || !teacherUser) {
      notify("Tài khoản không có quyền thực hiện thao tác này.");
      return;
    }

    const attempt = attempts.find(item => item.id === attemptId)
      || (activeAttempt?.id === attemptId ? activeAttempt : null);

    const studentName = attempt?.studentName || "học sinh này";

    if (!confirm(
      `Chuyển bài làm của ${studentName} vào Thùng rác?\\n\\n` +
      "Bài làm và kết quả chấm sẽ được giữ lại để có thể khôi phục."
    )) return;

    try {
      await db.collection("attempts").doc(attemptId).update({
        isTrashed: true,
        trashedAt: serverTimestamp(),
        trashedBy: teacherUser.uid
      });

      if (activeAttempt?.id === attemptId) {
        activeAttempt = null;
        activeExam = null;
        activeProfile = null;
        lastAnalysis = {};
      }

      notify("Đã chuyển bài làm vào Thùng rác.");
      await showAttempts();
    } catch (error) {
      console.error("Move attempt to trash:", error);
      showMessage(
        "Không thể chuyển bài vào Thùng rác: " + error.message,
        "error"
      );
    }
  }

  /* =======================================================
     LOAD SUBMITTED ATTEMPTS
  ======================================================= */

  async function showAttempts() {
    const root = $("ssTeacherContent");

    root.innerHTML = `
      <div class="ss-tc-card">
        <p class="ss-tc-muted">Đang tải bài học sinh đã nộp...</p>
      </div>
    `;

    try {
      const snapshot = await db.collection("attempts")
        .where("status", "==", "submitted")
        .get();

      const allAttempts = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(attempt => attempt.isTrashed !== true);

      const pending = [];

      for (const attempt of allAttempts) {
        const returned = await db
          .collection("returnedResults")
          .doc(attempt.id)
          .get();

        if (!returned.exists) pending.push(attempt);
      }

      attempts = pending;

      renderAttemptList();

    } catch (error) {
      console.error("Load attempts:", error);

      root.innerHTML = `
        <div class="ss-tc-card" style="color:#be123c">
                  Không tải được bài nộp: ${escapeHTML(error.message)}
        </div>
      `;
    }
  }

  function renderAttemptList() {
    const root = $("ssTeacherContent");

    if (!attempts.length) {
      root.innerHTML = `
        <div class="ss-tc-card" style="text-align:center;padding:35px">
          <div style="font-size:38px">🎉</div>
          <h3 style="font-weight:900;margin-top:10px">
            Không còn bài chờ chấm
          </h3>
          <p class="ss-tc-muted" style="margin-top:6px">
            Bài nộp mới sẽ xuất hiện tại đây.
          </p>
          <button id="ssRefreshAttempts" class="ss-tc-secondary"
            style="margin-top:15px">↻ Tải lại</button>
        </div>
      `;

      $("ssRefreshAttempts").addEventListener("click", showAttempts);
      return;
    }

    root.innerHTML = `
      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        flex-wrap:wrap;
        gap:10px;
        margin-bottom:12px;
      ">
        <h3 style="font-size:18px;font-weight:900">
          📥 Bài đang chờ chấm (${attempts.length})
        </h3>
        <button id="ssRefreshAttempts" class="ss-tc-secondary">
          ↻ Tải lại
        </button>
      </div>

      ${attempts.map((attempt, index) => `
        <article class="ss-tc-card">
          <div style="
            display:flex;
            justify-content:space-between;
            align-items:flex-start;
            gap:12px;
            flex-wrap:wrap;
          ">
            <div style="flex:1;min-width:190px">
              <h4 style="font-weight:900">
                ${escapeHTML(attempt.studentName || "Học sinh")}
              </h4>

              <p class="ss-tc-muted" style="margin-top:5px">
                ${escapeHTML(attempt.examTitle || "Bài kiểm tra")}
              </p>

              <p class="ss-tc-muted" style="margin-top:4px">
                Khối ${escapeHTML(attempt.grade || "")}
                · ${escapeHTML(SUBJECTS[attempt.subject] || attempt.subject || "")}
              </p>

              <p class="ss-tc-muted" style="margin-top:4px">
                Nộp lúc: ${escapeHTML(formatTime(attempt.submittedAt))}
              </p>
            </div>

            <span class="ss-tc-chip">CHỜ CHẤM</span>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
            <button
              class="ss-tc-btn"
              data-open-attempt="${escapeHTML(attempt.id)}"
            >
              Mở bài làm →
            </button>
            <button
              class="ss-tc-secondary"
              style="background:#fff1f2;color:#be123c"
              data-trash-attempt="${escapeHTML(attempt.id)}"
            >
              🗑️ Xóa bài
            </button>
          </div>
        </article>
      `).join("")}
    `;

    $("ssRefreshAttempts").addEventListener("click", showAttempts);

    root.querySelectorAll("[data-open-attempt]").forEach(button => {
      button.addEventListener("click", () => {
        openAttempt(button.dataset.openAttempt);
      });
    });

    root.querySelectorAll("[data-trash-attempt]").forEach(button => {
      button.addEventListener("click", () => {
        moveAttemptToTrash(button.dataset.trashAttempt);
      });
    });
  }

  /* =======================================================
     OPEN ONE ATTEMPT
  ======================================================= */

  async function openAttempt(attemptId) {
    const root = $("ssTeacherContent");

    root.innerHTML = `
      <div class="ss-tc-card">Đang mở bài làm...</div>
    `;

    try {
      const attemptDoc = await db
        .collection("attempts")
        .doc(attemptId)
        .get();

      if (!attemptDoc.exists) {
        throw new Error("Không tìm thấy bài nộp.");
      }

      activeAttempt = {
        id: attemptDoc.id,
        ...attemptDoc.data()
      };

      const [examDoc, profileDoc, reviewDoc] = await Promise.all([
        db.collection("examSets").doc(activeAttempt.examId).get(),
        db.collection("profiles").doc(activeAttempt.studentId).get(),
        db.collection("teacherReviews").doc(attemptId).get()
      ]);

      activeExam = examDoc.exists ? examDoc.data() : null;
      activeProfile = profileDoc.exists ? profileDoc.data() : null;

      if (!activeExam) {
        throw new Error("Không tìm thấy đề thi gốc.");
      }

      const savedReview = reviewDoc.exists
        ? reviewDoc.data()
        : null;

      lastAnalysis = savedReview?.analysis || {};

      renderGrading(savedReview);

    } catch (error) {
      console.error("Open attempt:", error);

      root.innerHTML = `
        <div class="ss-tc-card" style="color:#be123c">
          ${escapeHTML(error.message)}
          <button id="ssBackAttemptList" class="ss-tc-secondary"
            style="display:block;margin-top:12px">← Quay lại</button>
        </div>
      `;

      $("ssBackAttemptList").addEventListener("click", showAttempts);
    }
  }

  /* =======================================================
     GRADING SCREEN
  ======================================================= */

  function renderGrading(savedReview = null) {
    const root = $("ssTeacherContent");

    const studentName =
      activeAttempt.studentName ||
      activeProfile?.displayName ||
      "Học sinh";

    const username = activeProfile?.username || "";

    const questions = activeExam.questions || [];

    root.innerHTML = `
      <div style="
        display:flex;
        justify-content:space-between;
        gap:10px;
        flex-wrap:wrap;
        margin-bottom:14px;
      ">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="ssBackToAttemptList" class="ss-tc-secondary">
            ← Danh sách bài nộp
          </button>
          <button id="ssTrashActiveAttempt" class="ss-tc-secondary"
            style="background:#fff1f2;color:#be123c">
            🗑️ Xóa bài này
          </button>
        </div>

        <span class="ss-tc-chip">ĐANG CHẤM BÀI</span>
      </div>

      <div class="ss-tc-card" style="background:#f7f5ff">
        <h3 style="font-size:20px;font-weight:900">
          ${escapeHTML(activeAttempt.examTitle || activeExam.title)}
        </h3>

        <p style="margin-top:8px">
          Học sinh: <b>${escapeHTML(studentName)}</b>
          ${username ? `· Username: <b>${escapeHTML(username)}</b>` : ""}
        </p>

        <p class="ss-tc-muted" style="margin-top:5px">
          Khối ${escapeHTML(activeAttempt.grade)}
          · ${escapeHTML(SUBJECTS[activeAttempt.subject] || activeAttempt.subject)}
          · Nộp lúc ${escapeHTML(formatTime(activeAttempt.submittedAt))}
        </p>
      </div>

      <div class="ss-tc-card">
        <h3 style="font-size:18px;font-weight:900">
          📖 Bài làm và đáp án tham khảo
        </h3>

        <p class="ss-tc-muted" style="margin-top:6px">
          Nhập đáp án tham khảo cho từng câu rồi nhấn “So khớp”.
          Công cụ so sánh từ ngữ, không tự hiểu từ đồng nghĩa.
        </p>
      </div>

      <div id="ssTeacherQuestionList">
        ${questions.map((question, index) => {
          const qid = String(question.id ?? `q${index + 1}`);
          const studentAnswer = activeAttempt.answers?.[qid];
          const oldReference = savedReview?.referenceAnswers?.[qid] || "";

          return `
            <article class="ss-tc-card" data-grade-question="${escapeHTML(qid)}">
              <div style="
                display:flex;
                justify-content:space-between;
                gap:10px;
                flex-wrap:wrap;
              ">
                <b>Câu ${index + 1}</b>
                <span class="ss-tc-chip">
                  ${Number(question.points) || 0} điểm
                </span>
              </div>

              <p style="margin-top:10px;line-height:1.7;font-weight:700">
                ${escapeHTML(question.prompt || question.q || question.question || "")}
              </p>

              <div style="
                padding:12px;
                margin-top:10px;
                border-radius:12px;
                background:#f8fafc;
              ">
                <div class="ss-tc-muted" style="font-weight:900">
                  BÀI LÀM CỦA HỌC SINH
                </div>
                <pre style="
                  white-space:pre-wrap;
                  overflow-wrap:anywhere;
                  font:inherit;
                  margin:7px 0 0;
                  line-height:1.7;
                ">${escapeHTML(answerToText(studentAnswer))}</pre>
              </div>

              <label style="
                display:block;
                margin-top:13px;
                font-size:13px;
                font-weight:900;
              ">
                Đáp án tham khảo
                <textarea
                  class="ss-tc-input"
                  rows="3"
                  data-reference-answer="${escapeHTML(qid)}"
                  placeholder="Nhập đáp án tham khảo cho câu này..."
                >${escapeHTML(oldReference)}</textarea>
              </label>

              <div
                class="ss-tc-analysis"
                id="ssAnalysis_${escapeHTML(qid)}"
              >
                ${savedReview?.analysis?.[qid]
                  ? renderAnalysisHTML(savedReview.analysis[qid])
                  : "Chưa phân tích câu này."}
              </div>
            </article>
          `;
        }).join("")}
      </div>
            <div class="ss-tc-card" style="background:#f0fdfa">
        <h3 style="font-size:18px;font-weight:900">
          📊 Kết quả so khớp
        </h3>

        <button id="ssAnalyzeAll" class="ss-tc-btn"
          style="margin-top:12px">
          🔎 So khớp tất cả câu
        </button>

        <div id="ssOverallMatch" style="margin-top:12px">
          ${savedReview?.matchPercentage !== undefined
            ? `Tỷ lệ so khớp đã lưu: <b>${Number(savedReview.matchPercentage).toFixed(1)}%</b>`
            : "Chưa có kết quả so khớp."}
        </div>
      </div>

      <div class="ss-tc-card">
        <h3 style="font-size:18px;font-weight:900">
          ✍️ Giáo viên chấm điểm
        </h3>

        <div class="ss-tc-grid" style="margin-top:12px">
          <label style="font-size:13px;font-weight:900">
            Điểm tối đa
            <input
              id="ssTeacherMaxScore"
              class="ss-tc-input"
              type="number"
              readonly
              value="${Number(activeExam.totalPoints) || questions.reduce((s,q) => s + Number(q.points || 0), 0)}"
            >
          </label>

          <label style="font-size:13px;font-weight:900">
            Điểm giáo viên cho
            <input
              id="ssTeacherFinalScore"
              class="ss-tc-input"
              type="number"
              min="0"
              step="0.1"
              value="${savedReview?.score ?? ""}"
              placeholder="Nhập điểm cuối cùng"
            >
          </label>
        </div>

        <label style="
          display:block;
          margin-top:13px;
          font-size:13px;
          font-weight:900;
        ">
          Nhận xét của giáo viên
          <textarea
            id="ssTeacherFeedback"
            class="ss-tc-input"
            rows="4"
            placeholder="Nhập nhận xét, điểm cần bổ sung..."
          >${escapeHTML(savedReview?.feedback || "")}</textarea>
        </label>

        <div class="ss-tc-grid" style="margin-top:15px">
          <button id="ssSaveTeacherReview" class="ss-tc-secondary">
            💾 Lưu bản chấm
          </button>

          <button id="ssReturnTeacherResult" class="ss-tc-btn"
            style="background:#0f766e">
            ✓ TRẢ KẾT QUẢ
          </button>
        </div>

        <p class="ss-tc-muted" style="margin-top:12px">
          Điểm chỉ xuất hiện trong tài khoản học sinh sau khi giáo viên
          nhấn “TRẢ KẾT QUẢ”.
        </p>
      </div>
    `;

    $("ssBackToAttemptList").addEventListener("click", showAttempts);
    $("ssTrashActiveAttempt").addEventListener("click", () => {
      if (activeAttempt?.id) {
        moveAttemptToTrash(activeAttempt.id);
      }
    });
    $("ssAnalyzeAll").addEventListener("click", analyzeAll);
    $("ssSaveTeacherReview").addEventListener("click", saveReview);
    $("ssReturnTeacherResult").addEventListener("click", returnResult);
  }

  function renderAnalysisHTML(result) {
    return `
      <b>Tỷ lệ so khớp: ${Number(result.percentage).toFixed(1)}%</b>
      <div class="ss-tc-green">
        Từ khớp: ${escapeHTML((result.matched || []).join(", ") || "Không có")}
      </div>
      <div class="ss-tc-red">
        Từ thiếu: ${escapeHTML((result.missing || []).join(", ") || "Không có")}
      </div>
      <div class="ss-tc-orange">
        Từ thừa: ${escapeHTML((result.extra || []).join(", ") || "Không có")}
      </div>
    `;
  }

  /* =======================================================
     ANALYZE
  ======================================================= */

  function analyzeAll() {
    if (!activeAttempt || !activeExam) return;

    const questions = activeExam.questions || [];
    const analysis = {};
    const references = {};

    let totalPercent = 0;
    let analyzedCount = 0;

    for (let index = 0; index < questions.length; index++) {
      const question = questions[index];
      const qid = String(question.id ?? `q${index + 1}`);

      const reference = document.querySelector(
        `[data-reference-answer="${CSS.escape(qid)}"]`
      )?.value.trim() || "";

      references[qid] = reference;

      if (!reference) continue;

      const studentAnswer = answerToText(
        activeAttempt.answers?.[qid]
      );

      const result = compareText(studentAnswer, reference);

      analysis[qid] = result;
      totalPercent += result.percentage;
      analyzedCount++;

      const resultBox = $(`ssAnalysis_${qid}`);
      if (resultBox) {
        resultBox.innerHTML = renderAnalysisHTML(result);
      }
    }

    lastAnalysis = analysis;

    const average = analyzedCount
      ? Math.round((totalPercent / analyzedCount) * 10) / 10
      : 0;

    $("ssOverallMatch").innerHTML = analyzedCount
      ? `Đã phân tích ${analyzedCount}/${questions.length} câu. Tỷ lệ so khớp trung bình: <b>${average.toFixed(1)}%</b>.`
      : "Chưa nhập đáp án tham khảo cho câu nào.";

    $("ssOverallMatch").dataset.percentage = String(average);
    $("ssOverallMatch").dataset.count = String(analyzedCount);

    return { analysis, references, average, analyzedCount };
  }

  function collectReferences() {
    const references = {};

    (activeExam.questions || []).forEach((question, index) => {
      const qid = String(question.id ?? `q${index + 1}`);

      references[qid] = document.querySelector(
        `[data-reference-answer="${CSS.escape(qid)}"]`
      )?.value.trim() || "";
    });

    return references;
  }

  function getScoreData() {
    const maxScore = Number($("ssTeacherMaxScore").value);
    const score = Number($("ssTeacherFinalScore").value);

    if (!Number.isFinite(maxScore) || maxScore <= 0) {
      throw new Error("Điểm tối đa không hợp lệ.");
    }

    if (
      !Number.isFinite(score) ||
      score < 0 ||
      score > maxScore
    ) {
      throw new Error(`Điểm phải nằm trong khoảng 0 đến ${maxScore}.`);
    }

    return { score, maxScore };
  }

  function getReviewPayload() {
    const scoreData = getScoreData();

    const references = collectReferences();
    const analysisResult = analyzeAll() || {
      analysis: {},
      average: 0,
      analyzedCount: 0
    };

    return {
      attemptId: activeAttempt.id,
      studentId: activeAttempt.studentId,
      studentName:
        activeAttempt.studentName ||
        activeProfile?.displayName ||
        "Học sinh",
      examId: activeAttempt.examId,
      examTitle: activeAttempt.examTitle || activeExam.title || "",
      grade: String(activeAttempt.grade),
      subject: activeAttempt.subject,
      ...scoreData,
      feedback: $("ssTeacherFeedback").value.trim(),
      referenceAnswers: references,
      analysis: analysisResult.analysis,
      matchPercentage: analysisResult.average,
      status: "graded",
      gradedBy: teacherUser.uid,
      updatedAt: serverTimestamp()
    };
  }

  /* =======================================================
     SAVE PRIVATE REVIEW
  ======================================================= */

  async function saveReview() {
    try {
      const payload = getReviewPayload();

      await db.collection("teacherReviews")
        .doc(activeAttempt.id)
        .set(payload, { merge: true });

      notify("Đã lưu bản chấm riêng của giáo viên.");
      showMessage("Đã lưu bản chấm. Học sinh chưa nhìn thấy kết quả.", "success");

    } catch (error) {
      console.error("Save review:", error);
      showMessage(error.message, "error");
    }
  }

  /* =======================================================
     PUBLISH RESULT
  ======================================================= */

  async function returnResult() {
    const button = $("ssReturnTeacherResult");

    if (!confirm(
      "Xác nhận trả kết quả cho học sinh này ở lượt nộp bài này?"
    )) return;

    try {
      button.disabled = true;
      button.textContent = "Đang trả kết quả...";

      const review = getReviewPayload();

      const batch = db.batch();

      const reviewRef = db
        .collection("teacherReviews")
        .doc(activeAttempt.id);

      const resultRef = db
        .collection("returnedResults")
        .doc(activeAttempt.id);

      // Bản chấm chi tiết chỉ giáo viên được đọc.
      batch.set(reviewRef, {
        ...review,
        status: "returned",
        returnedAt: serverTimestamp()
      }, { merge: true });

      // Kết quả công bố không chứa đáp án tham khảo.
      batch.set(resultRef, {
        attemptId: activeAttempt.id,
        studentId: activeAttempt.studentId,
        studentName: review.studentName,
        examId: activeAttempt.examId,
        examTitle: review.examTitle,
        grade: String(activeAttempt.grade),
        subject: activeAttempt.subject,
        score: review.score,
        maxScore: review.maxScore,
        feedback: review.feedback,
        matchPercentage: review.matchPercentage,
        analysis: review.analysis,
        published: true,
        publishedAt: serverTimestamp(),
        teacherId: teacherUser.uid
      });

      await batch.commit();

      showMessage(
        "Đã trả kết quả. Chỉ học sinh của lượt nộp này mới xem được.",
        "success"
      );

      await showAttempts();

    } catch (error) {
      console.error("Return result:", error);
      showMessage(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "✓ TRẢ KẾT QUẢ";
    }
  }

  /* =======================================================
     AUTHORIZATION
  ======================================================= */

  async function checkTeacher(user) {
    teacherUser = user || null;
    isTeacher = false;

    const button = $("ssTeacherButton");

    if (!user) {
      if (button) button.style.display = "none";
      closePanel();
      return;
    }

    try {
      const adminDoc = await db
        .collection("admins")
        .doc(user.uid)
        .get();

      isTeacher = adminDoc.exists;

    } catch (error) {
      console.error("Teacher permission check:", error);
      isTeacher = false;
    }

    if (button) {
      button.style.display = isTeacher ? "block" : "none";
    }

    if (!isTeacher) closePanel();
  }

  window.StudyTeacherCenter = {
    open: openPanel,
    close: closePanel,
    refresh: showAttempts,
    get isTeacher() { return isTeacher; }
  };

  function initialize() {
    addStyles();
    createButton();
    createPanel();

    auth.onAuthStateChanged(checkTeacher);

    console.log("Study Studio Teacher Center v1.0 ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true
    });
  } else {
    initialize();
  }
})();
