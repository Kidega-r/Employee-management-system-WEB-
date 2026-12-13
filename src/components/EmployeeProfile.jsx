import { useCallback, useEffect, useState } from 'react'
import { ConfirmationDialog, WorkspaceModal } from './WorkspaceModal'
import {
  API_BASE_URL,
  deleteEmployeeDocument,
  fetchEmployeeProfile,
  saveEmployeeProfile,
  uploadEmployeeDocument,
  uploadEmployeePhoto,
} from '../api'
import './EmployeeProfile.css'

const emptyProfile = {
  first_name: '',
  last_name: '',
  gender: '',
  date_of_birth: '',
  phone: '',
  address: '',
  department_id: '',
  position_id: '',
  job_title: '',
  employment_date: '',
}

function displayValue(value) {
  return value === null || value === undefined || value === '' ? '—' : String(value)
}

function EmployeeProfile({ employeeId, userRole, onBack }) {
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(emptyProfile)
  const [documentType, setDocumentType] = useState('')
  const [documentFile, setDocumentFile] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [documentToRemove, setDocumentToRemove] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canManage = ['admin', 'hr'].includes(String(userRole || '').toLowerCase())

  const loadProfile = useCallback(async () => {
    setLoading(true)
    setError('')
    setProfile(null)
    try {
      const result = await fetchEmployeeProfile(employeeId)
      setProfile(result)
      setForm(Object.fromEntries(Object.keys(emptyProfile).map((key) => [
        key,
        result.employee[key] == null ? '' : String(result.employee[key]),
      ])))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to load the employee profile.')
    } finally {
      setLoading(false)
    }
  }, [employeeId])

  useEffect(() => {
    let mounted = true
    fetchEmployeeProfile(employeeId)
      .then((result) => {
        if (!mounted) return
        setProfile(result)
        setForm(Object.fromEntries(Object.keys(emptyProfile).map((key) => [
          key,
          result.employee[key] == null ? '' : String(result.employee[key]),
        ])))
      })
      .catch((requestError) => {
        if (mounted) setError(requestError instanceof Error ? requestError.message : 'Unable to load the employee profile.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [employeeId])

  async function saveDetails(event) {
    event.preventDefault()
    if (!profile) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await saveEmployeeProfile(profile.employee.employee_id, {
        ...form,
        department_id: form.department_id || null,
        position_id: form.position_id || null,
      })
      setEditing(false)
      setNotice('Employee details updated.')
      await loadProfile()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save employee details.')
    } finally {
      setBusy(false)
    }
  }

  async function changePhoto(event) {
    event.preventDefault()
    if (!profile || !photoFile) {
      setError('Choose a JPEG, PNG, or WEBP profile photo first.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await uploadEmployeePhoto(profile.employee.employee_id, photoFile)
      setPhotoFile(null)
      setNotice(result.message)
      await loadProfile()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to upload the profile photo.')
    } finally {
      setBusy(false)
    }
  }

  async function addDocument(event) {
    event.preventDefault()
    if (!profile || !documentFile || !documentType.trim()) {
      setError('Enter a document type and choose a file.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await uploadEmployeeDocument(profile.employee.employee_id, documentType.trim(), documentFile)
      setDocumentType('')
      setDocumentFile(null)
      setNotice(result.message)
      await loadProfile()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to upload the document.')
    } finally {
      setBusy(false)
    }
  }

  async function removeDocument() {
    if (!documentToRemove) return
    const document = documentToRemove
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await deleteEmployeeDocument(document.document_id)
      setNotice(result.message)
      setDocumentToRemove(null)
      await loadProfile()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to remove the document.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <section className="employee-profile-loading" aria-live="polite"><span className="workforce-spinner employee-loading-spinner" aria-hidden="true" /><p>Loading employee profile…</p></section>
  }

  if (!profile) {
    return (
      <section className="employee-profile">
        {onBack && <button className="ghost-btn small" type="button" onClick={onBack}>Back</button>}
        <p className="employee-profile-error" role="alert">{error || 'The employee profile could not be loaded.'}</p>
        <button className="primary-btn" type="button" onClick={loadProfile}>Try again</button>
      </section>
    )
  }

  const employee = profile.employee
  const photoUrl = employee.photo_url ? `${API_BASE_URL}/${employee.photo_url}` : ''
  const positions = (profile.positions || []).filter((position) => (
    !form.department_id || !position.department_id || String(position.department_id) === String(form.department_id)
  ))

  return (
    <section className="employee-profile">
      <div className="employee-profile-heading">
        {onBack && <button className="ghost-btn small" type="button" onClick={onBack}>← Back</button>}
        <div><p className="eyebrow muted">EMPLOYEE RECORD</p><h1>{employee.first_name} {employee.last_name}</h1></div>
        {canManage && !editing && <button className="primary-btn" type="button" onClick={() => setEditing(true)}>Edit details</button>}
      </div>
      {error && <p className="employee-profile-error" role="alert">{error}</p>}
      {notice && <p className="employee-profile-notice" role="status">{notice}</p>}

      <section className="employee-profile-card employee-profile-identity">
        <div className="employee-profile-photo">
          {photoUrl ? <img src={photoUrl} alt={`${employee.first_name} ${employee.last_name}`} /> : <span>{employee.first_name?.charAt(0)}{employee.last_name?.charAt(0)}</span>}
        </div>
        <div>
          <h2>{employee.first_name} {employee.last_name}</h2>
          <p>{displayValue(employee.job_title || employee.position_title)}</p>
          <p>{displayValue(employee.email)}</p>
          <span className="employee-profile-number">{displayValue(employee.employee_number)}</span>
        </div>
      </section>

      {canManage && (
        <section className="employee-profile-card">
          <h2>Profile photo</h2>
          <form className="employee-profile-upload" onSubmit={changePhoto}>
            <label>Choose JPEG, PNG, or WEBP (maximum 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhotoFile(event.target.files?.[0] || null)} /></label>
            <button className="primary-btn" type="submit" disabled={busy || !photoFile} aria-busy={busy}>{busy && <span className="workforce-spinner" aria-hidden="true" />}{busy ? 'Uploading…' : 'Upload photo'}</button>
          </form>
        </section>
      )}

      <WorkspaceModal open={editing && canManage} onClose={() => { if (!busy) setEditing(false) }} title="Edit employee details" eyebrow="EMPLOYEE RECORD" size="large">
        <form className="employee-profile-card employee-profile-form" onSubmit={saveDetails}>
          <div className="employee-profile-section-heading"><h2>Personal and employment details</h2><span>Email: {employee.email}</span></div>
          <div className="employee-profile-fields">
            <label>First name<input required maxLength="100" value={form.first_name} onChange={(event) => setForm({ ...form, first_name: event.target.value })} /></label>
            <label>Last name<input required maxLength="100" value={form.last_name} onChange={(event) => setForm({ ...form, last_name: event.target.value })} /></label>
            <label>Gender<select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">Not specified</option><option>Male</option><option>Female</option><option>Other</option></select></label>
            <label>Date of birth<input type="date" value={form.date_of_birth} onChange={(event) => setForm({ ...form, date_of_birth: event.target.value })} /></label>
            <label>Phone<input type="tel" maxLength="30" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
            <label>Employment date<input type="date" value={form.employment_date} onChange={(event) => setForm({ ...form, employment_date: event.target.value })} /></label>
            <label>Department<select value={form.department_id} onChange={(event) => setForm({ ...form, department_id: event.target.value, position_id: '' })}><option value="">Unassigned</option>{(profile.departments || []).map((department) => <option key={department.department_id} value={department.department_id}>{department.department_name}</option>)}</select></label>
            <label>Position<select value={form.position_id} onChange={(event) => setForm({ ...form, position_id: event.target.value })}><option value="">Unassigned</option>{positions.map((position) => <option key={position.position_id} value={position.position_id}>{position.position_title}</option>)}</select></label>
            <label>Job title<input maxLength="100" value={form.job_title} onChange={(event) => setForm({ ...form, job_title: event.target.value })} /></label>
            <label className="employee-profile-address">Address<textarea rows="3" maxLength="5000" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
          </div>
          <div className="employee-profile-actions"><button className="primary-btn" type="submit" disabled={busy} aria-busy={busy}>{busy && <span className="workforce-spinner" aria-hidden="true" />}{busy ? 'Saving…' : 'Save details'}</button><button className="ghost-btn small" type="button" onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      </WorkspaceModal>
      {!editing && (
        <section className="employee-profile-card">
          <h2>Personal and employment information</h2>
          <dl className="employee-profile-details">
            <div><dt>Email</dt><dd>{displayValue(employee.email)}</dd></div>
            <div><dt>Phone</dt><dd>{displayValue(employee.phone)}</dd></div>
            <div><dt>Gender</dt><dd>{displayValue(employee.gender)}</dd></div>
            <div><dt>Date of birth</dt><dd>{displayValue(employee.date_of_birth)}</dd></div>
            <div><dt>Department</dt><dd>{displayValue(employee.department_name)}</dd></div>
            <div><dt>Position</dt><dd>{displayValue(employee.position_title)}</dd></div>
            <div><dt>Job title</dt><dd>{displayValue(employee.job_title)}</dd></div>
            <div><dt>Employment date</dt><dd>{displayValue(employee.employment_date)}</dd></div>
            <div><dt>Address</dt><dd>{displayValue(employee.address)}</dd></div>
            <div><dt>Employee number</dt><dd>{displayValue(employee.employee_number)}</dd></div>
          </dl>
        </section>
      )}

      <section className="employee-profile-card">
        <div className="employee-profile-section-heading"><h2>Documents</h2>{canManage && <span>Private files · maximum 15 MB</span>}</div>
        {canManage && (
          <form className="employee-profile-upload" onSubmit={addDocument}>
            <label>Document type<input required maxLength="100" value={documentType} onChange={(event) => setDocumentType(event.target.value)} placeholder="e.g. Contract" /></label>
            <label>File<input required type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.txt" onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} /></label>
            <button className="primary-btn" type="submit" disabled={busy || !documentFile} aria-busy={busy}>{busy && <span className="workforce-spinner" aria-hidden="true" />}{busy ? 'Uploading…' : 'Upload document'}</button>
          </form>
        )}
        <div className="employee-profile-list">
          {profile.documents.length ? profile.documents.map((document) => (
            <article key={document.document_id}>
              <span><b>{document.document_name}</b><small>{document.document_type} · {displayValue(document.uploaded_at)}</small></span>
              <div><a href={`${API_BASE_URL}/employee_file.php?kind=document&document_id=${encodeURIComponent(document.document_id)}`}>Download</a>{canManage && <button type="button" disabled={busy} onClick={() => setDocumentToRemove(document)}>Remove</button>}</div>
            </article>
          )) : <p className="employee-profile-empty">No documents are on file.</p>}
        </div>
      </section>

      <ProfileTable title="Attendance" rows={profile.attendance} columns={[
        ['attendance_date', 'Date'], ['check_in', 'Check in'], ['check_out', 'Check out'], ['status', 'Status'], ['worked_minutes', 'Worked minutes'],
      ]} />
      <ProfileTable title="Leave history" rows={profile.leave_history} columns={[
        ['leave_type', 'Leave type'], ['start_date', 'Start date'], ['end_date', 'End date'], ['status', 'Status'], ['review_comment', 'Review comment'],
      ]} />
      <ProfileTable title="Payroll and payslips" rows={profile.payroll} columns={[
        ['pay_period_start', 'Period start'], ['pay_period_end', 'Period end'], ['basic_salary', 'Basic salary'], ['allowances', 'Allowances'], ['deductions', 'Deductions'], ['net_salary', 'Net salary'], ['payment_date', 'Payment date'], ['status', 'Status'],
      ]} />
      <ProfileTable title="Performance reviews" rows={profile.performance_reviews} columns={[
        ['review_period_start', 'Period start'], ['review_period_end', 'Period end'], ['rating', 'Rating'], ['strengths', 'Strengths'], ['areas_for_improvement', 'Areas for improvement'], ['comments', 'Comments'], ['goals', 'Goals'],
      ]} />
      <ConfirmationDialog open={Boolean(documentToRemove)} title="Remove document?" message={`Remove ${documentToRemove?.document_name || 'this document'}? This also deletes the stored file.`} confirmLabel="Remove document" destructive busy={busy} onConfirm={removeDocument} onCancel={() => { if (!busy) setDocumentToRemove(null) }} />
    </section>
  )
}

function ProfileTable({ title, rows, columns }) {
  return (
    <section className="employee-profile-card">
      <h2>{title}</h2>
      {rows.length ? (
        <div className="employee-profile-table-wrap"><table><thead><tr>{columns.map(([, label]) => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row) => (
          <tr key={row.attendance_id || row.leave_request_id || row.payroll_id || row.review_id}>
            {columns.map(([key, label]) => <td key={label}>{displayValue(row[key])}</td>)}
          </tr>
        ))}</tbody></table></div>
      ) : <p className="employee-profile-empty">No {title.toLowerCase()} records are available.</p>}
    </section>
  )
}

export default EmployeeProfile
