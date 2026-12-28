
/* =========================================================
   STUDY STUDIO — AUTHENTICATION
   Version 3.0

   - Student login: username + password
   - Admin login: email + password
   - Disable public registration
   - Verify admin using admins/{uid}
   - Read student profile
========================================================= */

"use strict";

(() => {
  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) {
    console.error("Study Studio: Firebase chưa sẵn sàng.");
    return;
  }

  const $ = id => document.getElementById(id);

  const STUDENT_EMAIL_DOMAIN =
    "students.studystudio-999a2.firebaseapp.com";

  let currentUser = null;
  let currentProfile = null;
  let currentIsAdmin = false;
  let authReady = false;

  /* =======================================================
     CSS
  ======================================================= */

  const style = document.createElement("style");

  style.textContent = `
    .ss-account-area {
      display:flex;
      align-items:center;
      justify-content:flex-end;
      gap:8px;
      flex-wrap:wrap;
    }

    .ss-account-btn {
      padding:10px 16px;
      border:0;
      border-radius:14px;
      background:#7564d8;
      color:white;
      font-size:13px;
      font-weight:800;
      cursor:pointer;
    }

    .ss-user-label {
      max-width:230px;
      overflow:hidden;
      text-overflow:ellipsis;
      white-space:nowrap;
      padding:10px 13px;
      border-radius:12px;
      background:white;
      color:#475569;
      font-size:12px;
      font-weight:700;
    }

    .ss-auth-modal {
      position:fixed;
      inset:0;
      z-index:100000;
      display:grid;
      place-items:center;
      padding:16px;
      background:#17142b99;
      backdrop-filter:blur(8px);
    }

    .ss-auth-modal.hidden {
      display:none !important;
    }

    .ss-auth-panel {
      width:100%;
      max-width:430px;
      max-height:90vh;
      overflow:auto;
      padding:26px;
      border-radius:25px;
      background:white;
      box-shadow:0 20px 60px #0002;
    }

    .ss-auth-input {
      width:100%;
      box-sizing:border-box;
      margin:7px 0 15px;
      padding:13px 15px;
      border:1px solid #e5e1f0;
      border-radius:13px;
      outline:none;
      font:inherit;
    }

    .ss-auth-input:focus {
      border-color:#7564d8;
      box-shadow:0 0 0 3px #7564d822;
    }

    .ss-auth-primary {
      width:100%;
      padding:13px;
      border:0;
      border-radius:13px;
      background:#7564d8;
      color:white;
      font-weight:800;
      cursor:pointer;
    }

    .ss-auth-primary:disabled {
      opacity:.6;
      cursor:not-allowed;
    }

    .ss-auth-message {
      min-height:20px;
      margin-top:12px;
      font-size:13px;
      line-height:1.5;
    }
  `;

  document.head.appendChild(style);

  /* =======================================================
     ACCOUNT AREA
  ======================================================= */

  function createAccountArea() {
    let area = $("ssAccountArea");

    if (area) return area;

    area = document.createElement("div");
    area.id = "ssAccountArea";
    area.className = "ss-account-area";

    const header = document.querySelector("#studyHome header");
    const home = $("studyHome");

    if (header) {
      header.appendChild(area);
    } else if (home) {
      area.style.marginBottom = "16px";
      home.prepend(area);
    }

    return area;
  }

  const accountArea = createAccountArea();

  /* =======================================================
     LOGIN MODAL
  ======================================================= */

  let modal = $("ssAuthModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "ssAuthModal";
    modal.className = "ss-auth-modal hidden";

    modal.innerHTML = `
      <div class="ss-auth-panel">

        <div style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          margin-bottom:22px;
        ">
          <div>
            <div style="
              color:#7564d8;
              font-size:11px;
              font-weight:900;
              letter-spacing:2px;
            ">
              STUDY STUDIO
            </div>

            <h2 style="
              margin:5px 0 0;
              color:#1e293b;
              font-size:24px;
              font-weight:900;
            ">
              Đăng nhập
            </h2>
          </div>

          <button
            type="button"
            id="ssCloseAuth"
            style="
              border:0;
              border-radius:12px;
              padding:9px 13px;
              background:#f1f5f9;
              font-weight:800;
              cursor:pointer;
            "
          >✕</button>
        </div>

        <form id="ssLoginForm">

          <label
            for="ssLoginEmail"
            style="font-size:13px;font-weight:800"
          >
            Tên đăng nhập hoặc email giáo viên
          </label>

          <input
            id="ssLoginEmail"
            class="ss-auth-input"
            type="text"
            required
            autocomplete="username"
            placeholder="Nhập username"
          >

          <label
            for="ssLoginPassword"
            style="font-size:13px;font-weight:800"
          >
            Mật khẩu
          </label>

          <input
            id="ssLoginPassword"
            class="ss-auth-input"
            type="password"
            required
            minlength="6"
            autocomplete="current-password"
            placeholder="Nhập mật khẩu"
          >

          <button
            id="ssLoginButton"
            class="ss-auth-primary"
            type="submit"
          >
            Đăng nhập
          </button>

        </form>

        <div
          id="ssAuthMessage"
          class="ss-auth-message"
          role="status"
          aria-live="polite"
        ></div>

        <p style="
          margin:17px 0 0;
          color:#64748b;
          font-size:12px;
          line-height:1.6;
        ">
          Tài khoản học sinh được giáo viên cấp.
          Nếu chưa có tài khoản, hãy liên hệ giáo viên.
        </p>

      </div>
    `;

    document.body.appendChild(modal);
  }

  /* =======================================================
     HELPERS
  ======================================================= */

  function showMessage(message, success = false) {
    const box = $("ssAuthMessage");
    if (!box) return;

    box.textContent = message;
    box.style.color = success ? "#059669" : "#e11d48";
  }

  function openAuth() {
    modal.classList.remove("hidden");
    showMessage("");
    $("ssLoginEmail")?.focus();
  }

  function closeAuth() {
    modal.classList.add("hidden");
  }

  function getLoginEmail(value) {
    const input = String(value || "").trim();

    // Giáo viên/Admin vẫn dùng email thật.
    if (input.includes("@")) {
      return input.toLowerCase();
    }

    // Học sinh dùng username.
    const username = input.toLowerCase();

    if (!/^[a-z0-9._-]{3,20}$/.test(username)) {
      throw new Error(
        "Username phải dài 3–20 ký tự và chỉ gồm chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang."
      );
    }

    return `${username}@${STUDENT_EMAIL_DOMAIN}`;
  }

  function friendlyError(error) {
    const messages = {
      "auth/user-not-found": "Không tìm thấy tài khoản.",
      "auth/wrong-password": "Mật khẩu không chính xác.",
      "auth/invalid-credential": "Username/email hoặc mật khẩu không chính xác.",
      "auth/too-many-requests": "Em thử lại sau ít phút nhé.",
      "auth/network-request-failed": "Không thể kết nối mạng.",
      "auth/user-disabled": "Tài khoản này đã bị khóa."
    };

    return messages[error.code] ||
      error.message ||
      "Đã xảy ra lỗi. Vui lòng thử lại.";
  }

  /* =======================================================
     ACCOUNT UI
  ======================================================= */

  function updateAccountArea() {
    if (!accountArea) return;

    accountArea.innerHTML = "";

    if (!currentUser) {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "ss-account-btn";
      button.textContent = "Đăng nhập";
      button.addEventListener("click", openAuth);

      accountArea.appendChild(button);
      return;
    }

    const label = document.createElement("span");
    label.className = "ss-user-label";

    label.textContent =
      currentProfile?.displayName ||
      currentUser.displayName ||
      currentProfile?.username ||
      currentUser.email ||
      "Tài khoản";

    accountArea.appendChild(label);

    if (currentIsAdmin) {
      const adminButton = document.createElement("button");

      adminButton.type = "button";
      adminButton.className = "ss-account-btn";
      adminButton.textContent = "⚙️ Quản trị";

      adminButton.addEventListener("click", () => {
        if (window.StudyAdmin?.open) {
          window.StudyAdmin.open();
        } else {
          alert("Bảng quản trị chưa sẵn sàng.");
        }
      });

      accountArea.appendChild(adminButton);
    }

    const logoutButton = document.createElement("button");

    logoutButton.type = "button";
    logoutButton.className = "ss-account-btn";
    logoutButton.style.background = "#64748b";
    logoutButton.textContent = "Đăng xuất";

    logoutButton.addEventListener("click", async () => {
      try {
        await auth.signOut();
      } catch (error) {
        alert(friendlyError(error));
      }
    });

    accountArea.appendChild(logoutButton);
  }

  /* =======================================================
     LOGIN
  ======================================================= */

  $("ssLoginForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("ssLoginButton");
    const usernameOrEmail = $("ssLoginEmail")?.value;
    const password = $("ssLoginPassword")?.value || "";

    try {
      button.disabled = true;
      button.textContent = "Đang đăng nhập...";

      showMessage("Đang xác thực tài khoản...", true);

      const email = getLoginEmail(usernameOrEmail);

      await auth.signInWithEmailAndPassword(email, password);

      closeAuth();

    } catch (error) {
      showMessage(friendlyError(error));
    } finally {
      button.disabled = false;
      button.textContent = "Đăng nhập";
    }
  });

  $("ssCloseAuth")?.addEventListener("click", closeAuth);

  modal.addEventListener("click", event => {
    if (event.target === modal) closeAuth();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeAuth();
  });

  /* =======================================================
     AUTH STATE
  ======================================================= */

  auth.onAuthStateChanged(async user => {
    currentUser = user || null;
    currentProfile = null;
    currentIsAdmin = false;
    authReady = false;

    updateAccountArea();

    if (user) {
      try {
        const [adminDoc, profileDoc] = await Promise.all([
          db.collection("admins").doc(user.uid).get(),
          db.collection("profiles").doc(user.uid).get()
        ]);

        currentIsAdmin = adminDoc.exists;
        currentProfile = profileDoc.exists
          ? profileDoc.data()
          : null;

        console.log(
          currentIsAdmin
            ? "Study Studio: Admin verified."
            : "Study Studio: User authenticated."
        );

      } catch (error) {
        console.error("Auth profile error:", error);
        currentIsAdmin = false;
      }
    }

    authReady = true;

    window.StudySession = {
      get user() {
        return currentUser;
      },
      get profile() {
        return currentProfile;
      },
      get isAdmin() {
        return currentIsAdmin;
      },
      get ready() {
        return authReady;
      }
    };

    updateAccountArea();

    window.dispatchEvent(
      new CustomEvent("study-session-ready", {
        detail: {
          user,
          profile: currentProfile,
          isAdmin: currentIsAdmin
        }
      })
    );
  });

  // Không cho đăng ký công khai qua form cũ nếu còn trong HTML.
  $("ssRegisterTab")?.remove();
  $("ssRegisterForm")?.remove();

  console.log("Study Studio Authentication v3.0 ready.");
})();
