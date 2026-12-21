import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Button, common, Notice, Screen, SignInRequired } from '../../components/ui';
import { shop } from '../../lib/api';
import { rupiah, statusName } from '../../lib/catalog';
import { useData } from '../../lib/use-data';
import { useSession } from '../../lib/session';

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens, ready } = useSession();
  const load = useCallback(() => shop.order(id), [id]);
  const order = useData(load, !!id && !!tokens);
  const reload = order.reload;
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  const data = order.data;

  return (
    <Screen title="Detail pesanan">
      {!ready ? <Notice loading /> : !tokens ? <SignInRequired /> : order.loading ? <Notice loading />
        : order.error ? <Notice message={order.error} retry={reload} /> : data && (
          <>
            <View style={common.card}>
              <Text style={common.title}>{data.orderId}</Text>
              <Text style={common.meta}>{statusName(data.status)}</Text>
              <Text style={common.price}>{rupiah(data.grandTotal)}</Text>
            </View>
            <View style={common.card}>
              <Text style={common.label}>Item pesanan</Text>
              {data.items.map((item, index) => (
                <View key={index} style={common.between}>
                  <Text style={[common.body, { flex: 1 }]}>{item.productName} · {item.quantity} {item.productUnit}</Text>
                  <Text style={common.label}>{rupiah(item.subTotal)}</Text>
                </View>
              ))}
            </View>
            <Button title="Lihat pembayaran" onPress={() => router.push({ pathname: '/payment/[id]', params: { id } })} />
          </>
        )}
    </Screen>
  );
}
