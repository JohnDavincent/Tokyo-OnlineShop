import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AuthButton, AuthError, AuthField, AuthPage, authText, finishAuth, phoneDigits, phoneError, PinField,
} from '../components/auth-parts';
import { Text } from '../components/home-text';
import PinPad from '../components/PinPad';
import { shop, signIn } from '../lib/api';

// 'verified' and 'registered' remember finished calls, so a retry does not reuse the OTP.
type Stage = 'form' | 'code' | 'verified' | 'registered' | 'done';

export default function Register() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [stage, setStage] = useState<Stage>('form');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [padOpen, setPadOpen] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The backend rejects names shorter than 3 characters.
  const nameError = name.trim().length >= 3 ? '' : 'Isi nama Anda, minimal 3 huruf.';

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  function requestCode() {
    setTried(true);
    if (nameError || phoneError(phone) || !pin) return;
    void run(async () => {
      await shop.requestOtp(phone);
      setCode('');
      setStage('code');
    });
  }

  const register = () => run(async () => {
    if (stage === 'code') {
      await shop.verifyOtp(phone, code);
      setStage('verified');
    }
    if (stage !== 'registered') {
      await shop.register(name.trim(), phone, pin);
      setStage('registered');
    }
    await signIn(phone, pin);
    setStage('done');
  });

  if (stage === 'done') {
    return (
      <AuthPage title="Akun sudah jadi">
        <Text style={authText.body}>Lain kali, masuk dengan nomor HP dan PIN Anda.</Text>
        <AuthButton title="Mulai belanja" onPress={() => finishAuth(returnTo)} />
      </AuthPage>
    );
  }

  if (stage !== 'form') {
    return (
      <AuthPage title="Verifikasi nomor">
        <Text style={authText.body}>Masukkan 6 angka kode OTP untuk {phone}.</Text>
        <AuthField
          label="Kode OTP" keyboardType="number-pad" autoComplete="sms-otp" maxLength={6} editable={stage === 'code'}
          value={code} onChangeText={(value) => setCode(value.replace(/\D/g, ''))}
        />
        <AuthError message={error} />
        <AuthButton
          title={busy ? 'Memproses…' : 'Verifikasi dan daftar'} disabled={busy || code.length !== 6}
          onPress={() => void register()}
        />
        {stage === 'code' && (
          <AuthButton title="Kirim ulang kode" outline disabled={busy} onPress={requestCode} />
        )}
        {stage !== 'registered' && (
          <AuthButton title="Ubah data" outline disabled={busy} onPress={() => { setError(''); setStage('form'); }} />
        )}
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
      <AuthButton title={busy ? 'Memproses…' : 'Daftar'} disabled={busy} onPress={requestCode} />
      {padOpen && (
        <PinPad create onDone={(value) => { setPin(value); setPadOpen(false); }} onClose={() => setPadOpen(false)} />
      )}
    </AuthPage>
  );
}
