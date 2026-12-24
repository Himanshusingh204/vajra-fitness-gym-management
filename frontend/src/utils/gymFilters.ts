export const PRICE_BANDS: [string, string, string][] = [
  ['Under ₹1,000', '', '999'],
  ['₹1,000 to ₹2,000', '1000', '2000'],
  ['₹2,000 to ₹5,000', '2000', '5000'],
  ['Over ₹5,000', '5000', ''],
];

export const pickedList = (value?: string) => (value ? value.split(',') : []);
