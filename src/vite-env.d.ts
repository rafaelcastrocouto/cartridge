/// <reference types="vite/client" />

declare module '*.JSON?raw' {
  const content: string;
  export default content;
}

declare module '*.woff2?inline' {
  const dataUrl: string;
  export default dataUrl;
}

declare const __APP_VERSION__: string;

interface CartridgeBootBridge {
  projectFiles?: Record<string, string>;
  markReady?: () => void;
}

interface Window {
  __CARTRIDGE_BOOT__?: CartridgeBootBridge;
}
