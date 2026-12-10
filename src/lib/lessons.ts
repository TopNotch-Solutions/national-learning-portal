/**
 * Lesson modules (Read → Try → Check) as the API stores them, plus the flat
 * form state the editor works with. The API drops incomplete read cards and
 * questions silently, so validateLessonForm blocks the save instead — a
 * teacher should never lose a half-written card without being told.
 */

export type ReadCardKind = 'idea' | 'definition' | 'tip' | 'example' | 'formula';

export const READ_CARD_KINDS: { id: ReadCardKind; label: string; hint: string }[] = [
  { id: 'idea', label: 'Idea', hint: 'One idea, explained in a short paragraph.' },
  { id: 'definition', label: 'Definition', hint: 'A key term and what it means.' },
  { id: 'example', label: 'Worked example', hint: 'A problem solved step by step.' },
  { id: 'formula', label: 'Formula', hint: 'A formula and what each symbol means.' },
  { id: 'tip', label: 'Tip', hint: 'Exam advice or a common mistake to avoid.' },
];

/** Illustrations the mobile app can draw above an idea card (VisualId in the app). */
export const READ_VISUALS: { id: string; label: string }[] = [
  { id: 'PARTICLE_SOLID', label: 'Particles in a solid' },
  { id: 'PARTICLE_LIQUID', label: 'Particles in a liquid' },
  { id: 'PARTICLE_GAS', label: 'Particles in a gas' },
  { id: 'STATE_CHANGE_ARROWS', label: 'State change arrows' },
  { id: 'THERMOMETER_FIXED_POINTS', label: 'Thermometer fixed points' },
];

export type ReadCard =
  | { kind: 'idea'; heading: string; body: string; visual?: string }
  | { kind: 'definition'; term: string; meaning: string; inOtherWords?: string }
  | { kind: 'tip'; heading: string; body: string }
  | { kind: 'example'; problem: string; given: string[]; steps: string[]; answer: string }
  | {
      kind: 'formula';
      name: string;
      formula: string;
      where: { symbol: string; meaning: string; unit: string }[];
    };

