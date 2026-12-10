import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet } from '../../lib/api';
import {
  type LessonModule,
  type TeacherLessonAssignment,
  unitsFromLessons,
} from '../../lib/lessons';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import './TeacherLessons.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import { confirmDelete, toastError, toastSuccess } from './contentHelpers';

export default function TeacherLessonsPage() {
  const [assignment, setAssignment] = useState<TeacherLessonAssignment | null>(null);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);
  const [lessons, setLessons] = useState<LessonModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function loadLessons() {
    const rows = await apiGet<LessonModule[]>('/api/lessons/teacher', true);
    setLessons(rows);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [mine, rows] = await Promise.all([
          apiGet<TeacherLessonAssignment>('/api/lessons/teacher/assignment', true).catch(
            (err: Error) => {
              if (active) setAssignmentError(err.message);
              return null;
            }
          ),
          apiGet<LessonModule[]>('/api/lessons/teacher', true),
        ]);
        if (!active) return;
        setAssignment(mine);
        setLessons(rows);
      } catch (err) {
        if (active) await toastError(err instanceof Error ? err.message : 'Unable to load lessons');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleDelete(lesson: LessonModule) {
    const ok = await confirmDelete(
      'Delete lesson?',
      `“${lesson.title}” will be removed from the app for every learner on their next sync.`
    );
    if (!ok) return;
    setBusy(true);
    try {
      await apiDelete(`/api/lessons/teacher/${lesson.id}`, true);
      await loadLessons();
      await toastSuccess('Lesson deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete lesson');
    } finally {
      setBusy(false);
    }
  }

  const units = unitsFromLessons(lessons);
  const published = lessons.filter((lesson) => lesson.status === 'published').length;

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Lessons</h1>
            <span className="td-cycle">Read → Try → Check</span>
          </div>
          <p className="td-lede">
            Short paced lessons for the mobile app: a few read cards, an optional interactive lab,
            then check questions. Only published lessons reach learners.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher">
            Back to dashboard
          </Link>
          {assignment && (
            <Link className="td-btn primary" to="/teacher/lessons/new">
              + New lesson
            </Link>
          )}
        </div>
      </header>

      <ContentAssignmentBanner
        loading={loading}
        hasAssignment={Boolean(assignment)}
        profileGrade={assignment?.grade_label || ''}
        profileSubject={assignment?.subject_label || ''}
        assignmentError={assignmentError}
      />

      <section className="content-panel">
        <div className="content-panel-head">
          <div>
            <p className="td-chip-label">Your lessons</p>
            <h2>
              {lessons.length} lesson{lessons.length === 1 ? '' : 's'} · {published} published
            </h2>
          </div>
        </div>

        {loading && <p className="td-empty">Loading lessons…</p>}
        {!loading && lessons.length === 0 && (
          <p className="td-empty">
            No lessons yet.{' '}
            {assignment ? 'Create your first lesson to get started.' : ''}
          </p>
        )}

        {units.map((unit) => (
          <div className="lesson-unit" key={unit.number}>
            <div className="lesson-unit-head">
              <p className="td-chip-label">Unit {unit.number}</p>
              <h3>{unit.title}</h3>
              {unit.summary && <p className="td-muted">{unit.summary}</p>}
            </div>
            <div className="td-table-wrap">
              <table className="td-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Lesson</th>
                    <th>Lab</th>
                    <th>Cards / questions</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons
                    .filter((lesson) => lesson.unit_number === unit.number)
                    .sort((a, b) => a.lesson_order - b.lesson_order)
                    .map((lesson) => (
                      <tr key={lesson.id}>
                        <td>{lesson.lesson_order}</td>
                        <td>
                          <p className="td-person-name">{lesson.title}</p>
                          <p className="content-table-text">{lesson.objective}</p>
                        </td>
                        <td>{lesson.lab ? lesson.lab.title : <span className="td-muted">—</span>}</td>
                        <td>
                          {lesson.read.length} / {lesson.check.length}
                        </td>
                        <td>
                          <span className={`lesson-status ${lesson.status}`}>
                            {lesson.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td>
                          <div className="td-actions">
                            <Link className="td-icon-btn" to={`/teacher/lessons/${lesson.id}`}>
                              Edit
                            </Link>
                            <button
                              type="button"
                              className="td-icon-btn danger"
                              disabled={busy}
                              onClick={() => void handleDelete(lesson)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
