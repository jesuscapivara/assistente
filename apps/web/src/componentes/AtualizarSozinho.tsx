"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Mantém a página viva (pedido do Lucas, 29/11/2026: "quando eu conecto as coisas ele não se
 * atualiza, eu preciso atualizar a página"). Quase tudo que liga o Teo acontece fora desta aba:
 * o celular confirma o WhatsApp, o Claude ou o ChatGPT autoriza o conector, o Telegram recebe o
 * Iniciar. Então a página pede o estado de novo a cada `intervalo` enquanto está à vista, e na
 * hora em que a pessoa volta para a aba. Escondida, não pergunta nada.
 *
 * `router.refresh()` refaz só os dados do servidor: o que a pessoa está digitando fica.
 */
export function AtualizarSozinho({ intervalo = 5000 }: { intervalo?: number }) {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const atualizar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const ligar = () => {
      if (timer) clearInterval(timer);
      timer = document.visibilityState === "visible" ? setInterval(atualizar, intervalo) : null;
    };
    const aoVoltar = () => {
      atualizar();
      ligar();
    };
    ligar();
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      if (timer) clearInterval(timer);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [router, intervalo]);
  return null;
}
