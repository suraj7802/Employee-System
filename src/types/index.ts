export interface User {
  id: string;
  employeeId: string;
  email: string;
  role: 'admin' | 'supervisor' | 'employee';
  profile: {
    firstName: string;
    lastName: string;
    phone?: string;
    avatar?: string;
    dateOfBirth?: Date;
    address?: {
      street?: string;
      city?: string;
      state?: string;
      zipCode?: string;
      country?: string;
    };
  };
  department: string;
  designation: string;
  joiningDate: Date;
  salary?: {
    basic: number;
    allowances: {
      hra: number;
      transport: number;
      medical: number;
      other: number;
    };
    deductions: {
      pf: number;
      esi: number;
      tax: number;
    };
  };
  supervisor?: {
    id: string;
    employeeId: string;
    profile: {
      firstName: string;
      lastName: string;
    };
  };
  isActive: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AttendanceRecord {
  id: string;
  employee: {
    id: string;
    employeeId: string;
    profile: {
      firstName: string;
      lastName: string;
    };
    department: string;
  };
  date: Date;
  clockIn: Date;
  clockOut?: Date;
  breakTime: number;
  totalHours: number;
  overtime: number;
  status: 'present' | 'absent' | 'late' | 'half-day';
  notes?: string;
  approvedBy?: {
    id: string;
    profile: {
      firstName: string;
      lastName: string;
    };
  };
}

export interface LeaveApplication {
  id: string;
  employee: {
    id: string;
    employeeId: string;
    profile: {
      firstName: string;
      lastName: string;
    };
    department: string;
  };
  leaveType: 'sick' | 'casual' | 'annual' | 'maternity' | 'paternity' | 'emergency';
  startDate: Date;
  endDate: Date;
  totalDays: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedDate: Date;
  reviewedBy?: {
    id: string;
    profile: {
      firstName: string;
      lastName: string;
    };
  };
  reviewedDate?: Date;
  reviewComments?: string;
  documents?: Array<{
    filename: string;
    path: string;
    uploadDate: Date;
  }>;
}

export interface OvertimeRequest {
  id: string;
  employee: {
    id: string;
    employeeId: string;
    profile: {
      firstName: string;
      lastName: string;
    };
    department: string;
  };
  date: Date;
  startTime: Date;
  endTime: Date;
  totalHours: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedDate: Date;
  reviewedBy?: {
    id: string;
    profile: {
      firstName: string;
      lastName: string;
    };
  };
  reviewedDate?: Date;
  reviewComments?: string;
  rate: number;
}

export interface SalaryRecord {
  id: string;
  employee: {
    id: string;
    employeeId: string;
    profile: {
      firstName: string;
      lastName: string;
    };
    department: string;
    designation: string;
  };
  month: number;
  year: number;
  basicSalary: number;
  allowances: {
    hra: number;
    transport: number;
    medical: number;
    overtime: number;
    other: number;
  };
  deductions: {
    pf: number;
    esi: number;
    tax: number;
    lateDeduction: number;
    other: number;
  };
  attendance: {
    totalWorkingDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    overtimeHours: number;
  };
  grossSalary: number;
  netSalary: number;
  status: 'draft' | 'generated' | 'paid';
  generatedDate: Date;
  paidDate?: Date;
  paymentMethod: 'bank_transfer' | 'cash' | 'cheque';
}

export interface ApiResponse<T> {
  data?: T;
  message: string;
  success: boolean;
}

export interface PaginationResponse<T> {
  data: T[];
  pagination: {
    current: number;
    total: number;
    count: number;
  };
}