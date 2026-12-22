
/* =========================================================
   STUDY STUDIO - ESSAY CHECKER
   Kiểm tra từ khóa + từng ý + toàn bài
   Version 1.0
========================================================= */

(function () {
  "use strict";

  /* 1. CHUẨN HÓA VĂN BẢN */
  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[.,;:!?()[\]{}"'“”‘’]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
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

  /* 2. KIỂM TRA CỤM TỪ */
  function containsPhrase(answer, phrase) {
    const normalizedAnswer = normalize(answer);
    const normalizedPhrase = normalize(phrase);

    if (!normalizedAnswer || !normalizedPhrase) return false;

    return (` ${normalizedAnswer} `).includes(
      ` ${normalizedPhrase} `
    );
  }

  function findMatchedPhrase(answer, phrases) {
    for (const phrase of phrases || []) {
      if (containsPhrase(answer, phrase)) return phrase;
    }
    return null;
  }

  /* 3. PHÂN TÍCH TỪNG NHÓM TỪ KHÓA */
  function analyzeKeywordGroups(answer, criterion) {
    let groups = [];

    if (Array.isArray(criterion.keywordGroups)) {
      groups = criterion.keywordGroups;
    } else if (Array.isArray(criterion.keywords)) {
      groups = criterion.keywords.map(keyword => [keyword]);
    }

    const results = groups.map((group, index) => {
      const alternatives = Array.isArray(group) ? group : [group];
      const matched = findMatchedPhrase(answer, alternatives);

      return {
        index,
        phrases: alternatives,
        matched,
        found: Boolean(matched)
      };
    });

    const found = results.filter(item => item.found).length;

    return {
      results,
      found,
      total: results.length,
      ratio: results.length ? found / results.length : 0
    };
  }

  /* 4. KIỂM TRA MỘT LUẬN ĐIỂM */
  function analyzeCriterion(answer, criterion, index) {
    const points = Math.max(0, Number(criterion.points) || 0);

    // Cách diễn đạt thay thế có thể đại diện cho toàn bộ ý.
    const alternative = findMatchedPhrase(
      answer,
      criterion.alternatives || []
    );

    const keywordResult = analyzeKeywordGroups(answer, criterion);

    let ratio = keywordResult.ratio;

    if (alternative) {
      ratio = 1;
    }

    if (keywordResult.total === 0 && !alternative) {
      ratio = 0;
    }

    const earned = points * ratio;
    const threshold = Number(criterion.threshold ?? 0.8);

    let status = "missing";
    if (ratio >= threshold) status = "complete";
    else if (ratio > 0) status = "partial";

    return {
      index,
      title: criterion.title || `Ý ${index + 1}`,
      points,
      earned,
      ratio,
      status,
      alternative,
      keywords: keywordResult.results,
      keywordFound: keywordResult.found,
      keywordTotal: keywordResult.total,
      feedback:
        status === "complete"
          ? "Đã trình bày đủ ý chính."
          : status === "partial"
            ? "Đã có một phần nội dung, cần bổ sung."
            : "Chưa tìm thấy nội dung cần thiết."
    };
  }

  /* 5. KIỂM TRA TOÀN BÀI */
  function check(answer, rubric) {
    const text = String(answer || "").trim();

    if (!text) {
      return {
        success: false,
        message: "Em chưa nhập nội dung bài làm.",
        criteria: [],
        score: 0,
        total: 0,
        percent: 0
      };
    }

    if (!rubric || !Array.isArray(rubric.criteria) ||
        rubric.criteria.length === 0) {
      return {
        success: false,
        code: "RUBRIC_MISSING",
        message: "Câu hỏi này chưa được thiết lập tiêu chí kiểm tra.",
        criteria: [],
        score: 0,
        total: 0,
        percent: 0
      };
    }

    const criteria = rubric.criteria.map((criterion, index) =>
      analyzeCriterion(text, criterion, index)
    );

    const total = criteria.reduce(
      (sum, item) => sum + item.points, 0
    );

    const score = criteria.reduce(
      (sum, item) => sum + item.earned, 0
    );

    const percent = total
      ? Math.round((score / total) * 100)
      : 0;

    const complete = criteria.filter(
      item => item.status === "complete"
    ).length;

    const partial = criteria.filter(
      item => item.status === "partial"
    ).length;

    const missing = criteria.filter(
      item => item.status === "missing"
    ).length;

    const suggestions = criteria
      .filter(item => item.status !== "complete")
      .map(item => item.title);

    return {
      success: true,
      score: Number(score.toFixed(2)),
      total,
      percent,
      complete,
      partial,
      missing,
      criteria,
      suggestions,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      message:
        percent >= 90
          ? "Bài làm đã đáp ứng hầu hết tiêu chí."
          : percent >= 70
            ? "Bài làm khá tốt nhưng vẫn còn ý cần bổ sung."
            : percent >= 40
              ? "Bài làm đã có một số kiến thức quan trọng."
              : "Em cần ôn lại kiến thức và bổ sung các luận điểm."
    };
  }

  /* 6. TẠO GIAO DIỆN KẾT QUẢ */
  function render(result) {
    if (!result.success) {
      return `
        <div class="rounded-xl bg-amber-50 border border-amber-200 p-4">
          <p class="font-bold text-amber-800">
            ${escapeHTML(result.message)}
          </p>
        </div>
      `;
    }

    const statusConfig = {
      complete: {
        label: "Đạt",
        icon: "✓",
        color: "emerald"
      },
      partial: {
        label: "Một phần",
        icon: "◐",
        color: "amber"
      },
      missing: {
        label: "Thiếu",
        icon: "✕",
        color: "rose"
      }
    };

    const criteriaHTML = result.criteria.map(item => {
      const config = statusConfig[item.status];

      const keywordHTML = item.keywords.length
        ? `
          <div class="mt-3 space-y-2">
            ${item.keywords.map(keyword => `
              <div class="flex items-start justify-between gap-3 text-xs">
                <span class="text-slate-600">
                  ${keyword.phrases.map(escapeHTML).join(" / ")}
                </span>
                <span class="font-bold ${
                  keyword.found ? "text-emerald-700" : "text-rose-600"
                }">
                  ${keyword.found
                    ? "✓ " + escapeHTML(keyword.matched)
                    : "Chưa tìm thấy"}
                </span>
              </div>
            `).join("")}
          </div>
        `
        : "";

      return `
        <article class="border rounded-xl p-4 mb-3">
          <div class="flex justify-between items-start gap-3">
            <div>
              <h4 class="font-bold text-slate-800">
                ${escapeHTML(item.title)}
              </h4>
              <p class="text-xs text-slate-500 mt-1">
                ${item.earned.toFixed(1)} / ${item.points} điểm tham khảo
              </p>
            </div>
            <span class="rounded-full px-3 py-1 text-xs font-bold
              bg-${config.color}-100 text-${config.color}-700">
              ${config.icon} ${config.label}
            </span>
          </div>

          <div class="h-2 rounded-full bg-slate-100 mt-3 overflow-hidden">
            <div class="h-full bg-${config.color}-500 rounded-full"
              style="width:${Math.round(item.ratio * 100)}%">
            </div>
          </div>

          <p class="text-xs text-slate-600 mt-2">
            ${escapeHTML(item.feedback)}
          </p>

          ${keywordHTML}
        </article>
      `;
    }).join("");

    const suggestionsHTML = result.suggestions.length
      ? `
        <div class="rounded-xl bg-amber-50 border border-amber-100 p-4 mt-4">
          <h4 class="font-bold text-amber-800 mb-2">
            Nội dung em nên bổ sung
          </h4>
          <ul class="list-disc pl-5 text-sm text-amber-900 space-y-1">
            ${result.suggestions.map(item =>
              `<li>${escapeHTML(item)}</li>`
            ).join("")}
          </ul>
        </div>
      `
      : `
        <div class="rounded-xl bg-emerald-50 p-4 mt-4 text-emerald-800">
          ✓ Em đã đáp ứng tất cả tiêu chí được thiết lập!
        </div>
      `;

    return `
      <section class="space-y-4">

        <div class="rounded-2xl bg-violet-50 border border-violet-100 p-5">
          <div class="text-xs font-bold text-violet-600">
            ESSAY CHECKER
          </div>

          <div class="flex items-center justify-between gap-3 mt-2">
            <div>
              <div class="text-sm text-slate-600">
                Mức độ hoàn thành
              </div>
              <div class="text-3xl font-extrabold text-violet-700">
                ${result.percent}%
              </div>
            </div>

            <div class="text-right text-sm">
              <div class="font-bold text-emerald-700">
                ${result.complete} ý đạt
              </div>
              <div class="font-bold text-amber-700">
                ${result.partial} ý một phần
              </div>
              <div class="font-bold text-rose-700">
                ${result.missing} ý thiếu
              </div>
            </div>
          </div>

          <div class="h-3 rounded-full bg-white mt-4 overflow-hidden">
            <div class="h-full bg-violet-500 rounded-full"
              style="width:${result.percent}%">
            </div>
          </div>

          <p class="text-sm text-slate-600 mt-3">
            ${escapeHTML(result.message)}
          </p>
        </div>

        <div>
          <h3 class="font-extrabold text-slate-800 mb-3">
            Phân tích từng luận điểm
          </h3>
          ${criteriaHTML}
        </div>

        ${suggestionsHTML}

        <p class="text-xs text-slate-500 leading-5">
          Điểm và tỷ lệ trên là kết quả đối chiếu theo tiêu chí đã khai báo,
          không phải điểm chấm chính thức. Hệ thống có thể bỏ sót cách diễn
          đạt mới hoặc từ khóa xuất hiện sai ngữ cảnh.
        </p>

      </section>
    `;
  }

  /* 7. CÔNG KHAI API */
  window.EssayChecker = {
    check,
    render,
    normalize
  };

  console.log("Essay Checker đã sẵn sàng.");
})();
