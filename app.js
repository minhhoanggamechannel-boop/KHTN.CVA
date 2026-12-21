/* =========================================
   STUDY STUDIO — STYLE.CSS
   Pastel / Glassmorphism / Responsive
========================================= */

@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&family=Quicksand:wght@500;600;700&display=swap');

:root {
  --lavender: #8b5cf6;
  --lavender-light: #ede9fe;
  --mint: #10b981;
  --mint-light: #d1fae5;
  --blue: #60a5fa;
  --pink: #f9a8d4;
  --cream: #fffdf9;
  --text: #34304a;
  --muted: #817d95;
  --white: #ffffff;
  --shadow: 0 12px 35px rgba(105, 85, 150, .10);
  --radius: 24px;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html {
  scroll-behavior: smooth;
}

body {
  min-height: 100vh;
  font-family: 'Be Vietnam Pro', sans-serif;
  color: var(--text);
  background:
    radial-gradient(circle at 10% 10%, #eee8ff 0, transparent 30%),
    radial-gradient(circle at 90% 20%, #e1f8ef 0, transparent 28%),
    radial-gradient(circle at 50% 100%, #fff0f6 0, transparent 35%),
    var(--cream);
  background-attachment: fixed;
  line-height: 1.6;
}

button,
input,
textarea,
select {
  font: inherit;
}

button {
  cursor: pointer;
  border: none;
  transition: .25s ease;
}

button:focus-visible,
input:focus-visible,
textarea:focus-visible {
  outline: 3px solid rgba(139, 92, 246, .35);
  outline-offset: 3px;
}

button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

a {
  color: inherit;
  text-decoration: none;
}

.hidden {
  display: none !important;
}

/* BACKGROUND DECORATION */

#studyHome,
#gradeView,
#comingSoon,
#subjectApp,
#socialStudiesApp {
  width: 100%;
  min-height: 100vh;
  padding: 32px 5%;
  animation: fadeIn .45s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes pulseSoft {
  0%, 100% { box-shadow: 0 0 0 0 rgba(139, 92, 246, .12); }
  50% { box-shadow: 0 0 0 10px rgba(139, 92, 246, 0); }
}

/* GLASS EFFECT */

.glass {
  background: rgba(255, 255, 255, .58);
  border: 1px solid rgba(255, 255, 255, .8);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: var(--shadow);
  border-radius: var(--radius);
}

.glass-strong {
  background: rgba(255, 255, 255, .82);
  border: 1px solid rgba(255, 255, 255, .95);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  box-shadow: 0 15px 45px rgba(105, 85, 150, .13);
  border-radius: var(--radius);
}

.bento-card {
  background: rgba(255, 255, 255, .82);
  border: 1px solid rgba(226, 218, 248, .75);
  border-radius: 25px;
  padding: 24px;
  box-shadow: var(--shadow);
  transition: transform .25s ease, box-shadow .25s ease;
}

.bento-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 18px 40px rgba(105, 85, 150, .15);
}

/* HOME */

#studyHome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

#studyHome h1 {
  font-family: 'Quicksand', sans-serif;
  font-size: clamp(2.5rem, 7vw, 5rem);
  font-weight: 800;
  line-height: 1.15;
  background: linear-gradient(110deg, #8b5cf6, #ec4899, #10b981);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

#studyHome p {
  color: var(--muted);
  margin-top: 14px;
}

#studyHome button {
  border-radius: 22px;
  padding: 18px 28px;
  font-weight: 800;
  color: #51456f;
  background: rgba(255, 255, 255, .85);
  box-shadow: var(--shadow);
  border: 1px solid white;
}

#studyHome button:hover {
  transform: translateY(-5px);
  background: var(--lavender-light);
}

/* GRADE AND SUBJECT */

#gradeView h2,
#comingSoon h2 {
  font-family: 'Quicksand', sans-serif;
  font-weight: 800;
  color: #5b4b82;
}

#subjectGrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 22px;
  margin-top: 28px;
}

#subjectGrid button {
  min-height: 145px;
  padding: 25px;
  text-align: left;
  border-radius: 25px;
  background: linear-gradient(135deg, #fff, #f1edff);
  color: #5b4b82;
  font-size: 1.15rem;
  font-weight: 800;
  border: 1px solid #e8e0ff;
  box-shadow: var(--shadow);
}

#subjectGrid button:hover {
  transform: translateY(-6px) scale(1.01);
  background: linear-gradient(135deg, #ede9fe, #d1fae5);
}

/* GENERAL BUTTONS */

.btn-primary {
  background: linear-gradient(120deg, #8b5cf6, #a78bfa);
  color: white;
  border-radius: 14px;
  padding: 12px 22px;
  font-weight: 700;
  box-shadow: 0 8px 18px rgba(139, 92, 246, .2);
}

.btn-primary:hover {
  transform: translateY(-2px);
  filter: brightness(1.04);
}

.btn-secondary {
  background: #f1edff;
  color: #7255b5;
  border-radius: 14px;
  padding: 11px 18px;
  font-weight: 700;
}

.btn-secondary:hover {
  background: #e5dcff;
}

/* KHTN DASHBOARD */

#subjectApp {
  max-width: 1500px;
  margin: auto;
}

#subjectApp h1,
#subjectApp h2,
#socialStudiesApp h1,
#socialStudiesApp h2 {
  font-family: 'Quicksand', sans-serif;
  font-weight: 800;
}

#formulaGrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 18px;
  margin-top: 20px;
}

#formulaGrid > * {
  border-radius: 20px;
}

#quizList {
  display: grid;
  gap: 18px;
  margin-top: 20px;
}

#checklistContainer {
  display: grid;
  gap: 12px;
}

