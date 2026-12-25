// Newgrounds songs. The game never scrapes the site: the player downloads through Newgrounds' own
// Download button (in the desktop app) or attaches the MP3 they downloaded. Files stay on this device.
(function () {
  const GD = window.GD;
  const db = () => new Promise((ok, no) => {
    const r = indexedDB.open('gd-songs', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('songs');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  const tx = async (mode, fn) => {
    const d = await db();
    return new Promise((ok, no) => {
      const r = fn(d.transaction('songs', mode).objectStore('songs'));
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  };
  const urls = new Map();
  GD.songs = {
    page: id => `https://www.newgrounds.com/audio/listen/${Number(id)}`,
    async url(id) {
      if (!id) return null;
      if (!urls.has(id)) {
        const blob = await tx('readonly', s => s.get(id)).catch(() => null);
        if (blob) urls.set(id, URL.createObjectURL(blob));
      }
      return urls.get(id) || null;
    },
    async put(id, blob) {
      if (!blob.size || blob.size > 30e6) throw new Error('Song files must be under 30 MB');
      await tx('readwrite', s => s.put(blob, id));
      urls.delete(id);
    },
  };
})();
