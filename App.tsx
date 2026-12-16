import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { MunicipalitiesScreen } from './src/screens/MunicipalitiesScreen';
import { RootStackParamList } from './src/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Municipios" component={MunicipalitiesScreen} />
        <Stack.Screen name="Historico" component={HistoryScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
