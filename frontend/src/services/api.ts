// =================================================================
// services/api.ts — Shared Axios HTTP Client
//
// Centralizes the backend baseURL and automatically attaches the
// JWT Bearer token from localStorage to every outgoing request.
// =================================================================

import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:3000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach JWT token automatically if the user is logged in
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
