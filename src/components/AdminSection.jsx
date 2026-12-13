import { useState } from 'react'
import {
  createRecord,
  deleteRecord,
  resetEmployeePassword,
  reviewRegistration,
  changeEmployeeEmploymentStatus,
  saveEmployeeProfile,
  updateRecord,
} from '../api'
import { ConfirmationDialog, WorkspaceModal } from './WorkspaceModal'
import './AdminSection.css'

const sections = {
  Employees: {
    endpoint: 'employees',
    dataKey: 'employees',
    id: 'employee_id',
    title: 'employee',
    allowCreate: true,
    fields: [
      { key: 'email', label: 'Linked employee account email', type: 'email', required: true, createOnly: true },
      { key: 'first_name', label: 'First name', required: true },
      { key: 'last_name', label: 'Last name', required: true },
      { key: 'gender', label: 'Gender' },
      { key: 'date_of_birth', label: 'Date of birth', type: 'date' },
      { key: 'phone', label: 'Phone', type: 'tel' },
      { key: 'address', label: 'Address', type: 'textarea' },
      { key: 'job_title', label: 'Job title' },
      { key: 'employment_date', label: 'Employment date', type: 'date' },
      { key: 'department_id', label: 'Department', type: 'relation', dataKey: 'departments', valueKey: 'department_id', labelKey: 'department_name' },
      { key: 'position_id', label: 'Position', type: 'relation', dataKey: 'jobPositions', valueKey: 'position_id', labelKey: 'position_title' },
    ],
    columns: [
      ['employee_number', 'Employee #'],
      ['name', 'Name'],
      ['department', 'Department'],
      ['job_title', 'Job title'],
      ['registration_status', 'Registration'],
      ['employment_status', 'Employment'],
    ],
  },
  Departments: {
    endpoint: 'departments',
    dataKey: 'departments',
    id: 'department_id',
    title: 'department',
    fields: [
      { key: 'department_name', label: 'Department name', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
    columns: [['department_name', 'Department'], ['description', 'Description']],
  },
  Attendance: {
    endpoint: 'attendance',
    dataKey: 'attendance',
    id: 'attendance_id',
    title: 'attendance record',
    fields: [
      { key: 'employee_id', label: 'Employee', type: 'relation', dataKey: 'employees', valueKey: 'employee_id', labelKey: 'employee_number', required: true },
      { key: 'attendance_date', label: 'Date', type: 'date', required: true },
      { key: 'check_in', label: 'Check in', type: 'time' },
      { key: 'check_out', label: 'Check out', type: 'time' },
      { key: 'status', label: 'Status', type: 'select', options: ['present', 'absent', 'late', 'half_day', 'on_leave'], defaultValue: 'present' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [['employee', 'Employee'], ['attendance_date', 'Date'], ['check_in', 'Check in'], ['check_out', 'Check out'], ['status', 'Status'], ['notes', 'Notes']],
  },
  Announcements: {
    endpoint: 'announcements',
    dataKey: 'announcements',
    id: 'announcement_id',
    title: 'announcement',
    fields: [
      { key: 'title', label: 'Title', required: true, maxLength: 255 },
      { key: 'content', label: 'Content', type: 'textarea', required: true, maxLength: 10000 },
      { key: 'audience', label: 'Audience', type: 'select', options: ['all', 'employees', 'admin', 'hr'], defaultValue: 'all', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['draft', 'published', 'archived'], defaultValue: 'draft', required: true },
      { key: 'publish_at', label: 'Publish at', type: 'datetime-local' },
      { key: 'expires_at', label: 'Expires at', type: 'datetime-local' },
    ],
    columns: [['title', 'Title'], ['audience', 'Audience'], ['status', 'Status'], ['publish_at', 'Publish at'], ['expires_at', 'Expires at']],
  },
  'Audit Logs': {
    endpoint: 'audit_logs',
    dataKey: 'auditLogs',
    id: 'log_id',
    title: 'audit log',
    readOnly: true,
    columns: [
      ['created_at', 'Date & time'],
      ['user_id', 'User ID'],
      ['action', 'Action'],
      ['entity_type', 'Area'],
      ['entity_id', 'Record ID'],
      ['details', 'Details'],
      ['ip_address', 'IP address'],
    ],
  },
  Recruitment: {
    endpoint: 'recruitment',
    dataKey: 'recruitment',
    id: 'position_id',
    title: 'job position',
    fields: [
      { key: 'position_title', label: 'Position title', required: true },
      { key: 'department_id', label: 'Department', type: 'relation', dataKey: 'departments', valueKey: 'department_id', labelKey: 'department_name' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'is_active', label: 'Open', type: 'select', options: ['1', '0'], defaultValue: '1' },
    ],
    columns: [['position_title', 'Position'], ['department', 'Department'], ['is_active', 'Open']],
  },
  Training: {
    endpoint: 'training_programs',
    dataKey: 'trainingPrograms',
    id: 'training_id',
    title: 'training program',
    fields: [
      { key: 'training_title', label: 'Program name', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'provider', label: 'Provider' },
      { key: 'start_date', label: 'Start date', type: 'date' },
      { key: 'end_date', label: 'End date', type: 'date' },
      { key: 'training_cost', label: 'Cost (UGX)', type: 'number', min: 0, step: '1' },
    ],
    columns: [['training_title', 'Program'], ['provider', 'Provider'], ['start_date', 'Start date'], ['end_date', 'End date'], ['training_cost', 'Cost']],
  },
  Leave: {
    endpoint: 'leave_requests',
    dataKey: 'leaveRequests',
    id: 'leave_request_id',
    title: 'leave request',
    fields: [
      { key: 'employee_id', label: 'Employee', type: 'relation', dataKey: 'employees', valueKey: 'employee_id', labelKey: 'employee_number', required: true },
      { key: 'leave_type_id', label: 'Leave type', type: 'relation', dataKey: 'leaveTypes', valueKey: 'leave_type_id', labelKey: 'type_name', required: true },
      { key: 'start_date', label: 'Start date', type: 'date', required: true },
      { key: 'end_date', label: 'End date', type: 'date', required: true },
      { key: 'reason', label: 'Reason', type: 'textarea', required: true },
      { key: 'status', label: 'Status', type: 'select', options: ['pending', 'approved', 'rejected', 'cancelled'], defaultValue: 'pending' },
      { key: 'review_comment', label: 'Review comment', type: 'textarea' },
    ],
    columns: [['employee', 'Employee'], ['leave_type', 'Leave type'], ['start_date', 'Start date'], ['end_date', 'End date'], ['status', 'Status'], ['review_comment', 'Review comment']],
  },
  'Leave Types': {
    endpoint: 'leave_types',
    dataKey: 'leaveTypes',
    id: 'leave_type_id',
    title: 'leave type',
    fields: [
      { key: 'type_name', label: 'Leave type', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'default_days', label: 'Default days', type: 'number', min: 0, step: '1', defaultValue: '0', required: true },
    ],
    columns: [['type_name', 'Leave type'], ['description', 'Description'], ['default_days', 'Default days']],
  },
  'Performance Reviews': {
    endpoint: 'performance_reviews',
    dataKey: 'performanceReviews',
    id: 'review_id',
    title: 'performance review',
    fields: [
      { key: 'employee_id', label: 'Employee', type: 'relation', dataKey: 'employees', valueKey: 'employee_id', labelKey: 'employee_number', required: true },
      { key: 'review_period_start', label: 'Review period start', type: 'date', required: true },
      { key: 'review_period_end', label: 'Review period end', type: 'date', required: true },
      { key: 'rating', label: 'Rating (0–5)', type: 'number', min: 0, max: 5, step: '0.01' },
      { key: 'strengths', label: 'Strengths', type: 'textarea' },
      { key: 'areas_for_improvement', label: 'Areas for improvement', type: 'textarea' },
      { key: 'comments', label: 'Comments', type: 'textarea' },
      { key: 'goals', label: 'Goals', type: 'textarea' },
    ],
    columns: [['employee', 'Employee'], ['review_period_start', 'Period start'], ['review_period_end', 'Period end'], ['rating', 'Rating'], ['reviewed_at', 'Reviewed at']],
  },
  Roles: {
    endpoint: 'roles',
    dataKey: 'roles',
    id: 'role_id',
    title: 'role',
    fields: [
      { key: 'role_name', label: 'Role name', required: true, maxLength: 50 },
      { key: 'description', label: 'Description', type: 'textarea', maxLength: 255 },
    ],
    columns: [['role_name', 'Role'], ['description', 'Description']],
  },
  'Job Positions': {
    endpoint: 'job_positions',
    dataKey: 'jobPositions',
    id: 'position_id',
    title: 'job position',
    fields: [
      { key: 'position_title', label: 'Position title', required: true },
      { key: 'department_id', label: 'Department', type: 'relation', dataKey: 'departments', valueKey: 'department_id', labelKey: 'department_name' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'is_active', label: 'Active', type: 'select', options: ['1', '0'], defaultValue: '1' },
    ],
    columns: [['position_title', 'Position'], ['department', 'Department'], ['is_active', 'Active']],
  },
  'Public Holidays': {
    endpoint: 'public_holidays',
    dataKey: 'publicHolidays',
    id: 'holiday_id',
    title: 'public holiday',
    fields: [
      { key: 'holiday_name', label: 'Holiday name', required: true, maxLength: 150 },
      { key: 'holiday_date', label: 'Holiday date', type: 'date', required: true },
      { key: 'description', label: 'Description', type: 'textarea', maxLength: 1000 },
    ],
    columns: [['holiday_name', 'Holiday'], ['holiday_date', 'Date'], ['description', 'Description']],
  },
  Applications: {
    endpoint: 'job_applications',
    dataKey: 'jobApplications',
    id: 'application_id',
    title: 'application',
    fields: [
      { key: 'recruitment_id', label: 'Job listing', type: 'relation', dataKey: 'recruitment', valueKey: 'recruitment_id', labelKey: 'job_title', required: true },
      { key: 'applicant_name', label: 'Applicant name', required: true },
      { key: 'applicant_email', label: 'Email', type: 'email', required: true },
      { key: 'applicant_phone', label: 'Phone', type: 'tel' },
      { key: 'application_date', label: 'Application date', type: 'date', required: true },
      { key: 'cv_path', label: 'CV path' },
      { key: 'application_status', label: 'Status', required: true },
      { key: 'interview_date', label: 'Interview date', type: 'datetime-local' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
    columns: [['applicant_name', 'Applicant'], ['recruitment', 'Job listing'], ['applicant_email', 'Email'], ['application_date', 'Applied'], ['application_status', 'Status']],
  },
  'Training Enrollments': {
    endpoint: 'employee_trainings',
    dataKey: 'employeeTrainings',
    id: 'employee_training_id',
    title: 'training enrollment',
    fields: [
      { key: 'employee_id', label: 'Employee', type: 'relation', dataKey: 'employees', valueKey: 'employee_id', labelKey: 'employee_number', required: true },
      { key: 'training_id', label: 'Program', type: 'relation', dataKey: 'trainingPrograms', valueKey: 'training_id', labelKey: 'training_title', required: true },
      { key: 'enrollment_date', label: 'Enrollment date', type: 'date', required: true },
      { key: 'completion_date', label: 'Completion date', type: 'date' },
      { key: 'training_status', label: 'Status', required: true },
      { key: 'result', label: 'Result' },
      { key: 'certificate_path', label: 'Certificate path' },
    ],
    columns: [['employee', 'Employee'], ['training', 'Program'], ['enrollment_date', 'Enrolled'], ['completion_date', 'Completed'], ['training_status', 'Status'], ['result', 'Result']],
  },
}

function recordLabel(record, field) {
  if (field === 'name') {
    return `${record.first_name || ''} ${record.last_name || ''}`.trim() || `#${record.employee_id}`
  }
  if (field === 'employee') {
    return `${record.first_name || ''} ${record.last_name || ''}`.trim() || record.employee_number || `#${record.employee_id}`
  }
  if (field === 'department') return record.department_name || `#${record.department_id}`
  if (field === 'position') return record.position_title || `#${record.position_id}`
  if (field === 'leave_type') return record.type_name || `#${record.leave_type_id}`
  if (field === 'recruitment') return record.job_title || `#${record.recruitment_id}`
  if (field === 'training') return record.training_title || `#${record.training_id}`
  if (field === 'net_salary') {
    const amount = Number(record.net_salary)
    return Number.isFinite(amount)
      ? new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(amount)
      : '—'
  }
  if (field === 'minimum_salary' || field === 'maximum_salary' || field === 'training_cost') {
    const amount = Number(record[field])
    return Number.isFinite(amount)
      ? new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(amount)
      : '—'
  }
  if (field === 'created_at' && record.created_at) {
    const date = new Date(String(record.created_at).replace(' ', 'T'))
    return Number.isNaN(date.getTime()) ? record.created_at : date.toLocaleString('en-UG')
  }
  if (field === 'employee_number') return record.employee_number || `#${record.employee_id}`
  return record[field] ?? '—'
}

function getFieldOptions(field, data) {
  if (field.type === 'relation') {
    return (data[field.dataKey] || []).map((record) => ({
      value: record[field.valueKey],
      label: record[field.labelKey] || `#${record[field.valueKey]}`,
    }))
  }
  return (field.options || []).map((value) => ({ value, label: value }))
}

function AdminSection({ name, data, onRefresh, userRole, onViewEmployee, onBack }) {
  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [resettingEmployeeId, setResettingEmployeeId] = useState(null)
  const [resetEmployee, setResetEmployee] = useState(null)
  const [resetPassword, setResetPassword] = useState('')
  const [createdEmployee, setCreatedEmployee] = useState(null)
  const [copyNotice, setCopyNotice] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [confirmationBusy, setConfirmationBusy] = useState(false)
  const [employmentTarget, setEmploymentTarget] = useState(null)
  const config = sections[name]
  const roleReadOnly = name === 'Attendance' && userRole !== 'admin'

  if (name === 'Reports') {
    const metrics = [
      ['Employees', data.reportSummary?.employees],
      ['Departments', data.reportSummary?.departments],
      ['Attendance Records', data.reportSummary?.attendance_records],
      ['Payroll Records', data.reportSummary?.payroll_records],
      ['Open Roles', data.reportSummary?.open_roles],
      ['Pending Leave Requests', data.reportSummary?.pending_leave_requests],
      ['Performance Reviews', data.reportSummary?.performance_reviews],
      ['Leave Types', data.reportSummary?.leave_types],
    ]
    return (
      <section className="panel admin-section admin-section-reports">
        <div className="admin-section-heading">
          <div><p className="eyebrow muted">Read-only summary</p><h2>Reports</h2></div>
        </div>
        <div className="admin-report-grid">
          {metrics.map(([label, value]) => (
            <article key={label} className="admin-report-card">
              <span>{label}</span>
              <strong>{value == null ? 'Unavailable' : Number(value).toLocaleString()}</strong>
            </article>
          ))}
        </div>
      </section>
    )
  }

  if (name === 'Approvals') {
    return <ApprovalsSection records={data.approvals || []} onRefresh={onRefresh} />
  }

  if (!config) return null

  if (name === 'Audit Logs') {
    return <ActivityLogSection records={data.auditLogs || []} onRefresh={onRefresh} onBack={onBack} />
  }

  const records = data[config.dataKey] || []
  const filteredRecords = records.filter((record) => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return Object.values(record).some((value) => String(value ?? '').toLowerCase().includes(query))
  })
  const canDelete = name !== 'Public Holidays' || userRole === 'admin'
  const relationMaps = {
    employees: new Map((data.employees || []).map((record) => [String(record.employee_id), record])),
    departments: new Map((data.departments || []).map((record) => [String(record.department_id), record])),
    positions: new Map((data.jobPositions || []).map((record) => [String(record.position_id), record])),
    leaveTypes: new Map((data.leaveTypes || []).map((record) => [String(record.leave_type_id), record])),
    recruitment: new Map((data.recruitment || []).map((record) => [String(record.recruitment_id), record])),
    trainingPrograms: new Map((data.trainingPrograms || []).map((record) => [String(record.training_id), record])),
  }

  function startNewRecord() {
    setEditing(null)
    setFormOpen(true)
    setForm({})
    setError('')
    setNotice('')
    setCreatedEmployee(null)
  }

  function startEditing(record) {
    setEditing(record)
    setFormOpen(true)
    setForm(Object.fromEntries(config.fields.filter((field) => !field.createOnly).map((field) => [
      field.key,
      record[field.key] == null
        ? field.defaultValue ?? ''
        : field.type === 'datetime-local'
          ? String(record[field.key]).replace(' ', 'T').slice(0, 16)
          : field.type === 'time'
            ? String(record[field.key]).slice(0, 5)
            : String(record[field.key]),
    ])))
    setError('')
    setNotice('')
  }

  async function submitRecord(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (name === 'Payroll') {
      const netSalary = Number(form.basic_salary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0)
      if (netSalary < 0) {
        setError('Deductions cannot be greater than basic salary plus allowances.')
        return
      }
    }
    setIsSaving(true)
    const fields = config.fields.filter((field) => !field.createOnly || !editing)
    const payload = Object.fromEntries(fields.map((field) => {
      const value = field.key === 'net_salary'
        ? Number(form.basic_salary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0)
        : form[field.key] ?? field.defaultValue ?? ''
      return [
        field.key,
        value === ''
          ? null
          : field.type === 'number'
            ? Number(value)
            : field.type === 'datetime-local'
              ? `${value.replace('T', ' ')}:00`
              : value,
      ]
    }))

    try {
      if (name === 'Employees') {
        const result = await saveEmployeeProfile(editing?.employee_id ?? null, payload)
        setNotice(result.message || (editing ? 'Employee profile updated.' : 'Employee profile created.'))
        setCreatedEmployee(result.temporary_password
          ? { email: payload.email, temporaryPassword: result.temporary_password }
          : null)
      } else if (editing) {
        await updateRecord(config.endpoint, editing[config.id], payload)
        setNotice(`${config.title[0].toUpperCase()}${config.title.slice(1)} updated.`)
      } else {
        await createRecord(config.endpoint, payload)
        setNotice(`${config.title[0].toUpperCase()}${config.title.slice(1)} created.`)
      }
      setEditing(null)
      setFormOpen(false)
      setForm({})
      await onRefresh(config.dataKey, config.endpoint)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError))
    } finally {
      setIsSaving(false)
    }
  }

  async function removeRecord() {
    if (!deleteTarget || name === 'Employees') return
    setConfirmationBusy(true)
    setError('')
    setNotice('')
    try {
      await deleteRecord(config.endpoint, deleteTarget[config.id])
      setNotice(`${config.title[0].toUpperCase()}${config.title.slice(1)} deleted.`)
      setDeleteTarget(null)
      await onRefresh(config.dataKey, config.endpoint)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : String(requestError))
    } finally {
      setConfirmationBusy(false)
    }
  }

  async function resetEmployeeAccountPassword(record) {
    setResetTarget(record)
  }

  async function confirmResetEmployeePassword() {
    if (!resetTarget) return
    const record = resetTarget
    setConfirmationBusy(true)
    setResettingEmployeeId(record.employee_id)
    setResetEmployee(null)
    setResetPassword('')
    setCopyNotice('')
    setError('')
    setNotice('')
    try {
      const result = await resetEmployeePassword(record.employee_id)
      setResetEmployee(record)
      setResetPassword(result.temporary_password)
      setNotice(result.message)
      setResetTarget(null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to reset this employee password.')
    } finally {
      setConfirmationBusy(false)
      setResettingEmployeeId(null)
    }
  }

  async function changeEmploymentStatus() {
    if (!employmentTarget) return
    setConfirmationBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await changeEmployeeEmploymentStatus(employmentTarget.employee_id, employmentTarget.nextStatus)
      setNotice(result.message)
      setEmploymentTarget(null)
      await onRefresh(config.dataKey, config.endpoint)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to change employment status.')
    } finally {
      setConfirmationBusy(false)
    }
  }

  async function copyResetPassword() {
    try {
      await navigator.clipboard.writeText(resetPassword)
      setCopyNotice('Password copied. Share it with the employee securely.')
    } catch {
      setCopyNotice('Copy is unavailable in this browser. Select and copy the password above.')
    }
  }

  function renderField(field) {
    const value = form[field.key] ?? field.defaultValue ?? ''
    const commonProps = {
      id: `admin-field-${field.key}`,
      name: field.key,
      required: Boolean(field.required),
      value,
      onChange: (event) => setForm((previous) => ({ ...previous, [field.key]: event.target.value })),
    }

    if (field.type === 'textarea') return <textarea {...commonProps} rows="3" maxLength={field.maxLength} />
    if (field.type === 'calculated') {
      const amount = Number(form.basic_salary || 0) + Number(form.allowances || 0) - Number(form.deductions || 0)
      return <input {...commonProps} type="text" readOnly value={new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(amount)} />
    }
    if (field.type === 'select' || field.type === 'relation') {
      const options = getFieldOptions(field, data)
      return (
        <select {...commonProps}>
          <option value="">Select…</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )
    }

    return (
      <input
        {...commonProps}
        type={field.type || 'text'}
        min={field.min}
        max={field.max}
        step={field.step}
        maxLength={field.maxLength}
      />
    )
  }

  return (
    <section className={`panel admin-section admin-section-${name.toLowerCase().replaceAll(' ', '-')}`}>
      <div className="admin-section-heading">
        <div className="admin-section-title-wrap">{onBack && <button className="workspace-back-button" type="button" onClick={onBack}>← Back to overview</button>}<p className="eyebrow muted">Administration</p><h2>{name}</h2></div>
        {config.allowCreate !== false && !config.readOnly && !roleReadOnly && <button className="primary-btn" type="button" onClick={startNewRecord}>Add {config.title}</button>}
      </div>
      {name === 'Employees' && <p className="admin-section-hint">Enter an employee account email to link an existing account or create a new pending account. New accounts need Admin/HR approval before sign-in; the one-time password is shown after creation. Email is read from the linked user record, not copied into the employee profile.</p>}
      {roleReadOnly && <p className="admin-section-hint">Attendance is recorded through QR scans. Only administrators can make manual corrections.</p>}
      {name === 'Payroll' && <p className="admin-section-hint">Existing payroll history is read-only. Creating or changing payroll is disabled until verified effective-dated salary, PAYE, and NSSF rules and protected approval/payment workflows are available. No payroll values are being estimated.</p>}
      {!['Approvals', 'Reports'].includes(name) && <label className="admin-search-field"><span>Search {name.toLowerCase()}</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${name.toLowerCase()}...`} /></label>}
      {config.readOnly && <p className="admin-section-hint">Audit history is read-only to preserve the integrity of activity records.</p>}

      {error && <p className="admin-section-message error" role="alert">{error}</p>}
      {notice && <p className="admin-section-message success" role="status">{notice}</p>}
      {name === 'Employees' && createdEmployee && (
        <div className="admin-reset-password-result" role="status">
          <div><strong>New pending account</strong><span>{createdEmployee.email}</span></div>
          <div><strong>Temporary password</strong><code>{createdEmployee.temporaryPassword}</code></div>
          <span>Save this password now. The account cannot sign in until it is approved.</span>
        </div>
      )}
      {name === 'Employees' && resetPassword && (
        <div className="admin-reset-password-result" role="status">
          <div><strong>Password reset for</strong><span>{`${resetEmployee?.first_name || ''} ${resetEmployee?.last_name || ''}`.trim() || `Employee #${resetEmployee?.employee_id}`}</span></div>
          {resetEmployee?.email && <div><strong>Email</strong><span>{resetEmployee.email}</span></div>}
          <div><strong>New password</strong><code>{resetPassword}</code></div>
          <button className="ghost-btn small" type="button" onClick={copyResetPassword}>Copy password</button>
          {copyNotice && <span>{copyNotice}</span>}
        </div>
      )}

      <WorkspaceModal open={formOpen} onClose={() => { if (!isSaving) setFormOpen(false) }} title={editing ? `Edit ${config.title}` : `Add ${config.title}`} eyebrow="RECORD DETAILS" size="large">
        <form className="admin-record-form" onSubmit={submitRecord}>
          <div className="admin-form-heading"><p>Complete the required fields marked with an asterisk.</p></div>
          <div className="admin-form-grid">
            {config.fields.filter((field) => !field.createOnly || !editing).map((field) => (
              <label key={field.key} htmlFor={`admin-field-${field.key}`}>
                {field.label}{field.required ? ' *' : ''}
                {renderField(field)}
              </label>
            ))}
          </div>
          <button className="primary-btn" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : editing ? 'Save changes' : 'Create record'}
          </button>
        </form>
      </WorkspaceModal>
      <ConfirmationDialog open={Boolean(deleteTarget)} title={`Delete ${config.title}?`} message="This action permanently removes the record and may affect related data." confirmLabel="Delete record" destructive busy={confirmationBusy} onConfirm={removeRecord} onCancel={() => { if (!confirmationBusy) setDeleteTarget(null) }} />
      <ConfirmationDialog open={Boolean(employmentTarget)} title={employmentTarget?.nextStatus === 'inactive' ? 'Deactivate employee?' : 'Reactivate employee?'} message={employmentTarget?.nextStatus === 'inactive' ? 'This employee will immediately lose access to employee login while all historical records remain preserved.' : 'This employee will regain employee login access if registration and account requirements are still satisfied.'} confirmLabel={employmentTarget?.nextStatus === 'inactive' ? 'Deactivate employee' : 'Reactivate employee'} destructive={employmentTarget?.nextStatus === 'inactive'} busy={confirmationBusy} onConfirm={changeEmploymentStatus} onCancel={() => { if (!confirmationBusy) setEmploymentTarget(null) }} />
      <ConfirmationDialog open={Boolean(resetTarget)} title="Reset employee password?" message={`Generate a new temporary password for ${resetTarget ? `${resetTarget.first_name || ''} ${resetTarget.last_name || ''}`.trim() || 'this employee' : 'this employee'}? Their current password will stop working immediately.`} confirmLabel="Reset password" busy={confirmationBusy} onConfirm={confirmResetEmployeePassword} onCancel={() => { if (!confirmationBusy) setResetTarget(null) }} />

      <div className="admin-table-wrap">
        <table>
          <thead><tr>{config.columns.map(([, label]) => <th key={label}>{label}</th>)}{!config.readOnly && !roleReadOnly && <th>Actions</th>}</tr></thead>
          <tbody>
            {filteredRecords.length ? filteredRecords.map((record) => (
              <tr key={record[config.id]}>
                {config.columns.map(([field, label]) => {
                  const relation = field === 'employee'
                    ? relationMaps.employees.get(String(record.employee_id))
                    : field === 'department'
                      ? relationMaps.departments.get(String(record.department_id))
                      : field === 'position'
                        ? relationMaps.positions.get(String(record.position_id))
                        : field === 'leave_type'
                          ? relationMaps.leaveTypes.get(String(record.leave_type_id))
                          : field === 'recruitment'
                            ? relationMaps.recruitment.get(String(record.recruitment_id))
                            : field === 'training'
                              ? relationMaps.trainingPrograms.get(String(record.training_id))
                              : null
                  const value = relation ? recordLabel(relation, field) : recordLabel(record, field)
                  return <td key={label}>{field === 'status' || field.endsWith('_status')
                    ? <span className={`admin-status-pill status-${String(value).toLowerCase()}`}>{value}</span>
                    : value}</td>
                })}
                {!config.readOnly && !roleReadOnly && <td className="admin-row-actions">
                  {name === 'Employees' && <button className="ghost-btn small" type="button" onClick={() => onViewEmployee(record.employee_id)}>Profile</button>}
                  <button className="ghost-btn small" type="button" onClick={() => startEditing(record)}>Edit</button>
                  {name === 'Employees' && String(record.registration_status).toLowerCase() === 'approved' && (
                    <>
                      <button className="ghost-btn small admin-reset-password-btn" type="button" disabled={resettingEmployeeId === record.employee_id} onClick={() => resetEmployeeAccountPassword(record)}>
                        {resettingEmployeeId === record.employee_id ? 'Resetting…' : 'Reset password'}
                      </button>
                      <button className={String(record.employment_status || '').toLowerCase() === 'inactive' ? 'ghost-btn small employment-reactivate-btn' : 'admin-delete-btn employment-deactivate-btn'} type="button" onClick={() => setEmploymentTarget({ employee_id: record.employee_id, nextStatus: String(record.employment_status || '').toLowerCase() === 'inactive' ? 'active' : 'inactive' })}>
                        {String(record.employment_status || '').toLowerCase() === 'inactive' ? 'Reactivate' : 'Deactivate'}
                      </button>
                    </>
                  )}
                  {name !== 'Employees' && canDelete && <button className="admin-delete-btn" type="button" onClick={() => setDeleteTarget(record)}>Delete</button>}
                </td>}
              </tr>
            )) : (
              <tr><td className="admin-empty-state" colSpan={config.columns.length + (config.readOnly || roleReadOnly ? 0 : 1)}>No {config.title} records found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default AdminSection

function ActivityLogSection({ records, onRefresh, onBack }) {
  const [search, setSearch] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const filteredRecords = records.filter((record) => {
    const query = search.trim().toLowerCase()
    if (!query) return true
    return [record.created_at, record.user_id, record.action, record.entity_type, record.entity_id, record.details, record.ip_address]
      .some((value) => String(value || '').toLowerCase().includes(query))
  })

  async function refreshLogs() {
    setRefreshing(true)
    setError('')
    setNotice('')
    try {
      await onRefresh('auditLogs', 'audit_logs')
      setNotice('Activity log refreshed.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to refresh activity logs.')
    } finally {
      setRefreshing(false)
    }
  }

  function formatLogTime(value) {
    if (!value) return '—'
    const date = new Date(String(value).replace(' ', 'T'))
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-UG')
  }

  return (
    <section className="panel admin-section admin-section-audit-logs">
      <div className="admin-section-heading">
        <div className="admin-section-title-wrap">
          {onBack && <button className="workspace-back-button" type="button" onClick={onBack}>← Back to overview</button>}
          <p className="eyebrow muted">SECURITY HISTORY</p>
          <h2>Activity log</h2>
        </div>
        <button className="primary-btn" type="button" onClick={refreshLogs} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh activity'}</button>
      </div>
      <p className="admin-section-hint">Read-only security and operational activity for your organization. Events are stored by the server and cannot be edited from this page.</p>
      <div className="activity-log-toolbar">
        <label className="admin-search-field"><span>Search activity</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search action, area, record, IP, or details" /></label>
        <span className="activity-log-count">{filteredRecords.length} of {records.length} events</span>
      </div>
      {error && <p className="admin-section-message error" role="alert"><span>{error}</span></p>}
      {notice && <p className="admin-section-message success" role="status">{notice}</p>}
      <div className="admin-table-wrap activity-log-table">
        <table>
          <thead><tr><th>Date & time</th><th>User</th><th>Action</th><th>Area</th><th>Record</th><th>Details</th><th>IP address</th></tr></thead>
          <tbody>
            {filteredRecords.length ? filteredRecords.map((record) => (
              <tr key={record.log_id}>
                <td><time>{formatLogTime(record.created_at)}</time></td>
                <td>{record.user_id || '—'}</td>
                <td><span className={`activity-action activity-action-${String(record.action || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{record.action || '—'}</span></td>
                <td>{record.entity_type || '—'}</td>
                <td>{record.entity_id || '—'}</td>
                <td>{record.details || '—'}</td>
                <td>{record.ip_address || '—'}</td>
              </tr>
            )) : <tr><td className="admin-empty-state" colSpan="7">{search ? 'No activity matches your search.' : 'No activity has been recorded yet.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ApprovalsSection({ records, onRefresh }) {
  const [busyUserId, setBusyUserId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [approvalTarget, setApprovalTarget] = useState(null)

  async function decide(record, decision) {
    setBusyUserId(record.user_id)
    setError('')
    setNotice('')
    try {
      await reviewRegistration(record.user_id, decision)
      setNotice(`${record.first_name} ${record.last_name} ${decision === 'approve' ? 'approved' : 'rejected'}.`)
      await onRefresh('approvals', 'approvals')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to review this registration.')
    } finally {
      setBusyUserId(null)
      setApprovalTarget(null)
    }
  }

  return (
    <section className="panel admin-section admin-section-approvals">
      <div className="admin-section-heading">
        <div><p className="eyebrow muted">ACCOUNT ACCESS</p><h2>Registration approvals</h2></div>
        <span className="admin-approval-count">{records.length} awaiting review</span>
      </div>
      <p className="admin-section-hint">Review pending employee registrations before granting access to the workspace.</p>
      {error && <p className="admin-section-message error" role="alert">{error}</p>}
      {notice && <p className="admin-section-message success" role="status">{notice}</p>}
      <div className="admin-table-wrap">
        <table>
          <thead><tr><th>Employee</th><th>Email</th><th>Employee #</th><th>Submitted</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {records.length ? records.map((record) => (
              <tr key={record.user_id}>
                <td>{`${record.first_name || ''} ${record.last_name || ''}`.trim()}</td>
                <td>{record.email || '—'}</td>
                <td>{record.employee_number || '—'}</td>
                <td>{record.registered_at ? new Date(String(record.registered_at).replace(' ', 'T')).toLocaleString('en-UG') : '—'}</td>
                <td><span className={`admin-status-pill status-${String(record.registration_status || record.account_status || 'pending').toLowerCase()}`}>{record.registration_status || record.account_status || 'Pending'}</span></td>
                <td className="admin-row-actions approval-actions">
                  <button className="approval-approve" type="button" disabled={busyUserId === record.user_id} onClick={() => setApprovalTarget({ record, decision: 'approve' })}>
                    {busyUserId === record.user_id ? 'Saving…' : 'Approve'}
                  </button>
                  <button className="approval-reject" type="button" disabled={busyUserId === record.user_id} onClick={() => setApprovalTarget({ record, decision: 'reject' })}>Reject</button>
                </td>
              </tr>
            )) : (
              <tr><td className="admin-empty-state" colSpan="6">No registrations are waiting for review.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
