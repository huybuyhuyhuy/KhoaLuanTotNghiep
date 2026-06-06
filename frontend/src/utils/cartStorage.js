function getCurrentUserKey() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
    const id = user?.id || user?.id_customer || user?.customer_id;
    return id ? `customer_${id}` : 'guest';
  } catch {
    return 'guest';
  }
}

function getAllCartKeys() {
  const currentKey = `hf_cart_${getCurrentUserKey()}`;
  return [currentKey, 'hf_cart_guest', 'hf_cart'].filter((value, index, arr) => arr.indexOf(value) === index);
}

function roundSalePrice(value) {
  const amount = Number(value || 0);
  if (!amount) return 0;
  return Math.ceil(amount / 1000) * 1000;
}

function normalizeCartPrices(cart) {
  return cart.map((item) => ({
    ...item,
    price: roundSalePrice(item.price),
  }));
}

export function getCartKey() {
  return `hf_cart_${getCurrentUserKey()}`;
}

export function getLegacyCartKey() {
  return 'hf_cart';
}

export function getCart() {
  try {
    const keys = getAllCartKeys();
    for (const key of keys) {
      const cart = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(cart) && cart.length) {
        const normalizedCart = normalizeCartPrices(cart);
        if (key !== getCartKey()) {
          localStorage.setItem(getCartKey(), JSON.stringify(normalizedCart));
        } else if (JSON.stringify(cart) !== JSON.stringify(normalizedCart)) {
          localStorage.setItem(getCartKey(), JSON.stringify(normalizedCart));
        }
        return normalizedCart;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function saveCart(cart) {
  localStorage.setItem(getCartKey(), JSON.stringify(normalizeCartPrices(cart)));
  localStorage.removeItem(getLegacyCartKey());
  localStorage.removeItem('hf_cart_guest');
  window.dispatchEvent(new Event('hf-cart-updated'));
}
