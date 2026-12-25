import { useEffect, useState } from "react";
import { apiRequest } from "./api.js";

const MANAGER_SECTIONS = [
  { id: "borrowers", label: "Borrowers" },
  { id: "products", label: "Loan products" },
  { id: "applications", label: "Applications" },
  { id: "loans", label: "Loans" },
];

const BORROWER_SECTIONS = [
  { id: "products", label: "Available products" },
  { id: "applications", label: "My applications" },
  { id: "loans", label: "My loans" },
];

function recordId(record) {
  return String(record?.id ?? record?._id ?? "");
}

function formatRupees(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function borrowerName(application) {
  const borrower = application.borrowerId;
  return borrower?.userId?.name || borrower?.name || "Borrower";
}

function borrowerPhone(application) {
  const borrower = application.borrowerId;
  return borrower?.userId?.phone || borrower?.phone || "—";
}

function productName(application) {
  return application.loanProductId?.name || "Loan product";
}

function FormInput({ label, className = "", ...inputProps }) {
  return (
    <label className={`field-label ${className}`.trim()}>
      <span>{label}</span>
      <input {...inputProps} />
    </label>
  );
}

function Modal({ children, className = "", onClose, subtitle, title }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        aria-labelledby="origination-dialog-title"
        aria-modal="true"
        className={`payment-dialog origination-dialog ${className}`.trim()}
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">LENDWISE WORKSPACE</span>
            <h2 id="origination-dialog-title">{title}</h2>
          </div>
          <button
            aria-label="Close"
            className="icon-button"
            onClick={onClose}
            type="button"
          >×</button>
        </div>
        {subtitle && <p className="origination-dialog-copy">{subtitle}</p>}
        {children}
      </section>
    </div>
  );
}

