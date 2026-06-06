import { createBanner, deleteBanner, getAdminBanners, getBanners, updateBanner } from '../models/bannerModel.js';

function positionMatches(bannerPosition, requestedPosition) {
  const current = String(bannerPosition || '').trim().toLowerCase();
  const requested = String(requestedPosition || '').trim().toLowerCase();
  if (!requested) return true;
  if (current === requested) return true;
  if (requested === 'hero') return ['home-hero', 'homepage', 'home-featured'].includes(current);
  if (requested === 'home-hero') return ['hero', 'homepage'].includes(current);
  return false;
}

export async function listBanners(req, res, next) {
  try {
    const banners = await getBanners();
    const position = String(req.query.position || '').trim().toLowerCase();
    const items = banners.filter((banner) => positionMatches(banner.position, position));
    return res.success('Lấy danh sách banner thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function listAdminBanners(req, res, next) {
  try {
    const items = await getAdminBanners();
    return res.success('Lấy danh sách banner quản trị thành công', items);
  } catch (error) {
    next(error);
  }
}

export async function createBannerHandler(req, res, next) {
  try {
    const item = await createBanner(req.body);
    return res.success('Tạo banner thành công', item, null, 201);
  } catch (error) {
    next(error);
  }
}

export async function updateBannerHandler(req, res, next) {
  try {
    const item = await updateBanner(Number(req.params.id), req.body);
    if (!item) return res.fail('Không tìm thấy banner', 404);
    return res.success('Cập nhật banner thành công', item);
  } catch (error) {
    next(error);
  }
}

export async function deleteBannerHandler(req, res, next) {
  try {
    await deleteBanner(Number(req.params.id));
    return res.success('Xóa banner thành công', true);
  } catch (error) {
    next(error);
  }
}
