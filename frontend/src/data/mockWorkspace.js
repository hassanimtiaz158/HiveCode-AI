export const PLANS = [
  {
    id: "free_tier",
    name: "Free Starter",
    tagline: "Validate your first voice-built website at zero cost.",
    monthly_token_quota: 100000,
    max_projects: 2,
    max_edits_per_month: 10,
    price_cents: 0,
    badge: "Free Forever",
    features: [
      "Up to 2 active website projects",
      "100,000 AI generation tokens / month",
      "10 surgical voice or text edits / month",
      "Sandbox build & Playwright verification",
      "Full version history & file explorer",
    ],
  },
  {
    id: "pro_tier",
    name: "Pro Merchant",
    tagline: "Built for growing shops, studios, and recurring deployments.",
    monthly_token_quota: 1000000,
    max_projects: 10,
    max_edits_per_month: 100,
    price_cents: 2900,
    badge: "Most Popular",
    features: [
      "Up to 10 active website projects",
      "1,000,000 AI generation tokens / month",
      "100 surgical voice or text edits / month",
      "Priority GitHub MCP sync & rollback",
      "Priority Human Developer marketplace matching",
    ],
  },
  {
    id: "agency_tier",
    name: "Agency Scale",
    tagline: "High-volume generation capacity for teams and digital studios.",
    monthly_token_quota: 5000000,
    max_projects: 50,
    max_edits_per_month: 500,
    price_cents: 7900,
    badge: "Scale",
    features: [
      "Up to 50 active website projects",
      "5,000,000 AI generation tokens / month",
      "500 surgical voice or text edits / month",
      "Dedicated deployment workrooms & SLA",
      "Full Langfuse trace & ledger export",
    ],
  },
];

export const INITIAL_SUBSCRIPTION = {
  id: "sub-7f4e91c0-2a18-4b7f-a8c1-001122334455",
  user_id: "usr-tariq-001",
  plan_id: "free_tier",
  status: "active",
  current_period_start: "2026-12-01T00:00:00Z",
  current_period_end: "2026-12-31T23:59:59Z",
};

export const INITIAL_USAGE_COUNTER = {
  id: "uc-2026-12-05",
  user_id: "usr-tariq-001",
  period_date: "2026-12-05",
  tokens_consumed: 42850,
  generations_count: 6,
  edits_count: 4,
};

export const SEED_USERS = [
  {
    id: "usr-tariq-001",
    email: "tariq.khan@example.com",
    full_name: "Tariq Khan",
    phone: "+923001234567",
    role: "user",
    is_active: true,
    is_verified: true,
    created_at: "2026-10-14T09:30:00Z",
    plan_id: "free_tier",
  },
  {
    id: "dev-zainab-002",
    email: "zainab.ahmed@example.com",
    full_name: "Zainab Ahmed",
    phone: "+923219876543",
    role: "developer",
    is_active: true,
    is_verified: true,
    created_at: "2026-09-03T11:15:00Z",
    plan_id: "pro_tier",
    developer_profile: {
      title: "Senior Frontend & Cloudflare Edge Specialist",
      location: "Lahore, PK",
      rating: 4.9,
      completed_deployments: 47,
      avg_turnaround: "4 hours",
      typical_quote_cents: 4500,
      availability: "Available Now",
      skills: ["Vercel", "Cloudflare Pages", "Custom DNS & SSL", "GitHub Actions", "WhatsApp Order Hooks"],
      bio: "Deployed 45+ Vite/React storefronts for retail merchants across Pakistan with zero-downtime SSL cutovers.",
    },
  },
  {
    id: "dev-bilal-003",
    email: "bilal.siddiqui@example.com",
    full_name: "Bilal Siddiqui",
    phone: "+923334455667",
    role: "developer",
    is_active: true,
    is_verified: true,
    created_at: "2026-09-18T14:20:00Z",
    plan_id: "pro_tier",
    developer_profile: {
      title: "DevOps & Custom Domain Engineer",
      location: "Karachi, PK",
      rating: 4.8,
      completed_deployments: 34,
      avg_turnaround: "6 hours",
      typical_quote_cents: 5500,
      availability: "Available Now",
      skills: ["Netlify", "AWS S3 + CloudFront", "PKNIC .pk Domains", "Safepay Webhooks", "SEO Meta Tuning"],
      bio: "Specializes in .pk domain registrar setup, PKNIC DNS records, and production analytics integration.",
    },
  },
  {
    id: "dev-ayesha-004",
    email: "ayesha.noor@example.com",
    full_name: "Ayesha Noor",
    phone: "+923458899001",
    role: "developer",
    is_active: true,
    is_verified: true,
    created_at: "2026-10-01T08:45:00Z",
    plan_id: "pro_tier",
    developer_profile: {
      title: "Full-Stack Launch & Performance Engineer",
      location: "Islamabad, PK",
      rating: 5.0,
      completed_deployments: 28,
      avg_turnaround: "3 hours",
      typical_quote_cents: 6000,
      availability: "1 Slot Open",
      skills: ["Vercel Pro", "Docker + Traefik", "Google Analytics", "Core Web Vitals", "Formspree / Resend"],
      bio: "Ensures sub-second Lighthouse performance, custom domain email routing, and responsive mobile QA before launch.",
    },
  },
  {
    id: "adm-super-005",
    email: "admin@voicetoai.com",
    full_name: "Super Admin",
    phone: "+923000000000",
    role: "admin",
    is_active: true,
    is_verified: true,
    created_at: "2026-08-20T00:00:00Z",
    plan_id: "pro_tier",
  },
];

