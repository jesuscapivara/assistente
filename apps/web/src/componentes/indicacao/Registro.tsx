"use client";

/**
 * Indique e ganhe (apps/api/src/indicacao.ts), a parte invisível: `GuardarIndicacao` (site) guarda
 * o código do link `?i=CODIGO` no navegador; `RegistrarIndicacao` (casca do app) manda o código
 * uma vez, logo depois do cadastro. Separado do card para a casca não importar o card.
 */
import { useEffect } from "react";

const CHAVE = "teo_indicacao";

export function GuardarIndicacao() {
  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get("i");
    if (!codigo || !/^[A-Za-z0-9]{4,20}$/.test(codigo)) return;
    try {
      localStorage.setItem(CHAVE, codigo.toUpperCase());
    } catch {
      /* sem armazenamento: a indicação não vale, mas o site segue */
    }
  }, []);
  return null;
}

export function RegistrarIndicacao() {
  useEffect(() => {
    let codigo: string | null = null;
    try {
      codigo = localStorage.getItem(CHAVE);
    } catch {
      return;
    }
    if (!codigo) return;
    void fetch("/api/teo/indicacao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo }) })
      // Só apaga quando a API aceitou: numa falha passageira, tenta de novo na próxima visita.
      .then((r) => {
        if (r.ok) localStorage.removeItem(CHAVE);
      })
      .catch(() => undefined);
  }, []);
  return null;
}
