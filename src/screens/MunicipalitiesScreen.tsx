import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { saveLocation } from '../services/backend';
import { getMunicipalities, getStates } from '../services/ibge';
import { LocationRecord, Municipality, RootStackParamList, State } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Municipios'>;

type IdentifiedPlace = {
  municipality: Municipality;
  state: State;
  location: Location.LocationObject;
};

function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('pt-BR');
}

export function MunicipalitiesScreen({ navigation }: Props) {
  const [states, setStates] = useState<State[]>([]);
  const [loadingStates, setLoadingStates] = useState(true);
  const [webState, setWebState] = useState<State | null>(null);
  const [webMunicipality, setWebMunicipality] = useState<Municipality | null>(null);
  const [stateSearch, setStateSearch] = useState('');
  const [municipalitySearch, setMunicipalitySearch] = useState('');
  const [webMunicipalities, setWebMunicipalities] = useState<Municipality[]>([]);
  const [loadingWebMunicipalities, setLoadingWebMunicipalities] = useState(false);
  const [currentLocation, setCurrentLocation] =
    useState<Location.LocationObject | null>(null);
  const [identifiedPlace, setIdentifiedPlace] = useState<IdentifiedPlace | null>(null);
  const [tracking, setTracking] = useState(false);
  const [startingTracking, setStartingTracking] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const municipalitiesByState = useRef(new Map<string, Municipality[]>());
  const municipalityRequest = useRef(0);
  const trackingSession = useRef(0);
  const geocodingSession = useRef<number | null>(null);
  const screenIsMounted = useRef(true);

  useEffect(() => {
    screenIsMounted.current = true;
    return () => {
      screenIsMounted.current = false;
      trackingSession.current += 1;
      locationSubscription.current?.remove();
      locationSubscription.current = null;
      municipalityRequest.current += 1;
      geocodingSession.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getStates()
      .then((result) => {
        if (active) setStates(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(
            error instanceof Error ? error.message : 'Não foi possível carregar os estados do IBGE.',
          );
        }
      })
      .finally(() => {
        if (active) setLoadingStates(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function selectWebState(state: State | null) {
    const requestId = municipalityRequest.current + 1;
    municipalityRequest.current = requestId;
    setWebState(state);
    setWebMunicipality(null);
    setWebMunicipalities([]);
    setMunicipalitySearch('');
    setLoadingWebMunicipalities(false);
    setMessage(null);

    if (!state) return;

    const cachedMunicipalities = municipalitiesByState.current.get(state.sigla);
    if (cachedMunicipalities) {
      setWebMunicipalities(cachedMunicipalities);
      return;
    }

    setLoadingWebMunicipalities(true);
    void getMunicipalities(state.sigla)
      .then((result) => {
        municipalitiesByState.current.set(state.sigla, result);
        if (requestId === municipalityRequest.current) setWebMunicipalities(result);
      })
      .catch((error: unknown) => {
        if (requestId === municipalityRequest.current) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Não foi possível carregar os municípios do IBGE.',
          );
        }
      })
      .finally(() => {
        if (requestId === municipalityRequest.current) {
          setLoadingWebMunicipalities(false);
        }
      });
  }

  async function identifyMunicipality(
    location: Location.LocationObject,
    session: number,
  ) {
    if (
      Platform.OS === 'web' ||
      !screenIsMounted.current ||
      session !== trackingSession.current ||
      geocodingSession.current === session
    ) {
      return;
    }

    geocodingSession.current = session;
    setIdentifying(true);
    setIdentifiedPlace(null);
    setMessage(null);

    try {
      const addresses = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      if (!screenIsMounted.current || session !== trackingSession.current) return;

      const address = addresses[0];
      if (!address) throw new Error('Não foi possível identificar a localidade pela posição.');
      if (address.isoCountryCode && address.isoCountryCode.toUpperCase() !== 'BR') {
        throw new Error('A localização identificada não está no Brasil.');
      }

      const region = address.region ?? '';
      const state = states.find(
        (item) =>
          normalizeName(item.nome) === normalizeName(region) ||
          item.sigla === region.trim().toUpperCase(),
      );
      if (!state) throw new Error('Não foi possível identificar o estado pela localização.');

      let municipalities = municipalitiesByState.current.get(state.sigla);
      if (!municipalities) {
        municipalities = await getMunicipalities(state.sigla);
        municipalitiesByState.current.set(state.sigla, municipalities);
      }
      if (!screenIsMounted.current || session !== trackingSession.current) return;

      const addressNames = [address.city, address.subregion]
        .filter((name): name is string => Boolean(name))
        .map(normalizeName);
      const municipality = municipalities.find((item) =>
        addressNames.includes(normalizeName(item.nome)),
      );
      if (!municipality) {
        throw new Error('Não foi possível relacionar a localização a um município do IBGE.');
      }

      setIdentifiedPlace({ municipality, state, location });
    } catch (error) {
      if (screenIsMounted.current && session === trackingSession.current) {
        setIdentifiedPlace(null);
        setMessage(
          error instanceof Error ? error.message : 'Não foi possível identificar o município.',
        );
      }
    } finally {
      if (geocodingSession.current === session) geocodingSession.current = null;
      if (screenIsMounted.current && session === trackingSession.current) {
        setIdentifying(false);
      }
    }
  }

  function stopTracking() {
    trackingSession.current += 1;
    locationSubscription.current?.remove();
    locationSubscription.current = null;
    geocodingSession.current = null;
    setTracking(false);
    setCurrentLocation(null);
    setIdentifiedPlace(null);
    setIdentifying(false);
    setMessage(null);
  }

  async function startTracking() {
    if (tracking || startingTracking || loadingStates || states.length === 0) return;

    const session = trackingSession.current + 1;
    trackingSession.current = session;
    setStartingTracking(true);
    setCurrentLocation(null);
    setIdentifiedPlace(null);
    setMessage(null);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!screenIsMounted.current || session !== trackingSession.current) return;
      if (permission.status !== 'granted') {
        throw new Error('Permissão de localização negada. Ative-a nas configurações do dispositivo.');
      }

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 60000,
          distanceInterval: 500,
        },
        (location) => {
          if (!screenIsMounted.current || session !== trackingSession.current) return;
          setCurrentLocation(location);
          void identifyMunicipality(location, session);
        },
        (reason) => {
          if (screenIsMounted.current && session === trackingSession.current) {
            stopTracking();
            setMessage(`Erro no rastreamento: ${reason}`);
          }
        },
      );

      if (!screenIsMounted.current || session !== trackingSession.current) {
        subscription.remove();
        return;
      }
      locationSubscription.current = subscription;
      setTracking(true);
    } catch (error) {
      if (screenIsMounted.current && session === trackingSession.current) {
        setMessage(
          error instanceof Error ? error.message : 'Não foi possível iniciar o rastreamento.',
        );
      }
    } finally {
      if (screenIsMounted.current && session === trackingSession.current) {
        setStartingTracking(false);
      }
    }
  }

  async function handleSave() {
    const municipality = Platform.OS === 'web'
      ? webMunicipality
      : identifiedPlace?.municipality;
    const state = Platform.OS === 'web' ? webState : identifiedPlace?.state;
    const location = Platform.OS === 'web' ? currentLocation : identifiedPlace?.location;
    if (!tracking || !location || !municipality || !state || saving || identifying) return;
    setSaving(true);
    setMessage(null);

    try {
      const record: Omit<LocationRecord, 'id' | 'createdAt'> = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        municipalityId: municipality.id,
        municipalityName: municipality.nome,
        stateUf: state.sigla,
      };
      await saveLocation(record);
      setMessage('Município e localização salvos no histórico.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o registro.');
    } finally {
      setSaving(false);
    }
  }

  const isWeb = Platform.OS === 'web';
  const displayedPlace = isWeb
    ? webState && webMunicipality
      ? { state: webState, municipality: webMunicipality }
      : null
    : identifiedPlace;
  const canSave = Boolean(
    tracking &&
      currentLocation &&
      (isWeb ? webState && webMunicipality : identifiedPlace) &&
      !identifying &&
      !saving,
  );
  const filteredStates = states.filter((state) =>
    normalizeName(`${state.nome} ${state.sigla}`).includes(normalizeName(stateSearch)),
  );
  const filteredMunicipalities = webMunicipalities.filter((municipality) =>
    normalizeName(municipality.nome).includes(normalizeName(municipalitySearch)),
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>IBGE Perto</Text>
          <Pressable
            accessibilityRole="button"
            disabled={startingTracking}
            onPress={() => {
              stopTracking();
              navigation.navigate('Historico');
            }}
            style={styles.historyButton}
          >
            <Text style={styles.historyButtonText}>Histórico</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>Município onde você está</Text>
        <View style={styles.placeCard}>
          {displayedPlace ? (
            <>
              <Text style={styles.municipalityName}>
                {displayedPlace.municipality.nome}
              </Text>
              <Text style={styles.municipalityDetails}>
                {displayedPlace.state.sigla} · Código IBGE {displayedPlace.municipality.id}
              </Text>
            </>
          ) : (
            <Text style={styles.status}>
              {isWeb
                ? tracking && currentLocation
                  ? 'Localização recebida. Escolha o estado e o município.'
                  : tracking
                    ? 'Aguardando localização...'
                    : 'Inicie o rastreamento e escolha seu município.'
                : identifying
                  ? 'Identificando município...'
                  : tracking && currentLocation
                    ? 'Localização recebida; município não identificado.'
                    : tracking
                      ? 'Aguardando localização...'
                      : 'Inicie o rastreamento para identificar o município.'}
            </Text>
          )}
        </View>

        {isWeb && (
          <Text style={styles.notice}>
            Na web, a localização é obtida pelo navegador e o município é escolhido manualmente.
          </Text>
        )}
        {loadingStates && <ActivityIndicator color="#1D4ED8" style={styles.loader} />}
        {message && (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={loadingStates || states.length === 0 || startingTracking}
          onPress={tracking ? stopTracking : () => void startTracking()}
          style={[
            styles.trackingButton,
            tracking && styles.stopTrackingButton,
            (loadingStates || states.length === 0 || startingTracking) &&
              styles.disabledButton,
          ]}
        >
          {startingTracking ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {tracking ? 'Parar rastreamento' : 'Iniciar rastreamento'}
            </Text>
          )}
        </Pressable>

        {isWeb && (
          <View style={styles.webPicker}>
            <Text style={styles.pickerLabel}>Estado</Text>
            <TextInput
              accessibilityLabel="Buscar estado"
              onChangeText={(value) => {
                setStateSearch(value);
                selectWebState(null);
              }}
              placeholder="Digite o nome ou a sigla"
              style={styles.pickerInput}
              value={stateSearch}
            />
            {stateSearch.length > 0 && !webState && (
              <View style={styles.suggestions}>
                <ScrollView keyboardShouldPersistTaps="handled">
                  {filteredStates.slice(0, 8).map((state) => (
                    <Pressable
                      accessibilityRole="button"
                      key={state.id}
                      onPress={() => {
                        selectWebState(state);
                        setStateSearch(`${state.nome} (${state.sigla})`);
                      }}
                      style={styles.suggestion}
                    >
                      <Text style={styles.suggestionText}>
                        {state.nome} ({state.sigla})
                      </Text>
                    </Pressable>
                  ))}
                  {filteredStates.length === 0 && (
                    <Text style={styles.emptySuggestion}>Nenhum estado encontrado.</Text>
                  )}
                </ScrollView>
              </View>
            )}

            {webState && (
              <>
                <Text style={styles.pickerLabel}>Município</Text>
                <TextInput
                  accessibilityLabel="Buscar município"
                  editable={!loadingWebMunicipalities}
                  onChangeText={(value) => {
                    setMunicipalitySearch(value);
                    setWebMunicipality(null);
                  }}
                  placeholder={
                    loadingWebMunicipalities
                      ? 'Carregando municípios...'
                      : 'Digite o nome do município'
                  }
                  style={styles.pickerInput}
                  value={municipalitySearch}
                />
                {municipalitySearch.length > 0 && !webMunicipality && (
                  <View style={styles.suggestions}>
                    <ScrollView keyboardShouldPersistTaps="handled">
                      {filteredMunicipalities.slice(0, 8).map((municipality) => (
                        <Pressable
                          accessibilityRole="button"
                          key={municipality.id}
                          onPress={() => {
                            setWebMunicipality(municipality);
                            setMunicipalitySearch(municipality.nome);
                            setMessage(null);
                          }}
                          style={styles.suggestion}
                        >
                          <Text style={styles.suggestionText}>{municipality.nome}</Text>
                        </Pressable>
                      ))}
                      {filteredMunicipalities.length === 0 &&
                        !loadingWebMunicipalities && (
                          <Text style={styles.emptySuggestion}>
                            Nenhum município encontrado.
                          </Text>
                        )}
                    </ScrollView>
                  </View>
                )}
              </>
            )}
          </View>
        )}

        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={handleSave}
          style={[
            styles.saveButton,
            !canSave && styles.disabledButton,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Salvar no histórico</Text>
          )}
        </Pressable>
        <Text style={styles.footer}>
          A posição é obtida pelo dispositivo; as coordenadas só são enviadas ao salvar.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F6F9FF',
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 20,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  title: {
    color: '#173B67',
    fontSize: 28,
    fontWeight: '800',
  },
  historyButton: {
    backgroundColor: '#EAF2FF',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  historyButtonText: {
    color: '#1D4ED8',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionLabel: {
    color: '#52677E',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  placeCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE6F0',
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 88,
    justifyContent: 'center',
    padding: 16,
  },
  municipalityName: {
    color: '#233B5D',
    fontSize: 20,
    fontWeight: '700',
  },
  municipalityDetails: {
    color: '#687D91',
    fontSize: 13,
    marginTop: 6,
  },
  status: {
    color: '#687D91',
    fontSize: 14,
  },
  notice: {
    color: '#52677E',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  webPicker: {
    marginTop: 16,
  },
  pickerLabel: {
    color: '#52677E',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  pickerInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D7E2EE',
    borderRadius: 10,
    borderWidth: 1,
    color: '#233B5D',
    minHeight: 44,
    paddingHorizontal: 12,
  },
  suggestions: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D7E2EE',
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
    maxHeight: 160,
  },
  suggestion: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  suggestionText: {
    color: '#233B5D',
    fontSize: 13,
  },
  emptySuggestion: {
    color: '#687D91',
    fontSize: 13,
    padding: 12,
  },
  loader: {
    margin: 16,
  },
  message: {
    color: '#8B3A2D',
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
  trackingButton: {
    alignItems: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    marginTop: 16,
  },
  stopTrackingButton: {
    backgroundColor: '#8B3A2D',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#1D4ED8',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
  },
  disabledButton: {
    backgroundColor: '#A9B7C6',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  spacer: {
    flex: 1,
  },
  footer: {
    color: '#718398',
    fontSize: 10,
    paddingVertical: 8,
    textAlign: 'center',
  },
});
