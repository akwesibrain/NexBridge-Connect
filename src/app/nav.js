import {
  LayoutDashboard, Send, Users2, BadgeCheck, BarChart3, Wallet, Code2, Settings,
  MessageSquare, Layers, CalendarClock, FileText, Upload, Download, Contact,
  IdCard, ShieldCheck, Activity, History, LineChart, CreditCard, Receipt, Tag,
  KeyRound, BookOpen, ScrollText, Webhook, User, Building2, Bell, Lock,
  ShieldAlert, Server, SlidersHorizontal, Gauge, UserCog, Megaphone, DollarSign,
  Rocket, ListOrdered, RefreshCw, Smartphone, MailCheck, PlugZap, PackageSearch, ShoppingBag, Sparkles, Gift,
  Route, Radio,
} from "lucide-react";

// Personal account navigation — focused on live smmlockedin.com API v2 features
// (SMM Growth, SMS Numbers, Email Codes), Quick SMS, and GHS Wallet.
export const PERSONAL_NAV = [
  { group: "Personal Hub", defaultOpen: true, items: [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/app/store", label: "Digital store", icon: ShoppingBag, badge: "New" },
    { to: "/app/rewards", label: "Rewards", icon: Gift, badge: "New" },
  ]},
  { group: "SMS Messaging", defaultOpen: true, items: [
    { to: "/app/quick-sms", label: "Send SMS", icon: Send },
    { to: "/app/bulk-sms", label: "Bulk SMS", icon: Layers },
    { to: "/app/senders", label: "Sender IDs", icon: IdCard },
    { to: "/app/history", label: "Message history", icon: History },
  ]},
  { group: "SMM Growth", defaultOpen: true, items: [
    { to: "/app/growth", label: "New SMM order", icon: Rocket, end: true, badge: "Live" },
    { to: "/app/growth/orders", label: "My orders", icon: ListOrdered },
    { to: "/app/growth/refills", label: "Refills", icon: RefreshCw, badge: "Live" },
  ]},
  { group: "Verifications", defaultOpen: true, items: [
    { to: "/app/verify/sms", label: "SMS numbers", icon: Smartphone, badge: "Live" },
    { to: "/app/verify/email", label: "Email codes", icon: MailCheck, badge: "Live" },
  ]},
  { group: "Wallet & Pricing", defaultOpen: true, items: [
    { to: "/app/wallet", label: "GHS Wallet", icon: Wallet },
    { to: "/app/pricing", label: "SMS Pricing", icon: Tag },
    { to: "/app/transactions", label: "Transactions", icon: Receipt },
  ]},
];

// Organization account navigation — streamlined for business Bulk SMS, Audience, Sender IDs & Analytics.
// Personal-only modules (SMM Growth, Refills, SMS Numbers, Email Codes, Digital Store) are excluded.
export const CUSTOMER_NAV = [
  { group: "Overview", defaultOpen: true, items: [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  ]},
  { group: "Messaging", defaultOpen: true, items: [
    { to: "/app/quick-sms", label: "Quick SMS", icon: Send },
    { to: "/app/bulk-sms", label: "Bulk SMS", icon: Layers },
    { to: "/app/campaigns", label: "Campaigns", icon: Megaphone },
    { to: "/app/templates", label: "Templates", icon: FileText },
  ]},
  { group: "Audience", defaultOpen: true, items: [
    { to: "/app/contacts", label: "Contacts", icon: Contact },
    { to: "/app/groups", label: "Contact groups", icon: Users2 },
    { to: "/app/import", label: "Import CSV", icon: Upload },
    { to: "/app/export", label: "Export CSV", icon: Download },
  ]},
  { group: "Sender IDs", defaultOpen: true, items: [
    { to: "/app/senders", label: "Sender IDs", icon: IdCard },
  ]},
  { group: "Analytics", defaultOpen: true, items: [
    { to: "/app/reports", label: "Delivery reports", icon: BarChart3 },
    { to: "/app/history", label: "Message history", icon: History },
  ]},
  { group: "Finance", defaultOpen: true, items: [
    { to: "/app/wallet", label: "GHS Wallet", icon: Wallet },
    { to: "/app/pricing", label: "SMS Pricing", icon: Tag },
    { to: "/app/transactions", label: "Transactions", icon: Receipt },
  ]},
];

export const ADMIN_NAV = [
  { group: "Overview", defaultOpen: true, items: [
    { to: "/admin", label: "Overview", icon: Gauge, end: true },
    { to: "/admin/recommendations", label: "Recommendations", icon: Sparkles, badge: "Smart" },
  ]},
  { group: "Customers", defaultOpen: true, items: [
    { to: "/admin/customers", label: "Customers", icon: Users2 },
    { to: "/admin/senders", label: "Sender IDs", icon: BadgeCheck },
    { to: "/admin/credits", label: "Wallets & Credits", icon: Wallet },
  ]},
  { group: "Traffic & Reseller", defaultOpen: true, items: [
    { to: "/admin/messages", label: "Message log", icon: MessageSquare },
    { to: "/admin/routing", label: "Routing", icon: Route },
    { to: "/admin/provider", label: "Provider & Health", icon: PlugZap, badge: "Live" },
    { to: "/admin/services", label: "Services & Markup", icon: PackageSearch },
    { to: "/admin/reseller-orders", label: "Reseller Orders", icon: ShoppingBag },
    { to: "/admin/campaigns", label: "Outbound SMS", icon: Megaphone },
    { to: "/admin/api", label: "API Monitoring", icon: Activity },
  ]},
  { group: "Trust and safety", defaultOpen: true, items: [
    { to: "/admin/compliance", label: "Compliance", icon: ShieldCheck },
    { to: "/admin/security", label: "Platform security", icon: Lock },
  ]},
  { group: "Revenue", defaultOpen: true, items: [
    { to: "/admin/transactions", label: "Transactions", icon: Receipt },
    { to: "/admin/pricing", label: "SMS Pricing", icon: DollarSign },
  ]},
  { group: "System", defaultOpen: true, items: [
    { to: "/admin/announcements", label: "Announcements", icon: Radio },
    { to: "/admin/config", label: "System Control", icon: SlidersHorizontal, badge: "Pro" },
    { to: "/admin/users", label: "Admin Users", icon: UserCog },
    { to: "/admin/roles", label: "Roles and permissions", icon: KeyRound },
    { to: "/admin/audit", label: "Audit Logs", icon: ShieldAlert },
  ]},
];

export const ICONS = { Server, ShieldCheck, Settings };
