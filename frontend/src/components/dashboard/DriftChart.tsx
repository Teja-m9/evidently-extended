"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  type TooltipProps,
} from "recharts";

interface DriftDataPoint {
  timestamp: string;
  score: number;
  feature?: string;
}

interface DriftChartProps {
  data: DriftDataPoint[];
  threshold?: number;
  warningThreshold?: number;
  height?: number;
  title?: string;
  className?: string;
}

function CustomTooltip({
  active,
  payload,
  label,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null;

  const score = payload[0].value as number;
  const severity =
    score >= 0.7 ? "CRITICAL" : score >= 0.5 ? "WARNING" : "NORMAL";
  const severityColor =
    score >= 0.7
      ? "text-red-400"
      : score >= 0.5
        ? "text-orange-400"
        : "text-green-400";

  return (
    <div className="border border-neutral-800 bg-neutral-900 px-3 py-2 shadow-lg shadow-black/50">
      <p className="font-mono text-xs text-neutral-500">{label}</p>
      <p className="mt-1 font-mono text-sm text-[#e5e5e5]">
        drift_score:{" "}
        <span className={severityColor}>{score.toFixed(4)}</span>
      </p>
      <p className={`font-mono text-[10px] ${severityColor}`}>
        [{severity}]
      </p>
    </div>
  );
}

export default function DriftChart({
  data,
  threshold = 0.7,
  warningThreshold = 0.5,
  height = 300,
  title,
  className = "",
}: DriftChartProps) {
  const maxScore = Math.max(...data.map((d) => d.score), threshold + 0.1);
  const yMax = Math.min(Math.ceil(maxScore * 10) / 10 + 0.1, 1.0);

  return (
    <div
      className={`border border-neutral-800 bg-neutral-900/50 ${className}`}
    >
      {title && (
        <div className="border-b border-neutral-800 px-5 py-3">
          <h3 className="font-mono text-sm text-[#e5e5e5]">
            <span className="text-green-400">~</span>
            <span className="text-neutral-500">/</span>
            <span className="text-neutral-400">drift</span>
            <span className="text-neutral-600"> $ </span>
            <span className="text-[#e5e5e5]">{title}</span>
            <span className="text-orange-400"> --realtime</span>
            <span className="text-green-400">_</span>
          </h3>
        </div>
      )}
      <div className="p-5">
        {/* Legend */}
        <div className="mb-4 flex items-center gap-4 font-mono text-[10px]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[2px] w-4 bg-blue-400" />
            <span className="text-neutral-500">drift_score</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[2px] w-4 border-t border-dashed border-red-400" />
            <span className="text-neutral-500">
              threshold ({threshold})
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[2px] w-4 border-t border-dashed border-orange-400" />
            <span className="text-neutral-500">
              warning ({warningThreshold})
            </span>
          </span>
        </div>

        <ResponsiveContainer width="100%" height={height}>
          <LineChart
            data={data}
            margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#262626"
              vertical={false}
            />

            {/* Severity regions */}
            <ReferenceArea
              y1={threshold}
              y2={yMax}
              fill="#f0997b"
              fillOpacity={0.05}
            />
            <ReferenceArea
              y1={warningThreshold}
              y2={threshold}
              fill="#ef9f27"
              fillOpacity={0.03}
            />

            <XAxis
              dataKey="timestamp"
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
            />
            <YAxis
              domain={[0, yMax]}
              stroke="#404040"
              tick={{ fill: "#525252", fontSize: 10, fontFamily: "monospace" }}
              tickLine={{ stroke: "#404040" }}
              axisLine={{ stroke: "#262626" }}
              tickFormatter={(v: number) => v.toFixed(1)}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Threshold lines */}
            <ReferenceLine
              y={threshold}
              stroke="#f0997b"
              strokeDasharray="6 3"
              strokeWidth={1}
              label={{
                value: "CRITICAL",
                position: "right",
                fill: "#f0997b",
                fontSize: 9,
                fontFamily: "monospace",
              }}
            />
            <ReferenceLine
              y={warningThreshold}
              stroke="#ef9f27"
              strokeDasharray="6 3"
              strokeWidth={1}
              label={{
                value: "WARNING",
                position: "right",
                fill: "#ef9f27",
                fontSize: 9,
                fontFamily: "monospace",
              }}
            />

            <Line
              type="monotone"
              dataKey="score"
              stroke="#85b7eb"
              strokeWidth={2}
              dot={false}
              activeDot={{
                r: 4,
                fill: "#85b7eb",
                stroke: "#0a0a0a",
                strokeWidth: 2,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
