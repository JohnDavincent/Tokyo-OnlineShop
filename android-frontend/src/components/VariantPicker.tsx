import { router } from 'expo-router';
import { useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ProductVariant } from '../lib/api';
import { Text } from './home-text';
import { d } from './merchandising';
import { c, Icon, StoreImage } from './ui';

const GAP = 10;
const GUTTER = 20;
const PAGE_WIDTH = 780;

/**
 * Photo tiles for every product in the same group. Tapping one opens that product's detail page.
 * Without `variants` it shows placeholder tiles, so the page does not jump when they arrive.
 */
export function VariantPicker({ variants, currentId, unit }: {
  variants?: ProductVariant[]; currentId: string; unit?: string;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const { width } = useWindowDimensions();
  // Three tiles fill the row. With more, the next tile peeks in to show that the row scrolls.
  const columns = variants && variants.length > 3 ? 3.3 : 3;
  const tileWidth = Math.floor((Math.min(width, PAGE_WIDTH) - GUTTER * 2 - GAP * 2) / columns);
  const currentIndex = variants?.findIndex((variant) => variant.productId === currentId) ?? 0;

  if (!variants) {
    return (
      <View style={[styles.row, styles.placeholder]} accessibilityLabel="Memuat varian">
        {[0, 1, 2].map((index) => (
          <View key={index} style={[styles.tile, { width: tileWidth }]}>
            <View style={styles.photo} />
            <Text style={styles.name}>{' \n '}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      onContentSizeChange={() => scroll.current?.scrollTo({ x: Math.max(0, currentIndex - 1) * (tileWidth + GAP), animated: false })}
      contentContainerStyle={styles.row}
    >
      {variants.map((variant) => {
        const current = variant.productId === currentId;
        const name = variant.variantName || variant.productName;
        const soldOut = variant.status === 'OUT_OF_STOCK' || variant.status === 'IS_NOT_AVAILABLE';
        return (
          <Pressable
            key={variant.productId}
            accessibilityRole="button"
            accessibilityLabel={`${current ? 'Varian' : 'Lihat varian'} ${name}${soldOut ? ', stok habis' : ''}`}
            accessibilityState={{ selected: current }}
            disabled={current}
            // Replace, so "Kembali" leaves the product instead of stepping back through each variant.
            onPress={() => router.replace({ pathname: '/product/[id]', params: { id: variant.productId, unit } })}
            style={({ pressed }) => [styles.tile, { width: tileWidth }, current && styles.current, pressed && styles.pressed]}
          >
            <View style={styles.photo}>
              <StoreImage url={variant.url} label="" fit="cover" />
            </View>
            <Text numberOfLines={3} style={styles.name}>{name}</Text>
            {soldOut && <Text style={styles.soldOut}>Habis</Text>}
            {current && <View style={styles.check}><Icon name="checkmark-sharp" size={15} color={c.card} /></View>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // The top padding leaves room for the check badge that overhangs the tile.
  row: { gap: GAP, paddingHorizontal: GUTTER, paddingTop: 6 },
  placeholder: { flexDirection: 'row', opacity: 0.6 },
  tile: { gap: 6, paddingTop: 6, paddingHorizontal: 6, paddingBottom: 9, borderRadius: 14, borderWidth: 2, borderColor: d.line, backgroundColor: c.card },
  current: { borderColor: c.green, backgroundColor: c.mint },
  pressed: { opacity: 0.7 },
  photo: { height: 88, borderRadius: 9, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9EEEA' },
  name: { color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '700', textAlign: 'center' },
  soldOut: { color: d.red, fontSize: 13, lineHeight: 17, fontWeight: '700', textAlign: 'center' },
  check: { position: 'absolute', right: -8, top: -8, width: 24, height: 24, borderRadius: 12, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
});
