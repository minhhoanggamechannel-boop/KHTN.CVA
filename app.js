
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
// MIC RIÊNG CHO TỪNG CÂU TỰ LUẬN
let essayRecognition = null;
let activeEssayMicId = null;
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
  <div class="mt-4">
  <textarea
    id="essay_${id}"
    rows="4"
    placeholder="Viết hoặc đọc câu trả lời của em..."
    class="w-full p-3 rounded-2xl border border-violet-100 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-300">${escapeHTML(saved?.response || '')}</textarea>

  <div class="flex flex-wrap items-center gap-2 mt-3">
    <button
      type="button"
      id="essay_mic_btn_${id}"
      onclick="toggleEssayMic('${id}')"
      class="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 text-sm font-bold">
      🎙 Nhập bằng giọng nói
    </button>

    <span
      id="essay_mic_status_${id}"
      class="text-xs text-slate-500">
    </span>
  </div>
</div>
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

/* MIC CHO TỪNG CÂU TỰ LUẬN */

function toggleEssayMic(id) {
  if (activeEssayMicId === id && essayRecognition) {
    essayRecognition.stop();
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('Micro cần HTTPS hoặc localhost.');
    return;
  }

  // Dừng mic của câu trước nếu đang hoạt động
  if (essayRecognition) {
    essayRecognition.stop();
  }

  const textarea = $('essay_' + id);
  const button = $('essay_mic_btn_' + id);
  const status = $('essay_mic_status_' + id);

  if (!textarea) return;

  const saved = studyState.answered[id] || {};
  saved.response = textarea.value;
  studyState.answered[id] = saved;
  saveState();

  const recognitionInstance = new SpeechRecognition();

  essayRecognition = recognitionInstance;
  activeEssayMicId = id;

  recognitionInstance.lang = 'vi-VN';
  recognitionInstance.continuous = true;
  recognitionInstance.interimResults = true;

  if (button) {
    button.innerHTML = '⏹ Dừng đọc';
    button.classList.add('bg-rose-100');
  }

  if (status) {
    status.textContent = 'Đang lắng nghe...';
  }

  recognitionInstance.onresult = event => {
    let finalText = '';
    let interimText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += transcript;
      } else {
        interimText += transcript;
      }
    }

    if (finalText.trim()) {
      const separator = textarea.value.trim() ? ' ' : '';
      textarea.value += separator + finalText.trim();

      const current = studyState.answered[id] || {};
      current.response = textarea.value;
      studyState.answered[id] = current;

      saveState();
    }

    if (status) {
      status.textContent = interimText
        ? 'Đang nhận diện: ' + interimText
        : 'Đã nhận diện nội dung.';
    }
  };

  recognitionInstance.onerror = event => {
    if (status) {
      status.textContent = 'Lỗi micro: ' + event.error;
    }
  };

  recognitionInstance.onend = () => {
    if (activeEssayMicId !== id) return;

    if (button) {
      button.innerHTML = '🎙 Nhập bằng giọng nói';
      button.classList.remove('bg-rose-100');
    }

    if (status) {
      status.textContent = 'Đã dừng micro.';
    }

    essayRecognition = null;
    activeEssayMicId = null;

    const current = studyState.answered[id] || {};
    current.response = textarea.value;
    studyState.answered[id] = current;
    saveState();
  };

  try {
    recognitionInstance.start();
  } catch (error) {
    essayRecognition = null;
    activeEssayMicId = null;

    if (button) {
      button.innerHTML = '🎙 Nhập bằng giọng nói';
      button.classList.remove('bg-rose-100');
    }

    if (status) {
      status.textContent = 'Không thể khởi động micro.';
    }
  }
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
window.toggleEssayMic = toggleEssayMic;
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

/* =====================================================
   STUDY STUDIO - KHTN 9 DISPLAY FIX
   Khôi phục nội dung Đúng/Sai, Trả lời ngắn
   và nút mở ngân hàng đề.
===================================================== */

/* 1. NỘI DUNG 12 CÂU ĐÚNG / SAI KHTN 9 */

