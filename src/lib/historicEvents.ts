import { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl } from './explore';

export { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl };

export const MAX_HISTORIC_IMAGES = 7;
export const MAX_DESCRIPTION_WORDS = 1000;

export type HistoricEvent = {
  id: number;
  region: string;
  title: string;
  description: string;
  longitude: number;
  latitude: number;
  image1: string | null;
  image2: string | null;
  image3: string | null;
  image4: string | null;
  image5: string | null;
  image6: string | null;
  image7: string | null;
  images: string[];
  year: number;
  created_at?: string;
  updated_at?: string;
};

export type HistoricEventFormState = {
  id: number | null;
  region: string;
  title: string;
  description: string;
  images: string[];
  latitude: string;
  longitude: string;
  year: string;
};

export function emptyHistoricEventForm(): HistoricEventFormState {
  return {
    id: null,
    region: 'khomas',
    title: '',
    description: '',
    images: [],
    latitude: '',
    longitude: '',
    year: '',
  };
}

export function countWords(text: string) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function eventToForm(event: HistoricEvent): HistoricEventFormState {
  const images = (
    event.images?.length
      ? event.images
      : [
          event.image1,
          event.image2,
          event.image3,
          event.image4,
          event.image5,
          event.image6,
          event.image7,
        ]
  )
    .filter((url): url is string => Boolean(url))
    .map(toRelativeMediaUrl);

  return {
    id: event.id,
    region: event.region,
    title: event.title,
    description: event.description || '',
    images: images.slice(0, MAX_HISTORIC_IMAGES),
    latitude: String(event.latitude ?? ''),
    longitude: String(event.longitude ?? ''),
    year: String(event.year ?? ''),
  };
}

export function formToPayload(form: HistoricEventFormState) {
  const images = form.images
    .map(toRelativeMediaUrl)
    .filter(Boolean)
    .slice(0, MAX_HISTORIC_IMAGES);

  return {
    region: form.region,
    title: form.title.trim(),
    description: form.description.trim(),
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    year: Number(form.year),
    images,
  };
}
