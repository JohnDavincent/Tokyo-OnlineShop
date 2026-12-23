import { memo, useEffect, useState, type ReactNode } from 'react';
import { router } from 'expo-router';
import { Alert, type DimensionValue, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Mark, type MarkName } from './home-icons';
import { Text } from './home-text';
import type { Category, Product } from '../lib/api';
import { isDiscounted, normalizeUnitLabel, rupiah, splitCountdown, splitProductUnits, unitPrice } from '../lib/catalog';
import { FLASH_SALE_MOCK, PROMO_BANNERS_MOCK, type FlashSaleItemMock } from '../lib/mocks';
import { c, common, Icon, type IconName, StoreImage } from './ui';

// Home screen design tokens.
export const d = {
  line: '#D5DED8',
  muted: '#56625C',
  red: '#B5322C',
  pink: '#FCEBEE',
  band: '#DCEBDF',
  bandLine: '#BFD6C5',
  display: 'Alata_400Regular',
  jp: 'KaiseiTokumin_700Bold',
};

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

export function SectionHeading({ label, mark, subtitle }: { label: string; mark: MarkName; subtitle: string }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.hankoBadge}>
        <Mark name={mark} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle} accessibilityRole="header">{label}</Text>
        <Text style={styles.sectionSub}>{subtitle}</Text>
      </View>
    </View>
  );
}

export function Rail({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.railBleed} contentContainerStyle={styles.rail}>
      {children}
    </ScrollView>
  );
}

function HeartButton({ name }: { name: string }) {
  const [wishlisted, setWishlisted] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: wishlisted }}
      accessibilityLabel={`Simpan ${name} ke favorit`}
      onPress={() => setWishlisted((prev) => !prev)}
      style={styles.heart}
    >
      <View style={styles.heartDot}>
        <Icon name={wishlisted ? 'heart' : 'heart-outline'} size={16} color={c.green} />
      </View>
    </Pressable>
  );
}

function CartButton({ name, soldOut, count = 0, onPress }: { name: string; soldOut: boolean; count?: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: soldOut }}
      accessibilityLabel={soldOut ? `${name} habis` : `Tambah keranjang, ${name}`}
      disabled={soldOut}
      onPress={onPress}
      style={({ pressed }) => [styles.cartButton, soldOut && styles.cartButtonOff, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.cartButtonText, soldOut && { color: d.muted }]}>{soldOut ? 'Habis' : 'Tambah'}</Text>
      {count > 0 && (
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const PETAL = 'M0 0C-7 -5 -9 -14 -3 -19L0 -15.8L3 -19C9 -14 7 -5 0 0Z';

function Blossom() {
  return (
    <Svg width={22} height={22} viewBox="-20 -20 40 40" style={styles.blossom}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <Path key={angle} d={PETAL} rotation={angle} fill="#F4B6C2" />
      ))}
      <Circle r={3} fill={d.red} />
    </Svg>
  );
}

function Price({ value, unit }: { value: number; unit: string }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.flashPrice}>
      {rupiah(value)}
      <Text style={styles.priceUnit}> / {unit}</Text>
    </Text>
  );
}

function Wholesale({ value, unit }: { value: number; unit: string }) {
  return (
    <View style={styles.grosir}>
      <View style={styles.grosirPill}>
        <Text style={styles.grosirPillText}>GROSIR</Text>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.grosirPrice}>
        {rupiah(value)}
        <Text style={styles.priceUnit}> / {unit}</Text>
      </Text>
    </View>
  );
}

