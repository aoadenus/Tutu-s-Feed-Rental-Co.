const axios = require('axios');

function createApi(baseURL, apiKey) {
  if (!baseURL) throw new Error('API_BASE_URL is required');
  const headers = { Accept: 'application/json' };
  if (apiKey) headers['X-API-Key'] = apiKey;
  return axios.create({
    baseURL: baseURL.replace(/\/$/, ''),
    timeout: 8000,
    headers
  });
}

function safeError(error) {
  const status = error.response && error.response.status;
  const message = error.response && error.response.data && error.response.data.error;
  if (status === 404) return { status: 404, message: 'This record no longer exists.' };
  if (status === 409) return { status: 409, message: 'This record or its stock changed. Reload it and review your changes.' };
  if (status === 400) {
    if (typeof message === 'string' && /insufficient equipment stock/i.test(message)) {
      return { status, message: 'There is not enough equipment available for this change.' };
    }
    if (typeof message === 'string' && /return|rental/i.test(message)) {
      return { status, message: 'This change would make returns exceed the quantity rented.' };
    }
    if (typeof message === 'string' && /relationship/i.test(message)) {
      return { status, message: 'This record is linked to other records and cannot be changed or deleted.' };
    }
    return { status, message: 'Please check the form and try again.' };
  }
  return {
    status: 503,
    message: 'The service is unavailable. If you submitted a change, check the current records before trying again.'
  };
}

module.exports = { createApi, safeError };
