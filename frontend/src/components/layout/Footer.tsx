import { ExternalLink } from "lucide-react";

interface FooterProps {
  version?: string;
  status?: "operational" | "degraded" | "down";
  links?: { label: string; href: string }[];
}

const statusConfig = {
  operational: { label: "all systems operational", color: "text-green-400" },
  degraded: { label: "degraded performance", color: "text-orange-400" },
  down: { label: "service disruption", color: "text-red-400" },
};

export default function Footer({
  version = "0.5.1",
  status = "operational",
  links = [
    { label: "docs", href: "https://docs.evidentlyai.com" },
    { label: "github", href: "https://github.com/evidentlyai/evidently" },
    { label: "api", href: "/api/docs" },
  ],
}: FooterProps) {
  const statusInfo = statusConfig[status];

  return (
    <footer className="border-t border-neutral-800 bg-[#0a0a0a] px-6 py-3">
      <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
        {/* Version */}
        <div className="flex items-center gap-3 font-mono text-xs text-neutral-600">
          <span>
            evidently<span className="text-green-400">_</span> v{version}
          </span>
          <span className="text-neutral-800">|</span>
          <span className={statusInfo.color}>
            {statusInfo.label}
          </span>
        </div>

        {/* Links */}
        <div className="flex items-center gap-4">
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target={link.href.startsWith("http") ? "_blank" : undefined}
              rel={
                link.href.startsWith("http")
                  ? "noopener noreferrer"
                  : undefined
              }
              className="flex items-center gap-1 font-mono text-xs text-neutral-600 transition-colors hover:text-neutral-400"
            >
              {link.label}
              {link.href.startsWith("http") && (
                <ExternalLink className="h-3 w-3" />
              )}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
