import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { PaymentInstructions } from '../../components/payment-instructions';
import { Button, c, common, Field, Notice, Screen, SignInRequired } from '../../components/ui';
import { ApiError, shop, type Payment } from '../../lib/api';
import { rupiah, statusName } from '../../lib/catalog';
import { useData } from '../../lib/use-data';
import { useSession } from '../../lib/session';

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];

async function loadPayment(orderId: string) {
  // Checkout creates the payment asynchronously through Kafka.
  for (let attempt = 0; ; attempt++) {
    try {
      return await shop.payment(orderId);
    } catch (cause) {
      if (!(cause instanceof ApiError) || cause.status !== 404 || attempt >= 3) throw cause;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

export default function PaymentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PaymentScreen key={id} id={id} />;
}

function PaymentScreen({ id }: { id: string }) {
  const { tokens, ready } = useSession();
  const load = useCallback(() => loadPayment(id), [id]);
  const payment = useData(load, !!id && !!tokens);
  const [note, setNote] = useState('');
  const [expandedChannel, setExpandedChannel] = useState<string>();
  const [localProof, setLocalProof] = useState<{ uri: string; uploadedAt?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { data, setData } = payment;
  const channel = data?.selectedChannel;
  const requiresProof = Boolean(data?.requiresProof || channel?.requiresProof
    || data?.method === 'BANK_TRANSFER' || data?.method === 'E_WALLET');
  const waitingPayment = data?.status === 'WAITING_PAYMENT' ? data : undefined;
  const secondsLeft = usePaymentCountdown(waitingPayment);
  const checkingExpiry = waitingPayment != null && secondsLeft === 0;
  const canEdit = waitingPayment != null && !checkingExpiry;
  const pollDelay = checkingExpiry ? 1500 : data?.status === 'WAITING_CONFIRMATION' ? 8000 : undefined;

  useEffect(() => {
    if (pollDelay === undefined || busy) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      try {
        const next = await shop.payment(id);
        if (active) setData(next);
      } catch {
        // Keep the last confirmed status and allow a manual refresh.
      }
      if (active) timer = setTimeout(update, pollDelay);
    }
    timer = setTimeout(update, pollDelay);
    return () => { active = false; clearTimeout(timer); };
  }, [busy, id, pollDelay, setData]);

  async function change(action: () => Promise<Payment | undefined>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await action();
      if (updated) setData(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Pembayaran gagal diperbarui.');
    } finally {
      setBusy(false);
    }
  }

  function toggleChannel(code: string) {
    if (!data || !canEdit || busy) return;
    if (channel?.code === code) {
      setExpandedChannel(expandedChannel === code ? undefined : code);
      return;
    }
    void change(async () => {
      const updated = await shop.selectChannel(data.paymentId, code);
      setExpandedChannel(updated.selectedChannel?.code);
      return updated;
    });
  }

  async function pickProof() {
    if (!data || !canEdit) return;
    await change(async () => {
      const selected = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (selected.canceled) return;
      const file = selected.assets[0];
      if (!file) throw new Error('Foto tidak dapat dibaca. Coba pilih foto lagi.');
      const extension = (file.fileName ?? file.uri).split('.').pop()?.toLowerCase();
      const type = file.mimeType?.toLowerCase() || (extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg');
      if (!acceptedTypes.includes(type) || (file.fileSize ?? 0) > 2 * 1024 * 1024) {
        throw new Error('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.');
      }
      const uploaded = await shop.upload(data.paymentId, {
        uri: file.uri, name: file.fileName ?? 'bukti.' + type.split('/')[1], type,
      });
      setLocalProof({ uri: file.uri, uploadedAt: uploaded.proofUploadedAt });
      return uploaded;
    });
  }

  return (
    <Screen title="Pembayaran">
      {!ready ? <Notice loading /> : !tokens ? <SignInRequired /> : payment.loading ? <Notice loading />
        : payment.error ? (
          <>
            <Notice message={payment.error} retry={payment.reload} />
            <Button title="Lihat pesanan saya" outline onPress={() => router.navigate('/orders')} />
          </>
        ) : data && (
          <>
            <View style={common.card}>
              <Text style={common.meta}>{data.orderId}</Text>
              <Text style={common.title}>{rupiah(data.amount)}</Text>
              <Text accessibilityLiveRegion="polite" style={common.label}>{statusName(data.status)}</Text>
              {secondsLeft !== undefined && (
                <View style={styles.countdown}>
                  <Text style={common.label}>Sisa waktu pembayaran</Text>
                  <Text accessibilityLabel={`${Math.floor(secondsLeft / 60)} menit ${secondsLeft % 60} detik`}
                    style={styles.countdownValue}>
                    {String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:{String(secondsLeft % 60).padStart(2, '0')}
                  </Text>
                </View>
              )}
              {checkingExpiry && <Text accessibilityLiveRegion="polite" style={common.meta}>Memeriksa status pembayaran…</Text>}
              {data.rejectionReason && <Text style={common.error}>{data.rejectionReason}</Text>}
            </View>
            {canEdit && (
              <View style={common.card}>
                <Text accessibilityRole="header" style={common.label}>Metode pembayaran</Text>
                <View style={styles.channels}>
                  {data.availableChannels.map((option) => {
                    const selected = channel?.code === option.code;
                    const expanded = selected && expandedChannel === option.code;
                    return (
                      <View key={option.code} style={[styles.channel, expanded && styles.expandedChannel]}>
                        <Pressable
                          accessibilityRole="radio" accessibilityLabel={option.label}
                          accessibilityHint={expanded ? 'Tutup detail pembayaran' : 'Buka detail pembayaran'}
                          accessibilityState={{ expanded, checked: selected, disabled: busy }} disabled={busy}
                          style={({ pressed }) => [styles.channelHeader, (pressed || busy) && styles.dimmed]}
                          onPress={() => toggleChannel(option.code)}
                        >
                          <Text style={[common.label, styles.channelName]}>{option.label}</Text>
                          <View style={[styles.radio, selected && styles.radioSelected]}>
                            {selected && <View style={styles.radioDot} />}
                          </View>
                        </Pressable>
                        {expanded && <PaymentInstructions channel={channel} requiresProof={requiresProof} />}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
            {(data.proofImageUrl || (canEdit && channel && requiresProof)) && (
              <View style={common.card}>
                <Text accessibilityRole="header" style={common.label}>Bukti pembayaran</Text>
                {data.proofImageUrl ? (
                  <ProofPreview key={data.proofUploadedAt ?? data.proofImageUrl}
                    paymentId={data.paymentId}
                    localUri={localProof?.uploadedAt === data.proofUploadedAt ? localProof?.uri : undefined} />
                ) : <Text style={common.meta}>Unggah JPG, PNG, atau WebP hingga 2 MB untuk konfirmasi.</Text>}
                {canEdit && channel && requiresProof && (
                  <Button title={data.proofImageUrl ? 'Ganti foto' : 'Pilih foto'} onPress={pickProof}
                    icon="image-outline" outline disabled={busy} />
                )}
              </View>
            )}
            {error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
            {canEdit && channel && (
              <View style={common.card}>
                <Field label="Catatan (opsional)" value={note} onChangeText={setNote} maxLength={255} />
                <Button
                  title={busy ? 'Memproses…' : 'Konfirmasi pembayaran'}
                  disabled={busy || (requiresProof && !data.proofImageUrl)}
                  onPress={() => Alert.alert('Konfirmasi pembayaran?', 'Kirim pembayaran untuk diperiksa admin.', [
                    { text: 'Batal', style: 'cancel' },
                    { text: 'Konfirmasi', onPress: () => { void change(() => shop.confirm(data.paymentId, note)); } },
                  ])}
                />
              </View>
            )}
            {!canEdit && <Button title="Segarkan status" outline onPress={payment.reload} icon="refresh" />}
            <Button title="Kembali ke pesanan" outline onPress={() => router.navigate('/orders')} />
          </>
        )}
    </Screen>
  );
}

function usePaymentCountdown(payment?: Payment) {
  const [countdown, setCountdown] = useState<{ payment: Payment; seconds: number }>();

  useEffect(() => {
    if (!payment || payment.secondsRemaining <= 0) return;
    const deadline = Date.now() + payment.secondsRemaining * 1000;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      if (!payment) return;
      const remaining = Math.max(0, deadline - Date.now());
      setCountdown({ payment, seconds: Math.ceil(remaining / 1000) });
      if (remaining > 0) timer = setTimeout(tick, remaining % 1000 || 1000);
    }
    timer = setTimeout(tick, 1000);
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => { clearTimeout(timer); foreground.remove(); };
  }, [payment]);

  return countdown?.payment === payment ? countdown?.seconds : payment?.secondsRemaining;
}

function ProofPreview({ paymentId, localUri }: { paymentId: string; localUri?: string }) {
  const [localFailed, setLocalFailed] = useState(false);
  const [remoteFailed, setRemoteFailed] = useState(false);
  const useLocal = !!localUri && !localFailed;
  const loadProof = useCallback(() => shop.paymentProof(paymentId), [paymentId]);
  const proof = useData(loadProof, !useLocal);
  const uri = useLocal ? localUri : proof.data;

  if (!useLocal && proof.loading) return <Notice loading />;
  if (!uri || remoteFailed) {
    return <Notice message="Foto bukti belum dapat ditampilkan." retry={() => {
      setRemoteFailed(false);
      void proof.reload();
    }} />;
  }
  return <Image source={{ uri }} accessibilityLabel="Foto bukti pembayaran yang diunggah"
    style={styles.proofImage} resizeMode="contain" onError={useLocal ? () => setLocalFailed(true) : () => setRemoteFailed(true)} />;
}

const styles = StyleSheet.create({
  countdown: { ...common.between, flexWrap: 'wrap', backgroundColor: c.mint, borderRadius: 10, padding: 10 },
  countdownValue: { color: c.forest, fontSize: 21, fontWeight: '800', fontVariant: ['tabular-nums'] },
  channels: { gap: 8 },
  channel: { borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 10 },
  expandedChannel: { borderColor: c.forest, paddingBottom: 12 },
  channelHeader: { ...common.between, minHeight: 54, paddingVertical: 5 },
  channelName: { flex: 1 },
  radio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#6C8D79',
    alignItems: 'center', justifyContent: 'center', marginRight: 3,
  },
  radioSelected: { borderColor: c.green, backgroundColor: c.mint },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.green },
  dimmed: { opacity: 0.65 },
  proofImage: { width: '100%', height: 240, borderRadius: 8, backgroundColor: c.page },
});
