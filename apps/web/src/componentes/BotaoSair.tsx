"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "ui";
import { authCliente } from "@/lib/auth-cliente";

/** Sai da conta e volta para /entrar. `className` e `children` servem à casca (menu da conta). */
export function BotaoSair({ className, children }: { className?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={saindo}
      className={className}
      onClick={async () => {
        setSaindo(true);
        await authCliente.signOut();
        router.replace("/entrar");
        router.refresh();
      }}
    >
      {children ?? "Sair"}
    </Button>
  );
}