#checklistContainer label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 13px 16px;
  border-radius: 15px;
  background: rgba(255, 255, 255, .8);
  border: 1px solid #eee8ff;
  cursor: pointer;
}

#checklistContainer input {
  accent-color: var(--lavender);
  margin-top: 5px;
}

#progressBar,
#timerProgressBar {
  overflow: hidden;
  border-radius: 99px;
  background: #e9e4f5;
}

#progressBar > *,
#timerProgressBar > * {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #a78bfa, #6ee7b7);
  transition: width .4s ease;
}

/* TAB NAVIGATION */

.tab-pill-active {
  background: linear-gradient(120deg, #8b5cf6, #a78bfa) !important;
  color: white !important;
  box-shadow: 0 6px 16px rgba(139, 92, 246, .2);
}

#subjectApp [id^="tab-btn-"],
.social-tab {
  border-radius: 14px;
  padding: 11px 18px;
  background: rgba(255, 255, 255, .8);
  color: #756b8c;
  font-weight: 700;
}

#subjectApp [id^="tab-btn-"]:hover,
.social-tab:hover {
  background: #ede9fe;
  color: #6d4cc3;
}

/* HISTORY AND GEOGRAPHY */

#socialStudiesApp {
  max-width: 1300px;
  margin: auto;
}

.social-tab {
  border: 1px solid #eee8ff;
}

.social-tab-active {
  background: linear-gradient(120deg, #8b5cf6, #a78bfa) !important;
  color: white !important;
  border-color: transparent;
}

#socialContent {
  margin-top: 25px;
}

.social-card {
  padding: 24px;
  margin-bottom: 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, .88);
  border: 1px solid #eee8ff;
  box-shadow: var(--shadow);
}

.social-card h3 {
  color: #6d4cc3;
  font-weight: 800;
  margin-bottom: 12px;
}

.social-answer {
  display: block;
  width: 100%;
  text-align: left;
  padding: 14px 17px;
  margin-top: 10px;
  border: 1px solid #e9e3f5;
  border-radius: 14px;
  background: #fff;
  color: var(--text);
  transition: .2s ease;
}

.social-answer:hover {
  border-color: #a78bfa;
  background: #f7f4ff;
}

.social-answer.correct {
  border-color: #34d399;
  background: #ecfdf5;
  color: #047857;
}

.social-answer.incorrect {
  border-color: #fb7185;
  background: #fff1f2;
  color: #be123c;
}

.social-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #ede9fe;
  color: #7c3aed;
  font-weight: 800;
  margin-right: 8px;
}

/* VOICE CHECK */

#voiceStartBtn,
#voiceStopBtn {
  border-radius: 15px;
  padding: 12px 20px;
  font-weight: 800;
}

#voiceStartBtn {
  color: white;
  background: linear-gradient(120deg, #10b981, #34d399);
}

#voiceStopBtn {
  color: #be123c;
  background: #ffe4e6;
}

#voiceTranscript,
#voiceResult {
  border-radius: 18px;
  padding: 18px;
  background: rgba(255, 255, 255, .85);
  border: 1px solid #e9e3f5;
  min-height: 55px;
  margin-top: 12px;
}

/* TIMER */

#timerDisplay {
  font-family: 'Quicksand', sans-serif;
  font-size: clamp(2rem, 5vw, 3.5rem);
  font-weight: 800;
  color: #7c3aed;
  font-variant-numeric: tabular-nums;
}

.timer-track {
  height: 10px;
  background: #ede9fe;
  border-radius: 99px;
  overflow: hidden;
}

.timer-fill {
  height: 100%;
  width: 0;
  background: linear-gradient(90deg, #8b5cf6, #10b981);
  border-radius: inherit;
  transition: width .5s linear;
}

/* LAB / SOCIAL CARDS */

.lab-card {
  padding: 20px;
  border-radius: 20px;
  background: linear-gradient(135deg, #f5f3ff, #ecfdf5);
  border: 1px solid #e5defb;
}

.lab-card:hover {
  transform: translateY(-3px);
}

/* TOAST */

#toast {
  position: fixed;
  z-index: 1000;
  bottom: 25px;
  left: 50%;
  transform: translate(-50%, 20px);
  opacity: 0;
  pointer-events: none;
  padding: 13px 22px;
  color: white;
  background: #51456f;
  border-radius: 15px;
  box-shadow: var(--shadow);
  transition: .3s ease;
}

#toast.show {
  opacity: 1;
  transform: translate(-50%, 0);
}

/* RESET MODAL */

#resetModal {
  position: fixed;
  z-index: 999;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(39, 30, 62, .35);
  backdrop-filter: blur(8px);
}

#resetModal > div {
  width: min(100%, 440px);
  padding: 28px;
  border-radius: 25px;
  background: white;
  box-shadow: 0 25px 70px rgba(0, 0, 0, .15);
  animation: fadeIn .25s ease;
}

/* SCROLLBAR */

::-webkit-scrollbar {
  width: 9px;
}

::-webkit-scrollbar-track {
  background: #f4f0fb;
}

::-webkit-scrollbar-thumb {
  background: #c4b5fd;
  border-radius: 99px;
}

::-webkit-scrollbar-thumb:hover {
  background: #a78bfa;
}

/* RESPONSIVE */

@media (max-width: 768px) {
  #studyHome,
  #gradeView,
  #comingSoon,
  #subjectApp,
  #socialStudiesApp {
    padding: 22px 16px;
  }

  .bento-card,
  .social-card {
    padding: 18px;
  }

  #subjectGrid {
    grid-template-columns: 1fr;
  }

  #formulaGrid {
    grid-template-columns: 1fr;
  }

  #subjectApp [id^="tab-btn-"],
  .social-tab {
    padding: 10px 13px;
    font-size: .85rem;
  }

  #socialContent {
    margin-top: 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
}