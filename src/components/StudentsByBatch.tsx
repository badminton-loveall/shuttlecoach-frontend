import React, { useState } from 'react';
import type { Student } from '../types';
import './StudentsByBatch.css';

/** How many students a batch row shows before "More". */
const PREVIEW = 6;

interface Props {
  students: Student[];
  getBatchName: (batchId: string | undefined) => string;
  onStudentClick: (studentId: string) => void;
}

const initials = (name: string) =>
  name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2);

/** One row per batch, with each student's photo and name. */
export const StudentsByBatch: React.FC<Props> = ({ students, getBatchName, onStudentClick }) => {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const byBatch = new Map<string, Student[]>();
  for (const student of students) {
    const key = student.batchId ?? '';
    byBatch.set(key, [...(byBatch.get(key) ?? []), student]);
  }
  // By batch name, with the students who have none at the end
  const rows = [...byBatch]
    .map(([id, members]) => ({ id, name: id ? getBatchName(id) : 'No batch', members }))
    .sort((a, b) => Number(!a.id) - Number(!b.id) || a.name.localeCompare(b.name));

  if (rows.length === 0) return <p className="text-small">No students to display.</p>;

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="batch-rows">
      {rows.map((row) => {
        const open = expanded.has(row.id);
        const hidden = row.members.length - PREVIEW;
        return (
          <section key={row.id} className="batch-row" aria-label={row.name}>
            <h3 className="batch-row__tab">
              {row.name}
              <span className="batch-row__count" aria-label={`${row.members.length} student${row.members.length === 1 ? '' : 's'}`}>
                {row.members.length}
              </span>
            </h3>
            <ul className="batch-row__students batch-row__panel">
              {(open ? row.members : row.members.slice(0, PREVIEW)).map((student) => (
                <li key={student.id}>
                  <button type="button" className="batch-row__student" onClick={() => onStudentClick(student.id)}>
                    {student.profilePhoto ? (
                      <img className="batch-row__avatar" src={student.profilePhoto} alt="" />
                    ) : (
                      <span className="batch-row__avatar" aria-hidden="true">{initials(student.fullName)}</span>
                    )}
                    <span className="batch-row__student-name" title={student.fullName}>{student.fullName}</span>
                  </button>
                </li>
              ))}
              {hidden > 0 && (
                <li>
                  <button type="button" className="batch-row__student" aria-expanded={open} onClick={() => toggle(row.id)}>
                    <span className="batch-row__avatar batch-row__avatar--more" aria-hidden="true">{open ? '−' : `+${hidden}`}</span>
                    <span className="batch-row__student-name">{open ? 'Less' : 'More'}</span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
};
