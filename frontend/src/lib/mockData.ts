// Mock data for the entire application

// Branches available
export const branches = ["CSE", "ECE", "EEE", "MECH", "CIVIL", "IT"] as const;
export type Branch = typeof branches[number];

// Subjects per branch and semester
export const semesterSubjects: Record<string, Record<number, string[]>> = {
  "CSE": {
    1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
    2: ["Mathematics-II", "Applied Physics", "Environmental Science", "Data Structures", "Digital Electronics", "OOP with Java"],
    3: ["Mathematics-III", "Data Structures & Algorithms", "Database Systems", "Computer Organization", "Discrete Mathematics", "OOP Advanced"],
    4: ["Operating Systems", "Computer Networks", "Software Engineering", "Theory of Computation", "Microprocessors", "Statistics"],
    5: ["Web Technologies", "Compiler Design", "AI & ML", "Information Security", "Cloud Computing", "Elective-I"],
    6: ["Machine Learning", "Big Data Analytics", "IoT", "Mobile App Development", "Elective-II", "Mini Project"],
    7: ["Deep Learning", "Blockchain", "NLP", "Cyber Security", "Elective-III", "Major Project-I"],
    8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
  },
  "ECE": {
    1: ["Mathematics-I", "Applied Physics", "Chemistry", "English", "Engineering Workshop", "C Programming"],
    2: ["Mathematics-II", "Network Theory", "Electronic Devices", "Signals & Systems", "Digital Logic Design", "Python"],
    3: ["Analog Circuits", "Electromagnetic Fields", "Control Systems", "Probability Theory", "Electronic Circuit Analysis", "Data Structures"],
    4: ["Analog Communications", "Digital Communications", "Microprocessors & Microcontrollers", "Antennas & Propagation", "Computer Architecture", "VLSI Design"],
    5: ["Digital Signal Processing", "Microwave Engineering", "Embedded Systems", "Optical Communications", "Information Theory", "Elective-I"],
    6: ["Cellular & Mobile Communications", "DSP Processors", "VLSI Testing", "Satellite Communications", "Elective-II", "Mini Project"],
    7: ["Radar Systems", "Wireless Sensor Networks", "RF Circuit Design", "Image Processing", "Elective-III", "Major Project-I"],
    8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
  },
  "EEE": {
    1: ["Mathematics-I", "Physics", "Chemistry", "English", "Basic Electrical Engineering", "C Programming"],
    2: ["Mathematics-II", "Circuit Theory", "Electrical Machines-I", "Electronic Devices", "Engineering Graphics", "Python"],
    3: ["Electrical Machines-II", "Power Systems-I", "Control Systems", "Electromagnetic Fields", "Network Analysis", "Analog Electronics"],
    4: ["Electrical Machines-III", "Power Systems-II", "Power Electronics", "Digital Electronics", "Measurements & Instrumentation", "Math-III"],
    5: ["Microprocessors", "Electrical Machine Design", "Utilization of Electrical Energy", "Control Systems-II", "Signals & Systems", "Elective-I"],
    6: ["Switchgear & Protection", "Power System Operation", "HVDC Transmission", "Electric Drives", "Elective-II", "Mini Project"],
    7: ["Smart Grids", "Flexible AC Transmission", "Renewable Energy Sources", "Power Quality", "Elective-III", "Major Project-I"],
    8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
  },
  "MECH": {
    1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
    2: ["Mathematics-II", "Engineering Mechanics", "Material Science", "Thermodynamics", "Workshop Practice", "Python"],
    3: ["Mechanics of Solids", "Fluid Mechanics", "Kinematics of Machinery", "Manufacturing Technology", "Applied Thermodynamics", "Metallurgy"],
    4: ["Dynamics of Machinery", "Machine Design-I", "Heat Transfer", "Instrumentation", "Metrology", "IC Engines"],
    5: ["Machine Design-II", "CAD/CAM", "Industrial Management", "Thermal Engineering", "Turbomachinery", "Elective-I"],
    6: ["Refrigeration & AC", "Automobile Engineering", "Robotics", "Operations Research", "Elective-II", "Mini Project"],
    7: ["Finite Element Analysis", "Mechatronics", "Power Plant Engineering", "Additive Manufacturing", "Elective-III", "Major Project-I"],
    8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
  },
  "IT": {
    1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
    2: ["Mathematics-II", "Applied Physics", "Data Structures", "Digital Electronics", "OOP with Java", "Discrete Mathematics"],
    3: ["Mathematics-III", "Database Systems", "Computer Networks", "Operating Systems", "Software Engineering", "Web Technologies"],
    4: ["Design & Analysis of Algorithms", "Computer Organization", "Object Oriented Analysis", "Data Mining", "Elective-I", "Professional Ethics"],
    5: ["Machine Learning", "Information Security", "Cloud Computing", "Mobile Application Development", "Elective-II", "Mini Project"],
    6: ["Big Data Analytics", "IoT", "Cyber Security", "Natural Language Processing", "Elective-III", "Major Project-I"],
    7: ["Blockchain", "DevOps", "Computer Vision", "Elective-IV", "Major Project-II", "Seminar"],
    8: ["Internship", "Comprehensive Viva", "Project Evaluation"],
  },
  "CIVIL": {
    1: ["Mathematics-I", "Physics", "Chemistry", "English", "Engineering Drawing", "C Programming"],
    2: ["Mathematics-II", "Engineering Mechanics", "Surveying", "Building Materials", "Workshop Practice", "Python"],
    3: ["Strength of Materials", "Fluid Mechanics", "Engineering Geology", "Concrete Technology", "Structural Analysis-I", "Math-III"],
    4: ["Structural Analysis-II", "Hydraulics", "Geotechnical Engineering-I", "Transportation Engineering", "Building Planning", "Environmental Engineering"],
    5: ["Design of Steel Structures", "Geotechnical Engineering-II", "Hydrology", "Construction Management", "Water Resource Engineering", "Elective-I"],
    6: ["Design of RCC Structures", "Environmental Engineering-II", "Bridge Engineering", "Remote Sensing", "Elective-II", "Mini Project"],
    7: ["Estimation & Costing", "Pavement Design", "Prestressed Concrete", "Earthquake Engineering", "Elective-III", "Major Project-I"],
    8: ["Major Project-II", "Internship", "Seminar", "Elective-IV"],
  }
};

