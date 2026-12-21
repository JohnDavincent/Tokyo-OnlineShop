import { router } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CategoryTile, ProductTile, PromotionRail, Rail, SectionHeading, StoreBanner } from '../components/merchandising';
import { c, common, Icon, Notice, Screen, type IconName } from '../components/ui';
import { shop } from '../lib/api';
import { displayUnit, promotionItems, rupiah, unitPrice } from '../lib/catalog';
import { useData } from '../lib/use-data';

const shortcuts: { label: string; icon: IconName; delivery?: string }[] = [
  { label: 'Toko', icon: 'storefront-outline' },
  { label: 'Antar', icon: 'bicycle-outline', delivery: 'LOCAL_DELIVERY' },
  { label: 'Ambil', icon: 'bag-handle-outline', delivery: 'PICKUP' },
];

export default function Home() {
  const featured = useData(shop.featured);
  const arrivals = useData(shop.arrivals);
  const categories = useData(shop.categories);
  const { width } = useWindowDimensions();
  const tileWidth = Math.max(127, Math.min(176, Math.round((width - 38) / 2.55)));
  const promos = promotionItems(featured.data ?? []);
  const refresh = () => { void Promise.all([featured.reload(), arrivals.reload(), categories.reload()]); };

  return (
    <Screen tabs refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={c.green} colors={[c.green]} />}>
      <View style={styles.welcome}><Text numberOfLines={1} style={styles.welcomeText}>Selamat datang di Tokyo GO!  •  Belanja kebutuhan harian</Text></View>
      <View style={styles.store}>
        <View style={common.between}>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.storeTitle}>Tokyo GO!</Text>
            <Text style={common.meta}>Toko kebutuhan sehari-hari</Text>
          </View>
          <View style={styles.storeIcon}><Icon name="storefront" size={29} color={c.forest} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Segarkan beranda" onPress={refresh} style={styles.refresh}>
            <Icon name="refresh" size={17} />
          </Pressable>
        </View>
        <View style={styles.shortcuts}>
          {shortcuts.map((item) => (
            <Pressable
              key={item.label} accessibilityRole="button" style={styles.shortcut}
              onPress={() => item.delivery
                ? router.navigate({ pathname: '/cart', params: { delivery: item.delivery } })
                : router.navigate('/catalog')}
            >
              <Icon name={item.icon} size={17} color={c.forest} /><Text style={styles.shortcutText}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <StoreBanner />
      <View style={styles.ribbon}><Icon name="pricetag" size={12} color="#FFE485" /><Text numberOfLines={1} style={styles.ribbonText}>Cek promo dan produk baru Tokyo GO!</Text></View>

      {featured.loading && !featured.data
        ? <Notice message="Memuat promo toko…" loading />
        : featured.error && !featured.data
          ? <Notice message="Promo belum dapat dimuat." retry={featured.reload} />
          : <PromotionRail items={promos.slice(0, 12)} width={tileWidth} />}

      <View style={styles.section}>
        <SectionHeading label="Semua Kategori" mark="類" action={() => router.navigate('/catalog')} />
        {categories.loading && !categories.data
          ? <Notice loading />
          : categories.error
            ? <Notice message="Kategori belum dapat dimuat." retry={categories.reload} />
            : categories.data?.length
              ? <View style={styles.categoryGrid}>
                {categories.data.slice(0, 10).map((category) => (
                  <CategoryTile
                    key={category.id} category={category}
                    onPress={() => router.push({ pathname: '/catalog', params: { category: category.id } })}
                  />
                ))}
              </View>
              : <Notice message="Belum ada kategori." />}
      </View>

      <View style={styles.section}>
        <SectionHeading label="Produk Baru!" mark="新" action={() => router.push({ pathname: '/catalog', params: { filter: 'new' } })} />
        {arrivals.loading && !arrivals.data
          ? <Notice loading />
          : arrivals.error
            ? <Notice message="Produk baru belum dapat dimuat." retry={arrivals.reload} />
            : arrivals.data?.length
              ? <Rail>{arrivals.data.slice(0, 12).map((product) => <ProductTile key={product.productId} product={product} fresh width={tileWidth} />)}</Rail>
              : <Notice message="Belum ada produk baru." />}
      </View>

      <View style={styles.section}>
        <SectionHeading label="Info Perubahan Harga" mark="価" />
        {promos.length ? (
          <Rail>
            {promos.slice(0, 6).map((product) => {
              const unit = displayUnit(product, true)!;
              return (
                <Pressable
                  key={product.productId} accessibilityRole="button" style={styles.priceNote}
                  onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.productId, unit: unit.unit } })}
                >
                  <Text style={styles.priceTag}>HARGA PROMO</Text>
                  <Text numberOfLines={2} style={common.label}>{product.productName} · {unit.unit}</Text>
                  <View style={common.row}>
                    <Text style={common.price}>{rupiah(unitPrice(unit))}</Text>
                    <Text style={styles.oldPrice}>{rupiah(unit.sellPrice)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </Rail>
        ) : <Notice message={featured.error ? 'Info harga belum dapat dimuat.' : 'Belum ada perubahan harga promo.'} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { backgroundColor: '#DDF2E6', borderWidth: 1, borderColor: '#A6D8B7', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  welcomeText: { color: '#23684A', fontSize: 10, fontWeight: '800' },
  store: { backgroundColor: '#FFFBFA', borderWidth: 1, borderColor: '#EDD5D3', borderRadius: 10, padding: 10, gap: 8 },
  storeTitle: { ...common.title, fontSize: 23 },
  storeIcon: { borderRadius: 12, backgroundColor: '#E8EED9', padding: 8 },
  refresh: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.mint },
  shortcuts: { flexDirection: 'row', gap: 6 },
  shortcut: { flex: 1, minHeight: 44, borderRadius: 7, backgroundColor: '#E9F9EF', alignItems: 'center', justifyContent: 'center', gap: 2 },
  shortcutText: { color: c.forest, fontSize: 10, fontWeight: '800' },
  ribbon: { backgroundColor: '#009B50', borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 4 },
  ribbonText: { flex: 1, color: '#FFFFFF', fontWeight: '800', fontSize: 10 },
  section: { gap: 8 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  priceNote: { width: 226, backgroundColor: '#FFFFFF', borderRadius: 10, borderColor: '#B2E1C1', borderWidth: 1, padding: 10, gap: 6 },
  priceTag: { alignSelf: 'flex-start', color: '#A32731', fontSize: 10, fontWeight: '900', backgroundColor: '#FFF1EF', paddingVertical: 3, paddingHorizontal: 6, borderRadius: 9 },
  oldPrice: { color: c.muted, fontSize: 11, textDecorationLine: 'line-through' },
});
