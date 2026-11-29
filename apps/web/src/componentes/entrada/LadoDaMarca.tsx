"use client";

import { useEffect, useRef, useState } from "react";
import { KoreBrandLogo } from "@/componentes/marca/KoreBrandLogo";
import { LimaoTraco } from "@/componentes/marca/LimaoTraco";
import { FioDeMao } from "./FioDeMao";
import { SementesAoVento } from "./SementesAoVento";
import { MARCA } from "@/lib/marca";

/**
 * O lado da marca nas telas de entrada, copiado de ro7/vm/frontend/src/components/entrada/
 * LadoDaMarca.tsx: a frase, as sementes à deriva, o fio de mão e o limão em cima dele.
 * No Teo o limão é o traço leve (LimaoTraco), não o mascote do KoreOS.
 */
function useTelaLarga(): boolean {
  const [larga, setLarga] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const ler = () => setLarga(mq.matches);
    ler();
    mq.addEventListener("change", ler);
    return () => mq.removeEventListener("change", ler);
  }, []);
  return larga;
}

export function LadoDaMarca() {
  const limao = useRef<HTMLDivElement>(null);
  const larga = useTelaLarga();
  const tamanho = larga ? 190 : 110;
  // A base do traço fica a ~4% do fim do desenho; a linha do fio, a 7px do topo dele.
  const encosta = -Math.round(tamanho * 0.04 + 7);

  return (
    <section
      aria-label={MARCA.nomeCompleto}
      className="relative flex min-h-[300px] flex-col overflow-hidden bg-[var(--surface-canvas)] px-6 pt-6 lg:min-h-dvh lg:px-14 lg:pt-11"
    >
      <SementesAoVento alvo={limao} juntar={false} />
      <div className="relative z-10">
        {/* O logo leva de volta à landing: quem caiu no login por engano tem por onde sair. */}
        <a href="/" aria-label={`${MARCA.nomeCompleto}, página inicial`} className="inline-block">
          <KoreBrandLogo size="sm" priority />
        </a>
      </div>
      <p className="relative z-10 m-0 mt-5 max-w-[560px] font-[family-name:var(--font-display)] text-[32px] font-light leading-[0.98] tracking-[-0.035em] text-[var(--text-strong)] [text-wrap:balance] lg:my-auto lg:text-[58px]">
        Seu WhatsApp, lembrado e <b className="font-extrabold">respondido.</b>
      </p>
      <div className="relative z-10 mt-auto">
        <div className="flex justify-end pr-6 lg:pr-16">
          <div ref={limao} className="text-[var(--marca-limao)]">
            {/* O limão é a marca do KoreOS; outra marca põe o símbolo dela em cima do fio. */}
            {MARCA.koreos ? (
              <LimaoTraco forma="simples" tamanho={tamanho} animacao="uma-vez" duracao={2.4} espessura={1.3} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={MARCA.simbolo} alt="" width={tamanho} height={tamanho} style={{ width: tamanho * 0.7, height: tamanho * 0.7 }} />
            )}
          </div>
        </div>
        <div className="-mx-6 text-[var(--text-strong)] lg:-mx-14" style={{ marginTop: encosta }}>
          <FioDeMao />
        </div>
        <p className="m-0 hidden pb-9 pt-14 font-[family-name:var(--font-data)] text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)] lg:block">
          O assistente que lê, lembra e espera o seu sim
        </p>
        <div className="h-5 lg:hidden" />
      </div>
    </section>
  );
}