export const INITIAL_SESSIONS = [
  {
    id: "rt-101",
    family_id: "fam-9a21-windows-chrome",
    device: "Chrome 131 on Windows 11",
    ip_hint: "192.168.1.* (Lahore)",
    created_at: "2026-12-05T00:35:00Z",
    expires_at: "2027-01-04T00:35:00Z",
    revoked_at: null,
    current: true,
  },
  {
    id: "rt-102",
    family_id: "fam-4d88-android-mobile",
    device: "Chrome Mobile on Android",
    ip_hint: "103.255.4.* (Lahore)",
    created_at: "2026-12-02T16:12:00Z",
    expires_at: "2027-01-01T16:12:00Z",
    revoked_at: null,
    current: false,
  },
];

export const INITIAL_PROJECTS = [
  {
    id: "proj-bakery-001",
    owner_id: "usr-tariq-001",
    name: "Lahore Artisanal Bakery",
    description: "Warm sourdough & custom cake storefront with WhatsApp ordering and Gulberg branch hours.",
    stack_profile: "vite-react-tailwind",
    current_version: 2,
    current_req_version: 2,
    github_repo: "hivecode-sites/lahore-artisanal-bakery",
    live_url: "https://lahorebakery.example.pk",
    created_at: "2026-11-28T10:15:00Z",
    updated_at: "2026-12-04T18:40:00Z",
    messages: [
      {
        id: "msg-001",
        project_id: "proj-bakery-001",
        role: "user",
        kind: "chat",
        content: "Build a website for my bakery in Gulberg Lahore called Lahore Artisanal Bakery. Include sourdough loaves, custom birthday cakes, prices in PKR, and a WhatsApp order button.",
        audio_s3_key: "s3://voice-inputs/usr-tariq-001/proj-bakery-001/turn-1.webm",
        created_at: "2026-11-28T10:15:10Z",
      },
      {
        id: "msg-002",
        project_id: "proj-bakery-001",
        role: "assistant",
        kind: "clarification",
        content: "Clarifying questions: (1) Preferred visual mood? (2) Delivery coverage zones? (3) Show baker story section?",
        audio_s3_key: null,
        created_at: "2026-11-28T10:15:18Z",
      },
      {
        id: "msg-003",
        project_id: "proj-bakery-001",
        role: "user",
        kind: "chat",
        content: "Warm cream and espresso brown theme, deliver across Gulberg, DHA and Model Town, yes include our head baker story.",
        audio_s3_key: "s3://voice-inputs/usr-tariq-001/proj-bakery-001/turn-2.webm",
        created_at: "2026-11-28T10:16:05Z",
      },
      {
        id: "msg-004",
        project_id: "proj-bakery-001",
        role: "system",
        kind: "build_log",
        content: "Playwright smoke check passed on v1 (0 console errors, responsive layout verified). Committed SHA a81c9f2.",
        audio_s3_key: null,
        created_at: "2026-11-28T10:18:10Z",
      },
      {
        id: "msg-005",
        project_id: "proj-bakery-001",
        role: "user",
        kind: "chat",
        content: "Add a festive winter cake box banner and Ramadan pre-order toggle on the menu page.",
        audio_s3_key: "s3://voice-inputs/usr-tariq-001/proj-bakery-001/turn-3.webm",
        created_at: "2026-12-04T18:36:00Z",
      },
      {
        id: "msg-006",
        project_id: "proj-bakery-001",
        role: "assistant",
        kind: "summary",
        content: "Surgical edit applied to data/site.json and src/components/MenuSection.tsx. Version v2 verified and committed.",
        audio_s3_key: null,
        created_at: "2026-12-04T18:40:00Z",
      },
    ],
    requirements: [
      {
        id: "req-b-1",
        project_id: "proj-bakery-001",
        n: 1,
        trigger_message_id: "msg-003",
        confirmed_at: "2026-11-28T10:16:30Z",
        diff: null,
        data: {
          business_name: "Lahore Artisanal Bakery",
          business_type: "Artisan Bakery & Custom Cakes",
          palette: { primary: "#78350f", secondary: "#d97706", background: "#fffbeb" },
          pages: ["Home", "Menu", "Story", "Contact"],
          features: ["PKR Pricing", "WhatsApp Direct Order", "Delivery Zones (Gulberg, DHA, Model Town)"],
        },
      },
      {
        id: "req-b-2",
        project_id: "proj-bakery-001",
        n: 2,
        trigger_message_id: "msg-005",
        confirmed_at: "2026-12-04T18:37:15Z",
        diff: {
          added: ["Winter Cake Box Hero Banner", "Seasonal Pre-order Filter"],
          modified: ["data/site.json menu items", "src/components/MenuSection.tsx"],
        },
        data: {
          business_name: "Lahore Artisanal Bakery",
          business_type: "Artisan Bakery & Custom Cakes",
          palette: { primary: "#78350f", secondary: "#d97706", background: "#fffbeb" },
          pages: ["Home", "Menu", "Story", "Contact"],
          features: [
            "PKR Pricing",
            "WhatsApp Direct Order",
            "Delivery Zones (Gulberg, DHA, Model Town)",
            "Seasonal Winter Box Banner",
            "Pre-order Category Toggle",
          ],
        },
      },
    ],
    decisions: [
      {
        id: "dec-b-1",
        project_id: "proj-bakery-001",
        topic: "Color Palette",
        choice: "Warm Espresso (#78350f) + Golden Amber (#d97706) on Cream (#fffbeb)",
        reason: "User explicitly requested warm cream and espresso tones matching artisanal baking.",
        source: "user",
        message_id: "msg-003",
        created_at: "2026-11-28T10:16:20Z",
      },
      {
        id: "dec-b-2",
        project_id: "proj-bakery-001",
        topic: "Checkout Integration",
        choice: "WhatsApp Pre-filled Order Deep Link (wa.me/+923001234567)",
        reason: "Fastest conversion path for local Lahore retail without requiring payment gateway setup.",
        source: "ai_inferred",
        message_id: "msg-001",
        created_at: "2026-11-28T10:16:22Z",
      },
      {
        id: "dec-b-3",
        project_id: "proj-bakery-001",
        topic: "Typography",
        choice: "Playfair Display headings paired with Inter body copy",
        reason: "Default editorial pairing for boutique food & hospitality brands.",
        source: "ai_default",
        message_id: "msg-002",
        created_at: "2026-11-28T10:16:25Z",
      },
    ],
    versions: [
      {
        id: "ver-b-1",
        project_id: "proj-bakery-001",
        n: 1,
        parent_n: null,
        requirements_n: 1,
        trigger_message_id: "msg-003",
        commit_sha: "a81c9f24d18e3b09c7224f1a90e53d120a4b9c11",
        summary: "Initial full storefront scaffold with Hero, Sourdough & Cakes Menu, Baker Story, and WhatsApp footer.",
        status: "verified",
        created_at: "2026-11-28T10:18:10Z",
        runs: [
          { id: "run-1", agent: "Router", tokens_in: 420, tokens_out: 85, cost_usd: "0.001200", ok: true, trace_id: "lf-tr-88101" },
          { id: "run-2", agent: "Planner", tokens_in: 1850, tokens_out: 940, cost_usd: "0.008400", ok: true, trace_id: "lf-tr-88102" },
          { id: "run-3", agent: "Coder", tokens_in: 6420, tokens_out: 4810, cost_usd: "0.031200", ok: true, trace_id: "lf-tr-88103" },
          { id: "run-4", agent: "PlaywrightVerifier", tokens_in: 610, tokens_out: 190, cost_usd: "0.002100", ok: true, trace_id: "lf-tr-88104" },
        ],
        files: [
          {
            id: "file-b1-1",
            path: "data/site.json",
            role: "content",
            summary: "Centralized bakery brand profile, PKR product catalog, delivery areas, and branch hours.",
            exports: ["default"],
            imports: [],
            content_hash: "e3b0c44298fc1c149afbf4c8996fb924",
            embedding_indexed: true,
            content: `{
  "brandName": "Lahore Artisanal Bakery",
  "tagline": "Slow-fermented sourdough & celebration cakes baked fresh in Gulberg III.",
  "currency": "PKR",
  "whatsappNumber": "+923001234567",
  "deliveryZones": ["Gulberg", "DHA Phase 1-6", "Model Town"],
  "products": [
    { "id": "sourdough", "name": "Country Sourdough Loaf", "pricePkr": 1150, "category": "Bread" },
    { "id": "fudge-cake", "name": "Belgian Dark Chocolate Cake", "pricePkr": 3800, "category": "Cakes" },
    { "id": "croissant-box", "name": "Butter Croissant Box (6 pcs)", "pricePkr": 2100, "category": "Pastry" }
  ]
}`,
          },
          {
            id: "file-b1-2",
            path: "src/components/Navbar.tsx",
            role: "component",
            summary: "Sticky navigation bar with brand mark, anchor links, and WhatsApp order CTA.",
            exports: ["Navbar"],
            imports: ["react", "lucide-react", "../../data/site.json"],
            content_hash: "8f434346648f6b96df89dda901c5176b",
            embedding_indexed: true,
            content: `import site from "../../data/site.json";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-amber-900/10 bg-amber-50/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <span className="font-serif text-xl font-bold text-amber-950">{site.brandName}</span>
        <nav className="hidden gap-6 text-sm font-medium text-amber-900 md:flex">
          <a href="#menu">Menu</a>
          <a href="#story">Our Story</a>
          <a href="#delivery">Delivery</a>
        </nav>
        <a
          href={\`https://wa.me/\${site.whatsappNumber.replace("+", "")}\`}
          className="rounded-xl bg-amber-900 px-4 py-2 text-sm font-semibold text-amber-50"
        >
          Order on WhatsApp
        </a>
      </div>
    </header>
  );
}`,
          },
          {
            id: "file-b1-3",
            path: "src/components/MenuSection.tsx",
            role: "component",
            summary: "Interactive menu grid displaying PKR pricing and WhatsApp quick-order buttons.",
            exports: ["MenuSection"],
            imports: ["react", "../../data/site.json"],
            content_hash: "2c26b46b68ffc68ff99b453c1d304134",
            embedding_indexed: true,
            content: `import site from "../../data/site.json";

export function MenuSection() {
  return (
    <section id="menu" className="mx-auto max-w-6xl px-6 py-16">
      <h2 className="font-serif text-3xl font-bold text-amber-950">Fresh From Our Stone Oven</h2>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {site.products.map((item) => (
          <div key={item.id} className="rounded-2xl border border-amber-900/10 bg-white p-6 shadow-sm">
            <span className="text-xs font-semibold uppercase text-amber-700">{item.category}</span>
            <h3 className="mt-2 text-lg font-semibold text-amber-950">{item.name}</h3>
            <p className="mt-3 text-xl font-bold text-amber-800">PKR {item.pricePkr.toLocaleString()}</p>
          </div>
        ))}
      </div>
    </section>
  );
}`,
          },
          {
            id: "file-b1-4",
            path: "src/App.tsx",
            role: "page",
            summary: "Root landing page composing Navbar, Hero, MenuSection, and Footer.",
            exports: ["default"],
            imports: ["./components/Navbar", "./components/MenuSection", "../data/site.json"],
            content_hash: "4b227777d4dd1fc61c6f884f48641d02",
            embedding_indexed: true,
            content: `import { Navbar } from "./components/Navbar";
import { MenuSection } from "./components/MenuSection";

export default function App() {
  return (
    <div className="min-h-screen bg-amber-50 text-amber-950">
      <Navbar />
      <main>
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h1 className="font-serif text-5xl font-bold">Handcrafted Sourdough & Cakes in Lahore</h1>
        </section>
        <MenuSection />
      </main>
    </div>
  );
}`,
          },
          {
            id: "file-b1-5",
            path: "src/index.css",
            role: "style",
            summary: "Tailwind base directives and custom editorial typography styles.",
            exports: [],
            imports: [],
            content_hash: "d4735e3a265e16eee03f59718b9b5d03",
            embedding_indexed: true,
            content: `@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  font-family: 'Inter', sans-serif;
  background-color: #fffbeb;
}`,
          },
          {
            id: "file-b1-6",
            path: "vite.config.ts",
            role: "config",
            summary: "Vite build configuration for React + TypeScript bundle.",
            exports: ["default"],
            imports: ["vite", "@vitejs/plugin-react"],
            content_hash: "4e07408562bedb8b60ce05c1decfe3ad",
            embedding_indexed: true,
            content: `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
});`,
          },
        ],
      },
      {
        id: "ver-b-2",
        project_id: "proj-bakery-001",
        n: 2,
        parent_n: 1,
        requirements_n: 2,
        trigger_message_id: "msg-005",
        commit_sha: "f409e821c07b4a21d9902b1184c90e4471d55e02",
        summary: "Added Festive Winter Cake Box banner and Pre-Order category filter via Surgical Editor.",
        status: "verified",
        created_at: "2026-12-04T18:40:00Z",
        runs: [
          { id: "run-5", agent: "Router", tokens_in: 380, tokens_out: 72, cost_usd: "0.001050", ok: true, trace_id: "lf-tr-89210" },
          { id: "run-6", agent: "ManifestLocator", tokens_in: 910, tokens_out: 140, cost_usd: "0.001950", ok: true, trace_id: "lf-tr-89211" },
          { id: "run-7", agent: "SurgicalEditor", tokens_in: 2450, tokens_out: 1120, cost_usd: "0.009800", ok: true, trace_id: "lf-tr-89212" },
          { id: "run-8", agent: "PlaywrightVerifier", tokens_in: 590, tokens_out: 175, cost_usd: "0.001900", ok: true, trace_id: "lf-tr-89213" },
        ],
        files: [
          {
            id: "file-b2-1",
            path: "data/site.json",
            role: "content",
            summary: "Updated catalog with Winter Gift Box and Pre-order seasonal tags.",
            exports: ["default"],
            imports: [],
            content_hash: "9f86d081884c7d659a2feaa0c55ad015",
            embedding_indexed: true,
            content: `{
  "brandName": "Lahore Artisanal Bakery",
  "seasonalBanner": "Winter Celebration Cake Box — Pre-order 24h ahead for Gulberg & DHA",
  "currency": "PKR",
  "whatsappNumber": "+923001234567",
  "products": [
    { "id": "sourdough", "name": "Country Sourdough Loaf", "pricePkr": 1150, "category": "Bread", "preOrder": false },
    { "id": "fudge-cake", "name": "Belgian Dark Chocolate Cake", "pricePkr": 3800, "category": "Cakes", "preOrder": true },
    { "id": "winter-box", "name": "Festive Winter Tasting Box", "pricePkr": 4500, "category": "Seasonal", "preOrder": true }
  ]
}`,
          },
          {
            id: "file-b2-2",
            path: "src/components/SeasonalBanner.tsx",
            role: "component",
            summary: "Dismissible top announcement bar highlighting winter cake pre-orders.",
            exports: ["SeasonalBanner"],
            imports: ["react", "../../data/site.json"],
            content_hash: "7b502c3a1f48c8609ae212cdfb639dee",
            embedding_indexed: true,
            content: `import site from "../../data/site.json";

export function SeasonalBanner() {
  return (
    <div className="bg-amber-900 px-4 py-2 text-center text-xs font-semibold text-amber-50">
      {site.seasonalBanner}
    </div>
  );
}`,
          },
          {
            id: "file-b2-3",
            path: "src/components/MenuSection.tsx",
            role: "component",
            summary: "Updated menu grid with interactive 'All' vs 'Pre-Order Only' category filter.",
            exports: ["MenuSection"],
            imports: ["react", "../../data/site.json"],
            content_hash: "3a7bd3e2360a3d29eea436fcfb7e44c7",
            embedding_indexed: true,
            content: `import { useState } from "react";
import site from "../../data/site.json";

export function MenuSection() {
  const [preOrderOnly, setPreOrderOnly] = useState(false);
  const items = preOrderOnly ? site.products.filter((p) => p.preOrder) : site.products;

  return (
    <section id="menu" className="mx-auto max-w-6xl px-6 py-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl font-bold text-amber-950">Fresh From Our Stone Oven</h2>
        <button
          type="button"
          onClick={() => setPreOrderOnly((v) => !v)}
          className="rounded-xl border border-amber-900/20 px-4 py-2 text-xs font-semibold text-amber-900"
        >
          {preOrderOnly ? "Showing Pre-Order Items" : "Filter: Pre-Order Only"}
        </button>
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-amber-900/10 bg-white p-6 shadow-sm">
            <span className="text-xs font-semibold uppercase text-amber-700">{item.category}</span>
            <h3 className="mt-2 text-lg font-semibold text-amber-950">{item.name}</h3>
            <p className="mt-3 text-xl font-bold text-amber-800">PKR {item.pricePkr.toLocaleString()}</p>
          </div>
        ))}
      </div>
    </section>
  );
}`,
          },
          {
            id: "file-b2-4",
            path: "src/App.tsx",
            role: "page",
            summary: "Root page updated to mount SeasonalBanner above Navbar.",
            exports: ["default"],
            imports: ["./components/SeasonalBanner", "./components/Navbar", "./components/MenuSection"],
            content_hash: "6b86b273ff34fce19d6b804eff5a3f57",
            embedding_indexed: true,
            content: `import { SeasonalBanner } from "./components/SeasonalBanner";
import { Navbar } from "./components/Navbar";
import { MenuSection } from "./components/MenuSection";

export default function App() {
  return (
    <div className="min-h-screen bg-amber-50 text-amber-950">
      <SeasonalBanner />
      <Navbar />
      <main>
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h1 className="font-serif text-5xl font-bold">Handcrafted Sourdough & Cakes in Lahore</h1>
        </section>
        <MenuSection />
      </main>
    </div>
  );
}`,
          },
        ],
      },
    ],
  },
  {
    id: "proj-dental-002",
    owner_id: "usr-tariq-001",
    name: "Zayra Dental & Smile Studio",
    description: "Modern dental clinic landing page with doctor bios, treatment estimator, and appointment booking.",
    stack_profile: "vite-react-tailwind",
    current_version: 2,
    current_req_version: 1,
    github_repo: "hivecode-sites/zayra-dental-studio",
    live_url: null,
    created_at: "2026-12-01T14:00:00Z",
    updated_at: "2026-12-03T11:20:00Z",
    messages: [
      {
        id: "msg-d-1",
        project_id: "proj-dental-002",
        role: "user",
        kind: "chat",
        content: "Create a clean teal and white website for Zayra Dental Studio in Islamabad with braces, implants, and appointment request form.",
        audio_s3_key: "s3://voice-inputs/usr-tariq-001/proj-dental-002/turn-1.webm",
        created_at: "2026-12-01T14:00:12Z",
      },
      {
        id: "msg-d-2",
        project_id: "proj-dental-002",
        role: "assistant",
        kind: "summary",
        content: "Generated v1 with Services, Specialists, and Booking Form. v2 self-healed mobile booking drawer.",
        audio_s3_key: null,
        created_at: "2026-12-03T11:20:00Z",
      },
    ],
    requirements: [
      {
        id: "req-d-1",
        project_id: "proj-dental-002",
        n: 1,
        trigger_message_id: "msg-d-1",
        confirmed_at: "2026-12-01T14:02:00Z",
        diff: null,
        data: {
          business_name: "Zayra Dental & Smile Studio",
          business_type: "Healthcare & Orthodontics Clinic",
          palette: { primary: "#0f766e", secondary: "#0ea5e9", background: "#f8fafc" },
          pages: ["Home", "Treatments", "Doctors", "Book Appointment"],
          features: ["Appointment Request Form", "Treatment Pricing Guide", "Clinic Location Map"],
        },
      },
    ],
    decisions: [
      {
        id: "dec-d-1",
        project_id: "proj-dental-002",
        topic: "Palette & Accessibility",
        choice: "Medical Teal (#0f766e) with WCAG AAA contrast on Slate-50",
        reason: "User specified teal and white healthcare aesthetic.",
        source: "user",
        message_id: "msg-d-1",
        created_at: "2026-12-01T14:02:05Z",
      },
    ],
    versions: [
      {
        id: "ver-d-1",
        project_id: "proj-dental-002",
        n: 1,
        parent_n: null,
        requirements_n: 1,
        trigger_message_id: "msg-d-1",
        commit_sha: "c302a1199ef81002b831c7442d1a09876fe10299",
        summary: "Initial clinic build failed Playwright mobile tap-target check on booking modal.",
        status: "failed",
        created_at: "2026-12-01T14:04:10Z",
        runs: [
          { id: "run-d1", agent: "Coder", tokens_in: 5120, tokens_out: 3910, cost_usd: "0.025400", ok: true, trace_id: "lf-tr-77401" },
          { id: "run-d2", agent: "PlaywrightVerifier", tokens_in: 620, tokens_out: 210, cost_usd: "0.002200", ok: false, trace_id: "lf-tr-77402" },
        ],
        files: [
          {
            id: "file-d1-1",
            path: "src/components/BookingModal.tsx",
            role: "component",
            summary: "Appointment booking modal (v1 had small close button target).",
            exports: ["BookingModal"],
            imports: ["react"],
            content_hash: "11223344556677889900aabbccddeeff",
            embedding_indexed: true,
            content: `export function BookingModal() {
  return <div className="p-4">Booking Form v1</div>;
}`,
          },
        ],
      },
      {
        id: "ver-d-2",
        project_id: "proj-dental-002",
        n: 2,
        parent_n: 1,
        requirements_n: 1,
        trigger_message_id: "msg-d-1",
        commit_sha: "e771b99043cd2219a087615243fedcba98765432",
        summary: "Self-healing Fixer resolved mobile modal button sizing; all Playwright assertions passed.",
        status: "verified",
        created_at: "2026-12-03T11:20:00Z",
        runs: [
          { id: "run-d3", agent: "Fixer", tokens_in: 1920, tokens_out: 740, cost_usd: "0.006800", ok: true, trace_id: "lf-tr-77403" },
          { id: "run-d4", agent: "PlaywrightVerifier", tokens_in: 580, tokens_out: 165, cost_usd: "0.001800", ok: true, trace_id: "lf-tr-77404" },
        ],
        files: [
          {
            id: "file-d2-1",
            path: "data/site.json",
            role: "content",
            summary: "Clinic services, specialist profiles, and F-7 Islamabad clinic schedule.",
            exports: ["default"],
            imports: [],
            content_hash: "5feceb66ffc86f38d952786c6d696c79",
            embedding_indexed: true,
            content: `{
  "clinicName": "Zayra Dental & Smile Studio",
  "city": "F-7 Markaz, Islamabad",
  "treatments": ["Clear Aligners", "Porcelain Veneers", "Dental Implants"]
}`,
          },
          {
            id: "file-d2-2",
            path: "src/components/BookingModal.tsx",
            role: "component",
            summary: "Accessible appointment booking drawer with 44px touch targets.",
            exports: ["BookingModal"],
            imports: ["react"],
            content_hash: "6b86b273ff34fce19d6b804eff5a3f57",
            embedding_indexed: true,
            content: `export function BookingModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl">
      <button type="button" onClick={onClose} className="min-h-[44px] min-w-[44px] rounded-lg border px-3">
        Close
      </button>
      <h3 className="mt-2 text-lg font-bold text-teal-900">Book Your Consultation</h3>
    </div>
  );
}`,
          },
          {
            id: "file-d2-3",
            path: "src/api/appointments.ts",
            role: "api",
            summary: "Client-side appointment payload validation & webhook submitter.",
            exports: ["submitAppointment"],
            imports: [],
            content_hash: "d4735e3a265e16eee03f59718b9b5d03",
            embedding_indexed: true,
            content: `export async function submitAppointment(payload: { name: string; phone: string; slot: string }) {
  return { ok: true, reference: "APT-" + Date.now(), ...payload };
}`,
          },
        ],
      },
    ],
  },
];

