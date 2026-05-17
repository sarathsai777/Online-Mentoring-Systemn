export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
    const token = localStorage.getItem('token');

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `API Error: ${response.status}`);
    }

    return response.json();
}

// Authentication API
export const authApi = {
    login: (data: any) => fetchApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    getMe: () => fetchApi('/auth/me'),
    register: (data: any) => fetchApi('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
};

// Users Management API
export const usersApi = {
    getStudents: () => fetchApi('/users/students'),
    getMentors: () => fetchApi('/users/mentors'),
    createStudent: (data: any) => fetchApi('/users/admin/create-student', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    createMentor: (data: any) => fetchApi('/users/admin/create-mentor', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    updateUser: (id: string, data: any) => fetchApi(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteUser: (id: string) => fetchApi(`/users/${id}`, {
        method: 'DELETE'
    }),
    getStats: () => fetchApi('/users/stats'),
};

// Students API
export const studentApi = {
    getDashboard: (studentId: string) => fetchApi(`/dashboard/student/${studentId}`),
    getOverview: () => fetchApi('/dashboard/stats/overview'),
    getAttendance: (studentId: string) => fetchApi(`/attendance/student/${studentId}`),
    getMarks: (studentId: string) => fetchApi(`/marks/student/${studentId}`),
    getPerformance: (studentId: string) => fetchApi(`/performance/student/${studentId}`),
    getResources: () => fetchApi('/resources/student'),
    getFriends: () => fetchApi('/groups/student/friends'),
    getGroups: () => fetchApi('/groups/student/groups'),
};

// Mentors API
export const mentorApi = {
    getDashboard: (mentorId: string) => fetchApi(`/dashboard/mentor/${mentorId}`),
    getMyProfile: () => fetchApi('/mentors/my-profile'),
    getStudents: (mentorId: string) => fetchApi(`/mentors/${mentorId}/students`),
    // Mentor → My Students → Student Details
    getStudentDetails: (studentId: string) => fetchApi(`/api/mentor/student/${studentId}/details`),
    getStudentAttendance: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/attendance`),
    getStudentMarks: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/marks`),
    getStudentSgpaTrend: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/sgpa-trend`),
    getAttendance: (mentorId: string) => fetchApi(`/attendance/mentor/${mentorId}`),
    getMarks: (mentorId: string) => fetchApi(`/marks/mentor/${mentorId}`),
    getPerformance: (mentorId: string) => fetchApi(`/performance/mentor/${mentorId}`),
    getResources: () => fetchApi('/resources/mentor'),
    getCommunication: () => fetchApi('/messages/mentor'),
    getVideoCall: () => fetchApi('/video/mentor'),
};

// Admin Dashboard API
export const adminDashboardApi = {
    getDashboard: () => fetchApi('/dashboard/admin'),
    getMentors: () => fetchApi('/mentors'),
    getStudents: () => fetchApi('/users/students'),
    getStats: () => fetchApi('/users/stats'),
    getAttendance: () => fetchApi('/attendance/admin'),
    getPerformance: () => fetchApi('/performance/admin'),
    getAllocations: () => fetchApi('/allocations'),
    getResources: () => fetchApi('/resources/admin'),
    getGroups: () => fetchApi('/groups'),
    getMessages: () => fetchApi('/messages'),
};

// Attendance API
export const attendanceApi = {
    markAttendance: (data: any) => fetchApi('/attendance/mark', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    bulkMarkAttendance: (data: any) => fetchApi('/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getAttendance: (userId: string) => fetchApi(`/attendance/${userId}`),
    updateAttendance: (id: string, data: any) => fetchApi(`/attendance/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteAttendance: (id: string) => fetchApi(`/attendance/${id}`, {
        method: 'DELETE'
    }),
    getAttendanceStats: (userId: string) => fetchApi(`/attendance/stats/${userId}`),
};

// Marks API
export const marksApi = {
    addMarks: (data: any) => fetchApi('/marks/add', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    bulkAddMarks: (data: any) => fetchApi('/marks/bulk', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getMarks: (userId: string) => fetchApi(`/marks/${userId}`),
    updateMarks: (id: string, data: any) => fetchApi(`/marks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteMarks: (id: string) => fetchApi(`/marks/${id}`, {
        method: 'DELETE'
    }),
    getMarksStats: (userId: string) => fetchApi(`/marks/stats/${userId}`),
};

// Performance API
export const performanceApi = {
    getPerformance: (userId: string) => fetchApi(`/performance/${userId}`),
    updatePerformance: (userId: string, data: any) => fetchApi(`/performance/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    getPerformanceStats: (userId: string) => fetchApi(`/performance/stats/${userId}`),
};

// ML API
export const mlApi = {
    trainModel: () => fetchApi('/ml/train', {
        method: 'POST'
    }),
    predictStudentGPA: (studentId: string, semester: number) => fetchApi(`/ml/predict/${studentId}`, {
        method: 'POST',
        body: JSON.stringify({ semester })
    }),
    getPredictionsForMentor: (mentorId: string, semester: number) => fetchApi(`/ml/predictions/mentor/${mentorId}?semester=${semester}`),
    createRiskGroups: (data: any) => fetchApi('/ml/risk-groups', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getRiskGroups: () => fetchApi('/ml/risk-groups'),
    getStudentAnalysis: (studentId: string) => fetchApi(`/ml/analysis/${studentId}`),
    getMLStats: () => fetchApi('/ml/stats'),
};

// Resources API
export const resourcesApi = {
    uploadResource: (formData: FormData) => {
        const token = localStorage.getItem('token');
        return fetch(`${API_BASE_URL}/resources/upload`, {
            method: 'POST',
            headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: formData,
        });
    },
    getResources: (filters?: any) => {
        const params = new URLSearchParams(filters || {}).toString();
        return fetchApi(`/resources?${params}`);
    },
    getResource: (id: string) => fetchApi(`/resources/${id}`),
    updateResource: (id: string, data: any) => fetchApi(`/resources/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteResource: (id: string) => fetchApi(`/resources/${id}`, {
        method: 'DELETE'
    }),
    approveResource: (id: string) => fetchApi(`/resources/${id}/approve`, {
        method: 'PUT'
    }),
    rejectResource: (id: string) => fetchApi(`/resources/${id}/reject`, {
        method: 'PUT'
    }),
    getPendingResources: () => fetchApi('/resources/pending'),
    getResourceStats: () => fetchApi('/resources/stats'),
    downloadResource: (id: string) => {
        const token = localStorage.getItem('token');
        return fetch(`${API_BASE_URL}/resources/${id}/download`, {
            headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });
    },
};

// Groups API
export const groupsApi = {
    getGroups: () => fetchApi('/groups'),
    createGroup: (data: any) => fetchApi('/groups', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getGroup: (id: string) => fetchApi(`/groups/${id}`),
    updateGroup: (id: string, data: any) => fetchApi(`/groups/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteGroup: (id: string) => fetchApi(`/groups/${id}`, {
        method: 'DELETE'
    }),
    addMember: (groupId: string, userId: string) => fetchApi(`/groups/${groupId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId })
    }),
    removeMember: (groupId: string, userId: string) => fetchApi(`/groups/${groupId}/members/${userId}`, {
        method: 'DELETE'
    }),
    getGroupMembers: (groupId: string) => fetchApi(`/groups/${groupId}/members`),
};

// Messages API
export const messagesApi = {
    getDirectMessages: (userId: string) => fetchApi(`/messages/direct/${userId}`),
    getGroupMessages: (groupId: string) => fetchApi(`/messages/group/${groupId}`),
    sendDirectMessage: (data: any) => fetchApi('/messages/direct', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    sendGroupMessage: (data: any) => fetchApi('/messages/group', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    markAsRead: (messageId: string) => fetchApi(`/messages/${messageId}/read`, {
        method: 'PUT'
    }),
    deleteMessage: (messageId: string) => fetchApi(`/messages/${messageId}`, {
        method: 'DELETE'
    }),
};

// Video Call API
export const videoApi = {
    getVideoToken: (roomId: string) => fetchApi(`/video/token/${roomId}`),
    endCall: (roomId: string) => fetchApi(`/video/end/${roomId}`, {
        method: 'POST'
    }),
};

// Dashboard Stats API
export const statsApi = {
    getOverview: () => fetchApi('/dashboard/stats/overview'),
    getSystemStats: () => fetchApi('/dashboard/stats/system'),
    getStudentStats: (studentId: string) => fetchApi(`/dashboard/stats/student/${studentId}`),
    getMentorStats: (mentorId: string) => fetchApi(`/dashboard/stats/mentor/${mentorId}`),
};

// Allocation API
export const allocationApi = {
    getAllocations: () => fetchApi('/allocations'),
    createAllocation: (data: any) => fetchApi('/allocations', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    updateAllocation: (id: string, data: any) => fetchApi(`/allocations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    deleteAllocation: (id: string) => fetchApi(`/allocations/${id}`, {
        method: 'DELETE'
    }),
    getAllocation: (id: string) => fetchApi(`/allocations/${id}`),
};

// Legacy API exports for backward compatibility
export const adminApi = {
    getDashboard: adminDashboardApi.getDashboard,
    getMentors: usersApi.getMentors,
    getStudents: usersApi.getStudents,
    createMentor: usersApi.createMentor,
    createStudent: usersApi.createStudent,
    updateUser: usersApi.updateUser,
    deleteUser: usersApi.deleteUser,
    getStats: usersApi.getStats,
    getAttendance: adminDashboardApi.getAttendance,
    getPerformance: adminDashboardApi.getPerformance,
    getAllocations: adminDashboardApi.getAllocations,
    getResources: adminDashboardApi.getResources,
    getGroups: adminDashboardApi.getGroups,
    getMessages: adminDashboardApi.getMessages,
};
