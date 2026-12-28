import React from 'react';
import './Practice.css';

export interface ListedCourse {
  courseId: string;
  name: string;
  drills: string[];
}

interface Props {
  courses: ListedCourse[];
  /** Courses that can still be added. */
  addable: Array<{ id: string; name: string }>;
  onChange: (courseIds: string[]) => void;
  /** Stops the last course being removed, where an empty list cannot be saved. */
  keepLast?: boolean;
}

/** An ordered course list the coach can add to, reorder and trim. */
export const CourseList: React.FC<Props> = ({ courses, addable, onChange, keepLast }) => {
  const ids = courses.map((c) => c.courseId);
  const move = (index: number, by: number) => {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  return (
    <>
      {courses.map((course, index) => (
        <details key={course.courseId}>
          <summary className="practice__row">
            <span className="practice__name">
              {index + 1}. {course.name} ({course.drills.length} drills)
            </span>
            <button type="button" className="text-action" aria-label={`Move ${course.name} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
            <button type="button" className="text-action" aria-label={`Move ${course.name} down`} disabled={index === courses.length - 1} onClick={() => move(index, 1)}>↓</button>
            <button type="button" className="text-action" disabled={keepLast && courses.length === 1} onClick={() => onChange(ids.filter((id) => id !== course.courseId))}>Remove</button>
          </summary>
          <ol>
            {course.drills.map((drill) => (
              <li key={drill} className="text-small">{drill}</li>
            ))}
          </ol>
        </details>
      ))}

      <div className="practice__row">
        <select className="input" aria-label="Add a course to the list" value="" onChange={(e) => e.target.value && onChange([...ids, e.target.value])}>
          <option value="">Add a course to the list…</option>
          {addable.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
    </>
  );
};
