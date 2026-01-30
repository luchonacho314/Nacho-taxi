// Scripts for Firebase
// Using a known stable version for compatibility.
importScripts('https://www.gstatic.com/firebasejs/9.15.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.15.0/firebase-messaging-compat.js');

// This Firebase config object is copied from the app's configuration
// and needs to be present for the service worker to initialize Firebase.
const firebaseConfig = {
  "projectId": "studio-1405548484-fd117",
  "appId": "1:210784855157:web:ca9d70368a18f92de4043c",
  "apiKey": "AIzaSyDPhfZgXG3IYIGKNQY04JquF76iAKP2yPM",
  "authDomain": "studio-1405548484-fd117.firebaseapp.com",
  "storageBucket": "studio-1405548484-fd117.appspot.com",
  "measurementId": "",
  "messagingSenderId": "210784855157"
};

// Initialize Firebase
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const messaging = firebase.messaging();

// This handler is triggered when a push notification is received while the app is in the background or terminated.
messaging.onBackgroundMessage(function(payload) {
  console.log('[firebase-messaging-sw.js] Received background message: ', payload);

  if (!payload.data) {
    console.log("No data payload in message, skipping notification.");
    return;
  }

  const notificationTitle = payload.data.title || 'Nuevo Servicio Disponible';
  const businessName = payload.data.businessName || 'Desconocido';
  const pickupLocation = payload.data.pickupLocation || 'Dirección no especificada';

  const notificationOptions = {
    body: `Origen: ${businessName}\nDirección: ${pickupLocation}`,
    sound: '/ringtone.mp3', // Custom sound file
    vibrate: [500, 200, 500, 200, 500], // Vibration pattern for emphasis
    tag: 'new-service', // Ensures only one new service notification is shown at a time
    requireInteraction: true, // Notification stays until user interacts
    actions: [
      { action: 'accept-service', title: 'Aceptar' },
      { action: 'reject-service', title: 'Rechazar' }
    ],
    // Pass data to the notificationclick event
    data: {
      serviceId: payload.data.serviceId,
    }
  };

  return self.registration.showNotification(notificationTitle, notificationOptions);
});

// This handler is triggered when a user clicks on the notification or one of its action buttons.
self.addEventListener('notificationclick', function(event) {
  const serviceId = event.notification.data.serviceId;
  event.notification.close();

  let urlToOpen = new URL('/dashboard', self.location.origin).href;

  if (event.action === 'accept-service') {
    urlToOpen = new URL(`/dashboard?action=accept&serviceId=${serviceId}`, self.location.origin).href;
  } else if (event.action === 'reject-service') {
    // For 'reject', we just close the notification and do nothing else.
    // The driver can wait for the next service notification.
    return;
  } else {
    // User clicked the notification body
    urlToOpen = new URL(`/dashboard?serviceId=${serviceId}`, self.location.origin).href;
  }
  
  // This looks for an existing window and focuses it if it exists.
  // If not, it opens a new one with the correct URL.
  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(function(clientList) {
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          // If a window is found, focus it and navigate it to the correct URL
          return client.focus().then(client => client.navigate(urlToOpen));
        }
      }
      // If no window is found, open a new one
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
