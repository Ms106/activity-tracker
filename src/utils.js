export const HOUSEHOLD_ID = "e1ba6062-cefb-45fc-a1b4-f80c222871dd"

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export function nameFromEmail(email) {
  if (!email) return "Unknown"
  const local = email.split("@")[0]
  const first = local.split(/[._]/)[0]
  return first.charAt(0).toUpperCase() + first.slice(1)
}

export function getWeekDates() {
  const today = new Date()
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  monday.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

export function toDateString(date) {
  return date.toISOString().split("T")[0]
}

export function formatTime(timeStr) {
  if (!timeStr) return ""
  const [h, m] = timeStr.split(":")
  const hour = parseInt(h)
  const ampm = hour >= 12 ? "pm" : "am"
  const display = hour % 12 || 12
  return `${display}:${m} ${ampm}`
}
