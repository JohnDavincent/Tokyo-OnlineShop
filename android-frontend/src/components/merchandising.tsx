import { memo, useEffect, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, type DimensionValue, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Category, Product } from '../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, splitCountdown, splitProductUnits, unitPrice } from '../lib/catalog';
import { FLASH_SALE_MOCK, PROMO_BANNERS_MOCK, type FlashSaleItemMock } from '../lib/mocks';
import { c, common, Icon, type IconName, StoreImage } from './ui';

export function getCategoryIcon(categoryName: string): IconName {
  const name = categoryName.toLowerCase();
  if (name.includes('minum') || name.includes('kopi') || name.includes('teh')) return 'cafe-outline';
  if (name.includes('susu') || name.includes('milk')) return 'pint-outline';
  if (name.includes('sirup') || name.includes('syrup')) return 'wine-outline';
  if (name.includes('rokok')) return 'cube-outline';
  if (name.includes('sabun') || name.includes('deterjen')) return 'sparkles-outline';
  if (name.includes('kue') || name.includes('roti')) return 'pizza-outline';
  if (name.includes('bumbu') || name.includes('dapur') || name.includes('masak') || name.includes('minyak')) {
    return 'restaurant-outline';
  }
  if (name.includes('obat') || name.includes('kesehatan')) return 'medkit-outline';
  if (name.includes('snack') || name.includes('keripik') || name.includes('biskuit') || name.includes('makanan')) {
    return 'fast-food-outline';
  }
  if (name.includes('perawatan') || name.includes('mandi')) return 'leaf-outline';
  if (name.includes('pokok') || name.includes('pangan') || name.includes('beras')) return 'nutrition-outline';
  if (name.includes('rumah') || name.includes('bersih')) return 'home-outline';
  return 'grid-outline';
}

export function SectionHeading({
  label,
  mark,
  subtitle,
  action,
  actionLabel = 'Semua',
}: {
  label: string;
  mark: string;
  subtitle?: string;
  action?: () => void;
  actionLabel?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionLeft}>
        <View style={styles.hankoBadge}>
          <Text style={styles.hankoText}>{mark}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={common.row}>
            <Text style={styles.sectionTitle} accessibilityRole="header">{label}</Text>
            <Icon name="flower-outline" size={14} color={c.sakuraBlush} />
          </View>
          {subtitle && <Text style={styles.sectionSub}>{subtitle}</Text>}
        </View>
      </View>
      {action && (
        <Pressable
          onPress={action}
          accessibilityRole="button"
          accessibilityLabel={`Lihat ${label}`}
          style={styles.sectionAction}
        >
          <Text style={styles.sectionActionText}>{actionLabel}</Text>
          <Icon name="chevron-forward" color={c.green} size={15} />
        </Pressable>
      )}
    </View>
  );
}

export function Rail({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {children}
    </ScrollView>
  );
}

