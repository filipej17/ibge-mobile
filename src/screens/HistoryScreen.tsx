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
        <Text style={styles.title}>Histórico de locais</Text>
        <Text style={styles.subtitle}>
          Municípios e localizações salvos.
        </Text>

        {loading ? (
          <ActivityIndicator color="#1D4ED8" style={styles.loader} />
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
                  Inicie o rastreamento para identificar e salvar seu município.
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
    backgroundColor: '#F6F9FF',
    flex: 1,
  },
  container: {
    flex: 1,
    padding: 20,
  },
  back: {
    color: '#1D4ED8',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 16,
  },
  title: {
    color: '#173B67',
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: '#687D91',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
    marginTop: 6,
  },
  loader: {
    marginTop: 32,
  },
  list: {
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE6F0',
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    padding: 14,
  },
  cardHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  municipality: {
    color: '#233B5D',
    fontSize: 15,
    fontWeight: '700',
  },
  uf: {
    backgroundColor: '#EAF2FF',
    borderRadius: 12,
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '800',
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  code: {
    color: '#73859A',
    fontSize: 11,
    marginTop: 7,
  },
  date: {
    color: '#8A99AA',
    fontSize: 11,
    marginTop: 5,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE6F0',
    borderRadius: 12,
    borderWidth: 1,
    padding: 18,
  },
  emptyTitle: {
    color: '#233B5D',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: '#687D91',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: 'center',
  },
  retry: {
    backgroundColor: '#1D4ED8',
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
