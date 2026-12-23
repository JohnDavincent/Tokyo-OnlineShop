import { useState } from 'react';
import { router } from 'expo-router';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signIn } from '../lib/api';
import { Text as HomeText } from './home-text';
import { d } from './merchandising';
import { PopupButton, PopupHeader } from './popup-parts';
import { Button, c, common, Field, Icon } from './ui';

/**
 * Guardrail for guests: asks them to sign in or register, then shows the login form.
 * Signing in updates the session, so the caller just continues.
 */
export default function LoginSheet({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [choosing, setChoosing] = useState(true);
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const incomplete = !phone.trim() || pin.length !== 6;

  async function submit() {
    if (busy || incomplete) return;
    setBusy(true);
    setError('');
    try {
      await signIn(phone.trim(), pin);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Coba kembali.');
      setBusy(false);
    }
  }

  const register = () => {
    onClose();
    router.push({ pathname: '/account', params: { returnTo, stage: 'register' } });
  };

  if (choosing) {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.center}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          <View style={styles.dialog}>
            <PopupHeader tint={d.pink} mark="会員" title="Masuk atau daftar" onClose={onClose} />
            <View style={styles.choices}>
              <View style={{ gap: 4 }}>
                {['Riwayat pesanan tersimpan', 'Alamat tidak perlu diketik ulang', 'Bisa cek status pesanan'].map((benefit) => (
                  <View key={benefit} style={styles.benefit}>
                    <HomeText style={styles.check}>✓</HomeText>
                    <HomeText style={styles.benefitText}>{benefit}</HomeText>
                  </View>
                ))}
              </View>
              <PopupButton title="Daftar akun baru" onPress={register} />
              <PopupButton title="Masuk" outline onPress={() => setChoosing(false)} />
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.later}>
                <HomeText style={styles.laterText}>Nanti saja</HomeText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Masuk Tokyo GO!</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={onClose} style={styles.closeBtn}>
                <Icon name="close" size={22} color={c.text} />
              </Pressable>
            </View>
            <Text style={common.meta}>Masuk dulu untuk menambahkan barang ke keranjang.</Text>
            <Field label="Nomor telepon" keyboardType="phone-pad" autoComplete="tel" value={phone} onChangeText={setPhone} />
            <Field label="PIN 6 digit" secureTextEntry keyboardType="number-pad" maxLength={6} value={pin} onChangeText={setPin} />
            {error ? <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text> : null}
            <Button title={busy ? 'Memproses…' : 'Masuk'} disabled={busy || incomplete} onPress={() => void submit()} />
            <Button
              title="Buat akun"
              outline
              disabled={busy}
              onPress={register}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(30, 36, 33, 0.55)' },
  dialog: { width: '100%', maxWidth: 420, alignSelf: 'center', backgroundColor: c.card, borderRadius: 22, overflow: 'hidden' },
  choices: { paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  benefit: { flexDirection: 'row', gap: 8 },
  check: { color: c.green, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  benefitText: { flex: 1, color: c.text, fontSize: 14, lineHeight: 20 },
  later: { height: 44, alignItems: 'center', justifyContent: 'center' },
  laterText: { color: d.muted, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  backdrop: { flex: 1, backgroundColor: 'rgba(30, 36, 33, 0.45)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', backgroundColor: c.card, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, color: c.text, fontFamily: d.display, fontSize: 22, lineHeight: 28 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F4F4F0', alignItems: 'center', justifyContent: 'center' },
});
