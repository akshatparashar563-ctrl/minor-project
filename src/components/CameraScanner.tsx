import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser'
import { Camera as CameraIcon, CameraOff, CheckCircle2, LoaderCircle, RefreshCw, ShieldAlert, SwitchCamera } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

type ScanMode = 'scan' | 'preview'
type CameraDevice = { deviceId: string; label: string }

function cameraErrorMessage(error: unknown) {
  if (!window.isSecureContext) return 'Camera access requires HTTPS. Use localhost for local development.'
  if (!(error instanceof DOMException)) return 'The camera could not be started. Check browser permissions and try again.'
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'Camera permission was denied. Allow camera access in your browser settings, then try again.'
  if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') return 'No camera was found on this device.'
  if (error.name === 'NotReadableError' || error.name === 'TrackStartError') return 'The camera is already in use by another app or browser tab.'
  if (error.name === 'OverconstrainedError') return 'This camera cannot meet the requested settings. Choose another camera.'
  return `Camera error: ${error.message || error.name}.`
}

function extractToken(value: string) {
  const trimmed = value.trim()
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (typeof parsed === 'object' && parsed !== null && 'token' in parsed && typeof parsed.token === 'string') {
      return parsed.token
    }
  } catch {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      try {
        const token = new URL(trimmed).searchParams.get('token')
        if (token) return token
      } catch {
        return trimmed
      }
    }
  }
  return trimmed
}

export function CameraScanner({
  mode,
  onToken,
}: {
  mode: ScanMode
  onToken?: (token: string) => void
}) {
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraBusy, setCameraBusy] = useState(false)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [devices, setDevices] = useState<CameraDevice[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [scanToken, setScanToken] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const requestIdRef = useRef(0)
  const hasResultRef = useRef(false)
  const modeRef = useRef(mode)
  const onTokenRef = useRef(onToken)
  useLayoutEffect(() => {
    modeRef.current = mode
    onTokenRef.current = onToken
  }, [mode, onToken])

  const stopCamera = useCallback(() => {
    requestIdRef.current += 1
    controlsRef.current?.stop()
    controlsRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setCameraBusy(false)
  }, [])

  const startCamera = useCallback(async (nextFacing = facingMode, deviceId = '') => {
    if (!window.isSecureContext) {
      setErrorMessage('Camera access requires HTTPS. Use localhost for local development.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('This browser does not support camera access.')
      return
    }

    stopCamera()
    const requestId = requestIdRef.current
    hasResultRef.current = false
    setErrorMessage('')
    setScanToken('')
    setCameraBusy(true)

    let stream: MediaStream | null = null
    try {
      const videoConstraints: MediaTrackConstraints = deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints })

      if (requestId !== requestIdRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((track) => track.stop())
        setCameraBusy(false)
        return
      }

      streamRef.current = stream
      video.srcObject = stream
      await video.play()
      setCameraActive(true)
      setCameraBusy(false)
      setSelectedDeviceId(stream.getVideoTracks()[0]?.getSettings().deviceId ?? deviceId)

      const availableDevices = await navigator.mediaDevices.enumerateDevices()
      setDevices(availableDevices
        .filter((device) => device.kind === 'videoinput')
        .map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Camera ${index + 1}` })))

      if (modeRef.current === 'scan') {
        const reader = new BrowserQRCodeReader()
        const controls = await reader.decodeFromStream(stream, video, (result, scanError) => {
          if (result && !hasResultRef.current) {
            hasResultRef.current = true
            const token = extractToken(result.getText())
            if (!token) {
              setErrorMessage('This QR code does not contain an attendance token.')
              stopCamera()
              return
            }
            setScanToken(token)
            onTokenRef.current?.(token)
            stopCamera()
          } else if (scanError && scanError.name !== 'NotFoundException' && scanError.name !== 'ChecksumException' && scanError.name !== 'FormatException') {
            setErrorMessage('The QR code could not be read. Hold it steady and try again.')
          }
        })
        if (requestId !== requestIdRef.current) {
          controls.stop()
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        controlsRef.current = controls
      }
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop())
      if (requestId === requestIdRef.current) {
        streamRef.current = null
        setCameraActive(false)
        setCameraBusy(false)
        setErrorMessage(cameraErrorMessage(error))
      }
    }
  }, [facingMode, stopCamera])

  useEffect(() => () => {
    requestIdRef.current += 1
    controlsRef.current?.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function switchCamera() {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(nextFacing)
    await startCamera(nextFacing)
  }

  async function selectCamera(deviceId: string) {
    setSelectedDeviceId(deviceId)
    if (cameraActive) await startCamera(facingMode, deviceId)
  }

  return (
    <div className={`camera-scanner camera-${mode}`}>
      <div className={`camera-view ${cameraActive ? 'camera-view-active' : ''}`}>
        <video ref={videoRef} className="camera-video" playsInline muted aria-label={mode === 'scan' ? 'Live QR attendance camera preview' : 'Optional teacher camera preview'} />
        {!cameraActive && (
          <div className="camera-placeholder">
            {scanToken ? <CheckCircle2 size={37} /> : <CameraOff size={35} />}
            <strong>{scanToken ? 'QR detected' : cameraBusy ? 'Connecting to camera…' : 'Camera preview is off'}</strong>
            <small>{scanToken ? 'Verifying attendance token…' : 'Your camera starts only after you choose Start camera.'}</small>
          </div>
        )}
        {cameraActive && mode === 'scan' && <div className="scan-target"><span /><i /></div>}
        {cameraBusy && <div className="camera-loading"><LoaderCircle size={20} /> Requesting camera access</div>}
        {cameraActive && <span className="camera-live-label"><i /> CAMERA LIVE</span>}
      </div>

      <div className="camera-control-row">
        {!cameraActive ? (
          <button className="button button-primary" disabled={cameraBusy} onClick={() => void startCamera()}>
            <CameraIcon size={16} />{cameraBusy ? 'Starting…' : mode === 'scan' ? 'Start Camera' : 'Start camera preview'}
          </button>
        ) : (
          <button className="button button-secondary" onClick={stopCamera}><CameraOff size={16} /> Stop camera</button>
        )}
        <button className="button button-secondary camera-switch-button" onClick={() => void switchCamera()} disabled={cameraBusy}>
          <SwitchCamera size={15} /> Switch to {facingMode === 'environment' ? 'front' : 'rear'}
        </button>
        {devices.length > 1 && (
          <label className="camera-device-select">
            <span>Camera</span>
            <select aria-label="Select camera" value={selectedDeviceId} onChange={(event) => void selectCamera(event.target.value)}>
              {devices.map((device) => <option value={device.deviceId} key={device.deviceId}>{device.label}</option>)}
            </select>
          </label>
        )}
      </div>

      {errorMessage && <div className="camera-error" role="alert"><ShieldAlert size={16} /><span>{errorMessage}</span></div>}
      {scanToken && <div className="camera-scan-result" role="status"><CheckCircle2 size={17} /><span><strong>QR token detected.</strong> Camera stopped. {mode === 'scan' ? 'Sending token for attendance verification…' : 'Preview only.'}</span><button aria-label="Dismiss scan result" onClick={() => setScanToken('')}><RefreshCw size={14} /></button></div>}
      <div className="camera-privacy-note"><ShieldAlert size={14} /><span>No photos or video are captured or uploaded. Only the decoded QR token is sent for verification.</span></div>
    </div>
  )
}
