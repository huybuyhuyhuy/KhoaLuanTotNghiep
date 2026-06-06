USE HieuFashionShopDB;
GO

BEGIN TRANSACTION;

-- Delete dependent logs first
DELETE FROM dbo.inventory_logs WHERE reference_type = N'order';
DELETE FROM dbo.payment_transactions WHERE id_order IN (SELECT id FROM dbo.orders);
DELETE FROM dbo.order_items;
DELETE FROM dbo.orders;

-- Reset identity seeds if needed
DBCC CHECKIDENT ('dbo.order_items', RESEED, 0);
DBCC CHECKIDENT ('dbo.orders', RESEED, 0);
DBCC CHECKIDENT ('dbo.inventory_logs', RESEED, 0);
DBCC CHECKIDENT ('dbo.payment_transactions', RESEED, 0);

COMMIT TRANSACTION;
GO
