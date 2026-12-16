import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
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
    if (!tracking || !currentLocation || !identifiedPlace || saving || identifying) return;
    setSaving(true);
    setMessage(null);

    try {
      const record: Omit<LocationRecord, 'id' | 'createdAt'> = {
        latitude: identifiedPlace.location.coords.latitude,
        longitude: identifiedPlace.location.coords.longitude,
        municipalityId: identifiedPlace.municipality.id,
        municipalityName: identifiedPlace.municipality.nome,
        stateUf: identifiedPlace.state.sigla,
      };
      await saveLocation(record);
      setMessage('Município e localização salvos no histórico.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o registro.');
    } finally {
      setSaving(false);
    }
  }

  const webUnsupported = Platform.OS === 'web';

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
          {identifiedPlace ? (
            <>
              <Text style={styles.municipalityName}>
                {identifiedPlace.municipality.nome}
              </Text>
              <Text style={styles.municipalityDetails}>
                {identifiedPlace.state.sigla} · Código IBGE {identifiedPlace.municipality.id}
              </Text>
            </>
          ) : (
            <Text style={styles.status}>
              {webUnsupported
                ? 'A identificação automática funciona no app Android ou iOS.'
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

        {webUnsupported && (
          <Text style={styles.notice}>
            A geocodificação reversa do Expo não está disponível na web.
          </Text>
        )}
        {loadingStates && <ActivityIndicator color="#145B45" style={styles.loader} />}
        {message && (
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={webUnsupported || loadingStates || states.length === 0 || startingTracking}
          onPress={tracking ? stopTracking : () => void startTracking()}
          style={[
            styles.trackingButton,
            tracking && styles.stopTrackingButton,
            (webUnsupported || loadingStates || states.length === 0 || startingTracking) &&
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

        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          disabled={!tracking || !currentLocation || !identifiedPlace || identifying || saving}
          onPress={handleSave}
          style={[
            styles.saveButton,
            (!tracking || !currentLocation || !identifiedPlace || identifying || saving) &&
              styles.disabledButton,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Salvar no histórico</Text>
          )}
        </Pressable>
        <Text style={styles.footer}>
          O app identifica o município pelo GPS; as coordenadas só são enviadas ao salvar.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: '#F6F7F2',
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
    color: '#173C30',
    fontSize: 28,
    fontWeight: '800',
  },
  historyButton: {
    backgroundColor: '#E5ECE6',
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  historyButtonText: {
    color: '#145B45',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionLabel: {
    color: '#50665A',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  placeCard: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E0E7E1',
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 88,
    justifyContent: 'center',
    padding: 16,
  },
  municipalityName: {
    color: '#203D30',
    fontSize: 20,
    fontWeight: '700',
  },
  municipalityDetails: {
    color: '#65796D',
    fontSize: 13,
    marginTop: 6,
  },
  status: {
    color: '#65796D',
    fontSize: 14,
  },
  notice: {
    color: '#8B3A2D',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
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
    backgroundColor: '#145B45',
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
    backgroundColor: '#E96F3A',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
  },
  disabledButton: {
    backgroundColor: '#9EAAA1',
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
    color: '#7A8A80',
    fontSize: 10,
    paddingVertical: 8,
    textAlign: 'center',
  },
});
