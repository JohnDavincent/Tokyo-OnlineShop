import { type ComponentProps, type ReactNode, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import {
  ActivityIndicator, Image, type ImageSourcePropType, Pressable, ScrollView, StyleSheet, Text,
  TextInput, type TextInputProps, type ScrollViewProps, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiImage } from '../lib/api';

export const c = {
  page: '#F7F9F7',
  card: '#FFFFFF',
  subtle: '#F0F5F1',
  mint: '#EAF3EC',
  sageBorder: '#CBE0D0',
  border: '#E3EAE5',
  green: '#2D5A43',
  forest: '#2D5A43',
  primaryHover: '#224F39',
  text: '#1E2421',
  muted: '#64706A',
  red: '#C83E37',
  vermilion: '#C83E37',
  vermilionSoft: '#FFEDEA',
  vermilionText: '#8E1214',
  sakuraSoft: '#FADADD',
  sakuraBlush: '#F4B6C2',
  gold: '#FFD36C',
};

export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 20, color = c.green }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}
export const common = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.page },
  content: { width: '100%', maxWidth: 780, alignSelf: 'center', padding: 14, gap: 14, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { borderWidth: 1, borderColor: c.border, backgroundColor: c.card, borderRadius: 14, padding: 14, gap: 10 },
  title: { color: c.text, fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  label: { color: c.text, fontSize: 14, fontWeight: '700' },
  body: { color: c.text, fontSize: 14, lineHeight: 20 },
  meta: { color: c.muted, fontSize: 12, lineHeight: 17 },
  price: { color: c.green, fontSize: 17, fontWeight: '900' },
  error: { color: c.red, fontSize: 13, lineHeight: 19 },
});

const nav = [
  { route: '/', label: 'Beranda', icon: 'home-outline' },
  { route: '/catalog', label: 'Katalog', icon: 'grid-outline' },
  { route: '/cart', label: 'Keranjang', icon: 'basket-outline' },
  { route: '/orders', label: 'Pesanan', icon: 'receipt-outline' },
  { route: '/account', label: 'Akun', icon: 'person-outline' },
] as const;

