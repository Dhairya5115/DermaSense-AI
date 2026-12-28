export type SkinType = "oily" | "dry" | "combination" | "normal" | "sensitive";
export type Undertone = "warm" | "cool" | "neutral" | "olive";
export type AiSource = "gemini" | "heuristic";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  city: string;
  age: number | null;
  skinType: SkinType | null;
  createdAt?: string;
};

export type ZoneKey = "forehead" | "nose" | "cheeks" | "chin";

export type ZoneScores = {
  oiliness: number;
  dryness: number;
  acneScore: number;
  notes: string;
};

export type HairBeard = {
  hairType: string;
  dandruffRisk: number;
  beardPatchiness: number;
  tips: string[];
};

export type SkinToneInfo = {
  hex: string;
  undertone: Undertone;
  shadeCategory: string;
};

export type TimelineStep = {
  week: number;
  title: string;
  expectation: string;
  tip: string;
};

export type Scan = {
  _id: string;
  userId: string;
  imageUrl: string;
  zones: Record<ZoneKey, ZoneScores>;
  hairBeard: HairBeard;
  skinTone: SkinToneInfo;
  summary: string;
  topConcerns: string[];
  recommendations: string[];
  overallScore: number;
  progressSummary?: string;
  progressTimeline?: TimelineStep[];
  aiSource: AiSource;
  createdAt: string;
  updatedAt: string;
};

export type Product = {
  _id: string;
  id?: string;
  name: string;
  brand: string;
  priceINR: number;
  category: string;
  targetSkinTypes: SkinType[];
  keyIngredients: string[];
  whyItWorks: string;
  concerns: string[];
  imageUrl?: string;
  budgetTier?: string;
  matchScore?: number;
  whyThisProduct?: string;
};

export type ProductsResponse = {
  filters: { skinType: string | null; maxBudget: number; category: string | null; concern: string | null };
  count: number;
  totalInBudget: number;
  products: Product[];
};

export type RoutineItemInfo = {
  input: string;
  label: string;
  tokens: string[];
  matchedProduct: string | null;
};

export type RoutineConflict = {
  ingredientA: string;
  ingredientB: string;
  severity: "high" | "medium";
  reason: string;
  recommendation: string;
  itemA: string;
  itemB: string;
};

export type RoutineSchedule = {
  am: string[];
  pm: string[];
  avoid: string[];
  notes: string[];
};

export type RoutineAdvice = {
  summary: string;
  cautions: string[];
  layeringTips: string[];
};

export type RoutineResponse = {
  items: RoutineItemInfo[];
  conflicts: RoutineConflict[];
  schedule: RoutineSchedule;
  advice: RoutineAdvice;
  source: AiSource;
  rulesChecked: number;
};

export type DailyLog = {
  _id: string;
  date: string;
  waterLiters: number;
  sleepHours: number;
  junkFoodLevel: number;
  stressLevel: number;
  periodDay: boolean;
  newProductUsed: string;
  breakoutSeverity: number;
  createdAt?: string;
};

export type LogStats = {
  entries: number;
  rangeStart: string | null;
  rangeEnd: string | null;
  avgSleep: number;
  avgWater: number;
  avgJunk: number;
  avgStress: number;
  avgBreakout: number;
  calmDays: number;
  flareDays: number;
  periodDayAvgBreakout: number | null;
  otherDayAvgBreakout: number | null;
};

export type InsightCorrelation = {
  factor: string;
  direction: "risk" | "protective";
  strength: "strong" | "moderate" | "emerging";
  evidence: string;
};

export type InsightsResponse = {
  hasEnoughData: boolean;
  days: number;
  entries: number;
  stats: LogStats;
  summary: string;
  insights: string[];
  correlations: InsightCorrelation[];
  source: AiSource;
};

export type QuestionListItem = {
  id: string;
  alias: string;
  title: string;
  body: string;
  aiAnswer: string;
  aiSource: AiSource;
  repliesCount: number;
  createdAt: string;
  isOwner: boolean;
};

export type QuestionReply = {
  id: string;
  alias: string;
  body: string;
  createdAt: string;
};

export type QuestionDetail = Omit<QuestionListItem, "repliesCount"> & {
  replies: QuestionReply[];
};

export type QuestionsListResponse = {
  questions: QuestionListItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type MoleMetrics = {
  detected: boolean;
  areaPercent: number;
  equivalentDiameterPx: number;
  borderIrregularity: number;
  asymmetry: number;
  circularity: number;
  confidence: number;
};

export type MoleAlertLevel = "baseline" | "none" | "watch" | "alert";

export type MoleComparison = {
  previousId?: string | null;
  areaChangePct: number | null;
  irregularityDelta: number | null;
  alertLevel: MoleAlertLevel;
  message: string;
};

export type MoleLog = {
  _id: string;
  bodyLocation: string;
  imageUrl: string;
  estimatedDiameterMm?: number;
  physicalAreaMm2?: number | null;
  notes: string;
  metrics: MoleMetrics;
  comparison: MoleComparison;
  aiSummary: string;
  aiSource: AiSource;
  createdAt: string;
};

export type AdminAnalytics = {
  totals: {
    users: number;
    scans: number;
    logs: number;
    questions: number;
    moles: number;
    acneScans: number;
    oilinessScans: number;
    drynessScans: number;
    averageSkinScore: number | null;
  };
  skinTypeDistribution: Array<{ name: string; value: number }>;
  issuesByCity: Array<{ city: string; total: number; acne: number; oiliness: number; dryness: number }>;
  issuesByAgeGroup: Array<{ ageGroup: string; total: number; acne: number; oiliness: number; dryness: number }>;
  recentUsers: Array<{
    id: string;
    name: string;
    email: string;
    city: string;
    age: number | null;
    skinType: string;
    createdAt: string;
  }>;
  generatedAt: string;
};
