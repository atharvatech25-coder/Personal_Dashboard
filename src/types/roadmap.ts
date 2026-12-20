export type LanguageTag = 'Java' | 'Python' | 'JavaScript' | 'React' | 'SQL';

export type MonthStatus = 'Not Started' | 'In Progress' | 'Complete';

export interface MonthPlan {
  id: string;
  month: string;
  monthNumber: number;
  mainDsaFocus: string;
  languageFocus: LanguageTag[];
  dsaTarget: number;
  projectMilestone: string;
  careerMilestone: string;
  status: MonthStatus;
  notes: string;
}

export type SessionDuration = '30 min' | '1 hr' | '1.5 hr' | '2 hr' | '3 hr';
export type SessionType =
  | 'DSA'
  | 'Java'
  | 'Python'
  | 'JavaScript'
  | 'React'
  | 'SQL'
  | 'CS Fundamentals'
  | 'Project'
  | 'Revision'
  | 'Mock Interview'
  | 'Application'
  | 'Contest';

export type SessionStatus = 'Not Started' | 'In Progress' | 'Done' | 'Missed';
export type Priority = 'High' | 'Medium' | 'Low';

export interface StudySession {
  id: string;
  sessionName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  duration: SessionDuration;
  sessionType: SessionType;
  topic: string;
  subtopic: string;
  monthId: string;
  projectId?: string;
  status: SessionStatus;
  priority: Priority;
  resourceLink: string;
  videoLink: string;
  videoWatched: boolean;
  reminderDate: string; // YYYY-MM-DDTHH:mm
  reminderSet: boolean;
  notes: string;
  reflection: string;
  revisitDate: string;
  revisitDone: boolean;
}

export type DSAPlatform = 'LeetCode' | 'GeeksforGeeks' | 'Codeforces' | 'HackerRank' | 'Other';
export type DSATopic =
  | 'Arrays'
  | 'Strings'
  | 'Hashing'
  | 'Two Pointers'
  | 'Sliding Window'
  | 'Binary Search'
  | 'Linked List'
  | 'Stack'
  | 'Queue'
  | 'Trees'
  | 'Graphs'
  | 'Recursion'
  | 'Backtracking'
  | 'DP'
  | 'Greedy'
  | 'Heap';

export type DSADifficulty = 'Easy' | 'Medium' | 'Hard';
export type DSAStatus = 'Not Started' | 'Attempted' | 'Solved' | 'Needs Revision';

export interface DSAProblem {
  id: string;
  problemName: string;
  platform: DSAPlatform;
  topic: DSATopic;
  difficulty: DSADifficulty;
  status: DSAStatus;
  attempts: number;
  dateSolved: string;
  revisitDate: string;
  timeTaken: number; // minutes
  solutionLink: string;
  videoLink: string;
  keyInsight: string;
  monthId: string;
}

export type ProjectStack =
  | 'Java'
  | 'Spring Boot'
  | 'Python'
  | 'FastAPI'
  | 'JavaScript'
  | 'React'
  | 'TypeScript'
  | 'SQL'
  | 'PostgreSQL';

export type ProjectStatus = 'Idea' | 'In Progress' | 'Blocked' | 'Deployed' | 'Abandoned';

export interface ProjectItem {
  id: string;
  projectName: string;
  stack: ProjectStack[];
  description: string;
  status: ProjectStatus;
  percentComplete: number;
  startDate: string;
  deadline: string;
  githubRepo: string;
  liveDemo: string;
  videoWalkthrough: string;
  keyFeatures: string;
  whatILearned: string;
  resumeBullet: string;
}

export type ApplicationSource = 'LinkedIn' | 'Wellfound' | 'Internshala' | 'Referral' | 'Company Site' | 'Other';
export type ApplicationStatus = 'Applied' | 'OA Scheduled' | 'Interview' | 'Offer' | 'Rejected' | 'Ghosted';

export interface ApplicationItem {
  id: string;
  company: string;
  role: string;
  location: string;
  source: ApplicationSource;
  dateApplied: string;
  status: ApplicationStatus;
  nextFollowUp: string;
  jobLink: string;
  resumeVersion: string;
  contactPerson: string;
  notes: string;
  reminderDate: string;
}

export type CSSubject = 'DBMS' | 'Operating Systems' | 'Computer Networks' | 'OOP' | 'System Design';
export type CSStatus = 'Not Started' | 'Learning' | 'Revised' | 'Confident';
export type ConfidenceLevel = 'Low' | 'Medium' | 'High';

export interface CSTopic {
  id: string;
  topic: string;
  subject: CSSubject;
  status: CSStatus;
  confidence: ConfidenceLevel;
  resourceLink: string;
  videoLink: string;
  lastRevised: string;
  nextRevision: string;
  notes: string;
}

export type MockType = 'DSA' | 'System Design' | 'Behavioral' | 'Full Loop';
export type MockWeakArea = 'Arrays' | 'Graphs' | 'DP' | 'Communication' | 'Speed' | 'SQL' | 'OOP';
export type MockStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface MockInterview {
  id: string;
  mockName: string;
  date: string;
  type: MockType;
  platform: string;
  interviewer: string;
  problemsAsked: string;
  feedback: string;
  weakAreas: MockWeakArea[];
  actionItems: string;
  status: MockStatus;
}

export interface VideoItem {
  id: string;
  videoTitle: string;
  topic: string;
  relatedSessionId?: string;
  relatedDsaId?: string;
  relatedCsId?: string;
  videoUrl: string;
  channel: string;
  duration: number;
  watched: boolean;
  dateWatched: string;
  keyTakeaways: string;
  timestampNotes: string;
}

export interface WeeklyReviewChecklist {
  problemsSolved: boolean;
  topicsRevised: boolean;
  projectProgress: boolean;
  applicationsSent: boolean;
  mockInterviewsDone: boolean;
  weakAreasRevisit: boolean;
  weeklyGoal1: boolean;
  weeklyGoal2: boolean;
  weeklyGoal3: boolean;
  sundayNotes: string;
  lastCompletedWeek?: string;
}

export type TabId =
  | 'dashboard'
  | 'months'
  | 'sessions'
  | 'dsa'
  | 'projects'
  | 'applications'
  | 'cs'
  | 'mocks'
  | 'videos';

export interface AppState {
  months: MonthPlan[];
  sessions: StudySession[];
  dsaProblems: DSAProblem[];
  projects: ProjectItem[];
  applications: ApplicationItem[];
  csTopics: CSTopic[];
  mockInterviews: MockInterview[];
  videos: VideoItem[];
  weeklyReview: WeeklyReviewChecklist;
  xp: number;
  streakDays: number;
  activityDates: string[]; // YYYY-MM-DD dates with logged activity
  soundEnabled: boolean;
}
