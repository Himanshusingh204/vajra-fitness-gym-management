import type { ImageSourcePropType } from 'react-native';

export type PhotoKind = 'product' | 'equipment' | 'class';

// Stand-in pictures, the same as frontend/src/utils/samplePhoto.ts, picked by a word in the item's name.
// They show only until the owner adds their own photo.
const WORDS: [RegExp, string][] = [
  [/whey|protein powder|creatine|bcaa|gainer|supplement|vitamin|powder/i, 'supplement'],
  [/bar\b|snack|cookie|oats/i, 'bar'],
  [/shake|coffee|drink/i, 'shaker'],
  [/bottle|water|juice/i, 'bottle'],
  [/glove|strap|wrap|belt|boxing|mma|kick/i, 'gloves'],
  [/treadmill|elliptical|cross ?trainer|stair/i, 'treadmill'],
  [/bike|cycl|spin/i, 'cycling'],
  [/cable|pulley|\blat\b|machine|press/i, 'cable'],
  [/bench|rack|smith/i, 'bench'],
  [/plate|barbell|\brods?\b/i, 'plates'],
  [/rope|crossfit/i, 'rope'],
  [/ball|kettle/i, 'balls'],
  [/yoga|pilates|stretch|mat\b|meditat/i, 'yoga'],
  [/zumba|dance|bhangra/i, 'dance'],
  [/aerobic|step|cardio/i, 'aerobics'],
  [/hiit|circuit|bootcamp|functional|strength/i, 'hiit'],
  [/dumbbell|weight/i, 'dumbbells'],
];
const OTHERWISE: Record<PhotoKind, string> = { product: 'supplement', equipment: 'dumbbells', class: 'hiit' };

const FILES: Record<string, ImageSourcePropType> = {
  supplement: require('../../assets/samples/supplement.webp'),
  bar: require('../../assets/samples/bar.webp'),
  shaker: require('../../assets/samples/shaker.webp'),
  bottle: require('../../assets/samples/bottle.webp'),
  gloves: require('../../assets/samples/gloves.webp'),
  dumbbells: require('../../assets/samples/dumbbells.webp'),
  plates: require('../../assets/samples/plates.webp'),
  treadmill: require('../../assets/samples/treadmill.webp'),
  bench: require('../../assets/samples/bench.webp'),
  cable: require('../../assets/samples/cable.webp'),
  rope: require('../../assets/samples/rope.webp'),
  balls: require('../../assets/samples/balls.webp'),
  yoga: require('../../assets/samples/yoga.webp'),
  dance: require('../../assets/samples/dance.webp'),
  cycling: require('../../assets/samples/cycling.webp'),
  hiit: require('../../assets/samples/hiit.webp'),
  aerobics: require('../../assets/samples/aerobics.webp'),
};

export const samplePhoto = (name: string, kind: PhotoKind): ImageSourcePropType => FILES[WORDS.find(([word]) => word.test(name))?.[1] ?? OTHERWISE[kind]]!;
