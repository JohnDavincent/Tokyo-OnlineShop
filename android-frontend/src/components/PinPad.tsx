import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authText, BackPill, fieldLine, forgotPin } from './auth-parts';
import { SakuraBranch } from './home-header';
import { Text } from './home-text';
import { d } from './merchandising';
import { c, Icon } from './ui';

/** Full-screen PIN entry. With `create`, the PIN is asked twice and must match. */
export default function PinPad({ create = false, onDone, onClose }: {
  create?: boolean; onDone: (pin: string) => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [typed, setTyped] = useState('');
  const [first, setFirst] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [show, setShow] = useState(false);
  const [forgot, setForgot] = useState(false);

  // A short pause lets the sixth dot fill before the pad moves on.
  useEffect(() => {
    if (typed.length < 6) return;
    const timer = setTimeout(() => {
      if (!create || typed === first) {
        onDone(typed);
        return;
      }
      setMismatch(!!first);
      setFirst(first ? '' : typed);
      setTyped('');
      setShow(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [typed, first, create, onDone]);

  const press = (digit: string) => {
    setMismatch(false);
    setTyped((value) => (value.length < 6 ? value + digit : value));
  };
  const erase = () => setTyped((value) => (value.length < 6 ? value.slice(0, -1) : value));

  const title = first ? 'Ulangi PIN' : create ? 'Buat PIN' : 'Masukkan PIN';
  const subtitle = mismatch ? 'PIN tidak sama. Buat lagi dari awal.'
    : first ? 'Masukkan PIN yang sama sekali lagi'
      : create ? 'Pilih 6 angka rahasia' : 'Masukkan 6 angka PIN Anda';

  const key = (digit: string) => (
    <Pressable
      key={digit}
      accessibilityRole="button"
      onPress={() => press(digit)}
      style={({ pressed }) => [styles.key, styles.digit, pressed && { backgroundColor: d.band }]}
    >
      <Text style={styles.digitText}>{digit}</Text>
    </Pressable>
  );

  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]}
      >
        <SakuraBranch width={130} top={insets.top - 14} />
        <BackPill onPress={onClose} />
        <View style={styles.lock}><Icon name="lock-closed-outline" size={32} color="#FFFFFF" /></View>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.subtitle, mismatch && { color: d.red }]}>{subtitle}</Text>

        <View accessible accessibilityLabel={`${typed.length} dari 6 angka terisi`} style={styles.dots}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            i < typed.length && show
              ? <Text key={i} style={styles.shown}>{typed[i]}</Text>
              : <View key={i} style={[styles.dot, i < typed.length && styles.dotFilled]} />
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={() => setShow(!show)} style={styles.show}>
          <Icon name={show ? 'eye-off-outline' : 'eye-outline'} size={20} />
          <Text style={styles.showText}>{show ? 'Tutup PIN' : 'Lihat PIN'}</Text>
        </Pressable>

        <View style={styles.keys}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}
          <View style={styles.key} />
          {key('0')}
          <Pressable accessibilityRole="button" accessibilityLabel="Hapus angka" onPress={erase} style={styles.key}>
            <Icon name="backspace-outline" size={28} />
            <Text style={styles.eraseText}>Hapus</Text>
          </Pressable>
        </View>

        {!create && (forgot
          ? <Text accessibilityLiveRegion="polite" style={styles.forgotNote}>{forgotPin}</Text>
          : (
            <Pressable accessibilityRole="button" onPress={() => setForgot(true)} style={styles.forgot}>
              <Text style={[authText.link, { fontSize: 16 }]}>Lupa PIN?</Text>
            </Pressable>
          ))}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.mint },
  content: { flexGrow: 1, paddingHorizontal: 16, alignItems: 'center' },
  lock: { marginTop: 20, width: 60, height: 60, borderRadius: 12, backgroundColor: d.red, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 14, color: c.text, fontFamily: d.display, fontSize: 27, lineHeight: 34 },
  subtitle: { marginTop: 2, color: d.muted, fontSize: 16, lineHeight: 22, fontWeight: '600', textAlign: 'center' },
  dots: { marginTop: 20, height: 30, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: fieldLine },
  dotFilled: { borderColor: c.green, backgroundColor: c.green },
  shown: { width: 20, color: c.green, fontSize: 26, lineHeight: 30, fontWeight: '800', textAlign: 'center' },
  show: { marginTop: 10, height: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  showText: { color: c.green, fontSize: 16, fontWeight: '700' },
  // Three 76px keys with 22px gaps.
  keys: { marginTop: 14, width: 272, flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 12 },
  key: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', gap: 2 },
  digit: { backgroundColor: c.card, borderWidth: 1, borderColor: d.bandLine },
  digitText: { color: c.text, fontSize: 30, lineHeight: 38, fontWeight: '600' },
  eraseText: { color: c.green, fontSize: 14, fontWeight: '700' },
  forgot: { marginTop: 10, height: 44, paddingHorizontal: 12, justifyContent: 'center' },
  forgotNote: { marginTop: 10, marginHorizontal: 24, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
});
