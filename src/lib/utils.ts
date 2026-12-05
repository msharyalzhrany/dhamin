import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// يدمج أصناف Tailwind بدون تعارض (الدالة المعتمدة في shadcn)
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** تاريخ YYYY-MM-DD بتوقيت الرياض، مع إزاحة بالأيام */
export const riyadhDay = (addDays = 0) => new Date(Date.now() + 3 * 3_600_000 + addDays * 86_400_000).toISOString().slice(0, 10);
