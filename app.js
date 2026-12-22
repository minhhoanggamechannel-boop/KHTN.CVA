
/* =========================================================
   STUDY STUDIO
   Main JavaScript - Clean Stable Version
   Supports: Grade 4, Grade 9, Question Bank, Voice,
   Checklist, Coins, Streak, Study Timer
========================================================= */

'use strict';

/* =========================================================
   1. CONFIGURATION
========================================================= */

const STORAGE_KEY = 'studyStudio_v2';

const SUBJECTS = {
  '4': [
    { name: 'Toán 4', icon: 'calculator', active: false },
    { name: 'Tiếng Việt 4', icon: 'book-open', active: false },
    { name: 'Tiếng Anh 4', icon: 'languages', active: false },
    { name: 'Khoa học 4', icon: 'flask-conical', active: false },
    { name: 'Lịch sử và Địa lí 4', icon: 'globe', active: false }
  ],
  '9': [
    { name: 'Khoa học tự nhiên 9', icon: 'atom', active: true, key: 'khtn9' },
    { name: 'Lịch sử 9', icon: 'landmark', active: true, key: 'history9' },
    { name: 'Địa lí 9', icon: 'earth', active: true, key: 'geography9' }
  ]
};

const KHTN_TYPES = [
  { id: 'mcq', label: 'Trắc nghiệm' },
  { id: 'trueFalse', label: 'Đúng / Sai' },
  { id: 'shortAnswer', label: 'Trả lời ngắn' },
  { id: 'essays', label: 'Tự luận' }
];

const SOCIAL_TYPES = [
  { id: 'mcq', label: 'Trắc nghiệm' },
  { id: 'trueFalse', label: 'Đúng / Sai' },
  { id: 'shortAnswer', label: 'Trả lời ngắn' },
  { id: 'essays', label: 'Tự luận' }
];

/* =========================================================
   2. STATE
========================================================= */

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (saved && typeof saved === 'object') {
      return {
        coins: Number(saved.coins) || 10,
        streak: Number(saved.streak) || 0,
        completed: saved.completed || [],
        checklist: saved.checklist || [],
        answered: saved.answered || {},
        lastStudyDate: saved.lastStudyDate || '',
        studySeconds: Number(saved.studySeconds) || 0
      };
    }
  } catch (error) {
    console.warn('Không thể đọc dữ liệu đã lưu:', error);
  }

  return {
    coins: 10,
    streak: 0,
    completed: [],
    checklist: [],
    answered: {},
    lastStudyDate: '',
    studySeconds: 0
  };
}

let studyState = loadState();

let selectedGrade = '9';
let currentSubject = '';
let currentSocialSubject = 'history9';
let currentKhtnType = 'mcq';
let currentSocialType = 'mcq';

let timerInterval = null;
let timerRemaining = 60 * 60;
let timerRunning = false;

let voiceRecognition = null;
let essayRecognition = null;
let voiceTranscriptText = '';

/* =========================================================
   3. HELPERS
========================================================= */

function $(id) {
  return document.getElementById(id);
}

function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(studyState));
    updateDashboard();
  } catch (error) {
    console.warn('Không thể lưu dữ liệu:', error);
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

  clearTimeout(showToast.timeout);

  showToast.timeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2500);
}

function getBank(subject) {
  const bank = window.QUESTION_BANK || {};

  if (typeof window.getQuestionBank === 'function') {
    const result = window.getQuestionBank(subject);
    if (result) return result;
  }

  return bank[subject] || null;
}

function getQuestionText(item) {
  return item?.q ||
    item?.question ||
    item?.title ||
    item?.prompt ||
    'Chưa có nội dung câu hỏi.';
}

function getCorrectAnswer(item) {
  return item?.answer ??
    item?.correctAnswer ??
    item?.answerValue ??
    '';
}

function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function getAnswerIndex(answer) {
  if (typeof answer === 'number') return answer;

  if (typeof answer === 'string') {
    const text = answer.trim().toUpperCase();

    if (/^[A-D]$/.test(text)) {
      return text.charCodeAt(0) - 65;
    }

    if (/^[0-3]$/.test(text)) {
      return Number(text);
    }
  }

  return -1;
}

