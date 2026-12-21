import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, common, Field, Notice, Screen, SignInRequired } from '../components/ui';
import { shop, type AddressInput } from '../lib/api';
import { useData } from '../lib/use-data';
import { useSession } from '../lib/session';

const fields: { key: keyof AddressInput; label: string; keyboardType?: 'phone-pad' | 'number-pad' }[] = [
  { key: 'recipientName', label: 'Nama penerima' },
  { key: 'recipientPhone', label: 'Nomor telepon penerima', keyboardType: 'phone-pad' },
  { key: 'fullAddress', label: 'Alamat lengkap' },
  { key: 'city', label: 'Kota / kabupaten' },
  { key: 'province', label: 'Provinsi' },
  { key: 'postalCode', label: 'Kode pos', keyboardType: 'number-pad' },
  { key: 'notes', label: 'Catatan (opsional)' },
];
const empty: AddressInput = { recipientName: '', recipientPhone: '', fullAddress: '', city: '', province: '', postalCode: '', notes: '' };

export default function AddressScreen() {
  const { tokens, ready } = useSession();
  const addresses = useData(shop.addresses, !!tokens);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const valid = fields.every(({ key }) => key === 'notes' || !!form[key].trim());
  const reload = addresses.reload;
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  async function save() {
    if (busy || !valid) return;
    setBusy(true);
    try {
      await shop.addAddress(form);
      setForm(empty);
      setMessage('Alamat tersimpan.');
      await addresses.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Alamat gagal disimpan.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Alamat pengiriman">
      {!ready ? <Notice loading /> : !tokens ? <SignInRequired /> : (
        <>
          {addresses.error && <Notice message={addresses.error} retry={addresses.reload} />}
          {addresses.data?.map((address) => (
            <View key={address.addressId} style={common.card}>
              <Text style={common.label}>{address.recipientName}</Text>
              <Text style={common.body}>{address.address}</Text>
              <Text style={common.meta}>{address.city}, {address.province} {address.postalCode}</Text>
            </View>
          ))}
          <View style={common.card}>
            <Text style={common.title}>Tambah alamat</Text>
            {fields.map(({ key, label, keyboardType }) => (
              <Field key={key} label={label} keyboardType={keyboardType} value={form[key]} onChangeText={(value) => setForm({ ...form, [key]: value })} />
            ))}
            {message && <Text accessibilityLiveRegion="polite" style={common.meta}>{message}</Text>}
            <Button title={busy ? 'Menyimpan…' : 'Simpan alamat'} onPress={save} disabled={busy || !valid} />
          </View>
        </>
      )}
    </Screen>
  );
}
