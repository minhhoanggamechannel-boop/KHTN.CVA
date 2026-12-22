/* =========================================================
   STUDY STUDIO
   APP.JS — QUESTION BANK INTEGRATION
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
let currentSocialTab = 'mcq';
let currentKhtnTab = 'theory';
let currentSocialSubject = 'history9';

let studyState = {
  coins: 10,
  streak: 0,
  completed: [],
  checklist: [],
  lastStudyDate: '',
  answers: {}
};

let timerInterval = null;
let timerRemaining = 3600;
let timerRunning = false;

let recognition = null;
let toastTimeout = null;

/* 3. SUBJECTS */
const SUBJECTS = {
  '4': [
    { name: 'Toán 4', icon: 'calculator' },
    { name: 'Tiếng Việt 4', icon: 'book-open' },
    { name: 'Tiếng Anh 4', icon: 'languages' },
    { name: 'Khoa học 4', icon: 'flask-conical' },
    { name: 'Lịch sử và Địa lí 4', icon: 'globe' }
  ],

  '9': [
    {
      name: 'KHTN 9',
      icon: 'atom',
      description: 'Khoa học tự nhiên lớp 9.',
      active: true
    },
    {
      name: 'Lịch sử & Địa lí 9',
      icon: 'globe-2',
      description: 'Lịch sử và Địa lí lớp 9.',
      active: true
    }
  ]
};

/* 4. QUESTION BANK CHECK */
function getBank(subject) {
  if (!window.QUESTION_BANK) {
    console.error('Không tìm thấy QUESTION_BANK!');
    return null;
  }

  return window.QUESTION_BANK[subject] || null;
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
    } else {
      const old = localStorage.getItem('studyStudio_v1');

      if (old) {
        const previous = JSON.parse(old);

        studyState.coins = previous.coins ?? 10;
        studyState.streak = previous.streak ?? 0;
        studyState.completed = previous.completed ?? [];
        studyState.checklist = previous.checklist ?? [];
        studyState.lastStudyDate = previous.lastStudyDate ?? '';
      }
    }
  } catch (error) {
    console.warn('Lỗi tải dữ liệu:', error);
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
    console.warn('Lỗi lưu dữ liệu:', error);
  }
}

function updateDashboard() {
  const coins = document.getElementById('coinsDisplay');
  const streak = document.getElementById('streakDisplay');
  const progressText = document.getElementById('progressText');
  const progressBar = document.getElementById('progressBar');

  if (coins) coins.textContent = studyState.coins;
  if (streak) streak.textContent = studyState.streak;

  const percent = Math.min(
    100,
    studyState.completed.length
  );

  if (progressText) progressText.textContent = percent + '%';
  if (progressBar) progressBar.style.width = percent + '%';
}

/* 6. NAVIGATION */
const SCREEN_IDS = [
  'studyHome',
  'gradeView',
  'comingSoon',
  'socialStudiesApp',
  'subjectApp'
];

function showSection(id) {
  SCREEN_IDS.forEach(function(screenId) {
    const element = document.getElementById(screenId);

    if (element) element.classList.add('hidden');
  });

  const target = document.getElementById(id);

  if (target) target.classList.remove('hidden');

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

  const title = document.getElementById('gradeTitle');
  const description = document.getElementById('gradeDescription');
  const grid = document.getElementById('subjectGrid');
  const count = document.getElementById('subjectCount');
  const banner = document.getElementById('gradeBanner');

  if (!grid) return;

  if (title) title.textContent = 'LỚP ' + grade;

  if (description) {
    description.textContent = grade === '9'
      ? 'Chọn môn học để bắt đầu ôn tập.'
      : 'Chọn môn học để xem khu vực ôn tập.';
  }

  if (banner) {
    banner.style.background = grade === '9'
      ? 'linear-gradient(115deg,#30275f,#5946a2,#318e88)'
      : 'linear-gradient(115deg,#b45309,#ea580c,#f59e0b)';
  }

  const subjects = SUBJECTS[grade] || [];

  if (count) count.textContent = subjects.length + ' môn học';

  grid.innerHTML = subjects.map(function(subject, index) {
    const active = Boolean(subject.active);

    return `
      <button type="button"
        onclick="openSubjectByIndex(${index})"
        class="bento-card bg-white/90 rounded-3xl p-6 text-left shadow-sm">

        <div class="w-12 h-12 rounded-2xl ${
          active
            ? 'bg-violet-100 text-violet-600'
            : 'bg-slate-100 text-slate-500'
        } grid place-items-center">

          <i data-lucide="${subject.icon}" class="w-6 h-6"></i>
        </div>

        <h3 class="font-extrabold text-lg text-slate-800 mt-5">
          ${subject.name}
        </h3>

        <p class="text-xs text-slate-500 mt-2">
          ${subject.description || 'Khu vực ôn tập môn học.'}
        </p>

        <div class="mt-5 text-xs font-bold ${
          active ? 'text-violet-600' : 'text-slate-400'
        }">
          ${active ? 'Vào học ngay →' : 'Khu vực môn học →'}
        </div>
      </button>
    `;
  }).join('');

  refreshIcons();
}

