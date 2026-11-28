/**
 * Campos no visual Kore (S2-03, revisto em 01/10/2026). Classes `kore:`: só
 * valem sob data-visual="kore", e o clássico sai idêntico.
 *
 * Altura já é 36px nos dois visuais (h-9 = --size-control). Raio de campo é
 * `--radius-field`, e não a pílula do botão: área de texto não fecha em
 * pílula, e os campos têm que ter a mesma forma lado a lado.
 *
 * Hierarquia: o rótulo é pequeno e apagado, o valor é o que aparece (como nas
 * referências). O foco é a borda no acento com um halo suave em volta.
 */
export const KORE_CAMPO = [
  "kore:rounded-[var(--radius-field)] kore:border-[var(--line-strong)] kore:bg-[var(--surface-raised)]",
  "kore:text-[var(--text-strong)] kore:text-[14px] kore:placeholder:text-[var(--text-muted)] kore:shadow-(--shadow-field)",
  "kore:transition-[border-color,box-shadow] kore:duration-[var(--dur-fast)] kore:ease-[var(--ease-out)]",
  "kore:hover:border-[var(--text-faint)]",
  "kore:focus-visible:border-[var(--accent)] kore:focus-visible:ring-0 kore:focus-visible:shadow-(--halo)",
  "kore:focus:border-[var(--accent)] kore:focus:ring-0 kore:focus:shadow-(--halo)",
  "kore:disabled:bg-[var(--surface-sunken)] kore:disabled:opacity-100 kore:disabled:text-[var(--text-muted)] kore:disabled:shadow-none kore:disabled:border-[var(--line-subtle)]",
].join(" ");

/**
 * CP-58 (régua do cabeçalho, 29/10/2026): o campo compacto da barra. Fica ao lado
 * do Button sm, então tem a altura (32 px) e a pílula dele. Vem depois de
 * `KORE_CAMPO` no `cn`, que resolve o conflito de altura, raio e fonte. O campo de
 * formulário e de janela continua 36 px e 10 px.
 */
export const KORE_CAMPO_COMPACTO =
  "kore:h-8 kore:rounded-[var(--radius-control)] kore:text-[13px] kore:pl-3.5 kore:py-0";

/** Borda de erro: o estado, não o vermelho do Tailwind. */
export const KORE_CAMPO_ERRO =
  "kore:border-[var(--state-bad)] kore:hover:border-[var(--state-bad)] kore:focus-visible:border-[var(--state-bad)] kore:focus-visible:shadow-(--halo-bad) kore:focus:shadow-(--halo-bad)";

export const KORE_ROTULO =
  "kore:text-[length:var(--fs-label)] kore:font-medium kore:text-[var(--text-muted)]";
export const KORE_AJUDA = "kore:text-[12px] kore:text-[var(--text-muted)]";
export const KORE_ERRO_TEXTO = "kore:text-[12px] kore:text-[var(--state-bad-text)]";
