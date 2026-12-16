// 比價單價王資料層:本機版(雲端還沒開通或連不上時使用),紀錄只存在這個瀏覽器
var KEY = "up-records";

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
function persist(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }
function newId() {
  var a = new Uint8Array(10), s = "";
  crypto.getRandomValues(a);
  a.forEach(function (n) { s += n.toString(16).padStart(2, "0"); });
  return s;
}

// 雲端開通後,把本機累積的紀錄交給雲端匯入
export function takeLocalRecords() { var a = load(); return a; }
export function clearLocalRecords() { try { localStorage.removeItem(KEY); } catch (e) {} }

export function createLocalStore() {
  return {
    mode: "local",
    canShare: false,
    me: function () { return null; },
    start: function () { return Promise.resolve(null); },
    probe: function () { return Promise.resolve(); },
    list: function () {
      return Promise.resolve(load().sort(function (a, b) { return b.updatedAt - a.updatedAt; }));
    },
    save: function (r) {
      var a = load(), now = Date.now(), id = r.id || newId();
      var rec = { id: id, name: r.name, opts: r.opts, pub: null, createdAt: r.createdAt || now, updatedAt: now };
      var i = a.findIndex(function (x) { return x.id === id; });
      if (i >= 0) a[i] = rec; else a.push(rec);
      persist(a);
      return Promise.resolve(id);
    },
    remove: function (r) { persist(load().filter(function (x) { return x.id !== r.id; })); return Promise.resolve(); },
    getShare: function () { return false; },
    setShare: function () { return Promise.resolve(); },
    browse: function () { return Promise.resolve([]); }
  };
}
