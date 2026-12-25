"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIndonesianDate } from "@/lib/domain/date";
import { formatRupiah } from "@/lib/domain/pricing";
import type { SalesSummary } from "@/types/domain";

interface SalesReportChartProps {
  rows: readonly SalesSummary[];
}

interface ChartPoint {
  periodKey: string;
  label: string;
  omzet: number;
  labaBersih: number;
  kerugianSusut: number;
}

function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1)} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}${abs}`;
}

export function SalesReportChart({ rows }: SalesReportChartProps) {
  if (rows.length === 0) {
    return null;
  }

  const data: ChartPoint[] = rows.map((row) => ({
    periodKey: row.periodKey,
    label: row.periodKey.slice(5),
    omzet: row.totalRevenue,
    labaBersih: row.netProfitAfterDamage,
    kerugianSusut: row.totalDamageLoss,
  }));

  return (
    <section
      aria-label="Grafik omzet dan laba bersih"
      className="rounded-[20px] border border-border bg-surface p-5 sm:p-6"
    >
      <div className="mb-4">
        <h2 className="font-display text-lg font-bold text-ink">
          Tren Omzet, Laba Bersih &amp; Susut Harian
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Perbandingan omzet total, laba bersih setelah susut, dan kerugian
          telur pecah per tanggal (WIB).
        </p>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 12, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#D5E2DA" />
            <XAxis
              dataKey="label"
              tick={{ fill: "#4B5E54", fontSize: 12 }}
              axisLine={{ stroke: "#D5E2DA" }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(val: number) => formatCompactRupiah(val)}
              tick={{ fill: "#4B5E54", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip
              formatter={(value, name) => {
                const numeric = typeof value === "number" ? value : Number(value ?? 0);
                const labelMap: Record<string, string> = {
                  omzet: "Omzet Total",
                  labaBersih: "Laba Bersih",
                  kerugianSusut: "Kerugian Susut",
                };
                return [formatRupiah(numeric), labelMap[String(name)] ?? String(name)];
              }}
              labelFormatter={(_label, payload) => {
                const item = payload?.[0]?.payload as ChartPoint | undefined;
                return item ? formatIndonesianDate(item.periodKey) : "";
              }}
              contentStyle={{
                borderRadius: "12px",
                borderColor: "#D5E2DA",
                backgroundColor: "#FFFFFF",
                fontSize: "12px",
                color: "#111F18",
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: "12px" }}
              formatter={(value: string) => {
                if (value === "omzet") return "Omzet Total";
                if (value === "labaBersih") return "Laba Bersih (Setelah Susut)";
                return "Kerugian Susut";
              }}
            />
            <ReferenceLine y={0} stroke="#4B5E54" strokeDasharray="2 2" />
            <Bar
              dataKey="omzet"
              fill="#015B34"
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="labaBersih"
              fill="#D99B26"
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="kerugianSusut"
              fill="#B91C1C"
              radius={[6, 6, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
