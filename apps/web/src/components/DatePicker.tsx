import { useState } from 'react';

interface DatePickerProps {
  value: { start: string; end: string };
  onChange: (range: { start: string; end: string }) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatISO(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstDayOfMonth(year: number, month: number): number {
  const d = new Date(year, month, 1);
  return (d.getDay() + 6) % 7;
}

const now = new Date();
const todayISOStr = formatISO(now.getFullYear(), now.getMonth(), now.getDate());

export default function DatePicker({ value, onChange }: DatePickerProps) {
  const [viewDate, setViewDate] = useState(() => {
    if (value.start === value.end && value.start === todayISOStr) {
      return { year: now.getFullYear(), month: now.getMonth() };
    }
    const d = parseDate(value.start);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [pendingStart, setPendingStart] = useState<string | null>(null);

  const { year, month } = viewDate;
  const totalDays = daysInMonth(year, month);
  const startDow = firstDayOfMonth(year, month);

  // During range selection: use pendingStart as start, no end yet.
  // After complete selection: use value.
  const isSelecting = pendingStart !== null;
  const visualStart = pendingStart ?? value.start;
  const visualEnd = isSelecting ? visualStart : value.end;
  const isRange = !isSelecting && value.start !== value.end;

  function inRange(day: number): boolean {
    const d = formatISO(year, month, day);
    return d >= visualStart && d <= visualEnd;
  }

  function isRangeStart(day: number): boolean {
    return formatISO(year, month, day) === visualStart;
  }

  function isRangeEnd(day: number): boolean {
    if (isSelecting) return false;
    return formatISO(year, month, day) === value.end;
  }

  function handleDayClick(day: number) {
    const clicked = formatISO(year, month, day);

    // Not selecting yet and clicked the current selected single day → reset
    if (!isSelecting && value.start === value.end && clicked === value.start) {
      onChange({ start: todayISOStr, end: todayISOStr });
      return;
    }

    if (!isSelecting) {
      // First click — start a range selection (don't call onChange yet)
      setPendingStart(clicked);
    } else {
      // Second click — complete the range
      const start = clicked < pendingStart! ? clicked : pendingStart!;
      const end = clicked < pendingStart! ? pendingStart! : clicked;
      onChange({ start, end });
      setPendingStart(null);
    }
  }

  function prevMonth() {
    if (month === 0) setViewDate({ year: year - 1, month: 11 });
    else setViewDate({ year, month: month - 1 });
  }

  function nextMonth() {
    if (month === 11) setViewDate({ year: year + 1, month: 0 });
    else setViewDate({ year, month: month + 1 });
  }

  const parsedToday = parseDate(todayISOStr);

  return (
    <div className="bg-white rounded-xl shadow-lg border border-primary-100 p-4 w-[280px]">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          className="w-7 h-7 flex items-center justify-center rounded-full text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
          aria-label="上个月"
        >
          ‹
        </button>
        <span className="text-sm font-semibold text-primary-800">{year}年{MONTHS[month]}</span>
        <button
          type="button"
          onClick={nextMonth}
          className="w-7 h-7 flex items-center justify-center rounded-full text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
          aria-label="下个月"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0 mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-center text-xs text-primary-400 py-1">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0">
        {Array.from({ length: startDow }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: totalDays }).map((_, i) => {
          const day = i + 1;
          const selected = inRange(day);
          const rangeStart = isRangeStart(day);
          const rangeEnd = isRangeEnd(day);
          const isMiddleSelected = selected && !rangeStart && !rangeEnd && isRange;
          const isToday = year === parsedToday.getFullYear() && month === parsedToday.getMonth() && day === parsedToday.getDate();

          return (
            <button
              key={day}
              type="button"
              onClick={() => handleDayClick(day)}
              className={`
                w-full aspect-square flex items-center justify-center text-sm rounded-full transition-all
                ${isMiddleSelected ? 'bg-[rgba(0,113,227,0.1)]' : ''}
                ${rangeStart || rangeEnd ? 'bg-[#0071e3] text-white font-medium' : ''}
                ${!selected ? 'text-primary-800 hover:bg-primary-50' : ''}
                ${isToday && !selected ? 'text-[#0071e3] font-medium' : ''}
              `}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-primary-100 text-center text-xs text-primary-400">
        {isSelecting ? (
          `${parseDate(pendingStart!).getMonth() + 1}月${parseDate(pendingStart!).getDate()}日 → ?`
        ) : value.start === value.end ? (
          `${parseDate(value.start).getMonth() + 1}月${parseDate(value.start).getDate()}日`
        ) : (
          <>
            {`${parseDate(value.start).getMonth() + 1}月${parseDate(value.start).getDate()}日 → ${parseDate(value.end).getMonth() + 1}月${parseDate(value.end).getDate()}日`}
            <span className="ml-1">
              共{Math.floor((parseDate(value.end).getTime() - parseDate(value.start).getTime()) / 86400000) + 1}天
            </span>
          </>
        )}
      </div>
    </div>
  );
}
