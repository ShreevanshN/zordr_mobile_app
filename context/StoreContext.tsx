import React, { createContext, useState, useContext, useEffect } from 'react';
import { apiFetch } from '../utils/api';
import { USER, CART, ORDERS, MENU, OUTLETS, CAMPUSES, FAVORITES, NOTIFICATIONS, LOYALTY, OFFERS } from '../utils/endpoints';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotificationsAsync } from '../utils/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAlert } from './AlertContext';

// --- Types ---
export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  outletId: string;
  outletName: string;
  isVeg: boolean;
  selectedOptions?: any[];
  isReadyToPick?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  dateOfBirth:string;
  gender:string;
  zCoins: number;
  campus?: string;
    profileImage?: string; // ✅ ADD THIS

  dietaryPreference?: string;
  allergies?: string[];
  notificationPreferences?: {
    orders: boolean;
    promo: boolean;
    chat: boolean;
  };
  streak?: number;
}

export interface Order {
  id: string;
  items: CartItem[];
  total: number;
  status:
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled'
  | 'out_for_delivery'
  | 'delivered'
  | 'picked_up'
  | 'expired';
  createdAt: string;
  isDeal?: boolean;
  discount?: string;
  originalPrice?: number;
  outletId: string;
  outletName: string;
  orderNumber: string;
  pickupTime?: string;
  paymentMethod?: string;
  paymentStatus?: 'paid' | 'unpaid' | 'failed';
  pickupSlot?: string;
  instructions?: string;
  updatedAt: string; // ISO String
   cancellationReason?: string; 
}

export interface Outlet {
  id: string;
  name: string;
  image: string;
  rating: number;
  deliveryTime?: string; // Optional or deprecated
  prepTime?: string;     // Backend sends this
  campus: string;
  isOpen: boolean;
}

export interface Campus {
  name: string;
  location: string;
    // code?: string; // ✅ ADD THIS
  campusCode?: string;

  city: string;
  state: string;
  activeOutlets?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  isVeg: boolean;
  rating?: number;
  votes?: number;
  isDeal?: boolean;
  discount?: string;
  originalPrice?: number;
  outletId: string;
  outletName: string;
  isReadyToPick?: boolean;
  prepTime?: number;
  inventoryCount?: number;
  dailyLimit?: number;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'order' | 'promo' | 'system';
  targetId?: string;
  createdAt: string;
}

// HARDCODED RANKS
export const RANKS = [
  { name: 'Starter', icon: 'Star', color: '#94a3b8', minOrders: 0 },
  { name: 'Silver', icon: 'Star', color: '#94a3b8', minOrders: 5 },
  { name: 'Gold', icon: 'Award', color: '#eab308', minOrders: 15 },
  { name: 'Platinum', icon: 'Crown', color: '#a855f7', minOrders: 30 },
  { name: 'Diamond', icon: 'Trophy', color: '#06b6d4', minOrders: 50 },
];

export interface UserStats {
  zCoins: number;
  loyaltyPoints: number;
  totalOrders: number;
  rank: string;
  nextRank: string | null;
  progress: number;
  pointsToNextRank: number;
  morningOrders: number;
  lunchOrders: number;
  snackOrders: number;
  weightedScore: number;
  currentRank: { name: string; icon: string; color: string; minOrders: number };
  weeklyOrders: number; // For backward compatibility if needed
  streak: number;
}

