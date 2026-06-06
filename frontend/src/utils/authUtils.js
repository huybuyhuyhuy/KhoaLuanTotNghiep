export function getCurrentSessionUser() {
  try {
    return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

export function isCustomerAuthenticated() {
  try {
    const user = getCurrentSessionUser();
    const token = sessionStorage.getItem('hf_token') || localStorage.getItem('hf_token');
    const role = user?.role || sessionStorage.getItem('role') || localStorage.getItem('role') || '';
    return Boolean(token && role === 'customer');
  } catch {
    return false;
  }
}

export function getCurrentUserKey() {
  try {
    const user = getCurrentSessionUser();
    const id = user?.id || user?.id_customer || user?.customer_id;
    return id ? `customer_${id}` : 'guest';
  } catch {
    return 'guest';
  }
}
