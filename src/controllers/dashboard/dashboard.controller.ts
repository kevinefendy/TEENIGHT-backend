
import { Request, Response } from "express";
import { pool } from "../../config/db";

export const getDashboardStats = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*)::int AS total_orders,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
        COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS paid_orders,
        COUNT(*) FILTER (WHERE status = 'shipped')::int AS shipped_orders,
        COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_orders,
        COALESCE(
          SUM(total_price) FILTER (WHERE payment_status = 'paid'),
          0
        ) AS total_sales
      FROM orders
    `);

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil statistik dashboard",
      data: rows[0],
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil statistik dashboard",
    });
  }

  
};

export const getRecentOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query(`
      SELECT
        o.id,
        o.order_code,
        u.name AS customer_name,
        o.total_price,
        o.status,
        o.payment_status,
        o.created_at
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil pesanan terbaru",
      total: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Recent orders error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil pesanan terbaru",
    });
  }
};

export const getProductSummary = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query(`
      SELECT
        COUNT(*)::int AS total_products,
        COUNT(*) FILTER (
          WHERE order_type = 'ready_stock'
        )::int AS ready_stock_products,
        COUNT(*) FILTER (
          WHERE order_type = 'pre_order'
        )::int AS pre_order_products,
        (
          SELECT COUNT(*)::int
          FROM product_variants
        ) AS total_variants
      FROM products
    `);

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil ringkasan produk",
      data: rows[0],
    });
  } catch (error) {
    console.error("Product summary error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal mengambil ringkasan produk",
    });
  }
};
