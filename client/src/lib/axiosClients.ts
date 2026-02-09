import axios from "axios";

// Base API client
export const apiClient = axios.create({
  baseURL: `${import.meta.env.VITE_BACKEND_URL}/api/v1`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

// For backward compatibility
export const easmClient = apiClient;
export const dastClient = apiClient;


