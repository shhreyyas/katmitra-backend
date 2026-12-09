const { Resend } = require("resend");

// ─── Resend HTTP API ──────────────────────────────────────────────────────────
// Uses HTTPS (port 443) — works on Railway where SMTP ports 465/587 are blocked.
// Free tier: 3,000 emails/month, no credit card required.
//
// Required env vars:
//   RESEND_API_KEY     — from resend.com dashboard
//   RESEND_FROM_EMAIL  — verified sender address e.g. noreply@katmitra.com
// ──────────────────────────────────────────────────────────────────────────────
const resend = new Resend(process.env.RESEND_API_KEY);
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";

async function sendEmail({ fromLabel, to, subject, html }) {
  const { error } = await resend.emails.send({
    from: `${fromLabel} <${FROM_EMAIL}>`,
    to,
    subject,
    html,
  });
  if (error) throw new Error(`Resend error: ${error.message}`);
}

// ─── Shared header & footer snippets ─────────────────────────────────────────

function emailHeader(subtitle = "", gradient = "linear-gradient(135deg, #FF6B35 0%, #F7931E 100%)") {
  return `
    <tr>
      <td style="background: ${gradient}; padding: 0;">
        <!-- Top accent bar -->
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding: 36px 40px 28px 40px; text-align: center;">
              <!-- Logo text -->
              <div style="display:inline-block; margin-bottom:6px;">
                <span style="font-size:11px; font-weight:700; color:rgba(255,255,255,0.75); letter-spacing:4px; text-transform:uppercase;">🍽️ &nbsp;KATMITRA</span>
              </div>
              <div>
                <span style="font-size:28px; font-weight:800; color:#ffffff; letter-spacing:-0.5px;">Katmitra</span>
              </div>
              ${subtitle ? `<p style="margin:6px 0 0 0; font-size:13px; color:rgba(255,255,255,0.85); font-weight:400; letter-spacing:0.3px;">${subtitle}</p>` : ""}
            </td>
          </tr>
          <!-- Wave separator -->
          <tr>
            <td style="padding:0; line-height:0; font-size:0;">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 30" preserveAspectRatio="none" style="display:block; width:100%; height:30px;">
                <path d="M0,30 C150,0 450,0 600,30 L600,30 L0,30 Z" fill="#ffffff"/>
              </svg>
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

function emailFooter(accent = "#FF6B35") {
  const year = new Date().getFullYear();
  return `
    <tr>
      <td style="padding: 0 40px;">
        <div style="border-top: 1px solid #EDF2F7; margin: 0;"></div>
      </td>
    </tr>
    <tr>
      <td style="padding: 24px 40px 32px 40px; text-align: center; background-color: #FAFAFA;">
        <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: ${accent}; letter-spacing: 0.5px;">KATMITRA</p>
        <p style="margin: 0 0 12px 0; font-size: 12px; color: #A0AEC0; line-height: 1.6;">
          Smart Catering Management Platform
        </p>
        <p style="margin: 0; font-size: 11px; color: #CBD5E0; line-height: 1.8;">
          © ${year} Katmitra. All rights reserved.&nbsp;&nbsp;·&nbsp;&nbsp;
          <a href="https://www.katmitra.com/support" style="color: ${accent}; text-decoration: none; font-weight: 500;">Support</a>&nbsp;&nbsp;·&nbsp;&nbsp;
          <a href="https://www.katmitra.com" style="color: ${accent}; text-decoration: none; font-weight: 500;">katmitra.com</a>
        </p>
      </td>
    </tr>`;
}

// ─────────────────────────────────────────────────────────────────────────────

exports.sendOtpEmail = async (toEmail, otp, type = "signup") => {
  const isSignup = type === "signup";

  const subject = isSignup
    ? "Verify your Katmitra account"
    : "Reset your Katmitra password";

  const heading = isSignup ? "Verify Your Email" : "Reset Your Password";

  const subheading = isSignup
    ? "Welcome to Katmitra! Please use the OTP below to verify your email address and get started."
    : "We received a request to reset your password. Use the OTP below to continue.";

  const iconBg = isSignup ? "#EBF8FF" : "#FFF5F5";
  const icon = isSignup ? "✉️" : "🔐";

  // Render each OTP digit in its own box
  const otpDigits = String(otp)
    .split("")
    .map(
      (d) =>
        `<td style="padding: 0 4px;">
          <div style="
            width: 44px; height: 56px; line-height: 56px;
            background: #FFF5EC;
            border: 2px solid #FF6B35;
            border-radius: 10px;
            font-size: 28px; font-weight: 800;
            color: #FF6B35;
            text-align: center;
            font-family: 'Courier New', monospace;
          ">${d}</div>
        </td>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#F7F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F7F8FC; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width:580px;">

          ${emailHeader("Smart Catering Management")}

          <!-- Icon + Heading -->
          <tr>
            <td style="padding: 40px 40px 0 40px; text-align: center;">
              <div style="
                display: inline-flex; align-items: center; justify-content: center;
                width: 64px; height: 64px; border-radius: 50%;
                background-color: ${iconBg};
                font-size: 28px; margin-bottom: 20px;
              ">${icon}</div>
              <h1 style="margin: 0 0 10px 0; font-size: 24px; font-weight: 700; color: #1A202C; letter-spacing: -0.3px;">${heading}</h1>
              <p style="margin: 0 0 32px 0; font-size: 15px; color: #718096; line-height: 1.7; max-width: 420px; margin-left: auto; margin-right: auto;">${subheading}</p>
            </td>
          </tr>

          <!-- OTP Digits -->
          <tr>
            <td style="padding: 0 40px 8px 40px; text-align: center;">
              <p style="margin: 0 0 16px 0; font-size: 11px; font-weight: 700; color: #A0AEC0; letter-spacing: 3px; text-transform: uppercase;">Your One-Time Password</p>
              <table cellpadding="0" cellspacing="0" style="display: inline-table; margin: 0 auto;">
                <tr>${otpDigits}</tr>
              </table>
            </td>
          </tr>

          <!-- Timer banner -->
          <tr>
            <td style="padding: 24px 40px 8px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #FFFBEB, #FEF3C7); border-radius: 10px; border-left: 4px solid #F59E0B;">
                <tr>
                  <td style="padding: 14px 18px;">
                    <p style="margin: 0; font-size: 13px; color: #92400E; line-height: 1.5;">
                      ⏱️ &nbsp;<strong>Expires in 2 minutes.</strong> Do not share this OTP with anyone — Katmitra will never ask for it.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security note -->
          <tr>
            <td style="padding: 16px 40px 36px 40px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #CBD5E0; line-height: 1.7;">
                Didn't request this? You can safely ignore this email.<br/>Your account remains secure.
              </p>
            </td>
          </tr>

          ${emailFooter()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail({ fromLabel: "Katmitra", to: toEmail, subject, html });
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {string} toEmail
 * @param {{ bookingCode: string, eventAt: Date | null }} opts
 */
exports.sendBookingConfirmationEmail = async (toEmail, opts) => {
  const code = opts.bookingCode || "";
  let when = "your upcoming event";
  if (opts.eventAt) {
    try {
      when = new Date(opts.eventAt).toLocaleString("en-IN", {
        dateStyle: "long",
        timeStyle: "short",
      });
    } catch {
      when = String(opts.eventAt);
    }
  }

  const subject = `Booking Confirmed — ${code} | Katmitra`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#F7F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F7F8FC; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width:580px;">

          ${emailHeader("Smart Catering Management")}

          <!-- Success icon + heading -->
          <tr>
            <td style="padding: 44px 40px 32px 40px; text-align: center;">
              <!-- Green circle check -->
              <div style="
                display: inline-block;
                width: 72px; height: 72px; border-radius: 50%;
                background: linear-gradient(135deg, #48BB78, #38A169);
                font-size: 34px; line-height: 72px;
                margin-bottom: 22px;
                box-shadow: 0 4px 12px rgba(72,187,120,0.35);
              ">✓</div>
              <h1 style="margin: 0 0 8px 0; font-size: 26px; font-weight: 800; color: #1A202C;">Booking Confirmed!</h1>
              <p style="margin: 0 0 32px 0; font-size: 15px; color: #718096; line-height: 1.6;">
                Your catering booking has been successfully placed.<br/>Here are your details:
              </p>

              <!-- Detail cards -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <!-- Booking ID card -->
                  <td width="48%" style="padding: 0 6px 0 0; vertical-align: top;">
                    <div style="background: #FFF5EC; border-radius: 12px; padding: 18px 16px; text-align: center; border: 1px solid #FED7C3;">
                      <p style="margin: 0 0 6px 0; font-size: 10px; font-weight: 700; color: #FF6B35; text-transform: uppercase; letter-spacing: 2px;">Booking ID</p>
                      <p style="margin: 0; font-size: 20px; font-weight: 800; color: #1A202C; font-family: 'Courier New', monospace; letter-spacing: 1px;">${code}</p>
                    </div>
                  </td>
                  <!-- Event date card -->
                  <td width="48%" style="padding: 0 0 0 6px; vertical-align: top;">
                    <div style="background: #F0FFF4; border-radius: 12px; padding: 18px 16px; text-align: center; border: 1px solid #C6F6D5;">
                      <p style="margin: 0 0 6px 0; font-size: 10px; font-weight: 700; color: #38A169; text-transform: uppercase; letter-spacing: 2px;">Event Date</p>
                      <p style="margin: 0; font-size: 14px; font-weight: 700; color: #1A202C; line-height: 1.4;">${when}</p>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Info note -->
          <tr>
            <td style="padding: 0 40px 36px 40px; text-align: center;">
              <p style="margin: 0; font-size: 13px; color: #A0AEC0; line-height: 1.7;">
                Keep your Booking ID handy — you'll need it to track or manage your booking.<br/>
                Questions? We're here to help at
                <a href="mailto:info.katmitra@gmail.com" style="color: #FF6B35; text-decoration: none; font-weight: 600;">info.katmitra@gmail.com</a>
              </p>
            </td>
          </tr>

          ${emailFooter()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail({ fromLabel: "Katmitra", to: toEmail, subject, html });
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {{ toEmail: string, inquiry: { email?: string|null, customerName: string, phone: string, businessName: string, address?: string|null, description?: string|null, createdAt?: Date|string } }} payload
 */

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Contact-form fields come from the public form, so escape them before they go into HTML. */
const escapeInquiry = (inquiry) => {
  const out = { ...inquiry };
  for (const key of ["customerName", "businessName", "phone", "email", "address", "description"]) {
    if (typeof out[key] === "string") out[key] = escapeHtml(out[key]);
  }
  return out;
};

exports.sendContactInquiryEmail = async ({ toEmail, inquiry: rawInquiry }) => {
  const inquiry = escapeInquiry(rawInquiry);
  const submittedAt = inquiry.createdAt
    ? new Date(inquiry.createdAt).toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" })
    : new Date().toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" });

  const subject = `New Inquiry from ${String(rawInquiry.customerName).replace(/[\r\n]+/g, " ")} — Katmitra`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#F7F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F7F8FC; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width:600px;">

          ${emailHeader("New Contact Inquiry")}

          <tr>
            <td style="padding: 36px 40px 12px 40px;">
              <!-- Notification badge -->
              <table cellpadding="0" cellspacing="0" style="margin-bottom: 24px;">
                <tr>
                  <td style="background: #EBF8FF; border-radius: 20px; padding: 6px 14px;">
                    <span style="font-size: 12px; font-weight: 700; color: #2B6CB0; letter-spacing: 0.5px;">📬 &nbsp;NEW INQUIRY</span>
                  </td>
                </tr>
              </table>

              <h2 style="margin: 0 0 6px 0; font-size: 22px; font-weight: 700; color: #1A202C;">
                ${inquiry.customerName}
              </h2>
              <p style="margin: 0 0 28px 0; font-size: 13px; color: #A0AEC0;">Submitted on ${submittedAt}</p>

              <!-- Contact details -->
              <table width="100%" cellpadding="0" cellspacing="0" style="border-radius: 12px; overflow: hidden; border: 1px solid #EDF2F7; margin-bottom: 24px;">
                <tr style="background-color: #F7FAFC;">
                  <td style="padding: 10px 16px; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px; width: 150px;">Catering Business</td>
                  <td style="padding: 10px 16px; border-left: 1px solid #EDF2F7; font-size: 14px; color: #2D3748; font-weight: 600;">
                    ${inquiry.businessName}
                  </td>
                </tr>
                <tr style="background-color: #ffffff; border-top: 1px solid #EDF2F7;">
                  <td style="padding: 10px 16px; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Phone</td>
                  <td style="padding: 10px 16px; border-left: 1px solid #EDF2F7;">
                    <a href="tel:${inquiry.phone}" style="font-size: 14px; color: #2D3748; text-decoration: none; font-weight: 600;">${inquiry.phone}</a>
                  </td>
                </tr>
                <tr style="background-color: #F7FAFC; border-top: 1px solid #EDF2F7;">
                  <td style="padding: 10px 16px; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Email</td>
                  <td style="padding: 10px 16px; border-left: 1px solid #EDF2F7;">
                    ${inquiry.email ? `<a href="mailto:${inquiry.email}" style="font-size: 14px; color: #FF6B35; text-decoration: none; font-weight: 600;">${inquiry.email}</a>` : `<span style="font-size: 14px; color: #718096; font-style: italic;">Not Provided</span>`}
                  </td>
                </tr>
                <tr style="background-color: #ffffff; border-top: 1px solid #EDF2F7;">
                  <td style="padding: 10px 16px; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Address</td>
                  <td style="padding: 10px 16px; border-left: 1px solid #EDF2F7; font-size: 14px; color: #2D3748;">
                    ${inquiry.address ? inquiry.address : `<span style="font-size: 14px; color: #718096; font-style: italic;">Not Provided</span>`}
                  </td>
                </tr>
              </table>

              <!-- Message -->
              <p style="margin: 0 0 10px 0; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Message</p>
              <div style="background: #F7FAFC; border-radius: 10px; border: 1px solid #EDF2F7; padding: 18px 20px; margin-bottom: 32px;">
                <p style="margin: 0; font-size: 14px; color: #2D3748; line-height: 1.8; white-space: pre-wrap;">${inquiry.description ? inquiry.description : `<span style="color: #718096; font-style: italic;">No message provided</span>`}</p>
              </div>

              <!-- Reply CTA -->
              <table cellpadding="0" cellspacing="0" style="margin-bottom: 8px;">
                <tr>
                  <td style="background: linear-gradient(135deg, #FF6B35, #F7931E); border-radius: 8px; padding: 0;">
                    ${inquiry.email ? `
                    <a href="mailto:${inquiry.email}" style="display: inline-block; padding: 13px 28px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; letter-spacing: 0.3px;">
                      Reply to ${inquiry.customerName} →
                    </a>` : `
                    <a href="tel:${inquiry.phone}" style="display: inline-block; padding: 13px 28px; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; letter-spacing: 0.3px;">
                      Call ${inquiry.customerName} →
                    </a>`}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${emailFooter()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail({ fromLabel: "Katmitra", to: toEmail, subject, html });
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sends a "We received your inquiry" confirmation email to the customer.
 * Only called when the customer provided their email address.
 *
 * @param {{ toEmail: string, inquiry: { customerName: string, businessName: string, phone: string } }} payload
 */
exports.sendContactConfirmationEmail = async ({ toEmail, inquiry: rawInquiry }) => {
  const inquiry = escapeInquiry(rawInquiry);
  const subject = `We received your inquiry — Katmitra`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${subject}</title>
</head>
<body style="margin:0; padding:0; background-color:#F7F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F7F8FC; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width:580px;">

          ${emailHeader("Smart Catering Management")}

          <!-- Checkmark icon + heading -->
          <tr>
            <td style="padding: 44px 40px 32px 40px; text-align: center;">
              <div style="
                display: inline-block;
                width: 72px; height: 72px; border-radius: 50%;
                background: linear-gradient(135deg, #48BB78, #38A169);
                font-size: 34px; line-height: 72px;
                margin-bottom: 22px;
                box-shadow: 0 4px 12px rgba(72,187,120,0.35);
                color: #ffffff;
              ">✓</div>
              <h1 style="margin: 0 0 10px 0; font-size: 24px; font-weight: 800; color: #1A202C; letter-spacing: -0.3px;">
                Inquiry Received!
              </h1>
              <p style="margin: 0 0 32px 0; font-size: 15px; color: #718096; line-height: 1.7; max-width: 420px; margin-left: auto; margin-right: auto;">
                Hi <strong style="color: #2D3748;">${inquiry.customerName}</strong>, thank you for reaching out to us.
                We have received your inquiry and our team will get back to you shortly.
              </p>
            </td>
          </tr>

          <!-- Summary card -->
          <tr>
            <td style="padding: 0 40px 36px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: #F7FAFC; border-radius: 12px; border: 1px solid #EDF2F7;">
                <tr>
                  <td style="padding: 16px 20px; border-bottom: 1px solid #EDF2F7;">
                    <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Catering Business</p>
                    <p style="margin: 0; font-size: 15px; font-weight: 700; color: #2D3748;">${inquiry.businessName}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px 20px;">
                    <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; color: #A0AEC0; text-transform: uppercase; letter-spacing: 1.5px;">Contact Number</p>
                    <p style="margin: 0; font-size: 15px; font-weight: 700; color: #2D3748;">${inquiry.phone}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- What's next banner -->
          <tr>
            <td style="padding: 0 40px 36px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #FFFBEB, #FEF3C7); border-radius: 10px; border-left: 4px solid #F59E0B;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 700; color: #92400E;">⏱️ &nbsp;What happens next?</p>
                    <p style="margin: 0; font-size: 13px; color: #78350F; line-height: 1.6;">
                      Our team typically responds within <strong>24 hours</strong>. In the meantime, feel free to reach us at
                      <a href="mailto:info.katmitra@gmail.com" style="color: #FF6B35; text-decoration: none; font-weight: 600;">info.katmitra@gmail.com</a>.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${emailFooter()}

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail({ fromLabel: "Katmitra", to: toEmail, subject, html });
};


/** @param {{ businessName?: string, inviterName?: string, code: string, link: string }} invite */
exports.sendTeamInviteEmail = async (
  toEmail,
  { businessName, inviterName, inviteeName, role, code, link },
) => {
  const business = businessName || "their business";
  const inviter = inviterName || "The owner";
  const roleLabel = role === "manager" ? "Manager" : "Partner";
  const canDo =
    role === "manager"
      ? "Manage bookings, menus and supply lists."
      : "Do all the daily work, including payments and quotations.";
  const cannotDo =
    role === "manager"
      ? "Payments, revenue and quotations stay hidden from you."
      : "Team, billing and business deletion stay with the owner.";
  const step = (n, text) => `
    <tr>
      <td width="36" valign="top" style="padding:6px 0;">
        <div style="width:26px;height:26px;border-radius:13px;background:#E1F5EE;color:#0F6E56;font-weight:700;font-size:13px;line-height:26px;text-align:center;">${n}</div>
      </td>
      <td style="padding:6px 0;font-size:14px;line-height:1.5;color:#4A5568;">${text}</td>
    </tr>`;
  await sendEmail({
    fromLabel: "Katmitra",
    to: toEmail,
    subject: `${inviter} invited you to join ${business} on Katmitra`,
    html: `
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;font-family:Arial,Helvetica,sans-serif;background:#ffffff;">
        ${emailHeader("You are invited", "linear-gradient(135deg, #0F6E56 0%, #1D9E75 100%)")}
        <tr><td style="padding:8px 40px 0 40px;">
          <p style="margin:0 0 6px 0;font-size:16px;color:#2D3748;">Hi ${escapeHtml(inviteeName || "there")},</p>
          <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#4A5568;">
            <strong>${escapeHtml(inviter)}</strong> has invited you to work with
            <strong>${escapeHtml(business)}</strong> on Katmitra as a
            <strong style="color:#0F6E56;">${roleLabel}</strong>.
          </p>
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAFAFA;border:1px solid #EDF2F7;border-radius:12px;margin-bottom:24px;">
            <tr><td style="padding:16px 20px;font-size:14px;line-height:1.6;color:#4A5568;">
              <div style="margin-bottom:6px;"><span style="color:#2F7A4B;font-weight:700;">&#10003;</span>&nbsp; ${canDo}</div>
              <div><span style="color:#A0AEC0;font-weight:700;">&#10005;</span>&nbsp; ${cannotDo}</div>
            </td></tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding-bottom:22px;">
            <a href="${escapeHtml(link)}" style="display:inline-block;background:#0F6E56;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 36px;border-radius:12px;">Accept invitation</a>
          </td></tr></table>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:2px dashed #9FE1CB;border-radius:12px;margin-bottom:24px;">
            <tr><td align="center" style="padding:16px;">
              <div style="font-size:12px;color:#A0AEC0;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">Your invite code</div>
              <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#2D3748;">${escapeHtml(code)}</div>
            </td></tr>
          </table>
          <p style="margin:0 0 8px 0;font-size:14px;font-weight:700;color:#2D3748;">How to join</p>
          <table cellpadding="0" cellspacing="0" width="100%">
            ${step(1, "Install the Katmitra app, or open it if you already have it.")}
            ${step(2, `Tap <strong>Accept invitation</strong> above, or choose <em>Have an invite code?</em> in the app and enter the code.`)}
            ${step(3, "Create your account, or sign in, with <strong>this email address</strong>.")}
          </table>
          <p style="margin:20px 0 28px 0;font-size:13px;color:#A0AEC0;line-height:1.5;">
            This invitation is valid for 7 days and works once. If you were not expecting it, you can ignore this email.
          </p>
        </td></tr>
        ${emailFooter("#0F6E56")}
      </table>`,
  });
};
