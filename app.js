
/* =========================================================
   STUDY STUDIO — APP.JS
   Navigation • Question Bank • Voice Check
   Dashboard • Checklist • Timer • Firebase integration
========================================================= */

"use strict";

/* =========================================================
   1. STATE
========================================================= */

const STORAGE_KEY = "studyStudio_v1";

let selectedGrade = "9";
let currentSubject = "khtn9";
let currentSocialSubject = null;
let currentSocialTab = "mcq";
let currentKhtnTab = "theory";

let currentBank = null;
let bankMode = "mcq";
let bankAnswers = {};
let bankChecked = false;

let timerSeconds = 3600;
let timerInterval = null;
let timerRunning = false;
let toastTimeout = null;

let voiceRecognition = null;
let activeEssayIndex = null;
let essayVoiceBaseText = "";

let studyState = {
  coins: 10,
  streak: 0,
  completed: [],
  history: [],
  checklist: [],
  lastStudyDate: ""
};

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

  if (saved && typeof saved === "object") {
    studyState = {
      ...studyState,
      ...saved
    };
  }
} catch (error) {
  console.warn("Không thể đọc tiến độ:", error);
}

/* =========================================================
   2. UTILITIES
========================================================= */

function $(id) {
  return document.getElementById(id);
}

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
    .replace(/[.,;:!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(studyState)
    );
  } catch (error) {
    console.warn("Không thể lưu tiến độ:", error);
  }

  updateDashboard();
}

function showToast(message) {
  const toast = $("toast");

  if (!toast) {
    console.log(message);
    return;
  }

  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2600);
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function getSpeechRecognition() {
  return (
    window.SpeechRecognition ||
    window.webkitSpeechRecognition ||
    null
  );
}

function getBank(subject) {
  if (typeof window.getQuestionBank === "function") {
    return window.getQuestionBank(subject);
  }

  return window.QUESTION_BANK?.[subject] || null;
}

/* =========================================================
   3. SUBJECTS
========================================================= */

const SUBJECTS = {
  "4": [
    {
      name: "Toán 4",
      key: "math4",
      icon: "🔢",
      description: "Ôn tập kiến thức Toán học."
    },
    {
      name: "Tiếng Việt 4",
      key: "vietnamese4",
      icon: "📖",
      description: "Luyện đọc, viết và tiếng Việt."
    },
    {
      name: "Tiếng Anh 4",
      key: "english4",
      icon: "🔤",
      description: "Từ vựng và ngữ pháp."
    },
    {
      name: "Khoa học 4",
      key: "science4",
      icon: "🌱",
      description: "Khám phá thế giới khoa học."
    },
    {
      name: "Lịch sử và Địa lí 4",
      key: "historyGeography4",
      icon: "🌍",
      description: "Tìm hiểu lịch sử và địa lí."
    }
  ],

  "9": [
    {
      name: "Khoa học tự nhiên 9",
      key: "khtn9",
      icon: "🧪",
      description: "Lý thuyết, công thức và luyện đề."
    },
    {
      name: "Lịch sử & Địa lí 9",
      key: "social",
      icon: "🌏",
      description: "Luyện tập kiến thức Lịch sử và Địa lí."
    }
  ]
};

function getSubjectKey(value) {
  const raw = String(value || "").trim();

  const validKeys = [
    "math4",
    "vietnamese4",
    "english4",
    "science4",
    "historyGeography4",
    "khtn9",
    "history9",
    "geography9"
  ];

  if (validKeys.includes(raw)) return raw;

  const text = normalizeText(raw);

  if (text.includes("tieng viet")) return "vietnamese4";
  if (text.includes("tieng anh")) return "english4";
  if (text.includes("toan")) return "math4";

  if (
    text.includes("lich su va dia li 4") ||
    text.includes("lich su dia li 4")
  ) {
    return "historyGeography4";
  }

  if (text.includes("khoa hoc 4")) return "science4";

  if (
    text.includes("khoa hoc tu nhien") ||
    text.includes("khtn")
  ) {
    return "khtn9";
  }

  if (
    text.includes("dia") ||
    text.includes("geography")
  ) {
    return "geography9";
  }

  if (
    text.includes("su") ||
    text.includes("history")
  ) {
    return "history9";
  }

  return raw;
}

function getSubjectName(key) {
  const names = {
    math4: "Toán 4",
    vietnamese4: "Tiếng Việt 4",
    english4: "Tiếng Anh 4",
    science4: "Khoa học 4",
    historyGeography4: "Lịch sử và Địa lí 4",
    khtn9: "Khoa học tự nhiên 9",
    history9: "Lịch sử 9",
    geography9: "Địa lí 9"
  };

  return names[key] || "Ngân hàng đề";
}

/* =========================================================
   4. NAVIGATION
========================================================= */

function showSection(sectionId) {
  [
    "studyHome",
    "gradeView",
    "comingSoon",
    "subjectApp",
    "socialStudiesApp"
  ].forEach(id => {
    $(id)?.classList.add("hidden");
  });

  $(sectionId)?.classList.remove("hidden");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  refreshIcons();
}

function showGrade(grade) {
  selectedGrade = String(grade);

  showSection("gradeView");

  if ($("gradeTitle")) {
    $("gradeTitle").textContent = `LỚP ${grade}`;
  }

  if ($("gradeDescription")) {
    $("gradeDescription").textContent =
      grade === "9"
        ? "Hệ thống ôn tập và luyện đề lớp 9."
        : "Ôn tập kiến thức nền tảng lớp 4.";
  }

  if ($("gradeBanner")) {
    $("gradeBanner").style.background =
      grade === "9"
        ? "linear-gradient(120deg,#30275f,#7564d8,#46a99b)"
        : "linear-gradient(120deg,#e88b54,#f3bd69,#73bda5)";
  }

  renderSubjects();
}

