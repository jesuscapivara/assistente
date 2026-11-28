"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "./lib/utils";

const sizeClasses = {
  sm:   "max-w-sm",
  md:   "max-w-lg",
  lg:   "max-w-3xl",
  xl:   "max-w-5xl",
  full: "max-w-[95%]",
};

/**
 * Liga o painel ao cabeçalho (F-transversal-20, U-681): o título dá o nome do
 * diálogo e a descrição vira a descrição acessível. O cabeçalho avisa que existe;
 * sem ele o painel não aponta para um id que não está na página.
 */
const ModalContexto = createContext(null);

/** Campos que recebem o foco inicial: o primeiro, e nunca o X do cabeçalho. */
const SELETOR_CAMPO = 'input:not([type="hidden"]), textarea, select, [contenteditable="true"]';

/**
 * O gatilho de onde o diálogo foi aberto, para devolver o foco quando o elemento
 * focado some junto com o menu que o continha (item "Excluir" de um menu de ações).
 */
function gatilhoDoMenu(origem) {
  if (!(origem instanceof HTMLElement)) return null;
  const menu = origem.closest('[role="menu"], [role="listbox"]');
  const id = menu?.getAttribute("aria-labelledby");
  const gatilho = id ? document.getElementById(id) : null;
  return gatilho instanceof HTMLElement ? gatilho : null;
}

export function Modal({
  // Suporta tanto isOpen (legado) quanto open (novo padrão)
  isOpen,
  open,
  onClose,
  title: _title,
  role = "dialog",
  children,
  size = "md",
  closeOnOverlayClick = false,
  closeOnEscape = true,
  trapFocus = true,
  restoreFocus = true,
  className = "",
  /** Ex.: "680px" — aplicado ao painel; não repassar ao DOM */
  maxWidth,
  // style aceito mas ignorado (migrado para Tailwind)
  style: _s,
  ...props
}) {
  const visible = isOpen ?? open ?? false;
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);
  const gatilhoRef = useRef(null);
  const uid = useId();
  const tituloId = `${uid}-titulo`;
  const descricaoId = `${uid}-descricao`;
  const [temTitulo, setTemTitulo] = useState(false);
  const [temDescricao, setTemDescricao] = useState(false);
  /** Evita reexecutar o efeito quando o pai passa `onClose` inline (cada tecla no input → foco no 1.º botão, o X). */
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const getFocusableElements = () => {
    const panel = panelRef.current;
    if (!panel) return [];
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(", ");
    return Array.from(panel.querySelectorAll(selector)).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden";
    });
  };

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape" && visible && closeOnEscape) onCloseRef.current?.();
    };
    const handleTabTrap = (e) => {
      if (!visible || !trapFocus || e.key !== "Tab") return;
      const focusable = getFocusableElements();
      if (!focusable.length) {
        e.preventDefault();
        panelRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    if (visible) {
      lastFocusedRef.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      gatilhoRef.current = gatilhoDoMenu(lastFocusedRef.current);
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleEscape);
      window.addEventListener("keydown", handleTabTrap);
      window.requestAnimationFrame(() => {
        // Primeiro campo; sem campo, o próprio painel (já nomeado pelo título). Nunca o X.
        // No celular o painel, para o teclado não abrir sozinho.
        const toqueGrosso = window.matchMedia?.("(pointer: coarse)")?.matches;
        const campo = toqueGrosso
          ? null
          : getFocusableElements().find((el) => el.matches(SELETOR_CAMPO));
        (campo ?? panelRef.current)?.focus();
      });
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("keydown", handleTabTrap);
      if (restoreFocus) {
        // A origem pode ter saído do DOM (item de menu que fechou): cai no gatilho do menu.
        const alvo = [lastFocusedRef.current, gatilhoRef.current].find(
          (el) => el instanceof HTMLElement && el.isConnected,
        );
        alvo?.focus();
      }
    };
  }, [visible, closeOnEscape, trapFocus, restoreFocus]);

  if (!visible) return null;

  const contexto = {
    tituloId,
    descricaoId,
    registrarTitulo: setTemTitulo,
    registrarDescricao: setTemDescricao,
  };

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in-0 duration-200",
        "kore:bg-[var(--surface-overlay)] kore:backdrop-blur-[2px] kore:animate-[kore-veu_var(--dur-base)_var(--ease-out)]",
        // Celular: folha que sobe pela borda de baixo
        "kore:max-sm:items-end kore:max-sm:p-0 kore:motion-reduce:animate-none"
      )}
      onClick={closeOnOverlayClick ? onClose : undefined}
    >
      <div
        role={role}
        aria-modal="true"
        aria-labelledby={temTitulo ? tituloId : undefined}
        aria-describedby={temDescricao ? descricaoId : undefined}
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "relative w-full flex flex-col",
          "bg-[var(--color-surface)] rounded-[var(--radius-2xl)]",
          "shadow-[var(--shadow-xl)] border border-[var(--color-border)]",
          "max-h-[90vh]",
          "animate-in zoom-in-95 slide-in-from-bottom-4 duration-200",
          // Visual Kore (S2-04): painel da maquete, sem borda, sombra de quem flutua
          "kore:bg-[var(--surface-raised)] kore:rounded-[var(--radius-panel)] kore:border-transparent kore:shadow-(--shadow-dialog)",
          // Entrada própria: sobe 8px e cresce de 98%, com desaceleração (sem o zoom genérico)
          "kore:animate-[kore-dialogo_220ms_var(--ease-out)] kore:motion-reduce:animate-none",
          "kore:max-sm:max-w-none kore:max-sm:rounded-b-none kore:max-sm:max-h-[92dvh] kore:max-sm:animate-[kore-folha_260ms_var(--ease-out)]",
          sizeClasses[size],
          className
        )}
        style={maxWidth ? { maxWidth } : undefined}
        onClick={(e) => e.stopPropagation()}
        {...props}
      >
        {/* Alça da folha no celular (só no Kore) */}
        <span aria-hidden className="hidden kore:max-sm:mx-auto kore:max-sm:mt-2 kore:max-sm:block kore:max-sm:h-1 kore:max-sm:w-9 kore:max-sm:shrink-0 kore:max-sm:rounded-full kore:max-sm:bg-[var(--line-strong)]" />
        <ModalContexto.Provider value={contexto}>{children}</ModalContexto.Provider>
      </div>
    </div>,
    document.body
  );
}

