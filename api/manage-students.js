"use strict";

const admin = require("firebase-admin");

const STUDENT_EMAIL_DOMAIN =
  "students.studystudio-999a2.firebaseapp.com";

const PROFILE_COLLECTION = "profiles";
const ADMIN_COLLECTION = "admins";

function getFirebaseAdmin() {
  if (admin.apps.length) return admin;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (!raw) {
    throw new Error("Missing Firebase service account.");
  }

  const serviceAccount = JSON.parse(raw);

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  return admin;
}

function send(res, status, data) {
  return res.status(status).json(data);
}

function clean(value) {
  return String(value ?? "").trim();
}

function normalizeUsername(value) {
  return clean(value).toLowerCase();
}

function validUsername(username) {
  return /^[a-z0-9._-]{3,20}$/.test(username);
}

function validPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 6 &&
    password.length <= 128
  );
}

function validGrade(grade) {
  return ["4", "9"].includes(String(grade));
}

function studentEmail(username) {
  return `${username}@${STUDENT_EMAIL_DOMAIN}`;
}

async function verifyAdmin(req, firebase) {
  const authorization = req.headers.authorization || "";

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    const error = new Error("Bạn cần đăng nhập.");
    error.status = 401;
    throw error;
  }

  const decoded = await firebase
    .auth()
    .verifyIdToken(token);

  const uid = decoded.uid;

  const adminDoc = await firebase
    .firestore()
    .collection(ADMIN_COLLECTION)
    .doc(uid)
    .get();

  if (!adminDoc.exists) {
    const error = new Error(
      "Tài khoản không có quyền quản trị."
    );

    error.status = 403;
    throw error;
  }

  return {
    uid,
    decoded
  };
}

