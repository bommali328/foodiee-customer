import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

let listenersInitialized = false;
let currentCustomerMobile = null;

// టోకెన్‌ను బ్యాక్‌ఎండ్‌కు పంపే ఫంక్షన్
const sendTokenToBackend = async (mobile, token) => {
  if (!mobile || !token) return;
  try {
    const res = await fetch('https://api.foodiee.shop/api/customers/update-fcm-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: String(mobile), fcmToken: token })
    });
    if (!res.ok) {
      console.error("Failed to sync FCM token. HTTP status:", res.status);
      return;
    }
    console.log("FCM Token successfully sent to backend!");
  } catch (error) {
    console.error("Error sending token to backend:", error);
  }
};

// ఫోర్‌గ్రౌండ్‌లో ఉన్నప్పుడు సిస్టమ్ నోటిఫికేషన్ చూపించడానికి హెల్పర్
const showForegroundNotification = async (notification) => {
  try {
    const title = notification?.title || notification?.data?.title || 'Foodiee';
    const body = notification?.body || notification?.data?.body || 'New update available';

    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 2147483647),
          title,
          body,
          extra: notification?.data || {},
          smallIcon: 'ic_stat_icon_config_sample' // మీ res/drawable లో ఉన్న ఐకాన్ లేదా డిఫాల్ట్
        }
      ]
    });
  } catch (err) {
    console.error('Error displaying foreground notification:', err);
  }
};

// నోటిఫికేషన్ పర్మిషన్ మరియు నేటివ్ టోకెన్ తెచ్చుకోవడం
export const requestCustomerNotificationPermission = async (customerMobile) => {
  if (customerMobile) {
    currentCustomerMobile = customerMobile;
  }

  try {
    if (!Capacitor.isNativePlatform()) {
      console.log('Running on non-native platform. Skipping native push registration.');
      return;
    }

    let permResult = await PushNotifications.checkPermissions();
    if (permResult.receive === 'prompt') {
      permResult = await PushNotifications.requestPermissions();
    }

    if (permResult.receive !== 'granted') {
      console.warn('Push notification permission not granted:', permResult.receive);
      return;
    }

    // ఒకేసారి లిసనర్స్ రిజిస్టర్ చేయండి (డూప్లికేట్ లిసనర్స్ నివారించడానికి)
    if (!listenersInitialized) {
      await PushNotifications.removeAllListeners();

      PushNotifications.addListener('registration', async (token) => {
        console.log('Native Push Registration Token:', token.value);
        if (currentCustomerMobile && token.value) {
          await sendTokenToBackend(currentCustomerMobile, token.value);
        } else {
          console.warn('Skipping token sync: customerMobile is missing');
        }
      });

      PushNotifications.addListener('registrationError', (err) => {
        console.error('Push registration error:', err);
      });

      PushNotifications.addListener('pushNotificationReceived', async (notification) => {
        console.log('Push notification received:', notification);
        if (notification?.data?.image) {
          console.log('Notification Banner Image URL:', notification.data.image);
        }
        await showForegroundNotification(notification);
      });

      PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        console.log('Push notification action performed:', action);
      });

      listenersInitialized = true;
    }

    await PushNotifications.register();
  } catch (error) {
    console.error('Error getting notification token:', error);
  }
};

export const onForegroundMessageListener = () => {
  // pushNotificationReceived లిసనర్ ద్వారా foreground నోటిఫికేషన్స్ హ్యాండ్ అవుతాయి
};