export const ProductTile = memo(function ProductTile({
  product,
  promo = false,
  fresh = false,
  badgeLabel,
  width = 166,
  onQuickAdd,
}: {
  product: Product;
  promo?: boolean;
  fresh?: boolean;
  badgeLabel?: string;
  width?: DimensionValue;
  onQuickAdd?: (product: Product) => void;
}) {
  const [wishlisted, setWishlisted] = useState(false);
  const { retailUnit, wholesaleUnit } = splitProductUnits(product);
  const primaryUnit = promo
    ? (product.unitList ?? []).find(isDiscounted) ?? retailUnit
    : retailUnit;
  const discounted = primaryUnit != null && isDiscounted(primaryUnit);
  const open = () =>
    router.push({ pathname: '/product/[id]', params: { id: product.productId, unit: primaryUnit?.unit } });
  const sticker =
    badgeLabel ??
    (discounted && primaryUnit
      ? `-${Math.round((1 - unitPrice(primaryUnit) / primaryUnit.sellPrice) * 100)}%`
      : fresh
        ? 'Baru'
        : undefined);

  return (
    <View style={[styles.product, { width }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={product.productName} onPress={open} style={styles.productTop}>
        <View style={styles.productImage}>
          <StoreImage url={product.url} label={product.productName} />
          {sticker && (
            <View style={[styles.sticker, discounted && { backgroundColor: c.vermilion }]}>
              <Text style={styles.stickerText}>{sticker}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={2} style={styles.productName}>{product.productName}</Text>
      </Pressable>

      <View style={styles.productBody}>
        {primaryUnit ? (
          <View>
            <View style={styles.priceRow}>
              <Text style={styles.productPrice}>{rupiah(unitPrice(primaryUnit))}</Text>
              <Text style={styles.unitInline}>/ {normalizeUnitLabel(primaryUnit.unit)}</Text>
            </View>
            {discounted && <Text style={styles.oldPrice}>{rupiah(primaryUnit.sellPrice)}</Text>}
          </View>
        ) : (
          <Text style={common.meta}>Stok habis</Text>
        )}

        {wholesaleUnit ? (
          <View style={styles.grosirBox}>
            <Text style={styles.grosirLabel}>GROSIR</Text>
            <Text numberOfLines={1} style={styles.grosirPrice}>
              {rupiah(unitPrice(wholesaleUnit))}{' '}
              <Text style={styles.grosirUnit}>/ {normalizeUnitLabel(wholesaleUnit.unit)}</Text>
            </Text>
          </View>
        ) : (
          <View style={styles.subtleBox}>
            <Text numberOfLines={1} style={styles.subtleLabel}>{product.category || 'TOKO GO!'}</Text>
            <Text style={styles.subtleText}>Satuan tersedia</Text>
          </View>
        )}
      </View>

      <View style={styles.cardFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Simpan ${product.productName} ke favorit`}
          onPress={() => setWishlisted((prev) => !prev)}
          style={[styles.wishBtn, wishlisted && styles.wishBtnActive]}
        >
          <Icon name={wishlisted ? 'heart' : 'heart-outline'} size={17} color={wishlisted ? c.vermilion : c.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Tambah cepat ' + product.productName}
          onPress={() => (onQuickAdd ? onQuickAdd(product) : open())}
          style={styles.addBtn}
        >
          <Icon name="add" size={19} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
});

export const CategoryTile = memo(function CategoryTile({ category, onPress }: { category: Category; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.category}>
      <View style={styles.categoryImage}>
        {category.imageUrl ? (
          <StoreImage label={category.categoryName} url={category.imageUrl} fallback={getCategoryIcon(category.categoryName)} size={22} />
        ) : (
          <Icon name={getCategoryIcon(category.categoryName)} size={22} color={c.green} />
        )}
      </View>
      <Text style={styles.categoryName} numberOfLines={2}>{category.categoryName}</Text>
    </Pressable>
  );
});

export function StoreBanner() {
  const [index, setIndex] = useState(0);
  const active = PROMO_BANNERS_MOCK[index] ?? PROMO_BANNERS_MOCK[0];

  return (
    <View style={styles.bannerWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={active.title}
        onPress={() => router.navigate(active.route)}
      >
        <LinearGradient
          colors={[c.sakuraSoft, '#FFFFFF', '#FFFFFF']}
          start={[0, 0]}
          end={[1, 1]}
          style={styles.hero}
        >
          <View style={styles.heroCopy}>
            <View style={styles.badgeRow}>
              <View style={styles.sakuraPill}>
                <Text style={styles.sakuraPillText}>{active.badgeLeft}</Text>
              </View>
              <View style={styles.vermilionPill}>
                <Text style={styles.vermilionPillText}>{active.badgeRight}</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{active.title}</Text>
            <Text style={styles.heroSubtitle}>{active.subtitle}</Text>
          </View>
          <Image source={active.image} style={styles.heroImage} resizeMode="cover" resizeMethod="resize" />
        </LinearGradient>
      </Pressable>

      <View style={styles.dotsRow}>
        {PROMO_BANNERS_MOCK.map((slide, idx) => {
          const isCurrent = idx === index;
          return (
            <Pressable
              key={slide.id}
              accessibilityRole="button"
              accessibilityLabel={`Promo ${idx + 1}`}
              onPress={() => setIndex(idx)}
              style={[styles.dot, isCurrent ? styles.dotActive : styles.dotInactive]}
            />
          );
        })}
      </View>
    </View>
  );
}

function FlashSaleMockCard({ item }: { item: FlashSaleItemMock }) {
  const [wishlisted, setWishlisted] = useState(false);

  return (
    <View style={styles.flashCard}>
      <View>
        <View style={styles.productImage}>
          <Image source={item.image} style={styles.flashImg} resizeMode="cover" resizeMethod="resize" />
          <View style={[styles.sticker, { backgroundColor: c.vermilion }]}>
            <Text style={styles.stickerText}>-{item.discountPercent}%</Text>
          </View>
        </View>
        <Text numberOfLines={2} style={styles.productName}>{item.name}</Text>
      </View>

      <View style={styles.productBody}>
        <View>
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>{rupiah(item.retailPrice)}</Text>
            <Text style={styles.unitInline}>/ {item.retailUnit}</Text>
          </View>
          <Text style={styles.oldPrice}>{rupiah(item.retailOriginalPrice)}</Text>
        </View>

        <View style={styles.grosirBox}>
          <Text style={styles.grosirLabel}>GROSIR</Text>
          <Text numberOfLines={1} style={styles.grosirPrice}>
            {rupiah(item.wholesalePrice)} <Text style={styles.grosirUnit}>/ {item.wholesaleUnit}</Text>
          </Text>
        </View>

        <View style={{ gap: 4, paddingTop: 2 }}>
          <View style={common.between}>
            <Text style={styles.stockMeta}>Terjual {item.soldPercent}%</Text>
            <Text style={styles.stockMeta}>Sisa {item.remainingStock}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(8, item.soldPercent)}%` }]} />
          </View>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Simpan ${item.name} ke favorit`}
          onPress={() => setWishlisted((prev) => !prev)}
          style={[styles.wishBtn, wishlisted && styles.wishBtnActive]}
        >
          <Icon name={wishlisted ? 'heart' : 'heart-outline'} size={17} color={wishlisted ? c.vermilion : c.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tambah ${item.name} ke keranjang`}
          onPress={() => Alert.alert('Flash Sale (Mock)', 'Produk Flash Sale saat ini menggunakan data mock. Silakan pilih produk reguler di katalog untuk checkout.')}
          style={styles.addBtn}
        >
          <Icon name="add" size={19} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

function FlashSaleCountdownBar() {
  const [seconds, setSeconds] = useState(FLASH_SALE_MOCK.initialCountdownSeconds);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const cd = splitCountdown(seconds);

  return (
    <View style={styles.countdownBar}>
      <Text style={styles.countdownLabel}>BERAKHIR DALAM</Text>
      <View style={styles.countdownSlots}>
        {[
          { value: cd.days, unit: 'HR' },
          { value: cd.hours, unit: 'JM' },
          { value: cd.minutes, unit: 'MN' },
          { value: cd.seconds, unit: 'DT' },
        ].map((slot, idx) => (
          <View key={slot.unit} style={styles.countdownSlotGroup}>
            {idx > 0 && <Text style={styles.countdownColon}>:</Text>}
            <View style={styles.countdownSlot}>
              <View style={styles.countdownPill}>
                <Text style={styles.countdownValue}>{slot.value}</Text>
              </View>
              <Text style={styles.countdownUnit}>{slot.unit}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export const FlashSaleSection = memo(function FlashSaleSection() {
  return (
    <View style={styles.flashBox}>
      <LinearGradient
        colors={[c.sakuraSoft, '#FFFFFF', '#FFFFFF']}
        start={[0, 0]}
        end={[1, 0.5]}
        style={styles.flashHeader}
      >
        <View style={styles.sectionLeft}>
          <View style={styles.hankoBadge}>
            <Text style={styles.hankoText}>特売</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={common.row}>
              <Icon name="flash" size={16} color={c.green} />
              <Text accessibilityRole="header" style={styles.sectionTitle}>FLASH SALE</Text>
              <View style={styles.mockPill}>
                <Text style={styles.mockPillText}>Mock</Text>
              </View>
            </View>
            <Text style={styles.flashSub}>{FLASH_SALE_MOCK.subtitle}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/catalog')}
          style={styles.sectionAction}
        >
          <Text style={styles.sectionActionText}>Semua</Text>
          <Icon name="chevron-forward" color={c.green} size={15} />
        </Pressable>
      </LinearGradient>

      <View style={styles.flashBody}>
        <FlashSaleCountdownBar />

        <View style={styles.flashGrid}>
          {FLASH_SALE_MOCK.items.map((item) => (
            <FlashSaleMockCard key={item.id} item={item} />
          ))}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    gap: 8,
  },
  sectionLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  hankoBadge: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: c.vermilion,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hankoText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: c.text, fontSize: 17, fontWeight: '800' },
  sectionSub: { color: c.muted, fontSize: 12 },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
  },
  sectionActionText: { color: c.green, fontSize: 12, fontWeight: '700' },
  rail: { gap: 12, flexDirection: 'row', paddingBottom: 2 },
  product: {
    backgroundColor: c.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    justifyContent: 'space-between',
    gap: 8,
  },
  productTop: { gap: 8 },
  productImage: {
    aspectRatio: 1,
    width: '100%',
    borderRadius: 12,
    backgroundColor: c.page,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flashImg: { width: '100%', height: '100%' },
  productName: { color: c.text, fontSize: 13, lineHeight: 18, fontWeight: '600', minHeight: 36 },
  productBody: { gap: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 4 },
  productPrice: { color: c.text, fontSize: 15, fontWeight: '700' },
  unitInline: { color: c.muted, fontSize: 12 },
  oldPrice: { color: c.muted, fontSize: 12, textDecorationLine: 'line-through' },
  grosirBox: {
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  grosirLabel: { color: c.green, fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  grosirPrice: { color: c.green, fontSize: 13, fontWeight: '700' },
  grosirUnit: { fontWeight: '400', fontSize: 11 },
  subtleBox: {
    backgroundColor: c.subtle,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  subtleLabel: { color: c.muted, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  subtleText: { color: c.muted, fontSize: 11 },
  sticker: {
    backgroundColor: c.green,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    position: 'absolute',
    top: 6,
    left: 6,
  },
  stickerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 },
  wishBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishBtnActive: { borderColor: c.vermilion },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  category: { width: '20%', paddingHorizontal: 3, minHeight: 78, alignItems: 'center', gap: 6, marginTop: 4 },
  categoryImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  categoryName: { color: c.text, fontSize: 11, lineHeight: 14, textAlign: 'center' },
  bannerWrap: { gap: 8 },
  hero: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.sakuraBlush,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroCopy: { flex: 1, gap: 8 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  sakuraPill: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.sakuraBlush,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sakuraPillText: { color: c.text, fontSize: 11, fontWeight: '700' },
  vermilionPill: { backgroundColor: c.vermilion, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  vermilionPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  heroTitle: { color: c.text, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heroSubtitle: { color: c.text, fontSize: 12, lineHeight: 16 },
  heroImage: { width: 96, height: 96, borderRadius: 12, borderWidth: 1, borderColor: c.sakuraBlush },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { height: 6, borderRadius: 999 },
  dotActive: { width: 20, backgroundColor: c.green },
  dotInactive: { width: 6, backgroundColor: c.sakuraBlush },
  flashBox: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    overflow: 'hidden',
    paddingBottom: 16,
    gap: 12,
  },
  flashHeader: {
    borderBottomWidth: 1,
    borderBottomColor: c.border,
    padding: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  flashSub: { color: c.text, fontSize: 12 },
  mockPill: {
    backgroundColor: c.vermilionSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  mockPillText: { color: c.vermilionText, fontSize: 10, fontWeight: '700' },
  flashBody: { paddingHorizontal: 16, gap: 12 },
  countdownBar: {
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countdownLabel: { color: c.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  countdownSlots: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countdownSlotGroup: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countdownColon: { color: c.muted, fontSize: 12, fontWeight: '700' },
  countdownSlot: { alignItems: 'center', gap: 2 },
  countdownPill: { backgroundColor: c.green, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  countdownValue: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  countdownUnit: { color: c.muted, fontSize: 10, fontWeight: '700' },
  flashGrid: { flexDirection: 'row', gap: 12 },
  flashCard: {
    flex: 1,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-between',
    gap: 8,
  },
  stockMeta: { color: c.muted, fontSize: 11 },
  progressTrack: { height: 6, borderRadius: 999, backgroundColor: c.subtle, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: c.green, borderRadius: 999 },
});
