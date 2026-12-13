export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  `${window.location.protocol}//${window.location.hostname}/Employee_Management_api`
).replace(/\/+$/, '')
const PAGE_SIZE = 100

async function requestApi(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}/${path}`, {
    credentials: 'include',
    ...options,
  })
  let payload

  try {
    payload = await response.json()
  } catch {
    throw new Error(`The API returned an invalid response (HTTP ${response.status}).`)
  }

  if (!response.ok || payload.success !== true) {
    throw new Error(payload.message || `The request failed (HTTP ${response.status}).`)
  }

  return payload
}

export async function getCurrentSession() {
  const payload = await requestApi('session.php')
  return payload.user
}

export async function login(email, password) {
  const payload = await requestApi('login.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  return payload.user
}

export async function registerEmployee(registration) {
  return requestApi('register.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      first_name: registration.firstName,
      last_name: registration.lastName,
      email: registration.email,
      password: registration.password,
      password_confirmation: registration.passwordConfirmation,
      phone: registration.phone,
      gender: registration.gender,
      date_of_birth: registration.dateOfBirth,
      address: registration.address,
    }),
  })
}

export async function createAccount(employeeNumber, username, password, roleName) {
  return requestApi('create_account.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      employee_number: employeeNumber,
      username,
      password,
      role_name: roleName,
    }),
  })
}

export async function logout() {
  return requestApi('session.php', { method: 'DELETE' })
}

export async function changePassword(currentPassword, newPassword, confirmNewPassword) {
  return requestApi('change_password.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_new_password: confirmNewPassword,
    }),
  })
}

export async function fetchAccountSettings() {
  const payload = await requestApi('account_settings.php')
  if (!payload.data?.profile || !Array.isArray(payload.data.activity)) {
    throw new Error('The account settings API returned incomplete data.')
  }
  return payload.data
}

async function fetchPage(endpoint, offset) {
  const url = `${API_BASE_URL}/${endpoint}.php?limit=${PAGE_SIZE}&offset=${offset}`
  const response = await fetch(url, { credentials: 'include' })
  let payload

  try {
    payload = await response.json()
  } catch {
    throw new Error(`The ${endpoint} API returned an invalid response (HTTP ${response.status}).`)
  }

  if (!response.ok || payload.success !== true || !Array.isArray(payload.data)) {
    throw new Error(payload.message || `${endpoint} request failed (HTTP ${response.status}).`)
  }

  return payload
}

export async function fetchAllRecords(endpoint) {
  const firstPage = await fetchPage(endpoint, 0)
  const records = [...firstPage.data]
  const total = Number.isFinite(Number(firstPage.total))
    ? Number(firstPage.total)
    : records.length
  let offset = firstPage.data.length

  while (offset < total) {
    const page = await fetchPage(endpoint, offset)
    if (page.data.length === 0) break
    records.push(...page.data)
    offset += page.data.length
  }

  return records
}

export async function fetchReportSummary() {
  const payload = await requestApi('reports.php')
  const reportKeys = [
    'employees',
    'departments',
    'attendance_records',
    'payroll_records',
    'open_roles',
    'pending_leave_requests',
    'performance_reviews',
    'leave_types',
  ]
  if (!payload.data || reportKeys.some((key) => !Number.isSafeInteger(payload.data[key]) || payload.data[key] < 0)) {
    throw new Error('The reports API returned invalid count data.')
  }
  return payload.data
}

export async function fetchEmployeeProfile(employeeId) {
  const query = employeeId == null ? '' : `?employee_id=${encodeURIComponent(employeeId)}`
  const payload = await requestApi(`employee_profile.php${query}`)
  if (!payload.data?.employee || !Array.isArray(payload.data.documents)
    || !Array.isArray(payload.data.attendance) || !Array.isArray(payload.data.leave_history)
    || !Array.isArray(payload.data.payroll) || !Array.isArray(payload.data.performance_reviews)) {
    throw new Error('The employee profile API returned incomplete profile data.')
  }
  return payload.data
}

export async function fetchEmployeeDashboard() {
  const payload = await requestApi('employee_dashboard.php')
  const data = payload.data
  if (!data?.profile?.employee || !Array.isArray(data.profile.attendance)
    || !Array.isArray(data.profile.leave_history) || !Array.isArray(data.profile.payroll)
    || !Array.isArray(data.profile.documents) || !Array.isArray(data.profile.performance_reviews)
    || !Array.isArray(data.announcements) || !Array.isArray(data.holidays)
    || !Array.isArray(data.leave_types)) {
    throw new Error('The employee dashboard API returned incomplete dashboard data.')
  }
  return data
}

export async function submitEmployeeLeaveRequest(request) {
  return requestApi('leave_requests.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
}

export async function saveEmployeeProfile(employeeId, profile) {
  const isNew = employeeId == null
  const payload = await requestApi(`employee_profile.php${isNew ? '' : `?id=${encodeURIComponent(employeeId)}`}`, {
    method: isNew ? 'POST' : 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  })
  return payload
}

export async function uploadEmployeePhoto(employeeId, photo) {
  const form = new FormData()
  form.append('employee_id', employeeId)
  form.append('photo', photo)
  return requestApi('employee_photo.php', { method: 'POST', body: form })
}

export async function uploadAdminProfilePhoto(photo) {
  const form = new FormData()
  form.append('photo', photo)
  return requestApi('admin_profile_photo.php', { method: 'POST', body: form })
}

export async function deleteAdminProfilePhoto() {
  return requestApi('admin_profile_photo.php', { method: 'DELETE' })
}

export async function uploadEmployeeDocument(employeeId, documentType, file) {
  const form = new FormData()
  form.append('employee_id', employeeId)
  form.append('document_type', documentType)
  form.append('file', file)
  return requestApi('employee_documents.php', { method: 'POST', body: form })
}

export async function deleteEmployeeDocument(documentId) {
  return requestApi(`employee_documents.php?id=${encodeURIComponent(documentId)}`, { method: 'DELETE' })
}

export async function changeEmployeeEmploymentStatus(employeeId, employmentStatus) {
  return requestApi('employee_status.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employee_id: employeeId, employment_status: employmentStatus }),
  })
}

export async function createRecord(endpoint, record) {
  return requestApi(`${endpoint}.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  })
}

export async function updateRecord(endpoint, id, record) {
  return requestApi(`${endpoint}.php?id=${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  })
}

export async function deleteRecord(endpoint, id) {
  return requestApi(`${endpoint}.php?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function reviewRegistration(userId, decision) {
  return requestApi('approvals.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, decision }),
  })
}

export async function resetEmployeePassword(employeeId) {
  return requestApi('reset_employee_password.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employee_id: employeeId }),
  })
}

export async function getAttendanceQr() {
  return requestApi('attendance_qr.php')
}

export async function scanAttendanceQr(token) {
  return requestApi('attendance_scan.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
}

export async function createEmployeeSalaryHistory(record) {
  return requestApi('employee_salary_history.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  })
}

export async function requestPayrollOperation(operation, values) {
  return requestApi('payroll.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation, ...values }),
  })
}
