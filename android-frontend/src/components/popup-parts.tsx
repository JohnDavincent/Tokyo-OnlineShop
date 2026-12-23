import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Text } from './home-text';
import { d } from './merchandising';
import { c, Icon } from './ui';

const PETAL = 'M0 0C-7 -5 -9 -14 -3 -19L0 -15.8L3 -19C9 -14 7 -5 0 0Z';

/** Tinted pop-up header: hanko stamp, title, scattered sakura and a close button. */
export function PopupHeader({ tint, mark, title, subtitle, onClose }: {
  tint: string; mark: string; title: string; subtitle?: string; onClose: () => void;
}) {
  return (
    <View style={[styles.header, { backgroundColor: tint }]}>
      <Svg width={110} height={80} viewBox="0 0 110 80" style={styles.blossoms} pointerEvents="none">
        {['translate(80 26) scale(1.1)', 'translate(44 16) scale(0.7)', 'translate(96 62) scale(0.6)'].map((transform) => (
          <G key={transform} transform={transform}>
            {[0, 72, 144, 216, 288].map((angle) => <Path key={angle} d={PETAL} rotation={angle} fill={c.sakuraBlush} />)}
            <Circle r={3} fill={d.red} />
          </G>
        ))}
      </Svg>
      <View style={styles.stamp}><Text style={styles.stampText}>{mark}</Text></View>
      <View style={styles.titles}>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={onClose} style={styles.close}>
        <Icon name="close" size={22} color={d.muted} />
      </Pressable>
    </View>
  );
}

export function PopupButton({ title, onPress, outline = false }: { title: string; onPress: () => void; outline?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, outline && styles.outline, pressed && { opacity: 0.7 }]}
    >
      <Text style={[styles.buttonText, outline && { color: c.green }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18, paddingLeft: 20, paddingRight: 10 },
  blossoms: { position: 'absolute', right: 40, top: 0 },
  stamp: { width: 44, height: 44, borderRadius: 8, backgroundColor: d.red, alignItems: 'center', justifyContent: 'center' },
  stampText: { color: '#FFFFFF', fontFamily: d.jp, fontSize: 15 },
  titles: { flex: 1 },
  title: { color: c.text, fontFamily: d.display, fontSize: 20, lineHeight: 26 },
  subtitle: { color: d.muted, fontSize: 13, lineHeight: 18 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
  button: { height: 48, borderRadius: 10, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.green },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
