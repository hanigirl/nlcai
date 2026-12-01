"use client"

/**
 * "ייצוא הנתונים שלי" (Hani, 2026-12-01): everything a user built here, as one
 * ZIP they can open in Claude on their own computer — business, products,
 * hooks and posts, with the media we host saved next to the post/format it
 * belongs to. Drive media stays a link (it already lives in their Drive).
 *
 * Built IN THE BROWSER on purpose: a Vercel function answers with at most
 * ~4.5MB, and one talking-head video is bigger than that. Every read goes
 * through the user's own session, so RLS decides what is exported — never a
 * service key.
 */

import JSZip from "jszip"
import type { SupabaseClient } from "@supabase/supabase-js"
import { isDriveUrl } from "@/lib/drive-media"

type Row = Record<string, unknown>

export type ExportProgress =
  | { stage: "data"; label: string }
  | { stage: "media"; done: number; total: number }
  | { stage: "zip"; percent: number }

export type ExportResult = {
  blob: Blob
  fileName: string
  counts: { products: number; hooks: number; posts: number; mediaFiles: number; mediaLinks: number; mediaFailed: number }
}

const FORMAT_LABEL: Record<string, string> = {
  carousel: "קרוסלה",
  story: "סטורי",
  talking_head: "דיבור למצלמה",
  image_post: "פוסט תמונה",
  b_roll: "בירול",
}

const FORMAT_FOLDER: Record<string, string> = {
  carousel: "carousel",
  story: "story",
  talking_head: "talking-head",
  image_post: "image-post",
  b_roll: "b-roll",
}

const PRODUCT_TYPE_LABEL: Record<string, string> = {
  front: "מוצר כניסה",
  premium: "מוצר פרימיום",
  lead_magnet: "מגנט לידים",
}

const CORE_IDENTITY_FIELDS: [string, string][] = [
  ["who_i_am", "מי אני"],
  ["who_i_serve", "את מי אני משרתת"],
  ["how_i_sound", "איך אני נשמעת"],
  ["slang_examples", "דוגמאות לסלנג"],
  ["what_i_never_do", "מה אני אף פעם לא עושה"],
  ["product_name", "שם המוצר"],
  ["niche", "נישה"],
]

const AUDIENCE_FIELDS: [string, string][] = [
  ["location", "מיקום"],
  ["employment", "תעסוקה"],
  ["education", "השכלה"],
  ["income", "הכנסה"],
  ["behavioral", "התנהגות"],
  ["awareness_level", "רמת מודעות"],
  ["daily_pains", "כאבים יומיומיים"],
  ["emotional_pains", "כאבים רגשיים"],
  ["unresolved_consequences", "השלכות אם לא נפתר"],
  ["fears", "פחדים"],
  ["failed_solutions", "פתרונות שנכשלו"],
  ["limiting_beliefs", "אמונות מגבילות"],
  ["myths", "מיתוסים"],
  ["daily_desires", "רצונות יומיומיים"],
  ["emotional_desires", "רצונות רגשיים"],
  ["small_wins", "ניצחונות קטנים"],
  ["ideal_solution", "הפתרון האידיאלי"],
  ["bottom_line", "בשורה התחתונה"],
  ["cross_audience_quotes", "ציטוטים מהקהל"],
  ["ideal_solution_words", "המילים שלהם לפתרון"],
  ["identity_statements", "משפטי זהות"],
]

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v))
const day = (v: unknown): string => str(v).slice(0, 10)

