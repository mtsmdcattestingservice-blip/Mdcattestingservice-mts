import {
  BOTPRESS_BASE_URL,
  BOTPRESS_BOT_ID,
  BOTPRESS_CONFIG_URL,
  BOTPRESS_CSS_URL,
  BOTPRESS_JS_URL,
  MTS_ZENO_PRODUCT,
} from './botpressConfig.ts';

export type ZenoStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ZenoRuntimeState {
  status: ZenoStatus;
  isOpen: boolean;
  userMessage: string | null;
}

export interface VdkEdgeWebchatInstance {
  open?: () => void;
  close?: () => void;
  destroy?: () => void;
  conversation?: () => unknown;
  client?: unknown;
}

export interface VdkEdgeWebchatMountOptions {
  [key: string]: unknown;
  mode: 'bubble' | 'embed' | 'standalone';
  baseUrl: string;
  botId: string;
}

export interface VdkEdgeWebchatGlobal {
  mount: (options: VdkEdgeWebchatMountOptions) => Promise<VdkEdgeWebchatInstance> | VdkEdgeWebchatInstance;
}

declare global {
  interface Window {
    VdkEdgeWebchat?: VdkEdgeWebchatGlobal;
    __MTS_ZENO_BOTPRESS_INSTANCE__?: VdkEdgeWebchatInstance;
  }
}

export interface ValidatedBotpressConfig {
  webchat: Record<string, unknown>;
}

/**
 * Pure validation helper for the Botpress edge configuration response.
 */
export function validateBotpressConfigResponse(payload: unknown): ValidatedBotpressConfig {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid Botpress configuration response payload.');
  }
  const webchat = (payload as { webchat?: unknown }).webchat;
  if (!webchat || typeof webchat !== 'object' || Array.isArray(webchat)) {
    throw new Error('Botpress configuration payload is missing webchat settings.');
  }
  return {
    webchat: webchat as Record<string, unknown>,
  };
}

/**
 * Produces a student-safe, non-technical availability message regardless of raw error contents.
 */
export function getSafeZenoErrorMessage(): string {
  return MTS_ZENO_PRODUCT.unavailableMessage;
}

export interface ZenoControllerDeps {
  ensureStylesheet: () => void;
  ensureScript: () => Promise<VdkEdgeWebchatGlobal>;
  fetchConfig: () => Promise<unknown>;
  mountWebchat: (
    sdk: VdkEdgeWebchatGlobal,
    options: VdkEdgeWebchatMountOptions
  ) => Promise<VdkEdgeWebchatInstance>;
  logError?: (context: string, error: unknown) => void;
}

export interface ZenoController {
  getState: () => ZenoRuntimeState;
  subscribe: (listener: (state: ZenoRuntimeState) => void) => () => void;
  initialize: () => Promise<VdkEdgeWebchatInstance | null>;
  retry: () => Promise<VdkEdgeWebchatInstance | null>;
  open: () => Promise<boolean>;
  close: () => void;
  syncOpenState: (isOpen: boolean) => void;
}

/**
 * Pure, dependency-injected idempotent controller factory so Botpress lifecycle,
 * duplicate-script protection, and error handling are deterministically unit-testable.
 */
