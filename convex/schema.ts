import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  settings: defineTable({
    key: v.string(),
    value: v.any()
  }).index("by_key", ["key"]),

  landings: defineTable({
    id: v.string(),
    slug: v.string(),
    name: v.string(),
    status: v.string(),
    memo: v.string(),
    createdAt: v.string(),
    updatedAt: v.string(),
    overrides: v.any()
  })
    .index("by_slug", ["slug"])
    .index("by_landing_id", ["id"]),

  consults: defineTable({
    id: v.string(),
    name: v.string(),
    phone: v.string(),
    region: v.string(),
    memo: v.string(),
    status: v.string(),
    assignee: v.string(),
    adminNote: v.string(),
    landingSlug: v.string(),
    landingName: v.string(),
    channel: v.string(),
    referrer: v.string(),
    ip: v.string(),
    device: v.string(),
    createdAt: v.string(),
    updatedAt: v.string(),
    history: v.array(v.any())
  })
    .index("by_consult_id", ["id"])
    .index("by_createdAt", ["createdAt"]),

  visits: defineTable({
    id: v.string(),
    timestamp: v.string(),
    date: v.string(),
    hour: v.number(),
    ip: v.string(),
    sessionId: v.string(),
    landingSlug: v.string(),
    landingName: v.string(),
    path: v.string(),
    referrer: v.string(),
    referrerDomain: v.string(),
    channel: v.string(),
    utmSource: v.string(),
    utmMedium: v.string(),
    utmCampaign: v.string(),
    device: v.string(),
    os: v.string(),
    browser: v.string(),
    screen: v.string(),
    converted: v.boolean(),
    telClicked: v.boolean(),
    isSample: v.boolean()
  })
    .index("by_sessionId", ["sessionId"])
    .index("by_timestamp", ["timestamp"])
});
