import { fromByteArray } from 'base64-js';
import * as SecureStore from 'expo-secure-store';

const host = (process.env.EXPO_PUBLIC_API_HOST || 'http://10.0.2.2').replace(/\/$/, '');
const base = {
  products: process.env.EXPO_PUBLIC_PRODUCT_API_URL || host + ':5001',
  users: process.env.EXPO_PUBLIC_USER_API_URL || host + ':5100',
  cart: process.env.EXPO_PUBLIC_CART_API_URL || host + ':5002',
  orders: process.env.EXPO_PUBLIC_TRANSACTION_API_URL || host + ':5004',
  payments: process.env.EXPO_PUBLIC_PAYMENT_API_URL || host + ':5101',
};
const group = '/tokyo/gropup';
const auth = '/tokyo/api-auth';
const sessionKey = 'tokyogo.customer.session';
const encode = encodeURIComponent;

export type Tokens = { accessToken: string; refreshToken: string };
export type Unit = {
  id?: string;
  unit: string;
  convertQuantity?: number;
  sellPrice: number;
  discountPrice?: number | null;
  status?: string;
};
export type Product = {
  productId: string;
  productName: string;
  category: string;
  status: string;
  url?: string;
  isHot?: boolean;
  unitList: Unit[];
};
export type ProductDetail = {
  id: string; name: string; description?: string; stock?: number; brand?: string; baseWeight?: number;
  category?: string; status?: string; unitList: (Unit & { convertUnit?: number })[];
  imageList: { url: string; isPrimary: boolean }[];
  groupSlug?: string | null; variantName?: string | null;
};
export type ProductVariant = {
  productId: string; productName: string; variantName?: string | null; status?: string; url?: string | null;
};
export type Category = { id: string; categoryName: string; imageUrl?: string };
export type SubCategory = { id: string; subCategory: string };
export type CartItem = {
  cartDetailId: string; productId: string; productName: string; productUnit: string;
  quantity: number; price: number; subTotal: number; productUrl?: string;
};
export type Cart = { itemList: CartItem[]; grandTotal: number };
export type Address = {
  addressId: string; recipientName: string; recipientPhoneNumber: string; address: string;
  city: string; province: string; postalCode: string; isDefaultShipping: boolean;
};
export type AddressInput = {
  fullAddress: string; province: string; notes: string; recipientName: string; recipientPhone: string;
  city: string; postalCode: string;
};
export type Delivery = { code: string; label: string; description: string; requiresAddress: boolean };
export type Order = { transactionId: string; orderId: string; status: string; grandTotal: number };
export type OrderDetail = Order & {
  items: { productName: string; productUnit: string; quantity: number; subTotal: number }[];
};
export type Channel = {
  code: string; label: string; method: string; requiresProof?: boolean; qrImageUrl?: string;
  accountName?: string; accountNumber?: string; instruction?: string;
};
export type Payment = {
  paymentId: string; orderId: string; status: string; amount: number; method?: string;
  selectedChannel?: Channel; availableChannels: Channel[]; proofImageUrl?: string; proofUploadedAt?: string;
  requiresProof?: boolean; rejectionReason?: string; secondsRemaining: number;
};
type Page<T> = { items: T[]; total_pages: number; total_items?: number };
type Listener = (session: Tokens | null) => void;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let session: Tokens | null = null;
let sessionVersion = 0;
let accountVersion = 0;
let refreshing: Promise<void> | null = null;
let sessionWrites: Promise<void> = Promise.resolve();
const listeners = new Set<Listener>();

export async function restoreSession() {
  const data = await SecureStore.getItemAsync(sessionKey);
  if (data) session = JSON.parse(data) as Tokens;
  return session;
}

