import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { StatCardSkeleton } from "./States";

export interface StatCardTrend {
  value: string;
  direction: "up" | "down";
}

export interface StatCardProgress {
  percent: number;
  caption?: string;
}

export interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
  trend?: StatCardTrend;
  progress?: StatCardProgress;
  isLoading?: boolean;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  trend,
  progress,
  isLoading = false,
}: StatCardProps) {
  if (isLoading) return <StatCardSkeleton />;

  const clampedPercent = Math.min(Math.max(progress?.percent ?? 0, 0), 100);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
          <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      {progress ? (
        <div className="mt-3">
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={clampedPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={label}
          >
            <div
              className="h-full rounded-full bg-emerald-600"
              style={{ width: `${clampedPercent}%` }}
            />
          </div>
          {progress.caption ? (
            <p className="mt-2 text-xs text-slate-500">{progress.caption}</p>
          ) : null}
        </div>
      ) : trend || hint ? (
        <div className="mt-3 flex items-center gap-2">
          {trend ? (
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                trend.direction === "up"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {trend.direction === "up" ? (
                <ArrowUpRight size={12} aria-hidden="true" />
              ) : (
                <ArrowDownRight size={12} aria-hidden="true" />
              )}
              {trend.value}
            </span>
          ) : null}
          {hint ? (
            <span className="truncate text-xs text-slate-500">{hint}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