interface StoreContextType {
  user: UserProfile | null;
  authToken: string | null;
  isAuthenticated: boolean;
  isProfileComplete: boolean;
  isLoading: boolean;
  login: (data: { user: UserProfile; token: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (data: Partial<UserProfile>) => void;
  setLocalUser: (data: Partial<UserProfile>) => void;

  cart: CartItem[];
  addToCart: (item: any, qty: number, skipOutletCheck?: boolean) => Promise<void>;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, delta: number) => void;
  clearCart: () => Promise<void>;

  orders: Order[];
  placeOrder: (time: string, paymentMethod: string, specialInstructions?: string,  couponCode?: string,  orderType?: 'Dine In' | 'Takeaway'

) => Promise<Order>;
  cancelOrder: (id: string,reason?: string) => void;

  favorites: string[];
  toggleFavorite: (id: string) => void;
  favoriteItems: MenuItem[];


  outlets: Outlet[];
  campuses: Campus[];
  selectedCampus: string;
  setSelectedCampus: (campus: string) => void;

  activeOutletId: string | null;
  setActiveOutletId: (id: string) => void;

  deals: MenuItem[];
  menuItems: MenuItem[];
  categories: string[];
    isMenuLoading: boolean; // ✅ ADD HERE
  searchGlobalItems: (query: string) => Promise<MenuItem[]>;
  fetchMenuItems: (outletId: string) => Promise<void>;
  fetchDeals: (outletId: string) => Promise<void>;

  notifications: Notification[];
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAllNotifications: () => void;

  refreshApp: () => Promise<void>;
  stats: UserStats;
  getOutletSlots: (outletId: string) => Promise<any[]>;
}

// A user has finished registration only once they have a name saved.
// (campus can't be used here because login() always backfills a default campus,
// and the OTP step persists the user before profile setup is done.)
export const isProfileComplete = (user: UserProfile | null): boolean =>
  !!(user && typeof user.name === 'string' && user.name.trim().length > 0);

const StoreContext = createContext<StoreContextType | undefined>(undefined);
export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isLoggingOutRef = React.useRef(false);
  const queryClient = useQueryClient();
  const { showAlert } = useAlert();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [selectedCampus, setSelectedCampus] = useState('KITSW');
  const [activeOutletId, setActiveOutletId] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const pendingUpdatesRef = React.useRef<Record<string, number>>({});
  const updateTimeoutsRef = React.useRef<Record<string, any>>({});
  const lastMutationIdRef = React.useRef<Record<string, number>>({});


  // --- 1. INITIALIZATION ---
  useEffect(() => {
    const loadAuthData = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('authToken');
        const storedUser = await AsyncStorage.getItem('userData');

        if (storedToken && storedUser) {
          setAuthToken(storedToken);
          const parsedUser = JSON.parse(storedUser);
          setUser(parsedUser);
          if (parsedUser.campus) setSelectedCampus(parsedUser.campus);
        }
      } catch (error) {
        console.error('Failed to load auth data:', error);
      } finally {
        setIsAuthLoading(false);
      }
    };

    loadAuthData();

    // 🔒 Sync Push Token on launch if authenticated
    const syncToken = async () => {
      const token = await AsyncStorage.getItem('authToken');
      if (token) {
        const tokenResult = await registerForPushNotificationsAsync();
        if (tokenResult) {
          apiFetch(
            USER.PUSH_TOKEN,
            {
              method: 'POST',
              body: {
                pushToken: tokenResult.deviceToken || tokenResult.expoToken,
                expoPushToken: tokenResult.expoToken,
                deviceToken: tokenResult.deviceToken,
              },
            },
            token
          ).catch((err) => console.log('Token sync failed', err));
        }
      }
    };
    syncToken();

    // 🔒 Listen for 401 Unauthorized events from API
    const handleUnauthorized = () => {
      if (isLoggingOutRef.current) return; // 🚀 prevent double logout
      console.log('🔒 Session expired. Logging out.');
      logout();
    };

    // Lazy import or robust import
    import('../utils/events').then(({ globalEvents }) => {
      globalEvents.on('auth:unauthorized', handleUnauthorized);
    });

    return () => {
      import('../utils/events').then(({ globalEvents }) => {
        globalEvents.off('auth:unauthorized', handleUnauthorized);
      });
    };
  }, []);

  // --- 2. QUERIES ---
  const { data: outlets = [] } = useQuery({
    queryKey: ['outlets', selectedCampus],
    // queryFn: () => apiFetch(`outlets?campus=${selectedCampus}`),
    queryFn: () => apiFetch(OUTLETS.LIST(selectedCampus)),
    enabled: !!selectedCampus,
    staleTime: 1000 * 60 * 5,
  });

  const { data: campuses = [] } = useQuery({
    queryKey: ['campuses'],
    queryFn: () => apiFetch(CAMPUSES.LIST),
    staleTime: 1000 * 60 * 60, // 1 hour caching
  });

  const { data: cartData } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiFetch(CART.GET, {}, authToken || ''),
    enabled: !!authToken,
  });
  const cart = cartData?.items || [];

