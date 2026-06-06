import { createPortal } from 'react-dom';

export default function AuthPromptModal({ open, onClose, onLogin, message = 'Vui lòng đăng nhập để tiếp tục.' }) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card modal-card--compact" onClick={(e) => e.stopPropagation()}>
        <div className="modal-card__head"><h3>Thông báo</h3></div>
        <div className="modal-card__body"><p>{message}</p></div>
        <div className="modal-card__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose}>Đóng</button>
          <button type="button" className="btn btn--primary" onClick={onLogin}>OK</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
