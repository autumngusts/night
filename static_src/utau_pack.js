// 我不會唱歌（utau）進階模式的題庫包：讀取 zip、存進這台裝置的 IndexedDB、取出音檔。
// 題庫包由 tools/utau_clips/build_pack.py 製作；音檔不上網（使用者指定：本機題庫包）。
// zip 只支援 STORED（不壓縮）格式：製作工具就是用這個格式輸出，所以不需要外部 unzip 套件。
// 匯入多個題庫包時以歌曲 id 合併（同 id 以新的覆蓋）。
(function () {
  "use strict";

  var DB_NAME = "pritest-utau-pack";
  var PACK_FORMAT = "pritest-utau-pack";
  var dbPromise = null;

  function req(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function txDone(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
      tx.onabort = function () { reject(tx.error); };
    });
  }

  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error("ut_err_no_idb")); return; }
        var r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = function () {
          var db = r.result;
          if (!db.objectStoreNames.contains("songs")) db.createObjectStore("songs", { keyPath: "id" });
          if (!db.objectStoreNames.contains("clips")) db.createObjectStore("clips");
        };
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error); };
      });
    }
    return dbPromise;
  }

  // ---------------- zip（STORED）讀取 ----------------

  function readBytes(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(new DataView(fr.result)); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsArrayBuffer(blob);
    });
  }

  function decodeName(view, offset, length) {
    var bytes = new Uint8Array(view.buffer, view.byteOffset + offset, length);
    return new TextDecoder("utf-8").decode(bytes);
  }

  // 64 位元整數（little-endian）；題庫包遠小於 2^53，用 Number 不會失準
  function getUint64(view, offset) {
    return view.getUint32(offset, true) + view.getUint32(offset + 4, true) * 4294967296;
  }

  var MAX32 = 0xffffffff;

  // 找出中央目錄：一般 zip 讀 EOCD；筆數或位置填了上限值時改讀 ZIP64 EOCD（超過 4GB 的包）
  function readCentralInfo(file) {
    var tailSize = Math.min(file.size, 65557);
    var tailStart = file.size - tailSize;
    return readBytes(file.slice(tailStart)).then(function (tail) {
      var eocd = -1;
      for (var i = tail.byteLength - 22; i >= 0; i--) {
        if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
      }
      if (eocd < 0) throw new Error("ut_err_pack_format");
      var info = {
        count: tail.getUint16(eocd + 10, true),
        size: tail.getUint32(eocd + 12, true),
        offset: tail.getUint32(eocd + 16, true)
      };
      var locator = eocd - 20;
      var needs64 = info.count === 0xffff || info.size === MAX32 || info.offset === MAX32;
      if (!needs64 || locator < 0 || tail.getUint32(locator, true) !== 0x07064b50) return info;
      var recordAt = getUint64(tail, locator + 8);
      return readBytes(file.slice(recordAt, recordAt + 56)).then(function (rec) {
        if (rec.getUint32(0, true) !== 0x06064b50) throw new Error("ut_err_pack_format");
        return { count: getUint64(rec, 32), size: getUint64(rec, 40), offset: getUint64(rec, 48) };
      });
    });
  }

  // 回傳 { name: { offset, size } }（offset 是資料本體在檔案中的位置）
  // 2026-12-29：超過 2GB 的包（Python zipfile 的 ZIP64_LIMIT）裡，位置在 2GB 之後的檔案，
  // 中央目錄的位置欄填 0xFFFFFFFF、真正的值放在 ZIP64 extra（0x0001）；不讀的話整包會被判成無效
  function readZipIndex(file) {
    return readCentralInfo(file).then(function (info) {
      return readBytes(file.slice(info.offset, info.offset + info.size)).then(function (cd) {
        var entries = [];
        var p = 0;
        for (var n = 0; n < info.count; n++) {
          if (cd.getUint32(p, true) !== 0x02014b50) throw new Error("ut_err_pack_format");
          var method = cd.getUint16(p + 10, true);
          var csize = cd.getUint32(p + 20, true);
          var usize = cd.getUint32(p + 24, true);
          var nameLen = cd.getUint16(p + 28, true);
          var extraLen = cd.getUint16(p + 30, true);
          var commentLen = cd.getUint16(p + 32, true);
          var local = cd.getUint32(p + 42, true);
          var name = decodeName(cd, p + 46, nameLen);
          if (usize === MAX32 || csize === MAX32 || local === MAX32) {
            // ZIP64 extra：依序只放「填了上限值」的欄位（原始大小 → 壓縮後大小 → 本地檔頭位置）
            var q = p + 46 + nameLen;
            var end = q + extraLen;
            while (q + 4 <= end) {
              var id = cd.getUint16(q, true);
              var len = cd.getUint16(q + 2, true);
              if (id === 0x0001) {
                var r = q + 4;
                if (usize === MAX32) { usize = getUint64(cd, r); r += 8; }
                if (csize === MAX32) { csize = getUint64(cd, r); r += 8; }
                if (local === MAX32) { local = getUint64(cd, r); r += 8; }
                break;
              }
              q += 4 + len;
            }
            if (csize === MAX32 || local === MAX32) throw new Error("ut_err_pack_format");
          }
          if (method !== 0) throw new Error("ut_err_pack_compressed");
          entries.push({ name: name, size: csize, local: local });
          p += 46 + nameLen + extraLen + commentLen;
        }
        // 本地檔頭的檔名／extra 長度可能與中央目錄不同，要逐一讀
        return Promise.all(entries.map(function (e) {
          return readBytes(file.slice(e.local, e.local + 30)).then(function (h) {
            if (h.getUint32(0, true) !== 0x04034b50) throw new Error("ut_err_pack_format");
            e.offset = e.local + 30 + h.getUint16(26, true) + h.getUint16(28, true);
            return e;
          });
        })).then(function (list) {
          var index = {};
          list.forEach(function (e) { index[e.name] = { offset: e.offset, size: e.size }; });
          return index;
        });
      });
    });
  }

  // ---------------- 儲存空間 ----------------

  // 剩餘空間要再留一點餘裕：IndexedDB 存 Blob 有額外開銷，estimate() 也只是估計值
  var SPACE_MARGIN = 1.05;
  var SPACE_RESERVE = 20 * 1024 * 1024;

  // 要求瀏覽器不要自動清除這個網站的資料（題庫包）。不支援或被拒絕時回傳 false，不影響匯入。
  function requestPersist() {
    var s = navigator.storage;
    if (!s || !s.persist) return Promise.resolve(false);
    return (s.persisted ? s.persisted() : Promise.resolve(false)).then(function (already) {
      return already || s.persist();
    }).catch(function () { return false; });
  }

  // { usage, quota, persisted }：usage／quota 不支援時為 null
  function storageInfo() {
    var s = navigator.storage;
    var est = s && s.estimate ? s.estimate().catch(function () { return null; }) : Promise.resolve(null);
    var per = s && s.persisted ? s.persisted().catch(function () { return false; }) : Promise.resolve(false);
    return Promise.all([est, per]).then(function (r) {
      var e = r[0];
      var ok = e && typeof e.quota === "number" && e.quota > 0;
      return { usage: ok ? e.usage || 0 : null, quota: ok ? e.quota : null, persisted: !!r[1] };
    });
  }

  // 這個包要新寫入的大小：已經存在的音檔（同一路徑＝同一來源同一版本）會被覆蓋，不算在內
  function bytesNeeded(db, manifest, index) {
    return req(db.transaction("clips").objectStore("clips").getAllKeys()).then(function (keys) {
      var have = {};
      keys.forEach(function (k) { have[k] = true; });
      var need = 0;
      manifest.songs.forEach(function (song) {
        Object.keys(song.clips || {}).forEach(function (variant) {
          var path = song.clips[variant];
          if (index[path] && !have[path]) need += index[path].size;
        });
      });
      return need;
    });
  }

  // 空間不夠就丟出 ut_err_pack_space（帶 need／free 給畫面顯示），不支援 estimate() 時直接放行
  function checkSpace(db, manifest, index) {
    return Promise.all([bytesNeeded(db, manifest, index), storageInfo()]).then(function (r) {
      var need = r[0];
      var info = r[1];
      if (info.quota === null || need === 0) return;
      var free = info.quota - info.usage;
      if (need * SPACE_MARGIN + SPACE_RESERVE > free) {
        var err = new Error("ut_err_pack_space");
        err.params = { need: need, free: Math.max(0, free) };
        throw err;
      }
    });
  }

  // ---------------- 公開 API ----------------

  // 匯入題庫包 zip → { added, total, persisted }
  function importFile(file) {
    var manifest;
    var index;
    var persisted = false;
    return requestPersist().then(function (p) {
      persisted = p;
      return readZipIndex(file);
    }).then(function (idx) {
      index = idx;
      var m = index["manifest.json"];
      if (!m) throw new Error("ut_err_pack_format");
      return file.slice(m.offset, m.offset + m.size).text();
    }).then(function (text) {
      manifest = JSON.parse(text);
      if (!manifest || manifest.format !== PACK_FORMAT || !Array.isArray(manifest.songs)) throw new Error("ut_err_pack_format");
      return openDb();
    }).then(function (db) {
      return checkSpace(db, manifest, index).then(function () { return db; });
    }).then(function (db) {
      var tx = db.transaction(["songs", "clips"], "readwrite");
      var songs = tx.objectStore("songs");
      var clips = tx.objectStore("clips");
      manifest.songs.forEach(function (song) {
        var fresh = {};
        Object.keys(song.clips || {}).forEach(function (variant) {
          var path = song.clips[variant];
          var entry = index[path];
          if (!entry) return;
          clips.put(file.slice(entry.offset, entry.offset + entry.size, "audio/mp4"), path);
          fresh[variant] = path;
        });
        // 同一首歌以「版本」合併：這個包有的版本用新的，沒有的保留之前匯入的（2026-12-28 使用者指定：任何 zip 都能出最多題）
        var got = songs.get(song.id);
        got.onsuccess = function () {
          var merged = mergeClips(got.result, fresh);
          songs.put({ id: song.id, t: song.t, a: song.a, y: song.y, r: song.r, c: song.c,
            clips: merged, variants: Object.keys(merged) });
        };
      });
      return txDone(tx);
    }).then(function () {
      return list();
    }).then(function (all) {
      return { added: manifest.songs.length, total: all.length, persisted: persisted };
    });
  }

  // 舊紀錄只留確實匯入過的版本（variants），再疊上這次的版本
  function mergeClips(old, fresh) {
    var merged = {};
    if (old && old.clips) {
      (old.variants || []).forEach(function (v) { if (old.clips[v]) merged[v] = old.clips[v]; });
    }
    Object.keys(fresh).forEach(function (v) { merged[v] = fresh[v]; });
    return merged;
  }

  // 已匯入的歌曲（不含音檔本體）：只列出音檔確實存在的版本；沒有原曲、或除了原曲沒有任何版本的歌不列出，
  // 所以抽到的歌一定播得出來（匯入中斷、瀏覽器清掉部分資料時也一樣）
  function list() {
    return openDb().then(function (db) {
      var tx = db.transaction(["songs", "clips"]);
      return Promise.all([req(tx.objectStore("songs").getAll()), req(tx.objectStore("clips").getAllKeys())]);
    }).then(function (r) {
      var have = {};
      r[1].forEach(function (k) { have[k] = true; });
      return r[0].map(function (song) {
        var clips = {};
        var variants = (song.variants || []).filter(function (v) {
          var path = song.clips ? song.clips[v] : null;
          if (!path || !have[path]) return false;
          clips[v] = path;
          return true;
        });
        // 分類以歌單為準：歌單改過分類（2026-12-30 三首動漫改影視）時，已匯入的舊題庫包也跟著改
        var Songs = window.PriTestUtauSongs, listed = Songs && Songs.byId(song.id);
        return { id: song.id, t: song.t, a: song.a, y: song.y, r: song.r, c: listed ? listed.c : song.c, clips: clips, variants: variants };
      }).filter(function (song) {
        return song.variants.indexOf("original") >= 0 &&
          song.variants.some(function (v) { return v !== "original"; });
      });
    });
  }

  // 取得某首歌某個版本的音檔 Blob（沒有就 null）
  function getClip(song, variant) {
    var path = song && song.clips ? song.clips[variant] : null;
    if (!path) return Promise.resolve(null);
    return openDb().then(function (db) {
      return req(db.transaction("clips").objectStore("clips").get(path));
    }).then(function (blob) { return blob || null; });
  }

  function clear() {
    return openDb().then(function (db) {
      var tx = db.transaction(["songs", "clips"], "readwrite");
      tx.objectStore("songs").clear();
      tx.objectStore("clips").clear();
      return txDone(tx);
    });
  }

  window.PriTestUtauPack = { importFile: importFile, list: list, getClip: getClip, clear: clear, storageInfo: storageInfo };
})();
