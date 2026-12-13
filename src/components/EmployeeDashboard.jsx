import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE_URL, fetchEmployeeDashboard, submitEmployeeLeaveRequest } from '../api'
import SecuritySettings from './SecuritySettings'
import { WorkspaceModal } from './WorkspaceModal'
import DashboardIcon from './DashboardIcon'
import { formatDate, formatTime, readPreferences } from '../settingsPreferences'
import './EmployeeDashboard.css'

const navigation = [
  ['overview', 'Overview', 'home'],
  ['attendance', 'Attendance', 'clock'],
  ['leave', 'Leave requests', 'calendar'],
  ['payslips', 'Payslips', 'wallet'],
  ['announcements', 'Announcements', 'megaphone'],
  ['holidays', 'Holidays', 'sun'],
  ['documents', 'Documents', 'file'],
  ['reviews', 'Performance', 'chart'],
  ['settings', 'Settings', 'settings'],
]
const emptyRecords = []

function dateLabel(value) {
  return formatDate(value)
}

function money(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'
}

function statusClass(status) {
  return String(status || 'pending').toLowerCase().replace(/[^a-z0-9-]/g, '-')
}

function EmployeeDashboard({ user, onOpenProfile, onOpenScanner, onLogout, onToast, sessionError }) {
  const [activeView, setActiveView] = useState('overview')
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [leaveFormOpen, setLeaveFormOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [leaveForm, setLeaveForm] = useState({ leave_type_id: '', start_date: '', end_date: '', reason: '' })
  const [printPayslip, setPrintPayslip] = useState(null)
  const [workspaceSearch, setWorkspaceSearch] = useState('')
  const [preferences, setPreferences] = useState(() => readPreferences(user?.user_id))
  const previousSnapshot = useRef(null)

  const loadDashboard = useCallback(async (notify = false) => {
    try {
      const result = await fetchEmployeeDashboard()
      if (notify && previousSnapshot.current) {
        const previous = previousSnapshot.current
        const updates = []
        const oldAnnouncementIds = new Set(previous.announcements.map((item) => `${item.title}|${item.published_at || ''}`))
        const newAnnouncement = preferences.notifications.generalAnnouncements
          ? result.announcements.find((item) => !oldAnnouncementIds.has(`${item.title}|${item.published_at || ''}`))
          : null
        if (newAnnouncement) updates.push(`New announcement: ${newAnnouncement.title}`)
        const oldLeaveStatus = new Map(previous.profile.leave_history.map((item) => [String(item.leave_request_id), item.status]))
        const changedLeave = result.profile.leave_history.find((item) => oldLeaveStatus.has(String(item.leave_request_id))
          && oldLeaveStatus.get(String(item.leave_request_id)) !== item.status)
        if (changedLeave) updates.push(`Your leave request is now ${changedLeave.status}.`)
        const recordUpdates = [
          ['documents', 'document_id', 'A new employee document is available.'],
          ['payroll', 'payroll_id', 'A new payroll record is available.'],
          ['performance_reviews', 'review_id', 'A performance review was added.'],
          ['attendance', 'attendance_id', 'Your attendance was updated.'],
        ]
        for (const [key, idKey, message] of recordUpdates) {
          const previousIds = new Set(previous.profile[key].map((item) => String(item[idKey])))
          if (result.profile[key].some((item) => !previousIds.has(String(item[idKey])))) updates.push(message)
        }
        if (updates.length) onToast(updates.slice(0, 2).join(' · '))
      }
      previousSnapshot.current = result
      setDashboard(result)
      setError('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load your employee dashboard.')
    } finally {
      setLoading(false)
    }
  }, [onToast, preferences.notifications.generalAnnouncements])

  useEffect(() => {
    const initialLoad = window.setTimeout(() => loadDashboard(), 0)
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadDashboard(true)
    }, 60000)
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') loadDashboard(true)
    }
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      window.clearTimeout(initialLoad)
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [loadDashboard])

  const employee = dashboard?.profile.employee
  const fullName = [employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || user.email || 'Team member'
  const photoUrl = employee?.photo_url ? `${API_BASE_URL}/${employee.photo_url}` : ''
  const attendance = dashboard?.profile.attendance || []
  const leaves = dashboard?.profile.leave_history || emptyRecords
  const payroll = dashboard?.profile.payroll || []
  const documents = dashboard?.profile.documents || []
  const reviews = dashboard?.profile.performance_reviews || []
  const announcements = dashboard?.announcements || emptyRecords
  const holidays = dashboard?.holidays || []
  const today = new Date()
  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const todayAttendance = attendance.find((record) => record.attendance_date === todayDate)
  const pendingLeaves = leaves.filter((item) => String(item.status).toLowerCase() === 'pending').length
  const latestPayslip = payroll.find((record) => record.status === 'paid')
  const unreadNotifications = useMemo(() => [
    ...(preferences.notifications.generalAnnouncements ? announcements.slice(0, 4).map((item) => ({
      key: `announcement-${item.title}-${item.published_at}`,
      title: preferences.notifications.announcementPreviews ? item.title : 'New announcement',
      detail: item.published_at ? dateLabel(item.published_at) : 'Announcement',
    })) : []),
    ...leaves.slice(0, 4).filter((item) => ['approved', 'rejected'].includes(String(item.status).toLowerCase()))
      .map((item) => ({ key: `leave-${item.leave_request_id}`, title: `Leave request ${item.status}`, detail: `${dateLabel(item.start_date)} – ${dateLabel(item.end_date)}` })),
  ].slice(0, 6), [announcements, leaves, preferences.notifications])

  async function submitLeave(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const result = await submitEmployeeLeaveRequest(leaveForm)
      setLeaveForm({ leave_type_id: '', start_date: '', end_date: '', reason: '' })
      setLeaveFormOpen(false)
      onToast(result.message || 'Leave request submitted.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to submit your leave request.')
    } finally {
      setSubmitting(false)
    }
  }

  function printPaidPayslip(record) {
    setPrintPayslip(record)
    const clearPrintedSlip = () => setPrintPayslip(null)
    window.addEventListener('afterprint', clearPrintedSlip, { once: true })
    window.setTimeout(() => window.print(), 100)
  }

  if (loading && !dashboard) {
    return <section className="employee-dash-loading" aria-live="polite"><span className="workforce-spinner employee-loading-spinner" aria-hidden="true" /><p>Preparing your workspace…</p></section>
  }

  return (
    <div className="employee-dashboard">
      <aside className="employee-sidebar">
        <a className="employee-brand" href="/" aria-label="Pearl Workforce home">
          <span className="employee-brand-mark">P</span>
          <span>Pearl <b>Workforce</b><small>YOUR PEOPLE HUB</small></span>
        </a>
        <p className="employee-nav-heading">WORKSPACE</p>
        <nav className="employee-navigation" aria-label="Employee dashboard">
          {navigation.map(([id, label, icon]) => (
            <button key={id} className={activeView === id ? 'active' : ''} type="button"
              onClick={() => { setActiveView(id); setLeaveFormOpen(false) }} aria-current={activeView === id ? 'page' : undefined}>
              <span><DashboardIcon name={icon} /></span>{label}
              {id === 'leave' && pendingLeaves > 0 && <small>{pendingLeaves}</small>}
            </button>
          ))}
        </nav>
        <div className="employee-sidebar-footer"><span className="employee-live-dot" /> Your workspace is up to date</div>
      </aside>

      <section className="employee-main">
        <header className="employee-topbar">
          <div className="employee-breadcrumb"><span>Workspace</span><b>/</b><strong>{navigation.find(([id]) => id === activeView)?.[1]}</strong></div>
          <label className="employee-workspace-search"><span aria-hidden="true">⌕</span><input type="search" value={workspaceSearch} onChange={(event) => setWorkspaceSearch(event.target.value)} placeholder="Search workspace" aria-label="Search workspace" /></label>
          <div className="employee-top-actions">
            <button className={`employee-notification-button ${notificationsOpen ? 'selected' : ''}`} type="button"
              aria-label={`${unreadNotifications.length} notifications`} onClick={() => { setNotificationsOpen(!notificationsOpen); setMenuOpen(false) }}>
              <DashboardIcon name="bell" />{unreadNotifications.length > 0 && <i>{unreadNotifications.length}</i>}
            </button>
            <div className="employee-user-menu">
              <button type="button" className="employee-user-trigger" onClick={() => { setMenuOpen(!menuOpen); setNotificationsOpen(false) }} aria-expanded={menuOpen}>
                {photoUrl ? <img src={photoUrl} alt="" /> : <span className="employee-avatar">{fullName.charAt(0).toUpperCase()}</span>}
                <span><b>{fullName}</b><small>{employee?.job_title || user.role_name || 'Employee'}</small></span>
                <span className="employee-chevron" aria-hidden="true">⌄</span>
              </button>
              {menuOpen && <div className="employee-popover employee-profile-popover">
                <button type="button" onClick={() => { setMenuOpen(false); onOpenProfile() }}>My profile</button>
                <button type="button" onClick={() => { setMenuOpen(false); onOpenScanner() }}>Scan attendance QR</button>
                <button type="button" onClick={() => { setMenuOpen(false); onLogout() }}>Sign out</button>
              </div>}
              {notificationsOpen && <div className="employee-popover employee-notifications">
                <div className="employee-popover-title"><b>Notifications</b><small>Updates from your workspace</small></div>
                {unreadNotifications.length ? unreadNotifications.map((item) => <article key={item.key}><i /><span><b>{item.title}</b><small>{item.detail}</small></span></article>) : <p>No new updates right now.</p>}
              </div>}
            </div>
          </div>
        </header>

        <main className="employee-content">
          {(error || sessionError) && <div className="employee-alert error" role="alert">{error || sessionError}<button type="button" onClick={() => loadDashboard()}>Try again</button></div>}
          {loading && dashboard && <div className="employee-refreshing" aria-live="polite"><span className="workforce-spinner" aria-hidden="true" /> Refreshing your latest updates…</div>}
          {activeView === 'overview' && <Overview
            name={fullName}
            employee={employee}
            todayAttendance={todayAttendance}
            pendingLeaves={pendingLeaves}
            latestPayslip={latestPayslip}
            announcements={announcements}
            holidays={holidays}
            announcementsAvailable={dashboard?.announcements_available}
            holidaysAvailable={dashboard?.holidays_available}
            onNavigate={setActiveView}
            onScan={onOpenScanner}
          />}
          {activeView === 'attendance' && <AttendanceSection records={attendance} todayAttendance={todayAttendance} schedule={dashboard?.schedule} />}
          {activeView === 'leave' && <section className="employee-section">
            <SectionHeading eyebrow="TIME AWAY" title="Leave requests" description="Track your requests and submit time off for review."
              action={<button className="employee-primary-button" type="button" onClick={() => setLeaveFormOpen(!leaveFormOpen)}>＋ New request</button>} />
            <WorkspaceModal open={leaveFormOpen} onClose={() => { if (!submitting) setLeaveFormOpen(false) }} title="New leave request" eyebrow="TIME AWAY" size="large">
              <form className="employee-leave-form" onSubmit={submitLeave}>
                <label>Leave type<select required value={leaveForm.leave_type_id} onChange={(event) => setLeaveForm({ ...leaveForm, leave_type_id: event.target.value })}><option value="">Choose a leave type</option>{(dashboard?.leave_types || []).map((type) => <option key={type.leave_type_id} value={type.leave_type_id}>{type.type_name}</option>)}</select></label>
                <label>Start date<input type="date" required value={leaveForm.start_date} onChange={(event) => setLeaveForm({ ...leaveForm, start_date: event.target.value })} /></label>
                <label>End date<input type="date" required min={leaveForm.start_date || undefined} value={leaveForm.end_date} onChange={(event) => setLeaveForm({ ...leaveForm, end_date: event.target.value })} /></label>
                <label className="employee-form-wide">Reason<textarea required maxLength={2000} value={leaveForm.reason} onChange={(event) => setLeaveForm({ ...leaveForm, reason: event.target.value })} placeholder="Share a short reason for your request" /></label>
                <div className="employee-form-actions"><button type="button" className="employee-secondary-button" onClick={() => setLeaveFormOpen(false)} disabled={submitting}>Cancel</button><button type="submit" className="employee-primary-button" disabled={submitting} aria-busy={submitting}>{submitting && <span className="workforce-spinner" aria-hidden="true" />}{submitting ? 'Submitting…' : 'Send request'}</button></div>
              </form>
            </WorkspaceModal>
            <LeaveSection records={leaves} />
          </section>}
          {activeView === 'payslips' && <section className="employee-section"><SectionHeading eyebrow="COMPENSATION" title="Payslips" description="See payroll prepared for you. Approved records can be viewed; paid records can also be printed." /><PayrollSection records={payroll} employee={employee} printPayslip={printPayslip} onPrint={printPaidPayslip} onView={setPrintPayslip} /></section>}
          {activeView === 'announcements' && <section className="employee-section"><SectionHeading eyebrow="PEOPLE & CULTURE" title="Announcements" description="Published updates relevant to your team." />{dashboard?.announcements_available ? <AnnouncementList items={announcements} /> : <EmptyState title="Announcements aren't configured" message="No announcements source is available in the current database." />}</section>}
          {activeView === 'holidays' && <section className="employee-section"><SectionHeading eyebrow="PLAN AHEAD" title="Upcoming holidays" description="Upcoming public holidays on the organization calendar." />{dashboard?.holidays_available ? <HolidayList items={holidays} /> : <EmptyState title="Holiday calendar isn't configured" message="No public holiday source is available in the current database." />}</section>}
          {activeView === 'documents' && <section className="employee-section"><SectionHeading eyebrow="YOUR FILES" title="Documents" description="Secure files attached to your employee profile." /><DocumentSection records={documents} /></section>}
          {activeView === 'reviews' && <section className="employee-section"><SectionHeading eyebrow="GROWTH & FEEDBACK" title="Performance reviews" description="Review your feedback and goals." /><ReviewSection records={reviews} /></section>}
          {activeView === 'settings' && <SecuritySettings user={user} onPreferencesSaved={setPreferences} />}
          <footer className="employee-footer">Pearl Workforce <span>·</span> People-first operations</footer>
        </main>
      </section>
    </div>
  )
}

