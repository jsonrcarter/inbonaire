export function getBaseUrl(): string {
  const domain = process.env["EXPO_PUBLIC_DOMAIN"];
  if (domain) return `https://${domain}`;
  return "";
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers as Record<string, string>),
    },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => `HTTP ${res.status}`);
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface User {
  id: number;
  name?: string;
  email?: string;
  username?: string;
  accountId?: string;
  role?: string;
  walletBalance?: number | string;
  profileImageUrl?: string;
}

export interface Business {
  id: number;
  name: string;
  category?: string;
  description?: string;
  imageUrl?: string;
  profileImageUrl?: string;
  coverImageUrl?: string;
  rating?: number;
  isActive?: boolean;
  isOpen?: boolean;
  openingHours?: Record<string, { open: string; close: string }> | string;
  address?: string;
  phone?: string;
  deliveryTime?: string;
  minOrder?: number | string;
}

export interface MenuItem {
  id: number;
  name: string;
  description?: string;
  price: number | string;
  category?: string;
  imageUrl?: string;
  isAvailable?: boolean;
  dietaryTags?: string[];
}

export interface Order {
  id: number;
  status: string;
  totalAmount?: number | string;
  total?: number | string;
  createdAt: string;
  items?: OrderItem[];
  businessId?: number;
  businessName?: string;
  serviceType?: string;
}

export interface OrderItem {
  id: number;
  name: string;
  quantity: number;
  price: number | string;
}

export interface WalletBalance {
  balance: number | string;
}

export interface WalletTransaction {
  id: number;
  type: string;
  amount: number | string;
  description?: string;
  note?: string;
  createdAt: string;
  status?: string;
}

export async function getUser(): Promise<User | null> {
  try {
    const data = await apiFetch<User | { user?: User }>("/api/user");
    if (data && typeof data === "object" && "user" in data && data.user) {
      return data.user;
    }
    return data as User;
  } catch {
    return null;
  }
}

export async function login(identifier: string, password: string): Promise<User> {
  const data = await apiFetch<User | { user?: User }>("/api/login", {
    method: "POST",
    body: JSON.stringify({ identifier, password }),
  });
  if (data && typeof data === "object" && "user" in data && data.user) {
    return data.user;
  }
  return data as User;
}

export async function logout(): Promise<void> {
  await apiFetch("/api/logout", { method: "POST" });
}

export async function getBusinesses(params?: {
  category?: string;
  search?: string;
}): Promise<Business[]> {
  const qp = new URLSearchParams();
  if (params?.category && params.category !== "All") {
    qp.set("category", params.category);
  }
  if (params?.search) {
    qp.set("search", params.search);
  }
  const qs = qp.toString() ? `?${qp.toString()}` : "";
  const data = await apiFetch<Business[] | { businesses?: Business[]; data?: Business[] }>(
    `/api/businesses${qs}`
  );
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    if ("businesses" in data && Array.isArray(data.businesses)) return data.businesses;
    if ("data" in data && Array.isArray(data.data)) return data.data;
  }
  return [];
}

export async function getBusiness(id: number): Promise<Business> {
  const data = await apiFetch<Business | { business?: Business }>(`/api/businesses/${id}`);
  if (data && typeof data === "object" && "business" in data && data.business) {
    return data.business;
  }
  return data as Business;
}

export async function getMenuItems(businessId: number): Promise<MenuItem[]> {
  const data = await apiFetch<MenuItem[] | { items?: MenuItem[]; menuItems?: MenuItem[] }>(
    `/api/menu-items/${businessId}`
  );
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    if ("items" in data && Array.isArray(data.items)) return data.items;
    if ("menuItems" in data && Array.isArray(data.menuItems)) return data.menuItems;
  }
  return [];
}

export async function getMyOrders(): Promise<Order[]> {
  const data = await apiFetch<Order[] | { orders?: Order[] }>("/api/orders/my");
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && "orders" in data && Array.isArray(data.orders)) {
    return data.orders;
  }
  return [];
}

export async function getWalletBalance(): Promise<WalletBalance> {
  return apiFetch<WalletBalance>("/api/wallet/balance");
}

export async function getWalletTransactions(userId: number): Promise<WalletTransaction[]> {
  const data = await apiFetch<WalletTransaction[] | { transactions?: WalletTransaction[] }>(
    `/api/wallet/transactions/${userId}`
  );
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && "transactions" in data && Array.isArray(data.transactions)) {
    return data.transactions;
  }
  return [];
}
