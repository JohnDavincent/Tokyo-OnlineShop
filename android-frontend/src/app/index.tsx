import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Linking, Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from '../components/home-text';
import {
  CategoryTile,
  d,
  FlashSaleSection,
  ProductTile,
  PromoSection,
  Rail,
  SectionHeading,
  StoreBanner,
} from '../components/merchandising';
import { HomeHeader } from '../components/home-header';
import { Mark, StoreIcon } from '../components/home-icons';
import QuickAddSheet from '../components/QuickAddSheet';
import { c, common, Icon, Notice, Screen } from '../components/ui';
import { shop, type Product } from '../lib/api';
import { rupiah } from '../lib/catalog';
import {
  PRICE_ALERT_MOCK,
  STORE_STATUS_MOCK,
} from '../lib/mocks';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';

function isStoreOpen() {
  const hours = new Date().getHours();
  return hours >= STORE_STATUS_MOCK.openHour && hours < STORE_STATUS_MOCK.closeHour;
}

export default function Home() {
  const { tokens } = useSession();
  const { width } = useWindowDimensions();
  const tileWidth = Math.min(180, Math.round(width * 0.46));
  // Two columns inside the 14px screen padding with a 10px gap.
  const gridWidth = Math.floor((Math.min(width, 780) - 38) / 2);

  // Live backend endpoints
  const categories = useData(shop.categories);
  const featured = useData(shop.featured);
  const arrivals = useData(shop.arrivals);
  const newProducts = useData(shop.newProducts);
  const hotProducts = useData(shop.hot);
  const cart = useData(shop.cart, !!tokens);
  const deliveries = useData(shop.deliveries, !!tokens);

  // Store clock (updated every 30s so Home does not re-render every second)
  const [isOpen, setIsOpen] = useState(isStoreOpen);
  const [showHours, setShowHours] = useState(false);
  const [quickAddProduct, setQuickAddProduct] = useState<Product | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setIsOpen(isStoreOpen());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const reloadCart = cart.reload;
  useFocusEffect(
    useCallback(() => {
      if (tokens) {
        void reloadCart();
      }
    }, [tokens, reloadCart]),
  );

  const refresh = () => {
    setIsOpen(isStoreOpen());
    void Promise.all([
      categories.reload(),
      featured.reload(),
      arrivals.reload(),
      newProducts.reload(),
      hotProducts.reload(),
      ...(tokens ? [cart.reload(), deliveries.reload()] : []),
    ]);
  };

  // Resolve live lists with graceful fallbacks
  const newList: Product[] =
    newProducts.data && newProducts.data.length > 0
      ? newProducts.data
      : arrivals.data && arrivals.data.length > 0
        ? arrivals.data
        : featured.data ?? [];

  const popularList: Product[] =
    hotProducts.data && hotProducts.data.length > 0
      ? hotProducts.data
      : featured.data ?? [];

  const cartItemCount = (cart.data?.itemList ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const inCart = (productId: string) =>
    (cart.data?.itemList ?? []).reduce((sum, item) => (item.productId === productId ? sum + item.quantity : sum), 0);

  const deliveryCodes = new Set((deliveries.data ?? []).map((d) => d.code));
  const deliveryAvailable = !tokens || deliveryCodes.size === 0 || deliveryCodes.has('LOCAL_DELIVERY') || deliveryCodes.has('OUTSIDE_DELIVERY');
  const pickupAvailable = !tokens || deliveryCodes.size === 0 || deliveryCodes.has('PICKUP');

  const isNewLoading =
    (newProducts.loading || arrivals.loading) && !newList.length;
  const isPopularLoading =
    (hotProducts.loading || featured.loading) && !popularList.length;

  return (
    <Screen
      tabs
      cartBadge={cartItemCount}
      refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={c.green} colors={[c.green]} />}
    >
      <HomeHeader>
      {/* Store Status Card */}
      <View style={styles.storeCard}>
        <View style={styles.storeHeader}>
          <View style={styles.logo}>
            <Mark name="sakura" size={40} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.storeTitle}>
              {STORE_STATUS_MOCK.storeName}
            </Text>
            <Text style={styles.storeTagline}>Grosir & eceran</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Keranjang, ${cartItemCount} item`}
            onPress={() => router.navigate('/cart')}
            style={styles.cartButton}
          >
            <Icon name="cart-outline" size={24} color={c.green} />
            {cartItemCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartItemCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showHours }}
          onPress={() => setShowHours((prev) => !prev)}
          style={styles.hoursRow}
        >
          <View>
            <Text style={styles.hoursLabel}>Jam toko</Text>
            <Text style={styles.hoursValue}>
              {STORE_STATUS_MOCK.openLabel} – {STORE_STATUS_MOCK.closeLabel} WIB
            </Text>
          </View>
          <Text style={styles.hoursToggleText}>{showHours ? 'Tutup detail' : 'Lihat detail'}</Text>
        </Pressable>

        {/* Fulfillment Chips */}
        <View style={styles.chipRow}>
          {([
            ['store', 'TOKO', isOpen ? 'Buka' : 'Tutup', isOpen, () => router.navigate('/catalog')],
            ['delivery', 'ANTAR', deliveryAvailable ? 'Tersedia' : 'Tutup', deliveryAvailable,
              () => router.navigate({ pathname: '/cart', params: { delivery: 'LOCAL_DELIVERY' } })],
            ['pickup', 'AMBIL', pickupAvailable ? 'Tersedia' : 'Tutup', pickupAvailable,
              () => router.navigate({ pathname: '/cart', params: { delivery: 'PICKUP' } })],
          ] as const).map(([icon, label, value, ok, onPress]) => (
            <Pressable key={icon} accessibilityRole="button" onPress={onPress} style={styles.chip}>
              <View style={styles.chipIcon}>
                <StoreIcon name={icon} color={c.green} />
              </View>
              <Text style={styles.chipLabel}>{label}</Text>
              <Text style={[styles.chipValue, !ok && { color: c.vermilion }]}>{value}</Text>
            </Pressable>
          ))}
        </View>

        {showHours && (
          <View style={styles.hoursPanel}>
            <Text style={common.meta}>{STORE_STATUS_MOCK.hoursDetail}</Text>
          </View>
        )}
      </View>
      </HomeHeader>

      {/* Sakura Spring Promo Banner (Mock Carousel), overlapping the header */}
      <View style={styles.banner}>
        <StoreBanner />
      </View>

      {/* Categories (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading label="Pilih jenis barang" mark="basket" subtitle="カテゴリ" />
        {categories.loading && !categories.data ? (
          <Notice loading />
        ) : categories.error && !categories.data ? (
          <Notice message="Kategori belum dapat dimuat." retry={categories.reload} />
        ) : categories.data?.length ? (
          <View style={styles.grid}>
            {categories.data.slice(0, 10).map((category) => (
              <CategoryTile
                key={category.id}
                category={category}
                onPress={() => router.push({ pathname: '/catalog', params: { category: category.id } })}
              />
            ))}
          </View>
        ) : (
          <Notice message="Belum ada kategori." />
        )}
      </View>

      {/* Flash Sale Section (Mock) */}
      <FlashSaleSection />

      {/* Sedang Diskon (Mock) */}
      <PromoSection
        mark="tag"
        title="SEDANG DISKON"
        subtitle={PRICE_ALERT_MOCK.validUntilLabel}
        countdownSeconds={PRICE_ALERT_MOCK.countdownSeconds}
      >
        <Text style={styles.warning}>
          <Text style={{ color: d.red, fontWeight: '700' }}>{PRICE_ALERT_MOCK.trendNote}.</Text> Belanja sekarang selagi masih diskon.
        </Text>
        <View style={styles.alertCard}>
          <Text style={styles.alertTitle}>{PRICE_ALERT_MOCK.productName}</Text>
          <View style={styles.alertPriceRow}>
            <Text style={styles.alertPrice}>{rupiah(PRICE_ALERT_MOCK.promoPrice)}</Text>
            <Text style={styles.oldPrice}>{rupiah(PRICE_ALERT_MOCK.normalPrice)}</Text>
          </View>
          <Text style={common.meta}>
            {PRICE_ALERT_MOCK.quotaNotePrefix}{' '}
            <Text style={{ color: c.text, fontWeight: '700' }}>{PRICE_ALERT_MOCK.remainingQuota}</Text>
          </Text>
        </View>
      </PromoSection>

      {/* Terpopuler (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading label="Paling sering dibeli" mark="person" subtitle="にんき" />
        {isPopularLoading ? (
          <Notice loading />
        ) : !popularList.length ? (
          <Notice 
            message={hotProducts.error ? 'Produk terpopuler belum dapat dimuat.' : 'Belum ada produk terpopuler.'}
            retry={hotProducts.reload}
          />
        ) : (
          <>
            <Rail>
              {popularList.slice(0, 10).map((product) => (
                <ProductTile
                  key={`hot-${product.productId}`}
                  product={product}
                  badgeLabel="Terlaris"
                  width={tileWidth}
                  cartCount={inCart(product.productId)}
                  onQuickAdd={setQuickAddProduct}
                />
              ))}
            </Rail>
            <Text style={styles.swipeHint}>Geser ke samping untuk lihat lainnya →</Text>
          </>
        )}
      </View>

      {/* Barang baru (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading label="Barang baru" mark="sakura" subtitle="ニューアライバル" />
        {isNewLoading ? (
          <Notice loading />
        ) : !newList.length ? (
          <Notice 
            message={arrivals.error ? 'Produk baru belum dapat dimuat.' : 'Belum ada produk baru.'}
            retry={arrivals.reload}
          />
        ) : (
          <>
            <Rail>
              {newList.slice(0, 10).map((product) => (
                <ProductTile
                  key={`new-${product.productId}`}
                  product={product}
                  badgeLabel="Baru"
                  width={tileWidth}
                  cartCount={inCart(product.productId)}
                  onQuickAdd={setQuickAddProduct}
                />
              ))}
            </Rail>
            <Text style={styles.swipeHint}>Geser ke samping untuk lihat lainnya →</Text>
          </>
        )}
      </View>

      {/* Produk lainnya (Live Backend) */}
      {!!featured.data?.length && (
        <View style={styles.section}>
          <SectionHeading label="Produk lainnya" mark="more" subtitle="その他の商品" />
          <View style={styles.grid}>
            {featured.data.slice(0, 4).map((product) => (
              <ProductTile
                key={`more-${product.productId}`}
                product={product}
                width={gridWidth}
                cartCount={inCart(product.productId)}
                onQuickAdd={setQuickAddProduct}
              />
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/catalog')} style={styles.more}>
            <Text style={styles.moreText}>Lihat produk lainnya</Text>
          </Pressable>
        </View>
      )}

      {/* Store contact footer */}
      <View style={styles.help}>
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={styles.helpTitle}>Bingung? Tanya kami</Text>
          <Text style={styles.helpLead}>Kirim daftar belanja lewat WhatsApp, kami bantu siapkan.</Text>
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`https://wa.me/${STORE_STATUS_MOCK.whatsappNumber}`)}
          style={[styles.more, styles.whatsapp]}
        >
          <Icon name="logo-whatsapp" size={22} color="#FFFFFF" />
          <Text style={styles.moreText}>WhatsApp toko</Text>
        </Pressable>
        <View style={{ gap: 8 }}>
          {([
            ['location-outline', STORE_STATUS_MOCK.address],
            ['call-outline', `WA ${STORE_STATUS_MOCK.whatsappLabel}`],
            ['time-outline', `Buka setiap hari • ${STORE_STATUS_MOCK.openLabel} – ${STORE_STATUS_MOCK.closeLabel} WIB`],
          ] as const).map(([icon, label]) => (
            <View key={icon} style={styles.helpRow}>
              <Icon name={icon} size={20} />
              <Text style={styles.helpText}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <QuickAddSheet
        product={quickAddProduct}
        returnTo="/"
        onClose={() => setQuickAddProduct(null)}
        onAdded={() => {
          if (tokens) void cart.reload();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  storeCard: {
    marginHorizontal: 16,
    overflow: 'hidden',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: d.bandLine,
    borderRadius: 18,
  },
  storeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 14,
    backgroundColor: c.green,
    borderBottomWidth: 4,
    borderBottomColor: '#F4B6C2',
  },
  logo: { width: 48, height: 48, borderRadius: 8, backgroundColor: d.red, alignItems: 'center', justifyContent: 'center' },
  storeTitle: { color: '#FFFFFF', fontFamily: 'ShipporiMinchoB1_800ExtraBold', fontSize: 30, lineHeight: 36 },
  storeTagline: { color: d.band, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  cartButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  cartBadge: {
    position: 'absolute',
    right: -2,
    top: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: d.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: { color: '#FFFFFF', fontSize: 12, lineHeight: 16, fontWeight: '700' },
  hoursRow: {
    minHeight: 56,
    marginHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: d.bandLine,
  },
  hoursLabel: { color: d.muted, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  hoursValue: { color: c.text, fontSize: 20, lineHeight: 26, fontWeight: '800' },
  hoursToggleText: { color: c.green, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  chipRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 14 },
  chip: {
    flex: 1,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: d.line,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    gap: 2,
  },
  chipIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: d.band, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  chipLabel: { color: d.muted, fontSize: 12, lineHeight: 17, fontWeight: '700', letterSpacing: 0.6 },
  chipValue: { color: c.green, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  hoursPanel: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: c.mint,
    borderRadius: 8,
    padding: 10,
  },
  banner: { marginTop: -30 },
  section: { gap: 12, marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  warning: {
    color: c.text,
    fontSize: 14,
    lineHeight: 21,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: c.sakuraBlush,
    borderRadius: 12,
    backgroundColor: d.pink,
    overflow: 'hidden',
  },
  alertCard: { borderWidth: 1, borderColor: d.line, borderRadius: 14, padding: 12, gap: 6 },
  alertTitle: { color: c.text, fontSize: 15, fontWeight: '600' },
  alertPriceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  alertPrice: { color: c.green, fontSize: 20, fontWeight: '700' },
  oldPrice: { color: d.muted, fontSize: 13, textDecorationLine: 'line-through' },
  swipeHint: { color: d.muted, fontSize: 14, marginTop: -4 },
  more: { height: 52, borderRadius: 8, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  moreText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  help: { marginTop: 12, padding: 20, gap: 14, borderRadius: 12, backgroundColor: c.mint },
  helpTitle: { color: c.text, fontFamily: d.display, fontSize: 23, lineHeight: 30 },
  helpLead: { color: d.muted, fontSize: 16, lineHeight: 23 },
  whatsapp: { flexDirection: 'row', gap: 10 },
  helpRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  helpText: { flex: 1, color: c.text, fontSize: 15, lineHeight: 21 },
});
