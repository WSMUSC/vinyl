export const VINYL_COLORS = {
  black: {
    name: 'Classic Black',
    disc: '#141210',
    groove: 'rgba(255, 255, 255, 0.065)',
    sheen: 'rgba(255, 240, 220, 0.14)',
    swatch: '#1a1715',
  },
  amber: {
    name: 'Translucent Amber',
    disc: '#9a541b',
    groove: 'rgba(255, 224, 178, 0.14)',
    sheen: 'rgba(255, 210, 130, 0.34)',
    swatch: '#c8732a',
  },
  red: {
    name: 'Oxblood Red',
    disc: '#7e221d',
    groove: 'rgba(255, 195, 185, 0.12)',
    sheen: 'rgba(255, 150, 130, 0.28)',
    swatch: '#a52e27',
  },
  cream: {
    name: 'Bone Cream',
    disc: '#d9ccb7',
    groove: 'rgba(55, 42, 30, 0.12)',
    sheen: 'rgba(255, 255, 255, 0.42)',
    swatch: '#e0d3be',
  },
  cobalt: {
    name: 'Cobalt Blue',
    disc: '#1c446e',
    groove: 'rgba(180, 220, 255, 0.13)',
    sheen: 'rgba(140, 200, 255, 0.28)',
    swatch: '#275d94',
  },
  forest: {
    name: 'Forest Green',
    disc: '#1c4a32',
    groove: 'rgba(180, 245, 205, 0.12)',
    sheen: 'rgba(140, 230, 175, 0.24)',
    swatch: '#276846',
  },
};

export const FORMAT_OPTIONS = [
  'LP · 33⅓ RPM',
  '2xLP · 33⅓ RPM',
  'EP · 45 RPM',
  '7" · 45 RPM',
  '10" · 33⅓ RPM',
  'Box Set',
];

export const CONDITION_OPTIONS = ['M', 'NM', 'VG+', 'VG', 'G+', 'G'];

export const GENRE_SUGGESTIONS = [
  'Jazz',
  'Soul',
  'Classic Rock',
  'Indie',
  'City Pop',
  'Electronic',
  'Hip-Hop',
  'Ambient',
  'Funk',
  'Folk',
  'R&B',
  'Soundtrack',
];

export const ART_STYLES = [
  'bluenote',
  'arch',
  'sunburst',
  'waves',
  'prism',
  'stripes',
  'geometric',
  'minimal',
];

const PALETTE_PRESETS = [
  ['#16273d', '#3c6e9c', '#e8d8be'],
  ['#422114', '#c96236', '#f0c987'],
  ['#1e2d24', '#d49b4b', '#efe4d0'],
  ['#2b1d28', '#c85a53', '#f2d9b8'],
  ['#1b1726', '#d97736', '#58b0c4'],
  ['#3b2c26', '#c99a5b', '#f3e7d3'],
  ['#13314a', '#e66c4f', '#f4d38c'],
];

export function pickDeterministicPalette(seedText = '') {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 997;
  }
  return PALETTE_PRESETS[Math.abs(hash) % PALETTE_PRESETS.length];
}

export function pickDeterministicArtStyle(seedText = '') {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 17 + seedText.charCodeAt(i)) % 991;
  }
  return ART_STYLES[Math.abs(hash) % ART_STYLES.length];
}
