import { Routes, Route } from 'react-router-dom';
import MainLayout from './components/Layout/MainLayout';
import AdminLayout from './components/Layout/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import GoogleAuthSuccessPage from './pages/GoogleAuthSuccessPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import AboutPage from './pages/AboutPage';
import SalePage from './pages/SalePage';
import PaymentQrPage from './pages/PaymentQrPage';
import MomoReturnPage from './pages/MomoReturnPage';
import VnpayReturnPage from './pages/VnpayReturnPage';
import OrderSuccessPage from './pages/OrderSuccessPage';
import OrderHistoryPage from './pages/OrderHistoryPage';
import OrderDetailPage from './pages/OrderDetailPage';
import ProfilePage from './pages/ProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminProductsPage from './pages/AdminProductsPage';
import AdminOrdersPage from './pages/AdminOrdersPage';
import AdminOrderDetailPage from './pages/AdminOrderDetailPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import AdminAccountsPage from './pages/AdminAccountsPage';
import AdminCategoriesPage from './pages/AdminCategoriesPage';
import AdminBrandsPage from './pages/AdminBrandsPage';
import AdminCustomerRanksPage from './pages/AdminCustomerRanksPage';
import AdminSuppliersPage from './pages/AdminSuppliersPage';
import AdminImportReceiptsPage from './pages/AdminImportReceiptsPage';
import AdminInventoryLogsPage from './pages/AdminInventoryLogsPage';
import AdminReviewsPage from './pages/AdminReviewsPage';
import AdminBannersPage from './pages/AdminBannersPage';
import AdminCouponsPage from './pages/AdminCouponsPage';
import WishlistPage from './pages/WishlistPage';

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<ProductListPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/sale" element={<SalePage />} />
        <Route path="/payment/qr" element={<PaymentQrPage />} />
        <Route path="/payment/momo-return" element={<MomoReturnPage />} />
        <Route path="/payment/vnpay-return" element={<VnpayReturnPage />} />
        <Route path="/order-success" element={<OrderSuccessPage />} />
        <Route path="/orders" element={<OrderHistoryPage />} />
        <Route path="/orders/:id" element={<OrderDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/auth/google/success" element={<GoogleAuthSuccessPage />} />
      </Route>
      <Route element={<ProtectedRoute adminOnly><AdminLayout /></ProtectedRoute>}>
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/products" element={<AdminProductsPage />} />
        <Route path="/admin/orders" element={<AdminOrdersPage />} />
        <Route path="/admin/orders/:id" element={<AdminOrderDetailPage />} />
        <Route path="/admin/customers" element={<AdminUsersPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/accounts" element={<AdminAccountsPage />} />
        <Route path="/admin/categories" element={<AdminCategoriesPage />} />
        <Route path="/admin/brands" element={<AdminBrandsPage />} />
        <Route path="/admin/customer-ranks" element={<AdminCustomerRanksPage />} />
        <Route path="/admin/reviews" element={<AdminReviewsPage />} />
        <Route path="/admin/banners" element={<AdminBannersPage />} />
        <Route path="/admin/coupons" element={<AdminCouponsPage />} />
        <Route path="/admin/suppliers" element={<AdminSuppliersPage />} />
        <Route path="/admin/imports" element={<AdminImportReceiptsPage />} />
        <Route path="/admin/import-receipts" element={<AdminImportReceiptsPage />} />
        <Route path="/admin/inventory-logs" element={<AdminInventoryLogsPage />} />
      </Route>
    </Routes>
  );
}
