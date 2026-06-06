IF DB_ID(N'HieuFashionShopDB') IS NULL
BEGIN
    CREATE DATABASE HieuFashionShopDB;
END
GO

USE HieuFashionShopDB;
GO

/*
    Clean SQL Server script for BenFashionDB
    - users: admin/staff only
    - customers: customer accounts
    - customer_*: customer support tables
    - commerce tables: suppliers, brands, categories, products, carts, orders, wishlist
    - extended tables: coupons, reviews, banners, notifications, payment_transactions, inventory_logs
*/

-- Drop dependent objects first
IF OBJECT_ID('dbo.inventory_logs', 'U') IS NOT NULL DROP TABLE dbo.inventory_logs;
IF OBJECT_ID('dbo.payment_transactions', 'U') IS NOT NULL DROP TABLE dbo.payment_transactions;
IF OBJECT_ID('dbo.notifications', 'U') IS NOT NULL DROP TABLE dbo.notifications;
IF OBJECT_ID('dbo.banners', 'U') IS NOT NULL DROP TABLE dbo.banners;
IF OBJECT_ID('dbo.reviews', 'U') IS NOT NULL DROP TABLE dbo.reviews;
IF OBJECT_ID('dbo.coupons', 'U') IS NOT NULL DROP TABLE dbo.coupons;
IF OBJECT_ID('dbo.wishlist', 'U') IS NOT NULL DROP TABLE dbo.wishlist;
IF OBJECT_ID('dbo.order_items', 'U') IS NOT NULL DROP TABLE dbo.order_items;
IF OBJECT_ID('dbo.orders', 'U') IS NOT NULL DROP TABLE dbo.orders;
IF OBJECT_ID('dbo.cart_items', 'U') IS NOT NULL DROP TABLE dbo.cart_items;
IF OBJECT_ID('dbo.carts', 'U') IS NOT NULL DROP TABLE dbo.carts;
IF OBJECT_ID('dbo.product_variants', 'U') IS NOT NULL DROP TABLE dbo.product_variants;
IF OBJECT_ID('dbo.product_images', 'U') IS NOT NULL DROP TABLE dbo.product_images;
IF OBJECT_ID('dbo.products', 'U') IS NOT NULL DROP TABLE dbo.products;
IF OBJECT_ID('dbo.categories', 'U') IS NOT NULL DROP TABLE dbo.categories;
IF OBJECT_ID('dbo.brands', 'U') IS NOT NULL DROP TABLE dbo.brands;
IF OBJECT_ID('dbo.suppliers', 'U') IS NOT NULL DROP TABLE dbo.suppliers;
IF OBJECT_ID('dbo.customer_audit_logs', 'U') IS NOT NULL DROP TABLE dbo.customer_audit_logs;
IF OBJECT_ID('dbo.customer_point_histories', 'U') IS NOT NULL DROP TABLE dbo.customer_point_histories;
IF OBJECT_ID('dbo.customer_points', 'U') IS NOT NULL DROP TABLE dbo.customer_points;
IF OBJECT_ID('dbo.customer_addresses', 'U') IS NOT NULL DROP TABLE dbo.customer_addresses;
IF OBJECT_ID('dbo.customers', 'U') IS NOT NULL DROP TABLE dbo.customers;
IF OBJECT_ID('dbo.customer_ranks', 'U') IS NOT NULL DROP TABLE dbo.customer_ranks;
IF OBJECT_ID('dbo.users', 'U') IS NOT NULL DROP TABLE dbo.users;
GO

-- 1) System users
CREATE TABLE dbo.users (
    id INT IDENTITY(1,1) PRIMARY KEY,
    full_name NVARCHAR(150) NOT NULL,
    email NVARCHAR(255) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    phone NVARCHAR(30) NULL,
    avatar_url NVARCHAR(500) NULL,
    role NVARCHAR(20) NOT NULL DEFAULT N'staff',
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT CK_users_role CHECK (role IN (N'admin', N'staff')),
    CONSTRAINT CK_users_status CHECK (status IN (N'active', N'inactive'))
);
GO

-- 2) Customer ranks and customers
CREATE TABLE dbo.customer_ranks (
    id INT IDENTITY(1,1) PRIMARY KEY,
    rank_code NVARCHAR(30) NOT NULL UNIQUE,
    rank_name NVARCHAR(50) NOT NULL UNIQUE,
    min_spent DECIMAL(18,2) NOT NULL,
    max_spent DECIMAL(18,2) NULL,
    discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT CK_customer_ranks_range CHECK (min_spent >= 0 AND (max_spent IS NULL OR max_spent > min_spent))
);
GO

CREATE TABLE dbo.customers (
    id INT IDENTITY(1,1) PRIMARY KEY,
    customer_code NVARCHAR(50) NOT NULL UNIQUE,
    full_name NVARCHAR(150) NOT NULL,
    email NVARCHAR(255) NOT NULL UNIQUE,
    phone NVARCHAR(30) NULL,
    gender NVARCHAR(10) NULL,
    birth_date DATE NULL,
    password_hash NVARCHAR(255) NOT NULL,
    avatar_url NVARCHAR(500) NULL,
    address NVARCHAR(500) NULL,
    rank_id INT NULL,
    total_spent DECIMAL(18,2) NOT NULL DEFAULT 0,
    total_orders INT NOT NULL DEFAULT 0,
    loyalty_points INT NOT NULL DEFAULT 0,
    total_points_earned INT NOT NULL DEFAULT 0,
    total_points_used INT NOT NULL DEFAULT 0,
    account_status NVARCHAR(20) NOT NULL DEFAULT N'active',
    is_deleted BIT NOT NULL DEFAULT 0,
    deleted_at DATETIME2 NULL,
    last_order_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_customers_customer_ranks FOREIGN KEY (rank_id) REFERENCES dbo.customer_ranks(id),
    CONSTRAINT CK_customers_gender CHECK (gender IS NULL OR gender IN (N'male', N'female', N'other')),
    CONSTRAINT CK_customers_status CHECK (account_status IN (N'active', N'locked', N'inactive')),
    CONSTRAINT CK_customers_not_deleted CHECK (is_deleted IN (0, 1))
);
GO

