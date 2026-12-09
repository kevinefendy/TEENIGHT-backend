import cloudinary from "../config/cloudinary";
import type { UploadApiResponse } from "cloudinary";

// Upload dari memory buffer (hasil multer.memoryStorage),
// sehingga tidak membutuhkan file sementara di disk.
export const uploadToCloudinary = async (file: Express.Multer.File) => {
  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "teenight/products",
        resource_type: "image",
      },
      (error, uploadResult) => {
        if (error) {
          reject(error);
          return;
        }

        if (!uploadResult) {
          reject(new Error("Upload ke Cloudinary tidak mengembalikan hasil"));
          return;
        }

        resolve(uploadResult);
      }
    );

    stream.end(file.buffer);
  });

  return {
    image_url: result.secure_url,
    public_id: result.public_id,
  };
};

export const deleteFromCloudinary = async (publicId: string) => {
  const result = await cloudinary.uploader.destroy(publicId);

  return result;
};
