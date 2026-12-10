/**
 * Shared helpers for SMS OTP auto-fill (WebOTP API), smart SMS paste extraction,
 * and clipboard paste across login and verification views.
 */

export function extractOtpDigits(raw: string, maxLength: number = 6): string {
    const exactMatch = String(raw || '').match(new RegExp(`\\b(\\d{${maxLength}})\\b`));
    if (exactMatch?.[1]) return exactMatch[1];
    return String(raw || '').replace(/\D/g, '').slice(0, maxLength);
}

export async function readOtpFromClipboard(maxLength: number = 6): Promise<{ code: string; error?: string }> {
    try {
        if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
            return { code: '', error: 'Tap the code box and use Paste from your keyboard.' };
        }
        const text = await navigator.clipboard.readText();
        const code = extractOtpDigits(text, maxLength);
        if (!code) {
            return { code: '', error: 'No verification digits found in clipboard.' };
        }
        return { code };
    } catch {
        return { code: '', error: 'Clipboard access blocked — long-press the code box and tap Paste.' };
    }
}

export function startWebOtpListener(onCode: (code: string) => void, maxLength: number = 6): () => void {
    if (typeof window === 'undefined' || !('OTPCredential' in window) || !navigator.credentials?.get) {
        return () => {};
    }
    const ac = new AbortController();
    (navigator.credentials as any)
        .get({ otp: { transport: ['sms'] }, signal: ac.signal })
        .then((otp: any) => {
            const code = extractOtpDigits(otp?.code || '', maxLength);
            if (code) onCode(code);
        })
        .catch(() => {});
    return () => ac.abort();
}