function SectionHeading({ eyebrow, title, description, action }) {
  return <div className="employee-section-heading"><div><p>{eyebrow}</p><h1>{title}</h1><span>{description}</span></div>{action}</div>
}

function Overview({ name, employee, todayAttendance, pendingLeaves, latestPayslip, announcements, holidays, announcementsAvailable, holidaysAvailable, onNavigate, onScan }) {
  const firstName = name.split(' ')[0]
  const day = new Date().getDay()
  const schedule = day === 0 ? 'Rest day' : day === 6 ? '08:00 – 12:00' : '08:00 – 17:00'
  return <section className="employee-overview">
    <div className="employee-welcome">
      <div><p className="employee-eyebrow">YOUR EMPLOYEE HUB</p><h1>Good morning, {firstName} <span>✦</span></h1><p>One place for your workday, time off, and team updates.</p>
        <div className="employee-welcome-actions"><button type="button" onClick={onScan}>Check in with QR <span>→</span></button><span>Today’s schedule <b>{schedule}</b></span></div>
      </div>
      <div className="employee-welcome-orbit" aria-hidden="true"><i /><b>✳</b></div>
      <div className="employee-welcome-tag">PEARL WORKFORCE · {employee?.department_name || 'YOUR TEAM'}</div>
    </div>
    <div className="employee-overview-title"><div><p className="employee-eyebrow">YOUR SNAPSHOT</p><h2>At a glance</h2></div><span><i /> Live data · Updates every minute</span></div>
    <div className="employee-stat-grid">
      <button className="employee-stat-card stat-attendance" type="button" onClick={() => onNavigate('attendance')}><span className="employee-stat-icon">◷</span><small>Today’s attendance</small><strong>{todayAttendance?.check_in ? formatTime(todayAttendance.check_in) : 'Not checked in'}</strong><em>{todayAttendance ? todayAttendance.status || 'Recorded' : 'Use QR attendance to check in'}</em></button>
      <button className="employee-stat-card stat-leave" type="button" onClick={() => onNavigate('leave')}><span className="employee-stat-icon">◒</span><small>Pending leave</small><strong>{pendingLeaves}</strong><em>{pendingLeaves === 1 ? 'Request awaiting review' : 'Requests awaiting review'}</em></button>
      <button className="employee-stat-card stat-pay" type="button" onClick={() => onNavigate('payslips')}><span className="employee-stat-icon">＄</span><small>Latest net pay</small><strong>{latestPayslip ? money(latestPayslip.net_salary) : '—'}</strong><em>{latestPayslip ? `Pay period ended ${dateLabel(latestPayslip.pay_period_end)}` : 'No published payslip'}</em></button>
      <button className="employee-stat-card stat-docs" type="button" onClick={() => onNavigate('documents')}><span className="employee-stat-icon">▧</span><small>My documents</small><strong>{employee ? (employee.employee_number || 'Profile') : '—'}</strong><em>Open your secure employee files</em></button>
    </div>
    <div className="employee-overview-panels">
      <section className="employee-panel employee-attendance-panel"><div className="employee-panel-heading"><span><p className="employee-eyebrow">WORKDAY</p><h2>Attendance at a glance</h2></span><button type="button" onClick={() => onNavigate('attendance')}>View all →</button></div>
        <div className="employee-time-strip"><span><small>Check in</small><b>{formatTime(todayAttendance?.check_in)}</b></span><i /><span><small>Check out</small><b>{formatTime(todayAttendance?.check_out)}</b></span><span className="employee-time-status">{todayAttendance?.status || 'Today'}</span></div>
        <div className="employee-schedule-note"><span>◷</span><span><b>Your work schedule</b><small>Mon–Fri 08:00–17:00 · Sat 08:00–12:00 · Sun off</small></span></div>
      </section>
      <section className="employee-panel"><div className="employee-panel-heading"><span><p className="employee-eyebrow">STAY IN THE LOOP</p><h2>Latest announcements</h2></span><button type="button" onClick={() => onNavigate('announcements')}>All updates →</button></div>
        {announcementsAvailable ? <AnnouncementList items={announcements.slice(0, 3)} compact /> : <p className="employee-muted">No announcement source is configured.</p>}
      </section>
      <section className="employee-panel employee-holiday-panel"><div className="employee-panel-heading"><span><p className="employee-eyebrow">MARK YOUR CALENDAR</p><h2>Upcoming holidays</h2></span><button type="button" onClick={() => onNavigate('holidays')}>Calendar →</button></div>
        {holidaysAvailable ? <HolidayList items={holidays.slice(0, 3)} compact /> : <p className="employee-muted">No holiday calendar is configured.</p>}
      </section>
      <section className="employee-panel employee-growth-panel"><div className="employee-panel-heading"><span><p className="employee-eyebrow">YOUR GROWTH</p><h2>Performance matters</h2></span><button type="button" onClick={() => onNavigate('reviews')}>My reviews →</button></div><p>Keep your progress and feedback close at hand.</p><button className="employee-inline-link" type="button" onClick={() => onNavigate('reviews')}>View performance reviews <span>↗</span></button></section>
    </div>
  </section>
}

