import * as React from "react";

export type BadgeVariant =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral"
  | "error"
  | "terracota"
  | "revision";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: "sm" | "md" | "lg";
  dot?: boolean;
}

export declare function Badge(props: BadgeProps): React.JSX.Element;
export declare const Badge_: typeof Badge;
declare const BadgeDefault: typeof Badge;
export default BadgeDefault;
