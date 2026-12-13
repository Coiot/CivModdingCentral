// IndexedDB keeps uploads and metadata in the same atomic save. An empty
// key is the autosave. User-named presets have nonempty, trimmed names.
export function openDrafts() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("cmc-ui-screen-helper", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("projects");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      function run(write, operation) {
        return new Promise((done, fail) => {
          const tx = db.transaction("projects", write ? "readwrite" : "readonly");
          const query = operation(tx.objectStore("projects"));
          tx.oncomplete = () => done(query.result);
          tx.onabort = () => fail(tx.error);
        });
      }
      resolve({
        names: async () => (await run(false, store => store.getAllKeys())).filter(Boolean),
        read: (name = "") => run(false, store => store.get(name)),
        save: (project, name = "") => run(true, store => store.put(project, name)),
        remove: name => run(true, store => store.delete(name)),
        close: () => db.close(),
      });
    };
  });
}