/** A folder-safe name: Hebrew stays, path characters and edge spaces go. */
function safeName(text: string, max = 40): string {
  const cleaned = text
    .replace(/[\\/:*?"<>|\n\r\t#%{}^~[\]`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim()
  return cleaned || "ללא-כותרת"
}

function extFor(contentType: string | null, url: string): string {
  const ct = (contentType ?? "").toLowerCase()
  if (ct.includes("png")) return "png"
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg"
  if (ct.includes("webp")) return "webp"
  if (ct.includes("gif")) return "gif"
  if (ct.includes("mp4")) return "mp4"
  if (ct.includes("quicktime")) return "mov"
  if (ct.includes("webm")) return "webm"
  const m = url.split("?")[0].match(/\.([a-z0-9]{2,4})$/i)
  return m ? m[1].toLowerCase() : "bin"
}

/** A format body is usually plain script text; sometimes JSON. Show either readably. */
function bodyBlock(body: string): string {
  const t = body.trim()
  if (!t) return "_(ריק)_"
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return "```json\n" + JSON.stringify(JSON.parse(t), null, 2) + "\n```"
    } catch {
      /* not JSON after all */
    }
  }
  return t
}

async function all(
  supabase: SupabaseClient,
  table: string,
  build: (q: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>) => unknown,
): Promise<Row[]> {
  // Page through: PostgREST caps a response at 1000 rows by default.
  const out: Row[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    const q = build(supabase.from(table).select("*")) as { range: (a: number, b: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }> }
    const { data, error } = await q.range(from, from + page - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...(data ?? []))
    if (!data || data.length < page) break
  }
  return out
}

async function inChunks(
  supabase: SupabaseClient,
  table: string,
  column: string,
  ids: string[],
): Promise<Row[]> {
  const out: Row[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    out.push(
      ...(await all(supabase, table, (q) =>
        (q as unknown as { in: (c: string, v: string[]) => { order: (c: string, o: { ascending: boolean }) => unknown } })
          .in(column, chunk)
          .order("created_at", { ascending: true }),
      )),
    )
  }
  return out
}

