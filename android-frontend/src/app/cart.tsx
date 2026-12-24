import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, c, common, Icon, Notice, Screen, SignInRequired, StoreImage } from '../components/ui';
import { shop, type CartItem } from '../lib/api';
import { normalizeUnitLabel, rupiah } from '../lib/catalog';
import { CART_VOUCHERS_MOCK, findMockVoucher, type MockVoucher } from '../lib/mocks';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';

export default function CartScreen() {
  const { delivery } = useLocalSearchParams<{ delivery?: string }>();
  return <Cart key={delivery ?? ''} initialDelivery={delivery} />;
}

function Cart({ initialDelivery }: { initialDelivery?: string }) {
  const { tokens, ready } = useSession();
  const cart = useData(shop.cart, !!tokens);
  const featured = useData(shop.featured);
  const [selection, setSelection] = useState<string[]>([]);
  const hasAutoSelected = useRef(false);

  const [voucherInput, setVoucherInput] = useState('');
  const [activeVoucher, setActiveVoucher] = useState<MockVoucher | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const items = useMemo(() => cart.data?.itemList ?? [], [cart.data]);
  const totalBadgeCount = items.length;

  useEffect(() => {
    if (!hasAutoSelected.current && items.length > 0) {
      hasAutoSelected.current = true;
      setSelection(items.map((item) => item.cartDetailId));
    }
  }, [items]);

  const convertMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const prod of featured.data ?? []) {
      for (const u of prod.unitList ?? []) {
        if (u.convertQuantity && u.convertQuantity > 1) {
          map.set(`${prod.productId}:${normalizeUnitLabel(u.unit)}`, u.convertQuantity);
        }
      }
    }
    return map;
  }, [featured.data]);

  const selected = items.filter((item) => selection.includes(item.cartDetailId));
  const allSelected = items.length > 0 && selected.length === items.length;
  const subtotal = selected.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const mockVoucherDiscount = activeVoucher ? Math.round(subtotal * activeVoucher.rate) : 0;
  const previewTotal = Math.max(0, subtotal - mockVoucherDiscount);

  const reloadCart = cart.reload;
  useFocusEffect(
    useCallback(() => {
      if (tokens) void reloadCart();
    }, [tokens, reloadCart]),
  );

  async function changeItem(item: CartItem, quantity: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (quantity > 0) {
        await shop.update(item.productId, item.cartDetailId, quantity);
      } else {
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

  function applyVoucher(codeRaw: string) {
    const trimmed = codeRaw.trim().toUpperCase();
    if (!trimmed) {
      setActiveVoucher(null);
      return;
    }
    const found = findMockVoucher(trimmed);
    if (found) {
      setActiveVoucher(found);
      setVoucherInput(found.code);
      setError('');
    } else {
      Alert.alert('Voucher tidak ditemukan', 'Coba kode GO10 atau HEMAT20 (simulasi mock).');
    }
  }

  function toggleVoucherPill(voucher: MockVoucher) {
    if (activeVoucher?.code === voucher.code) {
      setActiveVoucher(null);
      setVoucherInput('');
    } else {
      setActiveVoucher(voucher);
      setVoucherInput(voucher.code);
    }
  }

  const topHeader = (
    <View style={styles.topHeader}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali belanja ke katalog"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/catalog'))}
        style={styles.backPill}
      >
        <Icon name="arrow-back" size={18} color={c.text} />
        <Text style={styles.backPillText}>Belanja Lagi</Text>
      </Pressable>

      <View style={styles.countPill}>
        <Text style={styles.countPillText}>{totalBadgeCount} Item</Text>
      </View>
    </View>
  );

  const stickyCheckoutBar =
    tokens && items.length > 0 ? (
      <View style={styles.stickyBar}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.stickyLabel}>Total Pembayaran</Text>
          <Text style={styles.stickyTotal}>{rupiah(previewTotal)}</Text>
          <Text style={styles.stickySavings}>
            {mockVoucherDiscount > 0 ? `Hemat ${rupiah(mockVoucherDiscount)}` : 'Harga Terbaik'}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy || selected.length === 0 }}
          disabled={busy || selected.length === 0}
          onPress={() =>
            router.push({
              pathname: '/checkout',
              params: {
                items: selected.map((item) => item.cartDetailId).join(','),
                delivery: initialDelivery,
              },
            })
          }
          style={[styles.checkoutCta, (busy || selected.length === 0) && { opacity: 0.5 }]}
        >
          <Text style={styles.checkoutCtaText}>Lanjut ke Pembayaran</Text>
        </Pressable>
      </View>
    ) : undefined;

  if (!ready) {
    return (
      <Screen header={topHeader} tabs cartBadge={totalBadgeCount}>
        <Notice loading />
      </Screen>
    );
  }

  if (!tokens) {
    return (
      <Screen header={topHeader} tabs cartBadge={0}>
        <View style={styles.pageHeader}>
          <View style={styles.hankoBadge}>
            <Text style={styles.hankoText}>籠</Text>
          </View>
          <View>
            <Text style={styles.pageTitle} accessibilityRole="header">Keranjang Belanja</Text>
            <Text style={common.meta}>※ カート</Text>
          </View>
        </View>
        <SignInRequired returnTo="/cart" />
      </Screen>
    );
  }

  return (
    <Screen header={topHeader} footer={stickyCheckoutBar} tabs cartBadge={totalBadgeCount}>
      {/* Single Refined Japanese Header */}
      <View style={styles.pageHeader}>
        <View style={styles.hankoBadge}>
          <Text style={styles.hankoText}>籠</Text>
        </View>
        <View>
          <Text style={styles.pageTitle} accessibilityRole="header">Keranjang Belanja</Text>
          <Text style={common.meta}>※ カート</Text>
        </View>
      </View>

      {cart.loading && !cart.data ? (
        <Notice loading />
      ) : cart.error && !cart.data ? (
        <Notice message={cart.error} retry={cart.reload} />
      ) : !items.length ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Icon name="basket-outline" size={26} color={c.green} />
          </View>
          <Text style={styles.emptyTitle}>Keranjang Belanja Kosong</Text>
          <Text style={styles.emptySub}>
            Yuk pilih kebutuhan warung atau belanja harian Anda di katalog Tokyo GO!.
          </Text>
          <Button title="Belanja Sekarang" onPress={() => router.navigate('/catalog')} />
        </View>
      ) : (
        <>
          {/* Select All Toggle */}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: allSelected, disabled: busy }}
            disabled={busy}
            style={styles.selectAllCard}
            onPress={() => setSelection(allSelected ? [] : items.map((item) => item.cartDetailId))}
          >
            <Icon name={allSelected ? 'checkbox' : 'square-outline'} size={20} color={c.green} />
            <Text style={styles.selectAllText}>
              Pilih semua barang ({selected.length}/{items.length})
            </Text>
          </Pressable>

          {/* 3-Layer Cart Item Cards */}
          {items.map((item) => {
            const checked = selection.includes(item.cartDetailId);
            const normUnit = normalizeUnitLabel(item.productUnit);
            const packSize = convertMap.get(`${item.productId}:${normUnit}`) ?? null;
            const isWholesale = normUnit === 'Dus' || (packSize != null && packSize > 1);
            const lineSubtotal = item.price * item.quantity;

            return (
              <View key={item.cartDetailId} style={styles.itemCard}>
                {/* Layer 1: Header Row */}
                <View style={styles.itemHeader}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel={`Pilih ${item.productName}, ${normUnit}`}
                    accessibilityState={{ checked, disabled: busy }}
                    disabled={busy}
                    style={styles.checkBtn}
                    onPress={() =>
                      setSelection((current) =>
                        current.includes(item.cartDetailId)
                          ? current.filter((id) => id !== item.cartDetailId)
                          : [...current, item.cartDetailId],
                      )
                    }
                  >
                    <Icon name={checked ? 'checkbox' : 'square-outline'} size={20} color={c.green} />
                  </Pressable>

                  <View style={styles.photo}>
                    <StoreImage url={item.productUrl} label={item.productName} />
                  </View>

                  <Text numberOfLines={2} style={styles.itemTitle}>{item.productName}</Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Hapus ' + item.productName}
                    disabled={busy}
                    style={styles.deleteBtn}
                    onPress={() =>
                      Alert.alert('Hapus produk?', item.productName, [
                        { text: 'Batal', style: 'cancel' },
                        { text: 'Hapus', style: 'destructive', onPress: () => { void changeItem(item, 0); } },
                      ])
                    }
                  >
                    <Icon name="trash-outline" size={20} color={c.muted} />
                  </Pressable>
                </View>

                {/* Layer 2: Dedicated Unit & Price Breakdown */}
                <View style={{ gap: 6 }}>
                  <View style={styles.pillRow}>
                    <View style={[styles.unitPill, isWholesale ? styles.unitPillWholesale : styles.unitPillRetail]}>
                      <Text style={[styles.unitPillText, isWholesale && { color: c.green }]}>
                        {isWholesale ? `GROSIR • Per ${normUnit}` : `ECERAN • Per ${normUnit}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.priceLine}>
                    <Text style={styles.unitPrice}>{rupiah(item.price)}</Text>
                    <Text style={common.meta}>/ {normUnit}</Text>
                  </View>

                  <Text style={common.meta}>
                    {packSize
                      ? `Isi: ${packSize} pcs / ${normUnit} • Total diterima: ${item.quantity * packSize} pcs`
                      : `Satuan: ${normUnit} • Total jumlah: ${item.quantity} ${normUnit}`}
                  </Text>
                </View>

                {/* Layer 3: Bottom Action Row */}
                <View style={styles.itemBottom}>
                  <View>
                    <Text style={common.meta}>Subtotal</Text>
                    <Text style={styles.itemSubtotal}>{rupiah(lineSubtotal)}</Text>
                  </View>

                  <View style={styles.stepper}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Kurangi jumlah ${normUnit}`}
                      disabled={busy || item.quantity <= 1}
                      onPress={() => void changeItem(item, item.quantity - 1)}
                      style={[styles.stepBtn, item.quantity <= 1 && { opacity: 0.4 }]}
                    >
                      <Icon name="remove" size={18} color={c.text} />
                    </Pressable>
                    <Text style={styles.stepLabel}>{item.quantity} {normUnit}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Tambah jumlah ${normUnit}`}
                      disabled={busy}
                      onPress={() => void changeItem(item, item.quantity + 1)}
                      style={styles.stepBtn}
                    >
                      <Icon name="add" size={18} color={c.green} />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}

          {/* 3. Voucher Card (Mock Preview) */}
          <View style={styles.card}>
            <View style={common.between}>
              <View style={common.row}>
                <View style={styles.voucherIconBox}>
                  <Icon name="ticket-outline" size={18} color={c.text} />
                </View>
                <Text style={styles.cardTitle}>Kode Voucher</Text>
                <View style={styles.mockPill}>
                  <Text style={styles.mockPillText}>Mock</Text>
                </View>
              </View>
              {activeVoucher && (
                <View style={styles.voucherActivePill}>
                  <Text style={styles.voucherActiveText}>{activeVoucher.code} Aktif</Text>
                </View>
              )}
            </View>

            <View style={styles.voucherRow}>
              <TextInput
                value={voucherInput}
                onChangeText={setVoucherInput}
                placeholder="Masukkan kode voucher"
                placeholderTextColor={c.muted}
                style={styles.voucherInput}
                autoCapitalize="characters"
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => applyVoucher(voucherInput)}
                style={styles.applyBtn}
              >
                <Text style={styles.applyBtnText}>Pakai</Text>
              </Pressable>
            </View>

            <View style={styles.voucherPillsGrid}>
              {CART_VOUCHERS_MOCK.map((voucher) => {
                const isSelected = activeVoucher?.code === voucher.code;
                return (
                  <Pressable
                    key={voucher.code}
                    accessibilityRole="button"
                    onPress={() => toggleVoucherPill(voucher)}
                    style={[styles.voucherPill, isSelected && styles.voucherPillActive]}
                  >
                    <Text style={styles.voucherPillText}>{voucher.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {activeVoucher && (
              <Text style={common.meta}>
                Simulasi voucher UI (mock) — nominal checkout di server tetap memakai harga barang terverifikasi.
              </Text>
            )}
          </View>

          {/* 4. Payment Summary Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Ringkasan Pembayaran</Text>

            <View style={{ gap: 8 }}>
              <View style={common.between}>
                <Text style={styles.summaryLabel}>Subtotal ({selected.length} dipilih)</Text>
                <Text style={styles.summaryVal}>{rupiah(subtotal)}</Text>
              </View>
              <View style={common.between}>
                <Text style={styles.summaryLabel}>Diskon Voucher (Mock)</Text>
                <Text style={styles.summaryDiscount}>- {rupiah(mockVoucherDiscount)}</Text>
              </View>
            </View>

            <View style={styles.summaryDivider}>
              <Text style={styles.summaryTotalLabel}>Total Pembayaran</Text>
              <Text style={styles.summaryTotalVal}>{rupiah(previewTotal)}</Text>
            </View>

            {mockVoucherDiscount > 0 && (
              <View style={styles.savingsPill}>
                <View style={common.row}>
                  <Icon name="wallet-outline" size={17} color={c.text} />
                  <Text style={styles.savingsText}>Total Hemat (Preview)</Text>
                </View>
                <Text style={styles.savingsAmount}>{rupiah(mockVoucherDiscount)}</Text>
              </View>
            )}
          </View>
        </>
      )}

      {error ? <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backPill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backPillText: { color: c.text, fontSize: 12, fontWeight: '700' },
  countPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
  },
  countPillText: { color: c.green, fontSize: 12, fontWeight: '700' },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hankoBadge: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: c.vermilion,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hankoText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  pageTitle: { color: c.text, fontSize: 22, fontWeight: '700' },
  emptyCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { color: c.text, fontSize: 16, fontWeight: '700' },
  emptySub: { color: c.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  selectAllCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectAllText: { color: c.text, fontSize: 13, fontWeight: '600' },
  itemCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  itemHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  checkBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  photo: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { flex: 1, color: c.text, fontSize: 15, fontWeight: '600', lineHeight: 20, paddingTop: 2 },
  deleteBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginTop: -2, marginRight: -6 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  unitPillWholesale: { backgroundColor: c.mint, borderColor: c.sageBorder },
  unitPillRetail: { backgroundColor: c.page, borderColor: c.border },
  unitPillText: { color: c.text, fontSize: 11, fontWeight: '700' },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  unitPrice: { color: c.text, fontSize: 15, fontWeight: '700' },
  itemBottom: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: c.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemSubtotal: { color: c.text, fontSize: 15, fontWeight: '700' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    padding: 4,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { paddingHorizontal: 8, color: c.text, fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  cardTitle: { color: c.text, fontSize: 15, fontWeight: '700' },
  voucherIconBox: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: c.sakuraSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mockPill: { backgroundColor: c.vermilionSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  mockPillText: { color: c.vermilionText, fontSize: 10, fontWeight: '700' },
  voucherActivePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
  },
  voucherActiveText: { color: c.green, fontSize: 11, fontWeight: '700' },
  voucherRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  voucherInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    color: c.text,
    fontSize: 14,
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: c.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  voucherPillsGrid: { flexDirection: 'row', gap: 8 },
  voucherPill: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.sageBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voucherPillActive: { backgroundColor: c.mint, borderColor: c.green },
  voucherPillText: { color: c.green, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  summaryLabel: { color: c.muted, fontSize: 14 },
  summaryVal: { color: c.text, fontSize: 13, fontWeight: '700' },
  summaryDiscount: { color: c.green, fontSize: 13, fontWeight: '700' },
  summaryDivider: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: c.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryTotalLabel: { color: c.text, fontSize: 15, fontWeight: '700' },
  summaryTotalVal: { color: c.green, fontSize: 18, fontWeight: '700' },
  savingsPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: c.sakuraSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  savingsText: { color: c.text, fontSize: 12, fontWeight: '600' },
  savingsAmount: { color: c.text, fontSize: 14, fontWeight: '700' },
  stickyBar: {
    backgroundColor: c.card,
    borderTopWidth: 1,
    borderTopColor: c.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stickyLabel: { color: c.muted, fontSize: 11 },
  stickyTotal: { color: c.green, fontSize: 17, fontWeight: '700' },
  stickySavings: { color: c.green, fontSize: 11, fontWeight: '700' },
  checkoutCta: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: c.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutCtaText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
