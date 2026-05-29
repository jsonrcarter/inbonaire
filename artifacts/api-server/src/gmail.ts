import { google } from 'googleapis';
import { logger } from './logger';

export interface EmailProvider {
  send(to: string, subject: string, htmlBody: string): Promise<boolean>;
  name: string;
}

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-mail',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then((data: any) => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Gmail not connected');
  }
  return accessToken;
}

export async function getUncachableGmailClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.gmail({ version: 'v1', auth: oauth2Client });
}

function createEmailMessage(to: string, subject: string, htmlBody: string): string {
  const emailLines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    '',
    htmlBody,
  ];

  const email = emailLines.join('\r\n');
  
  return Buffer.from(email)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function createEmailWithAttachment(to: string, subject: string, htmlBody: string, attachmentName: string, attachmentContent: string): string {
  const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const attachmentBase64 = Buffer.from(attachmentContent).toString('base64');

  const emailParts = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    '',
    htmlBody,
    '',
    `--${boundary}`,
    `Content-Type: text/csv; name="${attachmentName}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${attachmentName}"`,
    '',
    attachmentBase64,
    '',
    `--${boundary}--`,
  ];

  const email = emailParts.join('\r\n');
  return Buffer.from(email)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const gmailProvider: EmailProvider = {
  name: 'gmail',
  async send(to: string, subject: string, htmlBody: string): Promise<boolean> {
    const gmail = await getUncachableGmailClient();
    const rawMessage = createEmailMessage(to, subject, htmlBody);

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw: rawMessage },
    });

    if (response.data.id) {
      logger.info(`Email sent via ${this.name} to=${to} messageId=${response.data.id}`);
    }
    return true;
  }
};

const sendgridProvider: EmailProvider = {
  name: 'sendgrid',
  async send(to: string, subject: string, htmlBody: string): Promise<boolean> {
    const apiKey = process.env.SENDGRID_API_KEY!;
    const fromEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@inbonaire.com';
    const fromName = process.env.SENDGRID_FROM_NAME || 'inBonaire';

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: fromEmail, name: fromName },
        subject,
        content: [{ type: 'text/html', value: htmlBody }],
      }),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`SendGrid API error ${response.status}: ${body}`);
    }

    const messageId = response.headers.get('x-message-id');
    logger.info(`Email sent via sendgrid to=${to} messageId=${messageId || 'unknown'}`);
    return true;
  }
};

function getEmailProvider(): EmailProvider {
  if (process.env.SENDGRID_API_KEY) {
    logger.info('Email provider selected: SendGrid (transactional)');
    return sendgridProvider;
  }
  logger.info('Email provider selected: Gmail (connector)');
  return gmailProvider;
}

const emailProvider = getEmailProvider();

