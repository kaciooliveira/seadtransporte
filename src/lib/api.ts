/**
 * ╔══════════════════════════════════════════════════════════════════╗
 * ║         KEST DIGITAL — Soluções Inteligentes                    ║
 * ║   Sistema de Gestão de Logística e Escala de Motoristas         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  Copyright (c) 2025 Raimundo Kácio de Oliveira                  ║
 * ║  Goiânia, Goiás, Brasil — Todos os direitos reservados.         ║
 * ╠══════════════════════════════════════════════════════════════════╣
 * ║  É proibida a reprodução, cópia, distribuição ou uso comercial  ║
 * ║  deste software sem autorização expressa por escrito do autor.  ║
 * ║  Registro de Software — INPI/Brasil                             ║
 * ╚══════════════════════════════════════════════════════════════════╝
 */
const API_URL = '/api';

const handleUnauthorized = () => {
  localStorage.removeItem('token');
  if (!window.location.pathname.includes('/login')) {
    window.location.href = '/login';
  }
};

export const api = {
  async get(endpoint: string, useAuth = true) {
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, { headers });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async post(endpoint: string, data: any, useAuth = true) {
    const token = localStorage.getItem('token');
    const isFormData = data instanceof FormData;
    const headers: HeadersInit = isFormData ? {} : { 'Content-Type': 'application/json' };
    
    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: isFormData ? data : JSON.stringify(data)
    });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async put(endpoint: string, data: any, useAuth = true) {
    const token = localStorage.getItem('token');
    const isFormData = data instanceof FormData;
    const headers: HeadersInit = isFormData ? {} : { 'Content-Type': 'application/json' };

    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'PUT',
      headers,
      body: isFormData ? data : JSON.stringify(data)
    });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async patch(endpoint: string, data?: any, useAuth = true) {
    const token = localStorage.getItem('token');
    const isFormData = data instanceof FormData;
    const headers: HeadersInit = isFormData ? {} : { 'Content-Type': 'application/json' };

    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'PATCH',
      headers,
      body: isFormData ? data : (data ? JSON.stringify(data) : undefined)
    });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async delete(endpoint: string, useAuth = true) {
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'DELETE',
      headers
    });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async download(endpoint: string, useAuth = true) {
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (useAuth && token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers
    });
    if (res.status === 401) handleUnauthorized();
    if (!res.ok) throw new Error(await res.text());
    return res.blob();
  }
};
