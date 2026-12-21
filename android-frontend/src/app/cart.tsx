import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, c, common, Icon, Notice, Screen, SignInRequired, StoreImage } from '../components/ui';
import { shop, type CartItem } from '../lib/api';
import { rupiah } from '../lib/catalog';
import { useData } from '../lib/use-data';
import { useSession } from '../lib/session';

export default function CartScreen() {
  const { delivery } = useLocalSearchParams<{ delivery?: string }>();
  return <Cart key={delivery ?? ''} initialDelivery={delivery} />;
}

function Cart({ initialDelivery }: { initialDelivery?: string }) {
  const { tokens, ready } = useSession();
  const cart = useData(shop.cart, !!tokens);
  const [selection, setSelection] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const items = cart.data?.itemList ?? [];
  const selected = items.filter((item) => selection.includes(item.cartDetailId));
  const allSelected = items.length > 0 && selected.length === items.length;
  const total = selected.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const reloadCart = cart.reload;
  useFocusEffect(useCallback(() => {
    void reloadCart();
  }, [reloadCart]));

  async function changeItem(item: CartItem, quantity: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (quantity > 0) await shop.update(item.productId, quantity);
      else {
        await shop.remove(item.cartDetailId);
        setSelection((current) => current.filter((id) => id !== item.cartDetailId));
      }
      await cart.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Keranjang gagal diubah.');
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <Screen title="Keranjang" tabs><Notice loading /></Screen>;
  if (!tokens) return <Screen title="Keranjang" tabs><SignInRequired returnTo="/cart" /></Screen>;

  return (
    <Screen title="Keranjang" tabs>
      {cart.loading ? <Notice loading /> : cart.error ? <Notice message={cart.error} retry={cart.reload} />
        : !cart.data?.itemList?.length ? (
          <View style={common.card}>
            <Text style={common.title}>Keranjang kosong</Text>
            <Button title="Lihat katalog" onPress={() => router.navigate('/catalog')} />
          </View>
        ) : (
          <>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: allSelected, disabled: busy }}
              disabled={busy} style={[common.card, styles.selectAll]}
              onPress={() => setSelection(allSelected ? [] : items.map((item) => item.cartDetailId))}>
              <Icon name={allSelected ? 'checkbox' : 'square-outline'} color={c.forest} />
              <Text style={common.label}>Pilih semua barang</Text>
            </Pressable>
            {items.map((item) => (
              <View key={item.cartDetailId} style={common.card}>
                <View style={common.row}>
                  <Pressable accessibilityRole="checkbox" accessibilityLabel={`Pilih ${item.productName}, ${item.productUnit}`}
                    accessibilityState={{ checked: selection.includes(item.cartDetailId), disabled: busy }}
                    disabled={busy} style={styles.check}
                    onPress={() => setSelection((current) => current.includes(item.cartDetailId)
                      ? current.filter((id) => id !== item.cartDetailId) : [...current, item.cartDetailId])}>
                    <Icon name={selection.includes(item.cartDetailId) ? 'checkbox' : 'square-outline'} color={c.forest} />
                  </Pressable>
                  <View style={styles.photo}><StoreImage url={item.productUrl} label={item.productName} /></View>
                  <View style={styles.flex}>
                    <Text style={common.label}>{item.productName}</Text>
                    <Text style={common.meta}>{rupiah(item.price)} / {item.productUnit}</Text>
                  </View>
                </View>
                <View style={common.between}>
                  <Pressable
                    accessibilityRole="button" accessibilityLabel={'Hapus ' + item.productName}
                    disabled={busy} style={styles.control}
                    onPress={() => Alert.alert('Hapus produk?', item.productName, [
                      { text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: () => { void changeItem(item, 0); } },
                    ])}
                  ><Icon name="trash-outline" color={c.red} /></Pressable>
                  <Text style={common.price}>{rupiah(item.price * item.quantity)}</Text>
                  <View style={common.row}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Kurangi jumlah" disabled={busy || item.quantity <= 1} style={styles.control} onPress={() => changeItem(item, item.quantity - 1)}><Icon name="remove" /></Pressable>
                    <Text style={common.label}>{item.quantity}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel="Tambah jumlah" disabled={busy} style={styles.control} onPress={() => changeItem(item, item.quantity + 1)}><Icon name="add" /></Pressable>
                  </View>
                </View>
              </View>
            ))}
            <View style={common.card}>
              <View style={common.between}>
                <Text style={common.label}>{selected.length} barang dipilih</Text>
                <Text style={common.price}>{rupiah(total)}</Text>
              </View>
              <Button
                title="Lanjut ke checkout"
                disabled={busy || selected.length === 0}
                onPress={() => router.push({ pathname: '/checkout', params: {
                  items: selected.map((item) => item.cartDetailId).join(','), delivery: initialDelivery,
                } })}
              />
            </View>
          </>
        )}
      {error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  photo: { width: 52, height: 52, padding: 3, borderRadius: 7, backgroundColor: c.page, justifyContent: 'center', alignItems: 'center' },
  control: { width: 44, height: 44, borderRadius: 10, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  selectAll: { ...common.row, minHeight: 44 },
  check: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
