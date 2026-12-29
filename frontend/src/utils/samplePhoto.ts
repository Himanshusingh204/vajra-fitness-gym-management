export type PhotoKind = 'product' | 'equipment' | 'class';

// Stand-in pictures from public/samples, picked by a word in the item's name.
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

export const sampleName = (name: string, kind: PhotoKind) => WORDS.find(([word]) => word.test(name))?.[1] ?? OTHERWISE[kind];
export const samplePhoto = (name: string, kind: PhotoKind) => `/samples/${sampleName(name, kind)}.webp`;

/** Another photo each day, the same one all day. */
export const dailyPhoto = (photos: string[]) => photos[Math.floor(Date.now() / 86_400_000) % photos.length];
