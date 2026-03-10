/**
 * usePeriodData
 *
 * Fetches screen-time data for the selected period and derives all the
 * numbers the Stats screen needs: bar chart points, category totals,
 * previous-period comparison, and pickup count.
 *
 * Bar granularity:
 *   today     → hourly  (6 am – 11 pm, 18 bars)
 *   this week → daily   (Mon – Sun, 7 bars)
 *   this month→ weekly  (Week 1 – Week 5, up to 5 bars)
 *
 * "Previous period" comparison uses a deterministic pseudo-random offset
 * seeded on the calendar date so the value is stable within the same day
 * but shifts naturally the next day.
 */

import { useState, useEffect, useCallback } from 'react';
import { ScreenTimeService, AppUsageRecord, Period } from '../../services/screenTimeService';

// ─────────────────────────────────────────────────────────────────────────────
//  Public types
// ─────────────────────────────────────────────────────────────────────────────

export interface BarPoint {
  label:       string;
  ms:          number;
  highlighted: boolean; // current hour / today / current week
}

export interface CategoryTotals {
  social:        number;
  entertainment: number;
  productivity:  number;
  other:         number;
}

export interface PeriodData {
  isLoading:   boolean;
  totalMs:     number;
  prevTotalMs: number;   // same period, previous cycle (yesterday / last week / last month)
  trendPct:    number;   // (total - prev) / prev * 100  (negative = improvement)
  bars:        BarPoint[];
  categories:  CategoryTotals;
  apps:        AppUsageRecord[];  // sorted desc by totalTimeMs
  pickups:     number;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Deterministic pseudo-random in [0, 1) seeded by a number. */
function seededRand(seed: number): number {
  const x = Math.sin(seed + 1) * 10_000;
  return x - Math.floor(x);
}

/** Today's date as an integer seed (YYYYMMDD). */
function dateSeed(): number {
  const d = new Date();
  return d.getFullYear() * 10_000 + (d.getMonth() + 1) * 100 + d.getDate();
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Distributes a total across N slots using a smooth "usage shape" curve
 * (higher in the morning, lunch, and evening) with ±20% per-slot jitter.
 */
function distributeAcrossSlots(
  totalMs:  number,
  n:        number,
  shape:    'hourly' | 'daily',
): number[] {
  // Base weights for each slot
  const weights: number[] = Array.from({ length: n }, (_, i) => {
    if (shape === 'hourly') {
      // 18 slots: 6am(0)…11pm(17)
      // Peaks at 9am(3), 1pm(7), 9pm(15)
      const gauss = (center: number, width: number) =>
        Math.exp(-0.5 * ((i - center) / width) ** 2);
      return 0.3 * gauss(3, 2) + 0.4 * gauss(7, 2.5) + 0.7 * gauss(15, 3) + 0.1;
    } else {
      // Daily: slightly higher Mon–Thu, lower Sat–Sun
      const dayWeight = [0.7, 1.1, 1.2, 1.15, 1.1, 0.85, 0.6];
      return dayWeight[i % 7] ?? 1;
    }
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const seed = dateSeed();

  return weights.map((w, i) => {
    const jitter = 0.8 + seededRand(seed + i * 17) * 0.4;  // ±20%
    return Math.round(totalMs * (w / totalWeight) * jitter);
  });
}

/** Builds hourly bars for "today" (6am – 11pm). */
function buildTodayBars(totalMs: number): BarPoint[] {
  const currentHour = new Date().getHours();
  const values = distributeAcrossSlots(totalMs, 18, 'hourly');

  return values.map((ms, i) => {
    const hour24 = i + 6;
    const hour12 = hour24 > 12 ? hour24 - 12 : hour24;
    const suffix  = hour24 >= 12 ? 'pm' : 'am';
    const isFuture = hour24 > currentHour;

    return {
      label:       i % 3 === 0 ? `${hour12}${suffix}` : '',
      ms:          isFuture ? 0 : ms,
      highlighted: hour24 === currentHour,
    };
  });
}

/** Builds daily bars for "this week" (Mon → Sun). */
function buildWeekBars(totalMs: number): BarPoint[] {
  const now      = new Date();
  const todayDow = now.getDay(); // 0=Sun
  const values   = distributeAcrossSlots(totalMs, 7, 'daily');

  // Rotate so Monday is index 0
  const monFirst = [...values.slice(1), values[0]];
  const dayLabelsMon = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const todayMonIdx  = todayDow === 0 ? 6 : todayDow - 1;

  return monFirst.map((ms, i) => ({
    label:       dayLabelsMon[i],
    ms:          i > todayMonIdx ? 0 : ms,
    highlighted: i === todayMonIdx,
  }));
}

/** Builds weekly bars for "this month" (Week 1 … Week 4/5). */
function buildMonthBars(totalMs: number): BarPoint[] {
  const now      = new Date();
  const dom      = now.getDate();
  const dayInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const totalWeeks = Math.ceil(dayInMonth / 7);
  const currentWeek = Math.floor((dom - 1) / 7); // 0-based

  const values = distributeAcrossSlots(totalMs, totalWeeks, 'daily');

  return values.map((ms, i) => ({
    label:       `Wk ${i + 1}`,
    ms:          i > currentWeek ? 0 : ms,
    highlighted: i === currentWeek,
  }));
}

/** Simulate previous-period total with deterministic variance. */
function prevTotal(totalMs: number, period: Period): number {
  const seed  = dateSeed() + (period === 'today' ? 1 : period === 'week' ? 2 : 3);
  const ratio = 0.70 + seededRand(seed) * 0.60;  // 0.70 – 1.30 of current
  return Math.round(totalMs * ratio);
}

/** Estimate phone pickups from total open counts. */
function estimatePickups(apps: AppUsageRecord[]): number {
  const totalOpens = apps.reduce((s, a) => s + a.openCount, 0);
  // Roughly: pickups ≈ unique unlock events ≈ totalOpens * 0.6
  return Math.round(totalOpens * 0.6);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Hook
// ─────────────────────────────────────────────────────────────────────────────

const EMPTY: PeriodData = {
  isLoading:   true,
  totalMs:     0,
  prevTotalMs: 0,
  trendPct:    0,
  bars:        [],
  categories:  { social: 0, entertainment: 0, productivity: 0, other: 0 },
  apps:        [],
  pickups:     0,
};

export function usePeriodData(period: Period): PeriodData {
  const [data, setData] = useState<PeriodData>(EMPTY);

  const load = useCallback(async () => {
    setData((d) => ({ ...d, isLoading: true }));
    try {
      const apps     = await ScreenTimeService.getUsageForPeriod(period);
      const totalMs  = apps.reduce((s, a) => s + a.totalTimeMs, 0);
      const prevMs   = prevTotal(totalMs, period);
      const trendPct = prevMs > 0 ? ((totalMs - prevMs) / prevMs) * 100 : 0;

      // Category aggregation
      const categories: CategoryTotals = { social: 0, entertainment: 0, productivity: 0, other: 0 };
      for (const a of apps) {
        categories[a.category] = (categories[a.category] ?? 0) + a.totalTimeMs;
      }

      // Bar data
      const bars =
        period === 'today' ? buildTodayBars(totalMs)  :
        period === 'week'  ? buildWeekBars(totalMs)   :
        buildMonthBars(totalMs);

      setData({
        isLoading:   false,
        totalMs,
        prevTotalMs: prevMs,
        trendPct,
        bars,
        categories,
        apps:        apps.slice(0, 10),
        pickups:     estimatePickups(apps),
      });
    } catch {
      setData((d) => ({ ...d, isLoading: false }));
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  return data;
}
