import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Casca } from "@/componentes/casca";
import { AssineParaLigar, SemResposta } from "@/componentes/cobranca/AssineParaLigar";
import { lerAssinatura, precisaAssinar } from "@/lib/acesso";
import type { FichaPessoa } from "@/lib/app";
import { lerApiComStatus, lerSessao } from "@/lib/sessao";
import { Ficha } from "./Ficha";

export const dynamic = "force-dynamic";

export default async function PaginaFicha({ params }: { params: Promise<{ jid: string }> }) {
  const sessao = await lerSessao();
  const { jid } = await params;
  if (!sessao) redirect(`/entrar?volta=${encodeURIComponent(`/pessoas/${jid}`)}`);
  const { status, dados: ficha } = await lerApiComStatus<FichaPessoa>(`/api/teo/app/pessoa/${encodeURIComponent(decodeURIComponent(jid))}`);
  // Só o 404 é "essa pessoa não existe"; o resto (assistente parado, sem assinatura, rede) é indisponível.
  if (!ficha && status === 404) notFound();
  if (!ficha) {
    const assinar = precisaAssinar(await lerAssinatura());
    return (
      <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo="Pessoas">
        <div className="mx-auto flex max-w-6xl flex-col gap-4">
          <Link href="/pessoas" className="text-sm">
            ‹ Pessoas
          </Link>
          {assinar ? <AssineParaLigar /> : <SemResposta />}
        </div>
      </Casca>
    );
  }
  return (
    <Casca usuario={{ nome: sessao.user.name, email: sessao.user.email }} titulo={`Pessoas · ${ficha.nome}`}>
      <div className="mx-auto max-w-6xl">
        <Ficha f={ficha} />
      </div>
    </Casca>
  );
}
