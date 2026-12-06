import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type MutableRefObject } from 'react'
import { io } from 'socket.io-client'
import { Link } from 'react-router-dom'
import { BellRing, Volume2, VolumeX } from 'lucide-react'
import type { UserRole } from './AppShell'
import { apiBaseUrl } from '../services/apiClient'
import { getActiveLateAlerts, verifyLateArrival, type LateAlert } from '../services/lateAlertApi'
import { LateAlertContext } from './lateAlertContext'

const noLateAlerts: LateAlert[] = []

function stopAlertAudio(contextRef: MutableRefObject<AudioContext | null>, timerRef: MutableRefObject<number | null>) {
  if (timerRef.current !== null) window.clearInterval(timerRef.current)
  timerRef.current = null
  const context = contextRef.current
  contextRef.current = null
  if (context && context.state !== 'closed') void context.close()
}

export function LateAlertProvider({ role, children }: { role: UserRole; children: ReactNode }) {
  const [alerts, setAlerts] = useState<LateAlert[]>([])
  const [serviceError, setServiceError] = useState('')
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [soundMessage, setSoundMessage] = useState('')
  const contextRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)
  const previousAlertsRef = useRef<Set<string>>(new Set())

  const refreshAlerts = useCallback(async () => {
    try {
      const result = await getActiveLateAlerts()
      const activeIds = new Set(result.alerts.map((alert) => alert.lectureId))
      if (result.alerts.length === 0 && previousAlertsRef.current.size > 0) {
        stopAlertAudio(contextRef, timerRef)
        setSoundEnabled(false)
      }
      setAlerts(result.alerts)

      if ('Notification' in window && Notification.permission === 'granted') {
        for (const alert of result.alerts) {
          if (!previousAlertsRef.current.has(alert.lectureId)) {
            try {
              new Notification('Lecture IQ · Late lecture alert', {
                body: `${alert.subject} in ${alert.classroomName} is ${alert.delayMinutes} minutes late.`,
                icon: '/icon.svg',
                tag: `lecture-iq-${alert.lectureId}`,
              })
            } catch {
              setSoundMessage('Browser notifications are unavailable here. Keep Lecture IQ open for the visible alert.')
            }
          }
        }
      }
      previousAlertsRef.current = activeIds
      return true
    } catch (error) {
      setServiceError(error instanceof Error ? error.message : 'Late-alert service is unavailable.')
      return false
    }
  }, [])

  useEffect(() => {
    if (role !== 'teacher') {
      stopAlertAudio(contextRef, timerRef)
      return
    }

    const refresh = () => {
      void refreshAlerts().then((succeeded) => {
        if (succeeded) setServiceError('')
      })
    }
    refresh()
    const pollTimer = window.setInterval(refresh, 12_000)
    const socket = io(apiBaseUrl || undefined, { withCredentials: true })
    socket.on('late-alert:active', refresh)
    socket.on('late-alert:resolved', refresh)
    socket.on('connect_error', () => {
      setServiceError('Live alert connection is unavailable. The app will keep checking for alerts.')
    })

    return () => {
      window.clearInterval(pollTimer)
      socket.disconnect()
      stopAlertAudio(contextRef, timerRef)
    }
  }, [refreshAlerts, role])

  const activeAlertKey = (role === 'teacher' ? alerts : []).map((alert) => alert.lectureId).join('|')
  useEffect(() => {
    if (role !== 'teacher' || !activeAlertKey || !soundEnabled) return
    const context = contextRef.current
    if (!context || context.state !== 'running') return

    const beep = () => {
      if (context.state !== 'running') return
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const startAt = context.currentTime
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(880, startAt)
      gain.gain.setValueAtTime(0.0001, startAt)
      gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.19)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.onended = () => {
        oscillator.disconnect()
        gain.disconnect()
      }
      oscillator.start(startAt)
      oscillator.stop(startAt + 0.2)
    }

    beep()
    timerRef.current = window.setInterval(beep, 1500)
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [activeAlertKey, role, soundEnabled])

  const enableAlertSound = useCallback(async () => {
    setSoundMessage('')
    try {
      const AudioContextConstructor = window.AudioContext
      if (!AudioContextConstructor) throw new Error('This browser does not support Web Audio.')
      let context = contextRef.current
      if (!context) {
        context = new AudioContextConstructor()
        contextRef.current = context
        context.addEventListener('statechange', () => {
          if (context?.state === 'suspended') {
            setSoundEnabled(false)
            setSoundMessage('Your browser suspended audio. Tap “Enable alert sound” to resume beeps.')
          }
        })
      }
      const resume = context.resume()
      if ('Notification' in window) {
        if (Notification.permission === 'default') {
          void Notification.requestPermission().then((permission) => {
            if (permission === 'denied') setSoundMessage('Browser notifications are blocked. Sound works while the app remains open.')
          }).catch(() => setSoundMessage('Notification permission could not be requested; foreground sound remains available.'))
        } else if (Notification.permission === 'denied') {
          setSoundMessage('Browser notifications are blocked. Sound works while the app remains open.')
        }
      }
      await resume
      if (context.state !== 'running') throw new Error('The browser blocked audio playback.')
      setSoundEnabled(true)
      if (!('Notification' in window) || Notification.permission !== 'denied') {
        setSoundMessage(alerts.length
          ? 'Repeating alert beeps are enabled while Lecture IQ is open.'
          : 'Alert sound is armed for this open app. Browsers may suspend audio in the background.')
      }
    } catch (error) {
      setSoundEnabled(false)
      setSoundMessage(error instanceof Error ? error.message : 'Sound could not be enabled. Check your browser permissions.')
    }
  }, [alerts.length])

  const verifyArrival = useCallback(async (lectureId: string, token: string) => {
    const result = await verifyLateArrival(lectureId, token)
    stopAlertAudio(contextRef, timerRef)
    setAlerts((current) => current.filter((alert) => alert.lectureId !== result.lectureId))
    setSoundEnabled(false)
    setSoundMessage('')
    return result.message
  }, [])

  const visibleAlerts = role === 'teacher' ? alerts : noLateAlerts
  const contextValue = useMemo(() => ({
    role,
    alerts: visibleAlerts,
    serviceError: role === 'teacher' ? serviceError : '',
    soundEnabled,
    soundMessage,
    enableAlertSound,
    verifyArrival,
  }), [enableAlertSound, role, serviceError, soundEnabled, soundMessage, verifyArrival, visibleAlerts])

  return (
    <LateAlertContext.Provider value={contextValue}>
      {children}
      {role === 'teacher' && visibleAlerts.length > 0 && (
        <aside className="late-alert-banner" role="alert" aria-live="assertive">
          <span className="late-alert-signal"><BellRing size={18} /></span>
          <span className="late-alert-copy">
            <strong>Late lecture alert · {visibleAlerts[0].subject}</strong>
            <small>{visibleAlerts[0].classroomName} · {visibleAlerts[0].delayMinutes} minutes delayed. Scan the classroom QR to verify arrival and stop the alert. Keep Lecture IQ open; mobile browsers may suspend background audio.</small>
            {soundMessage && <small aria-live="polite">{soundMessage}</small>}
          </span>
          <button className="late-alert-sound-button" onClick={() => void enableAlertSound()}>
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {soundEnabled ? 'Beep on' : 'Enable alert sound'}
          </button>
          <Link className="late-alert-scan-link" to="/attendance/qr">Scan QR</Link>
        </aside>
      )}
      {role === 'teacher' && visibleAlerts.length === 0 && (
        <aside className="late-alert-setup" aria-label="Late alert sound setup">
          <span><BellRing size={15} /><strong>Teacher late alerts</strong></span>
          <small>Enable sound and optional notifications before class. Keep this app open; background playback is browser-dependent.</small>
          <button onClick={() => void enableAlertSound()}><Volume2 size={14} />{soundEnabled ? 'Sound armed' : 'Enable alert sound'}</button>
          {soundMessage && <small role="status">{soundMessage}</small>}
        </aside>
      )}
    </LateAlertContext.Provider>
  )
}
