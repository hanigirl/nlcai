"use client"

import { useState } from "react"
import { Download, Loader2, Check } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { createClient } from "@/lib/supabase/client"
import { getCurrentUser } from "@/lib/supabase/current-user"
import { buildExport, type ExportProgress, type ExportResult } from "@/lib/export/build-export"

/** Settings → ייצוא נתונים: one button, one ZIP (lib/export/build-export). */
export function ExportDataPanel() {
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [result, setResult] = useState<ExportResult["counts"] | null>(null)

  const run = async () => {
    setRunning(true)
    setResult(null)
    setProgress({ stage: "data", label: "מתחילים" })
    try {
      const supabase = createClient()
      const { data } = await getCurrentUser(supabase)
      if (!data.user) throw new Error("not signed in")
      const out = await buildExport(supabase, data.user.id, setProgress)
      const href = URL.createObjectURL(out.blob)
      const a = document.createElement("a")
      a.href = href
      a.download = out.fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(href), 60_000)
      setResult(out.counts)
    } catch (err) {
      console.error("[export] failed:", err)
      toast.error("הייצוא נכשל. נסו שוב בעוד רגע.")
    } finally {
      setRunning(false)
      setProgress(null)
    }
  }

  const status =
    progress?.stage === "data"
      ? `אוסף: ${progress.label}…`
      : progress?.stage === "media"
        ? `מוריד מדיה: ${progress.done} מתוך ${progress.total} קבצים`
        : progress?.stage === "zip"
          ? `אורז את הקובץ… ${progress.percent}%`
          : ""
  const percent =
    progress?.stage === "media"
      ? progress.total ? Math.round((progress.done / progress.total) * 100) : 100
      : progress?.stage === "zip"
        ? progress.percent
        : 0

  return (
    <div className="max-w-lg flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h3 className="text-text-primary-default">ייצוא הנתונים שלי</h3>
        <p className="text-p text-text-neutral-default">
          קובץ ZIP אחד עם כל מה שבניתם כאן: מידע על העסק, מוצרים, הוקים ופוסטים. קבצי מדיה שנשמרו אצלנו נכנסים לתוך הקובץ, מדיה מ-Google Drive נשארת כקישור. אפשר לפתוח את התיקייה ב-Claude והוא יבין מה יש בה.
        </p>
      </div>

      <div>
        <Button onClick={run} disabled={running} className="gap-2">
          {running ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {running ? "מכין את הקובץ…" : "הורדת כל הנתונים"}
        </Button>
      </div>

      {running && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <span className="text-p text-text-neutral-default">{status}</span>
          {progress?.stage !== "data" && <Progress value={percent} />}
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-1 rounded-xl border border-border-neutral-default bg-bg-surface p-4" aria-live="polite">
          <span className="flex items-center gap-2 text-p font-semibold text-text-primary-default">
            <Check className="size-4" /> הקובץ ירד
          </span>
          <span className="text-p text-text-neutral-default">
            {result.posts} פוסטים · {result.hooks} הוקים · {result.products} מוצרים · {result.mediaFiles} קבצי מדיה · {result.mediaLinks} קישורי Drive
          </span>
          {result.mediaFailed > 0 && (
            <span className="text-p text-text-neutral-default">
              {result.mediaFailed} קבצים לא ירדו ונשמרו כקישור בתוך הפוסט.
            </span>
          )}
        </div>
      )}
    </div>
  )
}
