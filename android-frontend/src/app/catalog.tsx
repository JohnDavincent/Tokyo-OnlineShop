import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getCategoryIcon } from '../components/merchandising';
import QuickAddSheet from '../components/QuickAddSheet';
import { Button, c, common, Icon, Notice, Screen, StoreImage } from '../components/ui';
import { shop, type Product, type SubCategory } from '../lib/api';
import {
  isDiscounted,
  normalizeUnitLabel,
  promotionItems,
  rupiah,
  splitProductUnits,
  unitPrice,
} from '../lib/catalog';
import { useSession } from '../lib/session';
import { useData } from '../lib/use-data';

type SortMode = 'Terlaris' | 'Termurah' | 'Grosir' | 'Nama A-Z';
const SORT_MODES: SortMode[] = ['Terlaris', 'Termurah', 'Grosir', 'Nama A-Z'];

const SPECIAL_BUY_AGAIN = '__BUY_AGAIN__';

export default function CatalogRoute() {
  const { category, filter, q } = useLocalSearchParams<{ category?: string; filter?: string; q?: string }>();
  return <Catalog key={[category, filter, q].join(':')} initialCategory={category} filter={filter} initialKeyword={q} />;
}

function Catalog({ initialCategory, filter, initialKeyword = '' }: { initialCategory?: string; filter?: string; initialKeyword?: string }) {
  const { tokens } = useSession();

  // Active filters & UI states
  const [selectedCategory, setSelectedCategory] = useState<string>(
    filter ? '' : initialCategory ?? '',
  );
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('');
  const [input, setInput] = useState(initialKeyword);
  const [keyword, setKeyword] = useState(initialKeyword);
  const [page, setPage] = useState(0);
  const [sortIndex, setSortIndex] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isListView, setIsListView] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [quickAddProduct, setQuickAddProduct] = useState<Product | null>(null);

  const sortMode = SORT_MODES[sortIndex] ?? 'Terlaris';

  // Live backend queries
  const categories = useData(shop.categories);
  const cart = useData(shop.cart, !!tokens);

  const reloadCart = cart.reload;
  useFocusEffect(
    useCallback(() => {
      if (tokens) void reloadCart();
    }, [tokens, reloadCart]),
  );

  const isRealCategory = !!selectedCategory && selectedCategory !== SPECIAL_BUY_AGAIN;

  const fetchSubcategories = useCallback(async () => {
    if (!isRealCategory) return [] as SubCategory[];
    return shop.subcategories(selectedCategory);
  }, [isRealCategory, selectedCategory]);

  const subcategories = useData(fetchSubcategories, isRealCategory);

  const loadProducts = useCallback(async () => {
    if (filter === 'new') {
      const fresh = await shop.newProducts();
      const items = fresh.length ? fresh : await shop.arrivals();
      const q = keyword.trim().toLowerCase();
      const filtered = q ? items.filter((p) => p.productName.toLowerCase().includes(q)) : items;
      return { items: filtered, total_pages: 1, total_items: filtered.length };
    }

    if (filter === 'promo') {
      const items = promotionItems(await shop.featured());
      const q = keyword.trim().toLowerCase();
      const filtered = q ? items.filter((p) => p.productName.toLowerCase().includes(q)) : items;
      return { items: filtered, total_pages: 1, total_items: filtered.length };
    }

    if (selectedCategory === SPECIAL_BUY_AGAIN) {
      const hot = await shop.hot();
      const items = hot.length ? hot : await shop.featured();
      const q = keyword.trim().toLowerCase();
      const filtered = q ? items.filter((p) => p.productName.toLowerCase().includes(q)) : items;
      return { items: filtered, total_pages: 1, total_items: filtered.length };
    }

    const backendSort =
      sortMode === 'Terlaris'
        ? { sortBy: 'totalSold', sortOrder: 'DESC' }
        : { sortBy: 'name', sortOrder: 'ASC' };

    return shop.catalog(
      page,
      keyword.trim(),
      selectedCategory || undefined,
      selectedSubCategory || undefined,
      backendSort.sortBy,
      backendSort.sortOrder,
    );
  }, [filter, keyword, page, selectedCategory, selectedSubCategory, sortMode]);

  const catalog = useData(loadProducts);

  const sortedItems = useMemo(() => {
    const raw = [...(catalog.data?.items ?? [])];
    if (sortMode === 'Termurah') {
      return raw.sort((a, b) => {
        const pa = splitProductUnits(a).retailUnit;
        const pb = splitProductUnits(b).retailUnit;
        return (pa ? unitPrice(pa) : Number.MAX_SAFE_INTEGER) - (pb ? unitPrice(pb) : Number.MAX_SAFE_INTEGER);
      });
    }
    if (sortMode === 'Grosir') {
      return raw.sort((a, b) => {
        const wa = splitProductUnits(a).wholesaleUnit ? 0 : 1;
        const wb = splitProductUnits(b).wholesaleUnit ? 0 : 1;
        if (wa !== wb) return wa - wb;
        const pa = splitProductUnits(a).wholesaleUnit;
        const pb = splitProductUnits(b).wholesaleUnit;
        return (pa ? unitPrice(pa) : 0) - (pb ? unitPrice(pb) : 0);
      });
    }
    return raw;
  }, [catalog.data?.items, sortMode]);

  const activeCategoryName = useMemo(() => {
    if (filter === 'new') return 'Produk Baru!';
    if (filter === 'promo') return 'Flash Sale';
    if (selectedCategory === SPECIAL_BUY_AGAIN) return 'Beli Lagi';
    if (!selectedCategory) return 'Semua Kategori';
    return (
      categories.data?.find((item) => item.id === selectedCategory)?.categoryName ??
      'Kategori'
    );
  }, [categories.data, filter, selectedCategory]);

  const cartItemCount = (cart.data?.itemList ?? []).reduce((sum, i) => sum + i.quantity, 0);
  const totalCount = catalog.data?.total_items ?? sortedItems.length;

  function selectCategory(catId: string) {
    setSelectedCategory(catId);
    setSelectedSubCategory('');
    setPage(0);
  }

  function submitSearch() {
    setKeyword(input.trim());
    setPage(0);
  }

  function clearSearch() {
    setInput('');
    setKeyword('');
    setPage(0);
  }

  function toggleWishlist(productId: string) {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    );
  }

  const stickyHeader = (
    <View style={styles.header}>
      {/* Top Row: Back + Search Pill + Cart */}
      <View style={styles.headerTopRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke beranda"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.headerIconBtn}
        >
          <Icon name="arrow-back" size={20} color={c.text} />
        </Pressable>

        <View style={styles.searchPill}>
          <Icon name="search" size={18} color={c.muted} />
          {selectedCategory !== '' && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hapus filter kategori dari pencarian"
              onPress={() => selectCategory('')}
              style={styles.scopeChip}
            >
              <Text numberOfLines={1} style={styles.scopeChipText}>
                di {activeCategoryName}
              </Text>
              <Icon name="close" size={13} color={c.green} />
            </Pressable>
          )}
          <TextInput
            value={input}
            onChangeText={(text) => {
              setInput(text);
              if (text === '' && keyword !== '') {
                setKeyword('');
                setPage(0);
              }
            }}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            placeholder="Cari beras, kopi..."
            placeholderTextColor={c.muted}
            style={styles.searchInput}
          />
          {input.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hapus kata pencarian"
              onPress={clearSearch}
              style={styles.clearBtn}
            >
              <Icon name="close" size={16} color={c.muted} />
            </Pressable>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka keranjang belanja"
          onPress={() => router.navigate('/cart')}
          style={styles.headerIconBtn}
        >
          <Icon name="cart-outline" size={20} color={c.text} />
          {cartItemCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartItemCount > 99 ? '99+' : cartItemCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Second Row: Filter + Sort + Sub-Category Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setSidebarOpen((prev) => !prev)}
          style={styles.filterBtn}
        >
          <Icon name="options-outline" size={15} color={c.green} />
          <Text style={styles.filterBtnText}>Filter</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setSortIndex((prev) => (prev + 1) % SORT_MODES.length);
            setPage(0);
          }}
          style={styles.sortBtn}
        >
          <Text style={styles.sortBtnText}>Urutkan: {sortMode}</Text>
          <Icon name="chevron-down" size={15} color={c.text} />
        </Pressable>

        {isRealCategory && (subcategories.data?.length ?? 0) > 0 && (
          <>
            <View style={styles.divider} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelectedSubCategory('');
                setPage(0);
              }}
              style={[
                styles.subcatPill,
                selectedSubCategory === '' && styles.subcatPillActive,
              ]}
            >
              <Text
                style={[
                  styles.subcatPillText,
                  selectedSubCategory === '' && styles.subcatPillTextActive,
                ]}
              >
                Semua
              </Text>
            </Pressable>
            {subcategories.data?.map((sub) => {
              const active = selectedSubCategory === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedSubCategory(sub.id);
                    setPage(0);
                  }}
                  style={[styles.subcatPill, active && styles.subcatPillActive]}
                >
                  <Text style={[styles.subcatPillText, active && styles.subcatPillTextActive]}>
                    {sub.subCategory}
                  </Text>
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );

  return (
    <Screen header={stickyHeader} scroll={false} tabs cartBadge={cartItemCount}>
      <View style={styles.splitContainer}>
        {/* 2. Slim Collapsible Left Category Sidebar */}
        {sidebarOpen && !filter && (
          <View style={styles.sidebar}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarScroll}>
              <View style={styles.collapseWrap}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sembunyikan sidebar kategori"
                  onPress={() => setSidebarOpen(false)}
                  style={styles.collapseBtn}
                >
                  <Icon name="chevron-back" size={16} color={c.muted} />
                </Pressable>
              </View>

              {/* Semua Kategori */}
              <SidebarItem
                label="Semua"
                icon="apps-outline"
                active={selectedCategory === ''}
                onPress={() => selectCategory('')}
              />

              {/* Beli Lagi (Sakura Pink Accent) */}
              <SidebarItem
                label="Beli Lagi"
                icon="repeat-outline"
                sakura
                active={selectedCategory === SPECIAL_BUY_AGAIN}
                onPress={() => selectCategory(SPECIAL_BUY_AGAIN)}
              />

              {/* Live Backend Categories */}
              {(categories.data ?? []).map((cat) => (
                <SidebarItem
                  key={cat.id}
                  label={cat.categoryName}
                  icon={getCategoryIcon(cat.categoryName)}
                  active={selectedCategory === cat.id}
                  onPress={() => selectCategory(cat.id)}
                />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Floating Expand Handle when collapsed */}
        {!sidebarOpen && !filter && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tampilkan sidebar kategori"
            onPress={() => setSidebarOpen(true)}
            style={styles.expandHandle}
          >
            <Icon name="chevron-forward" size={16} color={c.green} />
          </Pressable>
        )}

        {/* 3. Right Product Catalog Area */}
        <ScrollView
          style={styles.rightScroll}
          contentContainerStyle={styles.rightContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Compact Category Header */}
          <View style={styles.catalogHeader}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.catalogTitle}>
                {activeCategoryName}
              </Text>
              <Text style={common.meta}>{totalCount} Produk</Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah tampilan grid atau daftar"
              onPress={() => setIsListView((prev) => !prev)}
              style={styles.viewToggleBtn}
            >
              <Icon name={isListView ? 'grid-outline' : 'list-outline'} size={20} color={c.muted} />
            </Pressable>
          </View>

          {catalog.loading && !catalog.data ? (
            <Notice loading message="Memuat katalog produk…" />
          ) : catalog.error && !catalog.data ? (
            <Notice message={catalog.error} retry={catalog.reload} />
          ) : sortedItems.length === 0 ? (
            /* 4. Empty Search & Filter Feedback State */
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Icon name="search-outline" size={24} color={c.green} />
              </View>
              <Text style={styles.emptyTitle}>
                Produk tidak ditemukan di {activeCategoryName}
              </Text>
              <Text style={styles.emptySub}>
                Coba kata kunci lain atau cari di semua kategori Tokyo GO!.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setInput('');
                  setKeyword('');
                  selectCategory('');
                }}
                style={styles.emptyCta}
              >
                <Text style={styles.emptyCtaText}>Cari di Semua Kategori</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={isListView ? styles.listContainer : styles.gridContainer}>
                {sortedItems.map((product) => {
                  const { retailUnit, wholesaleUnit } = splitProductUnits(product);
                  const discounted = retailUnit != null && isDiscounted(retailUnit);
                  const saved = wishlist.includes(product.productId);

                  const badgeText = discounted && retailUnit
                    ? `-${Math.round((1 - unitPrice(retailUnit) / retailUnit.sellPrice) * 100)}%`
                    : filter === 'new'
                      ? 'Baru'
                      : product.isHot
                        ? 'Terlaris'
                        : undefined;

                  return (
                    <Pressable
                      key={product.productId}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/product/[id]',
                          params: { id: product.productId, unit: retailUnit?.unit },
                        })
                      }
                      style={[
                        styles.productCard,
                        isListView ? styles.productCardList : styles.productCardGrid,
                      ]}
                    >
                      <View style={isListView ? styles.listTopRow : undefined}>
                        <View style={[styles.photoBox, isListView && styles.photoBoxList]}>
                          {product.url ? (
                            <StoreImage url={product.url} label={product.productName} size={28} />
                          ) : (
                            <View style={styles.noPhoto}>
                              <Icon name="cube-outline" size={26} color={c.muted} />
                              <Text style={styles.noPhotoText}>Foto belum tersedia</Text>
                            </View>
                          )}
                          {badgeText && (
                            <View style={styles.badgeTag}>
                              <Text style={styles.badgeTagText}>{badgeText}</Text>
                            </View>
                          )}
                        </View>

                        <View style={isListView ? { flex: 1, gap: 6 } : { marginTop: 8 }}>
                          <Text numberOfLines={2} style={styles.productTitle}>
                            {product.productName}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardBottom}>
                        {/* Two-Tier Pricing */}
                        <View style={{ gap: 4 }}>
                          {retailUnit ? (
                            <View style={styles.retailBox}>
                              <Text style={styles.retailLabel}>ECERAN</Text>
                              <View style={styles.priceRow}>
                                <Text style={styles.retailPrice}>{rupiah(unitPrice(retailUnit))}</Text>
                                <Text style={styles.retailUnit}>
                                  / {normalizeUnitLabel(retailUnit.unit)}
                                </Text>
                              </View>
                            </View>
                          ) : (
                            <View style={styles.retailBox}>
                              <Text style={styles.retailLabel}>HARGA</Text>
                              <Text style={common.meta}>Lihat detail</Text>
                            </View>
                          )}

                          {wholesaleUnit && (
                            <View style={styles.wholesaleBox}>
                              <Text style={styles.wholesaleLabel}>GROSIR</Text>
                              <Text numberOfLines={1} style={styles.wholesalePrice}>
                                {rupiah(unitPrice(wholesaleUnit))} / {normalizeUnitLabel(wholesaleUnit.unit)}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Actions */}
                        <View style={styles.cardActions}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Simpan ${product.productName} ke favorit`}
                            onPress={(e) => {
                              e.stopPropagation();
                              toggleWishlist(product.productId);
                            }}
                            style={[styles.wishBtn, saved && styles.wishBtnActive]}
                          >
                            <Icon
                              name={saved ? 'heart' : 'heart-outline'}
                              size={17}
                              color={saved ? c.vermilion : c.muted}
                            />
                          </Pressable>

                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Tambah ${product.productName} ke keranjang`}
                            onPress={(e) => {
                              e.stopPropagation();
                              setQuickAddProduct(product);
                            }}
                            style={styles.quickAddBtn}
                          >
                            <Icon name="add" size={20} color="#FFFFFF" />
                          </Pressable>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {(catalog.data?.total_pages ?? 0) > 1 && (
                <View style={[common.between, { paddingTop: 6 }]}>
                  <Button
                    title="Sebelumnya"
                    outline
                    disabled={page === 0}
                    onPress={() => setPage((p) => Math.max(0, p - 1))}
                  />
                  <Text style={common.meta}>
                    {page + 1} / {catalog.data?.total_pages}
                  </Text>
                  <Button
                    title="Berikutnya"
                    outline
                    disabled={page >= (catalog.data?.total_pages ?? 0) - 1}
                    onPress={() => setPage((p) => p + 1)}
                  />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>

      <QuickAddSheet
        product={quickAddProduct}
        returnTo="/catalog"
        onClose={() => setQuickAddProduct(null)}
        onAdded={() => {
          if (tokens) void cart.reload();
        }}
      />
    </Screen>
  );
}

function SidebarItem({
  label,
  icon,
  active,
  sakura = false,
  onPress,
}: {
  label: string;
  icon: ReturnType<typeof getCategoryIcon> | 'apps-outline' | 'repeat-outline';
  active: boolean;
  sakura?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.sidebarItem, active && styles.sidebarItemActive]}
    >
      {active && <View style={styles.activeBar} />}
      <View
        style={[
          styles.sidebarIconBox,
          sakura
            ? styles.sidebarIconSakura
            : active
              ? styles.sidebarIconActive
              : styles.sidebarIconDefault,
        ]}
      >
        <Icon
          name={icon}
          size={19}
          color={sakura ? c.text : active ? c.green : c.muted}
        />
      </View>
      <Text
        numberOfLines={2}
        style={[
          styles.sidebarLabel,
          active && styles.sidebarLabelActive,
          sakura && !active && { color: c.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: c.card,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  headerTopRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  searchPill: {
    flex: 1,
    minHeight: 42,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scopeChip: {
    maxWidth: 120,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  scopeChipText: { color: c.green, fontSize: 11, fontWeight: '700', flexShrink: 1 },
  searchInput: { flex: 1, minWidth: 60, color: c.text, fontSize: 13, paddingVertical: 6 },
  clearBtn: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: c.green,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  filterRow: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.green,
    backgroundColor: c.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterBtnText: { color: c.green, fontSize: 12, fontWeight: '700' },
  sortBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortBtnText: { color: c.text, fontSize: 12, fontWeight: '600' },
  divider: { width: 1, height: 18, backgroundColor: c.border },
  subcatPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: c.page,
    borderWidth: 1,
    borderColor: c.border,
    justifyContent: 'center',
  },
  subcatPillActive: { backgroundColor: c.mint, borderColor: c.sageBorder },
  subcatPillText: { color: c.muted, fontSize: 12, fontWeight: '600' },
  subcatPillTextActive: { color: c.green, fontWeight: '700' },
  splitContainer: { flex: 1, flexDirection: 'row', position: 'relative' },
  sidebar: {
    width: 74,
    backgroundColor: c.page,
    borderRightWidth: 1,
    borderRightColor: c.border,
  },
  sidebarScroll: { paddingVertical: 8, gap: 4 },
  collapseWrap: { alignItems: 'center', paddingBottom: 4 },
  collapseBtn: {
    width: 38,
    height: 30,
    borderRadius: 999,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarItem: {
    paddingHorizontal: 4,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 4,
    position: 'relative',
  },
  sidebarItemActive: { backgroundColor: c.card },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 4,
    backgroundColor: c.green,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  sidebarIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarIconDefault: { backgroundColor: c.mint },
  sidebarIconActive: { backgroundColor: c.mint, borderWidth: 1, borderColor: c.sageBorder },
  sidebarIconSakura: { backgroundColor: c.sakuraSoft },
  sidebarLabel: { color: c.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  sidebarLabelActive: { color: c.green, fontWeight: '700' },
  expandHandle: {
    position: 'absolute',
    left: 0,
    top: '45%',
    zIndex: 20,
    width: 28,
    height: 48,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: c.card,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  rightScroll: { flex: 1 },
  rightContent: { padding: 12, gap: 12, paddingBottom: 24 },
  catalogHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  catalogTitle: { color: c.text, fontSize: 18, fontWeight: '700' },
  viewToggleBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  listContainer: { gap: 10 },
  productCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 8,
    justifyContent: 'space-between',
    gap: 8,
  },
  productCardGrid: { width: '48.6%' },
  productCardList: { width: '100%' },
  listTopRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  photoBox: {
    aspectRatio: 1,
    width: '100%',
    borderRadius: 8,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    padding: 4,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBoxList: { width: 84, height: 84 },
  noPhoto: {
    width: '100%',
    height: '100%',
    backgroundColor: c.subtle,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 6,
  },
  noPhotoText: { color: c.muted, fontSize: 10, textAlign: 'center' },
  badgeTag: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: c.vermilion,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  productTitle: { color: c.text, fontSize: 13, fontWeight: '600', lineHeight: 17, minHeight: 34 },
  cardBottom: { gap: 8 },
  retailBox: {
    backgroundColor: c.mint,
    borderWidth: 1,
    borderColor: c.sageBorder,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  retailLabel: { color: c.green, fontSize: 10, fontWeight: '700' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 3 },
  retailPrice: { color: c.green, fontSize: 13, fontWeight: '700' },
  retailUnit: { color: c.green, fontSize: 11 },
  wholesaleBox: {
    backgroundColor: c.sakuraSoft,
    borderWidth: 1,
    borderColor: c.sakuraBlush,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  wholesaleLabel: { color: c.text, fontSize: 10, fontWeight: '700' },
  wholesalePrice: { color: c.text, fontSize: 11, fontWeight: '700' },
  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 },
  wishBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishBtnActive: { borderColor: c.vermilion },
  quickAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: c.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { color: c.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: c.muted, fontSize: 12, textAlign: 'center' },
  emptyCta: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: c.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
