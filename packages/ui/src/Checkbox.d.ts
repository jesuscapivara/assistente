import * as React from "react";

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "style"> {
  /** Vai dentro do `<label>`: clicar nele alterna a caixa. */
  label?: React.ReactNode;
  checked?: boolean;
  onChange?: React.ChangeEventHandler<HTMLInputElement> | (() => void);
  disabled?: boolean;
  className?: string;
  /** Aceito e ignorado pelo componente; declarado opcional para não obrigar quem usa. */
  style?: React.CSSProperties;
}

export declare function Checkbox(props: CheckboxProps): React.JSX.Element;
declare const CheckboxDefault: typeof Checkbox;
export default CheckboxDefault;
