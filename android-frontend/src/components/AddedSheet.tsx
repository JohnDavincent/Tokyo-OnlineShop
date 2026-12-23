import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { rupiah } from '../lib/catalog';
import { Text } from './home-text';
import { d } from './merchandising';
import { PopupButton, PopupHeader } from './popup-parts';
import { c, StoreImage } from './ui';

/** Confirmation pop-up after an item lands in the cart. */
export default function AddedSheet({ name, image, amount, total, onClose }: {
  name: string; image?: string | null; amount: string; total: number; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <PopupHeader tint={d.band} mark="追加" title="Masuk keranjang" subtitle="Barang sudah ditambahkan" onClose={onClose} />
          <View style={[styles.body, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <View style={styles.item}>
              <View style={styles.thumb}><StoreImage url={image} label={name} /></View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={styles.name}>{name}</Text>
                <Text style={styles.amount}>{amount}</Text>
                <Text style={styles.total}>{rupiah(total)}</Text>
              </View>
            </View>
            <PopupButton
              title="Lihat keranjang"
              onPress={() => {
                onClose();
                router.navigate('/cart');
              }}
            />
            <PopupButton title="Lanjut belanja" outline onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30, 36, 33, 0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 72, height: 72, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  amount: { color: d.muted, fontSize: 13, marginTop: 2 },
  total: { color: c.green, fontSize: 18, fontWeight: '700', marginTop: 2 },
});
