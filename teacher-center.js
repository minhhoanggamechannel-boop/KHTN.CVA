STUDY STUDIO — TEACHER CENTER
BẢN SỬA LỖI CÚ PHÁP TRONG teacher-center.js

LƯU Ý:
Đây là phần thay thế chính xác cho khu vực CREATE STUDENT bị lỗi,
không phải toàn bộ teacher-center.js. Giữ nguyên tất cả các phần còn lại,
đặc biệt là LOAD SUBMITTED ATTEMPTS, OPEN ONE ATTEMPT, GRADING SCREEN,
ANALYZE, SAVE PRIVATE REVIEW và PUBLISH RESULT.

CÁCH SỬA:
1. Trong teacher-center.js, tìm dòng:
   async function createStudent(event) {

2. Thay toàn bộ phần từ dòng đó cho đến ngay trước comment:
   /* =======================================================
      LOAD SUBMITTED ATTEMPTS
   ======================================================= */

   bằng đoạn code bên dưới.

3. Không giữ lại đoạn $("ssCreatedStudentResult").innerHTML ... thứ hai
   nằm ngoài hàm createStudent. Đó là đoạn bị lặp và làm hỏng cú pháp.

ĐOẠN CODE ĐÃ SỬA:

  async function createStudent(event) {
    event.preventDefault();

    const button = $("ssCreateStudentSubmit");
    const resultBox = $("ssCreatedStudentResult");

    const displayName = $("ssNewStudentName").value.trim();
    const username = $("ssNewStudentUsername").value.trim().toLowerCase();
    const password = $("ssNewStudentPassword").value;
    const grade = $("ssNewStudentGrade").value;

    try {
      button.disabled = true;
      button.textContent = "Đang tạo tài khoản...";

      const idToken = await teacherUser.getIdToken();

      const response = await fetch("/api/manage-students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({
          action: "create",
          displayName,
          username,
          password,
          grade
        })
      });

      const raw = await response.text();
      let data;

      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          `Máy chủ trả về dữ liệu không hợp lệ (${response.status}): ${raw.slice(0, 200)}`
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Không thể tạo tài khoản học sinh."
        );
      }

      resultBox.innerHTML = `
        <div class="ss-tc-card" style="
          margin-top:15px;
          background:#ecfdf5;
          border-color:#a7f3d0;
        ">
          <h4 style="font-weight:900;color:#047857">
            ✓ Tạo tài khoản thành công
          </h4>

          <p style="margin-top:8px">
            Học sinh:
            <b>${escapeHTML(data.student.displayName)}</b>
          </p>

          <p>
            Username:
            <b>${escapeHTML(data.student.username)}</b>
          </p>

          <p>
            Khối:
            <b>${escapeHTML(data.student.grade)}</b>
          </p>

          <p class="ss-tc-muted" style="margin-top:8px">
            Hãy cung cấp username và mật khẩu cho học sinh.
          </p>
        </div>
      `;

      $("ssCreateStudentForm").reset();
      notify("Đã tạo tài khoản học sinh.");

    } catch (error) {
      console.error("Create student:", error);
      showMessage(error.message, "error");
    } finally {
      button.disabled = false;
      button.textContent = "＋ Tạo tài khoản";
    }
  }


  /* =======================================================
     LOAD SUBMITTED ATTEMPTS
  ======================================================= */

  async function showAttempts() {

SAU ĐOẠN TRÊN:
Tiếp tục giữ nguyên nội dung hàm showAttempts() và toàn bộ phần còn lại
của file gốc. Không thay thế hoặc xóa các hàm chấm điểm.

KIỂM TRA SAU KHI SỬA:
- Mở DevTools > Console.
- Tải lại trang bằng Ctrl + Shift + R.
- Không còn SyntaxError xuất phát từ teacher-center.js.
- Đăng nhập bằng tài khoản quản trị/giáo viên.
- Mở “Trung tâm chấm bài”.
- Kiểm tra danh sách bài nộp và mở một bài để xác nhận màn hình chấm điểm còn hoạt động.

GHI CHÚ:
Bản sửa này xử lý lỗi cú pháp nhìn thấy trong đoạn mã người dùng đã gửi.
Nó không xác nhận các quyền Firestore, API hoặc dữ liệu bài nộp trên máy chủ.
