import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";
import type {
  BroadcastEventName,
  ConnectionState,
  PresenceMember,
  RoomBroadcastEvents,
} from "./types";

type EventListener<K extends BroadcastEventName> = (payload: RoomBroadcastEvents[K]) => void;

export interface HostDbChangeCallbacks {
  onWordResponseInsert?: (row: Record<string, unknown>) => void;
  onStickyNoteChange?: (row: Record<string, unknown>) => void;
  onQaQuestionChange?: (row: Record<string, unknown>) => void;
  onBuzzerPressInsert?: (row: Record<string, unknown>) => void;
}

export interface RoomTransportOptions {
  roomId: string;
  role: "teacher" | "student";
  participantId: string;
  displayName: string;
  onConnectionChange?: (state: ConnectionState) => void;
  onPresenceChange?: (members: PresenceMember[]) => void;
  hostDbCallbacks?: HostDbChangeCallbacks;
}

/**
 * Unified Realtime Room Transport:
 * - Chế độ Production: Dùng Supabase Realtime (Private Broadcast + Presence, chỉ Teacher subscribe Postgres Changes)
 *   với chiến lược Exponential Backoff + Jitter chống Reconnect Storm.
 * - Chế độ Demo (local không cần khóa Supabase): Dùng BroadcastChannel API đồng bộ tức thời giữa các tab trình duyệt.
 */
export class RoomRealtimeTransport {
  private readonly options: RoomTransportOptions;
  private readonly listeners = new Map<BroadcastEventName, Set<EventListener<BroadcastEventName>>>();
  private supabaseChannel: RealtimeChannel | null = null;
  private hostDbChannel: RealtimeChannel | null = null;
  private localChannel: BroadcastChannel | null = null;
  private presenceMap = new Map<string, PresenceMember>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private destroyed = false;

  constructor(options: RoomTransportOptions) {
    this.options = options;
  }

