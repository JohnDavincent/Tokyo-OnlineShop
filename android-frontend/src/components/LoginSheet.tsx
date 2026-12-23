import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from './home-text';
import { d } from './merchandising';
import { PopupButton, PopupHeader } from './popup-parts';
import { c } from './ui';

/** Guardrail for guests: sends them to the Masuk or Daftar page, which return here afterwards. */
export default function LoginSheet({ returnTo, onClose }: { returnTo: string; onClose: () => void }) {
  // Close first: a Modal would stay on top of the page being opened.
  const open = (pathname: '/login' | '/register') => {
    onClose();
    router.push({ pathname, params: { returnTo } });
  };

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
                  <Text style={styles.check}>✓</Text>
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>
            <PopupButton title="Daftar akun baru" onPress={() => open('/register')} />
            <PopupButton title="Masuk" outline onPress={() => open('/login')} />
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.later}>
              <Text style={styles.laterText}>Nanti saja</Text>
            </Pressable>
          </View>
        </View>
      </View>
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
});
