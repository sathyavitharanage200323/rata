interface Window {
  __rataToggleFullscreen?: () => void;
  __game?: any;
}

interface HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}
