"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { MotorMascote, type ItemSatelite } from "./motor";
import type { NomeExpressao } from "./expressoes";

export type MascoteKoreProps = {
  /** lado em px */
  tamanho: number;
  expressao?: NomeExpressao;
  /** pendências do escritório; os três satélites da marca vêm sempre */
  satelites?: ItemSatelite[];
  /** pisca e muda de cara sozinho */
  vivo?: boolean;
  /** olha para o cursor quando ele passa perto */
  olhaCursor?: boolean;
  /**
   * Olha para um ponto da tela (coordenadas do viewport). Enquanto houver ponto, ele
   * vence o cursor: o limão do login olha o campo em que a pessoa digita (ML-08).
   */
  olharPara?: { x: number; y: number } | null;
  /** sem as gotas e sementes em volta (ML-08) */
  semSatelites?: boolean;
  /** sua suco sem pendência grave (senha errada no login) */
  sua?: boolean;
  aoClicarSatelite?: (item: ItemSatelite) => void;
  /**
   * O assistente está aberto (ML-13): ao abrir com o limão adulto ele é cortado e vira
   * a fatia; crescendo, só acorda. Ao fechar depois do corte, renasce da semente.
   * Só o mascote que fica no lugar do botão passa isto; os outros só mostram o estágio.
   */
  aberto?: boolean;
  /** Minutos desde o último corte (`null` = adulto), de `useCrescimentoDoMascote`. */
  minutosDoCorte?: number | null;
  className?: string;
  style?: CSSProperties;
};

/**
 * O mascote do Kore (CP-23): um limão com rosto e satélites que são a vida do
 * escritório (Marca Limão, ML-13). Abaixo de 20 px o rosto some e fica o corpo.
 * Cores fixas da marca: não segue a cor do escritório (decisão do Lucas, 05/10/2026).
 */
export function MascoteKore({
  tamanho,
  expressao = "neutro",
  satelites,
  vivo = true,
  olhaCursor = false,
  olharPara,
  semSatelites = false,
  sua = false,
  aoClicarSatelite,
  aberto,
  minutosDoCorte = null,
  className,
  style,
}: MascoteKoreProps) {
  const ref = useRef<SVGSVGElement>(null);
  const motor = useRef<MotorMascote | null>(null);
  const abertoAgora = useRef(false);
  const rosto = tamanho >= 20;

  useEffect(() => {
    if (!ref.current) return undefined;
    const m = new MotorMascote(ref.current, { tamanho, rosto, vivo, semSatelites }, expressao);
    // nasceu com o painel aberto (cabeçalho e conversa): já é a fatia, sem cortar
    if (abertoAgora.current) m.fatiaDireto();
    motor.current = m;
    return () => {
      m.destruir();
      motor.current = null;
    };
    // o motor é recriado só quando muda o que ele desenha na criação
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tamanho, rosto, vivo, semSatelites]);

  useEffect(() => {
    motor.current?.suar(sua);
  }, [sua, tamanho, rosto, vivo, semSatelites]);

  useEffect(() => {
    motor.current?.expressao(expressao);
  }, [expressao, tamanho, rosto, vivo]);

  const chaveSatelites = JSON.stringify(satelites ?? []);
  useEffect(() => {
    motor.current?.satelites(satelites ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveSatelites, tamanho, rosto, vivo]);

  useEffect(() => {
    motor.current?.crescimento(minutosDoCorte);
  }, [minutosDoCorte, tamanho, rosto, vivo]);

  // abrir corta (adulto) ou acorda; fechar depois do corte faz renascer
  const abertoAntes = useRef<boolean | undefined>(undefined);
  abertoAgora.current = aberto === true;
  useEffect(() => {
    const antes = abertoAntes.current;
    abertoAntes.current = aberto;
    if (!motor.current || aberto === undefined || antes === undefined || antes === aberto) return;
    if (aberto) motor.current.abrir(minutosDoCorte == null || minutosDoCorte >= 5);
    else motor.current.fechar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  useEffect(() => {
    if (motor.current) motor.current.aoClicarSatelite = aoClicarSatelite;
  }, [aoClicarSatelite, tamanho, rosto, vivo]);

  const ponto = useRef(olharPara);
  ponto.current = olharPara;
  const chaveOlhar = olharPara ? `${Math.round(olharPara.x)},${Math.round(olharPara.y)}` : String(olharPara);
  useEffect(() => {
    const p = ponto.current;
    if (p) motor.current?.olharPara(p.x, p.y);
    else if (p === null) motor.current?.olharPara(null);
  }, [chaveOlhar]);

  useEffect(() => {
    if (!olhaCursor) return undefined;
    const mover = (e: PointerEvent) => {
      if (ponto.current) return; // olhando um campo: o cursor não manda
      motor.current?.olharPara(e.clientX, e.clientY);
    };
    const sair = () => {
      if (!ponto.current) motor.current?.olharPara(null);
    };
    window.addEventListener("pointermove", mover, { passive: true });
    document.addEventListener("pointerleave", sair);
    return () => {
      window.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerleave", sair);
    };
  }, [olhaCursor]);

  return (
    <svg
      ref={ref}
      width={tamanho}
      height={tamanho}
      aria-hidden
      className={className}
      style={
        {
          // Marca Limão: tokens primitivos fixos (kore.css), nunca o acento do escritório
          "--mascote-olho": "var(--kp-n-900)",
          "--msc-lima": "var(--kp-brand-400)",
          "--msc-oliva": "var(--kp-brand-600)",
          "--msc-contorno": "var(--kp-brand-700)",
          "--msc-albedo": "var(--kp-n-0)",
          "--msc-semente": "var(--kp-n-50)",
          "--msc-polpa": "color-mix(in srgb, var(--kp-brand-400) 45%, var(--kp-n-0))",
          "--msc-lamina": "var(--kp-n-100)",
          "--msc-cabo": "var(--kp-d-700)",
          "--msc-bolster": "var(--kp-d-400)",
          ...style,
        } as CSSProperties
      }
    />
  );
}
