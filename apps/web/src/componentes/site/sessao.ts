import { cookies } from "next/headers";

/**
 * Só a presença do cookie de sessão do Teo decide o "Entrar" do cabeçalho: as páginas
 * públicas não chamam a API a cada visita. Cookie vencido leva a /inicio, que manda de
 * volta para /entrar.
 */
export async function temSessao() {
  return (await cookies()).getAll().some((c) => /^(__Secure-)?teo\.session_token$/.test(c.name));
}
