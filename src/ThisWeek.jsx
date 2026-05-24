import { useEffect, useState, useCallback } from "react"
import { supabase } from "./supabaseClient"
import { HOUSEHOLD_ID, DAY_NAMES, nameFromEmail, getWeekDates, toDateString, formatTime } from "./utils"

const MON_TO_SUN = [1, 2, 3, 4, 5, 6, 0]

export default function ThisWeek({ user }) {
  const [activities, setActivities] = useState([])
  const [members, setMembers] = useState({})
  const [completions, setCompletions] = useState({})
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(null)
  const [toast, setToast] = useState(null)

  const weekDates = getWeekDates()
  const todayStr = toDateString(new Date())

  const fetchData = useCallback(async () => {
    const [{ data: acts }, { data: mems }] = await Promise.all([
      supabase
        .from("activities")
        .select("*")
        .eq("household_id", HOUSEHOLD_ID)
        .eq("active", true),
      supabase
        .from("household_members")
        .select("user_id, email")
        .eq("household_id", HOUSEHOLD_ID),
    ])

    const memberMap = {}
    for (const m of mems || []) memberMap[m.user_id] = m.email
    setMembers(memberMap)

    const dateStrings = weekDates.map(toDateString)
    const activityIds = (acts || []).map((a) => a.id)

    let comps = []
    if (activityIds.length > 0) {
      const { data } = await supabase
        .from("activity_completions")
        .select("*")
        .in("activity_id", activityIds)
        .in("scheduled_date", dateStrings)
      comps = data || []
    }

    const compMap = {}
    for (const c of comps) {
      compMap[`${c.activity_id}-${c.scheduled_date}`] = c
    }

    setActivities(acts || [])
    setCompletions(compMap)
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  function showToast(msg) {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  async function markDone(activity, dateStr) {
    const key = `${activity.id}-${dateStr}`
    if (completions[key]) return
    setMarking(key)

    const { error: compError } = await supabase.from("activity_completions").insert({
      activity_id: activity.id,
      completed_by: user.id,
      scheduled_date: dateStr,
      skipped: false,
    })
    if (compError) { setMarking(null); return }

    const newIndex = (activity.rotation_current_index + 1) % 2
    await supabase
      .from("activities")
      .update({ rotation_current_index: newIndex })
      .eq("id", activity.id)

    const nextPersonId = activity.rotation_members[newIndex]
    const nextEmail = members[nextPersonId]
    const nextName = nameFromEmail(nextEmail)
    showToast(`Done! Next week: ${nextName}`)

    setActivities((prev) =>
      prev.map((a) => (a.id === activity.id ? { ...a, rotation_current_index: newIndex } : a))
    )
    setCompletions((prev) => ({
      ...prev,
      [key]: { activity_id: activity.id, scheduled_date: dateStr, completed_by: user.id },
    }))
    setMarking(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-gray-400 text-sm">
        Loading...
      </div>
    )
  }

  return (
    <div className="pb-8">
      {toast && (
        <div className="fixed top-4 right-4 bg-blue-700 text-white px-4 py-3 rounded-xl shadow-lg text-sm z-50 animate-pulse">
          {toast}
        </div>
      )}

      {MON_TO_SUN.map((dayIndex, i) => {
        const date = weekDates[i]
        const dateStr = toDateString(date)
        const isToday = dateStr === todayStr
        const dayActivities = activities.filter((a) => a.day_of_week === dayIndex)

        if (dayActivities.length === 0) return null

        return (
          <div key={dayIndex} className={`mb-4 ${isToday ? "ring-2 ring-blue-400 rounded-xl" : ""}`}>
            <div
              className={`px-4 py-2 rounded-t-xl flex items-center gap-2 ${
                isToday ? "bg-blue-700 text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              <span className="font-semibold text-sm">{DAY_NAMES[dayIndex]}</span>
              <span className={`text-xs ${isToday ? "text-blue-200" : "text-gray-400"}`}>
                {date.toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
              </span>
              {isToday && (
                <span className="ml-auto text-xs bg-white text-blue-700 rounded-full px-2 py-0.5 font-medium">
                  Today
                </span>
              )}
            </div>
            <div className="bg-white border border-t-0 border-gray-200 rounded-b-xl divide-y divide-gray-100">
              {dayActivities.map((activity) => {
                const key = `${activity.id}-${dateStr}`
                const done = !!completions[key]
                const currentPersonId = activity.rotation_members[activity.rotation_current_index]
                const currentEmail = members[currentPersonId]
                const currentName = nameFromEmail(currentEmail)
                const nextIndex = (activity.rotation_current_index + 1) % 2
                const nextPersonId = activity.rotation_members[nextIndex]
                const nextName = nameFromEmail(members[nextPersonId])

                return (
                  <div key={activity.id} className="flex items-center gap-3 px-4 py-3">
                    <button
                      onClick={() => markDone(activity, dateStr)}
                      disabled={done || marking === key}
                      className={`flex-shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-colors ${
                        done
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-gray-300 hover:border-blue-400 text-transparent hover:text-blue-300"
                      }`}
                    >
                      ✓
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium ${done ? "line-through text-gray-400" : "text-gray-800"}`}>
                        {activity.name}
                      </div>
                      {activity.time_of_day && (
                        <div className="text-xs text-gray-400">{formatTime(activity.time_of_day)}</div>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      {done ? (
                        <div className="text-xs text-gray-400">
                          <span className="text-blue-600 font-medium">Done</span>
                          <div className="text-gray-400">Next: {nextName}</div>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-blue-700 bg-blue-50 rounded-full px-2 py-1">
                          {currentName}'s turn
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {activities.length === 0 && (
        <div className="text-center text-gray-400 text-sm py-16">
          No activities yet. Add some in the Activities tab.
        </div>
      )}
    </div>
  )
}
