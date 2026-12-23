import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, common, Field, Notice, Screen } from '../components/ui';
import { shop, signIn, signOut } from '../lib/api';
import { useData } from '../lib/use-data';
import { useSession } from '../lib/session';

type Stage = 'login' | 'register' | 'verify';

export default function Account() {
  const { returnTo, stage: initialStage } = useLocalSearchParams<{ returnTo?: string; stage?: string }>();
  const { tokens, ready } = useSession();
  const profile = useData(shop.profile, !!tokens);
  const [stage, setStage] = useState<Stage>(initialStage === 'register' ? 'register' : 'login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (stage === 'register') {
        await shop.requestOtp(phone.trim());
        setStage('verify');
      } else {
        if (stage === 'verify') {
          await shop.verifyOtp(phone.trim(), code.trim());
          await shop.register(name.trim(), phone.trim(), pin);
          setStage('login');
        }
        await signIn(phone.trim(), pin);
        setPin('');
        setCode('');
        if (returnTo && /^\/(cart|orders|product\/[\w-]+)$/.test(returnTo)) router.replace(returnTo as Href);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Akun" tabs={!returnTo}>
      {!ready ? <Notice loading /> : tokens ? (
        <View style={common.card}>
          <Text style={common.title}>{(!profile.loading && profile.data?.name) || 'Akun Tokyo GO!'}</Text>
          {!profile.loading && profile.data?.phoneNumber && <Text style={common.meta}>{profile.data.phoneNumber}</Text>}
          {profile.error && <Text style={common.error}>{profile.error}</Text>}
          <Button title="Alamat pengiriman" outline onPress={() => router.push('/address')} icon="location-outline" />
          <Button title="Pesanan saya" outline onPress={() => router.navigate('/orders')} icon="receipt-outline" />
          <Button title="Keluar" onPress={() => { void signOut(); }} icon="log-out-outline" />
        </View>
      ) : (
        <View style={common.card}>
          <Text style={common.title}>{stage === 'verify' ? 'Verifikasi nomor' : stage === 'register' ? 'Daftar Tokyo GO!' : 'Masuk Tokyo GO!'}</Text>
          {stage === 'verify' ? (
            <Field label={'Kode OTP untuk ' + phone} keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
          ) : (
            <>
              {stage === 'register' && <Field label="Nama" autoCapitalize="words" value={name} onChangeText={setName} />}
              <Field label="Nomor telepon" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
              <Field label="PIN 6 digit" secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} />
            </>
          )}
          {error ? <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text> : null}
          <Button
            title={busy ? 'Memproses…' : stage === 'verify' ? 'Verifikasi dan daftar' : stage === 'register' ? 'Kirim kode OTP' : 'Masuk'}
            disabled={busy || !phone.trim() || pin.length !== 6 || (stage === 'register' && !name.trim()) || (stage === 'verify' && code.length !== 6)}
            onPress={submit}
          />
          <Button
            title={stage === 'login' ? 'Buat akun' : stage === 'verify' ? 'Ubah nomor telepon' : 'Sudah punya akun'}
            disabled={busy} outline
            onPress={() => {
              setError('');
              setCode('');
              setStage(stage === 'login' || stage === 'verify' ? 'register' : 'login');
            }}
          />
        </View>
      )}
    </Screen>
  );
}
