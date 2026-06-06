import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendChatMessage } from '../services/chatService';

function formatPrice(value) {
  return Number(value || 0).toLocaleString('vi-VN');
}

function getProductImage(product) {
  return product?.image || '';
}

const quickQuestions = [
  'Tư vấn áo dưới 500k',
  'Có sản phẩm size M màu đen không?',
  'Shop hỗ trợ thanh toán gì?',
];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Xin chào, mình là trợ lý BenFashion. Bạn muốn tìm sản phẩm theo size, màu, giá hay cần hỏi về đơn hàng?',
      suggestions: [],
    },
  ]);
  const inputRef = useRef(null);

  const hasSuggestions = useMemo(() => messages.some((item) => Array.isArray(item.suggestions) && item.suggestions.length), [messages]);

  const send = async (text = message) => {
    const content = String(text || '').trim();
    if (!content || loading) return;
    setMessage('');
    setMessages((prev) => [...prev, { role: 'user', content }]);
    try {
      setLoading(true);
      const response = await sendChatMessage(content);
      const data = response?.data || response;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data?.reply || 'Mình chưa có câu trả lời phù hợp. Bạn thử hỏi cụ thể hơn nhé.',
          suggestions: Array.isArray(data?.suggestions) ? data.suggestions : [],
          aiEnabled: data?.aiEnabled,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: error?.response?.data?.message || 'Hiện tại trợ lý chưa phản hồi được. Bạn thử lại sau ít phút.',
          suggestions: [],
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    send();
  };

  return (
    <div className={`chat-widget ${open ? 'is-open' : ''}`}>
      {open ? (
        <section className="chat-widget__panel" aria-label="Trợ lý BenFashion">
          <div className="chat-widget__head">
            <div>
              <span>AI</span>
              <strong>Trợ lý BenFashion</strong>
              <small>Tư vấn sản phẩm từ dữ liệu shop</small>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat">×</button>
          </div>

          <div className="chat-widget__messages">
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} className={`chat-widget__message chat-widget__message--${item.role}`}>
                <p>{item.content}</p>
                {Array.isArray(item.suggestions) && item.suggestions.length ? (
                  <div className="chat-widget__suggestions">
                    {item.suggestions.map((product) => (
                      <Link key={product.id} to={`/products/${product.id}`} className="chat-widget__product" onClick={() => setOpen(false)}>
                        {getProductImage(product) ? <img src={getProductImage(product)} alt={product.name} /> : <span className="chat-widget__product-empty" />}
                        <span>
                          <strong>{product.name}</strong>
                          <small>{product.brand || product.category || 'BenFashion'}</small>
                          <b>{formatPrice(product.price)}đ</b>
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
            {loading ? (
              <div className="chat-widget__message chat-widget__message--assistant">
                <p>Đang tìm dữ liệu phù hợp...</p>
              </div>
            ) : null}
          </div>

          {!hasSuggestions ? (
            <div className="chat-widget__quick">
              {quickQuestions.map((question) => (
                <button key={question} type="button" onClick={() => send(question)} disabled={loading}>{question}</button>
              ))}
            </div>
          ) : null}

          <form className="chat-widget__form" onSubmit={handleSubmit}>
            <input ref={inputRef} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Nhập câu hỏi..." maxLength={800} />
            <button type="submit" disabled={loading || !message.trim()}>Gửi</button>
          </form>
        </section>
      ) : null}

      <button type="button" className="chat-widget__toggle" onClick={() => setOpen((value) => !value)} aria-label="Mở trợ lý AI">
        AI
      </button>
    </div>
  );
}
