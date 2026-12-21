import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, c, common, Icon, Notice, Screen, SignInRequired, StoreImage } from '../components/ui';
import { shop, type Address, type CartItem, type Delivery } from '../lib/api';
import { rupiah } from '../lib/catalog';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';

type OrderReview = { items: CartItem[]; delivery: Delivery; address?: Address };

export default function CheckoutScreen() {
  const { items: selectedIds, delivery: initialDelivery } = useLocalSearchParams<{ items?: string; delivery?: string }>();
  const { tokens, ready } = useSession();
  const cart = useData(shop.cart, !!tokens && !!selectedIds);
  const deliveries = useData(shop.deliveries, !!tokens && !!selectedIds);
  const addresses = useData(shop.addresses, !!tokens && !!selectedIds);
  const [deliveryCode, setDeliveryCode] = useState(initialDelivery);
  const [addressId, setAddressId] = useState<string>();
  const [review, setReview] = useState<OrderReview>();
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');

  const requested = new Set(selectedIds?.split(',').filter(Boolean));
  const items = cart.data?.itemList?.filter((item) => requested.has(item.cartDetailId)) ?? [];
  const chosenDelivery = deliveries.data?.find((method) => method.code === deliveryCode)
    ?? deliveries.data?.find((method) => method.code === 'PICKUP') ?? deliveries.data?.[0];
  const chosenAddress = addresses.data?.find((address) => address.addressId === addressId)
    ?? addresses.data?.find((address) => address.isDefaultShipping) ?? addresses.data?.[0];
  const reloadAddresses = addresses.reload;
  const reloadCart = cart.reload;
  useFocusEffect(useCallback(() => {
    void reloadAddresses();
    void reloadCart();
  }, [reloadAddresses, reloadCart]));

  function reviewOrder() {
    if (!chosenDelivery || (chosenDelivery.requiresAddress && !chosenAddress)) return;
    setError('');
    setReview({ items, delivery: chosenDelivery, address: chosenDelivery.requiresAddress ? chosenAddress : undefined });
  }

  async function submit(order: OrderReview) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await shop.checkout(order.items, order.delivery.code, order.address?.addressId);
      router.replace({ pathname: '/payment/[id]', params: { id: result.transactionId } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pesanan gagal dibuat.');
      setReview(undefined);
      await reloadCart();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (!ready) return <Screen title="Checkout"><Notice loading /></Screen>;
  if (!tokens) return <Screen title="Checkout"><SignInRequired returnTo="/cart" /></Screen>;

  const hasSelection = requested.size > 0 && items.length === requested.size;
  const canReview = !!chosenDelivery && (!chosenDelivery.requiresAddress || (!!chosenAddress && !addresses.loading && !addresses.error));

  return (
    <Screen title="Checkout">
      {error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
      {cart.loading ? <Notice loading /> : cart.error ? <Notice message={cart.error} retry={reloadCart} />
        : !hasSelection ? (
          <>
            <Notice message="Pilih barang yang ingin dibeli dari keranjang." />
            <Button title="Kembali ke keranjang" outline onPress={() => router.navigate('/cart')} />
          </>
        ) : (
          <>
            <OrderItems items={items} />
            <View style={common.card}>
              <Text accessibilityRole="header" style={common.label}>Metode pengiriman</Text>
              {deliveries.loading && <Notice loading />}
              {deliveries.error && <Notice message={deliveries.error} retry={deliveries.reload} />}
              {deliveries.data?.map((method) => (
                <Choice key={method.code} label={method.label} description={method.description}
                  selected={chosenDelivery?.code === method.code} onPress={() => setDeliveryCode(method.code)} />
              ))}
            </View>
            {chosenDelivery?.requiresAddress && (
              <View style={common.card}>
                <Text accessibilityRole="header" style={common.label}>Alamat pengiriman</Text>
                {addresses.loading && <Notice loading />}
                {addresses.error && <Notice message={addresses.error} retry={reloadAddresses} />}
                {addresses.data?.map((address) => (
                  <Choice key={address.addressId} label={address.recipientName} description={`${address.address}, ${address.city}`}
                    selected={chosenAddress?.addressId === address.addressId} onPress={() => setAddressId(address.addressId)} />
                ))}
                <Button title="Kelola alamat" outline onPress={() => router.push('/address')} />
              </View>
            )}
            <Button title="Buat pesanan" disabled={!canReview} onPress={reviewOrder} />
          </>
        )}
      {review && (
        <OrderReviewModal order={review} busy={busy} onClose={() => setReview(undefined)}
          onConfirm={() => { void submit(review); }} />
      )}
    </Screen>
  );
}

function OrderReviewModal({ order, busy, onClose, onConfirm }: {
  order: OrderReview; busy: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const insets = useSafeAreaInsets();
  const dismiss = () => { if (!busy) onClose(); };

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
      <View style={styles.modalFrame}>
        <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={dismiss} disabled={busy} accessible={false} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(14, insets.bottom) }]}>
          <View style={styles.sheetHeader}>
            <View style={styles.sheetIcon}><Icon name="receipt-outline" size={21} color={c.forest} /></View>
            <Text accessibilityRole="header" style={[common.title, styles.fill]}>Periksa pesanan</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tutup ringkasan pesanan"
              accessibilityState={{ disabled: busy }} disabled={busy} onPress={dismiss}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <Icon name="close" color={c.forest} />
            </Pressable>
          </View>
          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetBody}>
            <Text accessibilityRole="header" style={common.label}>Barang pesanan</Text>
            <OrderItemRows items={order.items} />
            <View style={styles.deliverySummary}>
              <Icon name={order.address ? 'location-outline' : 'storefront-outline'} color={c.forest} />
              <View style={styles.fill}>
                <Text style={common.label}>{order.delivery.label}</Text>
                {order.address && (
                  <Text style={common.body}>{order.address.recipientName}{'\n'}{order.address.address}, {order.address.city}</Text>
                )}
              </View>
            </View>
          </ScrollView>
          <View style={styles.sheetFooter}>
            <OrderTotal items={order.items} />
            <Button title={busy ? 'Membuat pesanan…' : 'Konfirmasi & lanjut bayar'} disabled={busy} onPress={onConfirm} />
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={dismiss}
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}>
              <Text style={[common.label, styles.editText]}>Ubah rincian</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Choice({ label, description, selected, onPress }: {
  label: string; description: string; selected: boolean; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }}
      style={[styles.choice, selected && styles.selected]} onPress={onPress}>
      <Icon name={selected ? 'radio-button-on' : 'radio-button-off'} color={c.forest} />
      <View style={styles.fill}>
        <Text style={common.label}>{label}</Text>
        <Text style={common.meta}>{description}</Text>
      </View>
    </Pressable>
  );
}

