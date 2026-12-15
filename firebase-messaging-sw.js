importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js");
firebase.initializeApp({
  apiKey: "AIzaSyBFPh3EpVBGOM7NMFaRqnO7Od65T2D97BY",
  authDomain: "sick-log-27df7.firebaseapp.com",
  projectId: "sick-log-27df7",
  storageBucket: "sick-log-27df7.firebasestorage.app",
  messagingSenderId: "676500039752",
  appId: "1:676500039752:web:e14ad3c9e620f1bdbe507d"
});
firebase.messaging();
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(clients.openWindow("./")); });
