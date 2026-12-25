import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";

function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "S";
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function AddStaffDialog({ token, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiRequest("/staff", {
        token,
        method: "POST",
        body: {
          name: name.trim(),
          phone,
          ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
        },
      });
      onCreated(result.staff);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section aria-labelledby="staff-dialog-title" aria-modal="true" className="payment-dialog" role="dialog">
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">TEAM ACCESS</span>
            <h2 id="staff-dialog-title">Add staff member</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">×</button>
        </div>
        <p className="staff-dialog-copy">
          Staff can sign in with this mobile number after you create their account.
        </p>
        <form className="payment-form" onSubmit={submit}>
          <label className="field-label">
            Full name
            <input
              autoComplete="name"
              minLength={2}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
          <label className="field-label">
            Mobile number
            <span className="phone-input">
              <span>+91</span>
              <input
                autoComplete="tel"
                inputMode="numeric"
                maxLength={10}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                pattern="[6-9][0-9]{9}"
                required
                title="Enter a valid 10-digit Indian mobile number"
                value={phone}
              />
            </span>
          </label>
          <label className="field-label">
            Email <span className="optional-label">Optional</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              value={email}
            />
          </label>
          {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" disabled={busy} onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" disabled={busy} type="submit">
              {busy ? "Creating..." : "Create staff account"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function StaffManagement({ token }) {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);

  const loadStaff = useCallback(async (signal) => {
    try {
      const result = await apiRequest("/staff", { token, signal });
      setStaff(result.staff || []);
    } catch (requestError) {
      if (requestError.name !== "AbortError") setError(requestError.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => loadStaff(controller.signal));
    return () => controller.abort();
  }, [loadStaff, refreshKey]);

  async function toggleActive(member) {
    const id = String(member.id);
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/staff/${id}/status`, {
        token,
        method: "PATCH",
        body: { isActive: !member.isActive },
      });
      setStaff((current) =>
        current.map((item) => (String(item.id) === id ? result.staff : item))
      );
      setNotice(
        `${member.name}'s account is now ${result.staff.isActive ? "active" : "inactive"}.`
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  function addStaff(member) {
    setStaff((current) => [member, ...current]);
    setShowAddDialog(false);
    setNotice(`${member.name} was added. They can sign in with their mobile number.`);
    setError("");
  }

  function refresh() {
    setError("");
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  const activeCount = staff.filter((member) => member.isActive).length;
  const countValue = error && !staff.length ? "—" : undefined;
  const inactiveCount = staff.length - activeCount;

  return (
    <>
      <section aria-label="Staff account summary" className="staff-summary">
        <article className="staff-summary-card">
          <span>Total staff</span>
          <strong>{countValue ?? staff.length}</strong>
          <small>Accounts in your organization</small>
        </article>
        <article className="staff-summary-card staff-summary-green">
          <span>Active</span>
          <strong>{countValue ?? activeCount}</strong>
          <small>Can sign in to the workspace</small>
        </article>
        <article className="staff-summary-card staff-summary-muted">
          <span>Inactive</span>
          <strong>{countValue ?? inactiveCount}</strong>
          <small>Sign-in access is disabled</small>
        </article>
      </section>

      {error && (
        <div className="banner-alert error-alert" role="alert">
          <span>{error}</span>
          <button onClick={refresh} type="button">Try again</button>
        </div>
      )}
      {notice && (
        <div className="banner-alert success-alert" role="status">
          <span>{notice}</span>
          <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
        </div>
      )}

      <section className="data-panel staff-panel">
        <div className="panel-heading">
          <div>
            <h2>Staff accounts</h2>
            <p>Manage who can access your organization workspace.</p>
          </div>
          <div className="staff-panel-actions">
            <button className="button button-outline" disabled={loading} onClick={refresh} type="button">
              <span className={loading ? "refresh-glyph rotating" : "refresh-glyph"}>↻</span>
              Refresh
            </button>
            <button className="button button-primary" onClick={() => setShowAddDialog(true)} type="button">
              <span aria-hidden="true">+</span>
              Add staff
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Team member</th>
                <th>Mobile number</th>
                <th>Email</th>
                <th>Added</th>
                <th>Status</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && !staff.length ? (
                <tr><td className="table-message" colSpan="6"><span className="spinner" /> Loading staff accounts...</td></tr>
              ) : staff.length ? (
                staff.map((member) => (
                  <tr key={member.id}>
                    <td>
                      <div className="borrower-cell">
                        <span className="avatar avatar-small">{initials(member.name)}</span>
                        <span><strong>{member.name}</strong><small>Staff member</small></span>
                      </div>
                    </td>
                    <td>{member.phone}</td>
                    <td>{member.email || "—"}</td>
                    <td>{formatDate(member.createdAt)}</td>
                    <td>
                      <span className={`staff-status ${member.isActive ? "is-active" : "is-inactive"}`}>
                        {member.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <button
                        className={`staff-toggle ${member.isActive ? "deactivate" : "activate"}`}
                        disabled={busyId === String(member.id)}
                        onClick={() => toggleActive(member)}
                        type="button"
                      >
                        {busyId === String(member.id)
                          ? "Saving..."
                          : member.isActive
                            ? "Deactivate"
                            : "Reactivate"}
                      </button>
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr><td className="table-message" colSpan="6"><strong>Staff accounts could not be loaded.</strong><span>Try again to retrieve your organization&apos;s staff list.</span></td></tr>
              ) : (
                <tr>
                  <td className="table-message" colSpan="6">
                    <span className="empty-mark">+</span>
                    <strong>No staff accounts yet</strong>
                    <span>Add your first staff member to give them workspace access.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>{staff.length} staff account{staff.length === 1 ? "" : "s"}</span>
          <span>Mobile numbers must be unique across the platform.</span>
        </div>
      </section>

      <div className="staff-signin-note">
        <span className="help-icon">i</span>
        <p>New staff sign in using their registered mobile number and a one-time password. In local development, the OTP appears in the backend terminal.</p>
      </div>

      {showAddDialog && (
        <AddStaffDialog
          onClose={() => setShowAddDialog(false)}
          onCreated={addStaff}
          token={token}
        />
      )}
    </>
  );
}

export default StaffManagement;
