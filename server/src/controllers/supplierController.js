import { createSupplier, deleteSupplier, getSupplierById, getSupplierStatistics, getSuppliers, updateSupplier } from '../models/supplierModel.js';

function handleSupplierError(res, error) {
  const message = error?.message || 'Không thể xử lý nhà cung cấp';
  if (/email|số điện thoại|phone|duplicate/i.test(message)) {
    return res.fail(message, 409);
  }
  return null;
}

export async function listSuppliers(req, res, next) {
  try {
    const result = await getSuppliers(req.query);
    return res.success('Lấy danh sách nhà cung cấp thành công', result.items, {
      page: Number(req.query.page || 1),
      pageSize: Number(req.query.pageSize || 10),
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSupplierDetail(req, res, next) {
  try {
    const supplier = await getSupplierById(Number(req.params.id));
    if (!supplier) return res.fail('Không tìm thấy nhà cung cấp', 404);
    return res.success('Lấy chi tiết nhà cung cấp thành công', supplier);
  } catch (error) {
    next(error);
  }
}

export async function createSupplierHandler(req, res, next) {
  try {
    const supplier = await createSupplier(req.body);
    return res.success('Tạo nhà cung cấp thành công', supplier, null, 201);
  } catch (error) {
    const response = handleSupplierError(res, error);
    if (response) return response;
    next(error);
  }
}

export async function updateSupplierHandler(req, res, next) {
  try {
    const supplier = await updateSupplier(Number(req.params.id), req.body);
    if (!supplier) return res.fail('Không tìm thấy nhà cung cấp', 404);
    return res.success('Cập nhật nhà cung cấp thành công', supplier);
  } catch (error) {
    const response = handleSupplierError(res, error);
    if (response) return response;
    next(error);
  }
}

export async function deleteSupplierHandler(req, res, next) {
  try {
    await deleteSupplier(Number(req.params.id));
    return res.success('Xóa nhà cung cấp thành công', true);
  } catch (error) {
    const message = error?.message || '';
    if (/phiếu nhập|purchase receipt|FK_import_receipts_suppliers/i.test(message) || error?.number === 547) {
      return res.fail(message.includes('Không thể xoá') ? message : 'Không thể xoá nhà cung cấp đã có phiếu nhập. Hãy chuyển trạng thái sang Ngừng hợp tác.', 400);
    }
    next(error);
  }
}

export async function supplierStatistics(req, res, next) {
  try {
    const data = await getSupplierStatistics();
    return res.success('Lấy thống kê nhà cung cấp thành công', data);
  } catch (error) {
    next(error);
  }
}
