import { useCallback, useEffect, useState } from 'react';
import { apiGet, getStoredUser } from '../../lib/api';
import { type GradeItem, toastError } from './contentHelpers';

export function useTeacherAssignment() {
  const initialUser = getStoredUser();
  const [profileGrade, setProfileGrade] = useState(initialUser?.grade?.trim() || '');
  const [profileSubject, setProfileSubject] = useState(initialUser?.subject?.trim() || '');
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState<number | null>(null);
  const [loadingGrades, setLoadingGrades] = useState(true);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);

  const hasAssignment = Boolean(profileGrade && profileSubject);
  const selectedGrade = grades.find((g) => g.id === selectedGradeId) || null;

  const loadAssignmentAndGrade = useCallback(async () => {
    setLoadingGrades(true);
    setAssignmentError(null);
    const storedUser = getStoredUser();
    try {
      const me = await apiGet<{ user: { grade?: string | null; subject?: string | null } }>(
        '/api/auth/me',
        true
      ).catch(() => null);

      const grade = me?.user?.grade?.trim() || storedUser?.grade?.trim() || '';
      const subject = me?.user?.subject?.trim() || storedUser?.subject?.trim() || '';
      setProfileGrade(grade);
      setProfileSubject(subject);

      if (me?.user && storedUser) {
        localStorage.setItem(
          'edu_user',
          JSON.stringify({
            ...storedUser,
            grade: me.user.grade ?? null,
            subject: me.user.subject ?? null,
          })
        );
      }

      if (!grade || !subject) {
        setGrades([]);
        setSelectedGradeId(null);
        setAssignmentError(
          'Your profile has no grade and subject assignment. Ask an admin to set them first.'
        );
        return null;
      }

      const rows = await apiGet<GradeItem[]>('/api/content/grades', true);
      setGrades(rows);
      const gradeId = rows[0]?.id ?? null;
      setSelectedGradeId(gradeId);
      return gradeId;
    } catch (err) {
      setGrades([]);
      setSelectedGradeId(null);
      const message = err instanceof Error ? err.message : 'Unable to load your assignment';
      setAssignmentError(message);
      await toastError(message);
      return null;
    } finally {
      setLoadingGrades(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignmentAndGrade();
  }, [loadAssignmentAndGrade]);

  return {
    year: new Date().getFullYear(),
    profileGrade,
    profileSubject,
    hasAssignment,
    grades,
    selectedGradeId,
    selectedGrade,
    loadingGrades,
    assignmentError,
    loadAssignmentAndGrade,
  };
}
