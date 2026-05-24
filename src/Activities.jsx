import { useEffect, useState, useCallback } from "react"
import { supabase } from "./supabaseClient"
import { HOUSEHOLD_ID, DAY_NAMES, nameFromEmail, formatTime } from "./utils"

const DAYS_MON_FIRST = [
  { label: "Monday", value: 1 },
  { label: "Tuesday", value: 2 },
  { label: "Wednesday", value: 3 },
  { label: "Thursday", value: 4 },
  { label: "Friday", value: 5 },
  { label: "Saturday", value: 6 },
  { label: "Sunday", value: 0 },
]

const EMPTY_FORM = {
  name: "",
  description: "",
  day_of_week: 1,
  time_of_day: "",
  first_person_id: "",
}

export default function Activities() {
  const [activities, setActivities] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const fetchData = useCallback(async () => {
    const [{ data: acts }, { data: mems }] = await Promise.all([
      supabase
        .from("activities")
        .select("*")
        .eq("household_id", HOUSEHOLD_ID)
        .order("day_of_week")
        .order("time_of_day"),
      supabase
        .from("household_members")
        .select("user_id, email")
        .eq("household_id", HOUSEHOLD_ID),
    ])
    setActivities(acts || [])
    setMembers(mems || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  function openAdd() {
    setForm({ ...EMPTY_FORM, first_person_id: members[0]?.user_id || "" })
    setEditingId(null)
    setShowForm(true)
  }

  function openEdit(activity) {
    setForm({
      name: activity.name,
      description: activity.description || "",
      day_of_week: activity.day_of_week,
      time_of_day: activity.time_of_day || "",
      first_person_id: activity.rotation_members[activity.rotation_current_index],
    })
    setEditingId(activity.id)
    setShowForm(true)
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)

    const secondId = members.find((m) => m.user_id !== form.first_person_id)?.user_id
    if (!secondId) { setSaving(false); return }

    const payload = {
      household_id: HOUSEHOLD_ID,
      name: form.name.trim(),
      description: form.description.trim() || null,
      day_of_week: Number(form.day_of_week),
      time_of_day: form.time_of_day || null,
      rotation_members: [form.first_person_id, secondId],
      rotation_current_index: 0,
      active: true,
    }

    if (editingId) {
      const { error } = await supabase
        .from("activities")
        .update({
          name: payload.name,
          description: payload.description,
          day_of_week: payload.day_of_week,
          time_of_day: payload.time_of_day,
          rotation_members: payload.rotation_members,
          rotation_current_index: 0,
        })
        .eq("id", editingId)
      if (!error) await fetchData()
    } else {
      const { error } = await supabase.from("activities").insert(payload)
      if (!error) await fetchData()
    }

    setSaving(false)
    closeForm()
  }

  async function handleDelete(id) {
    if (!confirm("Delete this activity?")) return
    setDeleting(id)
    await supabase.from("activities").delete().eq("id", id)
    setActivities((prev) => prev.filter((a) => a.id !== id))
    setDeleting(null)
  }

  async function handleToggleActive(activity) {
    await supabase
      .from("activities")
      .update({ active: !activity.active })
      .eq("id", activity.id)
    setActivities((prev) =>
      prev.map((a) => (a.id === activity.id ? { ...a, active: !a.active } : a))
    )
  }

  if (loading) {
    return <div className="flex items-center justify-center py-20 text-gray-400 text-sm">Loading...</div>
  }

  return (
    <div className="pb-8">
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-gray-500">{activities.length} activities</span>
        <button
          onClick={openAdd}
          className="bg-blue-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-800"
        >
          + Add activity
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">
              {editingId ? "Edit activity" : "New activity"}
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Activity name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. School pickup"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Day</label>
                  <select
                    value={form.day_of_week}
                    onChange={(e) => setForm((f) => ({ ...f, day_of_week: Number(e.target.value) }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {DAYS_MON_FIRST.map((d) => (
                      <option key={d.value} value={d.value}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time (optional)</label>
                  <input
                    type="time"
                    value={form.time_of_day}
                    onChange={(e) => setForm((f) => ({ ...f, time_of_day: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Who goes first</label>
                <select
                  value={form.first_person_id}
                  onChange={(e) => setForm((f) => ({ ...f, first_person_id: e.target.value }))}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {nameFromEmail(m.email)} ({m.email})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-400 mt-1">
                  Alternates with {nameFromEmail(members.find((m) => m.user_id !== form.first_person_id)?.email)}
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 border border-gray-300 text-gray-600 text-sm py-2 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-blue-700 text-white text-sm py-2 rounded-lg hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : editingId ? "Save changes" : "Add activity"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {activities.map((activity) => {
          const currentId = activity.rotation_members[activity.rotation_current_index]
          const currentEmail = members.find((m) => m.user_id === currentId)?.email
          const currentName = nameFromEmail(currentEmail)

          return (
            <div
              key={activity.id}
              className={`bg-white border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-3 ${
                !activity.active ? "opacity-50" : ""
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-800">{activity.name}</span>
                  {!activity.active && (
                    <span className="text-xs bg-gray-100 text-gray-500 rounded-full px-2 py-0.5">Paused</span>
                  )}
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  {DAY_NAMES[activity.day_of_week]}
                  {activity.time_of_day ? ` · ${formatTime(activity.time_of_day)}` : ""}
                  {" · "}
                  <span className="text-blue-600">{currentName}'s turn</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleToggleActive(activity)}
                  className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1 rounded"
                  title={activity.active ? "Pause" : "Resume"}
                >
                  {activity.active ? "⏸" : "▶"}
                </button>
                <button
                  onClick={() => openEdit(activity)}
                  className="text-xs text-gray-400 hover:text-blue-600 px-2 py-1 rounded"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(activity.id)}
                  disabled={deleting === activity.id}
                  className="text-xs text-gray-300 hover:text-red-500 px-2 py-1 rounded disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {activities.length === 0 && (
        <div className="text-center text-gray-400 text-sm py-16">
          No activities yet. Add one to get started.
        </div>
      )}
    </div>
  )
}
