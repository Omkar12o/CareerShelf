import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabaseClient'

export type ProjectRequestAlert = {
  id: string
  full_name: string
  project_type: string | null
  budget: string | null
  created_at: string
}

type Options = {
  /** Called for requests that appear after the first load. */
  onNew?: (requests: ProjectRequestAlert[]) => void
  /** How often to check for new requests. Defaults to 30 seconds. */
  intervalMs?: number
}

/**
 * Keeps a live count of unread ("new" status) project requests and reports
 * requests that arrive while the admin is signed in.
 *
 * Polling keeps this working without any extra Supabase realtime setup, and
 * it respects the existing RLS policy: only the admin can read these rows.
 */
export function useProjectRequestAlerts({
  onNew,
  intervalMs = 30_000,
}: Options = {}) {
  const [newCount, setNewCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const knownIds = useRef<Set<string> | null>(null)
  const onNewRef = useRef(onNew)

  useEffect(() => {
    onNewRef.current = onNew
  }, [onNew])

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined

    async function poll() {
      const { data, error: fetchError } = await supabase
        .from('project_requests')
        .select('id, full_name, project_type, budget, created_at')
        .eq('status', 'new')
        .order('created_at', { ascending: false })
        .limit(50)
        .returns<ProjectRequestAlert[]>()

      if (cancelled) return

      if (fetchError) {
        // The inbox table may not be set up yet; never break the admin shell.
        setError(fetchError.message)
        return
      }

      setError(null)
      const rows = data ?? []
      setNewCount(rows.length)

      if (knownIds.current === null) {
        // First load: remember what already exists so we only alert on new rows.
        knownIds.current = new Set(rows.map((row) => row.id))
        return
      }

      const known = knownIds.current
      const arrivals = rows.filter((row) => !known.has(row.id))
      for (const row of rows) known.add(row.id)
      if (arrivals.length > 0) {
        onNewRef.current?.(arrivals)
        // Let the Requests list refresh itself if it is open.
        window.dispatchEvent(new Event('careershelf:new-requests'))
      }
    }

    void poll()
    timer = window.setInterval(() => {
      void poll()
    }, intervalMs)

    const handleFocus = () => {
      void poll()
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void poll()
    }
    // Fired by the Requests screen when a status changes, so the badge clears
    // immediately instead of waiting for the next poll.
    const handleRequestsChanged = () => {
      void poll()
    }

    window.addEventListener('focus', handleFocus)
    window.addEventListener('careershelf:requests-changed', handleRequestsChanged)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      if (timer) window.clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('careershelf:requests-changed', handleRequestsChanged)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [intervalMs])

  return { newCount, error }
}
