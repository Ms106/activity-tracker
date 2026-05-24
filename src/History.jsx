import { useEffect, useState, useCallback } from "react"
import { supabase } from "./supabaseClient"
import { HOUSEHOLD_ID, nameFromEmail } from "./utils"

export default function History() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchHistory = useCallback(async () => {
    const { data: acts } = await supabase
      .from("activities")
      .select("id, name")
      .eq("household_id", HOUSEHOLD_ID)

    if (!acts || acts.length === 0) {
      setLoading(false)
      return
    }

    const actMap = {}
    for (const a of acts) actMap[a.id] = a.name

    const { data: comps } = await supabase
      .from("activity_completions")
      .select("*")
      .in("activity_id", acts.map((a) => a.id))
      .order("completed_at", { ascending: false })
      .limit(30)

    const memberIds = [...new Set((comps || []).map((c) => c.completed_by))]
    let emailMap = {}
    if (memberIds.length > 0) {
      const { data: mems } = await supabase
        .from("household_members")
        .select("user_id, email")
        .eq("household_id", HOUSEHOLD_ID)
      for (const m of mems || []) emailMap[m.user_id] = m.email
    }

    setEntries(
      (comps || []).map((c) => ({
        ...c,
        activityName: actMap[c.activity_id] || "Unknown",
        doerName: nameFromEmail(emailMap[c.completed_by]),
      }))
    )
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading...</div>
  }

  return (
    <div className="pb-8">
      <div className="space-y-2">
        {entries.map((entry) => {
          const date = new Date(entry.completed_at)
          const scheduledDate = new Date(entry.scheduled_date + "T00:00:00")

          return (
            <div key={entry.id} className="bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm ${
                  entry.skipped
                    ? "bg-gray-100 text-gray-400"
                    : "bg-blue-100 text-blue-600"
                }`}
              >
                {entry.skipped ? "↷" : "✓"}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-800">{entry.activityName}</div>
                <div className="text-xs text-gray-400">
                  {entry.skipped ? "Skipped" : `Done`} by {entry.doerName}
                  {" · "}
                  {scheduledDate.toLocaleDateString("en-AU", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </div>
                {entry.notes && (
                  <div className="text-xs text-gray-500 mt-0.5 italic">{entry.notes}</div>
                )}
              </div>
              <div className="text-xs text-gray-300 flex-shrink-0">
                {date.toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          )
        })}
      </div>

      {entries.length === 0 && (
        <div className="text-center text-gray-400 text-sm py-16">
          No completions yet. Mark activities done from This Week.
        </div>
      )}
    </div>
  )
}
