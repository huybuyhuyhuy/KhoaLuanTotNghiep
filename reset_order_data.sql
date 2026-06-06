USE HieuFashionShopDB;
GO

-- Reset order-related data for a clean restart
BEGIN TRANSACTION;

DELETE FROM dbo.inventory_logs WHERE reference_type = N'order';
DELETE FROM dbo.payment_transactions;
DELETE FROM dbo.order_items;
DELETE FROM dbo.orders;

DBCC CHECKIDENT ('dbo.order_items', RESEED, 0);
DBCC CHECKIDENT ('dbo.orders', RESEED, 0);
DBCC CHECKIDENT ('dbo.payment_transactions', RESEED, 0);
DBCC CHECKIDENT ('dbo.inventory_logs', RESEED, 0);

COMMIT TRANSACTION;
GO
