import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

function stripMeta<T extends Record<string, unknown>>(doc: T): Omit<T, "_id" | "_creationTime"> {
  const { _id, _creationTime, ...rest } = doc;
  return rest;
}

export const isInitialized = query({
  args: {},
  handler: async (ctx) => {
    const siteConfigRow = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
      .unique();
    return Boolean(siteConfigRow);
  }
});

export const seedIfEmpty = mutation({
  args: {
    siteConfig: v.any(),
    adminAuth: v.any(),
    landings: v.array(v.any()),
    consults: v.array(v.any()),
    visits: v.array(v.any())
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
      .unique();

    if (existing) {
      return { seeded: false };
    }

    await ctx.db.insert("settings", { key: "siteConfig", value: args.siteConfig });
    await ctx.db.insert("settings", { key: "adminAuth", value: args.adminAuth });

    for (const landing of args.landings) {
      await ctx.db.insert("landings", landing);
    }
    for (const consult of args.consults) {
      await ctx.db.insert("consults", consult);
    }
    for (const visit of args.visits) {
      await ctx.db.insert("visits", visit);
    }

    return { seeded: true };
  }
});

export const getBootstrap = query({
  args: {
    slug: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    const siteConfigRow = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
      .unique();

    if (!siteConfigRow) {
      return null;
    }

    const allLandings = await ctx.db.query("landings").collect();
    const landings = allLandings.map(stripMeta);
    const slug = (args.slug || "").trim();
    const activeLanding =
      slug && slug !== "main"
        ? landings.find((item) => item.slug === slug) || null
        : null;

    return {
      siteConfig: siteConfigRow.value,
      landing: activeLanding,
      landingsSummary: landings.map((l) => ({
        id: l.id,
        slug: l.slug,
        name: l.name,
        status: l.status
      }))
    };
  }
});

export const getAdminAuth = query({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "adminAuth"))
      .unique();
    return row ? row.value : null;
  }
});

export const updateAdminPassword = mutation({
  args: {
    passwordHash: v.string(),
    updatedAt: v.string()
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "adminAuth"))
      .unique();
    const nextValue = {
      passwordHash: args.passwordHash,
      updatedAt: args.updatedAt
    };
    if (row) {
      await ctx.db.patch(row._id, { value: nextValue });
    } else {
      await ctx.db.insert("settings", { key: "adminAuth", value: nextValue });
    }
    return nextValue;
  }
});

export const getAdminState = query({
  args: {},
  handler: async (ctx) => {
    const siteConfigRow = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
      .unique();

    if (!siteConfigRow) {
      return null;
    }

    const landings = (await ctx.db.query("landings").collect())
      .map(stripMeta)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const consults = (await ctx.db
      .query("consults")
      .withIndex("by_createdAt")
      .order("desc")
      .collect()).map(stripMeta);

    const visits = (await ctx.db
      .query("visits")
      .withIndex("by_timestamp")
      .order("desc")
      .take(5000)).map(stripMeta);

    return {
      siteConfig: siteConfigRow.value,
      landings,
      consults,
      visits
    };
  }
});

export const updateSiteConfig = mutation({
  args: {
    siteConfig: v.any(),
    updatedAt: v.string()
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("settings")
      .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
      .unique();
    const current = row ? row.value : {};
    const merged = {
      ...current,
      ...args.siteConfig,
      updatedAt: args.updatedAt
    };
    if (row) {
      await ctx.db.patch(row._id, { value: merged });
    } else {
      await ctx.db.insert("settings", { key: "siteConfig", value: merged });
    }
    return merged;
  }
});

export const recordPageview = mutation({
  args: {
    visit: v.any()
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("visits", args.visit);
    return { visitId: args.visit.id };
  }
});

export const markVisitEvent = mutation({
  args: {
    sessionId: v.string(),
    eventType: v.string()
  },
  handler: async (ctx, args) => {
    const match = await ctx.db
      .query("visits")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();
    if (!match) return { updated: false };

    if (args.eventType === "tel_click") {
      await ctx.db.patch(match._id, { telClicked: true });
    } else if (args.eventType === "consult_submit") {
      await ctx.db.patch(match._id, { converted: true });
    }
    return { updated: true };
  }
});

export const getLandingBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("landings")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    return row ? stripMeta(row) : null;
  }
});

export const createConsult = mutation({
  args: {
    consult: v.any(),
    sessionId: v.optional(v.string())
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("consults", args.consult);
    if (args.sessionId) {
      const visit = await ctx.db
        .query("visits")
        .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
        .first();
      if (visit) {
        await ctx.db.patch(visit._id, { converted: true });
      }
    }
    return args.consult;
  }
});

export const getNextConsultSeq = query({
  args: { prefix: v.string() },
  handler: async (ctx, args) => {
    const all = await ctx.db.query("consults").collect();
    return all.filter((c) => String(c.id || "").startsWith(args.prefix)).length + 1;
  }
});

