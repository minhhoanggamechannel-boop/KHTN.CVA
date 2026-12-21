/* =========================================================
   STUDY STUDIO
   Main JavaScript - Complete Version
   Works with:
   - index.html
   - style.css
   - question-bank.js
========================================================= */

/* =========================================================
   1. TAILWIND CONFIG
========================================================= */

if (window.tailwind) {
  window.tailwind.config = {
    theme: {
      extend: {
        fontFamily: {
          sans: ['"Be Vietnam Pro"', 'sans-serif'],
          display: ['"Quicksand"', '"Be Vietnam Pro"', 'sans-serif']
        },
        colors: {
          lavender: {
            50: '#faf7ff',
            100: '#f1eaff',
            200: '#e5d8ff',
            300: '#d2bbff',
            400: '#b895ff',
            500: '#9870f5',
            600: '#8055dc',
            700: '#6840b9'
          },
          primary: '#8055dc'
        }
      }
    }
  };
}

/* =========================================================
   2. GLOBAL CONFIGURATION
========================================================= */

const STORAGE_KEY = 'studyStudioData_v2';

const DEFAULT_DATA = {
  coins: 0,
  streak: 0,
  completed: 0,
  checklist: {},
  history: [],
  lastStudyDate: null
};

let studyData = loadStudyData();

let currentGrade = 9;
let currentSubject = '';
let currentSocialSubject = 'Lịch sử 9';

let currentBank = [];
let selectedAnswers = {};
let submittedBank = false;

let timerSeconds = 60 * 60;
let timerInterval = null;
let timerRunning = false;

let speechRecognition = null;
let speechTranscript = '';

/* =========================================================
   3. SUBJECT DATA
========================================================= */

const SUBJECTS = {
  4: [
    {
      name: 'Toán 4',
      icon: 'calculator',
      color: 'from-blue-100 to-cyan-100',
      description: 'Luyện tập tính toán và giải toán.'
    },
    {
      name: 'Tiếng Việt 4',
      icon: 'book-open',
      color: 'from-pink-100 to-rose-100',
      description: 'Đọc hiểu, từ ngữ và ngữ pháp.'
    },
    {
      name: 'Tiếng Anh 4',
      icon: 'languages',
      color: 'from-purple-100 to-violet-100',
      description: 'Từ vựng và ngữ pháp tiếng Anh.'
    },
    {
      name: 'Khoa học 4',
      icon: 'flask-conical',
      color: 'from-green-100 to-emerald-100',
      description: 'Khám phá thế giới tự nhiên.'
    },
    {
      name: 'Lịch sử và Địa lí 4',
      icon: 'globe',
      color: 'from-orange-100 to-amber-100',
      description: 'Tìm hiểu lịch sử và địa lí Việt Nam.'
    }
  ],

  9: [
    {
      name: 'KHTN 9',
      icon: 'atom',
      color: 'from-blue-100 to-indigo-100',
      description: 'Vật lí, Hóa học và Sinh học.'
    },
    {
      name: 'Lịch sử & Địa lí 9',
      icon: 'earth',
      color: 'from-orange-100 to-amber-100',
      description: 'Ôn tập Lịch sử và Địa lí lớp 9.'
    }
  ]
};

/* =========================================================
   4. STORAGE
========================================================= */

function loadStudyData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      return structuredClone(DEFAULT_DATA);
    }

    return {
      ...structuredClone(DEFAULT_DATA),
      ...JSON.parse(saved)
    };
  } catch (error) {
    console.warn('Không thể đọc dữ liệu học tập:', error);
    return structuredClone(DEFAULT_DATA);
  }
}

function saveStudyData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(studyData));
  } catch (error) {
    console.warn('Không thể lưu dữ liệu:', error);
    showToast('Không thể lưu dữ liệu trên thiết bị này.');
  }
}

/* =========================================================
   5. BASIC UTILITIES
========================================================= */