export async function sendEmailWithCsvAttachment(to: string, subject: string, htmlBody: string, attachmentName: string, csvContent: string, maxRetries = 2): Promise<boolean> {
  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      if (emailProvider.name === 'gmail') {
        const gmail = await getUncachableGmailClient();
        const rawMessage = createEmailWithAttachment(to, subject, htmlBody, attachmentName, csvContent);
        const response = await gmail.users.messages.send({
          userId: 'me',
          requestBody: { raw: rawMessage },
        });
        if (response.data.id) {
          logger.info(`Email with attachment sent via gmail to=${to} messageId=${response.data.id}`);
        }
      } else if (emailProvider.name === 'sendgrid') {
        const apiKey = process.env.SENDGRID_API_KEY!;
        const fromEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@inbonaire.com';
        const fromName = process.env.SENDGRID_FROM_NAME || 'inBonaire';
        const attachmentBase64 = Buffer.from(csvContent).toString('base64');

        const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: to }] }],
            from: { email: fromEmail, name: fromName },
            subject,
            content: [{ type: 'text/html', value: htmlBody }],
            attachments: [{
              content: attachmentBase64,
              filename: attachmentName,
              type: 'text/csv',
              disposition: 'attachment',
            }],
          }),
        });

        if (!response.ok) {
          const body = await response.text();
          throw new Error(`SendGrid API error ${response.status}: ${body}`);
        }
        logger.info(`Email with attachment sent via sendgrid to=${to}`);
      } else {
        await emailProvider.send(to, subject, htmlBody);
      }
      return true;
    } catch (error: any) {
      logger.error(`Email with attachment failed via ${emailProvider.name} to=${to} attempt=${attempt}/${maxRetries + 1}`, { error: error.message });
      if (attempt <= maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  return false;
}

export async function sendEmail(to: string, subject: string, htmlBody: string, maxRetries = 2): Promise<boolean> {
  if (to.endsWith('@inbonaire.local')) {
    logger.debug(`Skipping email to placeholder address: ${to}`);
    return false;
  }
  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      await emailProvider.send(to, subject, htmlBody);
      logger.info(`Email delivered via ${emailProvider.name} to=${to} subject="${subject}" attempt=${attempt}`);
      return true;
    } catch (error: any) {
      logger.error(`Email delivery failed via ${emailProvider.name} to=${to} subject="${subject}" attempt=${attempt}/${maxRetries + 1}`, {
        error: error.message,
        code: error.code,
        status: error.status,
      });

      if (attempt <= maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  return false;
}

export async function sendOrderReceiptEmail(
  to: string,
  order: {
    id: number;
    orderNumber: string;
    totalAmount: string | number;
    subtotal: string | number;
    taxAmount?: string | number | null;
    deliveryFee?: string | number | null;
    transactionFee?: string | number | null;
    tipAmount?: string | number | null;
    items: any[];
    paymentMethod?: string | null;
    serviceType?: string | null;
    createdAt?: Date | string | null;
  },
  businessName: string,
  customerName: string,
  businessLogoUrl?: string | null
): Promise<boolean> {
  const subject = `Your inBonaire Order Receipt — #${order.orderNumber}`;
  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  const items = Array.isArray(order.items) ? order.items : [];
  const itemRows = items.map((item: any) => {
    const name = item.name || item.title || 'Item';
    const qty = item.quantity || 1;
    const price = parseFloat(item.price || item.unitPrice || '0').toFixed(2);
    const lineTotal = (qty * parseFloat(price)).toFixed(2);
    return `<tr>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb;">${name}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${qty}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${price}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${lineTotal}</td>
    </tr>`;
  }).join('');

  const subtotal = parseFloat(String(order.subtotal || '0')).toFixed(2);
  const tax = parseFloat(String(order.taxAmount || '0')).toFixed(2);
  const deliveryFee = parseFloat(String(order.deliveryFee || '0')).toFixed(2);
  const tip = parseFloat(String(order.tipAmount || '0')).toFixed(2);
  const total = parseFloat(String(order.totalAmount || '0')).toFixed(2);
  const paymentLabel = order.paymentMethod ? order.paymentMethod.charAt(0).toUpperCase() + order.paymentMethod.slice(1) : 'N/A';

  let extraRows = '';
  if (parseFloat(tax) > 0) {
    extraRows += `<tr><td colspan="3" style="padding: 4px 12px; text-align: right; color: #666;">Tax</td><td style="padding: 4px 12px; text-align: right;">$${tax}</td></tr>`;
  }
  if (parseFloat(deliveryFee) > 0) {
    extraRows += `<tr><td colspan="3" style="padding: 4px 12px; text-align: right; color: #666;">Delivery Fee</td><td style="padding: 4px 12px; text-align: right;">$${deliveryFee}</td></tr>`;
  }
  if (parseFloat(tip) > 0) {
    extraRows += `<tr><td colspan="3" style="padding: 4px 12px; text-align: right; color: #666;">Tip</td><td style="padding: 4px 12px; text-align: right;">$${tip}</td></tr>`;
  }

  const businessLogoHtml = businessLogoUrl
    ? `<div style="text-align: center; margin-bottom: 16px;">
         <img src="${businessLogoUrl}" alt="${businessName}" style="max-height: 64px; max-width: 160px; object-fit: contain; border-radius: 6px;" />
       </div>`
    : '';

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Order Receipt</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        ${businessLogoHtml}
        <h2 style="color: #1f2937; margin-top: 0;">Thank you, ${customerName || 'there'}!</h2>
        <p>Your order from <strong>${businessName}</strong> has been completed.</p>

        <table style="width: 100%; margin: 16px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Order #</strong></td><td style="text-align: right;">${order.orderNumber}</td></tr>
          <tr><td><strong>Date</strong></td><td style="text-align: right;">${orderDate}</td></tr>
          <tr><td><strong>Payment</strong></td><td style="text-align: right;">${paymentLabel}</td></tr>
          ${order.serviceType ? `<tr><td><strong>Service</strong></td><td style="text-align: right;">${order.serviceType}</td></tr>` : ''}
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
          <thead>
            <tr style="background-color: #e5e7eb;">
              <th style="padding: 8px 12px; text-align: left;">Item</th>
              <th style="padding: 8px 12px; text-align: center;">Qty</th>
              <th style="padding: 8px 12px; text-align: right;">Price</th>
              <th style="padding: 8px 12px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows || '<tr><td colspan="4" style="padding: 8px 12px; text-align: center; color: #999;">—</td></tr>'}
          </tbody>
        </table>

        <table style="width: 100%; margin-top: 8px; font-size: 14px;">
          <tr><td colspan="3" style="padding: 4px 12px; text-align: right; color: #666;">Subtotal</td><td style="padding: 4px 12px; text-align: right;">$${subtotal}</td></tr>
          ${extraRows}
          <tr style="font-weight: bold; font-size: 16px; border-top: 2px solid #1f2937;">
            <td colspan="3" style="padding: 10px 12px; text-align: right;">Total</td>
            <td style="padding: 10px 12px; text-align: right;">$${total}</td>
          </tr>
        </table>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>If you have any questions about your order, please contact ${businessName} directly.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, subject, htmlBody);
}

export async function sendPasswordResetEmail(to: string, resetUrl: string, username: string): Promise<boolean> {
  const subject = 'Reset Your inBonaire Password';
  
  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Your Local Marketplace</p>
      </div>
      
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">Password Reset Request</h2>
        <p>Hi ${username || 'there'},</p>
        <p>We received a request to reset your password. Click the button below to create a new password:</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background-color: #f59e0b; color: white; text-decoration: none; padding: 14px 28px; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
        </div>
        
        <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
        <p style="word-break: break-all; font-size: 13px; color: #666; background-color: #e5e7eb; padding: 10px; border-radius: 4px;">${resetUrl}</p>
        
        <p style="color: #666; font-size: 14px; margin-top: 20px;">This link will expire in <strong>1 hour</strong> for security reasons.</p>
        <p style="color: #666; font-size: 14px;">If you didn't request a password reset, you can safely ignore this email.</p>
      </div>
      
      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated message from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
  
  return sendEmail(to, subject, htmlBody);
}

export async function sendVerificationEmail(to: string, verifyUrl: string, username: string): Promise<boolean> {
  const subject = 'inBonaire — Verify your email address';

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Your Local Marketplace</p>
      </div>
      
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">Verify your email address</h2>
        <p>Hi ${username || 'there'},</p>
        <p>Thanks for signing up! Please click the button below to verify your email address and access all features of inBonaire.</p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verifyUrl}" style="background-color: #f59e0b; color: white; text-decoration: none; padding: 14px 28px; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email</a>
        </div>
        
        <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
        <p style="word-break: break-all; font-size: 13px; color: #666; background-color: #e5e7eb; padding: 10px; border-radius: 4px;">${verifyUrl}</p>
        
        <p style="color: #666; font-size: 14px; margin-top: 20px;">This link will expire in <strong>24 hours</strong>.</p>
        <p style="color: #666; font-size: 13px;">If you did not create an account, you can safely ignore this email.</p>
      </div>
      
      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated message from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, subject, htmlBody);
}

