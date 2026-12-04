import api from './axios';

export const getListings = async (params) => {
  const response = await api.get('/listings', { params });
  return response.data;
};

export const getListing = async (id) => {
  const response = await api.get(`/listings/${id}`);
  return response.data;
};

export const createListing = async (listing) => {
  const response = await api.post('/listings', listing);
  return response.data;
};

export const uploadListingImage = async (file) => {
  const response = await api.post('/storage/upload-url', {
    contentType: file.type,
    size: file.size
  });
  const formData = new FormData();
  Object.entries(response.data.uploadParams).forEach(([key, value]) => {
    formData.append(key, String(value));
  });
  formData.append('file', file);

  const uploadResponse = await fetch(response.data.uploadUrl, {
    method: 'POST',
    body: formData
  });
  const result = await uploadResponse.json();
  if (!uploadResponse.ok) {
    throw new Error(result.error?.message || `Image upload failed (${uploadResponse.status}).`);
  }
  if (!result.secure_url) {
    throw new Error('Image upload response did not include a secure URL.');
  }
  return result.secure_url;
};