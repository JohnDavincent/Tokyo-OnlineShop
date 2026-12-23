import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shop, type Product, type Unit } from '../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, sellable, unitPrice } from '../lib/catalog';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';
import AddedSheet from './AddedSheet';
import { Text } from './home-text';
import LoginSheet from './LoginSheet';
import { d } from './merchandising';
import { PurchaseQuantity, purchaseQuantity } from './PurchaseQuantity';
import { c, common, Icon, StoreImage } from './ui';

interface QuickAddSheetProps {
  product: Product | null;
  returnTo?: string;
  onClose: () => void;
  onAdded?: () => void;
}

export default function QuickAddSheet({
  product,
  returnTo = '/',
  onClose,
  onAdded,
}: QuickAddSheetProps) {
  const { tokens, ready } = useSession();
  if (!product || !ready) return null;
  // Guests sign in first; the quantity sheet then takes this one's place.
  if (!tokens) return <LoginSheet returnTo={returnTo} onClose={onClose} />;
  return (
    <QuickAddSheetContent
      key={product.productId}
      product={product}
      onClose={onClose}
      onAdded={onAdded}
    />
  );
}

function QuickAddSheetContent({
  product,
  onClose,
  onAdded,
}: {
  product: Product;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const insets = useSafeAreaInsets();

  const fetchDetail = useCallback(() => shop.product(product.productId), [product.productId]);
  const detailQuery = useData(fetchDetail);
  const detail = detailQuery.data;

  const [selectedUnitKey, setSelectedUnitKey] = useState<string>('');
  const [qtyText, setQtyText] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [added, setAdded] = useState(false);

  const availableUnits: Unit[] = useMemo(() => {
    const sourceUnits = detail?.unitList?.length
      ? detail.unitList
          // The detail endpoint omits conversion and discount fields, so keep the list values.
          .map((u) => ({ ...product.unitList?.find((item) => item.unit === u.unit), ...u }))
          .filter((u) => u.id && sellable(u))
      : (product.unitList ?? []).filter(sellable);

    return [...sourceUnits].sort((a, b) => {
      const qa = a.convertQuantity ?? 1;
      const qb = b.convertQuantity ?? 1;
      if (qa !== qb) return qa - qb;
      return unitPrice(a) - unitPrice(b);
    });
  }, [detail, product]);

  const activeUnit = useMemo(() => {
    if (!availableUnits.length) return undefined;
    return (
      availableUnits.find((u) => (u.id || u.unit) === selectedUnitKey) ??
      availableUnits[0]
    );
  }, [availableUnits, selectedUnitKey]);

  const numericQty = purchaseQuantity(qtyText);

  const activePrice = activeUnit ? unitPrice(activeUnit) : 0;
  const subtotal = activePrice * numericQty;
  const activeKey = activeUnit?.id || activeUnit?.unit;

  // The smallest unit is the reference for "1 Dus = N Pcs" and the quick amounts.
  const smallest = availableUnits[0];
  const smallestKey = smallest?.id || smallest?.unit;
  const perUnit = (unit: Unit) => (unit.convertQuantity ?? 1) / (smallest?.convertQuantity ?? 1);

  const change = (unitKey: string | undefined, qty: string) => {
    if (unitKey) setSelectedUnitKey(unitKey);
    setQtyText(qty);
    setSubmitError('');
  };

  // Suggest a larger unit only when it covers exactly this quantity for less money.
  const cheaper =
    activeKey === smallestKey
      ? availableUnits
          .slice(1)
          .map((unit) => {
            const count = numericQty / perUnit(unit);
            return { unit, count, saving: subtotal - count * unitPrice(unit) };
          })
          .filter((option) => perUnit(option.unit) > 1 && Number.isInteger(option.count) && option.saving > 0)
          .sort((x, y) => y.saving - x.saving)[0]
      : undefined;

  const primaryImage =
    detail?.imageList?.find((img) => img.isPrimary)?.url ??
    detail?.imageList?.[0]?.url ??
    product.url;

  async function handleSubmit() {
    if (submitting) return;

    if (!activeUnit?.id) {
      setSubmitError('Satuan produk belum siap. Silakan coba sesaat lagi.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      await shop.add(product.productId, activeUnit.id, numericQty);
      onAdded?.();
      setAdded(true);
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : 'Gagal menambahkan ke keranjang.');
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = submitError || detailQuery.error;
  const blocked = submitting || detailQuery.loading || !activeUnit?.id;

  if (added && activeUnit) {
    return (
      <AddedSheet
        name={detail?.name ?? product.productName}
        image={primaryImage}
        amount={`${numericQty} ${normalizeUnitLabel(activeUnit.unit)}`}
        total={subtotal}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={[styles.content, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.header}>
              <View style={styles.thumb}>
                <StoreImage url={primaryImage} label={product.productName} size={24} />
              </View>
              <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
                {detail?.name ?? product.productName}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tutup"
                onPress={onClose}
                style={styles.closeBtn}
              >
                <Icon name="close" size={22} color={c.text} />
              </Pressable>
            </View>

            <View style={styles.section}>
              <View style={common.between}>
                <Text style={styles.sectionTitle}>Beli per</Text>
                {detailQuery.loading && <ActivityIndicator size="small" color={c.green} />}
              </View>
              {availableUnits.length === 0 && !detailQuery.loading ? (
                <Text style={styles.unitNote}>Produk belum memiliki satuan yang tersedia.</Text>
              ) : (
                <View style={styles.unitGrid}>
                  {availableUnits.map((unit) => {
                    const key = unit.id || unit.unit;
                    const active = activeKey === key;
                    const label = normalizeUnitLabel(unit.unit);
                    return (
                      <Pressable
                        key={key}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => change(key, '1')}
                        style={[styles.unitCard, active && styles.selected]}
                      >
                        <Text style={styles.unitName}>{label}</Text>
                        <Text style={styles.unitPrice}>{rupiah(unitPrice(unit))}</Text>
                        {isDiscounted(unit) && <Text style={styles.oldPrice}>{rupiah(unit.sellPrice)}</Text>}
                        {availableUnits.length > 1 && (
                          <Text style={styles.unitNote}>
                            {perUnit(unit) > 1
                              ? `1 ${label} = ${perUnit(unit)} ${normalizeUnitLabel(smallest!.unit)}`
                              : 'Satuan eceran'}
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.quantity}>
              <View style={common.between}>
                <Text style={styles.sectionTitle}>Jumlah</Text>
                <PurchaseQuantity large value={qtyText} onChange={(value) => change(activeKey, value)} />
              </View>
              <View style={styles.chips}>
                {([[1, '1'], [6, '6 · ½ lusin'], [12, '12 · 1 lusin']] as const).map(([amount, label]) => {
                  const active = activeKey === smallestKey && numericQty === amount;
                  return (
                    <Pressable
                      key={amount}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => change(smallestKey, String(amount))}
                      style={[styles.chip, active && styles.chipSelected]}
                    >
                      <Text style={styles.chipText}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {cheaper && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => change(cheaper.unit.id || cheaper.unit.unit, String(cheaper.count))}
                  style={styles.saving}
                >
                  <Text style={styles.savingText}>
                    Ganti ke {cheaper.count} {normalizeUnitLabel(cheaper.unit.unit)}, hemat {rupiah(cheaper.saving)}.
                  </Text>
                </Pressable>
              )}
            </View>

            {displayError ? (
              <Text accessibilityLiveRegion="polite" style={common.error}>
                {displayError}
              </Text>
            ) : null}

            <View style={styles.footer}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text accessibilityLiveRegion="polite" style={styles.total}>{rupiah(subtotal)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: blocked }}
                disabled={blocked}
                onPress={() => void handleSubmit()}
                style={[styles.cta, blocked && { opacity: 0.6 }]}
              >
                {submitting && <ActivityIndicator size="small" color="#FFFFFF" />}
                <Text style={styles.ctaText}>
                  {submitting
                        ? 'Menambahkan...'
                        : detailQuery.loading
                          ? 'Memuat satuan...'
                          : 'Tambah keranjang'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30, 36, 33, 0.45)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', backgroundColor: c.card, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: d.line,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, color: c.text, fontFamily: d.display, fontSize: 22, lineHeight: 28 },
  closeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F4F4F0', alignItems: 'center', justifyContent: 'center' },
  section: { gap: 8 },
  sectionTitle: { color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  unitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  unitCard: {
    flexGrow: 1,
    flexBasis: '45%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: d.line,
    backgroundColor: c.card,
  },
  selected: { borderColor: c.green, backgroundColor: c.mint },
  unitName: { color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  unitPrice: { color: c.green, fontSize: 19, lineHeight: 26, fontWeight: '700' },
  oldPrice: { color: d.muted, fontSize: 13, textDecorationLine: 'line-through' },
  unitNote: { color: d.muted, fontSize: 13, lineHeight: 18 },
  quantity: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 44,
    minWidth: 56,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: d.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { borderColor: c.green, backgroundColor: c.mint },
  chipText: { color: c.text, fontSize: 14, fontWeight: '600' },
  saving: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, backgroundColor: c.mint },
  savingText: { color: c.green, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  footer: { gap: 12, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#E5E8E3' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { color: d.muted, fontSize: 15 },
  total: { color: c.text, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  cta: { height: 54, borderRadius: 10, backgroundColor: c.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ctaText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