const { data: favoritesData = [] } = useQuery<MenuItem[]>({
  queryKey: ['favorites'],
  queryFn: () => apiFetch(FAVORITES.LIST, {}, authToken || ''),
  enabled: !!authToken,
});

const favorites = favoritesData.map((item) => item.id);
const favoriteItems = favoritesData;


  const { data: orders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiFetch(ORDERS.LIST, {}, authToken || ''),
    enabled: !!authToken,
    refetchInterval: 10000,
  });

  const { data: notifications = [], refetch: refetchNotifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch(NOTIFICATIONS.LIST, {}, authToken || ''),
    enabled: !!authToken,
  });

  const { data: loyaltyData, refetch: refetchLoyalty } = useQuery({
    queryKey: ['loyaltyStatus'],
    queryFn: () => apiFetch(LOYALTY.STATUS, {}, authToken || ''),
    enabled: !!authToken,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // --- NOTIFICATION TOAST LOGIC ---
  const notifiedIdsRef = React.useRef<Set<string>>(new Set());
  const isFirstNotificationLoad = React.useRef(true);

  useEffect(() => {
    if (notifications.length === 0) return;

    if (isFirstNotificationLoad.current) {
      // First load: just mark all existing as "seen" so we don't blast toasts
      notifications.forEach((n: Notification) => notifiedIdsRef.current.add(n.id));
      isFirstNotificationLoad.current = false;
      return;
    }

    notifications.forEach((n: Notification) => {
      // If it's unread AND we haven't notified about it yet
      if (!n.read && !notifiedIdsRef.current.has(n.id)) {
        notifiedIdsRef.current.add(n.id);

        // Show local notification (Toast)
        import('expo-notifications').then((Notifications) => {
          Notifications.scheduleNotificationAsync({
            content: {
              title: n.title,
              body: n.message,
              data: { type: n.type, targetId: n.targetId },
            },
            trigger: null, // Show immediately
          });
        });
      }
    });
  }, [notifications]);

  // --- GLOBAL SOUND LOGIC ---
  const previousStatusRef = React.useRef<{ [key: string]: string }>({});

  useEffect(() => {
    orders.forEach((order: Order) => {
      const prevStatus = previousStatusRef.current[order.id];
      const currentStatus = order.status;

      // Only play if status CHANGED and is not the initial load
      if (prevStatus && prevStatus !== currentStatus) {
        // Play sound based on NEW status
        import('../utils/sound').then(({ playSound }) => {
          if (currentStatus === 'confirmed') playSound('order_confirmed');
          else if (currentStatus === 'preparing') playSound('order_preparing');
          else if (currentStatus === 'ready') playSound('order_ready');
          else if (currentStatus === 'picked_up' || currentStatus === 'completed' || currentStatus === 'delivered') {
            playSound('order_pickup');
            import('expo-router').then(({ router }) => {
               router.push('/pickup-success');
            });
          }
        });
      }

      // Update ref
      previousStatusRef.current[order.id] = currentStatus;
    });
  }, [orders]);

  // const { data: outletMenuData } = useQuery({
  //   queryKey: ['menu', activeOutletId],
  //   queryFn: () => apiFetch(`menu?outletId=${activeOutletId}`, {}, authToken || ''),
  //   enabled: !!activeOutletId,
  // });

const { 
  data: outletMenuData,
  isLoading: isMenuLoading,
  isFetching: isMenuFetching,
} = useQuery({
  queryKey: ['menu', activeOutletId],
  queryFn: () => apiFetch(MENU.GET(activeOutletId!), {}, authToken || ''),
  enabled: !!activeOutletId,
  refetchInterval: 10000,
});

  const menuItems = (outletMenuData?.items || []).map((item: any) => ({
    ...item,
    outletId: activeOutletId,
  }));

  const categories = outletMenuData?.categories || ['All'];

  const { data: deals = [] } = useQuery({
    queryKey: ['deals', activeOutletId],
    queryFn: () => apiFetch(MENU.DEALS(activeOutletId!), {}, authToken || ''),
    enabled: !!activeOutletId,
  });

  // --- 3. MUTATIONS (With Optimistic Updates) ---

  const registerPushTokenMutation = useMutation({
    mutationFn: (tokenData: { expoToken: string; deviceToken: string }) =>
      apiFetch(
        USER.PUSH_TOKEN,
        {
          method: 'POST',
          body: {
            pushToken: tokenData.deviceToken || tokenData.expoToken,
            expoPushToken: tokenData.expoToken, // keep for backward compatibility or extra info
            deviceToken: tokenData.deviceToken,
          },
        },
        authToken || ''
      ),
  });

  const loginMutation = async (data: { user: UserProfile; token: string }) => {
    const userData = {
      ...data.user,
      dietaryPreference: (data.user as any).dietary || 'Veg',
      allergies: data.user.allergies || [],
      campus: data.user.campus || selectedCampus,
    };

    setUser(userData);
    setAuthToken(data.token);
    if (data.user.campus) setSelectedCampus(data.user.campus);

    try {
      await AsyncStorage.setItem('authToken', data.token);
      await AsyncStorage.setItem('userData', JSON.stringify(userData));

      const tokenResult = await registerForPushNotificationsAsync();
      if (tokenResult) registerPushTokenMutation.mutate(tokenResult);

      queryClient.invalidateQueries();
    } catch (error) {
      console.error('Login storage error:', error);
    }
  };

  const logout = async () => {

      isLoggingOutRef.current = true;

    setUser(null);
    setAuthToken(null);
    setActiveOutletId(null);
    queryClient.clear();
    try {
      await AsyncStorage.removeItem('authToken');
      await AsyncStorage.removeItem('userData');
    } catch (error) {
      console.error(error);
    }

      setTimeout(() => {
    isLoggingOutRef.current = false;
  }, 1000);
  };

  const mergeCartWithOptimistic = (serverCart: any) => {
    if (!serverCart || !serverCart.items) return serverCart;
    const mergedItems = serverCart.items.map((item: any) => {
      const pendingQty = pendingUpdatesRef.current[item.id];
      if (pendingQty !== undefined) {
        return { ...item, quantity: pendingQty };
      }
      return item;
    });

    // Check for items that are in pendingUpdates but NOT in serverCart yet (newly added items)
    const existingIds = new Set(serverCart.items.map((i: any) => i.id));
    Object.keys(pendingUpdatesRef.current).forEach((id) => {
      if (!existingIds.has(id)) {
        const qty = pendingUpdatesRef.current[id];
        if (qty > 0) {
          const currentCart = queryClient.getQueryData(['cart']) as any;
          const item = currentCart?.items?.find((i: any) => i.id === id);
          if (item) {
            mergedItems.push({ ...item, quantity: qty });
          }
        }
      }
    });

    return { ...serverCart, items: mergedItems };
  };

  const addToCartMutation = useMutation({
    mutationFn: ({ itemId, quantity, mutationId }: { itemId: string; quantity: number; mutationId: number }) =>
      apiFetch(CART.ADD, { method: 'POST', body: { itemId, quantity } }, authToken || ''),
    onSuccess: (data, variables) => {
      if (variables.mutationId === lastMutationIdRef.current[variables.itemId]) {
        queryClient.setQueryData(['cart'], mergeCartWithOptimistic(data));
      }
    },
  });

  const removeFromCartMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(CART.REMOVE(id), { method: 'DELETE' }, authToken || ''),
    // OPTIMISTIC UPDATE: Remove instantly
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
      const previousCart = queryClient.getQueryData(['cart']);

      queryClient.setQueryData(['cart'], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.filter((item: any) => item.id !== id),
        };
      });
      return { previousCart };
    },
    onError: (err, id, context: any) => {
      queryClient.setQueryData(['cart'], context.previousCart);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart'], mergeCartWithOptimistic(data));
    },
  });

  const updateQtyMutation = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number; mutationId: number }) =>
      apiFetch(CART.UPDATE, { method: 'PUT', body: { itemId, quantity } }, authToken || ''),
    onError: (err, vars, context: any) => {
      // If error, refetch to sync with server
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
    onSuccess: (data, variables) => {
      // Only update cache if this was the latest requested mutation for this specific item
      if (variables.mutationId === lastMutationIdRef.current[variables.itemId]) {
        queryClient.setQueryData(['cart'], mergeCartWithOptimistic(data));
      } else {
        console.log('Skipping stale cart update for', variables.itemId);
      }
    },
  });

  const clearCartMutation = useMutation({
    mutationFn: () => apiFetch(CART.CLEAR, { method: 'DELETE' }, authToken || ''),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['cart'] });
      const previousCart = queryClient.getQueryData(['cart']);
      queryClient.setQueryData(['cart'], { items: [], summary: { total: 0, itemCount: 0 } });
      return { previousCart };
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['cart'], data);
    },
  });

  const placeOrderMutation = useMutation({
    mutationFn: (data: any) => apiFetch(ORDERS.LIST, { method: 'POST', body: data }, authToken || ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      // Instantly clear cart locally since order is placed
      queryClient.setQueryData(['cart'], { items: [], summary: { total: 0, itemCount: 0 } });
    },
  });

 const cancelOrderMutation = useMutation({
  mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
    apiFetch(
      ORDERS.CANCEL(id),
      {
        method: 'PUT',
        body: {
          reason: reason || "NO_REASON",
        },
      },
      authToken || ''
    ),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  },
});

  const toggleFavoriteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(FAVORITES.TOGGLE(id), { method: 'POST' }, authToken || ''),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  // const updateUserMutation = useMutation({
  //   mutationFn: (data: any) =>
  //     apiFetch('user/profile', { method: 'PUT', body: data }, authToken || ''),
  //   onSuccess: (newData) => {
  //     setUser((prev) => {
  //       if (!prev) return null;
  //       const updated = { ...prev, ...newData };
  //       AsyncStorage.setItem('userData', JSON.stringify(updated));
  //       return updated;
  //     });
  //   },
  // });


