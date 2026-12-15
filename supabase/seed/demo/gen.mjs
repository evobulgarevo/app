// Generates demo.sql: demo builders, their builds, profiles and comments for
// the AI Prompt Hackathon. Run: node supabase/seed/demo/gen.mjs
// Every demo account is marked raw_app_meta_data.hx_seed = true and cannot
// sign in (no password). remove.sql deletes all of it.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { landing, website, mockup } from "./templates.mjs";
import * as A from "./apps.mjs";
import * as G from "./games.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const uuid = (s) => {
  const h = createHash("md5")
    .update("hx-demo:" + s)
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(",")}]::text[]`;

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------
const B = {
  tyler: [
    "Tyler Brooks",
    "Denver, CO",
    "Indie game dev. I ship a tiny arcade game every week.",
    "Ten years making games nobody asked for, now making them in ten prompts. Previously gameplay engineer at a mobile studio. I care about game feel: the snap of a paddle, the half-second before a meteor hits.",
    ["Developer", "Prompt engineer"],
    true,
  ],
  ashley: [
    "Ashley Morgan",
    "Brooklyn, NY",
    "Product designer turning prompts into SaaS that looks funded.",
    "Design lead at two seed-stage startups. I use the hackathon to test how fast an idea can look real enough to pitch.",
    ["Designer", "Founder"],
    true,
  ],
  marcus: [
    "Marcus Reed",
    "Austin, TX",
    "Brand + product designer. Hardware landing pages are my thing.",
    "I help consumer hardware brands launch. Bottles, earbuds, smart locks: if it ships in a box I've probably designed the page for it.",
    ["Designer", "Marketer"],
    false,
  ],
  jasmine: [
    "Jasmine Carter",
    "Atlanta, GA",
    "Front-end engineer. Healthcare by day, hackathons by night.",
    "I build tools for nurses and clinicians at a hospital network. Fast, accessible, works on a phone in a hallway.",
    ["Developer", "Product manager"],
    true,
  ],
  megan: [
    "Megan Sullivan",
    "Boston, MA",
    "Growth marketer who learned to build. Week 50 champion.",
    "Six years in growth at consumer startups. Now I build the landing pages myself and A/B test them the same afternoon.",
    ["Marketer", "Prompt engineer"],
    true,
  ],
  derek: [
    "Derek Washington",
    "Charlotte, NC",
    "Full-stack dev and powerlifter. Building what I wish existed.",
    "Backend engineer at a fintech by day. I build fitness and audio tools on the side, mostly for myself and my gym.",
    ["Developer"],
    false,
  ],
  kayla: [
    "Kayla Thompson",
    "Nashville, TN",
    "UX designer. Habits, food and tiny delightful details.",
    "Mobile UX designer for consumer apps. I sweat the micro-interactions: the checkmark pop, the streak flame.",
    ["Designer"],
    true,
  ],
  jordan: [
    "Jordan Mitchell",
    "Seattle, WA",
    "PM who prototypes. Productivity tools for people who hate productivity tools.",
    "Product manager at a B2B software company. I prototype every idea before writing a spec.",
    ["Product manager", "Founder"],
    false,
  ],
  kevin: [
    "Kevin O'Brien",
    "Chicago, IL",
    "Freelance web designer for restaurants and local shops.",
    "I've built over 60 sites for small businesses around Chicago. Now I mock them up in a single prompt before the first meeting.",
    ["Designer", "Developer"],
    true,
  ],
  ryan: [
    "Ryan Patterson",
    "Columbus, OH",
    "Fintech PM. Budgeting nerd. Dad of three.",
    "I work on consumer banking products. On weekends I build money tools my family actually uses.",
    ["Product manager"],
    false,
  ],
  brittany: [
    "Brittany Hayes",
    "San Diego, CA",
    "Creative technologist. Wellness brands and weird little games.",
    "I make websites for studios and wellness brands, plus a game whenever the objective allows it.",
    ["Designer", "Developer"],
    true,
  ],
  lauren: [
    "Lauren Bennett",
    "Portland, OR",
    "Student at Portland State. Building in public.",
    "Computer science junior. I started with the academy and now I play the daily game every morning.",
    ["Student", "Developer"],
    true,
  ],
};

// ---------------------------------------------------------------------------
// Page data
// ---------------------------------------------------------------------------
const light = (accent, accent2, soft, extra = {}) => ({
  bg: "#ffffff",
  fg: "#0f172a",
  muted: "#5b6475",
  accent,
  accent2,
  soft,
  line: "#e8eaf0",
  ...extra,
});
const dark = (accent, accent2, soft, extra = {}) => ({
  bg: "#0b0d12",
  fg: "#f5f6f8",
  muted: "#9aa1ae",
  accent,
  accent2,
  soft,
  line: "#22262f",
  dark: true,
  band: "#151821",
  bandFg: "#f5f6f8",
  ...extra,
});

const L = {};
L.tidewell = landing({
  name: "Tidewell",
  city: "Austin, TX",
  palette: light("#0284c7", "#22d3ee", "#e0f2fe"),
  round: true,
  pill: true,
  eyebrow: "The bottle that remembers for you",
  headline: "Drink more water. <em>Without thinking about it.</em>",
  sub: "Tidewell glows gently when it's time for a sip, tracks every ounce, and syncs with your phone. 24 oz of cold, all day.",
  cta: "Pre-order — $49",
  cta2: "Watch the 60s film",
  proof: "4.9 from 2,140 early backers",
  visual: "product",
  productLabel: "TIDEWELL",
  visualItems: [
    ["64 oz", "today · goal hit"],
    ["Sip reminder", "in 12 min"],
    ["31 days", "hydration streak"],
  ],
  logos: [
    "Gear Patrol",
    "The Verge Daily",
    "Outside Weekly",
    "Product Hunt #1",
    "Wired Picks",
  ],
  featTitle: "Hydration, finally on autopilot",
  featSub: "A smart cap, a quiet glow and an app that learns your day.",
  features: [
    [
      "💧",
      "Glows, never nags",
      "A soft ring of light at your pace — no buzzing, no push notification storm.",
    ],
    [
      "📈",
      "Counts every sip",
      "Sensors in the cap measure each ounce and sync over Bluetooth to Apple Health and Google Fit.",
    ],
    [
      "❄️",
      "Cold for 24 hours",
      "Double-wall stainless steel. Dishwasher-safe body, 30-day battery in the cap.",
    ],
  ],
  stats: [
    ["2.1M", "ounces tracked last month"],
    ["83%", "of users hit their goal daily"],
    ["30 days", "per charge"],
  ],
  steps: [
    [
      "Fill it up",
      "Pair in ten seconds. Tidewell sets a goal from your weight, activity and weather.",
    ],
    [
      "Follow the glow",
      "When the ring lights up, take a sip. That's the whole system.",
    ],
    [
      "Watch the streak",
      "Weekly trends, gentle nudges, and a little celebration when you hit 30 days.",
    ],
  ],
  quotes: [
    [
      "I used to end the day with half a bottle left. Now I refill it twice before lunch.",
      "Rachel Kim",
      "Nurse, Houston",
    ],
    [
      "The glow is genius. My kids fight over who gets to tell me to drink.",
      "Brian Foster",
      "Teacher, Phoenix",
    ],
    [
      "Finally a smart bottle that doesn't feel like a gadget. It's just a great bottle.",
      "Danielle Ortiz",
      "Trail runner, Boulder",
    ],
  ],
  pricing: [
    [
      "Tidewell",
      "$49",
      "",
      "The bottle and smart cap.",
      ["24 oz stainless body", "Smart cap with glow ring", "Free app, forever"],
      "Pre-order",
    ],
    [
      "Tidewell Duo",
      "$89",
      "",
      "One for home, one for the gym.",
      [
        "Two bottles, two caps",
        "Free engraving",
        "Priority shipping in January",
      ],
      "Pre-order the Duo",
    ],
    [
      "Office pack",
      "$399",
      "/10",
      "Keep the whole team hydrated.",
      ["10 bottles", "Team leaderboard", "Custom logo print"],
      "Talk to us",
    ],
  ],
  faq: [
    [
      "When does it ship?",
      "First batch ships January 20, 2027 to the US and Canada.",
    ],
    [
      "Does the cap need charging?",
      "Every 30 days or so, via USB-C. The glow tells you when.",
    ],
    [
      "Can I put it in the dishwasher?",
      "The body yes, top rack. Hand-wash the cap.",
    ],
    [
      "What if I don't love it?",
      "Send it back within 60 days for a full refund. No questions.",
    ],
  ],
  finalTitle: "Your best hydration year starts here",
  finalSub:
    "Reserve yours now — early backers save $20 and get free engraving.",
});

L.ledgerly = landing({
  name: "Ledgerly",
  city: "Brooklyn, NY",
  palette: light("#4f46e5", "#a855f7", "#eef2ff"),
  eyebrow: "Invoicing for freelancers",
  headline: "Get paid in days, <em>not months.</em>",
  sub: "Ledgerly sends polished invoices, chases late payments for you, and sets aside your taxes automatically. Built for designers, developers and writers.",
  cta: "Start free",
  cta2: "Book a demo",
  proof: "Trusted by 18,000+ freelancers",
  visual: "dash",
  dashTitle: "Ledgerly — Overview",
  dashNav: ["Overview", "Invoices", "Clients", "Taxes", "Settings"],
  visualItems: [
    ["Paid this month", "$14,820", "+22% vs Nov"],
    ["Outstanding", "$6,250", "3 invoices"],
    ["Tax set aside", "$3,705", "25% auto"],
  ],
  dashRows: [
    ["Northwind Studio", "INV-0142", "$4,500", "ok"],
    ["Brightline Media", "INV-0141", "$2,250", "due"],
    ["Harper & Co.", "INV-0139", "$1,800", "late"],
    ["Oakridge Labs", "INV-0138", "$3,200", "ok"],
  ],
  logos: [
    "Fast Company",
    "Freelance Weekly",
    "Indie Hackers",
    "Product Hunt",
    "The Morning Brew",
  ],
  logosTitle: "Loved by readers of",
  featTitle: "Everything after “send invoice”, handled",
  featSub: "Stop being your own accounts-receivable department.",
  features: [
    [
      "⚡",
      "Invoices in 30 seconds",
      "Pick a client, add hours from your timer, hit send. Your logo, your colors, card or ACH.",
    ],
    [
      "🔁",
      "Polite, relentless reminders",
      "Ledgerly follows up at 3, 7 and 14 days past due — in your voice, so you don't have to.",
    ],
    [
      "🏦",
      "Taxes on autopilot",
      "A percentage of every payment moves to a tax vault. Quarterly estimates calculated for you.",
    ],
  ],
  stats: [
    ["$412M", "invoiced through Ledgerly"],
    ["9 days", "average time to get paid"],
    ["4.8★", "on the App Store"],
  ],
  steps: [
    [
      "Connect your bank",
      "Secure link to 12,000+ US banks. Payouts land next business day.",
    ],
    [
      "Send your first invoice",
      "Import clients from a spreadsheet or your old tool in one click.",
    ],
    [
      "Let it run",
      "Reminders, receipts and tax set-asides happen in the background.",
    ],
  ],
  quotes: [
    [
      "I got paid for a 60-day-overdue invoice two days after switching. The reminders just work.",
      "Chris Delgado",
      "Brand designer, Miami",
    ],
    [
      "Tax season used to wreck my April. This year the money was already sitting there.",
      "Amanda Lee",
      "Copywriter, Chicago",
    ],
    [
      "Clean enough that my clients compliment the invoices.",
      "Josh Turner",
      "iOS developer, Denver",
    ],
  ],
  pricing: [
    [
      "Starter",
      "$0",
      "/mo",
      "For your first clients.",
      ["5 invoices a month", "Card & ACH payments", "Automatic reminders"],
      "Start free",
    ],
    [
      "Pro",
      "$15",
      "/mo",
      "For full-time freelancers.",
      [
        "Unlimited invoices",
        "Tax vault & estimates",
        "Time tracking & expenses",
        "Custom domain emails",
      ],
      "Start 14-day trial",
    ],
    [
      "Studio",
      "$39",
      "/mo",
      "For small teams.",
      ["Up to 8 team members", "Shared clients & approvals", "QuickBooks sync"],
      "Start trial",
    ],
  ],
  faq: [
    [
      "Are there payment fees?",
      "Card payments are 2.9% + 30¢, ACH is 1% capped at $10. No Ledgerly markup on Pro.",
    ],
    [
      "Is my money safe?",
      "Funds are held at FDIC-insured partner banks. We're SOC 2 Type II audited.",
    ],
    [
      "Can I import from another tool?",
      "Yes — FreshBooks, Wave, QuickBooks and CSV imports are one click.",
    ],
    [
      "Do my clients need an account?",
      "No. They pay from a link in the email.",
    ],
  ],
  finalTitle: "Your next invoice could be your fastest paid",
  finalSub: "Free for your first five invoices. No credit card.",
});

L.shiftswap = landing({
  name: "Shiftswap",
  city: "Atlanta, GA",
  palette: light("#0d9488", "#0891b2", "#ccfbf1"),
  pill: true,
  eyebrow: "Built with 400 nurses",
  headline: "Trade shifts in a tap. <em>Not a group text.</em>",
  sub: "Shiftswap lets nurses post, swap and pick up shifts in seconds — with manager approval built in and overtime rules checked automatically.",
  cta: "Get it for your unit",
  cta2: "See it on a phone",
  proof: "Live at 38 hospitals across the Southeast",
  visual: "phone",
  phoneSub: "Open shifts · ICU",
  visualItems: [
    ["Sat · 7a–7p", "ICU · Charge nurse needed", "+$12/hr"],
    ["Sun · 7p–7a", "Med-surg · 2 open", "Swap"],
    ["Tue · 7a–3p", "ER triage", "Pick up"],
    ["Thu · 3p–11p", "L&D · Approved", "✓"],
  ],
  phoneCta: "Post a swap",
  logos: [
    "Becker's Health IT",
    "Nurse.org",
    "Modern Healthcare",
    "HealthTech Mag",
    "AJN",
  ],
  featTitle: "The shift board your unit actually uses",
  featSub: "Designed on night shifts, tested in break rooms.",
  features: [
    [
      "🔄",
      "Swap in two taps",
      "Post a shift, get matched with qualified colleagues, done. No more 40-person group texts.",
    ],
    [
      "✅",
      "Approvals that don't stall",
      "Managers approve from a push notification. Rules for overtime, certifications and rest are checked first.",
    ],
    [
      "💵",
      "Incentives, visible",
      "Premium pay on hard-to-fill shifts shows up right on the card. Pick-ups went up 31% in pilots.",
    ],
  ],
  stats: [
    ["12,000+", "shifts swapped"],
    ["4 min", "median time to fill"],
    ["31%", "more pickups on hard shifts"],
  ],
  steps: [
    [
      "Your unit joins",
      "We import the schedule from your scheduling system in an afternoon.",
    ],
    ["Nurses download", "iOS and Android, sign in with hospital SSO."],
    [
      "Swaps flow",
      "Managers see everything in one dashboard, with a full audit log.",
    ],
  ],
  quotes: [
    [
      "I traded a Christmas Eve shift in four minutes from the parking garage. Life-changing.",
      "Tasha Williams",
      "RN, Piedmont",
    ],
    [
      "My approval queue went from 30 texts a day to one swipe.",
      "Mike Donovan",
      "Nurse manager, Charlotte",
    ],
    [
      "Finally something built by people who've worked a 12.",
      "Erin Castillo",
      "ICU charge nurse",
    ],
  ],
  pricing: null,
  faq: [
    [
      "Does it work with our scheduling system?",
      "We integrate with the major scheduling platforms and can import CSV for the rest.",
    ],
    [
      "Is it HIPAA compliant?",
      "Shiftswap holds no patient data. We're SOC 2 Type II and sign BAAs on request.",
    ],
    ["What does it cost?", "Per-unit pricing; pilots are free for 60 days."],
  ],
  finalTitle: "Bring Shiftswap to your unit",
  finalSub: "60-day free pilot. Most units are live within a week.",
});

L.hearth = landing({
  name: "Hearth & Hound",
  city: "Boston, MA",
  palette: light("#c2410c", "#f59e0b", "#ffedd5", {
    bg: "#fffaf5",
    fg: "#2a1a0f",
    muted: "#7a6556",
    line: "#f1e4d6",
  }),
  serif: true,
  pill: true,
  eyebrow: "Boston's coziest dog daycare",
  headline: "A second home <em>for your best friend.</em>",
  sub: "Supervised play, nap pods, live webcams and a report card every evening. Book a day, a week or a whole vacation in under a minute.",
  cta: "Book a free trial day",
  navCta: "Book now",
  proof: "4.9★ from 1,300+ Boston pup parents",
  visual: "phone",
  phoneSub: "Today at daycare",
  visualItems: [
    ["Biscuit 🐶", "Napping in pod 4 · 1:42 pm", "😴"],
    ["Play group B", "Fetch with Luna & Max", "Live"],
    ["Lunch", "Ate everything (as usual)", "✓"],
    ["Pick-up", "Window 5–7 pm", "6:15"],
  ],
  phoneCta: "Watch the live cam",
  logos: [
    "Boston Globe",
    "Boston Magazine",
    "Best of Boston 2026",
    "WBUR",
    "Yelp Top 100",
  ],
  featTitle: "Days they'll talk about (if they could)",
  featSub: "Small groups, certified handlers, and a lot of tennis balls.",
  features: [
    [
      "🎾",
      "Play by temperament",
      "Dogs are grouped by size and energy — the zoomies crowd and the couch potatoes both get their day.",
    ],
    [
      "📹",
      "Live cams, all day",
      "Peek in from the app anytime. Plus photos and a report card at pick-up.",
    ],
    [
      "🛁",
      "Spa & sleepovers",
      "Baths, nail trims and overnight boarding in private suites with a bedtime story (really).",
    ],
  ],
  stats: [
    ["1:8", "handler-to-dog ratio"],
    ["9,400", "happy days last year"],
    ["2", "locations: Back Bay & Somerville"],
  ],
  steps: [
    [
      "Meet & greet",
      "A free trial day so we can learn your dog's personality.",
    ],
    ["Book in the app", "Daycare, boarding and grooming, in a few taps."],
    [
      "Get the report card",
      "Photos, naps, potty breaks and friends made — every day.",
    ],
  ],
  quotes: [
    [
      "Biscuit literally pulls me to the door every morning. That says it all.",
      "Sarah Mitchell",
      "Back Bay",
    ],
    [
      "The live cam is my favorite part of the workday, no contest.",
      "Dan Kowalczyk",
      "Somerville",
    ],
    [
      "They noticed my pup was limping before I did. Real care.",
      "Priya Desai",
      "Cambridge",
    ],
  ],
  pricing: [
    [
      "Day pass",
      "$48",
      "/day",
      "Drop in when you need.",
      ["Full day of play", "Live webcam", "Daily report card"],
      "Book a day",
    ],
    [
      "10-day pack",
      "$420",
      "",
      "Our most popular.",
      ["Save $60", "Priority booking", "Free bath every 10 days"],
      "Buy the pack",
    ],
    [
      "Unlimited",
      "$795",
      "/mo",
      "For every weekday.",
      ["Daycare Mon–Fri", "Two free grooms a month", "10% off boarding"],
      "Join",
    ],
  ],
  faq: [
    [
      "What vaccines are required?",
      "Rabies, DHPP and Bordetella, plus a negative fecal test once a year.",
    ],
    ["Do you take puppies?", "Yes, from 14 weeks, in our separate puppy room."],
    [
      "What if my dog doesn't get along?",
      "We'll call you, and they'll get one-on-one time with a handler instead.",
    ],
  ],
  finalTitle: "Their first day is on us",
  finalSub: "Book a free trial day at Back Bay or Somerville.",
});

L.fieldnote = landing({
  name: "Fieldnote",
  city: "Seattle, WA",
  palette: dark("#facc15", "#fb923c", "rgba(250,204,21,.1)", {
    onAccent: "#111",
  }),
  eyebrow: "AI notes for job sites",
  headline: "Talk through the walk. <em>Get the report.</em>",
  sub: "Fieldnote turns a contractor's voice memo into a clean site report — punch list, photos, materials and next steps — before you're back in the truck.",
  cta: "Try it free",
  proof: "Used on 2,600+ job sites",
  visual: "dash",
  dashTitle: "Fieldnote — Site report",
  dashNav: ["Reports", "Punch lists", "Photos", "Crew", "Exports"],
  visualItems: [
    ["Reports this week", "37", "+9"],
    ["Open punch items", "18", "6 urgent"],
    ["Hours saved", "22.5", "this month"],
  ],
  dashRows: [
    ["1412 Pine St — kitchen", "Drywall, electrical", "Done", "ok"],
    ["Ballard duplex", "Framing inspection", "Thu", "due"],
    ["Capitol Hill reno", "Tile delayed", "Late", "late"],
    ["Fremont ADU", "Final walk", "Done", "ok"],
  ],
  logos: ["ENR", "Builder Magazine", "Remodeling", "GeekWire", "Pro Builder"],
  featTitle: "Stop typing reports at 9 pm",
  featSub: "Walk the site, talk normally, and Fieldnote does the paperwork.",
  features: [
    [
      "🎙️",
      "Just talk",
      "Works with gloves on, in loud rooms, with jargon. “Outlet by the island's dead, need an electrician Thursday.”",
    ],
    [
      "📋",
      "Instant punch lists",
      "Action items are pulled out, assigned to trades and tracked until done.",
    ],
    [
      "📤",
      "Client-ready PDFs",
      "Branded reports with photos, sent to the homeowner automatically.",
    ],
  ],
  stats: [
    ["6 min", "from walk to report"],
    ["2,600+", "job sites"],
    ["4.5 hrs", "saved per PM per week"],
  ],
  steps: [
    ["Record the walk", "Tap once and talk. Snap photos as you go."],
    [
      "Review in 30 seconds",
      "Fieldnote drafts the report; fix anything with a tap.",
    ],
    ["Send it", "To the client, the crew or your PM software."],
  ],
  quotes: [
    [
      "My guys actually do the punch list now because it's in their phone, not my notebook.",
      "Steve Harmon",
      "GC, Tacoma",
    ],
    [
      "Clients think I hired an office manager.",
      "Luis Ramirez",
      "Remodeler, Spokane",
    ],
    [
      "Saves me every evening. Every single one.",
      "Karen Walsh",
      "Project manager, Bellevue",
    ],
  ],
  pricing: [
    [
      "Solo",
      "$29",
      "/mo",
      "One PM, unlimited reports.",
      ["Voice-to-report", "Punch lists", "PDF exports"],
      "Start free",
    ],
    [
      "Crew",
      "$79",
      "/mo",
      "Up to 10 people.",
      ["Everything in Solo", "Assign to trades", "Client portal"],
      "Start trial",
    ],
    [
      "Company",
      "Custom",
      "",
      "For builders with many crews.",
      ["Procore & Buildertrend sync", "SSO", "Dedicated support"],
      "Contact sales",
    ],
  ],
  faq: [
    [
      "Does it work offline?",
      "Yes. It records offline and syncs when you get signal.",
    ],
    ["What languages?", "English and Spanish today, with more on the way."],
    ["Can I edit the report?", "Everything is editable before you send it."],
  ],
  finalTitle: "Your evenings back, starting tomorrow",
  finalSub: "14 days free. Set up in five minutes.",
});

L.quietly = landing({
  name: "Quietly",
  city: "Charlotte, NC",
  palette: dark("#818cf8", "#c084fc", "rgba(129,140,248,.12)"),
  pill: true,
  round: true,
  eyebrow: "Sleep earbuds",
  headline: "Silence the snoring. <em>Keep the alarm.</em>",
  sub: "Quietly are the smallest noise-masking sleep earbuds we could make — soft enough for side sleepers, smart enough to let your alarm through.",
  cta: "Reserve a pair",
  cta2: "Hear the difference",
  proof: "4.7★ from 3,900 reviews",
  visual: "product",
  productLabel: "QUIETLY",
  visualItems: [
    ["−38 dB", "masking"],
    ["10 hrs", "battery a night"],
    ["Alarm only", "everything else silent"],
  ],
  logos: ["Wirecutter", "CNET", "Men's Health", "Sleep Review", "Engadget"],
  featTitle: "Engineered for 8 hours, not 8 minutes",
  featSub:
    "Most earbuds are built for commutes. These are built for your pillow.",
  features: [
    [
      "🌙",
      "Side-sleeper soft",
      "Medical-grade silicone that sits flush in your ear. No pressure points.",
    ],
    [
      "🔔",
      "Smart pass-through",
      "Your alarm and calls from favorites get through. Snoring and sirens don't.",
    ],
    [
      "🔋",
      "All night, every night",
      "10 hours of masking sound, wireless charging case with 5 recharges.",
    ],
  ],
  stats: [
    ["38 dB", "noise masked"],
    ["94%", "fall asleep faster"],
    ["3.1 g", "per earbud"],
  ],
  steps: [
    ["Pick a soundscape", "Rain, brown noise, ocean or your own."],
    ["Set your alarm", "Quietly wakes you gently, and nobody else."],
    [
      "Check your sleep",
      "Nightly trends in the app — without a ring or a watch.",
    ],
  ],
  quotes: [
    [
      "My husband snores like a leaf blower. I haven't heard it in two months.",
      "Jennifer Lopez-Grant",
      "Raleigh",
    ],
    [
      "I sleep on my side and these are the first ones I don't feel.",
      "Aaron Patel",
      "Nurse, night shifts",
    ],
    [
      "The alarm-only mode is the killer feature. Nothing else does it.",
      "Mark Rivera",
      "Firefighter, Durham",
    ],
  ],
  pricing: null,
  faq: [
    [
      "Do they play music?",
      "They play masking sounds and podcasts, but they're tuned for sleep, not bass.",
    ],
    ["How long is the warranty?", "Two years, including battery."],
    ["When do they ship?", "Reservations ship in February 2027."],
  ],
  finalTitle: "Reserve your pair — $20 off at launch",
  finalSub: "Fully refundable. Ships February 2027.",
});

L.sprout = landing({
  name: "Sprout Box",
  city: "Columbus, OH",
  palette: light("#16a34a", "#84cc16", "#dcfce7", { bg: "#fbfdf7" }),
  round: true,
  pill: true,
  eyebrow: "Gardening kits for kids",
  headline: "Little hands. <em>Real gardens.</em>",
  sub: "A monthly box with seeds, soil, a picture-book guide and a growing challenge. Ages 4–10. Screen-free and mess-managed.",
  cta: "Get your first box",
  proof: "Loved by 22,000 families",
  visual: "phone",
  phoneSub: "December box",
  visualItems: [
    ["Windowsill herbs", "Basil, chives, parsley", "Day 4"],
    ["Growth chart", "Ella's basil: 2.1 in", "📏"],
    ["Challenge", "Draw your sprout", "⭐"],
  ],
  phoneCta: "Track our garden",
  logos: [
    "Parents",
    "Good Housekeeping",
    "Today Show",
    "Fatherly",
    "Scary Mommy",
  ],
  featTitle: "Everything a kid needs to grow something",
  featSub: "Each box is designed with elementary teachers and real gardeners.",
  features: [
    [
      "🌱",
      "Sprouts in 5 days",
      "We pick fast, forgiving plants so kids see results before they lose interest.",
    ],
    [
      "📖",
      "A story, not a manual",
      "Each guide is a picture book starring Pip the worm, with steps hidden in the story.",
    ],
    [
      "🏅",
      "Badges & challenges",
      "Measure, draw and taste what you grow. Collect a badge for every box.",
    ],
  ],
  stats: [
    ["22K", "families growing"],
    ["96%", "of kids got a sprout"],
    ["$24", "a month, cancel anytime"],
  ],
  steps: [
    ["Pick an age", "4–6 or 7–10. We tailor the plants and the reading level."],
    ["Plant together", "Everything's in the box, down to the drip tray."],
    ["Grow & collect", "A new plant, story and badge every month."],
  ],
  quotes: [
    [
      "My son checks his peas before he checks the iPad. I'll take it.",
      "Melissa Grant",
      "Mom of two, Dayton",
    ],
    [
      "The worm book is genuinely funny. We read it at bedtime.",
      "Ben Carter",
      "Dad, Cleveland",
    ],
    [
      "Perfect gift for my granddaughter in an apartment.",
      "Linda Shaw",
      "Grandma, Cincinnati",
    ],
  ],
  pricing: [
    [
      "Monthly",
      "$24",
      "/box",
      "Cancel anytime.",
      ["Seeds, soil & pots", "Picture-book guide", "Free shipping"],
      "Start monthly",
    ],
    [
      "6 months",
      "$129",
      "",
      "Best for gifting.",
      ["Save $15", "Gift message & wrap", "Bonus tool kit"],
      "Gift it",
    ],
    [
      "Classroom",
      "$199",
      "/mo",
      "For 25 kids.",
      ["Teacher guide", "25 mini kits", "Science standards aligned"],
      "For schools",
    ],
  ],
  faq: [
    [
      "Is it messy?",
      "Soil comes in compressed discs that expand with water. Minimal mess, we promise.",
    ],
    ["What if nothing grows?", "We'll send a replacement kit, free."],
    ["Can I skip a month?", "Yes, skip or pause from your account anytime."],
  ],
  finalTitle: "Plant something together this weekend",
  finalSub: "First box ships in 2 days. 20% off with code GROW.",
});

const W = {};
W.copper = website({
  name: "Copper Kettle",
  since: "Coffee · Chicago · Est. 2014",
  palette: {
    bg: "#fffaf3",
    fg: "#2b1a12",
    muted: "#7c6656",
    accent: "#b45309",
    soft: "#fdecd8",
    line: "#eedfcd",
    map: "#eadfce",
  },
  serif: true,
  barText: "☕ Holiday blend is back — order beans for pickup",
  kicker: "Roasted in Logan Square",
  headline: "Slow coffee for<br>fast mornings.",
  sub: "Small-batch beans roasted every Tuesday, pastries from our neighbors, and a corner table with your name on it.",
  cta: "Order ahead",
  heroBg:
    "radial-gradient(circle at 75% 35%,#f59e0b 0,#b45309 22%,transparent 45%),linear-gradient(135deg,#3b2416,#1a0f09 70%)",
  shapes: [
    "width:260px;height:260px;right:8%;top:12%;background:radial-gradient(circle,#fcd34d55,transparent 70%)",
  ],
  info: [
    ["Open today", "6:30 am – 6 pm"],
    ["Find us", "2611 N Milwaukee Ave"],
    ["Call", "(773) 555-0142"],
  ],
  aboutTitle: "A neighborhood café with a roaster in the back",
  about: [
    "We started Copper Kettle with one secondhand roaster and a promise to know every regular by name. Ten years later we roast 400 pounds a week and still remember your order.",
    "Our beans come from three farms we've visited ourselves, in Huila, Sidama and Antigua.",
  ],
  owner: "Maria & Tom Kowalski, owners",
  collage: [
    ["linear-gradient(160deg,#78350f,#1c0f08)", "The roaster, every Tuesday"],
    ["linear-gradient(160deg,#d97706,#92400e)", "Holiday blend"],
    ["linear-gradient(160deg,#a16207,#422006)", "Morning bar"],
  ],
  menuTitle: "Menu",
  menu: [
    [
      "Coffee",
      [
        ["Drip of the day", "Rotating single origin", "$3.25"],
        ["Cortado", "Double shot, equal milk", "$4.50"],
        [
          "Honey oat latte",
          "Local honey, oat milk, cinnamon",
          "$6.00",
          "Fan favorite",
        ],
        ["Cold brew", "Steeped 18 hours", "$5.00"],
        ["Pour-over", "Ask about this week's beans", "$6.50"],
        [
          "Maple cortado",
          "Vermont maple, a pinch of salt",
          "$5.25",
          "Seasonal",
        ],
      ],
    ],
    [
      "Bakery",
      [
        ["Cardamom bun", "From Sugar Bowl Bakery", "$4.75", "Sells out"],
        ["Almond croissant", "Twice-baked", "$5.00"],
        ["Breakfast sandwich", "Egg, cheddar, bacon jam, brioche", "$8.50"],
        ["Banana bread", "Brown butter, walnuts", "$3.75"],
      ],
    ],
    [
      "Beans",
      [
        ["Holiday blend", "Cherry, cocoa, orange peel · 12 oz", "$18"],
        ["Huila, Colombia", "Caramel, red apple · 12 oz", "$19"],
        ["Sidama, Ethiopia", "Blueberry, jasmine · 12 oz", "$21"],
        ["Decaf Antigua", "Swiss water process · 12 oz", "$17"],
      ],
    ],
  ],
  rating: "4.8",
  reviewCount: "1,284",
  reviews: [
    [
      "Best cortado in Chicago and the cardamom buns are illegal-level good.",
      "Jake M.",
      "Logan Square · Google",
    ],
    [
      "My remote-work office three days a week. Fast wifi, great music, kind people.",
      "Hannah R.",
      "Avondale · Yelp",
    ],
    [
      "Bought the holiday blend as a gift and now I'm hooked myself.",
      "Carlos V.",
      "Wicker Park · Google",
    ],
  ],
  address: ["2611 N Milwaukee Ave", "Chicago, IL 60647"],
  phone: "(773) 555-0142",
  hours: [
    ["Monday", "6:30 am – 6 pm"],
    ["Tuesday", "6:30 am – 6 pm"],
    ["Wed – Fri", "6:30 am – 6 pm"],
    ["Saturday", "7 am – 5 pm"],
    ["Sunday", "7 am – 3 pm"],
  ],
  formOptions: [
    "Pickup: holiday blend",
    "Pickup: a dozen buns",
    "Reserve the back room",
  ],
  footer: "Slow coffee for fast mornings, since 2014.",
});

W.smokehouse = website({
  name: "Lone Star Smokehouse",
  since: "Texas BBQ · Since 1998",
  palette: {
    bg: "#faf7f2",
    fg: "#1c1410",
    muted: "#6f5f52",
    accent: "#b91c1c",
    soft: "#fde2e2",
    line: "#e9dfd3",
    map: "#e6ddd0",
  },
  square: true,
  barText: "🔥 Brisket sells out by 2 pm on weekends — pre-order for pickup",
  kicker: "Post oak · 14 hours · No shortcuts",
  headline: "Smoked low.<br>Served proud.",
  sub: "Central Texas barbecue the way Pop taught us — salt, pepper, post oak and patience. Lines move fast, we promise.",
  cta: "Pre-order brisket",
  heroBg:
    "radial-gradient(circle at 70% 60%,#ea580c 0,#7f1d1d 30%,transparent 60%),linear-gradient(160deg,#292524,#0c0a09)",
  shapes: [
    "width:340px;height:340px;right:6%;bottom:-60px;background:radial-gradient(circle,#f9731666,transparent 70%)",
  ],
  info: [
    ["Pit opens", "11 am, Tue – Sun"],
    ["Find us", "4820 Burnet Rd, Austin"],
    ["Catering", "(512) 555-0198"],
  ],
  aboutTitle: "Three generations, one pit",
  about: [
    "Pop Washington started smoking brisket in his backyard in Lockhart. His grandson runs the pit today, starting fires at 3 am so you can eat at 11.",
    "Everything is made in-house: the sausage, the pickles, the banana pudding.",
  ],
  owner: "The Washington family",
  collage: [
    ["linear-gradient(160deg,#7f1d1d,#1c1917)", "The offset pit"],
    ["linear-gradient(160deg,#c2410c,#431407)", "Prime brisket"],
    ["linear-gradient(160deg,#a16207,#292524)", "Sunday sides"],
  ],
  menuTitle: "Menu",
  menuKicker: "By the pound or by the plate",
  menu: [
    [
      "Meats",
      [
        [
          "Prime brisket",
          "Moist or lean, 14-hour post oak",
          "$32/lb",
          "Famous",
        ],
        ["Pork ribs", "Black pepper bark", "$26/lb"],
        ["Jalapeño cheddar sausage", "Made in-house", "$16/lb"],
        ["Turkey breast", "Butter-basted", "$24/lb"],
        ["Beef rib", "Saturday only", "$38/lb", "Weekends"],
        ["Pulled pork", "Carolina vinegar on the side", "$22/lb"],
      ],
    ],
    [
      "Plates",
      [
        ["Two-meat plate", "Two sides, pickles, onions, bread", "$24"],
        ["Three-meat plate", "The works", "$31"],
        ["Brisket sandwich", "Chopped, pickles, onions", "$14"],
        ["Frito pie", "Chopped brisket, chili, cheddar", "$13"],
      ],
    ],
    [
      "Sides",
      [
        ["Mac & cheese", "Three cheeses", "$5"],
        ["Pinto beans", "With burnt ends", "$5"],
        ["Jalapeño slaw", "", "$4"],
        ["Banana pudding", "Nilla wafers, real custard", "$6", "Don't skip"],
      ],
    ],
  ],
  rating: "4.9",
  reviewCount: "3,412",
  reviews: [
    [
      "Worth the line. Worth the drive. Worth the food coma.",
      "Matt H.",
      "Round Rock · Google",
    ],
    [
      "Ordered for our wedding rehearsal — 80 people, zero leftovers.",
      "Ashley & Ben",
      "Austin · The Knot",
    ],
    [
      "The beef rib on Saturday is a religious experience.",
      "Derrick S.",
      "San Antonio · Yelp",
    ],
  ],
  address: ["4820 Burnet Rd", "Austin, TX 78756"],
  phone: "(512) 555-0198",
  hours: [
    ["Monday", "Closed (smoking)"],
    ["Tuesday", "11 am – sold out"],
    ["Wed – Fri", "11 am – sold out"],
    ["Saturday", "10 am – sold out"],
    ["Sunday", "10 am – 4 pm"],
  ],
  formOptions: [
    "Pickup: 1 lb brisket",
    "Pickup: family pack (feeds 6)",
    "Catering inquiry",
  ],
  footer: "Central Texas barbecue since 1998. Smoked low, served proud.",
});

W.harbor = website({
  name: "Harbor Yoga",
  since: "Studio · San Diego",
  palette: {
    bg: "#f6fbfb",
    fg: "#0f2a2e",
    muted: "#5d7579",
    accent: "#0e7490",
    soft: "#d7f0f4",
    line: "#dbe9ea",
    map: "#dbeceb",
  },
  barText: "🌊 New student special: 3 classes for $39",
  kicker: "Ocean Beach · Since 2017",
  headline: "Breathe in.<br>Salt air out.",
  sub: "Vinyasa, yin and sunrise sessions a block from the pier. All levels, heated and unheated, no egos.",
  cta: "Book a class",
  heroBg: "linear-gradient(180deg,#67e8f9 0,#0891b2 45%,#164e63 100%)",
  shapes: [
    "width:420px;height:420px;left:55%;top:-120px;background:radial-gradient(circle,#fef9c3,#fde68a 30%,transparent 62%)",
  ],
  info: [
    ["Next class", "Sunrise flow · 6:15 am"],
    ["Studio", "4950 Newport Ave"],
    ["Text us", "(619) 555-0177"],
  ],
  aboutTitle: "A studio that feels like the beach",
  about: [
    "Harbor started as a sunrise class on the sand with six friends. Now it's a light-filled studio with 40 classes a week, and the sunrise class still happens on the beach every Saturday.",
    "Our teachers hold 500-hour certifications and most of them surf.",
  ],
  owner: "Brittany & the Harbor teachers",
  collage: [
    ["linear-gradient(160deg,#22d3ee,#0e7490)", "Studio A at 7 am"],
    ["linear-gradient(160deg,#fcd34d,#f97316)", "Saturday sunrise"],
    ["linear-gradient(160deg,#99f6e4,#0f766e)", "Yin & sound bath"],
  ],
  menuTitle: "Schedule",
  menuKicker: "Classes this week",
  menu: [
    [
      "Mon–Fri",
      [
        ["Sunrise flow", "6:15 am · 60 min · All levels", "Studio A"],
        [
          "Power vinyasa",
          "12:00 pm · 45 min · Heated",
          "Studio A",
          "Lunch break",
        ],
        ["Slow flow", "5:30 pm · 60 min · Beginners", "Studio B"],
        ["Yin & sound bath", "7:30 pm · 75 min", "Studio B", "Popular"],
      ],
    ],
    [
      "Weekend",
      [
        ["Beach sunrise", "Sat 6:30 am · on the sand", "Free", "Bring a towel"],
        ["Hot 60", "Sat 9 am · 60 min · 95°F", "Studio A"],
        ["Family yoga", "Sun 10 am · ages 5+", "Studio B"],
        ["Restorative", "Sun 5 pm · 75 min", "Studio B"],
      ],
    ],
    [
      "Pricing",
      [
        ["Drop-in", "Any single class", "$25"],
        ["New student", "3 classes in 3 weeks", "$39", "Best start"],
        ["10-class pack", "Valid 6 months", "$190"],
        ["Unlimited", "Monthly, auto-renew", "$149"],
      ],
    ],
  ],
  rating: "4.9",
  reviewCount: "612",
  reviews: [
    [
      "The sunrise beach class is the best way to start a Saturday in San Diego.",
      "Natalie P.",
      "Ocean Beach · Google",
    ],
    [
      "Teachers actually correct your form, kindly. I finally got my crow.",
      "Eric L.",
      "Point Loma · ClassPass",
    ],
    [
      "Clean, bright, smells amazing, and nobody judges my tight hamstrings.",
      "Monica R.",
      "Mission Beach · Yelp",
    ],
  ],
  address: ["4950 Newport Ave", "San Diego, CA 92107"],
  phone: "(619) 555-0177",
  hours: [
    ["Monday", "6 am – 9 pm"],
    ["Tuesday", "6 am – 9 pm"],
    ["Wed – Fri", "6 am – 9 pm"],
    ["Saturday", "6:30 am – 1 pm"],
    ["Sunday", "9 am – 7 pm"],
  ],
  formOptions: [
    "Sunrise flow",
    "Power vinyasa",
    "Yin & sound bath",
    "New student special",
  ],
  footer: "Breathe in, salt air out. A block from the OB pier.",
});

W.pineridge = website({
  name: "Pine Ridge Cabins",
  since: "Lodging · White Mountains, NH",
  palette: {
    bg: "#f7f8f4",
    fg: "#1a2418",
    muted: "#61705d",
    accent: "#3f6212",
    soft: "#e4eed6",
    line: "#dfe5d6",
    map: "#dde6d2",
  },
  serif: true,
  barText: "❄️ Winter weekends are booking fast — 3 cabins left for January",
  kicker: "Twelve cabins · One mountain",
  headline: "Wood stove.<br>No wifi. Perfect.",
  sub: "Hand-built cabins on 80 acres of pine forest, ten minutes from the trailheads and a world away from your inbox.",
  cta: "Check dates",
  heroBg:
    "linear-gradient(180deg,#e2e8f0 0,#cbd5e1 35%,#94a3b8 56%,#1f3d2b 56.2%,#0b2618 100%)",
  shapes: [
    "width:0;height:0;border-radius:0;filter:none;right:22%;bottom:44%;border-left:170px solid transparent;border-right:170px solid transparent;border-bottom:200px solid #64748b",
    "width:0;height:0;border-radius:0;filter:none;right:4%;bottom:44%;border-left:230px solid transparent;border-right:230px solid transparent;border-bottom:290px solid #475569",
    "width:0;height:0;border-radius:0;filter:none;right:calc(4% + 196px);bottom:calc(44% + 238px);border-left:34px solid transparent;border-right:34px solid transparent;border-bottom:52px solid #f1f5f9",
  ],
  info: [
    ["Check-in", "From 3 pm"],
    ["Location", "Lincoln, New Hampshire"],
    ["Reservations", "(603) 555-0123"],
  ],
  aboutTitle: "Built by hand, one cabin a year",
  about: [
    "Dave Sullivan built the first cabin in 2009 with lumber from the property. There are twelve now, each with a wood stove, a deck, and a view he picked personally.",
    "We stock the kitchens with local maple syrup and leave the firewood split.",
  ],
  owner: "Dave & Megan Sullivan",
  collage: [
    ["linear-gradient(160deg,#365314,#052e16)", "The Hemlock cabin"],
    ["linear-gradient(160deg,#e2e8f0,#64748b)", "January mornings"],
    ["linear-gradient(160deg,#a16207,#451a03)", "Wood stove evenings"],
  ],
  menuTitle: "Cabins",
  menuKicker: "Find your cabin",
  menu: [
    [
      "Couples",
      [
        [
          "The Hemlock",
          "Queen loft, soaking tub, mountain view",
          "$219/night",
          "Most booked",
        ],
        ["The Birch", "King bed, wood stove, hammock deck", "$199/night"],
        [
          "The Fern",
          "Tiny cabin, big skylight, dog-friendly",
          "$159/night",
          "Dogs welcome",
        ],
      ],
    ],
    [
      "Families",
      [
        ["The Lodge", "3 bedrooms, sleeps 8, game room", "$389/night"],
        ["The Maple", "2 bedrooms, bunk room, fire pit", "$289/night"],
        ["The Spruce", "2 bedrooms, creekside", "$269/night"],
      ],
    ],
    [
      "Extras",
      [
        ["Firewood bundle", "Already split, delivered", "$15"],
        ["Breakfast basket", "Eggs, bread, local syrup, coffee", "$35"],
        ["Snowshoe rental", "Per person, per day", "$12"],
      ],
    ],
  ],
  rating: "4.9",
  reviewCount: "892",
  reviews: [
    [
      "We didn't look at our phones for three days and nobody missed us.",
      "The Hendersons",
      "Hartford, CT · Airbnb",
    ],
    [
      "The Hemlock tub with snow falling outside — unreal.",
      "Katie & Mike",
      "Boston, MA · Google",
    ],
    [
      "Dave left us a hand-drawn trail map. Who does that anymore?",
      "Jon B.",
      "Portland, ME · Tripadvisor",
    ],
  ],
  address: ["212 Pine Ridge Rd", "Lincoln, NH 03251"],
  phone: "(603) 555-0123",
  hours: [
    ["Office", "8 am – 8 pm"],
    ["Check-in", "3 pm – 9 pm"],
    ["Check-out", "By 11 am"],
    ["Quiet hours", "10 pm – 7 am"],
    ["Hot tub", "Until 10 pm"],
  ],
  formOptions: ["The Hemlock", "The Birch", "The Lodge", "Any available cabin"],
  footer: "Twelve hand-built cabins in the White Mountains.",
});

const M = {};
const li = (c, t, s, e) =>
  `<div class="li"><span class="av" style="background:${c}"></span><div><b>${t}</b><small>${s}</small></div><em>${e}</em></div>`;
M.nestegg = mockup({
  name: "Nest Egg",
  kicker: "Mobile app · 3 screens",
  title: "Nest Egg — saving that feels like a game",
  sub: "Round-ups, goals and a weekly streak. Designed for people who've never had a savings habit.",
  palette: {
    bg: "#ffffff",
    fg: "#0f172a",
    muted: "#64748b",
    accent: "#7c3aed",
    accent2: "#ec4899",
    card: "#f4f2fb",
    line: "#ede9f7",
    page: "linear-gradient(160deg,#ede9fe,#fdf2f8)",
    pageFg: "#1e1b4b",
  },
  tabs: ["Home", "Goals", "Activity", "Me"],
  screens: [
    `<div class="sub">Good morning, Marcus</div><div class="hero-card"><small>Total saved</small><b>$4,286.50</b><small>▲ $64.20 this week · 12-week streak 🔥</small></div><div class="pillrow"><span class="pill on">Round-ups</span><span class="pill">Auto-save</span><span class="pill">Boosts</span></div>${li("#c4b5fd", "Starbucks", "Round-up", "+$0.65")}${li("#fbcfe8", "Target", "Round-up", "+$0.18")}${li("#a7f3d0", "Weekly auto-save", "Every Friday", "+$25.00")}${li("#fde68a", "Payday boost", "2% of paycheck", "+$38.40")}`,
    `<div class="h">Goals</div><div class="sub">3 active · 1 completed</div><div class="card"><b>🏝️ Cancún in May</b><div class="bars" style="height:8px;margin:10px 0"><span class="on" style="height:8px;flex:68"></span><span style="height:8px;flex:32"></span></div><small style="color:#64748b">$1,700 of $2,500 · on track</small></div><div class="card"><b>🚗 New tires</b><div class="bars" style="height:8px;margin:10px 0"><span class="on" style="height:8px;flex:41"></span><span style="height:8px;flex:59"></span></div><small style="color:#64748b">$328 of $800 · 6 weeks left</small></div><div class="card"><b>🛟 Emergency fund</b><div class="bars" style="height:8px;margin:10px 0"><span class="on" style="height:8px;flex:22"></span><span style="height:8px;flex:78"></span></div><small style="color:#64748b">$2,200 of $10,000</small></div><span class="btnf">+ New goal</span>`,
    `<div class="h">This month</div><div class="sub">You saved more than 84% of Nest Eggers</div><div class="ring"><div><span><b>$268</b><small>of $370 goal</small></span></div></div><div class="grid2"><div class="card"><small>Round-ups</small><b>$41.20</b></div><div class="card"><small>Auto-save</small><b>$100</b></div><div class="card"><small>Boosts</small><b>$126.80</b></div><div class="card"><small>Interest</small><b>$4.12</b></div></div><div class="bars">${[30, 45, 38, 60, 52, 75, 68].map((h, i) => `<span class="${i === 6 ? "on" : ""}" style="height:${h}%"></span>`).join("")}</div>`,
  ],
  notes: [
    [
      "Streaks over spreadsheets",
      "A weekly streak and tiny celebrations do more for habits than charts.",
    ],
    [
      "Round-ups by default",
      "Every card purchase rounds up to the next dollar into the main goal.",
    ],
    ["4.30% APY", "FDIC-insured partner bank, no fees, withdraw anytime."],
  ],
});
M.porchlight = mockup({
  name: "Porchlight Homes",
  kicker: "Real estate app · 3 screens",
  title: "Porchlight — house hunting, minus the headache",
  sub: "Commute-aware search, honest neighborhood scores and one-tap tour booking.",
  palette: {
    bg: "#ffffff",
    fg: "#111827",
    muted: "#6b7280",
    accent: "#ea580c",
    accent2: "#f59e0b",
    card: "#f6f5f3",
    line: "#efedea",
    page: "#111827",
    pageFg: "#f9fafb",
  },
  tabs: ["Search", "Saved", "Tours", "Inbox"],
  screens: [
    `<div class="h">Homes near Raleigh</div><div class="sub">Under 25 min to downtown · 3+ beds</div><div class="pillrow"><span class="pill on">Under $450k</span><span class="pill">Yard</span><span class="pill">Good schools</span></div><div class="img" style="background:linear-gradient(160deg,#fed7aa,#c2410c)"><span class="badge">New · 2 days</span></div><div class="big">$419,000</div><div class="sub" style="margin:2px 0 8px">3 bd · 2.5 ba · 1,940 sqft · 1208 Oak Hollow Dr</div><div class="img" style="height:110px;background:linear-gradient(160deg,#bfdbfe,#1d4ed8)"><span class="badge">Price drop $10k</span></div>`,
    `<div class="img" style="height:210px;margin:-10px -18px 12px;border-radius:0;background:linear-gradient(160deg,#fdba74,#9a3412)"><span class="badge">1 of 32 photos</span></div><div class="big">$419,000</div><div class="sub">1208 Oak Hollow Dr, Raleigh NC</div><div class="grid2"><div class="card"><small>Commute</small><b>18 min</b></div><div class="card"><small>Walk score</small><b>72</b></div><div class="card"><small>Schools</small><b>8/10</b></div><div class="card"><small>Est. payment</small><b>$2,640</b></div></div><span class="btnf">Book a tour</span>`,
    `<div class="h">Tours</div><div class="sub">Saturday, Dec 19</div>${li("#fdba74", "1208 Oak Hollow Dr", "10:00 am · with Jamie (agent)", "✓")}${li("#93c5fd", "44 Brookstone Ln", "11:30 am · confirmed", "✓")}${li("#86efac", "907 Wren St", "1:00 pm · pending", "…")}<div class="card" style="margin-top:12px"><b>Route planned</b><br><small style="color:#6b7280">3 homes · 41 min total driving · lunch at 12:15 near Brookstone</small></div><span class="btnf">Share with my partner</span>`,
  ],
  notes: [
    [
      "Commute first",
      "Search by drive time to work and daycare, not by zip code.",
    ],
    ["Honest scores", "Noise, flood risk and school ratings on every listing."],
    ["Tour routes", "Book three tours, get the best route and a lunch stop."],
  ],
});
M.tacoway = mockup({
  name: "Tacoway",
  kicker: "Food delivery · 3 screens",
  title: "Tacoway — tacos in 20 minutes or they're free",
  sub: "A delivery app for one thing done extremely well. Local taquerías only.",
  palette: {
    bg: "#fffdf7",
    fg: "#1c1917",
    muted: "#78716c",
    accent: "#16a34a",
    accent2: "#facc15",
    card: "#f5f1e6",
    line: "#ece6d6",
    page: "linear-gradient(160deg,#fef08a,#86efac)",
    pageFg: "#14532d",
  },
  tabs: ["Eat", "Search", "Orders", "Me"],
  screens: [
    `<div class="sub">Deliver to · 1400 Broadway, Nashville</div><div class="hero-card" style="background:linear-gradient(135deg,#16a34a,#65a30d)"><small>Taco Tuesday</small><b>2-for-1 al pastor</b><small>At 14 taquerías until midnight</small></div><div class="pillrow"><span class="pill on">🌮 All</span><span class="pill">Birria</span><span class="pill">Vegan</span><span class="pill">Breakfast</span></div>${li("#fca5a5", "La Esquina Taquería", "4.9 ★ · 14 min · $0 delivery", "🔥")}${li("#fde047", "Birria Brothers", "4.8 ★ · 18 min", "")}${li("#86efac", "Verde Vegan Tacos", "4.7 ★ · 22 min", "")}`,
    `<div class="img" style="height:180px;margin:-10px -18px 12px;border-radius:0;background:linear-gradient(160deg,#fcd34d,#b45309)"><span class="badge">La Esquina · 14 min</span></div><div class="big">Al pastor tacos</div><div class="sub">Pineapple, cilantro, onion, salsa verde · 3 tacos</div>${li("#fde68a", "Corn tortillas", "Hand-pressed", "✓")}${li("#fecaca", "Salsa roja", "Spicy", "+$0.50")}${li("#bbf7d0", "Extra guac", "", "+$1.50")}<span class="btnf">Add to order · $11.50</span>`,
    `<div class="h">On its way</div><div class="sub">Arriving 7:42 pm · 9 min</div><div class="img" style="height:200px;background:repeating-linear-gradient(90deg,#e7e5e4 0 1px,transparent 1px 34px),repeating-linear-gradient(0deg,#e7e5e4 0 1px,#f5f5f4 1px 34px)"><span class="badge">🛵 Luis · 0.8 mi away</span></div>${li("#bbf7d0", "Order picked up", "7:31 pm", "✓")}${li("#fde68a", "On the way", "Luis is riding an e-bike", "…")}<span class="btnf">Text Luis</span>`,
  ],
  notes: [
    [
      "One cuisine, perfect",
      "Every partner is a local taquería. No chains, no ghost kitchens.",
    ],
    [
      "20-minute promise",
      "If it's late, the order is on us. It's late 2% of the time.",
    ],
    ["Built for Tuesdays", "The whole app knows what day it is."],
  ],
});

// ---------------------------------------------------------------------------
// Builds. wk: weeks ago (0 = this week, starting Mon Dec 14 2026).
// ---------------------------------------------------------------------------
const builds = [
  // Week of Nov 2
  {
    k: "neon",
    by: "tyler",
    wk: 6,
    day: 2,
    kind: "game",
    html: G.neonSerpent(),
    likes: 64,
    views: 1870,
    paid: 21,
    pumps: 38,
    players: 6,
    place: 1,
    title:
      "Build a snake game that feels like an 80s arcade cabinet. Twist: it has to work with a phone swipe.",
    tagline: "Snake, but it glows. Swipe to play on your phone.",
    prompts: [
      "Make a snake game on a 22x22 grid with a dark neon look: cyan snake with glow, pink food, faint grid lines, score, best score and a speed meter. Arrow keys and WASD.",
      "Add swipe controls for phones, speed up a little every time you eat, and a game-over overlay with your score.",
      "Polish: make the snake's tail fade out, give the food a glow, add a Play button that restarts cleanly.",
    ],
  },
  {
    k: "cartwise",
    by: "lauren",
    wk: 6,
    day: 4,
    kind: "app",
    html: A.cartwise(),
    likes: 22,
    views: 640,
    paid: 4,
    pumps: 9,
    players: 1,
    title:
      "Build a working web app that sorts a grocery list by store aisle automatically.",
    tagline: "Type anything, it lands in the right aisle.",
    prompts: [
      "Build a grocery list app called Cartwise. When I type an item it should go into the right aisle automatically (produce, dairy, meat, bakery, pantry, household). Tap to check things off, show a progress bar and a rough cost estimate. Warm, clean, light design with a green accent. Add quick-add chips for common items.",
    ],
  },
  {
    k: "copper",
    by: "kevin",
    wk: 6,
    day: 5,
    kind: "website",
    html: W.copper,
    likes: 18,
    views: 520,
    paid: 3,
    pumps: 5,
    players: 4,
    place: 2,
    title:
      "Build a website for a neighborhood coffee roaster. Twist: the menu must be the star.",
    tagline: "A café site with a menu people actually read.",
    prompts: [
      "Website for Copper Kettle, a coffee roaster in Logan Square, Chicago. Warm cream and copper colors, serif headings. Hero, info bar with hours and address, our story, a tabbed menu (coffee, bakery, beans) with dotted price leaders, reviews, a map and an order-ahead form.",
      "Make the hero feel like a dark roastery with a warm glow, and add a holiday blend banner at the top.",
      "Tighten everything: fix the spacing on mobile, highlight today's hours, add 'Fan favorite' and 'Sells out' tags on the menu.",
    ],
  },
  // Week of Nov 9
  {
    k: "ledgerly",
    by: "ashley",
    wk: 5,
    day: 1,
    kind: "landing",
    html: L.ledgerly,
    likes: 71,
    views: 2410,
    paid: 34,
    pumps: 52,
    players: 5,
    place: 1,
    title:
      "Create a landing page for an invoicing tool for freelancers. Twist: show the product, not stock photos.",
    tagline:
      "Get paid in days, not months. A SaaS landing page that looks funded.",
    prompts: [
      "Landing page for Ledgerly, invoicing for freelancers. Indigo/purple, Inter-style type. Hero with headline 'Get paid in days, not months', a real-looking dashboard mock on the right with KPIs, a bar chart and invoice rows with paid/due/late states.",
      "Add a logo strip, three feature cards, a dark stats band, three steps, testimonials with real-sounding names, three-tier pricing with Pro highlighted, an FAQ and a final email capture.",
      "Make the dashboard sidebar feel real, add a sticky blurred nav and a footer with four columns.",
      "Copy pass: make every line more specific. Numbers instead of adjectives.",
      "Final polish: mobile layout, hover states on buttons, success message on the email form.",
    ],
  },
  {
    k: "paddle",
    by: "tyler",
    wk: 5,
    day: 3,
    kind: "game",
    html: G.paddlePanic(),
    likes: 33,
    views: 990,
    paid: 8,
    pumps: 14,
    players: 5,
    place: 2,
    title: "Build a brick breaker game. Twist: it gets faster every level.",
    tagline: "Five rows, three lives, zero chill.",
    prompts: [
      "Brick breaker on canvas: five colored rows, a paddle that follows the mouse, a glowing ball, score, lives and levels. Warm orange palette on near-black. Ball angle depends on where it hits the paddle. Each level the ball is faster. Touch and arrow keys too.",
    ],
  },
  {
    k: "pocketbook",
    by: "ryan",
    wk: 5,
    day: 5,
    kind: "app",
    html: A.pocketbook(),
    likes: 29,
    views: 870,
    paid: 11,
    pumps: 12,
    players: 3,
    place: 1,
    title:
      "Build a working envelope budgeting app. Twist: show how much is left, not how much you spent.",
    tagline: "Envelope budgeting that tells you what's left.",
    prompts: [
      "Envelope budgeting app called Pocketbook. A big gradient card with how much is left this month, envelopes as cards with progress bars that turn red near the limit, and a side panel to log an expense that updates everything.",
      "Add realistic December data (rent, groceries, gifts, gas), a recent transactions list, and an over-budget warning state.",
    ],
  },
  // Week of Nov 16
  {
    k: "tidewell",
    by: "marcus",
    wk: 4,
    day: 0,
    kind: "landing",
    html: L.tidewell,
    likes: 58,
    views: 2030,
    paid: 27,
    pumps: 41,
    players: 6,
    place: 1,
    title:
      "Create a landing page for a smart water bottle. Twist: no product photos allowed, draw it.",
    tagline: "Drink more water without thinking about it.",
    prompts: [
      "Landing page for Tidewell, a smart water bottle with a glowing cap. Sky blue on white, rounded pill buttons. Draw the bottle in CSS in the hero with floating stat chips around it. Pre-order CTA at $49.",
      "Add press logos, features, a stats band, how it works, testimonials, pricing (single, duo, office pack), FAQ and a final pre-order section.",
      "Make the bottle look more 3D, with a soft orb behind it. Tighten all copy.",
    ],
  },
  {
    k: "nestegg",
    by: "marcus",
    wk: 4,
    day: 3,
    kind: "mockup",
    html: M.nestegg,
    likes: 26,
    views: 760,
    paid: 6,
    pumps: 11,
    players: 1,
    title:
      "Design three mobile screens for a savings app aimed at first-time savers.",
    tagline: "Saving that feels like a game. Three iPhone screens.",
    prompts: [
      "Mockup of three iPhone screens for Nest Egg, a savings app for people who've never saved. Home with total saved and round-ups, goals with progress bars, and a monthly summary with a ring chart. Purple to pink gradient, soft background, design notes underneath.",
    ],
  },
  {
    k: "evensteven",
    by: "jasmine",
    wk: 4,
    day: 4,
    kind: "app",
    html: A.evenSteven(),
    likes: 49,
    views: 1640,
    paid: 19,
    pumps: 23,
    players: 5,
    place: 2,
    title:
      "Build a working web app that splits a restaurant bill between friends, tip included. Twist: it must work on a phone screen as well as a laptop.",
    tagline: "Split the bill, tip and tax in one screen.",
    prompts: [
      "Bill splitter called Even Steven: bill input, tip buttons (15–25%), people counter, tax, round-up toggle. A dark teal summary card with per-person amount, breakdown and each friend's share.",
      "Make it responsive, add a 'Send Venmo requests' button with a confirmation and a recent splits list.",
      "Fix rounding so the grand total is exact and make the per-person number huge.",
    ],
  },
  {
    k: "harbor",
    by: "brittany",
    wk: 4,
    day: 6,
    kind: "website",
    html: W.harbor,
    likes: 31,
    views: 910,
    paid: 7,
    pumps: 10,
    players: 4,
    place: 3,
    title: "Build a website for a yoga studio by the beach.",
    tagline: "Breathe in, salt air out.",
    prompts: [
      "Website for Harbor Yoga in Ocean Beach, San Diego. Ocean blues, a sunrise hero with a sun glow, a tabbed weekly schedule, pricing, reviews, a map, hours and a class booking form.",
      "More beachy: sun in the hero, softer type, and a free Saturday beach class highlighted.",
    ],
  },
  // Week of Nov 23
  {
    k: "shiftswap",
    by: "jasmine",
    wk: 3,
    day: 1,
    kind: "landing",
    html: L.shiftswap,
    likes: 77,
    views: 2690,
    paid: 31,
    pumps: 57,
    players: 8,
    place: 1,
    title:
      "Create a landing page for an app that lets nurses trade shifts. Twist: the hero must show the app working.",
    tagline: "Trade shifts in a tap, not a group text.",
    prompts: [
      "Landing page for Shiftswap, an app for nurses to swap and pick up shifts with manager approval. Teal palette, an iPhone in the hero showing open shifts with incentive pay. Headline 'Trade shifts in a tap. Not a group text.'",
      "Add the full page: logos from healthcare press, features, stats, three steps, nurse testimonials, FAQ about HIPAA and scheduling systems, and a pilot CTA.",
      "Copy pass from the point of view of a night-shift nurse. Specific, warm, no buzzwords.",
      "Mobile polish and make the phone mock feel real with a notch and shadows.",
    ],
  },
  {
    k: "repcount",
    by: "derek",
    wk: 3,
    day: 2,
    kind: "app",
    html: A.repcount(),
    likes: 41,
    views: 1180,
    paid: 12,
    pumps: 19,
    players: 5,
    place: 2,
    title: "Build a working workout logger for lifting.",
    tagline: "Log sets fast, see volume, catch PRs.",
    prompts: [
      "Lifting log called Repcount. Black and red. Push day with exercises as cards, a sets table, an add-set form that pre-fills the last set, PR detection with a trophy, KPIs and a weekly volume bar chart.",
      "Add a coach note card and make the chart update when I log a set.",
    ],
  },
  {
    k: "streaks",
    by: "kayla",
    wk: 3,
    day: 4,
    kind: "app",
    html: A.streaks(),
    likes: 38,
    views: 1090,
    paid: 9,
    pumps: 16,
    players: 5,
    place: 3,
    title: "Build a habit tracker that makes you want to keep going.",
    tagline: "A habit tracker with a little fire in it.",
    prompts: [
      "Dark habit tracker called Streaks. Each habit is a row with an emoji, 7 day checkboxes and a streak count. Summary cards for today, longest streak, completion rate.",
      "Each habit gets its own color, ticking today pops the box, and I can add new habits.",
      "Personalize the header ('Morning, Kayla') and make it work on a phone.",
    ],
  },
  {
    k: "pineridge",
    by: "megan",
    wk: 3,
    day: 5,
    kind: "website",
    html: W.pineridge,
    likes: 24,
    views: 700,
    paid: 5,
    pumps: 8,
    players: 3,
    place: 2,
    title:
      "Build a website for a cabin rental in the mountains. Twist: make it feel cold outside and warm inside.",
    tagline: "Wood stove. No wifi. Perfect.",
    prompts: [
      "Website for Pine Ridge Cabins in the White Mountains, NH. Forest greens, serif headings, a hero with CSS mountains, cabins as a tabbed list with prices per night, reviews, hours and a 'check dates' booking form.",
    ],
  },
  // Week of Nov 30
  {
    k: "meteor",
    by: "tyler",
    wk: 2,
    day: 0,
    kind: "game",
    html: G.meteorDrift(),
    likes: 69,
    views: 2240,
    paid: 25,
    pumps: 46,
    players: 7,
    place: 1,
    title:
      "Build a space game where you dodge things. Twist: collecting a star skips you ahead.",
    tagline: "Thread the asteroid belt. Grab the stars.",
    prompts: [
      "Canvas game: a small purple ship at the bottom dodges rotating asteroids falling from the top over a parallax starfield. Distance score climbs, stars give +50. Flame from the engine.",
      "Asteroids should be jagged polygons with a crater, spawn faster over time. Mouse, keys and touch.",
      "Add a best score, game over state and a 'Fly again' button.",
      "Juice: make the stars twinkle and the engine flame flicker.",
    ],
  },
  {
    k: "gopher",
    by: "tyler",
    wk: 2,
    day: 3,
    kind: "game",
    html: G.gopherRush(),
    likes: 37,
    views: 1120,
    paid: 10,
    pumps: 15,
    players: 4,
    place: 1,
    title: "Build a whack-a-mole game. Twist: it's a 30-second rush.",
    tagline: "Thirty seconds. Bonk every gopher.",
    prompts: [
      "Whack-a-mole called Gopher Rush with a sky and grass background, nine holes, hamster emoji gophers that pop up faster as you score, a 30 second timer, a best score and chunky cartoon buttons.",
    ],
  },
  {
    k: "porchlight",
    by: "ashley",
    wk: 2,
    day: 4,
    kind: "mockup",
    html: M.porchlight,
    likes: 44,
    views: 1300,
    paid: 14,
    pumps: 21,
    players: 5,
    place: 2,
    title: "Design three mobile screens for a house-hunting app.",
    tagline: "Commute-aware house hunting, in three screens.",
    prompts: [
      "Three phone screens for Porchlight Homes: search results with filters, a listing detail with commute, walk score, schools and payment, and a tours screen with a planned route. Orange accent on a dark page, design notes under the phones.",
      "Make the listings feel real: Raleigh addresses, price drop badges, 'new · 2 days'.",
    ],
  },
  {
    k: "deepwork",
    by: "jordan",
    wk: 2,
    day: 6,
    kind: "app",
    html: A.focus(),
    likes: 35,
    views: 980,
    paid: 8,
    pumps: 13,
    players: 5,
    place: 3,
    title: "Build a focus timer that helps you finish one thing.",
    tagline: "A pomodoro timer with a ring, sessions and tasks.",
    prompts: [
      "Pomodoro app called Deep Work. Dark slate with a mint accent. Mode switcher, a big SVG ring timer that drains, start/pause/reset, today's sessions as dots and a task list with tomato estimates.",
      "Make the timer actually work, count finished sessions, and show focused time today.",
      "Polish: tabular numbers, smoother ring, 'Working on:' label under the time.",
    ],
  },
  // Week of Dec 7
  {
    k: "hearth",
    by: "megan",
    wk: 1,
    day: 0,
    kind: "landing",
    html: L.hearth,
    likes: 82,
    views: 2980,
    paid: 38,
    pumps: 63,
    players: 8,
    place: 1,
    title:
      "Create a landing page for a dog daycare. Twist: make parents feel what their dog's day is like.",
    tagline: "A second home for your best friend.",
    prompts: [
      "Landing page for Hearth & Hound, a dog daycare in Boston. Warm cream and burnt orange, serif headings. A phone in the hero showing 'today at daycare': nap pod, play group, lunch, pick-up.",
      "Full page: press, features (play groups, live cams, spa), stats, steps, testimonials from Boston neighborhoods, pricing (day pass, 10-day pack, unlimited), FAQ about vaccines.",
      "Make it cozier: rounder buttons, warmer copy, a free trial day as the main CTA.",
      "Make the phone feel like a real app: emoji, times, a live badge.",
      "Mobile pass and a final CTA that says the first day is on us.",
      "Last pass: tighten every headline to under eight words.",
    ],
  },
  {
    k: "smokehouse",
    by: "kevin",
    wk: 1,
    day: 2,
    kind: "website",
    html: W.smokehouse,
    likes: 47,
    views: 1520,
    paid: 16,
    pumps: 22,
    players: 8,
    place: 2,
    title:
      "Build a website for a Texas barbecue joint. Twist: it must sell out the brisket.",
    tagline: "Smoked low, served proud. Since 1998.",
    prompts: [
      "Website for Lone Star Smokehouse in Austin. Smoky dark hero with an ember glow, red accent, square corners. Menu tabs for meats by the pound, plates and sides, reviews, hours with Monday closed, and a pre-order form. Banner: brisket sells out by 2 pm.",
    ],
  },
  {
    k: "fieldnote",
    by: "jordan",
    wk: 1,
    day: 3,
    kind: "landing",
    html: L.fieldnote,
    likes: 39,
    views: 1210,
    paid: 12,
    pumps: 18,
    players: 8,
    place: 3,
    title: "Create a landing page for an AI tool for contractors.",
    tagline: "Talk through the walk. Get the report.",
    prompts: [
      "Landing page for Fieldnote, voice notes to site reports for contractors. Dark with a construction-yellow accent. Dashboard mock with job sites and punch list states.",
      "Add features, stats, steps, contractor testimonials, pricing (Solo, Crew, Company) and FAQ about offline and Spanish.",
      "Copy pass in the voice of a GC: short, practical, no AI hype.",
    ],
  },
  {
    k: "cardflip",
    by: "brittany",
    wk: 1,
    day: 5,
    kind: "game",
    html: G.cardFlip(),
    likes: 28,
    views: 830,
    paid: 6,
    pumps: 9,
    players: 4,
    place: 2,
    title: "Build a memory card game with a theme.",
    tagline: "A Route 66 diner memory game.",
    prompts: [
      "Memory game themed like a 1950s diner: red and cream stripes, a neon-style sign, checkered card backs that flip in 3D to show diner food emoji. Moves, pairs and a timer, and a fun win message.",
    ],
  },
  // This week (from Mon Dec 14)
  {
    k: "quietly",
    by: "derek",
    wk: 0,
    day: 0,
    kind: "landing",
    html: L.quietly,
    likes: 19,
    views: 430,
    paid: 5,
    pumps: 12,
    players: 6,
    place: 1,
    title: "Create a landing page for sleep earbuds. Twist: dark mode only.",
    tagline: "Silence the snoring. Keep the alarm.",
    prompts: [
      "Landing page for Quietly, noise-masking sleep earbuds. Dark navy with indigo and violet. Product drawn in CSS with stat chips (−38 dB, 10 hours, alarm only).",
      "Full page with reviews from side sleepers and night-shift workers, FAQ and a reservation CTA.",
      "Make it feel like night: softer contrast, calmer copy.",
    ],
  },
  {
    k: "tacoway",
    by: "kayla",
    wk: 0,
    day: 0,
    kind: "mockup",
    html: M.tacoway,
    likes: 16,
    views: 380,
    paid: 3,
    pumps: 7,
    players: 6,
    place: 2,
    title:
      "Design three mobile screens for a food delivery app that only does one cuisine.",
    tagline: "Tacos in 20 minutes or they're free.",
    prompts: [
      "Three phone screens for Tacoway, taco-only delivery in Nashville: home with a Taco Tuesday banner and taquerías, an item screen with add-ons, and live tracking with the rider. Green and yellow, playful.",
      "Add design notes under the phones and make the tracking map look like a real street grid.",
    ],
  },
  {
    k: "sprout",
    by: "ryan",
    wk: 0,
    day: 0,
    kind: "landing",
    html: L.sprout,
    likes: 11,
    views: 240,
    paid: 2,
    pumps: 4,
    players: 1,
    title: "Create a landing page for a gardening subscription box for kids.",
    tagline: "Little hands, real gardens.",
    prompts: [
      "Landing page for Sprout Box, a monthly kids' gardening kit. Fresh greens, rounded everything, a phone showing the family's garden tracker, parents' reviews, pricing including a classroom plan.",
    ],
  },
];

// Stories for the landing pages and sites, in the builder's words.
const stories = {
  ledgerly: {
    problem:
      "Freelancers wait 30–60 days to get paid and spend hours chasing invoices.",
    solution:
      "Invoices in 30 seconds, automatic reminders in your voice, and a tax vault that fills itself.",
    audience: "Freelance designers, developers and writers in the US.",
    features: [
      { title: "Automatic reminders", body: "Follows up at 3, 7 and 14 days." },
      { title: "Tax vault", body: "Sets aside a percentage of every payment." },
      {
        title: "Card & ACH",
        body: "Clients pay from a link, no account needed.",
      },
    ],
    cta_label: "Join the waitlist",
  },
  shiftswap: {
    problem:
      "Shift swaps happen in 40-person group texts and managers drown in approvals.",
    solution:
      "A shift board where swaps match in minutes and approvals are one swipe, with overtime rules checked first.",
    audience: "Hospital nursing units and their managers.",
    features: [
      {
        title: "Two-tap swaps",
        body: "Post a shift, get matched with qualified colleagues.",
      },
      {
        title: "Rule checks",
        body: "Overtime, certifications and rest periods.",
      },
      {
        title: "Incentive pay",
        body: "Premium pay shows right on the shift card.",
      },
    ],
  },
  hearth: {
    problem:
      "Dog parents feel guilty leaving their dog all day and have no idea how the day went.",
    solution:
      "Daycare with live cams, small play groups and a report card every evening.",
    audience: "Busy dog owners in Boston.",
    features: [
      { title: "Play by temperament", body: "Groups by size and energy." },
      { title: "Live cams", body: "Watch anytime from the app." },
      { title: "Report cards", body: "Naps, meals and friends, every day." },
    ],
    cta_label: "Book a free day",
  },
  tidewell: {
    problem:
      "Most people drink half the water they mean to, and reminder apps get muted in a day.",
    solution:
      "A bottle whose cap glows when it's time to sip and counts every ounce.",
    audience: "Office workers, runners and anyone who forgets to drink.",
    features: [
      {
        title: "Glow reminders",
        body: "Gentle light instead of notifications.",
      },
      { title: "Sip tracking", body: "Syncs to Apple Health and Google Fit." },
    ],
  },
  smokehouse: {
    problem: "Regulars drive across town and find the brisket sold out.",
    solution:
      "A site that pushes pre-orders for pickup and makes the menu easy to read on a phone in line.",
    audience: "Austin barbecue fans and catering clients.",
  },
  fieldnote: {
    problem:
      "Contractors write site reports at night after a full day on site.",
    solution:
      "Talk while you walk the site; Fieldnote writes the report and the punch list.",
    audience: "General contractors and remodelers.",
  },
  quietly: {
    problem: "Sleep earbuds either hurt side sleepers or block your alarm.",
    solution: "Tiny soft earbuds that mask noise but let your alarm through.",
    audience: "Light sleepers, partners of snorers, night-shift workers.",
  },
};

// Comments from other builders.
const comments = {
  hearth: [
    [
      "ashley",
      "The phone in the hero sells it instantly. Stealing the 'report card' idea.",
    ],
    [
      "tyler",
      "Six prompts and it reads like a real agency site. Deserved the crown.",
    ],
    ["kevin", "The serif + burnt orange combo is so cozy. Great call."],
  ],
  shiftswap: [
    [
      "megan",
      "Copy is so specific. 'From the parking garage' — you can tell you've worked a 12.",
    ],
    ["jordan", "This is a real product. Have you shown it to your unit?"],
    ["derek", "Clean. The incentive pay on the cards is a smart detail."],
  ],
  ledgerly: [
    ["marcus", "That dashboard mock is unreal for five prompts."],
    ["ryan", "As a fintech PM: the tax vault framing is exactly right."],
  ],
  meteor: [
    ["kayla", "Got to 2,300 and then a tiny rock got me. One more try…"],
    ["brittany", "The engine flicker is such a nice touch."],
    [
      "lauren",
      "How did you get the asteroids to look like that in one prompt?",
    ],
  ],
  neon: [
    ["jasmine", "Swipe controls work great on my phone!"],
    ["kevin", "Best score 51. Come at me."],
  ],
  tidewell: [
    ["ashley", "A CSS-drawn bottle that looks this good is wild."],
    ["megan", "Would pre-order. Seriously."],
  ],
  smokehouse: [
    [
      "derek",
      "As someone from the Carolinas I'm offended by how good this looks.",
    ],
    ["megan", "Monday closed (smoking) is perfect."],
  ],
  evensteven: [
    ["kayla", "Used this at dinner on Friday. Worked perfectly."],
    ["ryan", "Round-up toggle is a nice touch."],
  ],
  porchlight: [
    ["jordan", "Commute-first search is the feature I've always wanted."],
  ],
  quietly: [
    ["tyler", "Dark mode twist suits it perfectly."],
    ["jasmine", "Night-shift nurse testimonial, I see you 👀"],
  ],
  repcount: [["tyler", "PR trophy animation when?"]],
  tacoway: [["lauren", "The tracking map grid is so clean."]],
};

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------
const WEEK0 = Date.UTC(2026, 11, 14); // Monday Dec 14 2026
const DAY = 86400000;
const when = (b, i) => {
  const hour = b.wk === 0 ? 1 + ((i * 3) % 5) : 14 + ((i * 5) % 8);
  return new Date(
    WEEK0 -
      b.wk * 7 * DAY +
      b.day * DAY +
      hour * 3600000 +
      ((i * 17) % 60) * 60000,
  );
};

const out = [];
out.push(
  "-- Demo content for the AI Prompt Hackathon. Generated by gen.mjs; do not edit by hand.",
);
out.push("begin;");
for (const [key, b] of Object.entries(B)) {
  const id = uuid("user:" + key);
  const email = `${b[0].toLowerCase().replace(/[^a-z]+/g, ".")}@demo.boffo.invalid`;
  out.push(
    `insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '${id}', 'authenticated', 'authenticated', ${q(email)}, '{"provider":"email","providers":["email"],"hx_seed":true}', ${q(JSON.stringify({ full_name: b[0] }))}, '2026-10-0${1 + (key.length % 9)} 15:00:00+00', now(), '', '', '', '')