CREATE NONCLUSTERED INDEX IX_customers_phone ON dbo.customers (phone);
CREATE NONCLUSTERED INDEX IX_customers_rank ON dbo.customers (rank_id);
CREATE NONCLUSTERED INDEX IX_customers_account_status ON dbo.customers (account_status);
CREATE NONCLUSTERED INDEX IX_customers_is_deleted ON dbo.customers (is_deleted);
GO

CREATE TABLE dbo.customer_addresses (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    recipient_name NVARCHAR(150) NOT NULL,
    recipient_phone NVARCHAR(30) NOT NULL,
    province NVARCHAR(100) NOT NULL,
    district NVARCHAR(100) NOT NULL,
    ward NVARCHAR(100) NOT NULL,
    street_address NVARCHAR(255) NOT NULL,
    address_detail NVARCHAR(500) NULL,
    is_default BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_customer_addresses_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT CK_customer_addresses_default CHECK (is_default IN (0, 1))
);
GO

CREATE TABLE dbo.customer_points (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL UNIQUE,
    current_points INT NOT NULL DEFAULT 0,
    total_points_earned INT NOT NULL DEFAULT 0,
    total_points_used INT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_customer_points_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT CK_customer_points_non_negative CHECK (current_points >= 0 AND total_points_earned >= 0 AND total_points_used >= 0)
);
GO

CREATE TABLE dbo.customer_point_histories (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    point_change INT NOT NULL,
    point_type NVARCHAR(20) NOT NULL,
    reference_type NVARCHAR(50) NULL,
    reference_id INT NULL,
    note NVARCHAR(500) NULL,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_customer_point_histories_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT FK_customer_point_histories_users FOREIGN KEY (created_by) REFERENCES dbo.users(id),
    CONSTRAINT CK_customer_point_histories_type CHECK (point_type IN (N'earn', N'use', N'adjust')),
    CONSTRAINT CK_customer_point_histories_change CHECK (point_change <> 0)
);
GO

CREATE TABLE dbo.customer_audit_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    action_type NVARCHAR(30) NOT NULL,
    old_data NVARCHAR(MAX) NULL,
    new_data NVARCHAR(MAX) NULL,
    reason NVARCHAR(500) NULL,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_customer_audit_logs_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT FK_customer_audit_logs_users FOREIGN KEY (created_by) REFERENCES dbo.users(id),
    CONSTRAINT CK_customer_audit_logs_action CHECK (action_type IN (N'create', N'update', N'lock', N'unlock', N'soft_delete', N'restore'))
);
GO

-- 3) Supplier / brand / category
CREATE TABLE dbo.suppliers (
    id INT IDENTITY(1,1) PRIMARY KEY,
    supplier_code NVARCHAR(50) NOT NULL UNIQUE,
    name NVARCHAR(200) NOT NULL,
    contact_name NVARCHAR(150) NULL,
    phone NVARCHAR(30) NULL,
    email NVARCHAR(255) NULL,
    address NVARCHAR(500) NULL,
    note NVARCHAR(500) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT CK_suppliers_status CHECK (status IN (N'active', N'inactive'))
);
GO

CREATE NONCLUSTERED INDEX IX_suppliers_phone ON dbo.suppliers (phone);
CREATE NONCLUSTERED INDEX IX_suppliers_email ON dbo.suppliers (email);
GO

CREATE TABLE dbo.brands (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(150) NOT NULL UNIQUE,
    slug NVARCHAR(170) NOT NULL UNIQUE,
    id_supplier INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_brands_suppliers FOREIGN KEY (id_supplier) REFERENCES dbo.suppliers(id) ON DELETE SET NULL
);
GO

CREATE TABLE dbo.categories (
    id INT IDENTITY(1,1) PRIMARY KEY,
    name NVARCHAR(150) NOT NULL UNIQUE,
    slug NVARCHAR(170) NOT NULL UNIQUE,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL
);
GO

-- 4) Products
CREATE TABLE dbo.products (
    id INT IDENTITY(1,1) PRIMARY KEY,
    sku NVARCHAR(80) NOT NULL UNIQUE,
    name NVARCHAR(255) NOT NULL,
    image NVARCHAR(500) NULL,
    price DECIMAL(18,2) NOT NULL,
    discount_price DECIMAL(18,2) NULL,
    description NVARCHAR(MAX) NULL,
    material NVARCHAR(150) NULL,
    gender NVARCHAR(20) NOT NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    id_category INT NOT NULL,
    id_brand INT NOT NULL,
    is_new BIT NOT NULL DEFAULT 0,
    is_best_seller BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_products_categories FOREIGN KEY (id_category) REFERENCES dbo.categories(id),
    CONSTRAINT FK_products_brands FOREIGN KEY (id_brand) REFERENCES dbo.brands(id),
    CONSTRAINT CK_products_gender CHECK (gender IN (N'nam', N'nữ', N'unisex')),
    CONSTRAINT CK_products_price CHECK (price > 0),
    CONSTRAINT CK_products_discount_price CHECK (discount_price IS NULL OR discount_price < price)
);
GO

