import "server-only";
import { DEFAULT_AGENT_MODEL } from "@/agent/config";
import { DEV_USER } from "@/auth/dev-fake";
import type { DevFakeMode } from "@/auth/env";
import { getAllDesigns } from "@/content/designs";
import { modelCostUsd, renderCostUsd } from "@/usage/prices";
import { addDays, inPeriod, type Period } from "./range";
import type {
  AdminDesign,
  AdminSource,
  AdminUser,
  AffiliateOrder,
  ClickDay,
  CountryDay,
  DesignDay,
  PageDay,
  Payment,
  ReferrerDay,
  SignupDay,
  Subscription,
  TrafficDay,
  UsageDay,
  UserSortKey,
  UserUsageDay,
} from "./source";

// The admin half of the development-only fake data source: made-up figures
// for about seven months, so that every screen of the admin panel can be
// looked at without a Supabase project. Every name in it is plainly made up
// (example.com addresses, ".example" hosts, "Example Home"). It is reached
// only through devFakeMode() in src/auth/env.ts, which refuses it in a
// production build, and the panel marks it as sample data.
//
// The figures come from a fixed seed, so two looks at the same day agree.
// In the "admin" mode payments, subscriptions and orders are empty, as they
// are on the real site until those are connected; "admin-billing" adds
// samples of them, to see the tables filled.

const DAYS = 210;

/** A small seeded generator: the same figures on every start. */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Splits a whole number by weights; what rounding leaves over goes to the first share. */
function split(whole: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const parts = weights.map((weight) => Math.floor((whole * weight) / sum));
  parts[0] += whole - parts.reduce((a, b) => a + b, 0);
  return parts;
}

function uuid(group: number, index: number): string {
  return `00000000-0000-4000-8${String(group).padStart(3, "0")}-${String(index + 1).padStart(12, "0")}`;
}

const PAGES: [string, number][] = [
  ["/en", 34],
  ["/en/explore", 18],
  ["/en/tools", 14],
  ["/en/tools/interior-design", 9],
  ["/en/explore/compact-living-room", 6],
  ["/en/tools/virtual-staging", 5],
  ["/en/sign-up", 4],
  ["/en/sign-in", 3],
  ["/en/account", 3],
  ["/en/account/designs/:id", 2],
  ["/en/legal/privacy", 2],
];
const REFERRERS: [string, number][] = [
  ["search.example", 45],
  ["social.example", 25],
  ["news.example", 15],
  ["forum.example", 10],
  ["mail.example", 5],
];
const COUNTRIES: [string | null, number][] = [
  ["GB", 46],
  ["DE", 31],
  ["US", 8],
  ["FR", 5],
  ["NL", 4],
  [null, 6],
];
const TOOLS: [string, number][] = [
  ["interior-design", 40],
  ["virtual-staging", 22],
  ["wall-texture", 16],
  ["furniture-changer", 12],
  ["style-transfer", 10],
];
const RETAILERS = ["Example Home", "Sample Living", "Demo Interiors"];
const FIRST = ["Alex", "Bea", "Chris", "Dana", "Eli", "Fran", "Gus", "Hana", "Ivo", "Jo", "Kit", "Lea"];
const LAST = ["Morgan", "Reed", "Shaw", "Vogel"];
/** A model name that is not in the price table, to show "price not set". */
const UNPRICED_MODEL = "sample-model-without-a-price";

type Data = {
  traffic: TrafficDay[];
  pages: PageDay[];
  referrers: ReferrerDay[];
  countries: CountryDay[];
  usage: UsageDay[];
  userUsage: UserUsageDay[];
  signups: SignupDay[];
  designs: DesignDay[];
  clicks: ClickDay[];
  payments: Payment[];
  subscriptions: Subscription[];
  orders: AffiliateOrder[];
  users: AdminUser[];
  userDesigns: AdminDesign[];
};

