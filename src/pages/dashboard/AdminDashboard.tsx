import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Clock, 
  Calendar, 
  DollarSign, 
  TrendingUp, 
  AlertTriangle,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import LoadingSpinner from '../../components/LoadingSpinner';
import { toast } from 'react-toastify';

interface DashboardStats {
  employees: {
    total: number;
    active: number;
    inactive: number;
  };
  attendance: {
    presentToday: number;
    absentToday: number;
    lateToday: number;
  };
  leaves: {
    pending: number;
    approved: number;
    rejected: number;
  };
  salary: {
    totalThisMonth: number;
    pending: number;
    paid: number;
  };
}

const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch all required data
      const [employeeStats, attendanceStats, leaveStats, salaryStats] = await Promise.all([
        apiService.getEmployeeStats(),
        apiService.getAttendanceStats(),
        apiService.getLeaveStats(),
        apiService.getSalaryStats()
      ]);

      setStats({
        employees: {
          total: employeeStats.totalEmployees || 0,
          active: employeeStats.totalEmployees || 0,
          inactive: employeeStats.inactiveEmployees || 0,
        },
        attendance: {
          presentToday: attendanceStats.stats?.presentDays || 0,
          absentToday: attendanceStats.stats?.absentDays || 0,
          lateToday: attendanceStats.stats?.lateDays || 0,
        },
        leaves: {
          pending: leaveStats.stats?.statusStats?.pending?.count || 0,
          approved: leaveStats.stats?.statusStats?.approved?.count || 0,
          rejected: leaveStats.stats?.statusStats?.rejected?.count || 0,
        },
        salary: {
          totalThisMonth: 0,
          pending: salaryStats.stats?.status?.draft?.count || 0,
          paid: salaryStats.stats?.status?.paid?.count || 0,
        },
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Employees',
      value: stats?.employees.total || 0,
      icon: Users,
      color: 'bg-blue-500',
      textColor: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Present Today',
      value: stats?.attendance.presentToday || 0,
      icon: CheckCircle,
      color: 'bg-green-500',
      textColor: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      title: 'Pending Leaves',
      value: stats?.leaves.pending || 0,
      icon: Calendar,
      color: 'bg-orange-500',
      textColor: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
    {
      title: 'Pending Salaries',
      value: stats?.salary.pending || 0,
      icon: DollarSign,
      color: 'bg-purple-500',
      textColor: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
  ];

  const recentActivities = [
    { 
      id: 1, 
      action: 'New employee John Doe added', 
      time: '2 hours ago', 
      type: 'employee' 
    },
    { 
      id: 2, 
      action: 'Leave approved for Jane Smith', 
      time: '4 hours ago', 
      type: 'leave' 
    },
    { 
      id: 3, 
      action: 'Salary processed for Marketing team', 
      time: '6 hours ago', 
      type: 'salary' 
    },
    { 
      id: 4, 
      action: 'Overtime approved for Mike Johnson', 
      time: '1 day ago', 
      type: 'overtime' 
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
        <p className="text-gray-600 mt-1">Welcome back! Here's what's happening in your organization.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div key={index} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900 mt-2">{card.value}</p>
                </div>
                <div className={`p-3 rounded-full ${card.bgColor}`}>
                  <Icon className={`w-6 h-6 ${card.textColor}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts and Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Overview */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Attendance</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                <span className="text-sm font-medium text-gray-600">Present</span>
              </div>
              <span className="text-sm font-bold text-gray-900">{stats?.attendance.presentToday || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-4 h-4 bg-yellow-500 rounded-full"></div>
                <span className="text-sm font-medium text-gray-600">Late</span>
              </div>
              <span className="text-sm font-bold text-gray-900">{stats?.attendance.lateToday || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                <span className="text-sm font-medium text-gray-600">Absent</span>
              </div>
              <span className="text-sm font-bold text-gray-900">{stats?.attendance.absentToday || 0}</span>
            </div>
          </div>
        </div>

        {/* Recent Activities */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activities</h3>
          <div className="space-y-4">
            {recentActivities.map((activity) => (
              <div key={activity.id} className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                <div className="flex-1">
                  <p className="text-sm text-gray-900">{activity.action}</p>
                  <p className="text-xs text-gray-500">{activity.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Users className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-gray-900">Add Employee</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Calendar className="w-5 h-5 text-green-600" />
            <span className="text-sm font-medium text-gray-900">Review Leaves</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Clock className="w-5 h-5 text-purple-600" />
            <span className="text-sm font-medium text-gray-900">Attendance Report</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <DollarSign className="w-5 h-5 text-orange-600" />
            <span className="text-sm font-medium text-gray-900">Generate Salaries</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;