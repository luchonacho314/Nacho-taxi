
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// Los datos de configuración deben coincidir exactamente con los de src/firebase/config.ts
firebase.initializeApp({
  apiKey: "AIzaSyDPhfZgXG3IYIGKNQY04JquF76iAKP2yPM",
  authDomain: "studio-1405548484-fd117.firebaseapp.com",
  projectId: "studio-1405548484-fd117",
  storageBucket: "studio-1405548484-fd117.appspot.com",
  messagingSenderId: "210784855157",
  appId: "1:210784855157:web:ca9d70368a18f92de4043c"
});

const messaging = firebase.messaging();

// Manejador de mensajes en segundo plano
messaging.onBackgroundMessage((payload) => {
  console.log('Mensaje recibido en segundo plano:', payload);

  const notificationTitle = payload.notification?.title || 'Nuevo Servicio';
  const notificationOptions = {
    body: payload.notification?.body || 'Hay un taxi solicitado en tu zona.',
    icon: '/favicon.ico',
    data: payload.data,
    tag: 'taxi-service-alert',
    renotify: true,
    requireInteraction: true
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Manejar clics en la notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const serviceId = event.notification.data?.serviceId;
  const urlToOpen = serviceId ? `/dashboard?action=accept&serviceId=${serviceId}` : '/dashboard';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if (client.url.includes('/dashboard') && 'focus' in client) {
          return client.navigate(urlToOpen).then(c => c.focus());
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
