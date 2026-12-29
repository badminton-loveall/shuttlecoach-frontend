import { useCallback, useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';

export type HolidayType = 'PUBLIC' | 'LOCAL' | 'ADHOC';

export interface Holiday {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  type: HolidayType;
  /** null when the whole center is closed */
  coachId: string | null;
  coachName: string | null;
}

export const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  PUBLIC: 'Public holiday',
  LOCAL: 'Local holiday',
  ADHOC: 'One-off closure',
};

/**
 * Holidays in a date range. With `studentId`, only those that affect that
 * student. A failed load reads as "no holidays" and sets `error`.
 */
export function useHolidays(startDate: string, endDate: string, studentId?: string) {
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      const response = await apiClient.get<{ holidays?: Holiday[] }>('/holidays', {
        params: { startDate, endDate, studentId },
      });
      setHolidays(response?.data?.holidays ?? []);
      setError(null);
    } catch {
      setHolidays([]);
      setError('Could not load holidays.');
    }
  }, [startDate, endDate, studentId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { holidays, error, refetch };
}

/** date -> holiday names, for marking calendar cells. */
export function holidayNamesByDate(holidays: Holiday[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const h of holidays) {
    const label = h.coachName ? `${h.name} (${h.coachName})` : h.name;
    map.set(h.date, map.has(h.date) ? `${map.get(h.date)}, ${label}` : label);
  }
  return map;
}
