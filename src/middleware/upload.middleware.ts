
import multer from "multer";
import path from "path";

// File disimpan di memory buffer (bukan disk).
// Vercel hanya menyediakan filesystem read-only, jadi folder uploads/
// tidak bisa dibuat di sana. File langsung diupload ke Cloudinary
// dari buffer tanpa pernah disimpan ke disk.
const storage = multer.memoryStorage();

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
