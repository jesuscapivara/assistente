// Copiado de ro7/vm/frontend/src/components/kore/IconesKore.tsx; os do fim (Pessoas, Atividade,
// tema e Sair) são do Teo, na mesma família.
/**
 * Ícones próprios do Kore (CP-36; Lucas, 03/10/2026: "esses ícones do menu lateral são
 * muito genéricos.. conseguimos criar algo proprietário? seguindo o nosso próprio
 * estilo.. os nodes, a logo"). Maquete: `docs/design-system/maquetes-icones-menu-kore.html`.
 *
 * Regras da família:
 *   - grade de 24, traço 1,4 (fino como o da logo; Lucas, 03/10/2026: "diminuir um
 *     pouco a espessura do traço"), pontas e cantos redondos, linhas retas como no "K";
 *   - nó só onde o desenho liga duas coisas (regra do redesign: "nó e linha só onde há
 *     ligação real"), nunca de enfeite;
 *   - o nó é sempre da cor do tema do escritório (`--accent`; Lucas, 03/10/2026), e o
 *     traço é `currentColor`, que o menu escurece no item ativo.
 * Mesma assinatura dos ícones da biblioteca (`size`, `className`), para entrar onde eles
 * entram. A espessura é da família e não aceita a de fora: o menu passa 1,75 para os
 * ícones da biblioteca, e isso engrossaria estes. Ícones de ação (lápis, lixeira, setas)
 * continuam da biblioteca.
 */

import type { ReactNode, SVGProps } from "react";

export type IconeKoreProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number | string;
  /** Aceito e ignorado: a família tem espessura própria (`TRACO`). */
  strokeWidth?: number | string;
};

/** Espessura do traço da família. */
export const TRACO = 1.4;

function no(cx: number, cy: number, r = 2) {
  return <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="var(--accent)" stroke="none" />;
}

function criar(nome: string, desenho: ReactNode) {
  function Icone({ size = 24, strokeWidth: _deFora, className, ...resto }: IconeKoreProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={TRACO}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        data-icone-kore={nome}
        className={className}
        {...resto}
      >
        {desenho}
      </svg>
    );
  }
  Icone.displayName = `IconeKore(${nome})`;
  return Icone;
}

/** Núcleo e ecossistema: o escritório no centro, ligado a tudo (o conceito da marca). */
export const IconeInicio = criar(
  "inicio",
  <>
    <path d="M12 13.5V4.5M12 13.5 4.5 18.5M12 13.5l7.5 5" />
    <path d="M12 4.5 19.5 18.5h-15z" strokeWidth={1.15} />
    {no(12, 13.5, 2.8)}
    {no(12, 4.5)}
    {no(4.5, 18.5)}
    {no(19.5, 18.5)}
  </>,
);

/** A linha dos dados: cada nó é um ponto medido. */
export const IconeRelatorios = criar(
  "relatorios",
  <>
    <path d="M4 4v16h16" />
    <path d="M7.5 15.5 11 11l3.5 2.5L19.5 7" />
    {no(7.5, 15.5)}
    {no(11, 11)}
    {no(14.5, 13.5)}
    {no(19.5, 7)}
  </>,
);

/** O predinho: os nós são onde pilar e laje se ligam, a estrutura. */
export const IconeProjetos = criar(
  "projetos",
  <>
    <path d="M7 20.5V4.5h10v16M4 20.5h16M7 9.5h10M7 14.5h10M12 4.5v16" />
    {no(12, 9.5)}
    {no(12, 14.5)}
  </>,
);

/** Barras ligadas pela dependência: o nó é onde uma libera a outra. */
export const IconeCronograma = criar(
  "cronograma",
  <>
    <path d="M4 6.5h7M10 12h8M14 17.5h6" strokeWidth={2.4} />
    <path d="M11 6.5V12M18 12v5.5" />
    {no(11, 12)}
    {no(18, 17.5)}
  </>,
);

/** O calendário, com o compromisso marcado. */
export const IconeAgenda = criar(
  "agenda",
  <>
    <path d="M4.5 6.5h15v13h-15zM4.5 10.5h15M9 4v4M15 4v4" />
    {no(15, 15.5)}
  </>,
);

/** O relógio, com o eixo dos ponteiros como nó. */
export const IconeHoras = criar(
  "horas",
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 12V7M12 12l3.5 3" />
    {no(12, 12, 1.9)}
  </>,
);

/** O calendário, com a linha da semana ligada; o dia de hoje maior. */
export const IconeSemana = criar(
  "semana",
  <>
    <path d="M4.5 6.5h15v13h-15zM4.5 10.5h15M9 4v4M15 4v4M7 15h10" />
    {no(7, 15, 1.4)}
    {no(10.3, 15, 2.1)}
    {no(13.7, 15, 1.4)}
    {no(17, 15, 1.4)}
  </>,
);

/** O documento e o traço da assinatura, que fecha num nó. */
export const IconeAssinaturas = criar(
  "assinaturas",
  <>
    <path d="M6 3.5h8.5L19 8v12.5H6z" />
    <path d="M14.5 3.5V8H19" />
    <path d="M8.5 16.5l2-3 2 3.5 2-3" />
    {no(14.5, 14)}
  </>,
);

