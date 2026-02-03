// Archivo necesario para recibir notificaciones en segundo plano
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

// Los valores de configuración se obtienen automáticamente en producción,
// pero el service worker necesita una inicialización básica.
firebase.initializeApp({
  apiKey: "AIzaSyDPhfZgXG3IYIGKNQY04JquF76iAKP2yPM",
  projectId: "studio-1405548484-fd117",
  messagingSenderId: "210784855157",
  appId: "1:210784855157:web:ca9d70368a18f92de4043c"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Mensaje en segundo plano recibido ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icons/icon-192x192.png' // Asegúrate de tener un icono en public/
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
