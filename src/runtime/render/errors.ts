export class EmailRenderError extends Error {
  readonly templateName: string

  constructor(templateName: string, cause: unknown) {
    // Some logs, such as the one of Convex, show only the message.
    super(`Failed to render email template ${templateName}${reasonOf(cause)}`, { cause })
    this.name = 'EmailRenderError'
    this.templateName = templateName
  }
}

function reasonOf(cause: unknown): string {
  try {
    return cause instanceof Error && cause.message ? `: ${cause.message}` : ''
  }
  catch {
    // A template can throw an error whose own message throws; the cause must still reach the caller.
    return ''
  }
}
