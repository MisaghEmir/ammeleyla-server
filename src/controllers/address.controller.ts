import mongoose from "mongoose";
import type { Response } from "express";

import Address from "../models/address.model";
import User from "../models/user.model";
import type { AuthRequest } from "../middlewares/auth.middleware";

const getUserId = (req: AuthRequest) => req.user?.userId;

const allowedFields = [
  "title",
  "recipientName",
  "phone",
  "province",
  "city",
  "address",
  "postalCode",
  "plaque",
  "unit",
  "description",
] as const;

function getPayload(body: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      payload[field] = body[field];
    }
  }

  return payload;
}

function validateAddress(data: Record<string, unknown>) {
  const requiredFields = [
    "title",
    "recipientName",
    "phone",
    "province",
    "city",
    "address",
    "postalCode",
  ];

  for (const field of requiredFields) {
    if (
      typeof data[field] !== "string" ||
      !(data[field] as string).trim()
    ) {
      return `فیلد ${field} الزامی است`;
    }
  }

  if ((data.recipientName as string).trim().length < 2) {
    return "نام گیرنده باید حداقل دو حرف باشد";
  }

  if ((data.address as string).trim().length < 5) {
    return "نشانی واردشده معتبر نیست";
  }

  return null;
}

// GET /api/addresses
export async function getAddresses(req: AuthRequest, res: Response) {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    const addresses = await Address.find({ user: userId }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    return res.json({
      success: true,
      addresses,
    });
  } catch (error) {
    console.error("Get addresses error:", error);

    return res.status(500).json({
      success: false,
      message: "دریافت آدرس‌ها انجام نشد",
    });
  }
}

// POST /api/addresses
export async function createAddress(req: AuthRequest, res: Response) {
  try {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    const payload = getPayload(req.body);
    const validationError = validateAddress(payload);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const user = await User.findById(userId);

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: "کاربر پیدا نشد",
      });
    }

    const count = await Address.countDocuments({ user: userId });

    const isDefault = req.body.isDefault === true || count === 0;

    if (isDefault) {
      await Address.updateMany(
        { user: userId },
        { $set: { isDefault: false } },
      );
    }

    const address = await Address.create({
      ...payload,
      user: userId,
      isDefault,
    });

    await User.findByIdAndUpdate(userId, {
      $addToSet: { addresses: address._id },
    });

    return res.status(201).json({
      success: true,
      message: "آدرس با موفقیت ثبت شد",
      address,
    });
  } catch (error) {
    console.error("Create address error:", error);

    return res.status(500).json({
      success: false,
      message: "ثبت آدرس انجام نشد",
    });
  }
}

// PATCH /api/addresses/:id
export async function updateAddress(req: AuthRequest, res: Response) {
  try {
    const userId = getUserId(req);
   const id = String(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "شناسه آدرس معتبر نیست",
      });
    }

    const address = await Address.findOne({
      _id: id,
      user: userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "آدرس پیدا نشد",
      });
    }

    const payload = getPayload(req.body);

    const merged = {
      title: payload.title ?? address.title,
      recipientName: payload.recipientName ?? address.recipientName,
      phone: payload.phone ?? address.phone,
      province: payload.province ?? address.province,
      city: payload.city ?? address.city,
      address: payload.address ?? address.address,
      postalCode: payload.postalCode ?? address.postalCode,
    };

    const validationError = validateAddress(merged);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (req.body.isDefault === true) {
      await Address.updateMany(
        {
          user: userId,
          _id: { $ne: id },
        },
        { $set: { isDefault: false } },
      );

      address.isDefault = true;
    }

    Object.assign(address, payload);

    await address.save();

    return res.json({
      success: true,
      message: "آدرس با موفقیت ویرایش شد",
      address,
    });
  } catch (error) {
    console.error("Update address error:", error);

    return res.status(500).json({
      success: false,
      message: "ویرایش آدرس انجام نشد",
    });
  }
}

// PATCH /api/addresses/:id/default
export async function setDefaultAddress(
  req: AuthRequest,
  res: Response,
) {
  try {
    const userId = getUserId(req);
  const id = String(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "شناسه آدرس معتبر نیست",
      });
    }

    const address = await Address.findOne({
      _id: id,
      user: userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "آدرس پیدا نشد",
      });
    }

    await Address.updateMany(
      { user: userId },
      { $set: { isDefault: false } },
    );

    address.isDefault = true;
    await address.save();

    return res.json({
      success: true,
      message: "آدرس پیش‌فرض تغییر کرد",
      address,
    });
  } catch (error) {
    console.error("Set default address error:", error);

    return res.status(500).json({
      success: false,
      message: "تغییر آدرس پیش‌فرض انجام نشد",
    });
  }
}

// DELETE /api/addresses/:id
export async function deleteAddress(req: AuthRequest, res: Response) {
  try {
    const userId = getUserId(req);
   const id = String(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "احراز هویت لازم است",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "شناسه آدرس معتبر نیست",
      });
    }

    const address = await Address.findOne({
      _id: id,
      user: userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "آدرس پیدا نشد",
      });
    }

    const wasDefault = address.isDefault;

    await address.deleteOne();

    await User.findByIdAndUpdate(userId, {
      $pull: { addresses: address._id },
    });

    let newDefault = null;

    if (wasDefault) {
      newDefault = await Address.findOne({
        user: userId,
      }).sort({ createdAt: -1 });

      if (newDefault) {
        newDefault.isDefault = true;
        await newDefault.save();
      }
    }

    return res.json({
      success: true,
      message: "آدرس حذف شد",
      deletedId: id,
      newDefault,
    });
  } catch (error) {
    console.error("Delete address error:", error);

    return res.status(500).json({
      success: false,
      message: "حذف آدرس انجام نشد",
    });
  }
}