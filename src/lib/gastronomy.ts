import { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl } from './explore';

export { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl };

export const MAX_TEXT_WORDS = 1000;
export const MAX_DESCRIPTION_WORDS = MAX_TEXT_WORDS;
export const MAX_GASTRONOMY_IMAGES = 7;

export const CLASSIFICATION_TYPES = [
  { id: 'dish', label: 'Dish' },
  { id: 'beverage', label: 'Beverage' },
  { id: 'snack', label: 'Snack' },
  { id: 'staple', label: 'Staple' },
  { id: 'condiment', label: 'Condiment' },
  { id: 'dessert', label: 'Dessert' },
  { id: 'other', label: 'Other' },
] as const;

export type ClassificationType = (typeof CLASSIFICATION_TYPES)[number]['id'];

export type GastronomyEntry = {
  id: number;
  region: string;
  title: string;
  description: string;
  classification_type: ClassificationType | string;
  ingredients: string | null;
  preparation: string | null;
  latitude: number | null;
  longitude: number | null;
  image1: string | null;
  image2: string | null;
  image3: string | null;
  image4: string | null;
  image5: string | null;
  image6: string | null;
  image7: string | null;
  images: string[];
  created_at?: string;
  updated_at?: string;
};

export type GastronomyFormState = {
  id: number | null;
  region: string;
  title: string;
  description: string;
  classification_type: ClassificationType;
  ingredients: string;
  preparation: string;
  latitude: string;
  longitude: string;
  images: string[];
};

export function emptyGastronomyForm(): GastronomyFormState {
  return {
    id: null,
    region: 'khomas',
    title: '',
    description: '',
    classification_type: 'dish',
    ingredients: '',
    preparation: '',
    latitude: '',
    longitude: '',
    images: [],
  };
}

export function countWords(text: string) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function entryToForm(entry: GastronomyEntry): GastronomyFormState {
  const images = (
    entry.images?.length
      ? entry.images
      : [
          entry.image1,
          entry.image2,
          entry.image3,
          entry.image4,
          entry.image5,
          entry.image6,
          entry.image7,
        ]
  )
    .filter((url): url is string => Boolean(url))
    .map(toRelativeMediaUrl);

  const classification = CLASSIFICATION_TYPES.some((c) => c.id === entry.classification_type)
    ? (entry.classification_type as ClassificationType)
    : 'other';

  return {
    id: entry.id,
    region: entry.region,
    title: entry.title,
    description: entry.description || '',
    classification_type: classification,
    ingredients: entry.ingredients || '',
    preparation: entry.preparation || '',
    latitude: entry.latitude != null ? String(entry.latitude) : '',
    longitude: entry.longitude != null ? String(entry.longitude) : '',
    images: images.slice(0, MAX_GASTRONOMY_IMAGES),
  };
}

export function formToPayload(form: GastronomyFormState) {
  const images = form.images
    .map(toRelativeMediaUrl)
    .filter(Boolean)
    .slice(0, MAX_GASTRONOMY_IMAGES);

  return {
    region: form.region,
    title: form.title.trim(),
    description: form.description.trim(),
    classification_type: form.classification_type,
    ingredients: form.ingredients.trim() || null,
    preparation: form.preparation.trim() || null,
    latitude: form.latitude.trim() === '' ? null : Number(form.latitude),
    longitude: form.longitude.trim() === '' ? null : Number(form.longitude),
    images,
  };
}

export function classificationLabel(type: string) {
  return CLASSIFICATION_TYPES.find((item) => item.id === type)?.label || type;
}