export const mockUsers = {
  admin: { id: "a1", name: "Admin", email: "admin@example.com", role: "admin" as const, avatar: "AD" },
  mentor: { id: "m1", name: "Mentor", email: "mentor@example.com", role: "mentor" as const, avatar: "MT" },
  student: { id: "s1", name: "Student", email: "student@example.com", role: "student" as const, avatar: "ST" },
};

export interface Mentor {
  id: string;
  name: string;
  email: string;
  department: string;
  branch: Branch;
  students: number;
  status: "active" | "inactive";
}

export const mockMentors: Mentor[] = [];

export interface Student {
  id: string;
  name: string;
  email: string;
  jntuNo: string;
  year: number;
  branch: Branch;
  semester: number;
  mentor: string;
  mentorId: string;
  attendance: number;
  cgpa: number;
  parentEmail: string;
  status: "excellent" | "good" | "warning" | "critical";
}

export const mockStudents: Student[] = [];

// Semester-wise SGPA for each student
export interface SemesterGrade {
  semester: number;
  sgpa: number;
  subjects: { name: string; mid1: number; mid2: number; final: number; total: number; grade: string }[];
}

export const studentSemesterData: Record<string, SemesterGrade[]> = {};

// Subject-wise attendance per student (based on their current semester)
export interface SubjectAttendance {
  subject: string;
  total: number;
  attended: number;
  percentage: number;
}

export function getStudentAttendance(studentId: string): SubjectAttendance[] {
  const student = mockStudents.find(s => s.id === studentId);
  if (!student) return [];
  const subjects = semesterSubjects[student.semester] || [];
  // Generate deterministic mock attendance
  const seed = parseInt(studentId.replace(/\D/g, "")) || 1;
  return subjects.map((subj, i) => {
    const base = student.attendance;
    const variation = ((seed * (i + 1) * 7) % 20) - 10;
    const percentage = Math.max(40, Math.min(100, base + variation));
    const total = 40 + ((i * 3) % 10);
    const attended = Math.round((percentage / 100) * total);
    return { subject: subj, total, attended, percentage: Math.round((attended / total) * 100) };
  });
}