export const ProductTile = memo(function ProductTile({
  product,
  badgeLabel,
  width = 180,
  cartCount,
  onQuickAdd,
}: {
  product: Product;
  badgeLabel?: string;
  width?: DimensionValue;
  cartCount?: number;
  onQuickAdd: (product: Product) => void;
}) {
  const { retailUnit, wholesaleUnit } = splitProductUnits(product);
  const soldOut = !retailUnit;
  // A sold-out product still shows its last price, greyed out.
  const unit = retailUnit ?? product.unitList?.[0];
  const discounted = retailUnit != null && isDiscounted(retailUnit);
  const badge = soldOut ? 'Stok habis' : discounted ? 'Diskon' : badgeLabel;
  const priceColor = soldOut ? { color: d.muted } : undefined;
  const open = () =>
    router.push({ pathname: '/product/[id]', params: { id: product.productId, unit: retailUnit?.unit } });

  return (
    <View style={[styles.product, { width }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={product.productName} onPress={open}>
        <View style={styles.productImage}>
          <View style={[styles.photo, soldOut && styles.photoOff]}>
            <StoreImage url={product.url} label={product.productName} />
          </View>
          <Blossom />
          {badge && (
            <View style={[styles.tag, discounted && { backgroundColor: d.red }, soldOut && { backgroundColor: d.muted }]}>
              <Text style={styles.tagText}>{badge}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={2} style={styles.productName}>{product.productName}</Text>
        <Text numberOfLines={1} style={styles.before}>
          {discounted && <>Sebelumnya <Text style={styles.struck}>{rupiah(retailUnit.sellPrice)}</Text></>}
        </Text>
        <View style={[styles.wholesale, !wholesaleUnit && styles.hidden]}>
          {wholesaleUnit && (
            <>
              <Text style={[styles.wholesaleUnit, priceColor]}>1 {normalizeUnitLabel(wholesaleUnit.unit)}</Text>
              <Text numberOfLines={1} style={[styles.wholesalePrice, priceColor]}>{rupiah(unitPrice(wholesaleUnit))}</Text>
            </>
          )}
        </View>
      </Pressable>
      <View style={styles.productFooter}>
        <View style={{ flex: 1 }}>
          {unit && (
            <>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.price, priceColor]}>{rupiah(unitPrice(unit))}</Text>
              <Text numberOfLines={1} style={styles.priceUnit}>/ {normalizeUnitLabel(unit.unit)}</Text>
            </>
          )}
        </View>
        <CartButton name={product.productName} soldOut={soldOut} count={cartCount} onPress={() => onQuickAdd(product)} />
      </View>
      <HeartButton name={product.productName} />
    </View>
  );
});

export const CategoryTile = memo(function CategoryTile({ category, onPress }: { category: Category; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.category}>
      <View style={styles.categoryImage}>
        {category.imageUrl ? (
          <StoreImage label={category.categoryName} url={category.imageUrl} fallback={getCategoryIcon(category.categoryName)} size={26} />
        ) : (
          <Icon name={getCategoryIcon(category.categoryName)} size={26} color={c.green} />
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
        <View style={styles.hero}>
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
        </View>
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
  return (
    <View style={styles.flashCard}>
      <View style={styles.flashImage}>
        <Image source={item.image} style={styles.flashImg} resizeMode="cover" resizeMethod="resize" />
        <View style={styles.discount}>
          <Text style={styles.discountText}>-{item.discountPercent}%</Text>
        </View>
      </View>
      <Text numberOfLines={2} style={styles.flashName}>{item.name}</Text>
      <View>
        <Price value={item.retailPrice} unit={item.retailUnit} />
        <Text style={styles.oldPrice}>{rupiah(item.retailOriginalPrice)}</Text>
      </View>
      <Wholesale value={item.wholesalePrice} unit={item.wholesaleUnit} />
      <View style={{ gap: 4, marginTop: 8 }}>
        <View style={common.between}>
          <Text style={styles.stockMeta}>Terjual {item.soldPercent}%</Text>
          <Text style={styles.stockMeta}>Sisa {item.remainingStock}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.max(8, item.soldPercent)}%` }]} />
        </View>
      </View>
      <View style={styles.flashFooter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tambah keranjang, ${item.name}`}
          onPress={() => Alert.alert('Flash Sale (Mock)', 'Produk Flash Sale saat ini menggunakan data mock. Silakan pilih produk reguler di katalog untuk checkout.')}
          style={({ pressed }) => [styles.flashButton, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.cartButtonText}>Tambah keranjang</Text>
        </Pressable>
      </View>
      <HeartButton name={item.name} />
    </View>
  );
}

function Countdown({ initialSeconds }: { initialSeconds: number }) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const cd = splitCountdown(seconds);

  return (
    <View style={styles.countdownBar}>
      <Text style={styles.countdownLabel}>{seconds ? 'BERAKHIR DALAM' : 'PROMO SELESAI'}</Text>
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

/** Pink-headed promo card with a Mock tag and countdown, shared by Flash Sale and Sedang Diskon. */
export function PromoSection({ mark, title, subtitle, countdownSeconds, children }: {
  mark: MarkName; title: string; subtitle: string; countdownSeconds: number; children: ReactNode;
}) {
  return (
    <View style={styles.flashBox}>
      <View style={styles.flashHeader}>
        <View style={[styles.hankoBadge, styles.hankoSmall]}>
          <Mark name={mark} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={common.row}>
            <Text accessibilityRole="header" style={styles.promoTitle}>{title}</Text>
            <View style={styles.mockPill}>
              <Text style={styles.mockPillText}>Mock</Text>
            </View>
          </View>
          <Text style={styles.flashSub}>{subtitle}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Lihat semua ${title}`}
          onPress={() => router.navigate('/catalog')}
          style={styles.sectionAction}
        >
          <Text style={styles.sectionActionText}>Semua</Text>
        </Pressable>
      </View>
      <View style={styles.flashBody}>
        <Countdown initialSeconds={countdownSeconds} />
        {children}
      </View>
    </View>
  );
}

export const FlashSaleSection = memo(function FlashSaleSection() {
  return (
    <PromoSection mark="bolt" title="FLASH SALE" subtitle={FLASH_SALE_MOCK.subtitle} countdownSeconds={FLASH_SALE_MOCK.initialCountdownSeconds}>
      <View style={styles.flashGrid}>
        {FLASH_SALE_MOCK.items.map((item) => (
          <FlashSaleMockCard key={item.id} item={item} />
        ))}
      </View>
    </PromoSection>
  );
});

const styles = StyleSheet.create({
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: d.band,
    borderWidth: 1,
    borderColor: d.bandLine,
    borderRadius: 14,
  },
  hankoBadge: { width: 48, height: 48, borderRadius: 6, backgroundColor: d.red, alignItems: 'center', justifyContent: 'center' },
  hankoSmall: { width: 44, height: 44, borderRadius: 8 },
  sectionTitle: { color: c.text, fontFamily: d.display, fontSize: 23, lineHeight: 30 },
  sectionSub: { color: d.muted, fontFamily: d.jp, fontSize: 14, lineHeight: 20 },
  sectionAction: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: d.line,
  },
  sectionActionText: { color: c.green, fontSize: 14, fontWeight: '700' },
  railBleed: { marginHorizontal: -14 },
  rail: { gap: 12, flexDirection: 'row', paddingHorizontal: 14, paddingBottom: 4 },
  product: {
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: d.line,
    backgroundColor: c.card,
  },
  productImage: {
    aspectRatio: 1,
    width: '100%',
    borderRadius: 12,
    backgroundColor: c.page,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tag: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: c.green,
    borderTopRightRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  productName: { color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '600', height: 40, marginTop: 10 },
  photo: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  photoOff: { opacity: 0.6, filter: [{ grayscale: 1 }] },
  blossom: { position: 'absolute', left: 8, top: 8 },
  before: { color: d.muted, fontSize: 12, lineHeight: 18, height: 18, marginTop: 4 },
  struck: { textDecorationLine: 'line-through' },
  wholesale: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    minHeight: 30,
    marginTop: 6,
    marginBottom: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: c.mint,
  },
  hidden: { opacity: 0 },
  wholesaleUnit: { color: c.green, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  wholesalePrice: { flexShrink: 1, color: c.green, fontSize: 14, lineHeight: 18, fontWeight: '800' },
  price: { color: c.green, fontSize: 17, lineHeight: 22, fontWeight: '800' },
  flashFooter: { marginTop: 'auto', paddingTop: 10 },
  flashButton: { height: 44, borderRadius: 10, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  flashPrice: { color: c.green, fontSize: 20, lineHeight: 26, fontWeight: '700' },
  oldPrice: { color: d.muted, fontSize: 13, textDecorationLine: 'line-through' },
  grosir: { marginTop: 10, marginHorizontal: 2, gap: 5, alignItems: 'flex-start' },
  grosirPill: { backgroundColor: d.band, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  grosirPillText: { color: c.green, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  grosirPrice: { color: c.green, fontSize: 18, lineHeight: 24, fontWeight: '700' },
  priceUnit: { color: d.muted, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  productFooter: {
    marginTop: 'auto',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: d.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cartButton: { width: 64, height: 44, borderRadius: 10, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  cartButtonOff: { backgroundColor: '#E5EAE6' },
  cartButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  countBadge: {
    position: 'absolute',
    right: -4,
    top: -8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: d.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  heart: { position: 'absolute', right: 12, top: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heartDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  category: {
    width: '48.5%',
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: d.line,
    borderRadius: 8,
    backgroundColor: c.card,
  },
  categoryImage: { width: 30, height: 30, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  categoryName: { flex: 1, color: c.text, fontSize: 16, lineHeight: 20, fontWeight: '500' },
  bannerWrap: { gap: 8 },
  hero: {
    backgroundColor: d.pink,
    borderRadius: 18,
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
  heroTitle: { color: c.text, fontFamily: d.display, fontSize: 22, lineHeight: 28 },
  heroSubtitle: { color: c.text, fontSize: 14, lineHeight: 20 },
  heroImage: { width: 108, height: 108, borderRadius: 12, borderWidth: 1, borderColor: c.sakuraBlush },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { height: 6, borderRadius: 999 },
  dotActive: { width: 20, backgroundColor: c.green },
  dotInactive: { width: 6, backgroundColor: c.sakuraBlush },
  flashBox: { backgroundColor: c.card, borderWidth: 1, borderColor: d.line, borderRadius: 18, overflow: 'hidden' },
  flashHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 12, backgroundColor: d.pink },
  promoTitle: { flexShrink: 1, color: c.text, fontFamily: d.display, fontSize: 19, lineHeight: 26 },
  flashSub: { color: c.text, fontSize: 13, lineHeight: 18 },
  mockPill: { backgroundColor: c.card, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  mockPillText: { color: c.vermilionText, fontSize: 10, fontWeight: '700' },
  flashBody: { padding: 12, gap: 12 },
  countdownBar: {
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: d.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countdownLabel: { flexShrink: 1, color: d.muted, fontSize: 13, fontWeight: '700' },
  countdownSlots: { flexDirection: 'row', gap: 4 },
  countdownSlotGroup: { flexDirection: 'row', gap: 4 },
  countdownColon: { color: d.muted, fontSize: 14, lineHeight: 28, fontWeight: '700' },
  countdownSlot: { alignItems: 'center', gap: 2 },
  countdownPill: { minWidth: 32, alignItems: 'center', backgroundColor: c.green, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4 },
  countdownValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  countdownUnit: { color: d.muted, fontSize: 11, fontWeight: '700' },
  flashGrid: { flexDirection: 'row', gap: 10 },
  flashCard: { flex: 1, backgroundColor: c.card, borderWidth: 1, borderColor: d.line, borderRadius: 14, padding: 9, gap: 8 },
  flashImage: { height: 136, borderRadius: 10, overflow: 'hidden' },
  flashImg: { width: '100%', height: '100%' },
  flashName: { color: c.text, fontSize: 14, lineHeight: 20, fontWeight: '600', minHeight: 40 },
  discount: { position: 'absolute', left: 7, top: 7, backgroundColor: d.red, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  discountText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  stockMeta: { color: d.muted, fontSize: 12 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: '#E3EAE5', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: c.green, borderRadius: 3 },
});
