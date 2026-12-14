
import mongoose from "mongoose";
import Cart from "../models/cart.model";
import Product from "../models/product.model";
import Order, { IShippingAddress } from "../models/order.model";

function validateAddress(address: IShippingAddress) {
  if (
    !address ||
    !address.name?.trim() ||
    !/^09\d{9}$/.test(address.phone?.trim() || "") ||
    !address.province?.trim() ||
    !address.city?.trim() ||
    !address.address?.trim() ||
    !/^\d{10}$/.test(address.postalCode?.trim() || "")
  ) {
    throw new Error("INVALID_SHIPPING_ADDRESS");
  }
}

function getShippingPrice() {
  const value = Number(process.env.SHIPPING_PRICE ?? 0);

  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("INVALID_SHIPPING_PRICE");
  }

  return value;
}

export async function createCodOrder(
  userId: string,
  shippingAddress: IShippingAddress,
) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error("INVALID_USER_ID");
  }

  validateAddress(shippingAddress);

  const cart = await Cart.findOne({ user: userId });

  if (!cart || !cart.items.length) {
    throw new Error("CART_EMPTY");
  }

  const orderItems = [];
  let subtotal = 0;

  for (const cartItem of cart.items) {
    const product = await Product.findOne({
      _id: cartItem.product,
      isActive: true,
    });

    if (!product) {
      throw new Error("PRODUCT_NOT_FOUND");
    }

    const variant = product.variants?.find(
      (item: any) =>
        item._id?.toString() === cartItem.variant.toString() &&
        item.isActive !== false,
    );

    if (!variant) {
      throw new Error("VARIANT_NOT_FOUND");
    }

    if (
      !Number.isInteger(cartItem.quantity) ||
      cartItem.quantity < 1 ||
      variant.stock < cartItem.quantity
    ) {
      throw new Error("INSUFFICIENT_STOCK");
    }

    const price = Number(variant.price);

    if (!Number.isSafeInteger(price) || price < 0) {
      throw new Error("INVALID_PRODUCT_PRICE");
    }

    const lineTotal = price * cartItem.quantity;

    if (!Number.isSafeInteger(lineTotal)) {
      throw new Error("INVALID_ORDER_AMOUNT");
    }

    subtotal += lineTotal;

    orderItems.push({
      product: product._id,
      name: product.name,
      image: product.images?.[0]?.url || "",
      variantId: variant._id?.toString(),
      color: variant.color || "",
      size: variant.size || "",
      sku: variant.sku || "",
      quantity: cartItem.quantity,
      price,
    });
  }

  const shipping = getShippingPrice();
  const discount = 0;
  const total = subtotal - discount + shipping;

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error("INVALID_ORDER_AMOUNT");
  }

  const order = await Order.create({
    user: userId,
    items: orderItems,
    shippingAddress: {
      name: shippingAddress.name.trim(),
      phone: shippingAddress.phone.trim(),
      province: shippingAddress.province.trim(),
      city: shippingAddress.city.trim(),
      address: shippingAddress.address.trim(),
      postalCode: shippingAddress.postalCode.trim(),
    },
    subtotal,
    discount,
    shipping,
    total,
    status: "PENDING",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
  });

  // سبد فقط بعد از ذخیره موفق سفارش خالی می‌شود.
  await Cart.updateOne(
    { _id: cart._id },
    { $set: { items: [] } },
  );

  return order;
}

export async function getUserOrders(userId: string) {
  return Order.find({ user: userId }).sort({ createdAt: -1 }).lean();
}

export async function getUserOrderById(userId: string, orderId: string) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new Error("INVALID_ORDER_ID");
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  }).lean();

  if (!order) throw new Error("ORDER_NOT_FOUND");

  return order;
}

export async function cancelUserOrder(userId: string, orderId: string) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new Error("INVALID_ORDER_ID");
  }

  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      user: userId,
      status: "PENDING",
      paymentStatus: "PENDING",
      paymentMethod: "COD",
    },
    { $set: { status: "CANCELLED" } },
    { new: true },
  );

  if (!order) throw new Error("ORDER_CANNOT_BE_CANCELLED");

  return order;
}