function build(billing: boolean, today: string): Data {
  const random = generator(20261130);
  const data: Data = {
    traffic: [],
    pages: [],
    referrers: [],
    countries: [],
    usage: [],
    userUsage: [],
    signups: [],
    designs: [],
    clicks: [],
    payments: [],
    subscriptions: [],
    orders: [],
    users: [],
    userDesigns: [],
  };

  // The users: the made-up administrator first, then four dozen others.
  const users: AdminUser[] = [
    {
      userId: DEV_USER.id,
      email: DEV_USER.email,
      joinedAt: `${addDays(today, -70)}T09:12:00.000Z`,
      displayName: DEV_USER.name,
      market: "GB",
      designs: 0,
      costUsd: 0,
      plan: null,
      planStatus: null,
    },
  ];
  for (let index = 0; index < 47; index += 1) {
    const first = FIRST[index % FIRST.length];
    const last = LAST[Math.floor(index / FIRST.length) % LAST.length];
    users.push({
      userId: uuid(1, index + 1),
      email: `${first}.${last}${index >= FIRST.length * LAST.length ? index : ""}@example.com`.toLowerCase(),
      joinedAt: `${addDays(today, -Math.floor(random() * (DAYS - 5)))}T${String(8 + Math.floor(random() * 12)).padStart(2, "0")}:30:00.000Z`,
      displayName: random() < 0.75 ? `${first} ${last}` : null,
      market: random() < 0.6 ? "GB" : "DE",
      designs: 0,
      costUsd: 0,
      plan: null,
      planStatus: null,
    });
  }
  const examples = getAllDesigns();
  const savedDesigns = Array.from({ length: 6 }, (_, index) => uuid(2, index));

  for (let offset = DAYS - 1; offset >= 0; offset -= 1) {
    const day = addDays(today, -offset);
    const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
    const growth = 60 + ((DAYS - offset) / DAYS) * 190;
    const weekend = weekday === 0 || weekday === 6 ? 0.72 : 1;
    const views = Math.round(growth * weekend * (0.82 + random() * 0.36));
    const visitors = Math.round(views * (0.5 + random() * 0.12));
    data.traffic.push({ day, views, visitors });

    split(views, PAGES.map(([, weight]) => weight)).forEach((count, index) => {
      if (count > 0) {
        data.pages.push({ day, path: PAGES[index][0], views: count });
      }
    });
    split(Math.round(views * 0.38), REFERRERS.map(([, weight]) => weight)).forEach((count, index) => {
      if (count > 0) {
        data.referrers.push({ day, referrerHost: REFERRERS[index][0], views: count });
      }
    });
    split(views, COUNTRIES.map(([, weight]) => weight)).forEach((count, index) => {
      if (count > 0) {
        data.countries.push({ day, country: COUNTRIES[index][0], views: count });
      }
    });

    const joined = users.filter((user) => user.joinedAt.slice(0, 10) === day).length;
    if (joined > 0) {
      data.signups.push({ day, signups: joined });
    }

    // What the tools were used for: a few conversations a day, more lately.
    const active = users.filter((user) => user.joinedAt.slice(0, 10) <= day);
    for (const [toolSlug, weight] of TOOLS) {
      const turns = Math.floor(((visitors / 14) * weight) / 40 * (0.4 + random() * 1.2));
      if (turns === 0 || active.length === 0) {
        continue;
      }
      const inputTokens = turns * (7800 + Math.floor(random() * 2600));
      const outputTokens = turns * (380 + Math.floor(random() * 160));
      const cost = modelCostUsd(DEFAULT_AGENT_MODEL, { inputTokens, outputTokens });
      data.usage.push({
        day,
        toolSlug,
        kind: "model",
        model: DEFAULT_AGENT_MODEL,
        events: turns,
        inputTokens,
        outputTokens,
        costUsd: cost ?? 0,
        unpriced: cost === null ? turns : 0,
      });
      const renders = Math.floor(turns / 4);
      if (renders > 0) {
        data.usage.push({
          day,
          toolSlug,
          kind: "render",
          model: null,
          events: renders,
          inputTokens: 0,
          outputTokens: 0,
          costUsd: Math.round(renders * renderCostUsd() * 1_000_000) / 1_000_000,
          unpriced: 0,
        });
        data.designs.push({ day, toolSlug, designs: renders });
      }
      // The day's use of this tool, by one of the users who had joined by then.
      const user = active[Math.floor(random() * active.length)];
      const spent = (cost ?? 0) + renders * renderCostUsd();
      data.userUsage.push({
        day,
        userId: user.userId,
        events: turns + renders,
        renders,
        costUsd: Math.round(spent * 1_000_000) / 1_000_000,
      });
      user.designs += renders;
      user.costUsd = Math.round((user.costUsd + spent) * 1_000_000) / 1_000_000;
    }
    // A handful of turns on a model that has no price, to show how that reads.
    if (offset % 9 === 4) {
      const turns = 2 + Math.floor(random() * 3);
      data.usage.push({
        day,
        toolSlug: "interior-design",
        kind: "model",
        model: UNPRICED_MODEL,
        events: turns,
        inputTokens: turns * 8200,
        outputTokens: turns * 410,
        costUsd: 0,
        unpriced: turns,
      });
    }

    // Clicks on retailer links: a few a day, from saved and example designs.
    const clicks = Math.floor((visitors / 40) * (0.3 + random() * 1.4));
    for (let click = 0; click < clicks; click += 1) {
      const fromExample = random() < 0.35 && examples.length > 0;
      const example = examples[Math.floor(random() * Math.max(examples.length, 1))];
      data.clicks.push({
        day,
        retailer: RETAILERS[Math.floor(random() * RETAILERS.length)],
        designId: fromExample ? null : savedDesigns[Math.floor(random() * savedDesigns.length)],
        productId: fromExample ? `example/${example.slug}/${Math.floor(random() * 3)}` : `sample-product-${1 + Math.floor(random() * 9)}`,
        clicks: 1,
      });
    }
  }

  // Saved designs that clicks point at, and the designs of each user's page.
  data.userDesigns = savedDesigns.map((id, index) => ({
    id,
    userId: users[1 + (index % 5)].userId,
    toolSlug: TOOLS[index % TOOLS.length][0],
    title: examples.length > 0 ? `${examples[index % examples.length].roomType}, ${examples[index % examples.length].style}` : "Living room",
    total: 480 + index * 215,
    currency: index % 2 === 0 ? "GBP" : "EUR",
    stored: index !== 4,
    createdAt: `${addDays(today, -(3 + index * 6))}T14:05:00.000Z`,
  }));

  if (billing) {
    users.slice(1, 13).forEach((user, index) => {
      const currency = user.market === "DE" ? "EUR" : "GBP";
      const amount = currency === "EUR" ? 10 : 9;
      const status = index === 3 ? "canceled" : index === 7 ? "past_due" : "active";
      user.plan = "Plus";
      user.planStatus = status;
      data.subscriptions.push({
        userId: user.userId,
        plan: "Plus",
        status,
        amount,
        currency,
        currentPeriodEnd: `${addDays(today, 3 + index * 2)}T00:00:00.000Z`,
      });
      for (let month = 0; month < 3; month += 1) {
        data.payments.push({
          id: String(1000 + index * 3 + month),
          userId: user.userId,
          providerRef: `sample_pay_${index}_${month}`,
          amount,
          currency,
          paidAt: `${addDays(today, -(month * 30 + index * 2))}T10:15:00.000Z`,
        });
      }
    });
    for (let index = 0; index < 9; index += 1) {
      const amount = 180 + index * 95;
      data.orders.push({
        id: String(index + 1),
        network: "Sample Network",
        orderRef: `SAMPLE-${1040 + index}`,
        amount,
        commission: Math.round(amount * 5) / 100,
        currency: index % 3 === 0 ? "EUR" : "GBP",
        status: index === 2 ? "pending" : "confirmed",
        orderedAt: `${addDays(today, -(2 + index * 7))}T16:40:00.000Z`,
      });
    }
    data.payments.sort((a, b) => ((a.paidAt ?? "") < (b.paidAt ?? "") ? 1 : -1));
    data.orders.sort((a, b) => ((a.orderedAt ?? "") < (b.orderedAt ?? "") ? 1 : -1));
  }

  data.users = users;
  return data;
}

