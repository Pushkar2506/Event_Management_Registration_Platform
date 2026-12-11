import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

function createTransporter() {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendRegistrationConfirmationEmail({ registration, event }) {
  const to = registration.participantEmail;
  if (!to) return { sent: false, reason: 'missing_email' };

  const transporter = createTransporter();
  if (!transporter) {
    console.info(
      `[mail] SMTP not configured; confirmation preview for ${to}: ${registration.registrationCode} (${event.title})`,
    );
    return { sent: false, reason: 'unconfigured' };
  }

  const from = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim();
  const locationLine = event.mode === 'online'
    ? `Online Event${event.meetingUrl ? ` — ${event.meetingUrl}` : ''}`
    : event.venue || 'In person';

  const subject = `Registration Confirmed: ${event.title} (${registration.registrationCode})`;
  const text = [
    `Hi ${registration.participantName},`,
    '',
    `Your registration for ${event.title} is confirmed!`,
    '',
    `Registration ID: ${registration.registrationCode}`,
    `Ticket Category: ${registration.ticketCategoryName} (Free)`,
    `Date: ${event.eventDate}`,
    `Time: ${event.startTime} – ${event.endTime} (${event.timeZone})`,
    `Location: ${locationLine}`,
    '',
    `Organizer: ${event.organizerName} (${event.contactEmail})`,
  ].join('\n');

  let qrBuffer;
  try {
    const qrPayload = JSON.stringify({
      code: registration.registrationCode,
      event: event.slug,
      name: registration.participantName,
      ticket: registration.ticketCategoryName,
    });
    qrBuffer = await QRCode.toBuffer(qrPayload, { width: 240, margin: 1 });
  } catch {
    qrBuffer = null;
  }

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #4f46e5;">Registration Confirmed</h2>
      <p>Hi ${escapeHtml(registration.participantName)},</p>
      <p>Your free registration for <strong>${escapeHtml(event.title)}</strong> is confirmed.</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Registration ID:</strong> ${escapeHtml(registration.registrationCode)}</p>
        <p style="margin: 4px 0;"><strong>Ticket Category:</strong> ${escapeHtml(registration.ticketCategoryName)} (Free)</p>
        <p style="margin: 4px 0;"><strong>Date:</strong> ${escapeHtml(event.eventDate)}</p>
        <p style="margin: 4px 0;"><strong>Time:</strong> ${escapeHtml(event.startTime)} – ${escapeHtml(event.endTime)} (${escapeHtml(event.timeZone)})</p>
        <p style="margin: 4px 0;"><strong>Location:</strong> ${escapeHtml(locationLine)}</p>
        ${qrBuffer ? '<div style="margin-top: 12px;"><img src="cid:ticket-qr" alt="Ticket QR Code" width="160" height="160" /></div>' : ''}
      </div>
      <p style="font-size: 13px; color: #64748b;">
        Questions? Contact ${escapeHtml(event.organizerName)} at ${escapeHtml(event.contactEmail)}.
      </p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
      attachments: qrBuffer ? [{
        filename: `ticket-${registration.registrationCode}.png`,
        content: qrBuffer,
        cid: 'ticket-qr',
      }] : [],
    });
    return { sent: true };
  } catch (error) {
    console.error('Confirmation email failed.', error.code ?? error.message ?? error.name);
    return { sent: false, reason: 'send_failed' };
  }
}
