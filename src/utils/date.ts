import { addDays, format, formatISO, parseISO } from 'date-fns';

export const toISODate = (value?: string) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return formatISO(date, { representation: 'date' });
};

export const formatDate = (value?: string | null, fallback = 'Not set') => {
  if (!value) return fallback;
  try {
    return format(parseISO(value), 'MMM d, yyyy');
  } catch {
    return fallback;
  }
};

export const formatShort = (value?: string | null, fallback = '-') => {
  if (!value) return fallback;
  try {
    return format(parseISO(value), 'MMM d');
  } catch {
    return fallback;
  }
};

export const todayISO = () => formatISO(new Date(), { representation: 'date' });

export const addDaysISO = (value: string, days: number) => {
  try {
    return formatISO(addDays(parseISO(value), days), { representation: 'date' });
  } catch {
    return todayISO();
  }
};