CREATE NONCLUSTERED INDEX IX_products_sku ON dbo.products (sku);
CREATE NONCLUSTERED INDEX IX_products_status ON dbo.products (status);
GO

CREATE TABLE dbo.product_images (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_product INT NOT NULL,
    image_url NVARCHAR(500) NOT NULL,
    is_primary BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_product_images_products FOREIGN KEY (id_product) REFERENCES dbo.products(id) ON DELETE CASCADE
);
GO

CREATE TABLE dbo.product_variants (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_product INT NOT NULL,
    size NVARCHAR(10) NOT NULL,
    color NVARCHAR(50) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    sku_suffix NVARCHAR(20) NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_product_variants_products FOREIGN KEY (id_product) REFERENCES dbo.products(id) ON DELETE CASCADE,
    CONSTRAINT CK_product_variants_size CHECK (size IN (N'S', N'M', N'L', N'XL', N'XXL')),
    CONSTRAINT CK_product_variants_stock CHECK (stock >= 0),
    CONSTRAINT UQ_product_variants_product_size_color UNIQUE (id_product, size, color)
);
GO

-- 5) Cart / orders / wishlist
CREATE TABLE dbo.carts (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_carts_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE
);
GO

CREATE NONCLUSTERED INDEX IX_carts_customer ON dbo.carts (id_customer);
GO

CREATE TABLE dbo.cart_items (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_cart INT NOT NULL,
    id_product INT NOT NULL,
    id_variant INT NULL,
    quantity INT NOT NULL DEFAULT 1,
    price DECIMAL(18,2) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_cart_items_carts FOREIGN KEY (id_cart) REFERENCES dbo.carts(id) ON DELETE CASCADE,
    CONSTRAINT FK_cart_items_products FOREIGN KEY (id_product) REFERENCES dbo.products(id),
    CONSTRAINT FK_cart_items_variants FOREIGN KEY (id_variant) REFERENCES dbo.product_variants(id),
    CONSTRAINT CK_cart_items_quantity CHECK (quantity > 0),
    CONSTRAINT CK_cart_items_price CHECK (price > 0),
    CONSTRAINT UQ_cart_items_cart_product_variant UNIQUE (id_cart, id_product, id_variant)
);
GO

CREATE TABLE dbo.orders (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    order_code NVARCHAR(50) NOT NULL UNIQUE,
    subtotal_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    rank_name NVARCHAR(50) NULL,
    rank_discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0,
    rank_discount_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(18,2) NOT NULL,
    shipping_address NVARCHAR(500) NOT NULL,
    phone NVARCHAR(30) NOT NULL,
    note NVARCHAR(500) NULL,
    payment_method NVARCHAR(20) NOT NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'Waiting',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_orders_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id),
    CONSTRAINT CK_orders_status CHECK (status IN (N'Waiting', N'Confirmed', N'Shipping', N'Completed', N'Cancelled')),
    CONSTRAINT CK_orders_total_amount CHECK (total_amount >= 0)
);
GO

CREATE NONCLUSTERED INDEX IX_orders_customer ON dbo.orders (id_customer);
CREATE NONCLUSTERED INDEX IX_orders_status ON dbo.orders (status);
CREATE NONCLUSTERED INDEX IX_orders_created_at ON dbo.orders (created_at DESC);
GO

CREATE TABLE dbo.order_items (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_order INT NOT NULL,
    id_product INT NOT NULL,
    id_variant INT NULL,
    quantity INT NOT NULL DEFAULT 1,
    price DECIMAL(18,2) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_order_items_orders FOREIGN KEY (id_order) REFERENCES dbo.orders(id) ON DELETE CASCADE,
    CONSTRAINT FK_order_items_products FOREIGN KEY (id_product) REFERENCES dbo.products(id),
    CONSTRAINT FK_order_items_variants FOREIGN KEY (id_variant) REFERENCES dbo.product_variants(id),
    CONSTRAINT CK_order_items_quantity CHECK (quantity > 0),
    CONSTRAINT CK_order_items_price CHECK (price > 0),
    CONSTRAINT UQ_order_items_order_product_variant UNIQUE (id_order, id_product, id_variant)
);
GO

CREATE TABLE dbo.wishlist (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    id_product INT NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_wishlist_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT FK_wishlist_products FOREIGN KEY (id_product) REFERENCES dbo.products(id) ON DELETE CASCADE,
    CONSTRAINT UQ_wishlist_customer_product UNIQUE (id_customer, id_product)
);
GO

-- 6) Coupon / reviews / banners / notifications / payment / inventory
CREATE TABLE dbo.coupons (
    id INT IDENTITY(1,1) PRIMARY KEY,
    coupon_code NVARCHAR(50) NOT NULL UNIQUE,
    name NVARCHAR(150) NOT NULL,
    description NVARCHAR(500) NULL,
    discount_type NVARCHAR(20) NOT NULL,
    discount_value DECIMAL(18,2) NOT NULL,
    min_order_amount DECIMAL(18,2) NULL,
    max_discount_amount DECIMAL(18,2) NULL,
    start_date DATETIME2 NOT NULL,
    end_date DATETIME2 NOT NULL,
    usage_limit INT NULL,
    used_count INT NOT NULL DEFAULT 0,
    user_limit INT NOT NULL DEFAULT 1,
    apply_type VARCHAR(20) NOT NULL DEFAULT 'all',
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT CK_coupons_type CHECK (discount_type IN (N'percentage', N'fixed')),
    CONSTRAINT CK_coupons_status CHECK (status IN (N'active', N'inactive')),
    CONSTRAINT CK_coupons_value CHECK (discount_value > 0),
    CONSTRAINT CK_coupons_dates CHECK (end_date > start_date),
    CONSTRAINT CK_coupons_limits CHECK (used_count >= 0 AND (usage_limit IS NULL OR usage_limit >= 0) AND user_limit >= 1),
    CONSTRAINT CK_coupons_apply_type CHECK (apply_type IN ('all', 'category', 'product'))
);
GO

