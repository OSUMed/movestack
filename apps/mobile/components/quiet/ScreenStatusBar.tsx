import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@/hooks/useIsFocused';
import { useQuiet } from '@/hooks/useQuiet';

/** For screens that draw their own header on the canvas: status bar text
 * that reads on this theme, only while the screen is in front (other
 * screens keep the root default). */
export function ScreenStatusBar() {
  const { dark } = useQuiet();
  const focused = useIsFocused();
  return focused ? <StatusBar style={dark ? 'light' : 'dark'} /> : null;
}