function getSavedAnswer(id) {
  return studyState.answered[id] || {};
}

function updateAnswered(id, data) {
  studyState.answered[id] = {
    ...getSavedAnswer(id),
    ...data
  };

  saveState();
}

/* =========================================================
   4. DASHBOARD
========================================================= */

function updateDashboard() {
  const coins = $('coinsDisplay');
  const streak = $('streakDisplay');
  const progressText = $('progressText');
  const progressBar = $('progressBar');

  if (coins) coins.textContent = studyState.coins;
  if (streak) streak.textContent = studyState.streak;

  const total = Math.max(studyState.completed.length, 0);
  const percentage = Math.min(total * 5, 100);

  if (progressText) {
    progressText.textContent = percentage + '%';
  }

  if (progressBar) {
    progressBar.style.width = percentage + '%';
  }
}

function recordStudyActivity() {
  const today = new Date().toLocaleDateString('en-CA');

  if (studyState.lastStudyDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const yesterdayString = yesterday.toLocaleDateString('en-CA');

    studyState.streak =
      studyState.lastStudyDate === yesterdayString
        ? studyState.streak + 1
        : 1;

    studyState.lastStudyDate = today;
  }

  saveState();
}

/* =========================================================
   5. NAVIGATION
========================================================= */

function showSection(sectionId) {
  const sectionIds = [
    'studyHome',
    'gradeView',
    'comingSoon',
    'subjectApp',
    'socialStudiesApp'
  ];

  sectionIds.forEach(id => {
    const element = $(id);
    if (element) element.classList.add('hidden');
  });

  const target = $(sectionId);

  if (target) {
    target.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function backToHome() {
  showSection('studyHome');
}

function showGrade(grade) {
  selectedGrade = String(grade);

  const title = $('gradeTitle');
  const description = $('gradeDescription');
  const count = $('subjectCount');
  const grid = $('subjectGrid');

  if (title) title.textContent = 'KHỐI LỚP ' + selectedGrade;

  if (description) {
    description.textContent =
      selectedGrade === '9'
        ? 'Không gian ôn tập dành cho học sinh lớp 9.'
        : 'Không gian ôn tập dành cho học sinh lớp 4.';
  }

  const subjects = SUBJECTS[selectedGrade] || [];

  if (count) count.textContent = subjects.length;

  if (grid) {
    grid.innerHTML = subjects.map((subject, index) => `
      <button
        class="bento-card subject-card text-left"
        onclick="openSubjectByIndex(${index})"
        ${!subject.active ? 'data-coming-soon="true"' : ''}
      >
        <div class="text-3xl mb-3">
          <i data-lucide="${escapeHTML(subject.icon)}"></i>
        </div>

        <h3 class="font-bold text-lg">
          ${escapeHTML(subject.name)}
        </h3>

        <p class="text-sm opacity-70 mt-2">
          ${subject.active ? 'Bắt đầu học tập →' : 'Sắp ra mắt'}
        </p>
      </button>
    `).join('');

    refreshIcons();
  }

  showSection('gradeView');
}

function backToGrade() {
  showSection('gradeView');
}

function backToSubjects() {
  showSection('gradeView');
}

function openSubjectByIndex(index) {
  const subjects = SUBJECTS[selectedGrade] || [];
  const subject = subjects[index];

  if (!subject) return;

  if (!subject.active) {
    showSection('comingSoon');
    return;
  }

  openSubject(subject.key || subject.name);
}

function openSubject(subject) {
  currentSubject = subject;

  if (subject === 'khtn9') {
    const title = $('subjectAppTitle');
    if (title) title.textContent = 'KHOA HỌC TỰ NHIÊN 9';

    showSection('subjectApp');
    switchTab('theory');
    return;
  }

  if (subject === 'history9' || subject === 'geography9') {
    currentSocialSubject = subject;

    const title = $('socialSubjectTitle');

    if (title) {
      title.textContent =
        subject === 'history9' ? 'LỊCH SỬ 9' : 'ĐỊA LÍ 9';
    }

    showSection('socialStudiesApp');
    switchSocialTab('mcq');
    return;
  }

  showSection('comingSoon');
}

/* =========================================================
   6. ICONS
========================================================= */

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

/* =========================================================
   7. KHTN TABS
========================================================= */

function switchTab(tab) {
  currentKhtnType = tab;

  document.querySelectorAll('[id^="tab-"]').forEach(element => {
    element.classList.add('hidden');
  });

  document.querySelectorAll('[id^="tab-btn-"]').forEach(element => {
    element.classList.remove('active');
  });

  const target = $('tab-' + tab);
  const button = $('tab-btn-' + tab);

  if (target) target.classList.remove('hidden');
  if (button) button.classList.add('active');

  if (tab !== 'theory') {
    renderKhtnBank();
  }
}

/* =========================================================
   8. SOCIAL STUDIES TABS
========================================================= */

function switchSocialTab(tab) {
  currentSocialType = tab;

  document.querySelectorAll('.social-tab').forEach(element => {
    element.classList.remove('active');
  });

  const button = $('social-tab-' + tab);
  if (button) button.classList.add('active');

  renderSocialBank();
}

function selectSocialSubject(subject) {
  if (!['history9', 'geography9'].includes(subject)) return;

  currentSocialSubject = subject;

  const title = $('socialSubjectTitle');

  if (title) {
    title.textContent =
      subject === 'history9' ? 'LỊCH SỬ 9' : 'ĐỊA LÍ 9';
  }

  renderSocialBank();
}

/* =========================================================
   9. QUESTION CARD
========================================================= */

function questionCard(title, content, index, subject, type) {
  return `
    <article class="bento-card question-card mb-5">
      <div class="flex items-center justify-between gap-3 mb-4">
        <h3 class="font-bold text-lg">${escapeHTML(title)}</h3>
        <span class="text-xs opacity-60">
          Câu ${index + 1}
        </span>
      </div>

      ${content}
    </article>
  `;
}

/* =========================================================
   10. QUESTION BANK RENDERING
========================================================= */

function renderKhtnBank() {
  const container = $('quizList') || $('quizContainer');
  if (!container) return;

  const bank = getBank('khtn9');

  if (!bank) {
    container.innerHTML = `
      <p class="text-center p-6">
        Chưa tìm thấy ngân hàng đề KHTN 9.
        Hãy kiểm tra file question-bank.js.
      </p>
    `;
    return;
  }

  renderQuestionType(container, bank, currentKhtnType, 'khtn9');
}

function renderSocialBank() {
  const container = $('socialContent');
  if (!container) return;

  const bank = getBank(currentSocialSubject);

  if (!bank) {
    container.innerHTML = `
      <p class="text-center p-6">
        Chưa tìm thấy ngân hàng đề cho môn học này.
      </p>
    `;
    return;
  }

  renderQuestionType(
    container,
    bank,
    currentSocialType,
    currentSocialSubject
  );
}

function renderQuestionType(container, bank, type, subject) {
  const aliases = {
    mcq: ['mcq', 'multipleChoice'],
    trueFalse: ['trueFalse', 'tf'],
    shortAnswer: ['shortAnswer', 'short'],
    essays: ['essays', 'essay']
  };

  const keys = aliases[type] || [type];

  let questions = [];

  for (const key of keys) {
    if (Array.isArray(bank[key])) {
      questions = bank[key];
      break;
    }
  }

  if (!questions.length) {
    container.innerHTML = `
      <div class="bento-card p-6 text-center">
        <p>Chưa có câu hỏi ở phần này.</p>
      </div>
    `;
    return;
  }

  if (type === 'mcq') {
    container.innerHTML = renderMCQ(questions, subject);
  } else if (type === 'trueFalse') {
    container.innerHTML = renderTF(questions, subject);
  } else if (type === 'shortAnswer') {
    container.innerHTML = renderShort(questions, subject);
  } else if (type === 'essays') {
    container.innerHTML = renderEssay(subject, questions);
  }

  refreshIcons();
}

/* =========================================================
   11. MULTIPLE CHOICE
========================================================= */

function renderMCQ(questions, subject) {
  return questions.map((item, index) => {
    const id = `${subject}_mcq_${index}`;
    const saved = getSavedAnswer(id);

    const options = item.options || [];

    const optionHTML = options.map((option, optionIndex) => {
      const letter = String.fromCharCode(65 + optionIndex);
      const selected = saved.selected === optionIndex;

      return `
        <button
          class="answer-option w-full text-left p-3 rounded-xl mb-2
            ${selected ? 'selected' : ''}"
          onclick="submitMCQ('${id}', ${optionIndex}, '${subject}', ${index})"
        >
          <strong>${letter}.</strong>
          ${escapeHTML(option)}
        </button>
      `;
    }).join('');

    return questionCard(
      `Trắc nghiệm`,
      `
        <p class="font-medium mb-4">
          ${escapeHTML(getQuestionText(item))}
        </p>

        <div>${optionHTML}</div>

        <div id="feedback_${id}" class="mt-3 text-sm">
          ${saved.checked ? escapeHTML(saved.feedback || '') : ''}
        </div>
      `,
      index,
      subject,
      'mcq'
    );
  }).join('');
}

function submitMCQ(id, selected, subject, index) {
  const bank = getBank(subject);
  const item = bank?.mcq?.[index];

  if (!item) return;

  const correct = getAnswerIndex(getCorrectAnswer(item));
  const isCorrect = selected === correct;

  updateAnswered(id, {
    selected,
    checked: true,
    correct: isCorrect,
    feedback: isCorrect
      ? '✓ Chính xác! Em làm tốt lắm.'
      : 'Chưa chính xác. Hãy thử ôn lại kiến thức nhé.'
  });

  recordStudyActivity();

  if (isCorrect) {
    studyState.coins += 2;
    showToast('Chính xác! +2 xu');
  } else {
    showToast('Em hãy xem lại câu trả lời nhé!');
  }

  saveState();
  renderCurrentBank();
}

/* =========================================================
   12. TRUE / FALSE
========================================================= */

function getTFStatements(item) {
  if (Array.isArray(item.statements)) return item.statements;
  if (Array.isArray(item.items)) return item.items;
  if (Array.isArray(item.answers)) return item.answers;
  if (Array.isArray(item.options)) return item.options;

  return [];
}

function getTFAnswer(statement) {
  if (typeof statement === 'boolean') return statement;

  if (typeof statement === 'string') {
    const text = normalizeAnswer(statement);

    if (['đúng', 'true', 'd', '1'].includes(text)) return true;
    if (['sai', 'false', 's', '0'].includes(text)) return false;
  }

  if (statement && typeof statement === 'object') {
    const value = statement.answer ??
      statement.correct ??
      statement.isCorrect;

    if (typeof value === 'boolean') return value;

    if (typeof value === 'string') {
      return ['đúng', 'true', 'd'].includes(normalizeAnswer(value));
    }
  }

  return null;
}

function getTFText(statement) {
  if (typeof statement === 'string') return statement;

  return statement?.text ||
    statement?.statement ||
    statement?.q ||
    statement?.content ||
    '';
}

function renderTF(questions, subject) {
  return questions.map((item, index) => {
    const id = `${subject}_tf_${index}`;
    const saved = getSavedAnswer(id);
    const statements = getTFStatements(item);

    const statementHTML = statements.map((statement, i) => {
      const selected = saved.answers?.[i];

      return `
        <div class="p-3 rounded-xl mb-3 border">
          <p class="mb-3">
            <strong>${String.fromCharCode(97 + i)}.</strong>
            ${escapeHTML(getTFText(statement))}
          </p>

          <div class="flex gap-2 flex-wrap">
            <button
              class="answer-option px-4 py-2 rounded-lg"
              onclick="answerTF('${id}', ${i}, true, '${subject}', ${index})"
            >Đúng</button>

            <button
              class="answer-option px-4 py-2 rounded-lg"
              onclick="answerTF('${id}', ${i}, false, '${subject}', ${index})"
            >Sai</button>
          </div>
        </div>
      `;
    }).join('');

    return questionCard(
      'Đúng / Sai',
      `
        <p class="font-medium mb-4">
          ${escapeHTML(getQuestionText(item))}
        </p>

        ${statementHTML}

        <div id="feedback_${id}" class="text-sm mt-3">
          ${saved.checked ? escapeHTML(saved.feedback || '') : ''}
        </div>
      `,
      index,
      subject,
      'trueFalse'
    );
  }).join('');
}

function answerTF(id, statementIndex, value, subject, questionIndex) {
  const bank = getBank(subject);
  const item = bank?.trueFalse?.[questionIndex];

  if (!item) return;

  const statements = getTFStatements(item);
  const statement = statements[statementIndex];

  const answers = {
    ...(getSavedAnswer(id).answers || {}),
    [statementIndex]: value
  };

  const expected = getTFAnswer(statement);

  const allAnswered = statements.every((_, i) =>
    Object.prototype.hasOwnProperty.call(answers, i)
  );

  let feedback = 'Đã ghi nhận câu trả lời.';

  if (allAnswered) {
    const correctCount = statements.reduce((total, current, i) => {
      return total + (answers[i] === getTFAnswer(current) ? 1 : 0);
    }, 0);

    feedback = `Em đúng ${correctCount}/${statements.length} ý.`;
  }

  updateAnswered(id, {
    answers,
    checked: allAnswered,
    feedback
  });

  recordStudyActivity();
  renderCurrentBank();
}

/* =========================================================
   13. SHORT ANSWER
========================================================= */

function renderShort(questions, subject) {
  return questions.map((item, index) => {
    const id = `${subject}_short_${index}`;
    const saved = getSavedAnswer(id);

    return questionCard(
      'Trả lời ngắn',
      `
        <p class="font-medium mb-4">
          ${escapeHTML(getQuestionText(item))}
        </p>

        <input
          id="short_${id}"
          class="w-full p-3 rounded-xl border mb-3"
          type="text"
          placeholder="Nhập câu trả lời..."
          value="${escapeHTML(saved.response || '')}"
        />

        <button
          class="px-4 py-2 rounded-xl"
          onclick="toggleShortAnswer('${id}', '${subject}', ${index})"
        >
          Kiểm tra đáp án
        </button>

        <div id="feedback_${id}" class="mt-3 text-sm">
          ${saved.checked ? escapeHTML(saved.feedback || '') : ''}
        </div>
      `,
      index,
      subject,
      'shortAnswer'
    );
  }).join('');
}

function toggleShortAnswer(id, subject, index) {
  const bank = getBank(subject);
  const item = bank?.shortAnswer?.[index];

  if (!item) return;

  const input = $('short_' + id);
  if (!input) return;

  const response = input.value.trim();
  const correctAnswer = getCorrectAnswer(item);

  if (!response) {
    showToast('Em hãy nhập câu trả lời trước nhé!');
    return;
  }

  const acceptedAnswers = Array.isArray(correctAnswer)
    ? correctAnswer
    : [correctAnswer];

  const isCorrect = acceptedAnswers.some(answer =>
    normalizeAnswer(answer) === normalizeAnswer(response)
  );

  updateAnswered(id, {
    response,
    checked: true,
    correct: isCorrect,
    feedback: isCorrect
      ? '✓ Chính xác!'
      : `Chưa khớp với đáp án. Đáp án tham khảo: ${acceptedAnswers.join(' / ')}`
  });

  recordStudyActivity();

  if (isCorrect) {
    studyState.coins += 2;
    showToast('Chính xác! +2 xu');
  }

  saveState();
  renderCurrentBank();
}

/* =========================================================
   14. ESSAY
========================================================= */

function renderEssay(subject, suppliedQuestions) {
  const bank = getBank(subject);

  const questions = suppliedQuestions ||
    bank?.essays ||
    bank?.essay ||
    [];

  if (!questions.length) {
    return `
      <div class="bento-card p-6 text-center">
        Chưa có câu tự luận trong ngân hàng đề.
      </div>
    `;
  }

  return questions.map((item, index) => {
    const id = `${subject}_essay_${index}`;
    const saved = getSavedAnswer(id);

    const answers = item.answer ??
      item.answers ??
      item.suggestedAnswer ??
      [];

    const answerHTML = Array.isArray(answers)
      ? answers.map(answer => `
          <p class="mb-2">${escapeHTML(answer)}</p>
        `).join('')
      : `<p>${escapeHTML(answers)}</p>`;

    return questionCard(
      'Tự luận',
      `
        <p class="font-medium mb-4">
          ${escapeHTML(getQuestionText(item))}
        </p>

        <textarea
          id="essay_${id}"
          class="w-full p-3 rounded-xl border min-h-36"
          placeholder="Nhập bài làm của em..."
          oninput="saveEssayDraft('${id}')"
        >${escapeHTML(saved.response || '')}</textarea>

        <div class="flex flex-wrap gap-2 mt-3">
          <button
            id="essay_mic_btn_${id}"
            class="px-4 py-2 rounded-xl"
            onclick="toggleEssayMic('${id}')"
          >
            🎙 Nhập bằng giọng nói
          </button>

          <button
            class="px-4 py-2 rounded-xl"
            onclick="saveEssayResponse('${id}')"
          >
            Lưu bài làm
          </button>

          <button
            class="px-4 py-2 rounded-xl"
            onclick="toggleEssayAnswer('${id}')"
          >
            ${saved.revealed ? 'Ẩn bài giải' : 'Xem bài giải'}
          </button>
        </div>

        <p id="essay_mic_status_${id}" class="text-sm mt-2 opacity-70"></p>

        <div
          id="essay_answer_${id}"
          class="mt-4 p-4 rounded-xl ${saved.revealed ? '' : 'hidden'}"
        >
          <h4 class="font-bold mb-2">Gợi ý đáp án</h4>
          ${answerHTML || '<p>Chưa có đáp án tham khảo.</p>'}
        </div>
      `,
      index,
      subject,
      'essays'
    );
  }).join('');
}

function saveEssayDraft(id) {
  const textarea = $('essay_' + id);
  if (!textarea) return;

  updateAnswered(id, {
    response: textarea.value
  });
}

function saveEssayResponse(id) {
  const textarea = $('essay_' + id);
  if (!textarea) return;

  updateAnswered(id, {
    response: textarea.value,
    saved: true
  });

  recordStudyActivity();
  showToast('Đã lưu bài làm!');
}

function toggleEssayAnswer(id) {
  const saved = getSavedAnswer(id);
  const revealed = !saved.revealed;

  updateAnswered(id, { revealed });

  renderCurrentBank();
}

/* =========================================================
   15. ESSAY VOICE INPUT
========================================================= */

function toggleEssayMic(id) {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ nhận diện giọng nói.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('Hãy mở website bằng HTTPS để dùng micro.');
    return;
  }

  if (essayRecognition) {
    essayRecognition.stop();
    essayRecognition = null;
    return;
  }

  const textarea = $('essay_' + id);
  const status = $('essay_mic_status_' + id);
  const button = $('essay_mic_btn_' + id);

  if (!textarea) return;

  const recognition = new SpeechRecognition();
  essayRecognition = recognition;

  recognition.lang = 'vi-VN';
  recognition.continuous = true;
  recognition.interimResults = true;

  const originalText = textarea.value;

  if (status) status.textContent = 'Đang nghe...';
  if (button) button.textContent = '⏹ Dừng ghi âm';

  recognition.onresult = event => {
    let transcript = '';

    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }

    textarea.value = originalText
      ? originalText + ' ' + transcript
      : transcript;
  };

  recognition.onerror = event => {
    if (status) {
      status.textContent = 'Không thể nhận giọng nói: ' + event.error;
    }
  };

  recognition.onend = () => {
    essayRecognition = null;

    if (button) button.textContent = '🎙 Nhập bằng giọng nói';
    if (status) status.textContent = 'Đã dừng nhận diện giọng nói.';

    saveEssayDraft(id);
  };

  try {
    recognition.start();
  } catch (error) {
    essayRecognition = null;
    showToast('Không thể khởi động micro. Hãy thử lại.');
  }
}