CREATE TABLE dbo.coupon_usages (
    id INT IDENTITY(1,1) PRIMARY KEY,
    coupon_id INT NOT NULL,
    user_id INT NOT NULL,
    order_id INT NOT NULL,
    used_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_coupon_usages_coupons FOREIGN KEY (coupon_id) REFERENCES dbo.coupons(id) ON DELETE CASCADE,
    CONSTRAINT FK_coupon_usages_customers FOREIGN KEY (user_id) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT FK_coupon_usages_orders FOREIGN KEY (order_id) REFERENCES dbo.orders(id) ON DELETE CASCADE,
    CONSTRAINT UQ_coupon_usages_unique UNIQUE (coupon_id, user_id, order_id)
);
GO

-- Coupon usage history
CREATE NONCLUSTERED INDEX IX_coupon_usages_coupon_user ON dbo.coupon_usages (coupon_id, user_id);
CREATE NONCLUSTERED INDEX IX_coupon_usages_order ON dbo.coupon_usages (order_id);
GO

CREATE TABLE dbo.reviews (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NOT NULL,
    id_product INT NOT NULL,
    rating INT NOT NULL,
    title NVARCHAR(200) NULL,
    content NVARCHAR(MAX) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'published',
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_reviews_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE,
    CONSTRAINT FK_reviews_products FOREIGN KEY (id_product) REFERENCES dbo.products(id) ON DELETE CASCADE,
    CONSTRAINT CK_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT CK_reviews_status CHECK (status IN (N'published', N'hidden')),
    CONSTRAINT UQ_reviews_customer_product UNIQUE (id_customer, id_product)
);
GO

CREATE TABLE dbo.banners (
    id INT IDENTITY(1,1) PRIMARY KEY,
    title NVARCHAR(150) NOT NULL,
    image_url NVARCHAR(500) NOT NULL,
    link_url NVARCHAR(500) NULL,
    position NVARCHAR(50) NOT NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'active',
    start_date DATETIME2 NULL,
    end_date DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT CK_banners_status CHECK (status IN (N'active', N'inactive'))
);
GO

CREATE TABLE dbo.notifications (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_customer INT NULL,
    title NVARCHAR(200) NOT NULL,
    content NVARCHAR(MAX) NOT NULL,
    type NVARCHAR(50) NOT NULL,
    is_read BIT NOT NULL DEFAULT 0,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_notifications_customers FOREIGN KEY (id_customer) REFERENCES dbo.customers(id) ON DELETE CASCADE
);
GO

CREATE TABLE dbo.payment_transactions (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_order INT NOT NULL,
    transaction_code NVARCHAR(100) NOT NULL UNIQUE,
    payment_method NVARCHAR(20) NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'pending',
    provider_response NVARCHAR(MAX) NULL,
    paid_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_payment_transactions_orders FOREIGN KEY (id_order) REFERENCES dbo.orders(id) ON DELETE CASCADE,
    CONSTRAINT CK_payment_transactions_amount CHECK (amount >= 0),
    CONSTRAINT CK_payment_transactions_status CHECK (status IN (N'pending', N'success', N'failed', N'cancelled'))
);
GO

CREATE TABLE dbo.inventory_logs (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_product INT NOT NULL,
    id_variant INT NULL,
    change_qty INT NOT NULL,
    reason NVARCHAR(200) NOT NULL,
    reference_type NVARCHAR(50) NULL,
    reference_id INT NULL,
    created_by INT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_inventory_logs_products FOREIGN KEY (id_product) REFERENCES dbo.products(id) ON DELETE CASCADE,
    CONSTRAINT FK_inventory_logs_variants FOREIGN KEY (id_variant) REFERENCES dbo.product_variants(id),
    CONSTRAINT FK_inventory_logs_users FOREIGN KEY (created_by) REFERENCES dbo.users(id),
    CONSTRAINT CK_inventory_logs_change_qty CHECK (change_qty <> 0)
);
GO

CREATE TABLE dbo.import_receipts (
    id INT IDENTITY(1,1) PRIMARY KEY,
    receipt_code NVARCHAR(50) NOT NULL UNIQUE,
    supplier_id INT NOT NULL,
    total_amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    note NVARCHAR(500) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT N'Completed',
    created_by INT NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    updated_at DATETIME2 NULL,
    CONSTRAINT FK_import_receipts_suppliers FOREIGN KEY (supplier_id) REFERENCES dbo.suppliers(id),
    CONSTRAINT FK_import_receipts_users FOREIGN KEY (created_by) REFERENCES dbo.users(id),
    CONSTRAINT CK_import_receipts_status CHECK (status IN (N'Draft', N'Completed', N'Cancelled')),
    CONSTRAINT CK_import_receipts_total_amount CHECK (total_amount >= 0)
);
GO

