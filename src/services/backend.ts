import { LocationRecord } from '../types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3333';

type CreateLocationInput = Pick<
  LocationRecord,
  'latitude' | 'longitude' | 'municipalityId' | 'municipalityName' | 'stateUf'
>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    throw new Error(body?.error ?? `Servidor indisponível (HTTP ${response.status}).`);
  }

  return (await response.json()) as T;
}

export async function saveLocation(input: CreateLocationInput): Promise<LocationRecord> {
  const result = await request<{ location: LocationRecord }>('/api/locations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return result.location;
}

export async function getSavedLocations(): Promise<LocationRecord[]> {
  const result = await request<{ items: LocationRecord[] }>('/api/locations');
  return result.items;
}
