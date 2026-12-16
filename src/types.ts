export type RootStackParamList = {
  Municipios: undefined;
  Historico: undefined;
};

export type State = {
  id: number;
  sigla: string;
  nome: string;
};

export type Municipality = {
  id: number;
  nome: string;
};

export type LocationRecord = {
  id: number;
  latitude: number;
  longitude: number;
  municipalityId: number;
  municipalityName: string;
  stateUf: string;
  createdAt: string;
};