/* =========================================================
   16. CURRENT BANK REFRESH
========================================================= */

function renderCurrentBank() {
  if (currentSubject === 'khtn9') {
    renderKhtnBank();
  } else if (
    currentSocialSubject === 'history9' ||
    currentSocialSubject === 'geography9'
  ) {
    renderSocialBank();
  }
}

/* =========================================================
   17. CHECKLIST
========================================================= */

function renderChecklist() {
  const container = $('checklistContainer');
  if (!container) return;

  if (!studyState.checklist.length) {
    container.innerHTML = `
      <p class="text-sm opacity-60">
        Chưa có nhiệm vụ học tập.
      </p>
    `;
  } else {
    container.innerHTML = studyState.checklist.map((item, index) => `
      <label class="flex items-center gap-3 py-2">
        <input
          type="checkbox"
          ${item.done ? 'checked' : ''}
          onchange="toggleChecklist(${index}, this.checked)"
        />

        <span class="${item.done ? 'line-through opacity-50' : ''}">
          ${escapeHTML(item.text)}
        </span>

        <button
          class="ml-auto text-sm"
          onclick="deleteChecklist(${index}); event.preventDefault();"
          type="button"
        >✕</button>
      </label>
    `).join('');
  }

  const count = $('checklistCount');

  if (count) {
    const completed = studyState.checklist.filter(item => item.done).length;
    count.textContent =
      `${completed}/${studyState.checklist.length}`;
  }
}

