import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { c, Icon } from './ui';

const MAX_QUANTITY = 999;

export function purchaseQuantity(value: string) {
  return Math.max(1, Math.min(MAX_QUANTITY, Number(value) || 1));
}

export function PurchaseQuantity({ value, onChange, large = false }: {
  value: string; onChange: (value: string) => void; large?: boolean;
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
        style={[styles.button, large && styles.buttonLarge, !canDecrease && styles.disabled]}
      >
        <Icon name="remove" color={c.text} />
      </Pressable>
      <TextInput
        accessibilityLabel="Jumlah produk"
        value={value}
        onChangeText={(input) => onChange(input.replace(/[^0-9]/g, ''))}
        onBlur={() => onChange(String(quantity))}
        keyboardType="number-pad"
        maxLength={3}
        style={[styles.input, large && styles.inputLarge]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tambah jumlah"
        accessibilityState={{ disabled: !canIncrease }}
        disabled={!canIncrease}
        onPress={() => onChange(String(quantity + 1))}
        style={[styles.button, large && styles.buttonLarge, !canIncrease && styles.disabled]}
      >
        <Icon name="add" color={c.text} />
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
  disabled: { opacity: 0.45 },
});