  on<K extends BroadcastEventName>(event: K, listener: EventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<BroadcastEventName>);
    return () => {
      set?.delete(listener as EventListener<BroadcastEventName>);
    };
  }

  private dispatch<K extends BroadcastEventName>(event: K, payload: RoomBroadcastEvents[K]) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => fn(payload));
  }

  connect() {
    this.destroyed = false;
    this.options.onConnectionChange?.("connecting");

    const supabase = !isDemoMode() ? getSupabaseBrowserClient() : null;
    if (supabase) {
      this.connectSupabase();
    } else {
      this.connectLocalDemoChannel();
    }

    if (typeof window !== "undefined") {
      window.addEventListener("online", this.handleWindowOnline);
      document.addEventListener("visibilitychange", this.handleVisibilityChange);
    }
  }

  private handleWindowOnline = () => {
    if (this.destroyed) return;
    this.options.onConnectionChange?.("reconnecting");
    this.emit("state:request", { requesterId: this.options.participantId });
  };

  private handleVisibilityChange = () => {
    if (this.destroyed || document.visibilityState !== "visible") return;
    // Khi học sinh mở lại màn hình điện thoại -> yêu cầu hydration ngay
    this.emit("state:request", { requesterId: this.options.participantId });
  };

  private connectSupabase() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channelName = `room:${this.options.roomId}:broadcast`;
    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: this.options.participantId },
      },
    });

    const eventNames: BroadcastEventName[] = [
      "room:activity_changed",
      "room:state_snapshot",
      "word_cloud:submitted",
      "word_cloud:updated",
      "quiz:state_changed",
      "quiz:answer_submitted",
      "quiz:answer_ack",
      "wheel:spin",
      "sticky:submitted",
      "sticky:vote_toggle",
      "sticky:board_sync",
      "qa:submitted",
      "qa:upvote_toggle",
      "qa:board_sync",
      "pulse:vote",
      "pulse:reset",
      "scale:config_sync",
      "scale:submitted",
      "buzzer:state_sync",
      "buzzer:press",
      "groups:published",
      "timer:sync",
      "participant:kicked",
      "state:request",
    ];

    eventNames.forEach((eventName) => {
      channel.on("broadcast", { event: eventName }, ({ payload }) => {
        this.dispatch(eventName, payload as RoomBroadcastEvents[typeof eventName]);
      });
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<PresenceMember>();
      const members: PresenceMember[] = [];
      Object.values(state).forEach((entries) => {
        if (entries[0]) members.push(entries[0]);
      });
      this.options.onPresenceChange?.(members);
    });

    channel.subscribe(async (status) => {
      if (this.destroyed) return;
      if (status === "SUBSCRIBED") {
        this.reconnectAttempt = 0;
        this.options.onConnectionChange?.("connected");
        await channel.track({
          participantId: this.options.participantId,
          displayName: this.options.displayName,
          role: this.options.role,
          lastSeen: Date.now(),
        });
        if (this.options.role === "student") {
          this.emit("state:request", { requesterId: this.options.participantId });
        }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        this.scheduleReconnect();
      }
    });

    this.supabaseChannel = channel;

    // Kênh Postgres Changes CHỈ dành riêng cho Giáo viên (Projector) để tránh RLS fan-out tới 300 HS
    if (this.options.role === "teacher" && this.options.hostDbCallbacks) {
      const dbChan = supabase
        .channel(`room:${this.options.roomId}:host-db`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "activity_responses",
            filter: `room_id=eq.${this.options.roomId}`,
          },
          (payload) => {
            this.options.hostDbCallbacks?.onWordResponseInsert?.(
              payload.new as Record<string, unknown>
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "sticky_notes",
            filter: `room_id=eq.${this.options.roomId}`,
          },
          (payload) => {
            this.options.hostDbCallbacks?.onStickyNoteChange?.(
              payload.new as Record<string, unknown>
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "qa_questions",
            filter: `room_id=eq.${this.options.roomId}`,
          },
          (payload) => {
            this.options.hostDbCallbacks?.onQaQuestionChange?.(
              payload.new as Record<string, unknown>
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "buzzer_presses",
          },
          (payload) => {
            this.options.hostDbCallbacks?.onBuzzerPressInsert?.(
              payload.new as Record<string, unknown>
            );
          }
        )
        .subscribe();

      this.hostDbChannel = dbChan;
    }
  }

  private scheduleReconnect() {
    if (this.destroyed) return;
    this.options.onConnectionChange?.("reconnecting");
    this.reconnectAttempt += 1;
    // Exponential Backoff + Jitter tránh 300 máy reconnect cùng 1 thời điểm
    const baseDelay = Math.min(1000 * Math.pow(2, this.reconnectAttempt - 1), 15000);
    const jitter = Math.floor(Math.random() * 2000);

    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (this.destroyed) return;
      const supabase = getSupabaseBrowserClient();
      if (supabase && this.supabaseChannel) {
        supabase.removeChannel(this.supabaseChannel);
        this.supabaseChannel = null;
      }
      this.connectSupabase();
    }, baseDelay + jitter);
  }

  private connectLocalDemoChannel() {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
      this.options.onConnectionChange?.("connected");
      return;
    }

    const bc = new BroadcastChannel(`classpulse:room:${this.options.roomId}`);
    bc.onmessage = (msg: MessageEvent<{ event: BroadcastEventName; payload: unknown }>) => {
      const { event, payload } = msg.data || {};
      if (!event) return;

      if (event === "presence:ping") {
        const p = payload as RoomBroadcastEvents["presence:ping"];
        this.presenceMap.set(p.participantId, {
          participantId: p.participantId,
          displayName: p.displayName,
          role: p.role,
          lastSeen: Date.now(),
        });
        this.notifyPresence();
        return;
      }

      if (event === "presence:leave") {
        const p = payload as RoomBroadcastEvents["presence:leave"];
        this.presenceMap.delete(p.participantId);
        this.notifyPresence();
        return;
      }

      this.dispatch(event, payload as RoomBroadcastEvents[typeof event]);
    };

    this.localChannel = bc;
    this.presenceMap.set(this.options.participantId, {
      participantId: this.options.participantId,
      displayName: this.options.displayName,
      role: this.options.role,
      lastSeen: Date.now(),
    });
    this.notifyPresence();
    this.options.onConnectionChange?.("connected");

    const sendPing = () => {
      this.emit("presence:ping", {
        participantId: this.options.participantId,
        displayName: this.options.displayName,
        role: this.options.role,
        ts: Date.now(),
      });
    };

    sendPing();
    if (this.options.role === "student") {
      this.emit("state:request", { requesterId: this.options.participantId });
    }

    this.heartbeatTimer = setInterval(sendPing, 3500);
    this.cleanupTimer = setInterval(() => {
      const cutoff = Date.now() - 10000;
      let changed = false;
      this.presenceMap.forEach((member, key) => {
        if (key !== this.options.participantId && member.lastSeen < cutoff) {
          this.presenceMap.delete(key);
          changed = true;
        }
      });
      if (changed) this.notifyPresence();
    }, 4000);
  }

  private notifyPresence() {
    this.options.onPresenceChange?.(Array.from(this.presenceMap.values()));
  }

  emit<K extends BroadcastEventName>(event: K, payload: RoomBroadcastEvents[K]) {
    if (this.supabaseChannel) {
      this.supabaseChannel.send({
        type: "broadcast",
        event,
        payload,
      });
    } else if (this.localChannel) {
      this.localChannel.postMessage({ event, payload });
    }
  }

  disconnect() {
    this.destroyed = true;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.handleWindowOnline);
      document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    }

    if (this.localChannel) {
      this.localChannel.postMessage({
        event: "presence:leave",
        payload: { participantId: this.options.participantId },
      });
      this.localChannel.close();
      this.localChannel = null;
    }

    if (this.supabaseChannel) {
      const supabase = getSupabaseBrowserClient();
      supabase?.removeChannel(this.supabaseChannel);
      this.supabaseChannel = null;
    }

    if (this.hostDbChannel) {
      const supabase = getSupabaseBrowserClient();
      supabase?.removeChannel(this.hostDbChannel);
      this.hostDbChannel = null;
    }
  }
}