function openSubjectByIndex(index) {
  const subject = (SUBJECTS[selectedGrade] || [])[index];

  if (!subject) return;

  openSubject(subject.name, Boolean(subject.active));
}

function openSubject(name, active) {
  if (selectedGrade === '9' && name === 'KHTN 9') {
    showSection('subjectApp');

    const nav = document.getElementById('subjectAppNav');

    if (nav) nav.classList.remove('hidden');

    switchTab('quiz');
    renderKhtnQuiz();
    return;
  }

  if (selectedGrade === '9' && name === 'Lịch sử & Địa lí 9') {
    showSection('socialStudiesApp');
    switchSocialSubject('history9');
    switchSocialTab('mcq');
    return;
  }

  const title = document.getElementById('comingTitle');

  if (title) title.textContent = name;

  showSection('comingSoon');
}

/* 8. KHTN TABS */
function switchTab(tab) {
  const validTabs = ['theory', 'quiz', 'strategy'];

  if (!validTabs.includes(tab)) return;

  currentKhtnTab = tab;

  validTabs.forEach(function(key) {
    const button = document.getElementById('tab-btn-' + key);
    const section = document.getElementById('tab-' + key);

    if (button) {
      button.classList.toggle('tab-pill-active', key === tab);
    }

    if (section) {
      section.classList.toggle('hidden', key !== tab);
    }
  });

  if (tab === 'quiz') renderKhtnQuiz();

  if (tab === 'theory') renderKhtnTheory();

  refreshIcons();
}

/* 9. SOCIAL SUBJECT SELECTOR */
function switchSocialSubject(subject) {
  if (!['history9', 'geography9'].includes(subject)) return;

  currentSocialSubject = subject;

  const historyButton = document.getElementById('historySubjectBtn');
  const geographyButton = document.getElementById('geographySubjectBtn');

  if (historyButton) {
    historyButton.classList.toggle('tab-pill-active', subject === 'history9');
  }

  if (geographyButton) {
    geographyButton.classList.toggle('tab-pill-active', subject === 'geography9');
  }

  renderSocialContent(currentSocialTab);
}

/* 10. QUESTION TYPE TABS */
const SOCIAL_TABS = {
  mcq: {
    title: 'Trắc nghiệm',
    description: 'Chọn đáp án đúng nhất.'
  },
  tf: {
    title: 'Đúng / Sai',
    description: 'Xác định tính đúng hoặc sai của từng nhận định.'
  },
  short: {
    title: 'Trả lời ngắn',
    description: 'Nhập câu trả lời của em.'
  },
  essay: {
    title: 'Tự luận',
    description: 'Viết câu trả lời theo các ý chính.'
  }
};

function switchSocialTab(tab) {
  if (!SOCIAL_TABS[tab]) return;

  currentSocialTab = tab;

  document.querySelectorAll('.social-tab').forEach(function(button) {
    button.classList.toggle(
      'social-tab-active',
      button.dataset.socialTab === tab
    );
  });

  renderSocialContent(tab);
}

function getCurrentSocialBank() {
  return getBank(currentSocialSubject);
}

