"use client";

import { Check, Loader2, Mic, X } from "lucide-react";
import { useCallback, useState } from "react";
import { cn } from "ui";
import { useAssistantSpeech } from "@/lib/useAssistantSpeech";

/**
 * Botão de ditado, no mesmo jeito do assistente do KoreOS (Lucas, 29/11/2026: "lá tá funcionando
 * 100%"): grava pelo microfone, mostra o volume em barras, envia sozinho quando a pessoa para de
 * falar e transcreve no Whisper do Teo. Pede a permissão do navegador e, se estiver bloqueada,
 * mostra o passo a passo do navegador dela. Funciona em qualquer navegador com microfone.
 */
export function Ditado({ aoFalar, className }: { aoFalar: (texto: string) => void; className?: string }) {
  const [erro, setErro] = useState("");
  const aoTexto = useCallback(
    (t: string) => {
      setErro("");
      aoFalar(t);
    },
    [aoFalar],
  );
  const fala = useAssistantSpeech({ onTranscript: aoTexto, onError: (m) => setErro(m) });

  if (!fala.isSupported) return null;

  const gravando = fala.state === "recording";
  const escrevendo = fala.state === "transcribing";

  return (
    <div className={cn("flex w-full flex-col items-end gap-2", className)}>
      {fala.voiceMode ? (
        <div className="flex w-full items-center gap-2 rounded-xl border border-[var(--color-primary)] bg-[var(--accent-soft)] px-2 py-1.5">
          <button
            type="button"
            onClick={() => fala.cancelRecording()}
            disabled={escrevendo}
            aria-label="Cancelar gravação"
            className="grid size-8 shrink-0 place-items-center rounded-full text-[var(--color-text-secondary)] hover:bg-[var(--color-surface)] disabled:opacity-40"
          >
            <X size={16} />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span aria-hidden className="flex h-6 items-center gap-[2px]">
              {fala.audioLevels.map((n, i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full bg-[var(--accent-text)] transition-[height] duration-75"
                  style={{ height: `${Math.max(12, Math.round(n * 100))}%`, opacity: gravando ? 1 : 0.4 }}
                />
              ))}
            </span>
            <span className="truncate text-sm text-[var(--color-text-secondary)]">
              {fala.state === "requesting" ? "Abrindo o microfone…" : escrevendo ? "Escrevendo o que você falou…" : "Ouvindo. Quando parar de falar, eu escrevo."}
            </span>
          </div>
          <button
            type="button"
            onClick={() => fala.finishRecording()}
            disabled={!gravando}
            aria-label="Terminar e escrever"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-primary)] px-3 py-1.5 text-sm font-medium text-[var(--color-on-primary,#0b0b0b)] disabled:opacity-60"
          >
            {escrevendo ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Pronto
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {fala.audioDevices.length > 1 ? (
            <select
              value={fala.selectedDeviceId}
              onChange={(e) => fala.selectDevice(e.target.value)}
              aria-label="Microfone"
              className="h-8 max-w-[200px] truncate rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-caption text-[var(--color-text-secondary)]"
            >
              <option value="">Microfone padrão</option>
              {fala.audioDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => fala.startRecording()}
            onPointerEnter={() => fala.micPermission === "granted" && fala.warmUp()}
            onPointerDown={() => fala.warmUp()}
            title={fala.micPermission === "denied" ? "Microfone bloqueado. Veja como liberar abaixo." : "Falar (o navegador pede permissão do microfone)"}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-primary)]"
          >
            <Mic size={15} aria-hidden /> Falar
          </button>
        </div>
      )}

      {erro && !fala.micHelp ? <p className="m-0 w-full text-right text-caption text-[var(--state-bad-text)]">{erro}</p> : null}

      {fala.micHelp ? (
        <div role="region" aria-label="Como liberar o microfone" className="w-full rounded-xl border border-[var(--state-warn)] bg-[var(--state-warn-soft)] p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <strong className="text-[var(--color-text-primary)]">{fala.micHelp.title}</strong>
            <button
              type="button"
              onClick={() => {
                fala.dismissMicHelp();
                setErro("");
              }}
              aria-label="Fechar instruções do microfone"
              className="text-[var(--color-text-secondary)]"
            >
              <X size={14} />
            </button>
          </div>
          <p className="m-0 mt-1 text-[var(--color-text-secondary)]">{fala.micHelp.summary}</p>
          <ol className="m-0 mt-2 list-decimal space-y-1 pl-5 text-[var(--color-text-secondary)]">
            {fala.micHelp.steps.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
