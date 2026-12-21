
/* =========================================================
   STUDY STUDIO
   APP.JS — QUESTION BANK INTEGRATION
   Yêu cầu: question-bank.js phải được tải trước app.js
========================================================= */

/* 1. TAILWIND CONFIG */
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
            50: '#F5F3FF',
            100: '#EDE9FE',
            200: '#DDD6FE',
            400: '#A78BFA',
            500: '#8B5CF6',
            600: '#7C3AED'
          },
          mint: {
            50: '#ECFDF5',
            100: '#D1FAE5',
            200: '#A8DCC8',
            400: '#6EE7B7',
            500: '#10B981',
            600: '#059669'
          },
          cream: '#FFFDF9',
          babyblue: '#BFDBFE',
          blush: '#FBCFE8'
        }
      }
    }
  };
}

/* 2. GLOBAL STATE */
const STORAGE_KEY = 'studyStudio_v2';

let selectedGrade = '9';
let currentKhtnTab = 'theory';
let currentSocialTab = 'mcq';
let currentSocialSubject = 'history9';
let currentKhtnType = 'mcq';

let studyState = {
  coins: 10,
  streak: 0,
  completed: [],
  checklist: [],
  answered: {},
  lastStudyDate: ''
};

let timerInterval = null;
let timerRemaining = 3600;
let timerRunning = false;

let recognition = null;
let voiceTranscript = '';
let toastTimeout = null;

/* 3. SUBJECT DATA */
const SUBJECTS = {
  '4': [
    {
      name: 'Toán 4',
      icon: 'calculator',
      description: 'Số học, phép tính và hình học.'
    },
    {
      name: 'Tiếng Việt 4',
      icon: 'book-open',
      description: 'Đọc hiểu, luyện từ và câu, tập làm văn.'
    },
    {
      name: 'Tiếng Anh 4',
      icon: 'languages',
      description: 'Từ vựng, ngữ pháp và giao tiếp.'
    },
    {
      name: 'Khoa học 4',
      icon: 'flask-conical',
      description: 'Con người, vật chất và năng lượng.'
    },
    {
      name: 'Lịch sử và Địa lí 4',
      icon: 'globe',
      description: 'Kiến thức lịch sử và địa lí.'
    }
  ],

  '9': [
    {
      name: 'KHTN 9',
      icon: 'atom',
      description: 'Vật lí, Hóa học và Sinh học.',
      active: true
    },
    {
      name: 'Lịch sử & Địa lí 9',
      icon: 'globe-2',
      description: 'Lịch sử thế giới, Việt Nam và Địa lí Việt Nam.',
      active: true
    }
  ]
};

const CHECKLIST_ITEMS = [
  'Ôn tập kiến thức trọng tâm',
  'Đọc lại công thức cần nhớ',
  'Làm bài tập vận dụng',
  'Kiểm tra lại đáp án',
  'Ghi chú nội dung chưa hiểu'
];

const SOCIAL_TYPES = {
  mcq: 'Trắc nghiệm',
  tf: 'Đúng / Sai',
  short: 'Trả lời ngắn',
  essay: 'Tự luận'
};

/* 4. UTILITIES */
function $(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function showToast(message) {
  const toast = $('toast');
  if (!toast) {
    console.log(message);
    return;
  }

  toast.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

/* 5. SAVE / LOAD */
function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      studyState = {
        ...studyState,
        ...JSON.parse(saved)
      };
    }
  } catch (error) {
    console.warn('Không thể tải tiến độ:', error);
  }

  updateDashboard();
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(studyState)
    );
  } catch (error) {
    console.warn('Không thể lưu tiến độ:', error);
  }
}

function updateDashboard() {
  if ($('coinsDisplay')) {
    $('coinsDisplay').textContent = studyState.coins;
  }

  if ($('streakDisplay')) {
    $('streakDisplay').textContent = studyState.streak;
  }

  const total = Math.max(studyState.completed.length, 0);
  const percent = Math.min(total, 100);

  if ($('progressText')) {
    $('progressText').textContent = percent + '%';
  }

  if ($('progressBar')) {
    $('progressBar').style.width = percent + '%';
  }
}

/* 6. SCREEN NAVIGATION */
const SCREEN_IDS = [
  'studyHome',
  'gradeView',
  'comingSoon',
  'socialStudiesApp',
  'subjectApp'
];

function showSection(id) {
  SCREEN_IDS.forEach(screenId => {
    $(screenId)?.classList.add('hidden');
  });

  $(id)?.classList.remove('hidden');

  const nav = $('subjectAppNav');

  if (nav) {
    nav.classList.toggle('hidden', id !== 'subjectApp');
  }

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });

  refreshIcons();
}

function backToHome() {
  showSection('studyHome');
}

function backToGrade() {
  showSection('gradeView');
}

function backToSubjects() {
  showSection('gradeView');
}

