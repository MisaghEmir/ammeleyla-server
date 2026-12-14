import { Response, NextFunction } from "express";
import { AuthRequest } from "../middlewares/auth.middleware";
import {
  createCodOrder,
  getUserOrders,
  getUserOrderById,
  cancelUserOrder,
} from "../services/order.service";

function handleError(error: any, res: Response) {
  const messages: Record<string, { status: number; message: string }> = {
    INVALID_USER_ID: { status: 400, message: "شناسه کاربر نامعتبر است" },
    INVALID_SHIPPING_ADDRESS: {
      status: 400,
      message: "اطلاعات گیرنده یا آدرس معتبر نیست",
    },
    CART_EMPTY: { status: 400, message: "سبد خرید شما خالی است" },
    PRODUCT_NOT_FOUND: {
      status: 404,
      message: "یکی از محصولات دیگر موجود نیست",
    },
    VARIANT_NOT_FOUND: {
      status: 400,
      message: "یکی از تنوع‌های محصول معتبر نیست",
    },
    INSUFFICIENT_STOCK: {
      status: 400,
      message: "موجودی یکی از محصولات کافی نیست",
    },
    INVALID_PRODUCT_PRICE: {
      status: 400,
      message: "قیمت یکی از محصولات معتبر نیست",
    },
    INVALID_ORDER_AMOUNT: { status: 400, message: "مبلغ سفارش معتبر نیست" },
    INVALID_ORDER_ID: { status: 400, message: "شناسه سفارش نامعتبر است" },
    ORDER_NOT_FOUND: { status: 404, message: "سفارش پیدا نشد" },
    ORDER_CANNOT_BE_CANCELLED: {
      status: 400,
      message: "این سفارش قابل لغو نیست",
    },
    INVALID_SHIPPING_PRICE: {
      status: 500,
      message: "هزینه ارسال در سرور معتبر نیست",
    },
  };

  const result = messages[error?.message];

  if (result) {
    return res.status(result.status).json({
      success: false,
      message: result.message,
    });
  }

  console.error("Order controller error:", error);

  return res.status(500).json({
    success: false,
    message: "خطا در پردازش سفارش",
  });
}

export async function createOrderController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "ابتدا وارد حساب کاربری شوید",
      });
    }

    if (req.body?.paymentMethod !== "COD") {
      return res.status(400).json({
        success: false,
        message: "برای پرداخت آنلاین از درگاه پرداخت استفاده کنید",
      });
    }

    const order = await createCodOrder(userId, req.body?.shippingAddress);

    return res.status(201).json({
      success: true,
      message: "سفارش آزمایشی با موفقیت ثبت شد",
      order,
    });
  } catch (error: any) {
    if (error?.message && !error?.status) {
      return handleError(error, res);
    }
    return next(error);
  }
}

export async function getMyOrdersController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const orders = await getUserOrders(req.user!.userId);

    return res.json({ success: true, orders });
  } catch (error) {
    next(error);
  }
}

export async function getMyOrderByIdController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const orderId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const order = await getUserOrderById(req.user!.userId, orderId);

    return res.json({ success: true, order });
  } catch (error: any) {
    return handleError(error, res);
  }
}

export async function cancelMyOrderController(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const orderId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    const order = await cancelUserOrder(req.user!.userId, orderId);

    return res.json({
      success: true,
      message: "سفارش لغو شد",
      order,
    });
  } catch (error: any) {
    return handleError(error, res);
  }
}
