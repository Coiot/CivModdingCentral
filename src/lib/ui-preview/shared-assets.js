import { loadAssets } from "../ui-preview-renderer/index.js";

// All mounted screens can borrow the same bitmap pages, textures, tints and
// dynamic images. A failed load can be retried while older previews unmount.
let shared;

export function acquirePreviewAssets(retry = false) {
  if (!shared || (retry && shared.failed)) {
    const controller = new AbortController();
    const entry = { controller, users: 0 };
    // All screens together use over 60 distinct images for a civilization
    // preset. Keep them in flight at once, retaining the decoded pixel cap.
    entry.loaded = loadAssets("/ui-preview/manifest.json", {
      signal: controller.signal, maxDynamicImages: 96,
    }).then(assets => {
      entry.assets = assets;
      entry.failed = assets.errors.some(e => e.code.endsWith("-load"));
      return assets;
    }, error => {
      entry.failed = true;
      throw error;
    });
    shared = entry;
  }
  const entry = shared;
  entry.users++;
  return {
    loaded: entry.loaded,
    release() {
      if (--entry.users > 0) return;
      if (shared === entry) shared = null;
      entry.controller.abort();
      entry.assets?.dispose();
    },
  };
}
