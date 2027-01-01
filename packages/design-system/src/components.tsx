import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "danger";
  size?: "sm" | "md";
  children: ReactNode;
}

export function Button({
  variant = "ghost",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-200 ease-[var(--noryth-ease-liquid)] active:scale-[0.98] focus:outline-none focus-visible:ring-1 focus-visible:ring-[var(--noryth-accent)] disabled:opacity-45 disabled:pointer-events-none";
  const sizes = size === "sm" ? "h-6 px-2.5 text-xs" : "h-8 px-3.5 text-xs";
  const variants = {
    primary:
      "bg-[var(--noryth-accent)] text-[var(--noryth-accent-foreground)] shadow-sm hover:bg-[var(--noryth-accent-strong)]",
    ghost:
      "bg-transparent text-[var(--noryth-text-secondary)] hover:bg-[var(--noryth-bg-hover)] hover:text-[var(--noryth-text-primary)]",
    danger:
      "bg-transparent text-[var(--noryth-danger)] hover:bg-[rgba(251,113,133,0.12)]",
  }[variant];

  const inlineStyle =
    variant === "primary"
      ? {
          backgroundColor: "var(--noryth-accent)",
          color: "var(--noryth-accent-foreground)",
        }
      : undefined;

  return (
    <button
      className={`${base} ${sizes} ${variants} ${className}`}
      style={inlineStyle}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex items-center rounded border border-[var(--noryth-border-strong)] bg-[var(--noryth-bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[var(--noryth-text-secondary)]">
      {children}
    </kbd>
  );
}
