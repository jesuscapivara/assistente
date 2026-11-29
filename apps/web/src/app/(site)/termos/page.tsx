import type { Metadata } from "next";
import { EMPRESA } from "@/componentes/site/constantes";
import { PaginaLegal, TextoCorrido } from "@/componentes/site/PaginaLegal";
import { TERMOS_ATUALIZADO, TERMOS_SECOES, TERMOS_VERSAO } from "@/componentes/site/termos";

export const metadata: Metadata = {
  title: "Termos de uso · KoreOS Teo",
  description: "Termos de uso do KoreOS Teo, o assistente que dá memória ao seu WhatsApp.",
  robots: { index: true, follow: false },
};

/** Termos de uso: o texto vem de `componentes/site/termos.ts`, que é o que o cadastro aceita. */
export default function Termos() {
  return (
    <PaginaLegal
      carimbo="Termos"
      titulo="Termos de"
      destaque="Uso"
      meta={
        <>
          <p>
            Versão {TERMOS_VERSAO} · Última atualização: {TERMOS_ATUALIZADO}
          </p>
          <p>
            {EMPRESA.razao} · CNPJ {EMPRESA.cnpj}
          </p>
        </>
      }
      secoes={TERMOS_SECOES.map((s) => ({ titulo: s.titulo, conteudo: <TextoCorrido texto={s.texto} /> }))}
    />
  );
}
