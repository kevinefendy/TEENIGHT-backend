
import { z } from "zod";

export const createOrderSchema = z.object({
  shipping_address: z
    .string()
    .trim()
    .min(10, "Alamat pengiriman minimal 10 karakter"),

  items: z
    .array(
      z.object({
        product_variant_id: z.coerce
          .number()
          .int()
          .positive("ID varian tidak valid"),

        quantity: z.coerce
          .number()
          .int()
          .positive("Jumlah produk minimal 1"),
      })
    )
    .min(1, "Pesanan minimal memiliki satu produk"),
});

export type CreateOrderInput = z.infer<
  typeof createOrderSchema
>;
