import { createBrand, deleteBrand, getBrands, updateBrand } from '../models/brandModel.js';

export async function listBrands(req, res, next) {
  try {
    const items = await getBrands(req.query);
    return res.success('Lấy danh sách thương hiệu thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function createBrandHandler(req, res, next) {
  try {
    const brand = await createBrand(req.body);
    if (!brand) return res.fail('Không thể tạo thương hiệu', 400);
    return res.success('Tạo thương hiệu thành công', brand, null, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateBrandHandler(req, res, next) {
  try {
    const brand = await updateBrand(Number(req.params.id), req.body);
    if (!brand) return res.fail('Không thể cập nhật thương hiệu', 400);
    return res.success('Cập nhật thương hiệu thành công', brand);
  } catch (error) {
    next(error);
  }
}

export async function deleteBrandHandler(req, res, next) {
  try {
    await deleteBrand(Number(req.params.id));
    return res.success('Xoá thương hiệu thành công', true);
  } catch (error) {
    if (error?.statusCode === 400) {
      return res.fail(error.message || 'Không thể xoá thương hiệu', 400);
    }
    next(error);
  }
}
