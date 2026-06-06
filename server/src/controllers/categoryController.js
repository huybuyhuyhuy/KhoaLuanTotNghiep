import { createCategory, deleteCategory, getAllCategories, getCategoryById, updateCategory } from '../models/categoryModel.js';

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isUniqueConstraintError(error) {
  return error?.number === 2627 || error?.number === 2601 || /UNIQUE KEY constraint/i.test(error?.message || '');
}

export async function listCategories(req, res, next) {
  try {
    const items = await getAllCategories();
    return res.success('Lấy danh mục thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function createCategoryHandler(req, res, next) {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.fail('Vui lòng nhập tên danh mục', 400);
    const slug = slugify(req.body.slug || name);
    const created = await createCategory({ name: name.trim(), slug });
    if (!created) return res.fail('Không thể tạo danh mục', 400);
    return res.success('Tạo danh mục thành công', created, null, 201);
  } catch (error) {
    if (isUniqueConstraintError(error)) return res.fail('Tên hoặc slug danh mục bị trùng', 409);
    next(error);
  }
}

export async function updateCategoryHandler(req, res, next) {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.fail('Vui lòng nhập tên danh mục', 400);
    const slug = slugify(req.body.slug || name);
    const updated = await updateCategory(Number(req.params.id), { name: name.trim(), slug });
    if (!updated) return res.fail('Không thể cập nhật danh mục', 400);
    return res.success('Cập nhật danh mục thành công', updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) return res.fail('Tên hoặc slug danh mục bị trùng', 409);
    next(error);
  }
}

export async function deleteCategoryHandler(req, res, next) {
  try {
    await deleteCategory(Number(req.params.id));
    return res.success('Xoá danh mục thành công', true);
  } catch (error) {
    next(error);
  }
}
