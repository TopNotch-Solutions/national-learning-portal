import { type ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiGet, apiPost, apiPut } from '../../lib/api';
import {
  type CheckForm,
  type CheckKind,
  type SortGroupForm,
  type SortItemForm,
  type LabCatalogEntry,
  type LabForm,
  type LessonForm,
  type LessonModule,
  type LessonStatus,
  type ReadCardForm,
  type ReadCardKind,
  type TeacherLessonAssignment,
  CHECK_KINDS,
  MAX_OPTIONS,
  READ_CARD_KINDS,
  READ_VISUALS,
  emptyCheck,
  emptyLessonForm,
  emptyReadCard,
  labFormFromCatalog,
  lessonFormToPayload,
  lessonToForm,
  newKey,
  unitsFromLessons,
  validateLessonForm,
} from '../../lib/lessons';
import '../admin/ManageTeachers.css';
import './TeacherForms.css';
import './TeacherContent.css';
import './ManageQuizzes.css';
import './TeacherLessons.css';
import { confirmAction, toastError, toastSuccess } from './contentHelpers';

const NEW_UNIT = 'new';

function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export default function TeacherLessonEditorPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const editingId = lessonId ? Number(lessonId) : null;

  const [assignment, setAssignment] = useState<TeacherLessonAssignment | null>(null);
  const [labs, setLabs] = useState<LabCatalogEntry[]>([]);
  const [allLessons, setAllLessons] = useState<LessonModule[]>([]);
  const [existing, setExisting] = useState<LessonModule | null>(null);
  const [form, setForm] = useState<LessonForm>(emptyLessonForm);
  const [unitChoice, setUnitChoice] = useState<string>(NEW_UNIT);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [mine, lessons] = await Promise.all([
          apiGet<TeacherLessonAssignment>('/api/lessons/teacher/assignment', true),
          apiGet<LessonModule[]>('/api/lessons/teacher', true),
        ]);
        const catalog = await apiGet<{ labs: LabCatalogEntry[] }>(
          `/api/lessons/labs?subject_id=${encodeURIComponent(mine.subject_id)}`,
          false
        );
        if (!active) return;
        setAssignment(mine);
        setAllLessons(lessons);
        setLabs(catalog.labs);

        const units = unitsFromLessons(lessons);
        if (editingId != null) {
          const found = lessons.find((lesson) => lesson.id === editingId);
          if (!found) {
            setLoadError('This lesson was not found, or it belongs to another teacher.');
            return;
          }
          setExisting(found);
          setForm(lessonToForm(found));
          setUnitChoice(String(found.unit_number));
        } else if (units.length > 0) {
          // Default to adding the next lesson to the latest unit.
          const last = units[units.length - 1];
          setUnitChoice(String(last.number));
          setForm({
            ...emptyLessonForm(),
            unit_number: String(last.number),
            unit_title: last.title,
            unit_summary: last.summary,
            lesson_order: String(last.count + 1),
          });
        }
      } catch (err) {
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to load the editor');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editingId]);

  const units = unitsFromLessons(allLessons);
  const update = (patch: Partial<LessonForm>) => setForm((prev) => ({ ...prev, ...patch }));

  function chooseUnit(value: string) {
    setUnitChoice(value);
    if (value === NEW_UNIT) {
      const nextNumber = units.reduce((max, unit) => Math.max(max, unit.number), 0) + 1;
      update({ unit_number: String(nextNumber), unit_title: '', unit_summary: '', lesson_order: '1' });
      return;
    }
    const unit = units.find((item) => String(item.number) === value);
    if (!unit) return;
    update({
      unit_number: String(unit.number),
      unit_title: unit.title,
      unit_summary: unit.summary,
      lesson_order:
        existing && existing.unit_number === unit.number
          ? String(existing.lesson_order)
          : String(unit.count + 1),
    });
  }

  async function save(status: LessonStatus) {
    const problem = validateLessonForm(form);
    if (problem) {
      await toastError(problem);
      return;
    }
    if (status === 'published') {
      const ok = await confirmAction(
        'Publish lesson?',
        'Learners will get this lesson in the app on their next sync.',
        'Yes, publish'
      );
      if (!ok) return;
    }

    setBusy(true);
    try {
      const payload = lessonFormToPayload(form, status);
      if (existing) {
        await apiPut(`/api/lessons/teacher/${existing.id}`, payload, true);
      } else {
        await apiPost('/api/lessons/teacher', payload, true);
      }
      await toastSuccess(status === 'published' ? 'Lesson published' : 'Draft saved');
      navigate('/teacher/lessons');
    } catch (err) {
      await toastError(err instanceof Error ? err.message : 'Unable to save the lesson');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="td-page">
        <p className="td-empty">Loading the lesson editor…</p>
      </div>
    );
  }

  if (loadError || !assignment) {
    return (
      <div className="td-page">
        <p className="portal-message error">{loadError || 'Your assignment could not be loaded.'}</p>
        <Link className="td-btn ghost" to="/teacher/lessons">
          Back to lessons
        </Link>
      </div>
    );
  }

  const isPublished = existing?.status === 'published';

  return (
    <div className="td-page lesson-editor">
      <header className="td-header">
        <div>
          <div className="td-title-row">
            <h1>{existing ? 'Edit lesson' : 'New lesson'}</h1>
            <span className="td-cycle">
              {assignment.grade_label} · {assignment.subject_label}
            </span>
          </div>
          <p className="td-lede">
            Keep it to one sitting: a handful of short read cards, an optional lab, then two to
            five check questions.
          </p>
        </div>
        <div className="td-header-actions">
          <Link className="td-btn ghost" to="/teacher/lessons">
            Cancel
          </Link>
        </div>
      </header>

      {/* --------------------------------------------------------- BASICS */}
      <EditorSection step="1" title="Unit and lesson">
        <div className="lesson-grid">
          <div className="field">
            <label htmlFor="unitChoice">Unit</label>
            <select id="unitChoice" value={unitChoice} onChange={(e) => chooseUnit(e.target.value)}>
              {units.map((unit) => (
                <option key={unit.number} value={String(unit.number)}>
                  Unit {unit.number}: {unit.title}
                </option>
              ))}
              <option value={NEW_UNIT}>+ New unit</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="lessonOrder">Lesson number in unit</label>
            <input
              id="lessonOrder"
              type="number"
              min={1}
              value={form.lesson_order}
              onChange={(e) => update({ lesson_order: e.target.value })}
            />
          </div>
        </div>

        {unitChoice === NEW_UNIT && (
          <div className="lesson-grid">
            <div className="field">
              <label htmlFor="unitNumber">Unit number</label>
              <input
                id="unitNumber"
                type="number"
                min={1}
                value={form.unit_number}
                onChange={(e) => update({ unit_number: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="unitTitle">Unit title</label>
              <input
                id="unitTitle"
                value={form.unit_title}
                placeholder="e.g. Matter and the Particle Model"
                onChange={(e) => update({ unit_title: e.target.value })}
              />
            </div>
            <div className="field lesson-grid-full">
              <label htmlFor="unitSummary">Unit summary (optional)</label>
              <input
                id="unitSummary"
                value={form.unit_summary}
                placeholder="One line shown under the unit title in the app"
                onChange={(e) => update({ unit_summary: e.target.value })}
              />
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="lessonTitle">Lesson title</label>
          <input
            id="lessonTitle"
            value={form.title}
            placeholder="e.g. What is matter made of?"
            onChange={(e) => update({ title: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="objective">Objective</label>
          <input
            id="objective"
            value={form.objective}
            placeholder="After this lesson I can… (one sentence)"
            onChange={(e) => update({ objective: e.target.value })}
          />
          <p className="field-hint">Shown at the top of the lesson. Write it from the learner's side.</p>
        </div>
        <div className="lesson-grid lesson-grid-3">
          <div className="field">
            <label htmlFor="duration">Minutes</label>
            <input
              id="duration"
              type="number"
              min={3}
              value={form.duration_minutes}
              onChange={(e) => update({ duration_minutes: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="readXp">Read XP</label>
            <input
              id="readXp"
              type="number"
              min={0}
              value={form.read_xp}
              onChange={(e) => update({ read_xp: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="checkXp">Check XP</label>
            <input
              id="checkXp"
              type="number"
              min={0}
              value={form.check_xp}
              onChange={(e) => update({ check_xp: e.target.value })}
            />
          </div>
        </div>
      </EditorSection>

      {/* ----------------------------------------------------------- READ */}
      <EditorSection
        step="2"
        title="Read"
        hint="One idea per card. Learners see a single card per screen."
      >
        <div className="quiz-builder">
          {form.read.map((card, index) => (
            <ReadCardEditor
              key={card.key}
              card={card}
              index={index}
              total={form.read.length}
              onChange={(next) =>
                update({ read: form.read.map((item) => (item.key === card.key ? next : item)) })
              }
              onMove={(delta) => update({ read: move(form.read, index, delta) })}
              onRemove={() => update({ read: form.read.filter((item) => item.key !== card.key) })}
            />
          ))}
        </div>
        <button
          type="button"
          className="td-btn ghost"
          onClick={() => update({ read: [...form.read, emptyReadCard()] })}
        >
          + Add read card
        </button>
      </EditorSection>

      {/* ------------------------------------------------------------ LAB */}
      <EditorSection
        step="3"
        title="Try (optional lab)"
        hint="An interactive activity between reading and the check. Learners must reach the goal to continue."
      >
        <LabEditor lab={form.lab} labs={labs} onChange={(lab) => update({ lab })} />
      </EditorSection>

      {/* ---------------------------------------------------------- CHECK */}
      <EditorSection
        step="4"
        title="Check"
        hint="Multiple-choice or sort-into-groups questions. The explanation shows after each answer, right or wrong."
      >
        <div className="quiz-builder">
          {form.check.map((question, index) => (
            <CheckEditor
              key={question.key}
              question={question}
              index={index}
              total={form.check.length}
              onChange={(next) =>
                update({
                  check: form.check.map((item) => (item.key === question.key ? next : item)),
                })
              }
              onMove={(delta) => update({ check: move(form.check, index, delta) })}
              onRemove={() =>
                update({ check: form.check.filter((item) => item.key !== question.key) })
              }
            />
          ))}
        </div>
        <button
          type="button"
          className="td-btn ghost"
          onClick={() => update({ check: [...form.check, emptyCheck()] })}
        >
          + Add question
        </button>
      </EditorSection>

      <div className="lesson-save-bar">
        <p className="td-muted">
          {existing
            ? isPublished
              ? 'This lesson is live. Saving as draft removes it from the app.'
              : 'This lesson is a draft — learners cannot see it yet.'
            : 'Save a draft to keep working, or publish when it is ready.'}
        </p>
        <div className="td-header-actions">
          <button
            type="button"
            className="td-btn ghost"
            disabled={busy}
            onClick={() => void save('draft')}
          >
            {isPublished ? 'Unpublish (save as draft)' : 'Save draft'}
          </button>
          <button
            type="button"
            className="td-btn primary"
            disabled={busy}
            onClick={() => void save('published')}
          >
            {busy ? 'Saving…' : isPublished ? 'Save and keep published' : 'Publish'}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditorSection({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="content-panel lesson-section">
      <div className="lesson-section-head">
        <span className="lesson-step">{step}</span>
        <div>
          <h2>{title}</h2>
          {hint && <p className="td-muted">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function CardToolbar({
  label,
  index,
  total,
  onMove,
  onRemove,
  children,
}: {
  label: string;
  index: number;
  total: number;
  onMove: (delta: number) => void;
  onRemove: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="quiz-card-head">
      <h3>{label}</h3>
      {children}
      <div className="td-actions">
        <button
          type="button"
          className="td-icon-btn"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          aria-label={`Move ${label} up`}
        >
          ↑
        </button>
        <button
          type="button"
          className="td-icon-btn"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          aria-label={`Move ${label} down`}
        >
          ↓
        </button>
        <button
          type="button"
          className="td-icon-btn danger"
          disabled={total === 1}
          onClick={onRemove}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

function ReadCardEditor({
  card,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  card: ReadCardForm;
  index: number;
  total: number;
  onChange: (card: ReadCardForm) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const set = (patch: Partial<ReadCardForm>) => onChange({ ...card, ...patch });
  const id = (field: string) => `${card.key}-${field}`;
  const kindInfo = READ_CARD_KINDS.find((kind) => kind.id === card.kind);

  return (
    <article className="quiz-card">
      <CardToolbar label={`Card ${index + 1}`} index={index} total={total} onMove={onMove} onRemove={onRemove} />

      <div className="quiz-type-picker" role="radiogroup" aria-label="Card type">
        {READ_CARD_KINDS.map((kind) => (
          <button
            key={kind.id}
            type="button"
            role="radio"
            aria-checked={card.kind === kind.id}
            className={`quiz-type-btn${card.kind === kind.id ? ' active' : ''}`}
            onClick={() => set({ kind: kind.id as ReadCardKind })}
          >
            {kind.label}
          </button>
        ))}
      </div>
      {kindInfo && <p className="quiz-field-hint">{kindInfo.hint}</p>}

      {(card.kind === 'idea' || card.kind === 'tip') && (
        <>
          <div className="field">
            <label htmlFor={id('heading')}>Heading</label>
            <input id={id('heading')} value={card.heading} onChange={(e) => set({ heading: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={id('body')}>Text</label>
            <textarea id={id('body')} rows={4} value={card.body} onChange={(e) => set({ body: e.target.value })} />
          </div>
        </>
      )}

      {card.kind === 'idea' && (
        <div className="field">
          <label htmlFor={id('visual')}>Illustration (optional)</label>
          <select id={id('visual')} value={card.visual} onChange={(e) => set({ visual: e.target.value })}>
            <option value="">None</option>
            {READ_VISUALS.map((visual) => (
              <option key={visual.id} value={visual.id}>
                {visual.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {card.kind === 'definition' && (
        <>
          <div className="field">
            <label htmlFor={id('term')}>Term</label>
            <input id={id('term')} value={card.term} onChange={(e) => set({ term: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={id('meaning')}>Meaning</label>
            <textarea id={id('meaning')} rows={3} value={card.meaning} onChange={(e) => set({ meaning: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={id('other')}>In other words (optional)</label>
            <input
              id={id('other')}
              value={card.inOtherWords}
              placeholder="The same idea in everyday language"
              onChange={(e) => set({ inOtherWords: e.target.value })}
            />
          </div>
        </>
      )}

      {card.kind === 'example' && (
        <>
          <div className="field">
            <label htmlFor={id('problem')}>Problem</label>
            <textarea id={id('problem')} rows={3} value={card.problem} onChange={(e) => set({ problem: e.target.value })} />
          </div>
          <div className="lesson-grid">
            <div className="field">
              <label htmlFor={id('given')}>Given (one per line)</label>
              <textarea id={id('given')} rows={3} value={card.given} onChange={(e) => set({ given: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={id('steps')}>Steps (one per line)</label>
              <textarea id={id('steps')} rows={3} value={card.steps} onChange={(e) => set({ steps: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor={id('answer')}>Answer</label>
            <input id={id('answer')} value={card.answer} onChange={(e) => set({ answer: e.target.value })} />
          </div>
        </>
      )}

      {card.kind === 'formula' && (
        <>
          <div className="lesson-grid">
            <div className="field">
              <label htmlFor={id('name')}>Name</label>
              <input id={id('name')} value={card.name} placeholder="e.g. Density" onChange={(e) => set({ name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={id('formula')}>Formula</label>
              <input id={id('formula')} value={card.formula} placeholder="e.g. ρ = m / V" onChange={(e) => set({ formula: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor={id('where')}>Symbols (one per line: symbol | meaning | unit)</label>
            <textarea
              id={id('where')}
              rows={3}
              value={card.where}
              placeholder={'ρ | density | g/cm³\nm | mass | g'}
              onChange={(e) => set({ where: e.target.value })}
            />
          </div>
        </>
      )}
    </article>
  );
}

function CheckEditor({
  question,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  question: CheckForm;
  index: number;
  total: number;
  onChange: (question: CheckForm) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const set = (patch: Partial<CheckForm>) => onChange({ ...question, ...patch });
  const id = (field: string) => `${question.key}-${field}`;
  const kindInfo = CHECK_KINDS.find((kind) => kind.id === question.kind);

  return (
    <article className="quiz-card">
      <CardToolbar label={`Question ${index + 1}`} index={index} total={total} onMove={onMove} onRemove={onRemove} />

      <div className="quiz-type-picker" role="radiogroup" aria-label="Question type">
        {CHECK_KINDS.map((kind) => (
          <button
            key={kind.id}
            type="button"
            role="radio"
            aria-checked={question.kind === kind.id}
            className={`quiz-type-btn${question.kind === kind.id ? ' active' : ''}`}
            onClick={() => set({ kind: kind.id as CheckKind })}
          >
            {kind.label}
          </button>
        ))}
      </div>
      {kindInfo && <p className="quiz-field-hint">{kindInfo.hint}</p>}

      <div className="field">
        <label htmlFor={id('q')}>Question</label>
        <textarea
          id={id('q')}
          rows={2}
          value={question.question}
          placeholder={question.kind === 'sort' ? 'e.g. Sort each material into its state at room temperature.' : ''}
          onChange={(e) => set({ question: e.target.value })}
        />
      </div>

      {question.kind === 'sort' && (
        <SortEditor
          groups={question.groups}
          items={question.items}
          onChange={(patch) => set(patch)}
        />
      )}

      {question.kind === 'choice' && (
      <div className="quiz-options-list">
        {question.options.slice(0, MAX_OPTIONS).map((option, optionIndex) => (
          <div className="quiz-option-row" key={optionIndex}>
            <label className="quiz-correct">
              <input
                type="radio"
                name={id('correct')}
                checked={question.correctIndex === optionIndex}
                onChange={() => set({ correctIndex: optionIndex })}
              />
              Correct
            </label>
            <input
              type="text"
              value={option}
              aria-label={`Option ${String.fromCharCode(65 + optionIndex)}`}
              placeholder={`Option ${String.fromCharCode(65 + optionIndex)}${optionIndex >= 2 ? ' (optional)' : ''}`}
              onChange={(e) =>
                set({
                  options: question.options.map((item, i) => (i === optionIndex ? e.target.value : item)),
                })
              }
            />
            <span className="lesson-option-letter">{String.fromCharCode(65 + optionIndex)}</span>
          </div>
        ))}
      </div>
      )}
      <div className="field">
        <label htmlFor={id('exp')}>Explanation</label>
        <textarea
          id={id('exp')}
          rows={2}
          value={question.explanation}
          placeholder="Why the right answer is right"
          onChange={(e) => set({ explanation: e.target.value })}
        />
      </div>
    </article>
  );
}

function LabEditor({
  lab,
  labs,
  onChange,
}: {
  lab: LabForm;
  labs: LabCatalogEntry[];
  onChange: (lab: LabForm) => void;
}) {
  const set = (patch: Partial<LabForm>) => onChange({ ...lab, ...patch });
  const selected = labs.find((entry) => entry.id === lab.labId) || null;
  const unknown = lab.labId && !selected;

  return (
    <div className="quiz-builder">
      <div className="lab-picker">
        <button
          type="button"
          className={`lab-option${!lab.labId ? ' active' : ''}`}
          onClick={() => set({ labId: '' })}
        >
          <strong>No lab</strong>
          <span>Go straight from reading to the check.</span>
        </button>
        {labs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={`lab-option${lab.labId === entry.id ? ' active' : ''}`}
            onClick={() => onChange(labFormFromCatalog(entry, lab))}
          >
            <strong>
              {entry.name}
              <span className="lab-kind">{entry.kind === 'template' ? 'Template' : 'Simulation'}</span>
            </strong>
            <span>{entry.description}</span>
          </button>
        ))}
      </div>

      {unknown && (
        <p className="portal-message error">
          This lesson uses “{lab.labId}”, which is no longer available. Pick another lab or “No lab”.
        </p>
      )}

      {lab.labId && (
        <article className="quiz-card">
          <div className="lesson-grid">
            <div className="field">
              <label htmlFor="labTitle">Lab title</label>
              <input id="labTitle" value={lab.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="labXp">Lab XP</label>
              <input id="labXp" type="number" min={0} max={100} value={lab.xp} onChange={(e) => set({ xp: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="labBrief">Brief</label>
            <input
              id="labBrief"
              value={lab.brief}
              placeholder="One or two sentences: what the learner is about to do"
              onChange={(e) => set({ brief: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="labGoal">Goal</label>
            <input
              id="labGoal"
              value={lab.goal}
              placeholder="The one thing they must achieve, e.g. Melt, boil, then condense the water"
              onChange={(e) => set({ goal: e.target.value })}
            />
          </div>
        </article>
      )}
    </div>
  );
}

function SortEditor({
  groups,
  items,
  onChange,
}: {
  groups: SortGroupForm[];
  items: SortItemForm[];
  onChange: (patch: { groups?: SortGroupForm[]; items?: SortItemForm[] }) => void;
}) {
  const set = onChange;
  const lab = { groups, items };

  return (
    <div className="sort-editor">
      <div>
        <p className="td-chip-label">Groups (2 to 4)</p>
        <div className="quiz-options-list">
          {lab.groups.map((group, index) => (
            <div className="sort-row" key={group.key}>
              <input
                type="text"
                value={group.label}
                aria-label={`Group ${index + 1}`}
                placeholder={`Group ${index + 1}, e.g. ${['Solid', 'Liquid', 'Gas', 'Mixture'][index] || 'Group'}`}
                onChange={(e) =>
                  set({
                    groups: lab.groups.map((item) =>
                      item.key === group.key ? { ...item, label: e.target.value } : item
                    ),
                  })
                }
              />
              <button
                type="button"
                className="td-icon-btn danger"
                disabled={lab.groups.length <= 2}
                onClick={() =>
                  set({
                    groups: lab.groups.filter((item) => item.key !== group.key),
                    items: lab.items.map((item) =>
                      item.groupKey === group.key ? { ...item, groupKey: '' } : item
                    ),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        {lab.groups.length < 4 && (
          <button
            type="button"
            className="td-btn ghost"
            onClick={() => set({ groups: [...lab.groups, { key: newKey(), label: '' }] })}
          >
            + Add group
          </button>
        )}
      </div>

      <div>
        <p className="td-chip-label">Items to sort (3 to 12)</p>
        <div className="quiz-options-list">
          {lab.items.map((item, index) => (
            <div className="sort-row sort-item-row" key={item.key}>
              <input
                type="text"
                value={item.label}
                aria-label={`Item ${index + 1}`}
                placeholder="Item, e.g. Ice"
                onChange={(e) =>
                  set({
                    items: lab.items.map((row) =>
                      row.key === item.key ? { ...row, label: e.target.value } : row
                    ),
                  })
                }
              />
              <select
                value={item.groupKey}
                aria-label={`Group for item ${index + 1}`}
                onChange={(e) =>
                  set({
                    items: lab.items.map((row) =>
                      row.key === item.key ? { ...row, groupKey: e.target.value } : row
                    ),
                  })
                }
              >
                <option value="">Belongs in…</option>
                {lab.groups.map((group, groupIndex) => (
                  <option key={group.key} value={group.key}>
                    {group.label.trim() || `Group ${groupIndex + 1}`}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={item.hint}
                aria-label={`Hint for item ${index + 1}`}
                placeholder="Hint if placed wrong (optional)"
                onChange={(e) =>
                  set({
                    items: lab.items.map((row) =>
                      row.key === item.key ? { ...row, hint: e.target.value } : row
                    ),
                  })
                }
              />
              <button
                type="button"
                className="td-icon-btn danger"
                onClick={() => set({ items: lab.items.filter((row) => row.key !== item.key) })}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        {lab.items.length < 12 && (
          <button
            type="button"
            className="td-btn ghost"
            onClick={() =>
              set({ items: [...lab.items, { key: newKey(), label: '', groupKey: '', hint: '' }] })
            }
          >
            + Add item
          </button>
        )}
      </div>
    </div>
  );
}
