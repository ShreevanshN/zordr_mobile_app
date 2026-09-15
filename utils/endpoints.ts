// utils/endpoints.ts
// Centralized API endpoint definitions for the Zordr app.
// All API paths are defined here to avoid hardcoding endpoints across the codebase.

// ========================
// AUTH ENDPOINTS
// ========================
export const AUTH = {
  SEND_OTP: 'auth/send-otp',
  VERIFY_OTP: 'auth/verify-otp',
};

// ========================
// USER ENDPOINTS
// ========================
export const USER = {
  PROFILE: 'user/profile',
  PUSH_TOKEN: 'user/push-token',
};

// ========================
// CART ENDPOINTS
// ========================
export const CART = {
  GET: 'cart',
  ADD: 'cart/add',
  UPDATE: 'cart/update',
  REMOVE: (id: string) => `cart/remove/${id}`,
  CLEAR: 'cart/clear',
};

// ========================
// ORDER ENDPOINTS
// ========================
export const ORDERS = {
  LIST: 'orders',
  GET: (orderId: string) => `orders/${orderId}`,
  CANCEL: (orderId: string) => `orders/${orderId}/cancel`,
  RESCHEDULE: (orderId: string) => `orders/${orderId}/reschedule`,
  CANCELLATION_REASONS: 'orders/cancellation-reasons',
};

// ========================
// MENU ENDPOINTS
// ========================
export const MENU = {
  GET: (outletId: string) => `menu?outletId=${outletId}`,
  DEALS: (outletId: string) => `menu/deals?outletId=${outletId}`,
  SEARCH: (query: string) => `menu/items?search=${encodeURIComponent(query)}`,
  ITEMS: (params: string) => `menu/items?${params}`,
};

// ========================
// OUTLET ENDPOINTS
// ========================
export const OUTLETS = {
  LIST: (campus: string) => `outlets?campus=${encodeURIComponent(campus)}`,
  SLOTS: (outletId: string) => `outlets/${outletId}/slots`,
};

// ========================
// CAMPUS ENDPOINTS
// ========================
export const CAMPUSES = {
  LIST: 'campuses',
};

// ========================
// FAVORITES ENDPOINTS
// ========================
export const FAVORITES = {
  LIST: 'favorites',
  TOGGLE: (id: string) => `favorites/toggle/${id}`,
};

// ========================
// NOTIFICATIONS ENDPOINTS
// ========================
export const NOTIFICATIONS = {
  LIST: 'notifications',
  MARK_READ: (id: string) => `notifications/${id}/read`,
  MARK_ALL_READ: 'notifications/mark-all-read',
  CLEAR_ALL: 'notifications/clear-all',
};

// ========================
// LOYALTY ENDPOINTS
// ========================
export const LOYALTY = {
  STATUS: 'loyalty/status',
  REWARDS: 'loyalty/rewards',
  REDEEM: 'loyalty/redeem',
};

// ========================
// PAYMENT ENDPOINTS
// ========================
export const PAYMENTS = {
  CREATE_ORDER: 'payments/create-order',
  VERIFY: 'payments/verify',
};

// ========================
// OFFER ENDPOINTS
// ========================
export const OFFERS = {
  AVAILABLE: (outletId: string) => `offers/available?outletId=${outletId}`,
  VALIDATE: 'offers/validate',
};

// ========================
// PICKUP ENDPOINTS
// ========================
export const PICKUP = {
  VERIFY_SCAN: 'pickup/verify-scan',
};

// ========================
// REVIEW ENDPOINTS
// ========================
export const REVIEWS = {
  GET: (orderId: string) => `reviews/${orderId}`,
  POST: (orderId: string) => `reviews/${orderId}`,
};

// ========================
// BANNER ENDPOINTS
// ========================
export const BANNERS = {
  HOME: 'banners?type=home',
  CONFIRMATION: 'banners?type=confirmation',
};
