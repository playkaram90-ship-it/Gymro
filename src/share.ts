import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
/** Datei erzeugen und über das Teilen-Menü von Android weitergeben. */
export async function shareText(name: string, text: string, mimeType: string) { const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); f.write(text); await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: name }); }
export const shareMsg = (message: string) => Share.share({ message }).catch(() => {});
export const shareImage = (uri: string) => Sharing.shareAsync(uri, { mimeType: 'image/png' });
