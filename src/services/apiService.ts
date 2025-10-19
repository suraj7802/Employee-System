import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

class ApiService {
  private api = axios.create({
    baseURL: API_URL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  constructor() {
    // Request interceptor to add token to headers
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor to handle token expiration
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // Employee endpoints
  async getEmployees(params?: any) {
    const response = await this.api.get('/employees', { params });
    return response.data;
  }

  async getEmployee(id: string) {
    const response = await this.api.get(`/employees/${id}`);
    return response.data;
  }

  async createEmployee(data: any) {
    const response = await this.api.post('/employees', data);
    return response.data;
  }

  async updateEmployee(id: string, data: any) {
    const response = await this.api.put(`/employees/${id}`, data);
    return response.data;
  }

  async deleteEmployee(id: string) {
    const response = await this.api.delete(`/employees/${id}`);
    return response.data;
  }

  async getEmployeeStats() {
    const response = await this.api.get('/employees/stats');
    return response.data;
  }

  // Attendance endpoints
  async clockIn() {
    const response = await this.api.post('/attendance/clock-in');
    return response.data;
  }

  async clockOut() {
    const response = await this.api.put('/attendance/clock-out');
    return response.data;
  }

  async getAttendance(params?: any) {
    const response = await this.api.get('/attendance', { params });
    return response.data;
  }

  async getTodayAttendance() {
    const response = await this.api.get('/attendance/today');
    return response.data;
  }

  async updateAttendance(id: string, data: any) {
    const response = await this.api.put(`/attendance/${id}`, data);
    return response.data;
  }

  async getAttendanceStats(params?: any) {
    const response = await this.api.get('/attendance/stats', { params });
    return response.data;
  }

  // Leave endpoints
  async getLeaves(params?: any) {
    const response = await this.api.get('/leaves', { params });
    return response.data;
  }

  async getLeave(id: string) {
    const response = await this.api.get(`/leaves/${id}`);
    return response.data;
  }

  async applyLeave(data: FormData) {
    const response = await this.api.post('/leaves', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async updateLeaveStatus(id: string, data: any) {
    const response = await this.api.put(`/leaves/${id}`, data);
    return response.data;
  }

  async deleteLeave(id: string) {
    const response = await this.api.delete(`/leaves/${id}`);
    return response.data;
  }

  async getLeaveBalance(params?: any) {
    const response = await this.api.get('/leaves/balance', { params });
    return response.data;
  }

  async getLeaveStats(params?: any) {
    const response = await this.api.get('/leaves/stats', { params });
    return response.data;
  }

  // Overtime endpoints
  async getOvertime(params?: any) {
    const response = await this.api.get('/overtime', { params });
    return response.data;
  }

  async getOvertimeRequest(id: string) {
    const response = await this.api.get(`/overtime/${id}`);
    return response.data;
  }

  async requestOvertime(data: any) {
    const response = await this.api.post('/overtime', data);
    return response.data;
  }

  async updateOvertimeStatus(id: string, data: any) {
    const response = await this.api.put(`/overtime/${id}`, data);
    return response.data;
  }

  async deleteOvertime(id: string) {
    const response = await this.api.delete(`/overtime/${id}`);
    return response.data;
  }

  async getOvertimeStats(params?: any) {
    const response = await this.api.get('/overtime/stats', { params });
    return response.data;
  }

  // Salary endpoints
  async getSalaries(params?: any) {
    const response = await this.api.get('/salary', { params });
    return response.data;
  }

  async getSalary(id: string) {
    const response = await this.api.get(`/salary/${id}`);
    return response.data;
  }

  async generateSalary(data: any) {
    const response = await this.api.post('/salary', data);
    return response.data;
  }

  async updateSalary(id: string, data: any) {
    const response = await this.api.put(`/salary/${id}`, data);
    return response.data;
  }

  async deleteSalary(id: string) {
    const response = await this.api.delete(`/salary/${id}`);
    return response.data;
  }

  async getSalarySlip(id: string) {
    const response = await this.api.get(`/salary/${id}/slip`);
    return response.data;
  }

  async getSalaryStats(params?: any) {
    const response = await this.api.get('/salary/stats', { params });
    return response.data;
  }
}

export const apiService = new ApiService();