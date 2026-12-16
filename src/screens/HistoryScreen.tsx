import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getSavedLocations } from '../services/backend';
import { LocationRecord, RootStackParamList } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Historico'>;

export function HistoryScreen({ navigation }: Props) {
  const [records, setRecords] = useState<LocationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRecords(await getSavedLocations());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o histórico.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRecords();
    }, [loadRecords]),
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Pressable accessibilityRole="button" onPress={() => navigation.goBack()}>
          <Text style={styles.back}>‹  Voltar</Text>
        </Pressable>
        <Text style={styles.eyebrow}>SEUS REGISTROS</Text>
        <Text style={styles.title}>Histórico de locais</Text>
        <Text style={styles.subtitle}>
          Municípios do IBGE associados às localizações salvas neste dispositivo.
        </Text>

        {loading ? (
          <ActivityIndicator color="#145B45" style={styles.loader} />
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
            <Text style={styles.emptyText}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadRecords()} style={styles.retry}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={records}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Ainda sem registros</Text>
                <Text style={styles.emptyText}>
                  Escolha um município e salve sua localização para começar o histórico.
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.card}>
                <View style={styles.cardHeading}>
                  <Text style={styles.municipality}>{item.municipalityName}</Text>
                  <Text style={styles.uf}>{item.stateUf}</Text>
                </View>
                <Text style={styles.code}>Código IBGE {item.municipalityId}</Text>
                <Text style={styles.coordinates}>
                  {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                </Text>
                <Text style={styles.date}>
                  {new Date(item.createdAt).toLocaleString('pt-BR')}
                </Text>
              </View>
            )}
            showsVerticalScrollIndicator={false}
            style={styles.list}
          />
        )}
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
  back: {
    color: '#145B45',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 24,
  },
  eyebrow: {
    color: '#5E7669',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
  },
  title: {
    color: '#173C30',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 4,
  },
  subtitle: {
    color: '#65796D',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 22,
    marginTop: 8,
  },
  loader: {
    marginTop: 32,
  },
  list: {
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E4EAE4',
    borderRadius: 15,
    borderWidth: 1,
    marginBottom: 10,
    padding: 16,
  },
  cardHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  municipality: {
    color: '#203D30',
    fontSize: 16,
    fontWeight: '700',
  },
  uf: {
    backgroundColor: '#E7F0E9',
    borderRadius: 12,
    color: '#145B45',
    fontSize: 11,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  code: {
    color: '#74857A',
    fontSize: 11,
    marginTop: 7,
  },
  coordinates: {
    color: '#315244',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    marginTop: 12,
  },
  date: {
    color: '#86948B',
    fontSize: 11,
    marginTop: 5,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#E4EAE4',
    borderRadius: 15,
    borderWidth: 1,
    marginTop: 8,
    padding: 22,
  },
  emptyTitle: {
    color: '#203D30',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: '#718177',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: 'center',
  },
  retry: {
    backgroundColor: '#145B45',
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
