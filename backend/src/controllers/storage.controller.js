import { asyncHandler } from '../utils/asyncHandler.js';
import { createImageUploadSignature } from '../services/storage.service.js';

export const postUploadUrl = asyncHandler(async (req, res) => {
  const data = createImageUploadSignature(req.body);
  res.json({ success: true, message: 'Upload signature created successfully', data });
});