function addChecklist() {
  const input = $('checklistInput') ||
    $('newChecklistInput');

  if (!input || !input.value.trim()) {
    showToast('Hãy nhập nhiệm vụ trước nhé!');
    return;
  }

  studyState.checklist.push({
    text: input.value.trim(),
    done: false
  });

  input.value = '';

  saveState();
  renderChecklist();
}

function toggleChecklist(index, checked) {
  const item = studyState.checklist[index];
  if (!item) return;

  item.done = checked;

  if (checked) {
    studyState.coins += 1;
    showToast('Hoàn thành nhiệm vụ! +1 xu');
    recordStudyActivity();
  }

  saveState();
  renderChecklist();
}

function deleteChecklist(index) {
  studyState.checklist.splice(index, 1);
  saveState();
  renderChecklist();
}

/* =========================================================
   18. STUDY TIMER
========================================================= */

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

function updateTimerDisplay() {
  const display = $('timerDisplay');
  const status = $('timerStatus');

  if (display) display.textContent = formatTime(timerRemaining);

  if (status) {
    status.textContent = timerRunning
      ? 'Đang tập trung học tập'
      : 'Sẵn sàng bắt đầu';
  }

  const progress = $('timerProgressBar');

  if (progress) {
    const percentage =
      ((3600 - timerRemaining) / 3600) * 100;

    progress.style.width = percentage + '%';
  }
}