function OrderItems({ items }: { items: CartItem[] }) {
  return (
    <View style={common.card}>
      <Text accessibilityRole="header" style={common.label}>Barang pesanan</Text>
      <OrderItemRows items={items} />
      <OrderTotal items={items} />
    </View>
  );
}

function OrderItemRows({ items }: { items: CartItem[] }) {
  return items.map((item) => (
    <View key={item.cartDetailId} style={styles.item}>
      <View style={styles.photo}><StoreImage url={item.productUrl} label={item.productName} /></View>
      <View style={styles.fill}>
        <Text style={common.label}>{item.productName}</Text>
        <Text style={common.meta}>{item.quantity} {item.productUnit} × {rupiah(item.price)}</Text>
        <Text style={common.label}>{rupiah(item.quantity * item.price)}</Text>
      </View>
    </View>
  ));
}

function OrderTotal({ items }: { items: CartItem[] }) {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return (
    <View style={styles.total}>
      <Text style={common.label}>Total pesanan</Text>
      <Text style={styles.totalPrice}>{rupiah(total)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: 3 },
  item: { ...common.row, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.border },
  photo: { width: 50, height: 50, padding: 4, borderRadius: 8, backgroundColor: c.page, alignItems: 'center', justifyContent: 'center' },
  choice: { ...common.row, minHeight: 48, padding: 10, borderWidth: 1, borderColor: c.border, borderRadius: 9 },
  selected: { borderColor: c.forest, backgroundColor: c.mint },
  total: { ...common.between, paddingTop: 4 },
  totalPrice: { ...common.price, color: c.forest },
  modalFrame: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(9, 30, 21, 0.54)' },
  sheet: {
    width: '100%', maxWidth: 560, maxHeight: '88%', overflow: 'hidden', backgroundColor: c.card,
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
  },
  sheetHeader: { ...common.row, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  sheetIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.page, alignItems: 'center', justifyContent: 'center' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: 18, paddingBottom: 14 },
  deliverySummary: { ...common.row, alignItems: 'flex-start', backgroundColor: c.page, borderRadius: 12, marginTop: 12, padding: 12 },
  sheetFooter: { paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border, gap: 9 },
  edit: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  editText: { color: c.forest },
  pressed: { opacity: 0.65 },
});
