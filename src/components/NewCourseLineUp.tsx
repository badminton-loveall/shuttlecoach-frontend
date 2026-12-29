import React from 'react';
import { useCourses } from '../hooks/useCourses';
import { useDrills } from '../hooks/useDrills';
import { drillsByDay } from '../utils/daySchedule';
import { CourseLineUp } from './CourseLineUp';

/** Lines up courses for a student who has no enrollment yet; saved with the form. */
export const NewCourseLineUp: React.FC<{ courseIds: string[]; onChange: (courseIds: string[]) => void }> = ({
  courseIds,
  onChange,
}) => {
  const { courses } = useCourses();
  const { drills } = useDrills({ scope: 'mine' });

  const queue = courseIds.flatMap((id) => {
    const course = courses.find((c) => c.id === id);
    if (!course?.schedule) return [];
    const byDay = drillsByDay(course.schedule);
    const days = Array.from({ length: course.schedule.totalDays }, (_, i) =>
      (byDay[i + 1] ?? []).flatMap((drillId) => drills.find((d) => d.id === drillId)?.name ?? [])
    );
    return [{ courseId: id, name: course.name, days }];
  });

  return <CourseLineUp queue={queue} courses={courses} onChange={onChange} />;
};