export async function sendBusinessNewReviewEmail(
  to: string,
  businessName: string,
  reviewerName: string,
  rating: number,
  comment: string
): Promise<boolean> {
  const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
  const subject = `New ${rating}-Star Review for ${businessName}`;
  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
      <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">New Review</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">${businessName} received a new review</p>
      </div>
      <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; border: 1px solid #e5e7eb; border-top: none;">
        <div style="text-align: center; margin-bottom: 20px;">
          <p style="font-size: 32px; margin: 0; letter-spacing: 4px; color: #f59e0b;">${stars}</p>
          <p style="margin: 8px 0 0; font-weight: 600;">${reviewerName}</p>
        </div>
        ${comment ? `<div style="background: #fefce8; padding: 16px; border-radius: 8px; border-left: 4px solid #f59e0b;"><p style="margin: 0; font-style: italic; color: #374151;">"${comment}"</p></div>` : ''}
        <p style="color: #6b7280; font-size: 14px; margin-top: 20px;">Log in to your dashboard to respond to this review.</p>
      </div>
      <div style="text-align: center; color: #9ca3af; font-size: 12px; padding-top: 20px;">
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
  return sendEmail(to, subject, htmlBody);
}

export async function sendNewOrderEmailToBusiness(
  to: string,
  order: {
    id: number;
    orderNumber: string;
    totalAmount: string | number;
    items: any[];
    serviceType?: string | null;
    specialInstructions?: string | null;
    createdAt?: Date | string | null;
  },
  businessName: string,
  customerName: string
): Promise<boolean> {
  const subject = `New Order Received — #${order.orderNumber}`;
  const orderDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  const items = Array.isArray(order.items) ? order.items : [];
  const itemRows = items.map((item: any) => {
    const name = item.name || item.title || 'Item';
    const qty = item.quantity || 1;
    const price = parseFloat(item.price || item.unitPrice || '0').toFixed(2);
    return `<tr>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb;">${name}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${qty}</td>
      <td style="padding: 8px 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${price}</td>
    </tr>`;
  }).join('');

  const total = parseFloat(String(order.totalAmount || '0')).toFixed(2);
  const serviceLabel = order.serviceType ? order.serviceType.replace(/_/g, ' ') : 'N/A';

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">New Order Notification</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">New Order for ${businessName}</h2>
        <p>You have received a new order from <strong>${customerName || 'a customer'}</strong>.</p>

        <table style="width: 100%; margin: 16px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Order #</strong></td><td style="text-align: right;">${order.orderNumber}</td></tr>
          <tr><td><strong>Date</strong></td><td style="text-align: right;">${orderDate}</td></tr>
          <tr><td><strong>Service</strong></td><td style="text-align: right;">${serviceLabel}</td></tr>
          <tr><td><strong>Total</strong></td><td style="text-align: right; font-weight: bold; color: #1f2937;">$${total}</td></tr>
        </table>

        <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
          <thead>
            <tr style="background-color: #e5e7eb;">
              <th style="padding: 8px 12px; text-align: left;">Item</th>
              <th style="padding: 8px 12px; text-align: center;">Qty</th>
              <th style="padding: 8px 12px; text-align: right;">Price</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows || '<tr><td colspan="3" style="padding: 8px 12px; text-align: center; color: #999;">—</td></tr>'}
          </tbody>
        </table>

        ${order.specialInstructions ? `<div style="margin-top: 16px; padding: 12px; background-color: #fef3c7; border-radius: 6px; font-size: 14px;"><strong>Special Instructions:</strong> ${order.specialInstructions}</div>` : ''}

        <div style="text-align: center; margin-top: 24px;">
          <p style="color: #666; font-size: 14px;">Please log in to your dashboard to manage this order.</p>
        </div>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated notification from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, subject, htmlBody);
}

