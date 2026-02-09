/**
 * API Client
 *
 * Provides:
 * - Axios client configured with api.config.ts
 * - Generic request wrapper with strong typing
 * - mobileApi service methods
 */

import axios, { AxiosRequestConfig, AxiosResponse } from "axios";
import { API_CONFIG, DEFAULT_TIMEOUT, DEFAULT_HEADERS } from "../config/api.config";

// -------------------- Axios client --------------------
const apiClient = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: DEFAULT_TIMEOUT,
  headers: DEFAULT_HEADERS,
});

// -------------------- Generic request wrapper --------------------
export const apiRequest = async <T = any>(
  options: AxiosRequestConfig
): Promise<AxiosResponse<T>> => {
  return apiClient.request<T>(options);
};

// -------------------- Mobile API wrapper --------------------
export const mobileApi = {
  uploadAndStartScan: async (formData: FormData) => {
    return apiClient.post("/scan", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  getScanStatus: async (scanId: string) => {
    return apiClient.get(`/scan/${scanId}/status`);
  },

  getScanResult: async (scanId: string) => {
    return apiClient.get(`/scan/${scanId}/result`);
  },

  cancelScan: async (scanId: string) => {
    return apiClient.post(`/scan/${scanId}/cancel`);
  },

  deleteScan: async (scanId: string) => {
    return apiClient.delete(`/scan/${scanId}`);
  },

  getScanList: async () => {
    return apiClient.get("/scans");
  },

  getHealth: async () => {
    return apiClient.get("/health");
  },

  recoverScan: async (scanId: string) => {
    return apiClient.get(`/scan/recover/${scanId}`);
  },

  getScanDetailsById: async (id: string) => {
    return apiClient.get(`/scan/${id}`);
  },

  // Generic passthroughs (in case you need raw requests)
  get: async (url: string) => {
    return apiClient.get(url);
  },
  post: async (url: string, data?: any) => {
    return apiClient.post(url, data);
  },
};
