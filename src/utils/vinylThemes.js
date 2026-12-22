export const VINYL_COLORS = {
  auto: {
    name: 'Auto (Cover Match)',
    short: 'Auto',
    disc: '#1a1816',
    groove: 'rgba(255, 255, 255, 0.13)',
    sheen: 'rgba(255, 255, 255, 0.3)',
    swatch: 'conic-gradient(from 30deg, #e07a5f, #3d85a8, #d9a05b, #8b6bb5, #e07a5f)',
    effect: 'auto',
  },
  black: {
    name: 'Classic Black',
    short: 'Black',
    disc: '#141210',
    groove: 'rgba(255, 255, 255, 0.065)',
    sheen: 'rgba(255, 240, 220, 0.14)',
    swatch: '#1a1715',
    effect: 'solid',
  },
  clear: {
    name: 'Crystal Clear',
    short: 'Clear',
    disc: 'radial-gradient(circle, rgba(235,240,245,0.34), rgba(200,210,220,0.22) 60%, rgba(255,255,255,0.36))',
    groove: 'rgba(255, 255, 255, 0.16)',
    sheen: 'rgba(255, 255, 255, 0.45)',
    swatch: 'linear-gradient(135deg, #e5e9ee, #9ea8b3)',
    effect: 'clear',
  },
  'coke-bottle': {
    name: 'Coke Bottle Clear',
    short: 'Coke Bottle',
    disc: 'radial-gradient(circle, rgba(162,208,192,0.52), rgba(112,166,149,0.42) 65%, rgba(182,226,210,0.55))',
    groove: 'rgba(230, 255, 246, 0.16)',
    sheen: 'rgba(220, 255, 245, 0.36)',
    swatch: 'linear-gradient(135deg, #a7d8c7, #5e9a87)',
    effect: 'clear',
  },
  cream: {
    name: 'Bone Cream',
    short: 'Cream',
    disc: '#dfd2bc',
    groove: 'rgba(55, 42, 30, 0.12)',
    sheen: 'rgba(255, 255, 255, 0.42)',
    swatch: '#e0d3be',
    effect: 'solid',
  },
  amber: {
    name: 'Translucent Amber',
    short: 'Amber',
    disc: '#9a541b',
    groove: 'rgba(255, 224, 178, 0.14)',
    sheen: 'rgba(255, 210, 130, 0.34)',
    swatch: '#c8732a',
    effect: 'solid',
  },
  'orange-glitter': {
    name: 'Orange Glitter',
    short: 'Orange Glitter',
    disc: 'radial-gradient(circle at 40% 35%, #f07b35, #c84b18 65%, #9a300c)',
    groove: 'rgba(255, 232, 200, 0.15)',
    sheen: 'rgba(255, 220, 150, 0.38)',
    swatch: 'radial-gradient(circle at 35% 35%, #ff9d57, #c84b18)',
    effect: 'glitter',
  },
  red: {
    name: 'Oxblood Red',
    short: 'Red',
    disc: '#7e221d',
    groove: 'rgba(255, 195, 185, 0.12)',
    sheen: 'rgba(255, 150, 130, 0.28)',
    swatch: '#a52e27',
    effect: 'solid',
  },
  pink: {
    name: 'Rose Pink',
    short: 'Pink',
    disc: 'radial-gradient(circle, #e58ca8, #c45d80 70%, #9e3f60)',
    groove: 'rgba(255, 230, 240, 0.14)',
    sheen: 'rgba(255, 215, 230, 0.34)',
    swatch: '#d97395',
    effect: 'solid',
  },
  'lavender-marble': {
    name: 'Lavender Marble',
    short: 'Lavender',
    disc: 'conic-gradient(from 20deg, #9d89be, #c7b8e0, #77629a, #b39fd4, #8771ab, #9d89be)',
    groove: 'rgba(255, 245, 255, 0.14)',
    sheen: 'rgba(245, 230, 255, 0.34)',
    swatch: 'linear-gradient(135deg, #c7b8e0, #77629a)',
    effect: 'marble',
  },
  cobalt: {
    name: 'Cobalt Blue',
    short: 'Blue',
    disc: '#1c446e',
    groove: 'rgba(180, 220, 255, 0.13)',
    sheen: 'rgba(140, 200, 255, 0.28)',
    swatch: '#275d94',
    effect: 'solid',
  },
  forest: {
    name: 'Emerald Green',
    short: 'Green',
    disc: '#1c4a32',
    groove: 'rgba(180, 245, 205, 0.12)',
    sheen: 'rgba(140, 230, 175, 0.24)',
    swatch: '#276846',
    effect: 'solid',
  },
  'smoke-marble': {
    name: 'Smoke Marble',
    short: 'Smoke',
    disc: 'conic-gradient(from 45deg, #27272b, #52525b, #1d1d20, #686872, #2b2b30, #27272b)',
    groove: 'rgba(255, 255, 255, 0.11)',
    sheen: 'rgba(255, 255, 255, 0.26)',
    swatch: 'linear-gradient(135deg, #686872, #1d1d20)',
    effect: 'marble',
  },
  splatter: {
    name: 'Crimson Splatter',
    short: 'Splatter',
    disc: '#e6dccb',
    groove: 'rgba(40, 30, 25, 0.1)',
    sheen: 'rgba(255, 255, 255, 0.36)',
    swatch: 'radial-gradient(circle at 30% 35%, #c9382b 0 22%, #e6dccb 25% 100%)',
    effect: 'splatter',
  },
  'picture-disc': {
    name: 'Picture Disc',
    short: 'Picture Disc',
    disc: '#1a1816',
    groove: 'rgba(255, 255, 255, 0.12)',
    sheen: 'rgba(255, 255, 255, 0.26)',
    swatch: 'conic-gradient(#d98a3c, #58b0c4, #c8583c, #d98a3c)',
    effect: 'picture',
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
  'Pop',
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