/* 7. GRADE SELECTION */
function showGrade(grade) {
  selectedGrade = String(grade);

  showSection('gradeView');

  const subjects = SUBJECTS[selectedGrade] || [];

  if ($('gradeTitle')) {
    $('gradeTitle').textContent = 'LỚP ' + selectedGrade;
  }

  if ($('gradeDescription')) {
    $('gradeDescription').textContent =
      selectedGrade === '9'
        ? 'Chọn môn học để ôn tập, luyện đề và kiểm tra kiến thức.'
        : 'Chọn môn học để bắt đầu ôn tập.';
  }

  if ($('subjectCount')) {
    $('subjectCount').textContent =
      subjects.length + ' môn học';
  }

  if ($('gradeBanner')) {
    $('gradeBanner').style.background =
      selectedGrade === '9'
        ? 'linear-gradient(115deg,#30275f,#5946a2,#318e88)'
        : 'linear-gradient(115deg,#b45309,#ea8a35,#e9a23b)';
  }

  const grid = $('subjectGrid');
  if (!grid) return;

  grid.innerHTML = subjects.map((subject, index) => `
    <button
      type="button"
      onclick="openSubjectByIndex(${index})"
      class="bento-card bg-white/90 rounded-3xl p-6 text-left shadow-sm hover:-translate-y-1 hover:shadow-lg transition">

      <div class="w-12 h-12 rounded-2xl
        ${subject.active ? 'bg-violet-100 text-violet-600' : 'bg-slate-100 text-slate-500'}
        grid place-items-center">

        <i data-lucide="${subject.icon}" class="w-6 h-6"></i>
      </div>

      <h3 class="font-extrabold text-lg text-slate-800 mt-5">
        ${escapeHTML(subject.name)}
      </h3>

      <p class="text-xs text-slate-500 mt-2 leading-6">
        ${escapeHTML(subject.description)}
      </p>

      <div class="mt-5 text-xs font-bold
        ${subject.active ? 'text-violet-600' : 'text-slate-400'}">

        ${subject.active ? 'Vào học ngay →' : 'Sắp có nội dung →'}
      </div>
    </button>
  `).join('');

  refreshIcons();
}

function openSubjectByIndex(index) {
  const subject = (SUBJECTS[selectedGrade] || [])[index];
  if (!subject) return;

  openSubject(subject.name, Boolean(subject.active));
}

function openSubject(name, active = false) {
  if (selectedGrade === '9' && name === 'KHTN 9') {
    showSection('subjectApp');
    switchTab('theory');
    return;
  }

  if (
    selectedGrade === '9' &&
    name === 'Lịch sử & Địa lí 9'
  ) {
    showSection('socialStudiesApp');
    switchSocialTab('mcq');
    return;
  }

  if ($('comingTitle')) {
    $('comingTitle').textContent = name;
  }

  showSection('comingSoon');
}

/* 8. KHTN TABS
   Không ghi đè nội dung lý thuyết có sẵn trong index.html.
*/
function switchTab(tab) {
  const validTabs = ['theory', 'quiz', 'strategy'];
  if (!validTabs.includes(tab)) return;

  currentKhtnTab = tab;

  validTabs.forEach(key => {
    const button = $('tab-btn-' + key);
    const section = $('tab-' + key);

    if (button) {
      button.classList.toggle('tab-pill-active', key === tab);
    }

    if (section) {
      section.classList.toggle('hidden', key !== tab);
    }
  });

  if (tab === 'quiz') {
    renderKhtnBank();
  }

  refreshIcons();
}

/* 9. QUESTION BANK ACCESS */
function getBank(subject) {
  return window.QUESTION_BANK?.[subject] || null;
}

function getQuestionTypeData(bank, type) {
  if (!bank) return [];

  if (type === 'mcq') return bank.mcq || [];
  if (type === 'tf') return bank.trueFalse || [];
  if (type === 'short') return bank.shortAnswer || [];
  if (type === 'essay') return bank.essays || bank.essay || [];

  return [];
}

function getQuestionContainer() {
  return $('quizList') || $('quizContainer');
}

/* 10. QUESTION CARD */
function questionCard(title, body, index, subject, type) {
  return `
    <article class="glass-card rounded-3xl p-5 sm:p-6 shadow-sm border border-white">

      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span class="text-xs font-bold px-3 py-1.5 rounded-full bg-violet-100 text-violet-600">
          ${escapeHTML(title)}
        </span>

        <span class="text-xs text-slate-400">
          ${escapeHTML(SOCIAL_TYPES[type] || 'Luyện tập')}
        </span>
      </div>

      ${body}

    </article>
  `;
}

/* 11. MCQ RENDERING */
function renderMCQ(subject) {
  const bank = getBank(subject);
  const questions = bank?.mcq || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có câu hỏi trắc nghiệm.</p>';
  }

  return questions.map((q, index) => {
    const id = `${subject}_mcq_${index}`;
    const saved = studyState.answered[id];
    const options = q.options || [];

    const optionHTML = options.map((option, optionIndex) => {
      const letter = String.fromCharCode(65 + optionIndex);
      const isCorrect = q.answer === letter;
      const isSelected = saved?.choice === letter;

      let classes =
        'w-full text-left p-3 rounded-2xl border text-sm transition ';

      if (!saved) {
        classes +=
          'bg-white border-violet-100 hover:bg-violet-50 hover:border-violet-300 text-slate-700';
      } else if (isCorrect) {
        classes +=
          'bg-emerald-50 border-emerald-400 text-emerald-700 font-semibold';
      } else if (isSelected) {
        classes +=
          'bg-rose-50 border-rose-400 text-rose-700';
      } else {
        classes +=
          'bg-slate-50 border-slate-100 text-slate-400';
      }

      return `
        <button
          type="button"
          ${saved || !q.answer ? 'disabled' : ''}
          onclick="submitMCQ('${id}','${subject}',${index},'${letter}')"
          class="${classes}">

          <span class="font-extrabold mr-2">${letter}.</span>
          ${escapeHTML(option)}
        </button>
      `;
    }).join('');

    const answerHTML = q.answer
      ? `
        <div class="mt-4 rounded-2xl p-3 text-sm
          ${saved?.correct
            ? 'bg-emerald-50 text-emerald-800'
            : saved
              ? 'bg-rose-50 text-rose-800'
              : 'bg-violet-50 text-violet-700'}">

          ${saved
            ? (saved.correct ? '✓ Chính xác!' : `Đáp án đúng: ${q.answer}`)
            : 'Chọn một đáp án để kiểm tra.'}
        </div>
      `
      : `
        <div class="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          Câu này cần hình minh họa để xác định đáp án. Chưa tự động chấm điểm.
        </div>
      `;

    return questionCard(
      `Câu ${index + 1}`,
      `
        <p class="font-semibold text-slate-800 text-sm sm:text-base leading-7">
          ${escapeHTML(q.q || q.question || 'Chưa có nội dung câu hỏi.')}
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
          ${optionHTML}
        </div>

        ${answerHTML}
      `,
      index,
      subject,
      'mcq'
    );
  }).join('');
}

