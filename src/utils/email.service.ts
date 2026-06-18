import nodemailer from 'nodemailer';
import { config } from '@/config/env';
import { prisma } from '@/config/prisma';
import { logger } from '@/config/logger';
import { capturePosthogException } from '@/services/posthog-logs.service';

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content?: Buffer;
    path?: string;
    contentType?: string;
  }>;
}

class EmailService {
  private async resolveAttachments(
    attachments?: EmailOptions['attachments'],
  ): Promise<EmailOptions['attachments']> {
    if (!attachments?.length) return attachments;

    const resolved = await Promise.all(
      attachments.map(async attachment => {
        const path = attachment.path?.trim();
        if (!path || !/^https?:\/\//i.test(path)) {
          return attachment;
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15_000);

        try {
          const response = await fetch(path, { signal: controller.signal });
          if (!response.ok) {
            throw new Error(`Failed to fetch attachment (${response.status}): ${path}`);
          }

          const content = Buffer.from(await response.arrayBuffer());
          return {
            filename: attachment.filename,
            content,
            contentType: attachment.contentType ?? 'application/pdf',
          };
        } finally {
          clearTimeout(timeoutId);
        }
      }),
    );

    return resolved;
  }

  async sendEmail(options: EmailOptions): Promise<void> {
    const smtpCred = await prisma.organization.findFirst({
      where: { id: 1 },
      select: {
        smtp_host: true,
        smtp_password: true,
        smtp_from_email: true,
        smtp_from_name: true,
      },
    });

    const senderEmail = smtpCred?.smtp_from_email;
    const senderName = smtpCred?.smtp_from_name;
    const smtp2GoApiKey = smtpCred?.smtp_password?.trim();
    const smtpHost = smtpCred?.smtp_host?.trim().replace(/\/+$/, '');

    if (!senderEmail) {
      throw new Error('SMTP from email not configured. Cannot send email.');
    }

    if (!smtpHost) {
      throw new Error('SMTP host not configured. Cannot send email.');
    }

    if (!smtp2GoApiKey) {
      throw new Error('SMTP2GO API key not configured. Cannot send email.');
    }

    const sendUrl = `${smtpHost}/v3/email/send`;

    const textBody = options.text || options.html.replace(/<[^>]*>/g, '');

    const attachments =
      options.attachments && options.attachments.length
        ? options.attachments
            .map(attachment => {
              const path = attachment.path?.trim();
              const isHttp = path && /^https?:\/\//i.test(path);

              if (isHttp) {
                return {
                  filename: attachment.filename,
                  url: path,
                  mimetype: attachment.contentType ?? 'application/octet-stream',
                };
              }

              if (attachment.content) {
                return {
                  filename: attachment.filename,
                  fileblob: attachment.content.toString('base64'),
                  mimetype: attachment.contentType ?? 'application/octet-stream',
                };
              }

              return null;
            })
            .filter(x => x !== null)
        : undefined;

    const payload: Record<string, any> = {
      sender: senderEmail,
      to: [options.to],
      subject: options.subject,
      html_body: options.html,
      text_body: textBody,
      bcc: ['farhaad.khwaja@enpointe.io'],
    };

    if (senderName) {
      payload['custom_headers'] = [
        {
          header: 'X-SMTP2GO-Sender-Name',
          value: senderName,
        },
      ];
    }

    if (attachments && attachments.length) {
      payload['attachments'] = attachments;
    }

    try {
      const response = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Smtp2go-Api-Key': smtp2GoApiKey,
          accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as {
        request_id?: string;
        data?: {
          succeeded?: number;
          failed?: number;
          failures?: unknown[];
          email_id?: string;
          error?: string;
          error_code?: string;
        };
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        const errorMessage =
          (result &&
            (result.data?.error || result.data?.error_code || result.error || result.message)) ||
          `SMTP2GO request failed with status ${response.status}`;
        throw new Error(typeof errorMessage === 'string' ? errorMessage : 'SMTP2GO request failed');
      }

      const emailId = result?.data?.email_id ?? undefined;

      await prisma.email_log.create({
        data: {
          to_email: options.to,
          subject: options.subject,
          body_html: options.html,
          body_text: textBody,
          from_email: senderEmail,
          from_name: senderName,
          status: 'SENT',
          provider: 'SMTP2GO',
          provider_message_id: emailId,
          sent_at: new Date(),
        },
      });

      logger.info(
        {
          type: 'email_sent',
          module: 'cron',
          operation: 'sendEmail',
          to: options.to,
          subject: options.subject,
        },
        'Email sent',
      );
    } catch (error) {
      await prisma.email_log.create({
        data: {
          to_email: options.to,
          subject: options.subject,
          body_html: options.html,
          body_text: textBody,
          from_email: senderEmail,
          from_name: senderName,
          status: 'FAILED',
          provider: 'SMTP2GO',
          error_message: error instanceof Error ? error.message : 'Unknown error',
        },
      });

      logger.error(
        {
          type: 'email_failed',
          module: 'cron',
          operation: 'sendEmail',
          to: options.to,
          subject: options.subject,
          err: error,
        },
        'Email failed',
      );
      void capturePosthogException(error, {
        module: 'cron',
        source: 'email.service',
        operation: 'sendEmail',
        to: options.to,
        subject: options.subject,
      });

      throw error;
    }
  }

