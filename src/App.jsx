import React, { useEffect } from 'react';
import CustomerApp from './CustomerApp.jsx';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';

export default function App() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let isCancelled = false;
    const listeners = [];

    const setupPush = async () => {
      try {
        await LocalNotifications.createChannel({
          id: 'foodiee_default_channel',
          name: 'Foodiee Alerts',
          description: 'Order status, chat, and offer notifications',
          importance: 5,
          visibility: 1,
        });

        await LocalNotifications.createChannel({
          id: 'foodie_orders',
          name: 'Foodiee Orders',
          description: 'Order updates and offers',
          importance: 5,
          visibility: 1,
        });

        // 1. పర్మిషన్స్ చెక్ చేసి రిక్వెస్ట్ చేయడం
        const permStatus = await PushNotifications.checkPermissions();
        const finalPerm =
          permStatus.receive === 'prompt'
            ? await PushNotifications.requestPermissions()
            : permStatus;

        if (finalPerm.receive === 'granted' && !isCancelled) {
          await PushNotifications.register();
        }

        // 2. టోకెన్ సక్సెస్‌ఫుల్‌గా జనరేట్ అయినప్పుడు బ్యాక్‌ఎండ్‌కి పంపడం
        const regListener = await PushNotifications.addListener('registration', async (token) => {
          console.log('Native Push Registration Token:', token.value);
          try {
            const userMobile = localStorage.getItem('userMobile');
            if (userMobile && token?.value) {
              const response = await fetch('https://api.foodiee.shop/api/customers/update-fcm-token', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  mobile: userMobile,
                  fcmToken: token.value,
                }),
              });

              if (response.ok) {
                console.log('FCM Token successfully synced to database!');
              } else {
                console.warn('FCM Token sync failed with status:', response.status);
              }
            } else {
              console.log('User mobile not found in localStorage yet, skipping token sync.');
            }
          } catch (error) {
            console.error('Failed to sync FCM token:', error);
          }
        });
        listeners.push(regListener);

        // 3. యాప్ రన్నింగ్‌లో ఉన్నప్పుడు (Foreground) నోటిఫికేషన్ వస్తే
        const recvListener = await PushNotifications.addListener('pushNotificationReceived', async (notification) => {
          console.log('Push notification received: ', notification);

          const imageUrl =
            notification.data?.image ||
            notification.data?.imageUrl ||
            notification.notification?.image ||
            notification.image ||
            undefined;

          const notifId = Math.floor(Math.random() * 2000000000);

          await LocalNotifications.schedule({
            notifications: [
              {
                id: notifId,
                title: notification.title || notification.data?.title || 'Foodiee Special Offer',
                body: notification.body || notification.data?.body || 'New update regarding your order!',
                channelId: 'foodiee_default_channel',
                ...(imageUrl ? { largeIcon: imageUrl } : {}),
                summaryText: 'Foodiee Notification',
                sound: undefined,
                extra: notification.data || {},
              },
            ],
          });
        });
        listeners.push(recvListener);

        // 4. యూజర్ నోటిఫికేషన్ పై క్లిక్ చేసినప్పుడు
        const actionListener = await PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
          console.log('Push notification action performed', notification.actionId, notification.notification);
        });
        listeners.push(actionListener);
      } catch (err) {
        console.error('Push notification setup error:', err);
      }
    };

    setupPush();

    return () => {
      isCancelled = true;
      listeners.forEach((sub) => {
        if (sub && typeof sub.remove === 'function') {
          sub.remove();
        }
      });
    };
  }, []);

  return <CustomerApp />;
}