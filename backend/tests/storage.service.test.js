import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  env: {
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: 'test-api-key',
    CLOUDINARY_API_SECRET: 'test-api-secret'
  }
}));

import { v2 as cloudinary } from 'cloudinary';
import { createImageUploadSignature } from '../src/services/storage.service.js';

describe('Cloudinary image upload signatures', () => {
  it('signs a unique image upload with server-only credentials', () => {
    const result = createImageUploadSignature({ contentType: 'image/png', size: 1024 });
    const { api_key: apiKey, signature, ...signedParams } = result.uploadParams;

    expect(result.uploadUrl).toBe('https://api.cloudinary.com/v1_1/test-cloud/image/upload');
    expect(apiKey).toBe('test-api-key');
    expect(signedParams.folder).toBe('campusloop/listings');
    expect(signedParams.public_id).toMatch(/^[\da-f-]{36}$/);
    expect(signedParams.timestamp).toEqual(expect.any(Number));
    expect(signature).toBe(cloudinary.utils.api_sign_request(signedParams, 'test-api-secret'));
  });
});
