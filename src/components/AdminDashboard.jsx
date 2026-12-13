import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAllRecords, fetchReportSummary } from '../api'
import AttendanceQrDisplay from './AttendanceQrDisplay'
import AdminSection from './AdminSection'
import EmployeeProfile from './EmployeeProfile'
import PayrollSection from './PayrollSection'
import SecuritySettings from './SecuritySettings'
import DashboardIcon from './DashboardIcon'
import './AdminDashboard.css'

const navigation = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'Employees', label: 'Employees', icon: 'users' },
  { id: 'Approvals', label: 'Approvals', icon: 'check' },
  { id: 'Departments', label: 'Departments', icon: 'grid' },
  { id: 'Attendance', label: 'Attendance', icon: 'clock' },
  { id: 'Attendance QR', label: 'QR Attendance', icon: 'qr' },
  { id: 'Leave', label: 'Leave requests', icon: 'calendar' },
  { id: 'Leave Types', label: 'Leave types', icon: 'tag' },
  { id: 'Payroll', label: 'Payroll', icon: 'wallet' },
  { id: 'Announcements', label: 'Announcements', icon: 'megaphone' },
  { id: 'Job Positions', label: 'Job positions', icon: 'briefcase' },
  { id: 'Public Holidays', label: 'Public holidays', icon: 'sun' },
  { id: 'Performance Reviews', label: 'Performance reviews', icon: 'chart' },
  { id: 'Roles', label: 'Roles', icon: 'shield' },
  { id: 'Reports', label: 'Reports', icon: 'chart' },
  { id: 'Audit Logs', label: 'Audit Logs', icon: 'file' },
  { id: 'Settings', label: 'Settings', icon: 'settings' },
]

const endpointKeys = {
  employees: 'employees',
  departments: 'departments',
  attendance: 'attendance',
  payroll: 'payroll',
  employee_salary_history: 'salaryHistory',
  recruitment: 'recruitment',
  training_programs: 'trainingPrograms',
  employee_trainings: 'employeeTrainings',
  leave_requests: 'leaveRequests',
  leave_types: 'leaveTypes',
  roles: 'roles',
  performance_reviews: 'performanceReviews',
  audit_logs: 'auditLogs',
  job_positions: 'jobPositions',
  job_applications: 'jobApplications',
  approvals: 'approvals',
  announcements: 'announcements',
  public_holidays: 'publicHolidays',
}

const coreEndpoints = ['employees', 'departments', 'payroll', 'audit_logs']
const sectionEndpoints = {
  Employees: ['employees', 'departments', 'job_positions'],
  Attendance: ['attendance', 'employees'],
  Leave: ['leave_requests', 'leave_types', 'employees'],
  'Leave Types': ['leave_types'],
  Payroll: ['payroll', 'employees', 'employee_salary_history'],
  Announcements: ['announcements'],
  'Public Holidays': ['public_holidays'],
  Recruitment: ['recruitment', 'job_positions'],
  'Job Positions': ['job_positions', 'departments'],
  Applications: ['job_applications', 'recruitment'],
  Training: ['training_programs'],
  'Training Enrollments': ['employee_trainings', 'training_programs'],
  'Performance Reviews': ['performance_reviews', 'employees'],
  Roles: ['roles'],
  'Audit Logs': ['audit_logs'],
  Approvals: ['approvals'],
}

async function fetchEndpointData(endpoints) {
  const entries = await Promise.all(endpoints.map(async (endpoint) => [
    endpointKeys[endpoint],
    await fetchEndpointRecords(endpoint),
  ]))
  return Object.fromEntries(entries)
}

async function fetchViewData(view) {
  if (view === 'Reports') return { reportSummary: await fetchReportSummary() }
  return fetchEndpointData(sectionEndpoints[view] || [])
}

async function fetchEndpointRecords(endpoint) {
  const records = await fetchAllRecords(endpoint)
  if (endpoint !== 'employees') return records
  return records.filter((employee) => String(employee.registration_status || '').toLowerCase() === 'approved')
}