function AttendanceSection({ records, todayAttendance, schedule }) {
  const times = schedule || { monday_friday: { start: '08:00', end: '17:00' }, saturday: { start: '08:00', end: '12:00' }, sunday: null }
  return <section className="employee-section"><SectionHeading eyebrow="YOUR WORKDAY" title="Attendance" description="Your recorded attendance and regular work schedule." action={<span className="employee-schedule-chip">{todayAttendance?.status || 'Today'} · {todayAttendance?.check_in || 'No check-in'}</span>} />
    <div className="employee-schedule-grid"><article><small>Monday – Friday</small><b>{times.monday_friday?.start} – {times.monday_friday?.end}</b></article><article><small>Saturday</small><b>{times.saturday?.start} – {times.saturday?.end}</b></article><article><small>Sunday</small><b>{times.sunday ? `${times.sunday.start} – ${times.sunday.end}` : 'Rest day'}</b></article></div>
    <div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>Date</th><th>Check in</th><th>Check out</th><th>Worked</th><th>Status</th></tr></thead><tbody>{records.length ? records.slice(0, 50).map((item) => <tr key={item.attendance_id}><td>{dateLabel(item.attendance_date)}</td><td>{formatTime(item.check_in)}</td><td>{formatTime(item.check_out)}</td><td>{item.worked_minutes != null ? `${Math.floor(item.worked_minutes / 60)}h ${item.worked_minutes % 60}m` : '—'}</td><td><Status value={item.status} /></td></tr>) : <EmptyRow colSpan={5} text="No attendance records are available yet." />}</tbody></table></div>
  </section>
}

