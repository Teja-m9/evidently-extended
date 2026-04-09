"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  type TooltipProps,
} from "recharts";

interface DistributionBin {
  bin: string;
  reference: number;
  current: number;
}

interface DistributionChartProps {
  data: DistributionBin[];
  height?: number;
  title?: string;
  referenceLabel?: string;
  currentLabel?: string;
  referenceColor?: string;
  currentColor?: string;
  featureName?: string;
  className?: string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="border border-neutral-800 bg-neutral-900 px-3 py-2 shadow-lg shadow-black/50">
      <p className="font-mono text-xs text-neutral-500">bin: {label}</p>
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
            className="inline-block h-3 w-3"
            style={{ backgroundColor: entry.color, opacity: 0.7 }}
          />
          {entry.value}
        </span>
      ))}
    </div>
  );
}

export default function DistributionChart({
  data,
  height = 300,
  title,
  referenceLabel = "reference",
  currentLabel = "current",
  referenceColor = "#85b7eb",
  currentColor = "#ef9f27",
  featureName,
  className = "",
}: DistributionChartProps) {
  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 ${className}`}
    >
      {(title || featureName) && (
        <div className="border-b border-neutral-800 px-5 py-3">
          <h3 className="font-mono text-sm text-[#e5e5e5]">
            <span className="text-green-400">~</span>
            <span className="text-neutral-500">/</span>
            <span className="text-neutral-400">
              {title ?? "distribution"}
            </span>
            <span className="text-neutral-600"> $ </span>
            <span className="text-[#e5e5e5]">compare</span>
            {featureName && (
              <span className="text-orange-400">
                {" "}
                --feature=&quot;{featureName}&quot;
              </span>
            )}
            <span className="text-green-400">_</span>
          </h3>
        </div>
      )}

      <div className="p-5">
        {/* Stats summary */}
        <div className="mb-4 flex items-center gap-6 font-mono text-[10px]">
          <span className="text-neutral-600">
            bins:{" "}
            <span className="text-neutral-400">{data.length}</span>
          </span>
          <span className="text-neutral-600">
            ref_total:{" "}
            <span className="text-neutral-400">
              {data
                .reduce((sum, d) => sum + d.reference, 0)
                .toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </span>
          <span className="text-neutral-600">
            cur_total:{" "}
            <span className="text-neutral-400">
              {data
                .reduce((sum, d) => sum + d.current, 0)
                .toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
          </span>
        </div>

        <ResponsiveContainer width="100%" height={height}>
          <BarChart
            data={data}
            margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
            barCategoryGap="15%"
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#262626"
              vertical={false}
            />

            <XAxis
              dataKey="bin"
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
            />
            <YAxis
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
            />

            <Tooltip content={<CustomTooltip />} />
            <Legend content={<CustomLegend />} />

            <Bar
              dataKey="reference"
              name={referenceLabel}
              fill={referenceColor}
              fillOpacity={0.6}
              stroke={referenceColor}
              strokeWidth={1}
            />
            <Bar
              dataKey="current"
              name={currentLabel}
              fill={currentColor}
              fillOpacity={0.6}
              stroke={currentColor}
              strokeWidth={1}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