function startTimer() {
  if (timerRunning) {
    pauseTimer();
    return;
  }

  if (timerRemaining <= 0) {
    timerRemaining = 3600;
  }

  timerRunning = true;

  const button = $('timerToggleBtn');
  if (button) button.textContent = 'Tạm dừng';

  timerInterval = setInterval(() => {
    timerRemaining--;

    studyState.studySeconds++;
    updateTimerDisplay();

    if (studyState.studySeconds % 30 === 0) {
      saveState();
    }

    if (timerRemaining <= 0) {
      pauseTimer();

      studyState.coins += 10;
      recordStudyActivity();
      saveState();

      showToast('Hoàn thành 60 phút học tập! +10 xu');
    }
  }, 1000);

  updateTimerDisplay();
}

function pauseTimer() {
  timerRunning = false;

  clearInterval(timerInterval);
  timerInterval = null;

  const button = $('timerToggleBtn');
  if (button) button.textContent = 'Tiếp tục';

  updateTimerDisplay();
}

function resetTimer() {
  pauseTimer();

  timerRemaining = 3600;

  const button = $('timerToggleBtn');
  if (button) button.textContent = 'Bắt đầu';

  updateTimerDisplay();
}

/* =========================================================
   19. VOICE CHECK
========================================================= */

function startVoiceCheck() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showToast('Trình duyệt chưa hỗ trợ Voice Check.');
    return;
  }

  if (!window.isSecureContext) {
    showToast('Hãy mở website bằng HTTPS để sử dụng micro.');
    return;
  }

  if (voiceRecognition) {
    stopVoiceCheck();
    return;
  }

  voiceTranscriptText = '';

  const transcript = $('voiceTranscript');
  const status = $('voiceStatus');
  const startButton = $('voiceStartBtn');

  if (transcript) transcript.textContent = '';
  if (status) status.textContent = 'Đang lắng nghe...';
  if (startButton) startButton.disabled = true;

  voiceRecognition = new SpeechRecognition();
  voiceRecognition.lang = 'vi-VN';
  voiceRecognition.continuous = true;
  voiceRecognition.interimResults = true;

  voiceRecognition.onresult = event => {
    let text = '';

    for (let i = 0; i < event.results.length; i++) {
      text += event.results[i][0].transcript;
    }

    voiceTranscriptText = text;

    if (transcript) transcript.textContent = text;
  };

  voiceRecognition.onerror = event => {
    if (status) {
      status.textContent = 'Lỗi micro: ' + event.error;
    }
  };

  voiceRecognition.onend = () => {
    voiceRecognition = null;

    if (status) status.textContent = 'Đã kết thúc ghi nhận.';
    if (startButton) startButton.disabled = false;

    const result = $('voiceResult');

    if (result) {
      result.textContent = voiceTranscriptText
        ? 'Đã nhận diện nội dung giọng nói.'
        : 'Chưa nhận diện được nội dung.';
    }
  };

  try {
    voiceRecognition.start();
  } catch (error) {
    voiceRecognition = null;

    if (startButton) startButton.disabled = false;
    if (status) status.textContent = 'Không thể khởi động micro.';
  }
}