/**
 * O título do cabeçalho vai como **children**: `<ModalHeader>Apropriar horas</ModalHeader>`.
 *
 * `title` é aceito aqui só como rede de segurança. Ele não é a forma recomendada
 * — a rule `koreos-modal` continua valendo — mas sem este tratamento a prop caía
 * no `...props`, virava o atributo `title` do `<div>` (aquele tooltip nativo que
 * aparece depois de um segundo parado com o mouse em cima) e o diálogo abria com
 * a barra do cabeçalho **vazia**. Seis telas ficaram assim por meses, sem título
 * e sem X, e ninguém viu: não há erro, não há aviso, o layout não quebra.
 *
 * A rule já avisava sobre `<Modal title>`; esta é a mesma armadilha um nível
 * abaixo. Agora ela reclama em desenvolvimento e desenha o título mesmo assim.
 */
/*
 * Cabeçalho com contexto (Kore, 01/10/2026). Tudo opcional, e o clássico só
 * desenha o que já desenhava quando nada disto é passado:
 *   sobretitulo — código ou lugar ("ARQ-AP-01 · Anteprojeto"), em mono
 *   descricao   — uma frase do que o modal faz ou do que está em jogo
 *   icone       — ícone (lucide) num ladrilho na cor de `tom`
 *   tom         — "acento" (padrão), "ok", "alerta", "erro", "info", "neutro"
 */
const TOM_ICONE = {
  acento:
    "bg-[color-mix(in_srgb,var(--color-primary)_12%,transparent)] text-[var(--color-primary)] kore:bg-[var(--accent-soft)] kore:text-[var(--accent-text)]",
  ok: "bg-[color-mix(in_srgb,var(--kore-success)_12%,transparent)] text-[var(--kore-success)] kore:bg-[var(--state-ok-soft)] kore:text-[var(--state-ok-text)]",
  alerta:
    "bg-[color-mix(in_srgb,var(--kore-warning)_14%,transparent)] text-[var(--kore-warning)] kore:bg-[var(--state-warn-soft)] kore:text-[var(--state-warn-text)]",
  erro: "bg-[color-mix(in_srgb,var(--kore-danger)_12%,transparent)] text-[var(--kore-danger)] kore:bg-[var(--state-bad-soft)] kore:text-[var(--state-bad-text)]",
  info: "bg-[color-mix(in_srgb,var(--kore-info)_12%,transparent)] text-[var(--kore-info)] kore:bg-[var(--state-info-soft)] kore:text-[var(--state-info-text)]",
  neutro:
    "bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] kore:bg-[var(--surface-sunken)] kore:text-[var(--text-muted)]",
};

