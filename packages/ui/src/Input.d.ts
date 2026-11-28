import * as React from "react";

/** Props do `Input` (`Input.jsx`); tipagem para consumo em `.tsx`. */
export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  /** Asterisco vermelho ao lado do rótulo. Existe em `Input.jsx` desde sempre; faltava aqui. */
  requiredMark?: boolean;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  /** CP-58: 32 px e pílula, para barra de cabeçalho ao lado de Button sm (só no Kore). */
  compacto?: boolean;
  /** Legado; ignorado em runtime (migrado para Tailwind). */
  containerStyle?: unknown;
  type?: React.HTMLInputTypeAttribute;
}

export declare const Input: React.ForwardRefExoticComponent<
  InputProps & React.RefAttributes<HTMLInputElement>
>;

declare const InputDefault: typeof Input;
export default InputDefault;