/* 11. NORMALIZE ANSWERS */
function normalizeAnswer(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumber(value) {
  const normalized = String(value ?? '')
    .replace(/\s/g, '')
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');

  if (!normalized || normalized === '-' || normalized === '.') {
    return NaN;
  }

  return Number(normalized);
}

/* 12. RENDER SOCIAL QUESTIONS */
function renderSocialContent(tab) {
  const content = document.getElementById('socialContent');

  if (!content) return;

  const bank = getCurrentSocialBank();

  if (!bank) {
    content.innerHTML = '<p>Không tìm thấy ngân hàng đề.</p>';
    return;
  }

  const data = bank[tab === 'tf'
    ? 'trueFalse'
    : tab === 'short'
      ? 'shortAnswer'
      : tab === 'essay'
        ? 'essays'
        : 'mcq'] || [];

  const info = SOCIAL_TABS[tab];

  let html = `
    <div class="social-card bg-white rounded-3xl p-5 md:p-7">

      <div class="flex flex-wrap items-center justify-between gap-3">

        <div>
          <h2 class="font-extrabold text-xl text-slate-800">
            ${bank.title} — ${info.title}
          </h2>

          <p class="text-sm text-slate-500 mt-2">
            ${info.description}
          </p>
        </div>

        <span class="rounded-full bg-violet-100 text-violet-700 px-4 py-2 text-xs font-bold">
          ${data.length} câu
        </span>

      </div>

      <div class="mt-6 space-y-5">
  `;

  if (!data.length) {
    html += '<p>Chưa có câu hỏi trong mục này.</p>';
  }

  if (tab === 'mcq') {
    html += renderMCQ(data, currentSocialSubject);
  }

  if (tab === 'tf') {
    html += renderTrueFalse(data, currentSocialSubject);
  }

  if (tab === 'short') {
    html += renderShortAnswer(data, currentSocialSubject);
  }

  if (tab === 'essay') {
    html += renderEssay(data, currentSocialSubject);
  }

  html += `
      </div>
    </div>
  `;

  content.innerHTML = html;

  refreshIcons();
}

/* 13. MULTIPLE CHOICE */
function renderMCQ(questions, subject) {
  return questions.map(function(item, index) {
    const id = `${subject}-mcq-${index}`;
    const saved = studyState.answers[id];

    const options = (item.options || []).map(function(option, i) {
      const letter = String.fromCharCode(65 + i);

      return `
        <label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-violet-50 cursor-pointer">

          <input
            type="radio"
            name="${id}"
            value="${letter}"
            ${saved?.value === letter ? 'checked' : ''}
            onchange="saveMCQ('${id}', '${letter}')"
            class="mt-1 accent-violet-600">

          <span class="text-sm text-slate-700">
            <b>${letter}.</b> ${option}
          </span>

        </label>
      `;
    }).join('');

    return `
      <article id="question-${id}" class="rounded-2xl border border-slate-200 p-4 md:p-5">

        <h3 class="font-bold text-slate-800 leading-7">
          Câu ${index + 1}. ${item.q}
        </h3>

        <div class="mt-4 space-y-2">
          ${options}
        </div>

        <div id="result-${id}" class="mt-3 text-sm"></div>

        <button
          onclick="checkMCQ('${subject}', ${index})"
          class="mt-4 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-bold hover:bg-violet-700">

          Kiểm tra đáp án
        </button>

      </article>
    `;
  }).join('');
}

function saveMCQ(id, value) {
  studyState.answers[id] = {
    value: value,
    checked: false
  };

  saveState();
}

function checkMCQ(subject, index) {
  const bank = getBank(subject);
  const item = bank?.mcq?.[index];

  if (!item) return;

  const id = `${subject}-mcq-${index}`;
  const result = document.getElementById('result-' + id);

  if (!result) return;

  const selected = studyState.answers[id]?.value;

  if (!selected) {
    showToast('Em hãy chọn một đáp án trước nhé!');
    return;
  }

  if (!item.answer) {
    result.innerHTML = `
      <p class="text-amber-600 font-bold">
        Câu này cần hình minh họa nên chưa thể chấm tự động.
      </p>
    `;
    return;
  }

  const correct = selected === item.answer;

  result.innerHTML = correct
    ? '<p class="text-emerald-600 font-bold">✓ Chính xác! Em làm tốt lắm.</p>'
    : `<p class="text-red-500 font-bold">
        Chưa chính xác. Đáp án đúng là ${item.answer}.
      </p>`;

  if (!studyState.answers[id].checked) {
    studyState.answers[id].checked = true;

    if (correct) rewardQuestion(id);

    saveState();
  }
}

/* 14. TRUE / FALSE */
function renderTrueFalse(questions, subject) {
  return questions.map(function(item, index) {
    const id = `${subject}-tf-${index}`;

    const statements = item.statements || [];

    return `
      <article class="rounded-2xl border border-slate-200 p-4 md:p-5">

        <h3 class="font-bold text-slate-800 mb-4">
          Câu ${item.q ?? index + 1}
        </h3>

        <div class="space-y-4">

          ${statements.map(function(statement, i) {
            const saved = studyState.answers[id]?.values?.[i] || '';

            return `
              <div class="rounded-xl bg-slate-50 p-3">

                <p class="text-sm text-slate-700 leading-6">
                  ${String.fromCharCode(97 + i)}. ${statement}
                </p>

                <div class="flex gap-5 mt-3">

                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="${id}-${i}"
                      value="Đ"
                      ${saved === 'Đ' ? 'checked' : ''}
                      onchange="saveTF('${id}', ${i}, 'Đ')">
                    Đúng
                  </label>

                  <label class="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="${id}-${i}"
                      value="S"
                      ${saved === 'S' ? 'checked' : ''}
                      onchange="saveTF('${id}', ${i}, 'S')">
                    Sai
                  </label>

                </div>
              </div>
            `;
          }).join('')}

        </div>

        <div id="result-${id}" class="mt-3 text-sm"></div>

        <button
          onclick="checkTF('${subject}', ${index})"
          class="mt-4 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-bold">

          Kiểm tra
        </button>

      </article>
    `;
  }).join('');
}

function saveTF(id, index, value) {
  if (!studyState.answers[id]) {
    studyState.answers[id] = {
      values: [],
      checked: false
    };
  }

  studyState.answers[id].values[index] = value;
  saveState();
}

function checkTF(subject, index) {
  const bank = getBank(subject);
  const item = bank?.trueFalse?.[index];

  if (!item) return;

  const id = `${subject}-tf-${index}`;
  const saved = studyState.answers[id];
  const result = document.getElementById('result-' + id);

  if (!saved || item.statements.some(function(_, i) {
    return !saved.values?.[i];
  })) {
    showToast('Em hãy trả lời đầy đủ 4 nhận định nhé!');
    return;
  }

  const answers = item.answers || [];
  let correct = 0;

  answers.forEach(function(answer, i) {
    if (saved.values[i] === answer) correct++;
  });

  result.innerHTML = `
    <p class="font-bold ${
      correct === answers.length ? 'text-emerald-600' : 'text-violet-600'
    }">
      Kết quả: ${correct}/${answers.length} nhận định đúng.
    </p>

    <div class="mt-2 text-slate-500">
      ${answers.map(function(answer, i) {
        return `
          <p>
            ${String.fromCharCode(97 + i)}.
            Đáp án: ${answer}
            ${saved.values[i] === answer ? '✓' : '✗'}
          </p>
        `;
      }).join('')}
    </div>
  `;

  if (!saved.checked) {
    saved.checked = true;

    if (correct === answers.length) {
      rewardQuestion(id);
    }

    saveState();
  }
}

/* 15. SHORT ANSWER */
function renderShortAnswer(questions, subject) {
  return questions.map(function(item, index) {
    const id = `${subject}-short-${index}`;
    const saved = studyState.answers[id]?.value || '';

    return `
      <article class="rounded-2xl border border-slate-200 p-4 md:p-5">

        <h3 class="font-bold text-slate-800 leading-7">
          Câu ${item.q ?? index + 1}.
          ${item.question || item.q}
        </h3>

        ${item.context ? `
          <div class="mt-3 p-4 bg-blue-50 rounded-xl text-sm text-blue-800 leading-7">
            ${item.context}
          </div>
        ` : ''}

        <input
          id="input-${id}"
          type="text"
          value="${escapeHTML(saved)}"
          oninput="saveShort('${id}', this.value)"
          placeholder="Nhập câu trả lời của em..."
          class="w-full mt-4 p-3 border border-slate-200 rounded-xl outline-none focus:border-violet-400">

        <div id="result-${id}" class="mt-3 text-sm"></div>

        <button
          onclick="checkShort('${subject}', ${index})"
          class="mt-4 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-bold">

          Kiểm tra
        </button>

      </article>
    `;
  }).join('');
}

function saveShort(id, value) {
  studyState.answers[id] = {
    ...studyState.answers[id],
    value: value,
    checked: studyState.answers[id]?.checked || false
  };

  saveState();
}

function checkShort(subject, index) {
  const bank = getBank(subject);
  const item = bank?.shortAnswer?.[index];

  if (!item) return;

  const id = `${subject}-short-${index}`;
  const input = document.getElementById('input-' + id);
  const result = document.getElementById('result-' + id);

  if (!input || !input.value.trim()) {
    showToast('Em chưa nhập câu trả lời!');
    return;
  }

  const userAnswer = input.value;
  let correct = false;

  if (typeof item.answerValue === 'number') {
    const number = parseNumber(userAnswer);

    const tolerance = Math.max(
      0.01,
      Math.abs(item.answerValue) * 0.01
    );

    correct = Number.isFinite(number) &&
      Math.abs(number - item.answerValue) <= tolerance;
  } else {
    const normalizedUser = normalizeAnswer(userAnswer);
    const normalizedCorrect = normalizeAnswer(item.answer);

    correct = normalizedUser === normalizedCorrect;
  }

  result.innerHTML = `
    <p class="font-bold ${
      correct ? 'text-emerald-600' : 'text-red-500'
    }">
      ${correct ? '✓ Chính xác!' : 'Chưa chính xác.'}
    </p>

    <div class="mt-2 p-3 rounded-xl bg-violet-50 text-slate-700">
      <b>Đáp án tham khảo:</b>
      <p class="mt-1">${escapeHTML(item.answer)}</p>
    </div>
  `;

  if (!studyState.answers[id]?.checked) {
    studyState.answers[id].checked = true;

    if (correct) rewardQuestion(id);

    saveState();
  }
}

/* 16. ESSAY */
function renderEssay(questions, subject) {
  return questions.map(function(item, index) {
    const id = `${subject}-essay-${index}`;

    const saved = studyState.answers[id]?.value || '';

    const answers = item.answer || [];

    return `
      <article class="rounded-2xl border border-slate-200 p-4 md:p-5">

        <h3 class="font-bold text-slate-800 leading-7">
          Câu ${item.q ?? index + 1}.
          ${item.title || ''}
        </h3>

        <textarea
          id="input-${id}"
          oninput="saveEssay('${id}', this.value)"
          placeholder="Viết câu trả lời của em tại đây..."
          rows="5"
          class="w-full mt-4 p-3 border border-slate-200 rounded-xl outline-none focus:border-violet-400">${escapeHTML(saved)}</textarea>

        <div class="flex flex-wrap gap-2 mt-3">

          <button
            onclick="toggleEssayMic('${subject}', ${index})"
            id="mic-${id}"
            class="px-4 py-2 rounded-xl bg-pink-100 text-pink-700 text-sm font-bold">

            🎙 Đọc câu trả lời
          </button>

          <button
            onclick="showEssayAnswer('${subject}', ${index})"
            class="px-4 py-2 rounded-xl bg-violet-100 text-violet-700 text-sm font-bold">

            Xem đáp án mẫu
          </button>

        </div>

        <p id="mic-status-${id}" class="text-xs text-slate-500 mt-2"></p>

        <div id="answer-${id}" class="hidden mt-4 p-4 rounded-xl bg-emerald-50 text-sm text-slate-700 leading-7">

          <b class="text-emerald-700">Đáp án tham khảo</b>

          <div class="mt-2 space-y-2">
            ${answers.map(function(line) {
              return `<p>${escapeHTML(line)}</p>`;
            }).join('')}
          </div>

        </div>

      </article>
    `;
  }).join('');
}

function saveEssay(id, value) {
  studyState.answers[id] = {
    ...studyState.answers[id],
    value: value
  };

  saveState();
}

function showEssayAnswer(subject, index) {
  const id = `${subject}-essay-${index}`;
  const answer = document.getElementById('answer-' + id);

  if (answer) answer.classList.toggle('hidden');
}

/* 17. ESSAY VOICE INPUT */
function toggleEssayMic(subject, index) {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('Chức năng micro cần HTTPS hoặc localhost.');
    return;
  }

  if (recognition) {
    try {
      recognition.stop();
    } catch (error) {
      console.warn(error);
    }

    recognition = null;
    return;
  }

  const id = `${subject}-essay-${index}`;
  const input = document.getElementById('input-' + id);
  const status = document.getElementById('mic-status-' + id);

  recognition = new SpeechRecognition();

  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;

  if (status) status.textContent = '🎙 Đang nghe...';

  recognition.onresult = function(event) {
    let text = '';

    for (let i = 0; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        text += event.results[i][0].transcript + ' ';
      }
    }

    if (input && text) {
      input.value = (input.value + ' ' + text).trim();
      saveEssay(id, input.value);
    }
  };

  recognition.onerror = function(event) {
    if (status) {
      status.textContent = 'Lỗi micro: ' + event.error;
    }

    recognition = null;
  };

  recognition.onend = function() {
    if (status) status.textContent = 'Đã dừng nhận diện.';
    recognition = null;
  };

  try {
    recognition.start();
  } catch (error) {
    showToast('Không thể khởi động micro.');
    recognition = null;
  }
}

