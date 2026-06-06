import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { createUser, findUserByEmail, findUserById, updateUserById, updateUserPasswordById } from '../models/userModel.js';
import {
  createCustomerAccount,
  createCustomerEmailVerification,
  findCustomerByEmail,
  findCustomerByGoogleId,
  markCustomerEmailVerified,
  resetCustomerPasswordByToken,
  setCustomerPasswordResetToken,
  verifyCustomerEmailByVerificationToken,
} from '../models/customerModel.js';
import { sendEmailVerification, sendPasswordReset } from '../config/emailService.js';

function signToken(user, role) {
  return jwt.sign({ id: user.id, email: user.email, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function mapUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    status: user.status,
    createdAt: user.created_at,
  };
}

function mapCustomer(customer) {
  if (!customer) return null;
  return {
    id: customer.id,
    fullName: customer.fullName || customer.full_name || '',
    email: customer.email,
    role: 'customer',
    phone: customer.phone || '',
    gender: customer.gender || '',
    birthDate: customer.birthDate || customer.birth_date || '',
    avatarUrl: customer.avatarUrl || customer.avatar_url || '',
    status: customer.account_status || customer.status,
    emailVerified: Boolean(customer.email_verified ?? customer.emailVerified),
    authProvider: customer.auth_provider || customer.authProvider || 'local',
    createdAt: customer.created_at || customer.createdAt,
  };
}

function getFrontendUrl() {
  return process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173';
}

function getApiUrl(req) {
  return process.env.API_URL || `${req.protocol}://${req.get('host')}/api`;
}

function createEmailVerificationToken() {
  return crypto.randomBytes(32).toString('hex');
}

export async function register(req, res, next) {
  try {
    const { fullName, email, password, confirmPassword, phone = '', gender = 'other', birthDate = null } = req.body;
    if (!fullName?.trim()) return res.fail('Vui lòng nhập họ tên', 400);
    if (!email?.trim()) return res.fail('Vui lòng nhập email', 400);
    if (!password || password.length < 6) return res.fail('Mật khẩu tối thiểu 6 ký tự', 400);
    if (confirmPassword !== undefined && password !== confirmPassword) return res.fail('Mật khẩu xác nhận không khớp', 400);

    const existingUser = await findUserByEmail(email);
    const existingCustomer = await findCustomerByEmail(email);
    if (existingUser || existingCustomer) return res.fail('Email đã tồn tại', 409);

    const passwordHash = await bcrypt.hash(password, 10);
    const createdCustomer = await createCustomerAccount({
      fullName: fullName.trim(),
      email,
      passwordHash,
      phone,
      gender,
      birthDate,
      emailVerified: false,
      authProvider: 'local',
    });

    const token = createEmailVerificationToken();
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await createCustomerEmailVerification(createdCustomer.id, token, expiredAt);
    const verifyUrl = `${getFrontendUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    const mailResult = await sendEmailVerification({
      to: email,
      fullName,
      verifyUrl,
    });

    return res.success('Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản trước khi đăng nhập.', {
      email: createdCustomer.email,
      requiresVerification: true,
      devVerifyUrl: process.env.NODE_ENV === 'production' ? undefined : mailResult.devUrl,
    }, null, 201);
  } catch (error) {
    next(error);
  }
}

export async function verifyRegisterOtp(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim();
    const otp = String(req.body?.otp || '').trim();
    if (!email) return res.fail('Vui lòng nhập email', 400);
    if (!/^\d{6}$/.test(otp)) return res.fail('Mã OTP phải gồm 6 số', 400);

    const existingUser = await findUserByEmail(email);
    const existingCustomer = await findCustomerByEmail(email);
    if (existingUser || existingCustomer) {
      await deletePendingCustomerRegistration(email);
      return res.fail('Email đã tồn tại', 409);
    }

    const pending = await findPendingCustomerRegistration(email);
    if (!pending) return res.fail('Không tìm thấy yêu cầu đăng ký. Vui lòng đăng ký lại.', 404);
    if (Number(pending.attempts || 0) >= 5) {
      await deletePendingCustomerRegistration(email);
      return res.fail('Bạn đã nhập sai OTP quá nhiều lần. Vui lòng đăng ký lại.', 400);
    }
    const expiresAt = new Date(pending.otp_expires);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < Date.now()) {
      await deletePendingCustomerRegistration(email);
      return res.fail('Mã OTP đã hết hạn. Vui lòng đăng ký lại.', 400);
    }

    const ok = await bcrypt.compare(otp, pending.otp_hash);
    if (!ok) {
      await incrementPendingRegistrationAttempts(email);
      return res.fail('Mã OTP không đúng', 400);
    }

    const createdCustomer = await createCustomerAccount({
      fullName: pending.full_name,
      email: pending.email,
      passwordHash: pending.password_hash,
      phone: pending.phone || '',
      gender: pending.gender || 'other',
      birthDate: pending.birth_date || null,
      emailVerified: true,
      authProvider: 'local',
    });
    await deletePendingCustomerRegistration(email);
    const token = signToken(createdCustomer, 'customer');
    return res.success('Đăng ký thành công', {
      user: mapCustomer(createdCustomer),
      token,
    }, null, 201);
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await findUserByEmail(email);
    if (user) {
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) return res.fail('Email hoặc mật khẩu không đúng', 401);
      const token = signToken(user, user.role);
      return res.success('Đăng nhập thành công', { user: mapUser(user), token });
    }

    const customer = await findCustomerByEmail(email);
    if (!customer) return res.fail('Email hoặc mật khẩu không đúng', 401);
    if (String(customer.account_status || '').toLowerCase() !== 'active') return res.fail('Tài khoản khách hàng đang bị khóa hoặc không hoạt động', 403);

    if (String(customer.auth_provider || 'local').toLowerCase() !== 'google' && !customer.email_verified) {
      return res.fail('Vui lòng xác thực email trước khi đăng nhập', 403, {
        requiresVerification: true,
        email: customer.email,
      });
    }
    if (!customer.password_hash) return res.fail('Tài khoản này đăng nhập bằng Google. Vui lòng dùng nút đăng nhập Google.', 400);

    const ok = await bcrypt.compare(password, customer.password_hash);
    if (!ok) return res.fail('Email hoặc mật khẩu không đúng', 401);

    const token = signToken(customer, 'customer');
    return res.success('Đăng nhập thành công', {
      user: mapCustomer(customer),
      token,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const token = String(req.query.token || req.body?.token || '').trim();
    if (!token) return res.fail('Thiếu mã xác thực email', 400);
    const customer = await verifyCustomerEmailByVerificationToken(token);
    if (!customer) return res.fail('Mã xác thực không hợp lệ hoặc đã hết hạn', 400);
    return res.success('Xác thực email thành công. Bạn có thể đăng nhập.', { user: mapCustomer(customer) });
  } catch (error) {
    next(error);
  }
}

export async function resendVerificationEmail(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim();
    if (!email) return res.fail('Vui lòng nhập email', 400);

    const customer = await findCustomerByEmail(email);
    if (!customer || String(customer.auth_provider || 'local').toLowerCase() === 'google' || customer.email_verified) {
      return res.success('Nếu tài khoản cần xác thực, hệ thống sẽ gửi lại email xác thực.', {});
    }

    const token = createEmailVerificationToken();
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await createCustomerEmailVerification(customer.id, token, expiredAt);
    const verifyUrl = `${getFrontendUrl()}/verify-email?token=${encodeURIComponent(token)}`;
    const mailResult = await sendEmailVerification({
      to: customer.email,
      fullName: customer.full_name,
      verifyUrl,
    });

    return res.success('Đã gửi lại email xác thực. Vui lòng kiểm tra Mailtrap hoặc hộp thư của bạn.', {
      email: customer.email,
      devVerifyUrl: process.env.NODE_ENV === 'production' ? undefined : mailResult.devUrl,
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim();
    if (!email) return res.fail('Vui lòng nhập email', 400);

    const customer = await findCustomerByEmail(email);
    if (customer && String(customer.account_status || '').toLowerCase() === 'active') {
      const token = crypto.randomBytes(32).toString('hex');
      await setCustomerPasswordResetToken(email, token);
      const resetUrl = `${getFrontendUrl()}/reset-password?token=${token}`;
      const mailResult = await sendPasswordReset({
        to: customer.email,
        fullName: customer.full_name,
        resetUrl,
      });
      return res.success('Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra Mailtrap hoặc hộp thư của bạn.', {
        devResetUrl: process.env.NODE_ENV === 'production' ? undefined : mailResult.devUrl,
      });
    }

    return res.success('Nếu email tồn tại, hệ thống sẽ gửi link đặt lại mật khẩu.', {});
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const token = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '').trim();
    const confirmPassword = String(req.body?.confirmPassword || '').trim();
    if (!token) return res.fail('Thiếu mã đặt lại mật khẩu', 400);
    if (!password || password.length < 6) return res.fail('Mật khẩu mới tối thiểu 6 ký tự', 400);
    if (password !== confirmPassword) return res.fail('Mật khẩu xác nhận không khớp', 400);

    const passwordHash = await bcrypt.hash(password, 10);
    const customer = await resetCustomerPasswordByToken(token, passwordHash);
    if (!customer) return res.fail('Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn', 400);
    return res.success('Đặt lại mật khẩu thành công. Bạn có thể đăng nhập.', { user: mapCustomer(customer) });
  } catch (error) {
    next(error);
  }
}

export async function googleLoginStart(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${getApiUrl(req)}/auth/google/callback`;
  if (!clientId) return res.fail('Chưa cấu hình GOOGLE_CLIENT_ID', 500);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

export async function googleLoginCallback(req, res, next) {
  try {
    const code = String(req.query.code || '').trim();
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const callbackUrl = process.env.GOOGLE_CALLBACK_URL || `${getApiUrl(req)}/auth/google/callback`;
    const frontendUrl = getFrontendUrl();
    if (!code) return res.redirect(`${frontendUrl}/login?error=google_missing_code`);
    if (!clientId || !clientSecret) return res.redirect(`${frontendUrl}/login?error=google_not_configured`);

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) return res.redirect(`${frontendUrl}/login?error=google_token_failed`);

    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.email) return res.redirect(`${frontendUrl}/login?error=google_profile_failed`);

    let customer = await findCustomerByGoogleId(profile.id);
    if (!customer) {
      const existing = await findCustomerByEmail(profile.email);
      if (existing) {
        customer = await markCustomerEmailVerified(existing.id, {
          googleId: profile.id,
          avatarUrl: profile.picture || null,
          authProvider: 'google',
        });
      } else {
        const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        customer = await createCustomerAccount({
          fullName: profile.name || profile.email,
          email: profile.email,
          passwordHash: randomPasswordHash,
          phone: '',
          emailVerified: true,
          authProvider: 'google',
          googleId: profile.id,
          avatarUrl: profile.picture || null,
        });
      }
    }

    if (String(customer.account_status || '').toLowerCase() !== 'active') {
      return res.redirect(`${frontendUrl}/login?error=account_locked`);
    }

    const token = signToken(customer, 'customer');
    const user = encodeURIComponent(JSON.stringify(mapCustomer(customer)));
    return res.redirect(`${frontendUrl}/auth/google/success?token=${encodeURIComponent(token)}&user=${user}`);
  } catch (error) {
    next(error);
  }
}

export async function me(req, res, next) {
  try {
    if (req.user.role === 'customer') {
      const customer = await findCustomerByEmail(req.user.email);
      if (!customer) return res.fail('Không tìm thấy khách hàng', 404);
      return res.success('Lấy thông tin tài khoản thành công', mapCustomer(customer));
    }
    const user = await findUserById(req.user.id);
    if (!user) return res.fail('Không tìm thấy người dùng', 404);
    return res.success('Lấy thông tin tài khoản thành công', mapUser(user));
  } catch (error) {
    next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    if (req.user.role === 'customer') {
      const { fullName, email, phone, gender, birthDate, avatarUrl } = req.body;
      if (!fullName?.trim()) return res.fail('Vui lòng nhập họ tên', 400);
      if (!email?.trim()) return res.fail('Vui lòng nhập email', 400);
      const currentCustomer = await findCustomerByEmail(req.user.email);
      if (!currentCustomer) return res.fail('Không tìm thấy khách hàng', 404);
      const { updateCustomer } = await import('../models/customerModel.js');
      const updated = await updateCustomer(currentCustomer.id, { fullName, email, phone, gender, birthDate, avatarUrl });
      if (!updated) return res.fail('Không thể cập nhật tài khoản', 400);
      return res.success('Cập nhật tài khoản thành công', mapCustomer(updated));
    }
    const { fullName, email, phone } = req.body;
    if (!fullName?.trim()) return res.fail('Vui lòng nhập họ tên', 400);
    if (!email?.trim()) return res.fail('Vui lòng nhập email', 400);
    const updated = await updateUserById(req.user.id, { fullName, email, phone });
    if (!updated) return res.fail('Không thể cập nhật tài khoản', 400);
    return res.success('Cập nhật tài khoản thành công', mapUser(updated));
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword?.trim()) return res.fail('Vui lòng nhập mật khẩu hiện tại', 400);
    if (!newPassword?.trim() || newPassword.length < 6) return res.fail('Mật khẩu mới tối thiểu 6 ký tự', 400);
    if (newPassword !== confirmPassword) return res.fail('Mật khẩu xác nhận không khớp', 400);

    if (req.user.role === 'customer') return res.fail('Vui lòng dùng endpoint riêng cho customer', 400);

    const user = await findUserByEmail(req.user.email);
    if (!user) return res.fail('Không tìm thấy người dùng', 404);

    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) return res.fail('Mật khẩu hiện tại không đúng', 400);

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await updateUserPasswordById(req.user.id, passwordHash);
    if (!updated) return res.fail('Không thể đổi mật khẩu', 400);
    return res.success('Đổi mật khẩu thành công', { user: mapUser(updated) });
  } catch (error) {
    next(error);
  }
}

