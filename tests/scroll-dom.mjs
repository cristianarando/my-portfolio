export async function withDomGlobals(dom, matchMedia, fn) {
  const { window } = dom;
  window.matchMedia = matchMedia;
  const globals = {
    window,
    document: window.document,
    location: window.location,
    matchMedia,
    AbortController: window.AbortController,
    MutationObserver: window.MutationObserver,
    requestAnimationFrame: undefined,
    cancelAnimationFrame: undefined,
  };
  const original = new Map();
  for (const [key, value] of Object.entries(globals)) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }
  try {
    return await fn();
  } finally {
    dom.window.close();
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}
