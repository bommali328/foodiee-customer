import React, { useState, useEffect, useRef } from 'react';
import { ShoppingBag, Clock, Tag, User, LogOut, ArrowLeft, MapPin, ChevronRight, Download, Upload, Plus, Minus, CheckCircle2, Search, Menu, Camera, Phone, Lock, ArrowRight, ShieldCheck, Wallet, Heart, Truck, MessageCircle, Moon, Sun, Star, Globe, Gift, Repeat, Calendar, AlertTriangle, Users, Mic, Bell, XCircle, Store, Navigation, Printer, Bike } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import CustomerSupportChat from './components/CustomerSupportChat';
import OrderChatModal from './components/OrderChatModal'; 
import { LocalNotifications } from '@capacitor/local-notifications';
import logo from './assets/logo.png';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { Geolocation } from '@capacitor/geolocation';
import { jsPDF } from 'jspdf';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';


import grocery1 from './assets/grocery1.jpg';
import grocery2 from './assets/grocery2.jpg';
import grocery3 from './assets/grocery3.jpg';
import grocery4 from './assets/grocery4.jpg';
import grocery5 from './assets/grocery5.jpg';

import sweet1 from './assets/sweet1.jpg';
import sweet2 from './assets/sweet2.jpg';
import sweet3 from './assets/sweet3.jpg';
import sweet4 from './assets/sweet4.jpg';
import sweet5 from './assets/sweet5.jpg';

import dish1 from './assets/dish1.jpg';
import dish2 from './assets/dish2.jpg';
import dish3 from './assets/dish3.jpg';
import dish4 from './assets/dish4.jpg';
import dish5 from './assets/dish5.jpg';
import dish6 from './assets/dish6.jpg';
import dish7 from './assets/dish7.jpg';
import dish8 from './assets/dish8.jpg';
import dish9 from './assets/dish9.jpg';
import dish10 from './assets/dish10.jpg';
import dish11 from './assets/dish11.jpg';
import dish12 from './assets/dish12.jpg';

// ✅ BASE URL UPDATE (AWS)
const API_BASE_URL = import.meta.env.VITE_API_URL || "https://api.foodiee.shop";

const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

const loadRazorpayCheckoutScript = () =>
  new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(window.Razorpay);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay));
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay SDK')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(window.Razorpay);
    script.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
    document.body.appendChild(script);
  });

