import type { StudentGroup } from "@/lib/realtime/types";

export interface GroupingHistoryRecord {
  id: string;
  createdAt: number;
  groups: StudentGroup[];
}

function pairKey(a: string, b: string): string {
  const na = a.trim().toLowerCase();
  const nb = b.trim().toLowerCase();
  return na < nb ? `${na}||${nb}` : `${nb}||${na}`;
}

function shuffleArray<T>(input: T[]): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildPairPenaltyMap(history: GroupingHistoryRecord[]): Map<string, number> {
  const penalties = new Map<string, number>();
  // Trọng số cao hơn cho các lần chia gần nhất
  history.forEach((record, recIdx) => {
    const recencyWeight = Math.max(1, history.length - recIdx);
    record.groups.forEach((group) => {
      for (let i = 0; i < group.members.length; i += 1) {
        for (let j = i + 1; j < group.members.length; j += 1) {
          const key = pairKey(group.members[i], group.members[j]);
          penalties.set(key, (penalties.get(key) ?? 0) + recencyWeight);
        }
      }
    });
  });
  return penalties;
}

function evaluateBuckets(
  buckets: string[][],
  penalties: Map<string, number>
): { totalPenalty: number; repeatedPairs: number; totalPairs: number } {
  let totalPenalty = 0;
  let repeatedPairs = 0;
  let totalPairs = 0;

  buckets.forEach((members) => {
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        totalPairs += 1;
        const p = penalties.get(pairKey(members[i], members[j])) ?? 0;
        if (p > 0) {
          repeatedPairs += 1;
          totalPenalty += p;
        }
      }
    }
  });

  return { totalPenalty, repeatedPairs, totalPairs };
}

/**
 * Thuật toán chia nhóm tối ưu tránh lặp lại cùng nhóm cũ:
 * 1. Xây dựng ma trận trọng số lặp cặp từ lịch sử các lần chia trước.
 * 2. Chạy Multi-start Random + Local Pair-Swap Optimization (nhanh < 15ms cho 100 HS).
 * 3. Trả về phân nhóm có tổng phạt thấp nhất và chỉ số độ mới (freshnessPct).
 */
export function generateSmartGroups(params: {
  members: string[];
  mode: "by_group_count" | "by_group_size";
  value: number;
  history: GroupingHistoryRecord[];
}): { groups: StudentGroup[]; freshnessPct: number; repeatedPairs: number } {
  const uniqueMembers = Array.from(
    new Set(params.members.map((m) => m.trim()).filter(Boolean))
  );

  if (uniqueMembers.length === 0) {
    return { groups: [], freshnessPct: 100, repeatedPairs: 0 };
  }

  const groupCount =
    params.mode === "by_group_count"
      ? Math.max(1, Math.min(uniqueMembers.length, Math.floor(params.value)))
      : Math.max(1, Math.ceil(uniqueMembers.length / Math.max(1, Math.floor(params.value))));

  const penalties = buildPairPenaltyMap(params.history.slice(0, 8));

  const createBucketsFromOrder = (ordered: string[]): string[][] => {
    const buckets: string[][] = Array.from({ length: groupCount }, () => []);
    ordered.forEach((member, idx) => {
      buckets[idx % groupCount].push(member);
    });
    return buckets;
  };

  let bestBuckets = createBucketsFromOrder(shuffleArray(uniqueMembers));
  let bestScore = evaluateBuckets(bestBuckets, penalties);

  // Thử nhiều khởi tạo ngẫu nhiên + tối ưu đổi chỗ cục bộ (Local Search)
  const trials = penalties.size === 0 ? 1 : 40;
  for (let t = 0; t < trials; t += 1) {
    const candidate = createBucketsFromOrder(shuffleArray(uniqueMembers));
    let score = evaluateBuckets(candidate, penalties);

    // Local swap improvement
    for (let step = 0; step < 60 && score.totalPenalty > 0 && groupCount > 1; step += 1) {
      const g1 = Math.floor(Math.random() * groupCount);
      let g2 = Math.floor(Math.random() * groupCount);
      if (g1 === g2) g2 = (g1 + 1) % groupCount;
      if (candidate[g1].length === 0 || candidate[g2].length === 0) continue;

      const i1 = Math.floor(Math.random() * candidate[g1].length);
      const i2 = Math.floor(Math.random() * candidate[g2].length);

      const tmp = candidate[g1][i1];
      candidate[g1][i1] = candidate[g2][i2];
      candidate[g2][i2] = tmp;

      const nextScore = evaluateBuckets(candidate, penalties);
      if (nextScore.totalPenalty <= score.totalPenalty) {
        score = nextScore;
      } else {
        // Revert swap
        candidate[g2][i2] = candidate[g1][i1];
        candidate[g1][i1] = tmp;
      }
    }

    if (score.totalPenalty < bestScore.totalPenalty) {
      bestBuckets = candidate;
      bestScore = score;
      if (bestScore.totalPenalty === 0) break;
    }
  }

  const freshnessPct =
    bestScore.totalPairs === 0
      ? 100
      : Math.round(((bestScore.totalPairs - bestScore.repeatedPairs) / bestScore.totalPairs) * 100);

  const groups: StudentGroup[] = bestBuckets.map((members, idx) => ({
    groupIndex: idx + 1,
    groupName: `Nhóm ${idx + 1}`,
    members,
  }));

  return {
    groups,
    freshnessPct,
    repeatedPairs: bestScore.repeatedPairs,
  };
}
