export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

type FetchApiOptions = RequestInit & { silentErrors?: number[] };

export async function fetchApi(endpoint: string, options: FetchApiOptions = {}) {
    const token = localStorage.getItem('token');
    const { silentErrors, ...fetchInit } = options;

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchInit.headers,
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...fetchInit,
        headers,
    });

    if (!response.ok) {
        let errorData;
        try {
            errorData = await response.json();
        } catch (e) {
            errorData = { message: `HTTP ${response.status}: ${response.statusText}` };
        }
        if (!silentErrors?.includes(response.status)) {
            console.error(`API Error for ${endpoint}:`, errorData);
        }

        // 401 Unauthorized: no/invalid token – clear auth and redirect to login
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/';
            return;
        }

        // 403 Forbidden: wrong role or access denied
        if (response.status === 403) {
            if (errorData.message?.includes('Access Denied')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/';
                return;
            }
        }

        const apiError: any = new Error(errorData.message || `API Error: ${response.status}`);
        apiError.status = response.status;
        apiError.data = errorData;
        throw apiError;
    }

    const data = await response.json();
    return data;
}

export const authApi = {
    login: (data: any) => fetchApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
    }),
    getMe: () => fetchApi('/auth/me'),
};

/** Upload a resource (multipart/form-data). Mentor only. */
export async function uploadResourceApi(formData: FormData): Promise<any> {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${API_BASE_URL}/resources`, {
        method: 'POST',
        headers,
        body: formData,
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(err.message || 'Upload failed');
    }
    return response.json();
}

/** Trigger authenticated download of a resource. */
export async function downloadResourceApi(resourceId: string, fileName?: string): Promise<void> {
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_BASE_URL}/resources/${resourceId}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({ message: response.statusText }));
        throw new Error(err.message || 'Download failed');
    }
    const blob = await response.blob();
    const disp = response.headers.get('Content-Disposition');
    const match = disp?.match(/filename\*?=(?:UTF-8'')?([^;]+)/) || disp?.match(/filename="?([^";]+)"?/);
    const name = fileName || (match ? decodeURIComponent(match[1].replace(/"/g, '').trim()) : 'download');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
}

export const studentApi = {
    getDashboard: () => fetchApi('/dashboard/student/me'),
    getOverview: () => fetchApi('/dashboard/stats/overview'),
    // New JWT-based sub-dashboard endpoints (no studentId param needed)
    getAttendanceDashboard: () => fetchApi('/dashboard/student/attendance'),
    getMarksDashboard: () => fetchApi('/dashboard/student/marks'),
    getPerformanceDashboard: () => fetchApi('/dashboard/student/performance'),
    getCommunicationDashboard: () => fetchApi('/dashboard/student/communication'),
    sendCommunicationMessage: (content: string, receiverId?: string) => fetchApi('/dashboard/student/communication/send', {
        method: 'POST',
        body: JSON.stringify({ content, receiverId })
    }),
    // Social / friends
    searchStudents: (query: string, branch?: string, semester?: number | string) => {
        const params = new URLSearchParams();
        if (query) params.set('query', query);
        if (branch) params.set('branch', branch);
        if (semester) params.set('semester', String(semester));
        const qs = params.toString();
        return fetchApi(`/api/students/search${qs ? `?${qs}` : ''}`);
    },
    getFriends: () => fetchApi('/api/friends'),
    getFriendRequestStatus: (studentId: string) => fetchApi(`/api/friends/status/${studentId}`),
    sendFriendRequest: (receiverId: string) => fetchApi('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ receiverId }),
        silentErrors: [400],
    }),
    getFriendRequests: () => fetchApi('/api/friends/requests'),
    acceptFriendRequest: (requestId: string) => fetchApi('/api/friends/accept', {
        method: 'POST',
        body: JSON.stringify({ requestId }),
    }),
    rejectFriendRequest: (requestId: string) => fetchApi('/api/friends/reject', {
        method: 'POST',
        body: JSON.stringify({ requestId }),
    }),
    // Legacy (kept for backward compat)
    getAttendance: (studentId: string) => fetchApi(`/attendance/student/${studentId}`),
    getMarks: (studentId: string) => fetchApi(`/marks/student/${studentId}`),
    getPerformance: (studentId: string) => fetchApi(`/performance/student/${studentId}`),
    getResources: (params?: { search?: string; page?: number; limit?: number }) => {
        const sp = new URLSearchParams();
        if (params?.search) sp.set('search', params.search);
        if (params?.page) sp.set('page', String(params.page));
        if (params?.limit) sp.set('limit', String(params.limit));
        const qs = sp.toString();
        return fetchApi(`/resources${qs ? `?${qs}` : ''}`);
    },
    downloadResource: (id: string, fileName?: string) => downloadResourceApi(id, fileName),
    getGroups: () => fetchApi('/groups/me'),
    
    // Chat APIs
    getChats: () => fetchApi('/api/student/chats'),
    getChatMessages: (chatId: string) => fetchApi(`/api/student/chat/${chatId}/messages`),
    sendChatMessage: (chatId: string, content: string) => fetchApi(`/api/student/chat/${chatId}/message`, {
        method: 'POST',
        body: JSON.stringify({ content })
    }),
    createIndividualChat: (mentorId: string) => fetchApi(`/api/student/chat/create-individual/${mentorId}`, {
        method: 'POST'
    }),
    // Friend chat (student-to-student)
    getFriendChatMessages: (friendId: string) => fetchApi(`/api/chat/messages/${friendId}`),
    sendFriendChatMessage: (receiverId: string, message: string) => fetchApi('/api/chat/send', {
        method: 'POST',
        body: JSON.stringify({ receiverId, message }),
    }),
    deleteChatMessageForMe: (chatId: string, messageId: string) => fetchApi(`/api/student/chat/${chatId}/message/${messageId}/deleteForMe`, { method: 'PUT' }),
    deleteChatMessageForEveryone: (chatId: string, messageId: string) => fetchApi(`/api/student/chat/${chatId}/message/${messageId}/deleteForEveryone`, { method: 'DELETE' }),
    deleteFriendChatMessageForMe: (messageId: string) => fetchApi(`/api/chat/message/${messageId}/deleteForMe`, { method: 'PUT' }),
    deleteFriendChatMessageForEveryone: (messageId: string) => fetchApi(`/api/chat/message/${messageId}/deleteForEveryone`, { method: 'DELETE' }),
};

export const mentorApi = {
    getDashboard: () => fetchApi('/dashboard/mentor/me'),
    getMyProfile: () => fetchApi('/mentors/my-profile'),
    getStudents: () => fetchApi('/mentors/my-students'),
    // Legacy mentor-facing helpers
    getAttendance: (studentId: string) => fetchApi(`/attendance/student/${studentId}`),
    getMarks: (studentId: string) => fetchApi(`/marks/student/${studentId}`),
    getPerformance: (studentId: string) => fetchApi(`/performance/student/${studentId}`),
    getResources: (params?: { search?: string; page?: number; limit?: number }) => {
        const sp = new URLSearchParams();
        if (params?.search) sp.set('search', params.search);
        if (params?.page) sp.set('page', String(params.page));
        if (params?.limit) sp.set('limit', String(params.limit));
        const qs = sp.toString();
        return fetchApi(`/resources${qs ? `?${qs}` : ''}`);
    },
    uploadResource: (formData: FormData) => uploadResourceApi(formData),
    deleteResource: (id: string) => fetchApi(`/resources/${id}`, { method: 'DELETE' }),
    downloadResource: (id: string, fileName?: string) => downloadResourceApi(id, fileName),
    getCommunication: () => fetchApi('/messages/history/me'),
    sendMessage: (data: { receiverId: string, message: string }) => fetchApi('/messages', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    getVideoCall: () => fetchApi('/video/mentor'),
    // Chat APIs
    getChats: () => fetchApi('/api/mentor/chats'),
    getChatMessages: (chatId: string) => fetchApi(`/api/mentor/chat/${chatId}/messages`),
    getChatDetails: (chatId: string) => fetchApi(`/api/mentor/chat/${chatId}/details`),
    sendChatMessage: (chatId: string, content: string) => fetchApi(`/api/mentor/chat/${chatId}/message`, {
        method: 'POST',
        body: JSON.stringify({ content })
    }),
    createGroupChat: () => fetchApi('/api/mentor/chat/create-group', {
        method: 'POST'
    }),
    createIndividualChat: (studentId: string) => fetchApi(`/api/mentor/chat/create-individual/${studentId}`, {
        method: 'POST'
    }),
    renameChat: (chatId: string, name: string) => fetchApi(`/api/mentor/chat/${chatId}/rename`, {
        method: 'PUT',
        body: JSON.stringify({ name })
    }),
    // Mentor → My Students → Student Detailed Dashboard
    getStudentDetails: (studentId: string) => fetchApi(`/api/mentor/student/${studentId}/details`),
    getStudentAttendance: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/attendance`),
    getStudentMarks: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/marks`),
    getStudentSgpaTrend: (studentId: string) => fetchApi(`/api/mentor/students/${studentId}/sgpa-trend`),
    getPerformancePredictions: (params: { semester: number; branch?: string }) => {
        const sp = new URLSearchParams();
        sp.set('semester', String(params.semester));
        if (params.branch) sp.set('branch', params.branch);
        return fetchApi(`/performance/predictions?${sp.toString()}`);
    },
    sendParentEmail: (studentId: string, percentage: number) => fetchApi('/attendance/email-parent', {
        method: 'POST',
        body: JSON.stringify({ studentId, percentage }),
    }),
    deleteChatMessageForMe: (chatId: string, messageId: string) => fetchApi(`/api/mentor/chat/${chatId}/message/${messageId}/deleteForMe`, { method: 'PUT' }),
    deleteChatMessageForEveryone: (chatId: string, messageId: string) => fetchApi(`/api/mentor/chat/${chatId}/message/${messageId}/deleteForEveryone`, { method: 'DELETE' }),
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

export const adminApi = {
    getDashboard: () => fetchApi('/dashboard/admin'),
    getMentors: () => fetchApi('/mentors'),
    getStudents: (params?: { branch?: string; semester?: number; search?: string; limit?: number }) => {
        const sp = new URLSearchParams();
        if (params?.branch) sp.set('branch', params.branch);
        if (params?.semester) sp.set('semester', String(params.semester));
        if (params?.search) sp.set('search', params.search);
        if (params?.limit) sp.set('limit', String(params.limit));
        const qs = sp.toString();
        return fetchApi(`/users/students${qs ? `?${qs}` : ''}`);
    },
    createMentor: (data: any) => fetchApi('/users/admin/create-mentor', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    createStudent: (data: any) => fetchApi('/users/admin/create-student', {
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
    unlockUser: (userId: string) => fetchApi(`/users/admin/unlock/${userId}`, {
        method: 'PUT'
    }),
    deleteStudent: (studentId: string) => fetchApi(`/users/students/${studentId}`, {
        method: 'DELETE'
    }),
    assignMentor: (studentId: string, mentorId: string) => fetchApi(`/users/students/${studentId}/assign-mentor`, {
        method: 'PUT',
        body: JSON.stringify({ mentorId })
    }),
    getSubjectAttendance: (studentId: string, semester?: number) => 
        fetchApi(`/attendance/student/${studentId}/subjects${semester ? `?semester=${semester}` : ''}`),
    updateSubjectAttendance: (studentId: string, data: any) => 
        fetchApi(`/attendance/student/${studentId}/subjects`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),
    getStats: () => fetchApi('/users/stats'),
    getAttendance: () => fetchApi('/attendance/admin'),
    getPerformance: (params?: { mentorId?: string; department?: string }) => {
        const sp = new URLSearchParams();
        if (params?.mentorId) sp.set('mentorId', params.mentorId);
        if (params?.department) sp.set('department', params.department);
        const qs = sp.toString();
        return fetchApi(`/performance/admin${qs ? `?${qs}` : ''}`);
    },
    getPerformanceMentors: () => fetchApi('/api/admin/performance/mentors'),
    getPerformanceMentorDetail: (mentorId: string) => fetchApi(`/api/admin/performance/${mentorId}`),
    // Marks Management
    getMarks: (studentId: string) => fetchApi(`/api/marks/${studentId}`),
    postMarks: (studentId: string, data: { semester: number; subjects: any[]; sgpa?: number | null }) =>
        fetchApi(`/api/marks/${studentId}`, { method: 'POST', body: JSON.stringify(data) }),
    updateMarks: (studentId: string, semester: number, data: { subjects?: any[]; sgpa?: number | null }) =>
        fetchApi(`/api/marks/${studentId}/${semester}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteMarks: (studentId: string, semester: number) =>
        fetchApi(`/api/marks/${studentId}/${semester}`, { method: 'DELETE' }),
    getAllocations: () => fetchApi('/allocations'),
    getResources: () => fetchApi('/resources/admin'),
    getGroups: () => fetchApi('/groups'),
    getMessages: () => fetchApi('/messages'),
};

export const mlApi = {
    predictStudentGPA: (studentId: string, semester: number) => fetchApi(`/ml/predict/${studentId}`, {
        method: 'POST',
        body: JSON.stringify({ semester })
    }),
    getPredictionsForMentor: (mentorId: string, semester: number) => fetchApi(`/ml/predictions/mentor/${mentorId}?semester=${semester}`),
};