CREATE TABLE dbo.import_receipt_items (
    id INT IDENTITY(1,1) PRIMARY KEY,
    receipt_id INT NOT NULL,
    product_id INT NOT NULL,
    brand_id INT NULL,
    supplier_id INT NULL,
    variant_id INT NULL,
    quantity INT NOT NULL,
    import_price DECIMAL(18,2) NOT NULL,
    subtotal DECIMAL(18,2) NOT NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_import_receipt_items_receipts FOREIGN KEY (receipt_id) REFERENCES dbo.import_receipts(id) ON DELETE CASCADE,
    CONSTRAINT FK_import_receipt_items_products FOREIGN KEY (product_id) REFERENCES dbo.products(id),
    CONSTRAINT FK_import_receipt_items_brands FOREIGN KEY (brand_id) REFERENCES dbo.brands(id),
    CONSTRAINT FK_import_receipt_items_suppliers FOREIGN KEY (supplier_id) REFERENCES dbo.suppliers(id),
    CONSTRAINT FK_import_receipt_items_variants FOREIGN KEY (variant_id) REFERENCES dbo.product_variants(id),
    CONSTRAINT CK_import_receipt_items_quantity CHECK (quantity > 0),
    CONSTRAINT CK_import_receipt_items_price CHECK (import_price >= 0),
    CONSTRAINT CK_import_receipt_items_subtotal CHECK (subtotal >= 0)
);
GO

-- 7) Seed data
INSERT INTO dbo.users (full_name, email, password_hash, phone, role, status)
VALUES
(N'Quản trị viên', N'admin@benfashion.com', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'0909000000', N'admin', N'active'),
(N'Nguyễn Văn A', N'staff1@benfashion.com', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'0911111111', N'staff', N'active'),
(N'Trần Thị B', N'staff2@benfashion.com', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'0922222222', N'staff', N'active');
GO

INSERT INTO dbo.customer_ranks (rank_code, rank_name, min_spent, max_spent, discount_percent)
VALUES
(N'BRONZE', N'Bronze', 0, 4999999, 0),
(N'SILVER', N'Silver', 5000000, 19999999, 3),
(N'GOLD', N'Gold', 20000000, 49999999, 5),
(N'PLATINUM', N'Platinum', 50000000, NULL, 8);
GO

