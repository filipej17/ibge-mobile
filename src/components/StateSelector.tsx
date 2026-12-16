import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { State } from '../types';

type Props = {
  states: State[];
  selectedUf: string | null;
  onSelect: (state: State) => void;
};

export function StateSelector({ states, selectedUf, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.list}
    >
      {states.map((state) => {
        const selected = state.sigla === selectedUf;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={state.id}
            onPress={() => onSelect(state)}
            style={[styles.chip, selected && styles.selectedChip]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>
              {state.sigla}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
    paddingVertical: 8,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: '#E8EEE9',
    borderRadius: 16,
    minWidth: 48,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  selectedChip: {
    backgroundColor: '#145B45',
  },
  label: {
    color: '#315244',
    fontSize: 13,
    fontWeight: '700',
  },
  selectedLabel: {
    color: '#FFFFFF',
  },
});
