// Copiado de ro7/vm/frontend/src/hooks/useAssistantSpeech.ts (29/11/2026), o microfone do assistente
// do KoreOS, que "funciona 100%" (Lucas). Mudou só o envio: aqui vai para /api/teo/transcrever.
// Ao corrigir algo lá, trazer para cá.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getMicPermissionHelp,
  isMicPermissionDeniedError,
  micAccessErrorMessage,
  type MicPermissionHelp,
} from "@/lib/micPermissionHelp";

export type AssistantSpeechState = "idle" | "requesting" | "recording" | "transcribing";
export type MicPermissionState = "unknown" | "prompt" | "granted" | "denied";

const MAX_RECORD_MS = 90_000;
const MIN_RECORD_MS = 700;
const VISUALIZER_BAR_COUNT = 20;
const IDLE_LEVELS = Array(VISUALIZER_BAR_COUNT).fill(0.07);
/** Pico de RMS abaixo do qual consideramos que o microfone não captou som (evita gastar chamada no Whisper à toa). */
const SILENT_PEAK_RMS = 0.012;
/** Detecção de fim de fala (VAD) para auto-envio. */
const VAD_SPEECH_RMS = 0.05; // acima disso = tem voz
const VAD_SILENCE_RMS = 0.025; // abaixo disso = silêncio
const VAD_HANG_MS = 1100; // silêncio contínuo após falar → envia sozinho
/** Persiste o microfone escolhido pelo usuário (deviceId), pra não depender do default do SO. */
const MIC_DEVICE_STORAGE_KEY = "teo.voz.micDeviceId";
/** Tempo que o mic pré-aquecido fica "morno" sem uso antes de ser liberado (privacidade). */
const WARM_RELEASE_MS = 25_000;

export type AudioInputDevice = { deviceId: string; label: string };

export function pickRecorderMime(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: "audio/webm", extension: "webm" },
    { mimeType: "audio/webm;codecs=opus", extension: "webm" },
    { mimeType: "audio/mp4", extension: "m4a" },
    { mimeType: "audio/ogg;codecs=opus", extension: "ogg" },
  ];
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", extension: "webm" };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", extension: "webm" };
}

function ensureLiveAudioTrack(stream: MediaStream): MediaStreamTrack | null {
  const track = stream.getAudioTracks()[0];
  if (!track) return null;
  track.enabled = true;
  return track.readyState === "live" ? track : null;
}

export function isAssistantSpeechSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.isSecureContext &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function" &&
      typeof MediaRecorder !== "undefined",
  );
}

type UseAssistantSpeechOptions = {
  onTranscript: (text: string) => void;
  onError?: (message: string, options?: { persistent?: boolean }) => void;
  disabled?: boolean;
  /** Envia sozinho ~1s depois que o usuário para de falar (default: true). */
  autoStop?: boolean;
};