function getElement(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function showToast(message) {
  const toast = getElement('toast');

  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout(window.studyToastTimeout);

  window.studyToastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2600);
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function formatDate(dateValue) {
  return new Date(dateValue).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
}

function getQuestionBank() {
  return window.STUDY_QUESTION_BANK || {};
}

function getSubjectQuestions(subjectName) {
  const bank = getQuestionBank();
  return Array.isArray(bank[subjectName]) ? bank[subjectName] : [];
}

/* =========================================================
   6. HOME AND GRADE NAVIGATION
========================================================= */

function backToHome() {
  stopTimer();

  hideAllMainViews();

  const home = getElement('studyHome');

  if (home) {
    home.classList.remove('hidden');
  }

  currentSubject = '';
  refreshIcons();
}

function hideAllMainViews() {
  [
    'studyHome',
    'gradeView',
    'comingSoon',
    'subjectApp',
    'socialStudiesApp'
  ].forEach(id => {
    const element = getElement(id);
    if (element) element.classList.add('hidden');
  });
}

function showGrade(grade) {
  currentGrade = Number(grade);

  if (![4, 9].includes(currentGrade)) {
    showToast('Khối lớp chưa được hỗ trợ.');
    return;
  }

  hideAllMainViews();

  const gradeView = getElement('gradeView');

  if (gradeView) {
    gradeView.classList.remove('hidden');
  }

  const banner = getElement('gradeBanner');
  const title = getElement('gradeTitle');
  const description = getElement('gradeDescription');
  const count = getElement('subjectCount');

  if (title) {
    title.textContent = `Lớp ${currentGrade}`;
  }

  if (description) {
    description.textContent = currentGrade === 4
      ? 'Cùng khám phá kiến thức và luyện tập mỗi ngày!'
      : 'Không gian ôn tập và củng cố kiến thức lớp 9.';
  }

  if (count) {
    count.textContent = `${SUBJECTS[currentGrade].length} môn học`;
  }

  if (banner) {
    banner.classList.toggle('from-blue-100', currentGrade === 9);
  }

  renderSubjectGrid();
  refreshIcons();
}

function backToGrade() {
  stopTimer();

  hideAllMainViews();

  const gradeView = getElement('gradeView');

  if (gradeView) {
    gradeView.classList.remove('hidden');
  }

  refreshIcons();
}

function renderSubjectGrid() {
  const grid = getElement('subjectGrid');

  if (!grid) return;

  grid.innerHTML = SUBJECTS[currentGrade].map(subject => `
    <button
      type="button"
      onclick="openSubject('${escapeHTML(subject.name)}')"
      class="group text-left rounded-3xl p-5 bg-white border border-purple-100
             shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all"
    >
      <div class="w-14 h-14 rounded-2xl bg-gradient-to-br ${subject.color}
                  flex items-center justify-center mb-4">
        <i data-lucide="${escapeHTML(subject.icon)}"
           class="w-7 h-7 text-purple-700"></i>
      </div>

      <h3 class="font-bold text-lg text-slate-800 mb-2">
        ${escapeHTML(subject.name)}
      </h3>

      <p class="text-sm text-slate-500">
        ${escapeHTML(subject.description)}
      </p>

      <div class="mt-4 flex items-center justify-between text-purple-600 text-sm font-semibold">
        <span>Vào học</span>
        <i data-lucide="arrow-right" class="w-4 h-4"></i>
      </div>
    </button>
  `).join('');

  refreshIcons();
}

/* =========================================================
   7. OPEN SUBJECT
========================================================= */

function openSubject(subjectName) {
  currentSubject = subjectName;

  if (subjectName === 'KHTN 9') {
    openKHTN();
    return;
  }

  if (subjectName === 'Lịch sử & Địa lí 9') {
    openSocialStudies();
    return;
  }

  openGeneralSubject(subjectName);
}

function openGeneralSubject(subjectName) {
  hideAllMainViews();

  const page = getElement('comingSoon');

  if (page) {
    page.classList.remove('hidden');
  }

  const title = getElement('comingTitle');
  const description = getElement('comingDescription');

  if (title) {
    title.textContent = subjectName;
  }

  if (description) {
    const questions = getSubjectQuestions(subjectName);

    description.textContent = questions.length
      ? `Đã có ${questions.length} câu hỏi trong ngân hàng đề.`
      : 'Môn học này chưa có câu hỏi trong ngân hàng đề.';
  }

  refreshIcons();
}

/* =========================================================
   8. QUESTION BANK ENTRY POINTS
========================================================= */

function openBankForCurrentSubject() {
  if (!currentSubject) {
    showToast('Em hãy chọn môn học trước nhé.');
    return;
  }

  if (currentSubject === 'Lịch sử & Địa lí 9') {
    openBank(currentSocialSubject);
    return;
  }

  openBank(currentSubject);
}

function openBank(subjectName) {
  const questions = getSubjectQuestions(subjectName);

  currentSubject = subjectName;
  currentBank = questions;

  selectedAnswers = {};
  submittedBank = false;

  const layer = getElement('bankLayer');
  const title = getElement('bankTitle');

  if (!layer || !title) {
    showToast('Không tìm thấy giao diện ngân hàng đề.');
    return;
  }

  title.textContent = `Ngân hàng đề • ${subjectName}`;

  if (!questions.length) {
    const content = getElement('bankContent');

    if (content) {
      content.innerHTML = `
        <div class="text-center py-12">
          <div class="text-5xl mb-4">📚</div>
          <h3 class="text-xl font-bold text-slate-800 mb-2">
            Chưa có câu hỏi
          </h3>
          <p class="text-slate-500">
            Ngân hàng đề của môn ${escapeHTML(subjectName)}
            hiện chưa có dữ liệu.
          </p>
        </div>
      `;
    }

    layer.classList.remove('hidden');
    refreshIcons();
    return;
  }

  renderBankQuestions();

  layer.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  refreshIcons();
}

function closeBank() {
  const layer = getElement('bankLayer');

  if (layer) {
    layer.classList.add('hidden');
  }

  document.body.style.overflow = '';
}

/* =========================================================
   9. RENDER QUESTION BANK
========================================================= */

function renderBankQuestions() {
  const content = getElement('bankContent');

  if (!content) return;

  const total = currentBank.length;
  const answered = Object.keys(selectedAnswers).length;

  content.innerHTML = `
    <div class="mb-6">
      <div class="flex justify-between text-sm text-slate-500 mb-2">
        <span>${total} câu hỏi</span>
        <span>${answered}/${total} câu đã chọn</span>
      </div>

      <div class="h-2 bg-purple-100 rounded-full overflow-hidden">
        <div
          id="bankProgressBar"
          class="h-full bg-purple-500 rounded-full transition-all"
          style="width:${total ? answered / total * 100 : 0}%"
        ></div>
      </div>
    </div>

    <div class="space-y-5">
      ${currentBank.map((question, index) => {
        const options = Array.isArray(question.options)
          ? question.options
          : [];

        const selected = selectedAnswers[index];

        return `
          <section class="rounded-2xl border border-purple-100 p-4 sm:p-5 bg-white">
            <div class="flex gap-3 mb-4">
              <span class="shrink-0 w-8 h-8 rounded-xl bg-purple-100
                           text-purple-700 font-bold flex items-center justify-center">
                ${index + 1}
              </span>

              <h3 class="font-semibold text-slate-800 leading-relaxed">
                ${escapeHTML(question.question)}
              </h3>
            </div>

            <div class="space-y-2 ml-0 sm:ml-11">
              ${options.map((option, optionIndex) => {
                const isSelected = selected === optionIndex;
                const isCorrect = submittedBank &&
                  optionIndex === normalizeAnswer(question);

                const isWrongSelected = submittedBank &&
                  isSelected && !isCorrect;

                let classes = 'border-slate-200 hover:border-purple-300';

                if (isSelected) {
                  classes = 'border-purple-500 bg-purple-50';
                }

                if (isCorrect) {
                  classes = 'border-green-500 bg-green-50';
                }

                if (isWrongSelected) {
                  classes = 'border-red-400 bg-red-50';
                }

                return `
                  <label class="flex gap-3 items-start rounded-xl border p-3
                                cursor-pointer transition ${classes}">
                    <input
                      type="radio"
                      name="question-${index}"
                      value="${optionIndex}"
                      ${isSelected ? 'checked' : ''}
                      ${submittedBank ? 'disabled' : ''}
                      onchange="selectBankAnswer(${index}, ${optionIndex})"
                      class="mt-1 accent-purple-600"
                    >

                    <span class="text-sm text-slate-700">
                      <strong class="mr-1">
                        ${String.fromCharCode(65 + optionIndex)}.
                      </strong>
                      ${escapeHTML(option)}
                    </span>
                  </label>
                `;
              }).join('')}
            </div>

            ${submittedBank ? `
              <div class="mt-4 ml-0 sm:ml-11 rounded-xl p-3
                          ${selected === normalizeAnswer(question)
                            ? 'bg-green-50 text-green-800'
                            : 'bg-amber-50 text-amber-800'}">
                <p class="font-semibold text-sm mb-1">
                  ${selected === normalizeAnswer(question)
                    ? '✓ Chính xác!'
                    : 'Đáp án đúng: ' +
                      String.fromCharCode(65 + normalizeAnswer(question))}
                </p>

                <p class="text-sm">
                  ${escapeHTML(question.explanation || 'Chưa có lời giải cho câu hỏi này.')}
                </p>
              </div>
            ` : ''}
          </section>
        `;
      }).join('')}
    </div>

    <div class="sticky bottom-0 bg-white/95 backdrop-blur border-t border-purple-100
                mt-6 py-4 flex flex-wrap gap-3 justify-between items-center">
      <p class="text-sm text-slate-500">
        ${submittedBank ? 'Đã hoàn thành bài luyện tập.' : 'Hãy chọn đáp án cho các câu hỏi.'}
      </p>

      ${submittedBank
        ? `
          <button
            onclick="restartBank()"
            class="px-5 py-3 rounded-xl bg-purple-600 text-white font-semibold"
          >
            Làm lại
          </button>
        `
        : `
          <button
            onclick="submitBank()"
            class="px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-700
                   text-white font-semibold"
          >
            Nộp bài
          </button>
        `
      }
    </div>
  `;

  const progress = getElement('bankProgressBar');

  if (progress) {
    progress.style.width = `${total ? answered / total * 100 : 0}%`;
  }

  refreshIcons();
}

function selectBankAnswer(questionIndex, optionIndex) {
  if (submittedBank) return;

  selectedAnswers[questionIndex] = optionIndex;

  const answered = Object.keys(selectedAnswers).length;
  const progress = getElement('bankProgressBar');

  if (progress) {
    progress.style.width = `${answered / currentBank.length * 100}%`;
  }

  const content = getElement('bankContent');
  const countText = content?.querySelector('.mb-6 span:last-child');

  if (countText) {
    countText.textContent = `${answered}/${currentBank.length} câu đã chọn`;
  }
}

function normalizeAnswer(question) {
  if (Number.isInteger(question.answer)) {
    return question.answer;
  }

  if (typeof question.answer === 'string') {
    const answer = question.answer.trim().toUpperCase();

    if (/^[A-D]$/.test(answer)) {
      return answer.charCodeAt(0) - 65;
    }

    if (Array.isArray(question.options)) {
      return question.options.findIndex(
        option => String(option).trim() === question.answer.trim()
      );
    }
  }

  return -1;
}

/* =========================================================
   10. SUBMIT AND SCORE
========================================================= */

function submitBank() {
  if (!currentBank.length) return;

  const answered = Object.keys(selectedAnswers).length;

  if (answered < currentBank.length) {
    const confirmSubmit = window.confirm(
      `Em mới trả lời ${answered}/${currentBank.length} câu. Em vẫn muốn nộp bài chứ?`
    );

    if (!confirmSubmit) return;
  }

  let correct = 0;

  currentBank.forEach((question, index) => {
    if (selectedAnswers[index] === normalizeAnswer(question)) {
      correct++;
    }
  });

  submittedBank = true;

  const total = currentBank.length;
  const score10 = total ? Math.round(correct / total * 1000) / 100 : 0;
  const percentage = total ? Math.round(correct / total * 100) : 0;

  studyData.completed += 1;
  studyData.coins += correct * 2;

  updateStudyStreak();

  const record = {
    subject: currentSubject,
    date: new Date().toISOString(),
    correct,
    total,
    score: score10,
    percentage
  };

  studyData.history.unshift(record);
  studyData.history = studyData.history.slice(0, 100);

  saveStudyData();
  updateDashboard();

  renderBankQuestions();

  const content = getElement('bankContent');

  if (content) {
    const result = document.createElement('div');

    result.className = 'rounded-2xl bg-purple-50 border border-purple-200 p-5 mb-6';

    result.innerHTML = `
      <div class="text-center">
        <p class="text-sm text-purple-600 font-semibold mb-2">
          KẾT QUẢ BÀI LUYỆN TẬP
        </p>

        <div class="text-4xl font-bold text-purple-700 mb-2">
          ${score10}/10
        </div>

        <p class="text-slate-700 font-semibold">
          ${correct}/${total} câu đúng (${percentage}%)
        </p>

        <p class="text-sm text-slate-500 mt-2">
          ${percentage >= 80
            ? 'Làm tốt lắm! Hãy tiếp tục phát huy nhé!'
            : 'Hãy xem lại lời giải và thử sức lần nữa nhé!'}
        </p>

        <p class="text-sm text-amber-600 mt-2">
          +${correct * 2} xu
        </p>
      </div>
    `;

    content.prepend(result);
    content.scrollTop = 0;
  }

  showToast(`Hoàn thành! Em nhận được ${correct * 2} xu.`);
}

function restartBank() {
  selectedAnswers = {};
  submittedBank = false;
  renderBankQuestions();
}

function updateStudyStreak() {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000)
    .toISOString()
    .slice(0, 10);

  if (studyData.lastStudyDate === today) {
    return;
  }

  if (studyData.lastStudyDate === yesterday) {
    studyData.streak += 1;
  } else {
    studyData.streak = 1;
  }

  studyData.lastStudyDate = today;
}

