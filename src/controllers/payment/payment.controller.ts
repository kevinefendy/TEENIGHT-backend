
import { Request, Response } from "express";
import type { PoolClient } from "pg";
import { pool } from "../../config/db";
import {
  MIDTRANS_URL,
  MIDTRANS_AUTH,
  MIDTRANS_API_BASE_URL,
} from "../../config/midtrans";

// CREATE PAYMENT
export const createOrderPayment = async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.orderId);

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      res.status(400).json({ success: false, message: "ID pesanan tidak valid" });
      return;
    }

    const { rows } = await pool.query(
      `SELECT o.*, u.name, u.email
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.id = $1 AND o.user_id = $2`,
      [orderId, req.user!.id]
    );

    const order = rows[0];

    if (!order) {
      res.status(404).json({ success: false, message: "Pesanan tidak ditemukan" });
      return;
    }

    if (order.payment_status !== "pending") {
      res.status(400).json({ success: false, message: "Pesanan tidak dapat dibayar" });
      return;
    }

    if (order.snap_token && order.snap_redirect_url) {
      res.json({ success: true, message: "Transaksi sudah tersedia", data: order });
      return;
    }

    const { rows: items } = await pool.query(
      `SELECT product_name, size, quantity, price_at_purchase
       FROM order_items WHERE order_id = $1`,
      [orderId]
    );

    if (!items.length) {
      res.status(400).json({ success: false, message: "Detail pesanan kosong" });
      return;
    }

    const itemDetails = items.map((item) => ({
      id: `${orderId}-${item.size}`,
      price: Number(item.price_at_purchase),
      quantity: Number(item.quantity),
      name: `${item.product_name} - ${item.size}`,
    }));

    const total = itemDetails.reduce(
      (sum, item) => sum + item.price * item.quantity, 0
    );

    if (total <= 0 || total !== Number(order.total_price)) {
      res.status(400).json({ success: false, message: "Total pembayaran tidak sesuai" });
      return;
    }

    const response = await fetch(MIDTRANS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: MIDTRANS_AUTH,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: order.order_code,
          gross_amount: total,
        },
        item_details: itemDetails,
        customer_details: {
          first_name: order.name || "Customer",
          email: order.email,
        },
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.token || !result.redirect_url) {
      console.error("Midtrans error:", result);
      res.status(502).json({ success: false, message: "Gagal membuat pembayaran" });
      return;
    }

    await pool.query(
      `UPDATE orders SET snap_token = $1, snap_redirect_url = $2,
       updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
      [result.token, result.redirect_url, orderId]
    );

    res.status(201).json({
      success: true,
      message: "Transaksi pembayaran berhasil dibuat",
      data: {
        order_id: orderId,
        order_code: order.order_code,
        total_price: total,
        snap_token: result.token,
        snap_redirect_url: result.redirect_url,
      },
    });
  } catch (error) {
    console.error("Create payment error:", error);
    res.status(500).json({ success: false, message: "Terjadi kesalahan server" });
  }
};

// CHECK PAYMENT STATUS
export const checkPaymentStatus = async (req: Request, res: Response) => {
  let client: PoolClient | undefined;

  try {
    const orderId = Number(req.params.orderId);

    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      res.status(400).json({ success: false, message: "ID pesanan tidak valid" });
      return;
    }

    const { rows } = await pool.query(
      `SELECT id, order_code, total_price, status, payment_status
       FROM orders WHERE id = $1 AND user_id = $2`,
      [orderId, req.user!.id]
    );

    const order = rows[0];

    if (!order) {
      res.status(404).json({ success: false, message: "Pesanan tidak ditemukan" });
      return;
    }

    if (order.payment_status !== "pending") {
      res.json({ success: true, message: "Status pembayaran sudah final", data: order });
      return;
    }

    const response = await fetch(
      `${MIDTRANS_API_BASE_URL}/v2/${encodeURIComponent(order.order_code)}/status`,
      { headers: { Authorization: MIDTRANS_AUTH } }
    );

    const midtrans = await response.json();

    if (midtrans.status_code === "404") {
    res.status(200).json({
    success: true,
    message: "Transaksi belum memiliki status pembayaran. Silakan lanjutkan pembayaran.",
    payment_status: "pending",
  });
  return;
} 

    

    if (!response.ok) {
      console.error("Midtrans error:", midtrans);
      res.status(502).json({ success: false, message: "Gagal mengecek pembayaran" });
      return;
    }

    const amountMatch =
      Number(midtrans.gross_amount) === Number(order.total_price);

    const orderMatch = midtrans.order_id === order.order_code;

    if (!orderMatch || !amountMatch || !midtrans.transaction_status) {
      console.error("Data transaksi tidak sesuai:", {
        database: {
          order_code: order.order_code,
          total_price: order.total_price,
        },
        midtrans: {
          order_id: midtrans.order_id,
          gross_amount: midtrans.gross_amount,
          transaction_status: midtrans.transaction_status,
        },
      });

      res.status(400).json({ success: false, message: "Data transaksi tidak sesuai" });
      return;
    }

    const status = midtrans.transaction_status;
    const fraud = midtrans.fraud_status;

    let paymentStatus: string;
    let orderStatus: string;

    if (status === "settlement" || (status === "capture" && fraud === "accept")) {
      paymentStatus = "paid";
      orderStatus = "paid";
    } else if (status === "expire") {
      paymentStatus = "expired";
      orderStatus = "cancelled";
    } else if (status === "cancel") {
      paymentStatus = "cancelled";
      orderStatus = "cancelled";
    } else if (status === "deny" || status === "failure" ||
      (status === "capture" && fraud === "deny")) {
      paymentStatus = "failed";
      orderStatus = "cancelled";
    } else {
      res.json({
        success: true,
        message: "Pembayaran masih menunggu",
        data: { order_id: orderId, payment_status: "pending" },
      });
      return;
    }

    client = await pool.connect();
    await client.query("BEGIN");

    const locked = await client.query(
      `SELECT payment_status FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId]
    );

    if (!locked.rows[0] || locked.rows[0].payment_status !== "pending") {
      await client.query("COMMIT");
      res.json({ success: true, message: "Status sudah diperbarui" });
      return;
    }

    await client.query(
      `UPDATE orders SET payment_status = $1, status = $2,
       payment_method = $3, midtrans_transaction_id = $4,
       updated_at = CURRENT_TIMESTAMP WHERE id = $5`,
      [
        paymentStatus,
        orderStatus,
        midtrans.payment_type || null,
        midtrans.transaction_id || null,
        orderId,
      ]
    );

    if (["failed", "expired", "cancelled"].includes(paymentStatus)) {
      await client.query(
        `UPDATE product_variants pv
         SET stock = pv.stock + oi.quantity
         FROM order_items oi
         WHERE oi.product_variant_id = pv.id AND oi.order_id = $1`,
        [orderId]
      );
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Status pembayaran berhasil diperbarui",
      data: {
        order_id: orderId,
        payment_status: paymentStatus,
        order_status: orderStatus,
      },
    });
  } catch (error) {
  console.error("ERROR CHECK PAYMENT:", error);

  res.status(500).json({
    success: false,
    message: "Gagal mengecek pembayaran",
  });
}
};