export async function changeCustomerPassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (!currentPassword?.trim()) return res.fail('Vui lòng nhập mật khẩu hiện tại', 400);
    if (!newPassword?.trim() || newPassword.length < 6) return res.fail('Mật khẩu mới tối thiểu 6 ký tự', 400);
    if (newPassword !== confirmPassword) return res.fail('Mật khẩu xác nhận không khớp', 400);
    if (req.user.role !== 'customer') return res.fail('Chỉ customer mới dùng được endpoint này', 403);

    const customer = await findCustomerByEmail(req.user.email);
    if (!customer) return res.fail('Không tìm thấy khách hàng', 404);

    const ok = await bcrypt.compare(currentPassword, customer.password_hash);
    if (!ok) return res.fail('Mật khẩu hiện tại không đúng', 400);

    const passwordHash = await bcrypt.hash(newPassword, 10);
    const { getDbPool, sql } = await import('../config/database.js');
    const pool = await getDbPool();
    const updated = await pool.request()
      .input('id', sql.Int, req.user.id)
      .input('passwordHash', sql.NVarChar, passwordHash)
      .query(`
        UPDATE dbo.customers
        SET password_hash = @passwordHash,
            updated_at = SYSDATETIME()
        OUTPUT INSERTED.id, INSERTED.customer_code, INSERTED.full_name, INSERTED.email, INSERTED.phone, INSERTED.gender, INSERTED.birth_date, INSERTED.avatar_url, INSERTED.account_status, INSERTED.created_at
        WHERE id = @id AND is_deleted = 0
      `);

    const result = updated.recordset[0] || null;
    if (!result) return res.fail('Không thể đổi mật khẩu', 400);
    return res.success('Đổi mật khẩu thành công', {
      user: {
        id: result.id,
        fullName: result.full_name,
        email: result.email,
        role: 'customer',
        phone: result.phone || '',
        gender: result.gender || '',
        birthDate: result.birth_date || '',
        avatarUrl: result.avatar_url || '',
        status: result.account_status,
        createdAt: result.created_at,
      },
    });
  } catch (error) {
    next(error);
  }
}
