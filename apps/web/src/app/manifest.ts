import type { MetadataRoute } from "next";

// O Teo não tem aplicativo: adicionado à tela inicial, o site vira um, e é assim que a
// notificação do navegador (Web Push) funciona também no iPhone (iOS 16.4 ou mais novo).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KoreOS Teo",
    short_name: "Teo",
    description: "Seu assistente no WhatsApp",
    start_url: "/inicio",
    display: "standalone",
    background_color: "#0b0b0b",
    theme_color: "#0b0b0b",
    lang: "pt-BR",
    icons: [
      // O Teo (limão inteiro com os olhos do mascote) em fundo preto, gerado de docs/marca/teo.
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
