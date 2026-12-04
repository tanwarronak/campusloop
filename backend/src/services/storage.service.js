import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ensureCloudinaryConfigured = () => {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new AppError('Cloudinary is not configured.', 503, 'STORAGE_NOT_CONFIGURED');
  }
};

export const createImageUploadSignature = ({ contentType, size }) => {
  if (!ALLOWED_IMAGE_TYPES.includes(contentType)) {
    throw new AppError('Only JPEG, PNG, and WebP images are allowed.', 400, 'INVALID_IMAGE_TYPE');
  }
  if (!Number.isInteger(size) || size <= 0 || size > MAX_IMAGE_SIZE) {
    throw new AppError('Images must be between 1 byte and 5 MB.', 400, 'INVALID_IMAGE_SIZE');
  }

  ensureCloudinaryConfigured();

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'campusloop/listings';
  const publicId = crypto.randomUUID();
  const signedParams = { folder, public_id: publicId, timestamp };
  const signature = cloudinary.utils.api_sign_request(signedParams, env.CLOUDINARY_API_SECRET);

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    uploadParams: {
      ...signedParams,
      api_key: env.CLOUDINARY_API_KEY,
      signature
    }
  };
};