function stopVoiceCheck() {
  if (voiceRecognition) {
    voiceRecognition.stop();
  }
}

/* =========================================================
   20. RESET DATA
========================================================= */

function openResetModal() {
  const modal = $('resetModal');
  if (modal) modal.classList.remove('hidden');
}

function closeResetModal() {
  const modal = $('resetModal');
  if (modal) modal.classList.add('hidden');
}

function resetStudyData() {
  studyState = {
    coins: 10,
    streak: 0,
    completed: [],
    checklist: [],
    answered: {},
    lastStudyDate: '',
    studySeconds: 0
  };

  saveState();
  renderChecklist();
  closeResetModal();

  showToast('Đã đặt lại dữ liệu học tập.');
  renderCurrentBank();
}

/* =========================================================
   21. KEYBOARD SUPPORT
========================================================= */

document.addEventListener('keydown', event => {
  if (
    event.key === 'Enter' &&
    (event.target.id === 'checklistInput' ||
     event.target.id === 'newChecklistInput')
  ) {
    addChecklist();
  }
});

/* =========================================================
   22. INITIALIZATION
========================================================= */

function initializeStudyStudio() {
  updateDashboard();
  renderChecklist();
  updateTimerDisplay();

  const home = $('studyHome');
  const grade = $('gradeView');

  if (home && grade && !home.classList.contains('hidden')) {
    // Giữ nguyên màn hình trang chủ.
  }

  refreshIcons();

  console.log('Study Studio initialized successfully.');
}

document.addEventListener('DOMContentLoaded', initializeStudyStudio);

/* =========================================================
   23. GLOBAL FUNCTIONS
   Allows HTML onclick attributes to access functions.
========================================================= */

Object.assign(window, {
  showSection,
  showGrade,
  backToHome,
  backToGrade,
  backToSubjects,

  openSubject,
  openSubjectByIndex,

  switchTab,
  switchSocialTab,
  selectSocialSubject,

  renderKhtnBank,
  renderSocialBank,
  renderMCQ,
  renderTF,
  renderShort,
  renderEssay,

  submitMCQ,
  answerTF,
  toggleShortAnswer,

  saveEssayDraft,
  saveEssayResponse,
  toggleEssayAnswer,
  toggleEssayMic,

  renderChecklist,
  addChecklist,
  toggleChecklist,
  deleteChecklist,

  startTimer,
  pauseTimer,
  resetTimer,

  startVoiceCheck,
  stopVoiceCheck,

  openResetModal,
  closeResetModal,
  resetStudyData,

  showToast
});
