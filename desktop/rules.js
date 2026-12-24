const path = require('node:path');

const APP = 'app://kavach';

const parse = (url) => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};

const isApp = (url) => parse(url)?.protocol === 'app:' && parse(url)?.host === 'kavach';

/** Only these may be handed to Windows; anything else (file:, custom schemes) is dropped. */
const isExternal = (url) => ['https:', 'http:', 'mailto:', 'tel:'].includes(parse(url)?.protocol);

/** The file for a path in the app, or null when the path climbs out of the folder. */
const fileFor = (root, pathname) => {
  let name;
  try {
    name = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = path.join(root, name);
  return file.startsWith(root + path.sep) ? file : null;
};

/** What the screens may keep on this computer. */
const isStoreKey = (key) => typeof key === 'string' && /^(vf\.[A-Za-z]+|(tasks|outbox)\.[\w-]{1,64})$/.test(key);

/** Saved screens need more room than a sign-in or a task list. */
const storeLimit = (key) => (key === 'vf.copies' ? 4_000_000 : 200_000);

/** Reports and receipts only: a plain file name ending in .pdf or .csv. */
const isSavable = (name) => typeof name === 'string' && /^[\w -]{1,100}\.(pdf|csv)$/.test(name);

module.exports = { APP, isApp, isExternal, fileFor, isStoreKey, storeLimit, isSavable };