/* 18. KHTN QUIZ */
function renderKhtnQuiz() {
  const container = document.getElementById('quizList');

  if (!container) return;

  const bank = getBank('khtn9');

  if (!bank) {
    container.innerHTML = '<p>Không tìm thấy ngân hàng đề KHTN 9.</p>';
    return;
  }

  container.innerHTML = `
    <div class="flex flex-wrap gap-2 mb-5">

      <button onclick="renderKhtnType('mcq')"
        class="px-4 py-2 rounded-xl bg-violet-100 text-violet-700 text-sm font-bold">
        Trắc nghiệm
      </button>

      <button onclick="renderKhtnType('tf')"
        class="px-4 py-2 rounded-xl bg-pink-100 text-pink-700 text-sm font-bold">
        Đúng / Sai
      </button>

      <button onclick="renderKhtnType('short')"
        class="px-4 py-2 rounded-xl bg-blue-100 text-blue-700 text-sm font-bold">
        Trả lời ngắn
      </button>

      <button onclick="renderKhtnType('essay')"
        class="px-4 py-2 rounded-xl bg-emerald-100 text-emerald-700 text-sm font-bold">
        Tự luận
      </button>

    </div>

    <div id="khtnQuestionContent"></div>
  `;

  renderKhtnType('mcq');
}

