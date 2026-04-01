import { useCallback, useEffect } from 'react'
import { useInterval } from 'usehooks-ts'
import { useAppState, useAppStateStore, useSetAppState } from '../state/AppState.js'
import { pollTasks, POLL_INTERVAL_MS } from '../utils/task/framework.js'

export function useTaskPoller(): void {
  const store = useAppStateStore()
  const setAppState = useSetAppState()

  // Subscribe to changes in tasks to start/stop the poller
  const hasRunningTasks = useAppState(s => {
    const tasks = s.tasks ?? {}
    return Object.values(tasks).some(t => t.status === 'running')
  })

  // The actual poll action
  const poll = useCallback(async () => {
    await pollTasks(() => store.getState(), setAppState)
  }, [store, setAppState])

  // Poll only when there are running tasks
  useInterval(() => void poll(), hasRunningTasks ? POLL_INTERVAL_MS : null)

  // Initial poll on mount
  useEffect(() => {
    void poll()
  }, [poll])
}