const KHTN_TF_STATEMENTS = [
  [
    "Thấu kính hội tụ luôn tạo ảnh ảo, cùng chiều với vật.",
    "Thấu kính hội tụ có thể tạo ảnh thật ngược chiều hoặc ảnh ảo cùng chiều tùy vị trí vật.",
    "Thấu kính phân kì có thể tạo ảnh thật ngược chiều của vật đặt trước nó.",
    "Thấu kính phân kì luôn tạo ảnh ảo, nhỏ hơn vật và cùng chiều với vật."
  ],
  [
    "Vật đặt trước thấu kính phân kì luôn cho ảnh ảo.",
    "Ảnh qua thấu kính phân kì luôn lớn hơn vật.",
    "Ảnh qua thấu kính phân kì luôn cùng chiều với vật.",
    "Không thể hứng ảnh qua thấu kính phân kì trên màn chắn."
  ],
  [
    "Tia tới song song trục chính qua thấu kính phân kì có đường kéo dài đi qua tiêu điểm.",
    "Tia sáng đi qua quang tâm của thấu kính truyền thẳng.",
    "Tia tới song song trục chính qua thấu kính hội tụ cho tia ló đi qua tiêu điểm.",
    "Tia sáng qua thấu kính phân kì luôn hội tụ tại một điểm."
  ],
  [
    "Tia sáng đi qua quang tâm thấu kính hội tụ truyền thẳng.",
    "Thí nghiệm với thấu kính hội tụ giúp quan sát các tia sáng song song hội tụ tại tiêu điểm.",
    "Ảnh thật không thể hứng được trên màn chắn mà chỉ quan sát trực tiếp bằng mắt.",
    "Không thể đo tiêu cự thấu kính hội tụ bằng dụng cụ thực hành."
  ],
  [
    "Quang tâm là điểm mà tia sáng đi qua truyền thẳng, không đổi hướng.",
    "Thấu kính phân kì có thể tạo ảnh thật ngược chiều.",
    "Tiêu điểm của thấu kính hội tụ là nơi hội tụ các tia tới song song trục chính.",
    "Thấu kính phân kì luôn tạo ảnh thật lớn hơn vật."
  ],
  [
    "Nguyên tắc tạo dòng điện xoay chiều là làm cho từ thông qua cuộn dây biến thiên.",
    "Có thể tạo dòng điện xoay chiều bằng cách quay nam châm trước cuộn dây dẫn kín.",
    "Có thể tạo dòng điện xoay chiều bằng cách quay cuộn dây trong từ trường.",
    "Nối pin vào cuộn dây là cách tạo ra dòng điện xoay chiều."
  ],
  [
    "Nếu từ thông qua tiết diện cuộn dây không đổi thì không xuất hiện dòng điện cảm ứng.",
    "Khi từ thông qua cuộn dây biến thiên thì có thể xuất hiện dòng điện cảm ứng.",
    "Dòng điện cảm ứng chỉ xuất hiện khi nam châm chạm trực tiếp vào cuộn dây.",
    "Không cần có sự biến thiên từ thông vẫn xuất hiện dòng điện cảm ứng."
  ],
  [
    "Điều kiện xuất hiện dòng điện cảm ứng chỉ là có đường sức từ xuyên qua tiết diện cuộn dây.",
    "Dòng điện cảm ứng xuất hiện khi đưa nam châm lại gần hoặc ra xa cuộn dây.",
    "Máy phát điện xoay chiều hoạt động dựa trên hiện tượng cảm ứng điện từ.",
    "Dòng điện xoay chiều có tác dụng hóa học và được dùng để mạ điện."
  ],
  [
    "Năng lượng hóa thạch có nguồn gốc từ than đá, dầu mỏ và khí tự nhiên.",
    "Năng lượng hóa thạch là nguồn năng lượng tái tạo vô hạn.",
    "Nhiên liệu hóa thạch có năng lượng lớn và tương đối thuận tiện khai thác.",
    "Sử dụng nhiên liệu hóa thạch có thể gây ô nhiễm môi trường."
  ],
  [
    "Đốt than có thể thải khí CO₂ và bụi vào môi trường.",
    "Sử dụng nhiều nhiên liệu hóa thạch góp phần làm tăng hiệu ứng nhà kính.",
    "Khai thác và sử dụng nhiên liệu hóa thạch không gây ảnh hưởng đến môi trường.",
    "Nguồn nhiên liệu hóa thạch có thể bị cạn kiệt."
  ],
  [
    "Mặt Trời là nguồn năng lượng chủ yếu của Trái Đất.",
    "Gió hình thành do sự nóng lên không đồng đều của bề mặt Trái Đất bởi Mặt Trời.",
    "Năng lượng dòng chảy của sông có liên quan đến vòng tuần hoàn nước.",
    "Chu trình năng lượng trên Trái Đất không liên quan đến Mặt Trời."
  ],
  [
    "Năng lượng tái tạo có thể được bổ sung liên tục từ tự nhiên.",
    "Một nhược điểm thường gặp của năng lượng tái tạo là chi phí đầu tư ban đầu cao.",
    "Năng lượng tái tạo góp phần giảm phụ thuộc vào nhiên liệu hóa thạch và giảm phát thải khí nhà kính.",
    "Điện mặt trời và điện gió luôn ổn định 24/7 bất kể thời tiết và thời gian."
  ]
];


