import { AI_MODEL, OPENAI_API_KEY } from '../config/env.js';
import { buildRuleBasedReply, getChatProductContext } from '../models/chatModel.js';

function normalizeProduct(product) {
  return {
    id: product.id,
    name: product.name,
    image: product.image,
    price: Number(product.discount_price || product.price || 0),
    originalPrice: Number(product.price || 0),
    category: product.category_name || '',
    brand: product.brand_name || '',
    stock: Number(product.available_stock || 0),
    options: product.available_options || '',
  };
}

function buildPrompt(message, products) {
  const productLines = products.map((product, index) => (
    `${index + 1}. ${product.name} | Giá: ${Number(product.discount_price || product.price || 0).toLocaleString('vi-VN')}đ | Danh mục: ${product.category_name || 'N/A'} | Thương hiệu: ${product.brand_name || 'N/A'} | Tồn: ${product.available_stock || 0} | Size/Màu còn hàng: ${product.available_options || 'N/A'}`
  )).join('\n');

  return [
    {
      role: 'system',
      content: [
        'Bạn là trợ lý AI của BenFashion, website bán thời trang.',
        'Chỉ tư vấn dựa trên dữ liệu sản phẩm được cung cấp và chính sách của shop.',
        'Trả lời bằng tiếng Việt, ngắn gọn, lịch sự, thực tế.',
        'Nếu không có dữ liệu phù hợp, nói rõ chưa tìm thấy và hỏi thêm size, màu, ngân sách.',
        'Không bịa tồn kho, giá, mã giảm giá hoặc chính sách ngoài dữ liệu.',
      ].join(' '),
    },
    {
      role: 'user',
      content: `Câu hỏi khách hàng: ${message}\n\nDữ liệu sản phẩm phù hợp:\n${productLines || 'Không tìm thấy sản phẩm phù hợp.'}`,
    },
  ];
}

async function askOpenAi(message, products) {
  if (!OPENAI_API_KEY) return null;
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: AI_MODEL,
      messages: buildPrompt(message, products),
      temperature: 0.4,
      max_tokens: 450,
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`AI request failed: ${response.status} ${detail}`);
  }
  const data = await response.json();
  return data?.choices?.[0]?.message?.content?.trim() || null;
}

export async function chatHandler(req, res, next) {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.fail('Vui lòng nhập nội dung cần tư vấn', 400);
    if (message.length > 800) return res.fail('Nội dung chat quá dài, vui lòng nhập ngắn hơn', 400);

    const context = await getChatProductContext(message);
    let reply = null;
    let aiEnabled = Boolean(OPENAI_API_KEY);

    try {
      reply = await askOpenAi(message, context.products);
    } catch (error) {
      aiEnabled = false;
      console.error('[AI chat fallback]', error.message);
    }

    if (!reply) reply = buildRuleBasedReply(message, context.products);

    return res.success('Trợ lý BenFashion đã phản hồi', {
      reply,
      aiEnabled,
      filters: context.filters,
      suggestions: context.products.slice(0, 4).map(normalizeProduct),
    });
  } catch (error) {
    next(error);
  }
}