export async function sendOrderStatusEmailToConsumer(
  to: string,
  order: {
    id: number;
    orderNumber: string;
    totalAmount?: string | number;
  },
  businessName: string,
  customerName: string,
  newStatus: string
): Promise<boolean> {
  const statusMessages: Record<string, { label: string; description: string; color: string }> = {
    'READY': { label: 'Ready for Pickup', description: 'Your order is ready! Please head to the pickup location.', color: '#16a34a' },
    'OUT_FOR_DELIVERY': { label: 'Out for Delivery', description: 'Your order is on its way! A driver is bringing it to you.', color: '#2563eb' },
  };

  const statusInfo = statusMessages[newStatus];
  if (!statusInfo) return false;

  const emailSubject = `Your Order #${order.orderNumber} — ${statusInfo.label}`;

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Order Update</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">Hi ${customerName || 'there'},</h2>

        <div style="text-align: center; margin: 24px 0;">
          <div style="display: inline-block; background-color: ${statusInfo.color}; color: white; padding: 12px 24px; border-radius: 6px; font-weight: bold; font-size: 18px;">
            ${statusInfo.label}
          </div>
        </div>

        <p style="text-align: center; font-size: 16px;">${statusInfo.description}</p>

        <table style="width: 100%; margin: 20px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Order #</strong></td><td style="text-align: right;">${order.orderNumber}</td></tr>
          <tr><td><strong>From</strong></td><td style="text-align: right;">${businessName}</td></tr>
        </table>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated notification from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, emailSubject, htmlBody);
}

