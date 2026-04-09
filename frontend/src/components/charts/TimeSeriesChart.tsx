"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  type TooltipProps,
} from "recharts";

interface DataKeyConfig {
  key: string;
  color: string;
  label?: string;
  strokeWidth?: number;
  strokeDasharray?: string;
}

interface TimeSeriesChartProps {
  data: Record<string, unknown>[];
  dataKeys: DataKeyConfig[];
  xAxisKey?: string;
  height?: number;
  title?: string;
  command?: string;
  flag?: string;
  yAxisDomain?: [number | string, number | string];
  yAxisFormatter?: (value: number) => string;
  xAxisFormatter?: (value: string) => string;
  showGrid?: boolean;
  showLegend?: boolean;
  className?: string;
}

const DEFAULT_COLORS = ["#85b7eb", "#5dcaa5", "#ef9f27", "#f0997b"];

function CustomTooltip({
  active,
  payload,
  label,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="border border-neutral-800 bg-neutral-900 px-3 py-2 shadow-lg shadow-black/50">
      <p className="font-mono text-xs text-neutral-500">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((entry, i) => (
          <p key={i} className="font-mono text-xs">
            <span className="text-neutral-500">{entry.name}: </span>
            <span style={{ color: entry.color }}>
              {typeof entry.value === "number"
                ? entry.value.toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })
                : entry.value}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function CustomLegend({
  payload,
}: {
  payload?: Array<{ value: string; color?: string }>;
}) {
  if (!payload) return null;
  return (
    <div className="flex items-center justify-center gap-4 pt-2">
      {payload.map((entry, i) => (
        <span
          key={i}
          className="flex items-center gap-1.5 font-mono text-[10px] text-neutral-500"
        >
          <span
            className="inline-block h-[2px] w-4"
            style={{ backgroundColor: entry.color }}
          />
          {entry.value}
        </span>
      ))}
    </div>
  );
}

export default function TimeSeriesChart({
  data,
  dataKeys,
  xAxisKey = "timestamp",
  height = 300,
  title,
  command,
  flag,
  yAxisDomain,
  yAxisFormatter,
  xAxisFormatter,
  showGrid = true,
  showLegend = true,
  className = "",
}: TimeSeriesChartProps) {
  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 ${className}`}
    >
      {title && (
        <div className="border-b border-neutral-800 px-5 py-3">
          <h3 className="font-mono text-sm text-[#e5e5e5]">
            {command ? (
              <>
                <span className="text-green-400">~</span>
                <span className="text-neutral-500">/</span>
                <span className="text-neutral-400">{title}</span>
                <span className="text-neutral-600"> $ </span>
                <span className="text-[#e5e5e5]">{command}</span>
                {flag && (
                  <span className="text-orange-400"> {flag}</span>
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
        </div>
      )}

      <div className="p-5">
        <ResponsiveContainer width="100%" height={height}>
          <LineChart
            data={data}
            margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
          >
            {showGrid && (
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#262626"
                vertical={false}
              />
            )}

            <XAxis
              dataKey={xAxisKey}
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
              tickFormatter={xAxisFormatter}
            />
            <YAxis
              domain={yAxisDomain}
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
              tickFormatter={yAxisFormatter}
            />

            <Tooltip content={<CustomTooltip />} />

            {showLegend && (
              <Legend content={<CustomLegend />} />
            )}

            {dataKeys.map((dk, i) => (
              <Line
                key={dk.key}
                type="monotone"
                dataKey={dk.key}
                name={dk.label ?? dk.key}
                stroke={dk.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length]}
                strokeWidth={dk.strokeWidth ?? 2}
                strokeDasharray={dk.strokeDasharray}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: dk.color ?? DEFAULT_COLORS[i % DEFAULT_COLORS.length],
                  stroke: "#0a0a0a",
                  strokeWidth: 2,
                }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
