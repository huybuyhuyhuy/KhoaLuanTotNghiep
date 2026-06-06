USE HieuFashionShopDB;
GO

IF COL_LENGTH('dbo.orders', 'payment_status') IS NULL
BEGIN
    ALTER TABLE dbo.orders
    ADD payment_status NVARCHAR(20) NOT NULL CONSTRAINT DF_orders_payment_status DEFAULT N'Unpaid';
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = 'CK_orders_payment_status'
)
BEGIN
    ALTER TABLE dbo.orders
    ADD CONSTRAINT CK_orders_payment_status CHECK (payment_status IN (N'Unpaid', N'Paid'));
END
GO

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_orders_status')
BEGIN
    IF EXISTS (SELECT 1 FROM dbo.orders WHERE status = N'Waiting')
    BEGIN
        UPDATE dbo.orders
        SET status = N'Pending'
        WHERE status = N'Waiting';
    END

    ALTER TABLE dbo.orders DROP CONSTRAINT CK_orders_status;
    ALTER TABLE dbo.orders
    ADD CONSTRAINT CK_orders_status CHECK (status IN (N'Pending', N'Confirmed', N'Shipping', N'Completed', N'Cancelled'));
END
GO

IF COL_LENGTH('dbo.order_items', 'note') IS NULL
BEGIN
    ALTER TABLE dbo.order_items
    ADD note NVARCHAR(500) NULL;
END
GO

IF COL_LENGTH('dbo.product_variants', 'reserved_stock') IS NULL
BEGIN
    ALTER TABLE dbo.product_variants
    ADD reserved_stock INT NOT NULL CONSTRAINT DF_product_variants_reserved_stock DEFAULT 0;
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints WHERE name = 'CK_product_variants_reserved_stock'
)
BEGIN
    ALTER TABLE dbo.product_variants
    ADD CONSTRAINT CK_product_variants_reserved_stock CHECK (reserved_stock >= 0);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = 'IX_orders_payment_status' AND object_id = OBJECT_ID('dbo.orders')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_orders_payment_status ON dbo.orders (payment_status);
END
GO