export function createIdempotentZenoController(deps: ZenoControllerDeps): ZenoController {
  let state: ZenoRuntimeState = {
    status: 'idle',
    isOpen: false,
    userMessage: null,
  };
  let mountedInstance: VdkEdgeWebchatInstance | null = null;
  let initPromise: Promise<VdkEdgeWebchatInstance | null> | null = null;
  const listeners = new Set<(next: ZenoRuntimeState) => void>();

  const emit = (patch: Partial<ZenoRuntimeState>) => {
    state = { ...state, ...patch };
    for (const listener of listeners) {
      listener(state);
    }
  };

  const initialize = async (): Promise<VdkEdgeWebchatInstance | null> => {
    if (mountedInstance && state.status === 'ready') {
      return mountedInstance;
    }
    if (initPromise) {
      return initPromise;
    }

    emit({ status: 'loading', userMessage: null });

    initPromise = (async () => {
      try {
        deps.ensureStylesheet();
        const [sdk, rawConfig] = await Promise.all([deps.ensureScript(), deps.fetchConfig()]);
        const { webchat } = validateBotpressConfigResponse(rawConfig);

        // Guard again in case another path mounted while awaiting
        if (!mountedInstance) {
          mountedInstance = await deps.mountWebchat(sdk, {
            ...webchat,
            mode: 'bubble',
            baseUrl: BOTPRESS_BASE_URL,
            botId: BOTPRESS_BOT_ID,
          });
        }

        emit({ status: 'ready', userMessage: null });
        return mountedInstance;
      } catch (err) {
        deps.logError?.('[MTS Zeno / Botpress] Initialization failed:', err);
        initPromise = null;
        emit({
          status: 'error',
          isOpen: false,
          userMessage: getSafeZenoErrorMessage(),
        });
        return null;
      }
    })();

    return initPromise;
  };

  const retry = async (): Promise<VdkEdgeWebchatInstance | null> => {
    if (state.status === 'loading' && initPromise) {
      return initPromise;
    }
    if (mountedInstance && state.status === 'ready') {
      return mountedInstance;
    }
    initPromise = null;
    return initialize();
  };

  const open = async (): Promise<boolean> => {
    const instance = await initialize();
    if (!instance || typeof instance.open !== 'function') {
      return false;
    }
    try {
      instance.open();
      emit({ isOpen: true, userMessage: null });
      return true;
    } catch (err) {
      deps.logError?.('[MTS Zeno / Botpress] Failed to open webchat:', err);
      emit({
        status: 'error',
        isOpen: false,
        userMessage: getSafeZenoErrorMessage(),
      });
      return false;
    }
  };

  const close = () => {
    if (mountedInstance && typeof mountedInstance.close === 'function') {
      try {
        mountedInstance.close();
      } catch (err) {
        deps.logError?.('[MTS Zeno / Botpress] Failed to close webchat:', err);
      }
    }
    emit({ isOpen: false });
  };

  const syncOpenState = (isOpen: boolean) => {
    if (state.isOpen !== isOpen) {
      emit({ isOpen });
    }
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      listener(state);
      return () => {
        listeners.delete(listener);
      };
    },
    initialize,
    retry,
    open,
    close,
    syncOpenState,
  };
}

// ============================================================================
// Browser Singleton Integration (Idempotent Script + Stylesheet + Mount)
// ============================================================================

const ZENO_CSS_ATTR = 'data-mts-zeno-botpress-css';
const ZENO_JS_ATTR = 'data-mts-zeno-botpress-js';

let domObserverStarted = false;
let scriptLoadPromise: Promise<VdkEdgeWebchatGlobal> | null = null;

function ensureBrowserStylesheet(): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelector<HTMLLinkElement>(
    `link[${ZENO_CSS_ATTR}="true"], link[href="${BOTPRESS_CSS_URL}"]`
  );
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = BOTPRESS_CSS_URL;
  link.setAttribute(ZENO_CSS_ATTR, 'true');
  document.head.appendChild(link);
}

function ensureBrowserScript(): Promise<VdkEdgeWebchatGlobal> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Botpress webchat requires a browser environment.'));
  }

  if (window.VdkEdgeWebchat && typeof window.VdkEdgeWebchat.mount === 'function') {
    return Promise.resolve(window.VdkEdgeWebchat);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<VdkEdgeWebchatGlobal>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[${ZENO_JS_ATTR}="true"], script[src="${BOTPRESS_JS_URL}"]`
    );

    const onReady = () => {
      if (window.VdkEdgeWebchat && typeof window.VdkEdgeWebchat.mount === 'function') {
        resolve(window.VdkEdgeWebchat);
      } else {
        scriptLoadPromise = null;
        reject(new Error('Botpress webchat script loaded without VdkEdgeWebchat global.'));
      }
    };

    const onError = () => {
      scriptLoadPromise = null;
      const failedInjected = document.querySelector<HTMLScriptElement>(
        `script[${ZENO_JS_ATTR}="true"]:not([data-mts-zeno-loaded="true"])`
      );
      failedInjected?.remove();
      reject(new Error('Failed to load Botpress webchat script.'));
    };

    if (existingScript) {
      if (existingScript.dataset.mtsZenoLoaded === 'true') {
        onReady();
        return;
      }
      existingScript.addEventListener('load', onReady, { once: true });
      existingScript.addEventListener('error', onError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = BOTPRESS_JS_URL;
    script.async = true;
    script.setAttribute(ZENO_JS_ATTR, 'true');
    script.addEventListener(
      'load',
      () => {
        script.dataset.mtsZenoLoaded = 'true';
        onReady();
      },
      { once: true }
    );
    script.addEventListener('error', onError, { once: true });
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

async function fetchBrowserBotpressConfig(): Promise<unknown> {
  const response = await fetch(BOTPRESS_CONFIG_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Botpress config HTTP ${response.status}`);
  }
  return response.json();
}

