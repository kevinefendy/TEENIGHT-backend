
import { Request, Response } from "express";
import { randomUUID } from "crypto";
import { PoolClient } from "pg";
import { pool } from "../../config/db";
import { createOrderSchema } from "../../validations/order/order.validation";

export const createOrder = async (
  req: Request,
  res: Response
): Promise<void> => {
  let client: PoolClient | undefined;

  try {
    const validation = createOrderSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Data pesanan tidak valid",
        errors: validation.error.flatten().fieldErrors,
      });
      return;
    }

    if (!req.user || req.user.role !== "customer") {
      res.status(403).json({
        success: false,
        message: "Akses hanya untuk customer",
      });
      return;
    }

    const userId = req.user.id;
    const { shipping_address, items } = validation.data;

    client = await pool.connect();
    await client.query("BEGIN");

    // Gabungkan variant ID yang sama
    const quantities = new Map<number, number>();

    for (const item of items) {
      const current = quantities.get(item.product_variant_id) ?? 0;

      quantities.set(
        item.product_variant_id,
        current + item.quantity
      );
    }

    const variantIds = Array.from(quantities.keys());

    // Ambil data produk dan kunci stok
    const result = await client.query(
      `
      SELECT
        pv.id AS product_variant_id,
        pv.product_id,
        pv.size,
        pv.stock,
        p.name AS product_name,
        p.price,
        p.order_type,
        p.po_duration_days
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      WHERE pv.id = ANY($1::int[])
      ORDER BY pv.id
      FOR UPDATE OF pv
      `,
      [variantIds]
    );

    if (result.rows.length !== variantIds.length) {
      await client.query("ROLLBACK");

      res.status(404).json({
        success: false,
        message: "Salah satu varian produk tidak ditemukan",
      });
      return;
    }

    // Periksa stok
    for (const variant of result.rows) {
      const quantity = quantities.get(variant.product_variant_id)!;

      if (variant.stock < quantity) {
        await client.query("ROLLBACK");

        res.status(400).json({
          success: false,
          message: `Stok produk ${variant.product_name} ukuran ${variant.size} tidak mencukupi`,
        });
        return;
      }
    }

    // Hitung total harga
    let totalPrice = 0;

    for (const variant of result.rows) {
      const quantity = quantities.get(variant.product_variant_id)!;
      totalPrice += Number(variant.price) * quantity;
    }

    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
      throw new Error("Total harga pesanan tidak valid");
    }

    const orderCode = `TN-${randomUUID()}`;

    // Simpan pesanan
    const orderResult = await client.query(
      `
      INSERT INTO orders (
        order_code,
        user_id,
        total_price,
        shipping_address,
        status,
        payment_status
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        id,
        order_code,
        total_price,
        shipping_address,
        status,
        payment_status,
        created_at
      `,
      [
        orderCode,
        userId,
        totalPrice,
        shipping_address,
        "pending",
        "pending",
      ]
    );

    const order = orderResult.rows[0];

    // Simpan detail pesanan
    for (const variant of result.rows) {
      const quantity = quantities.get(variant.product_variant_id)!;

      await client.query(
        `
        INSERT INTO order_items (
          order_id,
          product_variant_id,
          quantity,
          price_at_purchase,
          product_name,
          size,
          order_type,
          po_duration_days
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
          order.id,
          variant.product_variant_id,
          quantity,
          variant.price,
          variant.product_name,
          variant.size,
          variant.order_type,
          variant.po_duration_days,
        ]
      );
    }

    // Kurangi stok
    for (const variant of result.rows) {
      const quantity = quantities.get(variant.product_variant_id)!;

      const stockResult = await client.query(
        `
        UPDATE product_variants
        SET stock = stock - $1
        WHERE id = $2 AND stock >= $1
        RETURNING id
        `,
        [quantity, variant.product_variant_id]
      );

      if (stockResult.rowCount !== 1) {
        throw new Error("Gagal memperbarui stok produk");
      }
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Pesanan berhasil dibuat",
      data: {
        order,
        items: result.rows.map((variant) => {
          const quantity = quantities.get(variant.product_variant_id)!;

          return {
            product_variant_id: variant.product_variant_id,
            product_name: variant.product_name,
            size: variant.size,
            quantity,
            price: variant.price,
            subtotal: Number(variant.price) * quantity,
            order_type: variant.order_type,
            po_duration_days: variant.po_duration_days,
          };
        }),
        total_price: totalPrice,
      },
    });
  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("Create order error:", error);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server",
    });
  } finally {
    client?.release();
  }
};

// GET ALL ORDERS - ADMIN & KASIR
export const getAllOrders = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const result = await pool.query(`
      SELECT
        o.id,
        o.order_code,
        o.user_id,
        u.name,
        u.email,
        o.total_price,
        o.shipping_address,
        o.status,
        o.payment_status,
        o.payment_method,
        o.tracking_number,
        o.created_at
      FROM orders o
      JOIN users u ON u.id = o.user_id
      ORDER BY o.created_at DESC
    `);

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil semua pesanan",
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get all orders error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil data pesanan",
    });
  }
};

export const getOrderDetail = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({
        success: false,
        message: "ID pesanan tidak valid",
      });
      return;
    }

    const orderResult = await pool.query(
      `
      SELECT
        o.id,
        o.order_code,
        o.user_id,
        u.name,
        u.email,
        o.total_price,
        o.shipping_address,
        o.status,
        o.payment_status,
        o.payment_method,
        o.payment_proof_url,
        o.tracking_number,
        o.created_at
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.id = $1
      `,
      [id]
    );

    if (orderResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Pesanan tidak ditemukan",
      });
      return;
    }

    const itemsResult = await pool.query(
      `
      SELECT
        id,
        product_variant_id,
        product_name,
        size,
        order_type,
        po_duration_days,
        quantity,
        price_at_purchase,
        quantity * price_at_purchase AS subtotal
      FROM order_items
      WHERE order_id = $1
      ORDER BY id ASC
      `,
      [id]
    );

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil detail pesanan",
      data: {
        ...orderResult.rows[0],
        items: itemsResult.rows,
      },
    });
  } catch (error) {
    console.error("Get order detail error:", error);

    res.status(500).json({
      success: false,
      message: "Gagal mengambil detail pesanan",
    });
  }
};
