/**
 * Công thức tính điểm Live Quiz (độ chính xác + tốc độ kiểu Kahoot)
 * - Đúng: 50% điểm gốc + tối đa 50% điểm thưởng tốc độ (giảm tuyến tính theo thời gian)
 * - Sai / Hết giờ: 0 điểm
 */
export function calculateQuizScore(params: {
  isCorrect: boolean;
  basePoints: number;
  timeLimitSec: number;
  elapsedMs: number;
}): number {
  const { isCorrect, basePoints, timeLimitSec, elapsedMs } = params;
  if (!isCorrect) return 0;

  const limitMs = Math.max(1000, timeLimitSec * 1000);
  const clampedElapsed = Math.max(0, Math.min(elapsedMs, limitMs));
  const speedRatio = 1 - clampedElapsed / limitMs;
  return Math.round(basePoints * (0.5 + 0.5 * speedRatio));
}
