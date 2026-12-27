```javascript
      exams = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      exams.sort((a, b) => {
        return (
          getTimestampValue(b.updatedAt) -
          getTimestampValue(a.updatedAt)
        );
      });

      renderExamList();

    } catch (error) {
      console.error("Load exams error:", error);

      if (list) {
        list.innerHTML = `
          <div style="
            padding:15px;
            border-radius:12px;
            background:#fee2e2;
            color:#991b1b;
          ">
            <strong>Không thể tải danh sách đề thi.</strong>
            <p style="margin:7px 0 0">
              ${escapeHTML(formatError(error))}
            </p>
          </div>
        `;
      }
    }
  }

  /* =======================================================
     10. RENDER EXAM LIST
  ======================================================= */

  function renderExamList() {
    const list = $("ssExamList");
    if (!list) return;

    if (!exams.length) {
      list.innerHTML = `
        <div style="
          padding:25px;
          text-align:center;
          background:#f8fafc;
          border-radius:15px;
          color:#64748b;
        ">
          Chưa có đề thi nào. Hãy tạo đề thi đầu tiên!
        </div>
      `;
      return;
    }

    list.innerHTML = exams.map(exam => {
      const published = exam.status === "published";

      return `
        <div style="
          border:1px solid #e2e8f0;
          border-radius:16px;
          padding:16px;
          margin-bottom:12px;
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            flex-wrap:wrap;
            gap:12px;
          ">

            <div style="flex:1;min-width:190px">

              <h4 style="
                font-weight:800;
                font-size:17px;
                margin:0 0 7px;
              ">
                ${escapeHTML(exam.title || "Đề chưa có tên")}
              </h4>

              <p style="
                margin:0;
                color:#64748b;
                font-size:13px;
              ">
                Lớp ${escapeHTML(exam.grade || "")}
                · ${escapeHTML(getSubjectName(exam.grade, exam.subject))}
                · ${(exam.questions || []).length} câu
              </p>

              <p style="margin:8px 0 0">
                <span style="
                  background:${published ? "#dcfce7" : "#fef3c7"};
                  color:${published ? "#166534" : "#92400e"};
                  padding:5px 10px;
                  border-radius:20px;
                  font-size:12px;
                  font-weight:700;
                ">
                  ${published ? "Đã xuất bản" : "Bản nháp"}
                </span>
              </p>

            </div>

            <div style="
              display:flex;
              flex-wrap:wrap;
              gap:7px;
              align-items:center;
            ">

              <button data-action="edit"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#2563eb")}">
                Sửa
              </button>

              <button data-action="duplicate"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#0f766e")}">
                Nhân bản
              </button>

              <button data-action="print"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#64748b")}">
                In đề
              </button>

              <button data-action="print-key"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#7c3aed")}">
                In đáp án
              </button>

              <button data-action="delete"
                data-id="${escapeHTML(exam.id)}"
                style="${smallButton("#dc2626")}">
                Xóa
              </button>

            </div>
          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-action]").forEach(button => {
      button.addEventListener("click", () => {
        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit") editExam(id);
        if (action === "duplicate") duplicateExam(id);
        if (action === "print") printExam(id, false);
        if (action === "print-key") printExam(id, true);
        if (action === "delete") deleteExam(id);
      });
    });
  }

  /* =======================================================
     11. CREATE EXAM
  ======================================================= */

  function createNewExam() {
    if (!isAdmin) return;

    editingExamId = null;
    editingCreatedAt = null;
    editingCreatedBy = null;

    questions = [];
    answerKeys = {};
    rubrics = {};
    editingQuestionId = null;

    renderEditor({
      title: "",
      grade: "9",
      subject: "khtn9",
      description: "",
      duration: 45,
      status: "draft"
    });

    $("ssExamEditor")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  /* =======================================================
     12. EXAM EDITOR
  ======================================================= */

  function renderEditor(exam) {
    const root = $("ssExamEditor");
    if (!root) return;

    const grade = String(exam.grade || "9");

    root.innerHTML = `
      <div style="
        border:2px solid #ddd6fe;
        background:#fafaff;
        padding:20px;
        border-radius:20px;
        margin-bottom:25px;
      ">

        <h3 style="
          font-size:21px;
          font-weight:800;
          margin:0 0 18px;
        ">
          ${editingExamId ? "✏️ Chỉnh sửa đề thi" : "＋ Tạo đề thi mới"}
        </h3>

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
          gap:13px;
        ">

          <label>
            Tên đề thi
            <input id="ssExamTitle"
              value="${escapeHTML(exam.title || "")}"
              placeholder="Ví dụ: Đề ôn tập học kì I"
              style="${inputStyle()}">
          </label>

          <label>
            Khối lớp
            <select id="ssExamGrade" style="${inputStyle()}">
              <option value="4" ${grade === "4" ? "selected" : ""}>Lớp 4</option>
              <option value="9" ${grade === "9" ? "selected" : ""}>Lớp 9</option>
            </select>
          </label>

          <label>
            Môn học
            <select id="ssExamSubject" style="${inputStyle()}"></select>
          </label>

          <label>
            Thời gian (phút)
            <input id="ssExamDuration"
              type="number"
              min="1"
              max="300"
              value="${Number(exam.duration) || 45}"
              style="${inputStyle()}">
          </label>

          <label>
            Trạng thái
            <select id="ssExamStatus" style="${inputStyle()}">
              <option value="draft"
                ${exam.status !== "published" ? "selected" : ""}>
                Bản nháp
              </option>
              <option value="published"
                ${exam.status === "published" ? "selected" : ""}>
                Xuất bản
              </option>
            </select>
          </label>

        </div>

        <label style="display:block;margin-top:13px">
          Mô tả đề thi
          <textarea id="ssExamDescription"
            rows="2"
            style="${inputStyle()}">${escapeHTML(exam.description || "")}</textarea>
        </label>

        <hr style="margin:22px 0;border-color:#e2e8f0">

        <h4 style="
          font-weight:800;
          font-size:18px;
          margin-bottom:13px;
        ">
          📝 Ngân hàng câu hỏi
        </h4>

        <div id="ssQuestionEditor"></div>
        <div id="ssQuestionList" style="margin-top:20px"></div>

        <div style="
          display:flex;
          flex-wrap:wrap;
          gap:10px;
          margin-top:22px;
        ">

          <button id="ssSaveDraft"
            style="${buttonStyle("#64748b")}">
            Lưu bản nháp
          </button>

          <button id="ssPublishExam"
            style="${buttonStyle("#059669")}">
            Lưu và xuất bản
          </button>

          <button id="ssCancelEditor"
            style="${buttonStyle("#dc2626")}">
            Hủy
          </button>

        </div>
      </div>
    `;

    updateSubjectOptions(grade, exam.subject);

    $("ssExamGrade").addEventListener("change", () => {
      const newGrade = $("ssExamGrade").value;
      const firstSubject = SUBJECTS[newGrade]?.[0]?.id || "";

      updateSubjectOptions(newGrade, firstSubject);
    });

    $("ssSaveDraft").addEventListener("click", () => {
      saveExam("draft");
    });

    $("ssPublishExam").addEventListener("click", () => {
      saveExam("published");
    });

    $("ssCancelEditor").addEventListener("click", () => {
      if (!confirm("Đóng trình chỉnh sửa đề thi?")) return;

      root.innerHTML = "";
      resetQuestionEditor();
    });

    renderQuestionForm();
    renderQuestionList();
  }

  function updateSubjectOptions(grade, selected) {
    const select = $("ssExamSubject");
    if (!select) return;

    const subjects = SUBJECTS[String(grade)] || [];

    select.innerHTML = subjects.map(subject => `
      <option value="${escapeHTML(subject.id)}"
        ${subject.id === selected ? "selected" : ""}>
        ${escapeHTML(subject.name)}
      </option>
    `).join("");
  }

  /* =======================================================
     13. QUESTION FORM
  ======================================================= */

  function resetQuestionEditor() {
    editingQuestionId = null;
  }

  function renderQuestionForm(existing = null) {
    const root = $("ssQuestionEditor");
    if (!root) return;

    root.innerHTML = `
      <div style="
        background:white;
        border:1px solid #e2e8f0;
        border-radius:15px;
        padding:15px;
      ">

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
          gap:10px;
        ">

          <label>
            Loại câu hỏi
            <select id="ssQuestionType" style="${inputStyle()}">
              ${Object.entries(QUESTION_TYPES).map(([id, name]) => `
                <option value="${id}"
                  ${existing?.type === id ? "selected" : ""}>
                  ${escapeHTML(name)}
                </option>
              `).join("")}
            </select>
          </label>

          <label>
            Điểm
            <input id="ssQuestionPoints"
              type="number"
              min="0.1"
              max="100"
              step="0.1"
              value="${Number(existing?.points) || 1}"
              style="${inputStyle()}">
          </label>

        </div>

        <label style="display:block;margin-top:12px">
          Nội dung câu hỏi
          <textarea id="ssQuestionPrompt"
            rows="3"
            placeholder="Nhập nội dung câu hỏi..."
            style="${inputStyle()}">${escapeHTML(existing?.prompt || "")}</textarea>
        </label>

        <div id="ssQuestionExtra" style="margin-top:13px"></div>

        <button id="ssAddQuestion"
          style="${buttonStyle("#7c3aed")};margin-top:15px;width:100%">
          ${existing ? "Lưu chỉnh sửa câu hỏi" : "＋ Thêm câu hỏi"}
        </button>

        <button id="ssCancelQuestionEdit"
          style="
            ${buttonStyle("#64748b")};
            margin-top:8px;
            width:100%;
            display:${existing ? "block" : "none"};
          ">
          Hủy chỉnh sửa câu hỏi
        </button>

      </div>
    `;

    $("ssQuestionType").addEventListener("change", () => {
      renderQuestionExtra(null);
    });

    $("ssAddQuestion").addEventListener("click", addQuestion);

    $("ssCancelQuestionEdit").addEventListener("click", () => {
      resetQuestionEditor();
      renderQuestionForm();
    });

    renderQuestionExtra(existing);
  }

  /* =======================================================
     14. QUESTION TYPE FIELDS
  ======================================================= */
    function renderQuestionExtra(existing = null) {
    const root = $("ssQuestionExtra");
    if (!root) return;

    const type = $("ssQuestionType")?.value || "mcq";

    if (type === "mcq") {
      const options = existing?.options || ["", "", "", ""];

      root.innerHTML = `
        <p style="font-weight:700;margin-bottom:8px">
          Các phương án
        </p>

        <div style="
          display:grid;
          grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
          gap:9px;
        ">
          ${["A", "B", "C", "D"].map((letter, index) => `
            <label>
              Phương án ${letter}
              <input id="ssOption${letter}"
                value="${escapeHTML(options[index] || "")}"
                style="${inputStyle()}">
            </label>
          `).join("")}
        </div>

        <label style="display:block;margin-top:12px">
          Đáp án đúng
          <select id="ssCorrectAnswer" style="${inputStyle()}">
            ${["A", "B", "C", "D"].map(letter => `
              <option value="${letter}"
                ${existing?.answerData === letter ? "selected" : ""}>
                ${letter}
              </option>
            `).join("")}
          </select>
        </label>
      `;
      return;
    }

    if (type === "tf") {
      const statements = existing?.statements || [
        { id: createId(), text: "" },
        { id: createId(), text: "" }
      ];

      const answers = existing?.answerData || {};

      const rows = statements.map(statement => ({
        id: statement.id || createId(),
        text: statement.text || "",
        answer: answers[statement.id] === false ? false : true
      }));

      root.innerHTML = `
        <p style="font-weight:700;margin-bottom:8px">
          Các nhận định
        </p>

        <div id="ssTFStatements"></div>

        <button id="ssAddTFStatement"
          type="button"
          style="${smallButton("#2563eb")}">
          ＋ Thêm nhận định
        </button>
      `;

      renderTFStatements(rows);

      $("ssAddTFStatement").addEventListener("click", () => {
        const current = readTFForm();

        if (current.length >= 20) {
          notify("Tối đa 20 nhận định.", "warning");
          return;
        }

        current.push({
          id: createId(),
          text: "",
          answer: true
        });

        renderTFStatements(current);
      });

      return;
    }

    if (type === "short") {
      root.innerHTML = `
        <label>
          Đáp án mẫu
          <input id="ssShortAnswer"
            value="${escapeHTML(existing?.answerData?.answer || "")}"
            placeholder="Nhập đáp án..."
            style="${inputStyle()}">
        </label>

        <label style="display:block;margin-top:10px">
          Đáp án được chấp nhận (cách nhau bằng dấu |)
          <textarea id="ssShortAccepted"
            rows="2"
            placeholder="Đáp án 1 | đáp án 2"
            style="${inputStyle()}">${escapeHTML(
              (existing?.answerData?.accepted || []).join(" | ")
            )}</textarea>
        </label>
      `;
      return;
    }

    if (type === "essay") {
      const savedRubric = existing?.rubricData;

      const rubric = savedRubric && typeof savedRubric === "object"
        ? savedRubric
        : {
            instructions: typeof savedRubric === "string"
              ? savedRubric
              : "",
            criteria: []
          };

      root.innerHTML = `
        <div style="
          padding:15px;
          border:1px solid #ddd6fe;
          border-radius:13px;
          background:#fafaff;
        ">

          <h4 style="font-weight:800;margin-bottom:10px">
            📋 Hướng dẫn chấm bài
          </h4>

          <label>
            Hướng dẫn chung (không tính điểm riêng)
            <textarea id="ssEssayRubric"
              rows="3"
              placeholder="Ghi chú chung cho hệ thống chấm bài..."
              style="${inputStyle()}">${escapeHTML(
                rubric.instructions || ""
              )}</textarea>
          </label>

          <div style="
            margin-top:18px;
            display:flex;
            justify-content:space-between;
            align-items:center;
            flex-wrap:wrap;
            gap:10px;
          ">
            <strong>🎯 Các ý được chấm điểm</strong>

            <span id="ssEssayCriteriaTotal"
              style="
                font-weight:800;
                color:#7c3aed;
                background:#ede9fe;
                padding:7px 11px;
                border-radius:9px;
              ">
              0 / ${Number($("ssQuestionPoints")?.value) || 0} điểm
            </span>
          </div>

          <p style="
            color:#64748b;
            font-size:12px;
            margin:7px 0 12px;
          ">
            Mỗi ý cần có nội dung đáp án và số điểm tương ứng.
            Có thể thêm nhiều ý.
          </p>

          <div id="ssEssayCriteriaList"></div>

          <button id="ssAddEssayCriterion"
            type="button"
            style="
              ${smallButton("#7c3aed")};
              width:100%;
              margin-top:10px;
              padding:12px;
            ">
            ＋ Thêm ý chấm điểm
          </button>

          <div style="
            margin-top:12px;
            padding:11px;
            border-radius:10px;
            background:#fff7ed;
            color:#9a3412;
            font-size:12px;
          ">
            Lưu ý: Tổng điểm các ý phải bằng điểm của câu hỏi.
          </div>

        </div>

        <label style="display:block;margin-top:12px">
          Đáp án tham khảo (không bắt buộc)
          <textarea id="ssEssayAnswer"
            rows="3"
            placeholder="Nhập bài làm tham khảo..."
            style="${inputStyle()}">${escapeHTML(
              typeof existing?.answerData === "string"
                ? existing.answerData
                : ""
            )}</textarea>
        </label>
      `;

      renderEssayCriteria(rubric.criteria || []);

      $("ssAddEssayCriterion").addEventListener("click", () => {
        const criteria = readEssayCriteria();

        if (criteria.length >= 30) {
          notify("Tối đa 30 ý chấm điểm cho một câu.", "warning");
          return;
        }

        criteria.push({
          id: createId(),
          content: "",
          points: 0
        });

        renderEssayCriteria(criteria);
      });

      $("ssEssayCriteriaList").addEventListener("input", updateEssayCriteriaTotal);
      $("ssQuestionPoints").addEventListener("input", updateEssayCriteriaTotal);
    }
  }

  function readEssayCriteria() {
    const root = $("ssEssayCriteriaList");
    if (!root) return [];

    return [...root.querySelectorAll("[data-essay-criterion]")].map(row => ({
      id: row.dataset.criterionId || createId(),

      content: clean(
        row.querySelector("[data-essay-content]")?.value
      ),

      points: Number(
        row.querySelector("[data-essay-points]")?.value
      ) || 0
    }));
  }

  function renderEssayCriteria(criteria = []) {
    const root = $("ssEssayCriteriaList");
    if (!root) return;

    root.innerHTML = criteria.map((item, index) => `
      <div data-essay-criterion
        data-criterion-id="${escapeHTML(item.id || createId())}"
        style="
          padding:13px;
          border:1px solid #e2e8f0;
          border-radius:12px;
          background:white;
          margin-bottom:10px;
        ">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:8px;
          margin-bottom:8px;
        ">
          <strong>Ý chấm điểm ${index + 1}</strong>

          <button type="button"
            data-remove-essay-criterion
            style="${smallButton("#dc2626")}">
            Xóa ý
          </button>
        </div>

        <label>
          Nội dung cần đạt
          <textarea data-essay-content
            rows="3"
            placeholder="Nhập nội dung kiến thức cần có trong câu trả lời..."
            style="${inputStyle()}">${escapeHTML(item.content || "")}</textarea>
        </label>

        <label style="display:block;margin-top:9px">
          Điểm của ý này
          <input data-essay-points
            type="number"
            min="0.1"
            max="100"
            step="0.1"
            value="${Number(item.points) || 0}"
            style="${inputStyle()}">
        </label>

      </div>
    `).join("");

    root.querySelectorAll("[data-remove-essay-criterion]").forEach(button => {
      button.addEventListener("click", () => {
        const current = readEssayCriteria();
        const row = button.closest("[data-essay-criterion]");

        const id = row?.dataset.criterionId;

        renderEssayCriteria(
          current.filter(item => item.id !== id)
        );
      });
    });

    updateEssayCriteriaTotal();
  }

  function updateEssayCriteriaTotal() {
    const totalElement = $("ssEssayCriteriaTotal");
    if (!totalElement) return;

    const criteria = readEssayCriteria();

    const total = criteria.reduce(
      (sum, item) => sum + item.points,
      0
    );

    const questionPoints = Number(
      $("ssQuestionPoints")?.value
    ) || 0;

    totalElement.textContent =
      `${total.toFixed(2)} / ${questionPoints.toFixed(2)} điểm`;

    const isValid = Math.abs(total - questionPoints) < 0.001;

    totalElement.style.color = isValid ? "#166534" : "#7c3aed";
    totalElement.style.background = isValid ? "#dcfce7" : "#ede9fe";
  }

  function readTFForm() {
    const root = $("ssTFStatements");
    if (!root) return [];

    const textInputs = [...root.querySelectorAll("[data-tf-text]")];
    const answerInputs = [...root.querySelectorAll("[data-tf-answer]")];

    return textInputs.map((input, index) => ({
      id: input.dataset.statementId || createId(),
      text: input.value,
      answer: answerInputs[index]?.value === "true"
    }));
  }

  function renderTFStatements(statements) {
    const root = $("ssTFStatements");
    if (!root) return;

    root.innerHTML = statements.map((statement, index) => `
      <div style="
        display:grid;
        grid-template-columns:minmax(0,1fr) 115px;
        gap:9px;
        margin-bottom:9px;
      ">

        <input
          data-tf-text
          data-statement-id="${escapeHTML(statement.id || createId())}"
          value="${escapeHTML(statement.text || "")}"
          placeholder="Nhận định ${index + 1}"
          style="${inputStyle()}">

        <select data-tf-answer style="${inputStyle()}">
          <option value="true"
            ${statement.answer !== false ? "selected" : ""}>
            Đúng
          </option>

          <option value="false"
            ${statement.answer === false ? "selected" : ""}>
            Sai
          </option>
        </select>

      </div>
    `).join("");
  }

  /* =======================================================
     15. ADD / EDIT QUESTION
  ======================================================= */

  function addQuestion() {
    if (!isAdmin) return;

    const type = $("ssQuestionType")?.value;
    const prompt = clean($("ssQuestionPrompt")?.value);
    const points = Number($("ssQuestionPoints")?.value);

    if (!prompt) {
      notify("Em chưa nhập nội dung câu hỏi.", "warning");
      return;
    }

    if (!Number.isFinite(points) || points <= 0 || points > 100) {
      notify("Điểm phải lớn hơn 0 và không quá 100.", "warning");
      return;
    }

    const id = editingQuestionId || createId();

    const question = {
      id,
      type,
      prompt,
      points
    };

    let newAnswer;
    let newRubric;

    if (type === "mcq") {
      const options = ["A", "B", "C", "D"].map(letter =>
        clean($(`ssOption${letter}`)?.value)
      );

      if (options.some(item => !item)) {
        notify("Vui lòng nhập đủ 4 phương án.", "warning");
        return;
      }

      const correct = $("ssCorrectAnswer")?.value;

      if (!["A", "B", "C", "D"].includes(correct)) {
        notify("Vui lòng chọn đáp án đúng.", "warning");
        return;
      }

      question.options = options;
      newAnswer = correct;
    }

    else if (type === "tf") {
      const rows = readTFForm();

      if (rows.length < 2) {
        notify("Câu Đúng/Sai cần ít nhất 2 nhận định.", "warning");
        return;
      }

      const statements = [];
      const answers = {};

      for (let i = 0; i < rows.length; i++) {
        const text = clean(rows[i].text);

        if (!text) {
          notify(`Nhận định ${i + 1} chưa có nội dung.`, "warning");
          return;
        }

        const statementId = rows[i].id || createId();

        statements.push({
          id: statementId,
          text
        });

        answers[statementId] = rows[i].answer === true;
      }

      question.statements = statements;
      newAnswer = answers;
    }

    else if (type === "short") {
      const answer = clean($("ssShortAnswer")?.value);

      const accepted = clean($("ssShortAccepted")?.value)
        .split("|")
        .map(item => item.trim())
        .filter(Boolean);

      if (!answer) {
        notify("Vui lòng nhập đáp án mẫu.", "warning");
        return;
      }

      newAnswer = { answer, accepted };
    }

    else if (type === "essay") {
      const instructions = clean(
        $("ssEssayRubric")?.value
      );

      const answer = clean(
        $("ssEssayAnswer")?.value
      );

      const criteria = readEssayCriteria();

      if (!criteria.length) {
        notify("Vui lòng thêm ít nhất một ý chấm điểm.", "warning");
        return;
      }

      for (let i = 0; i < criteria.length; i++) {
        if (!criteria[i].content) {
          notify(`Ý chấm điểm ${i + 1} chưa có nội dung.`, "warning");
          return;
        }

        if (
          !Number.isFinite(criteria[i].points) ||
          criteria[i].points <= 0
        ) {
          notify(`Điểm của ý ${i + 1} phải lớn hơn 0.`, "warning");
          return;
        }
      }

      const criteriaTotal = criteria.reduce(
        (sum, item) => sum + item.points,
        0
      );

      if (Math.abs(criteriaTotal - points) >= 0.001) {
        notify(
          `Tổng điểm các ý là ${criteriaTotal.toFixed(2)}, nhưng câu hỏi có ${points.toFixed(2)} điểm. Hãy điều chỉnh lại.`,
          "warning"
        );
        return;
      }

      newRubric = {
        instructions,
        criteria
      };

      newAnswer = answer;
    }

    else {
      notify("Loại câu hỏi không hợp lệ.", "error");
      return;
    }

    const index = questions.findIndex(item => item.id === id);

    if (index >= 0) {
      questions[index] = question;
    } else {
      questions.push(question);
    }

    delete answerKeys[id];
    delete rubrics[id];

    answerKeys[id] = newAnswer;

    if (type === "essay") {
      rubrics[id] = newRubric;
    }

    resetQuestionEditor();
    renderQuestionForm();
    renderQuestionList();

    notify(
      index >= 0 ? "Đã cập nhật câu hỏi." : "Đã thêm câu hỏi.",
      "success"
    );
  }

  /* =======================================================
     16. QUESTION LIST
  ======================================================= */

  function renderQuestionList() {
    const root = $("ssQuestionList");
    if (!root) return;

    if (!questions.length) {
      root.innerHTML = `
        <p style="
          padding:18px;
          background:#f8fafc;
          border-radius:12px;
          text-align:center;
          color:#64748b;
        ">
          Chưa có câu hỏi nào.
        </p>
      `;
      return;
    }

    root.innerHTML = `
      <h4 style="font-weight:800;margin-bottom:12px">
        Danh sách câu hỏi (${questions.length})
      </h4>

      ${questions.map((question, index) => `
        <div style="
          border:1px solid #e2e8f0;
          background:white;
          border-radius:12px;
          padding:13px;
          margin-bottom:10px;
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            gap:10px;
            flex-wrap:wrap;
          ">

            <div style="flex:1;min-width:180px">
              <strong>
                Câu ${index + 1}. ${escapeHTML(question.prompt)}
              </strong>

              <p style="
                margin:6px 0 0;
                color:#64748b;
                font-size:12px;
              ">
                ${escapeHTML(getQuestionTypeName(question.type))}
                · ${Number(question.points) || 0} điểm
              </p>
            </div>

            <div style="display:flex;gap:7px">
              <button data-question-edit="${escapeHTML(question.id)}"
                style="${smallButton("#2563eb")}">
                Sửa
              </button>

              <button data-question-delete="${escapeHTML(question.id)}"
                style="${smallButton("#dc2626")}">
                Xóa
              </button>
            </div>

          </div>
        </div>
      `).join("")}
    `;

    root.querySelectorAll("[data-question-edit]").forEach(button => {
      button.addEventListener("click", () => {
        editQuestion(button.dataset.questionEdit);
      });
    });

    root.querySelectorAll("[data-question-delete]").forEach(button => {
      button.addEventListener("click", () => {
        deleteQuestion(button.dataset.questionDelete);
      });
    });
  }
  function editQuestion(id) {
    const question = questions.find(item => item.id === id);
    if (!question) return;

    editingQuestionId = id;

    const existing = {
      ...clone(question),
      answerData: clone(answerKeys[id]),
      rubricData: clone(rubrics[id] || "")
    };

    renderQuestionForm(existing);

    $("ssQuestionEditor")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function deleteQuestion(id) {
    if (!confirm("Em có chắc muốn xóa câu hỏi này?")) return;

    questions = questions.filter(item => item.id !== id);

    delete answerKeys[id];
    delete rubrics[id];

    if (editingQuestionId === id) {
      resetQuestionEditor();
      renderQuestionForm();
    }

    renderQuestionList();
    notify("Đã xóa câu hỏi.", "success");
  }

  /* =======================================================
     17. VALIDATE EXAM
  ======================================================= */

  function validateExam(exam) {
    if (!exam.title) return "Vui lòng nhập tên đề thi.";

    if (!validSubject(exam.grade, exam.subject)) {
      return "Môn học không phù hợp với khối lớp.";
    }

    if (
      !Number.isInteger(exam.duration) ||
      exam.duration < 1 ||
      exam.duration > 300
    ) {
      return "Thời gian làm bài phải từ 1 đến 300 phút.";
    }

    if (!["draft", "published"].includes(exam.status)) {
      return "Trạng thái đề thi không hợp lệ.";
    }

    if (!questions.length) {
      return "Đề thi cần có ít nhất một câu hỏi.";
    }

    const ids = new Set();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      if (!q.id || ids.has(q.id)) {
        return `Câu ${i + 1} có mã câu hỏi bị trùng.`;
      }

      ids.add(q.id);

      if (!q.prompt?.trim()) {
        return `Câu ${i + 1} chưa có nội dung.`;
      }

      if (!Number.isFinite(q.points) || q.points <= 0) {
        return `Câu ${i + 1} có điểm không hợp lệ.`;
      }

      if (q.type === "mcq") {
        if (
          !Array.isArray(q.options) ||
          q.options.length !== 4 ||
          q.options.some(option => !String(option).trim())
        ) {
          return `Câu ${i + 1} chưa có đủ 4 phương án.`;
        }

        if (!["A", "B", "C", "D"].includes(answerKeys[q.id])) {
          return `Câu ${i + 1} chưa có đáp án đúng.`;
        }
      }

      else if (q.type === "tf") {
        if (!Array.isArray(q.statements) || q.statements.length < 2) {
          return `Câu ${i + 1} cần ít nhất 2 nhận định.`;
        }

        const statementIds = new Set();

        for (const statement of q.statements) {
          if (
            !statement.id ||
            statementIds.has(statement.id) ||
            !statement.text?.trim() ||
            typeof answerKeys[q.id]?.[statement.id] !== "boolean"
          ) {
            return `Câu ${i + 1} có nhận định chưa hoàn chỉnh.`;
          }

          statementIds.add(statement.id);
        }
      }

      else if (q.type === "short") {
        if (!answerKeys[q.id]?.answer?.trim()) {
          return `Câu ${i + 1} chưa có đáp án mẫu.`;
        }
      }

      else if (q.type === "essay") {
        const rubric = rubrics[q.id];

        if (!rubric || typeof rubric !== "object") {
          return `Câu ${i + 1} chưa có bộ tiêu chí chấm điểm mới. Hãy mở câu hỏi và thiết lập lại các ý chấm điểm.`;
        }

        if (
          !Array.isArray(rubric.criteria) ||
          rubric.criteria.length === 0
        ) {
          return `Câu ${i + 1} chưa có ý chấm điểm.`;
        }

        let criteriaTotal = 0;

        for (const criterion of rubric.criteria) {
          if (!criterion.content?.trim()) {
            return `Câu ${i + 1} có ý chấm điểm chưa nhập nội dung.`;
          }

          if (
            !Number.isFinite(Number(criterion.points)) ||
            Number(criterion.points) <= 0
          ) {
            return `Câu ${i + 1} có điểm tiêu chí không hợp lệ.`;
          }

          criteriaTotal += Number(criterion.points);
        }

        if (Math.abs(criteriaTotal - q.points) >= 0.001) {
          return `Câu ${i + 1}: Tổng điểm tiêu chí phải bằng ${q.points} điểm.`;
        }
      }

      else {
        return `Câu ${i + 1} có loại câu hỏi không hợp lệ.`;
      }
    }

    return null;
  }

  /* =======================================================
     18. SAVE EXAM
  ======================================================= */

  async function saveExam(status) {
    if (isSaving || !isAdmin || !currentUser) return;

    const title = clean($("ssExamTitle")?.value);
    const grade = $("ssExamGrade")?.value;
    const subject = $("ssExamSubject")?.value;
    const duration = Number($("ssExamDuration")?.value);
    const description = clean($("ssExamDescription")?.value);

    const exam = {
      title,
      grade,
      subject,
      duration,
      description,
      status
    };

    const validationError = validateExam(exam);

    if (validationError) {
      notify(validationError, "warning");
      return;
    }

    const examId = editingExamId || createId();

    const examData = {
      title,
      grade,
      subject,
      duration,
      description,
      status,
      questions: clone(questions),
      totalQuestions: questions.length,
      totalPoints: questions.reduce(
        (sum, question) => sum + Number(question.points || 0),
        0
      ),
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid,
      createdBy: editingCreatedBy || currentUser.uid
    };

    if (!editingExamId) {
      examData.createdAt = serverTimestamp();
    } else if (editingCreatedAt) {
      examData.createdAt = editingCreatedAt;
    }

    const keyData = {
      examId,
      answers: clone(answerKeys),
      rubrics: clone(rubrics),
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid
    };

    isSaving = true;

    const draftButton = $("ssSaveDraft");
    const publishButton = $("ssPublishExam");

    setLoading(draftButton, true, "Đang lưu...");
    setLoading(publishButton, true, "Đang lưu...");

    try {
      const batch = db.batch();

      const examRef = db.collection(EXAM_COLLECTION).doc(examId);
      const keyRef = db.collection(KEY_COLLECTION).doc(examId);

      batch.set(examRef, examData, { merge: true });
      batch.set(keyRef, keyData, { merge: true });

      await batch.commit();

      editingExamId = examId;
      editingCreatedBy = examData.createdBy;

      if (!editingCreatedAt) {
        const savedDoc = await examRef.get();
        editingCreatedAt = savedDoc.data()?.createdAt || null;
      }

      showMessage(
        status === "published"
          ? "Đã lưu và xuất bản đề thi thành công."
          : "Đã lưu bản nháp thành công.",
        "success"
      );

      notify("Lưu đề thi thành công!", "success");

      await loadExams();

    } catch (error) {
      console.error("Save exam error:", error);

      notify(
        "Không thể lưu đề thi: " + formatError(error),
        "error"
      );

    } finally {
      isSaving = false;

      setLoading(draftButton, false);
      setLoading(publishButton, false);
    }
  }

  /* =======================================================
     19. EDIT EXAM
  ======================================================= */

  async function editExam(id) {
    if (!isAdmin || !currentUser) return;

    try {
      const [examDoc, keyDoc] = await Promise.all([
        db.collection(EXAM_COLLECTION).doc(id).get(),
        db.collection(KEY_COLLECTION).doc(id).get()
      ]);

      if (!examDoc.exists) {
        notify("Không tìm thấy đề thi.", "error");
        return;
      }

      const exam = examDoc.data();
      const key = keyDoc.exists ? keyDoc.data() : {};

      editingExamId = id;
      editingCreatedAt = exam.createdAt || null;
      editingCreatedBy = exam.createdBy || currentUser.uid;

      questions = clone(exam.questions || []);
      answerKeys = clone(key.answers || {});
      rubrics = clone(key.rubrics || {});

      const validIds = new Set(questions.map(item => item.id));

      Object.keys(answerKeys).forEach(keyId => {
        if (!validIds.has(keyId)) delete answerKeys[keyId];
      });

      Object.keys(rubrics).forEach(keyId => {
        if (!validIds.has(keyId)) delete rubrics[keyId];
      });

      renderEditor(exam);

      $("ssExamEditor")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    } catch (error) {
      console.error("Edit exam error:", error);
      notify("Không thể mở đề thi: " + formatError(error), "error");
    }
  }

  /* =======================================================
     20. DUPLICATE EXAM
  ======================================================= */

  async function duplicateExam(id) {
    if (!isAdmin || !currentUser) return;

    const source = exams.find(item => item.id === id);

    if (!source) {
      notify("Không tìm thấy đề thi.", "error");
      return;
    }

    if (!confirm(`Nhân bản đề "${source.title}"?`)) return;

    try {
      const keyDoc = await db
        .collection(KEY_COLLECTION)
        .doc(id)
        .get();

      const newId = createId();

      const examData = {
        ...clone(source),
        title: `${source.title || "Đề thi"} (Bản sao)`,
        status: "draft",
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      delete examData.id;

      const oldKey = keyDoc.exists ? keyDoc.data() : {};

      const keyData = {
        examId: newId,
        answers: clone(oldKey.answers || {}),
        rubrics: clone(oldKey.rubrics || {}),
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };

      const batch = db.batch();

      batch.set(
        db.collection(EXAM_COLLECTION).doc(newId),
        examData
      );

      batch.set(
        db.collection(KEY_COLLECTION).doc(newId),
        keyData
      );

      await batch.commit();

      notify("Đã nhân bản đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Duplicate exam error:", error);
      notify("Không thể nhân bản: " + formatError(error), "error");
    }
  }

  /* =======================================================
     21. DELETE EXAM
  ======================================================= */

  async function deleteExam(id) {
    if (!isAdmin || !currentUser) return;

    const exam = exams.find(item => item.id === id);

    if (!confirm(
      `Xóa đề "${exam?.title || id}" và đáp án tương ứng?`
    )) return;

    try {
      const batch = db.batch();

      batch.delete(db.collection(EXAM_COLLECTION).doc(id));
      batch.delete(db.collection(KEY_COLLECTION).doc(id));

      await batch.commit();

      notify("Đã xóa đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Delete exam error:", error);
      notify("Không thể xóa đề: " + formatError(error), "error");
    }
  }
  function editQuestion(id) {
    const question = questions.find(item => item.id === id);
    if (!question) return;

    editingQuestionId = id;

    const existing = {
      ...clone(question),
      answerData: clone(answerKeys[id]),
      rubricData: clone(rubrics[id] || "")
    };

    renderQuestionForm(existing);

    $("ssQuestionEditor")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function deleteQuestion(id) {
    if (!confirm("Em có chắc muốn xóa câu hỏi này?")) return;

    questions = questions.filter(item => item.id !== id);

    delete answerKeys[id];
    delete rubrics[id];

    if (editingQuestionId === id) {
      resetQuestionEditor();
      renderQuestionForm();
    }

    renderQuestionList();
    notify("Đã xóa câu hỏi.", "success");
  }

  /* =======================================================
     17. VALIDATE EXAM
  ======================================================= */

  function validateExam(exam) {
    if (!exam.title) return "Vui lòng nhập tên đề thi.";

    if (!validSubject(exam.grade, exam.subject)) {
      return "Môn học không phù hợp với khối lớp.";
    }

    if (
      !Number.isInteger(exam.duration) ||
      exam.duration < 1 ||
      exam.duration > 300
    ) {
      return "Thời gian làm bài phải từ 1 đến 300 phút.";
    }

    if (!["draft", "published"].includes(exam.status)) {
      return "Trạng thái đề thi không hợp lệ.";
    }

    if (!questions.length) {
      return "Đề thi cần có ít nhất một câu hỏi.";
    }

    const ids = new Set();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      if (!q.id || ids.has(q.id)) {
        return `Câu ${i + 1} có mã câu hỏi bị trùng.`;
      }

      ids.add(q.id);

      if (!q.prompt?.trim()) {
        return `Câu ${i + 1} chưa có nội dung.`;
      }

      if (!Number.isFinite(q.points) || q.points <= 0) {
        return `Câu ${i + 1} có điểm không hợp lệ.`;
      }

      if (q.type === "mcq") {
        if (
          !Array.isArray(q.options) ||
          q.options.length !== 4 ||
          q.options.some(option => !String(option).trim())
        ) {
          return `Câu ${i + 1} chưa có đủ 4 phương án.`;
        }

        if (!["A", "B", "C", "D"].includes(answerKeys[q.id])) {
          return `Câu ${i + 1} chưa có đáp án đúng.`;
        }
      }

      else if (q.type === "tf") {
        if (!Array.isArray(q.statements) || q.statements.length < 2) {
          return `Câu ${i + 1} cần ít nhất 2 nhận định.`;
        }

        const statementIds = new Set();

        for (const statement of q.statements) {
          if (
            !statement.id ||
            statementIds.has(statement.id) ||
            !statement.text?.trim() ||
            typeof answerKeys[q.id]?.[statement.id] !== "boolean"
          ) {
            return `Câu ${i + 1} có nhận định chưa hoàn chỉnh.`;
          }

          statementIds.add(statement.id);
        }
      }

      else if (q.type === "short") {
        if (!answerKeys[q.id]?.answer?.trim()) {
          return `Câu ${i + 1} chưa có đáp án mẫu.`;
        }
      }

      else if (q.type === "essay") {
        const rubric = rubrics[q.id];

        if (!rubric || typeof rubric !== "object") {
          return `Câu ${i + 1} chưa có bộ tiêu chí chấm điểm mới. Hãy mở câu hỏi và thiết lập lại các ý chấm điểm.`;
        }

        if (
          !Array.isArray(rubric.criteria) ||
          rubric.criteria.length === 0
        ) {
          return `Câu ${i + 1} chưa có ý chấm điểm.`;
        }

        let criteriaTotal = 0;

        for (const criterion of rubric.criteria) {
          if (!criterion.content?.trim()) {
            return `Câu ${i + 1} có ý chấm điểm chưa nhập nội dung.`;
          }

          if (
            !Number.isFinite(Number(criterion.points)) ||
            Number(criterion.points) <= 0
          ) {
            return `Câu ${i + 1} có điểm tiêu chí không hợp lệ.`;
          }

          criteriaTotal += Number(criterion.points);
        }

        if (Math.abs(criteriaTotal - q.points) >= 0.001) {
          return `Câu ${i + 1}: Tổng điểm tiêu chí phải bằng ${q.points} điểm.`;
        }
      }

      else {
        return `Câu ${i + 1} có loại câu hỏi không hợp lệ.`;
      }
    }

    return null;
  }

  /* =======================================================
     18. SAVE EXAM
  ======================================================= */

  async function saveExam(status) {
    if (isSaving || !isAdmin || !currentUser) return;

    const title = clean($("ssExamTitle")?.value);
    const grade = $("ssExamGrade")?.value;
    const subject = $("ssExamSubject")?.value;
    const duration = Number($("ssExamDuration")?.value);
    const description = clean($("ssExamDescription")?.value);

    const exam = {
      title,
      grade,
      subject,
      duration,
      description,
      status
    };

    const validationError = validateExam(exam);

    if (validationError) {
      notify(validationError, "warning");
      return;
    }

    const examId = editingExamId || createId();

    const examData = {
      title,
      grade,
      subject,
      duration,
      description,
      status,
      questions: clone(questions),
      totalQuestions: questions.length,
      totalPoints: questions.reduce(
        (sum, question) => sum + Number(question.points || 0),
        0
      ),
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid,
      createdBy: editingCreatedBy || currentUser.uid
    };

    if (!editingExamId) {
      examData.createdAt = serverTimestamp();
    } else if (editingCreatedAt) {
      examData.createdAt = editingCreatedAt;
    }

    const keyData = {
      examId,
      answers: clone(answerKeys),
      rubrics: clone(rubrics),
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid
    };

    isSaving = true;

    const draftButton = $("ssSaveDraft");
    const publishButton = $("ssPublishExam");

    setLoading(draftButton, true, "Đang lưu...");
    setLoading(publishButton, true, "Đang lưu...");

    try {
      const batch = db.batch();

      const examRef = db.collection(EXAM_COLLECTION).doc(examId);
      const keyRef = db.collection(KEY_COLLECTION).doc(examId);

      batch.set(examRef, examData, { merge: true });
      batch.set(keyRef, keyData, { merge: true });

      await batch.commit();

      editingExamId = examId;
      editingCreatedBy = examData.createdBy;

      if (!editingCreatedAt) {
        const savedDoc = await examRef.get();
        editingCreatedAt = savedDoc.data()?.createdAt || null;
      }

      showMessage(
        status === "published"
          ? "Đã lưu và xuất bản đề thi thành công."
          : "Đã lưu bản nháp thành công.",
        "success"
      );

      notify("Lưu đề thi thành công!", "success");

      await loadExams();

    } catch (error) {
      console.error("Save exam error:", error);

      notify(
        "Không thể lưu đề thi: " + formatError(error),
        "error"
      );

    } finally {
      isSaving = false;

      setLoading(draftButton, false);
      setLoading(publishButton, false);
    }
  }

  /* =======================================================
     19. EDIT EXAM
  ======================================================= */

  async function editExam(id) {
    if (!isAdmin || !currentUser) return;

    try {
      const [examDoc, keyDoc] = await Promise.all([
        db.collection(EXAM_COLLECTION).doc(id).get(),
        db.collection(KEY_COLLECTION).doc(id).get()
      ]);

      if (!examDoc.exists) {
        notify("Không tìm thấy đề thi.", "error");
        return;
      }

      const exam = examDoc.data();
      const key = keyDoc.exists ? keyDoc.data() : {};

      editingExamId = id;
      editingCreatedAt = exam.createdAt || null;
      editingCreatedBy = exam.createdBy || currentUser.uid;

      questions = clone(exam.questions || []);
      answerKeys = clone(key.answers || {});
      rubrics = clone(key.rubrics || {});

      const validIds = new Set(questions.map(item => item.id));

      Object.keys(answerKeys).forEach(keyId => {
        if (!validIds.has(keyId)) delete answerKeys[keyId];
      });

      Object.keys(rubrics).forEach(keyId => {
        if (!validIds.has(keyId)) delete rubrics[keyId];
      });

      renderEditor(exam);

      $("ssExamEditor")?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    } catch (error) {
      console.error("Edit exam error:", error);
      notify("Không thể mở đề thi: " + formatError(error), "error");
    }
  }

  /* =======================================================
     20. DUPLICATE EXAM
  ======================================================= */

  async function duplicateExam(id) {
    if (!isAdmin || !currentUser) return;

    const source = exams.find(item => item.id === id);

    if (!source) {
      notify("Không tìm thấy đề thi.", "error");
      return;
    }

    if (!confirm(`Nhân bản đề "${source.title}"?`)) return;

    try {
      const keyDoc = await db
        .collection(KEY_COLLECTION)
        .doc(id)
        .get();

      const newId = createId();

      const examData = {
        ...clone(source),
        title: `${source.title || "Đề thi"} (Bản sao)`,
        status: "draft",
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      delete examData.id;

      const oldKey = keyDoc.exists ? keyDoc.data() : {};

      const keyData = {
        examId: newId,
        answers: clone(oldKey.answers || {}),
        rubrics: clone(oldKey.rubrics || {}),
        updatedAt: serverTimestamp(),
        updatedBy: currentUser.uid
      };

      const batch = db.batch();

      batch.set(
        db.collection(EXAM_COLLECTION).doc(newId),
        examData
      );

      batch.set(
        db.collection(KEY_COLLECTION).doc(newId),
        keyData
      );

      await batch.commit();

      notify("Đã nhân bản đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Duplicate exam error:", error);
      notify("Không thể nhân bản: " + formatError(error), "error");
    }
  }

  /* =======================================================
     21. DELETE EXAM
  ======================================================= */

  async function deleteExam(id) {
    if (!isAdmin || !currentUser) return;

    const exam = exams.find(item => item.id === id);

    if (!confirm(
      `Xóa đề "${exam?.title || id}" và đáp án tương ứng?`
    )) return;

    try {
      const batch = db.batch();

      batch.delete(db.collection(EXAM_COLLECTION).doc(id));
      batch.delete(db.collection(KEY_COLLECTION).doc(id));

      await batch.commit();

      notify("Đã xóa đề thi.", "success");
      await loadExams();

    } catch (error) {
      console.error("Delete exam error:", error);
      notify("Không thể xóa đề: " + formatError(error), "error");
    }
  }
  /* =======================================================
     22. PRINT EXAM / ANSWER KEY
  ======================================================= */

  async function printExam(id, showAnswers = false) {
    if (!isAdmin) return;

    const exam = exams.find(item => item.id === id);

    if (!exam) {
      notify("Không tìm thấy đề thi.", "error");
      return;
    }

    let key = {
      answers: {},
      rubrics: {}
    };

    if (showAnswers) {
      try {
        const doc = await db
          .collection(KEY_COLLECTION)
          .doc(id)
          .get();

        if (doc.exists) key = doc.data();

      } catch (error) {
        notify("Không thể tải đáp án: " + formatError(error), "error");
        return;
      }
    }

    const content = (exam.questions || []).map((q, index) => {
      let html = `
        <div style="margin-bottom:18px;page-break-inside:avoid">
          <strong>
            Câu ${index + 1} (${Number(q.points) || 0} điểm):
          </strong>
          <p>${escapeHTML(q.prompt)}</p>
      `;

      if (q.type === "mcq") {
        html += "<ol type='A'>";

        (q.options || []).forEach(option => {
          html += `<li>${escapeHTML(option)}</li>`;
        });

        html += "</ol>";

        if (showAnswers) {
          html += `
            <p><b>Đáp án:</b>
              ${escapeHTML(key.answers?.[q.id] || "Chưa có")}
            </p>
          `;
        }
      }

      else if (q.type === "tf") {
        html += "<ol>";

        (q.statements || []).forEach(statement => {
          html += `<li>${escapeHTML(statement.text)}`;

          if (showAnswers) {
            const answer = key.answers?.[q.id]?.[statement.id];

            html += `
              — <b>
                ${answer === true
                  ? "Đúng"
                  : answer === false
                    ? "Sai"
                    : "Chưa có đáp án"}
              </b>
            `;
          }

          html += "</li>";
        });

        html += "</ol>";
      }

      else if (q.type === "short") {
        if (showAnswers) {
          html += `
            <p><b>Đáp án:</b>
              ${escapeHTML(key.answers?.[q.id]?.answer || "")}
            </p>
            <p><b>Đáp án chấp nhận:</b>
              ${escapeHTML((key.answers?.[q.id]?.accepted || []).join(" | "))}
            </p>
          `;
        } else {
          html += `<div style="height:70px"></div>`;
        }
      }

      else if (q.type === "essay") {
        if (showAnswers) {
          const rubric = key.rubrics?.[q.id];
          const rubricHtml = rubric && typeof rubric === "object"
            ? `
              <p><b>Hướng dẫn chung:</b> ${escapeHTML(rubric.instructions || "")}</p>
              <p><b>Thang điểm chi tiết:</b></p>
              <ol>
                ${(rubric.criteria || []).map(item => `<li>${escapeHTML(item.content || "")} — <b>${Number(item.points) || 0} điểm</b></li>`).join("")}
              </ol>
            `
            : `<p><b>Hướng dẫn chấm cũ:</b> ${escapeHTML(rubric || "")}</p>`;

          html += `
            <p><b>Đáp án tham khảo:</b> ${escapeHTML(key.answers?.[q.id] || "")}</p>
            ${rubricHtml}
          `;
        } else {
          html += `<div style="height:100px"></div>`;
        }
      }

      html += "</div>";
      return html;
    }).join("");

    const win = window.open("", "_blank");

    if (!win) {
      notify("Trình duyệt đang chặn cửa sổ in.", "warning");
      return;
    }

    win.document.open();

    win.document.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8">
        <title>${escapeHTML(exam.title)}</title>

        <style>
          body {
            font-family:Arial,sans-serif;
            max-width:800px;
            margin:35px auto;
            padding:0 15px;
            line-height:1.6;
            color:#111;
          }

          h1 {
            text-align:center;
            font-size:23px;
          }

          .meta {
            text-align:center;
            margin-bottom:25px;
          }

          @media print {
            body {
              margin:15mm;
              padding:0;
            }
          }
        </style>
      </head>

      <body>
        <h1>${escapeHTML(exam.title)}</h1>

        <div class="meta">
          Lớp ${escapeHTML(exam.grade)}
          · ${escapeHTML(getSubjectName(exam.grade, exam.subject))}
          <br>
          Thời gian: ${Number(exam.duration)} phút
          <br>
          Họ và tên: .........................................
        </div>

        ${content}

        <script>
          window.onload = () => window.print();
        <\/script>
      </body>
      </html>
    `);

    win.document.close();
  }

  /* =======================================================
     23. EXPORT BACKUP
  ======================================================= */

  async function exportBackup() {
    if (!isAdmin || !currentUser) return;

    try {
      const [examSnapshot, keySnapshot] = await Promise.all([
        db.collection(EXAM_COLLECTION).get(),
        db.collection(KEY_COLLECTION).get()
      ]);

      const backup = {
        app: "Study Studio",
        version: 6,
        exportedAt: new Date().toISOString(),

        exams: examSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })),

        answerKeys: keySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json;charset=utf-8" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `study-studio-backup-${Date.now()}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      notify("Đã xuất bản sao lưu.", "success");

    } catch (error) {
      console.error("Export error:", error);
      notify("Không thể xuất dữ liệu: " + formatError(error), "error");
    }
  }

  /* =======================================================
     24. IMPORT BACKUP
  ======================================================= */

  async function importBackup(event) {
    if (!isAdmin || !currentUser) return;

    const file = event.target.files?.[0];
    if (!file) return;

    try {
      if (file.size > 15 * 1024 * 1024) {
        throw new Error("File sao lưu quá lớn (giới hạn 15 MB).");
      }

      const backup = JSON.parse(await file.text());

      if (
        !Array.isArray(backup.exams) ||
        !Array.isArray(backup.answerKeys)
      ) {
        throw new Error("File sao lưu không đúng định dạng.");
      }

      const keysById = new Map();

      backup.answerKeys.forEach(item => {
        if (item?.id) keysById.set(item.id, item);
      });

      const seenIds = new Set();

      for (const exam of backup.exams) {
        if (
          !exam ||
          typeof exam.id !== "string" ||
          !exam.id.trim() ||
          exam.id.includes("/") ||
          seenIds.has(exam.id) ||
          typeof exam.title !== "string" ||
          !validSubject(String(exam.grade), exam.subject) ||
          !Array.isArray(exam.questions)
        ) {
          throw new Error("Có đề thi không hợp lệ hoặc trùng ID trong file sao lưu.");
        }

        seenIds.add(exam.id);
      }

      if (!confirm(
        `Nhập ${backup.exams.length} đề thi vào Firestore? Dữ liệu trùng ID sẽ được cập nhật.`
      )) return;

      // 200 đề = tối đa 400 thao tác ghi trong một batch.
      for (let start = 0; start < backup.exams.length; start += 200) {
        const chunk = backup.exams.slice(start, start + 200);
        const batch = db.batch();

        for (const exam of chunk) {
          const examData = { ...exam };

          delete examData.id;

          examData.updatedAt = serverTimestamp();
          examData.updatedBy = currentUser.uid;

          batch.set(
            db.collection(EXAM_COLLECTION).doc(exam.id),
            examData,
            { merge: true }
          );

          const key = keysById.get(exam.id);

          if (key) {
            const keyData = { ...key };

            delete keyData.id;

            keyData.examId = exam.id;
            keyData.updatedAt = serverTimestamp();
            keyData.updatedBy = currentUser.uid;

            batch.set(
              db.collection(KEY_COLLECTION).doc(exam.id),
              keyData,
              { merge: true }
            );
          }
        }

        await batch.commit();
      }

      notify("Nhập dữ liệu thành công.", "success");
      await loadExams();

    } catch (error) {
      console.error("Import error:", error);
      notify("Không thể nhập dữ liệu: " + formatError(error), "error");

    } finally {
      event.target.value = "";
    }
  }

  /* =======================================================
     25. PUBLIC API
  ======================================================= */

  window.StudyAdmin = {
    open: openPanel,
    close: closePanel,
    loadExams,
    createNewExam,
    editExam,
    saveExam,

    get isAdmin() {
      return isAdmin;
    },

    get currentUser() {
      return currentUser;
    }
  };

  /* =======================================================
     26. INITIALIZE
  ======================================================= */

  function initialize() {
    createAdminButton();

    if (auth.currentUser) {
      checkAdmin(auth.currentUser);
    }

    console.log("Study Studio Admin v6.0 ready.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, {
      once: true
    });
  } else {
    initialize();
  }

})();
