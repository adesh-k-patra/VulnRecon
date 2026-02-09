/* eslint-disable @typescript-eslint/no-unused-vars */
import { AxiosInstance } from "axios";
import { Store } from "@reduxjs/toolkit";

export default function setupAxios(axios: AxiosInstance, store: Store) {
  axios.interceptors.request.use(
    (config) => {
      const state = store.getState();
      // Add any auth headers or other request configuration here if needed
      return config;
    },
    (err) => Promise.reject(err)
  );

  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      // Handle response errors here (e.g., 401, 403, etc.)
      return Promise.reject(error);
    }
  );
}