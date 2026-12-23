import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AuthButton, AuthError, AuthField, AuthPage, authText, finishAuth, phoneDigits, phoneError, PinField,
} from '../components/auth-parts';
import { Text } from '../components/home-text';
import PinPad from '../components/PinPad';
import { shop, signIn } from '../lib/api';

// 'registered' means the account exists but the automatic sign-in failed.
type Stage = 'form' | 'registered' | 'done';

export default function Register() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [stage, setStage] = useState<Stage>('form');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [padOpen, setPadOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The backend rejects names shorter than 3 characters.
  const nameError = name.trim().length >= 3 ? '' : 'Isi nama Anda, minimal 3 huruf.';

  async function register() {
    setTried(true);
    if (busy || nameError || phoneError(phone) || !pin) return;
    setBusy(true);
    setError('');
    try {
      // PinPad only returns a PIN that was typed the same way twice.
      await shop.register(name.trim(), phone, pin, pin);
      setStage(await signIn(phone, pin).then(() => 'done' as const, () => 'registered' as const));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  if (stage === 'done') {
    return (
      <AuthPage title="Akun sudah jadi">
        <Text style={authText.body}>Lain kali, masuk dengan nomor HP dan PIN Anda.</Text>
        <AuthButton title="Mulai belanja" onPress={() => finishAuth(returnTo)} />
      </AuthPage>
    );
  }

  if (stage === 'registered') {
    return (
      <AuthPage title="Akun sudah jadi">
        <Text style={authText.body}>Silakan masuk dengan nomor HP dan PIN Anda.</Text>
        <AuthButton title="Masuk" onPress={() => router.replace({ pathname: '/login', params: { returnTo } })} />
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title="Daftar akun baru"
      footer={(
        <>
          <Text style={authText.prompt}>Sudah punya akun?</Text>
          <AuthButton
            title="Masuk" outline disabled={busy}
            onPress={() => router.replace({ pathname: '/login', params: { returnTo } })}
          />
        </>
      )}
    >
      <AuthField
        label="Nama" autoCapitalize="words" autoComplete="name" value={name} onChangeText={setName}
        error={tried ? nameError : ''}
      />
      <AuthField
        label="Nomor HP" placeholder="08xx xxxx xxxx" keyboardType="phone-pad" autoComplete="tel"
        value={phone} onChangeText={(value) => setPhone(phoneDigits(value))} error={tried ? phoneError(phone) : ''}
      />
      <PinField
        label="Buat PIN 6 angka" filled={!!pin} error={tried && !pin ? 'Isi PIN Anda dulu.' : ''}
        onPress={() => setPadOpen(true)}
      />
      <AuthError message={error} />
      <AuthButton title={busy ? 'Memproses…' : 'Daftar'} disabled={busy} onPress={() => void register()} />
      {padOpen && (
        <PinPad create onDone={(value) => { setPin(value); setPadOpen(false); }} onClose={() => setPadOpen(false)} />
      )}
    </AuthPage>
  );
}
