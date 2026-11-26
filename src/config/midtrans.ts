
const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY;

if (!MIDTRANS_SERVER_KEY) {
  throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi");
}

export const MIDTRANS_URL =
  process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

export const MIDTRANS_API_BASE_URL =
  process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";

export const MIDTRANS_AUTH =
  "Basic " +
  Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64");
