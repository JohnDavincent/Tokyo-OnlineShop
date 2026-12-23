import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AddedSheet from '../../components/AddedSheet';
import LoginSheet from '../../components/LoginSheet';
import { PurchaseQuantity, purchaseQuantity } from '../../components/PurchaseQuantity';
import { c, common, Icon, Notice, Screen, StoreImage } from '../../components/ui';
import { shop } from '../../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, sellable, unitPrice } from '../../lib/catalog';
import { useSession } from '../../lib/session';
import { useData } from '../../lib/use-data';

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
  const [wishlisted, setWishlisted] = useState(false);
  const detail = product.data;
  const units = (detail?.unitList ?? []).filter((unit) => unit.id && sellable(unit));
  const unit = units.find((option) => option.id === selected)
    ?? units.find((option) => option.unit === preferredUnit) ?? units[0];
  const retailSize = Math.min(...units.map((option) => option.convertUnit ?? option.convertQuantity ?? 1));
  const quantity = purchaseQuantity(qtyText);
  const unitLabel = unit && normalizeUnitLabel(unit.unit);
  const cartCount = tokens ? (cart.data?.itemList ?? []).reduce((sum, item) => sum + item.quantity, 0) : 0;
  const images = (detail?.imageList ?? [])
    .filter((image) => image.url)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .map((image) => image.url);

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
      header={(
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Kembali" style={styles.headerButton}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
          >
            <Icon name="arrow-back" color={c.text} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>Detail Produk</Text>
          <Pressable
            accessibilityRole="togglebutton" accessibilityState={{ checked: wishlisted }}
            accessibilityLabel={wishlisted ? 'Hapus dari favorit' : 'Simpan ke favorit'}
            style={styles.headerButton} onPress={() => setWishlisted((previous) => !previous)}
          >
            <Icon name={wishlisted ? 'heart' : 'heart-outline'} color={wishlisted ? c.vermilion : c.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={cartCount ? `Buka keranjang, ${cartCount} barang` : 'Buka keranjang'}
            style={styles.headerButton} onPress={() => router.navigate('/cart')}
          >
            <Icon name="cart-outline" color={c.text} />
            {cartCount > 0 && (
              <View style={styles.cartBadge} importantForAccessibility="no-hide-descendants">
                <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      )}
      footer={!product.loading && !product.error && unit && (
        <View style={styles.footer}>
          <View style={styles.footerContent}>
            <View style={common.between}>
              <Text style={styles.subtotalLabel}>Subtotal • {quantity} {unitLabel}</Text>
              <Text style={styles.subtotal}>{rupiah(unitPrice(unit) * quantity)}</Text>
            </View>
            <Pressable
              accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={add}
              style={({ pressed }) => [styles.addButton, (pressed || busy) && styles.addButtonFaded]}
            >
              <Text style={styles.addLabel}>{busy ? 'Menambahkan…' : 'Tambah ke Keranjang'}</Text>
            </Pressable>
          </View>
        </View>
      )}
    >
      {product.loading ? <Notice loading /> : product.error ? <Notice message={product.error} retry={product.reload} />
        : detail && (
          <>
            <ProductGallery images={images} name={detail.name} />

            <View style={common.card}>
              {unit && detail.stock != null && detail.stock > 0 && (
                <View style={styles.stockBadge}>
                  <Text style={[common.meta, styles.stockText]}>Stok tersedia</Text>
                </View>
              )}
              <Text accessibilityRole="header" style={common.title}>{detail.name}</Text>
              {(detail.baseWeight || detail.brand || detail.category) ? (
                <View style={styles.specGrid}>
                  {detail.baseWeight != null && detail.baseWeight > 0 && (
                    <ProductSpec label="Berat dasar" value={`${detail.baseWeight} g`} />
                  )}
                  {!!detail.brand && <ProductSpec label="Merek" value={detail.brand} />}
                  {!!detail.category && <ProductSpec label="Kategori" value={detail.category} />}
                </View>
              ) : null}
              {!!detail.description && <Text style={common.body}>{detail.description}</Text>}
            </View>

            <View style={common.card}>
              <Text accessibilityRole="header" style={common.label}>Pilih Satuan Pembelian</Text>
              {unit ? (
                <View style={styles.unitGrid}>
                  {units.map((choice) => {
                    const isSelected = choice.id === unit.id;
                    const label = normalizeUnitLabel(choice.unit);
                    const wholesale = label === 'Dus' || (choice.convertUnit ?? choice.convertQuantity ?? 1) > retailSize;

                    return (
                      <Pressable
                        key={choice.id} accessibilityRole="radio" accessibilityState={{ checked: isSelected }}
                        onPress={() => setSelected(choice.id)}
                        style={[styles.unitCard, wholesale && styles.wholesale, isSelected && styles.selectedUnit]}
                      >
                        <View style={styles.unitTop}>
                          <Text style={styles.unitTag}>{wholesale ? 'GROSIR' : 'ECERAN'}</Text>
                          {isSelected && <Icon name="checkmark-circle" size={18} />}
                        </View>
                        <View>
                          <Text style={styles.unitPrice}>{rupiah(unitPrice(choice))}</Text>
                          <Text style={common.meta}>/ {label}</Text>
                          {isDiscounted(choice) && <Text style={styles.oldPrice}>{rupiah(choice.sellPrice)}</Text>}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : <Text style={common.meta}>Produk belum tersedia untuk dipesan.</Text>}
            </View>

            {unit && (
              <View style={[common.card, styles.quantityCard]}>
                <View>
                  <Text accessibilityRole="header" style={common.label}>Jumlah</Text>
                  <Text style={common.meta}>{unitLabel}</Text>
                </View>
                <PurchaseQuantity value={qtyText} onChange={setQtyText} />
              </View>
            )}
          </>
        )}
      {added && (
        <AddedSheet name={detail?.name ?? ''} image={images[0]} {...added} onClose={() => setAdded(undefined)} />
      )}
      {showLogin && <LoginSheet returnTo={'/product/' + id} onClose={() => setShowLogin(false)} />}
    </Screen>
  );
}

function ProductSpec({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <Text style={common.meta}>{label}</Text>
      <Text style={common.label}>{value}</Text>
    </View>
  );
}

function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const hasMultiple = images.length > 1;
  const current = Math.min(page, Math.max(0, images.length - 1));

  return (
    <View style={styles.gallery}>
      <View
        style={styles.photoFrame}
        onLayout={({ nativeEvent }) => {
          const nextWidth = nativeEvent.layout.width;
          if (nextWidth !== width) {
            setWidth(nextWidth);
            setPage(0);
            scroll.current?.scrollTo({ x: 0, animated: false });
          }
        }}
      >
        {hasMultiple && width > 0 ? (
          <ScrollView
            ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={({ nativeEvent }) => setPage(Math.round(nativeEvent.contentOffset.x / width))}
          >
            {images.map((url, index) => (
              <View key={`${index}-${url}`} style={[styles.photo, { width }]}>
                <StoreImage url={url} label={`${name}, foto ${index + 1}`} size={60} />
              </View>
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.photo, styles.singlePhoto]}><StoreImage url={images[0]} label={name} size={60} /></View>
        )}
        {hasMultiple && (
          <Text style={styles.photoCount} pointerEvents="none">{current + 1} / {images.length}</Text>
        )}
      </View>
      {hasMultiple && (
        <View style={styles.photoDots}>
          {images.map((url, index) => (
            <Pressable
              key={`${index}-${url}`} accessibilityRole="button" accessibilityLabel={`Foto ${index + 1}`}
              accessibilityState={{ selected: current === index }} style={styles.dotButton}
              onPress={() => {
                setPage(index);
                scroll.current?.scrollTo({ x: width * index, animated: true });
              }}
            >
              <View style={[styles.dot, current === index && styles.currentDot]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { ...common.row, minHeight: 59, paddingHorizontal: 14, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.border },
  headerButton: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: c.border, backgroundColor: c.page, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...common.title, fontSize: 19, flex: 1 },
  cartBadge: { position: 'absolute', top: -3, right: -4, minWidth: 18, borderRadius: 10, backgroundColor: c.green, alignItems: 'center', paddingHorizontal: 3, paddingVertical: 2 },
  cartBadgeText: { color: c.card, fontSize: 10, fontWeight: '800' },
  gallery: { padding: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.card },
  photoFrame: { width: '100%', aspectRatio: 4 / 3, maxHeight: 380, overflow: 'hidden', borderRadius: 10 },
  photo: { height: '100%', padding: 12, alignItems: 'center', justifyContent: 'center' },
  singlePhoto: { width: '100%' },
  photoCount: { position: 'absolute', right: 10, bottom: 10, borderRadius: 12, backgroundColor: c.page, borderWidth: 1, borderColor: c.border, paddingVertical: 3, paddingHorizontal: 8, color: c.muted, fontSize: 12, fontWeight: '600' },
  photoDots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  dotButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 6, borderRadius: 4, backgroundColor: c.muted },
  currentDot: { width: 22, backgroundColor: c.green },
  stockBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: c.mint },
  stockText: { color: c.green, fontWeight: '700' },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  spec: { flexGrow: 1, flexBasis: 84, borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 8, backgroundColor: c.page },
  unitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitCard: { flexGrow: 1, flexBasis: '46%', minHeight: 94, justifyContent: 'space-between', borderWidth: 2, borderColor: c.border, borderRadius: 12, padding: 10, gap: 8 },
  wholesale: { backgroundColor: c.mint, borderColor: c.sageBorder },
  selectedUnit: { borderColor: c.green },
  unitTop: { ...common.between, minHeight: 18 },
  unitTag: { color: c.green, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  unitPrice: { ...common.price, fontSize: 18, color: c.text },
  oldPrice: { ...common.meta, textDecorationLine: 'line-through' },
  quantityCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  footer: { backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.border },
  footerContent: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  subtotalLabel: { ...common.meta, flex: 1, fontSize: 14, lineHeight: 20 },
  subtotal: { ...common.price, fontSize: 19, color: c.text, textAlign: 'right' },
  addButton: { minHeight: 48, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  addButtonFaded: { opacity: 0.62 },
  addLabel: { color: c.card, fontSize: 15, fontWeight: '800', textAlign: 'center' },
});
