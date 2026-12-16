import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StateSelector } from '../components/StateSelector';
import { saveLocation } from '../services/backend';
import { getMunicipalities, getStates } from '../services/ibge';
import { Municipality, RootStackParamList, State } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Municipios'>;

export function MunicipalitiesScreen({ navigation }: Props) {
  const [states, setStates] = useState<State[]>([]);
  const [selectedState, setSelectedState] = useState<State | null>(null);
  const [municipalityResult, setMunicipalityResult] = useState<{
    stateUf: string;
    items: Municipality[];
  } | null>(null);
  const [municipalityError, setMunicipalityError] = useState<{
    stateUf: string;
    message: string;
  } | null>(null);
  const [selectedMunicipality, setSelectedMunicipality] =
    useState<Municipality | null>(null);
  const [search, setSearch] = useState('');
  const [loadingStates, setLoadingStates] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const municipalities = useMemo(
    () =>
      selectedState &&
      municipalityResult &&
      municipalityResult.stateUf === selectedState.sigla
        ? municipalityResult.items
        : [],
    [municipalityResult, selectedState],
  );
  const loadingMunicipalities = Boolean(
    selectedState &&
      municipalityResult?.stateUf !== selectedState.sigla &&
      municipalityError?.stateUf !== selectedState.sigla,
  );

  useEffect(() => {
    let active = true;
    getStates()
      .then((result) => {
        if (active) {
          setStates(result);
          setSelectedState(result.find((state) => state.sigla === 'SP') ?? result[0] ?? null);
        }
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Não foi possível carregar os estados.');
      })
      .finally(() => {
        if (active) setLoadingStates(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedState) return;
    let active = true;

    getMunicipalities(selectedState.sigla)
      .then((result) => {
        if (active) {
          setMunicipalityResult({ stateUf: selectedState.sigla, items: result });
          setMunicipalityError(null);
          setMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const errorMessage =
            error instanceof Error ? error.message : 'Não foi possível carregar os municípios.';
          setMunicipalityError({ stateUf: selectedState.sigla, message: errorMessage });
          setMessage(errorMessage);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedState]);

  const filteredMunicipalities = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    if (!term) return municipalities;
    return municipalities.filter((municipality) =>
      municipality.nome.toLocaleLowerCase('pt-BR').includes(term),
    );
  }, [municipalities, search]);

  async function handleSave() {
    if (!selectedState || !selectedMunicipality) return;
    setSaving(true);
    setMessage(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Permissão de localização negada. Ative-a nas configurações do dispositivo.');
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await saveLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        municipalityId: selectedMunicipality.id,
        municipalityName: selectedMunicipality.nome,
        stateUf: selectedState.sigla,
      });
      setMessage('Localização e município salvos no histórico.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível salvar o registro.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>DADOS OFICIAIS · IBGE</Text>
            <Text style={styles.title}>IBGE Perto</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Historico')}
            style={styles.historyButton}
          >
            <Text style={styles.historyButtonText}>Histórico</Text>
          </Pressable>
        </View>

        <View style={styles.intro}>
          <Text style={styles.introTitle}>Explore os municípios do Brasil</Text>
          <Text style={styles.introBody}>
            Escolha um estado e município. Ao salvar, sua localização atual será
            associada aos dados oficiais do IBGE.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>ESTADO</Text>
        {loadingStates ? (
          <ActivityIndicator color="#145B45" style={styles.loader} />
        ) : (
          <StateSelector
            states={states}
            selectedUf={selectedState?.sigla ?? null}
            onSelect={(state) => {
              setSelectedState(state);
              setSelectedMunicipality(null);
              setSearch('');
              setMunicipalityError(null);
              setMessage(null);
            }}
          />
        )}

        <View style={styles.listHeading}>
          <Text style={styles.sectionLabel}>MUNICÍPIOS</Text>
          {selectedState && (
            <Text style={styles.count}>{municipalities.length} no estado</Text>
          )}
        </View>
        <TextInput
          accessibilityLabel="Buscar município"
          onChangeText={setSearch}
          placeholder="Buscar município"
          placeholderTextColor="#7A8A80"
          style={styles.search}
          value={search}
        />

        {loadingMunicipalities ? (
          <ActivityIndicator color="#145B45" style={styles.loader} />
        ) : (
          <FlatList
            data={filteredMunicipalities}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {selectedState ? 'Nenhum município encontrado.' : 'Carregando estados...'}
              </Text>
            }
            renderItem={({ item }) => {
              const selected = item.id === selectedMunicipality?.id;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setSelectedMunicipality(item);
                    setMessage(null);
                  }}
                  style={[styles.municipality, selected && styles.selectedMunicipality]}
                >
                  <View>
                    <Text style={styles.municipalityName}>{item.nome}</Text>
                    <Text style={styles.municipalityId}>Código IBGE {item.id}</Text>
                  </View>
                  <Text style={styles.selectMark}>{selected ? '✓' : '＋'}</Text>
                </Pressable>
              );
            }}
            showsVerticalScrollIndicator={false}
            style={styles.list}
          />
        )}

        {message && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!selectedMunicipality || saving}
          onPress={handleSave}
          style={[
            styles.saveButton,
            (!selectedMunicipality || saving) && styles.disabledButton,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>
              {selectedMunicipality ? 'Salvar com minha localização' : 'Selecione um município'}
            </Text>
          )}
        </Pressable>
        <Text style={styles.privacyNote}>A localização só é acessada quando você toca em salvar.</Text>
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
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  eyebrow: {
    color: '#5E7669',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  title: {
    color: '#173C30',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 3,
  },
  historyButton: {
    backgroundColor: '#E5ECE6',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  historyButtonText: {
    color: '#145B45',
    fontSize: 13,
    fontWeight: '700',
  },
  intro: {
    backgroundColor: '#145B45',
    borderRadius: 18,
    marginBottom: 22,
    padding: 18,
  },
  introTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
  },
  introBody: {
    color: '#D5E6DC',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
  },
  sectionLabel: {
    color: '#50665A',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  loader: {
    margin: 20,
  },
  listHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  count: {
    color: '#75877D',
    fontSize: 12,
  },
  search: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E0E7E1',
    borderRadius: 12,
    borderWidth: 1,
    color: '#1C352B',
    fontSize: 14,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  list: {
    flex: 1,
    marginTop: 8,
  },
  municipality: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E7EBE6',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  selectedMunicipality: {
    backgroundColor: '#EDF5EF',
    borderColor: '#5F9E7C',
  },
  municipalityName: {
    color: '#203D30',
    fontSize: 14,
    fontWeight: '600',
  },
  municipalityId: {
    color: '#7A8A80',
    fontSize: 11,
    marginTop: 3,
  },
  selectMark: {
    color: '#287452',
    fontSize: 20,
    fontWeight: '600',
  },
  empty: {
    color: '#75877D',
    fontSize: 14,
    paddingVertical: 24,
    textAlign: 'center',
  },
  message: {
    color: '#145B45',
    fontSize: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#E96F3A',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 14,
  },
  disabledButton: {
    backgroundColor: '#9EAAA1',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  privacyNote: {
    color: '#7A8A80',
    fontSize: 10,
    paddingBottom: 8,
    paddingTop: 8,
    textAlign: 'center',
  },
});