const verifyRazorpaySignatureOnBackend = async (paymentResponse, extraData = {}) => {
  const res = await fetch(`${API_BASE_URL}/api/payments/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      razorpay_order_id: paymentResponse.razorpay_order_id,
      razorpay_payment_id: paymentResponse.razorpay_payment_id,
      razorpay_signature: paymentResponse.razorpay_signature,
      ...extraData,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.verified) {
    throw new Error(data.error || 'Payment verification failed');
  }
  return data;
};


// --- CUSTOM ANIMATED BIKE ICON FOR LEAFLET MAP ---
const getAnimatedBikeIcon = (rotationAngle) => {
  return new L.DivIcon({
    className: 'custom-animated-bike',
    html: `
      <div style="transform: rotate(${rotationAngle}deg); transition: transform 0.8s linear; width: 45px; height: 45px; display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
        <div style="background: linear-gradient(135deg, #fc8019, #f59e0b); width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 3px solid white; box-shadow: 0 4px 10px rgba(252,128,25,0.5);">
          <span style="font-size: 20px;">🛵</span>
        </div>
      </div>
    `,
    iconSize: [45, 45],
    iconAnchor: [22, 22],
  });
};

// --- MAP UPDATER HELPER ---
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (center) map.setView(center, 15);
  }, [center, map]);
  return null;
}

const ALL_FOOD_DISHES = [
  dish1, dish2, dish3, dish4, dish5,
  dish6, dish7, dish8, dish9, dish10, dish11,dish12
];

const CATEGORY_5_GALLERY = {
  FOOD: ALL_FOOD_DISHES,
  GROCERY: [grocery1, grocery2, grocery3, grocery4, grocery5],
  'Sweets & Snacks': [sweet1, sweet2, sweet3, sweet4, sweet5],
};

function getCategory5Images(categoryText, fallbackCategoryText = '', shopSeed = 0) {
  const combined = `${categoryText || ''} ${fallbackCategoryText || ''}`.toUpperCase();
  let sourceList = CATEGORY_5_GALLERY.FOOD;

  if (combined.includes('GROCERY')) {
    sourceList = CATEGORY_5_GALLERY.GROCERY;
  } else if (combined.includes('SWEET') || combined.includes('SNACK')) {
    sourceList = CATEGORY_5_GALLERY['Sweets & Snacks'];
  }

  const seedStr = String(shopSeed || '');
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }

  const offset = sourceList.length > 0 ? hash % sourceList.length : 0;
  return [...sourceList.slice(offset), ...sourceList.slice(0, offset)];
}
function ShopCardMediaStrip({ shop, selectedCategory }) {
  const images = getCategory5Images(shop?.category, selectedCategory, shop?.id ?? shop?.name);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const stripRef = React.useRef(null);
  const slideRefs = React.useRef([]);

  React.useEffect(() => {
    setActiveIdx(0);
    if (stripRef.current) {
      stripRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [shop?.id, selectedCategory]);

  React.useEffect(() => {
    if (!images || images.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => {
        const next = (prev + 1) % images.length;
        const container = stripRef.current;
        const slideEl = slideRefs.current[next];
        if (container && slideEl) {
          container.scrollTo({
            left: slideEl.offsetLeft,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 2000);

    return () => clearInterval(timer);
  }, [images.length]);

  return (
    <div
      ref={stripRef}
      onClick={(e) => e.stopPropagation()}
      className="w-full min-w-0 max-w-full flex overflow-x-auto snap-x snap-mandatory scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
    >
      {images.map((imgSrc, idx) => (
        <div
          key={idx}
          ref={(el) => {
            slideRefs.current[idx] = el;
          }}
          className="relative w-full h-36 shrink-0 snap-center overflow-hidden bg-slate-900"
        >
          <img
            src={imgSrc}
            alt={`Dish ${idx + 1}`}
            className="w-full h-full object-cover transition-transform duration-500"
          />
        </div>
      ))}
    </div>
  );
}


function ShopBannerSlider({ selectedShop }) {
  const [imageError, setImageError] = React.useState(false);

  const allShopImages = [
    selectedShop.imageUrl 
      ? (selectedShop.imageUrl.startsWith('http') ? selectedShop.imageUrl : `${API_BASE_URL}/${selectedShop.imageUrl.startsWith('/') ? selectedShop.imageUrl.slice(1) : selectedShop.imageUrl}`) 
      : '',
    ...(selectedShop.additionalImages || []).map(img => 
      img.startsWith('http') ? img : `${API_BASE_URL}/${img.startsWith('/') ? img.slice(1) : img}`
    )
  ].filter(Boolean);

  const [currentSlide, setCurrentSlide] = React.useState(0);

  React.useEffect(() => {
    if (allShopImages.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % allShopImages.length);
    }, 2000);
    return () => clearInterval(timer);
  }, [allShopImages.length]);

  return (
    <div className="w-full h-48 rounded-3xl overflow-hidden relative border border-slate-700 shadow-xl bg-slate-950 group">
      {allShopImages.length === 0 || imageError ? (
        // 👇 Image lenappudu or error vasthe ee stylish banner kanipistundi
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-600 via-orange-600 to-yellow-500 flex flex-col items-center justify-center p-4 text-center z-10">
          <span className="text-4xl mb-1 drop-shadow-md">🏪</span>
          <h2 className="text-xl font-black text-white tracking-widest drop-shadow-lg uppercase">
            {selectedShop.name}
          </h2>
          <p className="text-[10px] text-slate-100 font-bold mt-1 bg-black/30 px-3 py-1 rounded-full backdrop-blur-xs">
            {selectedShop.address || 'Ichapuram Main Road'}
          </p>
        </div>
      ) : (
        allShopImages.map((img, idx) => (
          <div 
            key={idx} 
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${idx === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0'}`}
          >
            <img 
              src={img} 
              alt={`Slide ${idx}`} 
              onError={() => setImageError(true)} 
              className="w-full h-full object-cover" 
            />
          </div>
        ))
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent z-20"></div>

      <div className="absolute bottom-3 left-4 right-4 z-30 flex justify-between items-end">
        <div>
          <h3 className="text-base font-black text-white drop-shadow-md">{selectedShop.name}</h3>
          <p className="text-[11px] text-slate-300 font-medium">{selectedShop.address}</p>
        </div>

        {allShopImages.length > 1 && !imageError && (
          <div className="flex gap-1.5 bg-black/40 backdrop-blur-md px-2 py-1 rounded-full border border-white/10">
            {allShopImages.map((_, i) => (
              <span 
                key={i} 
                className={`h-1.5 rounded-full transition-all duration-300 ${i === currentSlide ? 'w-4 bg-[#fc8019]' : 'w-1.5 bg-white/50'}`}
              ></span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const calculateDeliveryTime = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = R * c; // Distance in km
  
  // సగటున 1 కిమీకి 3 నిమిషాలు పడుతుంది అనుకుంటే
  const estimatedMins = Math.max(10, Math.round(distanceKm * 3));
  return `${estimatedMins} Mins`;
};
function ReceiptTrayLogo({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}
export default function CustomerApp() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    const savedMobile = localStorage.getItem('userMobile');
    const isInstalledBefore = localStorage.getItem('foodiee_app_installed');
    
    // Oka vela app uninstall chesi malli vesthe, local storage reset avvali
    if (!isInstalledBefore) {
      localStorage.clear();
      localStorage.setItem('foodiee_app_installed', 'true');
      return false;
    }
    
    return savedMobile ? true : false;
  });

  const [authMode, setAuthMode] = useState('login');
  const [enteredPin, setEnteredPin] = useState('');
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  const [unreadSupportCount, setUnreadSupportCount] = useState(0); 
  const [unreadOrderCount, setUnreadOrderCount] = useState(0);
  const [useWalletBalance, setUseWalletBalance] = useState(false); 

  const [name, setName] = useState('');
 const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // 👇 పాత registerNativePush బ్లాక్ తీసివేసి, సరిగ్గా ఇక్కడ పేస్ట్ చేయండి
  useEffect(() => {
    const userMob = phone || localStorage.getItem('userMobile');
    if (!userMob) return;
    if (typeof Capacitor === 'undefined' || !Capacitor.isNativePlatform()) return;

    let regListener;
    let isCancelled = false;

    const initPush = async () => {
      try {
        const permResult = await PushNotifications.checkPermissions();
        if (permResult.receive !== 'granted' || isCancelled) return;

        regListener = await PushNotifications.addListener('registration', async (token) => {
          if (!userMob || !token?.value || isCancelled) return;
          const lastSynced = localStorage.getItem(`foodiee_last_fcm_${userMob}`);
          if (lastSynced === token.value) return;

          await fetch(`${API_BASE_URL}/api/customers/update-fcm-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mobile: userMob, fcmToken: token.value })
          });
          localStorage.setItem(`foodiee_last_fcm_${userMob}`, token.value);
        });

        await PushNotifications.register();
      } catch (err) {
        console.log('Push setup error:', err);
      }
    };

    initPush();

    return () => {
      isCancelled = true;
      if (regListener && typeof regListener.remove === 'function') {
        regListener.remove();
      }
    };
  }, [phone, isLoggedIn]);

  const [activeTab, setActiveTab] = useState('home');

  // 👇 సరిగ్గా ఇక్కడ (activeTab తర్వాత, selectedCategory కి ముందు) పేస్ట్ చేయండి
  useEffect(() => {
    if (typeof Capacitor === 'undefined' || !Capacitor.isNativePlatform()) return;

    let receivedSub;
    let actionSub;

    const setupListenersAndChannel = async () => {
      try {
        await LocalNotifications.createChannel({
          id: 'foodiee_default_channel',
          name: 'Foodiee Alerts',
          description: 'Order status, chat, and offer notifications',
          importance: 5,
          visibility: 1,
        });

        receivedSub = await PushNotifications.addListener(
          'pushNotificationReceived',
          async (notification) => {
            const title = notification.title || 'Foodiee Notification';
            const body = notification.body || 'You have a new update';
            const imgUrl = notification.image || notification.data?.imageUrl || '';

            toast.success(`🔔 ${title}: ${body}`);

            await LocalNotifications.schedule({
              notifications: [
                {
                  id: Math.floor(Math.random() * 1000000),
                  title,
                  body,
                  channelId: 'foodiee_default_channel',
                  largeIcon: imgUrl || undefined,
                  attachments: imgUrl ? [{ id: 'img1', url: imgUrl }] : undefined,
                  schedule: { at: new Date(Date.now() + 200) },
                },
              ],
            });
          }
        );

        actionSub = await PushNotifications.addListener(
          'pushNotificationActionPerformed',
          (event) => {
            const data = event.notification?.data || {};
            if (data.orderId) {
              setActiveTab('history');
            }
          }
        );
      } catch (e) {
        console.log('Channel / Push listener error:', e);
      }
    };

    setupListenersAndChannel();

    return () => {
      receivedSub?.remove();
      actionSub?.remove();
    };
  }, []);

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [cart, setCart] = useState([]);

  const [quickFilter, setQuickFilter] = useState('All');
  const [foodTypeFilter, setFoodTypeFilter] = useState('All');

  const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');

  const [isWalletHistoryOpen, setIsWalletHistoryOpen] = useState(false);
  
  // ✅ User-specific scratch cards storage
  const [scratchCards, setScratchCards] = useState(() => {
    const userMob = localStorage.getItem('userMobile');
    const saved = localStorage.getItem(`foodiee_saved_scratch_cards_${userMob}`);
    return saved !== null ? JSON.parse(saved) : [];
  });
  
  const [activeScratchCard, setActiveScratchCard] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [scratchProgress, setScratchProgress] = useState(0);
  const canvasRef = useRef(null);

  const [activeChatRecipient, setActiveChatRecipient] = useState(null); 

  const [backendFoodItems, setBackendFoodItems] = useState([]);
  const [allShops, setAllShops] = useState(() => {
    try {
      const cached = localStorage.getItem('foodiee_cached_shops_v1');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });
  const [isLoadingShops, setIsLoadingShops] = useState(true);
  const [backendOrders, setBackendOrders] = useState([]);
  const [userPhoto, setUserPhoto] = useState('https://api.dicebear.com/7.x/avataaars/svg?seed=Naveen');

  const [activeTrackingOrder, setActiveTrackingOrder] = useState(null);
  const [riderLocation, setRiderLocation] = useState({ lat: 18.5793, lng: 84.4452 });
  const [deliveryBoyCoords, setDeliveryBoyCoords] = useState({ lat: 18.5793, lng: 84.4452 });

  const [availablePromos, setAvailablePromos] = useState([
    { code: 'FIRST20', discount: '₹20 OFF', minOrder: 199, isActive: true }
  ]);
  const [promoPopup, setPromoPopup] = useState(null);
  

  const [notifications, setNotifications] = useState([
    { id: 1, title: '⚡ Flash Offer Added!', desc: 'Use code FIRST50 for ₹50 OFF on your first food order.', time: 'Just now', unread: true },
    { id: 2, title: '🛒 Free Delivery', desc: 'Free delivery on all grocery orders above ₹199 in Ichapuram.', time: '2 hrs ago', unread: true }
  ]);

  // ✅ Native Notification Helper Function
  const showNativeNotification = (title, bodyText) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title || "Foodiee Notification", {
        body: bodyText || "You have a new update!",
        icon: logo
      });
    }
  };

  // ✅ User-specific local storage synchronization hooks
  useEffect(() => {
    const userMob = localStorage.getItem('userMobile');
    if (userMob) {
      localStorage.setItem(`foodiee_saved_scratch_cards_${userMob}`, JSON.stringify(scratchCards));
    }
  }, [scratchCards]);
const fetchWalletFromDatabase = async (overrideMobile = '') => {
  const rawMob = overrideMobile || phone || localStorage.getItem('userMobile') || '';
  const userMob = String(rawMob).replace(/\D/g, '').slice(-10);
  if (!/^\d{10}$/.test(userMob)) {
    setWalletBalance(0);
    setPaymentHistory([]);
    return;
  }

  const cachedBal = parseFloat(localStorage.getItem(`foodiee_wallet_balance_${userMob}`) || '0');
  setWalletBalance(Number.isFinite(cachedBal) ? cachedBal : 0);

  try {
    const response = await fetch(`${API_BASE_URL}/api/wallet/${userMob}`, {
      cache: 'no-store',
    });
    if (response.ok) {
      const data = await response.json();
      const dbBal = Number(data.walletBalance ?? data.wallet_balance ?? 0);
      const safeBal = Number.isFinite(dbBal) ? dbBal : 0;

      setWalletBalance(safeBal);
      localStorage.setItem(`foodiee_wallet_balance_${userMob}`, String(safeBal));

      if (Array.isArray(data.transactions)) {
        const formattedTxns = data.transactions.map((t, idx) => ({
          id: `TXN_${userMob}_${idx + 100}`,
          type:
            String(t).toLowerCase().includes('debit') ||
            String(t).toLowerCase().includes('deduct')
              ? 'DEBIT'
              : 'CREDIT',
          method: String(t),
          amount: 0,
          date: '',
          status: 'Success',
        }));
        setPaymentHistory(formattedTxns);
        localStorage.setItem(
          `foodiee_payment_history_${userMob}`,
          JSON.stringify(formattedTxns)
        );
      }
    }
  } catch (err) {
    console.error('Failed to fetch wallet data from database', err);
  }
};

const [walletBalance, setWalletBalance] = useState(() => {
    const userMob = (localStorage.getItem('userMobile') || '').replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(userMob)) return 0.00;
    const saved = localStorage.getItem(`foodiee_wallet_balance_${userMob}`);
    const parsed = saved !== null ? parseFloat(saved) : 0.00;
    return Number.isFinite(parsed) ? parsed : 0.00;
  });

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchWalletFromDatabase();
  }, [phone, isLoggedIn, activeTab]);

  useEffect(() => {
    const userMob = (phone || localStorage.getItem('userMobile') || '').replace(/\D/g, '').slice(-10);
    if (/^\d{10}$/.test(userMob)) {
      const safeBal = Number.isFinite(Number(walletBalance)) ? Number(walletBalance) : 0.00;
      localStorage.setItem(`foodiee_wallet_balance_${userMob}`, String(safeBal));
    }
  }, [walletBalance, phone]);

 const [paymentHistory, setPaymentHistory] = useState(() => {
    const userMob = localStorage.getItem('userMobile');
    const saved = localStorage.getItem(`foodiee_payment_history_${userMob}`);
    return saved !== null ? JSON.parse(saved) : [];
  });

 useEffect(() => {
    const userMob = localStorage.getItem('userMobile');
    if (userMob) {
      localStorage.setItem(`foodiee_payment_history_${userMob}`, JSON.stringify(paymentHistory));
    }
  }, [paymentHistory]);

  // 👇 సరిగ్గా ఇక్కడ (paymentHistory useEffect తర్వాత, fetchActivePromos useEffect కి ముందు) పేస్ట్ చేయండి
  useEffect(() => {
    let isMounted = true;

    const askPermissionsOneByOne = async () => {
      // UI పూర్తిగా లోడ్ అవ్వడానికి 1 సెకను ఆగండి
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (!isMounted) return;

      // 1️⃣ FIRST: Location Permission అడగడం & యూజర్ Allow/Deny నొక్కే వరకు వేచి చూడటం
     // 1️⃣ FIRST: Native Location Permission (Precise/Approximate) + GPS Turn-On Popup
try {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
    const locPerm = await Geolocation.checkPermissions();
    if (locPerm.location === 'prompt' || locPerm.location === 'prompt-with-rationale') {
      await Geolocation.requestPermissions();
    }

    // ఇదే call ఫోన్‌లో Location/GPS ఆఫ్‌లో ఉంటే "Turn on Location Accuracy" Google Play popup చూపిస్తుంది
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });

    if (isMounted && pos?.coords) {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setAddress((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        street: prev.street ? prev.street : `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      }));
      setNewAddressInput((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
      }));
    }
  } else if (navigator.geolocation) {
    await new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (isMounted) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            setAddress((prev) => ({
              ...prev,
              latitude: lat,
              longitude: lng,
              street: prev.street ? prev.street : `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            }));
          }
          resolve();
        },
        () => resolve(),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }
} catch (locErr) {
  console.log('Location permission / GPS error:', locErr);
}

      // 2️⃣ NEXT: Location పూర్తయ్యాక 800ms ఆగి Notification Permission అడగడం
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!isMounted) return;

      try {
        if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
          const pushPerm = await PushNotifications.checkPermissions();
          if (pushPerm.receive === 'prompt') {
            const req = await PushNotifications.requestPermissions();
            if (req.receive === 'granted') {
              await PushNotifications.register();
            }
          } else if (pushPerm.receive === 'granted') {
            await PushNotifications.register();
          }

          const localPerm = await LocalNotifications.checkPermissions();
          if (localPerm.display === 'prompt') {
            await LocalNotifications.requestPermissions();
          }
        } else if ('Notification' in window && Notification.permission === 'default') {
          await Notification.requestPermission();
        }
      } catch (err) {
        console.log('Notification permission error:', err);
      }
    };

    askPermissionsOneByOne();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    const fetchActivePromos = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/promos/active`);
        if (res.ok) {
          const promos = await res.json();
          if (promos && promos.length > 0) {
            setAvailablePromos(promos);
            const latestPromo = promos[promos.length - 1];
            const seenPromos = JSON.parse(localStorage.getItem('foodiee_seen_promos') || '[]');
            
            if (!seenPromos.includes(latestPromo.code)) {
              setPromoPopup(latestPromo);
              setNotifications(prev => [
                {
                  id: Date.now(),
                  title: `🎉 New Offer: ${latestPromo.code}`,
                  desc: `Avail ${latestPromo.discount} on min order ₹${latestPromo.minOrder || 199}!`,
                  time: 'Just now',
                  unread: true
                },
                ...prev
              ]);
              seenPromos.push(latestPromo.code);
              localStorage.setItem('foodiee_seen_promos', JSON.stringify(seenPromos));
            }
          }
        }
      } catch (err) {
        console.error("Error fetching promo codes:", err);
      }
    };

    fetchActivePromos();
    const interval = setInterval(fetchActivePromos, 5000);
    return () => clearInterval(interval);
  }, [isLoggedIn]);

  useEffect(() => {
    const userMob = phone || localStorage.getItem('userMobile');
    if (!userMob) return;

   const stompClient = new Client({
  webSocketFactory: () =>
    new SockJS(`${API_BASE_URL}/ws-foodiee`, null, {
      transports: ['websocket']
    }),
  reconnectDelay: 5000,
  heartbeatIncoming: 4000,
  heartbeatOutgoing: 4000,
      onConnect: () => {
        stompClient.subscribe(`/topic/chat/${userMob}`, (message) => {
          const incoming = JSON.parse(message.body);
          if (incoming.senderType !== 'customer') {
            setUnreadSupportCount(prev => prev + 1);
            toast.success(`💬 న్యూ మెసేజ్ వచ్చింది: ${incoming.senderName || 'Support'}`);
            showNativeNotification("New Chat Message 💬", incoming.message || "You received a new message");
          }
        });

        stompClient.subscribe('/topic/broadcast/all', (message) => {
          const broadcastData = JSON.parse(message.body);
          showNativeNotification(broadcastData.title || "📢 Special Alert", broadcastData.message || broadcastData.desc);
          
          toast((t) => (
            <div className="space-y-2 p-1">
              <div className="flex items-center gap-2">
                <span className="text-xl">📢</span>
                <p className="font-black text-amber-400 text-xs uppercase">Foodiee Special Alert</p>
              </div>
              <p className="text-xs text-white font-medium">{broadcastData.message || broadcastData.desc}</p>
              {broadcastData.imageUrl && (
                <div className="w-full h-32 rounded-2xl overflow-hidden border border-slate-700 shadow-lg mt-1">
                  <img src={broadcastData.imageUrl.startsWith('http') ? broadcastData.imageUrl : `${API_BASE_URL}/${broadcastData.imageUrl}`} alt="Offer" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          ), { duration: 8000, position: 'top-center' });

          setNotifications(prev => [
            {
              id: Date.now(),
              title: broadcastData.title || '📢 Special Alert',
              desc: broadcastData.message || broadcastData.desc,
              time: 'Just now',
              unread: true
            },
            ...prev
          ]);
        });

        stompClient.subscribe('/topic/broadcast/customers', (message) => {
          const broadcastData = JSON.parse(message.body);
          showNativeNotification(broadcastData.title || "🎉 Foodiee Special Offer", broadcastData.message || broadcastData.desc || "New offer available!");
          
          setNotifications(prev => [
            {
              id: Date.now(),
              title: broadcastData.title || '🎉 Customer Alert',
              desc: broadcastData.message || broadcastData.desc,
              time: 'Just now',
              unread: true
            },
            ...prev
          ]);
        });
      }
    });

    stompClient.activate();
    return () => stompClient.deactivate();
  }, [phone]);

  useEffect(() => {
    const userMob = phone || localStorage.getItem('userMobile');
    if (!userMob) return;

    const fetchOrdersLive = async () => {
      try {
        const orderRes = await fetch(`${API_BASE_URL}/api/orders/customer/${userMob}`);
        if (orderRes.ok) {
          const orderData = await orderRes.json();
          setBackendOrders(orderData);
          
          if (activeTrackingOrder) {
            const updatedActive = orderData.find(o => String(o.id) === String(activeTrackingOrder.id) || String(o.orderId) === String(activeTrackingOrder.orderId));
            if (updatedActive) {
              setActiveTrackingOrder(updatedActive);
            }
          }
        }
      } catch (err) {
        console.error("Live order status poll error:", err);
      }
    };

    fetchOrdersLive();
    const interval = setInterval(fetchOrdersLive, 6000);
    return () => clearInterval(interval);
  }, [phone, activeTrackingOrder?.id]);
useEffect(() => {
    const fetchInitialData = async (isBackgroundSync = false) => {
      let cachedCount = 0;
      try {
        const cachedRaw = localStorage.getItem('foodiee_cached_shops_v1');
        if (cachedRaw) {
          const parsedCached = JSON.parse(cachedRaw);
          if (Array.isArray(parsedCached) && parsedCached.length > 0) {
            cachedCount = parsedCached.length;
            setAllShops((prev) => (prev && prev.length > 0 ? prev : parsedCached));
          }
        }
      } catch {}

      if (!isBackgroundSync && cachedCount === 0) {
        setIsLoadingShops(true);
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      try {
        const [foodRes, shopRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/food/all`, { signal: controller.signal }),
          fetch(`${API_BASE_URL}/api/shop/all`, { signal: controller.signal })
        ]);

        if (foodRes.ok) {
          const foodData = await foodRes.json();
          setBackendFoodItems(Array.isArray(foodData) ? foodData : []);
        }

        if (shopRes.ok) {
          const shopData = await shopRes.json();
          const shopsList = Array.isArray(shopData) ? shopData : [];
          setAllShops(shopsList);

          try {
            localStorage.setItem('foodiee_cached_shops_v1', JSON.stringify(shopsList));
          } catch {}

          setSelectedShop(prev => {
            if (!prev) return prev;
            const latestMatch = shopsList.find(s => String(s.id) === String(prev.id));
            if (!latestMatch) return prev;
            const latestOpen =
              latestMatch.shopOpen === true ||
              latestMatch.isOpen === true ||
              latestMatch.shop_open === true ||
              latestMatch.status === 'Open & Accepting Orders';
            return {
              ...prev,
              name: latestMatch.shopName || latestMatch.name || prev.name,
              address: latestMatch.address || prev.address,
              category: latestMatch.category || prev.category,
              shopOpen: latestOpen
            };
          });
        }

        const userMob = phone || localStorage.getItem('userMobile');
        if (userMob && userMob.length === 10) {
          const orderRes = await fetch(`${API_BASE_URL}/api/orders/customer/${userMob}`, { signal: controller.signal });
          if (orderRes.ok) {
            const orderData = await orderRes.json();
            setBackendOrders(orderData);
          }

          const profileRes = await fetch(`${API_BASE_URL}/api/users/profile/${userMob}`, { signal: controller.signal });
          if (profileRes.ok) {
            const profileData = await profileRes.json();
            if (profileData.profilePhoto) {
              setUserPhoto(profileData.profilePhoto);
            }
            if (profileData.name || profileData.fullName) {
              const fetchedName = profileData.name || profileData.fullName;
              localStorage.setItem('userName', fetchedName);
              setAddress(prev => ({ ...prev, name: fetchedName }));
            }
          }
        }
      } catch (error) {
        console.error("Error fetching initial data:", error);
      } finally {
        clearTimeout(timeoutId);
        setIsLoadingShops(false);
      }
    };

    fetchInitialData(false);

    // ✅ ప్రతి 30 సెకన్లకు ఒకసారి షాప్స్ మరియు ఐటెమ్స్ స్టేటస్ ఆటోమేటిక్‌గా సింక్ అవుతుంది
    const liveSyncInterval = setInterval(() => fetchInitialData(true), 30000);
    return () => clearInterval(liveSyncInterval);
  }, [phone]);
  useEffect(() => {
    if (!selectedShop || !selectedShop.id) return;
    
    const fetchShopSpecificMenu = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/food/shop/${selectedShop.id}`);
        if (res.ok) {
          const shopItems = await res.json();
          if (shopItems && shopItems.length > 0) {
            setBackendFoodItems(prev => {
              const filtered = prev.filter(item => item.shopId !== selectedShop.id && item.restaurantId !== selectedShop.id && item.shop_id !== selectedShop.id);
              return [...filtered, ...shopItems];
            });
          }
        }
      } catch (err) {
        console.error("Error fetching shop specific items:", err);
      }
    };

    fetchShopSpecificMenu();
  }, [selectedShop]);

  const [darkMode, setDarkMode] = useState(true);
  const [isSupportChatOpen, setIsSupportChatOpen] = useState(false);

  const [ratingModal, setRatingModal] = useState(null);
  const [stars, setStars] = useState(5);
  const [reviewText, setReviewText] = useState('');

  const [riderTip, setRiderTip] = useState(0);
  const [splitPeople, setSplitPeople] = useState(1);

  useEffect(() => {
    if (!activeTrackingOrder) return;

    const stompClient = new Client({
      webSocketFactory: () => new SockJS(`${API_BASE_URL}/ws-foodiee`),
      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      onConnect: () => {
        const orderKeys = Array.from(
          new Set(
            [activeTrackingOrder.id, activeTrackingOrder.orderId]
              .filter((val) => val !== undefined && val !== null && String(val).trim() !== '')
              .map((val) => String(val))
          )
        );

        const handleRiderLocation = (message) => {
          try {
            const locationData = JSON.parse(message.body);
            const rawLat = locationData.lat ?? locationData.latitude;
            const rawLng = locationData.lng ?? locationData.longitude;
            const parsedLat = Number(rawLat);
            const parsedLng = Number(rawLng);

            if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng) && parsedLat !== 0 && parsedLng !== 0) {
              setDeliveryBoyCoords({ lat: parsedLat, lng: parsedLng });
              setRiderLocation({ lat: parsedLat, lng: parsedLng });
            }

            if (locationData.status) {
              setActiveTrackingOrder((prev) => (prev ? { ...prev, status: locationData.status } : prev));
            }
          } catch (err) {
            console.error('Error parsing rider location message:', err);
          }
        };

        orderKeys.forEach((trackKey) => {
          stompClient.subscribe(`/topic/track/delivery/${trackKey}`, handleRiderLocation);
          stompClient.subscribe(`/topic/location/${trackKey}`, handleRiderLocation);

          stompClient.subscribe(`/topic/chat/${trackKey}`, (message) => {
            const chatData = JSON.parse(message.body);
            if (chatData.senderType !== 'customer') {
              setUnreadOrderCount((prev) => prev + 1);
              toast.success('💬 న్యూ ఆర్డర్ మెసేజ్ వచ్చింది!');
              showNativeNotification('Order Message 💬', chatData.message || 'New message from delivery/shop');
            }
          });

          stompClient.subscribe(`/topic/order/status/${trackKey}`, (message) => {
            const newStatus = message.body;
            setActiveTrackingOrder((prev) => (prev ? { ...prev, status: newStatus } : prev));
            toast.success(`📦 Order Status Updated: ${newStatus}`);

            const notificationTitle = '🔥 𝙁𝙤𝙤𝙙𝙞𝙚𝙚 • 𝗔𝗿𝗿𝗶𝘃𝗶𝗻𝗴 𝗦𝗵𝗼𝗿𝘁𝗹𝘆';
            const notificationOptions = {
              body: `🍕 Your order status changed to: ${newStatus}! Tap to track 🛵`,
              icon: logo,
              badge: logo,
              vibrate: [200, 100, 200],
            };

            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(notificationTitle, notificationOptions);
            } else if ('Notification' in window && Notification.permission !== 'denied') {
              Notification.requestPermission().then((permission) => {
                if (permission === 'granted') {
                  new Notification(notificationTitle, notificationOptions);
                }
              });
            }
          });
        });
      },
    });

    stompClient.activate();
    return () => stompClient.deactivate();
  }, [activeTrackingOrder?.id]);
  
  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('mobile', phone || localStorage.getItem('userMobile'));

    try {
      toast.loading('Uploading profile photo...');
      const response = await fetch(`${API_BASE_URL}/api/users/upload-photo`, {
        method: "POST",
        body: formData,
      });

      toast.dismiss();

      if (response.ok) {
        const updatedUser = await response.json();
        setUserPhoto(updatedUser.profilePhoto);
        toast.success('✓ Profile photo saved to database successfully!');
      } else {
        toast.error('❌ Failed to upload photo to server.');
      }
    } catch (error) {
      toast.dismiss();
      toast.error('❌ Server connection error during photo upload.');
    }
  };

 const triggerScratchCard = (orderTotal, currentOrderId) => {
    const alreadyGiven = scratchCards.some(c => c.orderId === currentOrderId);
    if (alreadyGiven) return;

    let rewardAmount = 0;
    if (orderTotal >= 499) {
      rewardAmount = Math.floor(13 + Math.random() * 13); 
    } else {
      rewardAmount = Math.floor(2 + Math.random() * 11); 
    }

    const timestamp = new Date().toLocaleString();

    const newCard = {
      id: Date.now(),
      orderId: currentOrderId || Date.now(),
      amount: rewardAmount,
      isScratched: false,
      timestamp: timestamp
    };

    setScratchCards(prev => [newCard, ...prev]);
    toast.success('🎁 You unlocked a new Scratch Card! Check Offers & Rewards.');
  };
  const startScratch = (e) => {
    setIsDrawing(true);
    scratch(e);
  };

  const stopScratch = () => {
    setIsDrawing(false);
  };

  const scratch = (e) => {
    if (!isDrawing || !activeScratchCard || activeScratchCard.isScratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches?.[0].clientX) - rect.left;
    const y = (e.clientY || e.touches?.[0].clientY) - rect.top;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    setScratchProgress(prev => Math.min(prev + 10, 100));
  };

  const claimScratchReward = () => {
    if (!activeScratchCard || activeScratchCard.isScratched) return;

    const amt = activeScratchCard.amount;
    const timestamp = new Date().toLocaleString();
    const txnId = "SCRATCH_" + Math.floor(100000 + Math.random() * 900000);

    setWalletBalance(prev => prev + amt);
    
    setPaymentHistory(prev => [{
      id: txnId,
      type: 'CREDIT',
      method: `🎁 Scratch Card Win (₹${amt} Added)`,
      amount: amt,
      date: timestamp,
      status: 'Success'
    }, ...prev]);

    setScratchCards(prev => prev.map(c => c.id === activeScratchCard.id ? { ...c, isScratched: true } : c));
    setActiveScratchCard(null);
    setScratchProgress(0);
    toast.success(`🎉 Hurrah! ₹${amt} successfully credited to your wallet!`);
  };

  const [savedAddresses, setSavedAddresses] = useState(() => {
    const saved = localStorage.getItem('foodiee_multiple_addresses');
    return saved !== null ? JSON.parse(saved) : [];
  });

  const [address, setAddress] = useState(() => {
    const savedActive = localStorage.getItem('foodiee_active_address');
    if (savedActive !== null) {
      const parsed = JSON.parse(savedActive);
      return { ...parsed, name: parsed.name || localStorage.getItem('userName') || '' };
    }
    return savedAddresses[0] || {
      name: localStorage.getItem('userName') || '',
      mobile: localStorage.getItem('userMobile') || '',
      houseNo: '',
      street: '',
      landmark: '',
      district: '',
      state: '',
      pincode: '',
      latitude: '',
      longitude: ''
    };
  });

  const [isAddressDropdownOpen, setIsAddressDropdownOpen] = useState(false);

  const [newAddressInput, setNewAddressInput] = useState({
    type: 'Home',
    name: localStorage.getItem('userName') || '',
    mobile: localStorage.getItem('userMobile') || '',
    houseNo: '',
    street: '',
    landmark: '',
    district: '',
    state: '',
    pincode: '',
    latitude: '',
    longitude: ''
  });

  const detectGpsForNewAddress = () => {
    if (!navigator.geolocation) {
      toast.error('❌ Geolocation not supported by your browser');
      return;
    }

    toast.loading('📍 Detecting live GPS location & requesting permissions...');
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setNewAddressInput(prev => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          street: prev.street ? prev.street : `GPS Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        }));
        toast.dismiss();
        toast.success('📍 GPS coordinates captured successfully!');
      },
      (error) => {
        toast.dismiss();
        toast.error('❌ GPS unavailable. Please enter complete address manually.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

 const handleAddNewAddress = async (e) => {
    e.preventDefault();
    if (!newAddressInput.street.trim() || !newAddressInput.pincode.trim() || !newAddressInput.district.trim()) {
      toast.error('❌ దయచేసి పూర్తి అడ్రస్ వివరాలను నింపండి');
      return;
    }

    const payload = {
      customerMobile: phone || localStorage.getItem('userMobile') || newAddressInput.mobile,
      ...newAddressInput
    };

    try {
      // 🌟 డేటాబేస్ / బ్యాక్‌ఎండ్ సర్వర్‌కి అడ్రస్ పంపడం
      const response = await fetch(`${API_BASE_URL}/api/address/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const savedAddr = await response.json();
        setSavedAddresses(prev => [...prev, savedAddr]);
        setAddress(savedAddr);
        toast.success(`📍 ${newAddressInput.type} అడ్రస్ GPS తో సహా విజయవంతంగా సేవ్ అయింది!`);
        
        // ఇన్పుట్ ఫీల్డ్స్ రీసెట్ చేయడం
        setNewAddressInput({ 
          type: 'Home', 
          name: address.name, 
          mobile: address.mobile, 
          houseNo: '',
          street: '', 
          landmark: '',
          district: '', 
          state: '', 
          pincode: '', 
          latitude: '', 
          longitude: '' 
        });
      } else {
        toast.error('❌ అడ్రస్ సేవ్ చేయడం విఫలమైంది');
      }
    } catch (error) {
      console.error("Address save error:", error);
      toast.error('❌ నెట్‌వర్క్ ఎర్రర్ ఏర్పడింది');
    }
  };

  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [editableAddress, setEditableAddress] = useState(address);
  // 🔍 పిన్ కోడ్ లేదా ఏరియా పేరు బట్టి ఆటోమేటిక్‌గా Lat/Lng తెచ్చుకునే ఫంక్షన్
 const handleSearchLocationByText = async (searchText) => {
    if (!searchText || searchText.trim() === "") {
      toast.error('❌ దయచేసి పిన్ కోడ్ లేదా ఏరియా పేరు ఎంటర్ చేయండి');
      return;
    }

    toast.loading('🔍 లొకేషన్ వెతుకుతోంది...');

    try {
      // ✅ పిన్ కోడ్ మాత్రమే ఇస్తే, దానికి ఆటోమేటిక్‌గా ఇచ్ఛాపురం జోడించబడుతుంది
      let query = searchText.trim();
      if (/^\d{6}$/.test(query)) {
        query = `${query}, Ichapuram, India`;
      } else {
        query = `${query}, Ichapuram, India`;
      }

      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
      const data = await response.json();

      toast.dismiss();

      if (data && data.length > 0) {
        const bestMatch = data[0];
        const newLat = parseFloat(bestMatch.lat);
        const newLng = parseFloat(bestMatch.lon);
        const displayName = bestMatch.display_name;

        setEditableAddress(prev => ({
          ...prev,
          street: displayName,
          latitude: newLat,
          longitude: newLng,
          pincode: searchText.length === 6 ? searchText : prev.pincode
        }));

        toast.success(`📍 లొకేషన్ దొరికింది: ${newLat.toFixed(4)}, ${newLng.toFixed(4)}`);
      } else {
        toast.error('❌ ఆ పిన్ కోడ్ లేదా లొకేషన్ దొరకలేదు. దయచేసి ఏరియా పేరు లేదా సరిైన పిన్ కోడ్ ఇవ్వండి.');
      }
    } catch (error) {
      toast.dismiss();
      toast.error('❌ నెట్‌వర్క్ ఎర్రర్ ఏర్పడింది.');
    }
  };

const detectLiveGpsLocation = () => {
    // 1. బ్రౌజర్ జియోలొకేషన్ సపోర్ట్ చేస్తుందో లేదో చెక్ చేయడం
    if (!navigator.geolocation) {
      toast.error('❌ మీ బ్రౌజర్ లొకేషన్‌ను సపోర్ట్ చేయడం లేదు');
      return;
    }

    toast.loading('📍 జీపీఎస్ పర్మిషన్ కోరుతోంది... దయచేసి Allow ఇవ్వండి.');

    // 2. బ్రౌజర్ ద్వారా పర్మిషన్ అడిగి కరెంట్ పొజిషన్ తీసుకోవడం (ఏ ప్రాంతంలో ఉన్నా సరే)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        // ✅ ఎలాంటి సరిహద్దు ఆంక్షలు లేకుండా కస్టమర్ ఉన్న రియల్ లొకేషన్‌ను నేరుగా సెట్ చేయడం
        setAddress(prev => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          street: prev.street ? prev.street : `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        }));
        
        setEditableAddress(prev => ({
          ...prev,
          latitude: lat,
          longitude: lng,
          street: prev.street ? prev.street : `Live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`
        }));

        toast.dismiss();
        toast.success(`📍 జీపీఎస్ పర్మిషన్ విజయవంతం! లొకేషన్ క్యాప్చర్ అయింది.`);
      },
      (error) => {
        toast.dismiss();
        // యూజర్ ఒకవేళ 'Block' లేదా 'Deny' నొక్కితే వచ్చే ఎర్రర్ హ్యాండ్లింగ్
        if (error.code === error.PERMISSION_DENIED) {
          toast.error('❌ మీరు లొకేషన్ పర్మిషన్‌ను నిరాకరించారు. దయచేసి బ్రౌజర్ సెట్టింగ్స్‌లో పర్మిషన్ ఇవ్వండి.');
        } else {
          toast.error('❌ లొకేషన్ దొరకలేదు. దయచేసి మ్యాన్యువల్‌గా అడ్రస్ ఎంటర్ చేయండి.');
        }
      },
      { 
        enableHighAccuracy: true, 
        timeout: 15000, 
        maximumAge: 0 
      }
    );
  };

  const handleSaveEditedAddress = (e) => {
    e.preventDefault();
    setAddress(editableAddress);
    setIsEditingAddress(false);
    toast.success('✓ Delivery address updated successfully!');
  };

  useEffect(() => {
    localStorage.setItem('foodiee_multiple_addresses', JSON.stringify(savedAddresses));
  }, [savedAddresses]);

  useEffect(() => {
    localStorage.setItem('foodiee_active_address', JSON.stringify(address));
  }, [address]);
  const [isAddMoneyModalOpen, setIsAddMoneyModalOpen] = useState(false);
  const [addAmountInput, setAddAmountInput] = useState('');

  const handleRazorpayPayment = () => {
    const amount = parseFloat(addAmountInput);
    if (!amount || amount <= 0) {
      toast.error('❌ Please enter a valid amount');
      return;
    }

    const options = {
      key: "rzp_test_TTbofIebO8RB99",
      amount: amount * 100,
      currency: "INR",
      name: "Foodiee Delivery App",
      description: "Wallet Top-up for Ichapuram",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=Foodiee",
      handler: async function (response) {
        const paymentId = response.razorpay_payment_id;
        await verifyAndSavePayment(paymentId, amount);
      },
      prefill: {
        name: address.name,
        email: "user@foodiee.com",
        contact: address.mobile
      },
      theme: { color: "#fc8019" }
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  const handleUpiPayment = (appName, type) => {
    const amount = parseFloat(addAmountInput);
    if (!amount || amount <= 0) {
      toast.error('❌ Please enter a valid amount');
      return;
    }
    const fakeTxnId = "TXN_" + Math.floor(100000 + Math.random() * 900000);
    verifyAndSavePayment(fakeTxnId, amount);
  };

 const verifyAndSavePayment = async (paymentId, amount) => {
    const timestamp = new Date().toLocaleString();
    const userMob = address.mobile || phone || localStorage.getItem('userMobile');
    const txnDetail = `Added ₹${amount} via UPI/Razorpay on ${timestamp}`;

    try {
      // 1. స్ప్రింగ్ బూట్ వాలెట్ అప్‌డేట్ ఏపీఐకి కాల్ చేయడం
      const res = await fetch(`${API_BASE_URL}/api/wallet/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile: userMob,
          amount: Number(amount),
          transactionDetails: txnDetail
        }),
      });

      if (res.ok) {
        const updatedWallet = await res.json();
        
        // 2. డేటాబేస్ నుండి వచ్చిన లేటెస్ట్ వాలెట్ బ్యాలెన్స్‌ని సెట్ చేయడం
        setWalletBalance(updatedWallet.walletBalance || 0.0);
        
        const newRecord = {
          id: paymentId || "TXN_" + Math.floor(100000 + Math.random() * 900000),
          type: 'CREDIT',
          method: 'Wallet Top-up (UPI / Razorpay)',
          amount: amount,
          date: timestamp,
          status: 'Success'
        };

        setPaymentHistory(prev => {
          const updated = [newRecord, ...prev];
          localStorage.setItem(`foodiee_payment_history_${userMob}`, JSON.stringify(updated));
          return updated;
        });

        toast.success(`🎉 ₹${amount} successfully added & synced to database!`);
        setIsAddMoneyModalOpen(false);
        setAddAmountInput('');
      } else {
        toast.error('❌ Failed to update wallet in database');
      }
    } catch (error) {
      console.error("Wallet sync error:", error);
      toast.error('❌ Server connection error while updating wallet');
    }
  };
  const [favorites, setFavorites] = useState([]);
  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);

  const [isPaymentScreen, setIsPaymentScreen] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [staticQrOrder, setStaticQrOrder] = useState(null);
  const [selectedPayOption, setSelectedPayOption] = useState('razorpay');
  const [expandedPaySection, setExpandedPaySection] = useState('upi');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [receiptModalOrder, setReceiptModalOrder] = useState(null);
  const [successReceipt, setSuccessReceipt] = useState(null);
  useEffect(() => {
    if (!receiptModalOrder) return;

    const autoCloseTimer = setTimeout(() => {
      setReceiptModalOrder(null);
    }, 5000); // ⏱️ 6 seconds తర్వాత ఆటోమేటిక్‌గా close అవుతుంది

    return () => clearTimeout(autoCloseTimer);
  }, [receiptModalOrder]);

  const [searchQuery, setSearchQuery] = useState('');

  const subtotal = cart.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 0)), 0);

  // 🛒 1. కార్ట్ లో ఉన్న ఐటమ్స్ బట్టి subtotal లెక్కించడం (ఇది ముందుండాలి)
 const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
    const R = 6371; // కిలోమీటర్లలో భూమి వ్యాసార్థం
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; 
  };
  const shopLat = Number(selectedShop?.lat || selectedShop?.latitude || 19.1120);
  const shopLng = Number(selectedShop?.lng || selectedShop?.longitude || 84.6850);
  const custLat = Number(address.latitude || 19.1120);
  const custLng = Number(address.longitude || 19.1120);

  // దూరం లెక్కించడం
  let distanceKm = (shopLat && shopLng && custLat && custLng) 
    ? calculateDistance(shopLat, shopLng, custLat, custLng) 
    : 2.0;

    if (distanceKm > 50 || isNaN(distanceKm)) {
    distanceKm = 2.5; 
  }

  // 🌟 4. మొదటి ఆర్డర్ అయితే ఫ్రీ డెలివరీ (₹0), లేదంటే దూరం బట్టి ఫీజు (2 కి.మీ వరకు ₹20, ఆపై ప్రతి కిమీకి ₹10)
  const isFirstOrder = (!backendOrders || backendOrders.length === 0);
  const calculatedDeliveryFee = distanceKm <= 2 ? 20 : Math.round(20 + (distanceKm - 2) * 10);
  const deliveryFee = isFirstOrder ? 0 : (subtotal > 0 ? calculatedDeliveryFee : 0);
  
  // 💰 టోటల్ అమౌంట్ మరియు వాలెట్ డిడక్షన్ కాలిక్యులేషన్
  const safeTip = Number(riderTip || 0);
  const safeDiscount = Number(discount || 0);
  const rawTotalAmount = Math.max(0, ((subtotal + deliveryFee) + safeTip) - safeDiscount);

  const walletDeduction = useWalletBalance ? Math.min(Number(walletBalance || 0), rawTotalAmount) : 0;
  const totalAmount = Math.max(0, rawTotalAmount - walletDeduction);
  const remainingPayable = Number(totalAmount || 0);
  const formattedRemainingPayable = remainingPayable.toFixed(2);

  const splitAmount = (totalAmount / Math.max(1, splitPeople)).toFixed(2);

