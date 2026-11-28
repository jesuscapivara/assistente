import { notFound, redirect } from "next/navigation";
import { Casca } from "@/componentes/casca";
import type { FichaPessoa } from "@/lib/app";
import { lerApi, lerSessao } from "@/lib/sessao";
import { Ficha } from "./Ficha";

export const dynamic = "force-dynamic";

export default async function PaginaFicha({ params }: { params: Promise<{ jid: string }> }) {
  const sessao = await lerSessao();
  const { jid } = await params;
  if (!sessao) redirect(`/entrar?volta=${encodeURIComponent(`/pessoas/${jid}`)}`);
  const ficha = await lerApi<FichaPessoa>(`/api/teo/app/pessoa/${encodeURIComponent(decodeURIComponent(jid))}`);
  if (!ficha) notFound();
  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo={`Pessoas · ${ficha.nome}`}>
      <div className="mx-auto max-w-3xl">
        <Ficha f={ficha} />
      </div>
    </Casca>
  );
}
