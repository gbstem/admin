import { describe, it, expect, beforeEach, vi } from 'vitest'

describe('email service', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('sends email when token is set', async () => {
    vi.doMock('$app/env/private', () => ({
      SENDGRID_API_TOKEN: 'test-token',
    }))

    const { sendEmail } = await import('../src/lib/server/email')
    const MailService = (await import('@sendgrid/mail')).default

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await sendEmail({
      to: 'test@example.com',
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: 'cc@example.com',
      replyTo: 'reply@example.com',
    })

    expect(MailService.setApiKey).toHaveBeenCalledWith('test-token')
    expect(MailService.send).toHaveBeenCalledWith({
      from: 'donotreply@gbstem.org',
      to: ['test@example.com'],
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: ['cc@example.com'],
      replyTo: 'reply@example.com',
    })
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        'Email sent to: test@example.com | Subject: Test Subject',
      ),
    )
    expect(warnSpy).not.toHaveBeenCalled()

    warnSpy.mockRestore()
    logSpy.mockRestore()
  })

  it('sends email when to and cc are arrays', async () => {
    vi.doMock('$app/env/private', () => ({
      SENDGRID_API_TOKEN: 'test-token',
    }))

    const { sendEmail } = await import('../src/lib/server/email')
    const MailService = (await import('@sendgrid/mail')).default

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await sendEmail({
      to: ['test1@example.com', 'test2@example.com'],
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: ['cc1@example.com', 'cc2@example.com'],
    })

    expect(MailService.setApiKey).toHaveBeenCalledWith('test-token')
    expect(MailService.send).toHaveBeenCalledWith({
      from: 'donotreply@gbstem.org',
      to: ['test1@example.com', 'test2@example.com'],
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: ['cc1@example.com', 'cc2@example.com'],
      replyTo: 'contact@gbstem.org',
    })
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        'Email sent to: test1@example.com, test2@example.com | Subject: Test Subject',
      ),
    )
    expect(warnSpy).not.toHaveBeenCalled()

    warnSpy.mockRestore()
    logSpy.mockRestore()
  })

  it('parses and trims comma-separated string emails into arrays', async () => {
    vi.doMock('$app/env/private', () => ({
      SENDGRID_API_TOKEN: 'test-token',
    }))

    const { sendEmail } = await import('../src/lib/server/email')
    const MailService = (await import('@sendgrid/mail')).default

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await sendEmail({
      to: ' test1@example.com , test2@example.com ',
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: ' cc1@example.com , cc2@example.com ',
    })

    expect(MailService.setApiKey).toHaveBeenCalledWith('test-token')
    expect(MailService.send).toHaveBeenCalledWith({
      from: 'donotreply@gbstem.org',
      to: ['test1@example.com', 'test2@example.com'],
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
      cc: ['cc1@example.com', 'cc2@example.com'],
      replyTo: 'contact@gbstem.org',
    })
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        'Email sent to: test1@example.com, test2@example.com | Subject: Test Subject',
      ),
    )
    expect(warnSpy).not.toHaveBeenCalled()

    warnSpy.mockRestore()
    logSpy.mockRestore()
  })

  it('simulates email when token is not set', async () => {
    vi.doMock('$app/env/private', () => ({
      SENDGRID_API_TOKEN: '',
    }))

    const { sendEmail } = await import('../src/lib/server/email')
    const MailService = (await import('@sendgrid/mail')).default

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await sendEmail({
      to: 'test@example.com',
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
    })

    expect(MailService.setApiKey).not.toHaveBeenCalled()
    expect(MailService.send).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        "SENDGRID_API_TOKEN isn't set. Email sends are simulated.",
      ),
    )
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        'Email sent to: test@example.com | Subject: Test Subject',
      ),
    )

    warnSpy.mockRestore()
    logSpy.mockRestore()
  })

  it('simulates email when token is set to the placeholder', async () => {
    vi.doMock('$app/env/private', () => ({
      SENDGRID_API_TOKEN:
        'SG.abcdefghijklmnopqrstuvwxyz.1234567890abcdefghijklmnopqrstuvwxyz',
    }))

    const { sendEmail } = await import('../src/lib/server/email')
    const MailService = (await import('@sendgrid/mail')).default

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

    await sendEmail({
      to: 'test@example.com',
      subject: 'Test Subject',
      html: '<p>Test HTML</p>',
    })

    expect(MailService.setApiKey).not.toHaveBeenCalled()
    expect(MailService.send).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        "SENDGRID_API_TOKEN isn't set. Email sends are simulated.",
      ),
    )
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        'Email sent to: test@example.com | Subject: Test Subject',
      ),
    )

    warnSpy.mockRestore()
    logSpy.mockRestore()
  })
})