function submitMCQ(id, subject, index, choice) {
  if (studyState.answered[id]) return;

  const q = getBank(subject)?.mcq?.[index];
  if (!q || !q.answer) return;

  const correct = choice === q.answer;

  studyState.answered[id] = {
    choice,
    correct,
    type: 'mcq'
  };

  if (correct) {
    studyState.coins += 2;
    studyState.streak++;
    studyState.completed.push(id);
    showToast('Chính xác! +2 xu 🎉');
  } else {
    studyState.streak = 0;
    showToast('Chưa đúng rồi. Em xem lại đáp án nhé.');
  }

  saveState();
  updateDashboard();
  renderCurrentQuestionBank();
}

/* 12. TRUE / FALSE */
function renderTF(subject) {
  const questions = getBank(subject)?.trueFalse || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có dữ liệu đúng / sai.</p>';
  }

  return questions.map((answers, index) => {
    const id = `${subject}_tf_${index}`;
    const saved = studyState.answered[id];

    const rows = answers.map((answer, partIndex) => {
      const letter = String.fromCharCode(97 + partIndex);
      const userValue = saved?.values?.[partIndex];

      return `
        <div class="flex flex-wrap items-center justify-between gap-3 bg-white/80 rounded-xl p-3 mt-2">

          <span class="font-bold text-slate-600">
            Ý ${letter.toUpperCase()}
          </span>

          <div class="flex gap-2">
            <button
              type="button"
              ${saved ? 'disabled' : ''}
              onclick="answerTF('${id}','${subject}',${index},${partIndex},'Đ')"
              class="px-4 py-2 rounded-xl text-xs font-bold border
                ${userValue === 'Đ'
                  ? (answer === 'Đ' ? 'bg-emerald-100 border-emerald-400 text-emerald-700' : 'bg-rose-100 border-rose-400 text-rose-700')
                  : 'bg-white border-slate-200 text-slate-600'}">
              Đúng
            </button>

            <button
              type="button"
              ${saved ? 'disabled' : ''}
              onclick="answerTF('${id}','${subject}',${index},${partIndex},'S')"
              class="px-4 py-2 rounded-xl text-xs font-bold border
                ${userValue === 'S'
                  ? (answer === 'S' ? 'bg-emerald-100 border-emerald-400 text-emerald-700' : 'bg-rose-100 border-rose-400 text-rose-700')
                  : 'bg-white border-slate-200 text-slate-600'}">
              Sai
            </button>
          </div>
        </div>
      `;
    }).join('');

    const status = saved
      ? `<p class="mt-3 text-sm font-bold ${saved.correct ? 'text-emerald-600' : 'text-rose-600'}">
          ${saved.correct ? 'Hoàn thành chính xác!' : 'Đã hoàn thành. Em xem lại đáp án nhé.'}
        </p>`
      : `<p class="mt-3 text-xs text-slate-500">
          Chọn Đúng hoặc Sai cho từng ý.
        </p>`;

    return questionCard(
      `Câu ${index + 1}`,
      `
        <div class="rounded-2xl bg-amber-50 border border-amber-200 p-3 mb-3 text-xs text-amber-800">
          Ngân hàng hiện lưu đáp án của câu này nhưng chưa có nội dung từng nhận định. Em cần đối chiếu với đề gốc.
        </div>

        ${rows}
        ${status}
      `,
      index,
      subject,
      'tf'
    );
  }).join('');
}

function answerTF(id, subject, questionIndex, partIndex, value) {
  let saved = studyState.answered[id];

  if (!saved) {
    saved = {
      values: [],
      correct: false,
      type: 'tf'
    };
  }

  if (saved.values[partIndex] !== undefined) return;

  saved.values[partIndex] = value;

  const answerKey =
    getBank(subject)?.trueFalse?.[questionIndex] || [];

  if (saved.values.filter(v => v !== undefined).length === answerKey.length) {
    saved.correct = saved.values.every(
      (v, i) => v === answerKey[i]
    );

    if (saved.correct) {
      studyState.coins += 2;
      studyState.streak++;
      studyState.completed.push(id);
      showToast('Hoàn thành đúng câu Đúng / Sai! +2 xu');
    } else {
      studyState.streak = 0;
      showToast('Có ý chưa chính xác. Em kiểm tra lại đáp án nhé.');
    }
  }

  studyState.answered[id] = saved;

  saveState();
  updateDashboard();
  renderCurrentQuestionBank();
}

