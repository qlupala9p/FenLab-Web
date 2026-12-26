// The old address: pack this browser's save once and hand it to the new address.
(function () {
  var go = document.getElementById('go'), base = go.href.split('#')[0];
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
  if (window.caches) caches.keys().then(function (ks) { ks.forEach(function (k) { caches.delete(k); }); }).catch(function () {});
  var late = new Promise(function (r) { setTimeout(function () { r(''); }, 4000); });
  Promise.race([FiolaKayit.readSave(), late]).then(function (s) {
    if (s) go.href = base + '#tasi=' + s;
    setTimeout(function () { location.replace(go.href); }, 1200);
  });
})();