export async function buildExport(
  supabase: SupabaseClient,
  userId: string,
  onProgress: (p: ExportProgress) => void,
): Promise<ExportResult> {
  const byUser = (q: unknown) =>
    (q as { eq: (c: string, v: string) => { order: (c: string, o: { ascending: boolean }) => unknown } })
      .eq("user_id", userId)
      .order("created_at", { ascending: true })

  onProgress({ stage: "data", label: "מידע על העסק" })
  const [{ data: user }, coreRows, audienceRows, sources] = await Promise.all([
    supabase.from("users").select("full_name, email, brand_colors, brand_style, visual_language, niche_visual_language").eq("id", userId).maybeSingle(),
    all(supabase, "core_identities", byUser),
    all(supabase, "audience_identities", byUser),
    all(supabase, "business_sources", byUser),
  ])

  onProgress({ stage: "data", label: "מוצרים" })
  const products = await all(supabase, "products", byUser)

  onProgress({ stage: "data", label: "הוקים" })
  const hooks = (await all(supabase, "hooks", byUser)).filter((h) => !h.deleted_at)

  onProgress({ stage: "data", label: "פוסטים" })
  const posts = await all(supabase, "core_posts", byUser)
  const variants = await inChunks(supabase, "format_variants", "core_post_id", posts.map((p) => str(p.id)))
  const assets = (await inChunks(supabase, "media_assets", "format_variant_id", variants.map((v) => str(v.id))))
    .filter((a) => str(a.url) && a.status !== "failed")

  const zip = new JSZip()
  const root = zip.folder("nlcai-export")!
  const productName = new Map(products.map((p) => [str(p.id), str(p.name)]))
  const hookById = new Map(hooks.map((h) => [str(h.id), h]))

  // ---------- business ----------
  const core = coreRows[0] ?? {}
  const audience = audienceRows[0] ?? {}
  const u = (user ?? {}) as Row
  const biz: string[] = [`# מידע על העסק`, ``, `שם: ${str(u.full_name)}`, ``, `## הזהות שלי`, ``]
  for (const [k, label] of CORE_IDENTITY_FIELDS) if (str(core[k]).trim()) biz.push(`### ${label}`, str(core[k]).trim(), ``)
  biz.push(`## קהל היעד`, ``)
  for (const [k, label] of AUDIENCE_FIELDS) if (str(audience[k]).trim()) biz.push(`### ${label}`, str(audience[k]).trim(), ``)
  const colors = Array.isArray(u.brand_colors) ? (u.brand_colors as string[]) : []
  biz.push(`## המותג`, ``, `צבעי מותג: ${colors.length ? colors.join(", ") : "—"}`, ``)
  if (u.visual_language) biz.push(`### שפה ויזואלית`, "```json", JSON.stringify(u.visual_language, null, 2), "```", ``)
  if (u.niche_visual_language) biz.push(`### שפה ויזואלית של הנישה`, "```json", JSON.stringify(u.niche_visual_language, null, 2), "```", ``)
  if (u.brand_style) biz.push(`### סגנון קאבר`, "```json", JSON.stringify(u.brand_style, null, 2), "```", ``)
  root.file("01-business.md", biz.join("\n"))

  const src: string[] = [`# מקורות ידע`, ``]
  for (const s of sources) {
    src.push(`## ${str(s.title)}`, ``, `סוג: ${str(s.source_type)} · ${s.active === false ? "כבוי" : "פעיל"}`)
    if (s.source_url) src.push(`קישור: ${str(s.source_url)}`)
    src.push(``)
    if (str(s.summary).trim()) src.push(`### סיכום`, str(s.summary).trim(), ``)
    const insights = Array.isArray(s.insights) ? (s.insights as { kind?: string; text?: string }[]) : []
    if (insights.length) src.push(`### תובנות`, ...insights.map((i) => `- ${str(i.text)}`), ``)
    if (str(s.raw_text).trim()) src.push(`### הטקסט המלא`, str(s.raw_text).trim(), ``)
  }
  if (!sources.length) src.push(`_(אין מקורות ידע)_`)
  root.file("02-knowledge-sources.md", src.join("\n"))

  // ---------- products ----------
  const prod: string[] = [`# מוצרים`, ``]
  for (const p of products) {
    prod.push(`## ${str(p.name)}`, ``, `סוג: ${PRODUCT_TYPE_LABEL[str(p.type)] ?? str(p.type)}`)
    if (p.landing_page_url) prod.push(`דף נחיתה: ${str(p.landing_page_url)}`)
    prod.push(``)
    if (str(p.page_summary).trim()) prod.push(str(p.page_summary).trim(), ``)
  }
  if (!products.length) prod.push(`_(אין מוצרים)_`)
  root.file("03-products.md", prod.join("\n"))

  // ---------- hooks ----------
  const hk: string[] = [`# הוקים`, ``, `${hooks.length} הוקים, מהישן לחדש.`, ``]
  for (const h of hooks) {
    const tags = [h.is_used ? "השתמשו בו" : "", h.is_favorite ? "מועדף" : ""].filter(Boolean)
    const prods = (Array.isArray(h.product_ids) ? (h.product_ids as string[]) : []).map((id) => productName.get(id)).filter(Boolean)
    hk.push(`## ${str(h.hook_text).trim()}`, ``, `נוצר: ${day(h.created_at)}${tags.length ? " · " + tags.join(" · ") : ""}`)
    if (prods.length) hk.push(`מוצרים: ${prods.join(", ")}`)
    if (str(h.idea_text).trim()) hk.push(`רעיון: ${str(h.idea_text).trim()}`)
    if (str(h.angle_summary).trim()) hk.push(`זווית: ${str(h.angle_summary).trim()}`)
    if (str(h.brief).trim()) hk.push(``, `מה רציתי להגיד על זה:`, str(h.brief).trim())
    hk.push(``)
  }
  root.file("04-hooks.md", hk.join("\n"))

  // ---------- posts + media ----------
  type MediaJob = { url: string; folder: JSZip; base: string; line: (name: string) => void; fallback: () => void }
  const jobs: MediaJob[] = []
  const postsFolder = root.folder("05-posts")!
  const usedNames = new Set<string>()
  const variantsByPost = new Map<string, Row[]>()
  for (const v of variants) {
    const k = str(v.core_post_id)
    variantsByPost.set(k, [...(variantsByPost.get(k) ?? []), v])
  }
  const assetsByVariant = new Map<string, Row[]>()
  for (const a of assets) {
    const k = str(a.format_variant_id)
    assetsByVariant.set(k, [...(assetsByVariant.get(k) ?? []), a])
  }

  let mediaLinks = 0
  const postFiles: { folder: JSZip; lines: string[] }[] = []

  for (const p of posts) {
    const hook = p.hook_id ? hookById.get(str(p.hook_id)) : undefined
    const hookText = str(hook?.hook_text ?? p.hook_text).trim() || str(p.title).trim()
    let name = `${day(p.created_at)} ${safeName(hookText)}`
    for (let n = 2; usedNames.has(name); n++) name = `${day(p.created_at)} ${safeName(hookText)} (${n})`
    usedNames.add(name)
    const folder = postsFolder.folder(name)!

    const lines: string[] = [`# ${hookText || "פוסט ללא הוק"}`, ``, `נוצר: ${day(p.created_at)}`]
    if (str(p.title).trim() && str(p.title).trim() !== hookText) lines.push(`כותרת: ${str(p.title).trim()}`)
    if (str(p.idea_text).trim()) lines.push(`רעיון: ${str(p.idea_text).trim()}`)
    if (str(p.cover_text).trim()) lines.push(`טקסט קאבר: ${str(p.cover_text).trim()}`)
    lines.push(``)
    if (str(p.user_response).trim()) lines.push(`## מה רציתי להגיד`, str(p.user_response).trim(), ``)
    lines.push(`## הפוסט המרכזי`, ``, bodyBlock(str(p.body)), ``)

    for (const v of variantsByPost.get(str(p.id)) ?? []) {
      const format = str(v.format)
      lines.push(`## ${FORMAT_LABEL[format] ?? format}`, ``, `### סקריפט`, bodyBlock(str(v.body)), ``)
      if (str(v.description).trim()) lines.push(`### תיאור הפוסט`, str(v.description).trim(), ``)

      const vAssets = assetsByVariant.get(str(v.id)) ?? []
      const driveSlides = Array.isArray(v.drive_slide_links) ? (v.drive_slide_links as string[]).filter(Boolean) : []
      if (!vAssets.length && !driveSlides.length) continue

      lines.push(`### מדיה`)
      const fFolder = folder.folder(FORMAT_FOLDER[format] ?? safeName(format))!
      let i = 0
      for (const a of vAssets) {
        const url = str(a.url)
        const kind = str(a.asset_type)
        const base = kind === "cover" ? "cover" : `${String(++i).padStart(2, "0")}-${kind || "file"}`
        if (url.startsWith("data:") || url.startsWith("blob:")) continue
        const abs = url.startsWith("/") ? new URL(url, window.location.origin).toString() : url
        if (!/^https?:\/\//i.test(abs)) continue
        if (isDriveUrl(url)) {
          lines.push(`- ${base}: ${url} (Google Drive)`)
          mediaLinks++
          continue
        }
        const at = lines.length
        lines.push(`- ${base}: …`)
        jobs.push({
          url: abs,
          folder: fFolder,
          base,
          line: (file) => (lines[at] = `- ${base}: ${FORMAT_FOLDER[format] ?? format}/${file}`),
          fallback: () => {
            lines[at] = `- ${base}: ${url} (לא ירד — קישור בלבד)`
          },
        })
      }
      driveSlides.forEach((link, n) => {
        lines.push(`- שקופית ${n + 1} מקורית: ${link} (Google Drive)`)
        mediaLinks++
      })
      lines.push(``)
    }
    postFiles.push({ folder, lines })
  }

  // Download the media we host, a few at a time.
  let done = 0
  let failed = 0
  onProgress({ stage: "media", done: 0, total: jobs.length })
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        try {
          // Storage drops the odd request under a few hundred downloads in a row
          // (26 of 199 on Hani's account, all fine on a second look) — retry.
          let res: Response | null = null
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              res = await fetch(job.url)
              if (res.ok) break
            } catch {
              res = null
            }
            await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
          }
          if (!res?.ok) throw new Error(String(res?.status ?? "network"))
          const blob = await res.blob()
          const file = `${job.base}.${extFor(res.headers.get("content-type"), job.url)}`
          job.folder.file(file, blob)
          job.line(file)
        } catch {
          job.fallback()
          failed++
        }
        onProgress({ stage: "media", done: ++done, total: jobs.length })
      }
    }),
  )
  for (const { folder, lines } of postFiles) folder.file("post.md", lines.join("\n"))

  // ---------- machine-readable copy + readme ----------
  root.file(
    "data.json",
    JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        user: { full_name: u.full_name ?? null, brand_colors: colors, brand_style: u.brand_style ?? null, visual_language: u.visual_language ?? null, niche_visual_language: u.niche_visual_language ?? null },
        core_identity: coreRows[0] ?? null,
        audience_identity: audienceRows[0] ?? null,
        business_sources: sources,
        products,
        hooks,
        core_posts: posts,
        format_variants: variants,
        // metadata holds render internals (compositions, crop records) — not her data.
        media_assets: assets.map((a) => {
          const rest = { ...a }
          delete rest.metadata
          return rest
        }),
      },
      null,
      2,
    ),
  )

  root.file(
    "README.md",
    [
      `# הנתונים שלי מ-nlcai`,
      ``,
      `יוצא ב-${day(new Date().toISOString())}. התיקייה הזו מיועדת ל-Claude: פתחו אותה ב-Claude Code (או העלו אותה לפרויקט ב-Claude) ובקשו ממנו לקרוא את README.md קודם.`,
      ``,
      `## מה יש כאן`,
      `- \`01-business.md\` — מי אני, למי אני פונה, איך אני נשמעת, קהל היעד, צבעי המותג והשפה הויזואלית.`,
      `- \`02-knowledge-sources.md\` — מקורות הידע: סיכום, תובנות והטקסט המלא.`,
      `- \`03-products.md\` — המוצרים, הסוג ודף הנחיתה.`,
      `- \`04-hooks.md\` — כל ההוקים: האם השתמשו בהם, מועדפים, מוצר מקושר, ומה רציתי להגיד על כל אחד.`,
      `- \`05-posts/\` — תיקייה לכל פוסט (תאריך + ההוק). בתוכה \`post.md\` עם ההוק, הפוסט המרכזי, והסקריפט והתיאור של כל פורמט, ותת-תיקייה לכל פורמט עם קבצי המדיה שלו לפי הסדר.`,
      `- \`data.json\` — אותו מידע במבנה מלא, לייבוא אוטומטי.`,
      ``,
      `## מדיה`,
      `קבצים שנשמרו במערכת נמצאים בתיקיית הפורמט שלהם (01, 02… לפי סדר השקופיות/הפריימים). מדיה מ-Google Drive מופיעה כקישור ב-\`post.md\`, כי היא כבר נמצאת ב-Drive.`,
      ``,
      `## הנחיה ל-Claude`,
      `כשכותבים תוכן חדש: הקול והסגנון ב-01-business.md, הקהל ב-01-business.md, ההוקים שעבדו מסומנים "השתמשו בו" ב-04-hooks.md, ודוגמאות לפוסטים מלאים ב-05-posts.`,
    ].join("\n"),
  )

  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" }, (m) =>
    onProgress({ stage: "zip", percent: Math.round(m.percent) }),
  )

  return {
    blob,
    fileName: `nlcai-export-${day(new Date().toISOString())}.zip`,
    counts: {
      products: products.length,
      hooks: hooks.length,
      posts: posts.length,
      mediaFiles: jobs.length - failed,
      mediaLinks,
      mediaFailed: failed,
    },
  }
}
