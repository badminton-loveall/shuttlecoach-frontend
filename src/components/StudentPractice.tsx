import React, { useState } from 'react';
import { usePracticeHistory } from '../hooks/usePracticeHistory';
import { GrowthCharts } from './GrowthCharts';
import { PracticeRating } from './PracticeRating';
import { StudentCourses } from './StudentCourses';

/** Coach's view of one student's courses, ratings and growth. */
export const StudentPractice: React.FC<{ studentId: string }> = ({ studentId }) => {
  const [date, setDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const { entries, loading, error } = usePracticeHistory(studentId);

  return (
    <>
      <StudentCourses studentId={studentId} />
      <div className="card-base">
        <div className="practice__row">
          <strong className="practice__name">Practice day</strong>
          <input type="date" className="input" style={{ width: 'auto' }} aria-label="Practice day" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <PracticeRating studentId={studentId} date={date} />
      </div>
      {error ? <p className="text-small" role="alert">{error}</p> : !loading && <GrowthCharts entries={entries} />}
    </>
  );
};