/* 13. SHORT ANSWER */
function renderShort(subject) {
  const questions = getBank(subject)?.shortAnswer || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có câu trả lời ngắn.</p>';
  }

  return questions.map((item, index) => {
    const id = `${subject}_short_${index}`;
    const saved = studyState.answered[id];

    return questionCard(
      `Câu ${index + 1}`,
      `
        <p class="font-semibold text-slate-800 leading-7">
          ${escapeHTML(item.q || item.question || 'Câu trả lời ngắn')}
        </p>

        <div class="mt-4">
          <button
            type="button"
            onclick="toggleShortAnswer('${id}')"
            class="px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-bold">

            ${saved?.revealed ? 'Ẩn đáp án' : 'Xem đáp án'}
          </button>
        </div>

        ${saved?.revealed ? `
          <div class="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p class="text-xs font-extrabold text-emerald-700 mb-2">
              ĐÁP ÁN THAM KHẢO
            </p>
            <p class="text-sm text-slate-800 leading-7">
              ${escapeHTML(item.answer || 'Chưa có đáp án')}
            </p>
            ${item.explanation ? `
              <p class="text-xs text-slate-600 mt-2 leading-6">
                ${escapeHTML(item.explanation)}
              </p>
            ` : ''}
          </div>
        ` : ''}
      `,
      index,
      subject,
      'short'
    );
  }).join('');
}

function toggleShortAnswer(id) {
  const saved = studyState.answered[id] || {};
  saved.revealed = !saved.revealed;
  studyState.answered[id] = saved;

  saveState();
  renderCurrentQuestionBank();
}

/* 14. ESSAY */
function renderEssay(subject) {
  const bank = getBank(subject);
  const questions = bank?.essays || bank?.essay || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có câu tự luận.</p>';
  }

  return questions.map((item, index) => {
    const id = `${subject}_essay_${index}`;
    const saved = studyState.answered[id];
    const answers = item.answer || item.answers || [];

    const answerHTML = Array.isArray(answers)
      ? answers.map((answer, i) => `
          <div class="mt-3 rounded-xl bg-white/80 p-3">
            <p class="text-xs font-bold text-violet-600 mb-1">
              Ý ${i + 1}
            </p>
            <p class="text-sm text-slate-700 leading-7">
              ${escapeHTML(answer)}
            </p>
          </div>
        `).join('')
      : `
          <p class="text-sm text-slate-700 leading-7">
            ${escapeHTML(answers)}
          </p>
        `;

    return questionCard(
      `Bài ${index + 1}`,
      `
        <h3 class="font-bold text-slate-800 text-base">
          ${escapeHTML(item.title || item.q || 'Bài tự luận')}
        </h3>

        <textarea
          id="essay_${id}"
          rows="4"
          placeholder="Viết câu trả lời của em tại đây..."
          class="w-full mt-4 p-3 rounded-2xl border border-violet-100 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">${escapeHTML(saved?.response || '')}</textarea>

        <button
          type="button"
          onclick="saveEssayResponse('${id}')"
          class="mt-3 px-4 py-2.5 rounded-xl bg-violet-500 text-white text-sm font-bold">
          Lưu bài làm
        </button>

        <button
          type="button"
          onclick="toggleEssayAnswer('${id}')"
          class="mt-3 ml-2 px-4 py-2.5 rounded-xl bg-violet-50 text-violet-700 text-sm font-bold">
          ${saved?.revealed ? 'Ẩn bài giải' : 'Xem bài giải'}
        </button>

        ${saved?.revealed ? `
          <div class="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p class="text-xs font-extrabold text-emerald-700 mb-2">
              BÀI GIẢI THAM KHẢO
            </p>
            ${answerHTML}
          </div>
        ` : ''}
      `,
      index,
      subject,
      'essay'
    );
  }).join('');
}

function saveEssayResponse(id) {
  const textarea = $('essay_' + id);
  if (!textarea) return;

  const saved = studyState.answered[id] || {};

  saved.response = textarea.value.trim();
  studyState.answered[id] = saved;

  saveState();
  showToast('Đã lưu bài làm của em.');
}

function toggleEssayAnswer(id) {
  const saved = studyState.answered[id] || {};
  saved.revealed = !saved.revealed;
  studyState.answered[id] = saved;

  saveState();
  renderCurrentQuestionBank();
}

/* 15. RENDER QUESTION BANK */
function renderCurrentQuestionBank() {
  if (currentKhtnTab === 'quiz') {
    renderKhtnBank();
  } else {
    renderSocialBank(currentSocialTab);
  }
}

