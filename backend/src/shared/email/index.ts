/** Email placeholder: swap for Resend/SES/etc. Logs in development. */
export async function sendEmail(to: string, subject: string, body: string) {
  console.info(`[email] to=${to} subject="${subject}"\n${body}`);
}
