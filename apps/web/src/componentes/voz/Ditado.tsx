"use client";

import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "ui";

/** O reconhecimento de voz do navegador (Chrome, Edge, Safari). Firefox não tem: o botão some. */
type Reconhecimento = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function criar(): Reconhecimento | null {
  const w = window as unknown as { SpeechRecognition?: new () => Reconhecimento; webkitSpeechRecognition?: new () => Reconhecimento };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

/**
 * Botão de ditado: fala e o texto entra no campo (pedido do Lucas: "opção de falar via ditado").
 * Cada frase confirmada é entregue a `aoFalar`; o campo decide como juntar.
 */
export function Ditado({ aoFalar, className }: { aoFalar: (texto: string) => void; className?: string }) {
  const [suporta, setSuporta] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [erro, setErro] = useState("");
  const rec = useRef<Reconhecimento | null>(null);
  const falar = useRef(aoFalar);
  falar.current = aoFalar;

  useEffect(() => {
    setSuporta(Boolean(criar()));
    return () => rec.current?.stop();
  }, []);

  function alternar() {
    if (ouvindo) return rec.current?.stop();
    const r = criar();
    if (!r) return;
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) falar.current(e.results[i][0].transcript.trim());
    };
    r.onend = () => setOuvindo(false);
    r.onerror = (e) => {
      setOuvindo(false);
      setErro(e.error === "not-allowed" ? "Libere o microfone no navegador para ditar." : "O ditado parou. Toque de novo para continuar.");
    };
    setErro("");
    rec.current = r;
    r.start();
    setOuvindo(true);
  }

  if (!suporta) return null;
  return (
    <span className={cn("inline-flex flex-col items-end gap-1", className)}>
      <button
        type="button"
        onClick={alternar}
        aria-pressed={ouvindo}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
          ouvindo
            ? "border-[var(--state-bad)] bg-[var(--state-bad-soft)] text-[var(--state-bad-text)]"
            : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] hover:border-[var(--color-primary)]",
        )}
      >
        {ouvindo ? (
          <>
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--state-bad)] opacity-70" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[var(--state-bad)]" />
            </span>
            <MicOff size={15} aria-hidden /> Parar
          </>
        ) : (
          <>
            <Mic size={15} aria-hidden /> Falar
          </>
        )}
      </button>
      {erro ? <span className="text-caption text-[var(--state-bad-text)]">{erro}</span> : null}
    </span>
  );
}
