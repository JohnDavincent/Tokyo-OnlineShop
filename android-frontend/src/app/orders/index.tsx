import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { Button, c, common, Icon, Notice, Screen, SignInRequired } from '../../components/ui';
import { shop } from '../../lib/api';
import { rupiah, statusName } from '../../lib/catalog';
import { useData } from '../../lib/use-data';
import { useSession } from '../../lib/session';

export default function Orders() {
  const { tokens, ready } = useSession();
  const [page, setPage] = useState(1);
  const load = useCallback(() => shop.orders(page), [page]);
  const orders = useData(load, !!tokens);
  const reload = orders.reload;
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  return (
    <Screen title="Pesanan" tabs refreshControl={<RefreshControl refreshing={orders.loading} onRefresh={reload} colors={[c.green]} />}>
      {!ready ? <Notice loading /> : !tokens ? <SignInRequired returnTo="/orders" />
        : orders.loading ? <Notice loading /> : orders.error ? <Notice message={orders.error} retry={reload} />
          : !orders.data?.items.length ? <Notice message="Belum ada pesanan." />
            : orders.data.items.map((order) => (
              <Pressable
                key={order.transactionId} accessibilityRole="button" style={common.card}
                onPress={() => router.push({ pathname: '/orders/[id]', params: { id: order.transactionId } })}
              >
                <View style={common.between}>
                  <Text style={common.label}>{order.orderId}</Text><Icon name="chevron-forward" size={16} />
                </View>
                <View style={common.between}>
                  <Text style={common.meta}>{statusName(order.status)}</Text>
                  <Text style={common.price}>{rupiah(order.grandTotal)}</Text>
                </View>
              </Pressable>
            ))}
      {!!tokens && !orders.loading && !orders.error && (page > 1 || (orders.data?.total_pages ?? 0) > 1) && (
        <View style={common.between}>
          <Button title="Sebelumnya" outline disabled={page <= 1} onPress={() => setPage(page - 1)} />
          <Text style={common.meta}>Halaman {page}</Text>
          <Button title="Berikutnya" outline disabled={page >= (orders.data?.total_pages ?? 0)} onPress={() => setPage(page + 1)} />
        </View>
      )}
    </Screen>
  );
}
