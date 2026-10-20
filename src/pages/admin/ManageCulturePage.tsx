import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  apiUpload,
} from '../../lib/api';
import ListPagination, { useListPagination } from '../../components/ListPagination';
import {
  MAX_CULTURE_IMAGES,
  MAX_DESCRIPTION_WORDS,
  NAMIBIA_REGIONS,
  countWords,
  emptyCultureForm,
  entryToForm,
  formToPayload,
  toDisplayMediaUrl,
  toRelativeMediaUrl,
  type CultureEntry,
  type CultureFormState,
} from '../../lib/culture';
import { confirmDelete, confirmSave } from '../../lib/confirm';
import './ManageExplore.css';

type EditorTab = 'basics' | 'media' | 'location';

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'media', label: 'Media' },
  { id: 'location', label: 'Location' },
];

export default function ManageCulturePage() {
  const [entries, setEntries] = useState<CultureEntry[]>([]);
  const [form, setForm] = useState<CultureFormState>(emptyCultureForm());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('basics');
  const [filterRegion, setFilterRegion] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState<number | null>(null);

  const descriptionWords = useMemo(
    () => countWords(form.description),
    [form.description]
  );

  const {
    pageItems,
    currentPage,
    totalPages,
    setPage,
    showingFrom,
    showingTo,
    total,
  } = useListPagination(entries, filterRegion);

  async function loadEntries() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterRegion) params.set('region', filterRegion);
      const qs = params.toString();
      const [rows, meta] = await Promise.all([
        apiGet<CultureEntry[]>(`/api/culture/admin/entries${qs ? `?${qs}` : ''}`),
        apiGet<{ version: number }>('/api/culture/meta', false),
      ]);
      setEntries(rows);
      setSyncVersion(meta.version);
    } catch (err) {
      setEntries([]);
      setError(err instanceof Error ? err.message : 'Failed to load culture entries');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEntries();
  }, [filterRegion]);

  useEffect(() => {
    if (!editorOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeEditor();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [editorOpen]);

  function closeEditor() {
    setEditorOpen(false);
    setEditingId(null);
    setForm(emptyCultureForm());
    setEditorTab('basics');
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyCultureForm());
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function startEdit(entry: CultureEntry) {
    setEditingId(entry.id);
    setForm(entryToForm(entry));
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function updateField<K extends keyof CultureFormState>(key: K, value: CultureFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files?.length) return;
    const remaining = MAX_CULTURE_IMAGES - form.images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_CULTURE_IMAGES} images.`);
      return;
    }

    const selected = Array.from(files).slice(0, remaining);
    setUploading(true);
    setError(null);
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        const data = new FormData();
        data.append('file', file);
        const result = await apiUpload<{ url: string }>('/api/culture/admin/upload-image', data);
        uploaded.push(toRelativeMediaUrl(result.url));
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded].filter(Boolean).slice(0, MAX_CULTURE_IMAGES),
      }));
      setSuccess(
        selected.length === 1
          ? 'Image uploaded.'
          : `${selected.length} images uploaded.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.images.length) {
      setEditorTab('media');
      setError(`Add at least one image (up to ${MAX_CULTURE_IMAGES}).`);
      return;
    }

    if (descriptionWords > MAX_DESCRIPTION_WORDS) {
      setEditorTab('basics');
      setError(`Description must be ${MAX_DESCRIPTION_WORDS} words or fewer.`);
      return;
    }

    const ok = await confirmSave(
      editingId != null ? 'Update culture entry?' : 'Create culture entry?',
      editingId != null ? 'Save changes to this culture entry.' : 'Create this new culture entry.'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const payload = formToPayload(form);
      if (editingId != null) {
        await apiPut(`/api/culture/admin/entries/${editingId}`, payload);
        setSuccess('Culture entry updated.');
      } else {
        await apiPost('/api/culture/admin/entries', payload, true);
        setSuccess('Culture entry created.');
      }
      closeEditor();
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save culture entry');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirmDelete('Delete culture entry?', `Delete culture entry #${id}? This cannot be undone.`);
    if (!ok) return;
    setError(null);
    try {
      await apiDelete(`/api/culture/admin/entries/${id}`);
      if (editingId === id) closeEditor();
      setSuccess('Culture entry deleted.');
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete culture entry');
    }
  }

  function regionName(id: string) {
    return NAMIBIA_REGIONS.find((r) => r.id === id)?.name || id;
  }

  return (
    <div className="ex-studio">
      <header className="ex-hero">
        <div className="ex-hero-copy">
          <p className="ex-kicker">Namibia culture</p>
          <h1>Culture</h1>
          <p className="ex-lede">
            Document cultural groups by region with descriptions and up to seven images.
          </p>
        </div>
        <div className="ex-hero-actions">
          <button type="button" className="ex-btn ghost" onClick={() => void loadEntries()}>
            Refresh
          </button>
          <button type="button" className="ex-btn primary" onClick={openCreate}>
            New entry
          </button>
        </div>
      </header>

      <div className="ex-stats">
        <div className="ex-stat">
          <span className="ex-stat-value">{entries.length}</span>
          <span className="ex-stat-label">Entries</span>
        </div>
        <div className="ex-stat accent">
          <span className="ex-stat-value">{syncVersion ?? '—'}</span>
          <span className="ex-stat-label">App sync version</span>
        </div>
      </div>

      {(error || success) && (
        <div className={`ex-toast ${error ? 'error' : 'ok'}`} role="status">
          {error || success}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setSuccess(null);
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="ex-toolbar">
        <div className="ex-filters">
          <label>
            <span>Region</span>
            <select value={filterRegion} onChange={(e) => setFilterRegion(e.target.value)}>
              <option value="">All regions</option>
              {NAMIBIA_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="ex-empty">
          <div className="ex-spinner" />
          <p>Loading culture entries…</p>
        </div>
      ) : entries.length === 0 ? (
        <div className="ex-empty">
          <h2>No culture entries yet</h2>
          <p>Create your first cultural group entry to get started.</p>
          <button type="button" className="ex-btn primary" onClick={openCreate}>
            New entry
          </button>
        </div>
      ) : (
        <>
          <div className="ex-grid-cards">
            {pageItems.map((entry) => {
              const thumb = entry.image1 ? toDisplayMediaUrl(entry.image1) : '';
              return (
                <article key={entry.id} className="ex-card">
                  <div
                    className="ex-card-media"
                    style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}
                  >
                    {!thumb ? <span className="ex-card-placeholder">No image</span> : null}
                  </div>
                  <div className="ex-card-body">
                    <p className="ex-card-meta">
                      {regionName(entry.region)} · {entry.cultural_group}
                    </p>
                    <h3>{entry.cultural_group}</h3>
                    <p className="ex-card-desc">{entry.description || 'No description yet.'}</p>
                    <div className="ex-card-foot">
                      <code>#{entry.id}</code>
                      <div className="ex-card-actions">
                        <button
                          type="button"
                          className="ex-btn ghost sm"
                          onClick={() => startEdit(entry)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="ex-btn ghost sm danger"
                          onClick={() => void handleDelete(entry.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <ListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            showingFrom={showingFrom}
            showingTo={showingTo}
            total={total}
            itemLabel="entries"
            onPageChange={setPage}
          />
        </>
      )}

      {editorOpen ? (
        <div
          className="ex-drawer-root"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cu-drawer-title"
        >
          <button
            type="button"
            className="ex-drawer-scrim"
            aria-label="Close editor"
            onClick={closeEditor}
          />
          <aside className="ex-drawer" role="document">
            <header className="ex-drawer-head">
              <div>
                <p className="ex-kicker">{editingId != null ? 'Edit entry' : 'New entry'}</p>
                <h2 id="cu-drawer-title">
                  {form.cultural_group.trim() || 'Untitled cultural group'}
                </h2>
              </div>
              <button type="button" className="ex-icon-btn" onClick={closeEditor} aria-label="Close">
                ✕
              </button>
            </header>

            <div className="ex-tabs" role="tablist">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={editorTab === tab.id}
                  className={editorTab === tab.id ? 'active' : ''}
                  onClick={() => setEditorTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form className="ex-drawer-form" onSubmit={handleSubmit}>
              {editorTab === 'basics' ? (
                <div className="ex-panel">
                  <div className="ex-field-grid">
                    <label className="ex-field">
                      <span>Region</span>
                      <select
                        value={form.region}
                        onChange={(e) => updateField('region', e.target.value)}
                        required
                      >
                        {NAMIBIA_REGIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ex-field">
                      <span>Cultural group</span>
                      <input
                        value={form.cultural_group}
                        onChange={(e) => updateField('cultural_group', e.target.value)}
                        required
                        placeholder="e.g. Ovambo"
                      />
                    </label>
                    <label className="ex-field span-2">
                      <span>
                        Description ({descriptionWords}/{MAX_DESCRIPTION_WORDS} words)
                      </span>
                      <textarea
                        rows={10}
                        value={form.description}
                        onChange={(e) => updateField('description', e.target.value)}
                        required
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {editorTab === 'media' ? (
                <div className="ex-panel">
                  <p className="ex-panel-note">
                    Upload up to {MAX_CULTURE_IMAGES} images (image1–image7). The first image is used
                    as the featured photo.
                  </p>
                  <label className="ex-upload-box">
                    <span>{uploading ? 'Uploading…' : 'Choose images to upload'}</span>
                    <small>
                      {form.images.length}/{MAX_CULTURE_IMAGES} used · JPEG, PNG, WebP, GIF
                    </small>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      disabled={uploading || form.images.length >= MAX_CULTURE_IMAGES}
                      onChange={(e) => {
                        void handleImageUpload(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {form.images.length > 0 ? (
                    <div className="ex-image-grid">
                      {form.images.map((url, index) => (
                        <div key={`${url}-${index}`} className="ex-image-tile">
                          <img src={toDisplayMediaUrl(url)} alt={`image${index + 1}`} />
                          <span className="ex-image-badge">image{index + 1}</span>
                          <button
                            type="button"
                            className="ex-image-remove"
                            onClick={() => removeImage(index)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="ex-muted-note">No images yet. Add at least one image.</p>
                  )}
                </div>
              ) : null}

              {editorTab === 'location' ? (
                <div className="ex-panel">
                  <p className="ex-panel-note">Coordinates are optional for culture entries.</p>
                  <div className="ex-field-grid">
                    <label className="ex-field">
                      <span>Latitude (optional)</span>
                      <input
                        value={form.latitude}
                        onChange={(e) => updateField('latitude', e.target.value)}
                        placeholder="-22.57"
                      />
                    </label>
                    <label className="ex-field">
                      <span>Longitude (optional)</span>
                      <input
                        value={form.longitude}
                        onChange={(e) => updateField('longitude', e.target.value)}
                        placeholder="17.083"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              <footer className="ex-drawer-foot">
                <div className="ex-drawer-foot-actions">
                  <button type="button" className="ex-btn ghost" onClick={closeEditor}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="ex-btn primary"
                    disabled={submitting || uploading}
                  >
                    {submitting ? 'Saving…' : editingId != null ? 'Save entry' : 'Create entry'}
                  </button>
                </div>
              </footer>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
