
/* =========================================================
   STUDY STUDIO — STUDENT EXAMS
   Version 1.0
   Tải đề đã xuất bản từ Firestore examSets
   Lưu bài làm vào attempts
   Không tải examAnswerKeys về máy học sinh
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
    historyGeography4: { grade: "4", label: "Lịch sử và Địa lí 4" },
    khtn9: { grade: "9", label: "Khoa học tự nhiên 9" },
    history9: { grade: "9", label: "Lịch sử 9" },
    geography9: { grade: "9", label: "Địa lí 9" }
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
  let examAnswers = {};
  let loading = false;
  let submitting = false;

  function addStyles() {
    if ($("ssStudentExamStyles")) return;

    const style = document.createElement("style");
    style.id = "ssStudentExamStyles";
    style.textContent = `
      .ss-student-exam-btn {
        border:0;border-radius:15px;padding:13px 18px;
        background:linear-gradient(135deg,#8b5cf6,#10b981);
        color:white;font-weight:800;cursor:pointer;
        box-shadow:0 7px 20px #8b5cf633;
      }

      .ss-student-exam-card {
        background:white;border:1px solid #e9e5f5;
        border-radius:17px;padding:17px;margin:12px 0;
      }

      .ss-student-exam-question {
        background:white;border:1px solid #e9e5f5;
        border-radius:17px;padding:17px;margin:14px 0;
      }

      .ss-student-exam-option {
        display:flex;gap:10px;align-items:flex-start;
        padding:11px;border:1px solid #e9e5f5;
        border-radius:12px;margin:8px 0;cursor:pointer;
      }

      .ss-student-exam-option:has(input:checked) {
        background:#f3f0ff;border-color:#8b5cf6;
      }

      .ss-student-exam-input {
        width:100%;border:1px solid #ddd6fe;
        border-radius:12px;padding:11px;margin-top:8px;
        outline:none;font:inherit;
      }

      .ss-student-exam-input:focus {
        border-color:#8b5cf6;
        box-shadow:0 0 0 3px #8b5cf622;
      }

      .ss-student-exam-submit {
        background:#7c3aed;color:white;border:0;
        padding:13px 20px;border-radius:13px;
        font-weight:800;cursor:pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function getCurrentSubject() {
    // KHTN 9
    if (!$("subjectApp")?.classList.contains("hidden")) {
      return { grade: "9", subject: "khtn9" };
    }

    // Lịch sử / Địa lí 9
    if (!$("socialStudiesApp")?.classList.contains("hidden")) {
      const name = $("socialSubjectName")?.textContent || "";

      if (name.includes("Lịch sử")) {
        return { grade: "9", subject: "history9" };
      }

      if (name.includes("Địa lí")) {
        return { grade: "9", subject: "geography9" };
      }

      return null;
    }

    // Các môn lớp 4
    if (!$("comingSoon")?.classList.contains("hidden")) {
      const name = $("comingTitle")?.textContent || "";

      const match = Object.entries(SUBJECTS).find(([, item]) =>
        item.grade === "4" && name.includes(item.label)
      );

      if (match) {
        return { grade: "4", subject: match[0] };
      }
    }

    return null;
  }

  function addStudentButtons() {
    const targets = [
      { id: "subjectApp", key: "khtn9" },
      { id: "socialStudiesApp", key: "social" },
      { id: "comingSoon", key: "grade4" }
    ];

    targets.forEach(target => {
      const section = $(target.id);
      if (!section || section.querySelector(".ss-open-published-exams")) return;

      const button = document.createElement("button");
      button.className =
        "ss-student-exam-btn ss-open-published-exams";
      button.textContent = "📋 Đề thi Admin đã xuất bản";

      button.style.margin = "12px 0";
      button.addEventListener("click", openPublishedExams);

      const container = section.querySelector("main") ||
        section.querySelector(".max-w-6xl") ||
        section.querySelector(".max-w-5xl") ||
        section;

      container.appendChild(button);
    });
  }

  async function openPublishedExams() {
    const current = getCurrentSubject();

    if (!current) {
      alert("Hãy chọn môn học hoặc phân môn trước.");
      return;
    }

    if (!$("bankLayer") || !$("bankContent")) {
      alert("Không tìm thấy khu vực hiển thị đề thi.");
      return;
    }

    $("bankTitle").textContent = "Đề thi đã xuất bản";
    $("bankLayer").classList.remove("hidden");
    $("bankContent").innerHTML = `
      <div class="text-center p-8 text-slate-500">
        Đang tải danh sách đề thi...
      </div>
    `;

    if (loading) return;
    loading = true;

    try {
      const snapshot = await db.collection("examSets")
        .where("grade", "==", current.grade)
        .where("subject", "==", current.subject)
        .where("status", "==", "published")
        .get();

      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      renderExamList(list, current);
    } catch (error) {
      console.error("Student Exams:", error);

      $("bankContent").innerHTML = `
        <div class="ss-student-exam-card">
          <b class="text-rose-600">Không tải được đề thi.</b>
          <p class="text-sm text-slate-500 mt-2">
            ${escapeHTML(error.message)}
          </p>
          <p class="text-xs text-slate-400 mt-2">
            Hãy kiểm tra Firestore Rules và chỉ mục truy vấn nếu được yêu cầu.
          </p>
        </div>
      `;
    } finally {
      loading = false;
    }
  }

  function renderExamList(list, current) {
    if (!list.length) {
      $("bankContent").innerHTML = `
        <div class="ss-student-exam-card text-center">
          <div class="text-4xl mb-3">📚</div>
          <b>Chưa có đề thi được xuất bản</b>
          <p class="text-sm text-slate-500 mt-2">
            Admin chưa đăng đề cho môn học này.
          </p>
        </div>
      `;
      return;
    }

    $("bankContent").innerHTML = `
      <div class="mb-4 text-sm text-slate-500">
        ${escapeHTML(SUBJECTS[current.subject]?.label || current.subject)}
        • Lớp ${current.grade}
        • ${list.length} đề thi
      </div>

      ${list.map(exam => `
        <div class="ss-student-exam-card">
          <h3 class="font-extrabold text-lg">
            ${escapeHTML(exam.title)}
          </h3>
          <p class="text-sm text-slate-500 mt-2">
            ${(exam.questions || []).length} câu hỏi
          </p>
          <button class="ss-student-exam-btn mt-4"
            data-start-exam="${escapeHTML(exam.id)}">
            Bắt đầu làm bài →
          </button>
        </div>
      `).join("")}
    `;

    $("bankContent").querySelectorAll("[data-start-exam]")
      .forEach(button => {
        button.addEventListener("click", () => {
          const exam = list.find(item => item.id === button.dataset.startExam);
          if (exam) startExam(exam);
        });
      });
  }

  function startExam(exam) {
    selectedExam = exam;
    examAnswers = {};

    const questions = Array.isArray(exam.questions)
      ? exam.questions : [];

    if (!questions.length) {
      alert("Đề thi này chưa có câu hỏi.");
      return;
    }

    $("bankTitle").textContent = exam.title || "Làm bài kiểm tra";

    $("bankContent").innerHTML = `
      <div class="ss-student-exam-card">
        <h3 class="font-extrabold text-xl">
          ${escapeHTML(exam.title)}
        </h3>
        <p class="text-sm text-slate-500 mt-2">
          ${escapeHTML(SUBJECTS[exam.subject]?.label || exam.subject)}
          • Lớp ${escapeHTML(exam.grade)}
        </p>
        <p class="text-sm text-slate-500 mt-2">
          Tổng số câu: ${questions.length}
        </p>
      </div>

      <form id="ssStudentExamForm">
        ${questions.map((q, index) =>
          renderQuestion(q, index)
        ).join("")}

        <div class="ss-student-exam-card">
          <button type="submit" class="ss-student-exam-submit"
            id="ssStudentSubmit">
            Nộp bài
          </button>
          <p class="text-xs text-slate-500 mt-3">
            Sau khi nộp, bài làm sẽ được lưu để chờ chấm.
          </p>
        </div>
      </form>
    `;

    $("ssStudentExamForm").addEventListener("submit", submitExam);
  }

  function renderQuestion(q, index) {
    const id = escapeHTML(q.id);
    const number = index + 1;

    let body = "";

    if (q.type === "mcq") {
      body = (q.options || []).map((option, i) => {
        const letter = ["A", "B", "C", "D"][i] || String(i + 1);

        return `
          <label class="ss-student-exam-option">
            <input type="radio" name="answer_${id}"
              value="${letter}">
            <span>
              <b>${letter}.</b> ${escapeHTML(option)}
            </span>
          </label>
        `;
      }).join("");
    }

    if (q.type === "tf") {
      body = (q.statements || []).map(statement => `
        <div class="ss-student-exam-card">
          <p>
            <b>${escapeHTML(statement.id)}.</b>
            ${escapeHTML(statement.text)}
          </p>
          <div class="flex gap-5 mt-3">
            <label>
              <input type="radio"
                name="answer_${id}_${escapeHTML(statement.id)}"
                value="true"> Đúng
            </label>
            <label>
              <input type="radio"
                name="answer_${id}_${escapeHTML(statement.id)}"
                value="false"> Sai
            </label>
          </div>
        </div>
      `).join("");
    }

    if (q.type === "short") {
      body = `
        <input class="ss-student-exam-input"
          name="answer_${id}"
          placeholder="Nhập câu trả lời ngắn">
      `;
    }

    if (q.type === "essay") {
      body = `
        <textarea class="ss-student-exam-input"
          name="answer_${id}" rows="6"
          placeholder="Nhập bài làm của em..."></textarea>
      `;
    }

    return `
      <article class="ss-student-exam-question">
        <div class="flex justify-between gap-3">
          <b>Câu ${number}</b>
          <span class="text-xs text-violet-600 font-bold">
            ${escapeHTML(TYPES[q.type] || "Câu hỏi")}
            • ${escapeHTML(q.points || 0)} điểm
          </span>
        </div>
        <p class="mt-3 leading-7">
          ${escapeHTML(q.prompt)}
        </p>
        <div class="mt-3">${body}</div>
      </article>
    `;
  }

  function collectAnswers() {
    const result = {};

    for (const q of selectedExam.questions || []) {
      const id = String(q.id);

      if (q.type === "mcq" || q.type === "short" || q.type === "essay") {
        const field = document.querySelector(
          `[name="answer_${CSS.escape(id)}"]`
        );

        result[id] = field
          ? field.value.trim()
          : "";
      }

      if (q.type === "tf") {
        const statements = {};

        (q.statements || []).forEach(statement => {
          const name = `answer_${id}_${statement.id}`;
          const selected = document.querySelector(
            `[name="${CSS.escape(name)}"]:checked`
          );

          statements[statement.id] = selected
            ? selected.value === "true"
            : null;
        });

        result[id] = statements;
      }
    }

    return result;
  }

  async function submitExam(event) {
    event.preventDefault();

    if (submitting || !selectedExam) return;

    const user = auth.currentUser;

    if (!user) {
      alert("Em cần đăng nhập trước khi nộp bài.");
      return;
    }

    if (!confirm("Em chắc chắn muốn nộp bài?")) return;

    submitting = true;

    const button = $("ssStudentSubmit");
    if (button) {
      button.disabled = true;
      button.textContent = "Đang nộp bài...";
    }

    try {
      const answers = collectAnswers();

      const attempt = {
        examId: selectedExam.id,
        examTitle: selectedExam.title || "",
        grade: String(selectedExam.grade),
        subject: selectedExam.subject,
        studentId: user.uid,
        answers,
        status: "submitted",
        score: null,
        submittedAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      await db.collection("attempts").add(attempt);

      $("bankContent").innerHTML = `
        <div class="ss-student-exam-card text-center">
          <div class="text-5xl mb-3">🎉</div>
          <h3 class="font-extrabold text-xl text-emerald-600">
            Nộp bài thành công!
          </h3>
          <p class="text-sm text-slate-500 mt-3">
            Bài làm đã được lưu. Kết quả sẽ được cập nhật sau khi chấm.
          </p>
          <button class="ss-student-exam-btn mt-5"
            onclick="StudentExams.openPublishedExams()">
            Quay lại danh sách đề
          </button>
        </div>
      `;

      selectedExam = null;
      examAnswers = {};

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

  function init() {
    addStyles();
    addStudentButtons();

    // Các trang môn học có thể được mở sau khi khởi động app.js.
    const observer = new MutationObserver(() => addStudentButtons());

    ["subjectApp", "socialStudiesApp", "comingSoon"].forEach(id => {
      const section = $(id);
      if (section) {
        observer.observe(section, {
          attributes: true,
          attributeFilter: ["class"],
          childList: true,
          subtree: true
        });
      }
    });

    console.log("Study Studio: Student Exams ready.");
  }

  window.StudentExams = {
    openPublishedExams,
    startExam
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
