import { Alata_400Regular } from '@expo-google-fonts/alata';
import { KaiseiTokumin_700Bold } from '@expo-google-fonts/kaisei-tokumin';
import {
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import { ShipporiMinchoB1_800ExtraBold } from '@expo-google-fonts/shippori-mincho-b1/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider } from '../lib/session';
import { c } from '../components/ui';

export default function Layout() {
  const [loaded, error] = useFonts({
    Alata_400Regular,
    KaiseiTokumin_700Bold,
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    ShipporiMinchoB1_800ExtraBold,
  });
  if (!loaded && !error) return null;
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.page } }} />
    </SessionProvider>
  );
}