function renderKhtnBank() {
  const container = getQuestionContainer();
  if (!container) return;

  const bank = getBank('khtn9');

  if (!bank) {
    container.innerHTML = `
      <div class="rounded-3xl bg-rose-50 border border-rose-200 p-5">
        Không tìm thấy dữ liệu KHTN 9. Hãy kiểm tra question-bank.js.
      </div>
    `;
    return;
  }

  const count = getQuestionTypeData(bank, currentKhtnType).length;

  const renderers = {
    mcq: renderMCQ,
    tf: renderTF,
    short: renderShort,
    essay: renderEssay
  };

  container.innerHTML = `
    <div class="glass rounded-3xl p-5 mb-5">
      <h2 class="font-extrabold text-xl text-slate-800">
        Ngân hàng đề KHTN 9
      </h2>

      <p class="text-sm text-slate-500 mt-2">
        Chọn dạng bài để bắt đầu ôn tập.
      </p>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
        ${Object.entries(SOCIAL_TYPES).map(([key, label]) => `
          <button
            type="button"
            onclick="selectKhtnType('${key}')"
            class="rounded-xl px-3 py-3 text-xs sm:text-sm font-bold transition
              ${currentKhtnType === key
                ? 'bg-violet-500 text-white'
                : 'bg-white text-slate-600 hover:bg-violet-50'}">
            ${label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="flex items-center justify-between gap-3 mb-4">
      <h3 class="font-extrabold text-slate-800">
        ${SOCIAL_TYPES[currentKhtnType]}
      </h3>
      <span class="text-xs text-slate-400">
        ${count} câu / nhóm
      </span>
    </div>

    <div class="space-y-4">
      ${renderers[currentKhtnType]('khtn9')}
    </div>
  `;

  refreshIcons();
}

function selectKhtnType(type) {
  if (!SOCIAL_TYPES[type]) return;

  currentKhtnType = type;
  renderKhtnBank();
}

/* 16. HISTORY & GEOGRAPHY */
function switchSocialTab(tab) {
  if (!SOCIAL_TYPES[tab]) return;

  currentSocialTab = tab;

  document.querySelectorAll('.social-tab').forEach(button => {
    button.classList.toggle(
      'social-tab-active',
      button.dataset.socialTab === tab
    );
  });

  renderSocialBank(tab);
}

function selectSocialSubject(subject) {
  if (!['history9', 'geography9'].includes(subject)) return;

  currentSocialSubject = subject;
  renderSocialBank(currentSocialTab);
}

function renderSocialBank(tab) {
  const container = $('socialContent');
  if (!container) return;

  const bank = getBank(currentSocialSubject);

  if (!bank) {
    container.innerHTML = `
      <div class="rounded-3xl bg-rose-50 border border-rose-200 p-5">
        Không tìm thấy dữ liệu môn học. Hãy kiểm tra question-bank.js.
      </div>
    `;
    return;
  }

  const typeMap = {
    mcq: 'mcq',
    tf: 'tf',
    short: 'short',
    essay: 'essay'
  };

  const renderers = {
    mcq: renderMCQ,
    tf: renderTF,
    short: renderShort,
    essay: renderEssay
  };

  const mappedType = typeMap[tab];
  const count = getQuestionTypeData(bank, mappedType).length;

  container.innerHTML = `
    <div class="glass rounded-3xl p-5 mb-5">
      <h2 class="font-extrabold text-xl text-slate-800">
        Ngân hàng đề Lịch sử & Địa lí 9
      </h2>

      <div class="grid grid-cols-2 gap-2 mt-4">
        <button
          type="button"
          onclick="selectSocialSubject('history9')"
          class="rounded-xl p-3 text-sm font-bold transition
            ${currentSocialSubject === 'history9'
              ? 'bg-violet-500 text-white'
              : 'bg-white text-slate-600'}">
          📜 Lịch sử 9
        </button>

        <button
          type="button"
          onclick="selectSocialSubject('geography9')"
          class="rounded-xl p-3 text-sm font-bold transition
            ${currentSocialSubject === 'geography9'
              ? 'bg-violet-500 text-white'
              : 'bg-white text-slate-600'}">
          🌏 Địa lí 9
        </button>
      </div>

      <p class="text-sm text-slate-500 mt-3">
        Đang xem:
        <b>${currentSocialSubject === 'history9' ? 'Lịch sử 9' : 'Địa lí 9'}</b>
      </p>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
        ${Object.entries(SOCIAL_TYPES).map(([key, label]) => `
          <button
            type="button"
            onclick="switchSocialTab('${key}')"
            class="rounded-xl px-3 py-3 text-xs sm:text-sm font-bold transition
              ${tab === key
                ? 'bg-violet-500 text-white'
                : 'bg-white text-slate-600 hover:bg-violet-50'}">
            ${label}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="flex items-center justify-between mb-4">
      <h3 class="font-extrabold text-slate-800">
        ${SOCIAL_TYPES[tab]}
      </h3>
      <span class="text-xs text-slate-400">
        ${count} câu / nhóm
      </span>
    </div>

    <div class="space-y-4">
      ${renderers[tab](currentSocialSubject)}
    </div>
  `;

  refreshIcons();
}

/* 17. CHECKLIST */
function renderChecklist() {
  const container = $('checklistContainer');
  if (!container) return;

  container.innerHTML = CHECKLIST_ITEMS.map((item, index) => {
    const checked = studyState.checklist.includes(index);

    return `
      <label class="glass rounded-2xl p-4 flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          ${checked ? 'checked' : ''}
          onchange="toggleChecklist(${index}, this.checked)"
          class="w-5 h-5 accent-violet-500">

        <span class="text-sm font-semibold text-slate-700">
          ${item}
        </span>
      </label>
    `;
  }).join('');

  updateChecklistCount();
}

function toggleChecklist(index, checked) {
  if (checked) {
    if (!studyState.checklist.includes(index)) {
      studyState.checklist.push(index);
    }
  } else {
    studyState.checklist =
      studyState.checklist.filter(item => item !== index);
  }

  saveState();
  updateChecklistCount();
}

function updateChecklistCount() {
  if ($('checklistCount')) {
    $('checklistCount').textContent =
      `${studyState.checklist.length}/${CHECKLIST_ITEMS.length} nhiệm vụ hoàn thành`;
  }
}

/* 18. TIMER 60 MINUTES */
function updateTimerDisplay() {
  const display = $('timerDisplay');
  if (!display) return;

  const minutes = Math.floor(timerRemaining / 60);
  const seconds = timerRemaining % 60;

  display.textContent =
    String(minutes).padStart(2, '0') + ':' +
    String(seconds).padStart(2, '0');

  if ($('timerProgressBar')) {
    $('timerProgressBar').style.width =
      (timerRemaining / 3600 * 100) + '%';
  }
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;

    if ($('timerToggleBtn')) {
      $('timerToggleBtn').textContent = 'Tiếp tục';
    }

    if ($('timerStatus')) {
      $('timerStatus').textContent = 'Đang tạm dừng.';
    }

    return;
  }

  if (timerRemaining <= 0) resetTimer();

  timerRunning = true;

  if ($('timerToggleBtn')) {
    $('timerToggleBtn').textContent = 'Tạm dừng';
  }

  if ($('timerStatus')) {
    $('timerStatus').textContent = 'Đang đếm ngược...';
  }

  timerInterval = setInterval(() => {
    timerRemaining--;
    updateTimerDisplay();

    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;

      if ($('timerToggleBtn')) {
        $('timerToggleBtn').textContent = 'Bắt đầu';
      }

      if ($('timerStatus')) {
        $('timerStatus').textContent = 'Đã hoàn thành 60 phút học tập!';
      }

      showToast('🎉 Hoàn thành phiên học 60 phút!');
    }
  }, 1000);
}

function resetTimer() {
  clearInterval(timerInterval);

  timerRunning = false;
  timerRemaining = 3600;

  if ($('timerToggleBtn')) {
    $('timerToggleBtn').textContent = 'Bắt đầu';
  }

  if ($('timerStatus')) {
    $('timerStatus').textContent = 'Sẵn sàng bắt đầu.';
  }

  updateTimerDisplay();
}

/* 19. VOICE CHECK */
function startVoiceCheck() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('Voice Check cần HTTPS hoặc localhost.');
    return;
  }

  if (recognition) {
    try {
      recognition.stop();
    } catch (error) {}
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;

  voiceTranscript = '';

  $('voiceStartBtn')?.classList.add('hidden');
  $('voiceStopBtn')?.classList.remove('hidden');
  $('voiceTranscript')?.classList.remove('hidden');

  if ($('voiceStatus')) {
    $('voiceStatus').textContent = '🎙 Đang lắng nghe...';
  }

  recognition.onresult = event => {
    let finalText = '';
    let interimText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += text + ' ';
      } else {
        interimText += text;
      }
    }

    voiceTranscript += finalText;

    if ($('voiceTranscript')) {
      $('voiceTranscript').textContent =
        (voiceTranscript + interimText).trim();
    }
  };

  recognition.onerror = event => {
    if ($('voiceStatus')) {
      $('voiceStatus').textContent =
        'Lỗi nhận diện: ' + event.error;
    }

    finishVoiceCheck();
  };

  recognition.onend = finishVoiceCheck;

  try {
    recognition.start();
  } catch (error) {
    showToast('Không thể khởi động micro.');
    finishVoiceCheck();
  }
}