/* =========================================================
   11. BANK HISTORY
========================================================= */

function showBankHistory() {
  const layer = getElement('bankLayer');
  const title = getElement('bankTitle');
  const content = getElement('bankContent');

  if (!layer || !title || !content) return;

  title.textContent = 'Lịch sử luyện tập';

  if (!studyData.history.length) {
    content.innerHTML = `
      <div class="text-center py-12">
        <div class="text-5xl mb-4">📖</div>
        <h3 class="font-bold text-xl text-slate-800 mb-2">
          Chưa có lịch sử
        </h3>
        <p class="text-slate-500">
          Kết quả các bài luyện tập sẽ xuất hiện tại đây.
        </p>
      </div>
    `;
  } else {
    content.innerHTML = `
      <div class="space-y-3">
        ${studyData.history.map((item, index) => `
          <div class="rounded-2xl border border-purple-100 p-4 flex
                      justify-between gap-4 items-center">
            <div>
              <p class="font-bold text-slate-800">
                ${escapeHTML(item.subject)}
              </p>

              <p class="text-xs text-slate-500 mt-1">
                ${formatDate(item.date)}
              </p>

              <p class="text-sm text-slate-600 mt-1">
                ${item.correct}/${item.total} câu đúng
              </p>
            </div>

            <div class="text-right shrink-0">
              <p class="text-xl font-bold text-purple-700">
                ${item.score}/10
              </p>
              <p class="text-xs text-slate-500">
                ${item.percentage}%
              </p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  layer.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

/* =========================================================
   12. KHTN 9 - FORMULAS
========================================================= */

const KHTN_FORMULAS = [
  {
    title: 'Định luật Ôm',
    formula: 'I = U / R',
    description: 'Cường độ dòng điện bằng hiệu điện thế chia cho điện trở.'
  },
  {
    title: 'Công suất điện',
    formula: 'P = U × I',
    description: 'Công suất điện bằng hiệu điện thế nhân cường độ dòng điện.'
  },
  {
    title: 'Công của dòng điện',
    formula: 'A = P × t',
    description: 'Công của dòng điện bằng công suất nhân thời gian.'
  },
  {
    title: 'Điện trở tương đương nối tiếp',
    formula: 'R = R₁ + R₂',
    description: 'Điện trở tương đương bằng tổng các điện trở thành phần.'
  },
  {
    title: 'Điện trở tương đương song song',
    formula: '1/R = 1/R₁ + 1/R₂',
    description: 'Nghịch đảo điện trở tương đương bằng tổng các nghịch đảo.'
  },
  {
    title: 'Khối lượng riêng',
    formula: 'D = m / V',
    description: 'Khối lượng riêng bằng khối lượng chia thể tích.'
  }
];

function openKHTN() {
  hideAllMainViews();

  const page = getElement('subjectApp');

  if (page) {
    page.classList.remove('hidden');
  }

  currentSubject = 'KHTN 9';

  renderFormulas();
  renderKHTNQuizPreview();
  renderChecklist();
  updateDashboard();
  resetTimer();

  switchTab('theory');

  refreshIcons();
}

function renderFormulas() {
  const grid = getElement('formulaGrid');

  if (!grid) return;

  grid.innerHTML = KHTN_FORMULAS.map(item => `
    <div class="rounded-2xl border border-purple-100 bg-white p-4">
      <h3 class="font-bold text-slate-800 mb-3">
        ${escapeHTML(item.title)}
      </h3>

      <div class="rounded-xl bg-purple-50 text-purple-700 p-3
                  text-center text-xl font-bold mb-3">
        ${escapeHTML(item.formula)}
      </div>

      <p class="text-sm text-slate-500">
        ${escapeHTML(item.description)}
      </p>
    </div>
  `).join('');
}

function renderKHTNQuizPreview() {
  const list = getElement('quizList');

  if (!list) return;

  const questions = getSubjectQuestions('KHTN 9');

  if (!questions.length) {
    list.innerHTML = `
      <p class="text-slate-500 text-sm">
        Chưa có câu hỏi KHTN 9 trong question-bank.js.
      </p>
    `;
    return;
  }

  list.innerHTML = `
    <div class="rounded-2xl bg-white border border-purple-100 p-5">
      <div class="flex items-center justify-between gap-4">
        <div>
          <h3 class="font-bold text-slate-800">
            Ngân hàng đề KHTN 9
          </h3>
          <p class="text-sm text-slate-500 mt-1">
            ${questions.length} câu hỏi trắc nghiệm
          </p>
        </div>

        <button
          onclick="openBank('KHTN 9')"
          class="rounded-xl bg-purple-600 text-white px-4 py-3
                 font-semibold text-sm"
        >
          Bắt đầu
        </button>
      </div>
    </div>
  `;
}

/* =========================================================
   13. KHTN 9 - TABS
========================================================= */

function switchTab(tabName) {
  const validTabs = ['theory', 'quiz', 'strategy'];

  if (!validTabs.includes(tabName)) return;

  validTabs.forEach(name => {
    const panel = getElement(`tab-${name}`);
    const button = getElement(`tab-btn-${name}`);

    if (panel) {
      panel.classList.toggle('hidden', name !== tabName);
    }

    if (button) {
      button.classList.toggle('bg-purple-600', name === tabName);
      button.classList.toggle('text-white', name === tabName);
      button.classList.toggle('bg-white', name !== tabName);
    }
  });

  refreshIcons();
}

/* =========================================================
   14. KHTN 9 - CHECKLIST
========================================================= */

const CHECKLIST_ITEMS = [
  'Ôn lại kiến thức Vật lí.',
  'Ôn lại kiến thức Hóa học.',
  'Ôn lại kiến thức Sinh học.',
  'Học và ghi nhớ các công thức quan trọng.',
  'Làm bài tập vận dụng.',
  'Kiểm tra lại những câu trả lời sai.'
];

function renderChecklist() {
  const container = getElement('checklistContainer');

  if (!container) return;

  container.innerHTML = CHECKLIST_ITEMS.map((item, index) => {
    const key = `khtn-${index}`;
    const checked = Boolean(studyData.checklist[key]);

    return `
      <label class="flex gap-3 items-center p-3 rounded-xl
                    border border-purple-100 bg-white cursor-pointer">
        <input
          type="checkbox"
          ${checked ? 'checked' : ''}
          onchange="toggleChecklist('${key}', this.checked)"
          class="w-5 h-5 accent-purple-600"
        >

        <span class="text-sm text-slate-700">
          ${escapeHTML(item)}
        </span>
      </label>
    `;
  }).join('');

  updateChecklistCount();
}

function toggleChecklist(key, checked) {
  studyData.checklist[key] = checked;
  saveStudyData();
  updateChecklistCount();
}

function updateChecklistCount() {
  const count = getElement('checklistCount');

  if (!count) return;

  const completed = CHECKLIST_ITEMS.filter((item, index) => {
    return Boolean(studyData.checklist[`khtn-${index}`]);
  }).length;

  count.textContent = `${completed}/${CHECKLIST_ITEMS.length} nhiệm vụ`;
}

/* =========================================================
   15. STUDY TIMER
========================================================= */

function updateTimerDisplay() {
  const display = getElement('timerDisplay');

  if (!display) return;

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;

  display.textContent =
    `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progress = getElement('timerProgressBar');

  if (progress) {
    const percentage = ((3600 - timerSeconds) / 3600) * 100;
    progress.style.width = `${percentage}%`;
  }

  const status = getElement('timerStatus');

  if (status) {
    status.textContent = timerRunning
      ? 'Đang tập trung học tập'
      : timerSeconds === 0
        ? 'Đã hoàn thành phiên học'
        : 'Sẵn sàng bắt đầu';
  }

  const button = getElement('timerToggleBtn');

  if (button) {
    button.textContent = timerRunning ? 'Tạm dừng' : 'Bắt đầu';
  }
}

function toggleTimer() {
  if (timerRunning) {
    stopTimer();
    return;
  }

  if (timerSeconds <= 0) {
    resetTimer();
  }

  timerRunning = true;

  timerInterval = setInterval(() => {
    timerSeconds--;

    if (timerSeconds <= 0) {
      timerSeconds = 0;
      stopTimer();

      showToast('Hoàn thành 60 phút học tập! 🎉');

      studyData.coins += 10;
      saveStudyData();
      updateDashboard();
    }

    updateTimerDisplay();
  }, 1000);

  updateTimerDisplay();
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
  updateTimerDisplay();
}

function resetTimer() {
  stopTimer();

  timerSeconds = 60 * 60;

  updateTimerDisplay();
}

/* =========================================================
   16. SOCIAL STUDIES 9
========================================================= */

function openSocialStudies() {
  hideAllMainViews();

  const page = getElement('socialStudiesApp');

  if (page) {
    page.classList.remove('hidden');
  }

  currentSocialSubject = 'Lịch sử 9';
  currentSubject = 'Lịch sử & Địa lí 9';

  selectSocialSubject(currentSocialSubject);
  switchSocialTab('mcq');

  refreshIcons();
}

function selectSocialSubject(subjectName) {
  if (!['Lịch sử 9', 'Địa lí 9'].includes(subjectName)) {
    return;
  }

  currentSocialSubject = subjectName;

  const name = getElement('socialSubjectName');

  if (name) {
    name.textContent = subjectName;
  }

  document.querySelectorAll('[data-social-subject]').forEach(button => {
    const active = button.dataset.socialSubject === subjectName;

    button.classList.toggle('bg-purple-600', active);
    button.classList.toggle('text-white', active);
  });

  switchSocialTab('mcq');
}

function switchSocialTab(tabName) {
  const validTabs = ['mcq', 'truefalse', 'short', 'essay'];

  if (!validTabs.includes(tabName)) return;

  document.querySelectorAll('[data-social-tab]').forEach(button => {
    const active = button.dataset.socialTab === tabName;

    button.classList.toggle('bg-purple-600', active);
    button.classList.toggle('text-white', active);
  });

  renderSocialContent(tabName);
}

function renderSocialContent(tabName) {
  const content = getElement('socialContent');

  if (!content) return;

  if (tabName === 'mcq') {
    const questions = getSubjectQuestions(currentSocialSubject);

    content.innerHTML = `
      <div class="rounded-2xl bg-white border border-purple-100 p-5">
        <h3 class="font-bold text-lg text-slate-800 mb-2">
          Trắc nghiệm ${escapeHTML(currentSocialSubject)}
        </h3>

        <p class="text-sm text-slate-500 mb-4">
          ${questions.length
            ? `Hiện có ${questions.length} câu hỏi trong ngân hàng đề.`
            : 'Chưa có câu hỏi trong ngân hàng đề.'}
        </p>

        <button
          onclick="openBank('${escapeHTML(currentSocialSubject)}')"
          class="rounded-xl bg-purple-600 text-white px-5 py-3 font-semibold"
        >
          Làm bài trắc nghiệm
        </button>
      </div>
    `;
    return;
  }

  const messages = {
    truefalse: {
      title: 'Câu hỏi đúng / sai',
      description: 'Phần này cần dữ liệu câu hỏi đúng / sai riêng. Hiện tại question-bank.js đang sử dụng cấu trúc trắc nghiệm 4 lựa chọn.'
    },
    short: {
      title: 'Câu hỏi trả lời ngắn',
      description: 'Phần này cần bộ câu hỏi và đáp án ngắn riêng để hệ thống có thể chấm tự động chính xác.'
    },
    essay: {
      title: 'Câu hỏi tự luận',
      description: 'Phần này cần đề bài và hướng dẫn chấm tự luận. Hệ thống chưa tự động chấm nội dung tự luận.'
    }
  };

  const message = messages[tabName];

  content.innerHTML = `
    <div class="rounded-2xl border border-purple-100 bg-white p-6">
      <div class="text-4xl mb-3">📚</div>

      <h3 class="font-bold text-lg text-slate-800 mb-2">
        ${message.title}
      </h3>

      <p class="text-sm text-slate-500 leading-relaxed">
        ${message.description}
      </p>
    </div>
  `;
}

/* =========================================================
   17. VOICE CHECK - SPEECH RECOGNITION
========================================================= */

function startVoiceCheck() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt này chưa hỗ trợ nhận diện giọng nói. Hãy thử Chrome.');
    return;
  }

  if (speechRecognition) {
    try {
      speechRecognition.stop();
    } catch (error) {
      // Recognition may already be stopped.
    }
  }

  speechTranscript = '';

  const transcriptBox = getElement('voiceTranscript');
  const resultBox = getElement('voiceResult');
  const status = getElement('voiceStatus');

  if (transcriptBox) {
    transcriptBox.textContent = 'Đang chờ giọng nói...';
  }

  if (resultBox) {
    resultBox.textContent = '';
  }

  if (status) {
    status.textContent = 'Đang nghe...';
  }

  speechRecognition = new SpeechRecognition();

  speechRecognition.lang = 'vi-VN';
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;

  speechRecognition.onresult = event => {
    let finalText = '';
    let interimText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += transcript + ' ';
      } else {
        interimText += transcript;
      }
    }

    speechTranscript += finalText;

    if (transcriptBox) {
      transcriptBox.textContent =
        (speechTranscript + interimText).trim() || 'Đang nhận diện...';
    }
  };

  speechRecognition.onerror = event => {
    if (status) {
      status.textContent = `Lỗi nhận diện: ${event.error}`;
    }

    if (event.error !== 'no-speech') {
      showToast('Không thể nhận diện giọng nói. Em thử lại nhé.');
    }
  };

  speechRecognition.onend = () => {
    if (status) {
      status.textContent = 'Đã dừng nhận diện.';
    }
  };

  try {
    speechRecognition.start();
  } catch (error) {
    showToast('Không thể khởi động micro. Hãy kiểm tra quyền truy cập.');
  }
}

function stopVoiceCheck() {
  if (speechRecognition) {
    try {
      speechRecognition.stop();
    } catch (error) {
      // Ignore stop errors.
    }
  }

  const transcriptBox = getElement('voiceTranscript');
  const resultBox = getElement('voiceResult');
  const status = getElement('voiceStatus');

  if (status) {
    status.textContent = 'Đã hoàn thành nhận diện.';
  }

  if (transcriptBox) {
    transcriptBox.textContent =
      speechTranscript.trim() || 'Chưa nhận diện được nội dung.';
  }

  if (resultBox) {
    resultBox.textContent = speechTranscript.trim()
      ? 'Đã ghi nhận nội dung em đọc. Muốn chấm đúng/sai tự động, cần có đoạn văn hoặc đáp án chuẩn để đối chiếu.'
      : 'Chưa có nội dung được nhận diện.';
  }
}

/* =========================================================
   18. DASHBOARD
========================================================= */

function updateDashboard() {
  const coins = getElement('coinsDisplay');
  const streak = getElement('streakDisplay');
  const progressText = getElement('progressText');
  const progressBar = getElement('progressBar');

  if (coins) {
    coins.textContent = studyData.coins;
  }

  if (streak) {
    streak.textContent = studyData.streak;
  }

  if (progressText) {
    progressText.textContent = studyData.completed;
  }

  if (progressBar) {
    const percentage = Math.min(studyData.completed * 10, 100);
    progressBar.style.width = `${percentage}%`;
  }
}

/* =========================================================
   19. RESET DATA
========================================================= */

function closeResetModal() {
  const modal = getElement('resetModal');

  if (modal) {
    modal.classList.add('hidden');
  }
}

function confirmReset() {
  const confirmed = window.confirm(
    'Em có chắc chắn muốn xóa toàn bộ tiến trình học tập và lịch sử làm bài trên thiết bị này không?'
  );

  if (!confirmed) return;

  studyData = structuredClone(DEFAULT_DATA);

  saveStudyData();

  selectedAnswers = {};
  submittedBank = false;

  resetTimer();
  renderChecklist();
  updateDashboard();

  closeResetModal();

  showToast('Đã đặt lại tiến trình học tập.');
}

/* =========================================================
   20. KEYBOARD AND MODAL EVENTS
========================================================= */

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeBank();
  }
});

document.addEventListener('click', event => {
  const layer = getElement('bankLayer');

  if (layer && event.target === layer) {
    closeBank();
  }
});

/* =========================================================
   21. INITIALIZATION
========================================================= */

function initializeStudyStudio() {
  updateDashboard();

  if (getElement('subjectGrid')) {
    renderSubjectGrid();
  }

  if (getElement('formulaGrid')) {
    renderFormulas();
  }

  if (getElement('checklistContainer')) {
    renderChecklist();
  }

  updateTimerDisplay();

  // Mở trang chủ khi bắt đầu.
  hideAllMainViews();

  const home = getElement('studyHome');

  if (home) {
    home.classList.remove('hidden');
  }

  refreshIcons();

  console.log('Study Studio initialized successfully.');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeStudyStudio);
} else {
  initializeStudyStudio();
}

/* =========================================================
   22. EXPOSE FUNCTIONS TO HTML
========================================================= */

window.showGrade = showGrade;
window.backToHome = backToHome;
window.backToGrade = backToGrade;

window.openSubject = openSubject;

window.switchTab = switchTab;
window.toggleTimer = toggleTimer;
window.resetTimer = resetTimer;

window.openBank = openBank;
window.closeBank = closeBank;
window.openBankForCurrentSubject = openBankForCurrentSubject;
window.showBankHistory = showBankHistory;
window.selectBankAnswer = selectBankAnswer;
window.submitBank = submitBank;
window.restartBank = restartBank;

window.selectSocialSubject = selectSocialSubject;
window.switchSocialTab = switchSocialTab;

window.startVoiceCheck = startVoiceCheck;
window.stopVoiceCheck = stopVoiceCheck;

window.toggleChecklist = toggleChecklist;

window.closeResetModal = closeResetModal;
window.confirmReset = confirmReset;
