import type { CSSProperties, FC, HTMLAttributes, ReactNode } from "react";

export interface ModalProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  isOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
  title?: ReactNode;
  children?: ReactNode;
  size?: string;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Largura máxima do painel (ex.: `680px`); aplicada via style, não repassada ao DOM como atributo inválido */
  maxWidth?: string;
}

export interface ModalHeaderProps extends HTMLAttributes<HTMLDivElement> {
  onClose?: () => void;
  /** Conteúdo à direita do título (ex.: botões de acção) — antes do botão fechar */
  actions?: ReactNode;
  children?: ReactNode;
  /** Código ou lugar acima do título ("ARQ-AP-01 · Anteprojeto"), em mono */
  sobretitulo?: ReactNode;
  /** Uma frase do que o modal faz ou do que está em jogo */
  descricao?: ReactNode;
  /** Ícone (lucide) num ladrilho na cor de `tom` */
  icone?: ReactNode;
  tom?: "acento" | "ok" | "alerta" | "erro" | "info" | "neutro";
}

export declare function ModalHeader(props: ModalHeaderProps): JSX.Element;

export interface ModalBodyProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  ref?: import("react").Ref<HTMLDivElement>;
}

export declare function ModalBody(props: ModalBodyProps): JSX.Element;

export interface ModalFooterProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  /** À esquerda: ajuda curta ou ação destrutiva separada das outras */
  inicio?: ReactNode;
}

export declare function ModalFooter(props: ModalFooterProps): JSX.Element;

export declare const Modal: FC<ModalProps> & {
  Header: typeof ModalHeader;
  Body: typeof ModalBody;
  Footer: typeof ModalFooter;
};

export default Modal;