export function useAssistantSpeech({
  onTranscript,
  onError,
  disabled = false,
  autoStop = true,
}: UseAssistantSpeechOptions) {
  const [state, setState] = useState<AssistantSpeechState>("idle");
  const [micPermission, setMicPermission] = useState<MicPermissionState>("unknown");
  const [micHelp, setMicHelp] = useState<MicPermissionHelp | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>(IDLE_LEVELS);
  const [audioDevices, setAudioDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const selectedDeviceIdRef = useRef<string>("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const vizStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mimeRef = useRef(pickRecorderMime());
  const finishRecordingRef = useRef<() => void>(() => {});
  const stateRef = useRef(state);
  const micPermissionRef = useRef(micPermission);
  const disabledRef = useRef(disabled);
  const recordStartedAtRef = useRef(0);
  const skipTranscribeRef = useRef(false);
  const recordingActiveRef = useRef(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number | null>(null);
  /** Maior RMS observado na gravação atual — usado pra detectar captura muda. */
  const peakLevelRef = useRef(0);
  /** Depois de uma captura muda, tenta a próxima gravação com áudio cru (sem NS/AGC/EC). */
  const preferRawAudioRef = useRef(false);
  /** true = o track de áudio ficou mudo na origem (mic mutado no SO ou tomado por outro app). */
  const trackMutedRef = useRef(false);
  /** VAD: estado da detecção de fim de fala para auto-envio. */
  const autoStopRef = useRef(autoStop);
  const hasSpokenRef = useRef(false);
  const silenceStartRef = useRef(0);
  const autoStopFiredRef = useRef(false);
  /** Pré-aquecimento: stream do mic mantido "morno" pra gravação começar instantânea. */
  const warmStreamRef = useRef<MediaStream | null>(null);
  const warmPromiseRef = useRef<Promise<MediaStream> | null>(null);
  const warmReleaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setSpeechState = useCallback((next: AssistantSpeechState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const stopVisualizer = useCallback(() => {
    recordingActiveRef.current = false;
    if (levelRafRef.current != null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    void audioContextRef.current?.close().catch(() => {});
    audioContextRef.current = null;
    vizStreamRef.current?.getTracks().forEach((t) => t.stop());
    vizStreamRef.current = null;
    setAudioLevels(IDLE_LEVELS);
  }, []);

  /** Libera o mic pré-aquecido (para os tracks, tira o indicador de gravação). */
  const releaseWarmStream = useCallback(() => {
    if (warmReleaseTimerRef.current) {
      clearTimeout(warmReleaseTimerRef.current);
      warmReleaseTimerRef.current = null;
    }
    warmStreamRef.current?.getTracks().forEach((t) => t.stop());
    warmStreamRef.current = null;
    warmPromiseRef.current = null;
  }, []);

  /** Agenda a liberação do mic morno após inatividade (não segura o mic pra sempre). */
  const scheduleWarmRelease = useCallback(() => {
    if (warmReleaseTimerRef.current) clearTimeout(warmReleaseTimerRef.current);
    warmReleaseTimerRef.current = setTimeout(() => {
      if (stateRef.current === "idle") releaseWarmStream();
    }, WARM_RELEASE_MS);
  }, [releaseWarmStream]);

  const cleanupStream = useCallback(() => {
    stopVisualizer();
    // Não para o stream morno — ele fica vivo pra próxima gravação começar instantânea.
    const s = recordStreamRef.current;
    if (s && s !== warmStreamRef.current) {
      s.getTracks().forEach((t) => t.stop());
    }
    recordStreamRef.current = null;
    recorderRef.current = null;
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    scheduleWarmRelease();
  }, [stopVisualizer, scheduleWarmRelease]);

  const startVisualizer = useCallback(async (stream: MediaStream) => {
    try {
      const ctx = new AudioContext();
      audioContextRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;

      // Mantém o grafo de áudio ativo (alguns browsers só processam com destino).
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      source.connect(analyser);
      analyser.connect(silentGain);
      silentGain.connect(ctx.destination);

      const timeBuf = new Uint8Array(analyser.fftSize);
      const freqBuf = new Uint8Array(analyser.frequencyBinCount);
      recordingActiveRef.current = true;

      const tick = () => {
        if (!recordingActiveRef.current) return;

        analyser.getByteTimeDomainData(timeBuf as Uint8Array<ArrayBuffer>);
        analyser.getByteFrequencyData(freqBuf as Uint8Array<ArrayBuffer>);

        let sum = 0;
        for (let i = 0; i < timeBuf.length; i++) {
          const v = (timeBuf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / timeBuf.length);
        if (rms > peakLevelRef.current) peakLevelRef.current = rms;

        // VAD: envia sozinho após o usuário falar e ficar em silêncio por VAD_HANG_MS.
        if (
          autoStopRef.current &&
          !autoStopFiredRef.current &&
          stateRef.current === "recording"
        ) {
          const now = performance.now();
          if (rms >= VAD_SPEECH_RMS) hasSpokenRef.current = true;
          if (rms >= VAD_SILENCE_RMS) {
            silenceStartRef.current = 0; // ainda há som
          } else if (hasSpokenRef.current) {
            if (silenceStartRef.current === 0) {
              silenceStartRef.current = now;
            } else if (now - silenceStartRef.current >= VAD_HANG_MS) {
              autoStopFiredRef.current = true;
              finishRecordingRef.current();
            }
          }
        }

        const voiceBoost = Math.min(1, rms * 5);

        const step = Math.max(1, Math.floor(freqBuf.length / VISUALIZER_BAR_COUNT));
        const nextLevels: number[] = [];
        for (let i = 0; i < VISUALIZER_BAR_COUNT; i++) {
          const idx = Math.min(freqBuf.length - 1, i * step);
          const freqLevel = freqBuf[idx] / 255;
          const wave = Math.min(1, Math.max(freqLevel * 1.6, voiceBoost * 0.75));
          nextLevels.push(Math.max(0.08, wave));
        }
        setAudioLevels(nextLevels);
        levelRafRef.current = requestAnimationFrame(tick);
      };
      levelRafRef.current = requestAnimationFrame(tick);
    } catch {
      setAudioLevels(IDLE_LEVELS);
    }
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;

    let cancelled = false;
    let status: PermissionStatus | null = null;

    navigator.permissions
      .query({ name: "microphone" as PermissionName })
      .then((result) => {
        if (cancelled) return;
        status = result;
        setMicPermission(result.state as MicPermissionState);
        result.onchange = () => {
          setMicPermission(result.state as MicPermissionState);
        };
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (status) status.onchange = null;
    };
  }, []);

  /** Restaura o microfone salvo pelo usuário (deviceId) na montagem. */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(MIC_DEVICE_STORAGE_KEY) || "";
    selectedDeviceIdRef.current = saved;
    setSelectedDeviceId(saved);
  }, []);

  /** Enumera os microfones disponíveis (labels só vêm preenchidas após a 1ª permissão). */
  const refreshDevices = useCallback(async (): Promise<AudioInputDevice[]> => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const mics = devs
        .filter((d) => d.kind === "audioinput" && d.deviceId)
        .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Microfone ${i + 1}` }));
      setAudioDevices(mics);
      return mics;
    } catch {
      return [];
    }
  }, []);

  /** Fixa o microfone escolhido pelo usuário — passa a ser pedido com deviceId exato. */
  const selectDevice = useCallback(
    (deviceId: string) => {
      selectedDeviceIdRef.current = deviceId;
      setSelectedDeviceId(deviceId);
      preferRawAudioRef.current = false; // troca manual reseta o fallback de áudio cru
      releaseWarmStream(); // o próximo warm reacquire com o novo device
      if (typeof window !== "undefined") {
        if (deviceId) window.localStorage.setItem(MIC_DEVICE_STORAGE_KEY, deviceId);
        else window.localStorage.removeItem(MIC_DEVICE_STORAGE_KEY);
      }
    },
    [releaseWarmStream],
  );

  useEffect(() => {
    void refreshDevices();
    if (typeof navigator === "undefined" || !navigator.mediaDevices) return;
    const handler = () => void refreshDevices();
    navigator.mediaDevices.addEventListener?.("devicechange", handler);
    return () => navigator.mediaDevices.removeEventListener?.("devicechange", handler);
  }, [refreshDevices]);

  const transcribeBlob = useCallback(
    async (blob: Blob, extension: string) => {
      setSpeechState("transcribing");
      try {
        // No Teo o áudio vai cru para /api/teo/transcrever (Whisper da VM), com o tipo no cabeçalho.
        void extension;
        const res = await fetch("/api/teo/transcrever", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": (blob.type || "audio/webm").split(";")[0] },
          body: blob,
        });

        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          message?: string;
          userMessage?: string;
        };

        if (!res.ok) {
          const msg =
            data.userMessage ||
            data.message ||
            (res.status === 422
              ? "Não detectamos sua voz no áudio gravado. Verifique o microfone selecionado e fale mais perto."
              : res.status === 429
                ? "Muitas gravações em sequência. Aguarde um instante."
                : "Não foi possível transcrever o áudio.");
          onError?.(msg);
          return;
        }

        const text = String(data.text || "").trim();
        if (!text) {
          onError?.("Não foi possível entender o áudio. Tente falar de novo.");
          return;
        }
        onTranscript(text);
      } catch {
        onError?.("Falha de conexão ao transcrever. Verifique sua internet.");
      } finally {
        setSpeechState("idle");
      }
    },
    [onError, onTranscript, setSpeechState],
  );

  const beginRecordingWithStream = useCallback(
    (stream: MediaStream) => {
      const track = ensureLiveAudioTrack(stream);
      if (!track) {
        releaseWarmStream(); // stream morno morreu — força reaquisição na próxima
        cleanupStream();
        setSpeechState("idle");
        onError?.("Não foi possível acessar o microfone. Tente de novo.");
        return;
      }

      recordStreamRef.current = stream;
      chunksRef.current = [];
      recordStartedAtRef.current = Date.now();
      skipTranscribeRef.current = false;
      peakLevelRef.current = 0;
      trackMutedRef.current = track.muted;
      hasSpokenRef.current = false;
      silenceStartRef.current = 0;
      autoStopFiredRef.current = false;
      setMicPermission("granted");
      setMicHelp(null);

      // MediaStreamTrack.muted = a fonte parou de entregar áudio (mic mutado no SO
      // ou tomado por outro app em acesso exclusivo). Track "live" mas mudo = silêncio.
      track.onmute = () => {
        trackMutedRef.current = true;
      };
      track.onunmute = () => {
        trackMutedRef.current = false;
      };

      if (process.env.NODE_ENV !== "production") {
        // Diagnóstico: qual device o getUserMedia realmente pegou + settings efetivos.
        const settings = track.getSettings?.() ?? {};
        console.info("[Teo voz] device capturado", {
          label: track.label,
          deviceId: settings.deviceId,
          muted: track.muted,
          readyState: track.readyState,
          sampleRate: (settings as MediaTrackSettings & { sampleRate?: number }).sampleRate,
          channelCount: (settings as MediaTrackSettings & { channelCount?: number }).channelCount,
        });
        navigator.mediaDevices
          ?.enumerateDevices?.()
          .then((devs) => {
            console.info(
              "[Kore voz] microfones disponíveis",
              devs
                .filter((d) => d.kind === "audioinput")
                .map((d) => ({ label: d.label, deviceId: d.deviceId })),
            );
          })
          .catch(() => {});
      }

      try {
        vizStreamRef.current = stream.clone();
        void startVisualizer(vizStreamRef.current);
      } catch {
        void startVisualizer(stream);
      }

      const { mimeType, extension } = mimeRef.current;
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128_000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 128_000 });

      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onerror = () => {
        cleanupStream();
        setSpeechState("idle");
        onError?.("Erro ao gravar áudio. Tente novamente.");
      };

      recorder.onstop = () => {
        window.setTimeout(() => {
          const durationMs = Date.now() - recordStartedAtRef.current;
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || mimeType || "audio/webm",
          });
          const shouldSkip = skipTranscribeRef.current;
          skipTranscribeRef.current = false;
          cleanupStream();

          if (shouldSkip) {
            setSpeechState("idle");
            return;
          }

          const peakRms = peakLevelRef.current;
          if (process.env.NODE_ENV !== "production") {
            // Diagnóstico: se peakRms ~0 com blob cheio, o microfone não captou som (não é o Whisper).
            console.info("[Teo voz] gravação finalizada", {
              durationMs,
              blobBytes: blob.size,
              mimeType: blob.type,
              peakRms: Number(peakRms.toFixed(4)),
              rawAudio: preferRawAudioRef.current,
            });
          }

          if (durationMs < MIN_RECORD_MS) {
            setSpeechState("idle");
            onError?.("Gravação muito curta. Fale por pelo menos 1 segundo e toque em enviar.");
            return;
          }
          if (blob.size < 800) {
            setSpeechState("idle");
            onError?.("Áudio incompleto. Fale um pouco mais e toque em enviar.");
            return;
          }

          // Captura muda: o track existe e gera bytes, mas não há sinal de áudio.
          // Não adianta mandar pro Whisper (voltaria "empty"); tenta captura crua na próxima.
          if (peakRms < SILENT_PEAK_RMS) {
            setSpeechState("idle");
            if (trackMutedRef.current) {
              // Causa mais provável: mic mutado no sistema ou em uso por outro programa.
              onError?.(
                "Seu microfone está mudo. Verifique se ele não está silenciado no Windows (Som → Entrada) " +
                  "ou sendo usado por outro app (Zoom, Teams, Discord) e tente de novo.",
                { persistent: true },
              );
              return;
            }
            const alreadyRaw = preferRawAudioRef.current;
            preferRawAudioRef.current = true;
            onError?.(
              alreadyRaw
                ? "O microfone não está captando som. Confira se o dispositivo certo está selecionado no navegador e no Windows, e se não está mudo."
                : "Não chegou som do microfone. Ajustei a captura de áudio. Toque no microfone e fale de novo.",
            );
            return;
          }

          void transcribeBlob(blob, extension);
        }, 200);
      };

      recorder.start(250);
      setSpeechState("recording");

      maxTimerRef.current = setTimeout(() => {
        finishRecordingRef.current();
      }, MAX_RECORD_MS);
    },
    [cleanupStream, onError, releaseWarmStream, setSpeechState, startVisualizer, transcribeBlob],
  );

  const finishRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      cleanupStream();
      setSpeechState("idle");
      return;
    }
    if (recorder.state === "recording") {
      try {
        recorder.requestData();
      } catch {
        /* alguns browsers não suportam */
      }
    }
    recorder.stop();
  }, [cleanupStream, setSpeechState]);

  const cancelRecording = useCallback(() => {
    if (stateRef.current === "transcribing") return;
    skipTranscribeRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      return;
    }
    cleanupStream();
    setSpeechState("idle");
  }, [cleanupStream, setSpeechState]);

  useEffect(() => {
    micPermissionRef.current = micPermission;
    disabledRef.current = disabled;
    finishRecordingRef.current = finishRecording;
    autoStopRef.current = autoStop;
  }, [micPermission, disabled, finishRecording, autoStop]);

  /**
   * Constraints de áudio:
   * - deviceId exato quando o usuário escolheu um mic (senão o Chrome usa o default do SO,
   *   ignorando a seleção do balão de permissão — foi a causa do "pega o device errado").
   * - filtros NS/AGC/EC por padrão; caem fora no fallback de áudio cru (captura muda).
   */
  const buildAudioRequest = useCallback((): MediaStreamConstraints["audio"] => {
    const c: MediaTrackConstraints = {};
    if (!preferRawAudioRef.current) {
      c.echoCancellation = true;
      c.noiseSuppression = true;
      c.autoGainControl = true;
    }
    if (selectedDeviceIdRef.current) {
      c.deviceId = { exact: selectedDeviceIdRef.current };
    }
    return Object.keys(c).length ? c : true;
  }, []);

  /** Adquire (ou reaproveita) o stream do mic. Mantido vivo pra gravação iniciar instantânea. */
  const ensureWarmStream = useCallback((): Promise<MediaStream> => {
    const existing = warmStreamRef.current;
    if (existing && existing.getAudioTracks()[0]?.readyState === "live") {
      return Promise.resolve(existing);
    }
    if (warmPromiseRef.current) return warmPromiseRef.current;
    const p = navigator.mediaDevices
      .getUserMedia({ audio: buildAudioRequest() })
      .then((stream) => {
        warmStreamRef.current = stream;
        warmPromiseRef.current = null;
        return stream;
      })
      .catch((err) => {
        warmPromiseRef.current = null;
        throw err;
      });
    warmPromiseRef.current = p;
    return p;
  }, [buildAudioRequest]);

  /**
   * Pré-aquece o microfone (chamar no pointerdown/hover do botão). Com AirPods/Bluetooth,
   * a troca pro perfil de headset leva um tempo — adquirir antes evita perder o início da fala.
   */
  const warmUp = useCallback(() => {
    if (disabledRef.current || !isAssistantSpeechSupported()) return;
    void ensureWarmStream().catch(() => {});
    scheduleWarmRelease();
  }, [ensureWarmStream, scheduleWarmRelease]);

  const startRecording = useCallback(() => {
    if (disabledRef.current || stateRef.current !== "idle") return;

    if (!isAssistantSpeechSupported()) {
      onError?.(
        window.isSecureContext
          ? "Seu navegador não suporta gravação de voz. Use Chrome, Edge ou Safari."
          : "O microfone só funciona em conexão segura (HTTPS).",
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onError?.("Gravação de voz não disponível neste navegador.");
      return;
    }

    // Se o mic já está morno, o stream resolve na hora e a gravação começa sem atraso.
    const alreadyWarm =
      warmStreamRef.current?.getAudioTracks()[0]?.readyState === "live";
    if (!alreadyWarm) setSpeechState("requesting");

    ensureWarmStream()
      .then((stream) => {
        void refreshDevices(); // labels ficam disponíveis após a permissão
        beginRecordingWithStream(stream);
      })
      .catch((err: unknown) => {
        releaseWarmStream();
        cleanupStream();
        setSpeechState("idle");

        // Device escolhido sumiu (desconectou): limpa a seleção e pede pra tentar de novo.
        if (err instanceof DOMException && err.name === "OverconstrainedError" && selectedDeviceIdRef.current) {
          selectDevice("");
          onError?.("O microfone selecionado não está mais disponível. Escolha outro e tente de novo.", {
            persistent: true,
          });
          return;
        }

        const permissionAfterError: MicPermissionState = isMicPermissionDeniedError(err)
          ? "denied"
          : micPermissionRef.current;
        if (permissionAfterError === "denied") {
          setMicPermission("denied");
          setMicHelp(getMicPermissionHelp());
        }

        onError?.(micAccessErrorMessage(err, permissionAfterError), {
          persistent: permissionAfterError === "denied",
        });
      });
  }, [
    beginRecordingWithStream,
    cleanupStream,
    ensureWarmStream,
    onError,
    refreshDevices,
    releaseWarmStream,
    selectDevice,
    setSpeechState,
  ]);

  useEffect(() => {
    return () => {
      skipTranscribeRef.current = true;
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
      cleanupStream();
      releaseWarmStream();
    };
  }, [cleanupStream, releaseWarmStream]);

  const voiceMode = state !== "idle";

  return {
    state,
    voiceMode,
    audioLevels,
    micPermission,
    micHelp,
    dismissMicHelp: () => setMicHelp(null),
    isSupported: isAssistantSpeechSupported(),
    startRecording,
    finishRecording,
    cancelRecording,
    warmUp,
    audioDevices,
    selectedDeviceId,
    selectDevice,
    refreshDevices,
  };
}
