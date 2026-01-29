importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const firebaseConfig = {
  "projectId": "studio-1405548484-fd117",
  "appId": "1:210784855157:web:ca9d70368a18f92de4043c",
  "apiKey": "AIzaSyDPhfZgXG3IYIGKNQY04JquF76iAKP2yPM",
  "authDomain": "studio-1405548484-fd117.firebaseapp.com",
  "storageBucket": "studio-1405548484-fd117.appspot.com",
  "measurementId": "",
  "messagingSenderId": "210784855157"
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function(payload) {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);

  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
