/* =====================================================
   STUDY STUDIO — STUDENT ACCOUNT MANAGEMENT
   admin-students.js

   - Admin-only student management
   - Create student accounts
   - List students
   - Enable / disable accounts
   - Reset student passwords
   - Uses secure server API
===================================================== */

"use strict";

(() => {
  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) {
    console.error(
      "Student Admin: Firebase chưa sẵn sàng."
    );
    return;
  }

  const API_URL = "/api/manage-students";

  let currentUser = null;
  let isAdmin = false;
  let students = [];
  let loading = false;

  const $ = id => document.getElementById(id);

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function notify(message, type = "info") {
    if (typeof window.showToast === "function") {
      window.showToast(message, type);
    } else {
      alert(message);
    }
  }

  function buttonStyle(color = "#7c3aed") {
    return `
      border:0;
      border-radius:10px;
      padding:10px 14px;
      background:${color};
      color:white;
      font-weight:800;
      cursor:pointer;
      font:inherit;
    `;
  }

  function inputStyle() {
    return `
      width:100%;
      box-sizing:border-box;
      padding:11px 12px;
      margin-top:6px;
      border:1px solid #cbd5e1;
      border-radius:10px;
      background:white;
      color:#1e293b;
      font:inherit;
    `;
  }


  async function api(action, payload = {}) {
    if (!currentUser) {
      throw new Error("Bạn chưa đăng nhập.");
    }

    const token = await currentUser.getIdToken();

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        action,
        ...payload
      })
    });

    const raw = await response.text();

    let data;

    try {
      data = JSON.parse(raw);
    } catch (error) {
      console.error("API không trả về JSON:", {
        status: response.status,
        response: raw
      });

      throw new Error(
        `API lỗi (${response.status}): ${raw.slice(0, 200)}`
      );
    }

    if (!response.ok || !data.success) {
      throw new Error(
        data.message ||
        data.error ||
        `API request failed (${response.status})`
      );
    }

    return data;
  }

  function createButton() {
    if (!isAdmin || $("ssStudentAdminButton")) return;

    const button = document.createElement("button");

    button.id = "ssStudentAdminButton";
    button.type = "button";
    button.textContent = "👩‍🎓 Quản lý học sinh";

    button.style.cssText = `
      position:fixed;
      right:18px;
      bottom:76px;
      z-index:99990;
      border:0;
      border-radius:14px;
      padding:13px 18px;
      background:linear-gradient(135deg,#0f766e,#0891b2);
      color:white;
      font-weight:800;
      font-size:14px;
      box-shadow:0 8px 25px rgba(8,145,178,.22);
      cursor:pointer;
    `;

    button.addEventListener("click", openPanel);

    document.body.appendChild(button);
  }

  function removeButton() {
    $("ssStudentAdminButton")?.remove();
    closePanel();
  }

  function createPanel() {
    let panel = $("ssStudentAdminPanel");

    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = "ssStudentAdminPanel";

    panel.style.cssText = `
      position:fixed;
      inset:0;
      z-index:99992;
      display:none;
      overflow-y:auto;
      padding:20px;
      box-sizing:border-box;
      background:rgba(15,23,42,.68);
    `;

    panel.innerHTML = `
      <div style="
        width:min(1050px,100%);
        margin:20px auto;
        padding:22px;
        box-sizing:border-box;
        border-radius:22px;
        background:#fff;
        color:#1e293b;
        box-shadow:0 20px 70px rgba(0,0,0,.22);
      ">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          flex-wrap:wrap;
          gap:12px;
          margin-bottom:20px;
        ">
          <div>
            <h2 style="
              margin:0;
              color:#0f766e;
              font-size:23px;
              font-weight:900;
            ">
              👩‍🎓 QUẢN LÝ HỌC SINH
            </h2>

            <p style="
              margin:6px 0 0;
              color:#64748b;
              font-size:13px;
            ">
              Tạo và quản lý tài khoản học sinh
            </p>
          </div>

          <button id="ssStudentClose"
            type="button"
            style="${buttonStyle("#dc2626")}">
            Đóng
          </button>
        </div>

        <section style="
          padding:18px;
          border:1px solid #99f6e4;
          border-radius:16px;
          background:#f0fdfa;
        ">

          <h3 style="
            margin:0 0 15px;
            color:#115e59;
            font-size:18px;
            font-weight:900;
          ">
            ＋ Tạo tài khoản học sinh
          </h3>

          <div style="
            display:grid;
            grid-template-columns:repeat(auto-fit,minmax(200px,1fr));
            gap:13px;
          ">

            <label>
              <strong>Họ và tên *</strong>
              <input id="ssStudentName"
                maxlength="80"
                placeholder="Nguyễn Văn A"
                style="${inputStyle()}">
            </label>

            <label>
              <strong>Tên đăng nhập *</strong>
              <input id="ssStudentUsername"
                maxlength="20"
                autocomplete="off"
                placeholder="nguyenvana"
                style="${inputStyle()}">
            </label>

            <label>
              <strong>Mật khẩu *</strong>
              <input id="ssStudentPassword"
                type="password"
                minlength="6"
                maxlength="128"
                autocomplete="new-password"
                placeholder="Ít nhất 6 ký tự"
                style="${inputStyle()}">
            </label>

            <label>
              <strong>Khối lớp *</strong>
              <select id="ssStudentGrade"
                style="${inputStyle()}">
                <option value="4">Lớp 4</option>
                <option value="9">Lớp 9</option>
              </select>
            </label>

          </div>

          <p style="
            margin:12px 0;
            color:#64748b;
            font-size:12px;
          ">
            Tên đăng nhập chỉ gồm chữ thường, số, dấu chấm,
            dấu gạch dưới hoặc gạch ngang.
          </p>

          <button id="ssStudentCreate"
            type="button"
            style="${buttonStyle("#0f766e")}">
            ＋ Tạo tài khoản
          </button>

        </section>

        <section style="
          margin-top:20px;
          padding:18px;
          border:1px solid #e2e8f0;
          border-radius:16px;
          background:#fafaff;
        ">

          <div style="
            display:flex;
            justify-content:space-between;
            align-items:center;
            flex-wrap:wrap;
            gap:10px;
          ">
            <h3 style="
              margin:0;
              font-size:18px;
              font-weight:900;
            ">
              📋 Danh sách học sinh
            </h3>

            <button id="ssStudentRefresh"
              type="button"
              style="${buttonStyle("#2563eb")}">
              ↻ Làm mới
            </button>
          </div>

          <input id="ssStudentSearch"
            type="search"
            placeholder="Tìm theo tên, tên đăng nhập hoặc lớp..."
            style="${inputStyle()}">

          <p id="ssStudentCount"
            style="color:#64748b;font-size:13px">
            Đang tải...
          </p>

          <div id="ssStudentList"
            style="width:100%;overflow-x:auto">
          </div>

        </section>

      </div>
    `;

    panel.addEventListener("click", event => {
      if (event.target === panel) closePanel();
    });

    document.body.appendChild(panel);

    $("ssStudentClose").addEventListener(
      "click",
      closePanel
    );

    $("ssStudentCreate").addEventListener(
      "click",
      createStudent
    );

    $("ssStudentRefresh").addEventListener(
      "click",
      loadStudents
    );

    $("ssStudentSearch").addEventListener(
      "input",
      renderStudents
    );

    return panel;
  }

  async function openPanel() {
    if (!isAdmin || !currentUser) {
      notify("Tài khoản không có quyền quản trị.", "error");
      return;
    }

    const panel = createPanel();

    panel.style.display = "block";
    document.body.style.overflow = "hidden";

    await loadStudents();
  }

  function closePanel() {
    const panel = $("ssStudentAdminPanel");

    if (panel) {
      panel.style.display = "none";
    }

    document.body.style.overflow = "";
  }

  async function createStudent() {
    const button = $("ssStudentCreate");

    const displayName = $("ssStudentName").value.trim();
    const username = $("ssStudentUsername").value
      .trim()
      .toLowerCase();

    const password = $("ssStudentPassword").value;
    const grade = $("ssStudentGrade").value;

    if (!displayName || !username || !password) {
      notify("Em hãy nhập đầy đủ thông tin.", "error");
      return;
    }

    if (!/^[a-z0-9._-]{3,20}$/.test(username)) {
      notify(
        "Tên đăng nhập không đúng định dạng.",
        "error"
      );
      return;
    }

    if (password.length < 6) {
      notify(
        "Mật khẩu phải có ít nhất 6 ký tự.",
        "error"
      );
      return;
    }

    button.disabled = true;
    button.textContent = "Đang tạo tài khoản...";

    try {
      const result = await api("create", {
        displayName,
        username,
        password,
        grade
      });

      $("ssStudentName").value = "";
      $("ssStudentUsername").value = "";
      $("ssStudentPassword").value = "";

      notify(
        `Đã tạo tài khoản ${result.student.username}.`,
        "success"
      );

      await loadStudents();

    } catch (error) {
      console.error(error);
      notify(error.message, "error");

    } finally {
      button.disabled = false;
      button.textContent = "＋ Tạo tài khoản";
    }
  }

  async function loadStudents() {
    if (!isAdmin || loading) return;

    loading = true;

    const list = $("ssStudentList");

    if (list) {
      list.innerHTML = `
        <p style="padding:15px;color:#64748b">
          Đang tải danh sách học sinh...
        </p>
      `;
    }

    try {
      const result = await api("list");

      students = Array.isArray(result.students)
        ? result.students
        : [];

      renderStudents();

    } catch (error) {
      console.error(error);

      if (list) {
        list.innerHTML = `
          <p style="
            padding:15px;
            color:#991b1b;
            background:#fee2e2;
            border-radius:10px;
          ">
            ${escapeHTML(error.message)}
          </p>
        `;
      }

    } finally {
      loading = false;
    }
  }

  function renderStudents() {
    const list = $("ssStudentList");
    const count = $("ssStudentCount");

    if (!list) return;

    const search = (
      $("ssStudentSearch")?.value || ""
    ).trim().toLowerCase();

    const filtered = students.filter(student => {
      const text = [
        student.displayName,
        student.username,
        student.grade
      ].join(" ").toLowerCase();

      return text.includes(search);
    });

    if (count) {
      count.textContent =
        `Hiển thị ${filtered.length}/${students.length} học sinh`;
    }

    if (!filtered.length) {
      list.innerHTML = `
        <div style="
          padding:25px;
          text-align:center;
          color:#64748b;
          border:1px dashed #cbd5e1;
          border-radius:12px;
        ">
          Chưa có học sinh phù hợp.
        </div>
      `;
      return;
    }

    const rows = filtered.map((student, index) => `
      <tr style="border-bottom:1px solid #e2e8f0">

        <td style="padding:12px">
          ${index + 1}
        </td>

        <td style="padding:12px;min-width:150px">
          <strong>
            ${escapeHTML(student.displayName)}
          </strong>
        </td>

        <td style="padding:12px">
          ${escapeHTML(student.username)}
        </td>

        <td style="padding:12px">
          Lớp ${escapeHTML(student.grade)}
        </td>

        <td style="padding:12px">
          <span style="
            padding:5px 9px;
            border-radius:20px;
            font-size:12px;
            font-weight:800;
            background:${student.active ? "#dcfce7" : "#fee2e2"};
            color:${student.active ? "#166534" : "#991b1b"};
          ">
            ${student.active ? "Đang hoạt động" : "Đã khóa"}
          </span>
        </td>

        <td style="padding:12px">
          <div style="
            display:flex;
            flex-wrap:wrap;
            gap:6px;
            min-width:190px;
          ">

            <button
              type="button"
              data-action="status"
              data-uid="${escapeHTML(student.uid)}"
              data-active="${student.active ? "false" : "true"}"
              style="${buttonStyle(
                student.active ? "#dc2626" : "#059669"
              )}">
              ${student.active ? "Khóa" : "Mở khóa"}
            </button>

            <button
              type="button"
              data-action="password"
              data-uid="${escapeHTML(student.uid)}"
              style="${buttonStyle("#2563eb")}">
              Đổi mật khẩu
            </button>

          </div>
        </td>

      </tr>
    `).join("");

    list.innerHTML = `
      <table style="
        width:100%;
        min-width:720px;
        border-collapse:collapse;
        background:white;
        font-size:13px;
        text-align:left;
      ">

        <thead>
          <tr style="
            background:#ccfbf1;
            color:#115e59;
          ">
            <th style="padding:12px">STT</th>
            <th style="padding:12px">Họ và tên</th>
            <th style="padding:12px">Tên đăng nhập</th>
            <th style="padding:12px">Lớp</th>
            <th style="padding:12px">Trạng thái</th>
            <th style="padding:12px">Thao tác</th>
          </tr>
        </thead>

        <tbody>${rows}</tbody>

      </table>
    `;

    list.querySelectorAll("[data-action]").forEach(button => {
      button.addEventListener("click", async () => {
        const uid = button.dataset.uid;
        const action = button.dataset.action;

        if (action === "status") {
          await changeStatus(
            uid,
            button.dataset.active === "true"
          );
        }

        if (action === "password") {
          await resetPassword(uid);
        }
      });
    });
  }

  async function changeStatus(uid, active) {
    const student = students.find(item => item.uid === uid);

    if (!student) return;

    const actionText = active ? "mở khóa" : "khóa";

    if (!confirm(
      `Em có chắc muốn ${actionText} tài khoản "${student.username}" không?`
    )) {
      return;
    }

    try {
      await api("setStatus", {
        uid,
        active
      });

      notify(
        active
          ? "Đã mở khóa tài khoản."
          : "Đã khóa tài khoản.",
        "success"
      );

      await loadStudents();

    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  }

  async function resetPassword(uid) {
    const student = students.find(item => item.uid === uid);

    if (!student) return;

    const password = prompt(
      `Nhập mật khẩu mới cho ${student.username} (ít nhất 6 ký tự):`
    );

    if (password === null) return;

    if (password.length < 6) {
      notify("Mật khẩu phải có ít nhất 6 ký tự.", "error");
      return;
    }

    try {
      await api("resetPassword", {
        uid,
        password
      });

      notify("Đã đổi mật khẩu học sinh.", "success");

    } catch (error) {
      console.error(error);
      notify(error.message, "error");
    }
  }

  async function checkAdmin(user) {
    currentUser = user || null;
    isAdmin = false;

    if (!user) {
      removeButton();
      return;
    }

    try {
      const adminDoc = await db
        .collection("admins")
        .doc(user.uid)
        .get();

      isAdmin = adminDoc.exists;

      if (isAdmin) {
        createButton();
      } else {
        removeButton();
      }

    } catch (error) {
      console.error(
        "Student Admin authentication error:",
        error
      );

      isAdmin = false;
      removeButton();
    }
  }

  window.StudyStudentAdmin = {
    open: openPanel,
    close: closePanel,
    loadStudents,
    get isAdmin() { return isAdmin; }
  };

  auth.onAuthStateChanged(checkAdmin);

  console.log(
    "Study Studio Student Admin initialized."
  );
})();