const updateUserMutation = useMutation({
  mutationFn: async (data: Partial<UserProfile>) => {
    return await apiFetch(
      USER.PROFILE,
      {
        method: 'PUT',
        body: data,
      },
      authToken || ''
    );
  },
  onSuccess: async (newData) => {
    setUser((prev) => {
      if (!prev) return null;

      const updatedUser: UserProfile = {
        ...prev,
        ...newData,
        profileImage: newData.profileImage ?? prev.profileImage,
      };

      AsyncStorage.setItem('userData', JSON.stringify(updatedUser)).catch(
        console.error
      );

      return updatedUser;
    });
  },
});


  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(NOTIFICATIONS.MARK_READ(id), { method: 'PUT' }, authToken || ''),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiFetch(NOTIFICATIONS.MARK_ALL_READ, { method: 'POST' }, authToken || ''),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const clearAllNotificationsMutation = useMutation({
    mutationFn: () => apiFetch(NOTIFICATIONS.CLEAR_ALL, { method: 'DELETE' }, authToken || ''),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const setLocalUser = (data: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data } as UserProfile;
      AsyncStorage.setItem('userData', JSON.stringify(updated)).catch(console.error);
      return updated;
    });
  };

  const addToCart = React.useCallback(async (item: any, qty: number, skipOutletCheck = false) => {
    if (!authToken) return;

    // Check for daily limit
    const maxAvailable = (item.dailyLimit !== undefined && item.inventoryCount !== undefined) 
      ? (item.dailyLimit - item.inventoryCount) 
      : Infinity;
    
    // Find current quantity in cart
    const currentQtyInCart = (queryClient.getQueryData(['cart']) as any)?.items?.find((i: CartItem) => i.id === item.id)?.quantity || 0;
    
    if (currentQtyInCart + qty > maxAvailable) {
      showAlert({
        title: 'Limit Reached',
        message: `Only ${maxAvailable} units of ${item.name} are available today.`,
        type: 'error',
      });
      return;
    }

    // Check for different outlet
    if (!skipOutletCheck && cart.length > 0 && item.outletId && cart[0].outletId !== item.outletId) {
      showAlert({
        title: 'Start New Order?',
        message: `Your cart contains items from ${cart[0].outletName}. Would you like to clear it and add items from ${item.outletName}?`,
        type: 'warning',
        buttons: [
          { text: 'Cancel', onPress: () => { }, style: 'cancel' },
          {
            text: 'Clear & Add',
            style: 'destructive',
            onPress: async () => {
              await clearCartMutation.mutateAsync();
              await addToCart(item, qty, true);
            },
          },
        ],
      });
      return;
    }

    const newQty = currentQtyInCart + qty;
    
    // Track mutation version
    lastMutationIdRef.current[item.id] = (lastMutationIdRef.current[item.id] || 0) + 1;
    const currentMutationId = lastMutationIdRef.current[item.id];

    // OPTIMISTIC UPDATE: Update UI instantly
    queryClient.setQueryData(['cart'], (old: any) => {
      const items = old?.items ? [...old.items] : [];
      const existingIndex = items.findIndex((i: any) => i.id === item.id);
      
      if (existingIndex > -1) {
        items[existingIndex] = { ...items[existingIndex], quantity: newQty };
      } else {
        items.push({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: newQty,
          image: item.image,
          outletId: item.outletId,
          outletName: item.outletName,
          isVeg: item.isVeg,
        });
      }
      
      return {
        ...old,
        items,
        summary: {
          ...old?.summary,
          itemCount: (old?.summary?.itemCount || 0) + qty,
          total: (old?.summary?.total || 0) + (item.price * qty),
        }
      };
    });

    // DEBOUNCE API SYNC
    if (updateTimeoutsRef.current[item.id]) {
      clearTimeout(updateTimeoutsRef.current[item.id]);
    }

    pendingUpdatesRef.current[item.id] = newQty;
    updateTimeoutsRef.current[item.id] = setTimeout(() => {
      const finalQty = pendingUpdatesRef.current[item.id];
      if (finalQty !== undefined) {
        // If it was already in cart, use updateMutation, otherwise use addMutation
        if (currentQtyInCart > 0) {
          updateQtyMutation.mutate({ itemId: item.id, quantity: finalQty, mutationId: currentMutationId });
        } else {
          addToCartMutation.mutate({ itemId: item.id, quantity: finalQty, mutationId: currentMutationId });
        }
      }
      delete updateTimeoutsRef.current[item.id];
      delete pendingUpdatesRef.current[item.id];
    }, 400);

  }, [authToken, cart, clearCartMutation, addToCartMutation, updateQtyMutation, showAlert, queryClient]);

  const updateQuantity = React.useCallback((id: string, delta: number) => {
    // 1. Get current cart from cache to identify the item
    const currentCartData = queryClient.getQueryData(['cart']) as any;
    const currentItems = currentCartData?.items || [];
    const item = currentItems.find((i: CartItem) => i.id === id);
    if (!item) return;

    if (delta > 0) {
      const menuItem = menuItems.find((m: MenuItem) => m.id === id);
      if (menuItem && menuItem.dailyLimit !== undefined && menuItem.inventoryCount !== undefined) {
        const maxAvailable = menuItem.dailyLimit - menuItem.inventoryCount;
        if (item.quantity + delta > maxAvailable) {
          showAlert({
            title: 'Limit Reached',
            message: `Only ${maxAvailable} units of ${item.name} are available today.`,
            type: 'error',
          });
          return;
        }
      }
    }

    const newQty = item.quantity + delta;
    
    // 2. Track mutation version to avoid race conditions
    lastMutationIdRef.current[id] = (lastMutationIdRef.current[id] || 0) + 1;
    const currentMutationId = lastMutationIdRef.current[id];

    // 3. OPTIMISTIC UPDATE: Update UI instantly
    queryClient.setQueryData(['cart'], (old: any) => {
      if (!old) return old;
      if (newQty <= 0) {
        return {
          ...old,
          items: old.items.filter((i: any) => i.id !== id),
        };
      }
      return {
        ...old,
        items: old.items.map((i: any) => (i.id === id ? { ...i, quantity: newQty } : i)),
      };
    });

    // 4. DEBOUNCE API SYNC
    if (updateTimeoutsRef.current[id]) {
      clearTimeout(updateTimeoutsRef.current[id]);
    }

    if (newQty <= 0) {
      removeFromCartMutation.mutate(id);
    } else {
      pendingUpdatesRef.current[id] = newQty;
      updateTimeoutsRef.current[id] = setTimeout(() => {
        const finalQty = pendingUpdatesRef.current[id];
        if (finalQty !== undefined) {
          updateQtyMutation.mutate({ itemId: id, quantity: finalQty, mutationId: currentMutationId });
        }
        delete updateTimeoutsRef.current[id];
        delete pendingUpdatesRef.current[id];
      }, 350); // Reduced delay to 350ms for snappier feel
    }
  }, [menuItems, removeFromCartMutation, updateQtyMutation, showAlert, queryClient]);

  const placeOrder = React.useCallback(
    async (
      time: string,
      paymentMethod: string,
      specialInstructions?: string,
      couponCode?: string,
      orderType?: 'Dine In' | 'Takeaway'
    ): Promise<Order> => {
      if (!authToken) throw new Error('User not authenticated');
      try {
        const body: any = {
          items: cart.map((item: CartItem) => ({
            id: item.id,
            quantity: item.quantity,
          })),
          pickupSlot: time,
          pickupTime: time,
          outletId: cart[0]?.outletId,
          paymentMethod: paymentMethod,
          specialInstructions: specialInstructions,
          orderType: orderType === 'Dine In' ? 'Dine In' : 'Takeaway',
        };

        // ✅ Only attach coupon if it exists
        if (couponCode) {
          body.couponCode = couponCode;
        }

        const result = await placeOrderMutation.mutateAsync(body);

        return result as Order;
      } catch (error: any) {
        showAlert({
          title: 'Order Failed',
          message: error.message || 'Something went wrong while placing your order.',
          type: 'error',
        });
        throw error;
      }
    },
    [authToken, placeOrderMutation, cart, showAlert]
  );

  const searchGlobalItems = async (query: string) => {
    if (!authToken) return [];
    return apiFetch(MENU.SEARCH(query), {}, authToken);
  };

  const refreshApp = async () => {
    await queryClient.refetchQueries();
  };

  const getOutletSlots = async (outletId: string) => {
    if (!authToken) return [];
    const response = await apiFetch(OUTLETS.SLOTS(outletId), {}, authToken);
    return response || [];
  };

  const stats: UserStats = React.useMemo(() => {
    const completedOrdersValue = orders.filter(
      (o: Order) => o.status === 'completed' || o.status === 'delivered'
    ).length;

    // Default rank info if API is not yet loaded or fails
    const defaultRankInfo = { name: 'Starter', icon: 'Star', color: '#94a3b8', minOrders: 0 };
    
    // Find rank info from hardcoded RANKS or use default
    const getRankInfo = (rankName: string) => {
      const found = RANKS.find(r => r.name.toLowerCase() === rankName.toLowerCase());
      return found || { ...defaultRankInfo, name: rankName };
    };

    if (loyaltyData) {
      return {
        zCoins: loyaltyData.zCoins ?? 0,
        loyaltyPoints: loyaltyData.loyaltyPoints ?? 0,
        totalOrders: loyaltyData.totalOrders ?? 0,
        rank: loyaltyData.rank ?? 'Starter',
        nextRank: loyaltyData.nextRank ?? null,
        progress: loyaltyData.progress ?? 0,
        pointsToNextRank: loyaltyData.pointsToNextRank ?? 0,
        morningOrders: loyaltyData.morningOrders ?? 0,
        lunchOrders: loyaltyData.lunchOrders ?? 0,
        snackOrders: loyaltyData.snackOrders ?? 0,
        weightedScore: loyaltyData.weightedScore ?? 0,
        currentRank: getRankInfo(loyaltyData.rank || 'Starter'),
        weeklyOrders: loyaltyData.totalOrders ?? completedOrdersValue, // Using totalOrders from API
        streak: user?.streak || 0,
      };
    }

    // Fallback to client-side logic if API data is missing
    let currentRankIndex = 0;
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (completedOrdersValue >= RANKS[i].minOrders) {
        currentRankIndex = i;
        break;
      }
    }

    const currentRank = RANKS[currentRankIndex];
    const nextRank = currentRankIndex < RANKS.length - 1 ? RANKS[currentRankIndex + 1] : null;
    const progress = nextRank
      ? ((completedOrdersValue - currentRank.minOrders) / (nextRank.minOrders - currentRank.minOrders)) *
      100
      : 100;

    return {
      zCoins: user?.zCoins ?? 0,
      loyaltyPoints: 0,
      totalOrders: completedOrdersValue,
      rank: currentRank.name,
      nextRank: nextRank?.name || null,
      progress: Math.min(Math.max(progress, 0), 100),
      pointsToNextRank: nextRank ? nextRank.minOrders - completedOrdersValue : 0,
      morningOrders: 0,
      lunchOrders: 0,
      snackOrders: 0,
      weightedScore: 0,
      currentRank: currentRank,
      weeklyOrders: completedOrdersValue,
      streak: user?.streak || 0,
    };
  }, [orders, user?.streak, loyaltyData, user?.zCoins]);

  const value: StoreContextType = React.useMemo(() => ({
    user,
    authToken,
    isAuthenticated: !!authToken,
    isProfileComplete: isProfileComplete(user),
    isLoading: isAuthLoading,
    login: loginMutation,
    logout,
    updateUser: (data) => updateUserMutation.mutate(data),
    setLocalUser,

    cart,
    addToCart,
    removeFromCart: (id) => removeFromCartMutation.mutate(id),
    updateQuantity,
    clearCart: () => clearCartMutation.mutateAsync(),

    orders,
    placeOrder,
    cancelOrder: (id: string, reason?: string) => cancelOrderMutation.mutate({ id, reason }),

    favorites,
    toggleFavorite: (id) => toggleFavoriteMutation.mutate(id),
    favoriteItems,

    outlets,
    campuses,
    selectedCampus,
    setSelectedCampus,
    isMenuLoading,
    activeOutletId,
    setActiveOutletId,

    deals,
    menuItems,
    
    categories,
    searchGlobalItems,
    fetchMenuItems: async (outletId: string) => {
      await queryClient.refetchQueries({ queryKey: ['menu', outletId] });
    },
    fetchDeals: async (outletId: string) => {
      await queryClient.refetchQueries({ queryKey: ['deals', outletId] });
    },

    notifications,
    fetchNotifications: async () => {
      await refetchNotifications();
    },
    markAsRead: (id) => markReadMutation.mutate(id),
    markAllAsRead: () => markAllReadMutation.mutate(),
    clearAllNotifications: () => clearAllNotificationsMutation.mutate(),

    refreshApp,
    stats,
    getOutletSlots,
  }), [
    user, authToken, isAuthLoading, cart, orders, favorites, outlets, campuses, selectedCampus, activeOutletId, deals, menuItems, categories, notifications, stats,
    addToCart, updateQuantity, placeOrder, searchGlobalItems, refreshApp, getOutletSlots,
    loginMutation, updateUserMutation, removeFromCartMutation, updateQtyMutation, clearCartMutation, cancelOrderMutation, toggleFavoriteMutation,
    markReadMutation, markAllReadMutation, clearAllNotificationsMutation, refetchNotifications, queryClient
  ]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