function renderKhtnType(type) {
  const container = document.getElementById('khtnQuestionContent');

  if (!container) return;

  const bank = getBank('khtn9');

  if (!bank) return;

  const data = bank[
    type === 'tf' ? 'trueFalse' :
    type === 'short' ? 'shortAnswer' :
    type === 'essay' ? 'essays' :
    'mcq'
  ] || [];

  let html = '';

  if (type === 'mcq') {
    html = renderMCQ(data, 'khtn9');
  }

  if (type === 'tf') {
    html = renderTrueFalse(data, 'khtn9');
  }

  if (type === 'short') {
    html = renderShortAnswer(data, 'khtn9');
  }

  if (type === 'essay') {
    html = renderEssay(data, 'khtn9');
  }

  container.innerHTML = html;

  refreshIcons();
}

/* 19. KHTN THEORY */
function renderKhtnTheory() {
  const container = document.getElementById('formulaGrid');

  if (!container || container.children.length) return;

  container.innerHTML = `
    <div class="glass rounded-3xl p-6">

      <h3 class="font-extrabold text-lg">
        Công thức KHTN 9
      </h3>

      <div class="mt-5 grid md:grid-cols-2 gap-4">

        <div class="p-4 rounded-2xl bg-violet-50">
          <b>Động năng</b>
          <p class="mt-2">Wđ = ½mv²</p>
        </div>

        <div class="p-4 rounded-2xl bg-blue-50">
          <b>Thế năng trọng trường</b>
          <p class="mt-2">Wt = mgh</p>
        </div>

        <div class="p-4 rounded-2xl bg-pink-50">
          <b>Công cơ học</b>
          <p class="mt-2">A = F.s</p>
        </div>

        <div class="p-4 rounded-2xl bg-emerald-50">
          <b>Công suất</b>
          <p class="mt-2">P = A/t</p>
        </div>

        <div class="p-4 rounded-2xl bg-amber-50">
          <b>Định luật Ôm</b>
          <p class="mt-2">I = U/R</p>
        </div>

        <div class="p-4 rounded-2xl bg-cyan-50">
          <b>Điện trở dây dẫn</b>
          <p class="mt-2">R = ρl/S</p>
        </div>

      </div>

    </div>
  `;
}

