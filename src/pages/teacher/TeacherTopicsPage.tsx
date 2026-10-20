import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiPost } from '../../lib/api';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import {
  type TopicItem,
  confirmAction,
  confirmDelete,
  toastError,
  toastSuccess,
} from './contentHelpers';
import { useTeacherAssignment } from './useTeacherAssignment';

export default function TeacherTopicsPage() {
  const {
    year,
    profileGrade,
    profileSubject,
    hasAssignment,
    selectedGradeId,
    selectedGrade,
    loadingGrades,
    assignmentError,
  } = useTeacherAssignment();

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [topicForm, setTopicForm] = useState({ topic: '', core_content: '' });

  async function loadTopics(gradeId: number) {
    setLoadingTopics(true);
    try {
      const rows = await apiGet<TopicItem[]>(
        `/api/content/topics?grade_id=${gradeId}`,
        true
      );
      setTopics(rows);
    } catch (err) {
      setTopics([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load topics');
    } finally {
      setLoadingTopics(false);
    }
  }

  useEffect(() => {
    if (selectedGradeId == null) {
      setTopics([]);
      return;
    }
    void loadTopics(selectedGradeId);
  }, [selectedGradeId]);

  function openCreateModal() {
    if (!hasAssignment || !selectedGradeId) {
      void toastError('Ask an admin to assign your grade and subject first.');
      return;
    }
    setTopicForm({ topic: '', core_content: '' });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setTopicForm({ topic: '', core_content: '' });
  }

  async function handleCreateTopic(event: FormEvent) {
    event.preventDefault();
    if (!selectedGradeId || !topicForm.topic.trim() || !topicForm.core_content.trim()) return;

    const ok = await confirmAction(
      'Create topic?',
      `Add topic “${topicForm.topic.trim()}” under ${selectedGrade?.grade} · ${selectedGrade?.subject}?`,
      'Yes, create'
    );
    if (!ok) return;

    setBusy(true);
    try {
      await apiPost(
        '/api/content/topics',
        {
          grade_id: selectedGradeId,
          topic: topicForm.topic.trim(),
          core_content: topicForm.core_content.trim(),
        },
        true
      );
      closeModal();
      await loadTopics(selectedGradeId);
      await toastSuccess('Topic created');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to create topic');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTopic(topic: TopicItem) {
    const ok = await confirmDelete(
      'Delete topic?',
      `This will remove “${topic.topic}” and all its units, tips, images, and videos.`
    );
    if (!ok) return;

    setBusy(true);
    try {
      await apiDelete(`/api/content/topics/${topic.id}`, true);
      if (selectedGradeId) await loadTopics(selectedGradeId);
      await toastSuccess('Topic deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete topic');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Topics</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">
            Create topics and core content for your assigned grade and subject.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher">
            Back to dashboard
          </Link>
          <button
            className="td-btn primary"
            type="button"
            disabled={!hasAssignment || loadingGrades}
            onClick={openCreateModal}
          >
            + Create topic
          </button>
        </div>
      </header>

      <ContentAssignmentBanner
        loading={loadingGrades}
        hasAssignment={hasAssignment}
        profileGrade={profileGrade}
        profileSubject={profileSubject}
        assignmentError={assignmentError}
      />

      <section className="content-panel">
        {!hasAssignment && (
          <p className="td-empty">Ask an admin to assign your grade and subject first.</p>
        )}
        {hasAssignment && loadingGrades && <p className="td-empty">Loading your assignment…</p>}
        {hasAssignment && selectedGrade && (
          <>
            <div className="content-panel-head">
              <div>
                <p className="td-chip-label">Your topics</p>
                <h2>
                  {selectedGrade.grade} · {selectedGrade.subject}
                </h2>
              </div>
              <button
                className="td-btn primary"
                type="button"
                disabled={busy}
                onClick={openCreateModal}
              >
                + Create topic
              </button>
            </div>

            {loadingTopics && <p className="td-empty">Loading topics…</p>}
            {!loadingTopics && topics.length === 0 && (
              <p className="td-empty">No topics yet. Create your first topic to get started.</p>
            )}

            {!loadingTopics && topics.length > 0 && (
              <div className="td-table-wrap">
                <table className="td-table">
                  <thead>
                    <tr>
                      <th>Topic</th>
                      <th>Core content</th>
                      <th>Units</th>
                      <th>Tips</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topics.map((topic) => (
                      <tr key={topic.id}>
                        <td>
                          <p className="td-person-name">{topic.topic}</p>
                        </td>
                        <td>
                          <p className="content-table-text">{topic.core_content}</p>
                        </td>
                        <td>{Number(topic.unit_count) || 0}</td>
                        <td>{Number(topic.tip_count) || 0}</td>
                        <td>
                          <div className="td-actions">
                            <button
                              type="button"
                              className="td-icon-btn danger"
                              disabled={busy}
                              onClick={() => void handleDeleteTopic(topic)}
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
            )}
          </>
        )}
      </section>

      {modalOpen && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal exam-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="topic-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">New topic</p>
                <h2 id="topic-modal-title">Create topic</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="content-modal-form" onSubmit={handleCreateTopic}>
              <div className="field">
                <label htmlFor="topicName">Topic name</label>
                <input
                  id="topicName"
                  value={topicForm.topic}
                  onChange={(e) =>
                    setTopicForm((prev) => ({ ...prev, topic: e.target.value }))
                  }
                  placeholder="e.g. Algebra basics"
                  required
                  disabled={busy}
                  autoFocus
                />
                <p className="field-hint">Short title learners will see in the syllabus.</p>
              </div>

              <div className="field">
                <label htmlFor="coreContent">Core content</label>
                <textarea
                  id="coreContent"
                  rows={7}
                  value={topicForm.core_content}
                  onChange={(e) =>
                    setTopicForm((prev) => ({ ...prev, core_content: e.target.value }))
                  }
                  placeholder="Describe the key ideas, skills, and learning outcomes for this topic…"
                  required
                  disabled={busy}
                />
                <p className="field-hint">
                  Explain what this topic covers. This becomes the foundation for units and tips.
                </p>
              </div>

              {selectedGrade && (
                <p className="content-context">
                  Will be created under{' '}
                  <strong>
                    {selectedGrade.grade} · {selectedGrade.subject}
                  </strong>
                </p>
              )}

              <div className="content-modal-actions">
                <button className="td-btn primary" type="submit" disabled={busy}>
                  {busy ? 'Creating…' : 'Create topic'}
                </button>
                <button className="td-btn ghost" type="button" onClick={closeModal}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