function AdminDashboard({ user, onLogout, sessionError }) {
  const [activeView, setActiveView] = useState('overview')
  const [profileEmployeeId, setProfileEmployeeId] = useState(null)
  const [data, setData] = useState({
    employees: [], departments: [], attendance: [], payroll: [], salaryHistory: [], auditLogs: [], approvals: [],
    recruitment: [], jobPositions: [], jobApplications: [], trainingPrograms: [],
    employeeTrainings: [], leaveRequests: [], leaveTypes: [], roles: [],
    performanceReviews: [], announcements: [], publicHolidays: [], reportSummary: null,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedViews, setLoadedViews] = useState(new Set(['overview']))
  const roleName = String(user.role_name || '').toLowerCase()
  const visibleNavigation = navigation.filter((item) => item.id !== 'Attendance QR' || roleName === 'admin')

  const fetchDashboardData = useCallback(async () => {
    return fetchEndpointData(coreEndpoints)
  }, [])

  useEffect(() => {
    let mounted = true
    fetchDashboardData()
      .then((dashboardData) => {
        if (mounted) setData((previous) => ({ ...previous, ...dashboardData }))
      })
      .catch((requestError) => {
        if (mounted) setError(requestError instanceof Error ? requestError.message : 'Unable to load dashboard data.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [fetchDashboardData])

  async function loadDashboardData() {
    setLoading(true)
    setError('')
    if (activeView === 'Reports') {
      setData((previous) => ({ ...previous, reportSummary: null }))
    }
    try {
      const refreshedData = activeView === 'Reports'
        ? await fetchViewData(activeView)
        : await fetchEndpointData([...new Set([...coreEndpoints, ...(sectionEndpoints[activeView] || [])])])
      setData((previous) => ({ ...previous, ...refreshedData }))
      setLoadedViews((previous) => new Set([...previous, activeView]))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  async function navigateTo(view) {
    setProfileEmployeeId(null)
    if (view === 'Attendance QR') {
      if (roleName !== 'admin') {
        setError('Administrator access is required to display attendance QR codes.')
        return
      }
      setActiveView(view)
      setError('')
      return
    }
    setActiveView(view)
    if (loadedViews.has(view) && view !== 'Reports') {
      setError('')
      return
    }
    setLoading(true)
    setError('')
    if (view === 'Reports') {
      setData((previous) => ({ ...previous, reportSummary: null }))
    }
    try {
      const sectionData = await fetchViewData(view)
      setData((previous) => ({ ...previous, ...sectionData }))
      setLoadedViews((previous) => new Set([...previous, view]))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : `Unable to load ${view}.`)
    } finally {
      setLoading(false)
    }
  }

  const departmentNames = useMemo(
    () => new Map(data.departments.map((department) => [String(department.department_id), department.department_name])),
    [data.departments],
  )

  async function refreshSection(key, endpoint) {
    const records = await fetchEndpointRecords(endpoint)
    setData((previous) => ({ ...previous, [key || endpointKeys[endpoint]]: records }))
  }

  const assignedEmployees = data.employees.filter((employee) => employee.department_id != null).length
  const visibleName = [user.employee?.first_name, user.employee?.last_name].filter(Boolean).join(' ')
    || user.email
    || 'Administrator'
  const roleLabel = String(user.role_name || 'Admin').toUpperCase()

  return (
    <main className="admin-dashboard">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/" aria-label="Pearl Workforce home">
          <span className="admin-brand-mark">P</span>
          <span>Pearl <b>Workforce</b><small>PEOPLE OPERATIONS</small></span>
        </a>

        <div className="admin-nav-label">WORKSPACE</div>
        <nav className="admin-navigation" aria-label="Admin dashboard">
          {visibleNavigation.map((item) => (
            <button
              key={item.id}
              className={activeView === item.id ? 'active' : ''}
              type="button"
              onClick={() => navigateTo(item.id)}
              aria-current={activeView === item.id ? 'page' : undefined}
            >
              <span className="admin-nav-icon"><DashboardIcon name={item.icon} /></span>
              {item.label}
              {(item.id === 'Employees' || item.id === 'Approvals') && (
                <span className="admin-nav-count">{item.id === 'Employees' ? data.employees.length : data.approvals.length}</span>
              )}
            </button>
          ))}
        </nav>

      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Workspace</span><b>/</b><strong>{activeView === 'overview' ? 'Overview' : activeView}</strong></div>
          <div className="admin-topbar-actions">
            <button className="admin-refresh" type="button" onClick={loadDashboardData} disabled={loading}>
              {loading ? <span className="workforce-spinner" aria-hidden="true" /> : <span aria-hidden="true">↻</span>} {loading ? 'Refreshing' : 'Refresh'}
            </button>
            <div className="admin-profile">
              <span className="admin-avatar">{visibleName.trim().charAt(0).toUpperCase()}</span>
              <span><b>{visibleName}</b><small>{roleLabel}</small></span>
            </div>
            <button className="admin-signout" type="button" onClick={onLogout}>Sign out</button>
          </div>
        </header>

        <div className="admin-content">
          {sessionError && <div className="admin-load-error" role="alert">{sessionError}</div>}
          {error && (
            <div className="admin-load-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={loadDashboardData}>Try again</button>
            </div>
          )}

          {loading ? (
            <section className="admin-loading" aria-live="polite">
              <span className="workforce-spinner admin-loading-spinner" aria-hidden="true" />
              <p>Loading your workspace…</p>
            </section>
          ) : activeView === 'overview' ? (
            <Overview
              userName={visibleName}
              employees={data.employees}
              departments={data.departments}
              departmentNames={departmentNames}
              assignedEmployees={assignedEmployees}
              onNavigate={navigateTo}
            />
          ) : profileEmployeeId != null ? (
            <EmployeeProfile
              employeeId={profileEmployeeId}
              userRole={roleName}
              onBack={() => setProfileEmployeeId(null)}
            />
          ) : activeView === 'Payroll' ? (
            <PayrollSection
              payroll={data.payroll}
              employees={data.employees}
              salaryHistory={data.salaryHistory}
              onRefresh={refreshSection}
            />
          ) : activeView === 'Attendance QR' ? (
            <AttendanceQrDisplay />
          ) : activeView === 'Settings' ? (
            <SecuritySettings user={user} />
          ) : (
            <AdminSection
              name={activeView}
              data={data}
              onRefresh={refreshSection}
              userRole={roleName}
              onViewEmployee={(employeeId) => setProfileEmployeeId(employeeId)}
              onBack={() => navigateTo('overview')}
            />
          )}
        </div>
      </div>
    </main>
  )
}

function Overview({ userName, employees, departments, departmentNames, assignedEmployees, onNavigate }) {
  const recentEmployees = employees.slice(0, 5)

  return (
    <section className="admin-overview">
      <div className="admin-welcome">
        <div>
          <p className="admin-eyebrow">PEOPLE AT A GLANCE</p>
          <h1>Good to see you, {userName.split(' ')[0]}.</h1>
          <p>Here’s what’s happening across your workforce today.</p>
        </div>
        <div className="admin-welcome-art" aria-hidden="true">
          <span className="admin-art-circle circle-one" />
          <span className="admin-art-circle circle-two" />
          <span className="admin-art-symbol">✳</span>
        </div>
        <span className="admin-welcome-caption">YOUR TEAM, IN GOOD HANDS</span>
      </div>

      <div className="admin-overview-heading">
        <div><p className="admin-eyebrow">WORKFORCE SNAPSHOT</p><h2>Your organization</h2></div>
        <span className="admin-live-label"><i /> Live data</span>
      </div>

      <div className="admin-stat-grid">
        <article className="admin-stat-card stat-green">
          <span className="admin-stat-icon">♙</span>
          <span className="admin-stat-copy"><small>People on file</small><strong>{employees.length.toLocaleString()}</strong><em>Employee profiles</em></span>
          <span className="admin-stat-decoration">01</span>
        </article>
        <article className="admin-stat-card stat-gold">
          <span className="admin-stat-icon">▦</span>
          <span className="admin-stat-copy"><small>Departments</small><strong>{departments.length.toLocaleString()}</strong><em>Across your organization</em></span>
          <span className="admin-stat-decoration">02</span>
        </article>
        <article className="admin-stat-card stat-blue">
          <span className="admin-stat-icon">↗</span>
          <span className="admin-stat-copy"><small>Team assigned</small><strong>{assignedEmployees.toLocaleString()}</strong><em>With a department</em></span>
          <span className="admin-stat-decoration">03</span>
        </article>
        <article className="admin-stat-card stat-coral">
          <span className="admin-stat-icon">＋</span>
          <span className="admin-stat-copy"><small>Needs a team</small><strong>{Math.max(0, employees.length - assignedEmployees).toLocaleString()}</strong><em>Without a department</em></span>
          <span className="admin-stat-decoration">04</span>
        </article>
      </div>

      <div className="admin-overview-panels">
        <section className="admin-overview-panel admin-recent-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-eyebrow">LATEST PROFILES</p><h2>Recently added people</h2></div>
            <button type="button" onClick={() => onNavigate('Employees')}>View directory <span aria-hidden="true">→</span></button>
          </div>
          {recentEmployees.length ? (
            <div className="admin-recent-list">
              {recentEmployees.map((employee, index) => {
                const name = `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || `Employee #${employee.employee_id}`
                return (
                  <article key={employee.employee_id} className="admin-recent-person">
                    <span className={`admin-person-avatar avatar-${index % 4}`}>{name.charAt(0).toUpperCase()}</span>
                    <span className="admin-person-name"><b>{name}</b><small>{employee.job_title || 'Team member'}</small></span>
                    <span className="admin-person-department">{departmentNames.get(String(employee.department_id)) || 'Unassigned'}</span>
                  </article>
                )
              })}
            </div>
          ) : <p className="admin-overview-empty">No employee profiles found yet.</p>}
        </section>

        <section className="admin-overview-panel admin-departments-panel">
          <div className="admin-panel-heading">
            <div><p className="admin-eyebrow">YOUR TEAMS</p><h2>Departments</h2></div>
            <button type="button" onClick={() => onNavigate('Departments')}>Manage <span aria-hidden="true">→</span></button>
          </div>
          {departments.length ? (
            <div className="admin-department-list">
              {departments.slice(0, 5).map((department, index) => {
                const count = employees.filter((employee) => String(employee.department_id) === String(department.department_id)).length
                return (
                  <article key={department.department_id} className="admin-department-row">
                    <span className={`admin-department-mark dept-${index % 4}`}>{department.department_name?.charAt(0)?.toUpperCase() || 'D'}</span>
                    <span><b>{department.department_name}</b><small>{count} {count === 1 ? 'person' : 'people'}</small></span>
                    <span className="admin-department-arrow" aria-hidden="true">↗</span>
                  </article>
                )
              })}
            </div>
          ) : <p className="admin-overview-empty">No departments found yet.</p>}
        </section>
      </div>
      <footer className="admin-footer">Pearl Workforce <span>·</span> People-first operations</footer>
    </section>
  )
}

export default AdminDashboard
