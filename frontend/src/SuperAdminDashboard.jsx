import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";

const STATUS_FILTERS = ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED", "ALL"];

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "A";
}

function OrganizationCard({ organization, busy, onApprove, onReject }) {
  const address = organization.address || {};
  const representative = organization.authorizedRepresentative || {};

  return (
    <article className="organization-card">
      <div className="organization-card-top">
        <span className="organization-avatar">{initials(organization.name)}</span>
        <div className="organization-title">
          <h3>{organization.name}</h3>
          <span>{organization.type?.replaceAll("_", " ")} · Applied {formatDate(organization.createdAt)}</span>
        </div>
        <span className={`status-pill ${organization.status.toLowerCase()}`}>{organization.status}</span>
      </div>
      <div className="organization-data-grid">
        <div className="organization-data">
          <span>Registration</span>
          <strong>{organization.registrationNumber || "Not provided"}</strong>
        </div>
        <div className="organization-data">
          <span>Organization contact</span>
          <strong>{organization.email}</strong>
          <small>{organization.phone}</small>
        </div>
        <div className="organization-data">
          <span>Registered address</span>
          <strong>{[address.line1, address.city, address.state, address.pincode].filter(Boolean).join(", ") || "Not provided"}</strong>
        </div>
        <div className="organization-data">
          <span>Authorized representative</span>
          <strong>{representative.name || "Not provided"}</strong>
          <small>{[representative.designation, representative.phone].filter(Boolean).join(" · ")}</small>
        </div>
        <div className="organization-data">
          <span>Proposed organization admin</span>
          <strong>{organization.admin?.name || "Not provided"}</strong>
          <small>{organization.admin?.phone}{organization.admin?.email ? ` · ${organization.admin.email}` : ""}</small>
        </div>
      </div>
      {organization.rejectionReason && (
        <p className="rejection-note"><strong>Review note:</strong> {organization.rejectionReason}</p>
      )}
      {organization.status === "PENDING" && (
        <div className="organization-actions">
          <span>Approving creates the organization admin account.</span>
          <div>
            <button
              className="button button-reject"
              disabled={busy}
              onClick={() => onReject(organization)}
              type="button"
            >
              Reject
            </button>
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => onApprove(organization)}
              type="button"
            >
              {busy ? "Processing..." : "Approve organization"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function RejectDialog({ organization, busy, error, onCancel, onSubmit }) {
  const [reason, setReason] = useState("");

  function submit(event) {
    event.preventDefault();
    onSubmit(reason.trim());
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <section aria-labelledby="reject-title" aria-modal="true" className="payment-dialog organization-dialog" role="dialog">
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">APPLICATION REVIEW</span>
            <h2 id="reject-title">Reject application</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onCancel} type="button">×</button>
        </div>
        <p className="reject-intro">Add a reason for rejecting <strong>{organization.name}</strong>. The reason will be saved with the application.</p>
        <form className="payment-form" onSubmit={submit}>
          <label className="field-label">
            Rejection reason
            <textarea
              autoFocus
              maxLength={500}
              minLength={5}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this application cannot be approved"
              required
              rows={4}
              value={reason}
            />
          </label>
          {error && <p className="inline-alert error-alert">{error}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" disabled={busy} onClick={onCancel} type="button">Cancel</button>
            <button className="button button-danger" disabled={busy || reason.trim().length < 5} type="submit">
              {busy ? "Saving..." : "Confirm rejection"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SuperAdminDashboard({ onLogout, user, token }) {
  const [status, setStatus] = useState("PENDING");
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rejectingOrganization, setRejectingOrganization] = useState(null);
  const [rejectError, setRejectError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadOrganizations = useCallback(async (signal) => {
    try {
      const query = status === "ALL" ? "" : `?status=${status}`;
      const result = await apiRequest(`/organizations${query}`, { token, signal });
      setOrganizations(result.organizations || []);
    } catch (requestError) {
      if (requestError.name !== "AbortError") setError(requestError.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [status, token]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => loadOrganizations(controller.signal));
    return () => controller.abort();
  }, [loadOrganizations, refreshKey]);

  async function approve(organization) {
    setActionId(String(organization._id));
    setError("");
    setNotice("");
    try {
      await apiRequest(`/organizations/${organization._id}/approve`, {
        token,
        method: "PATCH",
      });
      setNotice(`${organization.name} was approved. The organization admin can now sign in.`);
      setStatus("ACTIVE");
      setLoading(true);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActionId("");
    }
  }

  async function reject(reason) {
    if (!rejectingOrganization) return;
    setActionId(String(rejectingOrganization._id));
    setRejectError("");
    setError("");
    setNotice("");
    try {
      await apiRequest(`/organizations/${rejectingOrganization._id}/reject`, {
        token,
        method: "PATCH",
        body: { reason },
      });
      setNotice(`${rejectingOrganization.name} was rejected.`);
      setRejectingOrganization(null);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setRejectError(requestError.message);
    } finally {
      setActionId("");
    }
  }

  function changeStatus(nextStatus) {
    setStatus(nextStatus);
    setError("");
    setLoading(true);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="sidebar-brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">L</span>
          <span>lendwise<small>PLATFORM CONTROL</small></span>
        </a>
        <div className="nav-caption">PLATFORM</div>
        <nav aria-label="Main navigation" className="side-nav">
          <span className="nav-item active">
            <span className="nav-icon">▦</span>
            Organizations
            <span className="nav-indicator" />
          </span>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon">!</span>
            <strong>Review carefully</strong>
            <span>Approval creates an organization admin login.</span>
          </div>
          <div className="sidebar-version">Lendwise platform <span>v1.0</span></div>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><span>Platform</span><span>/</span><strong>Organizations</strong></div>
          <div className="topbar-actions">
            <span className="secure-status"><span /> Platform access</span>
            <div className="user-menu">
              <span className="avatar">{initials(user.name)}</span>
              <span className="user-meta"><strong>{user.name}</strong><small>Super Admin</small></span>
              <button aria-label="Sign out" className="icon-button signout-button" onClick={onLogout} title="Sign out" type="button">↪</button>
            </div>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">PLATFORM MANAGEMENT</span>
              <h1>Organization applications</h1>
              <p>Review lender registrations and manage their platform access.</p>
            </div>
            <button
              className="button button-outline refresh-button"
              disabled={loading}
              onClick={() => {
                setError("");
                setLoading(true);
                setRefreshKey((value) => value + 1);
              }}
              type="button"
            >
              <span className={loading ? "refresh-glyph rotating" : "refresh-glyph"}>↻</span>
              Refresh
            </button>
          </div>
          {error && (
            <div className="banner-alert error-alert" role="alert">
              <span>{error}</span>
              <button
                onClick={() => {
                  setError("");
                  setLoading(true);
                  setRefreshKey((value) => value + 1);
                }}
                type="button"
              >Try again</button>
            </div>
          )}
          {notice && (
            <div className="banner-alert success-alert" role="status">
              <span>{notice}</span>
              <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
            </div>
          )}
          <section className="data-panel organization-panel">
            <div className="panel-heading organization-panel-heading">
              <div>
                <h2>Review queue</h2>
                <p>{loading ? "Loading applications..." : `${organizations.length} ${status === "ALL" ? "organization" : status.toLowerCase()} application${organizations.length === 1 ? "" : "s"}`}</p>
              </div>
              <div aria-label="Filter applications" className="filter-tabs organization-filters" role="group">
                {STATUS_FILTERS.map((option) => (
                  <button
                    aria-pressed={status === option}
                    className={status === option ? "filter-tab selected" : "filter-tab"}
                    key={option}
                    onClick={() => changeStatus(option)}
                    type="button"
                  >
                    {option === "ALL" ? "All" : option[0] + option.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="organization-list">
              {loading && !organizations.length ? (
                <div className="organization-empty"><span className="spinner" /> Loading applications...</div>
              ) : organizations.length ? (
                organizations.map((organization) => (
                  <OrganizationCard
                    busy={actionId === String(organization._id)}
                    key={organization._id}
                    onApprove={approve}
                    onReject={(item) => {
                      setRejectError("");
                      setRejectingOrganization(item);
                    }}
                    organization={organization}
                  />
                ))
              ) : (
                <div className="organization-empty">
                  <span className="empty-mark">✓</span>
                  <strong>No {status === "ALL" ? "" : `${status.toLowerCase()} `}applications</strong>
                  <span>New organization applications will appear here.</span>
                </div>
              )}
            </div>
          </section>
          <footer className="page-footer">
            <span>Platform administration</span>
            <span>Organization approval creates the admin account.</span>
          </footer>
        </div>
      </main>
      {rejectingOrganization && (
        <RejectDialog
          busy={actionId === String(rejectingOrganization._id)}
          error={rejectError}
          onCancel={() => {
            setRejectingOrganization(null);
            setRejectError("");
          }}
          onSubmit={reject}
          organization={rejectingOrganization}
        />
      )}
    </div>
  );
}

export default SuperAdminDashboard;
