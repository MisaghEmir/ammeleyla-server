import jwt from "jsonwebtoken";

interface JwtPayload {
  userId: string;
  role: "USER" | "ADMIN";
}

interface RegistrationPayload {
  purpose: "registration";
  phone: string;
}

export function generateToken(payload: JwtPayload): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not defined");
  }

  return jwt.sign(payload, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not defined");
  }

  return jwt.verify(token, secret) as JwtPayload;
}

// Create a short-lived token after successful OTP verification
export function generateRegistrationToken(phone: string): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not defined");
  }

  return jwt.sign(
    {
      purpose: "registration",
      phone,
    } satisfies RegistrationPayload,
    secret,
    { expiresIn: "10m" }
  );
}

// Verify registration token and return the verified phone number
export function verifyRegistrationToken(
  token: string
): RegistrationPayload {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not defined");
  }

  const payload = jwt.verify(token, secret);

  if (
    typeof payload === "string" ||
    payload.purpose !== "registration" ||
    typeof payload.phone !== "string"
  ) {
    throw new Error("توکن ثبت‌نام معتبر نیست.");
  }

  return {
    purpose: "registration",
    phone: payload.phone,
  };
}