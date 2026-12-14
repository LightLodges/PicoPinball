// VIVERSE build: stands in for Pillowfort's hosted storage so saves and the leaderboard live in this browser.
(function () {
  var PREFIX = (document.currentScript && document.currentScript.getAttribute('data-prefix')) || 'table:';
  var mem = {};
  function ls() { try { return window.localStorage; } catch (e) { return null; } }
  function read(k) { var s = ls(); try { var v = s ? s.getItem(PREFIX + k) : mem[k]; return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
  function write(k, v) { var j = JSON.stringify(v); var s = ls(); try { if (s) s.setItem(PREFIX + k, j); else mem[k] = j; } catch (e) { mem[k] = j; } }
  function allKeys() { var s = ls(), out = []; if (!s) return Object.keys(mem); try { for (var i = 0; i < s.length; i++) { var k = s.key(i); if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length)); } } catch (e) {} return out; }
  var storage = {
    get: function (k, d) { var v = read(k); return Promise.resolve(v === undefined ? (d === undefined ? null : d) : v); },
    set: function (k, v) { write(k, v); return Promise.resolve(v); },
    delete: function (k) { var s = ls(); try { if (s) s.removeItem(PREFIX + k); } catch (e) {} delete mem[k]; return Promise.resolve(); },
    clear: function () { allKeys().forEach(function (k) { storage.delete(k); }); return Promise.resolve(); },
    keys: function () { return Promise.resolve(allKeys()); },
    onAutoSave: function (cb, opts) {
      var key = opts && opts.key;
      function save(r) { if (r == null) return; if (key) write(key, r); else Object.keys(r).forEach(function (k) { write(k, r[k]); }); }
      function run(reason) { try { var r = cb(reason); if (r && typeof r.then === 'function') r.then(save, function () {}); else save(r); } catch (e) {} }
      var ms = opts && opts.intervalMs !== undefined ? opts.intervalMs : 10000;
      var t = ms > 0 ? setInterval(function () { run('interval'); }, Math.max(1000, ms)) : null;
      function hide() { if (document.visibilityState === 'hidden') run('hidden'); }
      document.addEventListener('visibilitychange', hide);
      window.addEventListener('pagehide', function () { run('pagehide'); });
      return function () { if (t) clearInterval(t); document.removeEventListener('visibilitychange', hide); };
    }
  };
  window.pillowfort = window.pillowfort || {};
  window.pillowfort.storage = storage;
})();
