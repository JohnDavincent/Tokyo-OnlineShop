import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import AddedSheet from '../../components/AddedSheet';
import { Text } from '../../components/home-text';
import LoginSheet from '../../components/LoginSheet';
import { d } from '../../components/merchandising';
import { PurchaseQuantity, purchaseQuantity } from '../../components/PurchaseQuantity';
import { c, common, Icon, Notice, Screen, StoreImage } from '../../components/ui';
import { VariantPicker } from '../../components/VariantPicker';
import { type ProductDetail, shop } from '../../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, sellable, unitPrice } from '../../lib/catalog';
import { useSession } from '../../lib/session';
import { useData } from '../../lib/use-data';

type DetailUnit = ProductDetail['unitList'][number];
const unitSize = (unit: DetailUnit) => unit.convertUnit ?? unit.convertQuantity ?? 1;
const unitWord = (unit: DetailUnit) => normalizeUnitLabel(unit.unit).toLowerCase();

/**
 * What the shopper saves by buying the larger unit instead of the smallest one.
 * The cart charges the price of the unit that was added, so the offer to switch (`switchTo`)
 * appears only when the larger unit covers exactly the chosen quantity.
 */
function bulkSaving(units: DetailUnit[], unit: DetailUnit, quantity: number) {
  const [smallest, ...larger] = units;
  const offers = larger.map((option) => {
    const size = unitSize(option) / unitSize(smallest);
    return { option, size, saving: size * unitPrice(smallest) - unitPrice(option) };
  }).filter(({ size, saving }) => size > 1 && Number.isInteger(size) && saving > 0);

  if (unit.id !== smallest.id) {
    const own = offers.find(({ option }) => option.id === unit.id);
    return own && { text: `Beli ${quantity} ${unitWord(unit)}, hemat ${rupiah(own.saving * quantity)}` };
  }
  const exact = offers.filter(({ size }) => quantity % size === 0)
    .sort((a, b) => b.saving / b.size - a.saving / a.size)[0];
  if (exact) {
    const count = quantity / exact.size;
    return {
      text: `Ganti ke ${count} ${unitWord(exact.option)}, hemat ${rupiah(exact.saving * count)}`,
      switchTo: exact.option, count,
    };
  }
  const next = offers[0];
  if (!next) return undefined;
  const count = Math.ceil(quantity / next.size);
  return { text: `Beli ${count * next.size} ${unitWord(smallest)}, hemat ${rupiah(next.saving * count)}` };
}

export default function ProductRoute() {
  const { id, unit } = useLocalSearchParams<{ id: string; unit?: string }>();
  return <ProductScreen key={id} id={id} preferredUnit={unit} />;
}

