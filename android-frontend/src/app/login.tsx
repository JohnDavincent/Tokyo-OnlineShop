import { useState } from 'react';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Pressable } from 'react-native';
import {
  AuthButton, AuthError, AuthField, AuthPage, authText, finishAuth, forgotPin, phoneDigits, phoneError, PinField,
} from '../components/auth-parts';
import { Text } from '../components/home-text';
import PinPad from '../components/PinPad';
import { signIn } from '../lib/api';

export default function Login() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const navigation = useNavigation();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [padOpen, setPadOpen] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setTried(true);
    setError('');
    if (busy || phoneError(phone) || !pin) return;
    setBusy(true);
    try {
      await signIn(phone, pin);
      if (!returnTo) setDone(true);
      // Already left with Kembali: going back again would close the wrong page.
      else if (navigation.isFocused()) finishAuth(returnTo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthPage title="Berhasil masuk">
        <Text style={authText.body}>Selamat datang kembali di Tokyo GO!</Text>
        <AuthButton title="Mulai belanja" onPress={() => finishAuth()} />
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title="Masuk"
      footer={(
        <>
          <Text style={authText.prompt}>Belum punya akun?</Text>
          <AuthButton
            title="Daftar akun baru" outline disabled={busy}
            onPress={() => router.replace({ pathname: '/register', params: { returnTo } })}
          />
        </>
      )}
    >
      <AuthField
        label="Nomor HP" placeholder="08xx xxxx xxxx" keyboardType="phone-pad" autoComplete="tel"
        value={phone} onChangeText={(value) => setPhone(phoneDigits(value))} error={tried ? phoneError(phone) : ''}
      />
      <PinField
        label="PIN 6 angka" filled={!!pin} error={tried && !pin ? 'Isi PIN Anda dulu.' : ''}
        onPress={() => setPadOpen(true)}
      />
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: forgot }} onPress={() => setForgot(!forgot)}
        style={{ alignSelf: 'flex-start', minHeight: 44, marginTop: -10, marginBottom: -8, justifyContent: 'center' }}
      >
        <Text style={authText.link}>Lupa PIN?</Text>
      </Pressable>
      {forgot && <Text style={authText.note}>{forgotPin}</Text>}
      <AuthError message={error} />
      <AuthButton title={busy ? 'Memproses…' : 'Masuk'} disabled={busy} onPress={() => void submit()} />
      {padOpen && (
        <PinPad onDone={(value) => { setPin(value); setPadOpen(false); }} onClose={() => setPadOpen(false)} />
      )}
    </AuthPage>
  );
}