export function subscribeSession(listener: Listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function saveSession(value: Tokens | null) {
  sessionVersion++;
  session = value;
  listeners.forEach((listener) => listener(value));
  sessionWrites = sessionWrites.catch(() => {}).then(() => value
    ? SecureStore.setItemAsync(sessionKey, JSON.stringify(value))
    : SecureStore.deleteItemAsync(sessionKey));
  await sessionWrites;
}

export function apiImage(value?: string | null, service: 'products' | 'payments' = 'products') {
  if (!value) return undefined;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(value)) {
    return base[service] + value.replace(/^https?:\/\/[^/]+/, '');
  }
  if (/^https?:\/\//.test(value)) return value;
  return base[service] + '/' + value.replace(/^\/+/, '');
}

async function requestResponse(url: string, init: RequestInit, signedIn: boolean): Promise<Response> {
  const token = session?.accessToken;
  const account = accountVersion;
  if (signedIn && !token) throw new ApiError(401, 'Silakan masuk terlebih dahulu.');

  const send = (accessToken?: string) => {
    const headers = new Headers(init.headers);
    if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken);
    if (typeof init.body === 'string') {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, { ...init, headers });
  };

  let response = await send(signedIn ? token : undefined);
  if (signedIn && (response.status === 401 || response.status === 403) && session && accountVersion === account) {
    if (session.accessToken === token) await refreshSession();
    if (session && accountVersion === account) response = await send(session.accessToken);
  }
  return response;
}

async function request<T>(url: string, init: RequestInit = {}, signedIn = false): Promise<T> {
  const response = await requestResponse(url, init, signedIn);
  if (response.status === 204) return undefined as T;
  // Some endpoints, such as register, answer with plain text.
  if (response.ok && response.headers.get('content-type')?.startsWith('text/plain')) return (await response.text()) as T;
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, body?.message || 'Permintaan gagal. Coba kembali.');
  if (body === null) throw new ApiError(response.status, 'Respons toko tidak dapat dibaca.');
  return (typeof body === 'object' && 'data' in body ? body.data : body) as T;
}

function uploadRequest<T>(url: string, body: FormData): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    if (session?.accessToken) xhr.setRequestHeader('Authorization', 'Bearer ' + session.accessToken);
    xhr.responseType = 'json';
    xhr.onload = () => {
      const response = xhr.response;
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new ApiError(xhr.status, response?.message || 'Unggahan foto gagal. Coba lagi.'));
        return;
      }
      if (!response || typeof response !== 'object') {
        reject(new ApiError(xhr.status, 'Respons unggahan foto tidak dapat dibaca.'));
        return;
      }
      resolve(('data' in response ? response.data : response) as T);
    };
    xhr.onerror = () => reject(new ApiError(0, 'Jaringan gagal mengunggah foto. Periksa koneksi lalu coba lagi.'));
    xhr.ontimeout = () => reject(new ApiError(0, 'Unggahan foto melewati batas waktu. Coba lagi.'));
    xhr.timeout = 30_000;
    xhr.send(body);
  });
}