function backToHome() {
  closeBank();
  showSection("studyHome");
}

function backToGrade() {
  closeBank();
  showSection("gradeView");
}

/* =========================================================
   5. SUBJECT LIST
========================================================= */

function renderSubjects() {
  const grid = $("subjectGrid");
  const count = $("subjectCount");

  if (!grid) return;

  const subjects = SUBJECTS[selectedGrade] || SUBJECTS["9"];

  if (count) {
    count.textContent = `${subjects.length} môn học`;
  }

  grid.innerHTML = subjects.map((subject, index) => `
    <button
      onclick="openSubjectByIndex(${index})"
      class="bento-card glass p-6 text-left w-full"
    >
      <div class="text-4xl mb-4">${subject.icon}</div>

      <h3 class="font-extrabold text-lg text-slate-800">
        ${escapeHTML(subject.name)}
      </h3>

      <p class="text-sm text-slate-500 mt-2">
        ${escapeHTML(subject.description)}
      </p>

      <div class="mt-5 text-sm font-bold text-violet-600">
        Bắt đầu học →
      </div>
    </button>
  `).join("");

  window.currentSubjectList = subjects;
}

function openSubjectByIndex(index) {
  const subject = window.currentSubjectList?.[index];

  if (!subject) return;

  currentSubject = subject.key;

  // Lớp 4: mở ngân hàng đề trực tiếp.
  if (selectedGrade === "4") {
    if ($("comingTitle")) {
      $("comingTitle").textContent = subject.name;
    }

    if ($("comingDescription")) {
      $("comingDescription").textContent =
        "Chọn dạng bài để luyện tập. Các đề đã xuất bản sẽ được tải từ hệ thống.";
    }

    showSection("comingSoon");
    openBank(subject.key, "mcq");
    return;
  }

  if (subject.key === "khtn9") {
    showSection("subjectApp");

    renderTheory();
    renderChecklist();
    updateDashboard();
    switchTab("theory");

    return;
  }

  if (subject.key === "social") {
    currentSocialSubject = null;
    currentSocialTab = "mcq";

    showSection("socialStudiesApp");

    if ($("socialSubjectName")) {
      $("socialSubjectName").textContent =
        "Vui lòng chọn phân môn";
    }

    document.querySelectorAll(
      "#socialStudiesApp [data-social-tab]"
    ).forEach(button => {
      button.classList.remove("social-tab-active");
    });

    renderSocialContent();
  }
}

/* =========================================================
   6. KHTN 9 THEORY
========================================================= */

const formulaData = [
  {
    title: "Định luật Ôm",
    formula: "I = U / R",
    description: "Cường độ dòng điện bằng hiệu điện thế chia cho điện trở."
  },
  {
    title: "Công suất điện",
    formula: "P = U × I",
    description: "P là công suất, U là hiệu điện thế, I là cường độ dòng điện."
  },
  {
    title: "Công của dòng điện",
    formula: "A = P × t",
    description: "Công của dòng điện bằng công suất nhân thời gian."
  },
  {
    title: "Điện trở nối tiếp",
    formula: "R = R₁ + R₂",
    description: "Điện trở tương đương bằng tổng các điện trở thành phần."
  },
  {
    title: "Điện trở song song",
    formula: "1/R = 1/R₁ + 1/R₂",
    description: "Nghịch đảo điện trở tương đương bằng tổng các nghịch đảo."
  },
  {
    title: "Động năng",
    formula: "Wđ = ½mv²",
    description: "Động năng phụ thuộc vào khối lượng và vận tốc của vật."
  },
  {
    title: "Thế năng trọng trường",
    formula: "Wt = mgh",
    description: "Thế năng phụ thuộc vào khối lượng, độ cao và gia tốc trọng trường."
  },
  {
    title: "Công cơ học",
    formula: "A = F × s",
    description: "Khi lực cùng hướng chuyển động, công bằng lực nhân quãng đường."
  }
];

function renderTheory() {
  const grid = $("formulaGrid");

  if (!grid) return;

  grid.innerHTML = formulaData.map(item => `
    <article class="formula-box">
      <h3 class="font-extrabold text-slate-800 mb-3">
        ${escapeHTML(item.title)}
      </h3>

      <div class="text-2xl font-extrabold text-violet-600 mb-3">
        ${escapeHTML(item.formula)}
      </div>

      <p class="text-sm text-slate-600 leading-6">
        ${escapeHTML(item.description)}
      </p>
    </article>
  `).join("");
}

function switchTab(tab) {
  currentKhtnTab = tab;

  ["theory", "quiz", "strategy"].forEach(name => {
    $(`tab-${name}`)?.classList.toggle(
      "hidden",
      name !== tab
    );

    $(`tab-btn-${name}`)?.classList.toggle(
      "tab-pill-active",
      name === tab
    );
  });

  if (tab === "quiz") {
    renderKhtnQuizPreview();
  }

  if (tab === "strategy") {
    renderChecklist();
  }
}

