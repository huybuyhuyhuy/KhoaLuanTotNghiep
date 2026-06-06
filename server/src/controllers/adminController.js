import { getDbPool, sql } from '../config/database.js';

async function reseedTable(pool, tableName) {
  await pool.request().query(`DBCC CHECKIDENT ('${tableName}', RESEED, 0);`);
}

function numberValue(value) {
  return Number(value || 0);
}

export async function getDashboardStats(req, res, next) {
  try {
    const pool = await getDbPool();

    const [
      overviewResult,
      statusResult,
      monthlyResult,
      dailyRevenueResult,
      topProductsResult,
      topCustomersResult,
      lowStockResult,
      topVariantsResult,
      profitResult,
      ordersResult,
    ] = await Promise.all([
      pool.request().query(`
        SELECT
          COALESCE(SUM(CASE WHEN o.status = N'Completed' THEN o.subtotal_amount ELSE 0 END), 0) AS totalRevenue,
          COUNT(o.id) AS totalOrders,
          (SELECT COUNT(*) FROM dbo.customers WHERE is_deleted = 0) AS totalCustomers,
          (SELECT COUNT(*) FROM dbo.products) AS totalProducts,
          COALESCE(SUM(CASE WHEN o.status = N'Completed' AND CONVERT(date, o.created_at) = CONVERT(date, GETDATE()) THEN o.subtotal_amount ELSE 0 END), 0) AS todayRevenue,
          SUM(CASE WHEN CONVERT(date, o.created_at) = CONVERT(date, GETDATE()) THEN 1 ELSE 0 END) AS todayOrders,
          (SELECT COUNT(*) FROM dbo.customers WHERE is_deleted = 0 AND CONVERT(date, created_at) = CONVERT(date, GETDATE())) AS todayCustomers
        FROM dbo.orders o
      `),
      pool.request().query(`
        SELECT
          SUM(CASE WHEN status IN (N'Waiting', N'Pending') THEN 1 ELSE 0 END) AS waitingOrders,
          SUM(CASE WHEN status = N'Confirmed' THEN 1 ELSE 0 END) AS confirmedOrders,
          SUM(CASE WHEN status = N'Shipping' THEN 1 ELSE 0 END) AS shippingOrders,
          SUM(CASE WHEN status = N'Completed' THEN 1 ELSE 0 END) AS completedOrders,
          SUM(CASE WHEN status = N'Cancelled' THEN 1 ELSE 0 END) AS cancelledOrders
        FROM dbo.orders
      `),
      pool.request().query(`
        SELECT MONTH(created_at) AS monthNumber, COALESCE(SUM(subtotal_amount), 0) AS revenue
        FROM dbo.orders
        WHERE status = N'Completed' AND YEAR(created_at) = YEAR(GETDATE())
        GROUP BY MONTH(created_at)
      `),
      pool.request().query(`
        SELECT TOP 14 CONVERT(date, created_at) AS revenueDate, COALESCE(SUM(subtotal_amount), 0) AS revenue
        FROM dbo.orders
        WHERE status = N'Completed'
        GROUP BY CONVERT(date, created_at)
        ORDER BY revenueDate DESC
      `),
      pool.request().query(`
        SELECT TOP 5 p.id, p.name AS productName, COALESCE(SUM(oi.quantity), 0) AS soldQuantity
        FROM dbo.order_items oi
        INNER JOIN dbo.orders o ON o.id = oi.id_order
        INNER JOIN dbo.products p ON p.id = oi.id_product
        WHERE o.status = N'Completed'
        GROUP BY p.id, p.name
        ORDER BY soldQuantity DESC, p.name ASC
      `),
      pool.request().query(`
        SELECT TOP 5 c.id, c.full_name AS customerName, COUNT(o.id) AS orderCount, COALESCE(SUM(o.total_amount), 0) AS totalSpent
        FROM dbo.customers c
        INNER JOIN dbo.orders o ON o.id_customer = c.id
        WHERE o.status = N'Completed' AND c.is_deleted = 0
        GROUP BY c.id, c.full_name
        ORDER BY totalSpent DESC, orderCount DESC
      `),
      pool.request().query(`
        SELECT TOP 10 p.name AS productName, pv.size, pv.color, pv.stock
        FROM dbo.product_variants pv
        INNER JOIN dbo.products p ON p.id = pv.id_product
        WHERE pv.stock <= 5
        ORDER BY pv.stock ASC, p.name ASC, pv.size ASC
      `),
      pool.request().query(`
        SELECT TOP 8
          pv.size,
          pv.color,
          COALESCE(SUM(oi.quantity), 0) AS soldQuantity
        FROM dbo.order_items oi
        INNER JOIN dbo.orders o ON o.id = oi.id_order
        INNER JOIN dbo.product_variants pv ON pv.id = oi.id_variant
        WHERE o.status = N'Completed'
        GROUP BY pv.size, pv.color
        ORDER BY soldQuantity DESC, pv.size ASC, pv.color ASC
      `),
      pool.request().query(`
        WITH latest_import AS (
          SELECT product_id, variant_id, import_price,
                 ROW_NUMBER() OVER (PARTITION BY product_id, variant_id ORDER BY created_at DESC, id DESC) AS rn
          FROM dbo.import_receipt_items
        )
        SELECT
          COALESCE(SUM(oi.quantity * oi.price), 0) AS grossRevenue,
          COALESCE(SUM(oi.quantity * ISNULL(li.import_price, 0)), 0) AS estimatedCost,
          COALESCE(SUM(oi.quantity * (oi.price - ISNULL(li.import_price, 0))), 0) AS estimatedProfit
        FROM dbo.order_items oi
        INNER JOIN dbo.orders o ON o.id = oi.id_order
        LEFT JOIN latest_import li ON li.product_id = oi.id_product AND li.variant_id = oi.id_variant AND li.rn = 1
        WHERE o.status = N'Completed'
      `),
      pool.request().query(`
        SELECT TOP 500
          o.order_code AS orderCode,
          COALESCE(c.full_name, N'Khách #' + CONVERT(NVARCHAR(20), o.id_customer)) AS customerName,
          o.total_amount AS totalAmount,
          o.status,
          o.created_at AS createdAt
        FROM dbo.orders o
        LEFT JOIN dbo.customers c ON c.id = o.id_customer
        ORDER BY o.created_at DESC, o.id DESC
      `),
    ]);

    const overview = overviewResult.recordset[0] || {};
    const orderStatus = statusResult.recordset[0] || {};
    const monthlyRows = monthlyResult.recordset || [];
    const totalOrders = numberValue(overview.totalOrders);
    const cancelledOrders = numberValue(orderStatus.cancelledOrders);
    const monthlyRevenue = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const found = monthlyRows.find((row) => Number(row.monthNumber) === month);
      return { month, label: `Tháng ${month}`, revenue: numberValue(found?.revenue) };
    });

    return res.success('Lấy thống kê dashboard thành công', {
      overview: {
        totalRevenue: numberValue(overview.totalRevenue),
        totalOrders: numberValue(overview.totalOrders),
        totalCustomers: numberValue(overview.totalCustomers),
        totalProducts: numberValue(overview.totalProducts),
      },
      today: {
        revenue: numberValue(overview.todayRevenue),
        orders: numberValue(overview.todayOrders),
        customers: numberValue(overview.todayCustomers),
      },
      advanced: {
        cancelRate: totalOrders ? Number(((cancelledOrders / totalOrders) * 100).toFixed(2)) : 0,
        grossRevenue: numberValue(profitResult.recordset?.[0]?.grossRevenue),
        estimatedCost: numberValue(profitResult.recordset?.[0]?.estimatedCost),
        estimatedProfit: numberValue(profitResult.recordset?.[0]?.estimatedProfit),
      },
      orderStatus: {
        Waiting: numberValue(orderStatus.waitingOrders),
        Confirmed: numberValue(orderStatus.confirmedOrders),
        Shipping: numberValue(orderStatus.shippingOrders),
        Completed: numberValue(orderStatus.completedOrders),
        Cancelled: numberValue(orderStatus.cancelledOrders),
      },
      monthlyRevenue,
      dailyRevenue: (dailyRevenueResult.recordset || []).reverse().map((item) => ({
        date: item.revenueDate,
        label: new Date(item.revenueDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
        revenue: numberValue(item.revenue),
      })),
      topProducts: (topProductsResult.recordset || []).map((item) => ({
        productName: item.productName,
        soldQuantity: numberValue(item.soldQuantity),
      })),
      topCustomers: (topCustomersResult.recordset || []).map((item) => ({
        customerName: item.customerName,
        orderCount: numberValue(item.orderCount),
        totalSpent: numberValue(item.totalSpent),
      })),
      lowStockProducts: (lowStockResult.recordset || []).map((item) => ({
        productName: item.productName,
        size: item.size,
        color: item.color,
        stock: numberValue(item.stock),
      })),
      topVariants: (topVariantsResult.recordset || []).map((item) => ({
        size: item.size,
        color: item.color,
        soldQuantity: numberValue(item.soldQuantity),
      })),
      orders: (ordersResult.recordset || []).map((item) => ({
        orderCode: item.orderCode,
        customerName: item.customerName,
        totalAmount: numberValue(item.totalAmount),
        status: item.status,
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
}

function mapInventoryReason(reason, referenceType, changeQty) {
  if (referenceType === 'import') return 'Nhập hàng';
  if (reason === 'order_created') return 'Đặt hàng';
  if (reason === 'order_cancelled') return 'Hủy đơn';
  return Number(changeQty || 0) > 0 ? 'Tăng tồn kho' : 'Giảm tồn kho';
}

export async function getInventoryLogs(req, res, next) {
  try {
    const pool = await getDbPool();
    const search = String(req.query.search || '').trim();
    const type = String(req.query.type || '').trim();
    const limit = Math.min(Math.max(Number(req.query.limit || 200), 20), 500);
    const request = pool.request()
      .input('search', sql.NVarChar, `%${search}%`)
      .input('limit', sql.Int, limit);
    const conditions = [
      "(@search = '%%' OR p.name LIKE @search OR pv.size LIKE @search OR pv.color LIKE @search OR il.reason LIKE @search OR il.reference_type LIKE @search OR o.order_code LIKE @search OR ir.receipt_code LIKE @search)",
    ];
    if (type === 'increase') conditions.push('il.change_qty > 0');
    if (type === 'decrease') conditions.push('il.change_qty < 0');
    if (type === 'import') conditions.push("il.reference_type = N'import'");
    if (type === 'order') conditions.push("il.reference_type = N'order'");

    const result = await request.query(`
      SELECT TOP (@limit)
        il.id,
        il.id_product,
        il.id_variant,
        il.change_qty,
        il.reason,
        il.reference_type,
        il.reference_id,
        il.created_by,
        il.created_at,
        p.name AS product_name,
        pv.size,
        pv.color,
        ir.receipt_code,
        o.order_code,
        u.full_name AS created_by_name
      FROM dbo.inventory_logs il
      LEFT JOIN dbo.products p ON p.id = il.id_product
      LEFT JOIN dbo.product_variants pv ON pv.id = il.id_variant
      LEFT JOIN dbo.import_receipts ir ON ir.id = il.reference_id AND il.reference_type = N'import'
      LEFT JOIN dbo.orders o ON o.id = il.reference_id AND il.reference_type = N'order'
      LEFT JOIN dbo.users u ON u.id = il.created_by
      WHERE ${conditions.join(' AND ')}
      ORDER BY il.created_at DESC, il.id DESC
    `);

    return res.success('Lấy lịch sử tồn kho thành công', (result.recordset || []).map((item) => ({
      id: item.id,
      productId: item.id_product,
      variantId: item.id_variant,
      productName: item.product_name,
      size: item.size,
      color: item.color,
      changeQty: numberValue(item.change_qty),
      direction: numberValue(item.change_qty) >= 0 ? 'increase' : 'decrease',
      reason: item.reason,
      reasonLabel: mapInventoryReason(item.reason, item.reference_type, item.change_qty),
      referenceType: item.reference_type,
      referenceId: item.reference_id,
      referenceCode: item.receipt_code || item.order_code || null,
      createdByName: item.created_by_name || null,
      createdAt: item.created_at,
    })));
  } catch (error) {
    next(error);
  }
}

export async function getAdminNotifications(req, res, next) {
  try {
    const pool = await getDbPool();
    await pool.request().query("IF COL_LENGTH('dbo.reviews', 'review_status') IS NULL ALTER TABLE dbo.reviews ADD review_status NVARCHAR(20) NULL;");
    await pool.request().query("UPDATE dbo.reviews SET review_status = CASE WHEN status = N'hidden' THEN N'hidden' ELSE N'visible' END WHERE review_status IS NULL;");
    const [orders, reviews, lowStock] = await Promise.all([
      pool.request().query(`
        SELECT COUNT(*) AS total
        FROM dbo.orders
        WHERE status IN (N'Pending', N'Waiting')
      `),
      pool.request().query(`
        SELECT COUNT(*) AS total
        FROM dbo.reviews
        WHERE CONVERT(date, created_at) = CONVERT(date, GETDATE())
          AND COALESCE(review_status, CASE WHEN status = N'hidden' THEN N'hidden' ELSE N'visible' END) = N'visible'
      `),
      pool.request().query(`
        SELECT COUNT(*) AS total
        FROM dbo.product_variants
        WHERE stock <= 5
      `),
    ]);
    const items = [
      {
        type: 'orders',
        title: 'Đơn mới cần xử lý',
        count: numberValue(orders.recordset?.[0]?.total),
        to: '/admin/orders',
        tone: 'warning',
      },
      {
        type: 'reviews',
        title: 'Đánh giá mới hôm nay',
        count: numberValue(reviews.recordset?.[0]?.total),
        to: '/admin/reviews',
        tone: 'info',
      },
      {
        type: 'low-stock',
        title: 'Biến thể sắp hết hàng',
        count: numberValue(lowStock.recordset?.[0]?.total),
        to: '/admin/inventory-logs',
        tone: 'danger',
      },
    ];
    return res.success('Lấy thông báo admin thành công', {
      total: items.reduce((sum, item) => sum + item.count, 0),
      items,
    });
  } catch (error) {
    next(error);
  }
}

export async function resetShoppingData(req, res, next) {
  const pool = await getDbPool();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    await new sql.Request(transaction).query(`DELETE FROM dbo.payment_transactions;`);
    await new sql.Request(transaction).query(`DELETE FROM dbo.order_items;`);
    await new sql.Request(transaction).query(`DELETE FROM dbo.orders;`);
    await new sql.Request(transaction).query(`DELETE FROM dbo.customer_point_histories;`);
    await new sql.Request(transaction).query(`DELETE FROM dbo.inventory_logs WHERE reference_type = 'order';`);

    await new sql.Request(transaction).query(`
      UPDATE dbo.customers
      SET total_spent = 0,
          total_orders = 0,
          loyalty_points = 0,
          total_points_earned = 0,
          total_points_used = 0,
          last_order_at = NULL,
          updated_at = SYSDATETIME(),
          rank_id = (SELECT TOP 1 id FROM dbo.customer_ranks ORDER BY min_spent ASC, id ASC)
    `);

    await new sql.Request(transaction).query(`
      UPDATE dbo.customer_points
      SET current_points = 0,
          total_points_earned = 0,
          total_points_used = 0,
          updated_at = SYSDATETIME()
    `);

    await transaction.commit();

    await reseedTable(pool, 'dbo.orders');
    await reseedTable(pool, 'dbo.order_items');
    await reseedTable(pool, 'dbo.payment_transactions');
    await reseedTable(pool, 'dbo.inventory_logs');
    await reseedTable(pool, 'dbo.customer_point_histories');

    return res.success('Đã reset toàn bộ dữ liệu mua sắm thành công', true);
  } catch (error) {
    try { await transaction.rollback(); } catch {}
    next(error);
  }
}
