import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "soft"
  | "danger"
  | "soft-danger";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

export function buttonClass(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  const sizeClass =
    size === "icon" ? "btn-icon" : size === "icon-sm" ? "btn-icon btn-sm" : `btn-${size}`;
  return cn("btn", `btn-${variant}`, sizeClass, className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}
