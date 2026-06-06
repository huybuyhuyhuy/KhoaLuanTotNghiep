import { Link } from 'react-router-dom';

const metrics = [
  { value: '3', label: 'phương thức thanh toán', detail: 'COD, MoMo Sandbox và VNPAY Sandbox' },
  { value: '5', label: 'trạng thái đơn hàng', detail: 'Chờ duyệt, xác nhận, đang giao, hoàn tất, huỷ' },
  { value: '7', label: 'ngày hỗ trợ đổi trả', detail: 'áp dụng cho sản phẩm còn nguyên tình trạng' },
  { value: '24h', label: 'xử lý đơn nhanh', detail: 'đơn mới được chuyển sang admin ngay sau thanh toán' },
];

const values = [
  {
    title: 'Thời trang dễ mặc',
    text: 'BenFashion tập trung vào các sản phẩm có tính ứng dụng cao, dễ phối trong môi trường đi học, đi làm và gặp gỡ hằng ngày.',
  },
  {
    title: 'Quản lý theo biến thể',
    text: 'Mỗi sản phẩm được quản lý theo size, màu sắc, tồn kho và mã SKU riêng để khách chọn đúng phiên bản cần mua.',
  },
  {
    title: 'Thanh toán rõ ràng',
    text: 'Đơn hàng online chỉ được gửi sang admin sau khi thanh toán điện tử thành công hoặc khách chọn thanh toán khi nhận hàng.',
  },
];

const process = [
  'Khách hàng chọn sản phẩm, size và màu còn hàng.',
  'Hệ thống lưu giỏ hàng theo đúng biến thể sản phẩm.',
  'Khách chọn COD, MoMo Sandbox hoặc VNPAY Sandbox ở trang thanh toán.',
  'Admin xác nhận, chuyển giao hàng và hoàn tất đơn theo đúng quy trình.',
];

export default function AboutPage() {
  return (
    <div className="about-page">
      <section className="about-hero">
        <div className="container about-hero__inner">
          <div className="about-hero__content">
            <p className="eyebrow">Giới thiệu</p>
            <h1>BenFashion xây dựng trải nghiệm mua sắm thời trang rõ ràng, hiện đại và dễ quản lý.</h1>
            <p>
              HieuFashionShop là website bán hàng thời trang được thiết kế theo mô hình thương mại điện tử thực tế:
              sản phẩm có biến thể size, màu, tồn kho; đơn hàng có quy trình xử lý; thanh toán điện tử được xác thực
              trước khi chuyển sang khu vực quản trị.
            </p>
            <div className="about-hero__actions">
              <Link className="btn btn--primary" to="/products">Xem sản phẩm</Link>
              <Link className="btn btn--secondary" to="/checkout">Đi tới thanh toán</Link>
            </div>
          </div>
          <div className="about-hero__visual" aria-label="BenFashion brand visual">
            <img src="/images/premium_photo-1668902827064-9d77c9750674.avif" alt="BenFashion" />
            <div>
              <span>BenFashion</span>
              <strong>Fashion Store</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="container about-metrics" aria-label="Thông tin nổi bật">
        {metrics.map((item) => (
          <article key={item.label} className="about-metric">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
            <p>{item.detail}</p>
          </article>
        ))}
      </section>

      <section className="container about-section about-section--split">
        <div>
          <p className="eyebrow">Định hướng</p>
          <h2>Không chỉ là giao diện bán hàng, hệ thống được làm để giải thích được nghiệp vụ.</h2>
        </div>
        <p>
          Website hướng đến một cửa hàng thời trang có vận hành đầy đủ: nhập hàng theo nhà cung cấp, quản lý thương hiệu,
          sản phẩm, biến thể, khách hàng, đơn hàng và thống kê tổng quan. Cách thiết kế này giúp dữ liệu trên website
          nhất quán từ lúc khách chọn sản phẩm đến khi admin xử lý đơn.
        </p>
      </section>

      <section className="container about-values">
        {values.map((item) => (
          <article key={item.title} className="about-value-card">
            <h3>{item.title}</h3>
            <p>{item.text}</p>
          </article>
        ))}
      </section>

      <section className="container about-section about-process">
        <div className="about-process__head">
          <p className="eyebrow">Quy trình mua hàng</p>
          <h2>Từ chọn sản phẩm đến quản trị đơn hàng</h2>
        </div>
        <div className="about-process__list">
          {process.map((item, index) => (
            <div key={item} className="about-process__item">
              <span>{String(index + 1).padStart(2, '0')}</span>
              <p>{item}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container about-cta">
        <div>
          <p className="eyebrow">BenFashion</p>
          <h2>Phong cách gọn gàng, quy trình minh bạch, dữ liệu dễ kiểm soát.</h2>
        </div>
        <Link className="btn btn--primary" to="/products">Bắt đầu mua sắm</Link>
      </section>
    </div>
  );
}