INSERT INTO dbo.customers (customer_code, full_name, email, phone, gender, birth_date, password_hash, avatar_url, address, rank_id, total_spent, total_orders, loyalty_points, total_points_earned, total_points_used, account_status, is_deleted, deleted_at, last_order_at)
VALUES
(N'CUST-0001', N'Nguyễn Minh Hieu', N'hieu@benfashion.com', N'0909000111', N'male', '1998-08-15', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=11', N'Quận 7, TP. Hồ Chí Minh', 4, 68500000, 58, 6850, 7200, 350, N'active', 0, NULL, '2026-05-28 10:30:00'),
(N'CUST-0002', N'Trần Gia Hân', N'han@benfashion.com', N'0909000222', N'female', '2000-04-21', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=32', N'Quận 3, TP. Hồ Chí Minh', 3, 28650000, 24, 2865, 3150, 285, N'active', 0, NULL, '2026-05-27 15:12:00'),
(N'CUST-0003', N'Lê Hoàng Long', N'long@benfashion.com', N'0909000333', N'male', '1995-12-02', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=15', N'Quận Bình Thạnh, TP. Hồ Chí Minh', 2, 9800000, 12, 980, 1120, 140, N'active', 0, NULL, '2026-05-25 09:05:00'),
(N'CUST-0004', N'Phạm Thu Trang', N'trang@benfashion.com', N'0909000444', N'female', '1999-07-11', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=47', N'Quận 1, TP. Hồ Chí Minh', 2, 5100000, 8, 510, 600, 90, N'locked', 0, NULL, '2026-05-20 20:15:00'),
(N'CUST-0005', N'Võ Quốc Bảo', N'bao@benfashion.com', N'0909000555', N'male', '2002-01-18', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=18', N'Quận 10, TP. Hồ Chí Minh', 1, 2400000, 3, 240, 300, 60, N'active', 0, NULL, '2026-05-18 11:00:00'),
(N'CUST-0006', N'Đỗ Nhật Nam', N'nam@benfashion.com', N'0909000666', N'other', '2001-09-09', N'$2b$10$2NHDykk3yxBhpbAJ3rltpeGOum5kHc5GJr7PDaSQ4HUb6yO7VwtV.', N'https://i.pravatar.cc/300?img=49', N'Quận Tân Bình, TP. Hồ Chí Minh', 1, 700000, 1, 70, 70, 0, N'active', 1, '2026-05-10 09:00:00', '2026-05-10 09:00:00');
GO

INSERT INTO dbo.customer_addresses (id_customer, recipient_name, recipient_phone, province, district, ward, street_address, address_detail, is_default)
VALUES
(1, N'Nguyễn Minh Hieu', N'0909000111', N'TP. Hồ Chí Minh', N'Quận 7', N'Phường Tân Phong', N'123 Nguyễn Thị Thập', N'Căn hộ 12A', 1),
(1, N'Nguyễn Minh Hieu', N'0909000111', N'TP. Hồ Chí Minh', N'Quận 7', N'Phường Tân Hưng', N'456 Lê Văn Lương', NULL, 0),
(2, N'Trần Gia Hân', N'0909000222', N'TP. Hồ Chí Minh', N'Quận 3', N'Phường 7', N'88 Võ Văn Tần', NULL, 1),
(3, N'Lê Hoàng Long', N'0909000333', N'TP. Hồ Chí Minh', N'Bình Thạnh', N'Phường 25', N'17 Điện Biên Phủ', NULL, 1),
(4, N'Phạm Thu Trang', N'0909000444', N'TP. Hồ Chí Minh', N'Quận 1', N'Phường Bến Nghé', N'9 Lê Thánh Tôn', NULL, 1),
(5, N'Võ Quốc Bảo', N'0909000555', N'TP. Hồ Chí Minh', N'Quận 10', N'Phường 10', N'21 Sư Vạn Hạnh', NULL, 1);
GO

INSERT INTO dbo.customer_points (id_customer, current_points, total_points_earned, total_points_used)
VALUES
(1, 6850, 7200, 350),
(2, 2865, 3150, 285),
(3, 980, 1120, 140),
(4, 510, 600, 90),
(5, 240, 300, 60),
(6, 70, 70, 0);
GO

INSERT INTO dbo.customer_point_histories (id_customer, point_change, point_type, reference_type, reference_id, note, created_by)
VALUES
(1, 7000, N'earn', N'order', 2, N'Cộng điểm từ đơn hàng BF20260528002', 1),
(1, -150, N'use', N'order', 2, N'Giảm điểm khi đổi voucher', 1),
(2, 3000, N'earn', N'order', 15, N'Cộng điểm từ đơn hàng gần nhất', 1),
(3, 980, N'earn', N'order', 20, N'Tích điểm mua sắm', 1),
(4, 510, N'earn', N'order', 31, N'Tích điểm mua sắm', 1),
(5, 240, N'earn', N'order', 41, N'Tích điểm mua sắm', 1),
(6, 70, N'earn', N'order', 51, N'Tích điểm mua sắm', 1);
GO

INSERT INTO dbo.customer_audit_logs (id_customer, action_type, old_data, new_data, reason, created_by)
VALUES
(1, N'create', NULL, N'{"customer_code":"CUST-0001","full_name":"Nguyễn Minh Hieu"}', NULL, 1),
(1, N'update', N'{"phone":"0909000111"}', N'{"phone":"0909000111","address":"Quận 7, TP. Hồ Chí Minh"}', N'Cập nhật địa chỉ', 1),
(2, N'create', NULL, N'{"customer_code":"CUST-0002","full_name":"Trần Gia Hân"}', NULL, 1),
(4, N'lock', N'{"account_status":"active"}', N'{"account_status":"locked"}', N'Nghi ngờ giao dịch bất thường', 1),
(6, N'soft_delete', N'{"is_deleted":0}', N'{"is_deleted":1,"deleted_at":"2026-05-10T09:00:00"}', N'Khách hàng không còn sử dụng', 1);
GO

INSERT INTO dbo.suppliers (supplier_code, name, contact_name, phone, email, address, note, status)
VALUES
(N'SUP-001', N'BenFashion Wholesale', N'Nguyễn Minh Hieu', N'0909000001', N'wholesale@benfashion.com', N'Quận 7, TP. Hồ Chí Minh', N'Nhà cung cấp nội bộ cho các mẫu chủ lực.', N'active'),
(N'SUP-002', N'Routine Supply', N'Trần Gia Hân', N'0909000002', N'supply@routine.vn', N'Quận 3, TP. Hồ Chí Minh', N'Nguồn hàng áo sơ mi và quần tây.', N'active'),
(N'SUP-003', N'Local Brand Studio', N'Lê Hoàng Long', N'0909000003', N'contact@localbrandstudio.vn', N'TP. Hà Nội', N'Nhà cung cấp các mẫu streetwear và denim.', N'active'),
(N'SUP-004', N'Minimal Wear Factory', N'Phạm Thu Trang', N'0909000004', N'hello@minimalwear.vn', N'TP. Đà Nẵng', N'Nhà cung cấp dòng tối giản và phụ kiện.', N'active');
GO

INSERT INTO dbo.brands (name, slug, id_supplier)
VALUES
(N'BenFashion', N'benfashion', 1),
(N'Routine', N'routine', 2),
(N'Coolmate', N'coolmate', 2),
(N'Zara', N'zara', NULL),
(N'H&M', N'hm', NULL),
(N'Uniqlo', N'uniqlo', NULL),
(N'Local Brand Studio', N'local-brand-studio', 3),
(N'Minimal Wear', N'minimal-wear', 4);
GO

INSERT INTO dbo.categories (name, slug)
VALUES
(N'Áo thun', N'ao-thun'),
(N'Áo sơ mi', N'ao-so-mi'),
(N'Áo khoác', N'ao-khoac'),
(N'Quần jeans', N'quan-jeans'),
(N'Quần tây', N'quan-tay'),
(N'Váy', N'vay'),
(N'Giày dép', N'giay-dep'),
(N'Phụ kiện', N'phu-kien');
GO

INSERT INTO dbo.products (sku, name, image, price, discount_price, description, material, gender, status, id_category, id_brand, is_new, is_best_seller)
VALUES
(N'BEN-MEN-TS-001', N'Áo thun basic nam', N'https://images.unsplash.com/photo-1521572267360-ee0c2909d518', 299000, 249000, N'Áo thun basic dễ phối, form regular fit.', N'Cotton', N'nam', N'active', 1, 1, 1, 1),
(N'BEN-MEN-SH-002', N'Áo sơ mi trắng slim fit', N'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf', 499000, NULL, N'Áo sơ mi trắng thanh lịch cho công sở.', N'Cotton pha', N'nam', N'active', 2, 2, 0, 1),
(N'BEN-MEN-JK-003', N'Áo khoác bomber đen', N'https://images.unsplash.com/photo-1523398002811-999ca8dec234', 899000, 799000, N'Bomber tối giản hợp phong cách streetwear.', N'Polyester', N'nam', N'active', 3, 3, 1, 0),
(N'BEN-MEN-JE-004', N'Quần jeans xanh đậm', N'https://images.unsplash.com/photo-1542272604-787c3835535d', 699000, NULL, N'Jeans form chuẩn, dễ phối hàng ngày.', N'Denim', N'nam', N'active', 4, 4, 0, 1),
(N'BEN-MEN-TR-005', N'Quần tây đen slim', N'https://images.unsplash.com/photo-1473966968600-fa801b869a1a', 599000, 499000, N'Quần tây lịch lãm cho đi làm và sự kiện.', N'Vải tuyết mưa', N'nam', N'active', 5, 5, 0, 0),
(N'BEN-WOM-DR-006', N'Váy midi beige', N'https://images.unsplash.com/photo-1496747611176-843222e1e57c', 799000, 649000, N'Váy midi nữ tính, gam màu trung tính.', N'Linen', N'nữ', N'active', 6, 6, 1, 1),
(N'BEN-WOM-TS-007', N'Áo thun nữ tay lỡ', N'https://images.unsplash.com/photo-1483985988355-763728e1935b', 279000, NULL, N'Áo thun nữ mềm mại, thoải mái cả ngày.', N'Cotton', N'nữ', N'active', 1, 7, 1, 0),
(N'BEN-WOM-SH-008', N'Áo sơ mi oversize nữ', N'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f', 459000, 399000, N'Áo sơ mi oversize phong cách hiện đại.', N'Cotton', N'nữ', N'active', 2, 8, 0, 1),
(N'BEN-UNI-TS-009', N'Áo thun unisex minimal', N'https://images.unsplash.com/photo-1503341504253-dff4815485f1', 319000, NULL, N'Phong cách tối giản phù hợp mọi giới tính.', N'Cotton', N'unisex', N'active', 1, 1, 1, 1),
(N'BEN-UNI-JK-010', N'Áo khoác varsity', N'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f', 1099000, 999000, N'Varsity jacket trẻ trung, cá tính.', N'Wool blend', N'unisex', N'active', 3, 3, 0, 0),
(N'BEN-MEN-SH-011', N'Áo sơ mi sọc xanh', N'https://images.unsplash.com/photo-1596755094514-f87e34085b2c', 529000, NULL, N'Kẻ sọc thanh lịch, dễ phối quần tây.', N'Cotton pha', N'nam', N'active', 2, 2, 0, 1),
(N'BEN-WOM-TR-012', N'Quần tây ống rộng nữ', N'https://images.unsplash.com/photo-1541099649105-f69ad21f3246', 629000, 549000, N'Quần tây nữ ống rộng sang trọng.', N'Poly-viscose', N'nữ', N'active', 5, 5, 1, 0),
(N'BEN-MEN-JE-013', N'Quần jeans rách nhẹ', N'https://images.unsplash.com/photo-1475178626620-a4d074967452', 759000, 649000, N'Jeans rách nhẹ, phong cách casual.', N'Denim', N'nam', N'active', 4, 4, 1, 0),
(N'BEN-UNI-AC-014', N'Túi đeo chéo da', N'https://images.unsplash.com/photo-1542291026-7eec264c27ff', 459000, NULL, N'Phụ kiện da sang trọng, tiện dụng.', N'Da PU', N'unisex', N'active', 8, 7, 0, 1),
(N'BEN-WOM-AC-015', N'Khăn lụa họa tiết', N'https://images.unsplash.com/photo-1529139574466-a303027c1d8b', 259000, 199000, N'Khăn lụa phối outfit tinh tế.', N'Lụa', N'nữ', N'active', 8, 8, 0, 0),
(N'BEN-MEN-SH-016', N'Áo sơ mi linen be', N'https://images.unsplash.com/photo-1512436991641-6745cdb1723f', 559000, NULL, N'Chất linen thoáng mát, màu be dễ phối.', N'Linen', N'nam', N'active', 2, 6, 1, 0),
(N'BEN-WOM-DR-017', N'Váy hoa nhí dáng A', N'https://images.unsplash.com/photo-1496747611176-843222e1e57c', 849000, 749000, N'Váy nữ tính, phù hợp dạo phố và hẹn hò.', N'Voan', N'nữ', N'active', 6, 6, 1, 1),
(N'BEN-UNI-JK-018', N'Áo khoác denim xanh', N'https://images.unsplash.com/photo-1548126032-079a0fb0099d', 999000, 899000, N'Áo khoác denim unisex cá tính.', N'Denim', N'unisex', N'active', 3, 3, 0, 1),
(N'BEN-MEN-TS-019', N'Áo thun graphic đen', N'https://images.unsplash.com/photo-1507679799987-c73779587ccf', 349000, 299000, N'Áo thun graphic nổi bật, dễ phối.', N'Cotton', N'nam', N'active', 1, 1, 1, 0),
(N'BEN-WOM-SH-020', N'Áo sơ mi satin nữ', N'https://images.unsplash.com/photo-1485968579580-b6d095142e6e', 599000, 499000, N'Chất satin mềm mại, phù hợp môi trường công sở.', N'Satin', N'nữ', N'active', 2, 2, 0, 1);
GO

INSERT INTO dbo.product_images (id_product, image_url, is_primary)
SELECT id, image, 1 FROM dbo.products;
GO

INSERT INTO dbo.product_variants (id_product, size, color, stock, sku_suffix)
VALUES
(1, N'S', N'Đen', 12, N'BLK-S'),
(1, N'M', N'Trắng', 18, N'WHT-M'),
(2, N'M', N'Trắng', 15, N'WHT-M'),
(3, N'L', N'Đen', 10, N'BLK-L'),
(4, N'XL', N'Xanh', 8, N'BLU-XL'),
(5, N'M', N'Đen', 14, N'BLK-M'),
(6, N'S', N'Be', 20, N'BEI-S'),
(7, N'M', N'Kem', 22, N'CRE-M'),
(8, N'L', N'Trắng', 13, N'WHT-L'),
(9, N'M', N'Trắng', 25, N'WHT-M'),
(10, N'XL', N'Xanh navy', 7, N'NAV-XL'),
(11, N'M', N'Xanh sọc', 12, N'STR-M'),
(12, N'S', N'Đen', 9, N'BLK-S'),
(13, N'L', N'Xanh rách', 8, N'DNM-L'),
(14, N'M', N'Nâu', 30, N'BRN-M'),
(15, N'S', N'Trắng', 24, N'WHT-S'),
(16, N'L', N'Be', 14, N'BEI-L'),
(17, N'M', N'Hoa nhí', 6, N'FLW-M'),
(18, N'XL', N'Xanh', 10, N'DNM-XL'),
(19, N'L', N'Đen', 18, N'BLK-L'),
(20, N'M', N'Trắng', 15, N'WHT-M');
GO

INSERT INTO dbo.carts (id_customer, status)
VALUES
(1, N'active'),
(2, N'active');
GO

INSERT INTO dbo.cart_items (id_cart, id_product, id_variant, quantity, price)
VALUES
(1, 1, 1, 2, 249000),
(1, 6, 6, 1, 649000),
(2, 9, 9, 1, 319000);
GO

INSERT INTO dbo.orders (id_customer, order_code, total_amount, shipping_address, phone, payment_method, status)
VALUES
(1, N'BF20260528001', 498000, N'Quận 1, TP. Hồ Chí Minh', N'0909000000', N'COD', N'Waiting'),
(2, N'BF20260528002', 849000, N'Quận Bình Thạnh, TP. Hồ Chí Minh', N'0911222333', N'MOMO', N'Confirmed'),
(4, N'BF20260528003', 1299000, N'Quận 7, TP. Hồ Chí Minh', N'0909000444', N'Bank Transfer', N'Completed');
GO

INSERT INTO dbo.order_items (id_order, id_product, id_variant, quantity, price)
VALUES
(1, 1, 1, 2, 249000),
(2, 6, 6, 1, 649000),
(3, 14, 14, 2, 459000);
GO

INSERT INTO dbo.wishlist (id_customer, id_product)
VALUES
(1, 9),
(1, 17),
(2, 1);
GO

-- Optional seed data for extended tables
INSERT INTO dbo.coupons (coupon_code, name, discount_type, discount_value, min_order_amount, max_discount_amount, start_date, end_date, usage_limit, used_count, status)
VALUES
(N'WELCOME10', N'Chào mừng thành viên mới', N'percentage', 10, 300000, 200000, '2026-01-01', '2026-12-31', 1000, 0, N'active'),
(N'FREESHIP', N'Miễn phí vận chuyển', N'fixed', 30000, 200000, NULL, '2026-01-01', '2026-12-31', 2000, 0, N'active');
GO

INSERT INTO dbo.reviews (id_customer, id_product, rating, title, content, status)
VALUES
(1, 1, 5, N'Sản phẩm tốt', N'Chất liệu đẹp, giao hàng nhanh.', N'published'),
(2, 6, 4, N'Rất ổn', N'Form đẹp, đúng size.', N'published');
GO

INSERT INTO dbo.banners (title, image_url, link_url, position, status, start_date, end_date)
VALUES
(N'Summer Sale', N'https://images.unsplash.com/photo-1496747611176-843222e1e57c', N'/products', N'home-hero', N'active', '2026-01-01', '2026-12-31'),
(N'New Arrival', N'https://images.unsplash.com/photo-1521572267360-ee0c2909d518', N'/products', N'home-featured', N'active', '2026-01-01', '2026-12-31');
GO

INSERT INTO dbo.notifications (id_customer, title, content, type, is_read)
VALUES
(1, N'Đơn hàng đã xác nhận', N'Đơn hàng BF20260528002 đã được xác nhận.', N'order', 0),
(2, N'Điểm thưởng mới', N'Bạn vừa nhận thêm điểm thưởng.', N'loyalty', 0);
GO

INSERT INTO dbo.payment_transactions (id_order, transaction_code, payment_method, amount, status, provider_response, paid_at)
VALUES
(2, N'TXN20260528002', N'MOMO', 849000, N'success', N'{"provider":"momo","message":"success"}', '2026-05-28 10:45:00'),
(3, N'TXN20260528003', N'Bank Transfer', 1299000, N'pending', NULL, NULL);
GO

INSERT INTO dbo.inventory_logs (id_product, id_variant, change_qty, reason, reference_type, reference_id, created_by)
VALUES
(1, 1, -2, N'Xuất kho theo đơn hàng', N'order', 1, 1),
(6, 6, -1, N'Xuất kho theo đơn hàng', N'order', 2, 1),
(14, 14, -2, N'Xuất kho theo đơn hàng', N'order', 3, 1);
GO