function refreshSession() {
  if (refreshing) return refreshing;
  const token = session?.refreshToken;
  if (!token) return Promise.resolve();
  const version = sessionVersion;

  refreshing = request<Tokens>(base.users + auth + '/refresh', post({ refreshToken: token }))
    .then(async (next) => {
      if (version === sessionVersion) await saveSession(next);
    })
    .catch(async (cause) => {
      if (version === sessionVersion && cause instanceof ApiError && [400, 401, 403].includes(cause.status)) {
        await saveSession(null);
      } else {
        throw cause;
      }
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

function post(body: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(body) };
}

export async function signIn(phoneNumber: string, pin: string) {
  const result = await request<Tokens>(base.users + auth + '/login', post({ phoneNumber, pin }));
  accountVersion++;
  await saveSession(result);
}

export async function signOut() {
  const old = session;
  accountVersion++;
  await saveSession(null);
  if (old) await request(base.users + auth + '/delete', post({ refreshToken: old.refreshToken })).catch(() => {});
}

const productUrl = base.products + group + '/product';
const cartUrl = base.cart + group + '/cart';
const orderUrl = base.orders + group + '/transaction';
const paymentUrl = base.payments + group + '/payment';

async function loadPaymentProof(paymentId: string) {
  const response = await requestResponse(paymentUrl + '/' + encode(paymentId) + '/proof', {}, true);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(response.status, error?.message || 'Foto bukti belum dapat dimuat.');
  }
  const type = response.headers.get('content-type');
  if (!type || !/^image\/(?:jpeg|png|webp)$/i.test(type)) {
    throw new ApiError(response.status, 'Foto bukti tidak dapat dibaca.');
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  return `data:${type};base64,${fromByteArray(bytes)}`;
}

export const shop = {
  featured: () => request<Product[]>(productUrl),
  arrivals: () => request<Product[]>(productUrl + '/arrival'),
  hot: () => request<Product[]>(productUrl + '/hot').catch((cause) => {
    if (cause instanceof ApiError && cause.status === 404) return [] as Product[];
    throw cause;
  }),
  newProducts: () => request<Product[]>(productUrl + '/new').catch((cause) => {
    if (cause instanceof ApiError && cause.status === 404) return [] as Product[];
    throw cause;
  }),
  categories: () => request<Category[]>(base.products + group + '/category/list-category'),
  subcategories: (parentId: string) =>
    request<SubCategory[]>(base.products + group + '/category/list-subcategory/' + encode(parentId)).catch((cause) => {
      if (cause instanceof ApiError && cause.status === 404) return [] as SubCategory[];
      throw cause;
    }),
  catalog: (
    currentPage: number,
    search?: string,
    categoryParentId?: string,
    subCategoryId?: string,
    sortBy = 'name',
    sortOrder = 'ASC',
  ) =>
    request<Page<Product>>(productUrl + '/list', post({
      currentPage, pageSize: 24, sortBy, sortOrder,
      requestDto: {
        categoryParentId: categoryParentId || null,
        subCategoryId: subCategoryId || null,
        search: search || null,
      },
    })),
  product: (id: string) => request<ProductDetail>(productUrl + '/detail/' + encode(id)),
  variants: (groupSlug: string) =>
    request<ProductVariant[]>(productUrl + '/' + encode(groupSlug) + '/variants').catch((cause) => {
      if (cause instanceof ApiError && cause.status === 404) return [] as ProductVariant[];
      throw cause;
    }),
  register: (name: string, phoneNumber: string, pin: string, confirmationPin: string) =>
    request(base.users + '/tokyo/register', post({ name, phoneNumber, pin, confirmationPin })),
  profile: () => request<{ name: string; phoneNumber: string }>(base.users + auth + '/me', {}, true),
  addresses: () => request<Address[]>(base.users + '/tokyogo/user/address/list', {}, true),
  addAddress: (data: AddressInput) => request(base.users + '/tokyogo/user/address', post(data), true),
  cart: () => request<Cart>(cartUrl + '/list', {}, true),
  add: (productId: string, unitId: string, quantity: number) =>
    request(cartUrl, post({ productId, unit: [unitId], quantity }), true),
  update: (productId: string, cartDetailId: string, quantity: number) =>
    request(cartUrl + '/' + encode(productId) + '/quantity/?cartDetailId=' + encode(cartDetailId), { method: 'PATCH', body: JSON.stringify(quantity) }, true),
  remove: (cartDetailId: string) =>
    request(cartUrl + '/' + encode(cartDetailId), { method: 'DELETE' }, true),
  deliveries: () => request<Delivery[]>(orderUrl + '/delivery-methods', {}, true),
  checkout: (items: CartItem[], deliveryMethod: string, addressId?: string) =>
    request<{ transactionId: string }>(orderUrl, post({
      deliveryMethod,
      addressId,
      cartItems: items.map(({ cartDetailId, quantity, price }) => ({ cartDetailId, quantity, price })),
    }), true),
  orders: (currentPage: number) =>
    request<Page<Order>>(orderUrl + '/list?currentPage=' + currentPage + '&pageSize=15', {}, true),
  order: (id: string) => request<OrderDetail>(orderUrl + '/' + encode(id), {}, true),
  payment: (orderId: string) => request<Payment>(paymentUrl + '/transaction/' + encode(orderId), {}, true),
  paymentProof: loadPaymentProof,
  selectChannel: (paymentId: string, channelCode: string) =>
    request<Payment>(paymentUrl + '/' + encode(paymentId) + '/method', post({ channelCode }), true),
  upload: (paymentId: string, file: { uri: string; name: string; type: string }) => {
    const body = new FormData();
    body.append('file', file as unknown as Blob);
    return uploadRequest<Payment>(paymentUrl + '/' + encode(paymentId) + '/proof', body);
  },
  confirm: (paymentId: string, note: string) =>
    request<Payment>(paymentUrl + '/' + encode(paymentId) + '/confirm', post({
      note: note.trim() || undefined,
    }), true),
};