function BorrowerDialog({ onClose, onCreated, token }) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    address: { line1: "", city: "", state: "", pincode: "" },
    pan: "",
    bank: {
      accountHolderName: "",
      accountNumber: "",
      ifsc: "",
      bankName: "",
    },
    monthlyIncome: "",
    occupation: "",
  });
  const [error, setError] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpNotice, setOtpNotice] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updatePhone(value) {
    update("phone", value.replace(/\D/g, "").slice(0, 10));
    setOtp("");
    setOtpSent(false);
    setOtpNotice("");
  }

  function updateAddress(field, value) {
    setForm((current) => ({
      ...current,
      address: { ...current.address, [field]: value },
    }));
  }

  function updateBank(field, value) {
    setForm((current) => ({
      ...current,
      bank: { ...current.bank, [field]: value },
    }));
  }

  async function requestRegistrationOtp() {
    setError("");
    setOtpNotice("");
    setSendingOtp(true);
    try {
      const result = await apiRequest("/borrowers/registration-otp", {
        token,
        method: "POST",
        body: { phone: form.phone },
      });
      setOtpSent(true);
      setOtp("");
      setOtpNotice(result.message || "Verification code sent to the mobile number.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSendingOtp(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!otpSent || otp.length !== 6) {
      setError("Send and enter the 6-digit verification code before creating the borrower.");
      return;
    }
    setBusy(true);
    const { email, monthlyIncome, pan, ...profile } = form;
    try {
      const result = await apiRequest("/borrowers", {
        token,
        method: "POST",
        body: {
          ...profile,
          ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
          pan: pan.trim().toUpperCase(),
          otp,
          bank: {
            ...profile.bank,
            ifsc: profile.bank.ifsc.trim().toUpperCase(),
          },
          monthlyIncome: Number(monthlyIncome),
        },
      });
      onCreated(result.borrower);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      className="borrower-dialog"
      onClose={onClose}
      subtitle="Enter the borrower's profile and verification details. PAN and bank account numbers are masked in the staff list."
      title="Add borrower"
    >
      <form className="payment-form" onSubmit={submit}>
        <div className="origination-form-grid">
          <FormInput
            autoComplete="name"
            label="Full name"
            minLength={2}
            onChange={(event) => update("name", event.target.value)}
            required
            value={form.name}
          />
          <FormInput
            autoComplete="tel"
            inputMode="numeric"
            label="Mobile number"
            maxLength={10}
            onChange={(event) => updatePhone(event.target.value)}
            pattern="[6-9][0-9]{9}"
            required
            title="Enter a valid 10-digit Indian mobile number"
            value={form.phone}
          />
          <div className="borrower-otp-action origination-field-wide">
            <span>Verify this number before creating the borrower account.</span>
            <button
              className="button button-outline"
              disabled={sendingOtp || !/^[6-9]\d{9}$/.test(form.phone)}
              onClick={requestRegistrationOtp}
              type="button"
            >
              {sendingOtp ? "Sending..." : otpSent ? "Resend verification code" : "Send verification code"}
            </button>
          </div>
          {otpSent && (
            <FormInput
              autoComplete="one-time-code"
              className="origination-field-wide"
              inputMode="numeric"
              label="6-digit verification code"
              maxLength={6}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
              pattern="[0-9]{6}"
              required
              value={otp}
            />
          )}
          <FormInput
            autoComplete="email"
            label="Email (optional)"
            onChange={(event) => update("email", event.target.value)}
            type="email"
            value={form.email}
          />
          <FormInput
            label="Occupation"
            minLength={2}
            onChange={(event) => update("occupation", event.target.value)}
            required
            value={form.occupation}
          />
          <FormInput
            label="Monthly income (₹)"
            min="0"
            onChange={(event) => update("monthlyIncome", event.target.value)}
            required
            step="1"
            type="number"
            value={form.monthlyIncome}
          />
          <FormInput
            autoComplete="street-address"
            className="origination-field-wide"
            label="Address"
            minLength={2}
            onChange={(event) => updateAddress("line1", event.target.value)}
            required
            value={form.address.line1}
          />
          <FormInput
            label="City"
            minLength={2}
            onChange={(event) => updateAddress("city", event.target.value)}
            required
            value={form.address.city}
          />
          <FormInput
            label="State"
            minLength={2}
            onChange={(event) => updateAddress("state", event.target.value)}
            required
            value={form.address.state}
          />
          <FormInput
            autoComplete="postal-code"
            inputMode="numeric"
            label="PIN code"
            maxLength={6}
            onChange={(event) => updateAddress("pincode", event.target.value.replace(/\D/g, "").slice(0, 6))}
            pattern="[0-9]{6}"
            required
            value={form.address.pincode}
          />
          <FormInput
            autoCapitalize="characters"
            className="origination-field-wide"
            label="PAN"
            maxLength={10}
            onChange={(event) => update("pan", event.target.value.toUpperCase())}
            pattern="[A-Z]{5}[0-9]{4}[A-Z]"
            placeholder="ABCDE1234F"
            required
            value={form.pan}
          />
          <FormInput
            className="origination-field-wide"
            label="Bank account holder name"
            minLength={2}
            onChange={(event) => updateBank("accountHolderName", event.target.value)}
            required
            value={form.bank.accountHolderName}
          />
          <FormInput
            label="Bank name"
            minLength={2}
            onChange={(event) => updateBank("bankName", event.target.value)}
            required
            value={form.bank.bankName}
          />
          <FormInput
            autoComplete="off"
            inputMode="numeric"
            label="Bank account number"
            maxLength={18}
            minLength={9}
            onChange={(event) => updateBank("accountNumber", event.target.value.replace(/\D/g, "").slice(0, 18))}
            pattern="[0-9]{9,18}"
            required
            value={form.bank.accountNumber}
          />
          <FormInput
            autoCapitalize="characters"
            label="IFSC code"
            maxLength={11}
            onChange={(event) => updateBank("ifsc", event.target.value.toUpperCase())}
            pattern="[A-Z]{4}0[A-Z0-9]{6}"
            placeholder="ABCD0123456"
            required
            value={form.bank.ifsc}
          />
        </div>
        {otpNotice && <p className="inline-alert info-alert" role="status">{otpNotice}</p>}
        {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button button-quiet" disabled={busy} onClick={onClose} type="button">Cancel</button>
          <button className="button button-primary" disabled={busy || sendingOtp || !otpSent} type="submit">
            {busy ? "Saving..." : "Create borrower"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ProductDialog({ onClose, onCreated, token }) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    interestType: "REDUCING",
    annualInterestRate: "18",
    minAmount: "10000",
    maxAmount: "500000",
    minTenureMonths: "3",
    maxTenureMonths: "36",
    penaltyMode: "FIXED",
    penaltyValue: "0",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const minAmount = Number(form.minAmount);
    const maxAmount = Number(form.maxAmount);
    const minTenureMonths = Number(form.minTenureMonths);
    const maxTenureMonths = Number(form.maxTenureMonths);
    if (minAmount > maxAmount) {
      setError("Minimum loan amount cannot exceed the maximum.");
      return;
    }
    if (minTenureMonths > maxTenureMonths) {
      setError("Minimum tenure cannot exceed the maximum.");
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest("/loan-products", {
        token,
        method: "POST",
        body: {
          name: form.name.trim(),
          ...(form.description.trim() ? { description: form.description.trim() } : {}),
          interestType: form.interestType,
          annualInterestRate: Number(form.annualInterestRate),
          minAmount,
          maxAmount,
          minTenureMonths,
          maxTenureMonths,
          latePenalty: {
            mode: form.penaltyMode,
            value: Number(form.penaltyValue),
          },
        },
      });
      onCreated(result.product);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      subtitle="Set the interest method, permitted loan range, and late-payment penalty."
      title="Create loan product"
    >
      <form className="payment-form" onSubmit={submit}>
        <div className="origination-form-grid">
          <FormInput
            className="origination-field-wide"
            label="Product name"
            minLength={2}
            onChange={(event) => update("name", event.target.value)}
            required
            value={form.name}
          />
          <label className="field-label origination-field-wide">
            Description <span className="optional-label">Optional</span>
            <textarea
              maxLength={500}
              onChange={(event) => update("description", event.target.value)}
              rows="2"
              value={form.description}
            />
          </label>
          <label className="field-label">
            Interest method
            <select onChange={(event) => update("interestType", event.target.value)} value={form.interestType}>
              <option value="REDUCING">Reducing balance</option>
              <option value="FLAT">Flat rate</option>
            </select>
          </label>
          <FormInput
            label="Annual interest rate (%)"
            max="60"
            min="0"
            onChange={(event) => update("annualInterestRate", event.target.value)}
            required
            step="0.01"
            type="number"
            value={form.annualInterestRate}
          />
          <FormInput
            label="Minimum amount (₹)"
            min="1"
            onChange={(event) => update("minAmount", event.target.value)}
            required
            step="1"
            type="number"
            value={form.minAmount}
          />
          <FormInput
            label="Maximum amount (₹)"
            min="1"
            onChange={(event) => update("maxAmount", event.target.value)}
            required
            step="1"
            type="number"
            value={form.maxAmount}
          />
          <FormInput
            label="Minimum tenure (months)"
            max="360"
            min="1"
            onChange={(event) => update("minTenureMonths", event.target.value)}
            required
            step="1"
            type="number"
            value={form.minTenureMonths}
          />
          <FormInput
            label="Maximum tenure (months)"
            max="360"
            min="1"
            onChange={(event) => update("maxTenureMonths", event.target.value)}
            required
            step="1"
            type="number"
            value={form.maxTenureMonths}
          />
          <label className="field-label">
            Late penalty type
            <select onChange={(event) => update("penaltyMode", event.target.value)} value={form.penaltyMode}>
              <option value="FIXED">Fixed amount</option>
              <option value="PERCENT_OF_EMI">Percent of EMI</option>
            </select>
          </label>
          <FormInput
            label={form.penaltyMode === "FIXED" ? "Penalty amount (₹)" : "Penalty (% of EMI)"}
            max={form.penaltyMode === "PERCENT_OF_EMI" ? "100" : undefined}
            min="0"
            onChange={(event) => update("penaltyValue", event.target.value)}
            required
            step="0.01"
            type="number"
            value={form.penaltyValue}
          />
        </div>
        {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button button-quiet" disabled={busy} onClick={onClose} type="button">Cancel</button>
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? "Saving..." : "Create product"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewDialog({ application, onClose, onReviewed, token }) {
  const [decision, setDecision] = useState("RECOMMEND");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await apiRequest(`/loan-applications/${recordId(application)}/review`, {
        token,
        method: "PATCH",
        body: {
          decision,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      onReviewed(result.application);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      subtitle={`${borrowerName(application)} · ${productName(application)}`}
      title="Review application"
    >
      <form className="payment-form" onSubmit={submit}>
        <label className="field-label">
          Decision
          <select onChange={(event) => setDecision(event.target.value)} value={decision}>
            <option value="RECOMMEND">Recommend for approval</option>
            <option value="REJECT">Reject application</option>
          </select>
        </label>
        <label className="field-label">
          {decision === "REJECT" ? "Rejection reason" : "Review note"}
          {decision === "REJECT" && <span className="optional-label">Required (at least 5 characters)</span>}
          <textarea
            maxLength={500}
            minLength={decision === "REJECT" ? 5 : undefined}
            onChange={(event) => setNote(event.target.value)}
            required={decision === "REJECT"}
            rows="3"
            value={note}
          />
        </label>
        {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button button-quiet" disabled={busy} onClick={onClose} type="button">Cancel</button>
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? "Saving..." : decision === "REJECT" ? "Reject application" : "Recommend"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ApplyDialog({ onApplied, onClose, product, token }) {
  const [amount, setAmount] = useState(String(product.minAmount));
  const [tenureMonths, setTenureMonths] = useState(String(product.minTenureMonths));
  const [purpose, setPurpose] = useState("");
  const [estimate, setEstimate] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function calculateEstimate() {
    setError("");
    setEstimate(null);
    setBusy(true);
    try {
      const result = await apiRequest("/loan-applications/estimate", {
        token,
        method: "POST",
        body: {
          loanProductId: recordId(product),
          amount: Number(amount),
          tenureMonths: Number(tenureMonths),
        },
      });
      setEstimate(result.estimate);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!estimate) {
      setError("Calculate the repayment estimate before submitting.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await apiRequest("/loan-applications", {
        token,
        method: "POST",
        body: {
          loanProductId: recordId(product),
          amount: Number(amount),
          tenureMonths: Number(tenureMonths),
          ...(purpose.trim() ? { purpose: purpose.trim() } : {}),
        },
      });
      onApplied();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function updateTerms(update) {
    setEstimate(null);
    setError("");
    update();
  }

  return (
    <Modal
      onClose={onClose}
      subtitle={`${product.interestType === "FLAT" ? "Flat" : "Reducing balance"} · ${product.annualInterestRate}% annual interest`}
      title={`Apply for ${product.name}`}
    >
      <form className="payment-form" onSubmit={submit}>
        <div className="origination-form-grid">
          <FormInput
            label="Requested amount (₹)"
            max={product.maxAmount}
            min={product.minAmount}
            onChange={(event) => updateTerms(() => setAmount(event.target.value))}
            required
            step="1"
            type="number"
            value={amount}
          />
          <FormInput
            label="Tenure (months)"
            max={product.maxTenureMonths}
            min={product.minTenureMonths}
            onChange={(event) => updateTerms(() => setTenureMonths(event.target.value))}
            required
            step="1"
            type="number"
            value={tenureMonths}
          />
          <label className="field-label origination-field-wide">
            Purpose <span className="optional-label">Optional</span>
            <textarea
              maxLength={200}
              onChange={(event) => setPurpose(event.target.value)}
              rows="2"
              value={purpose}
            />
          </label>
        </div>
        {estimate && (
          <div className="estimate-card" role="status">
            <strong>Estimated repayment</strong>
            <div><span>Monthly EMI</span><b>{formatRupees(estimate.emi)}</b></div>
            <div><span>Total interest</span><b>{formatRupees(estimate.totalInterest)}</b></div>
            <div><span>Total payable</span><b>{formatRupees(estimate.totalPayable)}</b></div>
            <small>First due date: {formatDate(estimate.firstDueDate)}. Final terms are subject to lender review.</small>
          </div>
        )}
        {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button
            className="button button-outline"
            disabled={busy}
            onClick={calculateEstimate}
            type="button"
          >{busy && !estimate ? "Calculating..." : "Calculate estimate"}</button>
          <button className="button button-primary" disabled={busy || !estimate} type="submit">
            {busy && estimate ? "Submitting..." : "Submit application"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ScheduleDialog({ loan, onClose }) {
  return (
    <Modal
      onClose={onClose}
      subtitle={`${loan.loanNumber} · ${loan.installments.length} installments`}
      title="Repayment schedule"
    >
      <div className="table-wrap schedule-table-wrap">
        <table>
          <thead>
            <tr><th>EMI</th><th>Due date</th><th>Amount</th><th>Paid</th><th>Remaining</th><th>Status</th></tr>
          </thead>
          <tbody>
            {loan.installments.map((installment) => (
              <tr key={installment.number}>
                <td>{installment.number}</td>
                <td>{formatDate(installment.dueDate)}</td>
                <td>{formatRupees(installment.amount)}</td>
                <td>{formatRupees(installment.paidAmount)}</td>
                <td>{formatRupees(installment.remainingAmount)}</td>
                <td><span className={`status-pill ${installment.status.toLowerCase()}`}>{installment.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="dialog-actions">
        <button className="button button-primary" onClick={onClose} type="button">Close</button>
      </div>
    </Modal>
  );
}

function OriginationWorkspace({ role, token }) {
  const isBorrower = role === "BORROWER";
  const canManageProducts = role === "ORG_ADMIN";
  const sections = isBorrower ? BORROWER_SECTIONS : MANAGER_SECTIONS;
  const [section, setSection] = useState(isBorrower ? "products" : "borrowers");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [showBorrowerDialog, setShowBorrowerDialog] = useState(false);
  const [showProductDialog, setShowProductDialog] = useState(false);
  const [reviewingApplication, setReviewingApplication] = useState(null);
  const [applyingForProduct, setApplyingForProduct] = useState(null);
  const [selectedLoan, setSelectedLoan] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      try {
        const endpoint = section === "borrowers"
          ? "/borrowers"
          : section === "products"
            ? "/loan-products"
            : section === "applications"
              ? "/loan-applications"
              : "/loans";
        const result = await apiRequest(endpoint, { token, signal: controller.signal });
        const key = section === "borrowers"
          ? "borrowers"
          : section === "products"
            ? "products"
            : section === "applications"
              ? "applications"
              : "loans";
        setRecords(result[key] || []);
      } catch (requestError) {
        if (requestError.name !== "AbortError") setError(requestError.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    Promise.resolve().then(load);
    return () => controller.abort();
  }, [refreshKey, section, token]);

  function switchSection(nextSection) {
    setSection(nextSection);
    setRecords([]);
    setError("");
    setNotice("");
    setLoading(true);
  }

  function refresh() {
    setError("");
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  function borrowerCreated(borrower) {
    setRecords((current) => [borrower, ...current]);
    setShowBorrowerDialog(false);
    setNotice(`${borrower.name} was added as a borrower.`);
  }

  function productCreated(product) {
    setRecords((current) => [product, ...current]);
    setShowProductDialog(false);
    setNotice(`${product.name} is now available as a loan product.`);
  }

  async function toggleProduct(product) {
    const id = recordId(product);
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest(`/loan-products/${id}`, {
        token,
        method: "PATCH",
        body: { isActive: !product.isActive },
      });
      setRecords((current) =>
        current.map((item) => recordId(item) === id ? result.product : item)
      );
      setNotice(`${product.name} is now ${result.product.isActive ? "active" : "inactive"}.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  function applicationReviewed(updatedApplication) {
    const id = recordId(updatedApplication);
    setRecords((current) =>
      current.map((item) => recordId(item) === id
        ? {
            ...item,
            status: updatedApplication.status,
            review: updatedApplication.review,
            rejectionReason: updatedApplication.rejectionReason,
          }
        : item)
    );
    setReviewingApplication(null);
    setNotice(
      updatedApplication.status === "RECOMMENDED"
        ? "Application recommended. It can now be approved to create a loan."
        : "Application rejected."
    );
  }

  async function approveApplication(application) {
    const id = recordId(application);
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/loans", {
        token,
        method: "POST",
        body: { applicationId: id },
      });
      setRecords((current) =>
        current.map((item) => recordId(item) === id ? { ...item, status: "APPROVED" } : item)
      );
      setNotice(`Loan ${result.loan.loanNumber} was created with an EMI schedule.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  async function openSchedule(loan) {
    const id = recordId(loan);
    setBusyId(id);
    setError("");
    try {
      const result = await apiRequest(`/loans/${id}/emis`, { token });
      setSelectedLoan({ ...loan, installments: result.emis || [] });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  }

  function applicationCreated() {
    setApplyingForProduct(null);
    setSection("applications");
    setRecords([]);
    setLoading(true);
    setNotice("Application submitted. You can follow its progress here.");
  }

  const sectionTitle = sections.find((item) => item.id === section)?.label || "Loan origination";
  const listError = error && !records.length;

  return (
    <>
      <div className="origination-toolbar">
        <div aria-label="Loan origination sections" className="origination-tabs" role="tablist">
          {sections.map((item) => (
            <button
              aria-selected={section === item.id}
              className={`origination-tab ${section === item.id ? "selected" : ""}`}
              key={item.id}
              onClick={() => switchSection(item.id)}
              role="tab"
              type="button"
            >{item.label}</button>
          ))}
        </div>
        <div className="origination-toolbar-actions">
          <button className="button button-outline" disabled={loading} onClick={refresh} type="button">
            <span className={loading ? "refresh-glyph rotating" : "refresh-glyph"}>↻</span>
            Refresh
          </button>
          {section === "borrowers" && (
            <button className="button button-primary" onClick={() => setShowBorrowerDialog(true)} type="button">
              <span aria-hidden="true">+</span> Add borrower
            </button>
          )}
          {section === "products" && canManageProducts && (
            <button className="button button-primary" onClick={() => setShowProductDialog(true)} type="button">
              <span aria-hidden="true">+</span> New product
            </button>
          )}
        </div>
      </div>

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

      <section className="data-panel origination-panel">
        <div className="panel-heading">
          <div>
            <h2>{sectionTitle}</h2>
            <p>
              {section === "borrowers" && "Borrower profiles and verification details for your organization."}
              {section === "products" && (isBorrower
                ? "Choose an active loan product and review an estimate before applying."
                : "Configure the terms borrowers can apply for.")}
              {section === "applications" && (isBorrower
                ? "Track the status of applications submitted to your lender."
                : "Review applications, recommend eligible requests, and create approved loans.")}
              {section === "loans" && "View active loans and their repayment schedules."}
            </p>
          </div>
          <span className="result-count">
            {loading && !records.length ? "Loading..." : `${records.length} record${records.length === 1 ? "" : "s"}`}
          </span>
        </div>

        {loading && !records.length ? (
          <div className="origination-state"><span className="spinner" /> Loading {sectionTitle.toLowerCase()}...</div>
        ) : listError ? (
          <div className="origination-state">Unable to load {sectionTitle.toLowerCase()}. Try refreshing.</div>
        ) : section === "borrowers" ? (
          records.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Borrower</th><th>Phone</th><th>Occupation</th><th>Monthly income</th><th>PAN</th><th>Bank account</th><th>Added</th></tr>
                </thead>
                <tbody>
                  {records.map((borrower) => (
                    <tr key={recordId(borrower)}>
                      <td><strong>{borrower.name}</strong><small className="cell-subline">{borrower.email || "No email"}</small></td>
                      <td>{borrower.phone}</td>
                      <td>{borrower.occupation}</td>
                      <td>{formatRupees(borrower.monthlyIncome)}</td>
                      <td>{borrower.pan}</td>
                      <td>{borrower.bank?.bankName}<small className="cell-subline">{borrower.bank?.accountNumber}</small></td>
                      <td>{formatDate(borrower.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="origination-state">No borrowers yet. Add a borrower to get started.</div>
        ) : section === "products" ? (
          records.length ? (
            <div className="loan-product-grid">
              {records.map((product) => (
                <article className="loan-product-card" key={recordId(product)}>
                  <div className="loan-product-card-top">
                    <div>
                      <h3>{product.name}</h3>
                      <span className={`staff-status ${product.isActive ? "is-active" : "is-inactive"}`}>
                        {product.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <strong>{product.annualInterestRate}%<small> annual</small></strong>
                  </div>
                  {product.description && <p className="loan-product-description">{product.description}</p>}
                  <div className="loan-product-details">
                    <span>Amount<b>{formatRupees(product.minAmount)} – {formatRupees(product.maxAmount)}</b></span>
                    <span>Tenure<b>{product.minTenureMonths} – {product.maxTenureMonths} months</b></span>
                    <span>Interest<b>{product.interestType === "FLAT" ? "Flat" : "Reducing balance"}</b></span>
                    <span>Late penalty<b>{product.latePenalty?.mode === "PERCENT_OF_EMI"
                      ? `${product.latePenalty.value}% of EMI`
                      : formatRupees(product.latePenalty?.value || 0)}</b></span>
                  </div>
                  {isBorrower ? (
                    <button
                      className="button button-primary loan-product-apply"
                      onClick={() => setApplyingForProduct(product)}
                      type="button"
                    >Apply for this product</button>
                  ) : canManageProducts && (
                    <button
                      className={`button ${product.isActive ? "button-quiet" : "button-outline"} loan-product-toggle`}
                      disabled={busyId === recordId(product)}
                      onClick={() => toggleProduct(product)}
                      type="button"
                    >
                      {busyId === recordId(product)
                        ? "Saving..."
                        : product.isActive
                          ? "Deactivate product"
                          : "Reactivate product"}
                    </button>
                  )}
                </article>
              ))}
            </div>
          ) : <div className="origination-state">No loan products yet.</div>
        ) : section === "applications" ? (
          records.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {!isBorrower && <th>Borrower</th>}
                    <th>Product</th><th>Requested</th><th>Tenure</th><th>Purpose</th><th>Applied</th><th>Status</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((application) => (
                    <tr key={recordId(application)}>
                      {!isBorrower && (
                        <td><strong>{borrowerName(application)}</strong><small className="cell-subline">{borrowerPhone(application)}</small></td>
                      )}
                      <td>{productName(application)}</td>
                      <td>{formatRupees(application.requestedAmount)}</td>
                      <td>{application.tenureMonths} months</td>
                      <td>{application.purpose || "—"}</td>
                      <td>{formatDate(application.createdAt)}</td>
                      <td>
                        <span className={`status-pill ${application.status.toLowerCase()}`}>
                          {application.status}
                        </span>
                        {application.rejectionReason && <small className="cell-subline">{application.rejectionReason}</small>}
                      </td>
                      <td>
                        {isBorrower ? (
                          application.status === "APPLIED" ? "Under review" : application.review?.note || "—"
                        ) : application.status === "APPLIED" ? (
                          <button className="button button-small" onClick={() => setReviewingApplication(application)} type="button">Review</button>
                        ) : application.status === "RECOMMENDED" ? (
                          <button
                            className="button button-small"
                            disabled={busyId === recordId(application)}
                            onClick={() => approveApplication(application)}
                            type="button"
                          >{busyId === recordId(application) ? "Creating..." : "Approve & create loan"}</button>
                        ) : application.status === "APPROVED" ? "Loan created" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="origination-state">No applications to show.</div>
        ) : records.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Loan number</th><th>EMI amount</th><th>First due date</th><th>Status</th><th>Schedule</th></tr>
              </thead>
              <tbody>
                {records.map((loan) => (
                  <tr key={recordId(loan)}>
                    <td><strong>{loan.loanNumber}</strong></td>
                    <td>{formatRupees(loan.emiAmount)}</td>
                    <td>{formatDate(loan.firstDueDate)}</td>
                    <td><span className={`status-pill ${loan.status.toLowerCase()}`}>{loan.status}</span></td>
                    <td>
                      <button
                        className="button button-small"
                        disabled={busyId === recordId(loan)}
                        onClick={() => openSchedule(loan)}
                        type="button"
                      >{busyId === recordId(loan) ? "Loading..." : "View schedule"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="origination-state">No loans yet. Approved applications will appear here.</div>}
      </section>

      <p className="origination-privacy-note">
        {section === "borrowers"
          ? "Sensitive identity and bank details are only shown in masked form after registration."
          : isBorrower
            ? "Estimates are indicative. The lender confirms final terms during review."
            : "Loan approvals generate a repayment schedule using your organization's EMI due day."}
      </p>

      {showBorrowerDialog && (
        <BorrowerDialog
          onClose={() => setShowBorrowerDialog(false)}
          onCreated={borrowerCreated}
          token={token}
        />
      )}
      {showProductDialog && (
        <ProductDialog
          onClose={() => setShowProductDialog(false)}
          onCreated={productCreated}
          token={token}
        />
      )}
      {reviewingApplication && (
        <ReviewDialog
          application={reviewingApplication}
          onClose={() => setReviewingApplication(null)}
          onReviewed={applicationReviewed}
          token={token}
        />
      )}
      {applyingForProduct && (
        <ApplyDialog
          onApplied={applicationCreated}
          onClose={() => setApplyingForProduct(null)}
          product={applyingForProduct}
          token={token}
        />
      )}
      {selectedLoan && <ScheduleDialog loan={selectedLoan} onClose={() => setSelectedLoan(null)} />}
    </>
  );
}

export default OriginationWorkspace;
