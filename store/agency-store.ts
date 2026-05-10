"use client";
import { create } from "zustand";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AgencyPlan    = "STARTER" | "PROFESSIONAL" | "ENTERPRISE";
export type AgencyRole    = "OWNER" | "ADMIN" | "MANAGER" | "CREATOR" | "VIEWER";
export type ClientStatus  = "ACTIVE" | "INACTIVE" | "PROSPECT" | "CHURNED";
export type ProjectStatus = "ACTIVE" | "PAUSED" | "COMPLETED" | "CANCELLED" | "ON_HOLD";
export type ProjectType   = "CONTENT_PACKAGE" | "SOCIAL_MANAGEMENT" | "SEO_CAMPAIGN" | "VIDEO_PRODUCTION" | "BRAND_IDENTITY" | "CUSTOM";
export type ApprovalStatus = "DRAFT" | "PENDING_REVIEW" | "IN_REVIEW" | "REVISION_REQUESTED" | "APPROVED" | "REJECTED" | "PUBLISHED";
export type InvoiceStatus  = "DRAFT" | "ISSUED" | "PAID" | "OVERDUE" | "CANCELLED" | "REFUNDED";
export type RequestStatus  = "OPEN" | "IN_PROGRESS" | "COMPLETED" | "DECLINED";

export interface Agency {
  id:             string;
  name:           string;
  slug:           string;
  description:    string | null;
  logoUrl:        string | null;
  websiteUrl:     string | null;
  industry:       string | null;
  plan:           AgencyPlan;
  isActive:       boolean;
  totalClients:   number;
  activeClients:  number;
  totalProjects:  number;
  totalRevenue:   number;
  createdAt:      string;
}

export interface Client {
  id:              string;
  agencyId:        string;
  name:            string;
  email:           string;
  company:         string | null;
  logoUrl:         string | null;
  phone:           string | null;
  timezone:        string;
  currency:        string;
  status:          ClientStatus;
  portalEnabled:   boolean;
  monthlyRetainer: number | null;
  notes:           string | null;
  tags:            string[];
  createdAt:       string;
  _count?:         { projects: number; approvals: number; invoices: number };
}

export interface ContentApproval {
  id:              string;
  clientId:        string;
  projectId:       string | null;
  title:           string;
  description:     string | null;
  contentType:     string;
  status:          ApprovalStatus;
  priority:        string;
  videoUrl:        string | null;
  imageUrls:       string[];
  thumbnailUrl:    string | null;
  caption:         string | null;
  hashtags:        string[];
  platform:        string | null;
  scheduledAt:     string | null;
  clientFeedback:  string | null;
  agencyNotes:     string | null;
  revisionCount:   number;
  dueDate:         string | null;
  approvedAt:      string | null;
  rejectedAt:      string | null;
  createdAt:       string;
  client?:         { id: string; name: string };
  comments?:       ApprovalComment[];
}

export interface ApprovalComment {
  id:            string;
  approvalId:    string;
  authorName:    string;
  authorRole:    string;
  content:       string;
  isInternal:    boolean;
  createdAt:     string;
}

export interface Invoice {
  id:            string;
  clientId:      string;
  invoiceNumber: string;
  status:        InvoiceStatus;
  issueDate:     string;
  dueDate:       string;
  paidAt:        string | null;
  currency:      string;
  subtotal:      number;
  taxRate:       number;
  taxAmount:     number;
  discount:      number;
  total:         number;
  notes:         string | null;
  paymentUrl:    string | null;
  createdAt:     string;
  items?:        { id: string; description: string; quantity: number; unitPrice: number; total: number }[];
  client?:       { id: string; name: string; email: string; company: string | null; logoUrl: string | null };
}

export interface ContentRequest {
  id:          string;
  clientId:    string;
  title:       string;
  description: string;
  platform:    string | null;
  contentType: string;
  priority:    string;
  status:      RequestStatus;
  dueDate:     string | null;
  createdAt:   string;
}

// ─── Agency Store ─────────────────────────────────────────────────────────────

interface AgencyStore {
  agency:       Agency | null;
  clients:      Client[];
  approvals:    ContentApproval[];
  invoices:     Invoice[];
  requests:     ContentRequest[];
  activeClient: Client | null;
  isLoading:    boolean;

  setAgency:       (a: Agency | null)        => void;
  setClients:      (c: Client[])             => void;
  addClient:       (c: Client)               => void;
  updateClient:    (id: string, u: Partial<Client>) => void;
  removeClient:    (id: string)              => void;
  setApprovals:    (a: ContentApproval[])    => void;
  addApproval:     (a: ContentApproval)      => void;
  updateApproval:  (id: string, u: Partial<ContentApproval>) => void;
  removeApproval:  (id: string)              => void;
  setInvoices:     (i: Invoice[])            => void;
  addInvoice:      (i: Invoice)              => void;
  updateInvoice:   (id: string, u: Partial<Invoice>) => void;
  removeInvoice:   (id: string)              => void;
  setRequests:     (r: ContentRequest[])     => void;
  addRequest:      (r: ContentRequest)       => void;
  updateRequest:   (id: string, u: Partial<ContentRequest>) => void;
  setActiveClient: (c: Client | null)        => void;
  setLoading:      (v: boolean)              => void;
}

export const useAgencyStore = create<AgencyStore>((set) => ({
  agency:       null,
  clients:      [],
  approvals:    [],
  invoices:     [],
  requests:     [],
  activeClient: null,
  isLoading:    false,

  setAgency:      (agency)    => set({ agency }),
  setClients:     (clients)   => set({ clients }),
  addClient:      (client)    => set((s) => ({ clients: [client, ...s.clients] })),
  updateClient:   (id, u)     => set((s) => ({ clients: s.clients.map((c) => c.id === id ? { ...c, ...u } : c) })),
  removeClient:   (id)        => set((s) => ({ clients: s.clients.filter((c) => c.id !== id) })),
  setApprovals:   (approvals) => set({ approvals }),
  addApproval:    (approval)  => set((s) => ({ approvals: [approval, ...s.approvals] })),
  updateApproval: (id, u)     => set((s) => ({ approvals: s.approvals.map((a) => a.id === id ? { ...a, ...u } : a) })),
  removeApproval: (id)        => set((s) => ({ approvals: s.approvals.filter((a) => a.id !== id) })),
  setInvoices:    (invoices)  => set({ invoices }),
  addInvoice:     (invoice)   => set((s) => ({ invoices: [invoice, ...s.invoices] })),
  updateInvoice:  (id, u)     => set((s) => ({ invoices: s.invoices.map((i) => i.id === id ? { ...i, ...u } : i) })),
  removeInvoice:  (id)        => set((s) => ({ invoices: s.invoices.filter((i) => i.id !== id) })),
  setRequests:    (requests)  => set({ requests }),
  addRequest:     (request)   => set((s) => ({ requests: [request, ...s.requests] })),
  updateRequest:  (id, u)     => set((s) => ({ requests: s.requests.map((r) => r.id === id ? { ...r, ...u } : r) })),
  setActiveClient:(c)         => set({ activeClient: c }),
  setLoading:     (v)         => set({ isLoading: v }),
}));
