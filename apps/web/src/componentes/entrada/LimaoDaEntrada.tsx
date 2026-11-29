"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { MascoteKore } from "@/componentes/mascote/MascoteKore";
import type { NomeExpressao } from "@/componentes/mascote/expressoes";
import { contornoDoLimao } from "@/componentes/mascote/limao";
import { ouvirLogin, type SinalDoLogin } from "@/lib/sinaisDoLogin";

/**
 * O limão da tela de entrada (ML-08, maquete aprovada pelo Lucas em 05/10/2026). É o
 * mesmo mascote do assistente, sem os satélites:
 *
 * - **chega:** o contorno de mão é desenhado (depois do fio) e o limão ganha cor;
 * - **acompanha:** olha o e-mail que a pessoa digita, fecha os olhos na senha (espia
 *   se ela mostrar a senha), pensa no código do aparelho e nas duas etapas;
 * - **erra:** treme e sua suco; se já tinha sido cortado, renasce;
 * - **entra:** é cortado e vira a fatia, enquanto o sistema carrega.
 *
 * Escuta os sinais do formulário (`sinaisDoLogin`) e o foco dos campos dentro de
 * `[data-entrada-form]`; não depende do formulário por dentro.
 */
function ehSenha(el: Element | null): boolean {
  if (!(el instanceof HTMLInputElement)) return false;
  const a = `${el.autocomplete} ${el.name} ${el.id}`.toLowerCase();
  return el.type === "password" || /password|senha/.test(a);
}

function ehCampoDeTexto(el: Element | null): el is HTMLInputElement {
  return (
    el instanceof HTMLInputElement &&
    ["text", "email", "password", "tel", "number"].includes(el.type)
  );
}

export const LimaoDaEntrada = forwardRef<
  HTMLDivElement,
  { tamanho: number; onEntrando?: (entrando: boolean) => void }
>(function LimaoDaEntrada({ tamanho, onEntrando }, ref) {
  const [sinal, setSinal] = useState<SinalDoLogin>("formulario");
  const [campo, setCampo] = useState<"email" | "senha" | "senhaVisivel" | null>(
    null,
  );
  const [ponto, setPonto] = useState<{ x: number; y: number } | null>(null);
  const [sua, setSua] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [ops, setOps] = useState(false);
  // O traço de mão mede o caminho no DOM, então só existe no navegador. Calculado
  // depois da montagem: no `useMemo` com `typeof document`, o servidor desenhava sem
  // contorno e o cliente com, e o React acusava erro de hidratação 418 em toda tela
  // de entrada (UAT 12/10/2026, X12).
  const [contorno, setContorno] = useState("");
  useEffect(() => setContorno(contornoDoLimao()), []);
  const avisar = useRef(onEntrando);
  avisar.current = onEntrando;

  useEffect(
    () =>
      ouvirLogin((s) => {
        setSinal(s);
        if (s === "entrando") {
          setAberto(true);
          avisar.current?.(true);
        }
        if (s === "erro") {
          setAberto(false); // se tinha cortado (Google cancelado), renasce
          avisar.current?.(false);
          setOps(true);
          setSua(true);
          window.setTimeout(() => setOps(false), 1800);
          window.setTimeout(() => setSua(false), 2600);
        }
      }),
    [],
  );

  // o campo em foco: o e-mail é olhado onde o texto termina; a senha fecha os olhos
  useEffect(() => {
    const ler = () => {
      const el = document.activeElement;
      if (!el || !el.closest("[data-entrada-form]") || !ehCampoDeTexto(el)) {
        setCampo(null);
        setPonto(null);
        return;
      }
      if (ehSenha(el)) {
        setCampo(el.type === "password" ? "senha" : "senhaVisivel");
        setPonto(null);
        return;
      }
      setCampo("email");
      const r = el.getBoundingClientRect();
      const larguraDoTexto = Math.min(r.width - 16, 8 + el.value.length * 7.4);
      setPonto({ x: r.left + larguraDoTexto, y: r.top + r.height / 2 });
    };
    // focusout e o botão de mostrar a senha (troca o tipo sem mudar o foco): lê depois
    const depois = () => window.setTimeout(ler, 0);
    document.addEventListener("focusin", ler);
    document.addEventListener("focusout", depois);
    document.addEventListener("input", ler);
    document.addEventListener("click", depois);
    return () => {
      document.removeEventListener("focusin", ler);
      document.removeEventListener("focusout", depois);
      document.removeEventListener("input", ler);
      document.removeEventListener("click", depois);
    };
  }, []);

  const expressao: NomeExpressao = ops
    ? "ops"
    : campo === "senha"
      ? "piscando"
      : campo === "senhaVisivel"
        ? "curioso"
        : campo === "email"
          ? "ouvindo"
          : sinal === "aparelho" || sinal === "duasEtapas"
            ? "pensando"
            : "neutro";

  return (
    <div
      ref={ref}
      className="entrada-limao relative"
      style={{ width: tamanho, height: tamanho }}
    >
      <MascoteKore
        tamanho={tamanho}
        expressao={expressao}
        olhaCursor
        olharPara={ponto}
        semSatelites
        sua={sua}
        aberto={aberto}
        className="entrada-limao-corpo"
      />
      {contorno ? (
        <svg
          viewBox="-62 -62 124 124"
          aria-hidden
          className="entrada-limao-contorno pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <g transform="translate(0 2) scale(0.5)">
            <path
              d={contorno}
              pathLength={1}
              fill="none"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          </g>
        </svg>
      ) : null}
    </div>
  );
});
