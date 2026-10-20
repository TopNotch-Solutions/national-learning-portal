import { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl } from './explore';

export { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl };

export const MAX_DESCRIPTION_WORDS = 1000;
export const MAX_EVENT_IMAGES = 7;

export const ADMISSION_TYPES = [
  { id: 'free', label: 'Public / Free' },
  { id: 'paid', label: 'Paid' },
] as const;

export type AdmissionType = 'free' | 'paid';

export type EventEntry = {
  id: number;
  region: string;
  title: string;
  description: string;
  frequency: string | null;
  season: string | null;
  latitude: number | null;
  longitude: number | null;
  venue: string | null;
  admission_type: AdmissionType;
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

export type EventFormState = {
  id: number | null;
  region: string;
  title: string;
  description: string;
  frequency: string;
  season: string;
  latitude: string;
  longitude: string;
  venue: string;
  admission_type: AdmissionType;
  images: string[];
};

export function emptyEventForm(): EventFormState {
  return {
    id: null,
    region: 'khomas',
    title: '',
    description: '',
    frequency: '',
    season: '',
    latitude: '',
    longitude: '',
    venue: '',
    admission_type: 'free',
    images: [],
  };
}

export function countWords(text: string) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function entryToForm(entry: EventEntry): EventFormState {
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
    title: entry.title,
    description: entry.description || '',
    frequency: entry.frequency || '',
    season: entry.season || '',
    latitude: entry.latitude != null ? String(entry.latitude) : '',
    longitude: entry.longitude != null ? String(entry.longitude) : '',
    venue: entry.venue || '',
    admission_type: entry.admission_type === 'paid' ? 'paid' : 'free',
    images: images.slice(0, MAX_EVENT_IMAGES),
  };
}

export function formToPayload(form: EventFormState) {
  const images = form.images
    .map(toRelativeMediaUrl)
    .filter(Boolean)
    .slice(0, MAX_EVENT_IMAGES);

  return {
    region: form.region,
    title: form.title.trim(),
    description: form.description.trim(),
    frequency: form.frequency.trim() || null,
    season: form.season.trim() || null,
    latitude: form.latitude.trim() === '' ? null : Number(form.latitude),
    longitude: form.longitude.trim() === '' ? null : Number(form.longitude),
    venue: form.venue.trim() || null,
    admission_type: form.admission_type,
    images,
  };
}

export function admissionLabel(type: AdmissionType) {
  return ADMISSION_TYPES.find((item) => item.id === type)?.label || type;
}