// Legacy exports for backward compat
export const mockAttendanceData = getStudentAttendance("s1");

export const mockMarksData = (studentSemesterData["s1"]?.[4]?.subjects || []).map(s => ({
  subject: s.name,
  mid: s.mid1,
  final: s.mid2,
  assignment: Math.round((s.mid1 + s.mid2) / 2) + 5,
  total: s.mid1 + s.mid2,
}));

export const mockProgressData = [
  { month: "Jan", score: 68, attendance: 72 },
  { month: "Feb", score: 72, attendance: 78 },
  { month: "Mar", score: 69, attendance: 65 },
  { month: "Apr", score: 78, attendance: 82 },
  { month: "May", score: 82, attendance: 85 },
  { month: "Jun", score: 85, attendance: 88 },
  { month: "Jul", score: 80, attendance: 80 },
  { month: "Aug", score: 88, attendance: 91 },
];

export const mockMessages = [
  { id: "1", sender: "Dr. James Rivera", content: "Hi Alex, how are you progressing with the assignment?", time: "10:32 AM", isMe: false },
  { id: "2", sender: "Me", content: "Hello Dr. Rivera! I've completed 70% of it. Struggling with the tree traversal part.", time: "10:35 AM", isMe: true },
  { id: "3", sender: "Dr. James Rivera", content: "Let me share some resources that might help.", time: "10:36 AM", isMe: false },
  { id: "4", sender: "Dr. James Rivera", content: "Also, shall we schedule a video call tomorrow at 3 PM?", time: "10:37 AM", isMe: false },
  { id: "5", sender: "Me", content: "That would be great! I'll be available. Thank you!", time: "10:40 AM", isMe: true },
];

export const mockConversations = [
  { id: "1", name: "Dr. James Rivera", role: "Mentor", lastMessage: "Also, shall we schedule...", time: "10:37 AM", unread: 2, online: true, avatar: "JR" },
  { id: "2", name: "Priya Sharma", role: "Friend", lastMessage: "Did you finish the assignment?", time: "Yesterday", unread: 0, online: false, avatar: "PS" },
  { id: "3", name: "Study Group - CS5", role: "Group", lastMessage: "Marcus: I found a good resource", time: "Yesterday", unread: 5, online: true, avatar: "G" },
  { id: "4", name: "Marcus Johnson", role: "Friend", lastMessage: "Great presentation today!", time: "Mon", unread: 0, online: true, avatar: "MJ" },
];

export const mockNotifications = [
  { id: "1", message: "Dr. Rivera scheduled a video call for tomorrow 3 PM", time: "2h ago", type: "meeting" },
  { id: "2", message: "Your attendance in OS dropped below 65%", time: "5h ago", type: "warning" },
  { id: "3", message: "New resource uploaded: 'Tree Traversal Guide'", time: "1d ago", type: "resource" },
  { id: "4", message: "Marcus Johnson sent you a friend request", time: "2d ago", type: "social" },
];

export const mockResources = [
  { id: "1", name: "Tree Traversal Complete Guide.pdf", size: "2.4 MB", type: "pdf", uploadedBy: "Dr. James Rivera", date: "Feb 18, 2026", friendsOnly: false },
  { id: "2", name: "Database Normalization Notes.docx", size: "1.1 MB", type: "doc", uploadedBy: "Dr. James Rivera", date: "Feb 15, 2026", friendsOnly: false },
  { id: "3", name: "Network Protocols Lecture Slides.pptx", size: "5.8 MB", type: "ppt", uploadedBy: "Prof. Lisa Park", date: "Feb 12, 2026", friendsOnly: false },
  { id: "4", name: "Algorithm Practice Set.pdf", size: "3.2 MB", type: "pdf", uploadedBy: "Alex Chen", date: "Feb 10, 2026", friendsOnly: true },
  { id: "5", name: "OS Process Scheduling Demo.zip", size: "8.9 MB", type: "zip", uploadedBy: "Marcus Johnson", date: "Feb 8, 2026", friendsOnly: true },
];