/* 20. REWARD SYSTEM */
function rewardQuestion(id) {
  if (studyState.completed.includes(id)) return;

  studyState.completed.push(id);
  studyState.coins += 2;

  updateDashboard();
  saveState();

  showToast('🎉 Chính xác! +2 xu');
}

/* 21. HTML ESCAPE */
function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, function(char) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char];
  });
}

/* 22. CHECKLIST */
const CHECKLIST_ITEMS = [
  'Ôn tập kiến thức trọng tâm',
  'Đọc lại công thức cần nhớ',
  'Làm bài tập vận dụng',
  'Kiểm tra lại đáp án',
  'Ghi chú nội dung chưa hiểu'
];

function renderChecklist() {
  const container = document.getElementById('checklistContainer');

  if (!container) return;

  container.innerHTML = CHECKLIST_ITEMS.map(function(item, index) {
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
  if (checked && !studyState.checklist.includes(index)) {
    studyState.checklist.push(index);
  }

  if (!checked) {
    studyState.checklist =
      studyState.checklist.filter(function(item) {
        return item !== index;
      });
  }

  saveState();
  updateChecklistCount();
}

function updateChecklistCount() {
  const count = document.getElementById('checklistCount');

  if (count) {
    count.textContent =
      studyState.checklist.length + '/' +
      CHECKLIST_ITEMS.length +
      ' nhiệm vụ hoàn thành';
  }
}

/* 23. TIMER */
function updateTimerDisplay() {
  const display = document.getElementById('timerDisplay');
  const bar = document.getElementById('timerProgressBar');

  if (!display) return;

  const minutes = Math.floor(timerRemaining / 60);
  const seconds = timerRemaining % 60;

  display.textContent =
    String(minutes).padStart(2, '0') + ':' +
    String(seconds).padStart(2, '0');

  if (bar) {
    bar.style.width = (timerRemaining / 3600 * 100) + '%';
  }
}

function toggleTimer() {
  const button = document.getElementById('timerToggleBtn');
  const status = document.getElementById('timerStatus');

  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;

    if (button) button.textContent = 'Tiếp tục';
    if (status) status.textContent = 'Đồng hồ đang tạm dừng.';

    return;
  }

  if (timerRemaining <= 0) resetTimer();

  timerRunning = true;

  if (button) button.textContent = 'Tạm dừng';
  if (status) status.textContent = 'Đang tập trung học tập.';

  timerInterval = setInterval(function() {
    timerRemaining--;

    updateTimerDisplay();

    if (timerRemaining <= 0) {
      clearInterval(timerInterval);
      timerRunning = false;

      if (button) button.textContent = 'Bắt đầu';
      if (status) status.textContent = 'Đã hoàn thành 60 phút!';

      showToast('🎉 Hoàn thành phiên học 60 phút!');
    }
  }, 1000);
}

function resetTimer() {
  clearInterval(timerInterval);

  timerRunning = false;
  timerRemaining = 3600;

  const button = document.getElementById('timerToggleBtn');
  const status = document.getElementById('timerStatus');

  if (button) button.textContent = 'Bắt đầu';
  if (status) status.textContent = 'Sẵn sàng bắt đầu.';

  updateTimerDisplay();
}

/* 24. VOICE CHECK */
let voiceTranscript = '';

function startVoiceCheck() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('VOICE CHECK cần HTTPS hoặc localhost.');
    return;
  }

  if (recognition) {
    try {
      recognition.stop();
    } catch (error) {}

    recognition = null;
  }

  recognition = new SpeechRecognition();

  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;

  voiceTranscript = '';

  const startButton = document.getElementById('voiceStartBtn');
  const stopButton = document.getElementById('voiceStopBtn');
  const status = document.getElementById('voiceStatus');
  const transcript = document.getElementById('voiceTranscript');

  if (startButton) startButton.classList.add('hidden');
  if (stopButton) stopButton.classList.remove('hidden');

  if (transcript) {
    transcript.classList.remove('hidden');
    transcript.textContent = 'Đang lắng nghe...';
  }

  if (status) {
    status.textContent = '🎙 Đang nhận diện giọng nói...';
  }

  recognition.onresult = function(event) {
    let finalText = '';
    let interimText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const spoken = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += spoken + ' ';
      } else {
        interimText += spoken;
      }
    }

    voiceTranscript += finalText;

    if (transcript) {
      transcript.textContent = voiceTranscript + interimText;
    }
  };

  recognition.onerror = function(event) {
    if (status) status.textContent = 'Lỗi: ' + event.error;
    finishVoiceUI();
  };

  recognition.onend = finishVoiceUI;

  try {
    recognition.start();
  } catch (error) {
    showToast('Không thể khởi động micro.');
    finishVoiceUI();
  }
}