function startBubbleOpenObserver(controller: ZenoController): void {
  if (domObserverStarted || typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return;
  }
  domObserverStarted = true;

  const syncFromDom = () => {
    const bubbleRoot = document.querySelector('.vdk-edge-mode-bubble');
    const isOpen = Boolean(bubbleRoot && bubbleRoot.classList.contains('vdk-edge-open'));
    controller.syncOpenState(isOpen);
  };

  const attachRootObserver = () => {
    const bubbleRoot = document.querySelector('.vdk-edge-mode-bubble');
    if (!bubbleRoot) return false;
    syncFromDom();
    const classObserver = new MutationObserver(syncFromDom);
    classObserver.observe(bubbleRoot, { attributes: true, attributeFilter: ['class'] });
    return true;
  };

  if (!attachRootObserver()) {
    const bodyObserver = new MutationObserver(() => {
      if (attachRootObserver()) {
        bodyObserver.disconnect();
      }
    });
    bodyObserver.observe(document.body, { childList: true, subtree: false });
  }
}

const browserZenoController = createIdempotentZenoController({
  ensureStylesheet: ensureBrowserStylesheet,
  ensureScript: ensureBrowserScript,
  fetchConfig: fetchBrowserBotpressConfig,
  mountWebchat: async (sdk, options) => {
    if (typeof window !== 'undefined' && window.__MTS_ZENO_BOTPRESS_INSTANCE__) {
      return window.__MTS_ZENO_BOTPRESS_INSTANCE__;
    }
    const existingBubble =
      typeof document !== 'undefined' ? document.querySelector('.vdk-edge-mode-bubble') : null;
    if (existingBubble) {
      const domProxyInstance: VdkEdgeWebchatInstance = {
        open: () => {
          const launcher = existingBubble.querySelector<HTMLButtonElement>('.vdk-edge-launcher');
          if (launcher && !existingBubble.classList.contains('vdk-edge-open')) {
            launcher.click();
          }
        },
        close: () => {
          const closeBtn = existingBubble.querySelector<HTMLButtonElement>('.vdk-edge-close');
          if (closeBtn && existingBubble.classList.contains('vdk-edge-open')) {
            closeBtn.click();
          }
        },
      };
      if (typeof window !== 'undefined') {
        window.__MTS_ZENO_BOTPRESS_INSTANCE__ = domProxyInstance;
      }
      return domProxyInstance;
    }
    const instance = await sdk.mount(options);
    if (typeof window !== 'undefined') {
      window.__MTS_ZENO_BOTPRESS_INSTANCE__ = instance;
    }
    return instance;
  },
  logError: (context, error) => {
    console.error(context, error);
  },
});

export function initializeZeno(): Promise<VdkEdgeWebchatInstance | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  startBubbleOpenObserver(browserZenoController);
  return browserZenoController.initialize();
}

export function retryZenoInitialization(): Promise<VdkEdgeWebchatInstance | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  startBubbleOpenObserver(browserZenoController);
  return browserZenoController.retry();
}

export async function openZenoChat(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  startBubbleOpenObserver(browserZenoController);
  const opened = await browserZenoController.open();
  if (opened) {
    return true;
  }
  // Fallback: if Botpress bubble launcher exists in DOM, trigger its native click
  const nativeLauncher = document.querySelector<HTMLButtonElement>('.vdk-edge-launcher');
  if (nativeLauncher) {
    nativeLauncher.click();
    return true;
  }
  return false;
}

export function closeZenoChat(): void {
  browserZenoController.close();
  if (typeof document !== 'undefined') {
    const bubbleRoot = document.querySelector('.vdk-edge-mode-bubble');
    if (bubbleRoot?.classList.contains('vdk-edge-open')) {
      const closeBtn = bubbleRoot.querySelector<HTMLButtonElement>('.vdk-edge-close');
      closeBtn?.click();
    }
  }
}

export function getZenoState(): ZenoRuntimeState {
  return browserZenoController.getState();
}

export function subscribeZenoState(listener: (state: ZenoRuntimeState) => void): () => void {
  return browserZenoController.subscribe(listener);
}
