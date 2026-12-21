import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, c, common, Icon, Notice, Screen, StoreImage } from '../../components/ui';
import { shop } from '../../lib/api';
import { rupiah, sellable } from '../../lib/catalog';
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
  const [selected, setSelected] = useState<string>();
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const units = (product.data?.unitList ?? []).filter((unit) => unit.id && sellable(unit));
  const unit = units.find((option) => option.id === selected)
    ?? units.find((option) => option.unit === preferredUnit) ?? units[0];
  const image = product.data?.imageList?.find((item) => item.isPrimary) ?? product.data?.imageList?.[0];

  async function add() {
    if (busy || !unit?.id) return;
    if (!tokens) {
      router.push({ pathname: '/account', params: { returnTo: '/product/' + id } });
      return;
    }
    setBusy(true);
    try {
      await shop.add(id, unit.id, quantity);
      Alert.alert('Ditambahkan ke keranjang', product.data?.name, [
        { text: 'Lanjut belanja', style: 'cancel' },
        { text: 'Buka keranjang', onPress: () => router.navigate('/cart') },
      ]);
    } catch (cause) {
      Alert.alert('Gagal menambah barang', cause instanceof Error ? cause.message : 'Coba kembali.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Detail produk">
      {product.loading ? <Notice loading /> : product.error ? <Notice message={product.error} retry={product.reload} />
        : product.data && (
          <>
            <View style={styles.image}><StoreImage url={image?.url} label={product.data.name} size={60} /></View>
            <View style={common.card}>
              {product.data.category && <Text style={common.meta}>{product.data.category}</Text>}
              <Text style={common.title}>{product.data.name}</Text>
              {unit && <Text style={common.price}>{rupiah(unit.sellPrice)} / {unit.unit}</Text>}
              {product.data.description && <Text style={common.body}>{product.data.description}</Text>}
            </View>
            <View style={common.card}>
              <Text style={common.label}>Pilih satuan</Text>
              {units.map((choice) => (
                <Pressable
                  key={choice.id} accessibilityRole="radio" accessibilityState={{ checked: choice.id === unit?.id }}
                  style={styles.choice} onPress={() => setSelected(choice.id)}
                >
                  <Icon name={choice.id === unit?.id ? 'radio-button-on' : 'radio-button-off'} />
                  <Text style={[common.label, { flex: 1 }]}>{choice.unit}</Text>
                  <Text style={common.body}>{rupiah(choice.sellPrice)}</Text>
                </Pressable>
              ))}
              {!unit && <Text style={common.meta}>Produk belum tersedia untuk dipesan.</Text>}
              {unit && <>
                <View style={common.between}>
                  <Text style={common.label}>Jumlah</Text>
                  <View style={common.row}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Kurangi jumlah" style={styles.control} onPress={() => setQuantity(Math.max(1, quantity - 1))}><Icon name="remove" /></Pressable>
                    <Text style={common.label}>{quantity}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel="Tambah jumlah" style={styles.control} onPress={() => setQuantity(quantity + 1)}><Icon name="add" /></Pressable>
                  </View>
                </View>
                <Button title={busy ? 'Menambahkan…' : 'Tambah ke keranjang'} icon="basket-outline" disabled={busy} onPress={add} />
              </>}
            </View>
          </>
        )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { height: 240, backgroundColor: c.card, borderRadius: 13, padding: 10, alignItems: 'center', justifyContent: 'center' },
  choice: { ...common.row, minHeight: 45, borderWidth: 1, borderColor: c.border, borderRadius: 8, paddingHorizontal: 9 },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: c.mint },
});