on conflict (id) do nothing;`,
  );
  out.push(`update public.profiles set name = ${q(b[0])} where id = '${id}';`);
}
builds.forEach((b, i) => {
  const id = uuid("build:" + b.k);
  const uid = uuid("user:" + b.by);
  const at = when(b, i).toISOString();
  const nComments = (comments[b.k] || []).length;
  out.push(
    `insert into public.hx_builds (id, user_id, display_name, objective, objective_kind, prompts, html, practice, place, players, likes, views, paid, pumps, comments, tagline, story, source, created_at)
values ('${id}', '${uid}', ${q(B[b.by][0])}, ${q(b.title)}, '${b.kind}', ${arr(b.prompts)}, ${q(b.html)}, ${b.players === 1}, ${b.place ?? "null"}, ${b.players}, ${b.likes}, ${b.views}, ${b.paid}, ${b.pumps}, ${nComments}, ${q(b.tagline)}, ${q(JSON.stringify(stories[b.k] || {}))}::jsonb, 'hackathon', '${at}')
on conflict (id) do update set html = excluded.html, prompts = excluded.prompts, likes = excluded.likes, views = excluded.views, paid = excluded.paid, pumps = excluded.pumps, comments = excluded.comments, tagline = excluded.tagline, story = excluded.story, created_at = excluded.created_at;`,
  );
  (comments[b.k] || []).forEach((c, j) => {
    const cAt = new Date(when(b, i).getTime() + (j + 1) * 5 * 3600000);
    const capped = new Date(Math.min(cAt.getTime(), Date.now() - 20 * 60000));
    out.push(
      `insert into public.hx_build_comments (id, build_id, user_id, display_name, body, created_at) values ('${uuid(`c:${b.k}:${j}`)}', '${id}', '${uuid("user:" + c[0])}', ${q(B[c[0]][0])}, ${q(c[1])}, '${capped.toISOString()}') on conflict (id) do nothing;`,
    );
  });
});
// Profiles, with each builder's best build pinned.
for (const [key, b] of Object.entries(B)) {
  const mine = builds
    .filter((x) => x.by === key)
    .sort((a, c) => c.likes - a.likes);
  const pinned = mine.slice(0, 1).map((x) => uuid("build:" + x.k));
  out.push(
    `insert into public.hx_profiles (user_id, headline, bio, location, links, roles, open_to_work, pinned, updated_at)