function ProductScreen({ id, preferredUnit }: { id: string; preferredUnit?: string }) {
  const { tokens } = useSession();
  const fetchProduct = useCallback(() => shop.product(id), [id]);
  const product = useData(fetchProduct, !!id);
  const cart = useData(shop.cart, !!tokens);
  const [selected, setSelected] = useState<string>();
  const [qtyText, setQtyText] = useState('1');
  const [busy, setBusy] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [added, setAdded] = useState<{ amount: string; total: number }>();
  const detail = product.data;
  const groupSlug = detail?.groupSlug ?? '';
  const fetchVariants = useCallback(() => shop.variants(groupSlug), [groupSlug]);
  const variants = useData(fetchVariants, !!groupSlug);
  const hasFlavours = (variants.data?.length ?? 0) > 1;
  const units = (detail?.unitList ?? [])
    .filter((unit) => unit.id && sellable(unit))
    .sort((a, b) => unitSize(a) - unitSize(b));
  const unit = units.find((option) => option.id === selected)
    ?? units.find((option) => option.unit === preferredUnit) ?? units[0];
  const quantity = purchaseQuantity(qtyText);
  const unitLabel = unit && normalizeUnitLabel(unit.unit);
  const smallest = units[0];
  // Sizes count the base unit. That is the smallest unit on sale, or a single pcs when even that one is a bundle.
  const baseWord = smallest && (unitSize(smallest) > 1 ? 'pcs' : unitWord(smallest));
  const bulk = unit && bulkSaving(units, unit, quantity);
  const cartCount = tokens ? (cart.data?.itemList ?? []).reduce((sum, item) => sum + item.quantity, 0) : 0;
  const images = (detail?.imageList ?? [])
    .filter((image) => image.url)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .map((image) => image.url);

  const change = (unitId: string | undefined, nextQuantity: string) => {
    setSelected(unitId);
    setQtyText(nextQuantity);
  };

  async function add() {
    if (busy || !unit?.id) return;
    if (!tokens) {
      setShowLogin(true);
      return;
    }
    setBusy(true);
    try {
      await shop.add(id, unit.id, quantity);
      void cart.reload();
      setAdded({ amount: `${quantity} ${unitLabel}`, total: unitPrice(unit) * quantity });
    } catch (cause) {
      Alert.alert('Gagal menambah barang', cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      scroll={false}
      header={(
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Kembali" style={styles.back}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
          >
            <Icon name="arrow-back" size={18} color={c.text} />
            <Text style={styles.backText}>Kembali</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={cartCount ? `Buka keranjang, ${cartCount} barang` : 'Buka keranjang'}
            style={styles.cartButton} onPress={() => router.navigate('/cart')}
          >
            <Icon name="cart-outline" size={23} />
            <View style={styles.cartBadge} importantForAccessibility="no-hide-descendants">
              <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
            </View>
          </Pressable>
        </View>
      )}
      footer={!product.loading && !product.error && unit && (
        <View style={styles.footer}>
          <View style={styles.footerContent}>
            <View style={common.between}>
              <Text style={styles.totalLabel}>Total {quantity} {unitWord(unit)}</Text>
              <Text accessibilityLiveRegion="polite" style={styles.total}>{rupiah(unitPrice(unit) * quantity)}</Text>
            </View>
            <Pressable
              accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={add}
              style={({ pressed }) => [styles.addButton, (pressed || busy) && styles.addButtonFaded]}
            >
              <Text style={styles.addLabel}>{busy ? 'Menambahkan…' : 'Tambah keranjang'}</Text>
            </Pressable>
          </View>
        </View>
      )}
    >
      <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {product.loading || product.error ? (
          <View style={styles.notice}>
            <Notice loading={product.loading} message={product.error} retry={product.error ? product.reload : undefined} />
          </View>
        ) : detail && (
          <>
            <ProductGallery images={images} name={detail.name} />

            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>{detail.name}</Text>
              <Text style={styles.subtitle}>
                {detail.variantName ? `${hasFlavours ? 'Rasa ' : ''}${detail.variantName} · ` : ''}
                {unit && detail.stock !== 0
                  ? <Text style={[styles.subtitle, { color: c.green }]}>Stok tersedia</Text>
                  : <Text style={[styles.subtitle, { color: d.red }]}>Stok habis</Text>}
              </Text>
            </View>

            {variants.error ? (
              <View style={styles.notice}><Notice message={variants.error} retry={variants.reload} /></View>
            ) : (variants.loading || hasFlavours) && (
              <View style={styles.variants}>
                <Text accessibilityRole="header" style={[styles.sectionTitle, styles.variantsTitle]}>Pilih rasa</Text>
                <VariantPicker variants={variants.loading ? undefined : variants.data} currentId={id} unit={unit?.unit} />
              </View>
            )}

            <Section title="Beli per">
              {unit ? (
                <View style={styles.unitList} accessibilityRole="radiogroup">
                  {units.map((choice) => {
                    const isSelected = choice.id === unit.id;
                    return (
                      <Pressable
                        key={choice.id} accessibilityRole="radio" accessibilityState={{ checked: isSelected }}
                        onPress={() => change(choice.id, '1')}
                        style={[styles.unitCard, isSelected && styles.selectedUnit]}
                      >
                        <View>
                          <Text style={styles.unitPrice}>{rupiah(unitPrice(choice))}</Text>
                          {isDiscounted(choice) && <Text style={styles.oldPrice}>{rupiah(choice.sellPrice)}</Text>}
                        </View>
                        <View style={styles.unitInfo}>
                          <Text style={styles.unitName}>{normalizeUnitLabel(choice.unit)}</Text>
                          {(units.length > 1 || unitSize(choice) > 1) && (
                            <Text style={styles.unitNote}>
                              {unitSize(choice) > 1 ? `isi ${unitSize(choice)} ${baseWord}` : 'satuan eceran'}
                            </Text>
                          )}
                        </View>
                        {isSelected && <View style={styles.check}><Icon name="checkmark-sharp" size={15} color={c.card} /></View>}
                      </Pressable>
                    );
                  })}
                </View>
              ) : <Text style={styles.unitNote}>Produk belum tersedia untuk dipesan.</Text>}
            </Section>

            {unit && (
              <View style={[styles.section, styles.quantitySection]}>
                <View style={common.between}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Jumlah</Text>
                  <PurchaseQuantity large outlined value={qtyText} onChange={(value) => change(unit.id, value)} />
                </View>
                {bulk && (
                  <Pressable
                    accessibilityRole={bulk.switchTo ? 'button' : 'text'} disabled={!bulk.switchTo}
                    onPress={() => bulk.switchTo && change(bulk.switchTo.id, String(bulk.count))}
                    style={styles.saving}
                  >
                    <View style={styles.savingTag}><Text style={styles.savingTagText}>Diskon</Text></View>
                    <Text accessibilityLiveRegion="polite" style={styles.savingText}>{bulk.text}</Text>
                    {bulk.switchTo && <Icon name="chevron-forward" size={18} color="#8E1F1A" />}
                  </Pressable>
                )}
              </View>
            )}

            <Section title="Keterangan">
              <View>
                {!!detail.baseWeight && <ProductSpec label="Berat" value={`${detail.baseWeight} gram${baseWord === 'pcs' ? ' per pcs' : ''}`} />}
                {!!detail.brand && <ProductSpec label="Merek" value={detail.brand} />}
                {!!detail.category && <ProductSpec label="Kategori" value={detail.category} />}
                {!!detail.description && <Text style={styles.description}>{detail.description}</Text>}
              </View>
            </Section>
          </>
        )}
      </ScrollView>
      {added && (
        <AddedSheet name={detail?.name ?? ''} image={images[0]} {...added} onClose={() => setAdded(undefined)} />
      )}
      {showLogin && <LoginSheet returnTo={'/product/' + id} onClose={() => setShowLogin(false)} />}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ProductSpec({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <Text style={styles.specLabel}>{label}</Text>
      <Text style={styles.specValue}>{value}</Text>
    </View>
  );
}

function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  return (
    <View style={styles.gallery} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {images.length > 1 && width > 0 ? (
        <>
          <ScrollView
            key={width} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={({ nativeEvent }) => setPage(Math.round(nativeEvent.contentOffset.x / width))}
          >
            {images.map((url, index) => (
              <View key={`${index}-${url}`} style={[styles.photo, { width }]}>
                <StoreImage url={url} label={`${name}, foto ${index + 1}`} size={60} fit="cover" />
              </View>
            ))}
          </ScrollView>
          <Text style={styles.photoCount}>{page + 1} / {images.length}</Text>
        </>
      ) : (
        <View style={styles.photo}><StoreImage url={images[0]} label={name} size={60} fit="cover" /></View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, backgroundColor: d.band, borderBottomWidth: 4, borderBottomColor: c.sakuraBlush },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: d.bandLine, backgroundColor: c.card },
  backText: { color: c.text, fontSize: 15, fontWeight: '700' },
  cartButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: d.bandLine, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  cartBadge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: d.red, alignItems: 'center' },
  cartBadgeText: { color: c.card, fontSize: 12, lineHeight: 20, fontWeight: '700' },
  page: { flex: 1, backgroundColor: c.card },
  content: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingBottom: 20 },
  notice: { paddingHorizontal: 20, paddingTop: 20 },
  gallery: { height: 300, backgroundColor: '#E9EEEA' },
  photo: { height: 300, alignItems: 'center', justifyContent: 'center' },
  photoCount: { position: 'absolute', right: 12, bottom: 12, borderRadius: 12, backgroundColor: c.card, paddingVertical: 3, paddingHorizontal: 10, color: d.muted, fontSize: 13, fontWeight: '700' },
  heading: { paddingHorizontal: 20, paddingTop: 18, gap: 4 },
  title: { color: c.text, fontFamily: d.display, fontSize: 25, lineHeight: 32 },
  subtitle: { color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  section: { paddingHorizontal: 20, paddingTop: 20, gap: 12 },
  sectionTitle: { color: c.text, fontFamily: d.display, fontSize: 20, lineHeight: 26 },
  variants: { paddingTop: 20, gap: 6 },
  variantsTitle: { paddingHorizontal: 20 },
  unitList: { gap: 10 },
  unitCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: d.line, backgroundColor: c.card },
  selectedUnit: { borderColor: c.green, backgroundColor: c.mint },
  check: { position: 'absolute', right: -6, top: -8, width: 24, height: 24, borderRadius: 12, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  unitInfo: { flexShrink: 1, alignItems: 'flex-end' },
  unitName: { textTransform: 'capitalize', color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  unitPrice: { color: c.green, fontSize: 21, lineHeight: 28, fontWeight: '800' },
  oldPrice: { color: d.muted, fontSize: 14, lineHeight: 19, fontWeight: '600', textDecorationLine: 'line-through' },
  unitNote: { color: d.muted, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  quantitySection: { paddingBottom: 2 },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: d.pink },
  savingTag: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 8, backgroundColor: d.red },
  savingTagText: { color: c.card, fontSize: 14, lineHeight: 20, fontWeight: '800' },
  savingText: { flex: 1, color: '#8E1F1A', fontSize: 15, lineHeight: 21, fontWeight: '700' },
  spec: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#E3E9E5' },
  specLabel: { color: d.muted, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  specValue: { flexShrink: 1, color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'right' },
  description: { color: c.text, fontSize: 16, lineHeight: 23, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E3E9E5' },
  footer: { backgroundColor: c.card, borderTopWidth: 1, borderTopColor: d.line },
  footerContent: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 18, gap: 10 },
  totalLabel: { flexShrink: 1, color: d.muted, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  total: { color: c.text, fontSize: 27, lineHeight: 34, fontWeight: '800' },
  addButton: { height: 54, borderRadius: 12, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  addButtonFaded: { opacity: 0.62 },
  addLabel: { color: c.card, fontSize: 17, fontWeight: '700' },
});
