// Scripts necesarios para Firebase Messaging en segundo plano
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// Los valores de inicialización se obtienen automáticamente en Firebase App Hosting
// pero este archivo es necesario para que el navegador registre el Service Worker de FCM.
firebase.initializeApp({
  messagingSenderId: "210784855157" // Reemplazar con el ID de tu proyecto si cambia
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Recibido mensaje en segundo plano:', payload);
  
  const notificationTitle = payload.notification.title || 'Nacho Taxi: Nuevo Servicio';
  const notificationOptions = {
    body: payload.notification.body || 'Tienes una solicitud pendiente en tu zona.',
    icon: 'https://placehold.co/192x192/000000/FFD700/png?text=N',
    badge: 'https://placehold.co/96x96/000000/FFD700/png?text=N',
    vibrate: [200, 100, 200, 100, 200, 100, 400],
    tag: 'nuevo-servicio',
    renotify: true,
    data: {
      url: '/dashboard'
    }
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data.url)
  );
});