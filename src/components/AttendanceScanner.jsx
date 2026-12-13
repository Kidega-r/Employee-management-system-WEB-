import { useEffect, useRef, useState } from 'react'
import { scanAttendanceQr } from '../api'
import './AttendanceScanner.css'

function AttendanceScanner({ onBack }) {
  const videoRef = useRef(null)
  const controlsRef = useRef(null)
  const submittingRef = useRef(false)
  const mountedRef = useRef(true)
  const [cameraActive, setCameraActive] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [scanError, setScanError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return undefined

    let cancelled = false

    async function startReader() {
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      if (cancelled) return
      const reader = new BrowserQRCodeReader()
      const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current, (decoded, _decodeError, scannerControls) => {
        if (!decoded || submittingRef.current) return
        submittingRef.current = true
        scannerControls.stop()
        controlsRef.current = null
        setCameraActive(false)
        setCameraError('')
        setScanError('')
        setSubmitting(true)

        scanAttendanceQr(decoded.getText())
          .then((response) => {
            if (mountedRef.current) setResult(response)
          })
          .catch((requestError) => {
            if (mountedRef.current) {
              setResult(null)
              setScanError(requestError instanceof Error ? requestError.message : 'Unable to record this scan.')
            }
          })
          .finally(() => {
            submittingRef.current = false
            if (mountedRef.current) setSubmitting(false)
          })
      })

      if (cancelled) {
        controls.stop()
      } else {
        controlsRef.current = controls
      }
    }

    startReader().catch((requestError) => {
      if (!cancelled && mountedRef.current) {
        setCameraActive(false)
        setCameraError(requestError instanceof Error
          ? requestError.message
          : 'Unable to start the camera. Check camera permissions and try again.')
      }
    })

    return () => {
      cancelled = true
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [cameraActive])

  function startCamera() {
    setCameraError('')
    setScanError('')
    setResult(null)
    setCameraActive(true)
  }

  return (
    <section className="attendance-scanner-card">
      <button className="attendance-scanner-back" type="button" onClick={onBack}>← Back to workspace</button>
      <p className="overline">ATTENDANCE</p>
      <h1>Scan the office QR</h1>
      <p className="attendance-scanner-description">Allow camera access and hold your phone steady in front of the current attendance code.</p>

      <div className="attendance-camera-frame">
        <video ref={videoRef} muted playsInline aria-label="Camera preview for QR scanning" />
        {!cameraActive && <span>{result ? 'Scan recorded' : 'Camera is off'}</span>}
      </div>

      {cameraError && <p className="attendance-scanner-message error" role="alert">{cameraError}</p>}
      {scanError && <p className="attendance-scanner-message error" role="alert">{scanError}</p>}
      {result && (
        <p className="attendance-scanner-message notice" role="status">
          {result.message} {result.check_in && `Check-in: ${result.check_in}. `}
          {result.check_out && `Check-out: ${result.check_out}.`}
          {result.status && `Status: ${result.status}.`}
        </p>
      )}
      {submitting && <p className="attendance-scanner-progress" role="status">Verifying scan…</p>}

      <button className="attendance-scanner-start" type="button" onClick={startCamera} disabled={cameraActive || submitting}>
        {cameraActive ? 'Camera is on — point it at the QR code' : submitting ? 'Verifying…' : scanError ? 'Try scanning again' : result ? 'Scan again' : 'Start camera'}
      </button>
      <p className="attendance-scanner-hint">Camera access requires a secure connection (HTTPS), except on localhost.</p>
    </section>
  )
}

export default AttendanceScanner
