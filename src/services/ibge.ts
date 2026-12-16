import { Municipality, State } from '../types';

const IBGE_API_URL = 'https://servicodados.ibge.gov.br/api/v1/localidades';

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`IBGE indisponível (HTTP ${response.status}). Tente novamente.`);
  }
  return (await response.json()) as T;
}

export function getStates(): Promise<State[]> {
  return getJson<State[]>(`${IBGE_API_URL}/estados?orderBy=nome`);
}

export function getMunicipalities(stateUf: string): Promise<Municipality[]> {
  return getJson<Municipality[]>(
    `${IBGE_API_URL}/estados/${encodeURIComponent(stateUf)}/municipios?orderBy=nome`,
  );
}
