
import User from "../models/user.model";
import {
  generateToken,
  generateRegistrationToken,
  verifyRegistrationToken,
} from "../utils/jwt";
import { normalizeIranPhone } from "../utils/phone";
import { createOtp, verifyOtp } from "./otp.service";
import bcrypt from "bcrypt";

function getValidPhone(phone: string): string {
  const normalizedPhone = normalizeIranPhone(phone);

  if (!normalizedPhone) {
    throw new Error(
      "شماره موبایل معتبر نیست. شماره را با فرمت 09123456789 وارد کنید.",
    );
  }

  return normalizedPhone;
}

// Send OTP to customer
export async function sendLoginCode(phone: string) {
  const normalizedPhone = getValidPhone(phone);

  await createOtp(normalizedPhone);

  return {
    success: true,
    message: "کد تأیید به شماره موبایل شما ارسال شد.",
  };
}

// Verify OTP and identify existing or new user
export async function verifyLoginCode(phone: string, code: string) {
  const normalizedPhone = getValidPhone(phone);

  const isValid = await verifyOtp(normalizedPhone, code.trim());

  if (!isValid) {
    throw new Error("کد تأیید اشتباه یا منقضی شده است");
  }

  const user = await User.findOne({ phone: normalizedPhone });

  // New user: issue a short-lived registration token
  if (!user) {
    const verificationToken =
      generateRegistrationToken(normalizedPhone);

    return {
      isNewUser: true,
      token: null,
      verificationToken,
      user: null,
    };
  }

  if (!user.isActive) {
    throw new Error("حساب کاربری غیرفعال است");
  }

  // Existing user: issue normal login token
  const token = generateToken({
    userId: user._id.toString(),
    role: user.role,
  });

  return {
    isNewUser: false,
    token,
    verificationToken: null,
    user,
  };
}

// Complete registration using the OTP verification token
export async function createUserProfile(
  verificationToken: string,
  name: string,
  email?: string,
) {
  if (!verificationToken) {
    throw new Error("تأیید شماره موبایل الزامی است.");
  }

  const normalizedName = name?.trim();

  if (!normalizedName || normalizedName.length < 2) {
    throw new Error("نام باید حداقل ۲ کاراکتر باشد.");
  }

  if (normalizedName.length > 100) {
    throw new Error("نام نمی‌تواند بیشتر از ۱۰۰ کاراکتر باشد.");
  }

  // Verify token signature, purpose and expiration
  let registrationPayload;

  try {
    registrationPayload = verifyRegistrationToken(
      verificationToken,
    );
  } catch {
    throw new Error(
      "تأیید ثبت‌نام منقضی شده است. لطفاً دوباره کد پیامک دریافت کنید.",
    );
  }

  const normalizedPhone = getValidPhone(
    registrationPayload.phone,
  );

  const normalizedEmail = email?.trim().toLowerCase();

  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("آدرس ایمیل معتبر نیست.");
  }

  const existingUser = await User.findOne({
    phone: normalizedPhone,
  });

  if (existingUser) {
    throw new Error("این شماره قبلاً ثبت شده است.");
  }

  const user = await User.create({
    name: normalizedName,
    phone: normalizedPhone,
    email: normalizedEmail || undefined,
    role: "USER",
    isActive: true,
  });

  const token = generateToken({
    userId: user._id.toString(),
    role: user.role,
  });

  return {
    token,
    user,
  };
}

// Admin login with phone and password
export async function adminLogin(
  phone: string,
  password: string,
) {
  const normalizedPhone = getValidPhone(phone);

  const user = await User.findOne({
    phone: normalizedPhone,
  }).select("+password");

  console.log("ADMIN LOGIN CHECK:", {
    phone: normalizedPhone,
    userFound: !!user,
    hasPassword: !!user?.password,
    role: user?.role,
    isActive: user?.isActive,
  });

  if (!user || !user.password) {
    throw new Error("شماره موبایل یا رمز عبور اشتباه است");
  }

  if (!user.isActive) {
    throw new Error("حساب کاربری غیرفعال است");
  }

  if (user.role !== "ADMIN") {
    throw new Error("اجازه ورود به پنل مدیریت را ندارید");
  }

  const passwordIsValid = await bcrypt.compare(
    password,
    user.password,
  );

  console.log("PASSWORD MATCH:", passwordIsValid);

  if (!passwordIsValid) {
    throw new Error("شماره موبایل یا رمز عبور اشتباه است");
  }

  const token = generateToken({
    userId: user._id.toString(),
    role: user.role,
  });

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
    },
  };
}
