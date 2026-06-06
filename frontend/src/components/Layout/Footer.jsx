export default function Footer() {
  return (
    <footer id="contact" className="border-t border-white/10 bg-[linear-gradient(180deg,rgba(6,18,15,.98),rgba(13,34,28,.98))] text-white">
      <div className="container grid gap-8 py-8 md:grid-cols-3">
        <div>
          <h3 className="text-lg font-black tracking-[0.08em]">BenFashionShop</h3>
          <p className="mt-3 max-w-sm text-sm leading-7 text-white/70">Thời trang cao cấp, tinh tế và hiện đại dành cho bạn.</p>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-[0.16em] text-white/85">Chính sách</h4>
          <div className="mt-3 space-y-2 text-sm text-white/70">
            <p>Đổi trả linh hoạt</p>
            <p>Giao hàng toàn quốc</p>
          </div>
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-[0.16em] text-white/85">Liên hệ</h4>
          <div className="mt-3 space-y-2 text-sm text-white/70">
            <p>Email: support@benfashion.vn</p>
            <p>Hotline: 0900 000 000</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