/* 2. NỘI DUNG 11 CÂU TRẢ LỜI NGẮN KHTN 9 */

const KHTN_SHORT_QUESTIONS = [
  "Một vật có khối lượng 2 kg chuyển động với vận tốc 5 m/s. Tính động năng của vật.",
  "Một quả bóng có khối lượng 0,5 kg chuyển động với vận tốc 8 m/s. Tính động năng của quả bóng.",
  "Một vật có khối lượng 3 kg ở độ cao 5 m so với mặt đất. Tính thế năng trọng trường của vật. Lấy g = 10 N/kg.",
  "Một quả dừa có khối lượng 2 kg nằm ở độ cao 4 m. Tính thế năng trọng trường. Lấy g = 10 N/kg.",
  "Một vật có khối lượng 2 kg ở độ cao 4 m và chuyển động với vận tốc 6 m/s. Tính cơ năng của vật. Lấy g = 10 N/kg.",
  "Một công nhân dùng ròng rọc động nâng một xô vữa khối lượng 15 kg lên cao 5 m. Tính công thực hiện. Lấy g = 10 N/kg.",
  "Một cần cẩu nâng vật có khối lượng 1 tấn lên cao 6 m trong 12 giây. Tính công suất của cần cẩu. Lấy g = 10 N/kg.",
  "Một công nhân kéo bao xi măng có trọng lượng 500 N lên cao 3 m trong 0,5 phút với tốc độ đều. Tính công suất.",
  "Ánh sáng truyền từ không khí vào thủy tinh có góc tới 45° và góc khúc xạ 28°. Tính chiết suất của thủy tinh.",
  "Cho các kim loại Zn, Ag, Mg, Fe, Al, Na, Cu. Có bao nhiêu kim loại phản ứng với dung dịch HCl loãng?",
  "Cho các kim loại Au, Fe, Zn, Cu, Mg, Ag, Al. Có bao nhiêu kim loại không phản ứng với dung dịch CuSO₄ ở nhiệt độ thường?"
];


/* 3. GIỮ LẠI HÀM CŨ CHO CÁC MÔN KHÁC */

const originalRenderTF = renderTF;
const originalRenderShort = renderShort;


/* 4. HIỂN THỊ ĐÚNG / SAI */

renderTF = function(subject) {
  if (subject !== "khtn9") {
    return originalRenderTF(subject);
  }

  const questions = getBank("khtn9")?.trueFalse || [];

  if (!questions.length) {
    return '<p class="text-slate-500">Chưa có dữ liệu Đúng / Sai.</p>';
  }

  return questions.map((answers, index) => {
    const id = `khtn9_tf_${index}`;
    const saved = studyState.answered[id] || {};
    const statements = KHTN_TF_STATEMENTS[index] || [];

    const rows = answers.map((answer, partIndex) => {
      const letter = String.fromCharCode(65 + partIndex);
      const userValue = saved.values?.[partIndex];
      const isCorrect = userValue === answer;
      const isAnswered = userValue !== undefined;

      return `
        <div class="rounded-2xl bg-white/90 border border-slate-100 p-4 mt-3">
          <p class="text-sm font-semibold text-slate-700 leading-7">
            <span class="text-violet-600 font-extrabold mr-1">${letter}.</span>
            ${escapeHTML(statements[partIndex] || "Chưa có nội dung nhận định.")}
          </p>

          <div class="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              ${isAnswered ? "disabled" : ""}
              onclick="answerTF('${id}','khtn9',${index},${partIndex},'Đ')"
              class="px-4 py-2 rounded-xl text-xs font-bold border
                ${userValue === "Đ"
                  ? (isCorrect
                    ? "bg-emerald-100 border-emerald-400 text-emerald-700"
                    : "bg-rose-100 border-rose-400 text-rose-700")
                  : "bg-white border-slate-200 text-slate-600"}">
              Đúng
            </button>

            <button
              type="button"
              ${isAnswered ? "disabled" : ""}
              onclick="answerTF('${id}','khtn9',${index},${partIndex},'S')"
              class="px-4 py-2 rounded-xl text-xs font-bold border
                ${userValue === "S"
                  ? (isCorrect
                    ? "bg-emerald-100 border-emerald-400 text-emerald-700"
                    : "bg-rose-100 border-rose-400 text-rose-700")
                  : "bg-white border-slate-200 text-slate-600"}">
              Sai
            </button>
          </div>

          ${isAnswered ? `
            <p class="text-xs mt-2 font-semibold ${isCorrect ? "text-emerald-600" : "text-rose-600"}">
              ${isCorrect ? "✓ Chính xác" : `Đáp án đúng: ${answer === "Đ" ? "Đúng" : "Sai"}`}
            </p>
          ` : ""}
        </div>
      `;
    }).join("");

    const completedCount = (saved.values || []).filter(
      value => value !== undefined
    ).length;

    const isComplete = completedCount === answers.length;

    return questionCard(
      `Câu ${index + 1}`,
      `
        <div class="rounded-2xl bg-violet-50 p-3 mb-3">
          <p class="text-xs font-bold text-violet-700">
            ĐÚNG / SAI · CÂU ${index + 1}
          </p>
          <p class="text-xs text-slate-500 mt-1">
            Chọn Đúng hoặc Sai cho từng nhận định.
          </p>
        </div>

        ${rows}

        <p class="mt-3 text-xs font-semibold ${
          isComplete
            ? (saved.correct ? "text-emerald-600" : "text-rose-600")
            : "text-slate-500"
        }">
          ${
            isComplete
              ? (saved.correct ? "Hoàn thành chính xác tất cả các ý!" : "Đã hoàn thành. Hãy xem lại các đáp án.")
              : `Đã trả lời ${completedCount}/${answers.length} ý.`
          }
        </p>
      `,
      index,
      subject,
      "tf"
    );
  }).join("");
};