function stopVoiceCheck() {
  try {
    recognition?.stop();
  } catch (error) {
    console.warn(error);
  }
}

function finishVoiceCheck() {
  $('voiceStartBtn')?.classList.remove('hidden');
  $('voiceStopBtn')?.classList.add('hidden');

  if ($('voiceStatus')) {
    $('voiceStatus').textContent =
      voiceTranscript.trim()
        ? 'Đã hoàn thành nhận diện giọng nói.'
        : 'Chưa nhận diện được nội dung.';
  }

  if ($('voiceResult') && voiceTranscript.trim()) {
    $('voiceResult').classList.remove('hidden');

    $('voiceResult').innerHTML = `
      <div class="rounded-2xl bg-violet-50 p-4">
        <p class="font-bold text-violet-700">
          Đã nhận diện giọng nói.
        </p>
        <p class="text-xs text-slate-600 mt-2 leading-6">
          Voice Check hiện hỗ trợ chuyển giọng nói thành văn bản.
          Chức năng này chưa tự động chấm điểm câu trả lời.
        </p>
      </div>
    `;
  }
}

/* 20. RESET PROGRESS */
function openResetModal() {
  $('resetModal')?.classList.remove('hidden');
}

function closeResetModal() {
  $('resetModal')?.classList.add('hidden');
}

function confirmReset() {
  studyState = {
    coins: 10,
    streak: 0,
    completed: [],
    checklist: [],
    answered: {},
    lastStudyDate: ''
  };

  saveState();
  updateDashboard();
  renderChecklist();

  closeResetModal();

  if (currentKhtnTab === 'quiz') {
    renderKhtnBank();
  } else {
    renderSocialBank(currentSocialTab);
  }

  showToast('Đã đặt lại tiến độ học tập.');
}

/* 21. GLOBAL FUNCTIONS */
window.showGrade = showGrade;
window.showSection = showSection;
window.backToHome = backToHome;
window.backToGrade = backToGrade;
window.backToSubjects = backToSubjects;

window.openSubject = openSubject;
window.openSubjectByIndex = openSubjectByIndex;

window.switchTab = switchTab;
window.switchSocialTab = switchSocialTab;
window.selectSocialSubject = selectSocialSubject;
window.selectKhtnType = selectKhtnType;

