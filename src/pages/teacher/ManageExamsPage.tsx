import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiUpload, fileUrl } from '../../lib/api';
import '../admin/ManageTeachers.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import { confirmDelete, confirmSave, toastError, toastSuccess } from './contentHelpers';
import './TeacherContent.css';
import './TeacherForms.css';
import { useTeacherAssignment } from './useTeacherAssignment';

type PastPaper = {
  id: number;
  title: string;
  subject: string;
  year: number;
  description: string | null;
  file_url: string | null;
  created_at: string;
  author: string;
};

type Memo = {
  id: number;
  title: string;
  subject: string;
  year: number;
  description: string | null;
  file_url: string | null;
  past_paper_id: number | null;
  past_paper_title?: string | null;
  created_at: string;
  author: string;
};

type Tab = 'paper' | 'memo';
type ModalType = 'paper' | 'memo' | null;
type PdfPreview = { title: string; url: string };

const DOC_ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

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

export default function ManageExamsPage() {
  const {
    year: academicYear,
    profileGrade,
    profileSubject,
    hasAssignment,
    loadingGrades,
    assignmentError,
  } = useTeacherAssignment();

  const [tab, setTab] = useState<Tab>('paper');
  const [modal, setModal] = useState<ModalType>(null);
  const [editingPaperId, setEditingPaperId] = useState<number | null>(null);
  const [editingMemoId, setEditingMemoId] = useState<number | null>(null);
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [memos, setMemos] = useState<Memo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfPreview | null>(null);

  const [paperTitle, setPaperTitle] = useState('');
  const [paperYear, setPaperYear] = useState(String(academicYear));
  const [paperFile, setPaperFile] = useState<File | null>(null);
  const [paperExistingUrl, setPaperExistingUrl] = useState<string | null>(null);

  const [memoPastPaperId, setMemoPastPaperId] = useState('');
  const [memoFile, setMemoFile] = useState<File | null>(null);
  const [memoExistingUrl, setMemoExistingUrl] = useState<string | null>(null);

  const selectedMemoPaper = useMemo(
    () => papers.find((paper) => String(paper.id) === memoPastPaperId) || null,
    [papers, memoPastPaperId]
  );

  const paperPreviewUrl = useMemo(
    () => (isPdfFile(paperFile) && paperFile ? URL.createObjectURL(paperFile) : null),
    [paperFile]
  );
  const memoPreviewUrl = useMemo(
    () => (isPdfFile(memoFile) && memoFile ? URL.createObjectURL(memoFile) : null),
    [memoFile]
  );

  const paperExistingPreviewHref = useMemo(() => {
    if (paperFile || !paperExistingUrl) return null;
    return isPdfPath(paperExistingUrl) ? fileUrl(paperExistingUrl) : null;
  }, [paperFile, paperExistingUrl]);

  const memoExistingPreviewHref = useMemo(() => {
    if (memoFile || !memoExistingUrl) return null;
    return isPdfPath(memoExistingUrl) ? fileUrl(memoExistingUrl) : null;
  }, [memoFile, memoExistingUrl]);

  useEffect(() => {
    return () => {
      if (paperPreviewUrl) URL.revokeObjectURL(paperPreviewUrl);
    };
  }, [paperPreviewUrl]);

  useEffect(() => {
    return () => {
      if (memoPreviewUrl) URL.revokeObjectURL(memoPreviewUrl);
    };
  }, [memoPreviewUrl]);

  async function loadData() {
    setLoading(true);
    try {
      const [paperRows, memoRows] = await Promise.all([
        apiGet<PastPaper[]>('/api/teacher/past-papers'),
        apiGet<Memo[]>('/api/teacher/memos'),
      ]);
      setPapers(paperRows);
      setMemos(memoRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load exam materials');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const linkedMemoCount = useMemo(
    () => memos.filter((memo) => memo.past_paper_id != null).length,
    [memos]
  );

  function paperTitleById(id: number | null, fallback?: string | null) {
    if (!id) return 'Missing paper link';
    return fallback || papers.find((paper) => paper.id === id)?.title || `Paper #${id}`;
  }

  function linkedMemoCountForPaper(paperId: number) {
    return memos.filter((memo) => Number(memo.past_paper_id) === paperId).length;
  }

  function resetPaperForm() {
    setEditingPaperId(null);
    setPaperTitle('');
    setPaperYear(String(new Date().getFullYear()));
    setPaperFile(null);
    setPaperExistingUrl(null);
  }

  function resetMemoForm() {
    setEditingMemoId(null);
    setMemoPastPaperId('');
    setMemoFile(null);
    setMemoExistingUrl(null);
  }

  function openModal(type: 'paper' | 'memo', preselectPastPaperId?: number) {
    if (!profileSubject) {
      setError('Your profile has no registered subject. Ask an admin to set it first.');
      return;
    }
    if (type === 'memo' && papers.length === 0) {
      setError('Add a past paper first. A memo can only be linked to an existing past paper.');
      return;
    }
    setError(null);
    setSuccess(null);
    if (type === 'paper') {
      resetPaperForm();
    } else {
      resetMemoForm();
      if (preselectPastPaperId) {
        setMemoPastPaperId(String(preselectPastPaperId));
      }
    }
    setModal(type);
    setTab(type);
  }

  function openEditPaper(paper: PastPaper) {
    setError(null);
    setSuccess(null);
    setEditingMemoId(null);
    setEditingPaperId(paper.id);
    setPaperTitle(paper.title);
    setPaperYear(String(paper.year));
    setPaperFile(null);
    setPaperExistingUrl(paper.file_url);
    setModal('paper');
    setTab('paper');
  }

  function openEditMemo(memo: Memo) {
    setError(null);
    setSuccess(null);
    setEditingPaperId(null);
    setEditingMemoId(memo.id);
    setMemoPastPaperId(memo.past_paper_id ? String(memo.past_paper_id) : '');
    setMemoFile(null);
    setMemoExistingUrl(memo.file_url);
    setModal('memo');
    setTab('memo');
  }

  function memosForPaper(paperId: number) {
    return memos.filter((memo) => Number(memo.past_paper_id) === paperId);
  }

  function closeModal() {
    setModal(null);
    resetPaperForm();
    resetMemoForm();
  }

  async function handlePaperSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!profileSubject) {
      setError('Your profile has no registered subject. Ask an admin to set it first.');
      return;
    }
    if (!editingPaperId && !paperFile) {
      setError('Upload a PDF or Word document for the past paper.');
      return;
    }
    if (editingPaperId && !paperFile && !paperExistingUrl) {
      setError('Upload a PDF or Word document for the past paper.');
      return;
    }

    const ok = await confirmSave(
      editingPaperId ? 'Update past paper?' : 'Create past paper?',
      editingPaperId ? 'Save changes to this past paper.' : 'Create this new past paper.'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', paperTitle.trim());
      formData.append('year', paperYear);
      formData.append('subject', profileSubject);
      if (paperFile) formData.append('file', paperFile);

      if (editingPaperId) {
        await apiUpload(`/api/teacher/past-papers/${editingPaperId}`, formData, true, 'PUT');
        setSuccess('Past paper updated.');
        await toastSuccess('Past paper updated.');
      } else {
        await apiUpload('/api/teacher/past-papers', formData);
        setSuccess(`Past paper added for ${profileSubject}.`);
        await toastSuccess('Past paper added.');
      }
      closeModal();
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save past paper';
      setError(message);
      await toastError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMemoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!memoPastPaperId) {
      setError('Select a past paper. A memo must be linked to a past paper.');
      return;
    }
    if (!editingMemoId && !memoFile) {
      setError('Upload a PDF or Word document for the memo.');
      return;
    }
    if (editingMemoId && !memoFile && !memoExistingUrl) {
      setError('Upload a PDF or Word document for the memo.');
      return;
    }

    const ok = await confirmSave(
      editingMemoId ? 'Update memo?' : 'Create memo?',
      editingMemoId ? 'Save changes to this memo.' : 'Create this new memo.'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('past_paper_id', memoPastPaperId);
      if (memoFile) formData.append('file', memoFile);

      if (editingMemoId) {
        await apiUpload(`/api/teacher/memos/${editingMemoId}`, formData);
        setSuccess('Memo updated.');
        await toastSuccess('Memo updated.');
      } else {
        await apiUpload('/api/teacher/memos', formData);
        setSuccess(
          selectedMemoPaper
            ? `Memo linked to “${selectedMemoPaper.title}” (${selectedMemoPaper.subject}).`
            : 'Memo added.'
        );
        await toastSuccess('Memo added.');
      }
      closeModal();
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save memo';
      setError(message);
      await toastError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePaper(paper: PastPaper) {
    const linked = linkedMemoCountForPaper(paper.id);
    const ok = await confirmDelete(
      'Delete past paper?',
      linked > 0
        ? `“${paper.title}” and ${linked} linked memo${linked === 1 ? '' : 's'} will be removed.`
        : `“${paper.title}” will be permanently deleted.`
    );
    if (!ok) return;

    setError(null);
    setSuccess(null);
    try {
      await apiDelete(`/api/teacher/past-papers/${paper.id}`);
      setSuccess('Past paper deleted.');
      await toastSuccess('Past paper deleted.');
      if (editingPaperId === paper.id) closeModal();
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete past paper';
      setError(message);
      await toastError(message);
    }
  }

  async function handleDeleteMemo(memo: Memo) {
    const label = paperTitleById(memo.past_paper_id, memo.past_paper_title);
    const ok = await confirmDelete(
      'Delete memo?',
      `The memo for “${label}” will be permanently deleted.`
    );
    if (!ok) return;

    setError(null);
    setSuccess(null);
    try {
      await apiDelete(`/api/teacher/memos/${memo.id}`);
      setSuccess('Memo deleted.');
      await toastSuccess('Memo deleted.');
      if (editingMemoId === memo.id) closeModal();
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to delete memo';
      setError(message);
      await toastError(message);
    }
  }

  function renderFilePreview(opts: {
    file: File | null;
    newPreviewUrl: string | null;
    existingPreviewHref: string | null;
    existingUrl: string | null;
    label: string;
  }) {
    const { file, newPreviewUrl, existingPreviewHref, existingUrl, label } = opts;
    if (!file && !existingUrl) return null;

    const previewSrc = newPreviewUrl || existingPreviewHref;
    const isExistingPdf = Boolean(existingPreviewHref);

    return (
      <div className="media-preview-card exam-pdf-preview-card">
        <p className="media-preview-label">
          {previewSrc ? 'PDF preview' : file ? 'Selected file' : `Current ${label}`}
        </p>
        {previewSrc ? (
          <iframe
            className="exam-pdf-frame"
            title={`Preview ${file?.name || label}`}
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
            : isExistingPdf || existingUrl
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
            <h1>Past Papers & Memos</h1>
            <span className="td-cycle">{academicYear} Academic Cycle</span>
          </div>
          <p className="td-lede">
            Past papers are tied to your subject. Each memo must be linked to a past paper.
          </p>
        </div>
        <div className="td-header-actions">
          <button className="td-btn ghost" type="button" onClick={() => openModal('paper')}>
            + Add past paper
          </button>
          <button className="td-btn primary" type="button" onClick={() => openModal('memo')}>
            + Add memo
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

      {(error || success) && !modal && (
        <p className={`portal-message ${error ? 'error' : 'success'}`}>{error || success}</p>
      )}

      <section className="td-stats" aria-label="Exam materials statistics">
        <article className="td-stat">
          <div className="td-stat-icon">PP</div>
          <div>
            <p className="td-stat-label">Past papers</p>
            <p className="td-stat-value">{loading ? '—' : String(papers.length)}</p>
            <p className="td-stat-hint">Tied to your subject</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">MM</div>
          <div>
            <p className="td-stat-label">Memos</p>
            <p className="td-stat-value">{loading ? '—' : String(memos.length)}</p>
            <p className="td-stat-hint">Marking guides</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">LK</div>
          <div>
            <p className="td-stat-label">Linked memos</p>
            <p className="td-stat-value">{loading ? '—' : String(linkedMemoCount)}</p>
            <p className="td-stat-hint">Tied to a past paper</p>
          </div>
        </article>
        <article className="td-stat">
          <div className="td-stat-icon">SB</div>
          <div>
            <p className="td-stat-label">Your subject</p>
            <p className="td-stat-value td-stat-value-text">
              {profileSubject || 'Not set'}
            </p>
            <p className="td-stat-hint">Applied to new papers</p>
          </div>
        </article>
      </section>

      <section className="td-filters">
        <div className="td-filter-row exam-filter-row">
          <div className="td-chip-block">
            <p className="td-chip-label">Material type</p>
            <div className="td-chips">
              <button
                type="button"
                className={tab === 'paper' ? 'td-chip active' : 'td-chip'}
                onClick={() => setTab('paper')}
              >
                Past papers
              </button>
              <button
                type="button"
                className={tab === 'memo' ? 'td-chip active' : 'td-chip'}
                onClick={() => setTab('memo')}
              >
                Memos
              </button>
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
            <p className="td-chip-label">{tab === 'paper' ? 'Archive' : 'Marking guides'}</p>
            <h2>{tab === 'paper' ? 'Past papers' : 'Memos'}</h2>
          </div>
          <button className="td-btn primary" type="button" onClick={() => openModal(tab)}>
            {tab === 'paper' ? '+ Add past paper' : '+ Add memo'}
          </button>
        </div>

        {loading && <p className="td-empty">Loading…</p>}
        {!loading && tab === 'paper' && papers.length === 0 && (
          <p className="td-empty">No past papers added yet.</p>
        )}
        {!loading && tab === 'memo' && memos.length === 0 && (
          <p className="td-empty">No memos added yet.</p>
        )}

        {!loading && tab === 'paper' && papers.length > 0 && (
          <div className="td-table-wrap">
            <table className="td-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Year</th>
                  <th>Subject</th>
                  <th>File</th>
                  <th>Memo</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {papers.map((paper) => {
                  const href = fileUrl(paper.file_url);
                  const canPreview = Boolean(href && isPdfPath(paper.file_url));
                  const linked = memosForPaper(paper.id);
                  return (
                    <tr key={paper.id}>
                      <td>
                        <p className="td-person-name">{paper.title}</p>
                      </td>
                      <td>{paper.year}</td>
                      <td>
                        <span className="td-pill subject">{paper.subject}</span>
                      </td>
                      <td>
                        <div className="exam-file-actions">
                          {canPreview && (
                            <button
                              type="button"
                              className="td-email exam-preview-btn"
                              onClick={() =>
                                setPdfPreview({ title: paper.title, url: href as string })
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
                        <div className="td-actions exam-memo-actions">
                          {linked.length === 0 ? (
                            <button
                              type="button"
                              className="td-icon-btn"
                              onClick={() => openModal('memo', paper.id)}
                            >
                              Add memo
                            </button>
                          ) : (
                            linked.map((memo) => (
                              <div key={memo.id} className="td-actions exam-memo-row-actions">
                                <button
                                  type="button"
                                  className="td-icon-btn"
                                  onClick={() => openEditMemo(memo)}
                                >
                                  Edit memo
                                </button>
                                <button
                                  type="button"
                                  className="td-icon-btn danger"
                                  onClick={() => void handleDeleteMemo(memo)}
                                >
                                  Delete memo
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="td-actions">
                          <button
                            type="button"
                            className="td-icon-btn"
                            onClick={() => openEditPaper(paper)}
                          >
                            Edit paper
                          </button>
                          <button
                            type="button"
                            className="td-icon-btn danger"
                            onClick={() => void handleDeletePaper(paper)}
                          >
                            Delete paper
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

        {!loading && tab === 'memo' && memos.length > 0 && (
          <div className="td-table-wrap">
            <table className="td-table">
              <thead>
                <tr>
                  <th>Past paper</th>
                  <th>Year</th>
                  <th>Subject</th>
                  <th>Memo file</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {memos.map((memo) => {
                  const href = fileUrl(memo.file_url);
                  const canPreview = Boolean(href && isPdfPath(memo.file_url));
                  return (
                    <tr key={memo.id}>
                      <td>
                        <p className="td-person-name">
                          {paperTitleById(memo.past_paper_id, memo.past_paper_title)}
                        </p>
                      </td>
                      <td>{memo.year}</td>
                      <td>
                        <span className="td-pill subject">{memo.subject}</span>
                      </td>
                      <td>
                        <div className="exam-file-actions">
                          {canPreview && (
                            <button
                              type="button"
                              className="td-email exam-preview-btn"
                              onClick={() =>
                                setPdfPreview({
                                  title: paperTitleById(memo.past_paper_id, memo.past_paper_title),
                                  url: href as string,
                                })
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
                            onClick={() => openEditMemo(memo)}
                          >
                            Edit memo
                          </button>
                          <button
                            type="button"
                            className="td-icon-btn danger"
                            onClick={() => void handleDeleteMemo(memo)}
                          >
                            Delete memo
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

      {modal === 'paper' && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal exam-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paper-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">{editingPaperId ? 'Edit paper' : 'New paper'}</p>
                <h2 id="paper-modal-title">
                  {editingPaperId ? 'Update past paper' : 'Add past paper'}
                </h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="portal-form" onSubmit={handlePaperSubmit}>
              {error && <p className="portal-message error">{error}</p>}

              <div className="field">
                <label htmlFor="paper-subject">Subject</label>
                <input id="paper-subject" value={profileSubject} readOnly disabled />
                <p className="quiz-field-hint">Tied to your teaching assignment</p>
              </div>
              <div className="field">
                <label htmlFor="paper-title">Title</label>
                <input
                  id="paper-title"
                  value={paperTitle}
                  onChange={(e) => setPaperTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="paper-year">Year</label>
                <input
                  id="paper-year"
                  type="number"
                  min={1990}
                  max={2100}
                  value={paperYear}
                  onChange={(e) => setPaperYear(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="paper-file">
                  File (PDF or Word){editingPaperId ? ' — optional' : ''}
                </label>
                <input
                  id="paper-file"
                  type="file"
                  accept={DOC_ACCEPT}
                  required={!editingPaperId}
                  onChange={(e) => setPaperFile(e.target.files?.[0] || null)}
                />
                {editingPaperId && !paperFile && (
                  <p className="quiz-field-hint">Leave empty to keep the current file.</p>
                )}
                {renderFilePreview({
                  file: paperFile,
                  newPreviewUrl: paperPreviewUrl,
                  existingPreviewHref: paperExistingPreviewHref,
                  existingUrl: paperExistingUrl,
                  label: 'past paper',
                })}
              </div>
              <div className="actions">
                <button className="td-btn primary" type="submit" disabled={submitting}>
                  {submitting
                    ? 'Saving…'
                    : editingPaperId
                      ? 'Update past paper'
                      : 'Save past paper'}
                </button>
                <button className="td-btn ghost" type="button" onClick={closeModal}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === 'memo' && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal exam-modal-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="memo-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">{editingMemoId ? 'Edit memo' : 'New memo'}</p>
                <h2 id="memo-modal-title">{editingMemoId ? 'Update memo' : 'Add memo'}</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="portal-form" onSubmit={handleMemoSubmit}>
              {error && <p className="portal-message error">{error}</p>}

              <div className="field">
                <label htmlFor="memo-paper">Past paper</label>
                <select
                  id="memo-paper"
                  value={memoPastPaperId}
                  onChange={(e) => setMemoPastPaperId(e.target.value)}
                  required
                >
                  <option value="">Select a past paper</option>
                  {papers.map((paper) => (
                    <option key={paper.id} value={paper.id}>
                      {paper.year} — {paper.title} · {paper.subject}
                    </option>
                  ))}
                </select>
                <p className="quiz-field-hint">Memo will be linked to this paper</p>
              </div>

              {selectedMemoPaper && (
                <div className="field">
                  <label>Inherits from paper</label>
                  <input
                    value={`${selectedMemoPaper.subject} · ${selectedMemoPaper.year}`}
                    readOnly
                    disabled
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="memo-file">
                  File (PDF or Word){editingMemoId ? ' — optional' : ''}
                </label>
                <input
                  id="memo-file"
                  type="file"
                  accept={DOC_ACCEPT}
                  required={!editingMemoId}
                  onChange={(e) => setMemoFile(e.target.files?.[0] || null)}
                />
                {editingMemoId && !memoFile && (
                  <p className="quiz-field-hint">Leave empty to keep the current file.</p>
                )}
                {renderFilePreview({
                  file: memoFile,
                  newPreviewUrl: memoPreviewUrl,
                  existingPreviewHref: memoExistingPreviewHref,
                  existingUrl: memoExistingUrl,
                  label: 'memo',
                })}
              </div>
              <div className="actions">
                <button className="td-btn primary" type="submit" disabled={submitting}>
                  {submitting ? 'Saving…' : editingMemoId ? 'Update memo' : 'Save memo'}
                </button>
                {editingMemoId && (
                  <button
                    className="td-btn ghost exam-delete-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      const memo = memos.find((row) => row.id === editingMemoId);
                      if (memo) void handleDeleteMemo(memo);
                    }}
                  >
                    Delete memo
                  </button>
                )}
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
          className="media-lightbox exam-pdf-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`PDF preview: ${pdfPreview.title}`}
          onClick={() => setPdfPreview(null)}
        >
          <div
            className="exam-pdf-lightbox-panel"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="exam-pdf-lightbox-head">
              <div>
                <p className="td-chip-label">PDF preview</p>
                <h2>{pdfPreview.title}</h2>
              </div>
              <button
                type="button"
                className="td-btn ghost"
                onClick={() => setPdfPreview(null)}
              >
                Close
              </button>
            </div>
            <iframe
              className="exam-pdf-lightbox-frame"
              title={pdfPreview.title}
              src={pdfPreview.url}
            />
          </div>
        </div>
      )}
    </div>
  );
}
