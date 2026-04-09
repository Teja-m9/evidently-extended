import type { ReactNode } from "react";
import Badge, { type BadgeVariant } from "./Badge";

interface CardProps {
  title?: string;
  titleCommand?: string;
  titleFlag?: string;
  statusBadge?: { label: string; variant: BadgeVariant };
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export default function Card({
  title,
  titleCommand,
  titleFlag,
  statusBadge,
  children,
  className = "",
  noPadding = false,
}: CardProps) {
  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 ${className}`}
    >
      {(title || titleCommand || statusBadge) && (
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3">
          <h3 className="font-mono text-sm text-[#e5e5e5]">
            {titleCommand ? (
              <>
                <span className="text-green-400">~</span>
                <span className="text-neutral-500">/</span>
                <span className="text-neutral-400">{title ?? "section"}</span>
                <span className="text-neutral-600"> $ </span>
                <span className="text-[#e5e5e5]">{titleCommand}</span>
                {titleFlag && (
                  <span className="text-orange-400"> {titleFlag}</span>
                )}
                <span className="text-green-400">_</span>
              </>
            ) : (
              <>
                {title}
                <span className="text-green-400">_</span>
              </>
            )}
          </h3>
          {statusBadge && (
            <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
          )}
        </div>
      )}
      <div className={noPadding ? "" : "p-5"}>{children}</div>
    </div>
  );
}
