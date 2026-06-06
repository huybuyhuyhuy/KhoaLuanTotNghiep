USE HieuFashionShopDB;
GO

IF COL_LENGTH('dbo.customers', 'email_verified') IS NULL
BEGIN
  ALTER TABLE dbo.customers
  ADD email_verified BIT NOT NULL CONSTRAINT DF_customers_email_verified DEFAULT 0;
END
GO

IF COL_LENGTH('dbo.customers', 'email_verified_at') IS NULL
BEGIN
  ALTER TABLE dbo.customers ADD email_verified_at DATETIME2 NULL;
END
GO

IF COL_LENGTH('dbo.customers', 'auth_provider') IS NULL
BEGIN
  ALTER TABLE dbo.customers
  ADD auth_provider NVARCHAR(50) NOT NULL CONSTRAINT DF_customers_auth_provider DEFAULT N'local';
END
GO

IF COL_LENGTH('dbo.customers', 'google_id') IS NULL
BEGIN
  ALTER TABLE dbo.customers ADD google_id NVARCHAR(255) NULL;
END
GO

IF COL_LENGTH('dbo.customers', 'password_reset_token') IS NULL
BEGIN
  ALTER TABLE dbo.customers ADD password_reset_token NVARCHAR(255) NULL;
END
GO

IF COL_LENGTH('dbo.customers', 'password_reset_expires') IS NULL
BEGIN
  ALTER TABLE dbo.customers ADD password_reset_expires DATETIME2 NULL;
END
GO

IF OBJECT_ID('dbo.email_verifications', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.email_verifications (
    verification_id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL,
    token NVARCHAR(255) NOT NULL,
    expired_at DATETIME2 NOT NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_email_verifications_created_at DEFAULT SYSDATETIME(),
    is_used BIT NOT NULL CONSTRAINT DF_email_verifications_is_used DEFAULT 0,
    used_at DATETIME2 NULL,
    CONSTRAINT FK_email_verifications_customers FOREIGN KEY (user_id) REFERENCES dbo.customers(id)
  );

  CREATE UNIQUE INDEX IX_email_verifications_token ON dbo.email_verifications(token);
  CREATE INDEX IX_email_verifications_user_id ON dbo.email_verifications(user_id);
END
GO
