import { Redirect, router } from 'expo-router';
import { Text, View } from 'react-native';
import { Button, common, Notice, Screen } from '../components/ui';
import { shop, signOut } from '../lib/api';
import { useData } from '../lib/use-data';
import { useSession } from '../lib/session';

export default function Account() {
  const { tokens, ready } = useSession();
  const profile = useData(shop.profile, !!tokens);

  if (ready && !tokens) return <Redirect href="/login" />;

  return (
    <Screen title="Akun" tabs>
      {!ready ? <Notice loading /> : (
        <View style={common.card}>
          <Text style={common.title}>{(!profile.loading && profile.data?.name) || 'Akun Tokyo GO!'}</Text>
          {!profile.loading && profile.data?.phoneNumber && <Text style={common.meta}>{profile.data.phoneNumber}</Text>}
          {profile.error && <Text style={common.error}>{profile.error}</Text>}
          <Button title="Alamat pengiriman" outline onPress={() => router.push('/address')} icon="location-outline" />
          <Button title="Pesanan saya" outline onPress={() => router.navigate('/orders')} icon="receipt-outline" />
          <Button title="Keluar" onPress={() => { void signOut(); }} icon="log-out-outline" />
        </View>
      )}
    </Screen>
  );
}
