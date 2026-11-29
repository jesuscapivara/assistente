import { MARCA } from "@/lib/marca";
// Copiado de ro7/vm/frontend/src/lib/micPermissionHelp.ts (29/11/2026), trocando Kore OS por Teo.
export type MicHelpProfile =
  | "ios-safari"
  | "android-chrome"
  | "android-samsung"
  | "mac-safari"
  | "mac-chrome"
  | "desktop-edge"
  | "desktop-firefox"
  | "desktop-chrome"
  | "generic";

export type MicPermissionHelp = {
  profile: MicHelpProfile;
  title: string;
  summary: string;
  steps: string[];
};

/** Detecta navegador/dispositivo para instruções de permissão do microfone. */
export function detectMicHelpProfile(): MicHelpProfile {
  if (typeof navigator === "undefined") return "generic";

  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMac = /Macintosh|Mac OS X/i.test(ua) && !isIOS;
  const isEdge = /Edg\//i.test(ua);
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  const isSamsung = /SamsungBrowser/i.test(ua);
  const isChrome = /Chrome|CriOS/i.test(ua) && !isEdge && !isFirefox;
  const isSafari = /Safari/i.test(ua) && !isChrome && !isEdge && !isFirefox;

  if (isIOS && isSafari) return "ios-safari";
  if (isIOS) return "ios-safari";
  if (isAndroid && isSamsung) return "android-samsung";
  if (isAndroid) return "android-chrome";
  if (isMac && isSafari) return "mac-safari";
  if (isMac && isChrome) return "mac-chrome";
  if (isEdge) return "desktop-edge";
  if (isFirefox) return "desktop-firefox";
  if (isChrome) return "desktop-chrome";
  return "generic";
}

const HELP_BY_PROFILE: Record<MicHelpProfile, Omit<MicPermissionHelp, "profile">> = {
  "ios-safari": {
    title: "Liberar microfone no iPhone ou iPad",
    summary: "No iOS o cadeado quase não aparece na barra. Use Ajustes ou o menu da página.",
    steps: [
      "Na barra de endereço, toque no botão aA (à esquerda do link) → Configurações do site → Microfone → Permitir.",
      "Se não achar o aA: abra Ajustes do iPhone → Apps → Safari → Microfone → ative para o navegador.",
      `Depois volte ao ${MARCA.nome}, toque no microfone de novo e escolha Permitir se o iOS perguntar.`,
    ],
  },
  "android-chrome": {
    title: "Liberar microfone no Chrome (Android)",
    summary: "No celular a permissão fica no menu do Chrome, não no cadeado.",
    steps: [
      "Toque nos três pontos (⋮) no canto superior direito.",
      "Toque em Informações do site ou Configurações do site.",
      "Em Permissões, abra Microfone e escolha Permitir.",
      `Volte ao ${MARCA.nome} e toque no microfone de novo.`,
    ],
  },
  "android-samsung": {
    title: "Liberar microfone no Samsung Internet",
    summary: "Use o menu do navegador para permitir o microfone deste site.",
    steps: [
      "Toque no menu (três linhas ou três pontos).",
      "Abra Configurações do site ou Informações da página.",
      "Microfone → Permitir.",
      `Toque no microfone do ${MARCA.nome} novamente.`,
    ],
  },
  "mac-safari": {
    title: "Liberar microfone no Safari (Mac)",
    summary: "No Safari use o menu da página ou Ajustes do sistema.",
    steps: [
      "No menu Safari (barra superior), clique em Ajustes para [nome do site]… → Microfone → Permitir.",
      `Ou: Safari → Ajustes → Sites → Microfone → encontre o ${MARCA.nome} e escolha Permitir.`,
      "Recarregue a página e toque no microfone de novo.",
    ],
  },
  "mac-chrome": {
    title: "Liberar microfone no Chrome (Mac)",
    summary: "O ícone pode ser um cadeado, um slider ou um ícone de câmera ao lado do endereço.",
    steps: [
      "Clique no ícone à esquerda do endereço (cadeado, slider ou câmera com X).",
      "Em Microfone, escolha Permitir.",
      "Se não aparecer ícone: Chrome → Ajustes → Privacidade e segurança → Configurações do site → Microfone → permita o site.",
      "Recarregue a página e tente o microfone de novo.",
    ],
  },
  "desktop-edge": {
    title: "Liberar microfone no Edge",
    summary: "Procure o ícone à esquerda do endereço ou use o menu do site.",
    steps: [
      "Clique no ícone de cadeado ou câmera à esquerda da barra de endereço.",
      "Microfone → Permitir.",
      "Alternativa: menu ⋯ (três pontos) → Configurações → Cookies e permissões do site → Microfone.",
      `Recarregue a página e toque no microfone do ${MARCA.nome}.`,
    ],
  },
  "desktop-firefox": {
    title: "Liberar microfone no Firefox",
    summary: "Use o ícone de permissões na barra de endereço ou as configurações do site.",
    steps: [
      "Clique no ícone de escudo ou cadeado à esquerda do endereço.",
      "Em Permissões, ajuste Microfone para Permitir.",
      "Ou: menu ☰ → Configurações → Privacidade e segurança → Permissões → Microfone → Configurações.",
      "Recarregue e tente de novo.",
    ],
  },
  "desktop-chrome": {
    title: "Liberar microfone no Chrome",
    summary: "Se não houver cadeado, use o menu do site ou as configurações do Chrome.",
    steps: [
      "À esquerda do endereço, clique no ícone (cadeado, slider ou câmera). Microfone → Permitir.",
      "Se não houver ícone: clique nos três pontos ⋮ → Configurações → Privacidade e segurança → Configurações do site → Microfone.",
      "No Windows, confira também: Configurações → Privacidade → Microfone → permitir apps de desktop.",
      "Recarregue a página e toque no microfone de novo.",
    ],
  },
  generic: {
    title: "Como permitir o microfone",
    summary: "Cada navegador esconde isso em um lugar diferente. Tente na ordem abaixo.",
    steps: [
      "Procure à esquerda do endereço: cadeado, escudo, slider ou ícone de câmera. Abra Microfone → Permitir.",
      "Se não aparecer nada: abra o menu do navegador (⋮ ou três linhas) e procure Configurações do site ou Permissões.",
      "No celular, a permissão quase sempre fica no menu do navegador, não na barra de endereço.",
      `Depois de permitir, recarregue a página e toque no microfone do ${MARCA.nome} outra vez.`,
    ],
  },
};

export function getMicPermissionHelp(profile = detectMicHelpProfile()): MicPermissionHelp {
  const content = HELP_BY_PROFILE[profile] ?? HELP_BY_PROFILE.generic;
  return { profile, ...content };
}

export function isMicPermissionDeniedError(err: unknown): boolean {
  const name = err instanceof DOMException ? err.name : "";
  return name === "NotAllowedError" || name === "PermissionDeniedError";
}

export function micAccessErrorMessage(err: unknown, permission: "unknown" | "prompt" | "granted" | "denied"): string {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "Nenhum microfone foi encontrado neste dispositivo.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "O microfone está em uso por outro aplicativo. Feche-o e tente de novo.";
  }
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "O microfone só funciona em conexão segura (HTTPS).";
  }
  if (isMicPermissionDeniedError(err)) {
    if (permission === "denied") {
      return "Microfone bloqueado. Veja o passo a passo abaixo para liberar.";
    }
    return "Acesso negado. Toque no microfone de novo e escolha Permitir quando o navegador pedir.";
  }
  return "Não foi possível acessar o microfone. Tente novamente.";
}
