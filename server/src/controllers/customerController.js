import {
  createCustomer,
  createCustomerAddress,
  createCustomerRank,
  deleteCustomerAddress,
  deleteCustomerRank,
  getCustomerById,
  getCustomerRanks,
  getCustomerStatistics,
  getCustomers,
  listCustomerAddresses,
  lockCustomer,
  setDefaultCustomerAddress,
  softDeleteCustomer,
  unlockCustomer,
  updateCustomer,
  updateCustomerAddress,
  updateCustomerRank,
} from '../models/customerModel.js';

function mapConflictMessage(message) {
  const msg = String(message || '');
  if (/email/i.test(msg) && /phone/i.test(msg)) return 'Email hoặc số điện thoại đã tồn tại';
  if (/email/i.test(msg)) return 'Email đã tồn tại';
  if (/phone|số điện thoại/i.test(msg)) return 'Số điện thoại đã tồn tại';
  return msg;
}

export async function listCustomers(req, res, next) {
  try {
    const result = await getCustomers(req.query);
    return res.success('Lấy danh sách khách hàng thành công', {
      items: result.items,
      total: result.total,
    }, {
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
}

export async function getCustomerDetail(req, res, next) {
  try {
    const includeDeleted = String(req.query.includeDeleted || '').toLowerCase() === 'true' || req.query.includeDeleted === '1';
    const customer = await getCustomerById(Number(req.params.id), includeDeleted);
    if (!customer) return res.fail('Không tìm thấy khách hàng', 404);
    return res.success('Lấy chi tiết khách hàng thành công', customer);
  } catch (error) {
    next(error);
  }
}

export async function createCustomerHandler(req, res, next) {
  try {
    const customer = await createCustomer(req.body);
    return res.success('Tạo khách hàng thành công', customer, null, 201);
  } catch (error) {
    return res.fail(mapConflictMessage(error?.message || 'Không thể tạo khách hàng'), 409);
  }
}

export async function updateCustomerHandler(req, res, next) {
  try {
    const customer = await updateCustomer(Number(req.params.id), req.body);
    if (!customer) return res.fail('Không tìm thấy khách hàng', 404);
    return res.success('Cập nhật khách hàng thành công', customer);
  } catch (error) {
    return res.fail(mapConflictMessage(error?.message || 'Không thể cập nhật khách hàng'), 409);
  }
}

export async function deleteCustomerHandler(req, res, next) {
  try {
    await softDeleteCustomer(Number(req.params.id), req.body?.reason);
    return res.success('Xóa mềm khách hàng thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function lockCustomerHandler(req, res, next) {
  try {
    const ok = await lockCustomer(Number(req.params.id), req.body?.reason || 'Khóa tài khoản bởi quản trị viên');
    if (!ok) return res.fail('Không tìm thấy khách hàng', 404);
    return res.success('Khóa tài khoản khách hàng thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function unlockCustomerHandler(req, res, next) {
  try {
    const ok = await unlockCustomer(Number(req.params.id));
    if (!ok) return res.fail('Không tìm thấy khách hàng', 404);
    return res.success('Mở khóa tài khoản khách hàng thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function customerStatistics(req, res, next) {
  try {
    const data = await getCustomerStatistics();
    return res.success('Lấy thống kê khách hàng thành công', data);
  } catch (error) {
    next(error);
  }
}

export async function listCustomerRanks(req, res, next) {
  try {
    const ranks = await getCustomerRanks();
    return res.success('Lấy danh sách hạng khách hàng thành công', ranks);
  } catch (error) {
    next(error);
  }
}

export async function createCustomerRankHandler(req, res, next) {
  try {
    const rank = await createCustomerRank(req.body);
    return res.success('Tạo hạng khách hàng thành công', rank, null, 201);
  } catch (error) {
    return res.fail(error?.message || 'Không thể tạo hạng khách hàng', 400);
  }
}

export async function updateCustomerRankHandler(req, res, next) {
  try {
    const rank = await updateCustomerRank(Number(req.params.id), req.body);
    if (!rank) return res.fail('Không tìm thấy hạng khách hàng', 404);
    return res.success('Cập nhật hạng khách hàng thành công', rank);
  } catch (error) {
    return res.fail(error?.message || 'Không thể cập nhật hạng khách hàng', 400);
  }
}

export async function deleteCustomerRankHandler(req, res, next) {
  try {
    await deleteCustomerRank(Number(req.params.id));
    return res.success('Xóa hạng khách hàng thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function listCustomerAddressesHandler(req, res, next) {
  try {
    const customerId = Number(req.user?.id);
    if (!customerId) return res.fail('Bạn cần đăng nhập', 401);
    const addresses = await listCustomerAddresses(customerId);
    return res.success('Lấy danh sách địa chỉ thành công', addresses || []);
  } catch (error) {
    return res.fail(error?.message || 'Không thể tải danh sách địa chỉ', 400);
  }
}

export async function createCustomerAddressHandler(req, res, next) {
  try {
    const address = await createCustomerAddress(Number(req.user.id), req.body);
    return res.success('Thêm địa chỉ thành công', address, null, 201);
  } catch (error) {
    return res.fail(error?.message || 'Không thể thêm địa chỉ', 400);
  }
}

export async function updateCustomerAddressHandler(req, res, next) {
  try {
    const address = await updateCustomerAddress(Number(req.user.id), Number(req.params.id), req.body);
    if (!address) return res.fail('Không tìm thấy địa chỉ', 404);
    return res.success('Cập nhật địa chỉ thành công', address);
  } catch (error) {
    return res.fail(error?.message || 'Không thể cập nhật địa chỉ', 400);
  }
}

export async function deleteCustomerAddressHandler(req, res, next) {
  try {
    await deleteCustomerAddress(Number(req.user.id), Number(req.params.id));
    return res.success('Xóa địa chỉ thành công', true);
  } catch (error) {
    next(error);
  }
}

export async function setDefaultCustomerAddressHandler(req, res, next) {
  try {
    await setDefaultCustomerAddress(Number(req.user.id), Number(req.params.id));
    return res.success('Đặt địa chỉ mặc định thành công', true);
  } catch (error) {
    next(error);
  }
}
