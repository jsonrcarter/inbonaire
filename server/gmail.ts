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
  ).then(res => res.json()).then(data => data.items?.[0]);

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