function renderKhtnQuizPreview() {
  const container = $("quizList");
  const bank = getBank("khtn9");

  if (!container) return;

  if (!bank) {
    container.innerHTML = `
      <div class="glass p-5">
        Chưa tìm thấy dữ liệu ngân hàng đề KHTN 9.
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="glass p-6">
      <div class="text-3xl mb-3">📝</div>

      <h3 class="font-extrabold text-xl mb-2">
        ${escapeHTML(bank.title || "Ngân hàng đề KHTN 9")}
      </h3>

      <p class="text-sm text-slate-500 mb-4">
        ${(bank.mcq || []).length} câu trắc nghiệm ·
        ${(bank.trueFalse || []).length} câu đúng/sai ·
        ${(bank.shortAnswer || []).length} câu trả lời ngắn ·
        ${(bank.essays || []).length} câu tự luận
      </p>

      <button
        onclick="openBank('khtn9','mcq')"
        class="rounded-xl px-5 py-3 bg-violet-600 text-white font-bold"
      >
        Bắt đầu luyện đề →
      </button>
    </div>
  `;
}

/* =========================================================
   7. CHECKLIST & DASHBOARD
========================================================= */

const checklistItems = [
  "Ôn tập kiến thức trọng tâm",
  "Ghi nhớ công thức cần thiết",
  "Làm bài tập trắc nghiệm",
  "Luyện tập câu đúng / sai",
  "Hoàn thành câu hỏi trả lời ngắn",
  "Kiểm tra lại những câu sai"
];

function renderChecklist() {
  const container = $("checklistContainer");
  const count = $("checklistCount");

  if (!container) return;

  container.innerHTML = checklistItems.map((item, index) => {
    const checked = studyState.checklist.includes(index);

    return `
      <label class="glass p-4 flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          ${checked ? "checked" : ""}
          onchange="toggleChecklist(${index},this.checked)"
          class="w-5 h-5 accent-violet-600"
        >

        <span class="text-sm font-semibold ${
          checked ? "line-through text-slate-400" : ""
        }">
          ${escapeHTML(item)}
        </span>
      </label>
    `;
  }).join("");

  if (count) {
    count.textContent =
      `Đã hoàn thành ${studyState.checklist.length}/${checklistItems.length} nhiệm vụ.`;
  }
}

function toggleChecklist(index, checked) {
  if (checked && !studyState.checklist.includes(index)) {
    studyState.checklist.push(index);
  } else if (!checked) {
    studyState.checklist =
      studyState.checklist.filter(item => item !== index);
  }

  saveState();
  renderChecklist();
}

function updateDashboard() {
  if ($("streakDisplay")) {
    $("streakDisplay").textContent = studyState.streak;
  }

  if ($("coinsDisplay")) {
    $("coinsDisplay").textContent = studyState.coins;
  }

  const progress = Math.round(
    (studyState.checklist.length / checklistItems.length) * 100
  );

  if ($("progressText")) {
    $("progressText").textContent = `${progress}%`;
  }

  if ($("progressBar")) {
    $("progressBar").style.width = `${progress}%`;
  }
}

/* =========================================================
   8. LỊCH SỬ & ĐỊA LÍ 9
========================================================= */

function selectSocialSubject(subject) {
  const key = getSubjectKey(subject);

  if (!["history9", "geography9"].includes(key)) {
    showToast("Phân môn không hợp lệ.");
    return;
  }

  if (!getBank(key)) {
    showToast("Không tìm thấy dữ liệu ngân hàng đề.");
    return;
  }

  currentSocialSubject = key;
  currentSubject = key;

  if ($("socialSubjectName")) {
    $("socialSubjectName").textContent = getSubjectName(key);
  }

  const historyButton = $("historySubjectBtn");
  const geographyButton = $("geographySubjectBtn");

  historyButton?.classList.toggle("social-subject-active", key === "history9");
  geographyButton?.classList.toggle("social-subject-active", key === "geography9");

  switchSocialTab(currentSocialTab);
}

function switchSocialTab(tab) {
  if (!["mcq", "tf", "short", "essay"].includes(tab)) {
    return;
  }

  currentSocialTab = tab;

  document.querySelectorAll(
    "#socialStudiesApp [data-social-tab]"
  ).forEach(button => {
    button.classList.toggle(
      "social-tab-active",
      button.dataset.socialTab === tab
    );
  });

  renderSocialContent();
}

function renderSocialContent() {
  const container = $("socialContent");

  if (!container) return;

  if (!currentSocialSubject) {
    container.innerHTML = `
      <div class="glass p-6 text-center">
        <div class="text-4xl mb-3">📚</div>
        <h3 class="font-extrabold text-lg">Chọn phân môn trước nhé!</h3>
        <p class="text-sm text-slate-500 mt-2">
          Chọn Lịch sử 9 hoặc Địa lí 9 để xem ngân hàng đề.
        </p>
      </div>
    `;
    return;
  }

  const bank = getBank(currentSocialSubject);

  if (!bank) {
    container.innerHTML = `
      <div class="glass p-5">
        Chưa có dữ liệu cho phân môn này.
      </div>
    `;
    return;
  }

  const counts = {
    mcq: (bank.mcq || []).length,
    tf: (bank.trueFalse || []).length,
    short: (bank.shortAnswer || []).length,
    essay: (bank.essays || []).length
  };

  const labels = {
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    essay: "Tự luận"
  };

  container.innerHTML = `
    <div class="glass p-5">
      <h3 class="font-extrabold text-lg mb-2">
        ${labels[currentSocialTab]}
      </h3>

      <p class="text-sm text-slate-500 mb-4">
        Có ${counts[currentSocialTab]} câu hỏi trong phần này.
      </p>

      <button
        onclick="openBank('${currentSocialSubject}','${currentSocialTab}')"
        class="rounded-xl px-5 py-3 bg-violet-600 text-white font-bold"
      >
        Bắt đầu làm bài →
      </button>
    </div>
  `;
}

/* =========================================================
   9. QUESTION BANK
========================================================= */

function openBank(subject, mode = "mcq") {
  stopActiveEssayVoice(false);
  stopVoiceCheck();

  const key = getSubjectKey(subject || currentSubject);

  if (
    ["history9", "geography9"].includes(key) &&
    currentSocialSubject !== key
  ) {
    showToast("Em hãy chọn phân môn trước nhé.");
    return;
  }

  const supportedSubjects = [
    "math4",
    "vietnamese4",
    "english4",
    "science4",
    "historyGeography4",
    "khtn9",
    "history9",
    "geography9"
  ];

  if (!supportedSubjects.includes(key)) {
    showToast("Môn học không hợp lệ.");
    return;
  }

  currentSubject = key;
  currentBank = getBank(key) || {};

  bankMode = mode;
  bankAnswers = {};
  bankChecked = false;

  if ($("bankTitle")) {
    $("bankTitle").textContent = getSubjectName(key);
  }

  $("bankLayer")?.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  renderBank();
}

function openBankForCurrentSubject() {
  openBank(currentSubject, "mcq");
}

function closeBank() {
  stopActiveEssayVoice(false);
  stopVoiceCheck();

  $("bankLayer")?.classList.add("hidden");
  document.body.style.overflow = "";
}

function setBankMode(mode) {
  if (!["mcq", "tf", "short", "essay"].includes(mode)) {
    return;
  }

  stopActiveEssayVoice(false);

  bankMode = mode;
  bankAnswers = {};
  bankChecked = false;

  renderBank();
}

function getBankQuestions() {
  if (!currentBank) return [];

  if (bankMode === "mcq") return currentBank.mcq || [];
  if (bankMode === "tf") return currentBank.trueFalse || [];
  if (bankMode === "short") return currentBank.shortAnswer || [];
  if (bankMode === "essay") return currentBank.essays || [];

  return [];
}

function renderBank() {
  const container = $("bankContent");

  if (!container) return;

  const modes = [
    ["mcq", "Trắc nghiệm"],
    ["tf", "Đúng / Sai"],
    ["short", "Trả lời ngắn"],
    ["essay", "Tự luận"]
  ];

  const questions = getBankQuestions();

  let html = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
      ${modes.map(([key, label]) => `
        <button
          onclick="setBankMode('${key}')"
          class="rounded-xl p-3 text-sm font-bold ${
            bankMode === key
              ? "bg-violet-600 text-white"
              : "bg-slate-100 text-slate-600"
          }"
        >
          ${label}
        </button>
      `).join("")}
    </div>

    <div class="flex items-center justify-between gap-3 mb-5">
      <div>
        <div class="font-extrabold text-slate-800">
          ${modes.find(item => item[0] === bankMode)?.[1] || ""}
        </div>
        <div class="text-xs text-slate-500 mt-1">
          ${questions.length} câu hỏi nội bộ
        </div>
      </div>
    </div>
  `;

  if (questions.length) {
    if (bankMode === "mcq") html += renderMCQ(questions);
    if (bankMode === "tf") html += renderTrueFalse(questions);
    if (bankMode === "short") html += renderShortAnswer(questions);
    if (bankMode === "essay") html += renderEssays(questions);

    if (bankMode !== "essay") {
      html += `
        <div class="sticky bottom-0 bg-white/95 backdrop-blur-md py-4 mt-5 border-t">
          ${
            bankChecked
              ? `
                <button
                  onclick="resetBankAnswers()"
                  class="w-full rounded-2xl px-5 py-4 bg-violet-600 text-white font-extrabold"
                >
                  Làm lại phần này
                </button>
              `
              : `
                <button
                  onclick="checkBankAnswers()"
                  class="w-full rounded-2xl px-5 py-4 bg-violet-600 text-white font-extrabold"
                >
                  Nộp bài và xem kết quả
                </button>
              `
          }
        </div>
      `;
    }
  } else {
    html += `
      <div class="glass p-6 text-center">
        <div class="text-3xl mb-3">📝</div>
        <h3 class="font-extrabold text-lg">
          Chưa có câu hỏi nội bộ trong phần này
        </h3>
        <p class="text-sm text-slate-500 mt-2">
          Các đề đã được giáo viên xuất bản sẽ xuất hiện bên dưới.
        </p>
      </div>
    `;
  }

  container.innerHTML = html;

  // Tải đề Firebase cho cả lớp 4 và lớp 9.
  if (window.StudentExams?.loadIntoBank) {
    window.StudentExams.loadIntoBank(currentSubject);
  }
}

/* =========================================================
   10. MULTIPLE CHOICE
========================================================= */

function renderMCQ(questions) {
  return questions.map((item, index) => {
    const answer = bankAnswers[index];
    const correct = String(item.answer || "").toUpperCase();
    const unscorable = !correct;

    return `
      <article class="border rounded-2xl p-4 sm:p-5 mb-4">
        <h3 class="font-bold text-slate-800 leading-7 mb-4">
          Câu ${index + 1}. ${escapeHTML(item.q)}
        </h3>

        <div class="grid gap-2">
          ${(item.options || []).map((option, optionIndex) => {
            const letter = String.fromCharCode(65 + optionIndex);
            const selected = answer === letter;

            let style = selected
              ? "border-violet-500 bg-violet-50 text-violet-700"
              : "border-slate-200 hover:border-violet-300";

            if (bankChecked && correct === letter) {
              style = "border-emerald-400 bg-emerald-50 text-emerald-700";
            } else if (bankChecked && selected && correct !== letter) {
              style = "border-rose-400 bg-rose-50 text-rose-700";
            }

            return `
              <button
                ${bankChecked ? "disabled" : ""}
                onclick="chooseMCQ(${index},'${letter}')"
                class="w-full text-left border rounded-xl p-3 text-sm ${style}"
              >
                <strong class="mr-2">${letter}.</strong>
                ${escapeHTML(option)}
              </button>
            `;
          }).join("")}
        </div>

        ${
          bankChecked
            ? `
              <p class="mt-3 text-sm font-bold">
                ${
                  unscorable
                    ? "⚠️ Câu này chưa có đáp án để chấm tự động."
                    : answer === correct
                      ? "✓ Chính xác!"
                      : `✗ Đáp án đúng: ${correct}`
                }
              </p>
            `
            : ""
        }
      </article>
    `;
  }).join("");
}

function chooseMCQ(index, letter) {
  if (bankChecked) return;

  bankAnswers[index] = letter;
  renderBank();
}

/* =========================================================
   11. TRUE / FALSE
========================================================= */

function renderTrueFalse(questions) {
  return questions.map((item, index) => {
    const statements = item.statements || [];
    const answers = item.answers || [];

    return `
      <article class="border rounded-2xl p-4 sm:p-5 mb-4">
        <h3 class="font-bold text-slate-800 mb-4">
          Câu ${index + 1}. ${escapeHTML(item.q)}
        </h3>

        <div class="space-y-4">
          ${statements.map((statement, statementIndex) => {
            const key = `${index}_${statementIndex}`;
            const selected = bankAnswers[key];
            const correct = answers[statementIndex];

            return `
              <div class="border rounded-xl p-3">
                <p class="text-sm leading-6 mb-3">
                  <strong>${String.fromCharCode(97 + statementIndex)}.</strong>
                  ${escapeHTML(statement)}
                </p>

                <div class="flex gap-2">
                  ${["Đ", "S"].map(value => `
                    <button
                      ${bankChecked ? "disabled" : ""}
                      onclick="chooseTF(${index},${statementIndex},'${value}')"
                      class="flex-1 rounded-xl py-2 font-bold text-sm ${
                        selected === value
                          ? "bg-violet-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }"
                    >
                      ${value === "Đ" ? "Đúng" : "Sai"}
                    </button>
                  `).join("")}
                </div>

                ${
                  bankChecked
                    ? `
                      <p class="text-xs font-bold mt-2">
                        Đáp án: ${correct === "Đ" ? "Đúng" : "Sai"}
                        ${selected === correct ? " ✓" : " ✗"}
                      </p>
                    `
                    : ""
                }
              </div>
            `;
          }).join("")}
        </div>
      </article>
    `;
  }).join("");
}

function chooseTF(questionIndex, statementIndex, value) {
  if (bankChecked) return;

  bankAnswers[`${questionIndex}_${statementIndex}`] = value;
  renderBank();
}

/* =========================================================
   12. SHORT ANSWER
========================================================= */

function isShortCorrect(item, userAnswer) {
  if (
    item.answerValue !== undefined &&
    item.answerValue !== null
  ) {
    const input = Number(
      String(userAnswer).trim().replace(",", ".")
    );

    if (!Number.isFinite(input)) return false;

    const expected = Number(item.answerValue);
    const tolerance = Math.max(
      0.02,
      Math.abs(expected) * 0.005
    );

    return Math.abs(input - expected) <= tolerance;
  }

  const user = normalizeText(userAnswer);
  const expected = normalizeText(item.answer);

  if (!user || !expected) return false;
  if (user === expected) return true;

  return expected.includes(user) && user.length >= 8;
}

function renderShortAnswer(questions) {
  return questions.map((item, index) => {
    const question = item.question || item.q || "";
    const answer = bankAnswers[index] || "";
    const correct = isShortCorrect(item, answer);

    return `
      <article class="border rounded-2xl p-4 sm:p-5 mb-4">
        <h3 class="font-bold text-slate-800 mb-3">
          Câu ${index + 1}. ${escapeHTML(question)}
        </h3>

        ${
          item.context
            ? `
              <div class="rounded-xl bg-violet-50 p-3 text-sm leading-6 mb-3">
                ${escapeHTML(item.context)}
              </div>
            `
            : ""
        }

        <input
          ${bankChecked ? "disabled" : ""}
          value="${escapeHTML(answer)}"
          oninput="updateShortAnswer(${index},this.value)"
          placeholder="Nhập câu trả lời của em..."
          class="w-full border rounded-xl px-4 py-3 outline-none focus:border-violet-500"
        >

        ${
          bankChecked
            ? `
              <div class="mt-3 rounded-xl p-3 ${
                correct
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }">
                <p class="font-bold text-sm">
                  ${correct ? "✓ Chính xác!" : "✗ Chưa chính xác"}
                </p>
                <p class="text-sm mt-1">
                  Đáp án tham khảo: ${escapeHTML(item.answer)}
                </p>
              </div>
            `
            : ""
        }
      </article>
    `;
  }).join("");
}

function updateShortAnswer(index, value) {
  if (!bankChecked) {
    bankAnswers[index] = value;
  }
}

/* =========================================================
   13. ESSAY & VOICE
========================================================= */

function getEssayReference(item) {
  if (Array.isArray(item?.answer)) {
    return item.answer.map(part => String(part ?? ""));
  }

  if (item?.answer == null) return [];

  return [String(item.answer)];
}

function renderEssays(questions) {
  return questions.map((item, index) => {
    const title = item.title || `Câu ${index + 1}`;
    const paragraphs = getEssayReference(item);

    return `
      <article class="border rounded-2xl p-4 sm:p-5 mb-4">
        <div class="text-xs font-bold text-violet-500 mb-2">
          CÂU ${index + 1}
        </div>

        <h3 class="font-extrabold text-slate-800 mb-3">
          ${escapeHTML(title)}
        </h3>

        <p class="text-sm leading-7 text-slate-600 mb-4">
          ${escapeHTML(item.q || "")}
        </p>

        <textarea
          id="essayAnswer${index}"
          rows="7"
          placeholder="Viết hoặc đọc câu trả lời của em tại đây..."
          class="w-full border rounded-xl p-4 text-sm leading-7 outline-none focus:border-violet-500"
        ></textarea>

        <div class="flex flex-wrap gap-2 mt-3">
          <button
            id="essayVoiceStart${index}"
            onclick="startEssayVoice(${index})"
            class="rounded-xl bg-violet-600 text-white px-4 py-2.5 text-sm font-bold"
          >
            🎙 Bắt đầu nói
          </button>

          <button
            id="essayVoiceStop${index}"
            onclick="stopEssayVoice(${index})"
            class="hidden rounded-xl bg-rose-100 text-rose-700 px-4 py-2.5 text-sm font-bold"
          >
            ■ Dừng mic
          </button>

          <button
            onclick="checkEssayAnswer(${index})"
            class="rounded-xl bg-emerald-100 text-emerald-800 px-4 py-2.5 text-sm font-bold"
          >
            ✓ Check đáp án
          </button>
        </div>

        <p
          id="essayVoiceStatus${index}"
          role="status"
          class="text-xs text-slate-500 mt-2"
        >
          Có thể đọc “chấm câu”, “xuống dòng” hoặc “gạch đầu dòng”.
        </p>

        <div
          id="essayReference${index}"
          class="hidden mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-4"
        >
          <div id="essayAnalysis${index}" class="mb-4"></div>

          <div class="font-extrabold text-emerald-800 mb-3">
            ĐÁP ÁN THAM KHẢO
          </div>

          <div class="text-sm text-slate-700 leading-7 space-y-2">
            ${
              paragraphs.length
                ? paragraphs.map(part => `<p>${escapeHTML(part)}</p>`).join("")
                : "<p>Chưa có đáp án tham khảo.</p>"
            }
          </div>

          <p class="text-xs text-emerald-700 mt-3">
            Kết quả phân tích chỉ mang tính tham khảo.
          </p>
        </div>
      </article>
    `;
  }).join("");
}

function formatVoiceCommands(text) {
  let value = String(text || "");

  const replacements = [
    [/(xuống dòng mới|xuống dòng)/gi, "\n"],
    [/(gạch đầu dòng|đầu dòng)/gi, "\n- "],
    [/(dấu cộng)/gi, "\n+ "],
    [/(chấm than)/gi, "!"],
    [/(chấm hỏi)/gi, "?"],
    [/(hai chấm)/gi, ":"],
    [/(chấm phẩy)/gi, ";"],
    [/(dấu phẩy|phẩy)/gi, ","],
    [/(chấm câu|dấu chấm|chấm)/gi, "."]
  ];

  replacements.forEach(([pattern, replacement]) => {
    value = value.replace(pattern, replacement);
  });

  return value
    .replace(/[ \t]+([,.!?;:])/g, "$1")
    .replace(/([,.!?;:])([^\s\n])/g, "$1 $2")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stopActiveEssayVoice(showMessage = false) {
  if (voiceRecognition) {
    const recognition = voiceRecognition;
    voiceRecognition = null;

    try {
      recognition.stop();
    } catch (error) {
      // Recognition đã dừng.
    }
  }

  if (activeEssayIndex !== null) {
    const index = activeEssayIndex;

    if (showMessage && $(`essayVoiceStatus${index}`)) {
      $(`essayVoiceStatus${index}`).textContent = "Đã dừng thu âm.";
    }

    $(`essayVoiceStart${index}`)?.classList.remove("hidden");
    $(`essayVoiceStop${index}`)?.classList.add("hidden");
  }

  activeEssayIndex = null;
}

function startEssayVoice(index) {
  const Recognition = getSpeechRecognition();
  const textarea = $(`essayAnswer${index}`);
  const status = $(`essayVoiceStatus${index}`);

  if (!textarea) return;

  if (!Recognition) {
    if (status) {
      status.textContent =
        "Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy thử Chrome hoặc Edge.";
    }
    return;
  }

  stopActiveEssayVoice(false);
  stopVoiceCheck();

  const recognition = new Recognition();

  voiceRecognition = recognition;
  activeEssayIndex = index;
  essayVoiceBaseText = textarea.value.trim();

  recognition.lang = "vi-VN";
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  $(`essayVoiceStart${index}`)?.classList.add("hidden");
  $(`essayVoiceStop${index}`)?.classList.remove("hidden");

  if (status) {
    status.textContent = "Đang nghe... Em hãy bắt đầu nói.";
  }

  recognition.onresult = event => {
    let finalText = "";
    let interimText = "";

    for (let i = 0; i < event.results.length; i++) {
      const transcript = event.results[i][0]?.transcript || "";

      if (event.results[i].isFinal) {
        finalText += transcript + " ";
      } else {
        interimText += transcript + " ";
      }
    }

    const formatted = formatVoiceCommands(
      `${finalText} ${interimText}`
    );

    textarea.value = essayVoiceBaseText
      ? `${essayVoiceBaseText}\n${formatted}`
      : formatted;
  };

  recognition.onerror = event => {
    const messages = {
      "not-allowed": "Micro chưa được cấp quyền.",
      "no-speech": "Chưa nghe thấy giọng nói.",
      "audio-capture": "Không tìm thấy micro.",
      "network": "Lỗi kết nối khi nhận diện giọng nói."
    };

    if (status) {
      status.textContent =
        messages[event.error] || `Lỗi nhận diện: ${event.error}`;
    }
  };

  recognition.onend = () => {
    if (voiceRecognition !== recognition) return;

    voiceRecognition = null;
    activeEssayIndex = null;

    $(`essayVoiceStart${index}`)?.classList.remove("hidden");
    $(`essayVoiceStop${index}`)?.classList.add("hidden");

    if (status && !status.textContent.startsWith("Lỗi")) {
      status.textContent = "Đã dừng thu âm.";
    }
  };

  try {
    recognition.start();
  } catch (error) {
    voiceRecognition = null;
    activeEssayIndex = null;

    $(`essayVoiceStart${index}`)?.classList.remove("hidden");
    $(`essayVoiceStop${index}`)?.classList.add("hidden");

    if (status) {
      status.textContent = "Không thể bật micro. Hãy thử lại.";
    }
  }
}

function stopEssayVoice(index) {
  if (
    activeEssayIndex !== index ||
    !voiceRecognition
  ) {
    return;
  }

  try {
    voiceRecognition.stop();
  } catch (error) {
    console.warn("Không thể dừng mic:", error);
  }
}

function checkEssayAnswer(index) {
  const reference = $(`essayReference${index}`);
  const analysis = $(`essayAnalysis${index}`);
  const textarea = $(`essayAnswer${index}`);

  if (!reference || !analysis || !textarea) return;

  if (!reference.classList.contains("hidden")) {
    reference.classList.add("hidden");
    return;
  }

  reference.classList.remove("hidden");

  const answer = textarea.value.trim();
  const item = getBankQuestions()[index];

  if (!answer) {
    analysis.innerHTML = `
      <div class="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
        Em hãy viết hoặc đọc câu trả lời trước nhé.
      </div>
    `;
    return;
  }

  if (window.EssayChecker && item?.rubric) {
    try {
      const result = window.EssayChecker.check(
        answer,
        item.rubric
      );

      analysis.innerHTML = window.EssayChecker.render(result);
    } catch (error) {
      console.error("Lỗi chấm tự luận:", error);

      analysis.textContent =
        "Không thể phân tích bài làm. Em hãy đối chiếu đáp án tham khảo.";
    }
  } else {
    analysis.innerHTML = `
      <div class="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-blue-800">
        Câu này chưa có rubric chấm tự động. Em hãy đối chiếu bài làm với đáp án bên dưới.
      </div>
    `;
  }
}

/* =========================================================
   14. CHECK ANSWERS
========================================================= */

function checkBankAnswers() {
  if (bankChecked || bankMode === "essay") return;

  const questions = getBankQuestions();

  let score = 0;
  let total = 0;

  questions.forEach((item, index) => {
    if (bankMode === "mcq") {
      const correct = String(item.answer || "").toUpperCase();

      if (!correct) return;

      total++;

      if (bankAnswers[index] === correct) {
        score++;
      }
    }

    if (bankMode === "tf") {
      (item.answers || []).forEach((correct, statementIndex) => {
        total++;

        if (
          bankAnswers[`${index}_${statementIndex}`] === correct
        ) {
          score++;
        }
      });
    }

    if (bankMode === "short") {
      total++;

      if (isShortCorrect(item, bankAnswers[index] || "")) {
        score++;
      }
    }
  });

  bankChecked = true;
  renderBank();

  const percent = total
    ? Math.round((score / total) * 100)
    : 0;

  const earnedCoins = Math.round(score / 2);

  studyState.history.push({
    subject: getSubjectName(currentSubject),
    type: bankMode,
    score,
    total,
    percent,
    date: new Date().toLocaleString("vi-VN")
  });

  studyState.coins += earnedCoins;

  const today = new Date().toDateString();

  if (studyState.lastStudyDate !== today) {
    studyState.streak++;
    studyState.lastStudyDate = today;
  }

  saveState();

  const result = document.createElement("div");

  result.className =
    "rounded-2xl bg-violet-50 border border-violet-100 p-5 mb-5 text-center";

  result.innerHTML = `
    <div class="text-3xl mb-2">🎉</div>
    <h3 class="font-extrabold text-xl text-violet-700">
      Kết quả: ${score}/${total}
    </h3>
    <p class="text-sm text-slate-600 mt-2">
      Em đã hoàn thành ${percent}% phần luyện tập này.
    </p>
    <p class="text-sm font-bold text-amber-600 mt-2">
      +${earnedCoins} xu
    </p>
  `;

  const content = $("bankContent");

  if (content) {
    content.insertBefore(result, content.children[1] || null);
  }

  showToast("Đã chấm bài thành công!");
}

function resetBankAnswers() {
  bankAnswers = {};
  bankChecked = false;
  renderBank();
}

/* =========================================================
   15. VOICE CHECK CHUNG
========================================================= */

function startVoiceCheck() {
  const Recognition = getSpeechRecognition();

  if (!Recognition) {
    showVoiceStatus(
      "Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy thử Chrome hoặc Edge."
    );
    return;
  }

  stopVoiceCheck();
  stopActiveEssayVoice(false);

  const recognition = new Recognition();
  voiceRecognition = recognition;

  recognition.lang = "vi-VN";
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onstart = () => {
    showVoiceStatus("Đang nghe... Em hãy bắt đầu nói.");

    $("voiceStartBtn")?.classList.add("hidden");
    $("voiceStopBtn")?.classList.remove("hidden");
  };

  recognition.onresult = event => {
    let transcript = "";

    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript + " ";
    }

    const output = $("voiceTranscript");

    if (output) {
      output.textContent = formatVoiceCommands(transcript);
      output.classList.remove("hidden");
    }
  };

  recognition.onerror = event => {
    showVoiceStatus(`Lỗi nhận diện giọng nói: ${event.error}`);
  };

  recognition.onend = () => {
    if (voiceRecognition === recognition) {
      voiceRecognition = null;
    }

    $("voiceStartBtn")?.classList.remove("hidden");
    $("voiceStopBtn")?.classList.add("hidden");
  };

  try {
    recognition.start();
  } catch (error) {
    voiceRecognition = null;
    showVoiceStatus("Không thể khởi động micro. Hãy thử lại.");
  }
}

function stopVoiceCheck() {
  if (voiceRecognition && activeEssayIndex === null) {
    const recognition = voiceRecognition;
    voiceRecognition = null;

    try {
      recognition.stop();
    } catch (error) {
      console.warn(error);
    }
  }

  $("voiceStartBtn")?.classList.remove("hidden");
  $("voiceStopBtn")?.classList.add("hidden");
}

function showVoiceStatus(message) {
  if ($("voiceStatus")) {
    $("voiceStatus").textContent = message;
  }
}

/* =========================================================
   16. BANK HISTORY
========================================================= */

function showBankHistory() {
  const history = studyState.history || [];
  const content = $("bankContent");
  const layer = $("bankLayer");

  if (!content || !layer) return;

  if ($("bankTitle")) {
    $("bankTitle").textContent = "Lịch sử làm bài";
  }

  if (!history.length) {
    content.innerHTML = `
      <div class="glass p-6 text-center">
        <div class="text-4xl mb-3">📚</div>
        <h3 class="font-extrabold text-lg">Chưa có lịch sử</h3>
        <p class="text-sm text-slate-500 mt-2">
          Hãy hoàn thành một bài luyện tập để xem kết quả tại đây.
        </p>
      </div>
    `;
  } else {
    content.innerHTML = history.slice().reverse().map(item => `
      <div class="border rounded-2xl p-4 mb-3">
        <div class="font-bold">${escapeHTML(item.subject)}</div>
        <div class="text-sm text-slate-500 mt-1">
          ${escapeHTML(item.date)}
        </div>
        <div class="font-extrabold text-violet-600 mt-2">
          ${item.score}/${item.total} câu đúng
          ${item.percent != null ? `(${item.percent}%)` : ""}
        </div>
      </div>
    `).join("");
  }

  layer.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

/* =========================================================
   17. TIMER 60 MINUTES
========================================================= */

function updateTimerDisplay() {
  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;

  if ($("timerDisplay")) {
    $("timerDisplay").textContent =
      `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  if ($("timerProgressBar")) {
    $("timerProgressBar").style.width =
      `${(timerSeconds / 3600) * 100}%`;
  }

  if ($("timerToggleBtn")) {
    $("timerToggleBtn").textContent =
      timerRunning ? "Tạm dừng" : "Bắt đầu";
  }
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerRunning = false;

    if ($("timerStatus")) {
      $("timerStatus").textContent = "Đồng hồ đang tạm dừng.";
    }

    updateTimerDisplay();
    return;
  }

  if (timerSeconds <= 0) {
    showToast("Hãy đặt lại đồng hồ trước nhé!");
    return;
  }

  timerRunning = true;

  if ($("timerStatus")) {
    $("timerStatus").textContent = "Đang tập trung học tập...";
  }

  updateTimerDisplay();

  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerDisplay();

    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      timerInterval = null;
      timerRunning = false;

      if ($("timerStatus")) {
        $("timerStatus").textContent =
          "Đã hoàn thành 60 phút học tập!";
      }

      showToast("🎉 Em đã hoàn thành 60 phút học tập!");

      if (window.confetti) {
        window.confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      }

      updateTimerDisplay();
    }
  }, 1000);
}

