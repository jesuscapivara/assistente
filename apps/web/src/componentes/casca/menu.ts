import type { ElementType } from "react";
import { IconeAtividade, IconeConectar, IconeConfiguracoes, IconeInicio, IconePessoas } from "@/componentes/marca/IconesKore";
import { MARCA } from "@/lib/marca";

/**
 * O menu do Teo: uma fonte só para o trilho do computador, a barra do celular e o
 * título da barra de cima (no KoreOS é o `useMainNav`, com RBAC; aqui é fixo).
 */
export type ItemDoMenu = {
  href: string;
  label: string;
  icon: ElementType;
  /** Outras rotas que acendem este item (o E-mail é parte do Conectar). */
  tambem?: string[];
};

export const MENU: ItemDoMenu[] = [
  { href: "/inicio", label: "Agora", icon: IconeInicio },
  { href: "/pessoas", label: "Pessoas", icon: IconePessoas },
  { href: "/atividade", label: "Atividade", icon: IconeAtividade },
  // Item próprio desde 29/11/2026 (Lucas: "um usuário sem conhecimento não entende que é ali que
  // ele vai conectar as coisas"). Morava escondido num botão dentro de Ajustes.
  { href: "/conexoes", label: "Conectar", icon: IconeConectar, tambem: ["/email"] },
  { href: "/ajustes", label: "Ajustes", icon: IconeConfiguracoes, tambem: ["/voz"] },
];

function casa(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function itemAtivo(pathname: string, item: ItemDoMenu): boolean {
  return [item.href, ...(item.tambem ?? [])].some((h) => casa(pathname, h));
}

/** Título que a barra de cima mostra; a página pode trocar pela prop `titulo` da Casca. */
const TITULOS: Record<string, string> = {
  "/inicio": "Agora",
  "/pessoas": "Pessoas",
  "/atividade": "Atividade",
  "/ajustes": "Ajustes",
  "/conexoes": "Conectar",
  "/email": "E-mail",
  "/voz": `Como o ${MARCA.nome} fala`,
};

export function tituloDaPagina(pathname: string): string {
  const chave = Object.keys(TITULOS)
    .sort((a, b) => b.length - a.length)
    .find((k) => casa(pathname, k));
  return chave ? TITULOS[chave] : MARCA.nomeCompleto;
}

/** Iniciais para o avatar (o Teo não guarda foto). */
export function iniciais(nome: string): string {
  return (
    nome
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}
