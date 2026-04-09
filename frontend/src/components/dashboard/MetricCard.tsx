"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface SparklinePoint {
  value: number;
}

interface MetricCardProps {
  label: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: "up" | "down" | "neutral";
  sparklineData?: SparklinePoint[];
  prefix?: string;
  suffix?: string;
  className?: string;
}

function MiniSparkline({ data }: { data: SparklinePoint[] }) {
  if (data.length < 2) return null;

  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 80;
  const height = 24;
  const padding = 2;

  const points = data.map((d, i) => {
    const x = padding + (i / (data.length - 1)) * (width - padding * 2);
    const y =
      height - padding - ((d.value - min) / range) * (height - padding * 2);
    return `${x},${y}`;
  });

  const pathD = points.reduce(
    (acc, point, i) => acc + (i === 0 ? `M ${point}` : ` L ${point}`),
    ""
  );

  const lastValue = values[values.length - 1];
  const prevValue = values[values.length - 2];
  const strokeColor =
    lastValue >= prevValue ? "stroke-green-400" : "stroke-red-400";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible"
    >
      <path
        d={pathD}
        fill="none"
        className={`${strokeColor} opacity-60`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function MetricCard({
  label,
  value,
  change,
  changeLabel,
  trend = "neutral",
  sparklineData,
  prefix,
  suffix,
  className = "",
}: MetricCardProps) {
  const trendConfig = {
    up: { icon: TrendingUp, color: "text-green-400", bg: "bg-green-400/10" },
    down: { icon: TrendingDown, color: "text-red-400", bg: "bg-red-400/10" },
    neutral: {
      icon: Minus,
      color: "text-neutral-500",
      bg: "bg-neutral-800",
    },
  };

  const { icon: TrendIcon, color: trendColor, bg: trendBg } = trendConfig[trend];

  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 p-5 ${className}`}
    >
      {/* Label */}
      <div className="flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-wider text-neutral-500">
          {label}
        </p>
        {sparklineData && sparklineData.length > 1 && (
          <MiniSparkline data={sparklineData} />
        )}
      </div>

      {/* Value */}
      <div className="mt-3 flex items-baseline gap-1">
        {prefix && (
          <span className="font-mono text-sm text-neutral-500">{prefix}</span>
        )}
        <span className="font-grotesk text-3xl font-bold tracking-tight text-[#e5e5e5]">
          {value}
        </span>
        {suffix && (
          <span className="font-mono text-sm text-neutral-500">{suffix}</span>
        )}
      </div>

      {/* Trend / Change */}
      {change !== undefined && (
        <div className="mt-3 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-none px-1.5 py-0.5 font-mono text-xs ${trendBg} ${trendColor}`}
          >
            <TrendIcon className="h-3 w-3" />
            {change > 0 ? "+" : ""}
            {change}%
          </span>
          {changeLabel && (
            <span className="font-mono text-xs text-neutral-600">
              {changeLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
