import type { ReactNode } from "react";

export type BadgeVariant = "success" | "warning" | "error" | "info" | "neutral";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  success: "border-green-400/30 bg-green-400/10 text-green-400",
  warning: "border-orange-400/30 bg-orange-400/10 text-orange-400",
  error: "border-red-400/30 bg-red-400/10 text-red-400",
  info: "border-blue-400/30 bg-blue-400/10 text-blue-400",
  neutral: "border-neutral-700 bg-neutral-800 text-neutral-400",
};

const dotColors: Record<BadgeVariant, string> = {
  success: "bg-green-400",
  warning: "bg-orange-400",
  error: "bg-red-400",
  info: "bg-blue-400",
  neutral: "bg-neutral-500",
};

export default function Badge({
  variant = "neutral",
  children,
  dot = false,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        rounded-none border px-2 py-0.5
        font-mono text-[11px] leading-tight
        ${variantStyles[variant]}
        ${className}
      `}
    >
      {dot && (
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${dotColors[variant]}`}
        />
      )}
      {children}
    </span>
  );
}
