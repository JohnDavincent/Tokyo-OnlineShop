import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { bodyFont } from './home-text';
import { c, Icon } from './ui';

const MAX_QUANTITY = 999;

export function purchaseQuantity(value: string) {
  return Math.max(1, Math.min(MAX_QUANTITY, Number(value) || 1));
}

export function PurchaseQuantity({ value, onChange, large = false, outlined = false }: {
  value: string; onChange: (value: string) => void; large?: boolean; outlined?: boolean;
}) {
  const quantity = purchaseQuantity(value);
  const canDecrease = quantity > 1;
  const canIncrease = quantity < MAX_QUANTITY;

  return (
    <View style={styles.group}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kurangi jumlah"
        accessibilityState={{ disabled: !canDecrease }}
        disabled={!canDecrease}
        onPress={() => onChange(String(quantity - 1))}
        style={[styles.button, large && styles.buttonLarge, outlined && styles.buttonOutlined, !canDecrease && styles.disabled]}
      >
        <Icon name="remove" size={outlined ? 26 : 20} color={outlined ? c.green : c.text} />
      </Pressable>
      <TextInput
        accessibilityLabel="Jumlah produk"
        value={value}
        onChangeText={(input) => onChange(input.replace(/[^0-9]/g, ''))}
        onBlur={() => onChange(String(quantity))}
        keyboardType="number-pad"
        maxLength={3}
        style={[styles.input, large && styles.inputLarge, outlined && styles.inputOutlined]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tambah jumlah"
        accessibilityState={{ disabled: !canIncrease }}
        disabled={!canIncrease}
        onPress={() => onChange(String(quantity + 1))}
        style={[styles.button, large && styles.buttonLarge, outlined && styles.buttonOutlined, !canIncrease && styles.disabled]}
      >
        <Icon name="add" size={outlined ? 26 : 20} color={outlined ? c.green : c.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  button: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.page,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    width: 56,
    height: 48,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.page,
    color: c.text,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  buttonLarge: { width: 52, height: 52, borderColor: '#D5DED8' },
  inputLarge: { height: 52, borderWidth: 0, backgroundColor: 'transparent', fontSize: 22 },
  buttonOutlined: { borderWidth: 1.5, borderColor: '#7F9487', backgroundColor: c.card },
  inputOutlined: { fontFamily: bodyFont('800'), fontWeight: 'normal', fontSize: 23 },
  disabled: { opacity: 0.45 },
});