//const splitAmount = (totalAmount / Math.max(1, splitPeople)).toFixed(2);

 const applyPromo = async () => {
    if (!promoCode.trim()) {
      setDiscount(0);
      toast.error('❌ దయచేసి కూపన్ కోడ్ ఎంటర్ చేయండి');
      return;
    }

    try {
      // ✅ బ్యాక్‌ఎండ్ డేటాబేస్ API కి రిక్వెస్ట్ పంపడం (వన్-టైమ్ యూజ్ చెకింగ్ కోసం)
      const response = await fetch(`${API_BASE_URL}/api/promos/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ 
        code: promoCode.trim(),
        mobile: address.mobile || phone || localStorage.getItem('userMobile') // 👈 మొబైల్ నంబర్ పంపడం
    })
});
      
      const data = await response.json();

      if (response.ok) {
        let numericDiscount = 0;
        const rawDiscount = String(data.discount || '');
        
        if (rawDiscount.includes('₹')) {
          numericDiscount = parseFloat(rawDiscount.replace(/[^0-9.]/g, '')) || 0;
        } else if (!isNaN(rawDiscount)) {
          numericDiscount = parseFloat(rawDiscount) || 0;
        }

        setDiscount(numericDiscount);
        toast.success(`🎁 ${data.message || 'కూపన్ విజయవంతంగా అప్లై అయింది!'}`);
      } else {
        // ❌ కూపన్ ఇప్పటికే వాడేసి ఉంటే బ్యాక్‌ఎండ్ ఇచ్చే ఎర్రర్ మెసేజ్ ఇక్కడ టోస్ట్ రూపంలో వస్తుంది
        setDiscount(0);
        toast.error(data.error || '❌ కూపన్ అప్లై చేయడం విఫలమైంది');
      }
    } catch (err) {
      console.error("Promo error:", err);
      setDiscount(0);
      toast.error('❌ నెట్‌వర్క్ ఎర్రర్ ఏర్పడింది');
    }
  };
  const paymentConfirmedRef = useRef(false);
const activePollingRef = useRef(null);
const triggerGatewayWithAutoConfirm = async (uiChannel, methodLabel) => {
  if (isPlacingOrder) return;

  const amtRupees = Number(totalAmount || 0);
  if (amtRupees <= 0) {
    await processOrderCompletion('foodiee Wallet');
    return;
  }

  const amountPaise = Math.round(amtRupees * 100);
  if (amountPaise < 100) {
    toast.error('❌ Minimum payment amount is ₹1.00 (100 paise)');
    return;
  }

  const loadingToast = toast.loading('⏳ Creating payment order...');
  let orderData;
  try {
    const res = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: amountPaise,
        amountPaise,
        currency: 'INR',
        channel: uiChannel,
        receipt: `foodiee_${Date.now()}`,
      }),
    });
    orderData = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(orderData.error || 'Order creation failed');
    }
  } catch (err) {
    toast.dismiss(loadingToast);
    toast.error(`❌ ${err.message}`);
    return;
  }
  toast.dismiss(loadingToast);

  const createdOrderId = orderData.order_id || orderData.orderId;
  const keyToUse = orderData.keyId || RAZORPAY_KEY_ID;

  if (!createdOrderId || !keyToUse) {
    toast.error('❌ Missing Razorpay order_id or VITE_RAZORPAY_KEY_ID');
    return;
  }

  try {
    const RazorpayConstructor = await loadRazorpayCheckoutScript();
    const isLocalHttp =
      typeof window !== 'undefined' &&
      window.location.hostname === 'localhost' &&
      window.location.protocol === 'http:';

    const options = {
      key: keyToUse,
      amount: orderData.amount ?? amountPaise,
      currency: orderData.currency || 'INR',
      order_id: createdOrderId,
      name: 'Foodiee Delivery App',
      description: `${methodLabel} - ${selectedShop?.name || 'Foodiee Store'}`,
      ...(isLocalHttp
        ? { image: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Foodiee' }
        : { image: logo }),
      prefill: {
        name: address.name || localStorage.getItem('userName') || 'Customer',
        contact: address.mobile || phone || localStorage.getItem('userMobile') || '',
      },
      theme: { color: '#fc8019' },
      handler: async function (response) {
        try {
          const verified = await verifyRazorpaySignatureOnBackend(response, {
            purpose: 'ORDER',
            amount: amtRupees,
          });
          await processOrderCompletion(
            methodLabel,
            verified.transactionId || response.razorpay_payment_id
          );
        } catch (verifyErr) {
          toast.error(`❌ ${verifyErr.message}`);
        }
      },
      modal: {
        ondismiss: function () {
          toast.error('Payment cancelled');
        },
      },
    };

    if (uiChannel === 'phonepe' || uiChannel === 'gpay') {
      options.method = {
        upi: true,
        card: false,
        netbanking: false,
        wallet: false,
        paylater: false,
      };
      options.config = {
        display: {
          blocks: {
            upi_only: {
              name: uiChannel === 'phonepe' ? 'Pay with PhonePe (UPI)' : 'Pay with Google Pay (UPI)',
              instruments: [
                {
                  method: 'upi',
                  apps: uiChannel === 'phonepe' ? ['phonepe'] : ['google_pay'],
                },
              ],
            },
          },
          sequence: ['block.upi_only'],
          preferences: { show_default_blocks: false },
        },
      };
    }

    const rzp = new RazorpayConstructor(options);
    rzp.on('payment.failed', function (resp) {
      toast.error(`❌ Payment failed: ${resp.error?.description || 'Please try again'}`);
    });
    rzp.open();
  } catch (err) {
    toast.error(`❌ ${err.message || 'Unable to open Razorpay checkout'}`);
  }
};


const processOrderCompletion = async (methodName, customTxnId = '') => {
  if (isPlacingOrder) return; // 🔒 డబుల్ క్లిక్ వల్ల మల్టిపుల్ ఆర్డర్లు పడకుండా లాక్

  if (!cart || cart.length === 0) {
    toast.error('❌ కార్ట్ ఖాళీగా ఉంది!');
    return;
  }

  setIsPlacingOrder(true);
  const loadingToast = toast.loading('⏳ ఆర్డర్ ప్లేస్ అవుతోంది...');

  const orderItemsDesc = cart.map(i => `${i.qty}x ${i.name}`).join(', ');
  const timestamp = new Date().toLocaleString();
  const txnId = (customTxnId && String(customTxnId).trim())
    ? String(customTxnId).trim()
    : (methodName.toLowerCase().includes('cod')
        ? 'COD_NO_ONLINE_TXN'
        : "ORD_TXN_" + Math.floor(100000 + Math.random() * 900000));

  const userMob = address.mobile || phone || localStorage.getItem('userMobile');
  const currentCustomerName = address.name || localStorage.getItem('userName') || name || 'Customer';

  const usedWalletAmt = useWalletBalance ? Math.min(Number(walletBalance || 0), Number(rawTotalAmount || 0)) : 0;
  const remainingAmt = Math.max(0, Number(rawTotalAmount || 0) - usedWalletAmt);
  const finalPaymentMethod = usedWalletAmt > 0 && !methodName.includes('Wallet')
    ? `Wallet (₹${usedWalletAmt.toFixed(2)}) + ${methodName}`
    : methodName;

  const finalShopLat = Number(selectedShop?.lat ?? selectedShop?.latitude) || 18.5793;
  const finalShopLng = Number(selectedShop?.lng ?? selectedShop?.longitude) || 84.4452;
  const finalCustLat = Number(address.latitude) || finalShopLat;
  const finalCustLng = Number(address.longitude) || finalShopLng;

  const newOrderPayload = {
    customerName: currentCustomerName,
    customerMobile: userMob,
    deliveryAddress: `${address.houseNo ? address.houseNo + ', ' : ''}${address.street}, ${address.landmark ? 'Near ' + address.landmark + ', ' : ''}${address.district}, ${address.state} - ${address.pincode}`,
    shopName: selectedShop ? selectedShop.name : 'Local Store',
    shopId: selectedShop ? selectedShop.id : 1,
    items: orderItemsDesc,
    totalAmount: Number(rawTotalAmount || 0),
    deliveryFee: deliveryFee,
    paymentMethod: finalPaymentMethod,
    paymentStatus: methodName.toLowerCase().includes('cod') && remainingAmt > 0 ? 'PENDING_COD' : 'PAID',
    transactionId: txnId,
    status: 'Pending Approval',
    shopLat: selectedShop?.lat || 18.5793,
    shopLng: selectedShop?.lng || 84.4452,
    customerLat: address.latitude || 18.5793,
    customerLng: address.longitude || 84.4452,
    orderTime: new Date().toISOString()
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/orders/place`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newOrderPayload),
    });

    toast.dismiss(loadingToast);

    if (response.status === 400) {
      toast.error('❌ ఈ ప్రోమో కోడ్ మీరు ఇప్పటికే ఒకసారి వాడుకున్నారు!');
      return;
    }

    if (response.ok) {
      const savedOrder = await response.json();

      if (discount > 0 && promoCode) {
        const usedPromos = JSON.parse(localStorage.getItem(`foodiee_used_promos_${userMob}`) || '[]');
        if (!usedPromos.includes(promoCode.toUpperCase())) {
          usedPromos.push(promoCode.toUpperCase());
          localStorage.setItem(`foodiee_used_promos_${userMob}`, JSON.stringify(usedPromos));
        }
      }

      if (usedWalletAmt > 0) {
        const debitPayload = {
          transactionId: `${txnId}_W`,
          customerMobile: userMob,
          totalAmount: usedWalletAmt,
          paymentMethod: 'Wallet Deduction',
          paymentStatus: 'SUCCESS',
          shopId: selectedShop ? selectedShop.id : 1
        };

        await fetch(`${API_BASE_URL}/api/payments/process`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(debitPayload),
        });

        setWalletBalance(prev => Math.max(0, Number(prev || 0) - usedWalletAmt));
        setPaymentHistory(prev => [{
          id: `${txnId}_W`,
          type: 'DEBIT',
          method: `Wallet Deduction (${savedOrder.shopName || selectedShop?.name || 'Store'})`,
          amount: usedWalletAmt,
          date: timestamp,
          status: 'Success'
        }, ...prev]);
      }

      if (remainingAmt > 0 && !methodName.toLowerCase().includes('cod')) {
        setPaymentHistory(prev => [{
          id: txnId,
          type: 'DEBIT',
          method: `${methodName} (${savedOrder.shopName || selectedShop?.name || 'Store'})`,
          amount: remainingAmt,
          date: timestamp,
          status: 'Success'
        }, ...prev]);
      }

      const finalTxnId = savedOrder.transactionId || savedOrder.txnId || txnId;

     const formattedOrder = {
        id: savedOrder.id,
        orderId: savedOrder.orderId || `#ORD-${savedOrder.id || Math.floor(1000 + Math.random() * 9000)}`,
        transactionId: savedOrder.transactionId || savedOrder.txnId || txnId, // 👈 సరిగ్గా ఇక్కడ యాడ్ చేయండి
        paymentStatus: savedOrder.paymentStatus || newOrderPayload.paymentStatus,
        type: selectedCategory || 'Food',
        shop: savedOrder.shopName || (selectedShop ? selectedShop.name : 'Store'),
        shopName: savedOrder.shopName || (selectedShop ? selectedShop.name : 'Store'),
        items: savedOrder.items || newOrderPayload.items,
        totalAmount: savedOrder.totalAmount ?? Number(rawTotalAmount || 0),
        walletUsed: usedWalletAmt,
        paidOnlineOrCod: remainingAmt,
        deliveryFee: deliveryFee,
        date: timestamp,
        customerName: currentCustomerName,
        customerMobile: userMob,
        deliveryAddress: newOrderPayload.deliveryAddress,
        paymentMethod: finalPaymentMethod,
        status: savedOrder.status || 'Pending Approval',
        deliveryOtp: savedOrder.deliveryOtp || savedOrder.delivery_otp || null,
        rating: null
      };

      setBackendOrders(prev => [formattedOrder, ...prev]);
      setSuccessReceipt(formattedOrder);
      setReceiptModalOrder(formattedOrder); // ✅ స్క్రీన్ మీద Receipt Modal ఓపెన్ అవుతుంది
      setIsPaymentScreen(false);
      setSelectedCategory(null);
      setSelectedShop(null);
      setCart([]);
      setDiscount(0);
      setPromoCode('');
      setRiderTip(0);
      setUseWalletBalance(false);

      triggerScratchCard(Number(rawTotalAmount || 0), savedOrder.orderId || savedOrder.id);
      toast.success(`✅ ఆర్డర్ విజయవంతంగా పూర్తయింది! Txn ID: ${finalTxnId}`);
    } else {
      toast.error('❌ Failed to place order in backend server.');
    }
  } catch (error) {
    toast.dismiss(loadingToast);
    console.error("Order error:", error);
    toast.error('❌ Server connection error.');
  } finally {
    setIsPlacingOrder(false); // 🔓 ఎప్పుడూ లాక్ రిలీజ్ అవుతుంది
  }
};

  const handlePayment = async (method) => {
    if (method.includes('Wallet') && walletBalance < totalAmount) {
      toast.error('❌ Insufficient Wallet Balance! Please add money.');
      return;
    }

    if (method.includes('Razorpay')) {
      const options = {
        key: "rzp_test_TTbofIebO8RB99",
        amount: totalAmount * 100,
        currency: "INR",
        name: "Foodiee Delivery App",
        description: `Order Payment for Store`,
        image: "https://api.dicebear.com/7.x/avataaars/svg?seed=Foodiee",
        handler: async function (response) {
          await processOrderCompletion('Razorpay Online');
        },
        prefill: {
          name: address.name,
          email: "user@foodiee.com",
          contact: address.mobile
        },
        theme: { color: "#fc8019" }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
      return;
    }

    await processOrderCompletion(method);
  };

 const submitRating = (orderId) => {
    setBackendOrders(backendOrders.map(o => (o.id === orderId || o.orderId === orderId) ? { ...o, rating: stars } : o));
    setRatingModal(null);
    toast.success('⭐ Thank you for your feedback!');
  };

const downloadOrderReceipt = async (orderObj) => {
    if (!orderObj) return;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const customerName = String(
      orderObj.customerName ||
      address?.name ||
      localStorage.getItem('userName') ||
      name ||
      'Customer'
    ).trim();

    const custMobile = String(
      orderObj.customerMobile ||
      address?.mobile ||
      phone ||
      localStorage.getItem('userMobile') ||
      ''
    ).trim();

    const orderNo = String(orderObj.orderId || `#ORD-${orderObj.id || ''}`).trim();
    const rawDate = orderObj.date || orderObj.orderTime || new Date().toLocaleString();
    const formattedDate = String(rawDate).includes('T')
      ? new Date(rawDate).toLocaleString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        })
      : String(rawDate);

    const orderStatus = String(orderObj.status || 'Confirmed');
    const shopName = String(orderObj.shopName || orderObj.shop || 'Foodiee Store');

    const rawAddr = String(orderObj.deliveryAddress || '');
    const cleanAddr =
      rawAddr
        .split(',')
        .map((part) => part.replace(/-\s*$/, '').trim())
        .filter((part) => part && part !== '-')
        .join(', ') || 'Ichapuram';

    const deliveryFeeVal = Number(orderObj.deliveryFee ?? 0);
    const walletUsedVal = Number(orderObj.walletUsed ?? 0);
    const discountVal = Number(discount || 0);
    const grandTotalVal = Number(orderObj.totalAmount ?? orderObj.total ?? 0);

    // Items string ni "1x MINI MEALS, 2x BIRYANI" la parse chesi table rows ga chestundi
    const rawItems = String(orderObj.items || '1x Order Item');
    const parsedItems = rawItems.split(',').map((chunk, idx) => {
      const trimmed = chunk.trim();
      const match = trimmed.match(/^(\d+)\s*[xX]\s*(.+)$/);
      if (match) {
        return {
          qty: match[1],
          itemName: match[2].trim(),
          priceText: idx === 0 ? `Rs. ${grandTotalVal.toFixed(2)}` : '-'
        };
      }
      return {
        qty: '1',
        itemName: trimmed,
        priceText: idx === 0 ? `Rs. ${grandTotalVal.toFixed(2)}` : '-'
      };
    });

    // Top Right Brand Header (FOODIEE)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(252, 128, 25); // Foodiee Orange (#fc8019)
    doc.text('FOODIEE', 195, 22, { align: 'right' });

    // Greeting with Customer Name
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Thanks for choosing Foodiee, ${customerName}! Here are your order details:`,
      15,
      36
    );

    // Left Column: Order & Shop Details
    let leftY = 48;
    doc.setFontSize(9.5);

    const drawLeftMeta = (label, val, boldVal = true) => {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(`${label} `, 15, leftY);
      const labelWidth = doc.getTextWidth(`${label} `);
      doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(val, 15 + labelWidth, leftY);
      leftY += 6;
    };

    drawLeftMeta('Order No:', orderNo, true);
    drawLeftMeta('Order placed at:', formattedDate, true);
    drawLeftMeta('Order Status:', orderStatus, true);

    leftY += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Ordered from:', 15, leftY);

    leftY += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(shopName, 15, leftY);

    leftY += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    const shopLines = doc.splitTextToSize(`${shopName}, Ichapuram`, 88);
    doc.text(shopLines, 15, leftY);

    // Right Column: Delivery To (Customer Name & Address)
    let rightY = 48;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Delivery To:', 112, rightY);

    rightY += 5.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      custMobile ? `${customerName} (${custMobile})` : customerName,
      112,
      rightY
    );

    rightY += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    const delLines = doc.splitTextToSize(cleanAddr, 83);
    doc.text(delLines, 112, rightY);

    // Items Table Header
    let y = Math.max(leftY + shopLines.length * 4.5, rightY + delLines.length * 4.5) + 12;

    doc.setFillColor(241, 245, 249);
    doc.rect(15, y, 180, 9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Item Name', 19, y + 6);
    doc.text('Quantity', 105, y + 6, { align: 'center' });
    doc.text('Price', 191, y + 6, { align: 'right' });

    y += 9;

    parsedItems.forEach((row) => {
      const wrappedName = doc.splitTextToSize(row.itemName, 78);
      const rowHeight = Math.max(9.5, wrappedName.length * 5 + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(wrappedName, 19, y + 6);
      doc.text(String(row.qty), 105, y + 6, { align: 'center' });
      doc.text(row.priceText, 191, y + 6, { align: 'right' });

      y += rowHeight;
      doc.setDrawColor(226, 232, 240);
      doc.line(15, y, 195, y);
    });

    // Summary Rows (Right Aligned)
    y += 6;
    doc.setFontSize(9.5);

    const drawSummaryLine = (label, valueStr, isDiscount = false) => {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(`${label}:`, 155, y, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(isDiscount ? 22 : 15, isDiscount ? 163 : 23, isDiscount ? 74 : 42);
      doc.text(valueStr, 191, y, { align: 'right' });
      y += 6.5;
    };

    drawSummaryLine('Delivery Charges', `Rs. ${deliveryFeeVal.toFixed(2)}`);

    if (walletUsedVal > 0) {
      drawSummaryLine('Wallet Used', `- Rs. ${walletUsedVal.toFixed(2)}`, true);
    }

    if (discountVal > 0) {
      drawSummaryLine('Discount Applied', `- Rs. ${discountVal.toFixed(2)}`, true);
    }

    // Grand Total Highlight Strip
    y += 1;
    doc.setFillColor(240, 253, 244); // Soft Emerald tint
    doc.rect(15, y, 180, 10, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(22, 163, 74);
    doc.text('Grand Total:', 155, y + 6.7, { align: 'right' });
    doc.text(`Rs. ${grandTotalVal.toFixed(2)}`, 191, y + 6.7, { align: 'right' });

    // Footer Disclaimer (Bottom of Page)
    doc.setDrawColor(226, 232, 240);
    doc.line(15, 268, 195, 268);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Disclaimer:', 15, 274);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    const disclaimerText =
      'This is an acknowledgement of Delivery/Order and not a tax invoice. Menu prices and charges are as provided by the store on Foodiee. Responsibility for applicable taxes lies with the respective store/merchant.';
    const discLines = doc.splitTextToSize(disclaimerText, 160);
    doc.text(discLines, 33, 274);

    
const safeFileName = `Foodiee_Receipt_${orderNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

    // 👇 సరిగ్గా ఇక్కడ (doc.save కంటే ముందు) ఈ బ్లాక్‌ని పేస్ట్ చేయండి
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      try {
        const dataUri = doc.output('datauristring');
        const base64Data = dataUri.split(',')[1];
        const filePathInDownloads = `Download/${safeFileName}`;

        let savedFile;
        try {
          // Try saving directly into Android File Manager -> Download folder
          savedFile = await Filesystem.writeFile({
            path: filePathInDownloads,
            data: base64Data,
            directory: Directory.ExternalStorage,
            recursive: true,
          });
        } catch (extErr) {
          // Fallback to Documents folder if ExternalStorage is restricted
          savedFile = await Filesystem.writeFile({
            path: safeFileName,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
          });
        }

        toast.success(`📁 Saved in File Manager: ${safeFileName}`);
        return;
      } catch (nativeErr) {
        console.error('File Manager PDF save error:', nativeErr);
        toast.error('❌ Could not save PDF to File Manager.');
        return;
      }
    }

    // 🌐 Web Browser fallback మాత్రమే ఇక్కడ రన్ అవుతుంది
    doc.save(safeFileName);
    toast.success(`📄 PDF Receipt downloaded: ${safeFileName}`);
  };
  const toggleFavorite = (shop) => {
    if (favorites.some(f => f.id === shop.id)) {
      setFavorites(favorites.filter(f => f.id !== shop.id));
      toast.success(`Removed ${shop.name} from Favorites`);
    } else {
      setFavorites([...favorites, shop]);
      toast.success(`Added ${shop.name} to Favorites ❤️`);
    }
  };

  const dynamicShops = allShops
    .filter(shop => {
      const rawCat = shop.category || shop.shopCategory || shop.type || '';
      const shopCat = rawCat.toUpperCase();
      const targetCat = (selectedCategory || '').toUpperCase();

      if (searchQuery && searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase();
        const shopNameMatch = (shop.shopName || shop.name || '').toLowerCase().includes(query);
        const shopCatMatch = shopCat.toLowerCase().includes(query);
        
        const shopItems = backendFoodItems.filter(item =>
          String(item.restaurantId) === String(shop.id) || 
          String(item.shopId) === String(shop.id) || 
          String(item.shop_id) === String(shop.id)
        );
        const itemMatch = shopItems.some(i => (i.itemName || i.name || '').toLowerCase().includes(query));

        return shopNameMatch || shopCatMatch || itemMatch;
      }

      if (!targetCat || targetCat === 'ALL') return true;

      if (targetCat.includes('SWEET') || targetCat.includes('SNACK')) {
        return shopCat.includes('SWEET') || shopCat.includes('SNACK') || (shop.shopName || shop.name || '').toUpperCase().includes('SWEET') || (shop.shopName || shop.name || '').toUpperCase().includes('SNACK');
      }
      if (targetCat.includes('GROCERY')) {
        return shopCat.includes('GROCERY') || shopCat.includes('STORE') || shopCat.includes('SUPERMARKET') || (shop.shopName || shop.name || '').toUpperCase().includes('GROCERY');
      }
      if (targetCat.includes('FOOD')) {
        return shopCat.includes('FOOD') || shopCat.includes('TIFFIN') || shopCat.includes('MEAL') || shopCat.includes('HOTEL') || shopCat.includes('RESTAURANT') || !shopCat;
      }
      
      return shopCat.includes(targetCat) || targetCat.includes(shopCat);
    })
    .filter(shop => {
      if (quickFilter.includes('Trending')) return (parseFloat(shop.rating) || 4.8) >= 4.8;
      if (quickFilter.includes('Fast Delivery')) return true;
      if (quickFilter.includes('Top Rated')) return (parseFloat(shop.rating) || 4.8) >= 4.7;
      return true;
    })
    .map(shop => {
      const shopItems = backendFoodItems.filter(item =>
        String(item.restaurantId) === String(shop.id) || 
        String(item.shopId) === String(shop.id) || 
        String(item.shop_id) === String(shop.id)
      );

      const categoriesMap = {};
      shopItems.forEach(item => {
        const cat = item.category || 'General Items';
        if (!categoriesMap[cat]) categoriesMap[cat] = [];
        categoriesMap[cat].push(item);
      });

     return {
        id: shop.id,
        name: shop.shopName || shop.name || 'Local Store', 
        imageUrl: (shop.imageUrl && shop.imageUrl.trim() !== '') ? shop.imageUrl : 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5',
        additionalImages: shop.additionalImages || [],
        rating: shop.rating ? `${shop.rating} ⭐` : '4.8 ⭐',
        time: shop.deliveryTime || '15 mins',
        category: shop.category || shop.shopCategory || 'Store',
        address: shop.address || 'Main Road, Ichapuram',
        lat: Number(shop.latitude ?? shop.lat ?? 18.5793),
        lng: Number(shop.longitude ?? shop.lng ?? 84.4452),
        shopOpen: shop.shopOpen === true || shop.isOpen === true || shop.shop_open === true || shop.status === 'Open & Accepting Orders',
        categories: categoriesMap,
        items: shopItems
      };
    });

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-0 sm:p-4 font-sans">
      <div className="w-full max-w-[420px] h-[100dvh] sm:h-[840px] bg-slate-900 sm:rounded-[3rem] sm:shadow-2xl sm:border-[8px] sm:border-slate-800 flex flex-col relative overflow-hidden text-gray-900 dark:text-white [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"> <Toaster />

        {promoPopup && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-500/60 w-full max-w-xs rounded-[36px] p-6 text-white text-center space-y-4 shadow-2xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-[#fc8019]/20 rounded-full blur-2xl"></div>
              
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-[#fc8019] to-amber-400 text-slate-950 flex items-center justify-center text-2xl font-black shadow-lg">
                🎁
              </div>

              <div className="space-y-1">
                <span className="bg-amber-500/20 text-amber-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">Special Offer</span>
                <h3 className="text-lg font-black text-white mt-1">New Coupon Unlocked!</h3>
                <p className="text-xs text-slate-300 font-bold bg-slate-800 p-2 rounded-xl border border-slate-700">
                  Code: <span className="text-amber-400">{promoPopup.code}</span> ({promoPopup.discount})
                </p>
              </div>

              <p className="text-[11px] text-slate-400">This offer has been automatically saved to your Notifications and Checkout panel.</p>

              <button 
                onClick={() => {
                  setPromoCode(promoPopup.code);
                  setPromoPopup(null);
                  toast.success(`✓ Code ${promoPopup.code} applied!`);
                }} 
                className="w-full bg-[#fc8019] hover:bg-amber-400 text-slate-950 py-3.5 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition"
              >
                Apply Code Now 🚀
              </button>

              <button 
                onClick={() => setPromoPopup(null)} 
                className="text-[11px] text-slate-400 hover:text-white font-bold underline cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        )}

        {isWalletHistoryOpen && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-slate-900 border border-amber-500/50 w-full max-w-sm rounded-[32px] p-5 text-white space-y-4 shadow-2xl overflow-y-auto max-h-[85vh]">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💳</span>
                  <h3 className="text-sm font-black text-amber-400">Payment & Wallet History</h3>
                </div>
                <button onClick={() => setIsWalletHistoryOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <XCircle size={22} />
                </button>
              </div>

              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
                {paymentHistory.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-10">No payment or transaction records found.</p>
                ) : (
                  paymentHistory.map((pay, i) => (
                    <div key={i} className="bg-slate-800/80 border border-slate-700/70 p-3.5 rounded-2xl flex justify-between items-center text-xs">
                      <div className="space-y-0.5">
                        <p className="font-black text-white">{pay.method}</p>
                        <p className="text-[10px] text-slate-400">{pay.date} • ID: {pay.id}</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-black text-sm ${pay.type === 'CREDIT' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {pay.type === 'CREDIT' ? `+₹${pay.amount}` : `-₹${pay.amount}`}
                        </p>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-md ${pay.type === 'CREDIT' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                          {pay.status || 'Success'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button 
                onClick={() => setIsWalletHistoryOpen(false)} 
                className="w-full bg-[#fc8019] hover:bg-[#e07015] text-slate-950 py-3 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition"
              >
                Close History
              </button>
            </div>
          </div>
        )}

        {isEditProfileModalOpen && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-slate-900 border border-amber-500/50 w-full max-w-sm rounded-[32px] p-6 text-white space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <h3 className="text-sm font-black text-amber-400">Edit Name & Address</h3>
                <button onClick={() => setIsEditProfileModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                  <XCircle size={22} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Customer Name</label>
                  <input 
                    type="text" 
                    value={editProfileName} 
                    onChange={async (e) => {
                      const newName = e.target.value;
                      setEditProfileName(newName);
                      setAddress(prev => ({ ...prev, name: newName }));
                      localStorage.setItem('userName', newName);
                      try {
                        await fetch(`${API_BASE_URL}/api/user/update-profile`, {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ mobile: address.mobile || phone, name: newName })
                        });
                      } catch (err) {
                        console.error("Failed to sync profile name update with backend", err);
                      }
                    }} 
                    className="w-full bg-slate-800 border border-slate-700 p-3 rounded-2xl text-xs font-bold text-white outline-none" 
                    placeholder="Enter your name" 
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Street / Area Address</label>
                  <input 
                    type="text" 
                    value={address.street || ''} 
                    onChange={(e) => setAddress({...address, street: e.target.value})} 
                    className="w-full bg-slate-800 border border-slate-700 p-3 rounded-2xl text-xs font-bold text-white outline-none" 
                    placeholder="Enter street/area" 
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">Landmark</label>
                  <input 
                    type="text" 
                    value={address.landmark || ''} 
                    onChange={(e) => setAddress({...address, landmark: e.target.value})} 
                    className="w-full bg-slate-800 border border-slate-700 p-3 rounded-2xl text-xs font-bold text-white outline-none" 
                    placeholder="Enter landmark" 
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-extrabold text-slate-400 uppercase mb-1">District</label>
                  <input 
                    type="text" 
                    value={address.district || ''} 
                    onChange={(e) => setAddress({...address, district: e.target.value})} 
                    className="w-full bg-slate-800 border border-slate-700 p-3 rounded-2xl text-xs font-bold text-white outline-none" 
                    placeholder="Enter district" 
                  />
                </div>
              </div>

              <button 
                onClick={async () => {
                  setAddress(prev => ({ ...prev, name: editProfileName }));
                  localStorage.setItem('userName', editProfileName);
                  try {
                    await fetch(`${API_BASE_URL}/api/user/update-profile`, {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ mobile: address.mobile || phone, name: editProfileName })
                    });
                  } catch (err) {
                    console.error("Failed to sync profile update with database", err);
                  }
                  setIsEditProfileModalOpen(false);
                  toast.success('✓ Profile name & address updated successfully!');
                }} 
                className="w-full bg-[#fc8019] hover:bg-[#e07015] text-slate-950 py-3.5 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition mt-2"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}

        {activeScratchCard && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-2 border-amber-500/60 w-full max-w-xs rounded-[36px] p-6 text-white text-center space-y-4 shadow-2xl relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-amber-500/25 rounded-full blur-2xl"></div>
              
              <div className="space-y-1">
                <span className="bg-amber-500/20 text-amber-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">* Scratch Card Hub</span>
                <h3 className="text-lg font-black text-white mt-1">Scratch to Reveal! 🎁</h3>
                <p className="text-[11px] text-slate-400">Use your finger or mouse to scratch the card below</p>
              </div>

              <div className="relative w-64 h-36 mx-auto rounded-3xl overflow-hidden border-2 border-amber-500/50 bg-slate-950 flex items-center justify-center shadow-inner">
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-emerald-900 to-slate-950">
                  <span className="text-[10px] uppercase font-bold text-emerald-300">Reward Unlocked</span>
                  <span className="text-4xl font-black text-emerald-400">₹{activeScratchCard.amount}</span>
                  <span className="text-[9px] text-slate-400 mt-0.5">Added instantly to wallet</span>
                </div>

                {scratchProgress < 60 && !activeScratchCard.isScratched ? (
                  <canvas
                    ref={canvasRef}
                    width={256}
                    height={144}
                    onMouseDown={startScratch}
                    onMouseUp={stopScratch}
                    onMouseMove={scratch}
                    onTouchStart={startScratch}
                    onTouchEnd={stopScratch}
                    onTouchMove={scratch}
                    className="absolute inset-0 cursor-crosshair touch-none rounded-3xl"
                    style={{ background: 'linear-gradient(135deg, #f59e0b, #fc8019, #b45309)' }}
                  />
                ) : null}
              </div>

              <div className="space-y-2 pt-1">
                <button 
                  onClick={claimScratchReward}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition"
                >
                  Claim & Add to Wallet 💰
                </button>
                <button 
                  onClick={() => {
                    setActiveScratchCard(null);
                    setScratchProgress(0);
                  }}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 py-2.5 rounded-2xl font-bold text-xs cursor-pointer transition"
                >
                  * Save for Later (Close)
                </button>
              </div>
           </div>
          </div>
        )}

        {receiptModalOrder && (
          <div className="absolute inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
            <div className="bg-slate-900 border-2 border-emerald-500/60 w-full max-w-sm rounded-[32px] p-5 text-white space-y-3.5 shadow-2xl text-xs">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
                <div>
                  <span className="bg-emerald-500/20 text-emerald-400 text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase">
                    ✓ Order Confirmed
                  </span>
                  <h3 className="text-base font-black text-white mt-1">Order Receipt</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptModalOrder(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <XCircle size={20} />
                </button>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Order ID:</span>
                  <span className="font-black text-amber-400">{receiptModalOrder.orderId || receiptModalOrder.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Shop:</span>
                  <span className="font-bold text-white truncate max-w-[175px]">{receiptModalOrder.shopName || receiptModalOrder.shop}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment:</span>
                  <span className="font-bold text-emerald-400">{receiptModalOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status:</span>
                  <span className="font-bold text-amber-300">{receiptModalOrder.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Txn ID:</span>
                  <span className="font-black text-emerald-400 truncate max-w-[180px]">
                    {receiptModalOrder.transactionId || 'N/A'}
                  </span>
                </div>
                <div className="border-t border-slate-800 pt-1.5 mt-1.5">
                  <p className="text-slate-400 text-[10px]">Items:</p>
                  <p className="text-white font-sans text-xs font-bold">{receiptModalOrder.items}</p>
                </div>
                <div className="border-t border-dashed border-slate-700 pt-2 mt-1.5 flex justify-between text-sm font-black">
                  <span className="text-white">Total Paid:</span>
                  <span className="text-emerald-400">₹{Number(receiptModalOrder.totalAmount || 0).toFixed(2)}</span>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => downloadOrderReceipt(receiptModalOrder)}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600 hover:opacity-95 text-slate-950 py-3 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Download size={14} /> Download Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptModalOrder(null)}
                  className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-2xl font-bold text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>

              <p className="text-[10px] text-slate-400 text-center pt-1">
                ⏱️ ఈ రిసీప్ట్ కొన్ని సెకన్లలో ఆటోమేటిక్‌గా క్లోజ్ అవుతుంది.
              </p>
            </div>
          </div>
        )}

        {staticQrOrder && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
            <div className="w-full max-w-sm">
              <StaticQrPayment
                orderId={staticQrOrder.id}
                amount={staticQrOrder.totalAmount}
                onSuccess={() => {
                  toast.success('✅ UTR సబ్‌మిట్ అయింది! Admin వెరిఫికేషన్ తర్వాత కన్ఫర్మ్ అవుతుంది.');
                }}
                onCancel={() => {
                  setStaticQrOrder(null);
                  setActiveTab('history');
                }}
              />
            </div>
          </div>
        )}

        {!isLoggedIn ? (
          <div className="flex flex-col flex-1 w-full h-full bg-gradient-to-br from-slate-950 via-slate-900 to-[#fc8019]/30 items-center justify-center p-6 relative overflow-hidden">
            <div className="absolute top-10 right-[-20px] w-56 h-56 bg-orange-500/20 rounded-full blur-3xl pointer-events-none animate-pulse"></div>
            <div className="absolute bottom-10 left-[-20px] w-56 h-56 bg-amber-500/15 rounded-full blur-3xl pointer-events-none"></div>

            <div className="w-full max-w-[370px] bg-slate-900/85 backdrop-blur-2xl rounded-[40px] p-8 shadow-2xl border border-white/10 space-y-6 relative z-10">
              <div className="text-center space-y-3">
                <div className="w-20 h-20 mx-auto rounded-3xl p-1 bg-gradient-to-tr from-[#fc8019] to-amber-400 shadow-xl shadow-orange-500/30 flex items-center justify-center transform hover:scale-105 transition-transform duration-300">
                  <div className="w-9 h-9 rounded-2xl overflow-hidden flex items-center justify-center bg-slate-950 shrink-0 shadow-sm">
                    <img src={logo} alt="Foodiee Logo" className="w-full h-full object-cover" />
                  </div>
                </div>
                
                <div className="space-y-1">
                  <h2 className="text-3xl font-black tracking-tight bg-gradient-to-r from-white via-slate-200 to-amber-400 bg-clip-text text-transparent">
                    {authMode === 'login' ? 'Login' : authMode === 'register' ? 'Register' : 'Reset Password'}
                  </h2>
                  <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                    Ichapuram's Fast Delivery Ecosystem
                  </p>
                </div>
              </div>

              {authMode === 'login' && (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ mobile: phone, password, role: 'customer' })
                    });
                    const responseData = await res.json();
                    
                    if (res.ok) {
                      const userData = responseData.data || responseData;
                      const userMobileNum = userData.mobile || phone;

                      // 🌟 1. ముందస్తుగా ఉన్న పాత యూజర్ సెషన్ లేదా లోకల్ స్టోరేజ్ క్లియర్ చేయడం
                      localStorage.clear();
                      localStorage.setItem('foodiee_app_installed', 'true');

                      const fetchedName = userData.name && userData.name.trim() !== '' ? userData.name : 'User';
                      
                      // 🌟 2. కొత్త యూజర్ మొబైల్ మరియు పేరు సెట్ చేయడం
                      localStorage.setItem('userMobile', userMobileNum);
                      localStorage.setItem('userName', fetchedName);
                      setAddress(prev => ({ ...prev, name: fetchedName, mobile: userMobileNum }));

                      // 🌟 3. నేటివ్ / వెబ్ పుష్ నోటిఫికేషన్ FCM టోకెన్‌ని కొత్త నంబర్‌తో డేటాబేస్‌కి సింక్ చేయడం
                      try {
                        if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
                          const permResult = await PushNotifications.checkPermissions();
                          if (permResult.receive === 'granted') {
                            await PushNotifications.register();
                          }
                        }
                        
                        // బ్యాక్‌ఎండ్ సర్వర్‌కి FCM టోకెన్ అప్‌డేట్ చేయుటకు API కాల్
                        await fetch(`${API_BASE_URL}/api/customers/update-fcm-token`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ 
                            mobile: userMobileNum, 
                            fcmToken: localStorage.getItem('fcm_token') || 'active_token_' + userMobileNum 
                          })
                        });
                      } catch (e) {
                        console.log("FCM token sync warning during login:", e);
                      }

                      // 🌟 4. వాలెట్ బ్యాలెన్స్ మరియు హిస్టరీ లోడ్ చేయడం
                      const previousBalance = userData.walletBalance !== undefined ? parseFloat(userData.walletBalance) : 0.00;
                      localStorage.setItem(`foodiee_wallet_balance_${userMobileNum}`, previousBalance);
                      setWalletBalance(previousBalance);

                      if (userData.paymentHistory) {
                          localStorage.setItem(`foodiee_payment_history_${userMobileNum}`, JSON.stringify(userData.paymentHistory));
                          setPaymentHistory(userData.paymentHistory);
                      } else {
                          setPaymentHistory([]);
                      }

                      if (userData.scratchCards) {
                          localStorage.setItem(`foodiee_saved_scratch_cards_${userMobileNum}`, JSON.stringify(userData.scratchCards));
                          setScratchCards(userData.scratchCards);
                      } else {
                          const savedCards = localStorage.getItem(`foodiee_saved_scratch_cards_${userMobileNum}`);
                          setScratchCards(savedCards ? JSON.parse(savedCards) : []);
                      }

                      // 🌟 5. కొత్త యూజర్ యొక్క ఆర్డర్ హిస్టరీ ఫెచ్ చేయడం
                      const orderRes = await fetch(`${API_BASE_URL}/api/orders/customer/${userMobileNum}`);
                      if (orderRes.ok) {
                          const orderData = await orderRes.json();
                          setBackendOrders(orderData);
                      } else {
                          setBackendOrders([]);
                      }

                      setAddress(prev => ({ ...prev, name: fetchedName, mobile: userMobileNum }));
                      setIsLoggedIn(true);
                      toast.success(`🎉 Welcome back, ${fetchedName}!`);
                    } else {
                      toast.error(responseData.error || '❌ Mobile number and Password do not match! Cannot login.');
                    }
                  } catch (err) {
                      toast.error('❌ Network error during login');
                  }
                }} className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">Mobile Number</label>
                    <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-700 px-4 py-3.5 rounded-2xl">
                      <Phone size={14} className="text-[#fc8019]" />
                      <input 
                        type="tel" 
                        maxLength="10" 
                        value={phone} 
                        onChange={(e) => setPhone(e.target.value)} 
                        placeholder="10-digit mobile number" 
                        className="bg-transparent border-none outline-none text-xs w-full font-bold text-white placeholder:text-slate-500" 
                        required 
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">Password</label>
                    <div className="flex items-center gap-3 bg-slate-950/60 border border-slate-700 px-4 py-3.5 rounded-2xl">
                      <Lock size={14} className="text-[#fc8019]" />
                      <input 
                        type="password" 
                        value={password} 
                        onChange={(e) => setPassword(e.target.value)} 
                        placeholder="Enter password" 
                        className="bg-transparent border-none outline-none text-xs w-full font-bold text-white placeholder:text-slate-500" 
                        required 
                      />
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className="w-full bg-gradient-to-r from-[#fc8019] via-amber-500 to-yellow-400 text-slate-950 py-4 rounded-2xl font-black text-xs shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Login to Foodiee</span>
                    <ArrowRight size={16} />
                  </button>

                  <div className="flex justify-between items-center pt-2 text-[11px] font-bold">
                    <span onClick={() => setAuthMode('forgot')} className="text-blue-400 underline cursor-pointer hover:text-blue-300">
                      Forgot Password?
                    </span>
                    <span onClick={() => setAuthMode('register')} className="text-emerald-400 underline cursor-pointer hover:text-emerald-300">
                      Register New User
                    </span>
                  </div>
                </form>
              )}

              {authMode === 'register' && (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  
                  const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{6,}$/;
                  if (!pwdRegex.test(password)) {
                    toast.error('❌ Password must be at least 6 characters long and contain letters, numbers, and special characters!');
                    return;
                  }

                  try {
                    const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ 
                        mobile: phone, 
                        name: name.trim(), 
                        fullName: name.trim(), 
                        password: password, 
                        role: 'Customer', 
                        walletBalance: 0.00, 
                        paymentHistory: [], 
                        scratchCards: [] 
                      })
                    });
                    const data = await res.json();
                    if (res.ok) {
                      localStorage.setItem('userName', name.trim());
                      localStorage.setItem('foodiee_wallet_balance', '0.00');
                      setWalletBalance(0.00);

                      localStorage.setItem('foodiee_payment_history', JSON.stringify([]));
                      setPaymentHistory([]);

                      localStorage.setItem('foodiee_saved_scratch_cards', JSON.stringify([]));
                      setScratchCards([]);

                      setBackendOrders([]);

                      localStorage.removeItem('foodiee_active_address');
                      localStorage.removeItem('foodiee_multiple_addresses');
                      setSavedAddresses([]);
                      setAddress({
                        name: name.trim(),
                        mobile: phone,
                        houseNo: '',
                        street: '',
                        landmark: '',
                        district: '',
                        state: '',
                        pincode: '',
                        latitude: '',
                        longitude: ''
                      });

                      toast.success('✓ Registration successful! Please login.');
                      setAuthMode('login');
                    } else {
                      toast.error(data.error || 'Registration failed');
                    }
                  } catch (err) {
                    toast.error('❌ Network error during registration');
                  }
                }} className="space-y-3">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">Full Name</label>
                    <input 
                      type="text" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)} 
                      placeholder="Enter your name" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-xs font-bold text-white outline-none" 
                      required 
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">Mobile Number</label>
                    <input 
                      type="tel" 
                      maxLength="10" 
                      value={phone} 
                      onChange={(e) => setPhone(e.target.value)} 
                      placeholder="10-digit mobile number" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-xs font-bold text-white outline-none" 
                      required 
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">Create Password (Min 6, Letters, Numbers, Special)</label>
                    <input 
                      type="password" 
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)} 
                      placeholder="e.g. Pass@123" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-xs font-bold text-white outline-none" 
                      required 
                    />
                  </div>

                  <button 
                    type="submit" 
                    className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white py-3.5 rounded-2xl font-black text-xs shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 cursor-pointer mt-2"
                  >
                    <span>Register Account</span>
                    <CheckCircle2 size={16} />
                  </button>

                  <div className="text-center pt-2">
                    <span onClick={() => setAuthMode('login')} className="text-[11px] text-slate-400 underline cursor-pointer font-bold hover:text-white">
                      Already have an account? Login
                    </span>
                  </div>
                </form>
              )}

              {authMode === 'forgot' && (
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{6,}$/;
                  if (!pwdRegex.test(newPassword)) {
                    toast.error('❌ Password must be at least 6 characters long and contain letters, numbers, and special characters!');
                    return;
                  }

                  try {
                    const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ 
                        mobile: phone, 
                        otp: enteredPin, 
                        newPassword: newPassword, 
                        role: 'customer' 
                      })
                    });
                    const data = await res.json();
                    if (res.ok) {
                      toast.success('✓ Password updated successfully!');
                      setAuthMode('login');
                      setEnteredPin('');
                      setNewPassword('');
                    } else {
                      toast.error(data.error || 'Failed to reset password');
                    }
                  } catch (err) {
                    toast.error('❌ Network error during password reset');
                  }
                }} className="space-y-4">
                  
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">1. Registered Mobile Number</label>
                    <input 
                      type="tel" 
                      maxLength="10" 
                      value={phone} 
                      onChange={(e) => setPhone(e.target.value)} 
                      placeholder="10-digit mobile number" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-xs font-bold text-white outline-none" 
                      required 
                    />
                  </div>

                  <div>
                    <button 
                      type="button" 
                      onClick={async () => {
                        if (!phone || phone.length !== 10) {
                          toast.error('❌ Please enter a valid 10-digit mobile number first');
                          return;
                        }
                        try {
                          const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ mobile: phone, role: 'customer' })
                          });
                          const data = await res.json();
                          if (res.ok) {
                            toast.success('✓ 4-digit PIN sent to WhatsApp!');
                            if (data.whatsappRedirectUrl) {
                              window.open(data.whatsappRedirectUrl, '_blank');
                            }
                          } else {
                            toast.error(data.error || 'Mobile number not found');
                          }
                        } catch (err) {
                          toast.error('❌ Network error while sending PIN');
                        }
                      }}
                      className="w-full bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/40 py-2.5 rounded-xl font-black text-xs shadow cursor-pointer transition"
                    >
                      2. Send OTP / Get WhatsApp PIN 💬
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">3. Enter 4-Digit PIN</label>
                    <input 
                      type="text" 
                      maxLength="4" 
                      value={enteredPin || ''} 
                      onChange={(e) => setEnteredPin(e.target.value.replace(/\D/g, ''))} 
                      placeholder="1234" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-center text-base font-black text-amber-400 tracking-[0.4em] outline-none" 
                      required 
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-amber-400 uppercase tracking-widest pl-1">4. New Password</label>
                    <input 
                      type="password" 
                      value={newPassword} 
                      onChange={(e) => setNewPassword(e.target.value)} 
                      placeholder="e.g. NewPass@123" 
                      className="w-full bg-slate-950/60 border border-slate-700 px-4 py-3 rounded-2xl text-xs font-bold text-white outline-none" 
                      required 
                    />
                  </div>

                  <button 
                    type="submit" 
                    className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 py-3.5 rounded-2xl font-black text-xs shadow-xl cursor-pointer"
                  >
                    5. Submit & Update Password 🔒
                  </button>

                  <div className="text-center pt-1">
                    <span onClick={() => setAuthMode('login')} className="text-[11px] text-slate-400 underline cursor-pointer font-bold hover:text-white">
                      Back to Login
                    </span>
                  </div>
                </form>
              )}

            </div>
          </div>
        ) : (
          <div className={`flex flex-col flex-1 w-full h-full font-sans relative overflow-hidden transition-colors duration-500 ${
            darkMode ? 'bg-slate-900 text-white' : 'bg-gradient-to-br from-slate-50 via-gray-100 to-orange-50/40 text-gray-900'
          }`}>

          <header className={`${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} backdrop-blur-md border-b px-3.5 py-3 shrink-0 shadow-sm z-30 space-y-2.5 relative`}>
              
              {/* 1. Top Row: Logo, Foodiee Name & Address Dropdown Toggle */}
              <div className="flex items-center justify-between gap-2">
                
                {/* 📍 Logo, Foodiee Name & Clickable Address Dropdown Button */}
                <div className="relative">
                  <button 
                    onClick={() => setIsAddressDropdownOpen(!isAddressDropdownOpen)} 
                    className="flex items-center gap-2 text-left cursor-pointer group max-w-[220px]"
                  >
                    <div className="w-9 h-9 rounded-2xl overflow-hidden flex items-center justify-center bg-slate-950 shrink-0 shadow-sm">
                      <img src={logo} alt="Foodiee Logo" className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0">
                      {/* Foodiee Brand Name */}
                      <h1 className="text-sm font-black tracking-wider bg-gradient-to-r from-[#fc8019] via-amber-500 to-yellow-400 bg-clip-text text-transparent drop-shadow-sm leading-tight">
                        Foodiee
                      </h1>
                      
                      {/* Address with Toggle Arrow */}
                      <div className="flex items-center gap-1 mt-[-2px]">
                        <p className="text-[10px] font-bold truncate text-gray-600 dark:text-gray-300">
                          {address.street ? `${address.houseNo ? address.houseNo + ', ' : ''}${address.street}` : 'Select Address 📍'}
                        </p>
                        <span className={`text-[9px] text-gray-400 shrink-0 transition-transform duration-300 ${isAddressDropdownOpen ? 'rotate-180' : ''}`}>▼</span>
                      </div>
                    </div>
                  </button>

                  {/* 🌟 Address Dropdown List (Blinkit / Zomato Style Popup) */}
                  {isAddressDropdownOpen && (
                    <div className={`absolute top-full left-0 mt-2 w-72 rounded-2xl shadow-2xl border p-3 z-50 backdrop-blur-xl ${darkMode ? 'bg-slate-900/95 border-slate-700 text-white' : 'bg-white/95 border-gray-200 text-slate-900'} animate-in fade-in slide-in-from-top-2 duration-200`}>
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-200 dark:border-slate-800">
                        <span className="text-xs font-black text-[#fc8019]">Choose Delivery Address</span>
                        <button 
                          onClick={() => { setIsAddressDropdownOpen(false); setActiveTab('address'); }}
                          className="text-[10px] font-bold text-amber-500 hover:underline"
                        >
                          + Add New
                        </button>
                      </div>

                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {savedAddresses.length > 0 ? (
                          savedAddresses.map((addr, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setAddress(addr);
                                localStorage.setItem('foodiee_active_address', JSON.stringify(addr));
                                setIsAddressDropdownOpen(false);
                                toast.success('📍 Delivery address updated!');
                              }}
                              className={`w-full text-left p-2 rounded-xl text-xs transition flex items-start gap-2 ${address.street === addr.street ? 'bg-orange-500/10 border border-orange-500/30 font-bold text-[#fc8019]' : 'hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-gray-300'}`}
                            >
                              <span className="text-sm">📍</span>
                              <div className="truncate">
                                <p className="font-black uppercase text-[10px] text-amber-500">{addr.type || 'HOME'}</p>
                                <p className="truncate text-[11px]">{addr.houseNo ? addr.houseNo + ', ' : ''}{addr.street}</p>
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="text-center py-3 text-xs text-gray-400">
                            No saved addresses found. Click "+ Add New" to create one.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 💰 Wallet, Day/Night Toggle & Menu Icons (Right Side) */}
                <div className="flex items-center gap-1.5 shrink-0">
                  
                  {/* Day / Night Mode Toggle */}
                  <button
                    onClick={() => setDarkMode(!darkMode)}
                    className={`px-2 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1 border shadow-sm transition ${darkMode ? 'bg-amber-500 text-slate-900 border-amber-400' : 'bg-slate-900 text-amber-400 border-slate-800'}`}
                  >
                    {darkMode ? <Sun size={13} /> : <Moon size={13} />}
                    <span>{darkMode ? 'Day' : 'Night'}</span>
                  </button>

                  {/* Wallet Badge */}
                  <button 
                    onClick={() => setActiveTab('wallet')} 
                    className="bg-orange-50 dark:bg-slate-800 border border-orange-200 dark:border-slate-700 px-2.5 py-1.5 rounded-full text-[11px] font-black text-[#fc8019] flex items-center gap-1 shadow-sm cursor-pointer"
                  >
                    <Wallet size={12} />
                    <span>₹{walletBalance.toFixed(0)}</span>
                  </button>

                  {/* Menu / Drawer Icon */}
                  <button 
                    onClick={() => setIsDrawerOpen(true)} 
                    className="p-2 rounded-xl bg-gray-100 dark:bg-slate-800 text-gray-800 dark:text-gray-200 cursor-pointer"
                  >
                    <Menu size={16} />
                  </button>

                </div>
              </div>

              {/* 2. Search Bar */}
              <div className="relative">
                <div className={`flex items-center px-3.5 py-2.5 rounded-2xl gap-2 border ${darkMode ? 'bg-slate-800/90 border-slate-700 text-white' : 'bg-gray-100 border-gray-200 text-gray-800'} focus-within:border-[#fc8019]`}>
                  <Search size={15} className="text-gray-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search 'biryani', 'groceries'..."
                    className="bg-transparent text-xs w-full outline-none font-bold placeholder:text-gray-400"
                  />
                  <button onClick={() => toast.success('🎤 Voice search listening...')} className="text-gray-400 hover:text-[#fc8019]">
                    <Mic size={15} />
                  </button>
                </div>
              </div>
            </header>

            {showNotificationModal && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                <div className={`${darkMode ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'} w-full max-w-xs p-5 rounded-3xl shadow-2xl space-y-4 text-xs`}>
                  <div className="flex justify-between items-center border-b pb-2">
                    <span className="font-black text-sm flex items-center gap-1.5"><Bell size={15} className="text-[#fc8019]" /> Notifications</span>
                    <button onClick={() => { setShowNotificationModal(false); setNotifications(notifications.map(n => ({ ...n, unread: false }))); }} className="font-bold text-gray-400">✕</button>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {notifications.map((notif) => (
                      <div key={notif.id} className={`p-3 rounded-2xl border ${darkMode ? 'bg-slate-700 border-slate-600' : 'bg-orange-50/50 border-orange-100'} space-y-1`}>
                        <div className="flex justify-between font-bold text-[#fc8019]">
                          <span>{notif.title}</span>
                          <span className="text-[9px] text-gray-400">{notif.time}</span>
                        </div>
                        <p className="text-[11px] text-gray-600 dark:text-gray-300">{notif.desc}</p>
                      </div>
                    ))}
                  </div>

                  <button onClick={() => { setShowNotificationModal(false); setNotifications(notifications.map(n => ({ ...n, unread: false }))); }} className="w-full bg-[#fc8019] text-white py-2.5 rounded-xl font-black">
                    Close
                  </button>
                </div>
              </div>
            )}

            {isDrawerOpen && (
              <div className="absolute inset-0 z-50 flex justify-end">
                <div className={`${darkMode ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'} w-64 h-full shadow-2xl p-4 flex flex-col justify-between space-y-4 animate-fadeIn`}>
                  <div className="space-y-4 flex-1 overflow-y-auto">
                    <div className="flex justify-between items-center border-b border-gray-200 dark:border-slate-700 pb-3">
                      <div className="flex items-center gap-2">
                        <img src={userPhoto} alt="Profile" className="w-9 h-9 rounded-full border border-[#fc8019] object-cover" />
                        <div>
                          <h3 className="text-xs font-black">{address.name || localStorage.getItem('userName') || 'User'}</h3>
                          <p className="text-[10px] text-gray-400">{address.mobile || phone || localStorage.getItem('userMobile')}</p>
                        </div>
                      </div>
                      <button onClick={() => setIsDrawerOpen(false)} className="text-xs font-bold text-gray-400">✕</button>
                    </div>

                    <div className="space-y-1 text-xs font-bold">
                      <label className="flex items-center gap-2 p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer">
                        <Camera size={15} className="text-[#fc8019]" />
                        <span>Upload photo</span>
                        <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                      </label>
                      <button onClick={() => { setActiveTab('wallet'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <Wallet size={15} className="text-[#fc8019]" /> My Wallet (₹{walletBalance.toFixed(2)})
                      </button>
                      <button onClick={() => { setActiveTab('favorites'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <Heart size={15} className="text-[#fc8019]" /> Favorites
                      </button>
                      <button onClick={() => { setActiveTab('history'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <Clock size={15} className="text-[#fc8019]" /> Order History
                      </button>
                      <button onClick={() => { setActiveTab('offers'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <Gift size={15} className="text-[#fc8019]" /> Offers & Rewards 
                      </button>
                      <button onClick={() => { setActiveTab('address'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <MapPin size={15} className="text-[#fc8019]" /> Saved Address
                      </button>
                      <button onClick={() => { setActiveTab('profile'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <User size={15} className="text-[#fc8019]" /> Payment Details & Profile
                      </button>
                      <button onClick={() => { setIsSupportChatOpen(true); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2">
                        <MessageCircle size={15} className="text-[#fc8019]" /> Live Support Chat
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 pb-6 shrink-0 border-t border-gray-200 dark:border-slate-700 mt-auto">
    <button 
      onClick={() => { 
        localStorage.removeItem('userMobile'); 
        localStorage.removeItem('userName'); 
        localStorage.removeItem('foodiee_wallet_balance');
        localStorage.removeItem('foodiee_payment_history');
        localStorage.removeItem('foodiee_saved_scratch_cards');
        localStorage.removeItem('foodiee_active_address');
        localStorage.removeItem('foodiee_multiple_addresses');
        localStorage.removeItem('foodiee_seen_promos');
        
        // 👇 యాప్ అన్‌ఇన్‌స్టాల్ లాజిక్ కోసం ఇది చాలా ముఖ్యం
        localStorage.setItem('foodiee_app_installed', 'true');
        
        setIsLoggedIn(false); 
        setPhone('');
        setPassword('');
        setIsDrawerOpen(false);
        toast.success('✓ Logged out successfully');
      }} 
      className="w-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 py-3.5 rounded-2xl font-black text-xs shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
    >
      <LogOut size={12} /> Logout from Foodiee
    </button>
</div>
                </div>
                <div className="flex-1 bg-black/40" onClick={() => setIsDrawerOpen(false)}></div>
              </div>
            )}

            {ratingModal && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className={`${darkMode ? 'bg-slate-800 text-white' : 'bg-white text-gray-900'} w-full max-w-xs p-4 rounded-3xl shadow-2xl space-y-3 text-xs`}>
                  <h3 className="font-black text-center text-sm">Rate Order</h3>
                  <div className="flex justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button key={s} onClick={() => setStars(s)} className={`text-xl ${s <= stars ? 'text-amber-400' : 'text-gray-300'}`}>★</button>
                    ))}
                  </div>
                  <textarea
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Write a review..."
                    className={`w-full border p-2 rounded-xl outline-none text-xs ${darkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                  />
                  <div className="flex gap-2">
                    <button onClick={() => setRatingModal(null)} className="flex-1 bg-gray-200 dark:bg-slate-700 py-2 rounded-xl font-bold">Cancel</button>
                    <button onClick={() => submitRating(ratingModal)} className="flex-1 bg-[#fc8019] text-white py-2 rounded-xl font-bold">Submit</button>
                  </div>
                </div>
              </div>
            )}

            {isAddMoneyModalOpen && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
                <div className="bg-slate-900 border border-amber-500/50 w-full max-w-sm rounded-3xl p-6 text-white space-y-4 shadow-2xl overflow-y-auto max-h-[90vh]">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-black text-amber-400">Add Money to Wallet</h3>
                    <button onClick={() => setIsAddMoneyModalOpen(false)} className="text-slate-400"><XCircle size={20} /></button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Enter Custom Amount (₹)</label>
                    <input 
                      type="number" 
                      value={addAmountInput} 
                      onChange={(e) => setAddAmountInput(e.target.value)} 
                      placeholder="Enter amount (e.g. 100)" 
                      className="w-full bg-slate-800 border border-slate-700 p-3 rounded-xl text-sm font-black text-white outline-none" 
                    />
                  </div>

                  <button 
                    onClick={handleRazorpayPayment} 
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white py-3.5 rounded-2xl font-black text-xs shadow-lg flex items-center justify-center gap-2"
                  >
                    <span>💳 Pay Securely with Razorpay</span>
                  </button>

                 <div className="space-y-3 pt-3 border-t border-slate-800 text-center">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Scan & Pay via Any UPI App (PhonePe / GPay / Paytm)</p>
            
            {addAmountInput && parseFloat(addAmountInput) > 0 ? (
              <div className="bg-white p-4 rounded-3xl inline-block shadow-2xl mx-auto border-2 border-amber-500">
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=upi://pay?pa=nbommali52@ybl&pn=FoodieeApp&am=${addAmountInput}&cu=INR`} 
                  alt="UPI QR Code" 
                  className="w-44 h-44 mx-auto rounded-xl"
                />
                <div className="mt-2 space-y-0.5">
                  <p className="text-xs font-black text-slate-950">Scan & pay</p>
                  <p className="text-sm font-black text-emerald-600">Pay ₹{addAmountInput}</p>
                </div>
              </div>
            ) : (
              <div className="bg-slate-800/60 p-4 rounded-2xl border border-slate-700">
                <p className="text-xs text-slate-400 font-bold">ముందు పైన అమౌంట్ ఎంటర్ చేయండి, తరువాత ఆటోమేటిక్‌గా QR కోడ్ జనరేట్ అవుతుంది.</p>
              </div>
            )}
          </div>
                </div>
              </div>
            )}

            {isSupportChatOpen && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
                <div className="bg-slate-900 border border-slate-700 w-full max-w-sm h-[520px] rounded-[32px] overflow-hidden flex flex-col shadow-2xl relative">
                  <div className="bg-[#075e54] p-4 text-white flex justify-between items-center shadow-md">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-white font-black text-sm">💬</div>
                      <div>
                        <h3 className="font-black text-xs uppercase tracking-wide">Foodiee WhatsApp Support</h3>
                        <p className="text-[9px] text-emerald-200">Online • Fast Response</p>
                      </div>
                    </div>
                    <button onClick={() => setIsSupportChatOpen(false)} className="text-white font-black cursor-pointer p-1">✕</button>
                  </div>

                  <div className="flex-1 overflow-hidden bg-[#efeae2] dark:bg-slate-950">
                    <CustomerSupportChat userMobile={phone || localStorage.getItem('userMobile')} />
                  </div>
                </div>
              </div>
            )}

            <div className="absolute bottom-20 right-4 z-40">
              <button 
                onClick={() => {
                  setIsSupportChatOpen(true);
                  setUnreadSupportCount(0); 
                }}
                className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-3.5 rounded-full shadow-2xl flex items-center justify-center cursor-pointer hover:scale-110 transition-transform relative"
                title="Chat with Support"
              >
                <MessageCircle size={20} />

                {unreadSupportCount > 0 && (
                  <>
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-slate-900 shadow-lg">
                      {unreadSupportCount}
                    </span>
                    <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-yellow-400 border-2 border-slate-900 rounded-full animate-ping"></span>
                  </>
                )}
              </button>
            </div>

            {activeChatRecipient && activeTrackingOrder && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
                <div className="bg-slate-900 border border-slate-700 w-full max-w-sm h-[520px] rounded-[32px] overflow-hidden flex flex-col shadow-2xl relative">
                  <div className="bg-[#075e54] p-4 text-white flex justify-between items-center shadow-md">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-white font-black text-sm">
                        {activeChatRecipient === 'partner' ? '🛵' : '🏪'}
                      </div>
                      <div>
                        <h3 className="font-black text-xs uppercase tracking-wide">
                          {activeChatRecipient === 'partner' ? 'Delivery Partner Chat' : 'Shop Owner Chat'}
                        </h3>
                        <p className="text-[9px] text-emerald-200">WhatsApp Style Live Chat</p>
                      </div>
                    </div>
                    <button onClick={() => setActiveChatRecipient(null)} className="text-white font-black cursor-pointer p-1">✕</button>
                  </div>

                  <div className="flex-1 overflow-hidden bg-[#efeae2] dark:bg-slate-950">
                    <OrderChatModal 
                      orderId={activeTrackingOrder.orderId || activeTrackingOrder.id} 
                      userMobile={address.mobile || phone || localStorage.getItem('userMobile')} 
                      userRole="customer" 
                      recipientRole={activeChatRecipient} 
                      orderStatus={activeTrackingOrder.status}
                      onClose={() => setActiveChatRecipient(null)} 
                    />
                  </div>
                </div>
              </div>
            )}

            <main className={`flex-1 overflow-y-auto p-4 space-y-4 pb-28 transition-colors duration-500 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${
              selectedCategory === 'Food' ? (darkMode ? 'bg-amber-950/40' : 'bg-amber-50/90') :
              selectedCategory === 'Grocery' ? (darkMode ? 'bg-emerald-950/40' : 'bg-emerald-50/90') :
              selectedCategory === 'Meat & Fish' ? (darkMode ? 'bg-rose-950/40' : 'bg-rose-50/90') : 
              (darkMode ? 'bg-slate-900 text-white' : 'bg-gradient-to-br from-slate-50 via-gray-100 to-orange-50/40 text-gray-900')
            }`}>

              {successReceipt && (
                <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl text-xs space-y-0.5 text-gray-900">
                  <p className="font-bold text-emerald-800 flex items-center gap-1"><CheckCircle2 size={13} /> Order Placed Successfully!</p>
                  <p className="text-[11px]">ID: {successReceipt.id}</p>
                </div>
              )}

             {searchQuery.trim() !== '' && (
  <div className="space-y-4 animate-fadeIn">
    <div className="flex justify-between items-center px-1">
      <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
        Search Results for "{searchQuery}"
      </h3>
      <button onClick={() => setSearchQuery('')} className="text-[10px] text-rose-400 font-bold underline cursor-pointer">
        Clear Search ❌
      </button>
    </div>

    {/* 1. Matching Stores / Shops */}
    <div className="space-y-2">
      <p className="text-[10px] font-black text-slate-400 uppercase">Matching Stores ({dynamicShops.length})</p>
      {dynamicShops.length === 0 ? (
        <div className="text-center py-8 bg-slate-900/60 rounded-2xl border border-slate-800">
          <p className="text-xs text-slate-400 font-bold">No shops found matching "{searchQuery}".</p>
        </div>
      ) : (
        dynamicShops.map(shop => (
          <div 
            key={shop.id} 
            onClick={() => { setSelectedCategory(shop.category || 'Food'); setSelectedShop(shop); setSearchQuery(''); }} 
            className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center justify-between gap-3 shadow-lg cursor-pointer hover:border-amber-500/50 transition"
          >
            <img src={shop.imageUrl} alt={shop.name} className="w-12 h-12 rounded-xl object-cover border border-slate-700" />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-black text-white truncate">{shop.name}</h4>
              <p className="text-[10px] text-slate-400">{shop.category} • ⚡ {shop.time}</p>
            </div>
            <ChevronRight size={16} className="text-amber-400 shrink-0" />
          </div>
        ))
      )}
    </div>

    {/* 2. Matching Food / Grocery Items (Dishes) */}
    <div className="space-y-2 pt-2">
      <p className="text-[10px] font-black text-slate-400 uppercase">Matching Dishes & Items</p>
      {(() => {
        const matchingItems = backendFoodItems.filter(item => 
          (item.itemName || item.name || '').toLowerCase().includes(searchQuery.toLowerCase())
        );

        if (matchingItems.length === 0) {
          return (
            <div className="text-center py-8 bg-slate-900/60 rounded-2xl border border-slate-800">
              <p className="text-xs text-slate-400 font-bold">No dishes or items found matching "{searchQuery}".</p>
            </div>
          );
        }

        return matchingItems.map((item, idx) => {
          const itemName = item.itemName || item.name || 'Item';
          const itemPrice = item.price || 0;
          const itemImage = item.imageUrl && item.imageUrl.trim() !== '' ? item.imageUrl : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c';
          const cartItem = cart.find(c => c.id === (item.id || idx));

          return (
            <div key={idx} className="bg-slate-900 border border-slate-800 p-3 rounded-2xl flex items-center justify-between gap-3 shadow-lg">
              <img src={itemImage} alt={itemName} className="w-12 h-12 rounded-xl object-cover border border-slate-700" />
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-black text-white truncate">{itemName}</h4>
                <p className="text-xs font-black text-[#fc8019]">₹{itemPrice}</p>

                {/* 🌟 ఐటెమ్ డిస్క్రిప్షన్ ఇక్కడ కస్టమర్‌కి కనిపిస్తుంది */}
                 {item.description && (
               <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
              {item.description}
                </p>
                )}
              </div>

              {cartItem ? (
                <div className="flex items-center bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 rounded-xl px-3 py-1.5 gap-2 font-black shrink-0 text-xs shadow-md">
                  <button onClick={() => setCart(cart.map(c => c.id === (item.id || idx) ? {...c, qty: c.qty - 1} : c).filter(c => c.qty > 0))}><Minus size={13}/></button>
                  <span>{cartItem.qty}</span>
                  <button onClick={() => setCart(cart.map(c => c.id === (item.id || idx) ? {...c, qty: c.qty + 1} : c))}><Plus size={13}/></button>
                </div>
              ) : (
                <button 
                  onClick={() => {
                    setCart([...cart, { id: item.id || idx, name: itemName, price: itemPrice, qty: 1 }]);
                    toast.success(`✓ Added ${itemName} to cart!`);
                  }}
                  className="bg-[#fc8019] text-slate-950 px-3.5 py-2 rounded-xl font-black text-xs cursor-pointer hover:bg-amber-400 transition"
                >
                  ADD +
                </button>
              )}
            </div>
          );
        });
      })()}
    </div>
  </div>
)}

        {activeTrackingOrder ? (
  (() => {
    const shopLat = activeTrackingOrder.shopLat || activeTrackingOrder.shop_lat || 18.5793;
    const shopLng = activeTrackingOrder.shopLng || activeTrackingOrder.shop_lng || 84.4452;
    const customerLat = activeTrackingOrder.customerLat || activeTrackingOrder.customer_lat || address.latitude || 18.5850;
    const customerLng = activeTrackingOrder.customerLng || activeTrackingOrder.customer_lng || address.longitude || 84.4520;

    // Map bounds automatic ga set chese helper component
    function MapBoundsUpdater({ shopLat, shopLng, customerLat, customerLng }) {
      const map = useMap();
      useEffect(() => {
        if (shopLat && shopLng && customerLat && customerLng) {
          const bounds = L.latLngBounds(
            [shopLat, shopLng],
            [customerLat, customerLng]
          );
          map.fitBounds(bounds, { padding: [50, 50] });
        }
      }, [shopLat, shopLng, customerLat, customerLng, map]);
      return null;
    }

    return (
      <div className="space-y-4 pb-6 animate-fadeIn">
        <button onClick={() => setActiveTrackingOrder(null)} className="text-xs font-bold text-gray-400 flex items-center gap-1 hover:text-white transition cursor-pointer">
          <ArrowLeft size={14} /> Back to Dashboard
        </button>

        <div className="bg-slate-900 border border-amber-500/30 backdrop-blur-md text-white rounded-[32px] overflow-hidden shadow-2xl space-y-4 p-4">
          
          <div className="flex justify-between items-center border-b border-slate-800 pb-3">
            <div>
              <span className="bg-[#fc8019]/20 text-[#fc8019] text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">Live Tracking</span>
              <h3 className="text-sm font-black mt-1 text-white">Order from {activeTrackingOrder.shopName || activeTrackingOrder.shop}</h3>
              <p className="text-[10px] text-slate-400">Order ID: {activeTrackingOrder.orderId || activeTrackingOrder.id}</p>
            </div>
            <div className="text-right">
              <span className="text-xs font-black text-emerald-400 bg-emerald-500/20 px-2.5 py-1 rounded-full">
                {(() => {
                  const R = 6371; 
                  const dLat = (customerLat - shopLat) * (Math.PI / 180);
                  const dLon = (customerLng - shopLng) * (Math.PI / 180);
                  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(shopLat * (Math.PI / 180)) * Math.cos(customerLat * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
                  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                  const distanceKm = R * c;
                  return distanceKm < 1 ? `${Math.round(distanceKm * 1000)} meters` : `${distanceKm.toFixed(1)} km`;
                })()}
              </span>
            </div>
          </div>

          {/* Swiggy / Zomato Style Clean Map Container with Bounds & Markers */}
          <div className="w-full h-64 relative rounded-3xl overflow-hidden border-2 border-slate-700 shadow-2xl">
            <MapContainer center={[shopLat, shopLng]} zoom={14} zoomControl={false} className="w-full h-full z-10">
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              
              <Marker 
                position={[shopLat, shopLng]} 
                icon={L.divIcon({
                  className: 'custom-shop-marker',
                  html: `<div style="background: #1e293b; border: 2px solid #fc8019; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.4);"><span style="font-size: 16px;">🏪</span></div>`,
                  iconSize: [36, 36],
                  iconAnchor: [18, 18]
                })}
              />

              <Marker 
                position={[customerLat, customerLng]} 
                icon={L.divIcon({
                  className: 'custom-customer-marker',
                  html: `<div style="background: #1e293b; border: 2px solid #10b981; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.4);"><span style="font-size: 16px;">🏠</span></div>`,
                  iconSize: [36, 36],
                  iconAnchor: [18, 18]
                })}
              />

              <Marker 
                position={[deliveryBoyCoords.lat, deliveryBoyCoords.lng]} 
                icon={getAnimatedBikeIcon(0)}
              />

              <Polyline 
                positions={[
                  [shopLat, shopLng], 
                  [(shopLat + customerLat) / 2 + 0.002, (shopLng + customerLng) / 2 - 0.002],
                  [customerLat, customerLng]
                ]} 
                color="#fc8019" 
                weight={6} 
                opacity={0.9}
              />

              {/* Automatic Bounds Updater to show both points */}
              <MapBoundsUpdater shopLat={shopLat} shopLng={shopLng} customerLat={customerLat} customerLng={customerLng} />
            </MapContainer>

            <div className="absolute top-3 right-3 bg-emerald-600 text-white px-3.5 py-2 rounded-2xl shadow-2xl text-center border border-emerald-400/40 backdrop-blur-md z-20">
              <p className="text-sm font-black leading-none">12</p>
              <p className="text-[8px] font-bold uppercase tracking-wider opacity-90 mt-0.5">Mins</p>
            </div>

            <div className="absolute top-3 left-3 bg-slate-950/90 backdrop-blur-md border border-amber-500/30 px-3 py-1.5 rounded-2xl shadow-xl flex items-center gap-2 z-20">
              <span className="text-sm animate-bounce">🛵</span>
              <div>
                <p className="text-[10px] font-black text-white">Rider is on the way</p>
                <p className="text-[8px] text-emerald-400 font-bold">{activeTrackingOrder.status || 'Out for delivery'}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-emerald-500/30 space-y-1">
              <h4 className="text-xs font-black text-white uppercase tracking-wider">Current Status</h4>
              <span className="inline-block bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full text-[11px] font-bold animate-pulse">
                ● {activeTrackingOrder.status || 'Out for delivery 🛵'}
              </span>
            </div>

            <div className="bg-amber-500/10 border-2 border-amber-500/40 p-4 rounded-2xl text-center space-y-2">
              <p className="text-amber-400 font-black uppercase tracking-wider text-[11px]">🔑 Secure Delivery OTP (Sent to WhatsApp)</p>
              <h3 className="text-2xl font-black text-white tracking-[0.2em]">
                {activeTrackingOrder.deliveryOtp || activeTrackingOrder.delivery_otp || '4829'}
              </h3>
              <p className="text-[10px] text-slate-400">
                ఫుడ్ అందిన తర్వాతే డెలివరీ బాయ్‌కి ఈ OTP చెప్పండి.
              </p>
              <a 
                href={`https://api.whatsapp.com/send?phone=91${activeTrackingOrder.customerMobile || address.mobile || phone}&text=Hello, your Foodiee Order #${activeTrackingOrder.orderId || activeTrackingOrder.id} Delivery OTP is ${activeTrackingOrder.deliveryOtp || activeTrackingOrder.delivery_otp || '4829'}`} 
                target="_blank" 
                rel="noreferrer"
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow cursor-pointer mt-2"
              >
                <span>💬 Resend WhatsApp OTP</span>
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button 
                onClick={() => { setActiveChatRecipient('partner'); setUnreadOrderCount(0); }} 
                className="bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow relative"
              >
                <Bike size={14} /> WhatsApp Chat (Rider)
                {unreadOrderCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white font-black text-[9px] w-4 h-4 rounded-full flex items-center justify-center">
                    {unreadOrderCount}
                  </span>
                )}
              </button>

              <button 
                onClick={() => { setActiveChatRecipient('shop'); setUnreadOrderCount(0); }} 
                className="bg-[#075e54] hover:bg-[#054c44] text-white py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow relative"
              >
                <Store size={14} /> WhatsApp Chat (Shop)
              </button>
            </div>

            {/* Shop Owner & Delivery Partner Call Cards */}
            <div className="space-y-3 pt-2">
              
              {/* Delivery Partner Call Card */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-base font-black text-amber-400">👨‍✈️</div>
                  <div>
                    <h4 className="text-xs font-black text-white">
                      {activeTrackingOrder.deliveryPartnerName || activeTrackingOrder.deliveryBoyName || activeTrackingOrder.driverName || 'Delivery Partner'}
                    </h4>
                    <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                      Mobile: <span className="text-emerald-400">{activeTrackingOrder.deliveryPartnerMobile || activeTrackingOrder.deliveryBoyMobile || activeTrackingOrder.driverMobile || activeTrackingOrder.deliveryMobile || 'Not Assigned'}</span>
                    </p>
                  </div>
                </div>
                <a 
                  href={`tel:${activeTrackingOrder.deliveryPartnerMobile || activeTrackingOrder.deliveryBoyMobile || activeTrackingOrder.driverMobile || activeTrackingOrder.deliveryMobile || ''}`} 
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer transition"
                >
                  <Phone size={14} /> Call
                </a>
              </div>
            </div>

          </div>
        </div>
      </div>
    );
  })()
) : isPaymentScreen ? (
  <div className="space-y-3">
  <button onClick={() => setIsPaymentScreen(false)} className="text-xs font-bold text-gray-500 flex items-center gap-1">
                    <ArrowLeft size={13} /> Back
                  </button>

                  <div className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-3 rounded-2xl border shadow-sm space-y-2`}>
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-extrabold text-gray-400 uppercase flex items-center gap-1"><MapPin size={12} className="text-[#fc8019]" /> Delivery Address (GPS Synced)</span>
                      <button onClick={() => { setIsEditingAddress(!isEditingAddress); setEditableAddress(address); }} className="text-[10px] text-[#fc8019] font-black underline cursor-pointer">
                        {isEditingAddress ? 'Close' : 'Edit / GPS 📍'}
                      </button>
                    </div>

                    {!isEditingAddress ? (
                      <div className="space-y-0.5">
                        {address.street ? (
                          <>
                            <p className="text-xs font-bold">{address.name || localStorage.getItem('userName')} ({address.mobile || phone})</p>
                            <p className="text-[11px] text-gray-400">
                              {address.houseNo ? `${address.houseNo}, ` : ''}{address.street}, {address.landmark ? `Near ${address.landmark}, ` : ''}{address.district}, {address.state} - {address.pincode}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-orange-400 font-bold">⚠️ No delivery address set. Click 'Edit / GPS 📍' to add one.</p>
                        )}
                      </div>
                   ) : (
                     <form onSubmit={handleSaveEditedAddress} className="space-y-2.5 pt-1 border-t border-slate-700 text-xs">
  
  {/* 👇 పిన్ కోడ్ లేదా ఏరియా పేరు టైప్ చేసి సెర్చ్ చేసే బాక్స్ */}
  <div className="space-y-1 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
    <label className="text-[9px] text-amber-400 font-bold uppercase">Search by Pincode or Area Name</label>
    <div className="flex gap-2">
      <input 
        type="text" 
        id="searchAreaInput"
        placeholder="ఉదా: 532312 లేదా Ichapuram" 
        className="flex-1 bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none"
      />
      <button 
        type="button" 
        onClick={() => {
          const val = document.getElementById('searchAreaInput').value;
          handleSearchLocationByText(val);
        }}
        className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-3 py-2 rounded-xl text-xs font-black cursor-pointer shadow"
      >
        Search 🔍
      </button>
    </div>
  </div>

  <div className="flex gap-2">
    <button type="button" onClick={detectLiveGpsLocation} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-2 rounded-xl text-[10px] font-black flex items-center justify-center gap-1 shadow cursor-pointer">
      <Navigation size={12} /> Detect Live GPS
    </button>
  </div>

  <div>
    <label className="text-[9px] text-slate-400 font-bold uppercase">Customer Name</label>
    <input type="text" value={editableAddress.name || ''} onChange={(e) => setEditableAddress({...editableAddress, name: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" required />
  </div>

  <div>
    <label className="text-[9px] text-slate-400 font-bold uppercase">Flat/House No</label>
    <input type="text" value={editableAddress.houseNo || ''} onChange={(e) => setEditableAddress({...editableAddress, houseNo: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" />
  </div>

  <div>
    <label className="text-[9px] text-slate-400 font-bold uppercase">Apartment / Area / Street</label>
    <input type="text" value={editableAddress.street || ''} onChange={(e) => setEditableAddress({...editableAddress, street: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" required />
  </div>

  <div>
    <label className="text-[9px] text-slate-400 font-bold uppercase">Landmark</label>
    <input type="text" value={editableAddress.landmark || ''} onChange={(e) => setEditableAddress({...editableAddress, landmark: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" />
  </div>

  <div className="flex gap-2">
    <div className="flex-1">
      <label className="text-[9px] text-slate-400 font-bold uppercase">District</label>
      <input type="text" value={editableAddress.district || ''} onChange={(e) => setEditableAddress({...editableAddress, district: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" required />
    </div>
    <div className="w-24">
      <label className="text-[9px] text-slate-400 font-bold uppercase">Pincode</label>
      <input type="text" value={editableAddress.pincode || ''} onChange={(e) => setEditableAddress({...editableAddress, pincode: e.target.value})} className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5" required />
    </div>
  </div>

  {/* 👇 మ్యాన్యువల్‌గా లేదా సెర్చ్ ద్వారా వచ్చే లాటిట్యూడ్ మరియు లాంగిట్యూడ్ */}
  <div className="flex gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
    <div className="flex-1">
      <label className="text-[9px] text-amber-400 font-bold uppercase">Latitude (Lat)</label>
      <input type="number" step="any" value={editableAddress.latitude || ''} onChange={(e) => setEditableAddress({...editableAddress, latitude: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 p-1.5 rounded-lg text-xs font-bold text-amber-300 outline-none mt-0.5" placeholder="18.5793" />
    </div>
    <div className="flex-1">
      <label className="text-[9px] text-amber-400 font-bold uppercase">Longitude (Lng)</label>
      <input type="number" step="any" value={editableAddress.longitude || ''} onChange={(e) => setEditableAddress({...editableAddress, longitude: parseFloat(e.target.value)})} className="w-full bg-slate-900 border border-slate-700 p-1.5 rounded-lg text-xs font-bold text-amber-300 outline-none mt-0.5" placeholder="84.4452" />
    </div>
  </div>

  <button type="submit" className="w-full bg-[#fc8019] text-slate-950 py-2.5 rounded-xl font-black text-xs shadow cursor-pointer mt-1">Save Address & GPS</button>
</form>
                    
                    )}
                  </div>

                  <div className={`${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'} p-3 rounded-2xl border shadow-sm space-y-2 text-xs`}>
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-gray-400 uppercase flex items-center gap-1">
                        <Users size={13} /> Split Bill
                      </span>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => setSplitPeople(Math.max(1, splitPeople - 1))} 
                          className="w-7 h-7 flex items-center justify-center border rounded-lg bg-slate-200 dark:bg-slate-700 text-gray-900 dark:text-white font-black hover:bg-slate-300 dark:hover:bg-slate-600 transition cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-black text-gray-900 dark:text-white px-1">{splitPeople} People</span>
                        <button 
                          onClick={() => setSplitPeople(splitPeople + 1)} 
                          className="w-7 h-7 flex items-center justify-center border rounded-lg bg-slate-200 dark:bg-slate-700 text-gray-900 dark:text-white font-black hover:bg-slate-300 dark:hover:bg-slate-600 transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    {splitPeople > 1 && (
                      <p className="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                        Each pays: ₹{splitAmount}
                      </p>
                    )}
                  </div>

                  <div className={`${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-200 text-gray-900'} p-3 rounded-2xl border shadow-sm space-y-2 text-xs`}>
                    <span className="font-extrabold text-gray-400 uppercase">Tip Rider 🛵</span>
                    <div className="grid grid-cols-4 gap-2">
                      {[0, 10, 20, 50].map((t) => (
                        <button 
                          key={t} 
                          onClick={() => setRiderTip(t)} 
                          className={`p-2 rounded-xl font-bold border transition cursor-pointer ${
                            riderTip === t 
                              ? 'bg-[#fc8019] text-white border-[#fc8019]' 
                              : 'bg-gray-50 dark:bg-slate-700 border-gray-200 dark:border-slate-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-slate-600'
                          }`}
                        >
                          {t === 0 ? 'None' : `₹${t}`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-3 rounded-2xl border shadow-sm space-y-2.5`}>
                    <span className="text-[9px] font-extrabold text-gray-400 uppercase">Items</span>
                      <div className="space-y-2 border-b border-gray-100 dark:border-slate-700 pb-2.5">
  {cart.map((item, idx) => (
    <div key={idx} className="flex justify-between items-center text-xs gap-2">
      <span className="flex-1 truncate font-bold">{item.name}</span>
      
      {/* Plus and Minus buttons for each item */}
      <div className="flex items-center bg-[#fc8019] text-slate-950 rounded-lg px-2 py-0.5 gap-1.5 font-black shrink-0 text-xs shadow">
        <button onClick={() => setCart(cart.map(c => c.id === item.id ? {...c, qty: c.qty - 1} : c).filter(c => c.qty > 0))}>
          <Minus size={11} />
        </button>
        <span>{item.qty}</span>
        <button onClick={() => setCart(cart.map(c => c.id === item.id ? {...c, qty: c.qty + 1} : c))}>
          <Plus size={11} />
        </button>
      </div>

      <span className="font-bold w-12 text-right">₹{item.price * item.qty}</span>
    </div>
  ))}
</div>

                    <div className="space-y-1 text-xs text-gray-400">
  <div className="flex justify-between">
    <span>Total</span>
    <span className="font-bold">₹{subtotal}</span>
  </div>

  {/* 👇 డెలివరీ ఫీజు మరియు దూరం (Distance) చూపించే కోడ్ */}
  <div className="flex justify-between items-center">
    <span className="flex items-center gap-1.5">
      <span>Delivery Fee</span>
      <span className="text-[10px] text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
        ({(() => {
          const R = 6371; 
          const dLat = (custLat - shopLat) * (Math.PI / 180);
          const dLon = (custLng - shopLng) * (Math.PI / 180);
          const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(shopLat * (Math.PI / 180)) * Math.cos(custLat * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distanceKm = R * c;
          return distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`;
        })()})
      </span>
    </span>
    <span className="font-bold">
      {deliveryFee === 0 ? <span className="text-emerald-500 font-black">FREE (1st Order)</span> : `₹${deliveryFee}`}
    </span>
  </div>

  {discount > 0 && (
    <div className="flex justify-between items-center text-emerald-600 font-bold">
      <span>Discount {promoCode && `(${promoCode.toUpperCase()})`}</span>
      <span>-₹{discount}</span>
    </div>
  )}

  <div className="pt-2 border-t border-dashed flex justify-between items-center text-xs font-black">
    <span>To Pay</span>
    <span className="text-[#fc8019] text-sm">₹{formattedRemainingPayable}</span>
  </div>
</div>
                  </div>

                  <div className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-3 rounded-2xl border shadow-sm space-y-2 text-xs`}>
                    <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider">Available Promo Codes</span>
                    
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {availablePromos.map((promo, idx) => (
                        <div key={idx} className="bg-slate-900 border border-slate-700 p-2.5 rounded-xl flex justify-between items-center">
                          <div>
                            <span className="bg-amber-500/20 text-amber-400 font-black px-2 py-0.5 rounded text-[10px]">{promo.code}</span>
                            <p className="text-[10px] text-slate-300 mt-1">{promo.discount} (Min Order: ₹{promo.minOrder || promo.minAmount || 149})</p>
                          </div>
                          <button 
                            onClick={() => {
                              setPromoCode(promo.code);
                              toast.success(`🎁 Code ${promo.code} selected!`);
                            }} 
                            className="bg-[#fc8019] text-slate-950 px-3 py-1 rounded-lg font-black text-[10px] cursor-pointer hover:bg-amber-400 transition"
                          >
                            Apply
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="Enter promo code"
                        className={`border p-2 rounded-xl flex-1 font-bold outline-none uppercase text-xs ${darkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-gray-50 border-gray-200'}`}
                      />
                      <button onClick={applyPromo} className="bg-slate-900 text-white px-3.5 rounded-xl font-bold cursor-pointer">Verify</button>
                    </div>
                  </div>

{/* 1. foodiee Wallet */}
<div className={`${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-200 text-slate-900'} p-3 rounded-2xl border shadow-sm space-y-2`}>
  <span className="text-[9px] font-extrabold text-gray-400 uppercase block">1. Wallet</span>

  <div
    onClick={() => {
      setUseWalletBalance((prev) => !prev);
      setSelectedPayOption('foodiee_wallet');
    }}
    className={`w-full border p-3 rounded-xl text-xs font-bold flex justify-between items-center cursor-pointer transition ${
      useWalletBalance
        ? 'bg-amber-500/15 border-amber-500 text-white'
        : darkMode
        ? 'bg-slate-700 border-slate-600 hover:bg-slate-600'
        : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
    }`}
  >
    <span>💰 foodiee Wallet</span>

    <div className="flex items-center gap-2">
      <span className="text-[11px] font-black text-emerald-400">
        Bal: ₹{Number(walletBalance || 0).toFixed(2)}
      </span>
      {useWalletBalance && walletDeduction > 0 && (
        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md font-black">
          -₹{walletDeduction.toFixed(2)}
        </span>
      )}
      {Number(totalAmount || 0) === 0 && useWalletBalance && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            processOrderCompletion('foodiee Wallet');
          }}
          className="bg-[#fc8019] text-slate-950 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer"
        >
          Pay ₹0.00
        </button>
      )}
      <input
        type="checkbox"
        checked={useWalletBalance}
        onChange={(e) => {
          e.stopPropagation();
          setUseWalletBalance(e.target.checked);
        }}
        className="w-4 h-4 accent-[#fc8019] cursor-pointer rounded"
      />
    </div>
  </div>
</div>

{/* 2. Razorpay + PhonePe + GPay (All Auto-Confirm via Order + Webhook + Polling) */}
<div className={`${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-200 text-slate-900'} p-3 rounded-2xl border shadow-sm space-y-2.5`}>
  <div className="flex items-center justify-between">
    <span className="text-[10px] font-extrabold text-gray-400 uppercase">Pay Online & UPI Apps</span>
    <span className="text-[10px] font-black text-emerald-400">₹{Number(totalAmount || 0).toFixed(2)}</span>
  </div>

  {/* Razorpay Button */}
  <button
    type="button"
    disabled={isPlacingOrder}
    onClick={() => {
      setSelectedPayOption('razorpay');
      const method = useWalletBalance && walletDeduction > 0
        ? 'Wallet + Razorpay Online'
        : 'Razorpay Online';
      triggerGatewayWithAutoConfirm('razorpay', method);
    }}
    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white p-3 rounded-xl text-xs font-black flex justify-between items-center cursor-pointer transition shadow-md"
  >
    <span className="flex items-center gap-2">
      <span>💳</span>
      <span>Pay with Razorpay</span>
    </span>
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] bg-black/30 text-amber-300 px-2 py-0.5 rounded-md font-black">
        ₹{Number(totalAmount || 0).toFixed(2)}
      </span>
      <ChevronRight size={14} />
    </div>
  </button>

  {/* PhonePe Auto-Confirm Button */}
  <button
    type="button"
    disabled={isPlacingOrder}
    onClick={() => {
      setSelectedPayOption('phonepe');
      const method = useWalletBalance && walletDeduction > 0
        ? 'Wallet + PhonePe UPI'
        : 'PhonePe UPI';
      triggerGatewayWithAutoConfirm('phonepe', method);
    }}
    className={`w-full border p-2.5 rounded-xl text-xs font-bold flex justify-between items-center cursor-pointer transition disabled:opacity-50 ${
      darkMode ? 'bg-slate-700 border-slate-600 hover:bg-slate-600' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
    }`}
  >
    <span className="flex items-center gap-2">
      <img
        src="https://upload.wikimedia.org/wikipedia/commons/7/71/PhonePe_Logo.svg"
        alt="PhonePe"
        className="w-5 h-5 object-contain rounded bg-white p-0.5"
      />
      <span>PhonePe</span>
    </span>
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-md font-black">
        ₹{Number(totalAmount || 0).toFixed(2)}
      </span>
      <ChevronRight size={13} />
    </div>
  </button>

  {/* GPay Auto-Confirm Button */}
  <button
    type="button"
    disabled={isPlacingOrder}
    onClick={() => {
      setSelectedPayOption('gpay');
      const method = useWalletBalance && walletDeduction > 0
        ? 'Wallet + Google Pay (GPay)'
        : 'Google Pay (GPay)';
      triggerGatewayWithAutoConfirm('gpay', method);
    }}
    className={`w-full border p-2.5 rounded-xl text-xs font-bold flex justify-between items-center cursor-pointer transition disabled:opacity-50 ${
      darkMode ? 'bg-slate-700 border-slate-600 hover:bg-slate-600' : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
    }`}
  >
    <span className="flex items-center gap-2">
      <img
        src="https://upload.wikimedia.org/wikipedia/commons/f/f2/Google_Pay_Logo.svg"
        alt="GPay"
        className="w-5 h-5 object-contain rounded bg-white p-0.5"
      />
      <span>Google Pay / GPay</span>
    </span>
    <div className="flex items-center gap-1.5">
      <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-md font-black">
        ₹{Number(totalAmount || 0).toFixed(2)}
      </span>
      <ChevronRight size={13} />
    </div>
  </button>
</div>
{/* 3. Cash on Delivery (COD) */}
<div className={`${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-gray-200 text-slate-900'} rounded-2xl border shadow-sm overflow-hidden text-xs`}>
  <div>
    <button
      type="button"
      onClick={() => {
        setExpandedPaySection(expandedPaySection === 'cod' ? '' : 'cod');
        setSelectedPayOption('cod');
      }}
      className="w-full p-3.5 flex items-center justify-between font-black cursor-pointer"
    >
      <div className="flex items-center gap-2">
        <span className="text-sm">💵</span>
        <span>Cash on Delivery (COD)</span>
        <span className="text-[11px] font-bold text-amber-400">Pay at Doorstep</span>
      </div>
      <span className="text-slate-400 text-xs">{expandedPaySection === 'cod' ? '⌃' : '⌄'}</span>
    </button>

    {expandedPaySection === 'cod' && (
      <div className={`px-3.5 pb-3.5 space-y-2 ${darkMode ? 'bg-slate-900/40' : 'bg-slate-50'}`}>
        <button
          type="button"
          disabled={isPlacingOrder}
          onClick={() => {
            const codMethod = useWalletBalance && walletDeduction > 0
              ? 'Wallet + Cash on Delivery (COD)'
              : 'Cash on Delivery (COD)';
            processOrderCompletion(codMethod);
          }}
          className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white py-2.5 rounded-xl font-black text-xs shadow cursor-pointer transition"
        >
          {isPlacingOrder ? 'Placing COD Order...' : `Place COD Order (₹${Number(totalAmount || 0).toFixed(2)})`}
        </button>
      </div>
    )}
  </div>
</div>
                </div>
              ) : activeTab === 'favorites' ? (
                <div className="space-y-2.5 text-xs">
                  <h3 className="font-black text-gray-400 uppercase">Favorite Shops</h3>
                  {favorites.length === 0 ? (
                    <div className="text-center py-10 space-y-2">
                      <Heart size={32} className="mx-auto text-gray-400" />
                      <p className="text-gray-400 font-bold">No favorites added yet.</p>
                    </div>
                  ) : (
                    favorites.map(shop => (
                      <div key={shop.id} onClick={() => { setSelectedCategory('Food'); setSelectedShop(shop); }} className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-3 rounded-2xl border shadow-sm flex justify-between items-center cursor-pointer`}>
                        <div>
                          <h4 className="text-xs font-black text-[#fc8019]">{shop.name}</h4>
                          <p className="text-[10px] text-gray-400">{shop.category}</p>
                        </div>
                        <ChevronRight size={15} />
                      </div>
                    ))
                  )}
                </div>
             ) : activeTab === 'address' ? (
    <div className="space-y-4 text-xs animate-fadeIn">
      
      {/* 👇 ఇక్కడ కొత్తగా బ్యాక్ బటన్ యాడ్ చేయండి */}
      <div className="flex items-center gap-2 mb-1">
        <button 
          onClick={() => setActiveTab('home')} 
          className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow cursor-pointer transition border border-slate-700"
        >
          <span>←</span> Back to Dashboard
        </button>
      </div>

      <div className="flex items-center justify-between">
        <h3 className="font-black text-gray-400 uppercase tracking-wider text-[11px]">Your Saved Addresses</h3>
  
      </div>

                  <div className="space-y-2.5">
                    {savedAddresses.length === 0 ? (
                      <p className="text-slate-400 text-center py-4">No saved addresses found. Add one below!</p>
                    ) : (
                      savedAddresses.map((addr) => (
                        <div key={addr.id} className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border border-slate-700/80 p-4 rounded-[24px] shadow-xl flex justify-between items-start relative overflow-hidden group hover:border-[#fc8019] transition-all">
                          <div className="absolute top-0 right-0 w-20 h-20 bg-orange-500/10 rounded-full blur-xl group-hover:bg-orange-500/20 transition-all"></div>
                          <div className="space-y-1 relative z-10">
                            <span className="bg-[#fc8019]/20 text-[#fc8019] text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider">{addr.type}</span>
                            <p className="font-black text-white mt-1 text-xs">{addr.name || localStorage.getItem('userName')} • <span className="text-slate-400 font-medium">{addr.mobile}</span></p>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {addr.houseNo ? `${addr.houseNo}, ` : ''}{addr.street}, {addr.landmark ? `Near ${addr.landmark}, ` : ''}{addr.district}, {addr.state} - {addr.pincode}
                            </p>
                          </div>
                          <button onClick={() => { setAddress(addr); toast.success(`✓ Active delivery address set to ${addr.type}`); }} className="bg-slate-800 hover:bg-[#fc8019] text-white hover:text-slate-950 px-3 py-1.5 rounded-xl text-[10px] font-black transition cursor-pointer shadow-md relative z-10">Select</button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border border-amber-500/40 p-5 rounded-[32px] space-y-3.5 shadow-2xl relative overflow-hidden mt-4">
                    <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl"></div>

                    <div className="flex justify-between items-center relative z-10 border-b border-slate-800 pb-3">
                      <h4 className="font-black text-amber-400 uppercase text-xs flex items-center gap-1.5">
                        <span>📍</span> Add Complete Address with GPS
                      </h4>
                      <button type="button" onClick={detectGpsForNewAddress} className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white px-3 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer transition transform hover:scale-105">
                        <Navigation size={12} className="animate-spin" /> Detect GPS 📌
                      </button>
                    </div>
                    
                    <div className="flex gap-2 relative z-10">
                      {['Home', 'Work', 'Friend', 'Other'].map(t => (
                        <button key={t} type="button" onClick={() => setNewAddressInput({...newAddressInput, type: t})} className={`flex-1 py-2 rounded-xl font-black text-[10px] transition cursor-pointer border ${newAddressInput.type === t ? 'bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-orange-500/20' : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'}`}>{t}</button>
                      ))}
                    </div>

                    <div className="space-y-3 relative z-10">
                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Name</label>
                        <input type="text" value={newAddressInput.name} onChange={(e) => setNewAddressInput({...newAddressInput, name: e.target.value})} placeholder="Full Name" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Mobile Number</label>
                        <input type="text" value={newAddressInput.mobile} onChange={(e) => setNewAddressInput({...newAddressInput, mobile: e.target.value})} placeholder="Mobile Number" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Flat/House No</label>
                        <input type="text" value={newAddressInput.houseNo} onChange={(e) => setNewAddressInput({...newAddressInput, houseNo: e.target.value})} placeholder="ఇంటి నెంబర్ / ఫ్లోర్" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Apartment / Area</label>
                        <input type="text" value={newAddressInput.street} onChange={(e) => setNewAddressInput({...newAddressInput, street: e.target.value})} placeholder="అపార్ట్‌మెంట్ / కాలనీ" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Landmark</label>
                        <input type="text" value={newAddressInput.landmark} onChange={(e) => setNewAddressInput({...newAddressInput, landmark: e.target.value})} placeholder="దగ్గర్లో ఉండే షాప్ లేదా గుడి" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">District</label>
                        <input type="text" value={newAddressInput.district} onChange={(e) => setNewAddressInput({...newAddressInput, district: e.target.value})} placeholder="District" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">State</label>
                        <input type="text" value={newAddressInput.state} onChange={(e) => setNewAddressInput({...newAddressInput, state: e.target.value})} placeholder="State" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>

                      <div>
                        <label className="block text-[9px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Pincode</label>
                        <input type="text" value={newAddressInput.pincode} onChange={(e) => setNewAddressInput({...newAddressInput, pincode: e.target.value})} placeholder="Pincode" className="w-full bg-slate-800/90 border border-slate-700/80 p-3 rounded-2xl text-xs font-bold text-white outline-none focus:border-[#fc8019] transition" required />
                      </div>
                    </div>

                    <button onClick={handleAddNewAddress} className="w-full bg-gradient-to-r from-[#fc8019] via-amber-500 to-yellow-500 hover:from-[#e07015] hover:to-amber-400 text-slate-950 py-3.5 rounded-2xl font-black text-xs shadow-xl shadow-orange-500/20 mt-3 cursor-pointer transition transform hover:scale-[1.01] relative z-10">
                      Save Complete Address 📍
                    </button>
                  </div>
                </div>
              ) : activeTab === 'offers' ? (
    <div className="space-y-4 text-xs animate-fadeIn pb-12">
      
      {/* 👇 ఇక్కడ కొత్తగా బ్యాక్ బటన్ యాడ్ చేయండి */}
      <div className="flex items-center gap-2 mb-1">
        <button 
          onClick={() => setActiveTab('home')} 
          className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow cursor-pointer transition border border-slate-700"
        >
          <span>←</span> Back to Dashboard
        </button>
      </div>

      <div className="flex justify-between items-center">
        <h3 className="font-black text-gray-400 uppercase tracking-wider text-[11px]">Offers & Rewards Hub</h3>
        <span className="text-[10px] text-amber-400 font-bold">Scratch & Earn</span>
      </div>

                  <div className="space-y-3">
                    {scratchCards.length === 0 ? (
                      <div className="text-center py-20 bg-slate-900 rounded-3xl border border-slate-800 space-y-2">
                        <span className="text-4xl">🎁</span>
                        <p className="text-xs text-slate-400 font-bold">No scratch cards yet. Place an order to unlock rewards!</p>
                      </div>
                    ) : (
                      scratchCards.map((card) => (
                        <div key={card.id} className="bg-gradient-to-r from-amber-600/20 via-orange-600/20 to-yellow-600/20 border border-amber-500/50 p-4 rounded-3xl shadow-xl flex justify-between items-center relative overflow-hidden">
                          <div className="space-y-1">
                            <span className="bg-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase">* Mystery Scratch Card</span>
                            <p className="text-xs font-black text-white mt-1">Unlocked on: {card.timestamp}</p>
                            <p className="text-[10px] text-slate-300 font-medium">
                              Status: {card.isScratched ? <b className="text-emerald-400">Claimed (₹{card.amount})</b> : <b className="text-amber-400">Unscratched (Waiting for you!)</b>}
                            </p>
                          </div>

                          {!card.isScratched ? (
                            <button 
                              onClick={() => {
                                setActiveScratchCard(card);
                                setScratchProgress(0);
                              }}
                              className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition"
                            >
                              Scratch Now ✨
                            </button>
                          ) : (
                            <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-xl font-black text-xs">
                              ₹{card.amount} Added ✓
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : activeTab === 'home' && !selectedCategory ? (
                <div className="space-y-4 pb-4">
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs font-black uppercase tracking-wider text-gray-500 dark:text-slate-400">Explore Categories</h3>
                    </div>

                   
                  <div className="grid grid-cols-3 gap-3">
    {[
      { 
        name: 'Food', 
        icon: '🍚', 
        desc: 'Biryani & Tiffins', 
        lightBg: 'bg-gradient-to-br from-amber-400 via-orange-400 to-amber-500 border-amber-500 text-slate-950 shadow-xl shadow-amber-500/30', 
        darkBg: 'bg-gradient-to-br from-amber-500 via-orange-600 to-amber-700 border-amber-300 text-white shadow-[0_0_25px_rgba(245,158,11,0.5)]', 
        accent: 'bg-white shadow-[0_0_12px_#ffffff]' 
      },
      { 
        name: 'Grocery', 
        icon: '🛒', 
        desc: 'Daily Essentials', 
        lightBg: 'bg-gradient-to-br from-emerald-400 via-teal-400 to-emerald-500 border-emerald-500 text-slate-950 shadow-xl shadow-emerald-500/30', 
        darkBg: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-emerald-700 border-emerald-300 text-white shadow-[0_0_25px_rgba(16,185,129,0.5)]', 
        accent: 'bg-white shadow-[0_0_12px_#ffffff]' 
      },
      { 
        name: 'Sweets & Snacks', 
      icon: '🍬', 
      desc: 'Traditional Sweets & Snacks', 
      lightBg: 'bg-gradient-to-br from-yellow-300 via-amber-400 to-yellow-500 border-yellow-400 text-slate-950 shadow-xl shadow-yellow-500/40', 
      darkBg: 'bg-gradient-to-br from-yellow-500 via-amber-600 to-yellow-700 border-yellow-300 text-white shadow-[0_0_25px_rgba(234,179,8,0.6)]', 
      accent: 'bg-white shadow-[0_0_12px_#ffffff]'
      }
    ].map(cat => (
      <button 
        key={cat.name} 
        onClick={() => setSelectedCategory(cat.name)} 
        className={`relative group overflow-hidden border-2 p-4 rounded-[30px] flex flex-col items-center text-center hover:-translate-y-2 transition-all duration-300 cursor-pointer backdrop-blur-2xl ${
          darkMode ? cat.darkBg : cat.lightBg
        }`}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-white/0 via-white/20 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>

        <div className="w-14 h-14 rounded-2xl bg-white/95 dark:bg-slate-900/90 shadow-lg flex items-center justify-center text-2xl mb-2 group-hover:scale-110 transition-transform duration-300 border border-white/40">
          {cat.icon}
        </div>
        <span className="text-xs font-black tracking-tight drop-shadow-sm">{cat.name}</span>
        <div className={`w-5 h-1.5 rounded-full ${cat.accent} mt-2 group-hover:w-10 transition-all duration-300`}></div>
      </button>
    ))}
  </div>
</div>

                  <div className="flex gap-2 overflow-x-auto pb-1 pt-1">
                    {['All', '🔥 Trending', '⚡ Fast Delivery', '⭐ Top Rated'].map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setQuickFilter(filter)}
                        className={`px-3 py-1.5 rounded-full text-[10px] font-black whitespace-nowrap transition-all duration-300 cursor-pointer border shadow-sm ${
                          quickFilter === filter
                            ? 'bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 border-amber-400 shadow-orange-500/20'
                            : darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-white border-gray-200 text-gray-700'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>

                  {backendOrders.length > 0 && (() => {
                    const latestOrder = backendOrders[0];
                    return (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">Recent Order Status</h3>
                          <span className="text-[10px] text-amber-400 font-bold animate-pulse">Tap to track 🛵</span>
                        </div>

                        <div 
                          onClick={() => setActiveTrackingOrder(latestOrder)}
                          className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border border-emerald-500/40 p-3.5 rounded-3xl shadow-xl shadow-emerald-500/10 cursor-pointer transform hover:scale-[1.02] transition-all duration-300 relative overflow-hidden group backdrop-blur-md"
                        >
                          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl group-hover:bg-emerald-500/20 transition-all"></div>

                          <div className="flex justify-between items-center relative z-10">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-2 py-0.5 rounded-full uppercase animate-pulse">
                                  ● {latestOrder.status || 'Pending Approval'}
                                </span>
                                <span className="text-[10px] text-slate-400 font-bold">{latestOrder.orderId || `#ORD-${latestOrder.id}`}</span>
                              </div>
                              <h4 className="text-xs font-black text-white">{latestOrder.shopName || latestOrder.shop}</h4>
                              <p className="text-[10px] text-slate-400 truncate max-w-[200px]">{latestOrder.items}</p>
                            </div>

                            <div className="text-right space-y-1.5 flex flex-col items-end">
                              <span className="text-xs font-black text-[#fc8019]">₹{latestOrder.totalAmount || latestOrder.total}</span>
                              
                              {unreadOrderCount > 0 && (
                                <span className="bg-red-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full animate-bounce shadow-md">
                                  💬 {unreadOrderCount} New
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-slate-700/60 p-4 rounded-3xl text-white shadow-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase text-amber-400 tracking-wider">⚡ Super Fast Delivery</span>
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-400 font-bold px-2 py-0.5 rounded-full">Available</span>
                    </div>
                    <p className="text-xs text-slate-300 font-medium">Get your hot food, groceries & meat delivered at your doorstep within 15-20 minutes in Ichapuram!</p>
                  </div>

                 
                </div>
              ) : selectedCategory && !selectedShop ? (
                <div className="space-y-4 animate-fadeIn pb-12">
                  <div className="flex items-center justify-between px-1">
                    <button onClick={() => setSelectedCategory(null)} className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1.5 transition cursor-pointer">
                      <ArrowLeft size={14} /> Back to Categories
                    </button>
                  
                  </div>

                  <div className="space-y-1 px-1">
                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">
                      Available {selectedCategory} Stores
                    </h3>
                  </div>

                  {selectedCategory === 'Food' && (
                    <div className="flex items-center gap-2 px-1 overflow-x-auto pb-1">
                      {[
                        { label: '🌟 All Food', val: 'All' },
                        { label: '🟢 Pure Veg', val: 'Veg' },
                        { label: '🔴 Non-Veg', val: 'Non-Veg' }
                      ].map((tab) => (
                        <button
                          key={tab.val}
                          onClick={() => setFoodTypeFilter(tab.val)}
                          className={`px-4 py-2 rounded-full text-xs font-black transition-all duration-300 cursor-pointer border shadow-sm shrink-0 ${
                            foodTypeFilter === tab.val
                              ? 'bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 border-amber-400 shadow-orange-500/25 scale-105'
                              : darkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-white border-gray-200 text-gray-700'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3.5">
                    {isLoadingShops ? (
                      <div className="relative w-full min-h-[68vh] rounded-3xl overflow-hidden bg-slate-950 flex flex-col items-center justify-end pb-8 text-center select-none">
                        <img
                          src="/dancing-toy.gif"
                          alt="Loading shops..."
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="relative z-10 bg-slate-950/75 backdrop-blur-md px-4 py-2 rounded-full border border-amber-400/40">
                          <p className="text-xs font-black text-amber-300 tracking-wide">
                            please wait ...
                          </p>
                        </div>
                      </div>
                    ) : dynamicShops
                      .filter(shop => {
                        if (selectedCategory === 'Food' && foodTypeFilter === 'Veg') {
                          return (shop.category || '').toLowerCase().includes('veg') || (shop.name || '').toLowerCase().includes('tiffen') || (shop.name || '').toLowerCase().includes('veg');
                        }
                        if (selectedCategory === 'Food' && foodTypeFilter === 'Non-Veg') {
                          return (shop.category || '').toLowerCase().includes('non') || (shop.name || '').toLowerCase().includes('biryani') || (shop.name || '').toLowerCase().includes('mutton') || (shop.name || '').toLowerCase().includes('chicken');
                        }
                        return true;
                      })
                      .length === 0 ? (
                      <div className="text-center py-20 bg-slate-900/60 rounded-[32px] border border-slate-800 space-y-2">
                        <span className="text-4xl">🏪</span>
                        <p className="text-xs text-slate-400 font-bold">No {selectedCategory} stores found right now.</p>
                      </div>
                    ) : (
                      dynamicShops
                        .filter(shop => {
                          if (selectedCategory === 'Food' && foodTypeFilter === 'Veg') {
                            return (shop.category || '').toLowerCase().includes('veg') || (shop.name || '').toLowerCase().includes('tiffen') || (shop.name || '').toLowerCase().includes('veg');
                          }
                          if (selectedCategory === 'Food' && foodTypeFilter === 'Non-Veg') {
                            return (shop.category || '').toLowerCase().includes('non') || (shop.name || '').toLowerCase().includes('biryani') || (shop.name || '').toLowerCase().includes('mutton') || (shop.name || '').toLowerCase().includes('chicken');
                          }
                          return true;
                        })
                        .map((shop) => (
  <div
    key={shop.id}
    onClick={() => {
      if (shop.shopOpen === false) {
        toast.error('❌ This shop is currently closed!');
        return;
      }
      setSelectedCategory(shop.category || 'Food');
      setSelectedShop(shop);
    }}
    className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border border-slate-700/80 rounded-[30px] overflow-hidden shadow-xl shadow-black/30 cursor-pointer group hover:border-[#fc8019] transition-all duration-300 transform hover:scale-[1.01] relative"
  >
    <div className="absolute top-0 right-0 w-28 h-28 bg-orange-500/10 rounded-full blur-2xl group-hover:bg-orange-500/20 transition-all" />

    <div className="w-full min-w-0 relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/50">
  {shop.shopOpen === false && (
    <div className="absolute inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-20">
      <span className="bg-rose-500 text-white font-black px-3 py-1.5 rounded-full text-xs uppercase shadow-lg">Shop Closed ❌</span>
    </div>
  )}

  <div className="absolute top-2.5 left-3 right-3 flex justify-between items-center z-10">
    <span className="bg-slate-950/85 backdrop-blur-md text-amber-400 border border-amber-500/40 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow">
      ⚡ {shop.time || '15-20 mins'}
    </span>
    <button
      onClick={(e) => {
        e.stopPropagation();
        toggleFavorite(shop);
      }}
      className="w-8 h-8 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-700 flex items-center justify-center text-sm shadow transition hover:scale-110 cursor-pointer"
    >
      {favorites.some((f) => f.id === shop.id) ? '❤' : '🤍'}
    </button>
  </div>

  <ShopCardMediaStrip shop={shop} selectedCategory={selectedCategory} />

  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-slate-950/45 z-[5] pointer-events-none" />

  <div className="absolute bottom-2.5 left-3.5 right-3.5 z-10 flex items-center gap-2.5 pointer-events-none min-w-0">
    <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-orange-500 to-rose-500 shadow-lg shrink-0">
      <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center border border-white/15">
        <span className="text-xs font-black tracking-wider bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent uppercase">
          {(shop.name || 'S')
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join('')}
        </span>
      </div>
    </div>

    <div className="space-y-0.5 min-w-0 flex-1">
      <h4 className="text-base font-black tracking-tight leading-tight bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent truncate">
        {shop.name}
      </h4>
      <p className="text-[10px] font-semibold text-slate-200/95 truncate">
        {shop.address}
      </p>
    </div>
  </div>
</div>

  <div className="px-4 py-3 bg-slate-950/80 border-t border-slate-800/80 flex items-center justify-between text-[11px] relative z-20">
  <span className={`text-[10px] font-bold uppercase tracking-wider ${shop.shopOpen === false ? 'text-rose-400' : 'text-emerald-400'}`}>
    {shop.shopOpen === false ? '🔴 Closed • Opens at 9:00 AM' : '🟢 FOOD • OPEN NOW'}
  </span>
  <div className="flex items-center gap-1 text-[#fc8019] font-black">
    <span>Explore Menu</span>
    <ChevronRight size={14} />
  </div>
</div>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                   ) : selectedCategory && selectedShop ? (
                <div className="space-y-4 animate-fadeIn pb-16">
                  <button onClick={() => setSelectedShop(null)} className="text-xs font-bold text-slate-400 flex items-center gap-1 hover:text-white transition cursor-pointer">
                    <ArrowLeft size={14} /> Back to Shops
                  </button>

                  <ShopBannerSlider selectedShop={selectedShop} />
                  {/* 👇 షాప్ క్లోజ్ అయినప్పుడు కస్టమర్‌కి కనిపించే వార్నింగ్ బ్యానర్ ఇక్కడ యాడ్ చేయండి */}
    {selectedShop.shopOpen === false && (
      <div className="bg-rose-500/15 border border-rose-500/40 text-rose-400 p-3 rounded-2xl text-center text-xs font-bold mb-3 shadow-md animate-pulse">
        🔴 ఈ షాప్ ప్రస్తుతం మూసివేయబడింది (Shop Closed). మీరు ఐటెమ్స్ చూడవచ్చు కానీ ఆర్డర్ చేయడానికి వీలులేదు.
      </div>
    )}

                  

                  {Object.keys(selectedShop.categories).length === 0 ? (
                    <div className="text-center py-16 space-y-2">
                      <span className="text-3xl">🍽️</span>
                      <p className="text-xs text-slate-400 font-bold">No menu items available in this shop yet.</p>
                    </div>
                  ) : (
                    Object.entries(selectedShop.categories).map(([categoryName, itemsList]) => (
                      <div key={categoryName} className="space-y-3">
                        <div className="flex items-center gap-2 border-b border-slate-800 pb-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#fc8019]"></span>
                          <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider">{categoryName} ({itemsList.length})</h4>
                        </div>

                        <div className="space-y-2.5">
                          {itemsList.map((item, index) => {
                            const itemName = item.itemName || item.name || 'Item';
                            const itemPrice = item.price || 0;
                            const itemId = item.id || index;
                            const itemImage = item.imageUrl && item.imageUrl.trim() !== '' ? item.imageUrl : 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c';
                            const cartItem = cart.find(c => c.id === itemId);

                            return (
                              <div key={itemId} className="bg-slate-900 border border-slate-800/80 p-3 rounded-2xl flex items-center justify-between gap-3 shadow-lg hover:border-amber-500/50 transition-all group">
                                <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-700 shadow-inner">
                                  <img src={itemImage} alt={itemName} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                                </div>

                                <div className="flex-1 min-w-0 space-y-1">
                                  <p className="font-black text-xs text-white truncate">{itemName}</p>
                                  <p className="text-[#fc8019] font-black text-xs">₹{itemPrice}</p>
                                  {/* 🌟 ఐటెమ్ డిస్క్రిప్షన్ ఇక్కడ కస్టమర్‌కి కనిపిస్తుంది */}
                                 {item.description && (
                                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                                {item.description}
                                   </p>
                                 )}
                                  <span className="text-[9px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md font-bold">Fresh & Tasty</span>
                                </div>

                              {item.available === false ? (
  <button disabled className="bg-slate-800 text-rose-400 border border-rose-500/30 px-3 py-2 rounded-xl font-bold text-[10px] cursor-not-allowed opacity-75">
    Out of Stock ❌
  </button>
) : selectedShop.shopOpen === false ? (
  <button disabled className="bg-slate-800 text-slate-500 border border-slate-700 px-3.5 py-2 rounded-xl font-black text-[10px] cursor-not-allowed">
    Closed ❌
  </button>
) : cartItem ? (
  <div className="flex items-center bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 rounded-xl px-3 py-1.5 gap-2 font-black shrink-0 text-xs shadow-md">
    <button onClick={() => setCart(cart.map(c => c.id === itemId ? {...c, qty: c.qty - 1} : c).filter(c => c.qty > 0))}><Minus size={13}/></button>
    <span>{cartItem.qty}</span>
    <button onClick={() => setCart(cart.map(c => c.id === itemId ? {...c, qty: c.qty + 1} : c))}><Plus size={13}/></button>
  </div>
) : (
  <button 
    onClick={() => {
      // 0. Shop close unna check chesi alert ivvadaniki
      if (selectedShop.shopOpen === false) {
        toast.error('❌ Shop closed undi! Ee samayamlo orders accept cheyyabadavu.');
        return;
      }

      // 1. Cart lo already items unte mariyu avi verae shop nundi ayithe check cheyyali
      if (cart.length > 0 && cart.some(cartItemObj => cartItemObj.shopId && cartItemObj.shopId !== selectedShop.id)) {
        if (!window.confirm("Verae shop nundi items unnayi. Vatini tholaginchi kotha shop items add cheyala?")) {
          return;
        }
        setCart([{ id: itemId, name: itemName, price: itemPrice, qty: 1, shopId: selectedShop.id }]);
        toast.success(`✓ Cart cleared & added ${itemName}!`);
        return;
      }

      // 2. Normal ga item add chese logic
      const existingIndex = cart.findIndex(c => c.id === itemId);
      if (existingIndex > -1) {
        const updated = [...cart];
        updated[existingIndex].qty += 1;
        setCart(updated);
      } else {
        setCart([...cart, { id: itemId, name: itemName, price: itemPrice, qty: 1, shopId: selectedShop.id }]);
      }
      toast.success(`✓ Added ${itemName} to cart!`);
    }} 
    className="bg-slate-800 hover:bg-[#fc8019] text-[#fc8019] hover:text-slate-950 border border-slate-700 px-3.5 py-2 rounded-xl font-black text-xs shrink-0 transition-all shadow-md cursor-pointer"
  >
    ADD +
  </button>
)}

                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : activeTab === 'wallet' ? (
    <div className="space-y-4 text-xs animate-fadeIn">
      
      {/* 👇 ఇక్కడ కొత్తగా బ్యాక్ బటన్ యాడ్ చేయండి */}
      <div className="flex items-center gap-2 mb-1">
        <button 
          onClick={() => setActiveTab('home')} 
          className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow cursor-pointer transition border border-slate-700"
        >
          <span>←</span> Back to Dashboard
        </button>
      </div>

      <div className="bg-gradient-to-r from-amber-500 to-orange-500 p-4 rounded-3xl text-white shadow-xl shadow-orange-500/20 space-y-2">
        <p className="text-[9px] uppercase font-bold opacity-90 tracking-wider">Wallet Balance (Real-Time)</p>
        <h2 className="text-2xl font-black">₹{walletBalance.toFixed(2)}</h2>
        <button onClick={() => setIsAddMoneyModalOpen(true)} className="w-full bg-slate-900 hover:bg-slate-950 text-white py-3 rounded-2xl font-black text-xs shadow-md mt-2 flex items-center justify-center gap-1.5 cursor-pointer transition"><Plus size={15} /> Add Money 💳</button>
      </div>

                  <div className="pt-1">
                    <button onClick={() => setIsWalletHistoryOpen(true)} className="w-full bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-amber-500/40 p-4 rounded-3xl shadow-xl flex justify-between items-center cursor-pointer group hover:border-amber-500 transition-all duration-300">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black text-base shadow-inner">📜</div>
                        <div className="text-left">
                          <h4 className="text-xs font-black text-white group-hover:text-amber-400 transition-colors">Wallet History (with Txn ID & Time)</h4>
                          <p className="text-[10px] text-slate-400">View all past credits & debits with timestamps</p>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center group-hover:translate-x-1 transition-transform">
                        <ChevronRight size={16} />
                      </div>
                    </button>
                  </div>
                </div>
            ) : activeTab === 'history' ? (
                <div className="space-y-3 text-xs animate-fadeIn">
                  {/* Back Button */}
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      onClick={() => setActiveTab('home')}
                      className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow cursor-pointer transition border border-slate-700"
                    >
                      <span>←</span> Back to Dashboard
                    </button>
                  </div>

                  <div className="flex justify-between items-center">
                    <h3 className="font-black text-gray-400 uppercase">My Orders & Live Status (Latest on Top)</h3>
                    <button
                      onClick={() => {
                        const userMob = phone || localStorage.getItem('userMobile');
                        if (userMob) {
                          fetch(`${API_BASE_URL}/api/orders/customer/${userMob}`)
                            .then(res => res.json())
                            .then(data => setBackendOrders(data));
                          toast.success('Refreshed!');
                        }
                      }}
                      className="text-[10px] bg-slate-800 text-amber-400 px-2.5 py-1 rounded-lg border border-slate-700 cursor-pointer"
                    >
                      Refresh 🔄
                    </button>
                  </div>

                  {backendOrders.length === 0 ? (
                    <div className="text-center py-16 text-xs text-gray-400">📦 No active or past orders found.</div>
                  ) : (
                    backendOrders.map((ord, i) => (
                      <div
                        key={i}
                        className={`${
                          darkMode
                            ? 'bg-gradient-to-br from-slate-800 to-slate-850 border-slate-700/80 shadow-xl shadow-black/20'
                            : 'bg-white border-gray-200 shadow-md'
                        } p-4 rounded-3xl border space-y-2.5 transform hover:scale-[1.01] transition-all`}
                      >
                        <div className="flex justify-between items-center font-black">
                          <span className="text-amber-400">{ord.orderId || `#ORD-${ord.id}`}</span>
                          <div className="flex items-center gap-2">
                            {((ord.status || '').toLowerCase().includes('out for delivery') ||
                              ord.deliveryOtp ||
                              ord.delivery_otp) && (
                              <span className="bg-amber-500/20 border border-amber-500 text-amber-300 text-[10px] px-2.5 py-0.5 rounded-xl font-black tracking-wider shadow-inner">
                                OTP: {ord.deliveryOtp || ord.delivery_otp || '----'}
                              </span>
                            )}
                            <span className="text-[#fc8019] text-sm">₹{ord.totalAmount || ord.total}</span>
                          </div>
                        </div>

                        <p className="text-slate-300 font-medium">
                          <b>Shop:</b> {ord.shopName || ord.shop}
                        </p>
                        <p className="text-slate-400 text-[11px]">
                          <b>Items:</b> {ord.items}
                        </p>

                        <div className="flex justify-between items-center pt-2 border-t border-slate-700/60 text-[11px]">
                          <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-full font-bold animate-pulse">
                            ● {ord.status}
                          </span>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setActiveTrackingOrder(ord)}
                              className="bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 px-3 py-1.5 rounded-xl font-black flex items-center gap-1 shadow-md cursor-pointer"
                            >
                              <span>🛵 Track</span>
                            </button>

                            <button
                              onClick={() => {
                                const reorderItems = [
                                  {
                                    id: Date.now(),
                                    name: ord.items,
                                    price: ord.totalAmount || ord.total,
                                    qty: 1,
                                    shopId: ord.shopId || 1
                                  }
                                ];

                                setCart(reorderItems);
                                setIsPaymentScreen(true);
                                toast.success('✓ Re-order items loaded! Please complete payment.');
                              }}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-xl font-black text-[10px] shadow cursor-pointer"
                            >
                              🔄 Re-Order
                            </button>

                            <button
                              type="button"
                              onClick={() => downloadOrderReceipt(ord)}
                              aria-label="Download Receipt"
                              title="Download Receipt"
                              className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-2.5 py-1.5 rounded-xl font-black text-[10px] flex items-center gap-1 shadow cursor-pointer transition"
                            >
                              <Download size={14} />
                              <span>Receipt</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : activeTab === 'profile' ? (
    <div className="space-y-4 text-xs animate-fadeIn pb-12">
      
      {/* 👇 ఇక్కడ కొత్తగా బ్యాక్ బటన్ యాడ్ చేయండి */}
      <div className="flex items-center gap-2 mb-1">
        <button 
          onClick={() => setActiveTab('home')} 
          className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow cursor-pointer transition border border-slate-700"
        >
          <span>←</span> Back to Dashboard
        </button>
      </div>

      <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border border-slate-700/80 p-5 rounded-[32px] shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-28 h-28 bg-[#fc8019]/10 rounded-full blur-2xl"></div>
        
        <div className="flex items-center gap-4 relative z-10">
          <img src={userPhoto} alt="Profile" className="w-16 h-16 rounded-2xl border-2 border-[#fc8019] object-cover shadow-lg shrink-0" />
          <div className="flex-1 min-w-0 space-y-1">
            <h3 className="font-black text-base text-white truncate">{address.name || localStorage.getItem('userName') || 'Foodiee User'}</h3>
            <p className="text-slate-400 text-xs font-bold">+91 {address.mobile || phone || localStorage.getItem('userMobile')}</p>
            <button 
              onClick={() => {
                setEditProfileName(address.name || localStorage.getItem('userName') || '');
                setIsEditProfileModalOpen(true);
              }} 
              className="text-[10px] text-[#fc8019] font-black underline cursor-pointer hover:text-orange-400"
            >
              Edit Profile Details ✏️
            </button>
          </div>
        </div>
      </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div onClick={() => setActiveTab('history')} className="bg-slate-900/90 border border-slate-800 p-3 rounded-2xl text-center space-y-1 cursor-pointer hover:border-[#fc8019] transition">
                      <span className="text-lg">📦</span>
                      <p className="font-black text-white text-[11px]">Orders</p>
                      <p className="text-[9px] text-slate-400">Past & Live</p>
                    </div>

                    <div onClick={() => setActiveTab('wallet')} className="bg-slate-900/90 border border-slate-800 p-3 rounded-2xl text-center space-y-1 cursor-pointer hover:border-[#fc8019] transition">
                      <span className="text-lg">💰</span>
                      <p className="font-black text-white text-[11px]">Wallet</p>
                      <p className="text-[9px] text-emerald-400 font-bold">₹{walletBalance.toFixed(0)}</p>
                    </div>

                    <div onClick={() => setActiveTab('favorites')} className="bg-slate-900/90 border border-slate-800 p-3 rounded-2xl text-center space-y-1 cursor-pointer hover:border-[#fc8019] transition">
                      <span className="text-lg">❤️</span>
                      <p className="font-black text-white text-[11px]">Favorites</p>
                      <p className="text-[9px] text-slate-400">{favorites.length} Saved</p>
                    </div>
                  </div>

                  <div className="bg-slate-900/90 border border-slate-800 rounded-[32px] p-3 space-y-1 shadow-lg">
                    <button onClick={() => setIsWalletHistoryOpen(true)} className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-800/80 transition cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">💳</div>
                        <div className="text-left">
                          <p className="font-black text-white text-xs">Payment Details & Transactions</p>
                          <p className="text-[10px] text-slate-400">View all wallet history, order payments & IDs</p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-slate-400" />
                    </button>

                    <button onClick={() => setActiveTab('address')} className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-800/80 transition cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-orange-500/20 text-[#fc8019] flex items-center justify-center font-bold text-sm">📍</div>
                        <div className="text-left">
                          <p className="font-black text-white text-xs">Saved Addresses</p>
                          <p className="text-[10px] text-slate-400">Share, edit & add new delivery locations</p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-slate-400" />
                    </button>

                    <button onClick={() => setActiveTab('offers')} className="w-full flex items-center justify-between p-3.5 rounded-2xl hover:bg-slate-800/80 transition cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-sm">🎁</div>
                        <div className="text-left">
                          <p className="font-black text-white text-xs">* Offers & Rewards</p>
                          <p className="text-[10px] text-slate-400">Scratch cards hub & coupons</p>
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-slate-400" />
                    </button>
                  </div>

                  <div className="pt-1">
                    <button 
                      onClick={() => { setIsLoggedIn(false); localStorage.removeItem('userMobile'); localStorage.removeItem('userName'); }} 
                      className="w-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 py-4 rounded-2xl font-black text-xs shadow-lg flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <LogOut size={16} /> Logout from Foodiee
                    </button>
                  </div>
                </div>
              ) : null}

            </main>

            {!isPaymentScreen && !activeTrackingOrder && selectedCategory !== 'Print' && cart.length > 0 && (
              <div className="absolute bottom-14 inset-x-0 p-3 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800 z-40 shadow-2xl">
                <div className="bg-slate-950 text-white p-2.5 rounded-2xl flex justify-between items-center shadow-inner border border-slate-800">
                  <div>
                    <p className="text-[9px] text-slate-400 font-extrabold uppercase">{cart.reduce((a, b) => a + b.qty, 0)} Items Added</p>
                    <p className="text-xs font-black text-[#fc8019]">₹{subtotal + deliveryFee}</p>
                  </div>
                  <button onClick={() => setIsPaymentScreen(true)} className="bg-gradient-to-r from-[#fc8019] to-amber-500 text-slate-950 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1 shadow-md cursor-pointer">
                    <span>Proceed to Pay</span> <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}

            <nav className={`absolute bottom-0 inset-x-0 h-14 ${darkMode ? 'bg-slate-800/95 border-slate-700 text-slate-400' : 'bg-white/95 border-gray-200 text-gray-500'} backdrop-blur-md border-t flex justify-around items-center px-1 z-50 text-[10px] font-bold`}>
              <button onClick={() => { setActiveTab('home'); setSelectedCategory(null); setSelectedShop(null); setIsPaymentScreen(false); setActiveTrackingOrder(null); }} className={`flex flex-col items-center gap-0.5 transition ${activeTab === 'home' ? 'text-[#fc8019] scale-105' : 'hover:text-white'}`}>
                <ShoppingBag size={18} /><span>Home</span>
              </button>
              <button onClick={() => { setActiveTab('history'); setSelectedCategory(null); setSelectedShop(null); setIsPaymentScreen(false); setActiveTrackingOrder(null); }} className={`flex flex-col items-center gap-0.5 transition ${activeTab === 'history' ? 'text-[#fc8019] scale-105' : 'hover:text-white'}`}>
                <Clock size={18} /><span>History</span>
              </button>
              <button onClick={() => { setActiveTab('wallet'); setSelectedCategory(null); setSelectedShop(null); setIsPaymentScreen(false); setActiveTrackingOrder(null); }} className={`flex flex-col items-center gap-0.5 transition ${activeTab === 'wallet' ? 'text-[#fc8019] scale-105' : 'hover:text-white'}`}>
                <Wallet size={18} /><span>Wallet</span>
              </button>
              <button onClick={() => { setActiveTab('profile'); setSelectedCategory(null); setSelectedShop(null); setIsPaymentScreen(false); setActiveTrackingOrder(null); }} className={`flex flex-col items-center gap-0.5 transition ${activeTab === 'profile' ? 'text-[#fc8019] scale-105' : 'hover:text-white'}`}>
                <User size={18} /><span>Profile</span>
              </button>
            </nav>

          </div>
        )}

      </div>
    </div>
  );
}
