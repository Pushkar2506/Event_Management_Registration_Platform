import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authRequest } from './auth.js';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';

const logoTypes = ['image/jpeg', 'image/png', 'image/webp'];

function Field({ name, label, error, hint, optional, multiline, action, ...props }) {
  const Input = multiline ? 'textarea' : 'input';

  return (
    <div>
      <label className="field-label" htmlFor={name}>
        {label}
        {optional && <span className="field-optional">Optional</span>}
      </label>
      <div className="field-control">
        <Input
          className={action ? 'form-input form-input-with-action' : 'form-input'}
          name={name}
          id={name}
          required={!optional}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${name}-help` : undefined}
          {...props}
        />
        {action}
      </div>
      {(error || hint) && (
        <p className={error ? 'field-help field-error' : 'field-help'} id={`${name}-help`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function AuthPage({ signup = false, onAuthenticated }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const fields = error?.fields ?? {};

  async function submit(event) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const values = new FormData(form);
    const phone = values.get('phone')?.trim();
    const logo = values.get('logo');
    const fieldErrors = {};

    if (signup) {
      const digits = phone.replace(/\D/g, '').length;
      if (!/^\+?[0-9().\s-]+$/.test(phone) || digits < 7 || digits > 15) {
        fieldErrors.phone = 'Enter a phone number with 7 to 15 digits.';
      }
      if (logo?.name && (!logoTypes.includes(logo.type) || logo.size > 2 * 1024 * 1024)) {
        fieldErrors.logo = 'Choose a JPG, PNG, or WebP image up to 2 MB.';
      }
      if (!logo?.name) values.delete('logo');
    }

    if (Object.keys(fieldErrors).length) {
      setError({ message: 'Check the highlighted fields.', fields: fieldErrors });
      form.elements.namedItem(Object.keys(fieldErrors)[0])?.focus();
      return;
    }

    setPending(true);
    setError(null);

    try {
      const { organization } = await authRequest(signup ? '/signup' : '/login', signup
        ? { method: 'POST', body: values }
        : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(Object.fromEntries(values)),
        });
      onAuthenticated(organization);
    } catch (failure) {
      setError(failure);
      const firstField = Object.keys(failure.fields ?? {})[0];
      if (firstField) form.elements.namedItem(firstField)?.focus();
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-shell">
      <header className="auth-scene">
        <Link to="/" aria-label="EventFlow home">
          <WorkspaceBrand />
        </Link>
        <p className="auth-scene-title">Your event workspace</p>
      </header>

      <section className="auth-panel" aria-labelledby="auth-heading">
        <div className="auth-content">
          <nav className="auth-switch" aria-label="Organization account">
            <Link to="/login" aria-current={signup ? undefined : 'page'}>Sign in</Link>
            <Link to="/signup" aria-current={signup ? 'page' : undefined}>Create an account</Link>
          </nav>
          <h1 className="display-title auth-heading" id="auth-heading">
            {signup ? 'Create your organization account' : 'Sign in to your workspace'}
          </h1>

          <form className="auth-form" onSubmit={submit} aria-busy={pending}>
            {error && <p className="form-alert" role="alert">{error.message}</p>}
            {signup && <Field name="name" label="Organization name" autoComplete="organization" minLength={2} maxLength={120} error={fields.name} />}
            <div className="auth-contact-fields">
              <Field name="email" label="Email address" type="email" autoComplete={signup ? 'email' : 'username'} maxLength={254} error={fields.email} />
              {signup && <Field name="phone" label="Phone number" type="tel" autoComplete="tel" maxLength={32} error={fields.phone} />}
            </div>
            <Field
              name="password"
              label="Password"
              type={passwordVisible ? 'text' : 'password'}
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={signup ? 12 : undefined}
              maxLength={128}
              hint={signup ? 'Use at least 12 characters.' : undefined}
              error={fields.password}
              action={
                <button
                  type="button"
                  className="field-action"
                  aria-controls="password"
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  {passwordVisible ? 'Hide' : 'Show'}
                </button>
              }
            />
            {signup && (
              <>
                <Field name="description" label="Organization description" rows={3} maxLength={1000} multiline error={fields.description} />
                <Field
                  name="logo"
                  label="Organization logo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hint="JPG, PNG, or WebP up to 2 MB."
                  error={fields.logo}
                  optional
                />
              </>
            )}
            <button className="primary-button auth-submit" disabled={pending} type="submit">
              {signup ? (pending ? 'Creating account…' : 'Create account') : (pending ? 'Signing in…' : 'Sign in')}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
