import { useState } from "react";
import { apiRequest } from "./api.js";

const CURRENT_YEAR = new Date().getFullYear();

const INITIAL_FORM = {
  name: "",
  type: "NBFC",
  registrationNumber: "",
  email: "",
  phone: "",
  address: { line1: "", city: "", state: "", pincode: "" },
  authorizedRepresentative: { name: "", designation: "", phone: "" },
  admin: { name: "", phone: "", email: "" },
};

function RegistrationBrand() {
  return (
    <div className="registration-brand">
      <span className="brand-mark">L</span>
      <span>lendwise<small>LENDER ONBOARDING</small></span>
    </div>
  );
}

function OrganizationRegistration({ onBack }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState("");

  function updateRoot(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateGroup(group, field, value) {
    setForm((current) => ({
      ...current,
      [group]: { ...current[group], [field]: value },
    }));
  }

  function updatePhone(group, field, value) {
    updateGroup(group, field, value.replace(/\D/g, "").slice(0, 10));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        registrationNumber: form.registrationNumber.trim(),
        email: form.email.trim().toLowerCase(),
        address: Object.fromEntries(
          Object.entries(form.address).map(([key, value]) => [key, value.trim()])
        ),
        authorizedRepresentative: {
          ...form.authorizedRepresentative,
          name: form.authorizedRepresentative.name.trim(),
          designation: form.authorizedRepresentative.designation.trim(),
        },
        admin: {
          ...form.admin,
          name: form.admin.name.trim(),
          ...(form.admin.email.trim()
            ? { email: form.admin.email.trim().toLowerCase() }
            : { email: undefined }),
        },
      };
      const result = await apiRequest("/organizations/register", {
        method: "POST",
        body: payload,
      });
      setSubmittedId(result.organizationId);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (submittedId) {
    return (
      <main className="onboarding-page">
        <div className="onboarding-topbar">
          <RegistrationBrand />
          <button className="text-button" onClick={onBack} type="button">Back to sign in</button>
        </div>
        <section className="registration-success">
          <span className="success-check">✓</span>
          <span className="eyebrow">APPLICATION RECEIVED</span>
          <h1>Your organization is in review.</h1>
          <p>
            We received your registration. A platform administrator must approve it
            before the organization admin can sign in.
          </p>
          <div className="application-reference">
            <span>Application reference</span>
            <strong>{submittedId}</strong>
          </div>
          <button className="button button-primary" onClick={onBack} type="button">
            Return to sign in
          </button>
        </section>
        <footer className="login-footer">
          <span>© {CURRENT_YEAR} Lendwise</span>
          <span>Simple, thoughtful loan operations</span>
        </footer>
      </main>
    );
  }

  return (
    <main className="onboarding-page">
      <div className="onboarding-topbar">
        <RegistrationBrand />
        <button className="text-button" onClick={onBack} type="button">Already registered? Sign in</button>
      </div>
      <header className="registration-heading">
        <span className="eyebrow">LENDER ONBOARDING</span>
        <h1>Register your organization</h1>
        <p>Share your organization and admin details to apply for a Lendwise workspace.</p>
      </header>

      <form className="registration-form" onSubmit={submit}>
        <section className="registration-section">
          <div className="registration-section-heading">
            <span className="section-number">01</span>
            <div><h2>Organization details</h2><p>Information used to review your lender profile.</p></div>
          </div>
          <div className="registration-fields">
            <label className="field-label">
              Organization name
              <input
                autoComplete="organization"
                minLength={2}
                onChange={(event) => updateRoot("name", event.target.value)}
                required
                value={form.name}
              />
            </label>
            <label className="field-label">
              Organization type
              <select onChange={(event) => updateRoot("type", event.target.value)} value={form.type}>
                <option value="NBFC">NBFC</option>
                <option value="COOPERATIVE_SOCIETY">Cooperative society</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="field-label">
              Registration number
              <input
                minLength={3}
                onChange={(event) => updateRoot("registrationNumber", event.target.value)}
                required
                value={form.registrationNumber}
              />
            </label>
            <label className="field-label">
              Organization email
              <input
                autoComplete="email"
                onChange={(event) => updateRoot("email", event.target.value)}
                required
                type="email"
                value={form.email}
              />
            </label>
            <label className="field-label">
              Organization phone
              <span className="phone-input">
                <span>+91</span>
                <input
                  autoComplete="tel"
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(event) => updateRoot("phone", event.target.value.replace(/\D/g, "").slice(0, 10))}
                  required
                  value={form.phone}
                />
              </span>
            </label>
            <label className="field-label">
              Registered address
              <input
                autoComplete="street-address"
                minLength={2}
                onChange={(event) => updateGroup("address", "line1", event.target.value)}
                required
                value={form.address.line1}
              />
            </label>
            <label className="field-label">
              City
              <input
                autoComplete="address-level2"
                minLength={2}
                onChange={(event) => updateGroup("address", "city", event.target.value)}
                required
                value={form.address.city}
              />
            </label>
            <label className="field-label">
              State
              <input
                autoComplete="address-level1"
                minLength={2}
                onChange={(event) => updateGroup("address", "state", event.target.value)}
                required
                value={form.address.state}
              />
            </label>
            <label className="field-label">
              PIN code
              <input
                autoComplete="postal-code"
                inputMode="numeric"
                maxLength={6}
                minLength={6}
                onChange={(event) => updateGroup("address", "pincode", event.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                value={form.address.pincode}
              />
            </label>
          </div>
        </section>

        <section className="registration-section">
          <div className="registration-section-heading">
            <span className="section-number">02</span>
            <div><h2>Authorized representative</h2><p>Primary contact for this application.</p></div>
          </div>
          <div className="registration-fields">
            <label className="field-label">
              Full name
              <input
                autoComplete="name"
                minLength={2}
                onChange={(event) => updateGroup("authorizedRepresentative", "name", event.target.value)}
                required
                value={form.authorizedRepresentative.name}
              />
            </label>
            <label className="field-label">
              Designation
              <input
                minLength={2}
                onChange={(event) => updateGroup("authorizedRepresentative", "designation", event.target.value)}
                required
                value={form.authorizedRepresentative.designation}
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
                  onChange={(event) => updatePhone("authorizedRepresentative", "phone", event.target.value)}
                  required
                  value={form.authorizedRepresentative.phone}
                />
              </span>
            </label>
          </div>
        </section>

        <section className="registration-section">
          <div className="registration-section-heading">
            <span className="section-number">03</span>
            <div><h2>Organization admin</h2><p>This person can sign in after your application is approved.</p></div>
          </div>
          <div className="registration-fields">
            <label className="field-label">
              Admin full name
              <input
                autoComplete="name"
                minLength={2}
                onChange={(event) => updateGroup("admin", "name", event.target.value)}
                required
                value={form.admin.name}
              />
            </label>
            <label className="field-label">
              Admin mobile number
              <span className="phone-input">
                <span>+91</span>
                <input
                  autoComplete="tel"
                  inputMode="numeric"
                  maxLength={10}
                  onChange={(event) => updatePhone("admin", "phone", event.target.value)}
                  required
                  value={form.admin.phone}
                />
              </span>
            </label>
            <label className="field-label">
              Admin email <span className="optional-label">Optional</span>
              <input
                autoComplete="email"
                onChange={(event) => updateGroup("admin", "email", event.target.value)}
                type="email"
                value={form.admin.email}
              />
            </label>
          </div>
        </section>

        {error && <p className="inline-alert error-alert" role="alert">{error}</p>}
        <div className="registration-submit-row">
          <p>Submitting creates a pending application; it does not create a login yet.</p>
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? "Submitting..." : "Submit application"}
            {!busy && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </form>
      <footer className="login-footer">
        <span>© {CURRENT_YEAR} Lendwise</span>
        <span>Simple, thoughtful loan operations</span>
      </footer>
    </main>
  );
}

export default OrganizationRegistration;
