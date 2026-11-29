import type { ElementType } from "react";
import { IconeAtividade, IconeConfiguracoes, IconeInicio, IconePessoas } from "@/componentes/marca/IconesKore";

/**
 * O menu do Teo: uma fonte só para o trilho do computador, a barra do celular e o
 * título da barra de cima (no KoreOS é o `useMainNav`, com RBAC; aqui é fixo).
 */
export type ItemDoMenu = {
  href: string;
  label: string;
  icon: ElementType;
  /** Outras rotas que acendem este item (Conexões mora em Ajustes). */
  tambem?: string[];
};

export const MENU: ItemDoMenu[] = [
  { href: "/inicio", label: "Agora", icon: IconeInicio },
  { href: "/pessoas", label: "Pessoas", icon: IconePessoas },
  { href: "/atividade", label: "Atividade", icon: IconeAtividade },
  { href: "/ajustes", label: "Ajustes", icon: IconeConfiguracoes, tambem: ["/conexoes", "/email"] },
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
  "/conexoes": "Conexões",
  "/email": "E-mail",
};

export function tituloDaPagina(pathname: string): string {
  const chave = Object.keys(TITULOS)
    .sort((a, b) => b.length - a.length)
    .find((k) => casa(pathname, k));
  return chave ? TITULOS[chave] : "KoreOS Teo";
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