/* 5. SỬA CHẤM ĐIỂM ĐÚNG / SAI
   Cho phép trả lời lần lượt từng ý A, B, C, D.
*/

answerTF = function(id, subject, questionIndex, partIndex, value) {
  const answerKey = getBank(subject)?.trueFalse?.[questionIndex] || [];

  if (!answerKey.length) return;

  const saved = studyState.answered[id] || {
    values: [],
    correct: false,
    type: "tf"
  };

  if (saved.values[partIndex] !== undefined) return;

  saved.values[partIndex] = value;

  const completedCount = saved.values.filter(
    item => item !== undefined
  ).length;

  if (completedCount === answerKey.length) {
    saved.correct = saved.values.every(
      (item, index) => item === answerKey[index]
    );

    if (saved.correct) {
      studyState.coins += 2;
      studyState.streak++;
      studyState.completed.push(id);
      showToast("Chính xác tất cả! +2 xu 🎉");
    } else {
      studyState.streak = 0;
      showToast("Đã hoàn thành. Em hãy xem lại đáp án nhé.");
    }
  }

  studyState.answered[id] = saved;

  saveState();
  updateDashboard();
  renderCurrentQuestionBank();
};


/* 6. HIỂN THỊ TRẢ LỜI NGẮN */

renderShort = function(subject) {
  if (subject !== "khtn9") {
    return originalRenderShort(subject);
  }

  const questions = getBank("khtn9")?.shortAnswer || [];

  if (!questions.length) {
    return '<p class="text-slate-500">Chưa có câu trả lời ngắn.</p>';
  }

  return questions.map((item, index) => {
    const id = `khtn9_short_${index}`;
    const saved = studyState.answered[id] || {};
    const prompt = KHTN_SHORT_QUESTIONS[index] || `Câu ${item.q || index + 1}`;

    return questionCard(
      `Câu ${item.q || index + 1}`,
      `
        <p class="text-sm font-semibold text-slate-800 leading-7">
          ${escapeHTML(prompt)}
        </p>

        <button
          type="button"
          onclick="toggleShortAnswer('${id}')"
          class="mt-4 px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-600 text-white text-sm font-bold">
          ${saved.revealed ? "Ẩn đáp án" : "Xem đáp án"}
        </button>

        ${saved.revealed ? `
          <div class="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
            <p class="text-xs font-extrabold text-emerald-700 mb-2">
              ĐÁP ÁN THAM KHẢO
            </p>
            <p class="text-sm text-slate-800 leading-7">
              ${escapeHTML(item.answer || "Chưa có đáp án.")}
            </p>
          </div>
        ` : ""}
      `,
      index,
      subject,
      "short"
    );
  }).join("");
};


/* 7. SỬA NÚT MỞ NGÂN HÀNG ĐỀ */

function openBank() {
  currentKhtnType = "mcq";
  switchTab("quiz");

  document.getElementById("quizList")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}


/* 8. ĐƯA HÀM RA WINDOW ĐỂ HTML GỌI ĐƯỢC */

window.openBank = openBank;
window.answerTF = answerTF;

console.log('KHTN 9 display fix loaded successfully');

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
