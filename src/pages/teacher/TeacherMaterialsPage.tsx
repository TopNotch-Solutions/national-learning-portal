import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiUpload, fileUrl } from '../../lib/api';
import '../admin/ManageTeachers.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import { confirmDelete, confirmSave, toastError, toastSuccess } from './contentHelpers';
import './TeacherContent.css';
import './TeacherForms.css';
import { useTeacherAssignment } from './useTeacherAssignment';

type MaterialType = 'textbook' | 'syllabus' | 'learning_guide';

type Material = {
  id: number;
  title: string;
  material_type: MaterialType;
  subject: string;
  grade: string | null;
  description: string | null;
  file_url: string;
  created_at: string;
  author: string;
};

type PdfPreview = { title: string; url: string };

const DOC_ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const TYPE_LABELS: Record<MaterialType, string> = {
  textbook: 'Textbook',
  syllabus: 'Syllabus',
  learning_guide: 'Learning guide',
};

const TYPE_TABS: MaterialType[] = ['textbook', 'syllabus', 'learning_guide'];

function isPdfFile(file: File | null) {
  if (!file) return false;
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

function isPdfPath(path: string | null | undefined) {
  if (!path) return false;
  return /\.pdf($|\?)/i.test(path);
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function TeacherMaterialsPage() {
  const {
    year: academicYear,
    profileGrade,
    profileSubject,
    hasAssignment,
    loadingGrades,
    assignmentError,
  } = useTeacherAssignment();

  const [tab, setTab] = useState<MaterialType>('textbook');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreview | null>(null);

  const [title, setTitle] = useState('');
  const [materialType, setMaterialType] = useState<MaterialType>('textbook');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);

  const filtered = useMemo(
    () => materials.filter((row) => row.material_type === tab),
    [materials, tab]
  );

  const counts = useMemo(() => {
    const next = { textbook: 0, syllabus: 0, learning_guide: 0 };
    for (const row of materials) {
      if (row.material_type in next) next[row.material_type] += 1;
    }
    return next;
  }, [materials]);

  const filePreviewUrl = useMemo(
    () => (isPdfFile(file) && file ? URL.createObjectURL(file) : null),
    [file]
  );
  const existingPreviewHref = useMemo(() => {
    if (!existingUrl || !isPdfPath(existingUrl)) return null;
    return fileUrl(existingUrl);
  }, [existingUrl]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  async function loadMaterials() {
    setLoading(true);
    setError(null);
    try {
      const rows = await apiGet<Material[]>('/api/content/materials', true);
      setMaterials(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load materials');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMaterials();
  }, []);

  function openCreate(type: MaterialType = tab) {
    setEditingId(null);
    setTitle('');
    setMaterialType(type);
    setDescription('');
    setFile(null);
    setExistingUrl(null);
    setError(null);
    setSuccess(null);
    setModalOpen(true);
  }

  function openEdit(row: Material) {
    setEditingId(row.id);
    setTitle(row.title);
    setMaterialType(row.material_type);
    setDescription(row.description || '');
    setFile(null);
    setExistingUrl(row.file_url);
    setError(null);
    setSuccess(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setFile(null);
    setExistingUrl(null);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!hasAssignment) {
      setError('Set your grade and subject assignment before uploading materials.');
      return;
    }
    if (!editingId && !file) {
      setError('A PDF or Word file is required.');
      return;
    }

    const ok = await confirmSave(
      editingId ? 'Update material?' : 'Save material?',
      editingId
        ? 'Save changes to this subject material.'
        : 'Upload this file for your assigned subject.'
    );
    if (!ok) return;

    setSubmitting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('material_type', materialType);
      formData.append('description', description.trim());
      if (file) formData.append('file', file);

      if (editingId) {
        await apiUpload(`/api/content/materials/${editingId}`, formData, true, 'PUT');
        toastSuccess('Material updated');
        setSuccess('Material updated.');
      } else {
        await apiUpload('/api/content/materials', formData, true);
        toastSuccess('Material saved');
        setSuccess('Material saved.');
        setTab(materialType);
      }
      closeModal();
      await loadMaterials();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save material';
      setError(message);
      toastError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(row: Material) {
    const ok = await confirmDelete(
      'Delete material?',
      `“${row.title}” will be permanently deleted.`
    );
    if (!ok) return;
    try {
      await apiDelete(`/api/content/materials/${row.id}`, true);
      toastSuccess('Material deleted');
      setSuccess('Material deleted.');
      await loadMaterials();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete material';
      setError(message);
      toastError(message);
    }
  }

  function renderFilePreview() {
    const previewSrc = filePreviewUrl || existingPreviewHref;
    return (
      <div className="media-preview-card exam-pdf-preview-card">
        <p className="media-preview-label">
          {previewSrc ? 'PDF preview' : file ? 'Selected file' : 'Current file'}
        </p>
        {previewSrc ? (
          <iframe
            className="exam-pdf-frame"
            title={`Preview ${file?.name || title}`}
            src={previewSrc}
          />
        ) : (
          <p className="quiz-field-hint">
            {file
              ? 'Preview is available for PDF files. Word documents can still be uploaded.'
              : 'Current file is not a PDF. Upload a PDF to preview it here.'}
          </p>
        )}
        <p className="media-preview-meta">
          {file
            ? `${file.name} · ${formatFileSize(file.size)}`
            : existingUrl
              ? 'Keeping the current file unless you choose a new one'
              : null}
        </p>
      </div>
    );
  }

  return (
    <div className="td-page">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>Manage materials</h1>
            <span className="td-cycle">{academicYear} Academic Cycle</span>
          </div>
          <p className="td-lede">
            Upload textbooks, syllabus documents, and learning guides for your assigned subject.
          </p>
        </div>
        <div className="td-header-actions">
          <button className="td-btn primary" type="button" onClick={() => openCreate(tab)}>
            + Add material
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

      {(error || success) && !modalOpen && (
        <p className={`portal-message ${error ? 'error' : 'success'}`}>{error || success}</p>
      )}

      <section className="td-stats" aria-label="Subject materials statistics">
        <article className="td-stat">
          <div className="td-stat-icon">TB</div>
          <div>
            <p className="td-stat-label">Textbooks</p>
            <p className="td-stat-value">{loading ? '—' : String(counts.textbook)}</p>
            <p className="td-stat-hint">Core reading</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">SY</div>
          <div>
            <p className="td-stat-label">Syllabus</p>
            <p className="td-stat-value">{loading ? '—' : String(counts.syllabus)}</p>
            <p className="td-stat-hint">Curriculum outline</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">LG</div>
          <div>
            <p className="td-stat-label">Learning guides</p>
            <p className="td-stat-value">{loading ? '—' : String(counts.learning_guide)}</p>
            <p className="td-stat-hint">Study support</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">SB</div>
          <div>
            <p className="td-stat-label">Your subject</p>
            <p className="td-stat-value td-stat-value-text">
              {profileSubject || 'Not set'}
            </p>
            <p className="td-stat-hint">Applied to new uploads</p>
          </div>
        </article>
      </section>

      <section className="td-filters">
        <div className="td-filter-row exam-filter-row">
          <div className="td-chip-block">
            <p className="td-chip-label">Material type</p>
            <div className="td-chips">
              {TYPE_TABS.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={tab === type ? 'td-chip active' : 'td-chip'}
                  onClick={() => setTab(type)}
                >
                  {TYPE_LABELS[type]}
                </button>
              ))}
            </div>
          </div>
          <Link className="td-btn ghost" to="/teacher">
            Back to dashboard
          </Link>
        </div>
      </section>

      <section className="td-table-card teacher-form-card">
        <div className="teacher-form-card-head exam-list-head">
          <div>
            <p className="td-chip-label">Subject materials</p>
            <h2>{TYPE_LABELS[tab]}</h2>
          </div>
          <button className="td-btn primary" type="button" onClick={() => openCreate(tab)}>
            + Add {TYPE_LABELS[tab].toLowerCase()}
          </button>
        </div>

        {loading && <p className="td-empty">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <p className="td-empty">No {TYPE_LABELS[tab].toLowerCase()} materials yet.</p>
        )}

        {!loading && filtered.length > 0 && (
          <div className="td-table-wrap">
            <table className="td-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Subject</th>
                  <th>Grade</th>
                  <th>File</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const href = fileUrl(row.file_url);
                  const canPreview = Boolean(href && isPdfPath(row.file_url));
                  return (
                    <tr key={row.id}>
                      <td>
                        <p className="td-person-name">{row.title}</p>
                        {row.description ? (
                          <p className="quiz-field-hint">{row.description}</p>
                        ) : null}
                      </td>
                      <td>
                        <span className="td-pill subject">{row.subject}</span>
                      </td>
                      <td>{row.grade || '—'}</td>
                      <td>
                        <div className="exam-file-actions">
                          {canPreview && (
                            <button
                              type="button"
                              className="td-email exam-preview-btn"
                              onClick={() =>
                                setPdfPreview({ title: row.title, url: href as string })
                              }
                            >
                              Preview
                            </button>
                          )}
                          {href ? (
                            <a className="td-email" href={href} target="_blank" rel="noreferrer">
                              Download
                            </a>
                          ) : (
                            '—'
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="td-actions">
                          <button
                            type="button"
                            className="td-icon-btn"
                            onClick={() => openEdit(row)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="td-icon-btn danger"
                            onClick={() => void handleDelete(row)}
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
      </section>

      {modalOpen && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal exam-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="material-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">{editingId ? 'Edit material' : 'New material'}</p>
                <h2 id="material-modal-title">
                  {editingId ? 'Update material' : 'Add material'}
                </h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="portal-form" onSubmit={(e) => void handleSubmit(e)}>
              {error && <p className="portal-message error">{error}</p>}

              <div className="field">
                <label htmlFor="material-subject">Subject</label>
                <input id="material-subject" value={profileSubject} readOnly disabled />
                <p className="quiz-field-hint">Tied to your teaching assignment</p>
              </div>

              <div className="field">
                <label htmlFor="material-type">Type</label>
                <select
                  id="material-type"
                  value={materialType}
                  onChange={(e) => setMaterialType(e.target.value as MaterialType)}
                  required
                >
                  {TYPE_TABS.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="material-title">Title</label>
                <input
                  id="material-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="material-description">Description (optional)</label>
                <textarea
                  id="material-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="material-file">
                  File (PDF or Word){editingId ? ' — optional' : ''}
                </label>
                <input
                  id="material-file"
                  type="file"
                  accept={DOC_ACCEPT}
                  required={!editingId}
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                {editingId && !file && (
                  <p className="quiz-field-hint">Leave empty to keep the current file.</p>
                )}
                {renderFilePreview()}
              </div>

              <div className="actions">
                <button className="td-btn primary" type="submit" disabled={submitting}>
                  {submitting ? 'Saving…' : editingId ? 'Update material' : 'Save material'}
                </button>
                <button className="td-btn ghost" type="button" onClick={closeModal}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pdfPreview && (
        <div
          className="td-modal-backdrop"
          role="presentation"
          onClick={() => setPdfPreview(null)}
        >
          <div
            className="td-modal exam-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="material-pdf-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">PDF preview</p>
                <h2 id="material-pdf-title">{pdfPreview.title}</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={() => setPdfPreview(null)}>
                Close
              </button>
            </div>
            <iframe
              className="exam-pdf-frame exam-pdf-frame-modal"
              title={pdfPreview.title}
              src={pdfPreview.url}
            />
          </div>
        </div>
      )}
    </div>
  );
}
