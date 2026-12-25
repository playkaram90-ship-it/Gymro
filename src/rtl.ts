import { I18nManager } from 'react-native';
import { lang } from './i18n';
/** Arabisch läuft von rechts nach links. Gibt zurück, ob die App dafür neu laden muss. */
export function applyRtl(): boolean { const want = lang() === 'ar'; if (I18nManager.isRTL === want) return false; I18nManager.allowRTL(want); I18nManager.forceRTL(want); return true; }
