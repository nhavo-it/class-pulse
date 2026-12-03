import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

/**
 * State Hydration & Server Clock Endpoint:
 * Học sinh gọi endpoint này sau khi reconnect hoặc mở lại màn hình điện thoại
 * để đồng bộ `serverTime` (hiệu chỉnh đồng hồ lệch cho Live Quiz) và trạng thái hoạt động mới nhất.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await context.params;
  const serverTime = Date.now();

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      mode: "demo",
      roomId,
      serverTime,
    });
  }

  const { data: room, error } = await supabase
    .from("rooms")
    .select("id, title, pin_code, status, active_activity_id, settings")
    .eq("id", roomId)
    .maybeSingle();

  if (error || !room) {
    return NextResponse.json(
      { error: "ROOM_NOT_FOUND", serverTime },
      { status: 404 }
    );
  }

  let activeActivity = null;
  if (room.active_activity_id) {
    const { data } = await supabase
      .from("activities")
      .select("id, type, title, status, config, runtime_state")
      .eq("id", room.active_activity_id)
      .maybeSingle();
    activeActivity = data;
  }

  return NextResponse.json(
    {
      mode: "supabase",
      room,
      activeActivity,
      serverTime,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
