// ─────────────────────────────────────────────────────────────
// Nexbridge Connect — shared constants & empty initial defaults.
// Demo accounts and sample records have been removed; connect
// your backend APIs to populate each module.
// ─────────────────────────────────────────────────────────────
const PALETTE = { brand: "#0d6b5b", blue: "#e9a52c", navy: "#3a4543", green: "#3fb784", amber: "#e0a12b", red: "#d14343", slate: "#aeb8b6" };
export const COLORS = PALETTE;

export const ORG = {
  name: "",
  plan: "Standard",
  credits: 0,
  user: { name: "", email: "", role: "Customer", initials: "NB" },
};

export const SENDER_IDS = [];
export const MESSAGES = [];
export const CAMPAIGNS = [];
export const SCHEDULED = [];
export const TEMPLATES = [];
export const GROUPS = [];
export const CONTACTS = [];
export const TRANSACTIONS = [];
export const API_KEYS = [];
export const API_LOGS = [];
export const WEBHOOKS = [];

export const COUNTRIES = [
  { code: "GH", dial: "+233", name: "Ghana" },
  { code: "NG", dial: "+234", name: "Nigeria" },
  { code: "CI", dial: "+225", name: "Cote d'Ivoire" },
  { code: "KE", dial: "+254", name: "Kenya" },
  { code: "ZA", dial: "+27", name: "South Africa" },
  { code: "GB", dial: "+44", name: "United Kingdom" },
  { code: "US", dial: "+1", name: "United States" },
];

export const PACKAGES = [
  { name: "Bronze", units: 6000, price: 150, perSms: 0.025, features: ["Up to 6,000 SMS", "Standard delivery speed", "Email support", "Basic delivery reports"] },
  { name: "Silver", units: 28000, price: 650, perSms: 0.0232, popular: true, features: ["Up to 28,000 SMS", "Priority delivery", "Email + chat support", "Advanced analytics", "3 sender IDs"] },
  { name: "Gold", units: 110000, price: 2400, perSms: 0.0218, features: ["Up to 110,000 SMS", "High-priority routes", "Dedicated support", "Full API access", "Unlimited sender IDs"] },
  { name: "Platinum", units: 200000, price: 4200, perSms: 0.021, features: ["200,000 SMS", "Premium routes & failover", "Account manager", "99.9% uptime SLA", "Custom integrations"] },
];

export const VOLUME_MONTHLY = [];
export const VOLUME_DAILY = [];
export const DELIVERY_SPLIT = [
  { name: "Delivered", value: 0, color: COLORS.green },
  { name: "Pending", value: 0, color: COLORS.amber },
  { name: "Failed", value: 0, color: COLORS.red },
];
export const ACTIVITY = [];

export const ADMIN_CUSTOMERS = [];
export const ADMIN_STATS = { customers: 0, active: 0, messages30: 0, revenue30: 0, senderPending: 0, failRate: 0 };
export const ADMIN_REVENUE = [];
export const AUDIT_LOGS = [];
export const ADMIN_USERS = [];
export const TEAM = [];
export const NETWORK_SPLIT = [];
