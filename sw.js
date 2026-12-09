/* ふれあい場 Service Worker：Web Push の受信専用（キャッシュは持たない）
   Push 受信時は、相手の動きならホーム画面アイコンの数字バッジを +1 する。
   バッジ数の土台はページ側が IndexedDB（fa-badge / kv / count）へ書き出した
   「現在の新着件数」。ページが開かれたらページ側の再計算が正になる。 */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(clients.claim()); });

/* ===== バッジ数の共有（IndexedDB） ===== */
function badgeDb() {
  return new Promise(function (resolve, reject) {
    var rq = indexedDB.open('fa-badge', 1);
    rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
    rq.onsuccess = function () { resolve(rq.result); };
    rq.onerror = function () { reject(rq.error); };
  });
}
function badgeGet() {
  return badgeDb().then(function (db) {
    return new Promise(function (resolve) {
      var rq = db.transaction('kv', 'readonly').objectStore('kv').get('count');
      rq.onsuccess = function () { resolve(typeof rq.result === 'number' ? rq.result : 0); };
      rq.onerror = function () { resolve(0); };
    });
  }).catch(function () { return 0; });
}
function badgeSet(n) {
  return badgeDb().then(function (db) {
    return new Promise(function (resolve) {
      var rq = db.transaction('kv', 'readwrite').objectStore('kv').put(n, 'count');
      rq.onsuccess = function () { resolve(); };
      rq.onerror = function () { resolve(); };
    });
  }).catch(function () {});
}
function badgeIncrement() {
  return badgeGet().then(function (cur) {
    var n = cur + 1;
    var jobs = [badgeSet(n)];
    try {
      if (self.navigator && 'setAppBadge' in self.navigator) jobs.push(self.navigator.setAppBadge(n));
    } catch (e) {}
    return Promise.all(jobs.map(function (p) { return Promise.resolve(p).catch(function () {}); }));
  }).catch(function () {});
}

/* ===== 相手の動きかどうかの判定 =====
   fa-notify の送信ペイロードは現行 {title, body} のみで種別を含まないため、
   本文のパターンで判定する（ペイロードに type が入るようになったらそちらを優先）。
   相手の動きは fa-notify が必ず「<相手の表示名>が／の／：」で本文を始める
   （しゅんや／ありさ）。タイマー終了は本人の出来事で、本文はタイマーの文言
   そのものか「タイマーが終わったよ」なので、この形にはならない。 */
var PARTNER_TYPES = ['text', 'comment', 'photo', 'video', 'photoreq', 'gym', 'quiz_new', 'quiz_answer', 'quiz_note'];
function isPartnerPush(d) {
  if (d && typeof d.type === 'string' && d.type) return PARTNER_TYPES.indexOf(d.type) >= 0;
  var body = (d && d.body) || '';
  return /^(しゅんや|ありさ)(が|の|：)/.test(body);
}

self.addEventListener('push', function (e) {
  var d = { title: 'ふれあい場', body: 'トークが届いたよ' };
  try { if (e.data) d = Object.assign(d, e.data.json()); } catch (err) {}
  var jobs = [self.registration.showNotification(d.title, {
    body: d.body, tag: 'fa-talk'
  })];
  if (isPartnerPush(d)) jobs.push(badgeIncrement());
  e.waitUntil(Promise.all(jobs.map(function (p) { return Promise.resolve(p).catch(function () {}); })));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { if (list[i].focus) return list[i].focus(); }
    return clients.openWindow('./');
  }));
});
