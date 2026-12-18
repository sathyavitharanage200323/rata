interface Window {
  __rataToggleFullscreen?: () => void;
  __game?: any;
  __comic?: any;
}

interface ImportMetaEnv {
  readonly BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}
