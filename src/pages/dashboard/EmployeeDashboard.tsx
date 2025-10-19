import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Calendar, 
  DollarSign, 
  AlertTriangle,
  CheckCircle,
  LogIn,
  LogOut
} from 'lucide-react';
import { format } from 'date-fns';
import { apiService } from '../../services/apiService';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import { toast } from 'react-toastify';

const EmployeeDashboard: React.FC = () => {
  const { user } = useAuth();
  const [todayAttendance, setTodayAttendance] = useState<any>(null);
  const [leaveBalance, setLeaveBalance] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [clockingIn, setClockingin] = useState(false);
  const [clockingOut, setClockingOut] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      const [attendanceResponse, leaveBalanceResponse] = await Promise.all([
        apiService.getTodayAttendance(),
        apiService.getLeaveBalance()
      ]);

      setTodayAttendance(attendanceResponse.attendance);
      setLeaveBalance(leaveBalanceResponse.balance);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleClockIn = async () => {
    try {
      setClockingin(true);
      await apiService.clockIn();
      toast.success('Clocked in successfully!');
      fetchDashboardData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to clock in');
    } finally {
      setClockingin(false);
    }
  };

  const handleClockOut = async () => {
    try {
      setClockingOut(true);
      await apiService.clockOut();
      toast.success('Clocked out successfully!');
      fetchDashboardData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to clock out');
    } finally {
      setClockingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const leaveStats = leaveBalance ? Object.entries(leaveBalance).map(([type, data]: [string, any]) => ({
    type: type.charAt(0).toUpperCase() + type.slice(1),
    remaining: data.remaining,
    total: data.total
  })) : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.profile.firstName}!</h1>
        <p className="text-gray-600 mt-1">Here's your daily overview and quick actions.</p>
      </div>

      {/* Attendance Card */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Today's Attendance</h3>
        
        {todayAttendance ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-sm font-medium text-gray-600">Clock In</span>
              </div>
              <span className="text-sm font-bold text-gray-900">
                {format(new Date(todayAttendance.clockIn), 'HH:mm')}
              </span>
            </div>
            
            {todayAttendance.clockOut && (
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <LogOut className="w-5 h-5 text-red-500" />
                  <span className="text-sm font-medium text-gray-600">Clock Out</span>
                </div>
                <span className="text-sm font-bold text-gray-900">
                  {format(new Date(todayAttendance.clockOut), 'HH:mm')}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Clock className="w-5 h-5 text-blue-500" />
                <span className="text-sm font-medium text-gray-600">Total Hours</span>
              </div>
              <span className="text-sm font-bold text-gray-900">
                {todayAttendance.totalHours ? `${todayAttendance.totalHours.toFixed(2)}h` : 'In Progress'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`w-5 h-5 rounded-full ${
                  todayAttendance.status === 'present' ? 'bg-green-500' :
                  todayAttendance.status === 'late' ? 'bg-yellow-500' : 'bg-red-500'
                }`}></div>
                <span className="text-sm font-medium text-gray-600">Status</span>
              </div>
              <span className={`text-sm font-bold capitalize ${
                todayAttendance.status === 'present' ? 'text-green-600' :
                todayAttendance.status === 'late' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {todayAttendance.status}
              </span>
            </div>

            {!todayAttendance.clockOut && (
              <button
                onClick={handleClockOut}
                disabled={clockingOut}
                className="w-full mt-4 bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {clockingOut ? <LoadingSpinner size="sm" /> : <LogOut className="w-4 h-4" />}
                <span>{clockingOut ? 'Clocking Out...' : 'Clock Out'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="text-center">
            <Clock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">You haven't clocked in today</p>
            <button
              onClick={handleClockIn}
              disabled={clockingIn}
              className="bg-green-600 text-white py-2 px-6 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 mx-auto"
            >
              {clockingIn ? <LoadingSpinner size="sm" /> : <LogIn className="w-4 h-4" />}
              <span>{clockingIn ? 'Clocking In...' : 'Clock In'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Leave Balance and Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Leave Balance */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Leave Balance</h3>
          <div className="space-y-3">
            {leaveStats.map((leave, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-600">{leave.type}</span>
                <div className="text-right">
                  <span className="text-sm font-bold text-gray-900">
                    {leave.remaining}/{leave.total}
                  </span>
                  <div className="w-16 bg-gray-200 rounded-full h-1 mt-1">
                    <div 
                      className="bg-blue-500 h-1 rounded-full" 
                      style={{ width: `${(leave.remaining / leave.total) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Stats */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">This Month</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <CheckCircle className="w-5 h-5 text-green-500" />
                <span className="text-sm font-medium text-gray-600">Days Present</span>
              </div>
              <span className="text-sm font-bold text-gray-900">-</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <AlertTriangle className="w-5 h-5 text-yellow-500" />
                <span className="text-sm font-medium text-gray-600">Late Days</span>
              </div>
              <span className="text-sm font-bold text-gray-900">-</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Clock className="w-5 h-5 text-purple-500" />
                <span className="text-sm font-medium text-gray-600">Overtime Hours</span>
              </div>
              <span className="text-sm font-bold text-gray-900">-</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Calendar className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-medium text-gray-900">Apply Leave</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Clock className="w-5 h-5 text-purple-600" />
            <span className="text-sm font-medium text-gray-900">Request Overtime</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <DollarSign className="w-5 h-5 text-green-600" />
            <span className="text-sm font-medium text-gray-900">View Salary</span>
          </button>
          <button className="flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            <Clock className="w-5 h-5 text-orange-600" />
            <span className="text-sm font-medium text-gray-900">Attendance History</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmployeeDashboard;