function getMailConfig() {
  return {
    host: process.env.MAIL_HOST || 'sandbox.smtp.mailtrap.io',
    port: Number(process.env.MAIL_PORT || 2525),
    secure: String(process.env.MAIL_SECURE || '').toLowerCase() === 'true',
    user: process.env.MAIL_USER || '',
    pass: process.env.MAIL_PASS || '',
    from: process.env.MAIL_FROM || 'BenFashion <no-reply@benfashion.local>',
  };
}

async function createTransporter() {
  const config = getMailConfig();
  if (!config.user || !config.pass) return null;
  const nodemailer = await import('nodemailer');
  return nodemailer.default.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
}

function buildHtmlEmail({ title, preview, buttonText, buttonUrl, content }) {
  return `
<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
  </head>
  <body style="margin:0;background:#07130f;font-family:Arial,Helvetica,sans-serif;color:#10231c;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#07130f;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #d8eadf;">
            <tr>
              <td style="background:linear-gradient(135deg,#052e22,#0f5132);padding:28px 30px;color:#ffffff;">
                <div style="display:inline-block;width:52px;height:52px;border-radius:16px;background:#a3e635;color:#052e22;text-align:center;line-height:52px;font-size:30px;font-weight:900;">B</div>
                <div style="margin-top:14px;font-size:26px;font-weight:900;letter-spacing:.08em;">BenFashion</div>
                <div style="margin-top:4px;font-size:12px;letter-spacing:.2em;color:#d9f99d;">FASHION STORE</div>
              </td>
            </tr>
            <tr>
              <td style="padding:30px;">
                <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#052e22;">${title}</h1>
                <div style="font-size:15px;line-height:1.7;color:#334155;">${content}</div>
                <div style="margin:28px 0;">
                  <a href="${buttonUrl}" style="display:inline-block;background:#0f5132;color:#ffffff;text-decoration:none;font-weight:800;border-radius:999px;padding:14px 24px;">${buttonText}</a>
                </div>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">Nếu nút không hoạt động, hãy copy liên kết sau và mở trên trình duyệt:</p>
                <p style="word-break:break-all;margin:8px 0 0;font-size:13px;line-height:1.6;color:#0f766e;">${buttonUrl}</p>
              </td>
            </tr>
            <tr>
              <td style="background:#f0fdf4;padding:18px 30px;color:#64748b;font-size:12px;line-height:1.6;">
                Email này được gửi tự động từ BenFashion qua Mailtrap SMTP Sandbox.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendMail({ to, subject, html, text, fallbackLabel, fallbackUrl }) {
  const transporter = await createTransporter();
  if (!transporter) {
    console.log(`[${fallbackLabel}] ${to}: ${fallbackUrl}`);
    return { sent: false, devUrl: fallbackUrl };
  }
  await transporter.sendMail({
    from: getMailConfig().from,
    to,
    subject,
    html,
    text,
  });
  return { sent: true };
}

export async function sendEmailVerification({ to, fullName, verifyUrl }) {
  const name = fullName || to;
  return sendMail({
    to,
    subject: 'Xác thực tài khoản BenFashion',
    fallbackLabel: 'EMAIL VERIFY',
    fallbackUrl: verifyUrl,
    text: `Xin chào ${name}, vui lòng xác thực tài khoản BenFashion tại: ${verifyUrl}`,
    html: buildHtmlEmail({
      title: 'Xác thực tài khoản BenFashion',
      preview: 'Hoàn tất đăng ký bằng cách xác thực email của bạn.',
      buttonText: 'Xác thực tài khoản',
      buttonUrl: verifyUrl,
      content: `
        <p style="margin:0 0 12px;">Xin chào <strong>${name}</strong>,</p>
        <p style="margin:0 0 12px;">Cảm ơn bạn đã đăng ký tài khoản tại BenFashion. Vui lòng bấm nút bên dưới để xác thực email và bắt đầu mua sắm.</p>
        <p style="margin:0;color:#64748b;">Liên kết xác thực có hiệu lực trong 24 giờ.</p>
      `,
    }),
  });
}

export async function sendPasswordReset({ to, fullName, resetUrl }) {
  const name = fullName || to;
  return sendMail({
    to,
    subject: 'Đặt lại mật khẩu BenFashion',
    fallbackLabel: 'PASSWORD RESET',
    fallbackUrl: resetUrl,
    text: `Xin chào ${name}, đặt lại mật khẩu BenFashion tại: ${resetUrl}`,
    html: buildHtmlEmail({
      title: 'Đặt lại mật khẩu',
      preview: 'Bạn vừa yêu cầu đặt lại mật khẩu BenFashion.',
      buttonText: 'Đặt lại mật khẩu',
      buttonUrl: resetUrl,
      content: `
        <p style="margin:0 0 12px;">Xin chào <strong>${name}</strong>,</p>
        <p style="margin:0 0 12px;">BenFashion nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Bấm nút bên dưới để tạo mật khẩu mới.</p>
        <p style="margin:0;color:#64748b;">Liên kết đặt lại mật khẩu có hiệu lực trong 30 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
      `,
    }),
  });
}
