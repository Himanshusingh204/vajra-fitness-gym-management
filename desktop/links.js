const SITE = new URL(process.env.KAVACH_URL || require('./package.json').siteUrl).origin;

const parse = (url) => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

/** The website itself, and Razorpay's payment pages, stay in the app window. */
const isInApp = (url) => {
  const target = parse(url);
  if (!target) return false;
  return target.origin === SITE || (target.protocol === 'https:' && target.hostname.endsWith('.razorpay.com'));
};

/** Only these may be handed to Windows; anything else (file:, custom schemes) is dropped. */
const isExternal = (url) => ['https:', 'http:', 'mailto:', 'tel:'].includes(parse(url)?.protocol);

module.exports = { SITE, isInApp, isExternal };
