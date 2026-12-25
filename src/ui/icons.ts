// Freie Icons (Lucide, ISC-Lizenz). Einzeln eingebunden, damit die App klein bleibt.
import { createElement } from 'react';
import { I18nManager } from 'react-native';
export { default as Dumbbell } from 'lucide-react-native/icons/dumbbell';
export { default as Chart } from 'lucide-react-native/icons/chart-no-axes-combined';
export { default as Users } from 'lucide-react-native/icons/users-round';
export { default as Swords } from 'lucide-react-native/icons/swords';
export { default as ListTodo } from 'lucide-react-native/icons/list-todo';
import Back_ from 'lucide-react-native/icons/chevron-left';
export { default as Down } from 'lucide-react-native/icons/chevron-down';
export { default as Up } from 'lucide-react-native/icons/chevron-up';
import Go_ from 'lucide-react-native/icons/chevron-right';
export { default as Gear } from 'lucide-react-native/icons/settings-2';
export { default as Timer } from 'lucide-react-native/icons/timer';
export { default as Plus } from 'lucide-react-native/icons/plus';
export { default as X } from 'lucide-react-native/icons/x';
export { default as Trash } from 'lucide-react-native/icons/trash-2';
export { default as Edit } from 'lucide-react-native/icons/pencil';
export { default as Swap } from 'lucide-react-native/icons/arrow-left-right';
export { default as Search } from 'lucide-react-native/icons/search';
export { default as Star } from 'lucide-react-native/icons/star';
export { default as Share } from 'lucide-react-native/icons/share-2';
export { default as Copy } from 'lucide-react-native/icons/copy';
export { default as Chat } from 'lucide-react-native/icons/message-circle';
export { default as Mic } from 'lucide-react-native/icons/mic';
export { default as Play } from 'lucide-react-native/icons/play';
export { default as Link } from 'lucide-react-native/icons/link-2';
export { default as Music } from 'lucide-react-native/icons/music-2';
export { default as Check } from 'lucide-react-native/icons/check';
export { default as Flame } from 'lucide-react-native/icons/flame';
export { default as Brain } from 'lucide-react-native/icons/brain';
export { default as More } from 'lucide-react-native/icons/ellipsis';

// Pfeile zeigen im Arabischen andersherum.
const flip = (Ic: typeof Back_) => (p: React.ComponentProps<typeof Back_>) => createElement(Ic, I18nManager.isRTL ? { ...p, style: { transform: [{ scaleX: -1 }] } } : p);
export const Back = flip(Back_), Go = flip(Go_);
