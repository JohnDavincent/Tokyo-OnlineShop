import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProductTile } from '../components/merchandising';
import { Button, c, common, Field, Notice, Screen } from '../components/ui';
import { shop } from '../lib/api';
import { promotionItems } from '../lib/catalog';
import { useData } from '../lib/use-data';

export default function CatalogRoute() {
  const { category, filter } = useLocalSearchParams<{ category?: string; filter?: string }>();
  return <Catalog key={(category ?? '') + ':' + (filter ?? '')} initialCategory={category} filter={filter} />;
}

function Catalog({ initialCategory, filter }: { initialCategory?: string; filter?: string }) {
  const [category, setCategory] = useState(initialCategory);
  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const categories = useData(shop.categories, !filter);
  const load = useCallback(async () => {
    if (!filter) return shop.catalog(page, keyword.trim(), category);
    const items = filter === 'new' ? await shop.arrivals() : promotionItems(await shop.featured());
    return { items: items.filter((product) => product.productName.toLowerCase().includes(keyword.trim().toLowerCase())), total_pages: 1 };
  }, [category, filter, keyword, page]);
  const catalog = useData(load);
  const search = () => { setKeyword(input); setPage(0); };

  return (
    <Screen title={filter === 'new' ? 'Produk Baru' : filter === 'promo' ? 'Flash Sale' : 'Katalog'} tabs>
      <View style={common.row}>
        <View style={{ flex: 1 }}><Field label="Cari produk" value={input} onChangeText={setInput} returnKeyType="search" onSubmitEditing={search} /></View>
        <View style={{ alignSelf: 'flex-end' }}><Button title="Cari" icon="search" onPress={search} /></View>
      </View>

      {!filter && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {[{ id: '', categoryName: 'Semua' }, ...(categories.data ?? [])].map((item) => {
            const active = (category ?? '') === item.id;
            return (
              <Pressable
                key={item.id} accessibilityRole="button" accessibilityState={{ selected: active }}
                onPress={() => { setCategory(item.id); setPage(0); }}
                style={[styles.filter, active && styles.filterActive]}
              >
                <Text style={[common.label, active && styles.filterActiveText]}>{item.categoryName}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      {catalog.loading ? <Notice loading /> : catalog.error ? <Notice message={catalog.error} retry={catalog.reload} />
        : catalog.data?.items.length ? (
          <View style={styles.grid}>
            {catalog.data.items.map((product) => (
              <ProductTile key={product.productId} product={product} width="48.5%" promo={filter === 'promo'} fresh={filter === 'new'} />
            ))}
          </View>
        ) : <Notice message="Tidak ada produk yang cocok." />}
      {!catalog.loading && !catalog.error && (catalog.data?.total_pages ?? 0) > 1 && (
        <View style={common.between}>
          <Button title="Sebelumnya" outline disabled={page === 0} onPress={() => setPage(page - 1)} />
          <Text style={common.meta}>{page + 1} / {catalog.data?.total_pages}</Text>
          <Button title="Berikutnya" outline disabled={page >= (catalog.data?.total_pages ?? 0) - 1} onPress={() => setPage(page + 1)} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 7 },
  filter: { backgroundColor: c.card, borderRadius: 20, paddingHorizontal: 14, minHeight: 43, justifyContent: 'center', borderWidth: 1, borderColor: c.border },
  filterActive: { backgroundColor: c.forest },
  filterActiveText: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', justifyContent: 'space-between', rowGap: 10, flexWrap: 'wrap' },
});
