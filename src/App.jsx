import { useEffect, useState } from "react"
import { supabase } from "./supabaseClient"
import Auth from "./Auth"
import ThisWeek from "./ThisWeek"
import Activities from "./Activities"
import History from "./History"

const TABS = [
  { id: "week", label: "This Week" },
  { id: "activities", label: "Activities" },
  { id: "history", label: "History" },
]

export default function App() {
  const [session, setSession] = useState(null)
  const [tab, setTab] = useState("week")

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  if (!session) return <Auth />

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-blue-700 text-white px-4 py-4">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold leading-tight">Activity Tracker</h1>
            <p className="text-blue-200 text-xs">Whose turn is it?</p>
          </div>
          <button
            onClick={() => supabase.auth.signOut()}
            className="text-blue-200 hover:text-white text-xs"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-lg mx-auto flex">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                tab === t.id
                  ? "text-blue-700 border-b-2 border-blue-700"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <main className="max-w-lg mx-auto px-4 pt-4">
        {tab === "week" && <ThisWeek user={session.user} />}
        {tab === "activities" && <Activities />}
        {tab === "history" && <History />}
      </main>
    </div>
  )
}
