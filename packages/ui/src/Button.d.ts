import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "size" | "className"> & {
  variant?: string;
  size?: string;
  loading?: boolean;
  className?: string;
  children?: ReactNode;
};

export declare function Button(props: ButtonProps): JSX.Element;
export { buttonVariants } from "./lib/button-variants";
export default Button;
