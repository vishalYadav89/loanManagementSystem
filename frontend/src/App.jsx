import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import LoanOrigination from "./LoanOrigination.jsx";
import OrganizationRegistration from "./OrganizationRegistration.jsx";
import StaffManagement from "./StaffManagement.jsx";
import SuperAdminDashboard from "./SuperAdminDashboard.jsx";
import "./App.css";

const TOKEN_KEY = "loan-saas-token";
const PAGE_SIZE = 10;
const FILTERS = ["ALL", "OVERDUE", "UPCOMING"];
const METHODS = ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"];
const CURRENT_YEAR = new Date().getFullYear();

function formatMoney(paise, compact = false) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: compact ? 0 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format((paise || 0) / 100);
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function shortId(value) {
  return value ? String(value).slice(-8).toUpperCase() : "—";
}

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U";
}

function isStaff(user) {
  return user?.role === "STAFF" || user?.role === "ORG_ADMIN";
}

function canAccessDashboard(user) {
  return isStaff(user) || user?.role === "BORROWER" || user?.role === "SUPER_ADMIN";
}

function Login({ initialError = "", onLogin, onRegister }) {
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");

  async function requestOtp(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await apiRequest("/auth/send-otp", {
        method: "POST",
        body: { phone },
      });
      setStep("otp");
      setNotice(
        "If this number belongs to an active account, an OTP was sent. In local development, check the backend terminal."
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: { phone, otp },
      });
      if (!canAccessDashboard(result.user)) {
        throw new Error(
          "This workspace is for borrowers, staff, organization admins, and platform admins."
        );
      }
      onLogin(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <span className="brand-mark">L</span>
          <span>lendwise</span>
        </div>
        <div className="login-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-center">₹</div>
          <span className="art-tag tag-one">On track</span>
          <span className="art-tag tag-two">Collections</span>
        </div>
        <div className="login-copy">
          <span className="eyebrow">LENDER WORKSPACE</span>
          <h1>Good lending starts with a clear view.</h1>
          <p>Apply for loans, manage repayments, and keep lending operations moving in one place.</p>
        </div>
        <form className="login-form" onSubmit={step === "phone" ? requestOtp : verifyOtp}>
          <div>
            <span className="login-role-label">LENDER TEAM, BORROWERS &amp; ADMINS</span>
            <h2>{step === "phone" ? "Welcome back" : "Check your phone"}</h2>
            <p className="muted">
              {step === "phone"
                ? "Enter the mobile number registered to your lender or borrower account."
                : `Enter the 6-digit code sent to +91 ${phone}.`}
            </p>
          </div>
          {step === "phone" ? (
            <label className="field-label">
              Mobile number
              <span className="phone-input">
                <span>+91</span>
                <input
                  autoComplete="tel-national"
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(event) =>
                    setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit mobile number"
                  required
                  value={phone}
                />
              </span>
            </label>
          ) : (
            <label className="field-label">
              One-time password
              <input
                autoComplete="one-time-code"
                className="otp-input"
                inputMode="numeric"
                maxLength={6}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="••••••"
                required
                value={otp}
              />
            </label>
          )}
          {error && <p className="inline-alert error-alert">{error}</p>}
          {notice && <p className="inline-alert info-alert">{notice}</p>}
          <button className="button button-primary login-submit" disabled={busy}>
            {busy ? "Please wait..." : step === "phone" ? "Send secure code" : "Verify & sign in"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
          {step === "otp" && (
            <button
              className="text-button"
              onClick={() => {
                setStep("phone");
                setOtp("");
                setNotice("");
                setError("");
              }}
              type="button"
            >
              Use a different number
            </button>
          )}
          <p className="login-footnote">Protected access for borrowers and lending teams.</p>
          {step === "phone" && (
            <p className="login-register-link">
              Registering a lender?{" "}
              <button onClick={onRegister} type="button">Apply for an organization</button>
            </p>
          )}
        </form>
      </section>
      <footer className="login-footer">
        <span>© {CURRENT_YEAR} Lendwise</span>
        <span>Simple, thoughtful loan operations</span>
      </footer>
    </main>
  );
}

function StatCard({ label, value, detail, tone, icon }) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <div className="stat-topline">
        <span>{label}</span>
        <span className="stat-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong>{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  );
}

