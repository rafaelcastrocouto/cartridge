import {createRoot} from 'react-dom/client';
import '@fontsource/press-start-2p/400.css';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import { registerLocalPixelFonts } from './app/localFonts';
import App from './App.tsx';
import './index.css';

registerLocalPixelFonts();
createRoot(document.getElementById('root')!).render(<App />);
requestAnimationFrame(() => {
  window.__CARTRIDGE_BOOT__?.markReady?.();
});
