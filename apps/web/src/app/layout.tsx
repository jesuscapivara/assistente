import type { Metadata } from "next";
import { DM_Mono, Figtree, Outfit } from "next/font/google";
import "./globals.css";
import { KORE_THEME_INIT_SCRIPT } from "@/lib/koreThemeInitScript";
import { estiloDaMarca, MARCA } from "@/lib/marca";

// Nome decidido em 28/11/2026. No dia a dia o assistente é "o Teo".
const NOME = MARCA.nomeCompleto;

// Fontes do visual Kore, iguais às do frontend do KoreOS (src/app/layout.tsx de lá):
// Figtree no texto, Outfit nos títulos e números, DM Mono nos dados. O kore.css lê as
// variáveis --font-figtree, --font-outfit e --font-dm-mono.
const figtree = Figtree({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600"], variable: "--font-figtree", display: "swap" });
const outfit = Outfit({ subsets: ["latin", "latin-ext"], weight: ["300", "400", "500", "800"], variable: "--font-outfit", display: "swap", preload: false });
const dmMono = DM_Mono({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-dm-mono", display: "swap", preload: false });

export const metadata: Metadata = {
  title: NOME,
  description: MARCA.descricao,
  robots: { index: false },
  // Na tela inicial do iPhone o ícone vem daqui; no Android, do manifesto. O ícone da aba precisa
  // estar declarado aqui também: com `icons` preenchido, o Next não injeta o app/icon.svg sozinho
  // (a aba ficava sem favicon). O PNG é a reserva para navegador que não lê SVG.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: MARCA.icone192, type: "image/png", sizes: "192x192" },
    ],
    apple: MARCA.apple,
  },
  appleWebApp: { capable: true, title: MARCA.nome, statusBarStyle: "black-translucent" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  // Marca com cor própria (MARCA_COR): o acento entra pela paleta do kore.css; o Teo segue sem nada.
  const marca = estiloDaMarca();
  return (
    // suppressHydrationWarning: o script abaixo põe o data-theme antes do React hidratar.
    <html
      lang="pt-BR"
      data-visual="kore"
      data-palette={marca.palette}
      style={marca.style as React.CSSProperties | undefined}
      suppressHydrationWarning
      className={`${figtree.variable} ${outfit.variable} ${dmMono.variable}`}
    >
      <head>
        {/* Tema antes da pintura (claro, escuro ou o do aparelho), como no KoreOS. */}
        <script dangerouslySetInnerHTML={{ __html: KORE_THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
