export interface PeriodKeys {
  dailyId: string;
  dailyKey: string;
  monthlyId: string;
  monthlyKey: string;
}

export function getPeriodKeys(date: Date = new Date()): PeriodKeys {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";

  const dailyKey = `${year}-${month}-${day}`;
  const monthlyKey = `${year}-${month}`;

  return {
    dailyId: `daily_${dailyKey}`,
    dailyKey,
    monthlyId: `monthly_${monthlyKey}`,
    monthlyKey,
  };
}

export function formatIndonesianDateTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function isValidDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const y = Number(yearStr);
  const m = Number(monthStr);
  const d = Number(dayStr);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidMonthKey(monthKey: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey);
}

export function formatIndonesianDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) {
    return dateKey || "-";
  }
  const parsed = new Date(`${dateKey}T12:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function formatIndonesianMonth(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) {
    return monthKey || "-";
  }
  const parsed = new Date(`${monthKey}-15T12:00:00+07:00`);
  if (Number.isNaN(parsed.getTime())) {
    return monthKey;
  }
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  if (!isValidDateKey(dateKey)) {
    return dateKey;
  }
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const utcDate = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)),
  );
  utcDate.setUTCDate(utcDate.getUTCDate() + deltaDays);
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMonthDateBounds(monthKey: string): {
  startDate: string;
  endDate: string;
} {
  if (!isValidMonthKey(monthKey)) {
    return { startDate: "", endDate: "" };
  }
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    startDate: `${yearStr}-${monthStr}-01`,
    endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function getWibDayIsoBounds(dateKey: string): {
  startIso: string;
  endIso: string;
} | null {
  if (!isValidDateKey(dateKey)) {
    return null;
  }
  const start = new Date(`${dateKey}T00:00:00.000+07:00`);
  const end = new Date(`${dateKey}T23:59:59.999+07:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}
