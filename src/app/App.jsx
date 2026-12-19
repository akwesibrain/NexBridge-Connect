import { Routes, Route, useLocation } from "react-router-dom";
import AssistantWidget from "../components/AssistantWidget";
import CustomerLayout from "../layouts/CustomerLayout";
import AdminLayout from "../layouts/AdminLayout";

import { Landing, PublicPricing, NotFound } from "../pages/public/Public";
import { Login, Register } from "../pages/auth/Auth";
import VerifyPhone from "../pages/auth/VerifyPhone";
import Dashboard from "../pages/app/Dashboard";
import { MessagingOverview, QuickSms, BulkSms, Campaigns, Scheduled, Templates } from "../pages/app/Messaging";
import { Contacts, Groups, ImportContacts, ExportContacts } from "../pages/app/Contacts";
import { Senders } from "../pages/app/Senders";
import { Reports, MessageHistory, CampaignAnalytics } from "../pages/app/Analytics";
import { Wallet, BuyCredits, Transactions, Pricing } from "../pages/app/Finance";
import { Developers, ApiKeys, ApiDocs, ApiLogs, Webhooks } from "../pages/app/Developers";
import { Profile, Organization, Team, Notifications, Security, Appearance } from "../pages/app/Account";
import { NewOrder, Orders, Refills } from "../pages/app/Growth";
import { SmsNumbers, EmailCodes } from "../pages/app/Verify";
import DigitalStore from "../pages/app/DigitalStore";
import Rewards from "../pages/app/Rewards";
import { AdminProvider, AdminResellerServices, AdminResellerOrders } from "../pages/admin/Provider";
import AdminRecommendations from "../pages/admin/Recommendations";
import {
  AdminOverview, AdminCustomers, AdminCustomerDetails, AdminPricing, AdminCredits,
  AdminSenders, AdminCampaigns, AdminTransactions, AdminApi, AdminConfig, AdminUsers, AdminAudit,
} from "../pages/admin/Admin";
import {
  AdminMessages, AdminRouting, AdminCompliance, AdminSecurity, AdminAnnouncements, AdminRoles,
} from "../pages/admin/AdminControl";

export default function App() {
  const { pathname } = useLocation();
  const section = pathname.split("/")[1];
  const assistantVariant = section === "admin" ? "admin" : section === "app" ? "customer" : "public";
  return (
    <>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/pricing" element={<PublicPricing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/login/personal" element={<Login defaultPortal="personal" />} />
        <Route path="/login/organization" element={<Login defaultPortal="organization" />} />
        <Route path="/register" element={<Register />} />
        <Route path="/register/personal" element={<Register defaultPortal="personal" />} />
        <Route path="/register/organization" element={<Register defaultPortal="organization" />} />
        <Route path="/verify-phone" element={<VerifyPhone />} />

        {/* Customer app */}
        <Route path="/app" element={<CustomerLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="messaging" element={<MessagingOverview />} />
          <Route path="quick-sms" element={<QuickSms />} />
          <Route path="bulk-sms" element={<BulkSms />} />
          <Route path="campaigns" element={<Campaigns />} />
          <Route path="scheduled" element={<Scheduled />} />
          <Route path="templates" element={<Templates />} />
          <Route path="growth" element={<NewOrder />} />
          <Route path="growth/orders" element={<Orders />} />
          <Route path="growth/refills" element={<Refills />} />
          <Route path="store" element={<DigitalStore />} />
          <Route path="rewards" element={<Rewards />} />
          <Route path="verify/sms" element={<SmsNumbers />} />
          <Route path="verify/email" element={<EmailCodes />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="groups" element={<Groups />} />
          <Route path="import" element={<ImportContacts />} />
          <Route path="export" element={<ExportContacts />} />
          <Route path="senders" element={<Senders />} />
          <Route path="reports" element={<Reports />} />
          <Route path="history" element={<MessageHistory />} />
          <Route path="campaign-analytics" element={<CampaignAnalytics />} />
          <Route path="wallet" element={<Wallet />} />
          <Route path="buy-credits" element={<BuyCredits />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="developers" element={<Developers />} />
          <Route path="api-keys" element={<ApiKeys />} />
          <Route path="api-docs" element={<ApiDocs />} />
          <Route path="api-logs" element={<ApiLogs />} />
          <Route path="webhooks" element={<Webhooks />} />
          <Route path="profile" element={<Profile />} />
          <Route path="organization" element={<Organization />} />
          <Route path="team" element={<Team />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="security" element={<Security />} />
          <Route path="appearance" element={<Appearance />} />
        </Route>

        {/* Admin console */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="recommendations" element={<AdminRecommendations />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="customers/:id" element={<AdminCustomerDetails />} />
          <Route path="pricing" element={<AdminPricing />} />
          <Route path="credits" element={<AdminCredits />} />
          <Route path="senders" element={<AdminSenders />} />
          <Route path="campaigns" element={<AdminCampaigns />} />
          <Route path="transactions" element={<AdminTransactions />} />
          <Route path="api" element={<AdminApi />} />
          <Route path="config" element={<AdminConfig />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="audit" element={<AdminAudit />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="routing" element={<AdminRouting />} />
          <Route path="compliance" element={<AdminCompliance />} />
          <Route path="security" element={<AdminSecurity />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="roles" element={<AdminRoles />} />
          <Route path="provider" element={<AdminProvider />} />
          <Route path="services" element={<AdminResellerServices />} />
          <Route path="reseller-orders" element={<AdminResellerOrders />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <AssistantWidget key={assistantVariant} variant={assistantVariant} />
    </>
  );
}
