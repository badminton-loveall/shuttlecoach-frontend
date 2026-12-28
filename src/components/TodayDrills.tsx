import React, { useEffect, useState } from 'react';
import apiClient from '../utils/apiClient';

interface StudentDay {
  courseName: string;
  dayNumber: number | null;
  totalDays: number;
  drills: Array<{ id: string; name: string; focusArea: string; videoUrl: string | null }>;
}

/** The student's curriculum day. Renders nothing without a day-based course. */
export const TodayDrills: React.FC<{ studentId: string }> = ({ studentId }) => {
  const [day, setDay] = useState<StudentDay | null>(null);

  useEffect(() => {
    let cancelled = false;
    const date = new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
    void (async () => {
      try {
        const response = await apiClient.get<{ day: StudentDay | null }>(
          `/curriculum-days/students/${studentId}`,
          { params: { date } }
        );
        if (!cancelled) setDay(response.data?.day ?? null);
      } catch {
        // The rest of the dashboard still works without this card.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  if (!day) return null;

  return (
    <div className="card">
      <h2 className="form-label">
        {day.dayNumber ? `Today's practice — Day ${day.dayNumber} of ${day.totalDays}` : 'All practice days completed'}
      </h2>
      <ul>
        {day.drills.map((drill, i) => (
          <li key={`${drill.id}-${i}`}>
            {drill.name} <span className="text-small">({drill.focusArea})</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
