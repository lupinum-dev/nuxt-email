export class EmailRenderError extends Error {
  readonly templateName: string

  constructor(templateName: string, cause: unknown) {
    // Some logs, such as the one of Convex, show only the message.
    const reason = cause instanceof Error && cause.message ? `: ${cause.message}` : ''
    super(`Failed to render email template ${templateName}${reason}`, { cause })
    this.name = 'EmailRenderError'
    this.templateName = templateName
  }
}
