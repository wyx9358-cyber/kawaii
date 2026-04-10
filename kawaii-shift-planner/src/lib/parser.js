import { uid, isoDateFromWeekday, parseTimeInput } from './helpers.js';

const dayMap = [
  { patterns: [/周一|星期一|礼拜一/, /\bmonday\b/i, /\bmon\b/i], weekday: 0 },
  { patterns: [/周二|星期二|礼拜二/, /\btuesday\b/i, /\btue\b/i, /\btues\b/i], weekday: 1 },
  { patterns: [/周三|星期三|礼拜三/, /\bwednesday\b/i, /\bwed\b/i], weekday: 2 },
  { patterns: [/周四|星期四|礼拜四/, /\bthursday\b/i, /\bthu\b/i, /\bthur\b/i, /\bthurs\b/i], weekday: 3 },
  { patterns: [/周五|星期五|礼拜五/, /\bfriday\b/i, /\bfri\b/i], weekday: 4 },
  { patterns: [/周六|星期六|礼拜六/, /\bsaturday\b/i, /\bsat\b/i], weekday: 5 },
  { patterns: [/周日|星期日|星期天|礼拜天|礼拜日/, /\bsunday\b/i, /\bsun\b/i], weekday: 6 },
];

function detectGlobalBreak(text, defaultBreak = 30) {
  const match = text.match(/(每天|每班|break)?\s*(休息|break)?\s*(半小时|30分钟|30分|0\.5小时|45分钟|60分钟|1小时)/i);
  if (!match) return defaultBreak;
  const token = match[3];
  if (/半小时|30分钟|30分|0\.5小时/i.test(token)) return 30;
  if (/45分钟/i.test(token)) return 45;
  if (/60分钟|1小时/i.test(token)) return 60;
  return defaultBreak;
}

function detectBranch(line) {
  if (/richmond/i.test(line)) return 'Richmond Branch';
  if (/vancouver/i.test(line)) return 'Vancouver Branch';
  const match = line.match(/([A-Za-z]+\s*Branch)/i);
  if (match) return match[1].trim();
  return 'Vancouver Branch';
}

function matchedWeekdays(line) {
  return dayMap.filter((d) => d.patterns.some((p) => p.test(line))).map((d) => d.weekday);
}

function buildShift(weekday, line, globalBreak, settings, options = {}) {
  const date = isoDateFromWeekday(weekday);
  const branch = detectBranch(line);
  const isWeekend = weekday >= 5;
  const rate = settings.branchRates?.[branch] ?? settings.hourlyRate;
  return {
    id: uid('shift'),
    date,
    branch,
    breakMinutes: options.breakMinutes ?? globalBreak,
    paidBreak: settings.paidBreak,
    note: options.note ?? 'Imported from text',
    tags: options.tags ?? ['imported'],
    status: options.status ?? 'planned',
    isWeekend,
    isHoliday: false,
    hourlyRate: rate,
    bonus: 0,
    tip: 0,
    deduction: 0,
    startTime: options.startTime ?? '',
    endTime: options.endTime ?? '',
  };
}

export function parseScheduleText(text, settings) {
  const clean = String(text || '').replace(/[，；;]/g, ',');
  const globalBreak = detectGlobalBreak(clean, settings.defaultBreakMinutes);
  const lines = clean
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const shifts = [];
  const errors = [];

  for (const line of lines) {
    const weekdays = matchedWeekdays(line);
    if (!weekdays.length) continue;

    const isOff = /休息|off/i.test(line);
    if (isOff) {
      weekdays.forEach((weekday) => {
        shifts.push(buildShift(weekday, line, globalBreak, settings, {
          breakMinutes: 0,
          note: 'Imported off day',
          tags: ['off', 'imported'],
          status: 'off',
        }));
      });
      continue;
    }

    const rangeMatch = line.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*[-~到]\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
    if (!rangeMatch) {
      errors.push(`Could not find time range in: ${line}`);
      continue;
    }

    const leftSuffix = rangeMatch[1].match(/(am|pm)/i)?.[1]?.toLowerCase();
    const rightSuffix = rangeMatch[2].match(/(am|pm)/i)?.[1]?.toLowerCase();
    const fallbackSuffix = rightSuffix || leftSuffix || 'pm';
    const startTime = parseTimeInput(rangeMatch[1], fallbackSuffix);
    const endTime = parseTimeInput(rangeMatch[2], fallbackSuffix);

    if (!startTime || !endTime) {
      errors.push(`Could not parse time in: ${line}`);
      continue;
    }

    shifts.push(buildShift(weekdays[0], line, globalBreak, settings, { startTime, endTime }));
  }

  return { shifts, errors };
}
