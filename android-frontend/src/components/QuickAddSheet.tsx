import { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shop, type Product, type Unit } from '../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, sellable, unitPrice } from '../lib/catalog';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';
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
  if (!product) return null;
  return (
    <QuickAddSheetContent
      key={product.productId}
      product={product}
      returnTo={returnTo}
      onClose={onClose}
      onAdded={onAdded}
    />
  );
}

function QuickAddSheetContent({
  product,
  returnTo,
  onClose,
  onAdded,
}: {
  product: Product;
  returnTo: string;
  onClose: () => void;
  onAdded?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { tokens } = useSession();

  const fetchDetail = useCallback(() => shop.product(product.productId), [product.productId]);
  const detailQuery = useData(fetchDetail);
  const detail = detailQuery.data;

  const [selectedUnitKey, setSelectedUnitKey] = useState<string>('');
  const [qtyText, setQtyText] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const availableUnits: Unit[] = useMemo(() => {
    const sourceUnits = detail?.unitList?.length
      ? detail.unitList.filter((u) => u.id && sellable(u))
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
  const activeUnitLabel = activeUnit ? normalizeUnitLabel(activeUnit.unit) : 'Unit';
  const primaryImage =
    detail?.imageList?.find((img) => img.isPrimary)?.url ??
    detail?.imageList?.[0]?.url ??
    product.url;

  async function handleSubmit() {
    if (submitting) return;

    if (!tokens) {
      onClose();
      router.push({ pathname: '/account', params: { returnTo } });
      return;
    }

    if (!activeUnit?.id) {
      setSubmitError('Satuan produk belum siap. Silakan coba sesaat lagi.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      await shop.add(product.productId, activeUnit.id, numericQty);
      onAdded?.();
      onClose();
      Alert.alert(
        'Ditambahkan ke keranjang',
        `${numericQty} ${activeUnitLabel} • ${product.productName}`,
        [
          { text: 'Lanjut belanja', style: 'cancel' },
          { text: 'Buka keranjang', onPress: () => router.navigate('/cart') },
        ],
      );
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : 'Gagal menambahkan ke keranjang.');
    } finally {
      setSubmitting(false);
    }
  }

  const displayError = submitError || detailQuery.error;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: Math.max(16, insets.bottom + 12) }]}>
          {/* Drag Handle */}
          <View style={styles.handle} />

          {/* Sheet Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.thumb}>
                <StoreImage url={primaryImage} label={product.productName} size={24} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title} accessibilityRole="header">
                  Tambah ke Keranjang
                </Text>
                <Text numberOfLines={1} style={common.meta}>
                  {detail?.name ?? product.productName}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup jendela tambah ke keranjang"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Icon name="close" size={20} color={c.text} />
            </Pressable>
          </View>

          {/* Purchase Unit Cards ("Pilih Satuan") */}
          <View style={styles.section}>
            <View style={common.between}>
              <Text style={styles.sectionTitle}>Pilih Satuan</Text>
              {detailQuery.loading && <ActivityIndicator size="small" color={c.green} />}
            </View>

            {availableUnits.length === 0 && !detailQuery.loading ? (
              <Text style={common.meta}>Produk belum memiliki satuan yang tersedia.</Text>
            ) : (
              <View style={styles.unitGrid}>
                {availableUnits.map((unitItem, idx) => {
                  const key = unitItem.id || unitItem.unit;
                  const active = (activeUnit?.id || activeUnit?.unit) === key;
                  const label = normalizeUnitLabel(unitItem.unit);
                  const isWholesale =
                    label === 'Dus' ||
                    (unitItem.convertQuantity != null && unitItem.convertQuantity > 1) ||
                    (availableUnits.length > 1 && idx === availableUnits.length - 1);
                  const discounted = isDiscounted(unitItem);

                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => setSelectedUnitKey(key)}
                      style={[
                        styles.unitCard,
                        isWholesale ? styles.unitCardGrosir : styles.unitCardRetail,
                        active && styles.unitCardActive,
                      ]}
                    >
                      <View style={styles.unitCardTop}>
                        <Text
                          style={[
                            styles.unitTag,
                            isWholesale && { color: c.green },
                          ]}
                        >
                          {isWholesale ? `GROSIR / ${label.toUpperCase()}` : 'ECERAN'}
                        </Text>
                        {active && (
                          <Icon name="checkmark-circle" size={18} color={c.green} />
                        )}
                      </View>
                      <View>
                        <Text
                          style={[
                            styles.unitPrice,
                            isWholesale && { color: c.green },
                          ]}
                        >
                          {rupiah(unitPrice(unitItem))}
                        </Text>
                        <Text
                          style={[
                            styles.unitSub,
                            isWholesale && { color: c.green },
                          ]}
                        >
                          / {label}
                          {unitItem.convertQuantity && unitItem.convertQuantity > 1
                            ? ` • ${unitItem.convertQuantity} pcs`
                            : ''}
                          {discounted ? ' • Promo' : ''}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={common.between}>
            <Text style={styles.sectionTitle}>Jumlah</Text>
            <PurchaseQuantity value={qtyText} onChange={setQtyText} />
          </View>

          {displayError ? (
            <Text accessibilityLiveRegion="polite" style={common.error}>
              {displayError}
            </Text>
          ) : null}

          {/* Bottom Action Area */}
          <View style={styles.footer}>
            <View style={common.between}>
              <Text style={styles.subtotalLabel}>
                Subtotal • {numericQty} {activeUnitLabel}
              </Text>
              <Text style={styles.subtotalValue}>{rupiah(subtotal)}</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={submitting || (!!tokens && (detailQuery.loading || !activeUnit?.id))}
              onPress={() => void handleSubmit()}
              style={[
                styles.ctaBtn,
                (submitting || (!!tokens && (detailQuery.loading || !activeUnit?.id))) && {
                  opacity: 0.6,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : null}
              <Text style={styles.ctaText}>
                {!tokens
                  ? 'Masuk untuk Tambah ke Keranjang'
                  : submitting
                    ? 'Menambahkan...'
                    : detailQuery.loading
                      ? 'Memuat satuan...'
                      : `Tambah ke Keranjang • ${rupiah(subtotal)}`}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(30, 36, 33, 0.42)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: c.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: c.border,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: c.text, fontSize: 18, fontWeight: '700' },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: 8 },
  sectionTitle: { color: c.text, fontSize: 13, fontWeight: '600' },
  unitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitCard: {
    flexGrow: 1,
    minWidth: '46%',
    borderRadius: 16,
    padding: 12,
    gap: 6,
    justifyContent: 'space-between',
  },
  unitCardRetail: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
  },
  unitCardGrosir: {
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
  },
  unitCardActive: {
    borderWidth: 2,
    borderColor: c.green,
  },
  unitCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unitTag: { color: c.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  unitPrice: { color: c.text, fontSize: 15, fontWeight: '700' },
  unitSub: { color: c.muted, fontSize: 12 },
  footer: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: c.border,
    gap: 10,
  },
  subtotalLabel: { color: c.muted, fontSize: 14 },
  subtotalValue: { color: c.text, fontSize: 18, fontWeight: '700' },
  ctaBtn: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: c.green,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