window.submitMCQ = submitMCQ;
window.answerTF = answerTF;
window.toggleShortAnswer = toggleShortAnswer;
window.saveEssayResponse = saveEssayResponse;
window.toggleEssayAnswer = toggleEssayAnswer;

window.toggleChecklist = toggleChecklist;

window.toggleTimer = toggleTimer;
window.resetTimer = resetTimer;

window.startVoiceCheck = startVoiceCheck;
window.stopVoiceCheck = stopVoiceCheck;

window.openResetModal = openResetModal;
window.closeResetModal = closeResetModal;
window.confirmReset = confirmReset;

/* 22. INITIALIZE */
function initializeStudyStudio() {
  loadState();
  renderChecklist();
  updateTimerDisplay();

  showSection('studyHome');

  if (!window.QUESTION_BANK) {
    console.error(
      'Không tìm thấy QUESTION_BANK. Hãy kiểm tra thứ tự script trong index.html.'
    );
    showToast('Chưa tải được ngân hàng đề. Kiểm tra question-bank.js.');
  } else {
    console.log('Đã tải ngân hàng đề Study Studio:', window.QUESTION_BANK);
  }

  refreshIcons();
  console.log('Study Studio initialized successfully.');
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    initializeStudyStudio
  );
} else {
  initializeStudyStudio();
}

/* =========================================================
   STUDY STUDIO — QUESTION BANK DISPLAY FIX
   Đặt ở cuối app.js để cập nhật cách hiển thị câu hỏi.
========================================================= */

// ĐỌC ĐÁP ÁN ĐÚNG / SAI CẢ KIỂU CŨ VÀ KIỂU MỚI
function getTFAnswers(item) {
  return Array.isArray(item) ? item : (item.answers || []);
}

function renderTF(subject) {
  const questions = getBank(subject)?.trueFalse || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có dữ liệu đúng / sai.</p>';
  }

  return questions.map((item, index) => {
    const id = `${subject}_tf_${index}`;
    const answers = getTFAnswers(item);
    const statements = item.statements || [];
    const saved = studyState.answered[id] || {};
    const values = saved.values || [];

    const rows = answers.map((answer, partIndex) => {
      const letter = String.fromCharCode(65 + partIndex);
      const userValue = values[partIndex];
      const statement = statements[partIndex] || `Ý ${letter}`;

      const buttonHTML = value => {
        const selected = userValue === value;
        const correct = value === answer;

        let cls = 'bg-white border-slate-200 text-slate-600';

        if (selected && correct) {
          cls = 'bg-emerald-100 border-emerald-400 text-emerald-700';
        } else if (selected && !correct) {
          cls = 'bg-rose-100 border-rose-400 text-rose-700';
        } else if (saved.finished && correct) {
          cls = 'bg-emerald-50 border-emerald-300 text-emerald-700';
        }

        return `
          <button type="button"
            ${userValue !== undefined ? 'disabled' : ''}
            onclick="answerTF('${id}','${subject}',${index},${partIndex},'${value}')"
            class="px-4 py-2 rounded-xl text-xs font-bold border ${cls}
              disabled:cursor-not-allowed">
            ${value === 'Đ' ? 'Đúng' : 'Sai'}
          </button>
        `;
      };

      return `
        <div class="rounded-2xl border border-violet-100 bg-white/80 p-4 mt-3">
          <p class="text-sm text-slate-700 leading-7">
            <b class="text-violet-600 mr-1">${letter}.</b>
            ${escapeHTML(statement)}
          </p>
          <div class="flex gap-2 mt-3">
            ${buttonHTML('Đ')}
            ${buttonHTML('S')}
          </div>
          ${saved.finished ? `
            <p class="text-xs mt-2 font-semibold text-slate-500">
              Đáp án: ${answer === 'Đ' ? 'Đúng' : 'Sai'}
            </p>
          ` : ''}
        </div>
      `;
    }).join('');

    const status = saved.finished
      ? `<p class="mt-4 text-sm font-bold ${saved.correct ? 'text-emerald-600' : 'text-rose-600'}">
          ${saved.correct ? '✓ Chính xác! Em đã hoàn thành câu này.' : 'Em đã hoàn thành. Hãy xem lại những ý chưa chính xác nhé.'}
        </p>`
      : `<p class="mt-3 text-xs text-slate-500">Chọn Đúng hoặc Sai cho từng nhận định.</p>`;

    return questionCard(
      `Câu ${item.q || index + 1}`,
      `<div class="space-y-2">${rows}</div>${status}`,
      index,
      subject,
      'tf'
    );
  }).join('');
}

// XỬ LÝ TRẢ LỜI ĐÚNG / SAI
function answerTF(id, subject, questionIndex, partIndex, value) {
  const item = getBank(subject)?.trueFalse?.[questionIndex];
  if (!item) return;

  const answers = getTFAnswers(item);
  let saved = studyState.answered[id] || {
    values: [],
    correct: false,
    finished: false,
    type: 'tf'
  };

  if (saved.values[partIndex] !== undefined || saved.finished) return;

  saved.values[partIndex] = value;

  const completedCount = saved.values.filter(v => v !== undefined).length;

  if (completedCount === answers.length) {
    saved.finished = true;
    saved.correct = saved.values.every((v, i) => v === answers[i]);

    if (saved.correct) {
      studyState.coins += 2;
      studyState.streak++;
      if (!studyState.completed.includes(id)) {
        studyState.completed.push(id);
      }
      showToast('Hoàn thành chính xác! +2 xu 🎉');
    } else {
      studyState.streak = 0;
      showToast('Có ý chưa chính xác. Em xem lại đáp án nhé.');
    }
  }

  studyState.answered[id] = saved;
  saveState();
  updateDashboard();
  renderCurrentQuestionBank();
}

