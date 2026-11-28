import { redirect } from "next/navigation";
import { lerSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

/** A raiz só encaminha: quem tem sessão vai para o início, quem não tem, para entrar. */
export default async function Raiz() {
  redirect((await lerSessao()) ? "/inicio" : "/entrar");
}
