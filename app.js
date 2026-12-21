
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
