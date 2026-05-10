# NexusAI — AI Content Factory

<div align="center">

![NexusAI Banner](https://img.shields.io/badge/NexusAI-AI%20Content%20Factory-5a6aff?style=for-the-badge&logo=sparkles&logoColor=white)

**The complete AI-powered content platform for creators and agencies.**  
Generate videos, manage social media, automate posting, and run a full white-label agency — all in one place.

[![Next.js](https://img.shields.io/badge/Next.js-15.1-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-6-teal?logo=prisma)](https://prisma.io)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8?logo=tailwindcss)](https://tailwindcss.com)
[![BullMQ](https://img.shields.io/badge/BullMQ-5-red?logo=redis)](https://bullmq.io)

</div>

---

## Table of Contents

1. [Overview](#1-overview)
2. [Tech Stack](#2-tech-stack)
3. [Feature Phases](#3-feature-phases)
4. [Project Structure](#4-project-structure)
5. [Quick Start](#5-quick-start)
6. [Environment Variables (Full Reference)](#6-environment-variables-full-reference)
7. [API Integration Setup](#7-api-integration-setup)
   - [Clerk Authentication](#71-clerk-authentication)
   - [PostgreSQL Database](#72-postgresql-database)
   - [Higgsfield AI (Video Generation)](#73-higgsfield-ai)
   - [OpenAI](#74-openai)
   - [Anthropic (Claude)](#75-anthropic-claude)
   - [Google / Gemini](#76-google--gemini)
   - [xAI / Grok](#77-xai--grok)
   - [ElevenLabs (Voice & Dubbing)](#78-elevenlabs)
   - [HeyGen (AI Avatar)](#79-heygen)
   - [Hedra (AI Avatar)](#710-hedra)
   - [YouTube OAuth](#711-youtube-oauth)
   - [Facebook OAuth](#712-facebook-oauth)
   - [Instagram Graph API](#713-instagram-graph-api)
   - [TikTok Content API](#714-tiktok-content-api)
   - [Twitter / X API v2](#715-twitter--x-api-v2)
   - [Redis (BullMQ Queue)](#716-redis--bullmq)
   - [Stripe (Agency Billing)](#717-stripe-optional)
   - [SMTP Email](#718-smtp-email)
8. [Database Setup](#8-database-setup)
9. [Running the App](#9-running-the-app)
10. [BullMQ Workers](#10-bullmq-workers)
11. [Cron Jobs (Auto Posting)](#11-cron-jobs-auto-posting)
12. [Deployment (Vercel)](#12-deployment-vercel)
13. [Dashboard Pages Reference](#13-dashboard-pages-reference)
14. [API Routes Reference](#14-api-routes-reference)
15. [Architecture Diagram](#15-architecture-diagram)
16. [Security](#16-security)
17. [Troubleshooting](#17-troubleshooting)

---

## 1. Overview

NexusAI is a **full-stack, production-ready AI content factory** built in 6 phases:

| Phase | Feature Area |
|-------|-------------|
| **Phase 1** | Auth, Dashboard, Higgsfield AI Video Generation, Media Library, Encrypted API Keys |
| **Phase 2** | Unified Chat Hub (5 AI providers), AI Thumbnails, SEO Suite, Templates, Cost Tracker |
| **Phase 3** | YouTube Full Automation, Facebook Deep Integration, Auto Posting Service |
| **Phase 4** | AI Avatars (HeyGen/Hedra), Multi-Language Dubbing, Subtitle Burning, Affiliate Links, TikTok Trends, Content Repurposing |
| **Phase 5** | BullMQ + Redis Queue, FullCalendar Scheduling, 5-Platform Auto Posting (YT/FB/IG/TT/X), Bulk Schedule, Cross Post, Retry & Notifications |
| **Phase 6** | Agency Mode + Multi-Tenant, White Label (custom domain/branding), Client Portal, Monetization Tracker, Agency Analytics |

---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router, Turbopack) |
| **Language** | TypeScript 5 (strict) |
| **Styling** | Tailwind CSS 3.4 + shadcn/ui (Radix primitives) |
| **Auth** | Clerk (email + social login, webhooks) |
| **Database** | PostgreSQL via Prisma ORM 6 |
| **State Management** | Zustand 5 (11 stores) |
| **Queue** | BullMQ 5 + IORedis 5 |
| **Calendar** | FullCalendar 6 (drag-and-drop scheduling) |
| **AI / Video** | Higgsfield AI, OpenAI, Anthropic, Google Gemini, xAI Grok |
| **Media** | HeyGen, Hedra, ElevenLabs |
| **Social APIs** | YouTube Data API v3, Facebook Graph API v20, Instagram Graph, TikTok Content API v2, Twitter API v2 |
| **Email** | Nodemailer (SMTP) |
| **Encryption** | AES-256 via crypto-js |
| **Hosting** | Vercel (frontend + cron) + any Redis provider |

---

## 3. Feature Phases

### Phase 1 — Foundation
- Clerk authentication (email + Google/GitHub social login)
- Encrypted API key storage (AES-256 per user)
- **Higgsfield AI** video generation:
  - Text-to-Video & Image-to-Video
  - Async job polling with real-time status
  - Generation history
- Media Library (all generated content)
- Dark mode responsive UI

### Phase 2 — AI Tools Suite
- **Chat Hub** — unified chat with OpenAI, Claude, Gemini, Grok, Higgsfield
- **AI Thumbnail Generator** — 6 DALL-E 3 variants per request, style presets
- **AI SEO Suite** — titles, descriptions, hashtags, clickbait score, SEO score
- **Template System** — `{{variable}}` syntax, reusable across content types
- **Cost Tracker** — per-provider spending, daily charts, month-over-month

### Phase 3 — Social Media Automation
- **YouTube Full Automation** — upload videos, AI Smart Metadata, thumbnail upload, chapters injection, Shorts support, Community Posts
- **Facebook Deep Integration** — Feed posts, Reels, Stories, Carousels
- OAuth 2.0 flows for YouTube (Google) and Facebook with encrypted token storage
- Auto-posting service with cron-based scheduler

### Phase 4 — Advanced AI Features
- **AI Talking Head** — HeyGen (avatars + voices) and Hedra (portrait upload)
- **Multi-language Dubbing** — ElevenLabs: 28+ languages, voice cloning, lip sync
- **Auto Subtitle Burning** — Whisper transcription → SRT/VTT → FFmpeg commands
- **Affiliate Link Auto-Insertion** — keyword matching + GPT-powered smart placement
- **TikTok Creative Center Sync** — trending sounds & hashtags, AI trend suggestions
- **Content Repurposing** — Long → Shorts/Reels/TikTok, AI viral moment detection

### Phase 5 — Queue & Advanced Scheduling
- **BullMQ + Redis** — 3 queues (posts, notifications, retries), 3 workers, concurrency control
- **FullCalendar UI** — month/week/day/list views, drag-and-drop rescheduling
- **5-Platform Auto Posting** — YouTube, Facebook, Instagram, TikTok, Twitter/X
- **Bulk Schedule** — N posts, staggered intervals, all platforms
- **Cross Post** — same content → multiple platforms, AI content adaptation
- **Retry Mechanism** — exponential backoff (1min→2min→4min, cap 30min + jitter)
- **Notification Center** — in-app bell + email alerts for every posting event

### Phase 6 — Agency & Monetization
- **Agency Mode** — create agency, invite team (5 roles, 20+ permissions)
- **Client Management** — unlimited clients, portal access, contract tracking
- **Content Approval Workflow** — submit → review → approve/reject/revise
- **Invoice & Billing** — line-item builder, issue/pay/overdue tracking
- **White Label** — custom domain, logo, colors, CSS, hide NexusAI branding
- **Client Portal** — magic-link access at `/portal/[token]`, fully white-labeled
- **Monetization Tracker** — 13 revenue types, CPM/CTR analytics, monthly trends
- **Agency Analytics** — revenue charts, top clients, approval stats

---

## 4. Project Structure

```
nexusai/
├── app/
│   ├── (auth)/
│   │   ├── sign-in/[[...sign-in]]/    # Clerk sign-in page
│   │   └── sign-up/[[...sign-up]]/    # Clerk sign-up page
│   ├── (dashboard)/
│   │   └── dashboard/
│   │       ├── agency/                # Phase 6: Agency HQ + sub-pages
│   │       ├── chat/                  # Phase 2: Chat Hub
│   │       ├── costs/                 # Phase 2: Cost Tracker
│   │       ├── monetization/          # Phase 6: Monetization Tracker
│   │       ├── schedule/              # Phase 5: Calendar, Bulk, Cross-Post, Queue
│   │       ├── seo/                   # Phase 2: SEO Suite
│   │       ├── social/                # Phase 3: YouTube, Facebook, Scheduler
│   │       ├── templates/             # Phase 2: Template System
│   │       └── thumbnails/            # Phase 2: AI Thumbnails
│   ├── api/
│   │   ├── affiliate/                 # Affiliate links + AI insertion
│   │   ├── agency/                    # Agency CRUD, clients, approvals, invoices
│   │   ├── avatar/                    # HeyGen + Hedra avatar generation
│   │   ├── chat/                      # Chat sessions + message sending
│   │   ├── client-portal/[token]/     # Public client portal API
│   │   ├── costs/                     # Cost aggregation
│   │   ├── cron/process-queue/        # BullMQ cron trigger
│   │   ├── dubbing/                   # ElevenLabs dubbing
│   │   ├── monetization/              # Revenue sources + entries
│   │   ├── notifications/             # In-app notifications CRUD
│   │   ├── queue/                     # BullMQ job management
│   │   ├── repurpose/                 # Content repurposing
│   │   ├── schedule/                  # Calendar, bulk, cross-post
│   │   ├── seo/                       # SEO analysis
│   │   ├── social/                    # OAuth, posts, accounts
│   │   ├── subtitles/                 # Whisper transcription
│   │   ├── templates/                 # Template CRUD
│   │   ├── thumbnails/                # DALL-E thumbnail generation
│   │   └── tiktok/                    # TikTok trends sync
│   └── portal/[token]/                # Client Portal (public, no auth)
├── components/
│   ├── higgsfield/                    # Generation form, job card
│   ├── layout/                        # Sidebar, Header (with notification bell)
│   ├── notifications/                 # Notification center popover
│   └── ui/                            # shadcn/ui components
├── lib/
│   ├── affiliate/inserter.ts          # Smart affiliate insertion engine
│   ├── agency/                        # Context, permissions, invoice generator
│   ├── ai-providers.ts                # Unified OpenAI/Claude/Gemini/Grok client
│   ├── auth.ts                        # Clerk + Prisma user helpers
│   ├── avatar/                        # HeyGen + Hedra clients
│   ├── dubbing/elevenlabs.ts          # ElevenLabs full client
│   ├── encryption.ts                  # AES-256 encrypt/decrypt
│   ├── facebook/client.ts             # Facebook Graph API client
│   ├── higgsfield.ts                  # Higgsfield REST client
│   ├── notifications/sender.ts        # In-app + email notification sender
│   ├── oauth/                         # YouTube + Facebook OAuth helpers
│   ├── posting/
│   │   ├── platforms/                 # Platform dispatchers (YT/FB/IG/TT/X)
│   │   └── scheduler.ts              # BullMQ-based queue processor
│   ├── prisma.ts                      # Singleton Prisma client
│   ├── queue/                         # BullMQ queues, workers, job types
│   ├── repurpose/engine.ts            # AI clip identification engine
│   ├── subtitles/burner.ts            # Whisper + SRT/VTT generator
│   ├── tiktok/trends.ts               # TikTok Creative Center scraper
│   ├── whitelabel/theme.ts            # White-label CSS generator
│   └── youtube/client.ts             # YouTube Data API v3 client
├── prisma/
│   └── schema.prisma                  # Complete Phase 1-6 schema
├── store/                             # 11 Zustand stores
├── workers/
│   └── index.ts                      # BullMQ worker process entry point
├── vercel.json                        # Cron schedule (every minute)
└── .env.example                       # All environment variables documented
```

---

## 5. Quick Start

### Prerequisites

- **Node.js** ≥ 20.x
- **npm** ≥ 10 (or pnpm/yarn)
- **PostgreSQL** 14+ database
- **Redis** 6+ server

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/satrioedan/Satrio.git nexusai
cd nexusai

# 2. Install dependencies
npm install

# 3. Copy environment variables
cp .env.example .env.local

# 4. Edit .env.local — fill in the REQUIRED variables:
#    DATABASE_URL, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
#    CLERK_SECRET_KEY, ENCRYPTION_KEY
#    (see Section 6 for all variables)

# 5. Generate Prisma client
npm run db:generate

# 6. Push schema to database
npm run db:push

# 7. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you'll see the landing page.  
Sign up → you'll be redirected to `/dashboard`.

### Minimum Required Variables

For the app to start (Phase 1 features):

```bash
DATABASE_URL="postgresql://..."
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
ENCRYPTION_KEY="..."   # openssl rand -base64 32
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

Everything else is optional — features gracefully degrade when API keys are missing.

---

## 6. Environment Variables (Full Reference)

Copy `.env.example` to `.env.local` and fill in:

```bash
# ─────────────────────────────────────────────────────────────────────────────
# REQUIRED — App will not start without these
# ─────────────────────────────────────────────────────────────────────────────
DATABASE_URL="postgresql://user:password@localhost:5432/nexusai?schema=public"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_xxxx"
CLERK_SECRET_KEY="sk_test_xxxx"
ENCRYPTION_KEY=""                    # openssl rand -base64 32
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# ─────────────────────────────────────────────────────────────────────────────
# REQUIRED for Clerk webhook sync (user creation)
# ─────────────────────────────────────────────────────────────────────────────
CLERK_WEBHOOK_SECRET="whsec_xxxx"

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — AI Features (users can add their own in Settings → API Keys)
# ─────────────────────────────────────────────────────────────────────────────
OPENAI_API_KEY=""                    # Phase 2: Chat, Thumbnails, SEO, Repurpose
ANTHROPIC_API_KEY=""                 # Phase 2: Claude Chat
GOOGLE_API_KEY=""                    # Phase 2: Gemini Chat
XAI_API_KEY=""                       # Phase 2: Grok Chat
HIGGSFIELD_API_KEY=""                # Phase 1: Video generation

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — Social Media OAuth
# ─────────────────────────────────────────────────────────────────────────────
GOOGLE_CLIENT_ID=""                  # Phase 3: YouTube OAuth
GOOGLE_CLIENT_SECRET=""

FACEBOOK_APP_ID=""                   # Phase 3: Facebook + Instagram
FACEBOOK_APP_SECRET=""

TIKTOK_CLIENT_KEY=""                 # Phase 5: TikTok posting
TIKTOK_CLIENT_SECRET=""

TWITTER_CLIENT_ID=""                 # Phase 5: Twitter/X posting
TWITTER_CLIENT_SECRET=""

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — Phase 4 AI Features
# ─────────────────────────────────────────────────────────────────────────────
# (Users add HeyGen, Hedra, ElevenLabs keys in Settings → API Keys)

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — Phase 5 Queue System
# ─────────────────────────────────────────────────────────────────────────────
REDIS_URL="redis://localhost:6379"   # Required for BullMQ workers
CRON_SECRET=""                       # openssl rand -hex 32

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — Phase 6 Agency
# ─────────────────────────────────────────────────────────────────────────────
STRIPE_SECRET_KEY=""                 # Invoice payment links
STRIPE_WEBHOOK_SECRET=""
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=""
PORTAL_BASE_URL=""                   # Defaults to NEXT_PUBLIC_APP_URL

# ─────────────────────────────────────────────────────────────────────────────
# OPTIONAL — Email Notifications
# ─────────────────────────────────────────────────────────────────────────────
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER=""
SMTP_PASS=""
EMAIL_FROM="NexusAI <noreply@yourdomain.com>"
```

---

## 7. API Integration Setup

### 7.1 Clerk Authentication

Clerk handles all authentication — email/password, social login (Google, GitHub), and session management.

**Setup steps:**
1. Create account at [https://dashboard.clerk.com](https://dashboard.clerk.com) → New Application
2. Enable Email + desired Social providers
3. Copy keys to `.env.local`:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
4. Configure webhook (required for user sync to your DB):
   - Clerk Dashboard → Webhooks → Add Endpoint
   - URL: `https://yourdomain.com/api/webhooks/clerk`
   - Events: `user.created`, `user.updated`, `user.deleted`
   - Copy Signing Secret → `CLERK_WEBHOOK_SECRET`
5. Set redirect URLs: sign-in and sign-up both → `/dashboard`

---

### 7.2 PostgreSQL Database

Supported providers (PostgreSQL 14+):

| Provider | Free Tier | Notes |
|---|---|---|
| **Supabase** | 500 MB | Append `?sslmode=require` |
| **Neon** | 0.5 GB | Best for serverless/Vercel |
| **Railway** | Trial | Simple one-click setup |
| **Local** | Unlimited | Development only |

For Vercel deployments, append to `DATABASE_URL`:
```
?pgbouncer=true&connection_limit=1
```

---

### 7.3 Higgsfield AI

1. Sign up at [https://higgsfield.ai](https://higgsfield.ai)
2. Go to **Settings → API** → Generate API Key
3. Users add their own key in **Dashboard → Settings → API Keys**
4. Optional global default: `HIGGSFIELD_API_KEY=hf_...`

**Models available:** `animate-diff` · `dop-1` · `seedance-1` · `wan-2`

---

### 7.4 OpenAI

1. Create key at [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)
2. Users add in Settings → API Keys

| Feature | Model |
|---|---|
| Chat Hub | `gpt-4o`, `gpt-4o-mini`, `gpt-4-turbo`, `o1-preview`, `o1-mini` |
| Thumbnails | `dall-e-3` ($0.04–$0.08/image) |
| SEO / Metadata / Repurpose | `gpt-4o-mini` |
| Transcription | `whisper-1` |

---

### 7.5 Anthropic (Claude)

1. Create key at [https://console.anthropic.com/keys](https://console.anthropic.com/keys)
2. Users add in Settings → API Keys

**Models:** `claude-sonnet-4-20250514` · `claude-3-5-sonnet-20241022` · `claude-3-5-haiku-20241022` · `claude-3-opus-20240229`

---

### 7.6 Google / Gemini

1. Get key at [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Users add in Settings → API Keys

**Models:** `gemini-2.0-flash` · `gemini-1.5-pro` · `gemini-1.5-flash`

> Note: This Google API key (for Gemini AI) is **separate** from the `GOOGLE_CLIENT_ID/SECRET` used for YouTube OAuth.

---

### 7.7 xAI / Grok

1. Create key at [https://console.x.ai](https://console.x.ai)
2. Users add in Settings → API Keys

**Models:** `grok-2` · `grok-2-mini`

---

### 7.8 ElevenLabs (Dubbing, Voice Cloning, TTS)

1. Create key at [https://elevenlabs.io/app/settings/api-keys](https://elevenlabs.io/app/settings/api-keys)
2. Users add in Settings → API Keys (provider: `ELEVENLABS`)

**Features:**
- 28-language dubbing with ElevenLabs API
- Instant voice cloning from audio samples
- TTS with any voice (multilingual v2 model)
- Lip sync generation

---

### 7.9 HeyGen (AI Avatar)

1. Get token at [https://app.heygen.com](https://app.heygen.com) → Account → API Tokens
2. Users add in Settings → API Keys (provider: `HEYGEN`)

API flow: `POST /v2/video/generate` → poll `GET /v2/video_status.get?video_id=`

---

### 7.10 Hedra (AI Avatar)

1. Get key at [https://www.hedra.com](https://www.hedra.com) → Settings → API
2. Users add in Settings → API Keys (provider: `HEDRA`)

API flow: Upload portrait → Generate TTS audio → Create Character-1 video → Poll status

---

### 7.11 YouTube OAuth (Google Cloud Console)

```
Step 1: console.cloud.google.com
  → Select/Create project
  → APIs & Services → Library
  → Enable "YouTube Data API v3"

Step 2: Credentials → Create OAuth 2.0 Client
  → Application type: Web application
  → Authorized redirect URIs:
    https://yourdomain.com/api/social/youtube/callback

Step 3: Copy to .env.local:
  GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
  GOOGLE_CLIENT_SECRET=xxxx

Step 4: OAuth consent screen → Scopes:
  https://www.googleapis.com/auth/youtube.upload
  https://www.googleapis.com/auth/youtube
  https://www.googleapis.com/auth/youtube.force-ssl
  https://www.googleapis.com/auth/userinfo.profile
  https://www.googleapis.com/auth/userinfo.email
```

User connect URL: `GET /api/social/youtube/connect`
Callback URL: `GET /api/social/youtube/callback?code=...&state=...`

Tokens are stored AES-256 encrypted. Refresh tokens auto-renew access tokens before expiry.

---

### 7.12 Facebook OAuth (Meta Developer Portal)

```
Step 1: developers.facebook.com → My Apps → Create App
  → App type: Business

Step 2: Products → Facebook Login → Settings
  → Valid OAuth Redirect URIs:
    https://yourdomain.com/api/social/facebook/callback

Step 3: App Settings → Basic:
  FACEBOOK_APP_ID=xxxx
  FACEBOOK_APP_SECRET=xxxx

Step 4: Permissions needed (App Review required for production):
  pages_manage_posts
  pages_read_engagement
  pages_show_list
  publish_video
  public_profile, email
```

Short-lived tokens (2h) are auto-exchanged for **long-lived tokens (60 days)**. Page access tokens (no expiry) are stored per-page.

Connect URL: `GET /api/social/facebook/connect`

---

### 7.13 Instagram Graph API

Reuses the same Facebook App from Section 7.12.

**Requirements:**
- Instagram Professional account (Creator or Business)
- Instagram account must be linked to a Facebook Page
- Additional Facebook permissions: `instagram_basic`, `instagram_content_publish`

**Supported post types:** Image, Video, Reel, Story, Carousel

---

### 7.14 TikTok Content API

```
Step 1: developers.tiktok.com → Manage Apps → Create App
Step 2: Add product: Content Posting API
Step 3: Request scopes: video.upload, video.publish
Step 4: Set redirect URI:
  https://yourdomain.com/api/social/tiktok/callback
Step 5: Copy credentials:
  TIKTOK_CLIENT_KEY=xxxx
  TIKTOK_CLIENT_SECRET=xxxx
```

Upload methods: `PULL_FROM_URL` (recommended) or direct binary upload.
Privacy levels: `PUBLIC_TO_EVERYONE` / `MUTUAL_FOLLOW_FRIENDS` / `SELF_ONLY`

> TikTok requires **App Review** for production. Test with sandbox creator accounts first.

---

### 7.15 Twitter / X API v2

```
Step 1: developer.twitter.com → Projects & Apps → New App
Step 2: App Settings → User Authentication Settings:
  OAuth 2.0: ON
  App type: Web App, Automated App or Bot
  Callback URI: https://yourdomain.com/api/social/twitter/callback
  Website URL: https://yourdomain.com
Step 3: Set permissions: Read and Write
Step 4: Copy OAuth 2.0 credentials (NOT API keys):
  TWITTER_CLIENT_ID=xxxx
  TWITTER_CLIENT_SECRET=xxxx
Step 5: Required scopes:
  tweet.read tweet.write users.read offline.access
```

Uses **PKCE flow** (code_challenge auto-generated). No client secret exposed client-side.

Supports: Single tweets · Threads · Polls · Media uploads (images + video via chunked upload)

---

### 7.16 Redis / BullMQ

Required for Phase 5 background job processing.

**Local development:**
```bash
# Docker (easiest)
docker run -d -p 6379:6379 --name nexusai-redis redis:7-alpine

# macOS Homebrew
brew install redis && brew services start redis

# Ubuntu
sudo apt install redis-server && sudo systemctl start redis
```
```
REDIS_URL=redis://localhost:6379
```

**Upstash (recommended for Vercel — free tier available):**
1. Go to [https://upstash.com](https://upstash.com) → Create Database → Redis
2. Choose region matching your Vercel deployment region
3. Copy "Redis URL":
```
REDIS_URL=rediss://default:YOUR_PASSWORD@YOUR_ENDPOINT.upstash.io:6379
```
Note: Use `rediss://` (double s) for TLS.

**Queue architecture:**

| Queue | Concurrency | Handles |
|---|---|---|
| `nexusai:posts` | 5 | Publish posts to YouTube/Facebook/Instagram/TikTok/Twitter |
| `nexusai:notifications` | 10 | In-app notifications + email alerts |
| `nexusai:retries` | 3 | Delayed retry jobs with exponential backoff |

**Retry policy:** 1min → 2min → 4min → 8min → 16min (max 30min) + random jitter (0–5s)

---

### 7.17 Stripe (Optional)

Used only for agency invoice payment links.

```
Step 1: dashboard.stripe.com/apikeys
  STRIPE_SECRET_KEY=sk_test_xxxx
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxxx

Step 2: Webhooks → Add endpoint:
  URL: https://yourdomain.com/api/webhooks/stripe
  Events: payment_intent.succeeded, invoice.paid
  STRIPE_WEBHOOK_SECRET=whsec_xxxx
```

Without Stripe, invoices still work — users just won't have a "Pay Now" button.

---

### 7.18 SMTP Email

Email is used for posting success/failure notifications, approval alerts, and invoice delivery.

**Gmail (development — App Password required):**
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx    # Google Account → App Passwords
EMAIL_FROM="NexusAI <your@gmail.com>"
```

**Resend (production — recommended):**
```
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=resend
SMTP_PASS=re_xxxxxxxxxxxxxxxxxxxx
EMAIL_FROM="NexusAI <noreply@yourdomain.com>"
```

SMTP is **optional** — notifications work as in-app only when SMTP is not configured.

---


## 8. Database Setup

### Initial Setup

```bash
# 1. Generate Prisma client types
npm run db:generate

# 2. Push schema to database (creates all tables)
npm run db:push

# 3. Open Prisma Studio (optional — visual database browser)
npm run db:studio
```

### Schema Overview

The complete Prisma schema (`prisma/schema.prisma`) covers all 6 phases:

| Phase | Models Added |
|---|---|
| Phase 1 | `User`, `UserSettings`, `ApiKey`, `HiggsfieldJob`, `MediaFile` |
| Phase 2 | `ChatSession`, `ChatMessage`, `Thumbnail`, `SEOAnalysis`, `Template`, `CostEntry` |
| Phase 3 | `SocialAccount`, `ScheduledPost`, `PostingJob`, `YoutubeCommunityPost` |
| Phase 4 | `AvatarJob`, `DubbingJob`, `SubtitleJob`, `AffiliateLink`, `TikTokTrend`, `RepurposeJob` |
| Phase 5 | `QueueJob`, `BulkSchedule`, `Notification` |
| Phase 6 | `Agency`, `AgencyMember`, `Client`, `ClientProject`, `ContentApproval`, `ApprovalComment`, `ContentRequest`, `Invoice`, `InvoiceItem`, `WhiteLabelConfig`, `MonetizationSource`, `MonetizationEntry`, `RevenueSnapshot` |

**Total: 28+ models across all phases**

### Migrations (Production)

For production databases, use migrations instead of `db:push`:

```bash
# Create migration
npm run db:migrate

# Apply migrations
npx prisma migrate deploy
```

### Environment-Specific Databases

```bash
# Development
DATABASE_URL="postgresql://postgres:password@localhost:5432/nexusai_dev"

# Production (e.g., Neon)
DATABASE_URL="postgresql://user:pass@host.neon.tech/nexusai?sslmode=require"
```

---

## 9. Running the App

### Development

```bash
# Terminal 1 — Next.js dev server
npm run dev
# → http://localhost:3000 (Turbopack, hot reload)

# Terminal 2 — BullMQ workers (required for auto-posting)
npm run worker:dev
# → Workers: PostWorker(5), RetryWorker(3), NotificationWorker(10)
```

### Production (local build)

```bash
npm run build
npm run start        # → http://localhost:3000

# Workers (separate process)
npm run worker
```

### Available npm scripts

| Command | Description |
|---|---|
| `npm run dev` | Next.js dev server with Turbopack |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run worker` | Start BullMQ workers (production) |
| `npm run worker:dev` | Start workers with hot reload (development) |
| `npm run db:generate` | Regenerate Prisma client after schema changes |
| `npm run db:push` | Push schema changes to DB (no migration) |
| `npm run db:migrate` | Create and apply database migrations |
| `npm run db:studio` | Open Prisma Studio GUI |
| `npm run db:seed` | Run database seed script |
| `npm run lint` | Run ESLint |

---

## 10. BullMQ Workers

The worker process (`workers/index.ts`) must run **alongside** the Next.js server for auto-posting to work.

### Architecture

```
Next.js App Server               Worker Process (workers/index.ts)
──────────────────               ────────────────────────────────────
/api/queue/enqueue  ──enqueue──▶  postWorker (concurrency: 5)
/api/schedule/bulk  ──enqueue──▶    └── publish-post
/api/cron/...       ──enqueue──▶    └── bulk-publish
                                    └── cross-publish
                                   retryWorker (concurrency: 3)
                                    └── retry-post (delayed)
                                   notificationWorker (concurrency: 10)
                                    └── send-notification
                                    └── send-email
                                    └── check-token-expiry
```

### Starting Workers

```bash
# Development (auto-restarts on file changes)
npm run worker:dev

# Production
npm run worker

# With PM2 (recommended for production)
npm install -g pm2
pm2 start npm --name "nexusai-workers" -- run worker
pm2 save
pm2 startup
```

### Environment Variables for Workers

Workers load `.env.local` automatically via `dotenv`. Ensure these are set:

```bash
DATABASE_URL=...      # Workers need DB access
REDIS_URL=...         # Workers connect to Redis
SMTP_HOST=...         # For email notifications
SMTP_USER=...
SMTP_PASS=...
ENCRYPTION_KEY=...    # For decrypting stored OAuth tokens
```

### Graceful Shutdown

Workers handle `SIGTERM` and `SIGINT` — all active jobs complete before shutdown:

```bash
# Graceful stop
kill -SIGTERM <worker-pid>
# Output: ✅ Workers shut down cleanly.
```

---

## 11. Cron Jobs (Auto Posting)

The cron endpoint `/api/cron/process-queue` triggers every minute to pick up due scheduled posts and enqueue them to BullMQ.

### vercel.json

```json
{
  "crons": [
    {
      "path": "/api/cron/process-queue",
      "schedule": "* * * * *"
    }
  ]
}
```

### Security

The cron endpoint is protected by `CRON_SECRET`:

```bash
# Called by Vercel cron automatically
GET /api/cron/process-queue
Headers: x-cron-secret: your-cron-secret-here

# Or via query param (for manual testing)
GET /api/cron/process-queue?secret=your-cron-secret-here
```

Generate a secure secret:
```bash
openssl rand -hex 32
```

### Non-Vercel Cron (Alternative)

If not using Vercel, trigger the endpoint from any cron scheduler:

```bash
# crontab -e (every minute)
* * * * * curl -s -H "x-cron-secret: YOUR_SECRET" https://yourdomain.com/api/cron/process-queue
```

---

## 12. Deployment (Vercel)

### Steps

1. **Push to GitHub** (already done — repo is `satrioedan/Satrio`)

2. **Connect to Vercel:**
   - Go to [vercel.com/new](https://vercel.com/new) → Import `satrioedan/Satrio`
   - Framework: **Next.js** (auto-detected)
   - Root Directory: `/` (or `Satrio/` if importing a subdirectory)

3. **Add Environment Variables** in Vercel Dashboard → Settings → Environment Variables:

   **Required (app won't start without):**
   ```
   DATABASE_URL
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
   CLERK_SECRET_KEY
   CLERK_WEBHOOK_SECRET
   ENCRYPTION_KEY
   NEXT_PUBLIC_APP_URL        ← Set to your Vercel URL
   ```

   **Add others based on features you want:**
   ```
   REDIS_URL                  ← Required for BullMQ
   CRON_SECRET
   GOOGLE_CLIENT_ID
   GOOGLE_CLIENT_SECRET
   FACEBOOK_APP_ID
   FACEBOOK_APP_SECRET
   ... (all others from .env.example)
   ```

4. **Deploy** → Vercel auto-runs `npm run build`

5. **Update OAuth redirect URIs** with your production Vercel URL:
   - Google: `https://your-app.vercel.app/api/social/youtube/callback`
   - Facebook: `https://your-app.vercel.app/api/social/facebook/callback`
   - TikTok: `https://your-app.vercel.app/api/social/tiktok/callback`
   - Twitter: `https://your-app.vercel.app/api/social/twitter/callback`
   - Clerk: Add `https://your-app.vercel.app` to allowed origins

6. **Workers on Vercel:** Vercel doesn't support long-running processes. Deploy workers separately on:
   - **Railway** — `npm run worker` as a separate service
   - **Render** — Background Worker service
   - **DigitalOcean App Platform** — Worker component
   - **Fly.io** — Worker machine

### Custom Domain

In Vercel Dashboard → Settings → Domains → Add your domain.  
Then update `NEXT_PUBLIC_APP_URL` to `https://yourdomain.com`.

---


## 13. Dashboard Pages Reference

All pages live under `/dashboard` and require authentication.

### Main

| Route | Description |
|---|---|
| `/dashboard` | Overview — stats, quick actions, recent activity |

### Phase 1 — Higgsfield AI

| Route | Description |
|---|---|
| `/dashboard/higgsfield/text-to-video` | Generate video from text prompt |
| `/dashboard/higgsfield/image-to-video` | Animate an image into video |
| `/dashboard/higgsfield/history` | All generation jobs with filters |
| `/dashboard/settings/api-keys` | Manage API keys (encrypted) |
| `/dashboard/media` | Media library — all generated content |

### Phase 2 — AI Tools

| Route | Description |
|---|---|
| `/dashboard/chat` | Chat Hub — OpenAI, Claude, Gemini, Grok, Higgsfield |
| `/dashboard/thumbnails` | AI Thumbnail Generator (6 DALL-E 3 variants) |
| `/dashboard/seo` | AI SEO Suite — titles, descriptions, hashtags, scores |
| `/dashboard/templates` | Template System — create and use reusable templates |
| `/dashboard/costs` | Cost Tracker — AI spending analytics |

### Phase 3 — Social Media

| Route | Description |
|---|---|
| `/dashboard/social/accounts` | Connect YouTube channels and Facebook pages |
| `/dashboard/social/youtube` | Upload videos, Smart Metadata AI, Community Posts |
| `/dashboard/social/facebook` | Compose Feed, Reel, Story, Carousel posts |
| `/dashboard/social/scheduler` | Unified post queue + job audit log |

### Phase 5 — Scheduling

| Route | Description |
|---|---|
| `/dashboard/schedule/calendar` | FullCalendar UI — drag-and-drop scheduling |
| `/dashboard/schedule/bulk` | Bulk Schedule — create N posts with intervals |
| `/dashboard/schedule/cross-post` | Cross Post — same content to 5 platforms |
| `/dashboard/schedule/queue` | Queue Monitor — real-time BullMQ job status |

### Phase 6 — Agency

| Route | Description |
|---|---|
| `/dashboard/agency` | Agency dashboard — overview, team members, create agency |
| `/dashboard/agency/clients` | Client management — CRUD, portal links |
| `/dashboard/agency/approvals` | Content approval workflow — submit/review/approve |
| `/dashboard/agency/invoices` | Invoice builder — create, issue, track payments |
| `/dashboard/agency/white-label` | White label settings — domain, colors, branding, CSS |
| `/dashboard/agency/analytics` | Agency KPIs — revenue, top clients, approval stats |
| `/dashboard/monetization` | Monetization Tracker — YT AdSense, TikTok, affiliate, etc. |

### Client Portal (Public)

| Route | Description |
|---|---|
| `/portal/[token]` | Client portal — no auth, magic-link access |

---

## 14. API Routes Reference

### Phase 1 — Core

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/webhooks/clerk` | Clerk webhook (user sync) |
| `GET` | `/api/higgsfield/generate` | Submit generation job |
| `GET` | `/api/higgsfield/poll/[jobId]` | Poll job status |
| `GET/DELETE` | `/api/higgsfield/jobs` | List/delete jobs |
| `GET/POST/PATCH/DELETE` | `/api/settings/api-keys` | API key management |
| `GET/DELETE/PATCH` | `/api/media` | Media library |

### Phase 2 — AI Tools

| Method | Route | Description |
|---|---|---|
| `GET/POST` | `/api/chat/sessions` | List/create chat sessions |
| `GET/PATCH/DELETE` | `/api/chat/sessions/[id]` | Session management |
| `POST` | `/api/chat/send` | Send message (all providers) |
| `POST` | `/api/thumbnails/generate` | Generate 6 thumbnail variants |
| `GET/DELETE/PATCH` | `/api/thumbnails` | Thumbnail management |
| `POST` | `/api/seo/analyze` | Run SEO analysis |
| `GET/DELETE` | `/api/seo` | List/delete analyses |
| `GET/POST` | `/api/templates` | List/create templates |
| `GET/PATCH/DELETE` | `/api/templates/[id]` | Template management |
| `POST` | `/api/templates/[id]/use` | Apply template with variables |
| `GET` | `/api/costs` | Cost aggregation data |

### Phase 3 — Social Media

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/social/youtube/connect` | Start YouTube OAuth |
| `GET` | `/api/social/youtube/callback` | YouTube OAuth callback |
| `POST` | `/api/social/youtube/smart-metadata` | Generate AI metadata |
| `GET/POST` | `/api/social/youtube/community` | Community post management |
| `GET` | `/api/social/facebook/connect` | Start Facebook OAuth |
| `GET` | `/api/social/facebook/callback` | Facebook OAuth callback |
| `GET/POST` | `/api/social/posts` | List/create scheduled posts |
| `GET/PATCH/DELETE/POST` | `/api/social/posts/[id]` | Post management + publish now |
| `GET/PATCH/DELETE` | `/api/social/accounts` | Connected account management |
| `GET/POST` | `/api/cron/process-queue` | Cron trigger for queue processing |

### Phase 4 — Advanced AI

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/avatar/generate` | Create HeyGen/Hedra avatar video |
| `GET` | `/api/avatar/poll/[jobId]` | Poll avatar job status |
| `GET/DELETE` | `/api/avatar` | Avatar job history |
| `POST` | `/api/dubbing` | Start ElevenLabs dubbing |
| `GET` | `/api/dubbing/poll/[jobId]` | Poll dubbing status |
| `GET/DELETE` | `/api/dubbing` | Dubbing job history |
| `POST/GET` | `/api/subtitles` | Transcribe video + subtitle history |
| `GET/POST/PATCH/DELETE` | `/api/affiliate` | Affiliate link management |
| `POST` | `/api/affiliate/insert` | Auto-insert affiliate links in text |
| `GET/POST/DELETE` | `/api/tiktok/trends` | Trends list/sync/delete |
| `POST` | `/api/tiktok/trends/suggest` | AI trend suggestions for a topic |
| `POST/GET` | `/api/repurpose` | Content repurposing jobs |

### Phase 5 — Queue & Schedule

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/queue/enqueue` | Manually enqueue a post to BullMQ |
| `GET/DELETE` | `/api/queue/jobs` | Queue job list + cancel |
| `GET` | `/api/schedule/calendar` | FullCalendar event format |
| `POST/GET` | `/api/schedule/bulk` | Create/list bulk schedules |
| `POST` | `/api/schedule/cross-post` | Cross-post to multiple platforms |
| `POST` | `/api/social/posts/[id]/retry` | Manual retry a failed post |
| `GET/PATCH/DELETE` | `/api/notifications` | Notification management |

### Phase 6 — Agency & Monetization

| Method | Route | Description |
|---|---|---|
| `GET/POST/PATCH` | `/api/agency` | Agency CRUD |
| `GET/POST` | `/api/agency/clients` | Client list/create |
| `GET/PATCH/DELETE` | `/api/agency/clients/[id]` | Client management |
| `GET/POST` | `/api/agency/approvals` | Approval list/create |
| `GET/PATCH/DELETE` | `/api/agency/approvals/[id]` | Approval actions |
| `GET/POST` | `/api/agency/invoices` | Invoice list/create |
| `GET/PATCH/DELETE` | `/api/agency/invoices/[id]` | Invoice management |
| `GET/PATCH/POST` | `/api/agency/white-label` | White label config |
| `GET` | `/api/agency/analytics` | Agency analytics dashboard data |
| `GET` | `/api/client-portal/[token]` | Client portal data (public) |
| `POST` | `/api/client-portal/[token]/approve` | Client approval action (public) |
| `GET/POST` | `/api/client-portal/[token]/request` | Client content requests (public) |
| `GET/POST/PATCH/DELETE` | `/api/monetization/sources` | Revenue source management |
| `GET/POST/DELETE` | `/api/monetization/entries` | Revenue entry management |

---

## 15. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          NexusAI Platform                           │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    Next.js 15 (Vercel)                       │   │
│  │                                                             │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │   │
│  │  │   Dashboard  │  │  API Routes  │  │   Client Portal  │  │   │
│  │  │  (App Router)│  │  /api/**     │  │  /portal/[token] │  │   │
│  │  └──────────────┘  └──────┬───────┘  └──────────────────┘  │   │
│  │                           │                                 │   │
│  │  ┌─────────────────────────────────────────────────────┐   │   │
│  │  │                  Service Layer (lib/)                │   │   │
│  │  │  ai-providers │ youtube │ facebook │ tiktok │ twitter│   │   │
│  │  │  higgsfield  │ avatar  │ dubbing  │ subtitles       │   │   │
│  │  │  agency      │ whitelabel │ notifications │ queue   │   │   │
│  │  └─────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌────────────────────────┐  ┌──────────────────────────────────┐  │
│  │   PostgreSQL           │  │   Redis                          │  │
│  │   (Prisma ORM)         │  │   (BullMQ Queues)                │  │
│  │                        │  │                                  │  │
│  │   28 models            │  │   nexusai:posts (conc. 5)        │  │
│  │   Phase 1-6 schema     │  │   nexusai:notifications (10)     │  │
│  │   Encrypted tokens     │  │   nexusai:retries (3)            │  │
│  └────────────────────────┘  └──────────────────────────────────┘  │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │         BullMQ Workers (workers/index.ts)                   │   │
│  │                                                             │   │
│  │  postWorker → publish to YouTube/Facebook/Instagram/TT/X    │   │
│  │  retryWorker → exponential backoff retry                    │   │
│  │  notificationWorker → in-app + email alerts                 │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  External APIs Used:                                                │
│  • Higgsfield AI    • OpenAI / DALL-E / Whisper                    │
│  • Anthropic Claude • Google Gemini  • xAI Grok                    │
│  • ElevenLabs       • HeyGen         • Hedra                       │
│  • YouTube v3       • Facebook Graph • Instagram Graph             │
│  • TikTok Content   • Twitter API v2 • Stripe                     │
│  • Clerk Auth       • Nodemailer SMTP                              │
└─────────────────────────────────────────────────────────────────────┘
```

### Request Flow — Scheduled Post

```
1. User creates post in Dashboard → POST /api/social/posts
2. Cron (every minute) → GET /api/cron/process-queue
3. Scheduler picks due posts → marks QUEUED
4. enqueuePost() → BullMQ nexusai:posts queue
5. postWorker picks up job → dispatchPost(post)
6. Platform client called (YouTube/Facebook/etc.)
7. On success → post.status = PUBLISHED + PostingJob.status = SUCCESS
8. notificationWorker → in-app notification + optional email
9. On failure → exponential retry → FAILED after maxRetries
```

---

## 16. Security

### API Key Storage

All third-party API keys are **AES-256 encrypted** before being stored in the database:

```typescript
// lib/encryption.ts
import CryptoJS from 'crypto-js';
const KEY = process.env.ENCRYPTION_KEY;

encrypt(text)  // → AES-256 ciphertext stored in DB
decrypt(cipher) // → plaintext used only at runtime
```

Only the last 4 characters (`keyHint`) are stored in plaintext for UI display.
The full key is **never** returned in API responses.

### OAuth Token Security

- YouTube, Facebook, TikTok, Twitter tokens stored AES-256 encrypted
- Refresh tokens auto-rotate on use
- Tokens automatically refreshed before expiry (checked on each API call)
- Token-expiry notifications sent to users 7 days before expiration

### Cron Endpoint Protection

```
GET /api/cron/process-queue
Headers: x-cron-secret: <CRON_SECRET>
```

Returns 401 if secret doesn't match.

### Client Portal Security

- Client portals use cryptographically random `portalToken` (32 chars via `nanoid`)
- No password or session required — token is the credential
- Tokens can be regenerated (invalidating old magic links)
- Portal access is scoped strictly to that client's data

### Agency Permissions

Role-based access control enforced on every `/api/agency/*` route:

```
OWNER   → full access including billing and deletion
ADMIN   → full access except agency deletion
MANAGER → manage clients, projects, approvals, invoices
CREATOR → create and submit content for review
VIEWER  → read-only access
```

---

## 17. Troubleshooting

### App won't start

```
Error: Environment variable not found: DATABASE_URL
```
→ Make sure `.env.local` exists and has all REQUIRED variables.

```
PrismaClientInitializationError: Can't reach database server
```
→ Check `DATABASE_URL` is correct and your PostgreSQL server is running.

---

### Clerk auth not working

```
ClerkPublishableKeyMissingError
```
→ `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` must start with `pk_test_` or `pk_live_`.  
→ Check Clerk Dashboard → API Keys.

```
Users not syncing to database
```
→ Clerk Webhook not configured. Set up webhook at:
  `https://yourdomain.com/api/webhooks/clerk`
→ Verify `CLERK_WEBHOOK_SECRET` matches.

---

### BullMQ / Redis not working

```
Error: connect ECONNREFUSED 127.0.0.1:6379
```
→ Redis is not running. Start with: `docker run -d -p 6379:6379 redis:7-alpine`

```
Workers not processing jobs
```
→ Make sure workers are running in a **separate terminal**:
  ```bash
  npm run worker:dev
  ```
→ Workers must have access to the same `REDIS_URL` as the Next.js app.

---

### Social OAuth failing

```
redirect_uri_mismatch
```
→ The redirect URI in your OAuth app settings doesn't exactly match the one in code.  
→ Check for trailing slashes and http vs https.

```
Invalid Facebook token
```
→ Long-lived token (60 days) has expired.  
→ User must reconnect via Dashboard → Social Accounts → Reconnect.

---

### Higgsfield video not generating

```
Higgsfield API error: 401
```
→ Invalid or expired API key. User should update in Settings → API Keys.

```
Job stuck in PROCESSING
```
→ Poll timeout exceeded. Check Higgsfield API status at `status.higgsfield.ai`.  
→ Jobs automatically retry up to `pollingAttempts` times.

---

### YouTube upload failing

```
No refresh token stored – user must reconnect
```
→ The initial OAuth connection didn't return a refresh token.  
→ This happens when `prompt=consent` was not set, or user had previously granted access.  
→ Solution: User disconnects and reconnects YouTube — `prompt=consent` is always forced.

---

### Common Environment Variable Mistakes

| Wrong | Correct |
|---|---|
| `NEXT_PUBLIC_APP_URL=localhost:3000` | `NEXT_PUBLIC_APP_URL=http://localhost:3000` |
| `REDIS_URL=redis://localhost` | `REDIS_URL=redis://localhost:6379` |
| `ENCRYPTION_KEY=short` | Must be ≥32 chars: `openssl rand -base64 32` |
| Upstash with `redis://` | Use `rediss://` (double s) for TLS |

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m 'feat: add my feature'`
4. Push: `git push origin feature/my-feature`
5. Open a Pull Request

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">

Built with ❤️ using Next.js 15, Prisma, BullMQ, and 15+ third-party APIs.

**NexusAI Phase 1–6 — Complete AI Content Factory**

</div>
