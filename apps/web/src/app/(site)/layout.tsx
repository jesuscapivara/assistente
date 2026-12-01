import { GuardarIndicacao } from "@/componentes/indicacao/Registro";
import { Medicao } from "@/componentes/site/Medicao";
import type { Metadata } from "next";
import "./marca.css";

// A landing é a única página pública que deve aparecer na busca; o resto do app
// continua com o robots: { index: false } do layout raiz.
export const metadata: Metadata = {
  title: "KoreOS Teo · o seu WhatsApp com memória",
  description:
    "Saiba quem está esperando resposta sua no WhatsApp. O Teo lê o WhatsApp, a agenda e o e-mail que você encaminha, avisa na hora e entrega tudo ao Claude ou ChatGPT que você já usa. Nada sai sem o seu sim. A partir de R$ 39/mês.",
  robots: { index: true, follow: true },
};

/** Visual da marca Limão (copiado da landing do KoreOS), só nas páginas do site. */
export default function LayoutSite({ children }: { children: React.ReactNode }) {
  return (
    <div className="kore">
      <GuardarIndicacao />
      <Medicao />
      {children}
    </div>
  );
}
