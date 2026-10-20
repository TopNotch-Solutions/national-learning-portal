import { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl } from './explore';

export { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl };

export const MAX_DESCRIPTION_WORDS = 1000;
export const MAX_CULTURE_IMAGES = 7;

export type CultureEntry = {
  id: number;
  region: string;
  cultural_group: string;
  description: string;
  longitude: number | null;
  latitude: number | null;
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

export type CultureFormState = {
  id: number | null;
  region: string;
  cultural_group: string;
  description: string;
  latitude: string;
  longitude: string;
  images: string[];
};

export function emptyCultureForm(): CultureFormState {
  return {
    id: null,
    region: 'khomas',
    cultural_group: '',
    description: '',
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

export function entryToForm(entry: CultureEntry): CultureFormState {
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

  return {
    id: entry.id,
    region: entry.region,
    cultural_group: entry.cultural_group,
    description: entry.description || '',
    latitude: entry.latitude != null ? String(entry.latitude) : '',
    longitude: entry.longitude != null ? String(entry.longitude) : '',
    images: images.slice(0, MAX_CULTURE_IMAGES),
  };
}

export function formToPayload(form: CultureFormState) {
  const images = form.images
    .map(toRelativeMediaUrl)
    .filter(Boolean)
    .slice(0, MAX_CULTURE_IMAGES);

  return {
    region: form.region,
    cultural_group: form.cultural_group.trim(),
    description: form.description.trim(),
    latitude: form.latitude.trim() === '' ? null : Number(form.latitude),
    longitude: form.longitude.trim() === '' ? null : Number(form.longitude),
    images,
  };
}