function resetTimer() {
  clearInterval(timerInterval);

  timerInterval = null;
  timerRunning = false;
  timerSeconds = 3600;

  if ($("timerStatus")) {
    $("timerStatus").textContent = "Sẵn sàng bắt đầu.";
  }

  updateTimerDisplay();
}

/* =========================================================
   18. RESET PROGRESS
========================================================= */

function openResetModal() {
  const modal = $("resetModal");

  if (modal) {
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }
}

function closeResetModal() {
  const modal = $("resetModal");

  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

function confirmReset() {
  studyState = {
    coins: 10,
    streak: 0,
    completed: [],
    history: [],
    checklist: [],
    lastStudyDate: ""
  };

  saveState();
  renderChecklist();
  closeResetModal();

  showToast("Đã đặt lại tiến độ học tập.");
}

/* =========================================================
   19. INITIALIZE
========================================================= */

function initStudyStudio() {
  updateDashboard();
  renderTheory();
  renderChecklist();
  updateTimerDisplay();

  if ($("socialContent")) {
    currentSocialSubject = null;
    renderSocialContent();
  }

  refreshIcons();

  console.log("Study Studio đã khởi động.");

  console.log(
    "Question Bank:",
    window.QUESTION_BANK
      ? "Đã tải dữ liệu"
      : "Chưa tìm thấy dữ liệu"
  );
}

document.addEventListener(
  "DOMContentLoaded",
  initStudyStudio
);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeBank();
  }
});

/* =========================================================
   20. PUBLIC API
========================================================= */

window.getCurrentStudySubject = () => currentSubject;
window.getCurrentBankMode = () => bankMode;

window.openBank = openBank;
window.closeBank = closeBank;
window.showToast = showToast;

console.log("Study Studio: app.js đã sẵn sàng.");
