export const FREE_SHIP_THRESHOLD = 500000;
export const SHIPPING_FEE = 30000;

export function getShippingFee(total = 0) {
  return Number(total || 0) >= FREE_SHIP_THRESHOLD ? 0 : SHIPPING_FEE;
}

export function getShippingLabel(total = 0) {
  return getShippingFee(total) === 0 ? 'Miễn phí' : `${SHIPPING_FEE.toLocaleString('vi-VN')}đ`;
}
