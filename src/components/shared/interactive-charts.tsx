"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BarChart3, TrendingUp, ArrowRight } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export interface SeriesConfig {
  key: string;
  label: string;
  color: string;
  totalHint?: number | string;
}

export interface DonutSegment {
  name: string;
  value: number;
  color: string;
}

interface DarkForestChartProps {
  title: string;
  subtitle: string;
  data: Record<string, any>[];
  xKey: string;
  series: SeriesConfig[];
  valueSuffix?: string;
  footerLeft?: string;
  footerRight?: string;
  actionLabel?: string;
  onAction?: () => void;
  height?: number;
  yDomainMax?: number | "auto";
  className?: string;
}

function ForestTooltip({
  active,
  payload,
  label,
  valueSuffix = "",
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
  valueSuffix?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel = payload[0]?.payload?.fullName || label;
  return (
    <div className="rounded-xl border border-[#D49C2F]/40 bg-[#22302F]/95 px-3.5 py-2.5 text-xs text-white shadow-xl backdrop-blur-md">
      <p className="mb-1.5 font-heading font-semibold text-[#E5B349]">{fullLabel}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-[#CFE0DE]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-white">
              {Number(entry.value ?? 0).toLocaleString()}
              {valueSuffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LightTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: any[];
  total: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const val = Number(item.value ?? 0);
  const pct = total > 0 ? Math.round((val / total) * 100) : 0;
  return (
    <div className="rounded-xl border border-[#D49C2F]/40 bg-[#22302F] px-3 py-2 text-xs text-white shadow-lg">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: item.payload?.color || "#D49C2F" }}
        />
        <span className="font-medium text-white">{item.name}</span>
      </div>
      <p className="mt-1 font-heading font-bold tabular-nums text-[#E5B349]">
        {val.toLocaleString()} ({pct}%)
      </p>
    </div>
  );
}

export function DarkForestPerformanceChart({
  title,
  subtitle,
  data,
  xKey,
  series,
  valueSuffix = "",
  footerLeft,
  footerRight,
  actionLabel,
  onAction,
  height = 250,
  yDomainMax = "auto",
  className,
}: DarkForestChartProps) {
  const [chartMode, setChartMode] = useState<"bar" | "area">("bar");
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([]);

  const visibleSeries = series.filter((s) => !hiddenKeys.includes(s.key));
  const activeSeries = visibleSeries.length > 0 ? visibleSeries : series;

  function toggleSeries(key: string) {
    if (series.length <= 1) return;
    setHiddenKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= series.length - 1) return prev;
      return [...prev, key];
    });
  }

  return (
    <Card
      className={cn(
        "forest-analytics-panel overflow-hidden rounded-2xl border border-white/10 bg-[#384C4B] text-white shadow-[0_10px_30px_rgba(43,59,58,0.16)]",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-base font-semibold text-white">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#B7C7C5] line-clamp-2">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Interactive Bar / Trend Area segmented switch */}
          <div
            className="inline-flex items-center rounded-full border border-white/15 bg-[#2B3B3A] p-0.5"
            role="group"
            aria-label="Chart view mode"
          >
            <button
              type="button"
              onClick={() => setChartMode("bar")}
              aria-pressed={chartMode === "bar"}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap",
                chartMode === "bar"
                  ? "bg-[#D49C2F] text-[#1C2827] shadow-sm"
                  : "text-[#CFE0DE] hover:text-white"
              )}
            >
              <BarChart3 className="h-3 w-3" />
              Bars
            </button>
            <button
              type="button"
              onClick={() => setChartMode("area")}
              aria-pressed={chartMode === "area"}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-all whitespace-nowrap",
                chartMode === "area"
                  ? "bg-[#D49C2F] text-[#1C2827] shadow-sm"
                  : "text-[#CFE0DE] hover:text-white"
              )}
            >
              <TrendingUp className="h-3 w-3" />
              Trend
            </button>
          </div>

          {actionLabel && onAction && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white hover:bg-white/15 hover:text-[#E5B349]"
              onClick={onAction}
            >
              {actionLabel} <ArrowRight className="h-3 w-3 rtl-mirror" />
            </Button>
          )}
        </div>
      </div>

      <div className="p-3 sm:p-5">
        <ResponsiveContainer width="100%" height={height}>
          {chartMode === "bar" ? (
            <BarChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.10)" vertical={false} />
              <XAxis
                dataKey={xKey}
                tick={{ fontSize: 10, fill: "#B7C7C5" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(255,255,255,0.14)" }}
                interval="preserveStartEnd"
                minTickGap={12}
                padding={{ left: 10, right: 10 }}
                angle={-18}
                textAnchor="end"
                height={56}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#B7C7C5" }}
                tickLine={false}
                axisLine={false}
                width={38}
                allowDecimals={false}
                domain={
                  yDomainMax === "auto"
                    ? [0, (max: number) => Math.max(4, max)]
                    : [0, yDomainMax]
                }
                tickFormatter={(v) => `${v}${valueSuffix}`}
              />
              <Tooltip
                content={<ForestTooltip valueSuffix={valueSuffix} />}
                cursor={{ fill: "rgba(255,255,255,0.06)" }}
              />
              {activeSeries.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              ))}
            </BarChart>
          ) : (
            <AreaChart data={data} margin={{ top: 10, right: 12, left: -8, bottom: 8 }}>
              <defs>
                {activeSeries.map((s) => (
                  <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={s.color} stopOpacity={0.45} />
                    <stop offset="95%" stopColor={s.color} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.10)" vertical={false} />
              <XAxis
                dataKey={xKey}
                tick={{ fontSize: 10, fill: "#B7C7C5" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(255,255,255,0.14)" }}
                interval="preserveStartEnd"
                minTickGap={12}
                padding={{ left: 10, right: 10 }}
                angle={-18}
                textAnchor="end"
                height={56}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#B7C7C5" }}
                tickLine={false}
                axisLine={false}
                width={38}
                allowDecimals={false}
                domain={
                  yDomainMax === "auto"
                    ? [0, (max: number) => Math.max(4, max)]
                    : [0, yDomainMax]
                }
                tickFormatter={(v) => `${v}${valueSuffix}`}
              />
              <Tooltip
                content={<ForestTooltip valueSuffix={valueSuffix} />}
                cursor={{ stroke: "rgba(212,156,47,0.4)", strokeWidth: 1, strokeDasharray: "3 3" }}
              />
              {activeSeries.map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.5}
                  fill={`url(#grad-${s.key})`}
                  dot={{ r: 3.5, fill: s.color, stroke: "#2B3B3A", strokeWidth: 1.5 }}
                  activeDot={{ r: 6, fill: s.color, stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              ))}
            </AreaChart>
          )}
        </ResponsiveContainer>

        {/* Interactive Series Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-2">
            {series.map((s) => {
              const hidden = hiddenKeys.includes(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-all",
                    hidden
                      ? "border-white/10 bg-transparent text-[#B7C7C5]/50 opacity-60"
                      : "border-white/15 bg-white/5 text-[#E8EFEF] hover:border-[#D49C2F]/60",
                    series.length <= 1 && "cursor-default"
                  )}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.label}</span>
                  {s.totalHint !== undefined && (
                    <span className="font-semibold text-[#E5B349]">({s.totalHint})</span>
                  )}
                </button>
              );
            })}
            {footerLeft && <span className="text-[#B7C7C5]">{footerLeft}</span>}
          </div>
          {footerRight && <span className="text-[#B7C7C5]">{footerRight}</span>}
        </div>
      </div>
    </Card>
  );
}

export function InteractiveDonutPanel({
  title,
  subtitle,
  segments,
  centerValue,
  centerLabel,
  emptyLabel,
  legendCols = 2,
  className,
}: {
  title: string;
  subtitle: string;
  segments: DonutSegment[];
  centerValue: string | number;
  centerLabel: string;
  emptyLabel: string;
  legendCols?: 1 | 2;
  className?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);

  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : pinnedIdx;
  const activeSeg = activeIdx !== null ? segments[activeIdx] : null;

  const displayValue = activeSeg
    ? activeSeg.value.toLocaleString()
    : typeof centerValue === "number"
      ? centerValue.toLocaleString()
      : centerValue;
  const displayLabel = activeSeg ? activeSeg.name : centerLabel;

  return (
    <Card className={cn("overflow-hidden rounded-2xl border-border bg-card shadow-sm", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4 sm:p-5">
        <div className="min-w-0">
          <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{subtitle}</p>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="relative">
          <ResponsiveContainer width="100%" height={210}>
            {total === 0 ? (
              <PieChart>
                <Pie
                  data={[{ name: emptyLabel, value: 1 }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  dataKey="value"
                  stroke="none"
                  isAnimationActive={false}
                >
                  <Cell fill="#E3ECEB" />
                </Pie>
              </PieChart>
            ) : (
              <PieChart>
                <Pie
                  data={segments}
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {segments.map((seg, index) => {
                    const isFocused = activeIdx === index;
                    const dimmed = activeIdx !== null && !isFocused;
                    return (
                      <Cell
                        key={seg.name}
                        fill={seg.color}
                        stroke={isFocused ? "#1E2B2A" : "#FFFFFF"}
                        strokeWidth={isFocused ? 2.5 : 1.5}
                        opacity={dimmed ? 0.42 : 1}
                        className="cursor-pointer transition-opacity duration-200"
                        onMouseEnter={() => setHoveredIdx(index)}
                        onClick={() => setPinnedIdx((cur) => (cur === index ? null : index))}
                      />
                    );
                  })}
                </Pie>
                <Tooltip content={<LightTooltip total={total} />} />
              </PieChart>
            )}
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span className="font-heading text-2xl font-bold text-foreground tabular-nums leading-none">
              {displayValue}
            </span>
            <span className="mt-1 max-w-[100px] truncate text-[11px] font-medium text-muted-foreground">
              {displayLabel}
            </span>
          </div>
        </div>

        {/* Interactive clickable & hoverable legend */}
        <div
          className={cn(
            "mt-3 grid gap-1.5 text-xs tabular-nums",
            legendCols === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
          )}
        >
          {segments.map((item, idx) => {
            const isSelected = activeIdx === idx;
            return (
              <button
                key={item.name}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setPinnedIdx((cur) => (cur === idx ? null : idx))}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2 py-1 text-start transition-colors",
                  isSelected
                    ? "bg-soft-sage ring-1 ring-primary/25 font-semibold"
                    : "hover:bg-muted/60"
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-muted-foreground truncate">{item.name}</span>
                <span className="font-semibold text-foreground ms-auto">{item.value}</span>
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
