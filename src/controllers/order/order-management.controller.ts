
import { Request, Response } from "express";
import { pool } from "../../config/db";

export const updateOrderStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const { status, tracking_number } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: "ID pesanan tidak valid" });
      return;
    }

    if (!["shipped", "completed"].includes(status)) {
      res.status(400).json({ success: false, message: "Status tidak valid" });
      return;
    }

    const { rows } = await pool.query(
      "SELECT status, payment_status FROM orders WHERE id = $1",
      [id]
    );

    if (!rows.length) {
      res.status(404).json({ success: false, message: "Pesanan tidak ditemukan" });
      return;
    }

    const order = rows[0];

    if (status === "shipped") {
      if (order.status !== "paid" || order.payment_status !== "paid") {
        res.status(400).json({ success: false, message: "Pesanan belum dibayar" });
        return;
      }

      if (typeof tracking_number !== "string" || !tracking_number.trim()) {
        res.status(400).json({ success: false, message: "Nomor resi wajib diisi" });
        return;
      }
    }

    if (status === "completed" && order.status !== "shipped") {
      res.status(400).json({ success: false, message: "Pesanan belum dikirim" });
      return;
    }

    const result = await pool.query(
      `UPDATE orders
       SET status = $1,
           tracking_number = COALESCE($2, tracking_number),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, order_code, status, payment_status, tracking_number`,
      [status, status === "shipped" ? tracking_number.trim() : null, id]
    );

    res.status(200).json({
      success: true,
      message: "Status pesanan berhasil diperbarui",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memperbarui status pesanan",
    });
  }
};

export const getMyOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query(
      `SELECT
        id, order_code, total_price, shipping_address,
        status, payment_status, payment_method,
        tracking_number, created_at
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user!.id]
    );

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil riwayat pesanan",
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Get my orders error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil riwayat pesanan",
    });
  }
};