const SORT: Record<UserSortKey, (user: AdminUser) => string | number> = {
  email: (user) => user.email,
  joined: (user) => user.joinedAt,
  designs: (user) => user.designs,
  cost: (user) => user.costUsd,
  plan: (user) => user.plan ?? "",
};

// Built once per day and mode, and kept across the module reloads of `next dev`.
const holder = globalThis as { __devAdminData?: { key: string; data: Data } };

export function devAdminSource(mode: DevFakeMode, now: Date = new Date()): AdminSource {
  const today = now.toISOString().slice(0, 10);
  const key = `${mode}:${today}`;
  if (holder.__devAdminData?.key !== key) {
    holder.__devAdminData = { key, data: build(mode === "admin-billing", today) };
  }
  const data = holder.__devAdminData.data;
  const of = <T extends { day: string }>(rows: T[], period: Period) =>
    rows.filter((row) => inPeriod(row.day, period));

  return {
    dailyTraffic: async (period) => of(data.traffic, period),
    dailyPages: async (period) => of(data.pages, period),
    dailyReferrers: async (period) => of(data.referrers, period),
    dailyCountries: async (period) => of(data.countries, period),
    dailyUsage: async (period) => of(data.usage, period),
    dailyUserUsage: async (period) => of(data.userUsage, period),
    dailySignups: async (period) => of(data.signups, period),
    dailyDesigns: async (period) => of(data.designs, period),
    dailyClicks: async (period) => of(data.clicks, period),
    payments: async (period) =>
      data.payments.filter((payment) => payment.paidAt !== null && inPeriod(payment.paidAt.slice(0, 10), period)),
    subscriptions: async () => data.subscriptions,
    affiliateOrders: async (period) =>
      data.orders.filter((order) => order.orderedAt !== null && inPeriod(order.orderedAt.slice(0, 10), period)),
    async users({ offset, limit, sort }) {
      const value = SORT[sort.key];
      const sorted = [...data.users].sort((a, b) => {
        const [x, y] = [value(a), value(b)];
        const order = x < y ? -1 : x > y ? 1 : a.userId < b.userId ? -1 : 1;
        return sort.dir === "asc" ? order : -order;
      });
      return { rows: sorted.slice(offset, offset + limit), total: sorted.length };
    },
    usersByIds: async (ids) => data.users.filter((user) => ids.includes(user.userId)),
    designsByIds: async (ids) => data.userDesigns.filter((design) => ids.includes(design.id)),
    designsOfUser: async (userId, limit) =>
      data.userDesigns.filter((design) => design.userId === userId).slice(0, limit),
  };
}
