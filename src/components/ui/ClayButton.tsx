import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { cn } from "@/lib/utils";

type ClayButtonVariant = "neutral" | "lime";
type ClayButtonSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<ClayButtonSize, string> = {
  sm: "px-4 py-2 text-xs sm:text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-6 py-3 text-base",
};

interface SharedProps {
  children: ReactNode;
  variant?: ClayButtonVariant;
  size?: ClayButtonSize;
  className?: string;
}

type ButtonVariantProps = SharedProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type AnchorVariantProps = SharedProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  };

export type ClayButtonProps = ButtonVariantProps | AnchorVariantProps;

export function ClayButton({
  children,
  variant = "neutral",
  size = "md",
  className,
  ...props
}: ClayButtonProps) {
  const baseClass = cn(
    variant === "lime" ? "clay-button-lime" : "clay-button",
    SIZE_MAP[size],
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5F1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] disabled:pointer-events-none disabled:opacity-50",
    className
  );

  if ("href" in props && typeof props.href === "string") {
    const { href, ...anchorProps } = props;
    return (
      <a href={href} className={baseClass} {...anchorProps}>
        {children}
      </a>
    );
  }

  const buttonProps = props as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      type={buttonProps.type ?? "button"}
      className={baseClass}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
