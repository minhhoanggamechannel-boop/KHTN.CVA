
/* =====================================================
   STUDY STUDIO
   Main JavaScript - Stable Version
===================================================== */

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

/* =====================================================
   2. GLOBAL STATE
===================================================== */

const STORAGE_KEY = 'studyStudio_v1';

let selectedGrade = '9';
let currentSocialTab = 'mcq';
let currentKhtnTab = 'theory';

let studyState = {
  coins: 10,
  streak: 0,
  completed: [],
  checklist: [],
  lastStudyDate: ''
};

let timerInterval = null;
let timerRemaining = 3600;
let timerRunning = false;

let recognition = null;
let voiceTranscript = '';
let toastTimeout = null;

/* =====================================================
   3. SUBJECT DATA
===================================================== */

const SUBJECTS = {
  '4': [
    {
      name: 'Toán 4',
      icon: 'calculator',
      description: 'Khu vực ôn tập Toán lớp 4.'
    },
    {
      name: 'Tiếng Việt 4',
      icon: 'book-open',
      description: 'Khu vực ôn tập Tiếng Việt lớp 4.'
    },
    {
      name: 'Tiếng Anh 4',
      icon: 'languages',
      description: 'Khu vực ôn tập Tiếng Anh lớp 4.'
    },
    {
      name: 'Khoa học 4',
      icon: 'flask-conical',
      description: 'Khu vực ôn tập Khoa học lớp 4.'
    },
    {
      name: 'Lịch sử và Địa lí 4',
      icon: 'globe',
      description: 'Khu vực ôn tập Lịch sử và Địa lí lớp 4.'
    }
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

/* =====================================================
   4. SAVE / LOAD
===================================================== */

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      const data = JSON.parse(saved);

      studyState = {
        ...studyState,
        ...data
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
  const coins = document.getElementById('coinsDisplay');
  const streak = document.getElementById('streakDisplay');
  const progressText = document.getElementById('progressText');
  const progressBar = document.getElementById('progressBar');

  if (coins) coins.textContent = studyState.coins;
  if (streak) streak.textContent = studyState.streak;

  const percent = Math.min(
    100,
    Math.round(studyState.completed.length)
  );

  if (progressText) {
    progressText.textContent = percent + '%';
  }

  if (progressBar) {
    progressBar.style.width = percent + '%';
  }
}

/* =====================================================
   5. SCREEN NAVIGATION
===================================================== */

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

    if (element) {
      element.classList.add('hidden');
    }
  });

  const target = document.getElementById(id);

  if (target) {
    target.classList.remove('hidden');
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

/* =====================================================
   6. SELECT GRADE
===================================================== */

function showGrade(grade) {
  selectedGrade = String(grade);

  showSection('gradeView');

  const title = document.getElementById('gradeTitle');
  const description = document.getElementById('gradeDescription');
  const grid = document.getElementById('subjectGrid');
  const count = document.getElementById('subjectCount');
  const banner = document.getElementById('gradeBanner');

  if (!grid) {
    console.error('Không tìm thấy subjectGrid trong index.html');
    return;
  }

  if (title) {
    title.textContent = 'LỚP ' + grade;
  }

  if (description) {
    description.textContent = grade === '9'
      ? 'Chọn KHTN hoặc Lịch sử & Địa lí để bắt đầu ôn tập.'
      : 'Chọn môn học để xem khu vực ôn tập.';
  }

  if (banner) {
    banner.style.background = grade === '9'
      ? 'linear-gradient(115deg,#30275f,#5946a2,#318e88)'
      : 'linear-gradient(115deg,#b45309,#ea580c,#f59e0b)';
  }

  const subjects = SUBJECTS[grade] || [];

  if (count) {
    count.textContent = subjects.length + ' môn học';
  }

  let html = '';

  subjects.forEach(function(subject, index) {
    const active = Boolean(subject.active);

    const iconColor = active
      ? 'bg-violet-100 text-violet-600'
      : 'bg-slate-100 text-slate-500';

    const textColor = active
      ? 'text-violet-600'
      : 'text-slate-400';

    const actionText = active
      ? 'Vào học ngay →'
      : 'Khu vực môn học →';

    html +=
      '<button type="button" ' +
      'onclick="openSubjectByIndex(' + index + ')" ' +
      'class="bento-card bg-white/90 rounded-3xl p-6 text-left shadow-sm">' +

        '<div class="w-12 h-12 rounded-2xl ' + iconColor +
        ' grid place-items-center">' +

          '<i data-lucide="' + subject.icon +
          '" class="w-6 h-6"></i>' +

        '</div>' +

        '<h3 class="font-extrabold text-lg text-slate-800 mt-5">' +
          subject.name +
        '</h3>' +

        '<p class="text-xs text-slate-500 mt-2 leading-6">' +
          subject.description +
        '</p>' +

        '<div class="mt-5 text-xs font-bold ' + textColor + '">' +
          actionText +
        '</div>' +

      '</button>';
  });

  grid.innerHTML = html;

  refreshIcons();
}

function openSubjectByIndex(index) {
  const subjects = SUBJECTS[selectedGrade] || [];
  const subject = subjects[index];

  if (!subject) return;

  openSubject(subject.name, Boolean(subject.active));
}

function openSubject(name, active) {
  if (selectedGrade === '9' && name === 'KHTN 9') {
    showSection('subjectApp');

    const nav = document.getElementById('subjectAppNav');

    if (nav) {
      nav.classList.remove('hidden');
    }

    switchTab('theory');
    renderLegacyNotice();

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

  const title = document.getElementById('comingTitle');

  if (title) {
    title.textContent = name;
  }

  showSection('comingSoon');
}

/* =====================================================
   7. KHTN 9 TABS
===================================================== */

function switchTab(tab) {
  const validTabs = ['theory', 'quiz', 'strategy'];

  if (!validTabs.includes(tab)) return;

  currentKhtnTab = tab;

  validTabs.forEach(function(key) {
    const button = document.getElementById('tab-btn-' + key);
    const section = document.getElementById('tab-' + key);

    if (button) {
      button.classList.toggle(
        'tab-pill-active',
        key === tab
      );
    }

    if (section) {
      section.classList.toggle(
        'hidden',
        key !== tab
      );
    }
  });

  refreshIcons();
}

function renderLegacyNotice() {
  const formulaGrid = document.getElementById('formulaGrid');
  const quizList = document.getElementById('quizList');
  const checklist = document.getElementById('checklistContainer');

  if (formulaGrid && !formulaGrid.children.length) {
    formulaGrid.innerHTML =
      '<div class="glass rounded-3xl p-6 md:col-span-3">' +
        '<h3 class="font-extrabold text-lg text-slate-800">' +
          'Công thức & Lý thuyết KHTN 9' +
        '</h3>' +
        '<p class="text-sm text-slate-500 mt-2 leading-7">' +
          'Khu vực này đã sẵn sàng. Phần công thức và dữ liệu ' +
          'gốc KHTN.CVA cần được chuyển từ phiên bản cũ vào đây.' +
        '</p>' +
      '</div>';
  }

  if (quizList && !quizList.children.length) {
    quizList.innerHTML =
      '<div class="glass rounded-3xl p-6">' +
        '<h3 class="font-bold text-lg">Ngân hàng câu hỏi KHTN 9</h3>' +
        '<p class="text-sm text-slate-500 mt-2">' +
          'Đang chờ tích hợp ngân hàng câu hỏi gốc.' +
        '</p>' +
      '</div>';
  }

  if (checklist && !checklist.children.length) {
    renderChecklist();
  }
}

/* =====================================================
   8. LỊCH SỬ & ĐỊA LÍ 9
===================================================== */

const SOCIAL_TABS = {
  mcq: {
    title: 'Trắc nghiệm',
    description: 'Chọn đáp án đúng nhất.',
    letter: 'A'
  },

  tf: {
    title: 'Đúng / Sai',
    description: 'Xác định tính đúng hoặc sai của từng nhận định.',
    letter: 'B'
  },

  short: {
    title: 'Trả lời ngắn',
    description: 'Nhập câu trả lời ngắn gọn, chính xác.',
    letter: 'C'
  },

  essay: {
    title: 'Tự luận',
    description: 'Trình bày câu trả lời theo các ý chính.',
    letter: 'D'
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

function renderSocialContent(tab) {
  const content = document.getElementById('socialContent');

  if (!content) return;

  const info = SOCIAL_TABS[tab];

  content.innerHTML =
    '<div class="social-card">' +

      '<div class="flex items-center gap-3">' +

        '<div class="social-number">' +
          info.letter +
        '</div>' +

        '<div>' +
          '<h2 class="font-extrabold text-lg text-slate-800">' +
            info.title +
          '</h2>' +

          '<p class="text-xs text-slate-500 mt-1">' +
            'Lịch sử & Địa lí 9' +
          '</p>' +
        '</div>' +

      '</div>' +

      '<p class="text-sm text-slate-600 mt-4 leading-7">' +
        info.description +
      '</p>' +

      '<div class="rounded-2xl bg-violet-50 border border-violet-100 p-4 mt-4">' +

        '<p class="text-sm font-bold text-violet-700">' +
          'Khu vực câu hỏi' +
        '</p>' +

        '<p class="text-xs text-slate-500 mt-2 leading-6">' +
          'Phần dữ liệu câu hỏi gốc của Lịch sử và Địa lí ' +
          'sẽ được tích hợp vào mục này. Chưa có ngân hàng ' +
          'câu hỏi được kết nối.' +
        '</p>' +

      '</div>' +

    '</div>';
}

/* =====================================================
   9. CHECKLIST
===================================================== */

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

  let html = '';

  CHECKLIST_ITEMS.forEach(function(item, index) {
    const checked = studyState.checklist.includes(index);

    html +=
      '<label class="glass rounded-2xl p-4 flex items-center gap-3 cursor-pointer">' +

        '<input type="checkbox" ' +
          (checked ? 'checked' : '') +
          ' onchange="toggleChecklist(' + index + ', this.checked)" ' +
          'class="w-5 h-5 accent-violet-500">' +

        '<span class="text-sm font-semibold text-slate-700">' +
          item +
        '</span>' +

      '</label>';
  });

  container.innerHTML = html;

  updateChecklistCount();
}

function toggleChecklist(index, checked) {
  if (checked) {
    if (!studyState.checklist.includes(index)) {
      studyState.checklist.push(index);
    }
  } else {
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
      studyState.checklist.length +
      '/' + CHECKLIST_ITEMS.length +
      ' nhiệm vụ hoàn thành';
  }
}

/* =====================================================
   10. TIMER 60 PHÚT
===================================================== */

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
    bar.style.width =
      (timerRemaining / 3600 * 100) + '%';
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

  if (timerRemaining <= 0) {
    resetTimer();
  }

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

      if (status) {
        status.textContent = 'Đã hoàn thành 60 phút học tập!';
      }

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

/* =====================================================
   11. VOICE CHECK
===================================================== */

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
    } catch (error) {
      console.warn(error);
    }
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
  const result = document.getElementById('voiceResult');

  if (startButton) startButton.classList.add('hidden');
  if (stopButton) stopButton.classList.remove('hidden');

  if (transcript) {
    transcript.classList.remove('hidden');
    transcript.textContent = 'Đang lắng nghe...';
  }

  if (result) {
    result.classList.add('hidden');
    result.innerHTML = '';
  }

  if (status) {
    status.textContent = '🎙 Đang nhận diện giọng nói tiếng Việt...';
  }

  recognition.onresult = function(event) {
    let finalText = '';
    let interimText = '';

    for (
      let i = event.resultIndex;
      i < event.results.length;
      i++
    ) {
      const spokenText = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalText += spokenText + ' ';
      } else {
        interimText += spokenText;
      }
    }

    voiceTranscript += finalText;

    if (transcript) {
      transcript.textContent =
        (voiceTranscript + interimText).trim();
    }
  };

  recognition.onerror = function(event) {
    if (status) {
      status.textContent = 'Lỗi nhận diện: ' + event.error;
    }

    finishVoiceUI();
  };

  recognition.onend = function() {
    finishVoiceUI();
  };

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
    } catch (error) {
      console.warn(error);
    }
  }
}

