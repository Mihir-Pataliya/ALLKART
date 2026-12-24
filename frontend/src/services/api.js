import axios from "axios";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

const client = axios.create({ baseURL: API_URL });

export async function api(path, { token, body, ...options } = {}) {
  try {
    const response = await client.request({
      url: path,
      ...options,
      data: body,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.message || error.message || "The request failed.");
  }
}

export { API_URL };
