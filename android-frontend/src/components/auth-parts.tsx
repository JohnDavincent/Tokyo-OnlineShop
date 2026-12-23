import { type ReactNode } from 'react';
import { router, type Href } from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STORE_STATUS_MOCK } from '../lib/mocks';
import { SakuraBranch } from './home-header';
import { Mark } from './home-icons';
import { bodyFont, Text } from './home-text';
import { d } from './merchandising';
import { c } from './ui';

export const fieldLine = '#7F9487';
export const forgotPin = `Hubungi WhatsApp toko di ${STORE_STATUS_MOCK.whatsappLabel}. Kami bantu buat PIN baru.`;
export const phoneDigits = (value: string) => value.replace(/\D/g, '').slice(0, 13);
export const phoneError = (phone: string) =>
  /^08\d{8,11}$/.test(phone) ? '' : 'Isi nomor HP yang benar, mulai dari 08.';

export const goBack = () => router.canGoBack() ? router.back() : router.replace('/');

/** Leaves the sign-in pages for the screen that asked for sign-in, or Beranda. */
export function finishAuth(returnTo?: string) {
  if (!returnTo) router.dismissTo('/');
  else if (router.canGoBack()) router.back();
  else router.replace((/^\/(cart|orders|catalog|product\/[\w-]+)?$/.test(returnTo) ? returnTo : '/') as Href);
}

export function BackPill({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onPress} style={styles.back}>
      <Text style={styles.backText}>← Kembali</Text>
    </Pressable>
  );
}

/** Shared page for Masuk and Daftar: brand header, a white card, and the link to the other page below it. */
export function AuthPage({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.page}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <SakuraBranch width={130} top={insets.top - 14} />
          <BackPill onPress={goBack} />
          <View style={styles.brand}>
            <View style={styles.logo}><Mark name="sakura" size={40} /></View>
            <View>
              <Text style={styles.storeName}>{STORE_STATUS_MOCK.storeName}</Text>
              <Text style={styles.tagline}>Grosir & eceran</Text>
            </View>
          </View>
        </View>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          {children}
        </View>
        {footer && <View style={styles.footer}>{footer}</View>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthError({ message }: { message?: string }) {
  return message ? <Text accessibilityLiveRegion="polite" style={styles.error}>{message}</Text> : null;
}

export function AuthField({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        allowFontScaling={false}
        accessibilityLabel={label}
        placeholderTextColor="#6B7A71"
        style={[styles.box, styles.input]}
        {...props}
      />
      <AuthError message={error} />
    </View>
  );
}

/** Looks like a field but opens the PIN pad. */
export function PinField({ label, filled, error, onPress }: { label: string; filled: boolean; error?: string; onPress: () => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${filled ? 'sudah diisi, ubah' : 'belum diisi'}`}
        onPress={() => { Keyboard.dismiss(); onPress(); }}
        style={[styles.box, styles.pin]}
      >
        <View style={styles.dots}>
          {[0, 1, 2, 3, 4, 5].map((i) => <View key={i} style={[styles.dot, filled && styles.dotFilled]} />)}
        </View>
        <Text style={styles.pinAction}>{filled ? 'Ubah' : 'Isi PIN'}</Text>
      </Pressable>
      <AuthError message={error} />
    </View>
  );
}

export function AuthButton({ title, onPress, outline = false, disabled = false }: {
  title: string; onPress: () => void; outline?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, outline && styles.outline, (pressed || disabled) && { opacity: 0.7 }]}
    >
      <Text style={[styles.buttonText, outline && { color: c.green }]}>{title}</Text>
    </Pressable>
  );
}

export const authText = StyleSheet.create({
  body: { color: c.text, fontSize: 16, lineHeight: 24 },
  prompt: { color: d.muted, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  link: { color: c.green, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  note: { padding: 12, borderRadius: 12, backgroundColor: c.mint, color: c.text, fontSize: 15, lineHeight: 22 },
});

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  header: { paddingHorizontal: 16, paddingBottom: 20, gap: 20, overflow: 'hidden', backgroundColor: d.band, borderBottomWidth: 1, borderBottomColor: d.bandLine },
  back: { alignSelf: 'flex-start', height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: d.bandLine, backgroundColor: c.card, justifyContent: 'center' },
  backText: { color: c.text, fontSize: 15, fontWeight: '700' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 8, backgroundColor: d.red, alignItems: 'center', justifyContent: 'center' },
  storeName: { color: c.green, fontFamily: 'ShipporiMinchoB1_800ExtraBold', fontSize: 28, lineHeight: 34 },
  tagline: { color: '#3F4D45', fontSize: 14, lineHeight: 19, fontWeight: '600' },
  card: { marginHorizontal: 16, paddingHorizontal: 18, paddingVertical: 20, gap: 18, backgroundColor: c.card, borderWidth: 1, borderColor: d.line, borderRadius: 18 },
  title: { color: c.text, fontFamily: d.display, fontSize: 27, lineHeight: 34 },
  footer: { marginHorizontal: 34, gap: 10 },
  field: { gap: 6 },
  label: { color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  box: { height: 54, paddingHorizontal: 14, borderWidth: 1.5, borderColor: fieldLine, borderRadius: 12, backgroundColor: c.card },
  input: { paddingVertical: 0, color: c.text, fontFamily: bodyFont('600'), fontSize: 18 },
  pin: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 12 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: fieldLine },
  dotFilled: { borderColor: c.green, backgroundColor: c.green },
  pinAction: { color: c.green, fontSize: 15, fontWeight: '700' },
  error: { color: d.red, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  button: { height: 54, borderRadius: 12, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.green },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
