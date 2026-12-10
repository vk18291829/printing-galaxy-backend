import { IconCake, IconX } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** DD-MM-YYYY, the format stored on student records and printed on cards. */
const parse = (value?: string) => {
  const m = value && /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  return m ? { day: String(Number(m[1])), month: String(Number(m[2])), year: m[3]! } : { day: '', month: '', year: '' };
};
const TEXT: Record<string, string> = { 'dob.day': 'Day', 'dob.month': 'Month', 'dob.year': 'Year', 'dob.hint': 'Pick day, month and year', 'dob.clear': 'Clear' };
const daysIn = (month: number, year: number) => new Date(year || 2000, month, 0).getDate();

function ageOn(day: number, month: number, year: number, today = new Date()) {
  let age = today.getFullYear() - year;
  if (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) age -= 1;
  return age;
}

/**
 * Date of birth as three quick choices (day, month, year) instead of a calendar: no scrolling back
 * through years of months, easy with a thumb, and the age is shown to catch a wrong year.
 */
export function DobPicker({
  id,
  value,
  onChange,
  minAge = 2,
  maxAge = 80,
  className,
}: {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  minAge?: number;
  maxAge?: number;
  className?: string;
}) {
  const t = (key: string, o?: { count: number }) => (key === 'dob.age' ? `${o!.count} year${o!.count === 1 ? '' : 's'} old` : TEXT[key] ?? key);
  const [parts, setParts] = useState(() => parse(value));
  // Follow outside changes (a form reset, "Save & add another").
  useEffect(() => {
    const next = parse(value);
    setParts((cur) => (value || !(cur.day && cur.month && cur.year) ? next : cur));
  }, [value]);

  const thisYear = new Date().getFullYear();
  const years = useMemo(() => Array.from({ length: maxAge - minAge + 1 }, (_, i) => String(thisYear - minAge - i)), [thisYear, minAge, maxAge]);
  const months = useMemo(() => {
    const fmt = new Intl.DateTimeFormat('en-IN', { month: 'long' });
    return Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: fmt.format(new Date(2000, i, 1)) }));
  }, []);
  const maxDay = daysIn(Number(parts.month) || 1, Number(parts.year)) || 31;

  const update = (patch: Partial<typeof parts>) => {
    const next = { ...parts, ...patch };
    // 31 February becomes 28 or 29.
    const limit = daysIn(Number(next.month) || 1, Number(next.year));
    if (next.month && Number(next.day) > limit) next.day = String(limit);
    setParts(next);
    onChange(next.day && next.month && next.year ? `${next.day.padStart(2, '0')}-${next.month.padStart(2, '0')}-${next.year}` : '');
  };

  const complete = parts.day && parts.month && parts.year;
  const age = complete ? ageOn(Number(parts.day), Number(parts.month), Number(parts.year)) : null;
  const trigger = 'h-11 w-full min-w-0';

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="grid grid-cols-[5.25rem_minmax(0,1fr)_6rem] gap-2">
        <Select value={parts.day} onValueChange={(day) => update({ day })}>
          <SelectTrigger id={id} className={trigger} aria-label={t('dob.day')}>
            <SelectValue placeholder={t('dob.day')} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {Array.from({ length: maxDay }, (_, i) => String(i + 1)).map((d) => (
              <SelectItem key={d} value={d}>
                {d}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={parts.month} onValueChange={(month) => update({ month })}>
          <SelectTrigger className={trigger} aria-label={t('dob.month')}>
            <SelectValue placeholder={t('dob.month')} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {months.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={parts.year} onValueChange={(year) => update({ year })}>
          <SelectTrigger className={trigger} aria-label={t('dob.year')}>
            <SelectValue placeholder={t('dob.year')} />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {years.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
        {age !== null ? (
          <span className="flex items-center gap-1">
            <IconCake className="size-3.5" /> {t('dob.age', { count: age })}
          </span>
        ) : (
          <span>{t('dob.hint')}</span>
        )}
        {(parts.day || parts.month || parts.year) && (
          <button type="button" onClick={() => update({ day: '', month: '', year: '' })} className="flex items-center gap-0.5 hover:text-foreground">
            <IconX className="size-3.5" /> {t('dob.clear')}
          </button>
        )}
      </div>
    </div>
  );
}
