import { type ReactNode, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { bodyFont, Text } from './home-text';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { d } from './merchandising';
import { c } from './ui';

const PETAL = 'M0 0C-7 -5 -9 -14 -3 -19L0 -15.8L3 -19C9 -14 7 -5 0 0Z';
const BLOSSOMS = [
  'translate(136 70) rotate(10) scale(1.15)',
  'translate(168 34) rotate(40)',
  'translate(106 112) rotate(-15) scale(0.95)',
  'translate(150 118) rotate(25) scale(0.9)',
  'translate(108 28) scale(0.8)',
  'translate(70 124) rotate(50) scale(0.6)',
];
const BRANCHES = [
  ['M194 6C166 30 150 44 137 72C128 92 122 104 98 118', 5],
  ['M137 72C146 98 152 116 146 150', 3],
  ['M160 38C138 34 122 36 104 26', 2.6],
  ['M98 118C88 124 80 125 70 124', 2],
] as const;

export function SakuraBranch({ width = 160, top = 86 }: { width?: number; top?: number }) {
  return (
    <Svg width={width} height={Math.round(width * 215 / 190)} viewBox="0 0 190 215" style={[styles.sakura, { top }]} pointerEvents="none">
      {BRANCHES.map(([path, stroke]) => (
        <Path key={path} d={path} fill="none" stroke="#6E4A44" strokeWidth={stroke} strokeLinecap="round" />
      ))}
      {BLOSSOMS.map((transform) => (
        <G key={transform} transform={transform}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <Path key={angle} d={PETAL} rotation={angle} fill={angle % 144 === 0 ? '#FAD5DC' : '#F6BECA'} />
          ))}
          <Circle r={1.7} fill={d.red} />
        </G>
      ))}
    </Svg>
  );
}

/** Green storefront header: noren curtain, greeting, the store card, and search. */
export function HomeHeader({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState('');
  const search = () => router.push({ pathname: '/catalog', params: { q: query.trim() } });

  return (
    <View style={styles.header}>
      <SakuraBranch />
      <View accessible accessibilityLabel="Tokyo dalam huruf katakana">
        <View style={styles.rod} />
        <View style={styles.noren}>
          {['ト', 'ー', 'キ', 'ョ', 'ー'].map((char, i) => (
            <View key={i} style={[styles.panel, { height: 84 + (i % 2) * 2 }]}>
              <Text allowFontScaling={false} style={styles.panelText}>{char}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.greeting}>
        <Text style={styles.irasshai}>いらっしゃいませ</Text>
        <Text style={styles.welcome}>Selamat datang</Text>
      </View>

      {children}

      <View style={styles.search}>
        <TextInput
          allowFontScaling={false}
          accessibilityLabel="Cari barang"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          returnKeyType="search"
          placeholder="Mau beli apa? Beras, kopi, sabun"
          placeholderTextColor={d.muted}
          style={styles.input}
        />
        <Pressable accessibilityRole="button" onPress={search} style={styles.searchButton}>
          <Text style={styles.searchText}>Cari</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Negative margins cancel the Screen content padding so the header runs edge to edge.
  header: {
    marginHorizontal: -14,
    marginTop: -14,
    paddingBottom: 20,
    gap: 14,
    overflow: 'hidden',
    backgroundColor: d.band,
    borderBottomWidth: 1,
    borderBottomColor: d.bandLine,
  },
  sakura: { position: 'absolute', right: 0 },
  rod: { height: 9, backgroundColor: '#4A332F' },
  noren: { flexDirection: 'row', alignItems: 'flex-start', gap: 3, paddingHorizontal: 10 },
  panel: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.green, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  panelText: { color: '#FFFFFF', fontFamily: d.jp, fontSize: 38 },
  greeting: { paddingHorizontal: 20, paddingTop: 4 },
  irasshai: { color: c.green, fontFamily: d.jp, fontSize: 15, lineHeight: 22 },
  welcome: { color: c.text, fontFamily: d.display, fontSize: 20, lineHeight: 28 },
  search: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingLeft: 14,
    paddingRight: 6,
    backgroundColor: c.card,
    borderWidth: 1.5,
    borderColor: c.green,
    borderRadius: 8,
  },
  input: { flex: 1, minWidth: 0, height: 44, padding: 0, fontFamily: bodyFont(), fontSize: 16, color: c.text },
  searchButton: { height: 44, paddingHorizontal: 18, borderRadius: 6, backgroundColor: c.green, justifyContent: 'center' },
  searchText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