function publicProfile(doc) {
  const data = doc.data() || {};

  return {
    uid: doc.id,
    username: data.username || "",
    displayName: data.displayName || "",
    grade: String(data.grade || ""),
    role: data.role || "student",
    active: data.active !== false,
    createdAt: data.createdAt?.toDate
      ? data.createdAt.toDate().toISOString()
      : null
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return send(res, 405, {
      success: false,
      message: "Method not allowed."
    });
  }

  try {
    const firebase = getFirebaseAdmin();

    const { uid: adminUid } = await verifyAdmin(
      req,
      firebase
    );

    const db = firebase.firestore();
    const auth = firebase.auth();

    const body = req.body || {};
    const action = clean(body.action);

    /* ================================================
       1. LIST STUDENTS
    ================================================ */

    if (action === "list") {
      const snapshot = await db
        .collection(PROFILE_COLLECTION)
        .where("role", "==", "student")
        .limit(500)
        .get();

      const students = snapshot.docs
        .map(publicProfile)
        .sort((a, b) =>
          a.displayName.localeCompare(
            b.displayName,
            "vi"
          )
        );

      return send(res, 200, {
        success: true,
        students
      });
    }

    /* ================================================
       2. CREATE STUDENT
    ================================================ */

    if (action === "create") {
      const username = normalizeUsername(body.username);
      const displayName = clean(body.displayName);
      const password = body.password;
      const grade = String(body.grade || "");

      if (!validUsername(username)) {
        return send(res, 400, {
          success: false,
          message:
            "Tên đăng nhập phải dài 3–20 ký tự, chỉ gồm chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang."
        });
      }

      if (displayName.length < 2 || displayName.length > 80) {
        return send(res, 400, {
          success: false,
          message: "Tên học sinh phải từ 2 đến 80 ký tự."
        });
      }

      if (!validPassword(password)) {
        return send(res, 400, {
          success: false,
          message: "Mật khẩu phải từ 6 đến 128 ký tự."
        });
      }

      if (!validGrade(grade)) {
        return send(res, 400, {
          success: false,
          message: "Khối lớp không hợp lệ."
        });
      }

      const email = studentEmail(username);

      try {
        await auth.getUserByEmail(email);

        return send(res, 409, {
          success: false,
          message: "Tên đăng nhập này đã tồn tại."
        });

      } catch (error) {
        if (error.code !== "auth/user-not-found") {
          throw error;
        }
      }

      let createdUser = null;

      try {
        createdUser = await auth.createUser({
          email,
          password,
          displayName,
          disabled: false
        });

        await auth.setCustomUserClaims(
          createdUser.uid,
          {
            role: "student",
            grade
          }
        );

        await db
          .collection(PROFILE_COLLECTION)
          .doc(createdUser.uid)
          .set({
            uid: createdUser.uid,
            username,
            displayName,
            grade,
            role: "student",
            active: true,
            createdBy: adminUid,
            createdAt:
              admin.firestore.FieldValue.serverTimestamp(),
            updatedAt:
              admin.firestore.FieldValue.serverTimestamp()
          });

      } catch (error) {
        if (createdUser) {
          try {
            await auth.deleteUser(createdUser.uid);
          } catch (rollbackError) {
            console.error(
              "Student creation rollback failed:",
              rollbackError
            );
          }
        }

        throw error;
      }

      return send(res, 201, {
        success: true,
        message: "Đã tạo tài khoản học sinh.",
        student: {
          uid: createdUser.uid,
          username,
          displayName,
          grade,
          active: true
        }
      });
    }

    /* ================================================
       3. ENABLE / DISABLE STUDENT
    ================================================ */

    if (action === "setStatus") {
      const studentUid = clean(body.uid);
      const active = body.active;

      if (!studentUid || typeof active !== "boolean") {
        return send(res, 400, {
          success: false,
          message: "Thông tin trạng thái không hợp lệ."
        });
      }

      const profileRef = db
        .collection(PROFILE_COLLECTION)
        .doc(studentUid);

      const profileSnap = await profileRef.get();

      if (
        !profileSnap.exists ||
        profileSnap.data()?.role !== "student"
      ) {
        return send(res, 404, {
          success: false,
          message: "Không tìm thấy học sinh."
        });
      }

      await auth.updateUser(studentUid, {
        disabled: !active
      });

      await profileRef.update({
        active,
        updatedAt:
          admin.firestore.FieldValue.serverTimestamp(),
        updatedBy: adminUid
      });

      return send(res, 200, {
        success: true,
        message: active
          ? "Đã mở khóa tài khoản."
          : "Đã khóa tài khoản."
      });
    }

    /* ================================================
       4. RESET STUDENT PASSWORD
    ================================================ */

    if (action === "resetPassword") {
      const studentUid = clean(body.uid);
      const newPassword = body.password;

      if (!studentUid || !validPassword(newPassword)) {
        return send(res, 400, {
          success: false,
          message: "Mật khẩu mới phải từ 6 đến 128 ký tự."
        });
      }

      const profileRef = db
        .collection(PROFILE_COLLECTION)
        .doc(studentUid);

      const profileSnap = await profileRef.get();

      if (
        !profileSnap.exists ||
        profileSnap.data()?.role !== "student"
      ) {
        return send(res, 404, {
          success: false,
          message: "Không tìm thấy học sinh."
        });
      }

      await auth.updateUser(studentUid, {
        password: newPassword
      });

      await profileRef.update({
        updatedAt:
          admin.firestore.FieldValue.serverTimestamp(),
        updatedBy: adminUid
      });

      return send(res, 200, {
        success: true,
        message: "Đã đổi mật khẩu học sinh."
      });
    }

    return send(res, 400, {
      success: false,
      message: "Thao tác không hợp lệ."
    });

  } catch (error) {
    console.error(
      "Manage students API error:",
      error
    );

    const status = Number(error.status) || 500;

    return send(res, status, {
      success: false,
      message:
        status < 500
          ? error.message
          : "Máy chủ chưa thể xử lý yêu cầu. Vui lòng thử lại."
    });
  }
};
