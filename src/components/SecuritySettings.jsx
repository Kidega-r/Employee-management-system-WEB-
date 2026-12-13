import { useEffect, useRef, useState } from 'react'
import { ConfirmationDialog } from './WorkspaceModal'
import {
  API_BASE_URL,
  changePassword,
  deleteAdminProfilePhoto,
  fetchAccountSettings,
  uploadAdminProfilePhoto,
} from '../api'
import {
  applyAppearance,
  formatActivityTimestamp,
  formatDate,
  readPreferences,
  writePreferences,
} from '../settingsPreferences'
import './SecuritySettings.css'

const sections = [
  ['profile', 'Profile', '♙'],
  ['security', 'Security', '⌑'],
  ['notifications', 'Notifications', '♧'],
  ['appearance', 'Appearance', '◐'],
  ['regional', 'Regional preferences', '◎'],
  ['activity', 'Account activity', '◷'],
]

const notificationOptions = [
  ['leaveDecisions', 'Leave request decisions', 'A preference only; delivery notifications are not configured.'],
  ['attendanceReminders', 'Attendance reminders', 'No reminder scheduler is configured.'],
  ['payslipAnnouncements', 'Payroll and payslip announcements', 'A preference only; no email or SMS delivery is configured.'],
  ['generalAnnouncements', 'Announcement notifications in the notification bell', 'Show or hide announcement notices in the bell on this browser/device.'],
  ['announcementPreviews', 'Show announcement previews in the bell', 'When off, announcement titles are replaced with a generic label in the bell.'],
  ['holidayScheduleNotices', 'Public holidays and work-schedule notices', 'A preference only; no notice delivery system is configured.'],
]

const emptyPasswords = { currentPassword: '', newPassword: '', confirmNewPassword: '' }
const emptyAccount = { profile: null, activity: [] }

function displayValue(value) {
  return value === null || value === undefined || value === '' ? 'Not available' : String(value)
}

