"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useAppEvent } from "@open-mercato/ui/backend/injection/useAppEvent"
import { useEventBridge } from "@open-mercato/ui/backend/injection/eventBridge"
import { usePortalAppEvent } from "@open-mercato/ui/portal/hooks/usePortalAppEvent"
import { usePortalEventBridge } from "@open-mercato/ui/portal/hooks/usePortalEventBridge"

export function TaskRealtimeRefresh() {
  const router = useRouter()
  useEventBridge()
  usePortalEventBridge()

  const refreshTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const scheduleRefresh = React.useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current)
    }
    refreshTimerRef.current = setTimeout(() => {
      router.refresh()
    }, 250)
  }, [router])

  React.useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
    }
  }, [])

  useAppEvent("example.task.*", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  useAppEvent("example.task_invitation.*", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  useAppEvent("om:bridge:reconnected", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  usePortalAppEvent("example.task.*", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  usePortalAppEvent("example.task_invitation.*", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  usePortalAppEvent("om:portal-bridge:reconnected", () => {
    scheduleRefresh()
  }, [scheduleRefresh])

  return null
}

export default TaskRealtimeRefresh
