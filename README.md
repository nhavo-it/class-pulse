# ClassPulse — Nền tảng EdTech Tương tác Thời gian thực

Ứng dụng web tương tác lớp học (kết hợp mô hình Mentimeter, Slido, Kahoot & Classroomscreen) xây dựng trên **Next.js App Router + TypeScript + TailwindCSS + Supabase Cloud** — gọn nhẹ, mượt 60fps, không cần đăng nhập cho học sinh.

- Tài liệu kiến trúc kỹ thuật: [docs/MASTER_IMPLEMENTATION_PLAN.md](docs/MASTER_IMPLEMENTATION_PLAN.md)

## Trọn bộ 10 công cụ tương tác thời gian thực (Đã hoàn thành)

### Nhóm A — Tương tác cốt lõi
1. **Word Cloud:** Tự động phóng to theo tần suất, lọc từ nhạy cảm tiếng Việt/Anh 3 tầng, ẩn nhanh 1 chạm.
2. **Vòng quay may mắn (2D Canvas 60fps):** Copy-paste hoặc import Excel (`.xlsx`/`.csv`), kéo danh sách HS online, âm thanh tick + pháo hoa, tự loại trừ người đã trúng.
3. **Trắc nghiệm đua điểm (Live Quiz):** Chuyển câu đồng bộ tới mọi điện thoại, chấm điểm theo độ chính xác & tốc độ, biểu đồ cột đáp án & Leaderboard trượt mượt (`Framer Motion layoutId`).

### Nhóm B — Tương tác & Khảo sát đám đông
4. **Tường ý tưởng (Sticky Notes):** Học sinh dán thẻ màu & thả tim bình chọn; giáo viên gom nhóm theo cột hoặc kéo thả tự do 60fps.
5. **Hỏi đáp ẩn danh & Upvote (Live Q&A):** Ẩn danh, tự đẩy câu nhiều upvote lên đầu, công tắc kiểm duyệt trước khi chiếu, Ghim & đánh dấu "Đã trả lời".
6. **Đèn tín hiệu hiểu bài (Pulse Check):** 3 mức Hiểu rõ / Hơi mơ hồ / Chưa hiểu, gom Broadcast 250ms cập nhật biểu đồ % tức thì.
7. **Thang đo & Sắp xếp (Slider / Ranking):** Thanh trượt 1–10 (trung bình realtime) & Xếp hạng ưu tiên Borda Count.

### Nhóm C — Công cụ quản lý lớp học
8. **Nút bấm giành quyền (Buzzer):** Chặn bấm sớm bằng `roundId`, ghi nhận thứ tự đến mili-giây theo thời gian server, nút Reset.
9. **Chia nhóm thông minh:** Chia theo số nhóm hoặc sĩ số, tự lưu lịch sử tối ưu tránh lặp cặp nhóm cũ, phát thẳng nhóm xuống điện thoại học sinh.
10. **Đồng hồ đếm ngược & Thanh đo độ ồn (Floating Overlay):** Bật đè lên mọi hoạt động; nhạc nền focus + đồng bộ đếm ngược máy HS; đo độ ồn micro 100% cục bộ bằng Web Audio API Canvas 60fps.

## Chạy thử ngay trên máy (Local Demo Mode — Không cần khóa Supabase)

```bash
npm install
npm run dev
```

1. Mở `http://localhost:3000/dashboard` và bấm **Tạo & Chiếu ngay**.
2. Trên Màn hình Máy chiếu, bấm **Tab HS** (hoặc bấm vào mã PIN để hiện QR) để mở thêm 1–2 tab Học sinh.
3. Chuyển đổi qua lại cả 10 công cụ — dữ liệu đồng bộ tức thời giữa các tab!

## Kết nối Supabase Cloud & Deploy Vercel

1. Tạo project mới trên Supabase:
   - Bật **Google Provider** trong `Authentication -> Providers -> Google` (chỉ dùng Google OAuth cho Giáo viên, thêm Redirect URL `https://<domain>/auth/callback` và `http://localhost:3000/auth/callback`).
   - Bật **Anonymous Sign-Ins** trong `Authentication -> Providers` (cho Học sinh vào phòng bằng PIN không cần đăng nhập).
2. Chạy lần lượt 3 file SQL migration trong SQL Editor:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_rpcs.sql`
   - `supabase/migrations/0003_student_engagement_rpcs.sql`
3. Cập nhật `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   NEXT_PUBLIC_DEMO_MODE=false
   ```
4. Deploy trực tiếp lên **Vercel** (không cần Docker hay server WebSocket/Redis riêng).
