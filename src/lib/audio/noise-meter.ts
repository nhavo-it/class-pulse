/**
 * Web Audio API Local Noise Meter (chạy 100% cục bộ trên trình duyệt Giáo viên).
 * - Không bao giờ gửi âm thanh ra ngoài mạng.
 * - Tính RMS (Root Mean Square) + làm mượt EMA (alpha = 0.2) để vẽ Canvas 60fps không giật.
 * - Luôn giải phóng MediaStream tracks và AudioContext khi tắt để tắt đèn micro.
 */

export class ClassroomNoiseMeter {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private dataArray: Float32Array<ArrayBuffer> | null = null;
  private smoothedLevel = 0;

  async start(): Promise<void> {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Trình duyệt không hỗ trợ thu micro hoặc trang chưa chạy trên HTTPS/localhost.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.4;
    source.connect(analyser);

    this.stream = stream;
    this.ctx = ctx;
    this.analyser = analyser;
    this.dataArray = new Float32Array(analyser.fftSize);
    this.smoothedLevel = 0;
  }

  /**
   * Trả về mức độ ồn chuẩn hóa 0..100 có áp dụng hệ số nhạy (sensitivity 0.5..2.5)
   */
  readLevel(sensitivity = 1.2): number {
    if (!this.analyser || !this.dataArray) return 0;
    this.analyser.getFloatTimeDomainData(this.dataArray);

    let sumSquares = 0;
    for (let i = 0; i < this.dataArray.length; i += 1) {
      const sample = this.dataArray[i];
      sumSquares += sample * sample;
    }

    const rms = Math.sqrt(sumSquares / this.dataArray.length);
    // Chuyển biên độ RMS sang thang 0..100 gần với cảm nhận decibel
    const rawLevel = Math.min(100, Math.max(0, rms * 260 * sensitivity));
    // Làm mượt Exponential Moving Average (EMA)
    this.smoothedLevel = this.smoothedLevel * 0.8 + rawLevel * 0.2;
    return Math.round(this.smoothedLevel);
  }

  stop(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.analyser = null;
    this.dataArray = null;
    this.smoothedLevel = 0;
  }
}
