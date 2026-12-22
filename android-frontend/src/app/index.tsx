import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Image, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  CategoryTile,
  FlashSaleSection,
  ProductTile,
  Rail,
  SectionHeading,
  StoreBanner,
} from '../components/merchandising';
import QuickAddSheet from '../components/QuickAddSheet';
import { c, common, Icon, Notice, Screen } from '../components/ui';
import { shop, type Product } from '../lib/api';
import { rupiah, splitCountdown } from '../lib/catalog';
import {
  ANNOUNCEMENT_MOCK,
  PRICE_ALERT_MOCK,
  STORE_STATUS_MOCK,
} from '../lib/mocks';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';

function getCurrentTimeMeta() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const isOpen = hours >= STORE_STATUS_MOCK.openHour && hours < STORE_STATUS_MOCK.closeHour;
  return {
    timeLabel: `${String(hours).padStart(2, '0')}.${minutes}`,
    isOpen,
  };
}

export default function Home() {
  const { tokens } = useSession();
  const { width } = useWindowDimensions();
  const tileWidth = Math.max(158, Math.min(182, Math.round((width - 44) / 2.05)));

  // Live backend endpoints
  const categories = useData(shop.categories);
  const featured = useData(shop.featured);
  const arrivals = useData(shop.arrivals);
  const newProducts = useData(shop.newProducts);
  const hotProducts = useData(shop.hot);
  const cart = useData(shop.cart, !!tokens);
  const orders = useData(useCallback(() => shop.orders(1), []), !!tokens);
  const deliveries = useData(shop.deliveries, !!tokens);

  // Store clock (updated every 30s so Home does not re-render every second)
  const [timeMeta, setTimeMeta] = useState(getCurrentTimeMeta);
  const [showHours, setShowHours] = useState(false);
  const [quickAddProduct, setQuickAddProduct] = useState<Product | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeMeta(getCurrentTimeMeta());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const reloadCart = cart.reload;
  const reloadOrders = orders.reload;
  useFocusEffect(
    useCallback(() => {
      if (tokens) {
        void reloadCart();
        void reloadOrders();
      }
    }, [tokens, reloadCart, reloadOrders]),
  );

  const refresh = () => {
    setTimeMeta(getCurrentTimeMeta());
    void Promise.all([
      categories.reload(),
      featured.reload(),
      arrivals.reload(),
      newProducts.reload(),
      hotProducts.reload(),
      ...(tokens ? [cart.reload(), orders.reload(), deliveries.reload()] : []),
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
  const sessionOrderCount = orders.data?.items?.length ?? 0;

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
      {/* Calm Announcement Ticker (Mock) */}
      <View style={styles.ticker}>
        <Text numberOfLines={1} style={styles.tickerText}>{ANNOUNCEMENT_MOCK}</Text>
      </View>

      {/* Store Status Card */}
      <View style={styles.storeCard}>
        <View style={styles.storeHeader}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={common.row}>
              <View style={[styles.statusDot, { backgroundColor: timeMeta.isOpen ? c.green : c.vermilion }]} />
              <Text accessibilityRole="header" style={styles.storeTitle}>{STORE_STATUS_MOCK.storeName}</Text>
              <View style={[styles.statusPill, !timeMeta.isOpen && styles.statusPillClosed]}>
                <Text style={[styles.statusPillText, !timeMeta.isOpen && styles.statusPillTextClosed]}>
                  {timeMeta.isOpen ? 'BUKA' : 'TUTUP'}
                </Text>
              </View>
            </View>
            <Text style={common.meta}>
              {timeMeta.isOpen ? 'Buka' : 'Tutup'} • Tutup pukul {STORE_STATUS_MOCK.closeLabel} • Sekarang {timeMeta.timeLabel}
            </Text>
          </View>

          <View style={common.row}>
            <Image source={STORE_STATUS_MOCK.storefrontImage} style={styles.storeThumb} resizeMode="cover" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Muat ulang status toko"
              onPress={refresh}
              style={styles.refreshBtn}
            >
              <Icon name="refresh" size={18} color={c.muted} />
            </Pressable>
          </View>
        </View>

        {/* Fulfillment Chips */}
        <View style={styles.chipRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/catalog')}
            style={styles.chip}
          >
            <View style={styles.chipTop}>
              <Icon name="storefront-outline" size={14} color={c.muted} />
              <Text style={styles.chipLabel}>TOKO</Text>
            </View>
            <Text style={[styles.chipValue, !timeMeta.isOpen && { color: c.vermilion }]}>
              {timeMeta.isOpen ? 'Buka' : 'Tutup'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate({ pathname: '/cart', params: { delivery: 'LOCAL_DELIVERY' } })}
            style={styles.chip}
          >
            <View style={styles.chipTop}>
              <Icon name="bicycle-outline" size={14} color={c.muted} />
              <Text style={styles.chipLabel}>ANTAR</Text>
            </View>
            <Text style={styles.chipValue}>{deliveryAvailable ? 'Tersedia' : 'Tutup'}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate({ pathname: '/cart', params: { delivery: 'PICKUP' } })}
            style={styles.chip}
          >
            <View style={styles.chipTop}>
              <Icon name="bag-handle-outline" size={14} color={c.muted} />
              <Text style={styles.chipLabel}>AMBIL</Text>
            </View>
            <Text style={styles.chipValue}>{pickupAvailable ? 'Tersedia' : 'Tutup'}</Text>
          </Pressable>
        </View>

        {/* Session Summary & Hours Toggle */}
        <View style={styles.storeFooter}>
          <Text style={styles.sessionSummary}>
            Pesanan sesi ini: <Text style={{ color: c.text, fontWeight: '700' }}>{sessionOrderCount}</Text> • Keranjang:{' '}
            <Text style={{ color: c.green, fontWeight: '700' }}>{cartItemCount} item</Text>
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowHours((prev) => !prev)}
            style={styles.hoursToggle}
          >
            <Text style={styles.hoursToggleText}>Jam toko</Text>
            <Icon name={showHours ? 'chevron-up' : 'chevron-down'} size={15} color={c.green} />
          </Pressable>
        </View>

        {showHours && (
          <View style={styles.hoursPanel}>
            <Text style={common.meta}>{STORE_STATUS_MOCK.hoursDetail}</Text>
          </View>
        )}
      </View>

      {/* Sakura Spring Promo Banner (Mock Carousel) */}
      <StoreBanner />

      {/* Flash Sale Section (Mock) */}
      <FlashSaleSection />

      {/* Semua Kategori (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading
          label="Semua Kategori"
          mark="商品"
          subtitle="※ カテゴリ"
          actionLabel="Cek"
          action={() => router.navigate('/catalog')}
        />
        {categories.loading && !categories.data ? (
          <Notice loading />
        ) : categories.error && !categories.data ? (
          <Notice message="Kategori belum dapat dimuat." retry={categories.reload} />
        ) : categories.data?.length ? (
          <View style={styles.categoryGrid}>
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

      {/* Produk Baru! (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading
          label="Produk Baru!"
          mark="新着"
          subtitle="※ ニューアライバル"
          action={() => router.push({ pathname: '/catalog', params: { filter: 'new' } })}
        />
        {isNewLoading ? (
          <Notice loading />
        ) : !newList.length ? (
          <Notice
            message={arrivals.error ? 'Produk baru belum dapat dimuat.' : 'Belum ada produk baru.'}
            retry={arrivals.reload}
          />
        ) : (
          <Rail>
            {newList.slice(0, 10).map((product) => (
              <ProductTile
                key={`new-${product.productId}`}
                product={product}
                fresh
                badgeLabel="Baru"
                width={tileWidth}
                onQuickAdd={setQuickAddProduct}
              />
            ))}
          </Rail>
        )}
      </View>

      {/* Info Perubahan Harga (Mock) */}
      <View style={styles.section}>
        <SectionHeading label="Info Perubahan Harga" mark="価格" subtitle="※ かかく" />
        <View style={styles.alertCard}>
          <View style={common.between}>
            <View style={common.row}>
              <View style={styles.berlakuPill}>
                <Text style={styles.berlakuText}>{PRICE_ALERT_MOCK.badgeText}</Text>
              </View>
              <Text style={common.meta}>{PRICE_ALERT_MOCK.validUntilLabel}</Text>
            </View>
            <View style={styles.mockPill}>
              <Text style={styles.mockPillText}>Mock</Text>
            </View>
          </View>

          <Text style={styles.alertTitle}>{PRICE_ALERT_MOCK.productName}</Text>

          <View style={styles.alertPriceRow}>
            <Text style={styles.alertPrice}>{rupiah(PRICE_ALERT_MOCK.promoPrice)}</Text>
            <View style={styles.extraPill}>
              <Text style={styles.extraPillText}>{PRICE_ALERT_MOCK.promoTag}</Text>
            </View>
            <Text style={styles.oldPrice}>{rupiah(PRICE_ALERT_MOCK.normalPrice)}</Text>
            <View style={styles.trendPill}>
              <Text style={styles.trendPillText}>{PRICE_ALERT_MOCK.trendNote}</Text>
            </View>
          </View>

          <PriceAlertCountdown />

          <View style={styles.alertFooter}>
            <Text style={common.meta}>
              {PRICE_ALERT_MOCK.quotaNotePrefix}{' '}
              <Text style={{ color: c.text, fontWeight: '700' }}>{PRICE_ALERT_MOCK.remainingQuota}</Text>
            </Text>
          </View>
        </View>
      </View>

      {/* Terpopuler (Live Backend) */}
      <View style={styles.section}>
        <SectionHeading
          label="Terpopuler"
          mark="人気"
          subtitle="※ にんき"
          action={() => router.navigate('/catalog')}
        />
        {isPopularLoading ? (
          <Notice loading />
        ) : !popularList.length ? (
          <Notice
            message={hotProducts.error ? 'Produk terpopuler belum dapat dimuat.' : 'Belum ada produk terpopuler.'}
            retry={hotProducts.reload}
          />
        ) : (
          <Rail>
            {popularList.slice(0, 10).map((product) => (
              <ProductTile
                key={`hot-${product.productId}`}
                product={product}
                badgeLabel="Terlaris"
                width={tileWidth}
                onQuickAdd={setQuickAddProduct}
              />
            ))}
          </Rail>
        )}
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

function PriceAlertCountdown() {
  const [seconds, setSeconds] = useState(PRICE_ALERT_MOCK.countdownSeconds);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const cd = splitCountdown(seconds);

  return (
    <View style={styles.alertTimerRow}>
      <Text style={common.meta}>Berakhir dalam</Text>
      <View style={styles.alertTimers}>
        {[`${cd.days}H`, `${cd.hours}J`, `${cd.minutes}M`, `${cd.seconds}D`].map((val) => (
          <View key={val} style={styles.alertTimerPill}>
            <Text style={styles.alertTimerText}>{val}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ticker: {
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tickerText: { color: c.green, fontSize: 12 },
  storeCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  storeHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  storeTitle: { color: c.text, fontSize: 18, fontWeight: '700' },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
  },
  statusPillClosed: { backgroundColor: c.vermilionSoft, borderColor: c.vermilion },
  statusPillText: { color: c.green, fontSize: 11, fontWeight: '700' },
  statusPillTextClosed: { color: c.vermilionText },
  storeThumb: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.border },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 2,
  },
  chipTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipLabel: { color: c.muted, fontSize: 11, fontWeight: '700' },
  chipValue: { color: c.green, fontSize: 13, fontWeight: '700' },
  storeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: c.border,
    gap: 8,
  },
  sessionSummary: { flex: 1, color: c.muted, fontSize: 12 },
  hoursToggle: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  hoursToggleText: { color: c.green, fontSize: 12, fontWeight: '600' },
  hoursPanel: {
    backgroundColor: c.page,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    padding: 10,
  },
  section: { gap: 12 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  alertCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  berlakuPill: { backgroundColor: c.vermilion, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  berlakuText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  mockPill: { backgroundColor: c.vermilionSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  mockPillText: { color: c.vermilionText, fontSize: 10, fontWeight: '700' },
  alertTitle: { color: c.text, fontSize: 15, fontWeight: '600' },
  alertPriceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  alertPrice: { color: c.green, fontSize: 18, fontWeight: '700' },
  extraPill: {
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  extraPillText: { color: c.green, fontSize: 11, fontWeight: '700' },
  oldPrice: { color: c.muted, fontSize: 12, textDecorationLine: 'line-through' },
  trendPill: { backgroundColor: c.vermilionSoft, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  trendPillText: { color: c.vermilionText, fontSize: 11, fontWeight: '700' },
  alertTimerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  alertTimers: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  alertTimerPill: { backgroundColor: c.green, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  alertTimerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  alertFooter: { paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border },
});
