
/* =========================================================
   STUDY STUDIO — ESSAY CHECKER
   Version 2.0
   Rubric Analysis • Keyword Matching • Score Calculation
========================================================= */

(function () {
  "use strict";

  /* =======================================================
     1. NORMALIZE TEXT
  ======================================================= */

  function normalize(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9\s.,%+\-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* =======================================================
     2. ESCAPE HTML
  ======================================================= */

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  /* =======================================================
     3. KEYWORD MATCHING
  ======================================================= */

  function containsPhrase(text, phrase) {
    const normalizedText = normalize(text);
    const normalizedPhrase = normalize(phrase);

    if (!normalizedPhrase) return false;

    /*
      Từ khóa một ký tự dễ gây nhận diện nhầm.
      Không dùng chúng làm tiêu chí độc lập.
    */
    if (
      normalizedPhrase.length === 1 &&
      !/^\d$/.test(normalizedPhrase)
    ) {
      return false;
    }

    const escaped = normalizedPhrase.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const pattern = new RegExp(
      `(^|\\s)${escaped}(?=\\s|$|[.,;:!?])`,
      "i"
    );

    return pattern.test(normalizedText);
  }

  /* =======================================================
     4. ANALYZE KEYWORD GROUPS
  ======================================================= */

  function analyzeKeywordGroups(answer, groups) {
    const safeGroups = Array.isArray(groups)
      ? groups
      : [];

    if (!safeGroups.length) {
      return {
        total: 0,
        matched: 0,
        ratio: 1,
        missing: [],
        matchedGroups: []
      };
    }

    let matched = 0;

    const missing = [];
    const matchedGroups = [];

    safeGroups.forEach((group, index) => {
      let alternatives = [];

      if (Array.isArray(group)) {
        alternatives = group;
      } else if (typeof group === "string") {
        alternatives = [group];
      } else if (group && Array.isArray(group.alternatives)) {
        alternatives = group.alternatives;
      }

      alternatives = alternatives
        .filter(item => typeof item === "string")
        .map(item => item.trim())
        .filter(Boolean);

      const found = alternatives.some(keyword =>
        containsPhrase(answer, keyword)
      );

      if (found) {
        matched++;

        matchedGroups.push({
          index,
          alternatives
        });
      } else {
        missing.push({
          index,
          alternatives
        });
      }
    });

    return {
      total: safeGroups.length,
      matched,
      ratio: matched / safeGroups.length,
      missing,
      matchedGroups
    };
  }

  /* =======================================================
     5. ANALYZE ONE CRITERION
  ======================================================= */

  function analyzeCriterion(answer, criterion, rubricThreshold) {
    const points = Math.max(
      0,
      Number(criterion.points) || 0
    );

    const groups =
      criterion.keywords ||
      criterion.groups ||
      criterion.alternatives ||
      [];

    const result = analyzeKeywordGroups(answer, groups);

    const threshold = Number.isFinite(
      Number(criterion.threshold)
    )
      ? Number(criterion.threshold)
      : rubricThreshold;

    const earnedPoints = points * result.ratio;

    let status = "missing";

    if (result.ratio >= threshold) {
      status = "complete";
    } else if (result.ratio > 0) {
      status = "partial";
    }

    const missingText = result.missing
      .map(item => item.alternatives.join(" / "))
      .filter(Boolean);

    return {
      name: criterion.name || criterion.title || "Tiêu chí",
      description: criterion.description || "",
      points,
      earnedPoints,
      ratio: result.ratio,
      threshold,
      status,
      totalGroups: result.total,
      matchedGroups: result.matched,
      missing: missingText,
      matched: result.matchedGroups
    };
  }

  /* =======================================================
     6. CHECK ESSAY
  ======================================================= */

  function check(answer, rubric) {
    const text = String(answer || "").trim();

    if (!rubric || typeof rubric !== "object") {
      return {
        valid: false,
        message: "Chưa có rubric chấm điểm.",
        score: 0,
        maxScore: 0,
        percent: 0,
        criteria: [],
        suggestions: []
      };
    }

    const criteria = Array.isArray(rubric.criteria)
      ? rubric.criteria
      : [];

    if (!criteria.length) {
      return {
        valid: false,
        message: "Rubric chưa có tiêu chí chấm điểm.",
        score: 0,
        maxScore: 0,
        percent: 0,
        criteria: [],
        suggestions: []
      };
    }

    const rubricThreshold = Number.isFinite(
      Number(rubric.threshold)
    )
      ? Number(rubric.threshold)
      : 0.8;

    const safeThreshold = Math.min(
      1,
      Math.max(0, rubricThreshold)
    );

    const results = criteria.map(criterion =>
      analyzeCriterion(text, criterion, safeThreshold)
    );

    const maxScore = results.reduce(
      (sum, item) => sum + item.points,
      0
    );

    const rawScore = results.reduce(
      (sum, item) => sum + item.earnedPoints,
      0
    );

    const score = Math.round(rawScore * 100) / 100;

    const percent = maxScore > 0
      ? Math.round((score / maxScore) * 100)
      : 0;

    const complete = results.filter(
      item => item.status === "complete"
    ).length;

    const partial = results.filter(
      item => item.status === "partial"
    ).length;

    const missing = results.filter(
      item => item.status === "missing"
    ).length;

    const suggestions = [];

    results.forEach(item => {
      if (item.missing.length) {
        suggestions.push({
          criterion: item.name,
          missing: item.missing
        });
      }
    });

    let message = "Em cần bổ sung thêm các ý quan trọng.";

    if (percent >= 90) {
      message = "Bài làm đã đáp ứng phần lớn các tiêu chí.";
    } else if (percent >= 70) {
      message = "Bài làm khá tốt, nhưng vẫn còn một số ý cần bổ sung.";
    } else if (percent >= 40) {
      message = "Bài làm đã có một số ý đúng, cần phát triển thêm.";
    }

    if (!text) {
      message = "Em chưa nhập nội dung bài làm.";
    }

    return {
      valid: true,
      message,
      score,
      maxScore,
      percent,
      complete,
      partial,
      missing,
      criteria: results,
      suggestions,
      threshold: safeThreshold
    };
  }

  /* =======================================================
     7. STATUS CONFIG
  ======================================================= */

  function getStatusConfig(status) {
    const configs = {
      complete: {
        label: "Đạt",
        icon: "✓",
        color: "emerald"
      },

      partial: {
        label: "Chưa đủ ý",
        icon: "◐",
        color: "amber"
      },

      missing: {
        label: "Chưa đạt",
        icon: "○",
        color: "rose"
      }
    };

    return configs[status] || configs.missing;
  }

  /* =======================================================
     8. RENDER RESULT
  ======================================================= */

  function render(result) {
    if (!result || !result.valid) {
      return `
        <div class="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p class="font-bold text-rose-700">
            ${escapeHTML(result?.message || "Không thể chấm bài.")}
          </p>
        </div>
      `;
    }

    const criteriaHTML = result.criteria.map(item => {
      const config = getStatusConfig(item.status);

      const percent = Math.round(item.ratio * 100);

      const colorClasses = {
        emerald: {
          bg: "bg-emerald-50",
          text: "text-emerald-700",
          border: "border-emerald-200",
          bar: "bg-emerald-500"
        },

        amber: {
          bg: "bg-amber-50",
          text: "text-amber-700",
          border: "border-amber-200",
          bar: "bg-amber-500"
        },

        rose: {
          bg: "bg-rose-50",
          text: "text-rose-700",
          border: "border-rose-200",
          bar: "bg-rose-500"
        }
      };

      const colors = colorClasses[config.color];

      return `
        <article class="rounded-2xl border ${colors.border} ${colors.bg} p-4 mb-3">

          <div class="flex justify-between items-start gap-3">

            <div>
              <h4 class="font-bold text-slate-800">
                ${escapeHTML(item.name)}
              </h4>

              ${
                item.description
                  ? `<p class="text-xs text-slate-500 mt-1">${escapeHTML(item.description)}</p>`
                  : ""
              }
            </div>

            <span class="text-xs font-bold ${colors.text} whitespace-nowrap">
              ${config.icon} ${config.label}
            </span>

          </div>

          <div class="flex justify-between text-xs text-slate-500 mt-3">
            <span>
              ${item.matchedGroups}/${item.totalGroups} nhóm từ khóa
            </span>

            <strong>
              ${item.earnedPoints.toFixed(2)}/${item.points} điểm
            </strong>
          </div>

          <div class="h-2 rounded-full bg-white overflow-hidden mt-2">
            <div
              class="h-full ${colors.bar} rounded-full"
              style="width:${percent}%"
            ></div>
          </div>

          ${
            item.missing.length
              ? `
                <div class="mt-3 text-xs text-slate-600">
                  <strong>Ý cần bổ sung:</strong>
                  <ul class="list-disc pl-5 mt-1 space-y-1">
                    ${item.missing.map(keyword => `
                      <li>${escapeHTML(keyword)}</li>
                    `).join("")}
                  </ul>
                </div>
              `
              : ""
          }

        </article>
      `;
    }).join("");

    const suggestionsHTML = result.suggestions.length
      ? `
        <div class="rounded-2xl bg-amber-50 border border-amber-200 p-4 mt-4">
          <h4 class="font-bold text-amber-800 mb-2">
            💡 Gợi ý cải thiện
          </h4>

          ${result.suggestions.map(item => `
            <div class="text-sm text-amber-900 mb-2">
              <strong>${escapeHTML(item.criterion)}:</strong>
              ${item.missing.map(escapeHTML).join(", ")}
            </div>
          `).join("")}
        </div>
      `
      : `
        <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 mt-4">
          <p class="text-sm font-bold text-emerald-700">
            🎉 Em đã đáp ứng đầy đủ các nhóm từ khóa trong rubric.
          </p>
        </div>
      `;

    return `
      <div class="essay-checker-result space-y-4">

        <div class="rounded-2xl bg-violet-50 border border-violet-200 p-5">

          <div class="flex flex-wrap items-center justify-between gap-4">

            <div>
              <p class="text-sm font-bold text-violet-700">
                KẾT QUẢ PHÂN TÍCH
              </p>

              <p class="text-sm text-slate-600 mt-2">
                ${escapeHTML(result.message)}
              </p>
            </div>

            <div class="text-right">
              <div class="text-3xl font-extrabold text-violet-700">
                ${result.score}/${result.maxScore}
              </div>

              <div class="text-xs text-slate-500">
                ${result.percent}% tiêu chí từ khóa
              </div>
            </div>

          </div>

          <div class="grid grid-cols-3 gap-2 mt-5 text-center">

            <div class="rounded-xl bg-white p-3">
              <div class="font-extrabold text-emerald-600">
                ${result.complete}
              </div>
              <div class="text-xs text-slate-500">Đạt</div>
            </div>

            <div class="rounded-xl bg-white p-3">
              <div class="font-extrabold text-amber-600">
                ${result.partial}
              </div>
              <div class="text-xs text-slate-500">Chưa đủ</div>
            </div>

            <div class="rounded-xl bg-white p-3">
              <div class="font-extrabold text-rose-600">
                ${result.missing}
              </div>
              <div class="text-xs text-slate-500">Chưa đạt</div>
            </div>

          </div>
        </div>

        <div>
          <h3 class="font-extrabold text-slate-800 mb-3">
            Phân tích từng tiêu chí
          </h3>

          ${criteriaHTML}
        </div>

        ${suggestionsHTML}

        <p class="text-xs text-slate-400 leading-5">
          Lưu ý: Đây là kết quả phân tích tự động dựa trên từ khóa trong rubric.
          Hệ thống có thể chưa nhận diện được cách diễn đạt tương đương hoặc
          những ý đúng nhưng không trùng từ khóa. Kết quả không thay thế việc
          giáo viên chấm và đánh giá toàn bộ bài viết.
        </p>

      </div>
    `;
  }

  /* =======================================================
     9. PUBLIC API
  ======================================================= */

  window.EssayChecker = {
    normalize,
    containsPhrase,
    analyzeKeywordGroups,
    analyzeCriterion,
    check,
    render
  };

  console.log("Study Studio: Essay Checker v2.0 đã sẵn sàng.");

})();
