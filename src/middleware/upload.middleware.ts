
import multer from "multer";
import path from "path";
import fs from "fs";

const uploadDir = path.join(process.cwd(), "uploads");

// Buat folder uploads jika belum tersedia
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(
      Math.random() * 1e9
    )}`;

    cb(null, `${uniqueName}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  // Daftar mimetype yang diizinkan
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

  // Cek berdasarkan mimetype terlebih dahulu
  const isAllowedMimetype = allowedTypes.includes(file.mimetype);

  // Ekstensi file yang diizinkan (lowercase untuk perbandingan)
  const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  const isAllowedExtension = allowedExtensions.includes(fileExtension);

  // Izinkan jika mimetype atau ekstensi valid
  if (isAllowedMimetype || isAllowedExtension) {
    cb(null, true);
  } else {
    cb(new Error("Format file harus JPG, PNG, WEBP, atau GIF"));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});