export function ModalHeader({
  children,
  onClose,
  actions,
  className,
  title,
  sobretitulo,
  descricao,
  icone,
  tom = "acento",
  ...props
}) {
  const conteudo = children ?? title ?? null;
  const contexto = useContext(ModalContexto);
  const registrarTitulo = contexto?.registrarTitulo;
  const registrarDescricao = contexto?.registrarDescricao;
  const temConteudo = conteudo !== null;
  const temDescricao = Boolean(descricao);
  useEffect(() => {
    if (!registrarTitulo || !temConteudo) return undefined;
    registrarTitulo(true);
    return () => registrarTitulo(false);
  }, [registrarTitulo, temConteudo]);
  useEffect(() => {
    if (!registrarDescricao || !temDescricao) return undefined;
    registrarDescricao(true);
    return () => registrarDescricao(false);
  }, [registrarDescricao, temDescricao]);
  const comContexto = Boolean(sobretitulo || descricao || icone);

  if (process.env.NODE_ENV !== "production" && title && !children) {
    console.warn(
      "[ModalHeader] o título vem como children: <ModalHeader onClose={…}>Título</ModalHeader>. " +
        "A prop `title` foi aceita desta vez, mas ela é atributo HTML: sem isto o cabeçalho sairia em branco."
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-3 border-b border-[var(--color-border)] px-6 py-4 kore:border-transparent kore:px-6 kore:pt-5 kore:pb-2",
        comContexto && "items-start kore:gap-3.5",
        className
      )}
      {...props}
    >
      {icone ? (
        <span
          aria-hidden
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-[12px] [&>svg]:h-5 [&>svg]:w-5",
            TOM_ICONE[tom] ?? TOM_ICONE.acento
          )}
        >
          {icone}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        {sobretitulo ? (
          <p className="mb-1 text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-text-secondary)] kore:[font-family:var(--font-data)] kore:text-[var(--text-muted)]">
            {sobretitulo}
          </p>
        ) : null}
        <div
          id={contexto?.tituloId}
          role="heading"
          aria-level={2}
          className="truncate text-base font-semibold text-[var(--color-text-primary)] kore:text-[20px] kore:font-normal kore:leading-[1.25] kore:tracking-[-0.01em] kore:text-[var(--text-strong)] kore:[font-family:var(--font-display)]"
        >
          {conteudo}
        </div>
        {descricao ? (
          <p
            id={contexto?.descricaoId}
            className="mt-1 text-sm text-[var(--color-text-secondary)] kore:text-[13px] kore:leading-snug kore:text-[var(--text-muted)]"
          >
            {descricao}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{actions}</div>
      ) : null}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-tertiary)] transition-colors hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)] kore:rounded-[var(--radius-control)] kore:text-[var(--text-muted)] kore:hover:bg-[var(--surface-hover)] kore:hover:text-[var(--text-strong)] kore:focus-visible:outline-none kore:focus-visible:ring-2 kore:focus-visible:ring-[var(--accent)]"
          aria-label="Fechar"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/*
 * Corpo que rola: no Kore, uma linha aparece sob o cabeçalho quando o conteúdo
 * já rolou, e sobre o rodapé quando ainda há mais embaixo. Sem isso, o modal
 * longo não dá sinal de que continua.
 */
export function ModalBody({ className, ref, onScroll, ...props }) {
  const [bordas, setBordas] = useState({ rolou: false, mais: false });
  const noRef = useRef(null);

  const medir = useCallback(() => {
    const el = noRef.current;
    if (!el) return;
    const rolou = el.scrollTop > 0;
    const mais = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setBordas((b) => (b.rolou === rolou && b.mais === mais ? b : { rolou, mais }));
  }, []);

  useEffect(() => {
    const el = noRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [medir]);

  const juntarRef = useCallback(
    (el) => {
      noRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref]
  );

  return (
    <div
      ref={juntarRef}
      onScroll={(e) => {
        medir();
        onScroll?.(e);
      }}
      data-rolou={bordas.rolou ? "" : undefined}
      data-mais={bordas.mais ? "" : undefined}
      className={cn(
        "min-h-0 flex-1 overflow-y-auto px-6 py-4 kore:px-6 kore:text-[var(--text-strong)]",
        "kore:border-y kore:border-transparent kore:data-[rolou]:border-t-[var(--line-subtle)] kore:data-[mais]:border-b-[var(--line-subtle)]",
        className
      )}
      {...props}
    />
  );
}

/** `inicio`: o que fica à esquerda (ajuda curta ou ação destrutiva separada). */
export function ModalFooter({ className, inicio, children, ...props }) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-end gap-3",
        "px-6 py-4 border-t border-[var(--color-border)]",
        "bg-[var(--color-surface-hover)] rounded-b-[var(--radius-2xl)]",
        "kore:bg-transparent kore:border-transparent kore:rounded-b-[var(--radius-panel)] kore:px-6 kore:pt-3 kore:pb-5",
        "kore:max-sm:rounded-b-none kore:max-sm:pb-[max(20px,env(safe-area-inset-bottom))]",
        className
      )}
      {...props}
    >
      {inicio ? (
        <div className="mr-auto flex min-w-0 items-center gap-2 text-sm text-[var(--color-text-secondary)] kore:text-[13px] kore:text-[var(--text-muted)]">
          {inicio}
        </div>
      ) : null}
      {children}
    </div>
  );
}

// Subcomponents attachment para compatibilidade com código existente
Modal.Header = ModalHeader;
Modal.Body   = ModalBody;
Modal.Footer = ModalFooter;

export default Modal;