export function Screen({
  title,
  header,
  footer,
  children,
  tabs = false,
  scroll = true,
  cartBadge = 0,
  refreshControl,
}: {
  title?: string;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  tabs?: boolean;
  scroll?: boolean;
  cartBadge?: number;
  refreshControl?: ScrollViewProps['refreshControl'];
}) {
  const pathname = usePathname();
  return (
    <SafeAreaView style={common.screen}>
      {header}
      {!header && title && (
        <View style={styles.topbar}>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Kembali" style={styles.iconButton}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
          >
            <Icon name="chevron-back" color={c.forest} />
          </Pressable>
          <Text style={styles.topTitle} accessibilityRole="header">{title}</Text>
        </View>
      )}
      {scroll ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            common.content,
            (tabs || footer) ? { paddingBottom: tabs && footer ? 16 : 24 } : null,
          ]}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.scroll}>{children}</View>
      )}
      {footer}
      {tabs && (
        <View style={styles.navWrap}>
          <View style={styles.nav}>
            {nav.map((item) => {
              const active = item.route === pathname;
              const color = active ? c.green : c.muted;
              const showBadge = item.route === '/cart' && cartBadge > 0;
              return (
                <Pressable
                  key={item.route} accessibilityRole="tab" accessibilityState={{ selected: active }}
                  style={styles.tab} onPress={() => router.navigate(item.route)}
                >
                  <View style={[styles.tabIcon, active && styles.activeTab]}>
                    <Icon name={active ? (item.icon.replace('-outline', '') as IconName) : item.icon} size={19} color={color} />
                    {showBadge && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{cartBadge > 99 ? '99+' : cartBadge}</Text>
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} style={[styles.tabText, { color }]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

export function Button({ title, onPress, outline = false, disabled = false, icon }: {
  title: string; onPress: () => void; outline?: boolean; disabled?: boolean; icon?: IconName;
}) {
  const color = outline ? c.forest : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [styles.button, outline && styles.outline, (disabled || pressed) && styles.faded]}
    >
      {icon && <Icon name={icon} color={color} size={18} />}
      <Text style={[styles.buttonText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={common.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} style={styles.field} {...props} />
    </View>
  );
}

export function Notice({ message, retry, loading = false }: {
  message?: string; retry?: () => void; loading?: boolean;
}) {
  if (!message && !loading) return null;
  return (
    <View accessibilityLiveRegion="polite" style={common.card}>
      {loading && <ActivityIndicator color={c.green} />}
      <Text style={common.meta}>{message || 'Memuat…'}</Text>
      {retry && <Button title="Coba lagi" onPress={retry} outline />}
    </View>
  );
}

export function SignInRequired({ returnTo }: { returnTo?: string }) {
  return (
    <View style={common.card}>
      <Text style={common.label}>Masuk ke akun Tokyo GO!</Text>
      <Text style={common.meta}>Masuk untuk melihat keranjang dan pesanan Anda.</Text>
      <Button title="Masuk" onPress={() => router.push({ pathname: '/login', params: { returnTo } })} />
    </View>
  );
}

const localImages: Record<string, ImageSourcePropType> = {
  'air-mineral-aqua-3a663308.jpg': require('../../assets/catalog/air-mineral-aqua-3a663308.jpg'),
  'beras-jiva-7bf12e12.jpg': require('../../assets/catalog/beras-jiva-7bf12e12.jpg'),
  'biskuit-ahah-63961c8e.jpg': require('../../assets/catalog/biskuit-ahah-63961c8e.jpg'),
  'coklat-silverqueen-abd07950.jpg': require('../../assets/catalog/coklat-silverqueen-abd07950.jpg'),
  'hokaido-milk-c693c500.jpg': require('../../assets/catalog/hokaido-milk-c693c500.jpg'),
  'indomie-goreng-28901028.png': require('../../assets/catalog/indomie-goreng-28901028.png'),
  'kebutuhan masakan-33ac8ac6.jpg': require('../../assets/catalog/kebutuhan masakan-33ac8ac6.jpg'),
  'kerupuk-singkong-kusuka-balado-180-gram-39f145a9.jpg': require('../../assets/catalog/kerupuk-singkong-kusuka-balado-180-gram-39f145a9.jpg'),
  'kopi-kapal-api-f78a0e8c.jpg': require('../../assets/catalog/kopi-kapal-api-f78a0e8c.jpg'),
  'lasegar-botol-kecil-80c76059.png': require('../../assets/catalog/lasegar-botol-kecil-80c76059.jpg'),
  'makanan-37464ca3.jpg': require('../../assets/catalog/makanan-37464ca3.jpg'),
  'milk-5df74ac1.webp': require('../../assets/catalog/milk-5df74ac1.webp'),
  'minuman-63aceec4.jpg': require('../../assets/catalog/minuman-63aceec4.jpg'),
  'minyak-makan-bimoli-2l-764507ea.png': require('../../assets/catalog/minyak-makan-bimoli-2l-764507ea.png'),
  'sirup-marjan-melon-73650820.jpg': require('../../assets/catalog/sirup-marjan-melon-73650820.jpg'),
  'syrup-0e35b486.webp': require('../../assets/catalog/syrup-0e35b486.webp'),
  'wafer-oreo-d4df2dcd.jpg': require('../../assets/catalog/wafer-oreo-d4df2dcd.jpg'),
};

export function StoreImage({ url, label, service = 'products', fallback = 'cube-outline', size = 30, fit = 'contain' }: {
  url?: string | null; label: string; service?: 'products' | 'payments'; fallback?: IconName; size?: number;
  fit?: 'contain' | 'cover';
}) {
  const [failed, setFailed] = useState<string>();
  const filename = url?.split('/').pop()?.split('?')[0]?.replace(/%20/g, ' ');
  const uri = apiImage(url, service);
  const local = filename && service === 'products' ? localImages[filename] : undefined;
  const source = local ?? (uri && failed !== uri ? { uri } : undefined);
  return source
    ? <Image source={source} accessibilityLabel={label} resizeMode={fit} resizeMethod="resize" style={styles.image} onError={() => setFailed(uri)} />
    : <Icon name={fallback} size={size} color="#659781" />;
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  topbar: { paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', minHeight: 55, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.border },
  topTitle: { ...common.title, fontSize: 19, flex: 1 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navWrap: { paddingHorizontal: 14, paddingBottom: 10, paddingTop: 4, backgroundColor: c.page },
  nav: { borderWidth: 1, borderColor: c.border, borderRadius: 20, backgroundColor: c.card, flexDirection: 'row', paddingVertical: 6, paddingHorizontal: 4, elevation: 4, shadowColor: '#1E2421', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabIcon: { paddingHorizontal: 12, paddingVertical: 3, borderRadius: 16, position: 'relative' },
  activeTab: { backgroundColor: c.mint },
  tabText: { fontSize: 10, fontWeight: '700' },
  badge: { position: 'absolute', top: -3, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.green, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  button: { minHeight: 46, paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  outline: { backgroundColor: c.mint, borderWidth: 1, borderColor: c.border },
  buttonText: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  faded: { opacity: 0.62 },
  field: { minHeight: 47, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: c.border, borderRadius: 11, backgroundColor: '#FFFFFF', color: c.text, fontSize: 15 },
  image: { width: '100%', height: '100%' },
});