function finishVoiceUI() {
  const startButton = document.getElementById('voiceStartBtn');
  const stopButton = document.getElementById('voiceStopBtn');
  const status = document.getElementById('voiceStatus');
  const result = document.getElementById('voiceResult');

  if (startButton) startButton.classList.remove('hidden');
  if (stopButton) stopButton.classList.add('hidden');

  if (status) {
    status.textContent = voiceTranscript.trim()
      ? 'Đã hoàn thành nhận diện giọng nói.'
      : 'Chưa nhận diện được nội dung.';
  }

  if (result && voiceTranscript.trim()) {
    result.classList.remove('hidden');

    result.innerHTML =
      '<div class="social-answer">' +
        '<b>Đã nhận diện giọng nói.</b>' +
        '<p class="mt-2">' +
          'Nội dung nhận diện đã được hiển thị ở phía trên.' +
        '</p>' +
        '<p class="mt-2 text-xs">' +
          'Chưa có bộ đáp án và thang điểm tương ứng được ' +
          'kết nối nên hệ thống chưa thể đưa ra điểm số đáng tin cậy.' +
        '</p>' +
      '</div>';
  }
}

/* =====================================================
   12. RESET PROGRESS
===================================================== */

function openResetModal() {
  const modal = document.getElementById('resetModal');

  if (modal) {
    modal.classList.remove('hidden');
  }
}

