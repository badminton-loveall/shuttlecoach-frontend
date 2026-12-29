import React, { useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';
import { useSessionCalendar } from '../hooks/useSessionSchedule';
import { formatDate } from '../utils/formatters';

interface CurriculumDay {
  dayNumber: number | null;
  totalDays: number;
  drills: Array<{ id: string; name: string; focusArea: string }>;
}

const localDate = (d: Date) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD

function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

function relativeDay(date: string, today: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

const labelStyle: React.CSSProperties = { color: 'var(--text-tertiary)', marginBottom: 'var(--space-xs)' };

/**
 * The student's next session: date and time first, then that day's drills.
 * Drills come from the curriculum day, falling back to the session's own plan.
 */
export const NextSessionCard: React.FC<{ studentId: string; batchId?: string }> = ({ studentId, batchId }) => {
  const [{ today, until }] = useState(() => {
    const end = new Date();
    end.setDate(end.getDate() + 21);
    return { today: localDate(new Date()), until: localDate(end) };
  });

  const { entries, loading, error } = useSessionCalendar(
    batchId ? { startDate: today, endDate: until, batchId } : undefined
  );
  const session = batchId
    ? entries
        .filter((e) => e.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))[0]
    : undefined;

  // Without an upcoming session, today's curriculum day is still worth showing
  const drillDate = session?.date ?? today;
  const [loaded, setLoaded] = useState<{ date: string; day: CurriculumDay | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let day: CurriculumDay | null = null;
      try {
        const response = await apiClient.get<{ day: CurriculumDay | null }>(
          `/curriculum-days/students/${studentId}`,
          { params: { date: drillDate } }
        );
        day = response.data?.day ?? null;
      } catch {
        // Fall back to the session's planned drills
      }
      if (!cancelled) setLoaded({ date: drillDate, day });
    })();
    return () => {
      cancelled = true;
    };
  }, [studentId, drillDate]);

  const day = loaded?.date === drillDate ? loaded.day : null;
  const drills = day?.drills.length
    ? day.drills.map((d) => ({ name: d.name, focusArea: d.focusArea }))
    : (session?.drills ?? []).map((name) => ({ name, focusArea: '' }));

  return (
    <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid var(--color-primary)' }}>
      <div className="flex items-center justify-between" style={{ marginBottom: 'var(--space-sm)' }}>
        <p className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>
          Next Session
        </p>
        {session && (
          <span className="bg-primary text-on-primary text-sm font-semibold" style={{ padding: 'var(--space-xs) var(--space-sm)', borderRadius: 'var(--radius-pill)' }}>
            {relativeDay(session.date, today)}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading session info...</p>
      ) : error ? (
        <p className="text-sm" role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>
      ) : session ? (
        <>
          <p style={{ margin: 0, fontSize: 'var(--font-xl)', fontWeight: 'var(--weight-bold)', color: 'var(--text-primary)' }}>
            {formatDate(session.date)}
          </p>
          <p style={{ margin: 0, fontSize: 'var(--font-lg)', fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)' }}>
            {formatTime(session.startTime)} - {formatTime(session.endTime)}
          </p>
          {session.focusArea && (
            <p className="text-sm" style={{ marginTop: 'var(--space-xs)', color: 'var(--text-secondary)' }}>{session.focusArea}</p>
          )}
        </>
      ) : (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No upcoming sessions scheduled</p>
      )}

      {drills.length > 0 && (
        <div style={{ marginTop: 'var(--space-md)', paddingTop: 'var(--space-md)', borderTop: '1px solid var(--border-default)' }}>
          <p className="text-xs font-medium uppercase tracking-wide" style={labelStyle}>
            {session ? 'Drills' : "Today's drills"}
            {day?.dayNumber ? ` · Day ${day.dayNumber} of ${day.totalDays}` : ''}
          </p>
          <ul style={{ margin: 0 }}>
            {drills.map((drill, i) => (
              <li key={`${drill.name}-${i}`} style={{ color: 'var(--text-primary)', padding: '2px 0' }}>
                {drill.name}
                {drill.focusArea && <span className="text-small"> ({drill.focusArea})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {session?.coachNote && (
        <p className="text-sm italic" style={{ marginTop: 'var(--space-md)', color: 'var(--text-secondary)' }}>
          Coach note: {session.coachNote}
        </p>
      )}
    </div>
  );
};

export default NextSessionCard;