function LeaveSection({ records }) {
  return <div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>Leave type</th><th>Dates</th><th>Submitted</th><th>Status</th><th>Review note</th></tr></thead><tbody>{records.length ? records.map((item) => <tr key={item.leave_request_id}><td><b>{item.leave_type || 'Leave'}</b></td><td>{dateLabel(item.start_date)} – {dateLabel(item.end_date)}</td><td>{dateLabel(item.created_at)}</td><td><Status value={item.status} /></td><td>{item.review_comment || '—'}</td></tr>) : <EmptyRow colSpan={5} text="No leave requests yet. Submit your first request when you need time away." />}</tbody></table></div>
}

function PayrollSection({ records, employee, printPayslip, onPrint, onView }) {
  return <>
    <div className="employee-table-wrap"><table className="employee-table"><thead><tr><th>Pay period</th><th>Basic salary</th><th>Allowances</th><th>Deductions</th><th>Net pay</th><th>Status</th><th>Payslip</th></tr></thead><tbody>{records.length ? records.map((item) => <tr key={item.payroll_id}><td>{dateLabel(item.pay_period_start)} – {dateLabel(item.pay_period_end)}</td><td>{money(item.basic_salary)}</td><td>{money(item.allowances)}</td><td>{money(item.deductions)}</td><td><b>{money(item.net_salary)}</b></td><td><Status value={item.status} /></td><td>{['approved', 'paid'].includes(item.status) ? <><button className="employee-secondary-button" type="button" onClick={() => onView(item)}>View payslip</button>{item.status === 'paid' && <> <button className="employee-secondary-button" type="button" onClick={() => onPrint(item)}>Print</button></>}</> : 'Awaiting approval'}</td></tr>) : <EmptyRow colSpan={7} text="No payroll records have been created for you yet." />}</tbody></table></div>
    {printPayslip && (
      <article className="employee-payslip-print" aria-label="Payslip details">
        <header><p>PEARL WORKFORCE</p><h1>Payslip</h1><span>{printPayslip.status === 'paid' ? 'Paid' : 'Approved · awaiting payment'} payroll record #{printPayslip.payroll_id}</span></header>
        <dl>
          <dt>Employee</dt><dd>{[employee?.first_name, employee?.last_name].filter(Boolean).join(' ') || 'Employee'}</dd>
          <dt>Employee number</dt><dd>{employee?.employee_number || '—'}</dd>
          <dt>Pay period</dt><dd>{dateLabel(printPayslip.pay_period_start)} – {dateLabel(printPayslip.pay_period_end)}</dd>
          <dt>Payment date</dt><dd>{printPayslip.payment_date ? dateLabel(printPayslip.payment_date) : '—'}</dd>
          <dt>Basic salary</dt><dd>UGX {money(printPayslip.basic_salary)}</dd>
          <dt>Allowances</dt><dd>UGX {money(printPayslip.allowances)}</dd>
          <dt>Employee deductions</dt><dd>UGX {money(printPayslip.deductions)}</dd>
          <dt>Net pay</dt><dd><strong>UGX {money(printPayslip.net_salary)}</strong></dd>
        </dl>
        <p className="employee-payslip-note">{printPayslip.status === 'paid' ? 'This payslip reflects the paid payroll record stored by Pearl Workforce.' : 'This approved payslip is awaiting payment.'}</p>
        <button className="employee-secondary-button payslip-close-button" type="button" onClick={() => onView(null)}>Close</button>
      </article>
    )}
  </>
}

