import { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { getAttendanceQr } from '../api'
import './AttendanceQrDisplay.css'

function AttendanceQrDisplay() {
  const [qr, setQr] = useState(null)
  const [error, setError] = useState('')
  const [serverOffset, setServerOffset] = useState(0)
  const [now, setNow] = useState(0)

  useEffect(() => {
    let mounted = true
    let refreshTimer

    async function refreshQr() {
      try {
        const requestStartedAt = Date.now()
        const response = await getAttendanceQr()
        if (!mounted) return
        const responseReceivedAt = Date.now()
        setQr(response)
        setNow(responseReceivedAt)
        const midpoint = (requestStartedAt + responseReceivedAt) / 2
        const offset = response.server_time * 1000 - midpoint
        setServerOffset(offset)
        setError('')
        refreshTimer = window.setTimeout(
          refreshQr,
          Math.max(0, response.expires_at * 1000 - (responseReceivedAt + offset)),
        )
      } catch (requestError) {
        if (!mounted) return
        setQr(null)
        setError(requestError instanceof Error ? requestError.message : 'Unable to load an attendance QR code.')
        refreshTimer = window.setTimeout(refreshQr, 5000)
      }
    }

    refreshQr()
    const clockTimer = window.setInterval(() => setNow(Date.now()), 250)

    return () => {
      mounted = false
      window.clearTimeout(refreshTimer)
      window.clearInterval(clockTimer)
    }
  }, [])

  const secondsRemaining = qr
    ? Math.max(0, qr.expires_at - Math.floor((now + serverOffset) / 1000))
    : 0

  return (
    <section className="attendance-qr-page">
      <div className="attendance-qr-heading">
        <p className="admin-eyebrow">SECURE ATTENDANCE</p>
        <h1>Employee check-in QR</h1>
        <p>Employees can scan this code from their signed-in phone. The code rotates every 15 seconds.</p>
      </div>

      <div className="attendance-qr-card" aria-live="polite">
        {error ? (
          <p className="attendance-qr-error" role="alert">{error}</p>
        ) : qr && secondsRemaining > 0 ? (
          <>
            <div className="attendance-qr-image">
              <QRCodeSVG value={qr.token} size={264} includeMargin aria-label="Rotating attendance QR code" />
            </div>
            <strong>{secondsRemaining}s</strong>
            <span>Next code refreshes automatically</span>
          </>
        ) : (
          <p className="attendance-qr-loading">Loading a fresh code…</p>
        )}
      </div>
      <p className="attendance-qr-note">Each code is valid for one 15-second slot only.</p>
    </section>
  )
}

export default AttendanceQrDisplay