function closeResetModal() {
  const modal = document.getElementById('resetModal');

  if (modal) {
    modal.classList.add('hidden');
  }
}

function confirmReset() {
  studyState = {
    coins: 10,
    streak: 0,
    completed: [],
    checklist: [],
    lastStudyDate: ''
  };

  saveState();
  updateDashboard();
  renderChecklist();
  closeResetModal();

  showToast('Đã đặt lại tiến độ học tập.');
}

/* =====================================================
   13. TOAST
===================================================== */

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

/* =====================================================
   14. ICONS
===================================================== */

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/* =====================================================
   15. GLOBAL FUNCTIONS
===================================================== */

window.showGrade = showGrade;
window.showSection = showSection;
window.backToHome = backToHome;
window.backToGrade = backToGrade;
window.backToSubjects = backToSubjects;

window.openSubjectByIndex = openSubjectByIndex;
window.openSubject = openSubject;

window.switchTab = switchTab;
window.switchSocialTab = switchSocialTab;

window.toggleChecklist = toggleChecklist;

window.toggleTimer = toggleTimer;
window.resetTimer = resetTimer;

window.startVoiceCheck = startVoiceCheck;
window.stopVoiceCheck = stopVoiceCheck;

window.openResetModal = openResetModal;
window.closeResetModal = closeResetModal;
window.confirmReset = confirmReset;

/* =====================================================
   16. INITIALIZE
===================================================== */