/** O funil de vendas: os contatos entram por cima e o negócio sai embaixo. */
export const IconeVendas = criar(
  "vendas",
  <>
    <path d="M4 4.5h16l-6 7.5v5.5l-4 2V12z" />
    {no(8.5, 4.5, 1.6)}
    {no(15.5, 4.5, 1.6)}
    {no(12, 21.6, 1.8)}
  </>,
);

/** A pessoa, ligada ao escritório pelo nó. */
export const IconeClientes = criar(
  "clientes",
  <>
    <circle cx="10" cy="8" r="3.5" />
    <path d="M3.5 20c0-3.6 2.9-6.5 6.5-6.5 1.5 0 2.9.5 4 1.4" />
    <path d="M15.5 17.5h4.5" />
    {no(15.5, 17.5)}
    {no(20, 17.5, 1.5)}
  </>,
);

/** O cifrão: dinheiro à primeira vista; os nós nas pontas da haste. */
export const IconeFinanceiro = criar(
  "financeiro",
  <>
    <path d="M16 7.6c-.8-1.3-2.2-2-4-2-2.4 0-4 1.3-4 3s1.4 2.6 4 3.2 4 1.6 4 3.3-1.6 3-4 3c-1.9 0-3.3-.8-4.2-2.2M12 3v2.6M12 18.4V21" />
    {no(12, 3, 1.7)}
    {no(12, 21, 1.7)}
  </>,
);

/** A caixa do que chega: o nó é o vértice onde as faces se ligam. */
export const IconeFornecedores = criar(
  "fornecedores",
  <>
    <path d="M12 3.5 19.5 7.5v9L12 20.5 4.5 16.5v-9z" />
    <path d="M4.5 7.5 12 11.5l7.5-4M12 11.5v9" />
    {no(12, 11.5)}
  </>,
);

/** O capelo, com o pingente como nó. */
export const IconeAcademy = criar(
  "academy",
  <>
    <path d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
    <path d="M6.5 11v4.5c1.5 1.4 3.4 2 5.5 2s4-.6 5.5-2V11M19.5 10v5.5" />
    {no(19.5, 16.5, 1.5)}
  </>,
);

/** Os controles: cada nó é o botão do ajuste. */
export const IconeConfiguracoes = criar(
  "configuracoes",
  <>
    <path d="M4 6.5h16M4 12h16M4 17.5h16" />
    {no(9, 6.5, 2.2)}
    {no(16, 12, 2.2)}
    {no(7, 17.5, 2.2)}
  </>,
);

/** O alfinete: a ponta é o nó que prende. */
export const IconeFixar = criar(
  "fixar",
  <>
    <path d="M9 4h6M10 4v5l-3 3.5h10L14 9V4M12 12.5v6" />
    {no(12, 19.5, 1.5)}
  </>,
);

/** Soltar o menu: o mesmo alfinete, solto (sem o nó que prende). */
export const IconeSoltar = criar(
  "soltar",
  <>
    <path d="M9 4h6M10 4v5l-3 3.5h10L14 9V4M12 12.5v6" />
    <path d="M4 4l16 16" />
  </>,
);

/* ---- Do Teo (28/11/2026), na mesma família ---- */

/** Duas pessoas ligadas pela conversa: o nó é onde elas se falam. */
export const IconePessoas = criar(
  "pessoas",
  <>
    <circle cx="8.5" cy="8" r="3.2" />
    <circle cx="16.5" cy="9.5" r="2.6" />
    <path d="M2.8 19.5c0-3.2 2.6-5.7 5.7-5.7s5.7 2.5 5.7 5.7M14.2 14.4c.7-.3 1.5-.5 2.3-.5 2.6 0 4.7 2.1 4.7 4.7" />
    {no(12.5, 8.7, 1.5)}
  </>,
);

/** Conectar: uma tomada, que todo mundo reconhece; o nó é onde ela liga. */
export const IconeConectar = criar(
  "conectar",
  <>
    <path d="M9.5 3.5v4M14.5 3.5v4" />
    <path d="M6.5 7.5h11v3.5a5.5 5.5 0 0 1-11 0z" />
    <path d="M12 16.5v3" />
    {no(12, 20.5, 1.6)}
  </>,
);

/** O pulso do que aconteceu: cada nó é um acontecimento. */
export const IconeAtividade = criar(
  "atividade",
  <>
    <path d="M3 12.5h3.5l2.5-6 4 11 2.5-5h5.5" />
    {no(9, 6.5, 1.6)}
    {no(13, 17.5, 1.6)}
    {no(20.5, 12.5, 1.6)}
  </>,
);

/** Tema claro. */
export const IconeSol = criar(
  "sol",
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </>,
);

/** Tema escuro. */
export const IconeLua = criar("lua", <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />);

/** Tema do aparelho. */
export const IconeSistema = criar(
  "sistema",
  <>
    <path d="M3.5 5h17v11h-17zM9 20h6M12 16v4" />
  </>,
);

/** Sair da conta: a porta e a seta para fora. */
export const IconeSair = criar(
  "sair",
  <>
    <path d="M14 4.5H6.5v15H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />
  </>,
);
