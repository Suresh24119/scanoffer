export function extractErrorMessage(error: any, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;

  const responseData = error?.response?.data;
  if (responseData) {
    if (typeof responseData.error === 'string' && responseData.error.trim()) {
      return responseData.error;
    }
    if (typeof responseData.message === 'string' && responseData.message.trim()) {
      return responseData.message;
    }
  }

  if (error?.code === 'ECONNABORTED' || error?.message === 'Network Error') {
    return 'Unable to reach the server. Please check your Wi-Fi connection and ensure the API is running.';
  }

  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message;
  }

  return fallback;
}