function initializeStudyStudio() {
  loadState();

  showSection('studyHome');

  renderChecklist();
  updateTimerDisplay();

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
   STUDY STUDIO — QUESTION BANK DATA
===================================================== */

window.QUESTION_BANK = {
  khtn9: {
    name: "Khoa học tự nhiên 9",

    mcq: [
      "B","B","A","B","C","D","?","C","D","B",
      "B","A","A","D","B","A","A","D","B","B",
      "C","A","D","B","A","C","D","D","D","B",
      "D","A","A","D","D","C","A","C","A","C"
    ],

    trueFalse: [
      ["S","Đ","S","Đ"],
      ["Đ","S","Đ","Đ"],
      ["Đ","Đ","Đ","S"],
      ["Đ","Đ","S","S"],
      ["Đ","S","Đ","S"],
      ["Đ","Đ","Đ","S"],
      ["Đ","Đ","S","S"],
      ["S","Đ","Đ","S"],
      ["Đ","S","Đ","Đ"],
      ["Đ","Đ","S","Đ"],
      ["Đ","Đ","Đ","S"],
      ["Đ","Đ","Đ","S"]
    ],

    shortAnswer: [
      { answer: "25 J", explanation: "Wđ = 1/2 × m × v² = 1/2 × 2 × 5² = 25 J." },
      { answer: "16 J", explanation: "Wđ = 1/2 × 0,5 × 8² = 16 J." },
      { answer: "150 J", explanation: "Wt = mgh = 3 × 10 × 5 = 150 J." },
      { answer: "80 J", explanation: "Wt = 2 × 10 × 4 = 80 J." },
      { answer: "116 J", explanation: "W = Wđ + Wt = 1/2 × 2 × 6² + 2 × 10 × 4 = 116 J." },
      { answer: "750 J", explanation: "A = mgh = 15 × 10 × 5 = 750 J." },
      { answer: "5000 W", explanation: "P = A/t = 1000 × 10 × 6 / 12 = 5000 W." },
      { answer: "50 W", explanation: "P = A/t = 500 × 3 / 30 = 50 W." },
      { answer: "1,5", explanation: "Áp dụng định luật khúc xạ: n = sin 45° / sin 28° ≈ 1,5." },
      { answer: "5", explanation: "Zn, Mg, Fe, Al và Na phản ứng với dung dịch HCl loãng." },
      { answer: "3", explanation: "Au, Cu và Ag không phản ứng với dung dịch CuSO₄." }
    ],

    essay: [
      {
        title: "Bài tập mạch điện",
        answers: [
          "Mạch nối tiếp: R tương đương = 100 Ω; I = 0,24 A; P = 5,76 W; điện năng trong 10 phút = 3456 J.",
          "Mạch song song: R tương đương = 6 Ω; I1 = 0,8 A; I2 = 1,2 A; I = 2 A; P = 24 W; điện năng trong 5 phút = 7200 J.",
          "I = 1,5 A; U = 45 V; khi mắc thêm R3 để dòng điện giảm một nửa: R3 = 30 Ω; công suất ban đầu = 67,5 W; điện năng trong 180 giây = 12150 J."
        ]
      },
      {
        title: "Tính chất hóa học của kim loại",
        answers: [
          "3Fe + 2O₂ → Fe₃O₄.",
          "2Fe + 3Cl₂ → 2FeCl₃.",
          "Fe + 2HCl → FeCl₂ + H₂.",
          "2Na + 2H₂O → 2NaOH + H₂.",
          "Cu + 2AgNO₃ → Cu(NO₃)₂ + 2Ag.",
          "Fe + CuSO₄ → FeSO₄ + Cu.",
          "2Al + 3CuSO₄ → Al₂(SO₄)₃ + 3Cu.",
          "Zn + CuSO₄ → ZnSO₄ + Cu."
        ]
      }
    ]
  },

  history9: {
    name: "Lịch sử 9",

    mcq: [
      "B","C","A","B","D","C","A","D","C",
      "B","B","D","D","B","C","D","C","D"
    ],

    trueFalse: [
      ["S","S","Đ","Đ"],
      ["Đ","S","Đ","S"],
      ["Đ","S","Đ","S"],
      ["S","Đ","Đ","S"]
    ],

    shortAnswer: [
      { answer: "Tổng thống Truman." },
      { answer: "Liên Xô phóng tàu vũ trụ Vostok 1, đưa Yuri Gagarin trở thành người đầu tiên bay vào vũ trụ năm 1961." },
      { answer: "Cải tổ thiếu đồng bộ, không hiệu quả." },
      { answer: "Mỹ." },
      { answer: "Quá trình hình thành Liên minh châu Âu (EU), gắn với Hiệp ước Maastricht năm 1992 và EU chính thức ra đời năm 1993." },
      { answer: "Thực hiện cuộc cách mạng dân tộc dân chủ, đấu tranh chống các chế độ độc tài thân Mỹ." }
    ],

    essay: [
      {
        title: "Nguyên nhân và hậu quả của Chiến tranh lạnh",
        answer: "Sau Chiến tranh thế giới thứ hai, quan hệ đồng minh giữa Liên Xô và Mỹ chuyển sang đối đầu. Mỹ muốn xác lập vị trí bá chủ thế giới, trong khi Liên Xô bảo vệ thành quả và con đường xã hội chủ nghĩa. Học thuyết Truman tháng 3/1947 đánh dấu sự khởi đầu Chiến tranh lạnh. Hậu quả là thế giới luôn căng thẳng, chạy đua vũ trang, xuất hiện nhiều cuộc chiến tranh cục bộ và nguy cơ chiến tranh thế giới."
      },
      {
        title: "Sự sụp đổ của chủ nghĩa xã hội ở Liên Xô",
        answer: "Kinh tế trì trệ, sản xuất và nông nghiệp suy giảm, đời sống nhân dân gặp khó khăn. Hệ thống chính trị có nhiều sai lầm, thiếu dân chủ, quan liêu và tham nhũng. Công cuộc cải tổ không đạt hiệu quả, nội bộ lãnh đạo mất đoàn kết, làm suy yếu đất nước."
      },
      {
        title: "Ý nghĩa Cách mạng tháng Tám và vai trò của Đảng",
        answer: "Cách mạng tháng Tám năm 1945 lật đổ ách thống trị của thực dân, phát xít và chế độ phong kiến, lập nên nước Việt Nam Dân chủ Cộng hòa, mở ra kỉ nguyên độc lập, tự do. Đảng đã chuẩn bị lực lượng, lãnh đạo nhân dân đấu tranh, đề ra đường lối phù hợp và chớp thời cơ để giành chính quyền."
      }
    ]
  },

  geography9: {
    name: "Địa lí 9",

    mcq: [
      "A","B","B","C","C","A","D","A","A",
      "D","C","C","D","C","D","C","B","?"
    ],

    trueFalse: [
      ["Đ","S","Đ","Đ"],
      ["S","Đ","Đ","Đ"],
      ["S","S","Đ","Đ"],
      ["S","S","Đ","S"]
    ],

    shortAnswer: [
      { answer: "0,35%", explanation: "Tỉ trọng đường sắt = 5660 / 1621598,9 × 100 ≈ 0,35%." },
      { answer: "80,37%", explanation: "Tỉ trọng đường bộ = 1303327,9 / 1621598,9 × 100 ≈ 80,37%." },
      { answer: "0,02%", explanation: "Tỉ trọng đường hàng không = 283,9 / 1621598,9 × 100 ≈ 0,02%." },
      { answer: "346,7%", explanation: "(26,8 - 6,0) / 6,0 × 100 ≈ 346,7%." },
      { answer: "78,0%", explanation: "(316,4 - 177,8) / 177,8 × 100 ≈ 78,0%." },
      { answer: "11,8 lần", explanation: "316,4 / 26,8 ≈ 11,8 lần." }
    ],

    essay: [
      {
        title: "Một số ngành công nghiệp chủ yếu",
        answer: "Công nghiệp chế biến lương thực, thực phẩm chiếm tỉ trọng lớn, ứng dụng công nghệ hiện đại và phân bố rộng. Các trung tâm lớn gồm Thành phố Hồ Chí Minh, Hà Nội, Hải Phòng, Đồng Nai và Đà Nẵng. Công nghiệp điện tử, máy tính là ngành công nghệ cao, phát triển nhanh, tập trung ở Hà Nội, Bắc Ninh, Thái Nguyên và Thành phố Hồ Chí Minh."
      },
      {
        title: "Công nghiệp xanh",
        answer: "Công nghiệp xanh hướng đến tái chế chất thải, sử dụng tiết kiệm tài nguyên và năng lượng, giảm ô nhiễm, bảo vệ môi trường và sức khỏe con người thông qua ứng dụng công nghệ tiên tiến."
      },
      {
        title: "Thế mạnh tự nhiên của vùng Trung du và miền núi Bắc Bộ",
        answer: "Địa hình đồi núi thuận lợi phát triển lâm nghiệp, chăn nuôi gia súc lớn và cây công nghiệp. Đất feralit thích hợp trồng chè, cây ăn quả. Khí hậu có mùa đông lạnh thuận lợi trồng cây cận nhiệt và ôn đới. Địa hình karst, hang động, thác nước và vườn quốc gia tạo tiềm năng du lịch."
      },
      {
        title: "Thành phần dân tộc",
        answer: "Vùng có thành phần dân tộc đa dạng như Kinh, Tày, Nùng, Thái, Mường, Dao, Mông. Các dân tộc phân bố xen kẽ, tạo nên bản sắc văn hóa phong phú với nhiều phong tục, tập quán và truyền thống đặc sắc."
      }
    ]
  }
};

/* Hàm lấy đáp án ngân hàng đề */
window.getBankAnswer = function(subject, type, questionIndex) {
  const bank = window.QUESTION_BANK[subject];
  if (!bank) return null;

  const data = bank[type];
  if (!data) return null;

  return data[questionIndex] ?? null;
};

console.log("Study Studio: Đã nạp dữ liệu ngân hàng đề!");

/* =====================================================
   STUDY STUDIO — QUESTION BANK INTEGRATION
   Dán đoạn này vào CUỐI app.js
===================================================== */

(function () {
  "use strict";

  /* ---------- 1. CẤU HÌNH ---------- */

  let socialSubject = "history9";
  let khtnQuestionType = "mcq";

  const QUESTION_TYPES = {
    mcq: "Trắc nghiệm",
    trueFalse: "Đúng / Sai",
    shortAnswer: "Trả lời ngắn",
    essay: "Tự luận"
  };

  const SUBJECT_NAMES = {
    khtn9: "Khoa học tự nhiên 9",
    history9: "Lịch sử 9",
    geography9: "Địa lí 9"
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[char];
    });
  }

  function getBank(subject) {
    return window.QUESTION_BANK?.[subject] || null;
  }

  function getTypeData(bank, type) {
    if (!bank) return [];

    if (type === "trueFalse") return bank.trueFalse || [];
    if (type === "shortAnswer") return bank.shortAnswer || [];
    if (type === "essay") return bank.essay || [];

    return bank.mcq || [];
  }

  /* ---------- 2. TẠO THẺ CÂU HỎI ---------- */

  function createCard(title, content, answer, explanation = "") {
    return `
      <article class="glass rounded-3xl p-5 sm:p-6 border border-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 class="font-extrabold text-slate-800">${title}</h3>
          <span class="text-xs font-bold text-violet-500 bg-violet-50 px-3 py-1.5 rounded-full">
            Đáp án tham khảo
          </span>
        </div>

        <div class="text-sm text-slate-600 leading-7">
          ${content}
        </div>

        <div class="mt-4 rounded-2xl bg-violet-50 border border-violet-100 p-4">
          <div class="text-xs font-extrabold text-violet-600 mb-2">
            ĐÁP ÁN
          </div>
          <div class="font-bold text-slate-800">${answer}</div>
          ${
            explanation
              ? `<p class="text-sm text-slate-600 mt-2 leading-7">${explanation}</p>`
              : ""
          }
        </div>
      </article>
    `;
  }

  function missingQuestionNotice() {
    return `
      <div class="rounded-2xl bg-amber-50 border border-amber-200 p-4 mt-3">
        <p class="text-sm font-bold text-amber-800">
          Chưa có nội dung đề bài
        </p>
        <p class="text-xs text-amber-700 mt-1 leading-6">
          Hiện dữ liệu mới có đáp án. Cần bổ sung đề bài gốc để luyện tập và chấm điểm chính xác.
        </p>
      </div>
    `;
  }

  /* ---------- 3. HIỂN THỊ TRẮC NGHIỆM ---------- */

  function renderMCQ(subject) {
    const bank = getBank(subject);
    const answers = bank?.mcq || [];

    if (!answers.length) {
      return `<p class="text-sm text-slate-500">Chưa có dữ liệu trắc nghiệm.</p>`;
    }

    return answers.map(function (answer, index) {
      const answerText = answer === "?"
        ? "Chưa xác định được đáp án"
        : "Đáp án đúng: " + answer;

      return createCard(
        "Câu " + (index + 1),
        missingQuestionNotice(),
        answerText
      );
    }).join("");
  }

  /* ---------- 4. HIỂN THỊ ĐÚNG / SAI ---------- */

  function renderTrueFalse(subject) {
    const bank = getBank(subject);
    const questions = bank?.trueFalse || [];

    if (!questions.length) {
      return `<p class="text-sm text-slate-500">Chưa có dữ liệu đúng / sai.</p>`;
    }

    return questions.map(function (answers, index) {
      const answerHTML = answers.map(function (value, i) {
        const label = ["a", "b", "c", "d"][i];

        return `
          <div class="flex items-center justify-between bg-white/80 rounded-xl p-3 mt-2">
            <span class="font-bold text-slate-600">Ý ${label.toUpperCase()}</span>
            <span class="font-extrabold ${value === "Đ" ? "text-emerald-600" : "text-rose-500"}">
              ${value === "Đ" ? "ĐÚNG" : "SAI"}
            </span>
          </div>
        `;
      }).join("");

      return createCard(
        "Câu " + (index + 1),
        missingQuestionNotice(),
        answerHTML
      );
    }).join("");
  }

  /* ---------- 5. HIỂN THỊ TRẢ LỜI NGẮN ---------- */

  function renderShortAnswer(subject) {
    const bank = getBank(subject);
    const questions = bank?.shortAnswer || [];

    if (!questions.length) {
      return `<p class="text-sm text-slate-500">Chưa có dữ liệu trả lời ngắn.</p>`;
    }

    return questions.map(function (item, index) {
      return createCard(
        "Câu " + (index + 1),
        missingQuestionNotice(),
        escapeHTML(item.answer || "Chưa có đáp án"),
        escapeHTML(item.explanation || "")
      );
    }).join("");
  }

  /* ---------- 6. HIỂN THỊ TỰ LUẬN ---------- */

  function renderEssay(subject) {
    const bank = getBank(subject);
    const questions = bank?.essay || [];

    if (!questions.length) {
      return `<p class="text-sm text-slate-500">Chưa có dữ liệu tự luận.</p>`;
    }

    return questions.map(function (item, index) {
      let answersHTML = "";

      if (Array.isArray(item.answers)) {
        answersHTML = item.answers.map(function (answer, i) {
          return `
            <div class="mt-3 p-3 rounded-xl bg-white/80">
              <p class="text-xs font-bold text-violet-600 mb-1">
                Ý ${i + 1}
              </p>
              <p class="text-sm text-slate-700 leading-7">
                ${escapeHTML(answer)}
              </p>
            </div>
          `;
        }).join("");
      } else {
        answersHTML = `
          <p class="text-sm text-slate-700 leading-7">
            ${escapeHTML(item.answer || "Chưa có bài giải.")}
          </p>
        `;
      }

      return `
        <article class="glass rounded-3xl p-5 sm:p-6 border border-white shadow-sm">
          <div class="text-xs font-bold text-violet-500 mb-2">
            BÀI TỰ LUẬN ${index + 1}
          </div>
          <h3 class="font-extrabold text-lg text-slate-800 mb-4">
            ${escapeHTML(item.title || "Bài tập")}
          </h3>
          ${missingQuestionNotice()}
          <div class="mt-4 rounded-2xl bg-violet-50 border border-violet-100 p-4">
            <p class="text-xs font-extrabold text-violet-600 mb-3">
              BÀI GIẢI THAM KHẢO
            </p>
            ${answersHTML}
          </div>
        </article>
      `;
    }).join("");
  }

  /* ---------- 7. CHỌN DẠNG BÀI KHTN ---------- */

  function renderKhtnBank() {
    const container = document.getElementById("quizList");
    if (!container) return;

    const bank = getBank("khtn9");
    if (!bank) return;

    const renderers = {
      mcq: renderMCQ,
      trueFalse: renderTrueFalse,
      shortAnswer: renderShortAnswer,
      essay: renderEssay
    };

    const count = getTypeData(bank, khtnQuestionType).length;

    container.innerHTML = `
      <div class="glass rounded-3xl p-5 mb-5">
        <h2 class="font-extrabold text-xl text-slate-800">
          Ngân hàng đề KHTN 9
        </h2>
        <p class="text-sm text-slate-500 mt-2">
          Chọn dạng bài để xem dữ liệu và đáp án tham khảo.
        </p>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
          ${Object.entries(QUESTION_TYPES).map(function ([key, label]) {
            return `
              <button
                type="button"
                onclick="selectKhtnQuestionType('${key}')"
                class="rounded-xl px-3 py-3 text-xs sm:text-sm font-bold ${
                  khtnQuestionType === key
                    ? "bg-violet-500 text-white"
                    : "bg-white text-slate-600"
                }">
                ${label}
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="flex items-center justify-between gap-3 mb-4">
        <h3 class="font-extrabold text-slate-800">
          ${QUESTION_TYPES[khtnQuestionType]}
        </h3>
        <span class="text-xs text-slate-400">
          ${count} mục dữ liệu
        </span>
      </div>

      <div class="space-y-4">
        ${renderers[khtnQuestionType]("khtn9")}
      </div>
    `;
  }

  window.selectKhtnQuestionType = function (type) {
    if (!QUESTION_TYPES[type]) return;
    khtnQuestionType = type;
    renderKhtnBank();
  };

  /* ---------- 8. CHỌN PHÂN MÔN LỊCH SỬ / ĐỊA LÍ ---------- */

  function renderSocialBank(type) {
    const content = document.getElementById("socialContent");
    if (!content) return;

    const bank = getBank(socialSubject);
    if (!bank) return;

    const renderers = {
      mcq: renderMCQ,
      tf: renderTrueFalse,
      short: renderShortAnswer,
      essay: renderEssay
    };

    const mappedType = {
      mcq: "mcq",
      tf: "trueFalse",
      short: "shortAnswer",
      essay: "essay"
    }[type];

    const count = getTypeData(bank, mappedType).length;

    content.innerHTML = `
      <div class="glass rounded-3xl p-5 mb-5">
        <h2 class="font-extrabold text-xl text-slate-800">
          Ngân hàng đề Lịch sử & Địa lí 9
        </h2>

        <div class="grid grid-cols-2 gap-2 mt-4">
          <button
            onclick="selectSocialSubject('history9')"
            class="rounded-xl p-3 text-sm font-bold ${
              socialSubject === "history9"
                ? "bg-violet-500 text-white"
                : "bg-white text-slate-600"
            }">
            📜 Lịch sử 9
          </button>

          <button
            onclick="selectSocialSubject('geography9')"
            class="rounded-xl p-3 text-sm font-bold ${
              socialSubject === "geography9"
                ? "bg-violet-500 text-white"
                : "bg-white text-slate-600"
            }">
            🌏 Địa lí 9
          </button>
        </div>

        <p class="text-sm text-slate-500 mt-3">
          Đang xem: <b>${SUBJECT_NAMES[socialSubject]}</b>
        </p>
      </div>

      <div class="flex items-center justify-between mb-4">
        <h3 class="font-extrabold text-slate-800">
          ${QUESTION_TYPES[mappedType]}
        </h3>
        <span class="text-xs text-slate-400">
          ${count} mục dữ liệu
        </span>
      </div>

      <div class="space-y-4">
        ${renderers[type](socialSubject)}
      </div>
    `;
  }

  window.selectSocialSubject = function (subject) {
    if (!["history9", "geography9"].includes(subject)) return;

    socialSubject = subject;
    renderSocialBank(currentSocialTab);
  };

  /* ---------- 9. KẾT NỐI VỚI CÁC TAB CŨ ---------- */

  switchTab = function (tab) {
    const validTabs = ["theory", "quiz", "strategy"];
    if (!validTabs.includes(tab)) return;

    currentKhtnTab = tab;

    validTabs.forEach(function (key) {
      const button = document.getElementById("tab-btn-" + key);
      const section = document.getElementById("tab-" + key);

      if (button) {
        button.classList.toggle("tab-pill-active", key === tab);
      }

      if (section) {
        section.classList.toggle("hidden", key !== tab);
      }
    });

    if (tab === "quiz") {
      renderKhtnBank();
    }

    refreshIcons();
  };

  window.switchTab = switchTab;

  switchSocialTab = function (tab) {
    if (!["mcq", "tf", "short", "essay"].includes(tab)) return;

    currentSocialTab = tab;

    document.querySelectorAll(".social-tab").forEach(function (button) {
      button.classList.toggle(
        "social-tab-active",
        button.dataset.socialTab === tab
      );
    });

    renderSocialBank(tab);
  };

  window.switchSocialTab = switchSocialTab;

  /* ---------- 10. CẬP NHẬT KHU VỰC KHTN ---------- */

  renderLegacyNotice = function () {
    const formulaGrid = document.getElementById("formulaGrid");
    const quizList = document.getElementById("quizList");
    const checklist = document.getElementById("checklistContainer");

    if (formulaGrid) {
      formulaGrid.innerHTML = `
        <div class="glass rounded-3xl p-6 md:col-span-3">
          <h3 class="font-extrabold text-lg text-slate-800">
            Công thức & Lý thuyết KHTN 9
          </h3>
          <p class="text-sm text-slate-500 mt-2 leading-7">
            Khu vực này đang chờ bổ sung tài liệu lý thuyết và công thức gốc.
          </p>
        </div>
      `;
    }

    if (quizList) renderKhtnBank();
    if (checklist) renderChecklist();
  };

  /* ---------- 11. CẬP NHẬT KHU VỰC XÃ HỘI ---------- */

  console.log("Study Studio: Question Bank Integration ready.");

})();


/* =====================================================
   STUDY STUDIO
   QUESTION BANK — PART 1
   Ngân hàng câu hỏi lớp 4 và lớp 9
===================================================== */

const STUDY_QUESTION_BANK = {

  /* =========================
     KHỐI 4
  ========================= */

  "Toán 4": [
    {
      question: "Tính: 3 245 + 2 178 = ?",
      options: ["5 313", "5 423", "5 523", "5 413"],
      answer: 1,
      explanation: "3 245 + 2 178 = 5 423."
    },
    {
      question: "Tính: 8 000 − 3 465 = ?",
      options: ["4 535", "4 635", "5 535", "4 545"],
      answer: 0,
      explanation: "8 000 − 3 465 = 4 535."
    },
    {
      question: "Một hình chữ nhật có chiều dài 12 cm, chiều rộng 5 cm. Chu vi là:",
      options: ["17 cm", "34 cm", "60 cm", "24 cm"],
      answer: 1,
      explanation: "(12 + 5) × 2 = 34 cm."
    },
    {
      question: "3 tấn bằng bao nhiêu ki-lô-gam?",
      options: ["300 kg", "3 000 kg", "30 000 kg", "3 000 g"],
      answer: 1,
      explanation: "1 tấn = 1 000 kg. Vậy 3 tấn = 3 000 kg."
    },
    {
      question: "Phân số nào bằng 1/2?",
      options: ["2/3", "3/6", "2/5", "4/6"],
      answer: 1,
      explanation: "3/6 rút gọn bằng 1/2."
    }
  ],

  "Tiếng Việt 4": [
    {
      question: "Từ nào sau đây là danh từ?",
      options: ["Chạy", "Xinh đẹp", "Học sinh", "Nhanh"],
      answer: 2,
      explanation: "Học sinh là từ chỉ người, thuộc nhóm danh từ."
    },
    {
      question: "Chủ ngữ trong câu 'Những chú chim hót líu lo trên cành' là:",
      options: ["Hót líu lo", "Những chú chim", "Trên cành", "Líu lo"],
      answer: 1,
      explanation: "Chủ ngữ trả lời câu hỏi Ai? — Những chú chim."
    },
    {
      question: "Từ nào là từ láy?",
      options: ["Long lanh", "Nhà cửa", "Sách vở", "Bàn ghế"],
      answer: 0,
      explanation: "Long lanh là từ láy."
    },
    {
      question: "Dấu câu thích hợp ở cuối câu hỏi là:",
      options: [".", "!", "?", ","],
      answer: 2,
      explanation: "Câu hỏi thường kết thúc bằng dấu chấm hỏi."
    },
    {
      question: "Từ trái nghĩa với 'dũng cảm' là:",
      options: ["Gan dạ", "Nhút nhát", "Mạnh mẽ", "Kiên cường"],
      answer: 1,
      explanation: "Nhút nhát trái nghĩa với dũng cảm."
    }
  ],

  "Tiếng Anh 4": [
    {
      question: "Choose the correct word: I ___ a student.",
      options: ["am", "is", "are", "be"],
      answer: 0,
      explanation: "With the subject I, we use am."
    },
    {
      question: "What is the plural of 'child'?",
      options: ["childs", "childes", "children", "childrens"],
      answer: 2,
      explanation: "The irregular plural of child is children."
    },
    {
      question: "She ___ to school every day.",
      options: ["go", "goes", "going", "went"],
      answer: 1,
      explanation: "With she in the present simple, use goes."
    },
    {
      question: "Which one is a fruit?",
      options: ["Carrot", "Potato", "Apple", "Onion"],
      answer: 2,
      explanation: "Apple means quả táo."
    },
    {
      question: "There ___ two books on the table.",
      options: ["is", "am", "are", "be"],
      answer: 2,
      explanation: "Two books is plural, so we use are."
    }
  ],

  "Khoa học 4": [
    {
      question: "Cơ quan nào giúp cơ thể hô hấp?",
      options: ["Tim", "Phổi", "Dạ dày", "Thận"],
      answer: 1,
      explanation: "Phổi là cơ quan chính thực hiện trao đổi khí."
    },
    {
      question: "Nước có thể tồn tại ở những thể nào?",
      options: [
        "Rắn và lỏng",
        "Lỏng và khí",
        "Rắn, lỏng và khí",
        "Chỉ thể lỏng"
      ],
      answer: 2,
      explanation: "Nước tồn tại ở thể rắn, lỏng và khí."
    },
    {
      question: "Thực vật cần yếu tố nào để quang hợp?",
      options: ["Ánh sáng", "Âm thanh", "Bóng tối", "Khói"],
      answer: 0,
      explanation: "Ánh sáng là điều kiện cần cho quang hợp."
    },
    {
      question: "Nguồn năng lượng chủ yếu của Trái Đất là:",
      options: ["Mặt Trăng", "Mặt Trời", "Than đá", "Dầu mỏ"],
      answer: 1,
      explanation: "Mặt Trời cung cấp phần lớn năng lượng cho Trái Đất."
    },
    {
      question: "Việc làm nào giúp bảo vệ nguồn nước?",
      options: [
        "Đổ rác xuống sông",
        "Xả dầu xuống cống",
        "Thu gom rác đúng nơi",
        "Lãng phí nước"
      ],
      answer: 2,
      explanation: "Thu gom rác đúng nơi giúp hạn chế ô nhiễm nguồn nước."
    }
  ],

  "Lịch sử và Địa lí 4": [
    {
      question: "Nhà nước Văn Lang gắn với thời đại các vua nào?",
      options: ["Ngô", "Hùng", "Lý", "Trần"],
      answer: 1,
      explanation: "Nhà nước Văn Lang do các vua Hùng đứng đầu."
    },
    {
      question: "Thành Cổ Loa gắn với nhân vật lịch sử nào?",
      options: ["An Dương Vương", "Lê Lợi", "Quang Trung", "Trần Hưng Đạo"],
      answer: 0,
      explanation: "An Dương Vương xây dựng thành Cổ Loa."
    },
    {
      question: "Đồng bằng sông Hồng nằm chủ yếu ở miền nào?",
      options: ["Bắc Bộ", "Nam Bộ", "Tây Nguyên", "Nam Trung Bộ"],
      answer: 0,
      explanation: "Đồng bằng sông Hồng thuộc khu vực Bắc Bộ."
    },
    {
      question: "Hoạt động kinh tế phổ biến ở đồng bằng là:",
      options: [
        "Trồng lúa nước",
        "Khai thác băng",
        "Trồng cây trên núi cao",
        "Chăn nuôi tuần lộc"
      ],
      answer: 0,
      explanation: "Địa hình bằng phẳng và đất phù sa thuận lợi cho trồng lúa."
    },
    {
      question: "Hoàng Sa và Trường Sa là hai quần đảo thuộc chủ quyền của:",
      options: ["Việt Nam", "Lào", "Campuchia", "Thái Lan"],
      answer: 0,
      explanation: "Hoàng Sa và Trường Sa thuộc chủ quyền Việt Nam."
    }
  ],

  /* =========================
     KHỐI 9
  ========================= */

  "KHTN 9": [
    {
      question: "Đơn vị của công suất là:",
      options: ["Jun (J)", "Oát (W)", "Niutơn (N)", "Mét (m)"],
      answer: 1,
      explanation: "Công suất có đơn vị là oát (W)."
    },
    {
      question: "Công thức tính động năng là:",
      options: [
        "Wđ = mv²",
        "Wđ = 1/2 mv²",
        "Wt = mgh",
        "P = A/t"
      ],
      answer: 1,
      explanation: "Động năng được tính bằng Wđ = 1/2 mv²."
    },
    {
      question: "Kim loại nào không phản ứng với dung dịch HCl loãng?",
      options: ["Mg", "Zn", "Fe", "Cu"],
      answer: 3,
      explanation: "Cu đứng sau H trong dãy hoạt động hóa học nên không phản ứng với HCl loãng."
    },
    {
      question: "Trong lăng kính, ánh sáng màu nào bị lệch ít nhất?",
      options: ["Tím", "Lam", "Đỏ", "Chàm"],
      answer: 2,
      explanation: "Ánh sáng đỏ bị lệch ít nhất, ánh sáng tím bị lệch nhiều nhất."
    },
    {
      question: "Hai điện trở 40Ω và 60Ω mắc nối tiếp. Điện trở tương đương là:",
      options: ["20Ω", "24Ω", "100Ω", "2/3Ω"],
      answer: 2,
      explanation: "R = R1 + R2 = 40 + 60 = 100Ω."
    },
    {
      question: "Phương trình phản ứng của sắt với HCl là:",
      options: [
        "Fe + 2HCl → FeCl₂ + H₂",
        "Fe + HCl → FeCl₃",
        "2Fe + 3HCl → Fe₂Cl₃",
        "Fe + H₂O → FeO + H₂"
      ],
      answer: 0,
      explanation: "Sắt tác dụng với HCl tạo muối FeCl₂ và khí H₂."
    },
    {
      question: "Công thức tính chiết suất của môi trường khi ánh sáng truyền từ không khí vào môi trường là:",
      options: [
        "n = sin r / sin i",
        "n = sin i / sin r",
        "n = i + r",
        "n = i × r"
      ],
      answer: 1,
      explanation: "Theo định luật khúc xạ: n = sin i / sin r."
    }
  ],

  "Lịch sử 9": [
    {
      question: "Trật tự thế giới hai cực sau Chiến tranh thế giới thứ hai được gọi là:",
      options: [
        "Trật tự Véc-xai",
        "Trật tự hai cực I-an-ta",
        "Trật tự đơn cực",
        "Trật tự Viên"
      ],
      answer: 1,
      explanation: "Hội nghị I-an-ta góp phần hình thành trật tự thế giới hai cực."
    },
    {
      question: "Ai là người đầu tiên bay vào vũ trụ?",
      options: ["Neil Armstrong", "Yuri Gagarin", "John Glenn", "Phạm Tuân"],
      answer: 1,
      explanation: "Yuri Gagarin thực hiện chuyến bay vào vũ trụ năm 1961."
    },
    {
      question: "Chiến tranh lạnh chủ yếu là sự đối đầu giữa:",
      options: ["Mĩ và Liên Xô", "Anh và Pháp", "Đức và Italia", "Trung Quốc và Nhật Bản"],
      answer: 0,
      explanation: "Mĩ và Liên Xô là hai siêu cường đứng đầu hai phe."
    },
    {
      question: "Liên minh châu Âu (EU) chính thức được thành lập năm:",
      options: ["1945", "1957", "1993", "2001"],
      answer: 2,
      explanation: "EU chính thức được thành lập năm 1993."
    },
    {
      question: "Một nguyên nhân dẫn đến sự tan rã của Liên Xô là:",
      options: [
        "Cải cách mắc nhiều sai lầm",
        "Không có tài nguyên",
        "Không có công nghiệp",
        "Không tham gia quốc tế"
      ],
      answer: 0,
      explanation: "Đường lối cải tổ mắc nhiều sai lầm làm khủng hoảng thêm trầm trọng."
    },
    {
      question: "Thắng lợi của Cách mạng tháng Tám năm 1945 đã:",
      options: [
        "Thành lập nước Việt Nam Dân chủ Cộng hòa",
        "Kết thúc Chiến tranh thế giới thứ nhất",
        "Thành lập ASEAN",
        "Mở đầu công cuộc Đổi mới"
      ],
      answer: 0,
      explanation: "Thắng lợi của Cách mạng tháng Tám dẫn đến sự ra đời của nước Việt Nam Dân chủ Cộng hòa."
    }
  ],

  "Địa lí 9": [
    {
      question: "Trung du và miền núi Bắc Bộ có thế mạnh nổi bật về:",
      options: [
        "Khai thác khoáng sản và thủy điện",
        "Trồng lúa quy mô lớn nhất nước",
        "Nuôi trồng thủy sản nước mặn",
        "Du lịch biển đảo"
      ],
      answer: 0,
      explanation: "Vùng có tài nguyên khoáng sản và tiềm năng thủy điện lớn."
    },
    {
      question: "Loại hình vận tải đảm nhận phần lớn khối lượng hàng hóa ở nước ta là:",
      options: ["Đường bộ", "Đường hàng không", "Đường ống", "Đường sắt"],
      answer: 0,
      explanation: "Đường bộ đảm nhận phần lớn khối lượng vận tải hàng hóa."
    },
    {
      question: "Công nghiệp chế biến lương thực, thực phẩm thường phân bố gần:",
      options: [
        "Nguồn nguyên liệu và thị trường",
        "Vùng băng tuyết",
        "Nơi dân cư thưa thớt",
        "Các mỏ kim loại"
      ],
      answer: 0,
      explanation: "Ngành thường đặt gần vùng nguyên liệu và thị trường tiêu thụ."
    },
    {
      question: "Nguồn năng lượng tái tạo là:",
      options: ["Than đá", "Dầu mỏ", "Điện gió", "Khí tự nhiên"],
      answer: 2,
      explanation: "Gió là nguồn năng lượng tái tạo."
    },
    {
      question: "Việt Nam hiện có bao nhiêu dân tộc?",
      options: ["52", "53", "54", "55"],
      answer: 2,
      explanation: "Việt Nam có 54 dân tộc cùng sinh sống."
    },
    {
      question: "Nhà máy thủy điện Sơn La được xây dựng trên sông:",
      options: ["Sông Hồng", "Sông Đà", "Sông Mã", "Sông Cả"],
      answer: 1,
      explanation: "Thủy điện Sơn La được xây dựng trên sông Đà."
    }
  ]

};

// Kiểm tra dữ liệu khi tải trang
console.log("Study Studio: Question Bank loaded.", STUDY_QUESTION_BANK);