// HIỂN THỊ CÂU TRẢ LỜI NGẮN
function renderShort(subject) {
  const questions = getBank(subject)?.shortAnswer || [];

  if (!questions.length) {
    return '<p class="text-sm text-slate-500">Chưa có câu trả lời ngắn.</p>';
  }

  return questions.map((item, index) => {
    const id = `${subject}_short_${index}`;
    const saved = studyState.answered[id] || {};
    const prompt = item.question || item.prompt || item.title || 'Chưa có nội dung câu hỏi.';

    return questionCard(
      `Câu ${item.q || index + 1}`,
      `
        <p class="font-semibold text-slate-800 leading-7">
          ${escapeHTML(prompt)}
        </p>

        ${item.context ? `
          <div class="mt-3 rounded-2xl bg-sky-50 border border-sky-100 p-4">
            <p class="text-xs font-bold text-sky-700 mb-1">DỮ LIỆU</p>
            <p class="text-sm text-slate-700 leading-7">${escapeHTML(item.context)}</p>
          </div>
        ` : ''}

        <div class="mt-4">
          <input
            id="short_input_${id}"
            type="text"
            value="${escapeHTML(saved.response || '')}"
            placeholder="Nhập câu trả lời của em..."
            ${saved.checked ? 'disabled' : ''}
            class="w-full p-3 rounded-xl border border-violet-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-300"
          />

          <button
            type="button"
            ${saved.checked ? 'disabled' : ''}
            onclick="checkShortAnswer('${id}','${subject}',${index})"
            class="mt-3 px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-bold disabled:opacity-50">
            Kiểm tra câu trả lời
          </button>

          <button
            type="button"
            onclick="toggleShortAnswer('${id}')"
            class="mt-3 ml-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold">
            ${saved.revealed ? 'Ẩn đáp án' : 'Xem đáp án'}
          </button>
        </div>

        ${saved.checked ? `
          <div class="mt-4 rounded-2xl ${saved.correct === true ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'} border p-4">
            <p class="text-sm font-bold ${saved.correct === true ? 'text-emerald-700' : 'text-amber-700'}">
              ${saved.correct === true ? '✓ Chính xác!' : saved.correct === false ? 'Chưa chính xác, em hãy xem đáp án tham khảo.' : 'Đã lưu câu trả lời của em.'}
            </p>
          </div>
        ` : ''}

        ${saved.revealed ? `
          <div class="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p class="text-xs font-extrabold text-emerald-700 mb-2">ĐÁP ÁN THAM KHẢO</p>
            <p class="text-sm text-slate-800 leading-7">${escapeHTML(item.answer || 'Chưa có đáp án.')}</p>
            ${item.explanation ? `
              <p class="text-xs text-slate-600 mt-2 leading-6">${escapeHTML(item.explanation)}</p>
            ` : ''}
          </div>
        ` : ''}
      `,
      index,
      subject,
      'short'
    );
  }).join('');
}

// KIỂM TRA CÂU TRẢ LỜI NGẮN
function checkShortAnswer(id, subject, index) {
  const item = getBank(subject)?.shortAnswer?.[index];
  const input = document.getElementById(`short_input_${id}`);
  if (!item || !input) return;

  const response = input.value.trim();

  if (!response) {
    showToast('Em hãy nhập câu trả lời trước nhé.');
    return;
  }

  const saved = studyState.answered[id] || {};
  if (saved.checked) return;

  let correct = null;

  // Chỉ tự động chấm câu có đáp án số rõ ràng.
  if (typeof item.answerValue === 'number') {
    const normalized = response
      .replace(/,/g, '.')
      .replace(/\s/g, '')
      .replace(/[^\d.-]/g, '');

    const number = Number(normalized);

    correct = Number.isFinite(number) &&
      Math.abs(number - item.answerValue) < 0.011;
  }

  saved.response = response;
  saved.checked = true;
  saved.correct = correct;
  saved.revealed = true;
  saved.type = 'short';

  if (correct === true) {
    studyState.coins += 2;
    studyState.streak++;
    if (!studyState.completed.includes(id)) {
      studyState.completed.push(id);
    }
    showToast('Chính xác! +2 xu 🎉');
  } else if (correct === false) {
    studyState.streak = 0;
    showToast('Chưa đúng. Em xem lại đáp án tham khảo nhé.');
  } else {
    showToast('Đã lưu bài làm. Em đối chiếu với đáp án tham khảo nhé.');
  }

  studyState.answered[id] = saved;
  saveState();
  updateDashboard();
  renderCurrentQuestionBank();
}

// HIỆN / ẨN ĐÁP ÁN
function toggleShortAnswer(id) {
  const saved = studyState.answered[id] || {};
  saved.revealed = !saved.revealed;
  studyState.answered[id] = saved;
  saveState();
  renderCurrentQuestionBank();
}

// CẬP NHẬT CÁC HÀM GỌI TỪ HTML
window.answerTF = answerTF;
window.checkShortAnswer = checkShortAnswer;
window.toggleShortAnswer = toggleShortAnswer;