export const INITIAL_DEPLOYMENT_REQUESTS = [
  {
    id: "dep-req-901",
    project_id: "proj-bakery-001",
    project_name: "Lahore Artisanal Bakery",
    version_id: "ver-b-2",
    version_n: 2,
    status: "quoted",
    assigned_developer_id: "dev-zainab-002",
    chat_room_id: "room-4410-bakery-v2",
    target_domain: "lahorebakery.pk",
    hosting_provider: "Cloudflare Pages",
    notes: "Please connect our PKNIC .pk domain with HTTPS and verify the WhatsApp order button on mobile.",
    live_url: null,
    scoped_github_token_hint: "ghs_ro_9aF2...x8K1 (Read-only, 4h TTL)",
    created_at: "2026-12-04T19:10:00Z",
    updated_at: "2026-12-04T20:05:00Z",
    quotes: [
      {
        id: "quote-501",
        request_id: "dep-req-901",
        amount_cents: 4500,
        currency: "USD",
        status: "submitted",
        deliverables: "Cloudflare Pages CI/CD, PKNIC DNS A/CNAME setup, SSL cert, and post-deploy mobile QA.",
        estimated_hours: 4,
        created_at: "2026-12-04T20:05:00Z",
      },
    ],
    workroom_messages: [
      {
        id: "wm-1",
        sender_name: "Tariq Khan",
        sender_role: "user",
        text: "Hi Zainab! We just verified v2 with the winter cake box banner and want it live on lahorebakery.pk.",
        created_at: "2026-12-04T19:15:00Z",
      },
      {
        id: "wm-2",
        sender_name: "Zainab Ahmed",
        sender_role: "developer",
        text: "Reviewed the repo via the scoped read-only token. Build passes cleanly! I have submitted a fixed $45.00 quote covering Cloudflare Pages + PKNIC SSL setup.",
        created_at: "2026-12-04T20:05:10Z",
      },
    ],
  },
  {
    id: "dep-req-902",
    project_id: "proj-dental-002",
    project_name: "Zayra Dental & Smile Studio",
    version_id: "ver-d-2",
    version_n: 2,
    status: "pending_assignment",
    assigned_developer_id: null,
    chat_room_id: "room-4411-dental-v2",
    target_domain: "zayradental.pk",
    hosting_provider: "Vercel",
    notes: "Need custom domain SSL, Google Maps embed verification, and clinic booking confirmation email hook.",
    live_url: null,
    scoped_github_token_hint: null,
    created_at: "2026-12-05T00:15:00Z",
    updated_at: "2026-12-05T00:15:00Z",
    quotes: [],
    workroom_messages: [
      {
        id: "wm-d-1",
        sender_name: "Tariq Khan",
        sender_role: "user",
        text: "Submitted deployment ticket for Zayra Dental v2. Waiting for developer assignment.",
        created_at: "2026-12-05T00:15:05Z",
      },
    ],
  },
  {
    id: "dep-req-900",
    project_id: "proj-bakery-001",
    project_name: "Lahore Artisanal Bakery",
    version_id: "ver-b-1",
    version_n: 1,
    status: "live_confirmed",
    assigned_developer_id: "dev-bilal-003",
    chat_room_id: "room-4380-bakery-v1",
    target_domain: "staging-bakery.hivecode.app",
    hosting_provider: "Vercel",
    notes: "Initial staging launch for stakeholder demo.",
    live_url: "https://staging-bakery.hivecode.app",
    scoped_github_token_hint: "Expired (Settled)",
    created_at: "2026-11-29T12:00:00Z",
    updated_at: "2026-11-30T15:30:00Z",
    quotes: [
      {
        id: "quote-490",
        request_id: "dep-req-900",
        amount_cents: 5000,
        currency: "USD",
        status: "accepted",
        deliverables: "Vercel staging deploy, custom subdomain, SSL verification.",
        estimated_hours: 3,
        created_at: "2026-11-29T13:00:00Z",
      },
    ],
    workroom_messages: [
      {
        id: "wm-s-1",
        sender_name: "Bilal Siddiqui",
        sender_role: "developer",
        text: "Staging site is live with HTTPS at https://staging-bakery.hivecode.app.",
        created_at: "2026-11-30T14:20:00Z",
      },
      {
        id: "wm-s-2",
        sender_name: "Tariq Khan",
        sender_role: "user",
        text: "Looks great! Confirmed live site and released escrow.",
        created_at: "2026-11-30T15:30:00Z",
      },
    ],
  },
];

