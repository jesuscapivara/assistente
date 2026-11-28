import * as React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  shadow?: "none" | "xs" | "sm" | "md";
  hoverable?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}

export declare function Card(props: CardProps): React.JSX.Element;

export declare function CardBody(
  props: React.HTMLAttributes<HTMLDivElement>,
): React.JSX.Element;

export declare function CardHeader(
  props: React.HTMLAttributes<HTMLDivElement>,
): React.JSX.Element;

export declare function CardTitle(
  props: React.HTMLAttributes<HTMLHeadingElement>,
): React.JSX.Element;

export declare function CardSubtitle(
  props: React.HTMLAttributes<HTMLParagraphElement>,
): React.JSX.Element;

declare namespace Card {
  const Body: typeof CardBody;
  const Header: typeof CardHeader;
  const Title: typeof CardTitle;
  const Subtitle: typeof CardSubtitle;
}

export default Card;
