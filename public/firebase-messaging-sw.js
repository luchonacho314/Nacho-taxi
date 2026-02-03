
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.0.0/firebase-messaging-compat.js');

// Los valores a continuación se obtienen de tu configuración de Firebase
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
  console.log('[firebase-messaging-sw.js] Mensaje recibido en segundo plano: ', payload);
  
  const notificationTitle = payload.notification.title || 'Nacho Taxi';
  const notificationOptions = {
    body: payload.notification.body || 'Tienes una nueva actualización.',
    icon: '/logo.png', // Asegúrate de tener un icono en public/logo.png o cambia esta ruta
    data: payload.data, // Datos extra para manejar clics
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

// Manejar el clic en la notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  // Extraer la URL de los datos o ir al dashboard por defecto
  const urlToOpen = event.notification.data?.click_action || '/dashboard';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Si ya hay una ventana abierta, enfocarla
      for (var i = 0; i < windowClients.length; i++) {
        var client = windowClients[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // Si no, abrir una nueva
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