export const INITIAL_PAYMENTS = [
  {
    id: "pay-1001",
    quote_id: "quote-490",
    request_id: "dep-req-900",
    amount_cents: 5000,
    gateway_ref: "SAFEPAY-TXN-884201",
    status: "released",
    created_at: "2026-11-29T14:00:00Z",
  },
];

export const INITIAL_LEDGER_ENTRIES = [
  {
    id: "le-1",
    payment_id: "pay-1001",
    account_type: "user_escrow",
    entity_id: "usr-tariq-001",
    debit_cents: 5000,
    credit_cents: 0,
    reference_memo: "Escrow deposit for dep-req-900 (Lahore Artisanal Bakery v1)",
    created_at: "2026-11-29T14:00:00Z",
  },
  {
    id: "le-2",
    payment_id: "pay-1001",
    account_type: "escrow_holding",
    entity_id: "platform-system",
    debit_cents: 0,
    credit_cents: 5000,
    reference_memo: "Escrow holding for dep-req-900 (Lahore Artisanal Bakery v1)",
    created_at: "2026-11-29T14:00:00Z",
  },
  {
    id: "le-3",
    payment_id: "pay-1001",
    account_type: "escrow_holding",
    entity_id: "platform-system",
    debit_cents: 5000,
    credit_cents: 0,
    reference_memo: "Escrow released upon client live confirmation (dep-req-900)",
    created_at: "2026-11-30T15:30:00Z",
  },
  {
    id: "le-4",
    payment_id: "pay-1001",
    account_type: "platform_commission",
    entity_id: "platform-treasury",
    debit_cents: 0,
    credit_cents: 1000,
    reference_memo: "20% platform commission on dep-req-900",
    created_at: "2026-11-30T15:30:00Z",
  },
  {
    id: "le-5",
    payment_id: "pay-1001",
    account_type: "developer_payable",
    entity_id: "dev-bilal-003",
    debit_cents: 0,
    credit_cents: 4000,
    reference_memo: "80% net developer earnings for Bilal Siddiqui (dep-req-900)",
    created_at: "2026-11-30T15:30:00Z",
  },
];

export const INITIAL_PAYOUT_PERIODS = [
  { id: "pp-2026-11", period_month: "2026-11", status: "closed" },
  { id: "pp-2026-12", period_month: "2026-12", status: "open" },
];

export const INITIAL_PAYOUTS = [
  {
    id: "po-2026-11-bilal",
    period_id: "pp-2026-11",
    period_month: "2026-11",
    developer_id: "dev-bilal-003",
    developer_name: "Bilal Siddiqui",
    total_cents: 4000,
    status: "paid",
    paid_at: "2026-12-01T10:00:00Z",
  },
  {
    id: "po-2026-12-zainab",
    period_id: "pp-2026-12",
    period_month: "2026-12",
    developer_id: "dev-zainab-002",
    developer_name: "Zainab Ahmed",
    total_cents: 11200,
    status: "pending",
    paid_at: null,
  },
];
