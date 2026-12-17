import nodemailer from 'nodemailer'
import { AppError } from '../errors/app-error.js'

export function createMailer(configuration) {
  if (!configuration.smtpConfigured) {
    return {
      async sendPasswordReset() {
        throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Password recovery is unavailable until SMTP is configured.')
      },
    }
  }

  const transporter = nodemailer.createTransport({
    host: configuration.SMTP_HOST,
    port: configuration.SMTP_PORT,
    secure: configuration.SMTP_SECURE || configuration.SMTP_PORT === 465,
    auth: {
      user: configuration.SMTP_USERNAME,
      pass: configuration.SMTP_PASSWORD,
    },
  })

  return {
    async sendPasswordReset({ email, name, token }) {
      const link = new URL('/forgot-password', configuration.PUBLIC_APP_URL)
      link.searchParams.set('token', token)
      const greeting = name ? `Hello ${name},` : 'Hello,'
      await transporter.sendMail({
        from: configuration.SMTP_FROM,
        to: email,
        subject: 'Reset your SmartFarm 360 password',
        text: `${greeting}\n\nUse the link below to choose a new password. It expires in ${configuration.PASSWORD_RESET_TTL_MINUTES} minutes.\n\n${link.href}\n\nIf you did not request this, you can ignore this message.`,
      })
    },
  }
}