export async function sendDisputeEmailToBusiness(
  to: string,
  dispute: {
    id: number;
    subject: string;
    type?: string | null;
    description?: string | null;
  },
  businessName: string,
  customerName: string,
  isUpdate: boolean = false
): Promise<boolean> {
  const emailSubject = isUpdate
    ? `Dispute Updated — "${dispute.subject}" (#${dispute.id})`
    : `New Dispute Filed — "${dispute.subject}" (#${dispute.id})`;

  const heading = isUpdate ? 'A dispute has been updated' : 'A new dispute has been filed';
  const disputeType = dispute.type ? dispute.type.replace(/_/g, ' ') : 'General';

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Dispute Notification</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">${heading}</h2>
        <p>A customer (${customerName || 'Anonymous'}) has ${isUpdate ? 'updated a dispute' : 'filed a dispute'} regarding your business <strong>${businessName}</strong>.</p>

        <table style="width: 100%; margin: 16px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Dispute #</strong></td><td style="text-align: right;">${dispute.id}</td></tr>
          <tr><td><strong>Subject</strong></td><td style="text-align: right;">${dispute.subject}</td></tr>
          <tr><td><strong>Type</strong></td><td style="text-align: right;">${disputeType}</td></tr>
        </table>

        ${dispute.description ? `<div style="margin-top: 16px; padding: 12px; background-color: #fef2f2; border-radius: 6px; font-size: 14px; border-left: 4px solid #ef4444;"><strong>Details:</strong> ${dispute.description.substring(0, 300)}${dispute.description.length > 300 ? '...' : ''}</div>` : ''}

        <div style="text-align: center; margin-top: 24px;">
          <p style="color: #666; font-size: 14px;">Please log in to your dashboard to review and respond to this dispute.</p>
        </div>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated notification from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, emailSubject, htmlBody);
}

