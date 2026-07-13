"use client";

import {
  Line,
  LineChart,
  Pie,
  PieChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

// Tooltips show the exact value to the cent (2 dp); axis ticks stay compact.
import { fmtCurrency as fmtAUD } from "@/lib/format";

// Net Profit share pie.
//   shareData:   [{ principal: <key>, value, fill }]
//   shareConfig: { value: { label }, [key]: { label, color } }
export function NetProfitShareChart({ shareData = [], shareConfig = {} }) {
  return (
    <ChartContainer config={shareConfig} className="mx-auto aspect-square max-h-52">
      <PieChart>
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              nameKey="principal"
              formatter={(value, name, item) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    {shareConfig[item?.payload?.principal]?.label ?? name}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {fmtAUD(value)}
                  </span>
                </div>
              )}
            />
          }
        />
        <Pie
          data={shareData}
          dataKey="value"
          nameKey="principal"
          innerRadius="45%"
          outerRadius="80%"
          strokeWidth={2}
        />
        <ChartLegend
          content={<ChartLegendContent nameKey="principal" />}
          verticalAlign="bottom"
        />
      </PieChart>
    </ChartContainer>
  );
}

// Net Profit monthly trend line.
//   trendData:   [{ month, monthKey, netProfit: number | null }]
//   trendConfig: { netProfit: { label, color } }
export function NetProfitTrendChart({ trendData = [], trendConfig, className = "h-52 w-full" }) {
  const config = trendConfig ?? { netProfit: { label: "Net Profit", color: "#2f45c5" } };
  return (
    <ChartContainer config={config} className={className}>
      <LineChart data={trendData} margin={{ left: 4, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={48}
          domain={[0, "dataMax + 10000"]}
          tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(label, payload) => {
                const key = payload?.[0]?.payload?.monthKey;
                return key
                  ? new Date(key + "-01").toLocaleDateString("en-AU", { month: "short", year: "numeric" })
                  : label;
              }}
              formatter={(value) => (
                <span className="font-mono font-medium tabular-nums">{fmtAUD(value)}</span>
              )}
            />
          }
        />
        <Line
          dataKey="netProfit"
          type="monotone"
          stroke="var(--color-netProfit)"
          strokeWidth={2}
          dot={{ r: 4, fill: "var(--color-netProfit)" }}
          connectNulls
        />
      </LineChart>
    </ChartContainer>
  );
}
