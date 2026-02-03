// Service Worker para Firebase Cloud Messaging
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// Configuración de Firebase (necesaria para el Service Worker)
firebase.initializeApp({
  apiKey: "AIzaSyDPhfZgXG3IYIGKNQY04JquF76iAKP2yPM",
  authDomain: "studio-1405548484-fd117.firebaseapp.com",
  projectId: "studio-1405548484-fd117",
  storageBucket: "studio-1405548484-fd117.appspot.com",
  messagingSenderId: "210784855157",
  appId: "1:210784855157:web:ca9d70368a18f92de4043c"
});

const messaging = firebase.messaging();

// Manejo de notificaciones en segundo plano (cuando la app está cerrada o minimizada)
messaging.onBackgroundMessage((payload) => {
  console.log('Notificación recibida en segundo plano:', payload);
  
  const notificationTitle = payload.notification?.title || 'Nacho taxi';
  const notificationOptions = {
    body: payload.notification?.body || 'Tienes una nueva actualización',
    icon: 'https://placehold.co/192x192/FFCC00/000000/png?text=N', // Icono de la notificación
    badge: 'https://placehold.co/96x96/FFCC00/000000/png?text=N', // Icono pequeño de la barra
    tag: 'taxi-update',
    data: payload.data,
    requireInteraction: true // La notificación no desaparece hasta que se toca
  };

  return self.registration.showNotification(notificationTitle, notificationOptions);
});

// Lógica al hacer clic en la notificación
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  // Si la notificación trae un ID de servicio, redirigimos a él
  const serviceId = event.notification.data?.serviceId;
  const urlToOpen = serviceId 
    ? `/dashboard?action=accept&serviceId=${serviceId}` 
    : '/dashboard';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Si la app ya está abierta en una pestaña, la enfocamos y navegamos
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url.includes('/dashboard') && 'focus' in client) {
          return client.focus().then(c => c.navigate(urlToOpen));
        }
      }
      // Si no está abierta, abrimos una nueva ventana
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
