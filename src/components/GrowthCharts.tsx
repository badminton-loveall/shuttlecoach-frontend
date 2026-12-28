import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { levelByDate, skillTrends, drillSummaries, type LevelPoint, type PracticeEntry } from '../utils/practice';
import './Practice.css';

const shortDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** One series per chart, so no legend or colour key is needed. */
const LevelChart: React.FC<{ points: LevelPoint[]; height: number; label: string }> = ({ points, height, label }) => (
  <div role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 320, height }}>
      <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--border-default)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
        <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} width={24} tick={{ fontSize: 11, fill: 'var(--text-tertiary)' }} />
        <Tooltip labelFormatter={(date) => shortDate(String(date))} />
        <Line dataKey="level" name="Level" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

/** A student's growth: overall level, each skill, and every drill practised. */
export const GrowthCharts: React.FC<{ entries: PracticeEntry[] }> = ({ entries }) => {
  if (entries.length === 0) {
    return <p className="text-small">No practice recorded yet.</p>;
  }

  const overall = levelByDate(entries);
  const drills = drillSummaries(entries);
  const level = (value: number | null) => (value === null ? '—' : `${value}/4`);

  return (
    <div className="section-stack">
      <div className="card-base">
        <h3 className="practice__title">Overall level by practice day</h3>
        {overall.length ? (
          <LevelChart points={overall} height={220} label="Average level on each practice day" />
        ) : (
          <p className="text-small">No ratings yet.</p>
        )}
      </div>

      <div className="card-base">
        <h3 className="practice__title">Skills</h3>
        <div className="practice__multiples">
          {skillTrends(entries).map(({ skill, points }) => (
            <div key={skill}>
              <div className="practice__row">
                <strong className="practice__name">{skill}</strong>
                <span>{points.length ? `${points[points.length - 1].level}/4` : 'Not rated'}</span>
              </div>
              {points.length > 0 && <LevelChart points={points} height={130} label={`${skill} level over time`} />}
            </div>
          ))}
        </div>
      </div>

      <div className="card-base" style={{ overflowX: 'auto' }}>
        <h3 className="practice__title">Drills practised ({drills.length})</h3>
        <table className="practice__table">
          <thead>
            <tr>
              <th>Drill</th>
              <th>Skill</th>
              <th>Days</th>
              <th>First</th>
              <th>Latest</th>
              <th>Last practised</th>
            </tr>
          </thead>
          <tbody>
            {drills.map((d) => (
              <tr key={d.drillId}>
                <td>{d.drill}</td>
                <td>{d.skill}</td>
                <td>{d.days}</td>
                <td>{level(d.firstLevel)}</td>
                <td>{level(d.latestLevel)}</td>
                <td>{shortDate(d.lastDate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