export type CheckQuestion =
  | {
      id: string;
      kind?: 'choice';
      question: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  | {
      id: string;
      kind: 'sort';
      question: string;
      groups: { id: string; label: string }[];
      items: { id: string; label: string; groupId: string; hint?: string }[];
      explanation: string;
    };

export type CheckKind = 'choice' | 'sort';

export const CHECK_KINDS: { id: CheckKind; label: string; hint: string }[] = [
  { id: 'choice', label: 'Multiple choice', hint: 'Learners pick one answer.' },
  {
    id: 'sort',
    label: 'Sort into groups',
    hint: 'Learners place every item in its group, then check. Nothing is marked until they submit.',
  },
];

export type LabSpec = {
  labId: string;
  title: string;
  brief: string;
  goal: string;
  xp: number;
  params?: Record<string, unknown>;
};

export type LessonStatus = 'draft' | 'published';

export type LessonModule = {
  id: number;
  public_id: string;
  grade_id: string;
  subject_id: string;
  subject_label: string;
  unit_id: string;
  unit_number: number;
  unit_title: string;
  unit_summary: string;
  lesson_order: number;
  title: string;
  objective: string;
  duration_minutes: number;
  read: ReadCard[];
  check: CheckQuestion[];
  lab: LabSpec | null;
  read_xp: number;
  check_xp: number;
  status: LessonStatus;
  author: string | null;
  updated_at: string;
};

export type LabCatalogEntry = {
  id: string;
  kind: 'simulation' | 'template';
  name: string;
  description: string;
  subjects: string[] | null;
  exampleParams: Record<string, unknown>;
};

export type TeacherLessonAssignment = {
  grade_id: string;
  subject_id: string;
  subject_label: string;
  grade_label: string;
};

// --- Form state --------------------------------------------------------------

let keySeed = 0;
export function newKey() {
  keySeed += 1;
  return `k${Date.now().toString(36)}${keySeed}`;
}

/** Every read-card field in one flat shape, so switching kind keeps the typing. */
export type ReadCardForm = {
  key: string;
  kind: ReadCardKind;
  heading: string;
  body: string;
  visual: string;
  term: string;
  meaning: string;
  inOtherWords: string;
  name: string;
  formula: string;
  /** One symbol per line: "v | speed | m/s" */
  where: string;
  problem: string;
  /** One per line. */
  given: string;
  /** One per line. */
  steps: string;
  answer: string;
};

export type SortGroupForm = { key: string; label: string };
export type SortItemForm = { key: string; label: string; groupKey: string; hint: string };

/** Every question field in one flat shape, so switching kind keeps the typing. */
export type CheckForm = {
  key: string;
  kind: CheckKind;
  question: string;
  options: string[];
  correctIndex: number;
  groups: SortGroupForm[];
  items: SortItemForm[];
  explanation: string;
};

export type LabForm = {
  labId: string;
  title: string;
  brief: string;
  goal: string;
  xp: string;
};

export type LessonForm = {
  unit_number: string;
  unit_title: string;
  unit_summary: string;
  lesson_order: string;
  title: string;
  objective: string;
  duration_minutes: string;
  read: ReadCardForm[];
  check: CheckForm[];
  lab: LabForm;
  read_xp: string;
  check_xp: string;
};

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 4;

export function emptyReadCard(kind: ReadCardKind = 'idea'): ReadCardForm {
  return {
    key: newKey(),
    kind,
    heading: '',
    body: '',
    visual: '',
    term: '',
    meaning: '',
    inOtherWords: '',
    name: '',
    formula: '',
    where: '',
    problem: '',
    given: '',
    steps: '',
    answer: '',
  };
}

export function emptyCheck(kind: CheckKind = 'choice'): CheckForm {
  return {
    key: newKey(),
    kind,
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    groups: [
      { key: newKey(), label: '' },
      { key: newKey(), label: '' },
    ],
    items: [],
    explanation: '',
  };
}

export function emptyLab(): LabForm {
  return { labId: '', title: '', brief: '', goal: '', xp: '20' };
}

export function emptyLessonForm(): LessonForm {
  return {
    unit_number: '1',
    unit_title: '',
    unit_summary: '',
    lesson_order: '1',
    title: '',
    objective: '',
    duration_minutes: '8',
    read: [emptyReadCard()],
    check: [emptyCheck()],
    lab: emptyLab(),
    read_xp: '15',
    check_xp: '10',
  };
}

export function labFormFromCatalog(entry: LabCatalogEntry, current: LabForm): LabForm {
  return { ...current, labId: entry.id };
}

function lines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function readCardToForm(card: ReadCard): ReadCardForm {
  const form = emptyReadCard(card.kind);
  switch (card.kind) {
    case 'idea':
      return { ...form, heading: card.heading, body: card.body, visual: card.visual || '' };
    case 'tip':
      return { ...form, heading: card.heading, body: card.body };
    case 'definition':
      return { ...form, term: card.term, meaning: card.meaning, inOtherWords: card.inOtherWords || '' };
    case 'example':
      return {
        ...form,
        problem: card.problem,
        given: (card.given || []).join('\n'),
        steps: (card.steps || []).join('\n'),
        answer: card.answer,
      };
    case 'formula':
      return {
        ...form,
        name: card.name,
        formula: card.formula,
        where: (card.where || [])
          .map((w) => [w.symbol, w.meaning, w.unit].filter((part, i) => i < 2 || part).join(' | '))
          .join('\n'),
      };
  }
}

function labToForm(lab: LabSpec | null): LabForm {
  if (!lab) return emptyLab();
  return {
    labId: lab.labId,
    title: lab.title,
    brief: lab.brief,
    goal: lab.goal,
    xp: String(lab.xp ?? 20),
  };
}

function checkToForm(question: CheckQuestion): CheckForm {
  const form = emptyCheck(question.kind === 'sort' ? 'sort' : 'choice');
  if (question.kind === 'sort') {
    const keyByGroupId = new Map<string, string>();
    const groups = question.groups.map((group) => {
      const key = newKey();
      keyByGroupId.set(group.id, key);
      return { key, label: group.label };
    });
    const items = question.items.map((item) => ({
      key: newKey(),
      label: item.label,
      groupKey: keyByGroupId.get(item.groupId) || '',
      hint: item.hint || '',
    }));
    return { ...form, question: question.question, groups, items, explanation: question.explanation };
  }
  return {
    ...form,
    question: question.question,
    options: [...question.options, '', '', '', ''].slice(0, Math.max(MAX_OPTIONS, question.options.length)),
    correctIndex: question.correctIndex,
    explanation: question.explanation,
  };
}

export function lessonToForm(lesson: LessonModule): LessonForm {
  return {
    unit_number: String(lesson.unit_number),
    unit_title: lesson.unit_title,
    unit_summary: lesson.unit_summary || '',
    lesson_order: String(lesson.lesson_order),
    title: lesson.title,
    objective: lesson.objective,
    duration_minutes: String(lesson.duration_minutes),
    read: lesson.read.length ? lesson.read.map(readCardToForm) : [emptyReadCard()],
    check: lesson.check.length ? lesson.check.map(checkToForm) : [emptyCheck()],
    lab: labToForm(lesson.lab),
    read_xp: String(lesson.read_xp),
    check_xp: String(lesson.check_xp),
  };
}

// --- Validation and payload ------------------------------------------------------

function readCardProblem(card: ReadCardForm): string | null {
  switch (card.kind) {
    case 'idea':
    case 'tip':
      if (!card.heading.trim()) return 'add a heading';
      if (!card.body.trim()) return 'add the text';
      return null;
    case 'definition':
      if (!card.term.trim()) return 'add the term';
      if (!card.meaning.trim()) return 'add the meaning';
      return null;
    case 'example':
      if (!card.problem.trim()) return 'add the problem';
      if (!card.answer.trim()) return 'add the answer';
      return null;
    case 'formula':
      if (!card.name.trim()) return 'add the formula name';
      if (!card.formula.trim()) return 'add the formula';
      if (lines(card.where).some((line) => line.split('|').length < 2)) {
        return 'write each symbol as "symbol | meaning | unit"';
      }
      return null;
  }
}

function sortProblem(groupsIn: SortGroupForm[], itemsIn: SortItemForm[]): string | null {
  const groups = groupsIn.filter((group) => group.label.trim());
  if (groups.length < 2 || groups.length > 4) return 'use 2 to 4 groups';
  if (groups.length !== groupsIn.length) return 'give every group a name, or remove it';
  const items = itemsIn.filter((item) => item.label.trim());
  if (items.length !== itemsIn.length) return 'give every item a name, or remove it';
  if (items.length < 3 || items.length > 12) return 'use 3 to 12 items';
  if (items.some((item) => !groups.some((group) => group.key === item.groupKey))) {
    return 'choose the right group for every item';
  }
  const empty = groups.find((group) => !items.some((item) => item.groupKey === group.key));
  if (empty) return `group "${empty.label.trim()}" has no items`;
  return null;
}

function checkProblem(question: CheckForm): string | null {
  if (!question.question.trim()) return 'add the question';
  if (question.kind === 'sort') {
    const problem = sortProblem(question.groups, question.items);
    if (problem) return problem;
  } else {
    const filled = question.options.filter((option) => option.trim());
    if (filled.length < MIN_OPTIONS) return `add at least ${MIN_OPTIONS} answer options`;
    if (!question.options[question.correctIndex]?.trim()) return 'mark a filled-in option as correct';
  }
  if (!question.explanation.trim()) return 'add an explanation learners see after answering';
  return null;
}

function labProblem(lab: LabForm): string | null {
  if (!lab.labId) return null;
  if (!lab.title.trim()) return 'add a title';
  if (!lab.goal.trim()) return 'add the goal learners must reach';
  return null;
}

/** First problem that would stop a save, phrased for the teacher, or null. */
export function validateLessonForm(form: LessonForm): string | null {
  if (!form.unit_title.trim()) return 'Give the unit a title.';
  if (!form.title.trim()) return 'Give the lesson a title.';
  if (!form.objective.trim()) return 'Add the objective — what learners can do after this lesson.';
  if (form.read.length === 0) return 'Add at least one read card.';
  for (const [index, card] of form.read.entries()) {
    const problem = readCardProblem(card);
    if (problem) return `Read card ${index + 1}: ${problem}.`;
  }
  const labIssue = labProblem(form.lab);
  if (labIssue) return `Lab: ${labIssue}.`;
  if (form.check.length === 0) return 'Add at least one check question.';
  for (const [index, question] of form.check.entries()) {
    const problem = checkProblem(question);
    if (problem) return `Question ${index + 1}: ${problem}.`;
  }
  return null;
}

function readCardToPayload(card: ReadCardForm): ReadCard {
  switch (card.kind) {
    case 'idea':
      return {
        kind: 'idea',
        heading: card.heading.trim(),
        body: card.body.trim(),
        ...(card.visual ? { visual: card.visual } : {}),
      };
    case 'tip':
      return { kind: 'tip', heading: card.heading.trim(), body: card.body.trim() };
    case 'definition':
      return {
        kind: 'definition',
        term: card.term.trim(),
        meaning: card.meaning.trim(),
        ...(card.inOtherWords.trim() ? { inOtherWords: card.inOtherWords.trim() } : {}),
      };
    case 'example':
      return {
        kind: 'example',
        problem: card.problem.trim(),
        given: lines(card.given),
        steps: lines(card.steps),
        answer: card.answer.trim(),
      };
    case 'formula':
      return {
        kind: 'formula',
        name: card.name.trim(),
        formula: card.formula.trim(),
        where: lines(card.where).map((line) => {
          const [symbol = '', meaning = '', unit = ''] = line.split('|').map((part) => part.trim());
          return { symbol, meaning, unit };
        }),
      };
  }
}

function slug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

/** Stable, unique ids from labels — the app keys groups and items by them. */
function uniqueIds<T extends { key: string; label: string }>(rows: T[], prefix: string) {
  const used = new Set<string>();
  const ids = new Map<string, string>();
  rows.forEach((row, index) => {
    let id = slug(row.label) || `${prefix}${index + 1}`;
    if (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    ids.set(row.key, id);
  });
  return ids;
}

function labToPayload(lab: LabForm): LabSpec | null {
  if (!lab.labId) return null;
  return {
    labId: lab.labId,
    title: lab.title.trim(),
    brief: lab.brief.trim(),
    goal: lab.goal.trim(),
    xp: Math.max(0, Number(lab.xp) || 0),
    params: {},
  };
}

function checkToPayload(question: CheckForm, index: number): CheckQuestion {
  const id = `q${index + 1}`;
  if (question.kind === 'sort') {
    const groupIds = uniqueIds(question.groups, 'g');
    const itemIds = uniqueIds(question.items, 'i');
    return {
      id,
      kind: 'sort',
      question: question.question.trim(),
      groups: question.groups.map((group) => ({
        id: groupIds.get(group.key) || '',
        label: group.label.trim(),
      })),
      items: question.items.map((item) => ({
        id: itemIds.get(item.key) || '',
        label: item.label.trim(),
        groupId: groupIds.get(item.groupKey) || '',
        ...(item.hint.trim() ? { hint: item.hint.trim() } : {}),
      })),
      explanation: question.explanation.trim(),
    };
  }
  // Drop blank option slots and move correctIndex with them.
  const kept = question.options
    .map((option, optionIndex) => ({ option: option.trim(), optionIndex }))
    .filter(({ option }) => option);
  return {
    id,
    kind: 'choice',
    question: question.question.trim(),
    options: kept.map(({ option }) => option),
    correctIndex: Math.max(
      0,
      kept.findIndex(({ optionIndex }) => optionIndex === question.correctIndex)
    ),
    explanation: question.explanation.trim(),
  };
}

export function lessonFormToPayload(form: LessonForm, status: LessonStatus) {
  return {
    unit_number: Number(form.unit_number) || 1,
    unit_title: form.unit_title.trim(),
    unit_summary: form.unit_summary.trim(),
    lesson_order: Number(form.lesson_order) || 1,
    title: form.title.trim(),
    objective: form.objective.trim(),
    duration_minutes: Number(form.duration_minutes) || 8,
    read: form.read.map(readCardToPayload),
    check: form.check.map(checkToPayload),
    lab: labToPayload(form.lab),
    read_xp: Math.max(0, Number(form.read_xp) || 0),
    check_xp: Math.max(0, Number(form.check_xp) || 0),
    status,
  };
}

/** Distinct units across a teacher's lessons, for the unit picker. */
export function unitsFromLessons(lessons: LessonModule[]) {
  const units = new Map<number, { number: number; title: string; summary: string; count: number }>();
  for (const lesson of lessons) {
    const existing = units.get(lesson.unit_number);
    if (existing) {
      existing.count += 1;
    } else {
      units.set(lesson.unit_number, {
        number: lesson.unit_number,
        title: lesson.unit_title,
        summary: lesson.unit_summary || '',
        count: 1,
      });
    }
  }
  return Array.from(units.values()).sort((a, b) => a.number - b.number);
}
