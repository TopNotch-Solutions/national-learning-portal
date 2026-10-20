import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiPost } from '../../lib/api';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import {
  type TopicItem,
  type UnitItem,
  confirmAction,
  confirmDelete,
  toastError,
  toastSuccess,
} from './contentHelpers';
import { useTeacherAssignment } from './useTeacherAssignment';

export default function TeacherUnitsPage() {
  const {
    year,
    profileGrade,
    profileSubject,
    hasAssignment,
    selectedGradeId,
    loadingGrades,
    assignmentError,
  } = useTeacherAssignment();

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [unitForm, setUnitForm] = useState({ topic_id: '', contents: '' });

  const selectedTopic = topics.find((t) => String(t.id) === selectedTopicId) || null;
  const unitFormTopic = topics.find((t) => String(t.id) === unitForm.topic_id) || null;

  async function loadTopics(gradeId: number) {
    setLoadingTopics(true);
    try {
      const rows = await apiGet<TopicItem[]>(
        `/api/content/topics?grade_id=${gradeId}`,
        true
      );
      setTopics(rows);
      setSelectedTopicId((prev) =>
        prev && rows.some((r) => String(r.id) === prev)
          ? prev
          : rows[0]
            ? String(rows[0].id)
            : ''
      );
    } catch (err) {
      setTopics([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load topics');
    } finally {
      setLoadingTopics(false);
    }
  }

  async function loadUnits(topicId: number) {
    if (!Number.isFinite(topicId) || topicId < 1) {
      setUnits([]);
      return;
    }
    setLoadingUnits(true);
    try {
      const rows = await apiGet<UnitItem[]>(
        `/api/content/units?topic_id=${topicId}`,
        true
      );
      setUnits(rows);
    } catch (err) {
      setUnits([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load units');
    } finally {
      setLoadingUnits(false);
    }
  }

  useEffect(() => {
    if (selectedGradeId == null) {
      setTopics([]);
      setUnits([]);
      return;
    }
    void loadTopics(selectedGradeId);
  }, [selectedGradeId]);

  useEffect(() => {
    const topicId = Number(selectedTopicId);
    if (!Number.isFinite(topicId) || topicId < 1) {
      setUnits([]);
      return;
    }
    void loadUnits(topicId);
  }, [selectedTopicId]);

  function openCreateModal() {
    if (topics.length === 0) {
      void toastError('Create a topic first.');
      return;
    }
    setUnitForm({
      topic_id: selectedTopicId || String(topics[0]?.id || ''),
      contents: '',
    });
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setUnitForm({ topic_id: selectedTopicId, contents: '' });
  }

  async function handleCreateUnit(event: FormEvent) {
    event.preventDefault();
    const topicId = Number(unitForm.topic_id);
    if (!Number.isFinite(topicId) || topicId < 1 || !unitForm.contents.trim()) {
      await toastError('Select a topic and enter unit contents.');
      return;
    }

    const topicLabel = unitFormTopic?.topic || 'this topic';
    const ok = await confirmAction(
      'Create unit?',
      `Add a unit under “${topicLabel}”?`,
      'Yes, create'
    );
    if (!ok) return;

    setBusy(true);
    try {
      await apiPost(
        '/api/content/units',
        {
          topic_id: Number(topicId),
          contents: String(unitForm.contents).trim(),
        },
        true
      );
      setSelectedTopicId(String(topicId));
      closeModal();
      await loadUnits(topicId);
      if (selectedGradeId) await loadTopics(selectedGradeId);
      await toastSuccess('Unit created');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to create unit');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteUnit(unit: UnitItem) {
    const ok = await confirmDelete(
      'Delete unit?',
      'This will remove the unit and all attached images and videos.'
    );
    if (!ok) return;

    setBusy(true);
    try {
      await apiDelete(`/api/content/units/${unit.id}`, true);
      const topicId = unit.topic_id || Number(selectedTopicId);
      if (topicId) await loadUnits(topicId);
      if (selectedGradeId) await loadTopics(selectedGradeId);
      await toastSuccess('Unit deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete unit');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Units</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">Create units under a topic for your assigned grade and subject.</p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher/topics">
            Manage topics
          </Link>
          <button
            className="td-btn primary"
            type="button"
            disabled={!hasAssignment || topics.length === 0}
            onClick={openCreateModal}
          >
            + Create unit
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
        {hasAssignment && (loadingGrades || loadingTopics) && topics.length === 0 && (
          <p className="td-empty">Loading topics…</p>
        )}
        {hasAssignment && !loadingTopics && topics.length === 0 && (
          <p className="td-empty">
            No topics yet.{' '}
            <Link className="lesson-empty-link" to="/teacher/topics">
              Create a topic
            </Link>{' '}
            first.
          </p>
        )}
        {topics.length > 0 && (
          <>
            <div className="content-panel-toolbar">
              <div className="field">
                <label htmlFor="filterTopic">Show units for topic</label>
                <select
                  id="filterTopic"
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  disabled={busy}
                >
                  {topics.map((topic) => (
                    <option key={topic.id} value={String(topic.id)}>
                      {topic.topic}
                    </option>
                  ))}
                </select>
              </div>
              <button
                className="td-btn primary"
                type="button"
                disabled={busy}
                onClick={openCreateModal}
              >
                + Create unit
              </button>
            </div>

            {selectedTopic && (
              <p className="content-context">
                Showing units for <strong>{selectedTopic.topic}</strong>
              </p>
            )}

            {loadingUnits && <p className="td-empty">Loading units…</p>}
            {!loadingUnits && units.length === 0 && (
              <p className="td-empty">No units yet for this topic.</p>
            )}

            {!loadingUnits && units.length > 0 && (
              <div className="td-table-wrap">
                <table className="td-table">
                  <thead>
                    <tr>
                      <th>Unit</th>
                      <th>Topic</th>
                      <th>Contents</th>
                      <th>Media</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((unit, index) => (
                      <tr key={unit.id}>
                        <td>
                          <p className="td-person-name">Unit {index + 1}</p>
                        </td>
                        <td>
                          <span className="td-pill subject">
                            {selectedTopic?.topic || unit.topic_name || '—'}
                          </span>
                        </td>
                        <td>
                          <p className="content-table-text">{unit.contents}</p>
                        </td>
                        <td>
                          {Number(unit.image_count) || 0} img · {Number(unit.video_count) || 0}{' '}
                          vid
                        </td>
                        <td>
                          <div className="td-actions">
                            <button
                              type="button"
                              className="td-icon-btn danger"
                              disabled={busy}
                              onClick={() => void handleDeleteUnit(unit)}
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
            aria-labelledby="unit-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">New unit</p>
                <h2 id="unit-modal-title">Create unit</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="content-modal-form" onSubmit={handleCreateUnit}>
              <div className="field">
                <label htmlFor="unitTopic">Topic</label>
                <select
                  id="unitTopic"
                  value={unitForm.topic_id}
                  onChange={(e) =>
                    setUnitForm((prev) => ({ ...prev, topic_id: e.target.value }))
                  }
                  required
                  disabled={busy}
                >
                  <option value="">Select a topic</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={String(topic.id)}>
                      {topic.topic}
                    </option>
                  ))}
                </select>
                <p className="field-hint">The unit will be linked to this topic.</p>
              </div>

              <div className="field">
                <label htmlFor="unitContents">Unit contents</label>
                <textarea
                  id="unitContents"
                  rows={8}
                  value={unitForm.contents}
                  onChange={(e) =>
                    setUnitForm((prev) => ({ ...prev, contents: e.target.value }))
                  }
                  placeholder="Write the lesson body, examples, and key points for this unit…"
                  required
                  disabled={busy}
                  autoFocus
                />
                <p className="field-hint">
                  Clear, learner-friendly content works best. You can attach images and videos later.
                </p>
              </div>

              <div className="content-modal-actions">
                <button className="td-btn primary" type="submit" disabled={busy}>
                  {busy ? 'Creating…' : 'Create unit'}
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
