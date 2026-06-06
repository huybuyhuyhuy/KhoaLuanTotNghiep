import { createImportReceipt, getImportReceiptById, getImportReceiptStats, getImportReceipts, getImportHistory } from '../models/importReceiptModel.js';

function isStaffOrAdmin(req, res) {
  if (!req.user || !['admin', 'staff'].includes(req.user.role)) {
    res.fail('Bạn không có quyền thao tác phiếu nhập', 403);
    return false;
  }
  return true;
}

export async function listImportReceipts(req, res, next) {
  try {
    if (!isStaffOrAdmin(req, res)) return;
    const items = await getImportReceipts({ search: req.query.search || '' });
    return res.success('Lấy danh sách phiếu nhập thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function getImportReceiptDetail(req, res, next) {
  try {
    if (!isStaffOrAdmin(req, res)) return;
    const item = await getImportReceiptById(Number(req.params.id));
    if (!item) return res.fail('Không tìm thấy phiếu nhập', 404);
    return res.success('Lấy chi tiết phiếu nhập thành công', item);
  } catch (error) {
    next(error);
  }
}

export async function createImportReceiptHandler(req, res, next) {
  try {
    if (!isStaffOrAdmin(req, res)) return;
    const receipt = await createImportReceipt(req.body, req.user.id);
    return res.success('Nhập hàng thành công', receipt);
  } catch (error) {
    next(error);
  }
}

export async function getImportReceiptDashboardStats(req, res, next) {
  try {
    if (!isStaffOrAdmin(req, res)) return;
    const stats = await getImportReceiptStats();
    return res.success('Lấy thống kê phiếu nhập thành công', stats);
  } catch (error) {
    next(error);
  }
}

export async function listImportHistory(req, res, next) {
  try {
    if (!isStaffOrAdmin(req, res)) return;
    const items = await getImportHistory({ search: req.query.search || '' });
    return res.success('Lấy lịch sử nhập hàng thành công', items);
  } catch (error) {
    next(error);
  }
}
