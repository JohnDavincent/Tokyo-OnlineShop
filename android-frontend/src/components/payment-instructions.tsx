import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiImage, type Channel } from '../lib/api';
import { c, common, Icon } from './ui';

const transferCheck = 'Cocokkan nama penerima dan total tagihan sebelum menyelesaikan pembayaran.';

function stepsFor(channel: Channel) {
  switch (channel.method) {
    case 'BANK_TRANSFER':
      return [
        'Buka aplikasi bank atau ATM, lalu pilih Transfer.',
        `Pilih bank tujuan ${channel.label} dan tempel nomor rekening di atas.`,
        `Masukkan total tagihan. ${transferCheck}`,
      ];
    case 'VIRTUAL_ACCOUNT':
      return [
        'Buka aplikasi bank atau ATM, lalu pilih Pembayaran Virtual Account.',
        'Tempel nomor virtual account di atas dan lanjutkan ke rincian tagihan.',
        transferCheck,
      ];
    case 'E_WALLET':
      return [
        `Buka ${channel.label}, lalu pilih menu Kirim atau Transfer.`,
        'Tempel nomor tujuan di atas dan masukkan total tagihan.',
        transferCheck,
      ];
    case 'QRIS':
      return [
        'Buka menu Pindai QRIS di aplikasi bank atau dompet digital.',
        'Pindai kode dari layar lain atau gunakan opsi galeri jika aplikasi Anda mendukungnya.',
        'Periksa nama merchant dan total tagihan sebelum membayar.',
      ];
    case 'COD':
      return ['Siapkan uang sesuai total tagihan.', 'Bayar saat menerima pesanan.'];
    case 'TOKYO_POINT':
      return ['Pastikan saldo Tokyo Point mencukupi total tagihan.', 'Lanjutkan dengan Konfirmasi pembayaran.'];
    default:
      return channel.instruction ? [channel.instruction] : [];
  }
}

function CopyNumber({ label, value }: { label: string; value: string }) {
  const [feedback, setFeedback] = useState('');

  async function copy() {
    try {
      const copied = await Clipboard.setStringAsync(value.replace(/[\s-]+/g, ''));
      setFeedback(copied ? 'Tersalin' : 'Gagal menyalin');
    } catch {
      setFeedback('Gagal menyalin');
    }
  }

  return (
    <View style={styles.copyRow}>
      <View style={styles.copyValue}>
        <Text style={styles.destinationLabel}>{label}</Text>
        <Text selectable style={styles.number}>{value}</Text>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`Salin ${label.toLowerCase()}`} onPress={copy}
        style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
      >
        <Icon name={feedback === 'Tersalin' ? 'checkmark' : 'copy-outline'} size={16} color={c.forest} />
        <Text accessibilityLiveRegion="polite" style={styles.copyText}>{feedback || 'Salin'}</Text>
      </Pressable>
    </View>
  );
}

export function PaymentInstructions({ channel, requiresProof }: { channel: Channel; requiresProof: boolean }) {
  const [qrFailed, setQrFailed] = useState(false);
  const steps = stepsFor(channel);
  const qrUri = apiImage(channel.qrImageUrl, 'payments');
  const numberLabel = channel.method === 'VIRTUAL_ACCOUNT' ? 'Nomor virtual account'
    : channel.method === 'BANK_TRANSFER' ? 'Nomor rekening' : 'Nomor tujuan';
  const detailsMissing = channel.method === 'QRIS' ? !qrUri || qrFailed
    : ['BANK_TRANSFER', 'VIRTUAL_ACCOUNT', 'E_WALLET'].includes(channel.method) && !channel.accountNumber;

  return (
    <View style={styles.details}>
      {(channel.accountNumber || channel.accountName) && (
        <View style={styles.destination}>
          {channel.accountNumber && <CopyNumber label={numberLabel} value={channel.accountNumber} />}
          {channel.accountName && (
            <View style={styles.recipientDetails}>
              <Text style={styles.destinationLabel}>Nama penerima</Text>
              <Text style={styles.recipient}>{channel.accountName}</Text>
            </View>
          )}
        </View>
      )}
      {qrUri && !qrFailed && (
        <Image source={{ uri: qrUri }} style={styles.qr} resizeMode="contain" onError={() => setQrFailed(true)}
          accessibilityLabel="Kode QR pembayaran" />
      )}
      {detailsMissing && (
        <Text accessibilityLiveRegion="polite" style={common.error}>
          {channel.method === 'QRIS' ? 'Kode QRIS belum tersedia.' : 'Nomor tujuan belum tersedia.'} Pilih metode lain untuk membayar.
        </Text>
      )}
      {steps.length > 0 && (
        <>
          <Text accessibilityRole="header" style={common.label}>Cara bayar</Text>
          {steps.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={[common.body, styles.stepText]}>{step}</Text>
            </View>
          ))}
          {requiresProof && <Text style={common.meta}>Simpan bukti pembayaran, unggah fotonya, lalu konfirmasi.</Text>}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  details: { gap: 10, paddingTop: 4 },
  destination: { backgroundColor: c.forest, borderRadius: 12, padding: 12, gap: 12 },
  copyRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  copyValue: { flexGrow: 1, flexShrink: 1, flexBasis: 165, gap: 3 },
  recipientDetails: { gap: 3 },
  destinationLabel: { color: c.mint, fontSize: 13, fontWeight: '600' },
  number: { color: c.card, fontFamily: 'monospace', fontSize: 21, fontWeight: '700' },
  recipient: { color: c.card, fontSize: 17, fontWeight: '700' },
  copyButton: { ...common.row, minHeight: 44, borderRadius: 8, paddingHorizontal: 10, backgroundColor: c.mint },
  copyText: { color: c.forest, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.8 },
  qr: { alignSelf: 'center', width: 190, height: 190 },
  step: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  stepNumber: { color: c.forest, fontFamily: 'monospace', fontWeight: '700' },
  stepText: { flex: 1 },
});
