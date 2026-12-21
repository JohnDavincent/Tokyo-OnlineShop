import { type ReactNode } from 'react';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { type DimensionValue, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Category, Product } from '../lib/api';
import { displayUnit, isDiscounted, rupiah, unitPrice } from '../lib/catalog';
import { c, common, Icon, StoreImage } from './ui';

export function SectionHeading({ label, mark, action }: { label: string; mark: string; action?: () => void }) {
  return (
    <View style={styles.sectionHeading}>
      <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={styles.pattern}>
        {[0, 1].map((row) => <Text key={row} numberOfLines={1} ellipsizeMode="clip" style={styles.patternRow}>{'◇ △ ◇ △ '.repeat(16)}</Text>)}
      </View>
      <View style={styles.redTag}><Text style={styles.redText}>{mark}</Text></View>
      <Text style={styles.sectionTitle} accessibilityRole="header">{label}</Text>
      {action && (
        <Pressable onPress={action} accessibilityRole="button" accessibilityLabel={'Lihat semua ' + label} style={styles.sectionAction}>
          <Text style={styles.sectionActionText}>Semua</Text><Icon name="chevron-forward" color={c.forest} size={12} />
        </Pressable>
      )}
    </View>
  );
}

export function Rail({ children }: { children: ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>{children}</ScrollView>;
}

export function ProductTile({ product, promo = false, fresh = false, width = 150 }: {
  product: Product; promo?: boolean; fresh?: boolean; width?: DimensionValue;
}) {
  const unit = displayUnit(product, promo);
  const discounted = unit != null && isDiscounted(unit);
  const open = () => router.push({ pathname: '/product/[id]', params: { id: product.productId, unit: unit?.unit } });

  return (
    <View style={[styles.product, { width }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={product.productName} onPress={open} style={styles.productBody}>
        <View style={styles.productImage}>
          <StoreImage url={product.url} label={product.productName} />
          {(discounted || fresh) && (
            <View style={styles.sticker}>
              <Text style={styles.stickerText}>{discounted ? '-' + Math.round((1 - unitPrice(unit) / unit.sellPrice) * 100) + '%' : 'Baru'}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={2} style={styles.productName}>{product.productName}</Text>
        {unit ? (
          <>
            <Text style={styles.productPrice}>{rupiah(unitPrice(unit))}</Text>
            <Text style={styles.unit}>{unit.unit}</Text>
            {discounted && <Text style={styles.oldPrice}>{rupiah(unit.sellPrice)}</Text>}
          </>
        ) : <Text style={common.meta}>Stok habis</Text>}
      </Pressable>
      <Pressable
        accessibilityRole="button" accessibilityLabel={'Pilih satuan ' + product.productName} onPress={open}
        style={styles.plus}
      >
        <View style={styles.plusCircle}><Icon name="add" size={19} color="#FFFFFF" /></View>
      </Pressable>
    </View>
  );
}

export function CategoryTile({ category, onPress }: { category: Category; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.category}>
      <View style={styles.categoryImage}><StoreImage label={category.categoryName} url={category.imageUrl} fallback="leaf-outline" size={23} /></View>
      <Text style={styles.categoryName} numberOfLines={2}>{category.categoryName}</Text>
    </Pressable>
  );
}

export function StoreBanner() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Belanja kebutuhan rumah" onPress={() => router.navigate('/catalog')}>
      <LinearGradient colors={['#05935B', '#24B75C', '#78D539']} start={[0, 0.5]} end={[1, 0.5]} style={styles.hero}>
        <LinearGradient colors={['#C5D76D', '#3AA9B9']} start={[0, 0]} end={[1, 1]} style={styles.heroArt}>
          <Icon name="sparkles" size={22} color={c.gold} />
          <Icon name="gift" size={49} color="#FFF1A7" />
        </LinearGradient>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTag}>SEMBAKO</Text>
          <Text style={styles.heroTitle}>{'Kebutuhan Rumah\nHarga Grosir\nLebih Hemat'}</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function PromotionRail({ items, width }: { items: Product[]; width: number }) {
  return (
    <LinearGradient colors={['#04794A', '#6AAF90', '#DCF3E7']} start={[0, 0]} end={[1, 1]} style={styles.promotion}>
      <View style={common.between}>
        <View style={common.row}><Icon name="flash" size={18} color="#FFD376" /><Text accessibilityRole="header" style={styles.promoTitle}>FLASH SALE</Text></View>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/catalog', params: { filter: 'promo' } })} style={styles.promoAction}>
          <Text style={styles.promoLink}>Semua</Text><Icon name="chevron-forward" size={12} color="#FFFFFF" />
        </Pressable>
      </View>
      <Text style={styles.promoSub}>{items.length ? 'Harga promo saat ini' : 'Belum ada flash sale aktif.'}</Text>
      {items.length > 0 && <Rail>{items.map((product) => <ProductTile key={product.productId} product={product} promo width={width} />)}</Rail>}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  sectionHeading: { minHeight: 46, borderTopWidth: 3, borderTopColor: '#C89E57', backgroundColor: '#075E39', borderRadius: 8, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', paddingLeft: 7, paddingRight: 8, gap: 9 },
  pattern: { ...StyleSheet.absoluteFill, opacity: 0.42, justifyContent: 'center' },
  patternRow: { color: '#B6AF57', fontSize: 14, lineHeight: 15, letterSpacing: 1.5 },
  redTag: { backgroundColor: '#D62339', borderColor: '#FFF7D8', borderWidth: 1, borderRadius: 5, width: 25, height: 31, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  redText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  sectionTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', flex: 1 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, minHeight: 44 },
  sectionActionText: { fontSize: 11, backgroundColor: '#F5FFEC', color: c.forest, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3, fontWeight: '800' },
  rail: { gap: 8, flexDirection: 'row', paddingBottom: 2 },
  product: { backgroundColor: c.card, borderRadius: 13, borderWidth: 1, borderColor: '#DCECE0', overflow: 'hidden' },
  productBody: { flex: 1, padding: 8, paddingBottom: 0, gap: 3 },
  productImage: { height: 94, borderRadius: 8, backgroundColor: '#F7FAF6', alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  productName: { color: c.text, fontSize: 13, lineHeight: 16, fontWeight: '700', minHeight: 33 },
  productPrice: { color: c.green, fontSize: 15, fontWeight: '900' },
  unit: { alignSelf: 'flex-start', color: c.forest, fontWeight: '800', fontSize: 10, backgroundColor: c.mint, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  oldPrice: { color: c.muted, fontSize: 10, textDecorationLine: 'line-through' },
  sticker: { backgroundColor: c.green, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3, position: 'absolute', top: 4, left: 4 },
  stickerText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  plus: { minWidth: 44, minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center', alignItems: 'center' },
  plusCircle: { backgroundColor: c.green, borderRadius: 15, padding: 4 },
  category: { width: '19.9%', paddingHorizontal: 2, minHeight: 76, alignItems: 'center', gap: 5, marginTop: 3 },
  categoryImage: { width: 45, height: 45, borderRadius: 11, backgroundColor: '#E4EEE1', padding: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  categoryName: { color: c.text, fontSize: 10, lineHeight: 13, fontWeight: '700', textAlign: 'center' },
  hero: { flexDirection: 'row', minHeight: 118, borderRadius: 10, overflow: 'hidden', alignItems: 'stretch' },
  heroArt: { width: '32%', alignItems: 'center', justifyContent: 'center' },
  heroCopy: { flex: 1, padding: 11, justifyContent: 'center', gap: 4 },
  heroTag: { fontSize: 9, color: c.forest, fontWeight: '900', alignSelf: 'flex-start', backgroundColor: '#F1FFE9', borderRadius: 12, paddingHorizontal: 7, paddingVertical: 3 },
  heroTitle: { color: '#FFFFFF', fontSize: 19, lineHeight: 21, fontWeight: '900', letterSpacing: -0.6 },
  promotion: { borderRadius: 12, gap: 8, padding: 10, paddingBottom: 12 },
  promoTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  promoSub: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  promoAction: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 5 },
  promoLink: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
});
