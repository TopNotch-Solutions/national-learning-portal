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
  CLASSIFICATION_TYPES,
  MAX_GASTRONOMY_IMAGES,
  MAX_TEXT_WORDS,
  NAMIBIA_REGIONS,
  classificationLabel,
  countWords,
  emptyGastronomyForm,
  entryToForm,
  formToPayload,
  toDisplayMediaUrl,
  toRelativeMediaUrl,
  type GastronomyEntry,
  type GastronomyFormState,
} from '../../lib/gastronomy';
import { confirmDelete, confirmSave } from '../../lib/confirm';
import './ManageExplore.css';

type EditorTab = 'basics' | 'recipe' | 'media' | 'location';

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'recipe', label: 'Recipe' },
  { id: 'media', label: 'Media' },
  { id: 'location', label: 'Location' },
];

export default function ManageGastronomyPage() {
  const [entries, setEntries] = useState<GastronomyEntry[]>([]);
  const [form, setForm] = useState<GastronomyFormState>(emptyGastronomyForm());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('basics');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterClassification, setFilterClassification] = useState('');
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
  const ingredientsWords = useMemo(
    () => countWords(form.ingredients),
    [form.ingredients]
  );
  const preparationWords = useMemo(
    () => countWords(form.preparation),
    [form.preparation]
  );

  const {
    pageItems,
    currentPage,
    totalPages,
    setPage,
    showingFrom,
    showingTo,
    total,
  } = useListPagination(entries, `${filterRegion}|${filterClassification}`);

  async function loadEntries() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterRegion) params.set('region', filterRegion);
      if (filterClassification) params.set('classification_type', filterClassification);
      const qs = params.toString();
      const [rows, meta] = await Promise.all([
        apiGet<GastronomyEntry[]>(`/api/gastronomy/admin/entries${qs ? `?${qs}` : ''}`),
        apiGet<{ version: number }>('/api/gastronomy/meta', false),
      ]);
      setEntries(rows);
      setSyncVersion(meta.version);
    } catch (err) {
      setEntries([]);
      setError(err instanceof Error ? err.message : 'Failed to load food entries');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEntries();
  }, [filterRegion, filterClassification]);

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
    setForm(emptyGastronomyForm());
    setEditorTab('basics');
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyGastronomyForm());
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function startEdit(entry: GastronomyEntry) {
    setEditingId(entry.id);
    setForm(entryToForm(entry));
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function updateField<K extends keyof GastronomyFormState>(
    key: K,
    value: GastronomyFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files?.length) return;
    const remaining = MAX_GASTRONOMY_IMAGES - form.images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_GASTRONOMY_IMAGES} images.`);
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
        const result = await apiUpload<{ url: string }>(
          '/api/gastronomy/admin/upload-image',
          data
        );
        uploaded.push(toRelativeMediaUrl(result.url));
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded].filter(Boolean).slice(0, MAX_GASTRONOMY_IMAGES),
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
      setError(`Add at least one image (up to ${MAX_GASTRONOMY_IMAGES}).`);
      return;
    }

    if (descriptionWords > MAX_TEXT_WORDS) {
      setEditorTab('basics');
      setError(`Description must be ${MAX_TEXT_WORDS} words or fewer.`);
      return;
    }

    if (ingredientsWords > MAX_TEXT_WORDS) {
      setEditorTab('recipe');
      setError(`Ingredients must be ${MAX_TEXT_WORDS} words or fewer.`);
      return;
    }

    if (preparationWords > MAX_TEXT_WORDS) {
      setEditorTab('recipe');
      setError(`Preparation must be ${MAX_TEXT_WORDS} words or fewer.`);
      return;
    }

    const ok = await confirmSave(
      editingId != null ? 'Update food entry?' : 'Create food entry?',
      editingId != null ? 'Save changes to this food entry.' : 'Create this new food entry.'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const payload = formToPayload(form);
      if (editingId != null) {
        await apiPut(`/api/gastronomy/admin/entries/${editingId}`, payload);
        setSuccess('Food entry updated.');
      } else {
        await apiPost('/api/gastronomy/admin/entries', payload, true);
        setSuccess('Food entry created.');
      }
      closeEditor();
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save food entry');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirmDelete('Delete food entry?', `Delete food entry #${id}? This cannot be undone.`);
    if (!ok) return;
    setError(null);
    try {
      await apiDelete(`/api/gastronomy/admin/entries/${id}`);
      if (editingId === id) closeEditor();
      setSuccess('Food entry deleted.');
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete food entry');
    }
  }

  function regionName(id: string) {
    return NAMIBIA_REGIONS.find((r) => r.id === id)?.name || id;
  }

  return (
    <div className="ex-studio">
      <header className="ex-hero">
        <div className="ex-hero-copy">
          <p className="ex-kicker">Namibia food</p>
          <h1>Food</h1>
          <p className="ex-lede">
            Capture regional dishes and drinks with classification, ingredients, preparation, and
            images.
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
          <label>
            <span>Classification</span>
            <select
              value={filterClassification}
              onChange={(e) => setFilterClassification(e.target.value)}
            >
              <option value="">All types</option>
              {CLASSIFICATION_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="ex-empty">
          <div className="ex-spinner" />
          <p>Loading food entries…</p>
        </div>
      ) : entries.length === 0 ? (
        <div className="ex-empty">
          <h2>No food entries yet</h2>
          <p>Create your first dish or drink entry to get started.</p>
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
                      {regionName(entry.region)} · {classificationLabel(entry.classification_type)}
                    </p>
                    <h3>{entry.title}</h3>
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
          aria-labelledby="ga-drawer-title"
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
                <h2 id="ga-drawer-title">{form.title.trim() || 'Untitled dish'}</h2>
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
                      <span>Classification type</span>
                      <select
                        value={form.classification_type}
                        onChange={(e) =>
                          updateField(
                            'classification_type',
                            e.target.value as GastronomyFormState['classification_type']
                          )
                        }
                        required
                      >
                        {CLASSIFICATION_TYPES.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ex-field span-2">
                      <span>Title</span>
                      <input
                        value={form.title}
                        onChange={(e) => updateField('title', e.target.value)}
                        required
                      />
                    </label>
                    <label className="ex-field span-2">
                      <span>
                        Description ({descriptionWords}/{MAX_TEXT_WORDS} words)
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

              {editorTab === 'recipe' ? (
                <div className="ex-panel">
                  <div className="ex-field-grid">
                    <label className="ex-field span-2">
                      <span>
                        Ingredients (optional) ({ingredientsWords}/{MAX_TEXT_WORDS} words)
                      </span>
                      <textarea
                        rows={6}
                        value={form.ingredients}
                        onChange={(e) => updateField('ingredients', e.target.value)}
                        placeholder="List key ingredients"
                      />
                    </label>
                    <label className="ex-field span-2">
                      <span>
                        Preparation (optional) ({preparationWords}/{MAX_TEXT_WORDS} words)
                      </span>
                      <textarea
                        rows={8}
                        value={form.preparation}
                        onChange={(e) => updateField('preparation', e.target.value)}
                        placeholder="Describe how it is prepared"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {editorTab === 'media' ? (
                <div className="ex-panel">
                  <p className="ex-panel-note">
                    Upload up to {MAX_GASTRONOMY_IMAGES} images (image1–image7). The first image is
                    used as the featured photo.
                  </p>
                  <label className="ex-upload-box">
                    <span>{uploading ? 'Uploading…' : 'Choose images to upload'}</span>
                    <small>
                      {form.images.length}/{MAX_GASTRONOMY_IMAGES} used · JPEG, PNG, WebP, GIF
                    </small>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      disabled={uploading || form.images.length >= MAX_GASTRONOMY_IMAGES}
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
                  <p className="ex-panel-note">Coordinates are optional for food entries.</p>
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
