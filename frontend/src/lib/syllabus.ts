// B.Tech CSE (GMRIT – Regulation 2023) Syllabus Data

export interface Subject {
  id: string;
  name: string;
  code: string;
  credits: number;
  type: 'theory' | 'lab' | 'elective' | 'audit' | 'project' | 'internship' | 'non-credit';
  category: 'core' | 'professional' | 'open' | 'non-credit';
}

export interface SemesterSyllabus {
  semester: number;
  subjects: Subject[];
}

export const cseSyllabus: Record<number, SemesterSyllabus> = {
  1: {
    semester: 1,
    subjects: [
      { id: 'eng-physics-1', name: 'Engineering Physics', code: 'PH101', credits: 3, type: 'theory', category: 'core' },
      { id: 'chemistry-1', name: 'Chemistry', code: 'CH101', credits: 3, type: 'theory', category: 'core' },
      { id: 'math-1', name: 'Linear Algebra & Calculus', code: 'MA101', credits: 4, type: 'theory', category: 'core' },
      { id: 'math-2', name: 'Differential Equations & Vector Calculus', code: 'MA102', credits: 4, type: 'theory', category: 'core' },
      { id: 'ee-1', name: 'Basic Electrical & Electronics Engineering', code: 'EE101', credits: 3, type: 'theory', category: 'core' },
      { id: 'ce-1', name: 'Basic Civil & Mechanical Engineering', code: 'CE101', credits: 3, type: 'theory', category: 'core' },
      { id: 'programming-1', name: 'Introduction to Programming', code: 'CS101', credits: 3, type: 'theory', category: 'core' },
      { id: 'graphics-1', name: 'Engineering Graphics', code: 'EG101', credits: 2, type: 'theory', category: 'core' },
      { id: 'english-1', name: 'Communicative English', code: 'EN101', credits: 2, type: 'theory', category: 'core' },
      { id: 'physics-lab-1', name: 'Physics/Chemistry Lab', code: 'PHL101', credits: 1, type: 'lab', category: 'core' },
      { id: 'eng-workshop-1', name: 'Engineering/Electrical Workshop', code: 'EW101', credits: 1, type: 'lab', category: 'core' },
      { id: 'programming-lab-1', name: 'Computer Programming Lab', code: 'CPL101', credits: 1, type: 'lab', category: 'core' },
      { id: 'it-workshop-1', name: 'IT Workshop', code: 'IT101', credits: 1, type: 'lab', category: 'core' },
      { id: 'english-lab-1', name: 'English Lab', code: 'ENL101', credits: 1, type: 'lab', category: 'core' },
      { id: 'yoga-1', name: 'Yoga / NSS', code: 'YO101', credits: 0, type: 'non-credit', category: 'non-credit' }
    ]
  },
  2: {
    semester: 2,
    subjects: [
      { id: 'english-2', name: 'Communicative English', code: 'EN201', credits: 2, type: 'theory', category: 'core' },
      { id: 'graphics-2', name: 'Engineering Graphics', code: 'EG201', credits: 2, type: 'theory', category: 'core' },
      { id: 'math-3', name: 'Differential Equations & Vector Calculus', code: 'MA201', credits: 4, type: 'theory', category: 'core' },
      { id: 'math-4', name: 'Linear Algebra & Calculus', code: 'MA202', credits: 4, type: 'theory', category: 'core' },
      { id: 'chemistry-2', name: 'Chemistry', code: 'CH201', credits: 3, type: 'theory', category: 'core' },
      { id: 'physics-2', name: 'Engineering Physics', code: 'PH201', credits: 3, type: 'theory', category: 'core' },
      { id: 'ce-2', name: 'Basic Civil & Mechanical Engineering', code: 'CE201', credits: 3, type: 'theory', category: 'core' },
      { id: 'ee-2', name: 'Basic Electrical & Electronics Engineering', code: 'EE201', credits: 3, type: 'theory', category: 'core' },
      { id: 'data-structures', name: 'Data Structures', code: 'CS201', credits: 4, type: 'theory', category: 'core' },
      { id: 'chemistry-lab-2', name: 'Chemistry/Physics Lab', code: 'CHL201', credits: 1, type: 'lab', category: 'core' },
      { id: 'workshop-2', name: 'Workshop', code: 'WS201', credits: 1, type: 'lab', category: 'core' },
      { id: 'it-workshop-2', name: 'IT Workshop', code: 'IT201', credits: 1, type: 'lab', category: 'core' },
      { id: 'english-lab-2', name: 'Communicative English Lab', code: 'ENL201', credits: 1, type: 'lab', category: 'core' },
      { id: 'data-structures-lab', name: 'Data Structures Lab', code: 'DSL201', credits: 1, type: 'lab', category: 'core' },
      { id: 'yoga-2', name: 'Yoga / NSS', code: 'YO201', credits: 0, type: 'non-credit', category: 'non-credit' }
    ]
  },
  3: {
    semester: 3,
    subjects: [
      { id: 'python-3', name: 'Problem Solving using Python', code: 'CS301', credits: 3, type: 'theory', category: 'core' },
      { id: 'economics-3', name: 'Engineering Economics & Project Management', code: 'EC301', credits: 3, type: 'theory', category: 'core' },
      { id: 'algorithms-3', name: 'Design and Analysis of Algorithms', code: 'CS302', credits: 4, type: 'theory', category: 'core' },
      { id: 'digital-logic-3', name: 'Digital Logic Design', code: 'CS303', credits: 4, type: 'theory', category: 'core' },
      { id: 'discrete-math-3', name: 'Discrete Mathematical Structures', code: 'MA301', credits: 4, type: 'theory', category: 'core' },
      { id: 'java-3', name: 'Object Oriented Programming with Java', code: 'CS304', credits: 4, type: 'theory', category: 'core' },
      { id: 'daa-lab-3', name: 'DAA Lab', code: 'DAL301', credits: 1, type: 'lab', category: 'core' },
      { id: 'java-lab-3', name: 'Java Lab', code: 'JAL301', credits: 1, type: 'lab', category: 'core' },
      { id: 'employability-3-1', name: 'Employability Skills I', code: 'ES301', credits: 1, type: 'theory', category: 'core' }
    ]
  },
  4: {
    semester: 4,
    subjects: [
      { id: 'dbms-4', name: 'Database Management Systems', code: 'CS401', credits: 4, type: 'theory', category: 'core' },
      { id: 'os-4', name: 'Operating Systems', code: 'CS402', credits: 4, type: 'theory', category: 'core' },
      { id: 'coa-4', name: 'Computer Organization & Architecture', code: 'CS403', credits: 4, type: 'theory', category: 'core' },
      { id: 'probability-4', name: 'Probability & Statistics using Python', code: 'MA401', credits: 4, type: 'theory', category: 'core' },
      { id: 'web-coding-4', name: 'Web Coding and Development', code: 'CS404', credits: 3, type: 'theory', category: 'core' },
      { id: 'dbms-lab-4', name: 'DBMS Lab', code: 'DBL401', credits: 1, type: 'lab', category: 'core' },
      { id: 'web-lab-4', name: 'Web Development Lab', code: 'WDL401', credits: 1, type: 'lab', category: 'core' },
      { id: 'employability-4-1', name: 'Employability Skills I', code: 'ES401', credits: 1, type: 'theory', category: 'core' }
    ]
  },
  5: {
    semester: 5,
    subjects: [
      { id: 'microprocessors-5', name: 'Microprocessors & Microcontrollers', code: 'CS501', credits: 4, type: 'theory', category: 'core' },
      { id: 'ai-ml-5', name: 'Artificial Intelligence & Machine Learning', code: 'CS502', credits: 4, type: 'theory', category: 'core' },
      { id: 'networks-5', name: 'Computer Networks', code: 'CS503', credits: 4, type: 'theory', category: 'core' },
      { id: 'computation-5', name: 'Theory of Computation', code: 'CS504', credits: 4, type: 'theory', category: 'core' },
      { id: 'professional-elec-5-1', name: 'Professional Elective I', code: 'PE501', credits: 3, type: 'elective', category: 'professional' },
      { id: 'open-elec-5-1', name: 'Open Elective I', code: 'OE501', credits: 3, type: 'elective', category: 'open' },
      { id: 'ai-ml-lab-5', name: 'AI & ML Lab', code: 'AML501', credits: 1, type: 'lab', category: 'core' },
      { id: 'term-paper-5', name: 'Term Paper', code: 'TP501', credits: 2, type: 'theory', category: 'core' },
      { id: 'employability-5-2', name: 'Employability Skills II', code: 'ES502', credits: 1, type: 'theory', category: 'core' },
      { id: 'internship-5-1', name: 'Summer Internship I', code: 'SI501', credits: 1, type: 'internship', category: 'core' }
    ]
  },
  6: {
    semester: 6,
    subjects: [
      { id: 'compiler-6', name: 'Compiler Design', code: 'CS601', credits: 4, type: 'theory', category: 'core' },
      { id: 'cryptography-6', name: 'Cryptography & Network Security', code: 'CS602', credits: 4, type: 'theory', category: 'core' },
      { id: 'se-6', name: 'Software Engineering', code: 'CS603', credits: 4, type: 'theory', category: 'core' },
      { id: 'professional-elec-6-1', name: 'Professional Elective III', code: 'PE601', credits: 3, type: 'elective', category: 'professional' },
      { id: 'open-elec-6-1', name: 'Open Elective II', code: 'OE601', credits: 3, type: 'elective', category: 'open' },
      { id: 'case-tools-lab-6', name: 'CASE Tools Lab', code: 'CTL601', credits: 1, type: 'lab', category: 'core' },
      { id: 'mini-project-6', name: 'Mini Project', code: 'MP601', credits: 2, type: 'project', category: 'core' },
      { id: 'employability-6-2', name: 'Employability Skills II', code: 'ES602', credits: 1, type: 'theory', category: 'core' },
      { id: 'environmental-6', name: 'Environmental Studies', code: 'EV601', credits: 0, type: 'audit', category: 'non-credit' },
      { id: 'ethics-6', name: 'Professional Ethics & Human Values', code: 'PE602', credits: 0, type: 'audit', category: 'non-credit' }
    ]
  },
  7: {
    semester: 7,
    subjects: [
      { id: 'professional-elec-7-1', name: 'Professional Elective V', code: 'PE701', credits: 3, type: 'elective', category: 'professional' },
      { id: 'professional-elec-7-2', name: 'Professional Elective VI', code: 'PE702', credits: 3, type: 'elective', category: 'professional' },
      { id: 'open-elec-7-1', name: 'Open Elective III', code: 'OE701', credits: 3, type: 'elective', category: 'open' },
      { id: 'internship-7-1', name: 'Summer Internship II', code: 'SI701', credits: 1, type: 'internship', category: 'core' },
      { id: 'major-project-7', name: 'Major Project', code: 'MP701', credits: 6, type: 'project', category: 'core' }
    ]
  },
  8: {
    semester: 8,
    subjects: [
      { id: 'professional-elec-8-1', name: 'Professional Elective VIII', code: 'PE801', credits: 3, type: 'elective', category: 'professional' },
      { id: 'open-elec-8-1', name: 'Open Elective IV', code: 'OE801', credits: 3, type: 'elective', category: 'open' },
      { id: 'full-semester-internship-8', name: 'Full Semester Internship', code: 'FSI801', credits: 12, type: 'internship', category: 'core' }
    ]
  }
};

