"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "ui";
import { authCliente } from "@/lib/auth-cliente";

export function BotaoSair() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={saindo}
      onClick={async () => {
        setSaindo(true);
        await authCliente.signOut();
        router.replace("/entrar");
        router.refresh();
      }}
    >
      Sair
    </Button>
  );
}
