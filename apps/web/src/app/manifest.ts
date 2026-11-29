import type { MetadataRoute } from "next";
import { MARCA } from "@/lib/marca";

// O Teo não tem aplicativo: adicionado à tela inicial, o site vira um, e é assim que a
// notificação do navegador (Web Push) funciona também no iPhone (iOS 16.4 ou mais novo).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: MARCA.nomeCompleto,
    short_name: MARCA.nome,
    description: MARCA.descricao,
    start_url: "/inicio",
    display: "standalone",
    background_color: MARCA.fundo,
    theme_color: MARCA.fundo,
    lang: "pt-BR",
    icons: [
      { src: MARCA.icone192, sizes: "192x192", type: "image/png" },
      { src: MARCA.icone512, sizes: "512x512", type: "image/png" },
    ],
  };
}
