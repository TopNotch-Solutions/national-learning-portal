import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiDelete, apiGet, apiUpload, fileUrl } from '../../lib/api';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import './TeacherMedia.css';
import ContentAssignmentBanner from './ContentAssignmentBanner';
import {
  type TopicItem,
  type UnitItem,
  type ImageItem,
  type VideoItem,
  confirmAction,
  confirmDelete,
  formatFileSize,
  fileNameFromPath,
  toastError,
  toastSuccess,
  unitOptionLabel,
} from './contentHelpers';
import { useTeacherAssignment } from './useTeacherAssignment';

type MediaModal = 'image' | 'video' | null;
type MediaTab = 'images' | 'videos';

export default function TeacherMediaPage() {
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
  const [images, setImages] = useState<ImageItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mediaUnitId, setMediaUnitId] = useState('');
  const [mediaTab, setMediaTab] = useState<MediaTab>('images');
  const [modal, setModal] = useState<MediaModal>(null);
  const [uploadUnitId, setUploadUnitId] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [videoInputKey, setVideoInputKey] = useState(0);
  const [imageLightbox, setImageLightbox] = useState<string | null>(null);

  const selectedUnit = units.find((u) => String(u.id) === mediaUnitId) || null;
  const uploadUnit = units.find((u) => String(u.id) === uploadUnitId) || null;

  const imagePreviewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : null),
    [imageFile]
  );
  const videoPreviewUrl = useMemo(
    () => (videoFile ? URL.createObjectURL(videoFile) : null),
    [videoFile]
  );

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  async function loadMedia(unitId: number) {
    setLoadingMedia(true);
    try {
      const [imageRows, videoRows] = await Promise.all([
        apiGet<ImageItem[]>(`/api/content/images?unit_id=${unitId}`, true),
        apiGet<VideoItem[]>(`/api/content/videos?unit_id=${unitId}`, true),
      ]);
      setImages(imageRows);
      setVideos(videoRows);
    } catch (err) {
      setImages([]);
      setVideos([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load media');
    } finally {
      setLoadingMedia(false);
    }
  }

  async function loadAllUnits(topicRows: TopicItem[], preferredId?: number | null) {
    if (!topicRows.length) {
      setUnits([]);
      setMediaUnitId('');
      setImages([]);
      setVideos([]);
      return;
    }

    setLoadingUnits(true);
    try {
      const lists = await Promise.all(
        topicRows.map(async (topic) => {
          const rows = await apiGet<UnitItem[]>(
            `/api/content/units?topic_id=${topic.id}`,
            true
          ).catch(() => [] as UnitItem[]);
          return rows.map((unit) => ({
            ...unit,
            topic_name: unit.topic_name || topic.topic,
          }));
        })
      );
      const rows = lists.flat();
      setUnits(rows);
      const nextId =
        preferredId && rows.some((r) => r.id === preferredId)
          ? preferredId
          : mediaUnitId && rows.some((r) => String(r.id) === mediaUnitId)
            ? Number(mediaUnitId)
            : rows[0]?.id ?? null;
      if (nextId) {
        setMediaUnitId(String(nextId));
        await loadMedia(nextId);
      } else {
        setMediaUnitId('');
        setImages([]);
        setVideos([]);
      }
    } catch (err) {
      setUnits([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load units');
    } finally {
      setLoadingUnits(false);
    }
  }

  async function loadTopics(gradeId: number) {
    setLoadingTopics(true);
    try {
      const rows = await apiGet<TopicItem[]>(
        `/api/content/topics?grade_id=${gradeId}`,
        true
      );
      setTopics(rows);
      await loadAllUnits(rows);
    } catch (err) {
      setTopics([]);
      setUnits([]);
      await toastError(err instanceof Error ? err.message : 'Unable to load topics');
    } finally {
      setLoadingTopics(false);
    }
  }

  useEffect(() => {
    if (selectedGradeId == null) {
      setTopics([]);
      setUnits([]);
      setImages([]);
      setVideos([]);
      setMediaUnitId('');
      return;
    }
    void loadTopics(selectedGradeId);
  }, [selectedGradeId]);

  function chooseMediaUnit(unitIdValue: string) {
    setMediaUnitId(unitIdValue);
    const id = Number(unitIdValue);
    if (Number.isFinite(id) && id > 0) {
      void loadMedia(id);
    } else {
      setImages([]);
      setVideos([]);
    }
  }

  function openUploadModal(type: 'image' | 'video') {
    if (units.length === 0) {
      void toastError('Create a unit first.');
      return;
    }
    setUploadUnitId(mediaUnitId || String(units[0]?.id || ''));
    setImageFile(null);
    setVideoFile(null);
    setImageInputKey((key) => key + 1);
    setVideoInputKey((key) => key + 1);
    setModal(type);
  }

  function closeModal() {
    setModal(null);
    setImageFile(null);
    setVideoFile(null);
    setImageInputKey((key) => key + 1);
    setVideoInputKey((key) => key + 1);
  }

  async function handleUploadImage(event: FormEvent) {
    event.preventDefault();
    const unitId = Number(uploadUnitId);
    if (!Number.isFinite(unitId) || unitId < 1 || !imageFile) {
      await toastError('Select a unit and choose an image file.');
      return;
    }

    const unitLabel = uploadUnit
      ? unitOptionLabel(uploadUnit, units)
      : `Unit #${unitId}`;

    const ok = await confirmAction(
      'Upload image?',
      `Attach “${imageFile.name}” to ${unitLabel}?`,
      'Yes, upload'
    );
    if (!ok) return;

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('unit_id', String(unitId));
      formData.append('file', imageFile);
      await apiUpload('/api/content/images', formData, true);
      setMediaUnitId(String(unitId));
      closeModal();
      await loadMedia(unitId);
      await loadAllUnits(topics, unitId);
      await toastSuccess('Image uploaded');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to upload image');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteImage(image: ImageItem) {
    const ok = await confirmDelete('Delete image?', 'Remove this image from the unit?');
    if (!ok) return;

    setBusy(true);
    try {
      await apiDelete(`/api/content/images/${image.id}`, true);
      const unitId = image.unit_id || Number(mediaUnitId);
      if (unitId) await loadMedia(unitId);
      await loadAllUnits(topics, unitId || null);
      await toastSuccess('Image deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete image');
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadVideo(event: FormEvent) {
    event.preventDefault();
    const unitId = Number(uploadUnitId);
    if (!Number.isFinite(unitId) || unitId < 1 || !videoFile) {
      await toastError('Select a unit and choose a video file.');
      return;
    }

    const unitLabel = uploadUnit
      ? unitOptionLabel(uploadUnit, units)
      : `Unit #${unitId}`;

    const ok = await confirmAction(
      'Upload video?',
      `Attach “${videoFile.name}” to ${unitLabel}?`,
      'Yes, upload'
    );
    if (!ok) return;

    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('unit_id', String(unitId));
      formData.append('file', videoFile);
      await apiUpload('/api/content/videos', formData, true);
      setMediaUnitId(String(unitId));
      closeModal();
      await loadMedia(unitId);
      await loadAllUnits(topics, unitId);
      await toastSuccess('Video uploaded');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to upload video');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteVideo(video: VideoItem) {
    const ok = await confirmDelete('Delete video?', 'Remove this video from the unit?');
    if (!ok) return;

    setBusy(true);
    try {
      await apiDelete(`/api/content/videos/${video.id}`, true);
      const unitId = video.unit_id || Number(mediaUnitId);
      if (unitId) await loadMedia(unitId);
      await loadAllUnits(topics, unitId || null);
      await toastSuccess('Video deleted');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to delete video');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="td-page media-page">
      <header className="td-header media-hero">
        <div>
          <div className="td-title-row">
            <h1>Images &amp; videos</h1>
            <span className="td-cycle">{year} Academic Cycle</span>
          </div>
          <p className="td-lede">
            Attach clear visuals to each unit so learners can see and hear the lesson.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher/units">
            Manage units
          </Link>
          <button
            className="td-btn ghost"
            type="button"
            disabled={!hasAssignment || units.length === 0}
            onClick={() => {
              setMediaTab('images');
              openUploadModal('image');
            }}
          >
            + Upload image
          </button>
          <button
            className="td-btn primary"
            type="button"
            disabled={!hasAssignment || units.length === 0}
            onClick={() => {
              setMediaTab('videos');
              openUploadModal('video');
            }}
          >
            + Upload video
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

      {!hasAssignment && (
        <section className="media-shell">
          <p className="td-empty">Ask an admin to assign your grade and subject first.</p>
        </section>
      )}

      {hasAssignment &&
        (loadingGrades || loadingTopics || loadingUnits) &&
        units.length === 0 && (
          <section className="media-shell">
            <p className="td-empty">Loading units…</p>
          </section>
        )}

      {hasAssignment && !loadingTopics && !loadingUnits && units.length === 0 && (
        <section className="media-shell media-empty-card">
          <p className="media-empty-title">No units yet</p>
          <p className="td-empty">
            Create a unit first, then attach images and videos to it.
          </p>
          <Link className="td-btn primary" to="/teacher/units">
            Manage units
          </Link>
        </section>
      )}

      {units.length > 0 && (
        <>
          <section className="media-stats" aria-label="Media counts">
            <article className="media-stat">
              <p className="media-stat-label">Images</p>
              <p className="media-stat-value">{loadingMedia ? '—' : String(images.length)}</p>
            </article>
            <article className="media-stat">
              <p className="media-stat-label">Videos</p>
              <p className="media-stat-value">{loadingMedia ? '—' : String(videos.length)}</p>
            </article>
            <article className="media-stat media-stat-wide">
              <p className="media-stat-label">Current unit</p>
              <p className="media-stat-copy">
                {selectedUnit ? unitOptionLabel(selectedUnit, units) : 'Select a unit'}
              </p>
            </article>
          </section>

          <section className="media-shell">
            <div className="media-toolbar">
              <div className="field media-unit-field">
                <label htmlFor="filterMediaUnit">Unit</label>
                <select
                  id="filterMediaUnit"
                  value={mediaUnitId}
                  onChange={(e) => chooseMediaUnit(e.target.value)}
                  disabled={busy}
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unitOptionLabel(unit, units)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="media-tabs" role="tablist" aria-label="Media type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaTab === 'images'}
                  className={mediaTab === 'images' ? 'media-tab active' : 'media-tab'}
                  onClick={() => setMediaTab('images')}
                >
                  Images
                  <span className="media-tab-count">{images.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaTab === 'videos'}
                  className={mediaTab === 'videos' ? 'media-tab active' : 'media-tab'}
                  onClick={() => setMediaTab('videos')}
                >
                  Videos
                  <span className="media-tab-count">{videos.length}</span>
                </button>
              </div>

              <button
                className="td-btn primary"
                type="button"
                disabled={busy}
                onClick={() => openUploadModal(mediaTab === 'images' ? 'image' : 'video')}
              >
                {mediaTab === 'images' ? '+ Upload image' : '+ Upload video'}
              </button>
            </div>

            {loadingMedia && <p className="td-empty">Loading media…</p>}

            {!loadingMedia && mediaTab === 'images' && images.length === 0 && (
              <div className="media-empty-card">
                <p className="media-empty-title">No images on this unit</p>
                <p className="td-empty">Add a photo, diagram, or screenshot to support the lesson.</p>
                <button
                  className="td-btn primary"
                  type="button"
                  onClick={() => openUploadModal('image')}
                >
                  Upload image
                </button>
              </div>
            )}

            {!loadingMedia && mediaTab === 'images' && images.length > 0 && (
              <div className="td-table-wrap media-table-wrap">
                <table className="td-table media-table">
                  <thead>
                    <tr>
                      <th>Preview</th>
                      <th>File</th>
                      <th>Unit</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {images.map((image) => {
                      const src = fileUrl(image.imagepath);
                      return (
                        <tr key={image.id}>
                          <td>
                            {src ? (
                              <button
                                type="button"
                                className="media-thumb-btn"
                                onClick={() => setImageLightbox(src)}
                              >
                                <img
                                  src={src}
                                  alt={fileNameFromPath(image.imagepath)}
                                  className="media-thumb"
                                />
                              </button>
                            ) : (
                              <span className="td-muted">—</span>
                            )}
                          </td>
                          <td>
                            <p className="td-person-name">
                              {fileNameFromPath(image.imagepath)}
                            </p>
                          </td>
                          <td>
                            <span className="td-pill subject">
                              {selectedUnit
                                ? unitOptionLabel(selectedUnit, units)
                                : `Unit #${image.unit_id}`}
                            </span>
                          </td>
                          <td>
                            <div className="td-actions">
                              {src && (
                                <button
                                  type="button"
                                  className="td-icon-btn"
                                  onClick={() => setImageLightbox(src)}
                                >
                                  Preview
                                </button>
                              )}
                              <button
                                type="button"
                                className="td-icon-btn danger"
                                disabled={busy}
                                onClick={() => void handleDeleteImage(image)}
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

            {!loadingMedia && mediaTab === 'videos' && videos.length === 0 && (
              <div className="media-empty-card">
                <p className="media-empty-title">No videos on this unit</p>
                <p className="td-empty">Upload a short clip to demonstrate a concept or skill.</p>
                <button
                  className="td-btn primary"
                  type="button"
                  onClick={() => openUploadModal('video')}
                >
                  Upload video
                </button>
              </div>
            )}

            {!loadingMedia && mediaTab === 'videos' && videos.length > 0 && (
              <div className="td-table-wrap media-table-wrap">
                <table className="td-table media-table">
                  <thead>
                    <tr>
                      <th>Preview</th>
                      <th>File</th>
                      <th>Unit</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {videos.map((video) => {
                      const src = fileUrl(video.videopath);
                      return (
                        <tr key={video.id}>
                          <td>
                            {src ? (
                              <video
                                className="media-video-thumb"
                                controls
                                preload="metadata"
                                playsInline
                                src={src}
                              />
                            ) : (
                              <span className="td-muted">—</span>
                            )}
                          </td>
                          <td>
                            <p className="td-person-name">
                              {fileNameFromPath(video.videopath)}
                            </p>
                          </td>
                          <td>
                            <span className="td-pill subject">
                              {selectedUnit
                                ? unitOptionLabel(selectedUnit, units)
                                : `Unit #${video.unit_id}`}
                            </span>
                          </td>
                          <td>
                            <div className="td-actions">
                              <button
                                type="button"
                                className="td-icon-btn danger"
                                disabled={busy}
                                onClick={() => void handleDeleteVideo(video)}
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
        </>
      )}

      {modal === 'image' && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal media-upload-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="image-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">New image</p>
                <h2 id="image-modal-title">Upload image</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="content-modal-form" onSubmit={handleUploadImage}>
              <div className="field">
                <label htmlFor="imageUnit">Attach to unit</label>
                <select
                  id="imageUnit"
                  value={uploadUnitId}
                  onChange={(e) => setUploadUnitId(e.target.value)}
                  required
                  disabled={busy}
                >
                  <option value="">Select a unit</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unitOptionLabel(unit, units)}
                    </option>
                  ))}
                </select>
              </div>

              <label className="media-dropzone" htmlFor="imageFile">
                <input
                  key={imageInputKey}
                  id="imageFile"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  disabled={busy}
                  required
                />
                <span className="media-dropzone-title">
                  {imageFile ? 'Replace image' : 'Choose an image'}
                </span>
                <span className="media-dropzone-hint">JPEG, PNG, WebP, or GIF</span>
              </label>

              {imagePreviewUrl && imageFile && (
                <div className="media-preview-card">
                  <p className="media-preview-label">Preview</p>
                  <button
                    type="button"
                    className="media-preview-frame"
                    onClick={() => setImageLightbox(imagePreviewUrl)}
                  >
                    <img
                      src={imagePreviewUrl}
                      alt={imageFile.name}
                      className="content-thumb content-thumb-preview"
                    />
                  </button>
                  <p className="media-preview-meta">
                    {imageFile.name} · {formatFileSize(imageFile.size)}
                  </p>
                </div>
              )}

              <div className="content-modal-actions">
                <button
                  className="td-btn primary"
                  type="submit"
                  disabled={busy || !imageFile || !uploadUnitId}
                >
                  {busy ? 'Uploading…' : 'Upload image'}
                </button>
                <button className="td-btn ghost" type="button" onClick={closeModal}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === 'video' && (
        <div className="td-modal-backdrop" role="presentation" onClick={closeModal}>
          <div
            className="td-modal media-upload-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="td-modal-head">
              <div>
                <p className="td-chip-label">New video</p>
                <h2 id="video-modal-title">Upload video</h2>
              </div>
              <button type="button" className="td-btn ghost" onClick={closeModal}>
                Close
              </button>
            </div>

            <form className="content-modal-form" onSubmit={handleUploadVideo}>
              <div className="field">
                <label htmlFor="videoUnit">Attach to unit</label>
                <select
                  id="videoUnit"
                  value={uploadUnitId}
                  onChange={(e) => setUploadUnitId(e.target.value)}
                  required
                  disabled={busy}
                >
                  <option value="">Select a unit</option>
                  {units.map((unit) => (
                    <option key={`vid-${unit.id}`} value={unit.id}>
                      {unitOptionLabel(unit, units)}
                    </option>
                  ))}
                </select>
              </div>

              <label className="media-dropzone" htmlFor="videoFile">
                <input
                  key={videoInputKey}
                  id="videoFile"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska"
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  disabled={busy}
                  required
                />
                <span className="media-dropzone-title">
                  {videoFile ? 'Replace video' : 'Choose a video'}
                </span>
                <span className="media-dropzone-hint">MP4, WebM, MOV, AVI, or MKV</span>
              </label>

              {videoPreviewUrl && videoFile && (
                <div className="media-preview-card">
                  <p className="media-preview-label">Preview</p>
                  <div className="media-preview-frame media-preview-frame-video">
                    <video
                      className="content-video content-video-preview"
                      controls
                      preload="metadata"
                      src={videoPreviewUrl}
                    />
                  </div>
                  <p className="media-preview-meta">
                    {videoFile.name} · {formatFileSize(videoFile.size)}
                  </p>
                </div>
              )}

              <div className="content-modal-actions">
                <button
                  className="td-btn primary"
                  type="submit"
                  disabled={busy || !videoFile || !uploadUnitId}
                >
                  {busy ? 'Uploading…' : 'Upload video'}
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
