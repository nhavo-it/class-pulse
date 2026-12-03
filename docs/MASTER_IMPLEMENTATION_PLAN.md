# Master Implementation Plan — ClassPulse (Realtime EdTech Classroom Platform)

> [!NOTE]
> **Tài liệu kỹ thuật gốc (Technical Blueprint)** cho nền tảng web tương tác lớp học thời gian thực **ClassPulse** (kết hợp Mentimeter, Slido, Kahoot & Classroomscreen — **không tích hợp AI**, tập trung tối đa vào tốc độ, độ ổn định Realtime và trải nghiệm 60fps).
> - **Stack mục tiêu:** Next.js (App Router, TypeScript, TailwindCSS) trên **Vercel** + **Supabase Cloud** (PostgreSQL, RLS, Anonymous & Standard Auth, Realtime).
> - **Ràng buộc cốt lõi:** Không Docker, không tự host WebSocket/Redis riêng, không phụ thuộc dịch vụ AI bên thứ ba; học sinh vào phòng bằng PIN 6 số / QR không cần đăng nhập; đồ họa 2D thuần mượt 60fps trên máy cấu hình yếu.

---

## Tổng quan Kiến trúc Trải nghiệm & Ràng buộc Kỹ thuật

| Trụ cột thiết kế | Màn hình Giáo viên / Máy chiếu (`Projector View`) | Màn hình Học sinh (`Student Mobile View`) |
| :--- | :--- | :--- |
| **Ngữ cảnh sử dụng** | Laptop cấu hình trung bình/yếu chiếu lên màn chiếu 16:9 (1080p/720p) | Điện thoại màn hình nhỏ (360px–430px), mạng 4G hoặc Wi-Fi trường yếu |
| **Mục tiêu hiệu năng** | 60fps ổn định cho Canvas 2D, Word Cloud, Leaderboard, Noise Meter | Initial JS bundle **siêu nhẹ** (`~4.5 kB` page chunk), TTI **< 1.5s** trên mạng 3G/4G chậm |
| **Thư viện đồ họa & UI** | HTML5 Canvas 2D, Framer Motion, `canvas-confetti`, `qrcode.react`, `xlsx`, Web Audio API | React + TailwindCSS tối giản, **tuyệt đối không import** thư viện đồ họa/âm thanh/Excel của Projector |
| **Xác thực (Auth)** | Supabase Auth (Email/Password, Google OAuth) | Supabase Anonymous Auth (`signInAnonymously`) tự động, không form đăng nhập |
| **Thiết kế tương tác** | Chữ lớn, độ tương phản cao, thao tác gọn | Touch target tối thiểu `48x48px`, Optimistic UI, phản hồi rung (`navigator.vibrate`) |

---

## Phần 1: Kiến trúc hệ thống (System Architecture)

### 1.1. Sơ đồ luồng dữ liệu tổng thể (High-Level Data Flow)

ClassPulse áp dụng kiến trúc **Hub-and-Spoke kết hợp Hybrid Realtime**:
- **Dữ liệu bền vững (Write-heavy / Persistent):** Học sinh ghi qua **Next.js Server Actions / Supabase RPC** vào PostgreSQL. **Chỉ duy nhất Projector View (1 client Giáo viên)** lắng nghe `Postgres Changes` để tránh khuếch đại kiểm tra RLS ($N$ học sinh $\times M$ bản ghi).
- **Tín hiệu tức thời (Low-latency / Ephemeral):** Giáo viên điều phối trạng thái phòng và phát tín hiệu đồng bộ qua **Supabase Realtime Broadcast** tới toàn bộ học sinh.

```mermaid
flowchart TB
    subgraph Clients["Tầng Client (Tách biệt Bundle & Role)"]
        Teacher["Projector View & Teacher Controls\n(Next.js + Canvas 2D / Web Audio)"]
        Student["Student Mobile View (100-300 thiết bị)\n(Next.js Ultra-light Mobile Bundle)"]
    end

    subgraph Vercel["Vercel Serverless (Next.js App Router)"]
        SA["Server Actions & Route Handlers\n(Nghiệp vụ, State Hydration, Profanity Filter)"]
    end

    subgraph Supabase["Supabase Cloud"]
        Auth["Supabase Auth\n(Teacher OAuth + Student Anonymous Auth)"]
        DB["PostgreSQL + RLS + RPC\n(Source of Truth & Server Timestamp)"]
        RT["Supabase Realtime Engine\n(Broadcast / Presence / Postgres Changes)"]
    end

    Teacher -- "1. Auth & Quản lý phòng / Activity" --> SA
    Teacher <-- "2. Subscribe Postgres Changes + Broadcast + Presence" --> RT

    Student -- "A. Anonymous Auth + Join PIN" --> Auth
    Student -- "B. Submit đáp án / Vote / Buzzer RPC" --> DB
    Student -- "C. State Hydration & Clock Sync" --> SA
    Student <-- "D. Chỉ nhận Broadcast & Track Presence" --> RT

    SA --> DB
    SA --> RT
```

