/** SMS delivery (OTP codes, guarantor codes and links). Production: Termii / Africa's Talking / WhatsApp. */
export interface SmsProvider {
  sendOtp(phone: string, code: string): Promise<void>;
  send(phone: string, text: string): Promise<void>;
}

export class ConsoleSms implements SmsProvider {
  sent: { phone: string; code: string }[] = [];
  messages: { phone: string; text: string }[] = [];
  constructor(private log = false) {}
  async sendOtp(phone: string, code: string) {
    this.sent.push({ phone, code });
    if (this.log) console.log(`[sms] OTP for ${phone}: ${code}`);
  }
  async send(phone: string, text: string) {
    this.messages.push({ phone, text });
    if (this.log) console.log(`[sms] to ${phone}: ${text}`);
  }
}