export const createLanding = mutation({
  args: {
    landing: v.any()
  },
  handler: async (ctx, args) => {
    const dup = await ctx.db
      .query("landings")
      .withIndex("by_slug", (q) => q.eq("slug", args.landing.slug))
      .unique();
    if (dup) {
      throw new Error("DUPLICATE_SLUG");
    }
    await ctx.db.insert("landings", args.landing);
    return args.landing;
  }
});

export const updateLanding = mutation({
  args: {
    idOrSlug: v.string(),
    patch: v.any()
  },
  handler: async (ctx, args) => {
    let target = await ctx.db
      .query("landings")
      .withIndex("by_landing_id", (q) => q.eq("id", args.idOrSlug))
      .unique();
    if (!target) {
      target = await ctx.db
        .query("landings")
        .withIndex("by_slug", (q) => q.eq("slug", args.idOrSlug))
        .unique();
    }
    if (!target) return null;

    if (args.patch.slug && args.patch.slug !== target.slug) {
      const dup = await ctx.db
        .query("landings")
        .withIndex("by_slug", (q) => q.eq("slug", args.patch.slug))
        .unique();
      if (dup && dup._id !== target._id) {
        throw new Error("DUPLICATE_SLUG");
      }
    }

    const updated = {
      ...stripMeta(target),
      ...args.patch,
      updatedAt: new Date().toISOString()
    };
    await ctx.db.patch(target._id, updated);
    return updated;
  }
});

export const deleteLanding = mutation({
  args: {
    idOrSlug: v.string()
  },
  handler: async (ctx, args) => {
    let target = await ctx.db
      .query("landings")
      .withIndex("by_landing_id", (q) => q.eq("id", args.idOrSlug))
      .unique();
    if (!target) {
      target = await ctx.db
        .query("landings")
        .withIndex("by_slug", (q) => q.eq("slug", args.idOrSlug))
        .unique();
    }
    if (!target) return { deleted: false };
    await ctx.db.delete(target._id);
    return { deleted: true };
  }
});

export const updateConsult = mutation({
  args: {
    id: v.string(),
    patch: v.any()
  },
  handler: async (ctx, args) => {
    const target = await ctx.db
      .query("consults")
      .withIndex("by_consult_id", (q) => q.eq("id", args.id))
      .unique();
    if (!target) return null;

    const current = stripMeta(target);
    const nowIso = new Date().toISOString();
    const nextStatus = args.patch.status || current.status;
    const history = Array.isArray(current.history) ? [...current.history] : [];

    if (args.patch.status && args.patch.status !== current.status) {
      history.push({
        at: nowIso,
        status: nextStatus,
        note: args.patch.historyNote || `상태 변경: ${nextStatus}`
      });
    } else if (args.patch.historyNote) {
      history.push({
        at: nowIso,
        status: nextStatus,
        note: args.patch.historyNote
      });
    }

    const updated = {
      ...current,
      ...args.patch,
      status: nextStatus,
      updatedAt: nowIso,
      history
    };
    await ctx.db.patch(target._id, updated);
    return updated;
  }
});

export const deleteConsult = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const target = await ctx.db
      .query("consults")
      .withIndex("by_consult_id", (q) => q.eq("id", args.id))
      .unique();
    if (!target) return { deleted: false };
    await ctx.db.delete(target._id);
    return { deleted: true };
  }
});

export const clearVisits = mutation({
  args: { mode: v.string() },
  handler: async (ctx, args) => {
    const allVisits = await ctx.db.query("visits").collect();
    for (const visit of allVisits) {
      if (args.mode === "all" || visit.isSample) {
        await ctx.db.delete(visit._id);
      }
    }
    const remaining = (await ctx.db
      .query("visits")
      .withIndex("by_timestamp")
      .order("desc")
      .take(5000)).map(stripMeta);
    return remaining;
  }
});

export const syncAll = mutation({
  args: {
    siteConfig: v.optional(v.any()),
    landings: v.optional(v.array(v.any())),
    consults: v.optional(v.array(v.any())),
    visits: v.optional(v.array(v.any()))
  },
  handler: async (ctx, args) => {
    if (args.siteConfig) {
      const row = await ctx.db
        .query("settings")
        .withIndex("by_key", (q) => q.eq("key", "siteConfig"))
        .unique();
      if (row) {
        await ctx.db.patch(row._id, { value: args.siteConfig });
      } else {
        await ctx.db.insert("settings", { key: "siteConfig", value: args.siteConfig });
      }
    }

    if (Array.isArray(args.landings)) {
      const existing = await ctx.db.query("landings").collect();
      for (const item of existing) await ctx.db.delete(item._id);
      for (const item of args.landings) await ctx.db.insert("landings", item);
    }

    if (Array.isArray(args.consults)) {
      const existing = await ctx.db.query("consults").collect();
      for (const item of existing) await ctx.db.delete(item._id);
      for (const item of args.consults) await ctx.db.insert("consults", item);
    }

    if (Array.isArray(args.visits)) {
      const existing = await ctx.db.query("visits").collect();
      for (const item of existing) await ctx.db.delete(item._id);
      for (const item of args.visits) await ctx.db.insert("visits", item);
    }

    return { ok: true };
  }
});
