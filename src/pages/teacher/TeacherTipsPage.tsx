import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiUpload, fileUrl } from '../../lib/api';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import {
  type TipItem,
  type TopicItem,
  confirmAction,
  confirmDelete,
  formatFileSize,
  toastError,
  toastSuccess,
} from './contentHelpers';
import { useTeacherAssignment } from './useTeacherAssignment';

export default function TeacherTipsPage() {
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
  const [tips, setTips] = useState<TipItem[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [loadingTips, setLoadingTips] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [tipForm, setTipForm] = useState({ topic_id: '', title: '', description: '' });
  const [tipImageFile, setTipImageFile] = useState<File | null>(null);
  const [tipImageInputKey, setTipImageInputKey] = useState(0);
  const [imageLightbox, setImageLightbox] = useState<string | null>(null);

  const selectedTopic = topics.find((t) => String(t.id) === selectedTopicId) || null;
  const tipFormTopic = topics.find((t) => String(t.id) === tipForm.topic_id) || null;
  const tipImagePreviewUrl = useMemo(
    () => (tipImageFile ? URL.createObjectURL(tipImageFile) : null),
    [tipImageFile]
  );

  useEffect(() => {
    return () => {
      if (tipImagePreviewUrl) URL.revokeObjectURL(tipImagePreviewUrl);
    };
  }, [tipImagePreviewUrl]);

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

  async function loadTips(topicId: number) {
    if (!Number.isFinite(topicId) || topicId < 1) {
      setTips([]);
      return;
    }
    setLoadingTips(true);
    try {
      const rows = await apiGet<TipItem[]>(`/api/content/tips?topic_id=${topicId}`, true);
      setTips(rows);
    } catch (err) {
      setTips([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load tips');
    } finally {
      setLoadingTips(false);
    }
  }

  useEffect(() => {
    if (selectedGradeId == null) {
      setTopics([]);
      setTips([]);
      return;
    }
    void loadTopics(selectedGradeId);
  }, [selectedGradeId]);

  useEffect(() => {
    const topicId = Number(selectedTopicId);
    if (!Number.isFinite(topicId) || topicId < 1) {
      setTips([]);
      return;
    }
    void loadTips(topicId);
  }, [selectedTopicId]);

  function openCreateModal() {
    if (topics.length === 0) {
      void toastError('Create a topic first.');
      return;
    }
    setTipForm({
      topic_id: selectedTopicId || String(topics[0]?.id || ''),
      title: '',
      description: '',
    });
    setTipImageFile(null);
    setTipImageInputKey((key) => key + 1);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setTipForm({ topic_id: selectedTopicId, title: '', description: '' });
    setTipImageFile(null);
    setTipImageInputKey((key) => key + 1);
  }

  async function handleCreateTip(event: FormEvent) {
    event.preventDefault();
    const topicId = Number(tipForm.topic_id);
    if (!Number.isFinite(topicId) || topicId < 1) {
      await toastError('Select a topic for this tip.');
      return;
    }
    if (!tipForm.title.trim() || !tipForm.description.trim()) {
      await toastError('Title and description are required.');
      return;
    }

    const topicLabel = tipFormTopic?.topic || 'this topic';
    const ok = await confirmAction(
      'Create tip?',
      `Add tip “${tipForm.title.trim()}” under “${topicLabel}”?`,
      'Yes, create'
    );
    if (!ok) return;

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('topic_id', String(topicId));
      formData.append('title', tipForm.title.trim());
      formData.append('description', tipForm.description.trim());
      if (tipImageFile) formData.append('file', tipImageFile);

      await apiUpload('/api/content/tips', formData, true);
      setSelectedTopicId(String(topicId));
      closeModal();
      await loadTips(topicId);
      if (selectedGradeId) await loadTopics(selectedGradeId);
      await toastSuccess('Tip created');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to create tip');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTip(tip: TipItem) {
    const ok = await confirmDelete('Delete tip?', `Remove tip “${tip.title}”?`);
    if (!ok) return;

    setBusy(true);
    try {
      await apiDelete(`/api/content/tips/${tip.id}`, true);
      const topicId = tip.topic_id || Number(selectedTopicId);
      if (topicId) await loadTips(topicId);
      if (selectedGradeId) await loadTopics(selectedGradeId);
      await toastSuccess('Tip deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete tip');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Tips</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">Add helpful tips under a topic. An image is optional.</p>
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
            + Create tip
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
                <label htmlFor="filterTipTopic">Show tips for topic</label>
                <select
                  id="filterTipTopic"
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
                + Create tip
              </button>
            </div>

            {selectedTopic && (
              <p className="content-context">
                Tips for <strong>{selectedTopic.topic}</strong>
              </p>
            )}

            {loadingTips && <p className="td-empty">Loading tips…</p>}
            {!loadingTips && tips.length === 0 && (
              <p className="td-empty">No tips yet for this topic.</p>
            )}

            {!loadingTips && tips.length > 0 && (
              <div className="td-table-wrap">
                <table className="td-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Description</th>
                      <th>Image</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tips.map((tip) => {
                      const src = tip.imagepath ? fileUrl(tip.imagepath) : null;
                      return (
                        <tr key={tip.id}>
                          <td>
                            <p className="td-person-name">{tip.title}</p>
                            <p className="td-person-id">
                              {selectedTopic?.topic || tip.topic_name || 'Topic'}
                            </p>
                          </td>
                          <td>
                            <p className="content-table-text">{tip.description}</p>
                          </td>
                          <td>
                            {src ? (
                              <button
                                type="button"
                                className="content-table-thumb-btn"
                                onClick={() => setImageLightbox(src)}
                              >
                                <img
                                  src={src}
                                  alt={tip.title}
                                  className="content-table-thumb"
                                />
                              </button>
                            ) : (
                              <span className="td-muted">No image</span>
                            )}
                          </td>
                          <td>
                            <div className="td-actions">
                              <button
                                type="button"
                                className="td-icon-btn danger"
                                disabled={busy}
                                onClick={() => void handleDeleteTip(tip)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
            aria-labelledby="tip-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">New tip</p>
                <h2 id="tip-modal-title">Create tip</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="content-modal-form" onSubmit={handleCreateTip}>
              <div className="field">
                <label htmlFor="tipTopic">Topic</label>
                <select
                  id="tipTopic"
                  value={tipForm.topic_id}
                  onChange={(e) =>
                    setTipForm((prev) => ({ ...prev, topic_id: e.target.value }))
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
              </div>

              <div className="field">
                <label htmlFor="tipTitle">Tip title</label>
                <input
                  id="tipTitle"
                  value={tipForm.title}
                  onChange={(e) =>
                    setTipForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Remember the formula"
                  required
                  disabled={busy}
                  autoFocus
                />
                <p className="field-hint">A short headline learners can scan quickly.</p>
              </div>

              <div className="field">
                <label htmlFor="tipDescription">Description</label>
                <textarea
                  id="tipDescription"
                  rows={6}
                  value={tipForm.description}
                  onChange={(e) =>
                    setTipForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Write the helpful tip, reminder, or study advice…"
                  required
                  disabled={busy}
                />
              </div>

              <div className="field">
                <label htmlFor="tipImage">Image (optional)</label>
                <input
                  key={tipImageInputKey}
                  id="tipImage"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setTipImageFile(e.target.files?.[0] || null)}
                  disabled={busy}
                />
              </div>

              {tipImagePreviewUrl && tipImageFile && (
                <div className="media-preview-card">
                  <p className="media-preview-label">Tip image preview</p>
                  <button
                    type="button"
                    className="media-preview-frame"
                    onClick={() => setImageLightbox(tipImagePreviewUrl)}
                  >
                    <img
                      src={tipImagePreviewUrl}
                      alt={tipImageFile.name}
                      className="content-thumb content-thumb-preview"
                    />
                  </button>
                  <p className="media-preview-meta">
                    {tipImageFile.name} · {formatFileSize(tipImageFile.size)}
                  </p>
                  <button
                    type="button"
                    className="td-btn ghost"
                    disabled={busy}
                    onClick={() => {
                      setTipImageFile(null);
                      setTipImageInputKey((key) => key + 1);
                    }}
                  >
                    Clear image
                  </button>
                </div>
              )}

              <div className="content-modal-actions">
                <button className="td-btn primary" type="submit" disabled={busy}>
                  {busy ? 'Creating…' : 'Create tip'}
                </button>
                <button className="td-btn ghost" type="button" onClick={closeModal}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {imageLightbox && (
        <div
          className="media-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setImageLightbox(null)}
        >
          <button
            type="button"
            className="media-lightbox-close"
            aria-label="Close preview"
            onClick={() => setImageLightbox(null)}
          >
            ×
          </button>
          <img
            src={imageLightbox}
            alt="Full preview"
            className="media-lightbox-image"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
