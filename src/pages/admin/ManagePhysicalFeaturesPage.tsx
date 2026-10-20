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
  MAX_DESCRIPTION_WORDS,
  MAX_PHYSICAL_IMAGES,
  NAMIBIA_REGIONS,
  countWords,
  emptyPhysicalFeatureForm,
  featureToForm,
  formToPayload,
  toDisplayMediaUrl,
  toRelativeMediaUrl,
  type PhysicalFeature,
  type PhysicalFeatureFormState,
} from '../../lib/physicalFeatures';
import { confirmDelete, confirmSave } from '../../lib/confirm';
import './ManageExplore.css';

type EditorTab = 'basics' | 'details' | 'media' | 'location';

const TABS: { id: EditorTab; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'details', label: 'Details' },
  { id: 'media', label: 'Media' },
  { id: 'location', label: 'Location' },
];

export default function ManagePhysicalFeaturesPage() {
  const [entries, setEntries] = useState<PhysicalFeature[]>([]);
  const [form, setForm] = useState<PhysicalFeatureFormState>(emptyPhysicalFeatureForm());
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
        apiGet<PhysicalFeature[]>(`/api/physical-features/admin/entries${qs ? `?${qs}` : ''}`),
        apiGet<{ version: number }>('/api/physical-features/meta', false),
      ]);
      setEntries(rows);
      setSyncVersion(meta.version);
    } catch (err) {
      setEntries([]);
      setError(err instanceof Error ? err.message : 'Failed to load physical features');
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
    setForm(emptyPhysicalFeatureForm());
    setEditorTab('basics');
  }

  function openCreate() {
    setEditingId(null);
    setForm(emptyPhysicalFeatureForm());
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function startEdit(entry: PhysicalFeature) {
    setEditingId(entry.id);
    setForm(featureToForm(entry));
    setEditorTab('basics');
    setError(null);
    setSuccess(null);
    setEditorOpen(true);
  }

  function updateField<K extends keyof PhysicalFeatureFormState>(
    key: K,
    value: PhysicalFeatureFormState[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files?.length) return;
    const remaining = MAX_PHYSICAL_IMAGES - form.images.length;
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_PHYSICAL_IMAGES} images.`);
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
          '/api/physical-features/admin/upload-image',
          data
        );
        uploaded.push(toRelativeMediaUrl(result.url));
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded].filter(Boolean).slice(0, MAX_PHYSICAL_IMAGES),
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
      setError(`Add at least one image (up to ${MAX_PHYSICAL_IMAGES}).`);
      return;
    }

    if (descriptionWords > MAX_DESCRIPTION_WORDS) {
      setEditorTab('basics');
      setError(`Description must be ${MAX_DESCRIPTION_WORDS} words or fewer.`);
      return;
    }

    const ok = await confirmSave(
      editingId != null ? 'Update physical feature?' : 'Create physical feature?',
      editingId != null ? 'Save changes to this physical feature.' : 'Create this new physical feature.'
    );
    if (!ok) return;

    setSubmitting(true);
    try {
      const payload = formToPayload(form);
      if (editingId != null) {
        await apiPut(`/api/physical-features/admin/entries/${editingId}`, payload);
        setSuccess('Physical feature updated.');
      } else {
        await apiPost('/api/physical-features/admin/entries', payload, true);
        setSuccess('Physical feature created.');
      }
      closeEditor();
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save physical feature');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirmDelete('Delete physical feature?', `Delete physical feature #${id}? This cannot be undone.`);
    if (!ok) return;
    setError(null);
    try {
      await apiDelete(`/api/physical-features/admin/entries/${id}`);
      if (editingId === id) closeEditor();
      setSuccess('Physical feature deleted.');
      await loadEntries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete physical feature');
    }
  }

  function regionName(id: string) {
    return NAMIBIA_REGIONS.find((r) => r.id === id)?.name || id;
  }

  return (
    <div className="ex-studio">
      <header className="ex-hero">
        <div className="ex-hero-copy">
          <p className="ex-kicker">Namibia geography</p>
          <h1>Physical features</h1>
          <p className="ex-lede">
            Capture landforms and natural features with region, coordinates, images, and optional
            geology details.
          </p>
        </div>
        <div className="ex-hero-actions">
          <button type="button" className="ex-btn ghost" onClick={() => void loadEntries()}>
            Refresh
          </button>
          <button type="button" className="ex-btn primary" onClick={openCreate}>
            New feature
          </button>
        </div>
      </header>

      <div className="ex-stats">
        <div className="ex-stat">
          <span className="ex-stat-value">{entries.length}</span>
          <span className="ex-stat-label">Features</span>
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
          <p>Loading physical features…</p>
        </div>
      ) : entries.length === 0 ? (
        <div className="ex-empty">
          <h2>No physical features yet</h2>
          <p>Create your first feature to get started.</p>
          <button type="button" className="ex-btn primary" onClick={openCreate}>
            New feature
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
                    {!thumb ? (
                      <span className="ex-card-placeholder">{regionName(entry.region)}</span>
                    ) : null}
                  </div>
                  <div className="ex-card-body">
                    <p className="ex-card-meta">
                      {regionName(entry.region)}
                      {entry.geological_age ? ` · ${entry.geological_age}` : ''}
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
            itemLabel="features"
            onPageChange={setPage}
          />
        </>
      )}

      {editorOpen ? (
        <div
          className="ex-drawer-root"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pf-drawer-title"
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
                <p className="ex-kicker">{editingId != null ? 'Edit feature' : 'New feature'}</p>
                <h2 id="pf-drawer-title">{form.title.trim() || 'Untitled feature'}</h2>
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
                      <span>Geological age (optional)</span>
                      <input
                        value={form.geological_age}
                        onChange={(e) => updateField('geological_age', e.target.value)}
                        placeholder="e.g. Precambrian"
                      />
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

              {editorTab === 'details' ? (
                <div className="ex-panel">
                  <div className="ex-field-grid">
                    <label className="ex-field">
                      <span>Width (optional)</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={form.width}
                        onChange={(e) => updateField('width', e.target.value)}
                        placeholder="e.g. 120"
                      />
                    </label>
                    <label className="ex-field">
                      <span>Height (optional)</span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={form.height}
                        onChange={(e) => updateField('height', e.target.value)}
                        placeholder="e.g. 2573"
                      />
                    </label>
                    <label className="ex-field span-2">
                      <span>Climate (optional)</span>
                      <textarea
                        rows={4}
                        value={form.climate}
                        onChange={(e) => updateField('climate', e.target.value)}
                        placeholder="Climate notes for this feature"
                      />
                    </label>
                    <label className="ex-field span-2">
                      <span>Conservation (optional)</span>
                      <textarea
                        rows={4}
                        value={form.conservation}
                        onChange={(e) => updateField('conservation', e.target.value)}
                        placeholder="Conservation status or notes"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {editorTab === 'media' ? (
                <div className="ex-panel">
                  <p className="ex-panel-note">
                    Upload up to {MAX_PHYSICAL_IMAGES} images (image1–image7). The first image is
                    used as the featured photo.
                  </p>
                  <label className="ex-upload-box">
                    <span>{uploading ? 'Uploading…' : 'Choose images to upload'}</span>
                    <small>
                      {form.images.length}/{MAX_PHYSICAL_IMAGES} used · JPEG, PNG, WebP, GIF
                    </small>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      disabled={uploading || form.images.length >= MAX_PHYSICAL_IMAGES}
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
                  <div className="ex-field-grid">
                    <label className="ex-field">
                      <span>Latitude</span>
                      <input
                        value={form.latitude}
                        onChange={(e) => updateField('latitude', e.target.value)}
                        required
                        placeholder="-22.57"
                      />
                    </label>
                    <label className="ex-field">
                      <span>Longitude</span>
                      <input
                        value={form.longitude}
                        onChange={(e) => updateField('longitude', e.target.value)}
                        required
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
                    {submitting ? 'Saving…' : editingId != null ? 'Save feature' : 'Create feature'}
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
