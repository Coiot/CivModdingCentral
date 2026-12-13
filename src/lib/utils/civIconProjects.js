// Keep project metadata and thumbnails separate from the full PNG. The picker
// can list every project without decoding or copying each source image.
const stores = ["projects", "sources", "session"];
let opening;

export function newProjectId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
}

export function readLegacyProject(storage) {
  function get(key) {
    try {
      const value = JSON.parse(storage.getItem(key));
      if (value && typeof value === "object" && !Array.isArray(value)) return value;
    } catch {
      // A malformed preferences record doesn't invalidate a separate PNG.
    }
  }
  const preferences = get("cmc:civ-icon-maker:settings:v2");
  const data = preferences?.version === 2 ? preferences : get("cmc:civ-icon-maker:v1");
  const source = get("cmc:civ-icon-maker:source:v2");
  if (!data && !source?.sourceDataUrl) return null;

  const { sourceDataUrl: legacyPng, sourceName: legacyName, ...settings } = data || {};
  const png = source?.sourceDataUrl || legacyPng;
  const sourceDataUrl = typeof png === "string" && png.startsWith("data:image/png") ? png : "";
  const sourceName = String(source?.sourceName || legacyName || (sourceDataUrl ? "Restored.png" : ""));
  return {
    id: newProjectId(), name: sourceName.replace(/\.png$/i, ""),
    sourceName, sourceDataUrl, settings, thumbnail: "", updatedAt: Date.now(),
  };
}

function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("cmc-civ-icon-maker", 1);
    request.onupgradeneeded = () => {
      const [projects, sources, session] = stores.map(name => request.result.createObjectStore(name));
      // Import once, even if the user later deletes the migrated project.
      // Keep the old keys intact in case this first transaction fails.
      let old;
      try { old = readLegacyProject(localStorage); } catch { return; }
      if (!old) return;
      if (!old.sourceDataUrl) {
        session.put(old, "active");
        return;
      }
      const { sourceDataUrl, ...metadata } = old;
      projects.put(metadata, old.id);
      sources.put(sourceDataUrl, old.id);
      session.put(old.id, "active");
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = null; };
      resolve(db);
    };
  }).catch(error => {
    opening = null;
    throw error;
  });
  return opening;
}

// Changes to the source, settings and active pointer commit together.
async function run(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    tx.onabort = () => reject(tx.error || new Error("The icon project could not be saved."));
    try {
      const readResult = operation(...stores.map(name => tx.objectStore(name)));
      tx.oncomplete = () => resolve(readResult?.());
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export function listProjects() {
  return run("readonly", projects => {
    const all = projects.getAll();
    return () => all.result.sort((a, b) => b.updatedAt - a.updatedAt);
  });
}

export function loadProject(id) {
  return run("readonly", (projects, sources) => {
    const info = projects.get(id);
    const image = sources.get(id);
    return () => info.result && image.result ? { ...info.result, sourceDataUrl: image.result } : null;
  });
}

export async function readLast() {
  const active = await run("readonly", (_, __, session) => {
    const current = session.get("active");
    return () => current.result;
  });
  // A legacy session can have settings without a source image.
  return typeof active === "string" ? loadProject(active) : active || null;
}

export function saveProject(record, activate = true) {
  const { id, sourceName, sourceDataUrl, settings, thumbnail } = record;
  if (!id || !sourceDataUrl) throw new Error("Choose an alpha before saving.");
  const name = record.name?.trim() || sourceName?.replace(/\.png$/i, "") || "Untitled icon";
  const metadata = {
    id, name, sourceName, thumbnail, updatedAt: Date.now(),
    // The editor can supply nested reactive state, which IndexedDB can't clone.
    settings: JSON.parse(JSON.stringify(settings || {})),
  };
  return run("readwrite", (projects, sources, session) => {
    projects.put(metadata, id);
    sources.put(sourceDataUrl, id);
    if (activate) session.put(id, "active");
    return () => ({ ...metadata, sourceDataUrl });
  });
}

export function activateProject(id) {
  return run("readwrite", (_, __, session) => { session.put(id, "active"); });
}

export function clearActive() {
  return run("readwrite", (_, __, session) => { session.delete("active"); });
}

export function deleteProject(id) {
  return run("readwrite", (projects, sources, session) => {
    const active = session.get("active");
    active.onsuccess = () => {
      if (active.result === id) session.delete("active");
    };
    projects.delete(id);
    sources.delete(id);
  });
}
