
/* =====================================================
   STUDY STUDIO - AUTHENTICATION & ADMIN
===================================================== */

"use strict";

(() => {
  const auth = window.studyAuth;
  const db = window.studyDB;

  if (!auth || !db) {
    console.error("Firebase chưa được khởi tạo.");
    return;
  }

  let currentUser = null;
  let currentIsAdmin = false;

  const style = document.createElement("style");
  style.textContent = `
    .ss-account-btn {
      padding: 10px 16px;
      border-radius: 14px;
      background: #7564d8;
      color: white;
      font-size: 13px;
      font-weight: 800;
    }

    .ss-modal {
      position: fixed;
      inset: 0;
      z-index: 300;
      background: #17142b99;
      backdrop-filter: blur(8px);
      display: grid;
      place-items: center;
      padding: 16px;
    }

    .ss-panel {
      width: 100%;
      max-width: 440px;
      background: white;
      padding: 28px;
      border-radius: 26px;
      box-shadow: 0 20px 60px #0002;
    }

    .ss-input {
      width: 100%;
      padding: 13px 15px;
      border: 1px solid #e5e1f0;
      border-radius: 13px;
      outline: none;
      margin-top: 7px;
      margin-bottom: 15px;
      font-size: 14px;
    }

    .ss-input:focus {
      border-color: #7564d8;
      box-shadow: 0 0 0 3px #7564d822;
    }

    .ss-primary {
      width: 100%;
      padding: 13px;
      background: #7564d8;
      color: white;
      border-radius: 13px;
      font-weight: 800;
    }

    .ss-secondary {
      padding: 10px 14px;
      background: #f2effb;
      color: #6753c6;
      border-radius: 12px;
      font-weight: 700;
    }

    .ss-admin-card {
      padding: 18px;
      background: #f7f5ff;
      border: 1px solid #e9e3ff;
      border-radius: 17px;
    }
  `;
  document.head.appendChild(style);

  // Tạo nút tài khoản trên trang chủ
  const header = document.querySelector("#studyHome header");

  if (header) {
    const accountArea = document.createElement("div");
    accountArea.id = "ssAccountArea";
    accountArea.className = "flex items-center gap-2 flex-wrap";
    header.appendChild(accountArea);
  }

  // Tạo giao diện modal
  const modal = document.createElement("div");
  modal.id = "ssAuthModal";
  modal.className = "ss-modal hidden";

  modal.innerHTML = `
    <div class="ss-panel">
      <div class="flex items-center justify-between mb-5">
        <div>
          <div class="text-xs font-extrabold tracking-widest text-violet-500">
            STUDY STUDIO
          </div>
          <h2 class="text-2xl font-extrabold mt-1">
            Tài khoản
          </h2>
        </div>
        <button id="ssCloseAuth"
          class="bg-slate-100 rounded-xl px-3 py-2 font-bold">
          ✕
        </button>
      </div>

      <div id="ssAuthForms">
        <div class="grid grid-cols-2 gap-2 mb-5">
          <button id="ssLoginTab" class="ss-secondary">
            Đăng nhập
          </button>
          <button id="ssRegisterTab" class="ss-secondary">
            Đăng ký
          </button>
        </div>

        <form id="ssLoginForm">
          <label class="text-sm font-bold">Email</label>
          <input id="ssLoginEmail" type="email"
            class="ss-input" required
            placeholder="Nhập email">

          <label class="text-sm font-bold">Mật khẩu</label>
          <input id="ssLoginPassword" type="password"
            class="ss-input" required
            placeholder="Nhập mật khẩu">

          <button class="ss-primary" type="submit">
            Đăng nhập
          </button>
        </form>

        <form id="ssRegisterForm" class="hidden">
          <label class="text-sm font-bold">Tên hiển thị</label>
          <input id="ssRegisterName" type="text"
            class="ss-input" required
            maxlength="50"
            placeholder="Tên của em">

          <label class="text-sm font-bold">Email</label>
          <input id="ssRegisterEmail" type="email"
            class="ss-input" required
            placeholder="Email của em">

          <label class="text-sm font-bold">Mật khẩu</label>
          <input id="ssRegisterPassword" type="password"
            class="ss-input" required minlength="6"
            placeholder="Ít nhất 6 ký tự">

          <button class="ss-primary" type="submit">
            Tạo tài khoản
          </button>
        </form>
      </div>

      <div id="ssAuthMessage"
        class="text-sm text-rose-500 mt-4"></div>
    </div>
  `;

  document.body.appendChild(modal);

  // Tạo Admin Dashboard
  const dashboard = document.createElement("div");
  dashboard.id = "ssAdminDashboard";
  dashboard.className = "ss-modal hidden";

  dashboard.innerHTML = `
    <div class="bg-white rounded-3xl p-6 sm:p-8
      w-full max-w-3xl max-h-[90vh] overflow-y-auto">

      <div class="flex justify-between items-center gap-3 mb-7">
        <div>
          <div class="text-xs font-extrabold tracking-widest text-violet-500">
            STUDY STUDIO
          </div>
          <h2 class="text-2xl font-extrabold text-slate-800">
            Admin Dashboard
          </h2>
          <p class="text-sm text-slate-500 mt-1">
            Trung tâm quản trị hệ thống
          </p>
        </div>

        <button id="ssCloseDashboard"
          class="bg-slate-100 rounded-xl px-4 py-2 font-bold">
          Đóng ✕
        </button>
      </div>

      <div class="rounded-2xl p-5 mb-5"
        style="background:linear-gradient(120deg,#30275f,#7564d8,#46a99b);color:white">
        <div class="text-xs font-bold opacity-80">
          QUẢN TRỊ VIÊN
        </div>
        <div id="ssAdminEmail"
          class="text-lg font-extrabold mt-2"></div>
        <div class="text-xs mt-2 opacity-80">
          Quyền quản trị được xác minh bằng Firestore.
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div class="ss-admin-card">
          <div class="text-3xl mb-3">📚</div>
          <h3 class="font-extrabold text-lg">Ngân hàng đề</h3>
          <p class="text-sm text-slate-500 mt-2">
            Khu vực quản lý câu hỏi các môn học.
          </p>
          <div class="text-xs text-violet-600 font-bold mt-3">
            Sẽ kết nối chức năng quản lý ở bước tiếp theo.
          </div>
        </div>

        <div class="ss-admin-card">
          <div class="text-3xl mb-3">👥</div>
          <h3 class="font-extrabold text-lg">Tài khoản</h3>
          <p class="text-sm text-slate-500 mt-2">
            Quản lý hồ sơ người học.
          </p>
          <div class="text-xs text-violet-600 font-bold mt-3">
            Firestore Authentication
          </div>
        </div>

        <div class="ss-admin-card">
          <div class="text-3xl mb-3">📝</div>
          <h3 class="font-extrabold text-lg">Bài tự luận</h3>
          <p class="text-sm text-slate-500 mt-2">
            Khu vực xem và chấm bài tự luận.
          </p>
        </div>

        <div class="ss-admin-card">
          <div class="text-3xl mb-3">📊</div>
          <h3 class="font-extrabold text-lg">Thống kê</h3>
          <p class="text-sm text-slate-500 mt-2">
            Theo dõi hoạt động học tập.
          </p>
        </div>
      </div>

      <div class="mt-6 p-4 rounded-2xl bg-amber-50 text-amber-800 text-sm">
        Lưu ý: Chỉ tài khoản có document trong collection
        <b>admins</b> mới được xác nhận là Admin.
      </div>
    </div>
  `;

  document.body.appendChild(dashboard);

  function showAuthMessage(message, success = false) {
    const box = document.getElementById("ssAuthMessage");
    box.textContent = message;
    box.className = success
      ? "text-sm text-emerald-600 mt-4"
      : "text-sm text-rose-500 mt-4";
  }

  function openAuth() {
    modal.classList.remove("hidden");
  }

  function closeAuth() {
    modal.classList.add("hidden");
  }

  function switchForm(mode) {
    const login = document.getElementById("ssLoginForm");
    const register = document.getElementById("ssRegisterForm");

    login.classList.toggle("hidden", mode !== "login");
    register.classList.toggle("hidden", mode !== "register");

    showAuthMessage("");

    document.getElementById("ssLoginTab").style.background =
      mode === "login" ? "#e8e2ff" : "#f2effb";

    document.getElementById("ssRegisterTab").style.background =
      mode === "register" ? "#e8e2ff" : "#f2effb";
  }

  function updateAccountArea() {
    const area = document.getElementById("ssAccountArea");
    if (!area) return;

    area.innerHTML = "";

    if (!currentUser) {
      const button = document.createElement("button");
      button.className = "ss-account-btn";
      button.textContent = "Đăng nhập";
      button.onclick = openAuth;
      area.appendChild(button);
      return;
    }

    const userLabel = document.createElement("span");
    userLabel.className =
      "text-xs font-bold text-slate-600 bg-white rounded-xl px-3 py-2";
    userLabel.textContent = currentUser.email || "Tài khoản";
    area.appendChild(userLabel);

    if (currentIsAdmin) {
      const adminButton = document.createElement("button");
      adminButton.className = "ss-account-btn";
      adminButton.textContent = "⚙ Admin";
      adminButton.onclick = () => {
        document.getElementById("ssAdminEmail").textContent =
          currentUser.email || "";
        dashboard.classList.remove("hidden");
      };
      area.appendChild(adminButton);
    }

    const logoutButton = document.createElement("button");
    logoutButton.className = "ss-secondary";
    logoutButton.textContent = "Đăng xuất";
    logoutButton.onclick = async () => {
      await auth.signOut();
      showMessage("Đã đăng xuất.");
    };
    area.appendChild(logoutButton);
  }

  function showMessage(message) {
    if (typeof window.showToast === "function") {
      window.showToast(message);
    } else {
      alert(message);
    }
  }

  // Đăng nhập
  document.getElementById("ssLoginForm")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const email = document.getElementById("ssLoginEmail").value.trim();
      const password =
        document.getElementById("ssLoginPassword").value;

      try {
        showAuthMessage("Đang đăng nhập...", true);

        await auth.signInWithEmailAndPassword(email, password);

        closeAuth();
        showMessage("Đăng nhập thành công!");
      } catch (error) {
        showAuthMessage(getFriendlyError(error));
      }
    });

  // Đăng ký
  document.getElementById("ssRegisterForm")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const name =
        document.getElementById("ssRegisterName").value.trim();

      const email =
        document.getElementById("ssRegisterEmail").value.trim();

      const password =
        document.getElementById("ssRegisterPassword").value;

      try {
        showAuthMessage("Đang tạo tài khoản...", true);

        const credential =
          await auth.createUserWithEmailAndPassword(email, password);

        await db.collection("profiles")
          .doc(credential.user.uid)
          .set({
            displayName: name,
            email: email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });

        closeAuth();
        showMessage("Tạo tài khoản thành công!");
      } catch (error) {
        showAuthMessage(getFriendlyError(error));
      }
    });

  function getFriendlyError(error) {
    const messages = {
      "auth/email-already-in-use": "Email này đã được đăng ký.",
      "auth/invalid-email": "Địa chỉ email không hợp lệ.",
      "auth/weak-password": "Mật khẩu cần ít nhất 6 ký tự.",
      "auth/user-not-found": "Không tìm thấy tài khoản.",
      "auth/wrong-password": "Mật khẩu không chính xác.",
      "auth/invalid-credential": "Email hoặc mật khẩu không chính xác.",
      "auth/too-many-requests": "Thử lại sau ít phút nhé.",
      "permission-denied": "Firestore chưa cho phép thao tác này."
    };

    return messages[error.code] ||
      error.message ||
      "Đã xảy ra lỗi. Em thử lại nhé.";
  }

  // Nút và sự kiện giao diện
  document.getElementById("ssCloseAuth").onclick = closeAuth;
  document.getElementById("ssLoginTab").onclick =
    () => switchForm("login");
  document.getElementById("ssRegisterTab").onclick =
    () => switchForm("register");

  document.getElementById("ssCloseDashboard").onclick =
    () => dashboard.classList.add("hidden");

  modal.addEventListener("click", event => {
    if (event.target === modal) closeAuth();
  });

  dashboard.addEventListener("click", event => {
    if (event.target === dashboard) {
      dashboard.classList.add("hidden");
    }
  });

  // Theo dõi trạng thái đăng nhập và xác minh Admin
  auth.onAuthStateChanged(async user => {
    currentUser = user;
    currentIsAdmin = false;

    if (user) {
      try {
        const adminDoc = await db.collection("admins")
          .doc(user.uid)
          .get();

        currentIsAdmin = adminDoc.exists;

        const profileRef = db.collection("profiles").doc(user.uid);
        const profileDoc = await profileRef.get();

        if (!profileDoc.exists) {
          await profileRef.set({
            displayName: user.displayName || "",
            email: user.email || "",
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        }
      } catch (error) {
        console.error("Không thể xác minh tài khoản:", error);
        currentIsAdmin = false;
      }
    }

    updateAccountArea();

    if (currentIsAdmin) {
      console.log("Study Studio: Admin verified.");
    }
  });

  switchForm("login");
})();
