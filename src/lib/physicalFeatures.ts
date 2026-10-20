import { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl } from './explore';

export { NAMIBIA_REGIONS, toDisplayMediaUrl, toRelativeMediaUrl };

export const MAX_DESCRIPTION_WORDS = 1000;
export const MAX_PHYSICAL_IMAGES = 7;

export type PhysicalFeature = {
  id: number;
  region: string;
  title: string;
  description: string;
  longitude: number;
  latitude: number;
  geological_age: string | null;
  climate: string | null;
  conservation: string | null;
  width: number | null;
  height: number | null;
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

export type PhysicalFeatureFormState = {
  id: number | null;
  region: string;
  title: string;
  description: string;
  latitude: string;
  longitude: string;
  geological_age: string;
  climate: string;
  conservation: string;
  width: string;
  height: string;
  images: string[];
};

export function emptyPhysicalFeatureForm(): PhysicalFeatureFormState {
  return {
    id: null,
    region: 'khomas',
    title: '',
    description: '',
    latitude: '',
    longitude: '',
    geological_age: '',
    climate: '',
    conservation: '',
    width: '',
    height: '',
    images: [],
  };
}

export function countWords(text: string) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function featureToForm(feature: PhysicalFeature): PhysicalFeatureFormState {
  const images = (
    feature.images?.length
      ? feature.images
      : [
          feature.image1,
          feature.image2,
          feature.image3,
          feature.image4,
          feature.image5,
          feature.image6,
          feature.image7,
        ]
  )
    .filter((url): url is string => Boolean(url))
    .map(toRelativeMediaUrl);

  return {
    id: feature.id,
    region: feature.region,
    title: feature.title,
    description: feature.description || '',
    latitude: String(feature.latitude ?? ''),
    longitude: String(feature.longitude ?? ''),
    geological_age: feature.geological_age || '',
    climate: feature.climate || '',
    conservation: feature.conservation || '',
    width: feature.width != null ? String(feature.width) : '',
    height: feature.height != null ? String(feature.height) : '',
    images: images.slice(0, MAX_PHYSICAL_IMAGES),
  };
}

export function formToPayload(form: PhysicalFeatureFormState) {
  const images = form.images
    .map(toRelativeMediaUrl)
    .filter(Boolean)
    .slice(0, MAX_PHYSICAL_IMAGES);

  return {
    region: form.region,
    title: form.title.trim(),
    description: form.description.trim(),
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    geological_age: form.geological_age.trim() || null,
    climate: form.climate.trim() || null,
    conservation: form.conservation.trim() || null,
    width: form.width.trim() === '' ? null : Number(form.width),
    height: form.height.trim() === '' ? null : Number(form.height),
    images,
  };
}