### 1.2. Ma trận phân loại cơ chế Supabase Realtime cho trọn bộ 10 tính năng

| # | Tính năng | Cơ chế Realtime chính | Luồng đồng bộ chi tiết | Subscriber | Lý do kiến trúc |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 0 | **Sĩ số & Trạng thái online** | **Presence** | Học sinh gọi `channel.track()` khi vào phòng. | Projector (chính) | Tự dọn dẹp khi học sinh tắt tab/rớt mạng, không ghi DB. |
| 1 | **Word Cloud** | **Postgres Changes** + **Broadcast** | Học sinh gửi từ qua RPC lọc từ nhạy cảm; Projector gom lô 250ms cập nhật đám mây từ mượt. | Chỉ Projector nghe DB | Lưu lịch sử & tránh nghẽn RLS fan-out. |
| 2 | **Vòng quay may mắn (Lucky Wheel)** | **Client-only** + **Broadcast** | Vòng quay chạy 100% Canvas 2D trên máy giáo viên; phát 1 event `wheel:spin` xuống điện thoại. | Student (tùy chọn) | Đảm bảo 60fps tuyệt đối, zero latency. |
| 3 | **Trắc nghiệm đua điểm (Live Quiz)** | **Broadcast** + **Postgres Changes** | Giáo viên phát câu hỏi qua Broadcast; học sinh nộp đáp án chấm điểm theo tốc độ trên Server/RPC. | Student nghe Broadcast; Projector nghe DB | Đồng bộ 300 máy < 150ms, chống gian lận điểm số. |
| 4 | **Tường ý tưởng (Sticky Notes)** | **Postgres Changes** + **Broadcast** | Gửi thẻ màu & thả tim lưu DB; kéo thả & gom nhóm đồng bộ tức thì. | Projector + Student | Không gây nghẽn `UPDATE` liên tục khi kéo thả. |
| 5 | **Hỏi đáp ẩn danh & Upvote (Live Q&A)** | **Postgres Changes** + **Broadcast** | Gửi ẩn danh + Upvote tự đẩy lên đầu; kiểm duyệt Moderation chặn câu `pending` lộ xuống Student. | Projector + Student | Bảo vệ tuyệt đối chế độ duyệt trước khi chiếu. |
| 6 | **Đèn tín hiệu hiểu bài (Pulse Check)** | **Broadcast** (Batching 250ms) | Học sinh gửi 3 mức Xanh/Vàng/Đỏ qua Broadcast; Projector tổng hợp biểu đồ % trong bộ nhớ. | Chỉ Projector tổng hợp | Không gây áp lực ghi ổ cứng PostgreSQL. |
| 7 | **Thang đo & Sắp xếp (Slider / Ranking)** | **Postgres Changes** / **Broadcast** | Mỗi học sinh 1 phiếu cập nhật trung bình Slider hoặc điểm Borda Count. | Chỉ Projector nghe | Dễ tổng hợp và reset lượt đo. |
| 8 | **Nút bấm giành quyền (Buzzer)** | **Broadcast** + **Server RPC** | Mở vòng tạo `round_id` ngẫu nhiên; chốt thứ tự bằng `clock_timestamp()` đến mili-giây. | Toàn phòng nghe Broadcast | Chặn bấm sớm và giả mạo đồng hồ client. |
| 9 | **Chia nhóm ngẫu nhiên** | **Local/Server Algorithm** + **Broadcast** | Tối ưu cặp tránh lặp lại nhóm cũ theo lịch sử; phát `groups:published` xuống máy từng học sinh. | Toàn phòng nghe Broadcast | Học sinh biết ngay mình thuộc nhóm nào. |
| 10 | **Đồng hồ đếm ngược & Thanh đo độ ồn** | **Client-only (Web Audio)** + **Broadcast** (Timer) | Noise Meter chạy 100% cục bộ bằng Web Audio API Canvas 60fps; Timer đồng bộ `endsAt` xuống điện thoại. | Student (chỉ Timer) | Bảo vệ quyền riêng tư âm thanh lớp học, 0ms latency. |

### 1.3. Chiến lược Reconnect & State Recovery