export const mockActivityLog = [
  { id: "1", action: "New student Alex Chen added", time: "2h ago", user: "Admin" },
  { id: "2", action: "Dr. Rivera assigned 2 new students", time: "4h ago", user: "Admin" },
  { id: "3", action: "Priya Sharma attendance alert triggered", time: "6h ago", user: "System" },
  { id: "4", action: "New mentor Prof. Emma Wilson onboarded", time: "1d ago", user: "Admin" },
  { id: "5", action: "Group 'CS5 Study' created by Marcus Johnson", time: "1d ago", user: "Student" },
  { id: "6", action: "Video call session completed (45 min)", time: "2d ago", user: "System" },
];

export const mockGradeDistribution = [
  { name: "A (9-10)", value: 25, fill: "hsl(172 66% 42%)" },
  { name: "B (7-8.9)", value: 35, fill: "hsl(210 90% 55%)" },
  { name: "C (5-6.9)", value: 22, fill: "hsl(38 95% 50%)" },
  { name: "D (4-4.9)", value: 12, fill: "hsl(280 65% 58%)" },
  { name: "F (<4)", value: 6, fill: "hsl(0 75% 55%)" },
];

export const mockAllocationData = [
  { mentor: "Dr. James Rivera", students: 4 },
  { mentor: "Prof. Lisa Park", students: 2 },
  { mentor: "Dr. Robert Kim", students: 3 },
  { mentor: "Prof. Emma Wilson", students: 1 },
  { mentor: "Dr. Carlos Mendez", students: 2 },
];

export const mockFriends = [
  { id: "s3", name: "Marcus Johnson", email: "mjohnson@edu.com", jntuNo: "20B01A0503", branch: "CSE" as Branch, semester: 5, online: true, avatar: "MJ" },
  { id: "s7", name: "Liam O'Brien", email: "lobrien@edu.com", jntuNo: "21B01A0402", branch: "CSE" as Branch, semester: 4, online: false, avatar: "LO" },
  { id: "s6", name: "Yuki Tanaka", email: "ytanaka@edu.com", jntuNo: "22B01A0301", branch: "ECE" as Branch, semester: 3, online: true, avatar: "YT" },
];

export const mockGroups = [
  { id: "g1", name: "CS5 Study Group", members: 12, lastActive: "Just now", description: "Sem 5 CS students collaborative group", isMentorGroup: false },
  { id: "g2", name: "Algorithm Masters", members: 8, lastActive: "2h ago", description: "Competitive programming & algorithms", isMentorGroup: false },
  { id: "g3", name: "Web Dev Projects", members: 15, lastActive: "Yesterday", description: "Frontend & backend project collaboration", isMentorGroup: false },
];

// Generate mentor groups (auto-created based on branch + semester)
export function getMentorGroups(mentorId: string) {
  const students = mockStudents.filter(s => s.mentorId === mentorId);
  const groupMap = new Map<string, { branch: Branch; semester: number; students: Student[] }>();
  students.forEach(s => {
    const key = `${s.branch}-${s.semester}`;
    if (!groupMap.has(key)) groupMap.set(key, { branch: s.branch, semester: s.semester, students: [] });
    groupMap.get(key)!.students.push(s);
  });
  return Array.from(groupMap.entries()).map(([key, val]) => ({
    id: `mg-${key}`,
    name: `${val.branch} - Sem ${val.semester}`,
    branch: val.branch,
    semester: val.semester,
    members: val.students.length,
    students: val.students,
    isMentorGroup: true,
    lastActive: "Just now",
    description: `Mentor group for ${val.branch} Semester ${val.semester}`,
  }));
}

// Prediction helper
export function predictFinalMarks(studentId: string): { subject: string; mid1: number; mid2: number; predicted: number }[] {
  const semData = studentSemesterData[studentId];
  if (!semData || semData.length < 2) return [];
  const currentSem = semData[semData.length - 1];
  const prevSem = semData[semData.length - 2];
  const prevAvg = prevSem.subjects.reduce((s, sub) => s + sub.total, 0) / prevSem.subjects.length;
  
  return currentSem.subjects.map(sub => {
    const midAvg = (sub.mid1 + sub.mid2) / 2;
    // Simple prediction: weighted combination of previous performance and current mids
    const predicted = Math.round(midAvg * 1.4 + (prevAvg * 0.1));
    return { subject: sub.name, mid1: sub.mid1, mid2: sub.mid2, predicted: Math.min(100, predicted) };
  });
}