function DocumentSection({ records }) {
  return <div className="employee-document-grid">{records.length ? records.map((item) => <a className="employee-document-card" key={item.document_id} href={`${API_BASE_URL}/employee_file.php?kind=document&document_id=${encodeURIComponent(item.document_id)}`}><span>▧</span><div><b>{item.document_name}</b><small>{item.document_type} · {dateLabel(item.uploaded_at)}</small></div><i aria-hidden="true">↓</i></a>) : <EmptyState title="No documents yet" message="Documents linked to your profile will appear here." />}</div>
}

function ReviewSection({ records }) {
  return <div className="employee-review-grid">{records.length ? records.map((item) => <article className="employee-review-card" key={item.review_id}><div><span>REVIEW PERIOD</span><Status value={`${item.rating ?? 'Reviewed'}`} /></div><h2>{dateLabel(item.review_period_start)} – {dateLabel(item.review_period_end)}</h2>{item.comments && <p>{item.comments}</p>}<dl>{item.strengths && <><dt>Strengths</dt><dd>{item.strengths}</dd></>}{item.areas_for_improvement && <><dt>Growth opportunities</dt><dd>{item.areas_for_improvement}</dd></>}{item.goals && <><dt>Goals</dt><dd>{item.goals}</dd></>}</dl><small>Reviewed {dateLabel(item.reviewed_at)}</small></article>) : <EmptyState title="Your reviews will appear here" message="No performance reviews have been shared with you yet." />}</div>
}

