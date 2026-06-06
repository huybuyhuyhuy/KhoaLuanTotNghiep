import { getDbPool, sql } from '../config/database.js';

function extractPriceLimit(message) {
  const text = String(message || '').toLowerCase();
  const match = text.match(/(?:d[uư][oơ]i|<|kh[oô]ng qu[aá]|t[oố]i đa|duoi)\s*([0-9.,]+)\s*(k|ngh[iì]n|tr|tri[eệ]u)?/i);
  if (!match) return null;
  const raw = Number(String(match[1]).replace(/[.,]/g, ''));
  if (!raw) return null;
  const unit = match[2] || '';
  if (/tr|tri/i.test(unit)) return raw * 1000000;
  if (/k|ngh/i.test(unit)) return raw * 1000;
  return raw < 10000 ? raw * 1000 : raw;
}

function extractSize(message) {
  const match = String(message || '').toUpperCase().match(/\b(XS|S|M|L|XL|XXL|2XL|3XL)\b/);
  return match ? match[1] : null;
}

function extractColor(message) {
  const text = String(message || '').toLowerCase();
  const colors = [
    ['trắng', 'white'],
    ['đen', 'black'],
    ['xanh', 'blue'],
    ['đỏ', 'red'],
    ['hồng', 'pink'],
    ['vàng', 'yellow'],
    ['nâu', 'brown'],
    ['xám', 'gray'],
    ['be', 'beige'],
  ];
  return colors.find(([vi]) => text.includes(vi))?.[0] || null;
}

function normalizeKeyword(message) {
  const ignoredWords = new Set([
    'toi', 'tôi', 'minh', 'mình', 'muốn', 'mua', 'cho', 'xin', 'gợi', 'goi', 'giúp', 'giup',
    'dưới', 'duoi', 'không', 'khong', 'qua', 'quá', 'benfashion', 'size', 'màu', 'mau',
    'tư', 'tu', 'vấn', 'van', 'tuvan', 'shop', 'co', 'có', 'san', 'sản', 'pham', 'phẩm',
  ]);
  return String(message || '')
    .replace(/[0-9.,]+(?:k|tr|triệu|trieu)?/gi, ' ')
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word && !ignoredWords.has(word))
    .find((word) => word.length >= 2) || '';
}

export async function getChatProductContext(message) {
  const pool = await getDbPool();
  const keyword = normalizeKeyword(message);
  const size = extractSize(message);
  const color = extractColor(message);
  const maxPrice = extractPriceLimit(message);

  async function queryProducts(filters) {
    const request = pool.request();
    const conditions = ['p.status = N\'active\''];
    if (filters.keyword) {
      request.input('keyword', sql.NVarChar, `%${filters.keyword}%`);
      conditions.push('(p.name LIKE @keyword OR p.sku LIKE @keyword OR c.name LIKE @keyword OR b.name LIKE @keyword)');
    }
    if (filters.size) {
      request.input('size', sql.NVarChar, filters.size);
      conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pvx WHERE pvx.id_product = p.id AND pvx.size = @size AND pvx.stock > 0)');
    }
    if (filters.color) {
      request.input('color', sql.NVarChar, `%${filters.color}%`);
      conditions.push('EXISTS (SELECT 1 FROM dbo.product_variants pvc WHERE pvc.id_product = p.id AND pvc.color LIKE @color AND pvc.stock > 0)');
    }
    if (filters.maxPrice) {
      request.input('maxPrice', sql.Decimal(18, 2), filters.maxPrice);
      conditions.push('COALESCE(p.discount_price, p.price) <= @maxPrice');
    }

    const result = await request.query(`
    SELECT TOP 8
      p.id,
      p.name,
      p.image,
      p.price,
      p.discount_price,
      p.gender,
      p.material,
      c.name AS category_name,
      b.name AS brand_name,
      ISNULL(SUM(CASE WHEN pv.stock > 0 THEN pv.stock ELSE 0 END), 0) AS available_stock,
      STRING_AGG(CASE WHEN pv.stock > 0 THEN CONCAT(pv.size, N'/', pv.color) END, N', ') AS available_options
    FROM dbo.products p
    LEFT JOIN dbo.categories c ON c.id = p.id_category
    LEFT JOIN dbo.brands b ON b.id = p.id_brand
    LEFT JOIN dbo.product_variants pv ON pv.id_product = p.id
    WHERE ${conditions.join(' AND ')}
    GROUP BY p.id, p.name, p.image, p.price, p.discount_price, p.gender, p.material, c.name, b.name, p.is_best_seller, p.created_at
    ORDER BY p.is_best_seller DESC, p.created_at DESC
  `);
    return result.recordset || [];
  }

  let products = await queryProducts({ keyword, size, color, maxPrice });
  if (!products.length && keyword) products = await queryProducts({ size, color, maxPrice });
  if (!products.length && (size || color)) products = await queryProducts({ keyword, maxPrice });
  if (!products.length && maxPrice) products = await queryProducts({ maxPrice });
  if (!products.length) products = await queryProducts({});

  return {
    filters: { keyword, size, color, maxPrice },
    products,
  };
}

export function buildRuleBasedReply(message, products = []) {
  const text = String(message || '').toLowerCase();
  if (/giao|ship|v[aậ]n chuy[eể]n/.test(text)) {
    return 'BenFashion hỗ trợ giao hàng toàn quốc. Đơn từ 500.000đ được miễn phí vận chuyển, đơn thấp hơn sẽ tính phí ship theo cấu hình thanh toán.';
  }
  if (/(^|\s)(đổi|doi|trả|tra|hoàn|hoan)(\s|$)/.test(text)) {
    return 'Bạn có thể đổi trả khi sản phẩm còn nguyên tình trạng, đúng điều kiện đổi trả của shop. Nếu đơn có vấn đề, hãy liên hệ BenFashion kèm mã đơn để được hỗ trợ.';
  }
  if (/thanh to[aá]n|vnpay|momo|cod/.test(text)) {
    return 'BenFashion đang hỗ trợ COD, MoMo và VNPAY Sandbox. Với ví điện tử, đơn chỉ gửi sang admin sau khi thanh toán thành công.';
  }
  if (!products.length) {
    return 'Mình chưa tìm thấy sản phẩm phù hợp trong dữ liệu hiện tại. Bạn thử nói rõ hơn loại sản phẩm, màu, size hoặc khoảng giá để mình lọc chính xác hơn.';
  }
  const names = products.slice(0, 3).map((product) => product.name).join(', ');
  return `Mình tìm thấy vài sản phẩm phù hợp: ${names}. Bạn có thể bấm vào gợi ý bên dưới để xem chi tiết, chọn size/màu và kiểm tra tồn kho.`;
}
