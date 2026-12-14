import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

import Product from "../models/product.model";
import Category from "../models/category.model";
import User from "../models/user.model";
import Order from "../models/order.model";

export async function getAdminDashboard(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const [productsCount, categoriesCount, usersCount, recentProducts] =
      await Promise.all([
        Product.countDocuments(),
        Category.countDocuments(),
        User.countDocuments(),
        Product.find()
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name slug price images isActive createdAt")
          .lean(),
      ]);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          products: productsCount,
          categories: categoriesCount,
          users: usersCount,
        },
        recentProducts,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminOrders(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find()
        .populate("user", "name phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminOrderById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "شناسه سفارش نامعتبر است.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "شناسه سفارش نامعتبر است.",
      });
    }

    const order = await Order.findById(id)
      .populate("user", "name phone email")
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "سفارش موردنظر پیدا نشد.",
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    next(error);
  }
}


export async function updateAdminOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params.id;

    if (
      typeof id !== "string" ||
      !mongoose.Types.ObjectId.isValid(id)
    ) {
      return res.status(400).json({
        success: false,
        message: "شناسه سفارش نامعتبر است.",
      });
    }

    const { status } = req.body;

    const allowedStatuses = [
      "PENDING",
      "PAID",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "وضعیت انتخاب‌شده معتبر نیست.",
      });
    }

    const order = await Order.findByIdAndUpdate(
      id,
      { $set: { status } },
      {
        new: true,
        runValidators: true,
      },
    )
      .populate("user", "name phone email")
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "سفارش موردنظر پیدا نشد.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "وضعیت سفارش با موفقیت تغییر کرد.",
      order,
    });
  } catch (error) {
    next(error);
  }
}