function PaymentDialog({ collection, onClose, onSaved, token }) {
  const [amount, setAmount] = useState((collection.remainingAmountPaise / 100).toFixed(2));
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      setError("Enter a valid payment amount.");
      return;
    }
    if (amountPaise > collection.remainingAmountPaise) {
      setError("Payment cannot exceed the remaining EMI balance.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest("/payments/manual", {
        token,
        method: "POST",
        body: {
          loanId: collection.loanId,
          installmentNumber: collection.installmentNumber,
          amountPaise,
          method,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
        },
      });
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section aria-labelledby="payment-dialog-title" aria-modal="true" className="payment-dialog" role="dialog">
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">RECORD A COLLECTION</span>
            <h2 id="payment-dialog-title">Add payment</h2>
          </div>
          <button aria-label="Close" className="icon-button" onClick={onClose} type="button">×</button>
        </div>
        <div className="dialog-loan">
          <span className="avatar avatar-small">{getInitials(collection.borrower?.name)}</span>
          <div>
            <strong>{collection.borrower?.name || "Borrower"}</strong>
            <span>{collection.loanNumber} · EMI {collection.installmentNumber}</span>
          </div>
        </div>
        <div className="balance-callout">
          <span>Remaining balance</span>
          <strong>{formatMoney(collection.remainingAmountPaise)}</strong>
        </div>
        <form className="payment-form" onSubmit={submit}>
          <label className="field-label">
            Amount received
            <span className="money-input">
              <span>₹</span>
              <input
                inputMode="decimal"
                min="0.01"
                onChange={(event) => setAmount(event.target.value)}
                required
                step="0.01"
                type="number"
                value={amount}
              />
            </span>
          </label>
          <label className="field-label">
            Payment method
            <select onChange={(event) => setMethod(event.target.value)} value={method}>
              {METHODS.map((option) => (
                <option key={option} value={option}>{option.replace("_", " ")}</option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Reference <span className="optional-label">Optional</span>
            <input
              maxLength={100}
              onChange={(event) => setReference(event.target.value)}
              placeholder="Transaction ID or receipt number"
              value={reference}
            />
          </label>
          {error && <p className="inline-alert error-alert">{error}</p>}
          <div className="dialog-actions">
            <button className="button button-quiet" onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" disabled={busy} type="submit">
              {busy ? "Saving..." : "Save payment"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [authScreen, setAuthScreen] = useState("login");
  const [view, setView] = useState("collections");
  const [filter, setFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [collectionData, setCollectionData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedCollection, setSelectedCollection] = useState(null);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    apiRequest("/auth/me", { token })
      .then((result) => {
        if (cancelled) return;
        if (!canAccessDashboard(result.user)) {
          throw new Error(
            "This workspace is for borrowers, staff, organization admins, and platform admins."
          );
        }
        setAuthError("");
        setLoading(result.user.role !== "BORROWER");
        setUser(result.user);
        if (result.user.role === "BORROWER") setView("origination");
      })
      .catch((requestError) => {
        if (cancelled) return;
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setAuthError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadDashboard = useCallback(async (signal) => {
    if (
      !token ||
      !user ||
      user.role === "SUPER_ADMIN" ||
      user.role === "BORROWER" ||
      view === "staff" ||
      view === "origination"
    ) return;
    try {
      if (view === "collections") {
        const query = new URLSearchParams({
          status: filter,
          page: String(page),
          limit: String(PAGE_SIZE),
        });
        const result = await apiRequest(`/loans/collections?${query}`, { token, signal });
        setCollectionData(result);
      } else {
        const result = await apiRequest("/payments", { token, signal });
        setPayments(result.payments || []);
      }
    } catch (requestError) {
      if (requestError.name !== "AbortError") setError(requestError.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [filter, page, token, user, view]);

  useEffect(() => {
    if (
      !token ||
      !user ||
      user.role === "SUPER_ADMIN" ||
      user.role === "BORROWER" ||
      view === "staff" ||
      view === "origination"
    ) return undefined;
    const controller = new AbortController();
    Promise.resolve().then(() => loadDashboard(controller.signal));
    return () => controller.abort();
  }, [loadDashboard, refreshKey, token, user, view]);

  const summary = collectionData?.summary;
  const collections = collectionData?.collections || [];
  const pagination = collectionData?.pagination;
  const totalPages = pagination?.totalPages ?? 0;
  const firstPage = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => firstPage + index
  );

  function completeLogin(result) {
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
    setView(result.user.role === "BORROWER" ? "origination" : "collections");
    setAuthError("");
    setError("");
    setLoading(result.user.role !== "BORROWER");
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setAuthScreen("login");
    setView("collections");
    setCollectionData(null);
    setPayments([]);
    setError("");
  }

  function changeView(nextView) {
    if (nextView === "staff" && user.role !== "ORG_ADMIN") return;
    if (user.role === "BORROWER" && nextView !== "origination") return;
    setView(nextView);
    setError("");
    setNotice("");
    setLoading(nextView !== "staff" && nextView !== "origination" && user.role !== "BORROWER");
  }

  function refreshDashboard() {
    setError("");
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  function paymentSaved() {
    setSelectedCollection(null);
    setNotice("Payment recorded successfully.");
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  if (authLoading) {
    return <main className="app-loading"><span className="spinner" /> Verifying your session...</main>;
  }

  if (!token || !user) {
    if (authScreen === "register") {
      return (
        <OrganizationRegistration
          onBack={() => {
            setAuthScreen("login");
            setAuthError("");
          }}
        />
      );
    }
    return (
      <Login
        initialError={authError}
        onLogin={completeLogin}
        onRegister={() => {
          setAuthError("");
          setAuthScreen("register");
        }}
      />
    );
  }

  if (user.role === "SUPER_ADMIN") {
    return <SuperAdminDashboard onLogout={logout} user={user} token={token} />;
  }

  const viewTitle =
    view === "origination"
      ? user.role === "BORROWER" ? "My lending" : "Loan origination"
      : view === "collections"
      ? "Collections"
      : view === "payments"
        ? "Payment history"
        : "Staff";
  const viewEyebrow =
    view === "origination"
      ? user.role === "BORROWER" ? "BORROWER PORTAL" : "LENDING OPERATIONS"
      : view === "collections"
      ? "REPAYMENT OPERATIONS"
      : view === "payments"
        ? "TRANSACTION LEDGER"
        : "TEAM ACCESS";
  const viewDescription =
    view === "origination"
      ? user.role === "BORROWER"
        ? "Explore loan products, apply, and keep track of repayments."
        : "Manage borrowers and products, review applications, and create loans."
      : view === "collections"
      ? "A clear picture of what is due, what is overdue, and what needs your attention."
      : view === "payments"
        ? "Review payments recorded across your loan portfolio."
        : "Add and manage staff accounts for your organization.";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="sidebar-brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">L</span>
          <span>lendwise<small>LOAN OPERATIONS</small></span>
        </a>
        <div className="nav-caption">WORKSPACE</div>
        <nav aria-label="Main navigation" className="side-nav">
          {user.role !== "BORROWER" && (
            <>
              <button
                className={`nav-item ${view === "collections" ? "active" : ""}`}
                onClick={() => changeView("collections")}
                type="button"
              >
                <span className="nav-icon">▦</span>
                Collections
                <span className="nav-indicator" />
              </button>
              <button
                className={`nav-item ${view === "payments" ? "active" : ""}`}
                onClick={() => changeView("payments")}
                type="button"
              >
                <span className="nav-icon">↗</span>
                Payment history
                <span className="nav-indicator" />
              </button>
            </>
          )}
          <button
            className={`nav-item ${view === "origination" ? "active" : ""}`}
            onClick={() => changeView("origination")}
            type="button"
          >
            <span className="nav-icon">◈</span>
            {user.role === "BORROWER" ? "My lending" : "Loan origination"}
            <span className="nav-indicator" />
          </button>
          {user.role === "ORG_ADMIN" && (
            <button
              className={`nav-item ${view === "staff" ? "active" : ""}`}
              onClick={() => changeView("staff")}
              type="button"
            >
              <span className="nav-icon">♙</span>
              Staff
              <span className="nav-indicator" />
            </button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon">?</span>
            <strong>Need a hand?</strong>
            <span>Contact your workspace administrator.</span>
          </div>
          <div className="sidebar-version">Lendwise workspace <span>v1.0</span></div>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><strong>{viewTitle}</strong></div>
          <div className="topbar-actions">
            <span className="secure-status"><span /> Secure workspace</span>
            <div className="user-menu">
              <span className="avatar">{getInitials(user.name)}</span>
              <span className="user-meta"><strong>{user.name}</strong><small>{user.role === "ORG_ADMIN" ? "Organization admin" : user.role === "BORROWER" ? "Borrower" : "Staff member"}</small></span>
              <button aria-label="Sign out" className="icon-button signout-button" onClick={logout} title="Sign out" type="button">↪</button>
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{viewEyebrow}</span>
              <h1>{viewTitle}</h1>
              <p>{viewDescription}</p>
            </div>
            {view !== "staff" && view !== "origination" && (
              <button
                className="button button-outline refresh-button"
                disabled={loading}
                onClick={refreshDashboard}
                type="button"
              >
                <span className={loading ? "refresh-glyph rotating" : "refresh-glyph"}>↻</span>
                Refresh
              </button>
            )}
          </div>

          {error && (
            <div className="banner-alert error-alert" role="alert">
              <span>{error}</span>
              <button onClick={refreshDashboard} type="button">Try again</button>
            </div>
          )}
          {notice && (
            <div className="banner-alert success-alert" role="status">
              <span>{notice}</span>
              <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
            </div>
          )}

          {view === "origination" ? (
            <LoanOrigination role={user.role} token={token} />
          ) : view === "staff" && user.role === "ORG_ADMIN" ? (
            <StaffManagement token={token} />
          ) : view === "collections" ? (
            <>
              <section aria-label="Collections summary" className="stats-grid">
                <StatCard
                  detail={`${summary?.totalEmis ?? 0} unpaid installments`}
                  icon="₹"
                  label="Total outstanding"
                  tone="blue"
                  value={formatMoney(summary?.outstandingAmountPaise, true)}
                />
                <StatCard
                  detail={`${summary?.overdueEmis ?? 0} installments need follow-up`}
                  icon="!"
                  label="Overdue amount"
                  tone="rose"
                  value={formatMoney(summary?.overdueAmountPaise, true)}
                />
                <StatCard
                  detail={`${summary?.upcomingEmis ?? 0} installments ahead`}
                  icon="↗"
                  label="Upcoming amount"
                  tone="amber"
                  value={formatMoney(summary?.upcomingAmountPaise, true)}
                />
                <StatCard
                  detail="Across active and defaulted loans"
                  icon="◷"
                  label="Open installments"
                  tone="green"
                  value={summary?.totalEmis ?? 0}
                />
              </section>

              <section className="data-panel">
                <div className="panel-heading">
                  <div>
                    <h2>EMI follow-up</h2>
                    <p>Track unpaid installments and record collections.</p>
                  </div>
                  <div aria-label="Filter collections" className="filter-tabs" role="group">
                    {FILTERS.map((option) => (
                      <button
                        aria-pressed={filter === option}
                        className={filter === option ? "filter-tab selected" : "filter-tab"}
                        key={option}
                        onClick={() => {
                          setFilter(option);
                          setPage(1);
                          setError("");
                          setLoading(true);
                        }}
                        type="button"
                      >
                        {option === "ALL" ? "All dues" : option === "OVERDUE" ? "Overdue" : "Upcoming"}
                        {option === "OVERDUE" && summary?.overdueEmis > 0 && <span className="filter-count">{summary.overdueEmis}</span>}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Borrower</th>
                        <th>Loan / EMI</th>
                        <th>Due date</th>
                        <th>Installment</th>
                        <th>Received</th>
                        <th>Remaining</th>
                        <th>Status</th>
                        <th><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading && !collections.length ? (
                        <tr><td className="table-message" colSpan="8"><span className="spinner" /> Loading collections...</td></tr>
                      ) : collections.length ? (
                        collections.map((item) => (
                          <tr key={`${item.loanId}-${item.installmentNumber}`}>
                            <td>
                              <div className="borrower-cell">
                                <span className="avatar avatar-small">{getInitials(item.borrower?.name)}</span>
                                <span><strong>{item.borrower?.name || "Borrower"}</strong><small>{item.borrower?.phone || "No phone on file"}</small></span>
                              </div>
                            </td>
                            <td><strong>{item.loanNumber}</strong><small className="cell-subline">EMI {item.installmentNumber} · {shortId(item.loanId)}</small></td>
                            <td>{formatDate(item.dueDate)}</td>
                            <td>{formatMoney(item.amountPaise)}</td>
                            <td className="received-value">{formatMoney(item.paidAmountPaise)}</td>
                            <td><strong>{formatMoney(item.remainingAmountPaise)}</strong></td>
                            <td><span className={`status-pill ${item.status.toLowerCase()}`}>{item.status === "OVERDUE" ? "Overdue" : "Upcoming"}</span></td>
                            <td><button className="button button-small" onClick={() => setSelectedCollection(item)} type="button">Record</button></td>
                          </tr>
                        ))
                      ) : (
                        <tr><td className="table-message" colSpan="8"><span className="empty-mark">✓</span><strong>All clear</strong><span>No installments match this filter.</span></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="table-footer">
                  <span>
                    {pagination?.total
                      ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, pagination.total)} of ${pagination.total} installments`
                      : "No installments to show"}
                  </span>
                  <div className="pagination">
                    <button
                      aria-label="Previous page"
                      disabled={page <= 1 || loading}
                      onClick={() => {
                        setPage((value) => value - 1);
                        setError("");
                        setLoading(true);
                      }}
                      type="button"
                    >‹</button>
                    {pageNumbers.map((pageNumber) => (
                      <button
                        aria-current={page === pageNumber ? "page" : undefined}
                        className={page === pageNumber ? "current-page" : ""}
                        key={pageNumber}
                        onClick={() => {
                          setPage(pageNumber);
                          setError("");
                          setLoading(true);
                        }}
                        type="button"
                      >{pageNumber}</button>
                    ))}
                    <button
                      aria-label="Next page"
                      disabled={!pagination || page >= pagination.totalPages || loading}
                      onClick={() => {
                        setPage((value) => value + 1);
                        setError("");
                        setLoading(true);
                      }}
                      type="button"
                    >›</button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            <section className="data-panel payment-history-panel">
              <div className="panel-heading">
                <div>
                  <h2>Recorded payments</h2>
                  <p>Recent repayments and staff-entered collections.</p>
                </div>
                <span className="result-count">{payments.length} records</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Payment</th><th>Loan</th><th>Installment</th><th>Method</th><th>Amount</th><th>Date</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {loading && !payments.length ? (
                      <tr><td className="table-message" colSpan="7"><span className="spinner" /> Loading payments...</td></tr>
                    ) : payments.length ? (
                      payments.map((payment) => (
                        <tr key={payment.id}>
                          <td><strong>{shortId(payment.id)}</strong><small className="cell-subline">{payment.provider}</small></td>
                          <td>{shortId(payment.loanId)}</td>
                          <td>EMI {payment.installmentNumber}</td>
                          <td>{payment.method?.replaceAll("_", " ") || payment.provider}</td>
                          <td><strong>{formatMoney(payment.amountPaise)}</strong></td>
                          <td>{formatDate(payment.paidAt || payment.createdAt)}</td>
                          <td><span className={`status-pill ${payment.status.toLowerCase()}`}>{payment.status}</span></td>
                        </tr>
                      ))
                    ) : (
                      <tr><td className="table-message" colSpan="7"><span className="empty-mark">↗</span><strong>No payments yet</strong><span>Recorded collections will appear here.</span></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="table-footer"><span>Showing the latest payment records.</span></div>
            </section>
          )}
          {view !== "staff" && view !== "origination" && (
            <footer className="page-footer"><span>Keep every repayment moving forward.</span><span>Amounts shown in Indian Rupees (INR)</span></footer>
          )}
        </div>
      </main>
      {selectedCollection && (
        <PaymentDialog
          collection={selectedCollection}
          onClose={() => setSelectedCollection(null)}
          onSaved={paymentSaved}
          token={token}
        />
      )}
    </div>
  );
}

export default App;
