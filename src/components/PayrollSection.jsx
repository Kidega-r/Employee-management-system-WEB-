import { useState } from 'react'
import { createEmployeeSalaryHistory, requestPayrollOperation } from '../api'
import { ConfirmationDialog, WorkspaceModal } from './WorkspaceModal'
import './PayrollSection.css'

const emptySalary = {
  employee_id: '',
  monthly_basic_salary: '',
  effective_from: '',
  effective_to: '',
  notes: '',
}

const emptyPayroll = {
  employee_id: '',
  pay_period: '',
  allowances: '0',
  deductions: '0',
}

function employeeName(employee) {
  const name = `${employee.first_name || ''} ${employee.last_name || ''}`.trim()
  return [name, employee.employee_number].filter(Boolean).join(' · ') || `Employee #${employee.employee_id}`
}

function money(value) {
  const amount = Number(value)
  return Number.isFinite(amount)
    ? new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 2 }).format(amount)
    : '—'
}

function periodDates(month) {
  const [year, monthNumber] = month.split('-').map(Number)
  const start = `${month}-01`
  const end = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10)
  return { pay_period_start: start, pay_period_end: end }
}

function todayDate() {
  const today = new Date()
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')
}

function PayrollSection({ payroll, employees, salaryHistory, onRefresh }) {
  const [salary, setSalary] = useState(emptySalary)
  const [form, setForm] = useState(emptyPayroll)
  const [savingSalary, setSavingSalary] = useState(false)
  const [savingPayroll, setSavingPayroll] = useState(false)
  const [busyPayrollId, setBusyPayrollId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [salaryModalOpen, setSalaryModalOpen] = useState(false)
  const [payrollModalOpen, setPayrollModalOpen] = useState(false)
  const [payrollConfirm, setPayrollConfirm] = useState(null)

  function displayEmployee(employeeId) {
    const employee = employees.find((record) => String(record.employee_id) === String(employeeId))
    return employee ? employeeName(employee) : `Employee #${employeeId}`
  }

  async function saveSalary(event) {
    event.preventDefault()
    setSavingSalary(true)
    setError('')
    setNotice('')
    try {
      const result = await createEmployeeSalaryHistory({
        ...salary,
        employee_id: Number(salary.employee_id),
        effective_to: salary.effective_to || null,
        notes: salary.notes.trim() || null,
      })
      setSalary(emptySalary)
      setNotice(result.message || 'Salary period saved.')
      setSalaryModalOpen(false)
      await onRefresh('salaryHistory', 'employee_salary_history')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save the salary period.')
    } finally {
      setSavingSalary(false)
    }
  }

  async function createPayroll(event) {
    event.preventDefault()
    setSavingPayroll(true)
    setError('')
    setNotice('')
    try {
      const result = await requestPayrollOperation('create', {
        employee_id: Number(form.employee_id),
        ...periodDates(form.pay_period),
        allowances: form.allowances,
        deductions: form.deductions,
      })
      setForm(emptyPayroll)
      setNotice(result.message || 'Payroll draft created.')
      setPayrollModalOpen(false)
      await onRefresh('payroll', 'payroll')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to create payroll.')
    } finally {
      setSavingPayroll(false)
    }
  }

  async function changeStatus(record, operation) {
    setBusyPayrollId(record.payroll_id)
    setError('')
    setNotice('')
    try {
      const values = operation === 'mark_paid'
        ? { payroll_id: record.payroll_id, payment_date: todayDate() }
        : { payroll_id: record.payroll_id }
      const result = await requestPayrollOperation(operation, values)
      setNotice(result.message || 'Payroll updated.')
      await onRefresh('payroll', 'payroll')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update payroll.')
    } finally {
      setBusyPayrollId(null)
      setPayrollConfirm(null)
    }
  }

  async function confirmPayrollOperation() {
    if (!payrollConfirm) return
    await changeStatus(payrollConfirm.record, payrollConfirm.operation)
  }

  return (
    <section className="panel admin-section payroll-section">
      <div className="admin-section-heading">
        <div><p className="eyebrow muted">Administration</p><h2>Payroll</h2></div>
      </div>
      <p className="admin-section-hint">
        Simple monthly payroll: basic salary effective on the first day of the selected month is used. Enter actual allowances and employee deductions. This does not calculate PAYE or NSSF. Confirm statutory deductions separately before approving or paying.
      </p>
      {error && <p className="admin-section-message error" role="alert">{error}</p>}
      {notice && <p className="admin-section-message success" role="status">{notice}</p>}

      <section className="payroll-panel" aria-labelledby="salary-history-heading">
        <div className="payroll-panel-heading">
          <div><p className="eyebrow muted">Compensation</p><h3 id="salary-history-heading">Monthly basic salary</h3></div>
        </div>
        <button className="primary-btn" type="button" onClick={() => setSalaryModalOpen(true)}>Add salary period</button>
        <WorkspaceModal open={salaryModalOpen} onClose={() => { if (!savingSalary) setSalaryModalOpen(false) }} title="Add monthly basic salary" eyebrow="COMPENSATION" size="large">
        <form className="admin-record-form" onSubmit={saveSalary}>
          <div className="admin-form-grid">
            <label htmlFor="salary-employee">Employee *
              <select id="salary-employee" required value={salary.employee_id} onChange={(event) => setSalary((previous) => ({ ...previous, employee_id: event.target.value }))}>
                <option value="">Select employee…</option>
                {employees.map((employee) => <option key={employee.employee_id} value={employee.employee_id}>{employeeName(employee)}</option>)}
              </select>
            </label>
            <label htmlFor="salary-monthly-basic">Monthly basic salary (UGX) *
              <input id="salary-monthly-basic" type="number" min="0.01" step="0.01" required value={salary.monthly_basic_salary} onChange={(event) => setSalary((previous) => ({ ...previous, monthly_basic_salary: event.target.value }))} />
            </label>
            <label htmlFor="salary-effective-from">Effective from *
              <input id="salary-effective-from" type="date" required value={salary.effective_from} onChange={(event) => setSalary((previous) => ({ ...previous, effective_from: event.target.value }))} />
            </label>
            <label htmlFor="salary-effective-to">Effective to
              <input id="salary-effective-to" type="date" min={salary.effective_from || undefined} value={salary.effective_to} onChange={(event) => setSalary((previous) => ({ ...previous, effective_to: event.target.value }))} />
            </label>
            <label className="payroll-notes-field" htmlFor="salary-notes">Notes
              <textarea id="salary-notes" rows="2" maxLength="2000" value={salary.notes} onChange={(event) => setSalary((previous) => ({ ...previous, notes: event.target.value }))} />
            </label>
          </div>
          <button className="primary-btn" type="submit" disabled={savingSalary || employees.length === 0}>
            {savingSalary ? 'Saving…' : 'Save salary'}
          </button>
        </form>
        </WorkspaceModal>
        <div className="admin-table-wrap">
          <table>
            <thead><tr><th>Employee</th><th>Monthly basic (UGX)</th><th>From</th><th>To</th><th>Notes</th></tr></thead>
            <tbody>
              {salaryHistory.length ? salaryHistory.map((record) => (
                <tr key={record.salary_id}>
                  <td>{displayEmployee(record.employee_id)}</td>
                  <td>{money(record.monthly_basic_salary)}</td>
                  <td>{record.effective_from}</td>
                  <td>{record.effective_to || 'Current'}</td>
                  <td>{record.notes || '—'}</td>
                </tr>
              )) : <tr><td className="admin-empty-state" colSpan={5}>No salary periods have been added.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="payroll-panel" aria-labelledby="create-payroll-heading">
        <div className="payroll-panel-heading">
          <div><p className="eyebrow muted">Monthly processing</p><h3 id="create-payroll-heading">Create a payroll draft</h3></div>
        </div>
        <button className="primary-btn" type="button" onClick={() => setPayrollModalOpen(true)}>Create payroll draft</button>
        <WorkspaceModal open={payrollModalOpen} onClose={() => { if (!savingPayroll) setPayrollModalOpen(false) }} title="Create payroll draft" eyebrow="MONTHLY PROCESSING" size="large">
        <form className="admin-record-form" onSubmit={createPayroll}>
          <div className="admin-form-grid">
            <label htmlFor="payroll-employee">Employee *
              <select id="payroll-employee" required value={form.employee_id} onChange={(event) => setForm((previous) => ({ ...previous, employee_id: event.target.value }))}>
                <option value="">Select employee…</option>
                {employees.map((employee) => <option key={employee.employee_id} value={employee.employee_id}>{employeeName(employee)}</option>)}
              </select>
            </label>
            <label htmlFor="payroll-month">Pay month *
              <input id="payroll-month" type="month" required value={form.pay_period} onChange={(event) => setForm((previous) => ({ ...previous, pay_period: event.target.value }))} />
            </label>
            <label htmlFor="payroll-allowances">Actual allowances (UGX)
              <input id="payroll-allowances" type="number" min="0" step="0.01" required value={form.allowances} onChange={(event) => setForm((previous) => ({ ...previous, allowances: event.target.value }))} />
            </label>
            <label htmlFor="payroll-deductions">Employee deductions (UGX)
              <input id="payroll-deductions" type="number" min="0" step="0.01" required value={form.deductions} onChange={(event) => setForm((previous) => ({ ...previous, deductions: event.target.value }))} />
            </label>
          </div>
          <button className="primary-btn" type="submit" disabled={savingPayroll || employees.length === 0}>
            {savingPayroll ? 'Creating…' : 'Create draft'}
          </button>
        </form>
        </WorkspaceModal>
      </section>

      <section className="payroll-panel" aria-labelledby="payroll-history-heading">
        <div className="payroll-panel-heading">
          <div><p className="eyebrow muted">Payroll history</p><h3 id="payroll-history-heading">Monthly records</h3></div>
        </div>
        <div className="admin-table-wrap">
          <table>
            <thead><tr><th>Employee</th><th>Period start</th><th>Period end</th><th>Net salary (UGX)</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {payroll.length ? payroll.map((record) => (
                <tr key={record.payroll_id}>
                  <td>{displayEmployee(record.employee_id)}</td>
                  <td>{record.pay_period_start}</td>
                  <td>{record.pay_period_end}</td>
                  <td>{money(record.net_salary)}</td>
                  <td><span className={`admin-status-pill status-${String(record.status || '').toLowerCase()}`}>{record.status || '—'}</span></td>
                  <td className="payroll-action-cell">
                    <div className="payroll-workflow-actions">
                    {record.status === 'draft' && (
                      <button className="ghost-btn small" type="button" disabled={busyPayrollId === record.payroll_id} onClick={() => setPayrollConfirm({ record, operation: 'approve', title: 'Approve payroll?', message: `Publish payroll for ${displayEmployee(record.employee_id)}? Approved records become visible to the employee.`, confirmLabel: 'Approve & publish' })}>{busyPayrollId === record.payroll_id ? 'Approving…' : 'Approve & publish'}</button>
                    )}
                    {record.status === 'approved' && (
                      <button className="ghost-btn small" type="button" disabled={busyPayrollId === record.payroll_id} onClick={() => setPayrollConfirm({ record, operation: 'mark_paid', title: 'Mark payroll paid?', message: `Mark payroll for ${displayEmployee(record.employee_id)} as paid with today as the payment date?`, confirmLabel: 'Mark paid' })}>Mark paid</button>
                    )}
                    {record.status === 'paid' && record.payment_date && <span>Paid {record.payment_date}</span>}
                    </div>
                  </td>
                </tr>
              )) : <tr><td className="admin-empty-state" colSpan={6}>No payroll records are available.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <ConfirmationDialog open={Boolean(payrollConfirm)} title={payrollConfirm?.title} message={payrollConfirm?.message} confirmLabel={payrollConfirm?.confirmLabel} destructive={payrollConfirm?.operation === 'mark_paid'} busy={Boolean(busyPayrollId)} onConfirm={confirmPayrollOperation} onCancel={() => { if (!busyPayrollId) setPayrollConfirm(null) }} />
    </section>
  )
}

export default PayrollSection
