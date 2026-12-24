import { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { API_URL } from '../api/session';
import { samplePhoto, type PhotoKind } from '../lib/samplePhoto';
import { radius } from '../theme';

/** An item's own photo, or a stand-in that suits its name. */
export function ItemPhoto({ src, name, kind }: { src?: string | null; name: string; kind: PhotoKind }) {
  const [broken, setBroken] = useState(false);
  // Uploaded photos live under /api/images.
  const uri = src?.startsWith('/') ? `${API_URL.replace(/\/api$/, '')}${src}` : src;
  return (
    <Image
      source={uri && !broken ? { uri } : samplePhoto(name, kind)}
      onError={() => setBroken(true)}
      style={styles.photo}
      accessible={false}
      accessibilityIgnoresInvertColors
    />
  );
}

const styles = StyleSheet.create({ photo: { width: 64, height: 50, borderRadius: radius.control } });
