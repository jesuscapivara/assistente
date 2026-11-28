"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "ui";

/** Busca por nome, quem é ou assunto em aberto; atualiza a lista sem recarregar a página. */
export function Busca({ inicial, filtro }: { inicial: string; filtro: string }) {
  const router = useRouter();
  const [busca, setBusca] = useState(inicial);
  useEffect(() => {
    if (busca === inicial) return;
    const t = setTimeout(() => router.replace(`/pessoas?${new URLSearchParams({ filtro, ...(busca.trim() ? { busca: busca.trim() } : {}) })}`), 300);
    return () => clearTimeout(t);
  }, [busca, inicial, filtro, router]);
  return <Input label="Buscar" placeholder="Nome, empresa, assunto…" value={busca} onChange={(e) => setBusca(e.target.value)} fullWidth />;
}