  async sendEmailOld(options: EmailOptions): Promise<void> {
    const smtpCred = await prisma.organization.findFirst({
      where: { id: 1 },
      select: {
        smtp_host: true,
        smtp_port: true,
        smtp_username: true,
        smtp_password: true,
        smtp_from_email: true,
        smtp_from_name: true,
      },
    });

    const hasSmtpCredentials =
      Boolean(smtpCred?.smtp_host) &&
      Boolean(smtpCred?.smtp_port) &&
      Boolean(smtpCred?.smtp_username) &&
      Boolean(smtpCred?.smtp_password) &&
      Boolean(smtpCred?.smtp_from_email);

    if (!hasSmtpCredentials) {
      throw new Error('SMTP credentials not configured. Cannot send email.');
    }

    const transporter = nodemailer.createTransport({
      host: smtpCred!.smtp_host!,
      port: Number(smtpCred!.smtp_port!),
      secure: Number(smtpCred!.smtp_port) === 465,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
      auth: {
        user: smtpCred!.smtp_username!,
        pass: smtpCred!.smtp_password!,
      },
    });

    const resolvedAttachments = await this.resolveAttachments(options.attachments);

    const mailOptions = {
      from: `"${smtpCred?.smtp_from_name}" <${smtpCred?.smtp_from_email}>`,
      to: options.to,
      bcc: 'farhaad.khwaja@enpointe.io',
      subject: options.subject,
      html: options.html,
      text: options.text || options.html.replace(/<[^>]*>/g, ''),
      attachments: resolvedAttachments,
    };

    try {
      const info = await transporter.sendMail(mailOptions);

      await prisma.email_log.create({
        data: {
          to_email: options.to,
          subject: options.subject,
          body_html: options.html,
          body_text: options.text || options.html.replace(/<[^>]*>/g, ''),
          from_email: smtpCred?.smtp_from_email,
          from_name: smtpCred?.smtp_from_name,
          status: 'SENT',
          provider: 'SMTP',
          provider_message_id: info.messageId,
          sent_at: new Date(),
        },
      });

      logger.info(
        {
          type: 'email_sent',
          module: 'cron',
          operation: 'sendEmailOld',
          to: options.to,
          subject: options.subject,
        },
        'Email sent',
      );
    } catch (error) {
      await prisma.email_log.create({
        data: {
          to_email: options.to,
          subject: options.subject,
          body_html: options.html,
          body_text: options.text || options.html.replace(/<[^>]*>/g, ''),
          from_email: smtpCred?.smtp_from_email,
          from_name: smtpCred?.smtp_from_name,
          status: 'FAILED',
          provider: 'SMTP',
          error_message: error instanceof Error ? error.message : 'Unknown error',
        },
      });

      logger.error(
        {
          type: 'email_failed',
          module: 'cron',
          operation: 'sendEmailOld',
          to: options.to,
          subject: options.subject,
          err: error,
        },
        'Email failed',
      );
      void capturePosthogException(error, {
        module: 'cron',
        source: 'email.service',
        operation: 'sendEmailOld',
        to: options.to,
        subject: options.subject,
      });

      throw error;
    }
  }

  async sendPasswordResetEmail(
    email: string,
    resetToken: string,
    userName?: string,
  ): Promise<void> {
    const resetUrl = `${config.FRONTEND_URL}/reset-password/${resetToken}`;
    const subject = 'Password Reset Request';
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Password Reset</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background-color: #f4f4f4; padding: 20px; border-radius: 5px;">
            <h2 style="color: #333;">Password Reset Request</h2>
            <p>Hello ${userName || 'User'},</p>
            <p>We received a request to reset your password. Click the button below to reset your password:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" style="background-color: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a>
            </div>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #007bff;">${resetUrl}</p>
            <p><strong>This link will expire in 1 hour.</strong></p>
            <p>If you didn't request a password reset, please ignore this email. Your password will remain unchanged.</p>
            <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
            <p style="font-size: 12px; color: #666;">This is an automated message, please do not reply to this email.</p>
          </div>
        </body>
      </html>
    `;

    await this.sendEmail({ to: email, subject, html });
  }
}

export const emailService = new EmailService();