function AnnouncementList({ items, compact = false }) {
  if (!items.length) return <EmptyState title="You're all caught up" message="There are no published announcements for you right now." />
  return (
    <div className={`employee-announcement-list ${compact ? 'compact' : ''}`}>
      {items.map((item, index) => (
        <article key={`${item.title}-${item.published_at || index}`}>
          <span className="employee-announcement-icon">✦</span>
          <div>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            <small>{item.published_at ? dateLabel(item.published_at) : 'Published'}</small>
          </div>
        </article>
      ))}
    </div>
  )
}
function HolidayList({ items, compact = false }) {
  if (!items.length) return <EmptyState title="No holidays coming up" message="Upcoming public holidays will appear here when available." />
  return (
    <div className={`employee-holiday-list ${compact ? 'compact' : ''}`}>
      {items.map((item, index) => (
        <article key={`${item.name}-${item.holiday_date || index}`}>
          <span>{dateLabel(item.holiday_date)}</span>
          <div>
            <b>{item.name}</b>
            <small>{dateLabel(item.holiday_date)}{item.description ? ` · ${item.description}` : ''}</small>
          </div>
        </article>
      ))}
    </div>
  )
}
function Status({ value }) {
  return <span className={`employee-status status-${statusClass(value)}`}>{value || '—'}</span>
}

function EmptyState({ title, message }) {
  return <div className="employee-empty-state"><span aria-hidden="true">✦</span><b>{title}</b><p>{message}</p></div>
}

function EmptyRow({ colSpan, text }) {
  return <tr><td colSpan={colSpan} className="employee-table-empty">{text}</td></tr>
}

export default EmployeeDashboard
