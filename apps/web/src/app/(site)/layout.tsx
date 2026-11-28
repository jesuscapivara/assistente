import type { Metadata } from "next";
import "./marca.css";

// A landing é a única página pública que deve aparecer na busca; o resto do app
// continua com o robots: { index: false } do layout raiz.
export const metadata: Metadata = {
  title: "KoreOS Teo · o seu WhatsApp com memória",
  description:
    "O Teo lê o seu WhatsApp, o e-mail e a agenda e entrega tudo ao agente de IA que você já usa. Avisa na hora e não envia nada sem o seu sim. R$ 39 por mês.",
  robots: { index: true, follow: true },
};

/** Visual da marca Limão (copiado da landing do KoreOS), só nas páginas do site. */
export default function LayoutSite({ children }: { children: React.ReactNode }) {
  return <div className="kore">{children}</div>;
}