function stopVoiceCheck() {
  if (recognition) {
    try {
      recognition.stop();
    } catch (error) {}
  }
}

function finishVoiceUI() {
  const startButton = document.getElementById('voiceStartBtn');
  const stopButton = document.getElementById('voiceStopBtn');
  const status = document.getElementById('voiceStatus');

  if (startButton) startButton.classList.remove('hidden');
  if (stopButton) stopButton.classList.add('hidden');

  if (status) {
    status.textContent = voiceTranscript.trim()
      ? 'Đã hoàn thành nhận diện.'
      : 'Chưa nhận diện được nội dung.';
  }

  recognition = null;
}

/* 25. RESET PROGRESS */
function openResetModal() {
  const modal = document.getElementById('resetModal');

  if (modal) modal.classList.remove('hidden');
}

function closeResetModal() {
  const modal = document.getElementById('resetModal');

  if (modal) modal.classList.add('hidden');
}

function confirmReset() {
  studyState = {
    coins: 10,
    streak: 0,
    completed: [],
    checklist: [],
    lastStudyDate: '',
    answers: {}
  };

  saveState();
  updateDashboard();
  renderChecklist();
  closeResetModal();

  showToast('Đã đặt lại tiến độ học tập.');
}

/* 26. TOAST */
function showToast(message) {
  const toast = document.getElementById('toast');

  if (!toast) return;

  toast.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(function() {
    toast.classList.add('hidden');
  }, 3000);
}