function actionLabel(action) {
  const labels = {
    LOGIN: 'Signed in',
    ADMIN_LOGIN: 'Admin signed in',
    LOGOUT: 'Signed out',
    PASSWORD_CHANGED: 'Changed account password',
    CREATE: 'Created a record',
    UPDATE: 'Updated a record',
    DELETE: 'Deleted a record',
    UPLOAD: 'Uploaded a file',
    EMPLOYEE_REGISTERED: 'Submitted employee registration',
    LEAVE_REQUESTED: 'Submitted a leave request',
    ATTENDANCE_QR_SCAN: 'Recorded attendance using QR',
  }
  return labels[String(action || '').toUpperCase()] || String(action || 'Account activity').replaceAll('_', ' ').toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function SecuritySettings({ user, onPreferencesSaved }) {
  const userId = user?.user_id
  const [section, setSection] = useState('profile')
  const [accountResult, setAccountResult] = useState({ userId: null, attempt: -1, account: emptyAccount, error: '' })
  const [accountLoadAttempt, setAccountLoadAttempt] = useState(0)
  const [preferences, setPreferences] = useState(() => readPreferences(userId))
  const [preferenceNotice, setPreferenceNotice] = useState('')
  const [preferenceError, setPreferenceError] = useState('')
  const [passwords, setPasswords] = useState(emptyPasswords)
  const [visible, setVisible] = useState({})
  const [busy, setBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [leaveSecurityConfirm, setLeaveSecurityConfirm] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [serverPhoto, setServerPhoto] = useState({ key: '', url: '' })
  const [photoVersion, setPhotoVersion] = useState(0)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoNotice, setPhotoNotice] = useState('')
  const [removePhotoConfirm, setRemovePhotoConfirm] = useState(false)
  const photoInputRef = useRef(null)

  useEffect(() => {
    let mounted = true
    fetchAccountSettings()
      .then((result) => {
        if (mounted) setAccountResult({ userId, attempt: accountLoadAttempt, account: result, error: '' })
      })
      .catch((requestError) => {
        if (mounted) setAccountResult({
          userId,
          attempt: accountLoadAttempt,
          account: emptyAccount,
          error: requestError instanceof Error ? requestError.message : 'Unable to load account settings.',
        })
      })
    return () => { mounted = false }
  }, [userId, accountLoadAttempt])

  useEffect(() => {
    if (!photoPreview) return undefined
    return () => URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  const loadingAccount = accountResult.userId !== userId || accountResult.attempt !== accountLoadAttempt
  const accountError = loadingAccount ? '' : accountResult.error
  const account = loadingAccount ? emptyAccount : accountResult.account
  const profile = account.profile
  const photoUrl = profile?.photo_url
    ? `${API_BASE_URL}/${profile.photo_url}${profile.photo_url.includes('?') ? '&' : '?'}photo_revision=${photoVersion}`
    : ''

  useEffect(() => {
    let active = true
    let objectUrl = ''
    if (!photoUrl) return () => { active = false }

    fetch(photoUrl, { credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) {
          let message = `Unable to load your profile photo (HTTP ${response.status}).`
          try {
            const payload = await response.json()
            if (typeof payload.message === 'string') message = payload.message
          } catch {
            // Keep the HTTP error when the server does not return a JSON error payload.
          }
          throw new Error(message)
        }
        return response.blob()
      })
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setServerPhoto({ key: photoUrl, url: objectUrl })
        setPhotoError('')
      })
      .catch((requestError) => {
        if (active) {
          setServerPhoto({ key: photoUrl, url: '' })
          setPhotoError(requestError instanceof Error ? requestError.message : 'Unable to load your profile photo.')
        }
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoUrl])

  const savedPhotoUrl = serverPhoto.key === photoUrl ? serverPhoto.url : ''

  function changePreference(path, value) {
    const next = path.startsWith('notifications.')
      ? { ...preferences, notifications: { ...preferences.notifications, [path.slice('notifications.'.length)]: value } }
      : { ...preferences, [path]: value }
    setPreferences(next)
    if (path === 'theme' || path === 'density') applyAppearance(userId, next)
    setPreferenceError('')
    setPreferenceNotice('')
  }

  function savePreferences() {
    try {
      writePreferences(userId, preferences)
      applyAppearance(userId, preferences)
      onPreferencesSaved?.(preferences)
      setPreferenceError('')
      setPreferenceNotice('Preferences saved on this device.')
    } catch (saveError) {
      setPreferenceNotice('')
      setPreferenceError(saveError instanceof Error ? saveError.message : 'Preferences could not be saved.')
    }
  }

  function selectSection(nextSection) {
    const hasPasswordInput = Object.values(passwords).some(Boolean)
    if (section === 'security' && hasPasswordInput) {
      setLeaveSecurityConfirm(nextSection)
      return
    }
    if (section === 'security') setPasswords(emptyPasswords)
    setPasswordError('')
    setPasswordNotice('')
    setSection(nextSection)
  }

  function confirmLeaveSecurity() {
    setPasswords(emptyPasswords)
    setPasswordError('')
    setPasswordNotice('')
    setSection(leaveSecurityConfirm)
    setLeaveSecurityConfirm(null)
  }

  async function submitPasswordChange(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordNotice('')
    if (Object.values(passwords).some((value) => !value)) {
      setPasswordError('Complete all three password fields to continue.')
      return
    }
    if (passwords.newPassword.length < 8) {
      setPasswordError('Your new password must contain at least 8 characters.')
      return
    }
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      setPasswordError('The new password and confirmation do not match.')
      return
    }

    setBusy(true)
    try {
      const result = await changePassword(passwords.currentPassword, passwords.newPassword, passwords.confirmNewPassword)
      setPasswords(emptyPasswords)
      setVisible({})
      setPasswordNotice(result.message || 'Your password was changed successfully.')
    } catch (requestError) {
      setPasswordError(requestError instanceof Error ? requestError.message : 'Unable to change your password.')
    } finally {
      setBusy(false)
    }
  }

  function renderPasswordField(field, label, autoComplete, description) {
    const isVisible = Boolean(visible[field])
    return (
      <label className="security-password-field" key={field}>
        <span>{label}</span>
        <span className="security-password-input">
          <input
            type={isVisible ? 'text' : 'password'}
            autoComplete={autoComplete}
            value={passwords[field]}
            onChange={(event) => {
              setPasswords((previous) => ({ ...previous, [field]: event.target.value }))
              setPasswordError('')
              setPasswordNotice('')
            }}
            minLength={field === 'currentPassword' ? undefined : 8}
            maxLength={4096}
            required
          />
          <button
            type="button"
            aria-label={`${isVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-pressed={isVisible}
            onClick={() => setVisible((previous) => ({ ...previous, [field]: !isVisible }))}
          >
            {isVisible ? 'Hide' : 'Show'}
          </button>
        </span>
        {description && <small>{description}</small>}
      </label>
    )
  }

  const canManageOwnPhoto = ['admin', 'hr'].includes(String(profile?.role_name || '').toLowerCase())
  const activeSection = sections.find(([id]) => id === section)

  function chooseProfilePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoError('')
    setPhotoNotice('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoFile(null)
      setPhotoPreview('')
      setPhotoError('Choose a JPEG, PNG, or WEBP image.')
      return
    }
    if (file.size < 1 || file.size > 5 * 1024 * 1024) {
      setPhotoFile(null)
      setPhotoPreview('')
      setPhotoError('Profile photos must be no larger than 5 MB.')
      return
    }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    saveProfilePhoto(file)
  }

  async function saveProfilePhoto(selectedPhoto = photoFile) {
    if (!selectedPhoto) {
      setPhotoError('Choose a photo before uploading.')
      return
    }
    setPhotoBusy(true)
    setPhotoError('')
    setPhotoNotice('')
    try {
      const result = await uploadAdminProfilePhoto(selectedPhoto)
      setAccountResult((current) => ({
        ...current,
        account: {
          ...current.account,
          profile: { ...current.account.profile, photo_url: result.photo_url },
        },
      }))
      setPhotoVersion((version) => version + 1)
      setPhotoNotice(result.message || 'Profile photo updated.')
    } catch (requestError) {
      setPhotoError(requestError instanceof Error ? requestError.message : 'Unable to upload your profile photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  async function removeProfilePhoto() {
    setPhotoBusy(true)
    setPhotoError('')
    setPhotoNotice('')
    try {
      const result = await deleteAdminProfilePhoto()
      setAccountResult((current) => ({
        ...current,
        account: {
          ...current.account,
          profile: { ...current.account.profile, photo_url: null },
        },
      }))
      setPhotoFile(null)
      setPhotoPreview('')
      setPhotoVersion((version) => version + 1)
      setRemovePhotoConfirm(false)
      setPhotoNotice(result.message || 'Profile photo removed.')
    } catch (requestError) {
      setPhotoError(requestError instanceof Error ? requestError.message : 'Unable to remove your profile photo.')
    } finally {
      setPhotoBusy(false)
    }
  }

  return (
    <section className="security-settings">
      <ConfirmationDialog open={Boolean(leaveSecurityConfirm)} title="Discard password changes?" message="The values entered for password change will be cleared if you leave Security." confirmLabel="Leave Security" destructive onConfirm={confirmLeaveSecurity} onCancel={() => setLeaveSecurityConfirm(null)} />
      <ConfirmationDialog open={removePhotoConfirm} title="Remove profile photo?" message="Your profile photo will be removed from your account." confirmLabel="Remove photo" destructive busy={photoBusy} onConfirm={removeProfilePhoto} onCancel={() => setRemovePhotoConfirm(false)} />
      <div className="security-settings-heading">
        <div>
          <p>ACCOUNT PREFERENCES</p>
          <h1>Settings</h1>
          <span>Manage your profile, security, and personal display preferences.</span>
        </div>
      </div>

      <div className="security-settings-layout">
        <nav className="security-settings-nav" aria-label="Settings sections">
          <span>SETTINGS</span>
          {sections.map(([id, label, icon]) => (
            <button key={id} type="button" className={section === id ? 'active' : ''}
              onClick={() => selectSection(id)} aria-current={section === id ? 'page' : undefined}>
              <i aria-hidden="true">{icon}</i>{label}
            </button>
          ))}
        </nav>

        <div className="security-settings-content">
          {preferenceError && <p className="security-message error" role="alert">{preferenceError}</p>}
          {preferenceNotice && <p className="security-message success" role="status">{preferenceNotice}</p>}
          {section === 'profile' && (
            <section className="security-card">
              <SettingsCardHeading section="PROFILE" title="Profile information" detail="Your personal and employment details on file." />
              {loadingAccount ? <SettingsLoading label="Loading your profile…" /> : accountError ? <SettingsError message={accountError} onRetry={() => setAccountLoadAttempt((attempt) => attempt + 1)} /> : profile ? (
                <>
                  <div className="settings-identity">
                    {photoPreview || savedPhotoUrl
                      ? <img
                        src={savedPhotoUrl || photoPreview}
                        alt="Profile photo"
                        onLoad={() => {
                          if (photoFile && savedPhotoUrl) {
                            setPhotoFile(null)
                            setPhotoPreview('')
                          }
                        }}
                      />
                      : <span>{`${profile.first_name || ''} ${profile.last_name || ''}`.trim().charAt(0) || 'P'}</span>}
                    <div><b>{[profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Name not available'}</b><small>{displayValue(profile.job_title || profile.position_title)}</small></div>
                  </div>
                  {canManageOwnPhoto && (
                    <div className="settings-photo-editor">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        aria-label="Choose profile photo"
                        onChange={chooseProfilePhoto}
                      />
                      <div className="settings-photo-actions">
                        <button type="button" onClick={() => photoInputRef.current?.click()} disabled={photoBusy}>
                          {photoBusy ? 'Uploading photo…' : photoUrl ? 'Choose or replace photo' : 'Choose profile photo'}
                        </button>
                        {photoUrl && !photoFile && !photoBusy && <button className="remove" type="button" onClick={() => setRemovePhotoConfirm(true)} disabled={photoBusy}>
                          Remove photo
                        </button>}
                      </div>
                      {photoError && <p className="security-message error" role="alert">{photoError}</p>}
                      {photoNotice && <p className="security-message success" role="status">{photoNotice}</p>}
                    </div>
                  )}
                  <dl className="settings-profile-grid">
                    <ProfileValue label="Email address" value={profile.email} />
                    <ProfileValue label="Phone number" value={profile.phone} />
                    <ProfileValue label="Employee number" value={profile.employee_number} />
                    <ProfileValue label="Department" value={profile.department_name} />
                    <ProfileValue label="Job title" value={profile.job_title || profile.position_title} />
                    <ProfileValue label="Employment date" value={profile.employment_date ? formatDate(profile.employment_date, preferences) : profile.employment_date} />
                    <ProfileValue label="Account role" value={profile.role_name} />
                    <ProfileValue label="Account status" value={profile.account_status} />
                    <ProfileValue label="Registration status" value={profile.registration_status} />
                    <ProfileValue label="Address" value={profile.address} />
                  </dl>
                </>
              ) : <SettingsEmpty message="No employee profile is linked to this account. Account details are shown when available." />}
            </section>
          )}

          {section === 'security' && (
            <section className="security-card">
              <SettingsCardHeading section="SECURITY" title="Change password" detail="Use a strong password you don’t use elsewhere." />
              {passwordError && <p className="security-message error" role="alert">{passwordError}</p>}
              {passwordNotice && <p className="security-message success" role="status">{passwordNotice}</p>}
              <form className="security-password-form" onSubmit={submitPasswordChange}>
                {renderPasswordField('currentPassword', 'Current Password', 'current-password')}
                {renderPasswordField('newPassword', 'New Password', 'new-password', 'Use at least 8 characters.')}
                {renderPasswordField('confirmNewPassword', 'Confirm New Password', 'new-password')}
                <div className="security-form-footer">
                  <span><i aria-hidden="true">✓</i> Password changes are verified securely.</span>
                  <button type="submit" disabled={busy} aria-busy={busy}>
                    {busy && <span className="workforce-spinner" aria-hidden="true" />}
                    {busy ? 'Updating password…' : 'Update password'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {section === 'notifications' && (
            <section className="security-card">
              <SettingsCardHeading section="PREFERENCES · THIS DEVICE" title="Notification preferences" detail="These choices are saved in this browser on this device." />
              <p className="settings-feature-note">Announcement notification and preview choices affect only the notification bell in this browser/device. They do not hide announcements from the Announcements page and are not account-wide. Other options are preferences only; email/SMS delivery is not configured.</p>
              <div className="settings-options">
                {notificationOptions.map(([key, label, description]) => (
                  <label className="settings-option" key={key}>
                    <span><b>{label}</b><small>{description}</small></span>
                    <input type="checkbox" checked={Boolean(preferences.notifications[key])}
                      onChange={(event) => changePreference(`notifications.${key}`, event.target.checked)} />
                  </label>
                ))}
              </div>
              <PreferenceSaveButton onSave={savePreferences} />
            </section>
          )}

          {section === 'appearance' && (
            <section className="security-card">
              <SettingsCardHeading section="DISPLAY · THIS DEVICE" title="Appearance and display" detail="Preview changes immediately, then save them for this device." />
              <div className="settings-form-grid">
                <label className="settings-select-field">Color theme
                  <select value={preferences.theme} onChange={(event) => changePreference('theme', event.target.value)}>
                    <option value="light">Light</option><option value="dark">Dark</option><option value="system">System default</option>
                  </select>
                </label>
                <label className="settings-select-field">Display density
                  <select value={preferences.density} onChange={(event) => changePreference('density', event.target.value)}>
                    <option value="comfortable">Comfortable</option><option value="compact">Compact</option>
                  </select>
                </label>
              </div>
              <p className="settings-feature-note">Theme and density update this page immediately. Display preferences are stored in this browser when saved.</p>
              <PreferenceSaveButton onSave={savePreferences} />
            </section>
          )}

          {section === 'regional' && (
            <section className="security-card">
              <SettingsCardHeading section="REGIONAL · THIS DEVICE" title="Regional preferences" detail="Choose how dates and times are displayed in supported areas." />
              <div className="settings-form-grid">
                <label className="settings-select-field">Time zone preference
                  <select value={preferences.timeZone} onChange={(event) => changePreference('timeZone', event.target.value)}>
                    <option value="Africa/Kampala">Africa/Kampala (EAT)</option>
                    <option value="UTC">UTC</option>
                    <option value="Africa/Nairobi">Africa/Nairobi (EAT)</option>
                    <option value="Europe/London">Europe/London</option>
                  </select>
                </label>
                <label className="settings-select-field">Date format
                  <select value={preferences.dateFormat} onChange={(event) => changePreference('dateFormat', event.target.value)}>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option><option value="MM/DD/YYYY">MM/DD/YYYY</option><option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </label>
                <label className="settings-select-field">Time format
                  <select value={preferences.timeFormat} onChange={(event) => changePreference('timeFormat', event.target.value)}>
                    <option value="24h">24-hour</option><option value="12h">12-hour with AM/PM</option>
                  </select>
                </label>
              </div>
              <p className="settings-feature-note">Dates and clock times are formatted without changing stored records or attendance rules. A timezone conversion is applied only when an activity timestamp includes an explicit source timezone; unzoned server timestamps remain labeled as recorded time.</p>
              <PreferenceSaveButton onSave={savePreferences} />
            </section>
          )}

          {section === 'activity' && (
            <section className="security-card">
              <SettingsCardHeading section="ACCOUNT" title="Account activity" detail="Recent audit events recorded for your signed-in account." />
              {loadingAccount ? <SettingsLoading label="Loading account activity…" /> : accountError ? <SettingsError message={accountError} onRetry={() => setAccountLoadAttempt((attempt) => attempt + 1)} /> : account.activity.length ? (
                <div className="settings-activity-list">
                  {account.activity.map((record, index) => (
                    <article key={`${record.created_at}-${record.action}-${index}`}>
                      <i aria-hidden="true" />
                      <div><b>{actionLabel(record.action)}</b><small>{record.entity_type ? `Area: ${record.entity_type}` : 'Account event'}</small></div>
                      <time>{formatActivityTimestamp(record.created_at, preferences)}</time>
                    </article>
                  ))}
                </div>
              ) : <SettingsEmpty message="No account activity has been recorded yet." />}
              <p className="settings-feature-note">Only activity for your own account is shown. IP addresses, raw audit details, and login tokens are not displayed.</p>
            </section>
          )}
          <span className="settings-section-sr" aria-live="polite">{activeSection?.[1]} settings</span>
        </div>
      </div>
    </section>
  )
}

function SettingsCardHeading({ section, title, detail }) {
  return (
    <div className="security-card-heading">
      <span className="security-icon" aria-hidden="true">{sections.find(([id]) => id === section.toLowerCase())?.[2] || '⚙'}</span>
      <div><p>{section}</p><h2>{title}</h2><span>{detail}</span></div>
    </div>
  )
}

function ProfileValue({ label, value }) {
  return <div><dt>{label}</dt><dd>{displayValue(value)}</dd></div>
}

function SettingsLoading({ label }) {
  return <div className="settings-loading" role="status"><span className="workforce-spinner employee-loading-spinner" aria-hidden="true" />{label}</div>
}

function SettingsError({ message, onRetry }) {
  return <div className="settings-empty"><p role="alert">{message}</p><button type="button" onClick={onRetry}>Try again</button></div>
}

function SettingsEmpty({ message }) {
  return <div className="settings-empty"><span aria-hidden="true">⌑</span><p>{message}</p></div>
}

function PreferenceSaveButton({ onSave }) {
  return <div className="security-form-footer"><span><i aria-hidden="true">✓</i> Preferences stay in this browser.</span><button type="button" onClick={onSave}>Save preferences</button></div>
}

export default SecuritySettings
