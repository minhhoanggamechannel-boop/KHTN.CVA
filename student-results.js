
/* =========================================================
   STUDY STUDIO — STUDENT RESULTS
   Version 1.0

   - Show own attempt history
   - Show only published results
   - Filter by current grade and subject
   - Never read teacherReviews
========================================================= */

"use strict";

(() => {
  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) return;

  const SUBJECTS = {
    math4: "Toán 4",
    vietnamese4: "Tiếng Việt 4",
    english4: "Tiếng Anh 4",
    science4: "Khoa học 4",
    historyGeography4: "Lịch sử và Địa lí 4",
    khtn9: "Khoa học tự nhiên 9",
    history9: "Lịch sử 9",
    geography9: "Địa lí 9"
  };

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "Chưa rõ";

    const date = value.toDate
      ? value.toDate()
      : new Date(value);

    if (Number.isNaN(date.getTime())) return "Chưa rõ";

    return date.toLocaleString("vi-VN");
  }

  function addStyles() {
    if (document.getElementById("ssStudentResultsStyles")) return;

    const style = document.createElement("style");
    style.id = "ssStudentResultsStyles";

    style.textContent = `
      .ss-student-results {
        margin:20px 0;
        padding:17px;
        border:1px solid #d8d2fa;
        border-radius:19px;
        background:linear-gradient(135deg,#faf8ff,#effcf8);
      }

      .ss-student-result-card {
        margin-top:11px;
        padding:14px;
        border:1px solid #e8e5f2;
        border-radius:14px;
        background:white;
      }

      .ss-student-result-score {
        color:#6d28d9;
        font-size:20px;
        font-weight:900;
      }
    `;

    document.head.appendChild(style);
  }

  async function renderResults(subject) {
    const user = auth.currentUser;
    const container = document.getElementById("bankContent");

    if (!user || !container || !SUBJECTS[subject]) return;

    const grade = subject.endsWith("4") ||
      subject === "historyGeography4"
      ? "4"
      : "9";

    let section = document.getElementById("ssStudentResults");

    if (!section) {
      section = document.createElement("section");
      section.id = "ssStudentResults";
      section.className = "ss-student-results";
      container.appendChild(section);
    }

    section.innerHTML = `
      <h3 style="font-size:18px;font-weight:900">
        📊 Lịch sử bài kiểm tra và kết quả
      </h3>
      <p style="color:#64748b;font-size:12px;margin-top:5px">
        ${escapeHTML(SUBJECTS[subject])}
      </p>
      <p style="color:#64748b;font-size:13px;margin-top:12px">
        Đang tải lịch sử...
      </p>
    `;

    try {
      const [attemptSnapshot, resultSnapshot] = await Promise.all([
        db.collection("attempts")
          .where("studentId", "==", user.uid)
          .get(),

        db.collection("returnedResults")
          .where("studentId", "==", user.uid)
          .where("published", "==", true)
          .get()
      ]);

      const attempts = attemptSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(item =>
          String(item.grade) === grade &&
          item.subject === subject
        );

      const results = new Map(
        resultSnapshot.docs.map(doc => [
          doc.id,
          doc.data()
        ])
      );

      attempts.sort((a, b) => {
        const getTime = value => {
          if (value?.toMillis) return value.toMillis();
          if (value?.seconds) return value.seconds * 1000;
          return 0;
        };

        return getTime(b.submittedAt) - getTime(a.submittedAt);
      });

      if (!attempts.length) {
        section.innerHTML = `
          <h3 style="font-size:18px;font-weight:900">
            📊 Lịch sử bài kiểm tra và kết quả
          </h3>
          <p style="color:#64748b;font-size:13px;margin-top:10px">
            Em chưa có lượt nộp bài nào ở môn ${escapeHTML(SUBJECTS[subject])}.
          </p>
        `;
        return;
      }

      section.innerHTML = `
        <div style="
          display:flex;
          justify-content:space-between;
          gap:10px;
          align-items:center;
          flex-wrap:wrap;
        ">
          <h3 style="font-size:18px;font-weight:900">
            📊 Lịch sử bài kiểm tra và kết quả
          </h3>
          <span style="
            padding:5px 9px;
            border-radius:20px;
            background:#ede9fe;
            color:#6d28d9;
            font-size:11px;
            font-weight:900;
          ">${attempts.length} lượt nộp</span>
        </div>

        ${attempts.map((attempt, index) => {
          const result = results.get(attempt.id);

          return `
            <article class="ss-student-result-card">
              <div style="
                display:flex;
                justify-content:space-between;
                gap:10px;
                flex-wrap:wrap;
              ">
                <div style="flex:1;min-width:170px">
                  <h4 style="font-weight:900">
                    ${index + 1}. ${escapeHTML(attempt.examTitle || "Bài kiểm tra")}
                  </h4>

                  <p style="color:#64748b;font-size:12px;margin-top:5px">
                    Nộp lúc: ${escapeHTML(formatDate(attempt.submittedAt))}
                  </p>
                </div>

                ${
                  result
                    ? `<span style="
                        align-self:flex-start;
                        padding:5px 9px;
                        border-radius:20px;
                        background:#dcfce7;
                        color:#166534;
                        font-size:11px;
                        font-weight:900;
                      ">ĐÃ TRẢ KẾT QUẢ</span>`
                    : `<span style="
                        align-self:flex-start;
                        padding:5px 9px;
                        border-radius:20px;
                        background:#fef3c7;
                        color:#92400e;
                        font-size:11px;
                        font-weight:900;
                      ">ĐANG CHỜ CHẤM</span>`
                }
              </div>

              ${
                result
                  ? `
                    <div class="ss-student-result-score" style="margin-top:12px">
                      ${Number(result.score).toFixed(2)}
                      / ${Number(result.maxScore).toFixed(2)} điểm
                    </div>

                    ${
                      result.matchPercentage !== undefined
                        ? `<p style="font-size:13px;color:#64748b;margin-top:5px">
                            Tỷ lệ so khớp từ ngữ: <b>${Number(result.matchPercentage).toFixed(1)}%</b>
                          </p>`
                        : ""
                    }

                    ${
                      result.feedback
                        ? `<div style="
                            padding:11px;
                            margin-top:10px;
                            border-radius:11px;
                            background:#f8fafc;
                            font-size:13px;
                            line-height:1.6;
                          ">
                            <b>Nhận xét giáo viên</b>
                            <p style="white-space:pre-wrap;margin-top:5px">${escapeHTML(result.feedback)}</p>
                          </div>`
                        : ""
                    }
                  `
                  : `<p style="color:#64748b;font-size:13px;margin-top:12px">
                      Bài làm đã được lưu. Kết quả sẽ hiển thị tại đây sau khi giáo viên chấm và trả bài.
                    </p>`
              }
            </article>
          `;
        }).join("")}
      `;

    } catch (error) {
      console.error("Student results:", error);

      section.innerHTML = `
        <h3 style="font-weight:900">📊 Lịch sử bài kiểm tra</h3>
        <p style="color:#be123c;font-size:13px;margin-top:8px">
          Không tải được lịch sử: ${escapeHTML(error.message)}
        </p>
      `;
    }
  }

  function connect() {
    addStyles();

    if (!window.StudentExams?.loadIntoBank) {
      console.warn(
        "Student Results: Chưa tìm thấy StudentExams.loadIntoBank."
      );
      return;
    }

    if (window.StudentExams.loadIntoBank.__resultsConnected) return;

    const originalLoad = window.StudentExams.loadIntoBank;

    const wrappedLoad = async function(subject) {
      await originalLoad.call(this, subject);
      await renderResults(subject);
    };

    wrappedLoad.__resultsConnected = true;

    window.StudentExams.loadIntoBank = wrappedLoad;

    console.log("Study Studio Student Results ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", connect, {
      once: true
    });
  } else {
    connect();
  }

  // Kết nối lại nếu StudentExams được tải muộn hơn.
  window.addEventListener("load", connect);
})();
