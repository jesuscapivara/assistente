/**
 * Paletas de tema predefinidas para personalização da organização.
 * Cada paleta define as cores do menu lateral e do fundo principal.
 *
 * sidebar      → --kore-primary (alias: --mana-terracota-primary)
 * sidebarDark  → --mana-terracota-dark
 * bg           → --kore-bg-deep (alias: --mana-beige-light)
 * surface      → --kore-surface (opcional, cards/trilhas)
 * border       → --kore-border (opcional, bordas de superfícies)
 */

export const PALETTES = [
  // ─── Kore (tema padrão - identidade futurista) ────────────────────────────────
  {
    id:             "kore",
    label:          "Kore",
    category:       "Futurista",
    // O oliva e a lima da marca nova (`--kp-brand-600/700/400` em kore.css). Era o
    // esmeralda antigo: a amostra não batia com a cor em uso, e as telas que ainda
    // leem `--kore-primary` saíam verdes (B24 das aulas).
    sidebar:        "#5e7a18",
    sidebarDark:    "#4a6112",
    bg:             "#ffffff",
    surface:        "#f8fafc",
    border:         "#e2e8f0",
    particleColors: ["#5e7a18", "#c1d332", "#eaf1b8"],
  },
  // ─── Clássico ──────────────────────────────────────────────────────────────
  {
    id:             "vinho",
    label:          "Vinho",
    category:       "Clássico",
    sidebar:        "#903332",
    sidebarDark:    "#752929",
    bg:             "#FDF5F5",
    particleColors: ["#903332", "#752929", "#ab4d4d"],
  },
  {
    id:             "areia",
    label:          "Areia",
    category:       "Clássico",
    sidebar:        "#C4A882",
    sidebarDark:    "#A8906A",
    bg:             "#FDFAF5",
    particleColors: ["#C4A882", "#A8906A", "#D4B896"],
  },
  {
    id:             "cobre",
    label:          "Cobre",
    category:       "Clássico",
    sidebar:        "#A0522D",
    sidebarDark:    "#8B4513",
    bg:             "#FFF6F0",
    particleColors: ["#A0522D", "#8B4513", "#B87333"],
  },
  {
    id:             "terracota",
    label:          "Terracota",
    category:       "Clássico",
    sidebar:        "#E2725B",
    sidebarDark:    "#B95D4B",
    bg:             "#FFF6F3",
    particleColors: ["#E2725B", "#B95D4B", "#F0A898"],
  },

  // ─── Escuro ────────────────────────────────────────────────────────────────
  {
    id:             "grafite",
    label:          "Grafite",
    category:       "Escuro",
    sidebar:        "#2D3436",
    sidebarDark:    "#1e2526",
    bg:             "#F8FAFC",
    particleColors: ["#2D3436", "#1e2526", "#636E72"],
  },
  {
    id:             "petroleo",
    label:          "Petróleo",
    category:       "Escuro",
    sidebar:        "#1B4F72",
    sidebarDark:    "#154360",
    bg:             "#EFF6FF",
    particleColors: ["#1B4F72", "#154360", "#2874A6"],
  },
  {
    id:             "cafe",
    label:          "Café",
    category:       "Escuro",
    sidebar:        "#5C3D2E",
    sidebarDark:    "#4A2E20",
    bg:             "#FFF8F5",
    particleColors: ["#5C3D2E", "#4A2E20", "#8B5A2B"],
  },
  {
    id:             "ardosia",
    label:          "Ardósia",
    category:       "Escuro",
    sidebar:        "#374151",
    sidebarDark:    "#1F2937",
    bg:             "#F9FAFB",
    particleColors: ["#374151", "#1F2937", "#6B7280"],
  },
  {
    id:             "noite",
    label:          "Noite",
    category:       "Escuro",
    sidebar:        "#0F172A",
    sidebarDark:    "#020617",
    bg:             "#F1F5F9",
    particleColors: ["#0F172A", "#020617", "#334155"],
  },

  // ─── Claro ─────────────────────────────────────────────────────────────────
  {
    id:             "lavanda",
    label:          "Lavanda",
    category:       "Claro",
    sidebar:        "#B8A9D4",
    sidebarDark:    "#9E8FBD",
    bg:             "#FAF8FF",
    particleColors: ["#B8A9D4", "#9E8FBD", "#D4C5E8"],
  },
  {
    id:             "menta",
    label:          "Menta",
    category:       "Claro",
    sidebar:        "#88C9A1",
    sidebarDark:    "#6DB589",
    bg:             "#F4FDF8",
    particleColors: ["#88C9A1", "#6DB589", "#A8E6CF"],
  },
  {
    id:             "neblina",
    label:          "Neblina",
    category:       "Claro",
    sidebar:        "#B0BEC5",
    sidebarDark:    "#90A4AE",
    bg:             "#F8FAFB",
    particleColors: ["#B0BEC5", "#90A4AE", "#CFD8DC"],
  },
  {
    id:             "ceu",
    label:          "Céu",
    category:       "Claro",
    sidebar:        "#89BAD4",
    sidebarDark:    "#6DA3BF",
    bg:             "#F0F8FF",
    particleColors: ["#89BAD4", "#6DA3BF", "#B3D9E8"],
  },
  {
    id:             "pêssego",
    label:          "Pêssego",
    category:       "Claro",
    sidebar:        "#E8B89A",
    sidebarDark:    "#D49E7E",
    bg:             "#FFF8F4",
    particleColors: ["#E8B89A", "#D49E7E", "#F8DCC8"],
  },

  // ─── Colorido ──────────────────────────────────────────────────────────────
  {
    id:             "floresta",
    label:          "Floresta",
    category:       "Colorido",
    sidebar:        "#1B5E20",
    sidebarDark:    "#145219",
    bg:             "#F0FDF4",
    particleColors: ["#1B5E20", "#145219", "#2E7D32"],
  },
  {
    id:             "indigo",
    label:          "Índigo",
    category:       "Colorido",
    sidebar:        "#3730A3",
    sidebarDark:    "#2e2790",
    bg:             "#EEF2FF",
    particleColors: ["#3730A3", "#2e2790", "#4F46E5"],
  },
  {
    id:             "roxo",
    label:          "Roxo",
    category:       "Colorido",
    sidebar:        "#6B21A8",
    sidebarDark:    "#581C87",
    bg:             "#FAF5FF",
    particleColors: ["#6B21A8", "#581C87", "#9333EA"],
  },
  {
    id:             "coral",
    label:          "Coral",
    category:       "Colorido",
    sidebar:        "#C0392B",
    sidebarDark:    "#A93226",
    bg:             "#FFF5F5",
    particleColors: ["#C0392B", "#A93226", "#E74C3C"],
  },
  {
    id:             "oceano",
    label:          "Oceano",
    category:       "Colorido",
    sidebar:        "#0E7490",
    sidebarDark:    "#0A5F73",
    bg:             "#F0FDFF",
    particleColors: ["#0E7490", "#0A5F73", "#0891B2"],
  },
];

/** Retorna a paleta pelo id; fallback para Kore (tema padrão). */
export function getPalette(id) {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

/** Lista de categorias únicas, na ordem de inserção. */
export const PALETTE_CATEGORIES = [...new Set(PALETTES.map((p) => p.category))];
