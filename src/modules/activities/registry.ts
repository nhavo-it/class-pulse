import type { ActivityType } from "@/lib/realtime/types";
import type { ActivityModuleManifest } from "./types";

/**
 * Activity Plugin Registry Pattern (Phase 1 + Phase 2 Full 9 Interactive Modules + Floating Utilities):
 * Tách riêng dynamic import của Projector và Student Mobile để đảm bảo code-splitting tuyệt đối.
 */
export const ACTIVITY_REGISTRY: Record<ActivityType, ActivityModuleManifest> = {
  // === NHÓM A: TƯƠNG TÁC CỐT LÕI (CORE REALTIME) ===
  word_cloud: {
    type: "word_cloud",
    label: "Đám mây từ (Word Cloud)",
    shortLabel: "Word Cloud",
    description: "Thu thập từ khóa tức thời, tự phóng to theo tần suất & lọc từ nhạy cảm.",
    category: "core",
    accentClass: "from-sky-500 to-indigo-600",
    loadProjector: () => import("./word-cloud/projector"),
    loadStudent: () => import("./word-cloud/student"),
  },
  lucky_wheel: {
    type: "lucky_wheel",
    label: "Vòng quay may mắn (2D Canvas)",
    shortLabel: "Vòng quay",
    description: "Quay số 60fps trên Canvas 2D, nhập Excel, âm thanh & pháo hoa.",
    category: "core",
    accentClass: "from-amber-500 to-rose-600",
    loadProjector: () => import("./lucky-wheel/projector"),
    loadStudent: () => import("./lucky-wheel/student"),
  },
  live_quiz: {
    type: "live_quiz",
    label: "Trắc nghiệm đua điểm (Live Quiz)",
    shortLabel: "Live Quiz",
    description: "Chuyển câu đồng bộ, tính điểm theo tốc độ & độ chính xác, Leaderboard trượt mượt.",
    category: "core",
    accentClass: "from-emerald-500 to-teal-600",
    loadProjector: () => import("./live-quiz/projector"),
    loadStudent: () => import("./live-quiz/student"),
  },

  // === NHÓM B: TƯƠNG TÁC & KHẢO SÁT ĐÁM ĐÔNG (ENGAGEMENT) ===
  sticky_notes: {
    type: "sticky_notes",
    label: "Tường ý tưởng (Sticky Notes)",
    shortLabel: "Sticky Notes",
    description: "Học sinh dán thẻ màu, giáo viên kéo thả gom nhóm & cả lớp thả tim.",
    category: "engagement",
    accentClass: "from-amber-400 to-orange-500",
    loadProjector: () => import("./sticky-notes/projector"),
    loadStudent: () => import("./sticky-notes/student"),
  },
  live_qa: {
    type: "live_qa",
    label: "Hỏi đáp ẩn danh & Upvote (Live Q&A)",
    shortLabel: "Live Q&A",
    description: "Câu hỏi ẩn danh, nhiều upvote tự đẩy lên đầu, kiểm duyệt trước khi chiếu.",
    category: "engagement",
    accentClass: "from-violet-500 to-purple-600",
    loadProjector: () => import("./live-qa/projector"),
    loadStudent: () => import("./live-qa/student"),
  },
  pulse_check: {
    type: "pulse_check",
    label: "Đèn tín hiệu hiểu bài (Pulse Check)",
    shortLabel: "Pulse Check",
    description: "3 mức độ Hiểu rõ / Hơi mơ hồ / Chưa hiểu cập nhật biểu đồ % tức thì.",
    category: "engagement",
    accentClass: "from-emerald-500 to-lime-600",
    loadProjector: () => import("./pulse-check/projector"),
    loadStudent: () => import("./pulse-check/student"),
  },
  slider_ranking: {
    type: "slider_ranking",
    label: "Thang đo & Sắp xếp (Slider / Ranking)",
    shortLabel: "Thang đo",
    description: "Đánh giá bằng thanh trượt 1-10 hoặc xếp hạng ưu tiên Borda Count.",
    category: "engagement",
    accentClass: "from-cyan-500 to-blue-600",
    loadProjector: () => import("./slider-ranking/projector"),
    loadStudent: () => import("./slider-ranking/student"),
  },

  // === NHÓM C: CÔNG CỤ QUẢN LÝ LỚP HỌC (CLASSROOM UTILITIES) ===
  buzzer: {
    type: "buzzer",
    label: "Nút bấm giành quyền (Buzzer)",
    shortLabel: "Buzzer",
    description: "Chuông bấm ghi nhận thứ tự chính xác đến mili-giây chống gian lận độ trễ.",
    category: "utility",
    accentClass: "from-rose-600 to-red-600",
    loadProjector: () => import("./buzzer/projector"),
    loadStudent: () => import("./buzzer/student"),
  },
  group_maker: {
    type: "group_maker",
    label: "Chia nhóm thông minh",
    shortLabel: "Chia nhóm",
    description: "Chia theo số nhóm hoặc sĩ số, tự lưu lịch sử tránh lặp lại cặp nhóm cũ.",
    category: "utility",
    accentClass: "from-teal-500 to-emerald-600",
    loadProjector: () => import("./group-maker/projector"),
    loadStudent: () => import("./group-maker/student"),
  },
};

export const ACTIVITY_LIST: ActivityModuleManifest[] = Object.values(ACTIVITY_REGISTRY);