export async function sendBookingConfirmationEmail(
  to: string,
  booking: {
    id: number;
    businessName: string;
    serviceName?: string | null;
    staffName?: string | null;
    startTime: Date | string;
    endTime: Date | string;
    customerName: string;
    notes?: string | null;
  }
): Promise<boolean> {
  const { id, businessName, serviceName, staffName, startTime, endTime, customerName, notes } = booking;
  const start = new Date(startTime);
  const end = new Date(endTime);
  const dateStr = start.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const timeStr = `${start.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} – ${end.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;

  // Build a universal "Add to Calendar" Google Calendar link
  const fmt = (d: Date) => d.toISOString().replace(/[-:]|[.].*$/g, '').slice(0, 15);
  const calTitle = encodeURIComponent(`${serviceName ? serviceName + ' @ ' : ''}${businessName}`);
  const calDetails = encodeURIComponent(`Booking #${id} via inBonaire. ${notes || ''}`);
  const calDates = `${fmt(start)}/${fmt(end)}`;
  const addToCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${calTitle}&dates=${calDates}&details=${calDetails}`;

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Booking Confirmed</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">Hi ${customerName || 'there'},</h2>
        <p>Your appointment has been confirmed.</p>

        <div style="text-align: center; margin: 24px 0;">
          <div style="display: inline-block; background-color: #22c55e; color: white; padding: 12px 24px; border-radius: 6px; font-weight: bold; font-size: 16px;">
            Confirmed
          </div>
        </div>

        <table style="width: 100%; margin: 16px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Business</strong></td><td style="text-align: right;">${businessName}</td></tr>
          ${serviceName ? `<tr><td><strong>Service</strong></td><td style="text-align: right;">${serviceName}</td></tr>` : ''}
          ${staffName ? `<tr><td><strong>With</strong></td><td style="text-align: right;">${staffName}</td></tr>` : ''}
          <tr><td><strong>Date</strong></td><td style="text-align: right;">${dateStr}</td></tr>
          <tr><td><strong>Time</strong></td><td style="text-align: right;">${timeStr}</td></tr>
        </table>

        ${notes ? `<div style="margin-top: 16px; padding: 12px; background-color: #fef3c7; border-radius: 6px; font-size: 14px;"><strong>Notes:</strong> ${notes}</div>` : ''}

        <div style="text-align: center; margin-top: 24px;">
          <a href="${addToCalendarUrl}" target="_blank" rel="noopener noreferrer"
             style="display: inline-block; background-color: #2563eb; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
            Add to Calendar
          </a>
        </div>

        <div style="text-align: center; margin-top: 16px;">
          <p style="color: #666; font-size: 14px;">Need to reschedule or cancel? Log in to your dashboard to manage this booking.</p>
        </div>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated confirmation from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, `Your Booking Confirmed — ${businessName}`, htmlBody);
}

export async function sendSubscriptionExpiryWarningEmail(
  to: string,
  businessName: string,
  ownerName: string,
  expiryDate: Date,
  subscriptionType: string
): Promise<boolean> {
  const emailSubject = `Subscription Expiring Soon — ${businessName}`;
  const formattedDate = expiryDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const planLabel = subscriptionType === 'INBONAIRE_TEAMS' ? 'inBonaire Business Pro' : 'inBonaire Business';

  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #f59e0b; margin: 0;">inBonaire</h1>
        <p style="color: #666; margin: 5px 0;">Subscription Reminder</p>
      </div>

      <div style="background-color: #f9fafb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
        <h2 style="color: #1f2937; margin-top: 0;">Hi ${ownerName || 'there'},</h2>

        <div style="text-align: center; margin: 24px 0;">
          <div style="display: inline-block; background-color: #f59e0b; color: white; padding: 12px 24px; border-radius: 6px; font-weight: bold; font-size: 16px;">
            Subscription Expiring in 7 Days
          </div>
        </div>

        <p>Your <strong>${planLabel}</strong> subscription for <strong>${businessName}</strong> will expire on <strong>${formattedDate}</strong>.</p>

        <p>To avoid any interruption to your business services, please ensure your payment method is up to date. Your subscription will automatically renew if a valid payment method is on file.</p>

        <table style="width: 100%; margin: 16px 0; font-size: 14px; color: #666;">
          <tr><td><strong>Business</strong></td><td style="text-align: right;">${businessName}</td></tr>
          <tr><td><strong>Plan</strong></td><td style="text-align: right;">${planLabel}</td></tr>
          <tr><td><strong>Expires</strong></td><td style="text-align: right;">${formattedDate}</td></tr>
        </table>

        <div style="text-align: center; margin-top: 24px;">
          <p style="color: #666; font-size: 14px;">Log in to your dashboard to manage your subscription.</p>
        </div>
      </div>

      <div style="text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
        <p>This is an automated notification from inBonaire.</p>
        <p>&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;

  return sendEmail(to, emailSubject, htmlBody);
}

export async function sendPayoutSettlementEmail(
  to: string,
  payout: {
    id: number;
    periodStart: Date | string;
    periodEnd: Date | string;
    grossAmount: string | number;
    platformFeeAmount: string | number;
    platformFeeRate: string | number;
    netAmount: string | number;
    orderCount: number;
    referenceNote?: string | null;
    paidAt?: Date | string | null;
  },
  businessName: string,
): Promise<boolean> {
  const fmt = (d: Date | string) =>
    new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const curr = (v: string | number) => `$${parseFloat(String(v)).toFixed(2)}`;
  const feePercent = (parseFloat(String(payout.platformFeeRate)) * 100).toFixed(2);
  const subject = `inBonaire Payout Settled — ${businessName} (${fmt(payout.periodStart)} – ${fmt(payout.periodEnd)})`;
  const htmlBody = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background: linear-gradient(135deg, #0066cc, #0ea5e9); padding: 32px 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 700;">Payout Settlement Confirmed</h1>
        <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">${businessName}</p>
      </div>
      <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; padding: 32px 24px;">
        <p style="color: #374151; font-size: 15px; margin-bottom: 24px;">
          Your payout for <strong>${fmt(payout.periodStart)} – ${fmt(payout.periodEnd)}</strong> has been processed and transferred to your account.
        </p>
        <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; margin-bottom: 24px;">
          <div style="background: #f3f4f6; padding: 12px 20px; border-bottom: 1px solid #e5e7eb;">
            <h2 style="margin: 0; font-size: 14px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em;">Settlement Summary</h2>
          </div>
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 14px 20px; color: #374151; font-size: 14px;">Payout Period</td><td style="padding: 14px 20px; color: #111827; font-weight: 600; text-align: right; font-size: 14px;">${fmt(payout.periodStart)} – ${fmt(payout.periodEnd)}</td></tr>
            <tr style="background:#f9fafb;"><td style="padding: 14px 20px; color: #374151; font-size: 14px;">Orders Included</td><td style="padding: 14px 20px; color: #111827; font-weight: 600; text-align: right; font-size: 14px;">${payout.orderCount}</td></tr>
            <tr><td style="padding: 14px 20px; color: #374151; font-size: 14px;">Gross Sales</td><td style="padding: 14px 20px; color: #111827; font-weight: 600; text-align: right; font-size: 14px;">${curr(payout.grossAmount)}</td></tr>
            <tr style="background:#f9fafb;"><td style="padding: 14px 20px; color: #374151; font-size: 14px;">Platform Fee (${feePercent}%)</td><td style="padding: 14px 20px; color: #dc2626; font-weight: 600; text-align: right; font-size: 14px;">−${curr(payout.platformFeeAmount)}</td></tr>
            <tr style="border-top: 2px solid #e5e7eb;"><td style="padding: 16px 20px; color: #111827; font-size: 16px; font-weight: 700;">Net Payout</td><td style="padding: 16px 20px; color: #16a34a; font-size: 20px; font-weight: 700; text-align: right;">${curr(payout.netAmount)}</td></tr>
          </table>
        </div>
        ${payout.referenceNote ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px 20px;margin-bottom:24px;"><p style="margin:0;font-size:14px;color:#1d4ed8;"><strong>Transfer Reference:</strong> ${payout.referenceNote}</p></div>` : ''}
        ${payout.paidAt ? `<p style="color:#6b7280;font-size:13px;margin-bottom:24px;">Processed on: <strong>${new Date(payout.paidAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })}</strong></p>` : ''}
        <p style="color:#374151;font-size:14px;">View your full payout history in your <a href="https://inbonaire.com/my-business?tab=payouts" style="color:#0066cc;font-weight:600;">Business Dashboard → Payouts</a>.</p>
        <div style="border-top:1px solid #e5e7eb;margin-top:32px;padding-top:16px;text-align:center;">
          <p style="color:#9ca3af;font-size:12px;margin:0;">Questions? <a href="mailto:support@inbonaire.com" style="color:#0066cc;">support@inbonaire.com</a></p>
          <p style="color:#9ca3af;font-size:12px;margin:4px 0 0;">&copy; ${new Date().getFullYear()} inBonaire. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  return sendEmail(to, subject, htmlBody);
}