1. **Bền vững phiên (Session Persistence):** Lưu `{ roomId, participantId, displayName }` vào `localStorage` kèm Supabase Anonymous Auth session — tải lại trang không cần quét QR lại.
2. **Reconnect có Jitter:** `delay = min(1000 * 2^attempt, 15000) + random(0, 2000)ms` tránh bão reconnect khi Wi-Fi trường chập chờn.
3. **State Hydration & Clock Sync:** Khi reconnect hoặc `visibilitychange === 'visible'`, Student gọi `GET /api/rooms/[roomId]/state` đồng bộ `clockOffset = serverTime - Date.now()` và nhận `room:state_snapshot`.
4. **Idempotency:** Mọi submit gắn `client_request_id` (UUID v4) chống ghi đúp khi mạng lag.

---

## Phần 2: Thiết kế Cơ sở dữ liệu & Bảo mật (PostgreSQL + RLS)

### 2.1. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    profiles ||--o{ rosters : "owns"
    profiles ||--o{ rooms : "hosts"
    rosters ||--o{ roster_students : "contains"
    rosters ||--o{ grouping_history : "tracks"
    rooms ||--o{ room_participants : "has"
    rooms ||--o{ activities : "runs"
    activities ||--o{ quiz_questions : "defines"
    activities ||--o{ activity_responses : "collects"
    activities ||--o{ sticky_notes : "contains"
    activities ||--o{ qa_questions : "contains"
    activities ||--o{ buzzer_rounds : "runs"
    buzzer_rounds ||--o{ buzzer_presses : "records"
    room_participants ||--o{ activity_responses : "submits"
    room_participants ||--o{ item_votes : "casts"
```

### 2.2. Schema & Bảo mật RLS

- Toàn bộ SQL DDL, Partial Unique Index cho `rooms(pin_code) WHERE status IN ('active', 'paused')`, bảng tách đáp án bí mật `quiz_question_secrets`, chính sách RLS cách ly phòng học theo `auth.uid()` (Anonymous Auth) và các RPC chống gian lận (`join_room_by_pin`, `submit_word_cloud_entry`, `submit_quiz_answer`, `press_buzzer`) được lưu sẵn tại:
  - `supabase/migrations/0001_initial_schema.sql`
  - `supabase/migrations/0002_rls_and_rpcs.sql`

---

## Phần 3: Đặc tả Kênh & Sự kiện Supabase Realtime

### 3.1. Quy ước đặt tên Channel

| Tên Channel | Cơ chế bật | Đối tượng kết nối | Mục đích |
| :--- | :--- | :--- | :--- |
| `room:{room_id}:broadcast` | Broadcast + Presence | Giáo viên + Toàn bộ Học sinh | Chuyển hoạt động, câu hỏi Quiz, Buzzer, Pulse Check, Sticky/Q&A sync, Timer, Presence sĩ số. |
| `room:{room_id}:host-db` | Postgres Changes | **Chỉ Giáo viên (Projector)** | Lắng nghe `INSERT/UPDATE` trên `activity_responses`, `sticky_notes`, `qa_questions`, `buzzer_presses`. |

### 3.2. Chống Spam & Rate-Limiting đa tầng (Không cần Redis)

1. **Client UI Guard:** Cooldown trực tiếp trên nút bấm (Word Cloud 3s, Pulse Check 1.2s) + cấu hình `eventsPerSecond: 5`.
2. **PostgreSQL RPC Sliding Window:** Kiểm tra tần suất nộp bài theo `(participant_id, activity_id, created_at)` ngay trong RPC `SECURITY DEFINER`, kết hợp `UNIQUE` constraint chống double-submit.
3. **Vercel Firewall:** Ngưỡng thoáng theo IP (400 req/phút/IP) để không chặn nhầm 300 học sinh chung 1 NAT Wi-Fi trường học.

---

## Phần 4: Cấu trúc Thư mục Dự án (Next.js App Router)

Tổ chức theo mô hình **Activity Plugin Registry** tách biệt hoàn toàn bundle Projector và Student Mobile:

```text
classpulse/
├── supabase/migrations/             # 0001_initial_schema.sql & 0002_rls_and_rpcs.sql
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Landing Page chọn vai trò Giáo viên / Học sinh
│   │   ├── (teacher)/
│   │   │   ├── dashboard/page.tsx   # Tạo phòng PIN 6 số & quản lý phòng học
│   │   │   └── projector/[roomId]/  # Màn chiếu 16:9 + QR Modal + Floating Utilities + Activity Dock
│   │   ├── (student)/               # VÙNG BUNDLE SIÊU NHẸ (~4.5 kB)
│   │   │   ├── join/page.tsx        # Nhập PIN 6 số + Tên (hỗ trợ ?pin= từ QR)
│   │   │   └── room/[roomId]/       # Mobile Shell tự lazy-load đúng mini-app đang chạy
│   │   └── api/rooms/[roomId]/state/route.ts   # State Hydration & Server Clock
│   ├── modules/activities/          # Kiến trúc Plugin cho 9 hoạt động tương tác
│   │   ├── types.ts & registry.ts   # Code-splitting loadProjector / loadStudent
│   │   ├── word-cloud/
│   │   ├── lucky-wheel/
│   │   ├── live-quiz/
│   │   ├── sticky-notes/
│   │   ├── live-qa/
│   │   ├── pulse-check/
│   │   ├── slider-ranking/
│   │   ├── buzzer/
│   │   └── group-maker/
│   ├── components/projector-ui/     # qr-modal.tsx, classroom-utilities-overlay.tsx (Timer + Noise Meter)
│   └── lib/
│       ├── supabase/                # client.ts, server.ts, env.ts
│       ├── realtime/                # types.ts, room-transport.ts, demo-store.ts
│       ├── moderation/              # profanity-filter.ts (3 tầng Tiếng Việt + Anh)
│       ├── algorithms/              # quiz-scoring.ts, smart-grouping.ts
│       └── audio/                   # sound-manager.ts, noise-meter.ts (Web Audio API)
```

---

## Phần 5: Lộ trình Triển khai (2 Giai đoạn — Đã Hoàn thành)

### Phase 1: MVP Cốt lõi — Nền tảng Realtime & Nhóm A (Hoàn thành)
- **Phạm vi:** Next.js App Router + Supabase Schema/RLS/RPC + Anonymous Auth Join Flow (PIN 6 số + QR) + Realtime Engine (Reconnect + Jitter + Hydration) + Bộ lọc từ nhạy cảm + 3 mini-app cốt lõi: **Word Cloud**, **Vòng quay may mắn 2D Canvas 60fps**, **Live Quiz đua điểm + Leaderboard FLIP**.
- **Definition of Done:**
  - [x] Học sinh vào phòng qua QR/PIN không cần đăng nhập.
  - [x] RLS cách ly phòng học & tách bảng `quiz_question_secrets`.
  - [x] `typecheck`, `lint`, `next build` đạt 0 lỗi; Student Mobile bundle siêu nhẹ.

### Phase 2: Mở rộng Tương tác & Tiện ích Lớp học — Nhóm B & Nhóm C (Hoàn thành)
- **Phạm vi:** Trọn bộ 7 công cụ còn lại: **Sticky Notes** (gom nhóm + kéo thả 60fps + thả tim), **Live Q&A** (ẩn danh + kiểm duyệt + upvote), **Pulse Check** (batching 250ms), **Slider / Ranking** (trung bình & Borda Count), **Buzzer** (mili-giây chống gian lận), **Chia nhóm thông minh** (tránh trùng lịch sử), và **Đồng hồ đếm ngược + Thanh đo độ ồn Web Audio API** (Floating Overlay).
- **Definition of Done:**
  - [x] Toàn bộ 10 công cụ vận hành thống nhất trong 1 phòng học duy nhất qua `ActivityModule Registry`.
  - [x] Chống bấm sớm & chốt thời gian phía server cho Buzzer.
  - [x] Noise Meter 100% local, tự giải phóng micro khi tắt.
  - [x] Route Student Mobile giữ nhẹ `4.54 kB` nhờ code-splitting.

---

## Phần 6: Rủi ro Kỹ thuật & Giới hạn Hạ tầng Serverless

1. **Thundering Herd (100–300 học sinh bấm cùng lúc):** Triệt tiêu Broadcast fan-out $O(N^2)$; chỉ Projector subscribe `Postgres Changes`; gom sự kiện theo lô 250ms bằng `useRef` trước khi re-render React/Canvas; sử dụng PgBouncer Transaction Pooler (`6543`) trên Supabase Pro cho quy mô > 200 CCU.
2. **Wi-Fi trường học yếu & NAT chung 1 IP:** Rate-limit theo `(auth.uid(), room_id)` thay vì chặn IP gắt; Student Mobile bundle < 120KB; bù lệch đồng hồ `clockOffset` bằng `serverTime`.
3. **Chống gian lận Buzzer:** Dùng `round_id` ngẫu nhiên chỉ cấp khi giáo viên mở chuông + `clock_timestamp()` trên PostgreSQL RPC.
4. **Lọc tên & từ nhạy cảm tiếng Việt:** Chuẩn hóa NFKC, xóa zero-width, chuẩn hóa leetspeak & bỏ dấu tiếng Việt có Whitelist chống bắt nhầm, kèm 1-click Hide & Moderation Queue cho giáo viên.
5. **Đồ họa 2D 60fps & Micro trên máy yếu:** `requestAnimationFrame` tự hủy khi unmount, giảm hạt confetti khi CPU yếu hoặc bật `prefers-reduced-motion`, giải phóng `MediaStream` tracks ngay khi tắt Noise Meter.