// Helper functions for syllabus management
export const getSyllabusBySemester = (semester: number): SemesterSyllabus => {
  return cseSyllabus[semester] || { semester, subjects: [] };
};

export const getSubjectsBySemester = (semester: number): Subject[] => {
  return cseSyllabus[semester]?.subjects || [];
};

export const getSubjectById = (subjectId: string): Subject | null => {
  for (const semester of Object.values(cseSyllabus)) {
    const subject = semester.subjects.find(s => s.id === subjectId);
    if (subject) return subject;
  }
  return null;
};

export const getAllSubjects = (): Subject[] => {
  const allSubjects: Subject[] = [];
  for (const semester of Object.values(cseSyllabus)) {
    allSubjects.push(...semester.subjects);
  }
  return allSubjects;
};

export const getCoreSubjectsBySemester = (semester: number): Subject[] => {
  const syllabus = getSyllabusBySemester(semester);
  return syllabus.subjects.filter(s => s.category === 'core');
};

export const getElectiveSubjectsBySemester = (semester: number): Subject[] => {
  const syllabus = getSyllabusBySemester(semester);
  return syllabus.subjects.filter(s => s.category === 'elective' || s.type === 'elective');
};

export const getLabSubjectsBySemester = (semester: number): Subject[] => {
  const syllabus = getSyllabusBySemester(semester);
  return syllabus.subjects.filter(s => s.type === 'lab');
};

export const getTotalCreditsBySemester = (semester: number): number => {
  const subjects = getSubjectsBySemester(semester);
  return subjects.reduce((total, subject) => total + subject.credits, 0);
};

export const getSemesterNames = (): string[] => {
  return Object.keys(cseSyllabus).map(semester => `Semester ${semester}`);
};

// Subject categories for filtering
export const subjectCategories = {
  all: 'all',
  core: 'core',
  professional: 'professional',
  open: 'open',
  lab: 'lab',
  theory: 'theory',
  elective: 'elective',
  project: 'project',
  internship: 'internship',
  audit: 'audit',
  nonCredit: 'non-credit'
} as const;

// Subject types for filtering
export const subjectTypes = {
  all: 'all',
  theory: 'theory',
  lab: 'lab',
  elective: 'elective',
  audit: 'audit',
  project: 'project',
  internship: 'internship',
  nonCredit: 'non-credit'
} as const;