values ('${uuid("user:" + key)}', ${q(b[2])}, ${q(b[3])}, ${q(b[1])}, '{}'::jsonb, ${arr(b[4])}, ${b[5]}, array[${pinned.map((p) => `'${p}'`).join(",")}]::uuid[], now())
on conflict (user_id) do update set headline = excluded.headline, bio = excluded.bio, location = excluded.location, roles = excluded.roles, open_to_work = excluded.open_to_work, pinned = excluded.pinned;`,
  );
}
out.push("commit;");
writeFileSync(join(here, "demo.sql"), out.join("\n") + "\n");
if (process.argv[2])
  for (const b of builds)
    writeFileSync(join(process.argv[2], b.k + ".html"), b.html);

// Weekly totals, to check every week has the intended champion.
const weeks = {};
for (const b of builds) {
  const w = (weeks[b.wk] ??= {});
  w[b.by] = (w[b.by] || 0) + b.likes;
}
for (const wk of Object.keys(weeks).sort((a, b) => b - a)) {
  const top = Object.entries(weeks[wk]).sort((a, b) => b[1] - a[1]);
  console.log(
    `week -${wk}: ${top.map(([k, v]) => `${B[k][0]} ${v}`).join(", ")}`,
  );
}
console.log(
  `${builds.length} builds, ${Object.keys(B).length} builders, ${(out.join("\n").length / 1024) | 0} KB`,
);

// JSON for the browser loader (load.html), same content as demo.sql.
const json = {
  users: Object.entries(B).map(([key, b]) => ({
    id: uuid("user:" + key),
    name: b[0],
    email: `${b[0].toLowerCase().replace(/[^a-z]+/g, ".")}@demo.boffo.invalid`,
    created_at: `2026-10-0${1 + (key.length % 9)}T15:00:00Z`,
    profile: {
      headline: b[2],
      bio: b[3],
      location: b[1],
      roles: b[4],
      open: b[5],
      pinned: builds
        .filter((x) => x.by === key)
        .sort((a, c) => c.likes - a.likes)
        .slice(0, 1)
        .map((x) => uuid("build:" + x.k)),
    },
  })),
  builds: builds.map((b, i) => ({
    id: uuid("build:" + b.k),
    user_id: uuid("user:" + b.by),
    display_name: B[b.by][0],
    objective: b.title,
    kind: b.kind,
    prompts: b.prompts,
    html: b.html,
    practice: b.players === 1,
    place: b.place ?? null,
    players: b.players,
    likes: b.likes,
    views: b.views,
    paid: b.paid,
    pumps: b.pumps,
    comments: (comments[b.k] || []).length,
    tagline: b.tagline,
    story: stories[b.k] || {},
    created_at: when(b, i).toISOString(),
  })),
  comments: builds.flatMap((b, i) =>
    (comments[b.k] || []).map((c, j) => ({
      id: uuid(`c:${b.k}:${j}`),
      build_id: uuid("build:" + b.k),
      user_id: uuid("user:" + c[0]),
      display_name: B[c[0]][0],
      body: c[1],
      created_at: new Date(
        Math.min(
          when(b, i).getTime() + (j + 1) * 5 * 3600000,
          Date.now() - 20 * 60000,
        ),
      ).toISOString(),
    })),
  ),
};
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(json));
