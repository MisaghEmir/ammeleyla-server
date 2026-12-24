
import { Request, Response } from "express";

import {
  sendCodeSchema,
  verifyCodeSchema,
  completeProfileSchema,
} from "../validators/auth.validators";

import {
  sendLoginCode,
  verifyLoginCode,
  createUserProfile,
  adminLogin as adminLoginService,
} from "../services/auth.service";

import User from "../models/user.model";
import { AuthRequest } from "../middlewares/auth.middleware";

export async function sendCode(req: Request, res: Response) {
  try {
    const result = sendCodeSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.error.issues[0]?.message,
      });
    }

    const response = await sendLoginCode(result.data.phone);

    return res.status(200).json(response);
  } catch (error) {
    console.error("SEND OTP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "خطا در ارسال کد",
    });
  }
}

export async function verifyCode(req: Request, res: Response) {
  try {
    const result = verifyCodeSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.error.issues[0]?.message,
      });
    }

    const { phone, code } = result.data;

    const response = await verifyLoginCode(phone, code);

    return res.status(200).json({
      success: true,
      ...response,
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "خطا در تأیید کد",
    });
  }
}

// Complete customer registration
export async function completeProfile(req: Request, res: Response) {
  try {
    const result = completeProfileSchema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.error.issues[0]?.message,
      });
    }

    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "تأیید شماره موبایل الزامی است.",
      });
    }

    const verificationToken = authorization.slice(7).trim();

    if (!verificationToken) {
      return res.status(401).json({
        success: false,
        message: "توکن تأیید شماره موبایل ارسال نشده است.",
      });
    }

    const { name, email } = result.data;

    const response = await createUserProfile(
      verificationToken,
      name,
      email,
    );

    return res.status(201).json({
      success: true,
      ...response,
    });
  } catch (error) {
    console.error("COMPLETE PROFILE ERROR:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "خطا در ساخت حساب",
    });
  }
}

// Admin login with phone and password
export async function adminLogin(req: Request, res: Response) {
  try {
    const phone =
      typeof req.body?.phone === "string"
        ? req.body.phone.trim()
        : "";

    const password =
      typeof req.body?.password === "string"
        ? req.body.password
        : "";

    if (!/^09\d{9}$/.test(phone) || !password) {
      return res.status(400).json({
        success: false,
        message: "شماره موبایل یا رمز عبور معتبر نیست",
      });
    }

    const result = await adminLoginService(phone, password);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);

    const message = error instanceof Error ? error.message : "";

    if (
      message === "حساب کاربری غیرفعال است" ||
      message === "اجازه ورود به پنل مدیریت را ندارید"
    ) {
      return res.status(403).json({
        success: false,
        message,
      });
    }

    if (message === "شماره موبایل یا رمز عبور اشتباه است") {
      return res.status(401).json({
        success: false,
        message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "خطای داخلی هنگام ورود به پنل مدیریت",
    });
  }
}

export async function getCurrentAdmin(
  req: AuthRequest,
  res: Response,
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    const user = await User.findById(req.user.userId)
      .select("_id name phone email role isActive");

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "حساب کاربری معتبر یا فعال نیست",
      });
    }

    if (user.role !== "ADMIN" || req.user.role !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "دسترسی غیرمجاز",
      });
    }

    return res.status(200).json({
      success: true,
      user: {
        _id: user._id.toString(),
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Get current admin failed:", error);

    return res.status(500).json({
      success: false,
      message: "بررسی حساب کاربری انجام نشد",
    });
  }
}

export async function updateProfile(
  req: AuthRequest,
  res: Response,
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "برای ویرایش پروفایل ابتدا وارد حساب شوید.",
      });
    }

    const name =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : "";

    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!name || name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "نام باید حداقل ۲ و حداکثر ۱۰۰ کاراکتر باشد.",
      });
    }

    if (
      email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "آدرس ایمیل معتبر نیست.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: "حساب کاربری پیدا نشد یا غیرفعال است.",
      });
    }

    if (email) {
      const existingEmail = await User.findOne({
        email,
        _id: { $ne: user._id },
      });

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "این ایمیل قبلاً برای حساب دیگری ثبت شده است.",
        });
      }
    }

    user.name = name;
    user.email = email || undefined;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "اطلاعات حساب با موفقیت به‌روزرسانی شد.",
      user: {
        _id: user._id.toString(),
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("UPDATE PROFILE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "به‌روزرسانی اطلاعات حساب انجام نشد.",
    });
  }
}

export async function updateCurrentProfile(
  req: AuthRequest,
  res: Response,
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    const name =
      typeof req.body?.name === "string"
        ? req.body.name.trim()
        : "";

    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "نام باید بین ۲ تا ۱۰۰ کاراکتر باشد.",
      });
    }

    if (
      email &&
      (email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    ) {
      return res.status(400).json({
        success: false,
        message: "آدرس ایمیل معتبر نیست.",
      });
    }

    const user = await User.findById(req.user.userId);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: "حساب کاربری پیدا نشد یا غیرفعال است.",
      });
    }

    if (email) {
      const existingUser = await User.findOne({
        email,
        _id: { $ne: user._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "این ایمیل قبلاً برای حساب دیگری ثبت شده است.",
        });
      }
    }

    user.name = name;
    user.email = email;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "اطلاعات حساب با موفقیت به‌روزرسانی شد.",
      user: {
        _id: user._id.toString(),
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("UPDATE PROFILE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "به‌روزرسانی اطلاعات حساب انجام نشد.",
    });
  }
}