// Reading Unity's browser save (PlayerPrefs) and packing the student's progress for the move to the new address.
// Browsers keep saves per address, so the old page sends them along once, after the # of the link: that part never reaches a server.
(function (root) {
  'use strict';
  const MAX = 900000;                                   // characters in the link
  // only progress and settings travel. The account (fla_...) holds the sign-in token and stays behind: sign in again on the new address.
  const allowed = (k) => /^fl_[A-Za-z0-9_|.\-]{1,80}$/.test(k);

  /** Unity's PlayerPrefs file: "UnityPrf", two int32 versions, then entries: 1 byte name length, name, type byte, value. */
  function parse(bytes) {
    const out = [], dec = new TextDecoder(), v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.length < 16 || dec.decode(bytes.subarray(0, 8)) !== 'UnityPrf') return out;
    let p = 16;
    while (p < bytes.length) {
      const n = bytes[p++]; if (p + n + 1 > bytes.length) break;
      const key = dec.decode(bytes.subarray(p, p + n)); p += n;
      const t = bytes[p++]; let val;
      if (t === 0xFE) { if (p + 4 > bytes.length) break; val = ['i', v.getInt32(p, true)]; p += 4; }
      else if (t === 0xFD) { if (p + 4 > bytes.length) break; val = ['f', v.getFloat32(p, true)]; p += 4; }
      else {
        let len = t;
        if (t === 0x80) { if (p + 4 > bytes.length) break; len = v.getUint32(p, true); p += 4; }
        else if (t > 0x80) break;
        if (p + len > bytes.length) break;
        val = ['s', dec.decode(bytes.subarray(p, p + len))]; p += len;
      }
      out.push([key, val[0], val[1]]);
    }
    return out;
  }

  const b64 = (s) => btoa(Array.from(new TextEncoder().encode(s), (c) => String.fromCharCode(c)).join(''));
  const un64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

  /** One line per value: type, key, value in base64. The game reads the same lines. */
  function pack(entries) {
    const lines = entries.filter((e) => allowed(e[0])).map((e) => e[1] + ' ' + e[0] + ' ' + b64(String(e[2])));
    const s = lines.length ? b64(lines.join('\n')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : '';
    return s.length <= MAX ? s : '';
  }
  function unpack(s) {
    if (!s || s.length > MAX || !/^[A-Za-z0-9_-]+$/.test(s)) return '';
    try {
      const lines = un64(s.replace(/-/g, '+').replace(/_/g, '/')).split('\n');
      return lines.filter((l) => { const a = l.split(' '); return a.length === 3 && /^[ifs]$/.test(a[0]) && allowed(a[1]) && /^[A-Za-z0-9+/=]*$/.test(a[2]); }).join('\n');
    } catch (e) { return ''; }
  }

  /** The newest save of this address, packed; '' when there is none. Never creates the database. */
  function readSave() {
    return new Promise((done) => {
      let rq; try { rq = indexedDB.open('/idbfs'); } catch (e) { done(''); return; }
      rq.onupgradeneeded = () => { rq.transaction.abort(); };
      rq.onerror = () => done('');
      rq.onsuccess = () => {
        const db = rq.result; let best = null;
        if (!db.objectStoreNames.contains('FILE_DATA')) { db.close(); done(''); return; }
        const cur = db.transaction('FILE_DATA', 'readonly').objectStore('FILE_DATA').openCursor();
        cur.onsuccess = () => {
          const c = cur.result;
          if (c) { if (/\/PlayerPrefs$/.test(String(c.key)) && c.value && c.value.contents && (!best || c.value.timestamp > best.timestamp)) best = c.value; c.continue(); return; }
          db.close(); done(best ? pack(parse(new Uint8Array(best.contents))) : '');
        };
        cur.onerror = () => { db.close(); done(''); };
      };
    });
  }
  const api = { parse, pack, unpack, readSave, allowed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FiolaKayit = api;
})(typeof window !== 'undefined' ? window : globalThis);
