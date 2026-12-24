
import bcrypt from "bcrypt";
import OtpCode from "../models/otp.model";

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendOtpWithKavenegar(
  phone: string,
  code: string,
): Promise<void> {
  const apiKey = process.env.KAVENEGAR_API_KEY;
  const template = process.env.KAVENEGAR_OTP_TEMPLATE;

  if (!apiKey || !template) {
    throw new Error("Kavenegar API configuration is missing");
  }

  const url =
    `https://api.kavenegar.com/v1/${encodeURIComponent(apiKey)}/verify/lookup.json`;

  const body = new URLSearchParams({
    receptor: phone,
    token: code,
    template,
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json() as {
    return?: {
      status?: number;
      message?: string;
    };
    entries?: unknown[];
  };

  if (!response.ok || data.return?.status !== 200) {
    console.error("KAVENEGAR ERROR:", data.return);

    throw new Error(
      data.return?.message || "ارسال پیامک با کاوه‌نگار ناموفق بود",
    );
  }
}

export async function createOtp(phone: string): Promise<string> {
  const code = generateOtp();

  try {
    const codeHash = await bcrypt.hash(code, 10);

    await OtpCode.deleteMany({ phone });

    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

    await OtpCode.create({
      phone,
      codeHash,
      expiresAt,
      attempts: 0,
    });

    try {
      await sendOtpWithKavenegar(phone, code);
    } catch (error) {
      await OtpCode.deleteMany({ phone });
      throw error;
    }

    console.log("[OTP] Verification SMS sent:", phone);

    return code;
  } catch (error) {
    console.error("[OTP] Error:", error);
    throw error;
  }
}

export async function verifyOtp(
  phone: string,
  code: string,
): Promise<boolean> {
  const otp = await OtpCode.findOne({ phone });

  if (!otp) return false;

  if (otp.expiresAt.getTime() < Date.now()) {
    await OtpCode.deleteOne({ _id: otp._id });
    return false;
  }

  if (otp.attempts >= 5) {
    await OtpCode.deleteOne({ _id: otp._id });
    return false;
  }

  const isValid = await bcrypt.compare(code, otp.codeHash);

  if (!isValid) {
    otp.attempts += 1;
    await otp.save();
    return false;
  }

  await OtpCode.deleteOne({ _id: otp._id });

  return true;
}
