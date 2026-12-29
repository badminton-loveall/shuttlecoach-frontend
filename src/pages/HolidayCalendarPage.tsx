/**
 * HolidayCalendarPage
 * Coaches mark the days without class. A head coach can close the whole center
 * or one coach's classes; an assistant coach only their own.
 */
import React, { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import CalendarGrid from '../components/StudentScheduleCalendar/CalendarGrid';
import MonthNavigator from '../components/StudentScheduleCalendar/MonthNavigator';
import {
  buildGridDays,
  getMonthDateRange,
  getToday,
} from '../components/StudentScheduleCalendar/calendarUtils';
import { HOLIDAY_TYPE_LABELS, holidayNamesByDate, useHolidays } from '../hooks/useHolidays';
import type { Holiday, HolidayType } from '../hooks/useHolidays';
import { clearSessionCalendarCache } from '../hooks/useSessionSchedule';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../utils/apiClient';

const NO_ENTRIES = new Map();

const fieldClass = 'input-base w-full';

const formatDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

const errorText = (error: unknown) =>
  (error as { response?: { data?: { error?: string } } }).response?.data?.error ??
  'Something went wrong. Please try again.';

const HolidayCalendarPage: React.FC = () => {
  const { user, activeRole } = useAuth();
  const isHeadCoach = activeRole === 'HEAD_COACH';
  const today = getToday();

  const [viewed, setViewed] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth()));
  const year = viewed.getFullYear();
  const month = viewed.getMonth();
  const { startDate, endDate } = getMonthDateRange(year, month);
  const { holidays, error: loadError, refetch } = useHolidays(startDate, endDate);

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [name, setName] = useState('');
  const [type, setType] = useState<HolidayType>('ADHOC');
  const [coachId, setCoachId] = useState('');
  const [coaches, setCoaches] = useState<Array<{ id: string; name: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHeadCoach) return;
    apiClient
      .get('/coaches')
      .then((res) => setCoaches(res.data.coaches ?? res.data))
      .catch(() => setCoaches([]));
  }, [isHeadCoach]);

  const gridDays = useMemo(() => buildGridDays(year, month), [year, month]);
  const names = useMemo(() => holidayNamesByDate(holidays), [holidays]);

  const run = async (request: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await request();
      clearSessionCalendarCache();
      await refetch();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const saved = await run(() =>
      apiClient.post('/holidays', { startDate: from, endDate: to, name, type, coachId: coachId || undefined })
    );
    if (saved) {
      setName('');
      // Show the month that was just changed.
      const [y, m] = from.split('-').map(Number);
      setViewed(new Date(y, m - 1));
    }
  };

  const canRemove = (holiday: Holiday) => isHeadCoach || holiday.coachId === user?.id;

  return (
    <DashboardLayout>
      <div className="hc-dashboard">
        <div className="hc-dashboard-content">
          <div className="page-header">
            <div>
              <h1 className="page-header-title">Holidays</h1>
              <p className="page-header-subtitle">
                No classes are planned on these days. The curriculum moves to the next class.
              </p>
            </div>
          </div>

          {(error || loadError) && (
            <p role="alert" className="text-sm" style={{ color: 'var(--color-danger)' }}>
              {error || loadError}
            </p>
          )}

          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1 min-w-0">
              <div className="card">
                <MonthNavigator
                  year={year}
                  month={month}
                  onPrev={() => setViewed(new Date(year, month - 1))}
                  onNext={() => setViewed(new Date(year, month + 1))}
                />
                <CalendarGrid
                  days={gridDays}
                  entriesByDate={NO_ENTRIES}
                  holidaysByDate={names}
                  selectedDate={from}
                  today={today}
                  onDayClick={(date) => {
                    setFrom(date);
                    setTo(date);
                  }}
                />
              </div>

              <ul className="flex flex-col gap-2 mt-4" aria-label="Holidays this month">
                {holidays.map((holiday) => (
                  <li key={holiday.id} className="card flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ margin: 0 }}>
                        {formatDay(holiday.date)} · {holiday.name}
                      </p>
                      <p className="text-xs" style={{ margin: 0, color: 'var(--text-tertiary)' }}>
                        {HOLIDAY_TYPE_LABELS[holiday.type]} ·{' '}
                        {holiday.coachId ? `${holiday.coachName ?? 'Coach'}'s classes` : 'Whole center'}
                      </p>
                    </div>
                    {canRemove(holiday) && (
                      <button
                        type="button"
                        className="text-action"
                        disabled={busy}
                        aria-label={`Remove ${holiday.name} on ${formatDay(holiday.date)}`}
                        onClick={() => void run(() => apiClient.delete(`/holidays/${holiday.id}`))}
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
                {holidays.length === 0 && !loadError && (
                  <li className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
                    No holidays this month.
                  </li>
                )}
              </ul>
            </div>

            <form className="card w-full lg:w-96 shrink-0 self-start flex flex-col gap-3" onSubmit={handleSubmit}>
              <h2 className="text-h3" style={{ margin: 0 }}>Declare a holiday</h2>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  From
                  <input
                    type="date"
                    className={fieldClass}
                    required
                    value={from}
                    onChange={(e) => {
                      setFrom(e.target.value);
                      if (to < e.target.value) setTo(e.target.value);
                    }}
                  />
                </label>
                <label className="text-sm">
                  To
                  <input type="date" className={fieldClass} required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
                </label>
              </div>
              <label className="text-sm">
                Name
                <input
                  className={fieldClass}
                  required
                  maxLength={120}
                  placeholder="e.g. Onam, Heavy rain"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="text-sm">
                Type
                <select className={fieldClass} value={type} onChange={(e) => setType(e.target.value as HolidayType)}>
                  {Object.entries(HOLIDAY_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
              {isHeadCoach ? (
                <label className="text-sm">
                  Applies to
                  <select className={fieldClass} value={coachId} onChange={(e) => setCoachId(e.target.value)}>
                    <option value="">Whole center</option>
                    {coaches.map((coach) => (
                      <option key={coach.id} value={coach.id}>{coach.name}&apos;s classes</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="text-xs" style={{ margin: 0, color: 'var(--text-tertiary)' }}>
                  Applies to your own classes.
                </p>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Mark as holiday'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default HolidayCalendarPage;