/* 27. ICONS */
function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/* 28. GLOBAL FUNCTIONS */
window.showGrade = showGrade;
window.showSection = showSection;

window.backToHome = backToHome;
window.backToGrade = backToGrade;
window.backToSubjects = backToSubjects;

window.openSubject = openSubject;
window.openSubjectByIndex = openSubjectByIndex;

window.switchTab = switchTab;
window.switchSocialTab = switchSocialTab;
window.switchSocialSubject = switchSocialSubject;

window.renderKhtnType = renderKhtnType;

window.saveMCQ = saveMCQ;
window.checkMCQ = checkMCQ;

window.saveTF = saveTF;
window.checkTF = checkTF;

window.saveShort = saveShort;
window.checkShort = checkShort;

window.saveEssay = saveEssay;
window.showEssayAnswer = showEssayAnswer;
window.toggleEssayMic = toggleEssayMic;

window.toggleChecklist = toggleChecklist;

window.toggleTimer = toggleTimer;
window.resetTimer = resetTimer;

window.startVoiceCheck = startVoiceCheck;
window.stopVoiceCheck = stopVoiceCheck;

window.openResetModal = openResetModal;
window.closeResetModal = closeResetModal;
window.confirmReset = confirmReset;

/* 29. INITIALIZE */
function initializeStudyStudio() {
  loadState();

  showSection('studyHome');

  renderChecklist();
  updateTimerDisplay();

  refreshIcons();

  console.log('Study Studio initialized successfully.');
  console.log('Question bank:', window.QUESTION_BANK);
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    initializeStudyStudio
  );
} else {
  initializeStudyStudio();
}
