export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfWeek(date) {
  const s = startOfWeek(date);
  const e = new Date(s);
  e.setDate(s.getDate() + 6);
  e.setHours(23, 59, 59, 999);
  return e;
}

export function startOfMonth(date) {
  const d = new Date(date);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfMonth(date) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + 1, 0);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function startOfYear(date) {
  const d = new Date(date);
  d.setMonth(0, 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfYear(date) {
  const d = new Date(date);
  d.setMonth(11, 31);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function inRange(dateStr, start, end) {
  const d = new Date(`${dateStr}T12:00:00`);
  return d >= start && d <= end;
}

export function parseTimeInput(value, fallbackSuffix = 'pm') {
  if (!value) return null;
  let s = String(value).trim().toLowerCase().replace(/\s+/g, '');
  if (/^\d{1,2}$/.test(s)) s = `${s}:00${fallbackSuffix}`;
  if (/^\d{1,2}:\d{2}$/.test(s)) s = `${s}${fallbackSuffix}`;
  const match = s.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  const suffix = match[3] || fallbackSuffix;
  if (suffix === 'pm' && hour < 12) hour += 12;
  if (suffix === 'am' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function diffMinutes(start, end) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let total = (eh * 60 + em) - (sh * 60 + sm);
  if (total < 0) total += 24 * 60;
  return total;
}

export function minutesToHM(mins) {
  const safe = Number(mins || 0);
  const abs = Math.abs(safe);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${safe < 0 ? '-' : ''}${h}h ${m}m`;
}

export function toTimeLabel(value) {
  if (!value) return '';
  const [h, m] = value.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const display = h % 12 || 12;
  return `${display}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDatePretty(dateStr, locale = undefined) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  });
}

export function weekdayLabel(dateStr, locale = undefined) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString(locale, { weekday: 'short' });
}

export function isoDateFromWeekday(targetWeekday, weekOffset = 0) {
  const monday = startOfWeek(new Date());
  const d = new Date(monday);
  d.setDate(monday.getDate() + targetWeekday + weekOffset * 7);
  return d.toISOString().slice(0, 10);
}

export function groupBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {});
}

export function csvEscape(value) {
  const s = String(value ?? '');
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCSV(rows) {
  if (!rows?.length) return '';
  const headers = Object.keys(rows[0]);
  return [headers.join(','), ...rows.map((row) => headers.map((h) => csvEscape(row[h])).join(','))].join('\n');
}

export function saveBlob(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function calculateShift(shift, settings) {
  const totalMinutes = shift.startTime && shift.endTime ? diffMinutes(shift.startTime, shift.endTime) : 0;
  const breakMinutes = Number(shift.breakMinutes || 0);
  const paidBreak = shift.paidBreak ?? settings.paidBreak;
  const workingMinutes = Math.max(0, totalMinutes - (paidBreak ? 0 : breakMinutes));
  const overtimeThreshold = Number(settings.overtimeThresholdHoursPerDay || 8) * 60;
  const overtimeMinutes = Math.max(0, workingMinutes - overtimeThreshold);
  const regularMinutes = workingMinutes - overtimeMinutes;
  const rate = Number(shift.hourlyRate ?? settings.branchRates?.[shift.branch] ?? settings.hourlyRate ?? 0);
  const weekendMultiplier = shift.isWeekend ? Number(settings.weekendMultiplier || 1) : 1;
  const holidayMultiplier = shift.isHoliday ? Number(settings.holidayMultiplier || 1) : 1;
  const regularPay = (regularMinutes / 60) * rate * weekendMultiplier * holidayMultiplier;
  const overtimePay = (overtimeMinutes / 60) * rate * Number(settings.overtimeMultiplier || 1.5) * weekendMultiplier * holidayMultiplier;
  const grossPay = regularPay + overtimePay + Number(shift.bonus || 0) + Number(shift.tip || 0) - Number(shift.deduction || 0);
  return {
    totalMinutes,
    workingMinutes,
    overtimeMinutes,
    grossPay,
  };
}
