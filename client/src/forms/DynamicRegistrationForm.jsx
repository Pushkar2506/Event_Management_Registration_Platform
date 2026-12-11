import { useState } from 'react';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9().\s-]+$/;

export function validateResponsesClient(fields, values) {
  const errors = {};

  for (const field of fields) {
    const key = field.fieldKey;
    const raw = values[key];

    if (field.type === 'checkbox') {
      const options = Array.isArray(field.options) ? field.options : [];
      if (options.length > 0) {
        const selected = Array.isArray(raw) ? raw : [];
        if (field.required && selected.length === 0) {
          errors[key] = `Select at least one option for ${field.label}.`;
        }
      } else if (field.required && !raw) {
        errors[key] = `${field.label} is required.`;
      }
      continue;
    }

    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      if (field.required) errors[key] = `${field.label} is required.`;
      continue;
    }

    if (field.type === 'email' && !emailPattern.test(value)) {
      errors[key] = 'Enter a valid email address.';
    } else if (field.type === 'phone') {
      const digits = value.replace(/\D/g, '').length;
      if (!phonePattern.test(value) || digits < 7 || digits > 15) {
        errors[key] = 'Enter a valid phone number (7 to 15 digits).';
      }
    } else if (field.type === 'number' && !Number.isFinite(Number(value))) {
      errors[key] = 'Enter a valid number.';
    } else if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      errors[key] = 'Choose a valid date.';
    }
  }

  return errors;
}

export function DynamicRegistrationForm({
  fields = [],
  previewMode = false,
  onSubmit,
  pending = false,
  submitLabel = 'Complete registration',
  serverErrors = {},
}) {
  const [values, setValues] = useState({});
  const [clientErrors, setClientErrors] = useState({});
  const [previewNotice, setPreviewNotice] = useState('');

  const errors = { ...clientErrors, ...serverErrors };

  function setValue(key, next) {
    setPreviewNotice('');
    setValues((current) => ({ ...current, [key]: next }));
    if (clientErrors[key]) {
      setClientErrors((current) => {
        const copy = { ...current };
        delete copy[key];
        return copy;
      });
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    setPreviewNotice('');
    const validationErrors = validateResponsesClient(fields, values);
    if (Object.keys(validationErrors).length) {
      setClientErrors(validationErrors);
      return;
    }
    setClientErrors({});
    if (previewMode) {
      setPreviewNotice('All fields validated (preview mode).');
      return;
    }
    onSubmit?.(values);
  }

  if (!fields.length) {
    return (
      <div className="lp-card">
        <h2 className="lp-section-title">Registration</h2>
        <p className="lp-item-desc mt-2">No registration fields configured yet.</p>
      </div>
    );
  }

  return (
    <div className="lp-card">
      <h2 className="lp-section-title">Register for this event</h2>
      {previewNotice && <p className="event-notice mt-3" role="status">{previewNotice}</p>}

      <form className="auth-form mt-4" noValidate onSubmit={handleSubmit}>
        {fields.map((field) => {
          const key = field.fieldKey;
          const error = errors[key];
          const inputId = `reg-field-${key}`;

          if (field.type === 'long_text') {
            return (
              <div key={key}>
                <label className="field-label" htmlFor={inputId}>
                  {field.label}
                  {!field.required && <span className="field-optional">Optional</span>}
                </label>
                <textarea
                  id={inputId}
                  rows={3}
                  className="field-control form-input"
                  value={values[key] ?? ''}
                  aria-invalid={error ? true : undefined}
                  onChange={(change) => setValue(key, change.target.value)}
                />
                {error && <p className="field-help field-error">{error}</p>}
              </div>
            );
          }

          if (field.type === 'dropdown') {
            return (
              <div key={key}>
                <label className="field-label" htmlFor={inputId}>
                  {field.label}
                  {!field.required && <span className="field-optional">Optional</span>}
                </label>
                <select
                  id={inputId}
                  className="field-control form-input"
                  value={values[key] ?? ''}
                  aria-invalid={error ? true : undefined}
                  onChange={(change) => setValue(key, change.target.value)}
                >
                  <option value="">Select an option…</option>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
                {error && <p className="field-help field-error">{error}</p>}
              </div>
            );
          }

          if (field.type === 'radio') {
            return (
              <fieldset key={key} className="min-w-0 border-0 p-0 m-0">
                <legend className="field-label">
                  {field.label}
                  {!field.required && <span className="field-optional">Optional</span>}
                </legend>
                <div className="grid gap-2 mt-2">
                  {(field.options ?? []).map((option) => (
                    <label key={option} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="radio"
                        name={inputId}
                        value={option}
                        checked={values[key] === option}
                        onChange={() => setValue(key, option)}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
                {error && <p className="field-help field-error">{error}</p>}
              </fieldset>
            );
          }

          if (field.type === 'checkbox') {
            const options = Array.isArray(field.options) ? field.options : [];
            if (options.length === 0) {
              return (
                <div key={key}>
                  <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(values[key])}
                      onChange={(change) => setValue(key, change.target.checked)}
                    />
                    <span>{field.label}</span>
                  </label>
                  {error && <p className="field-help field-error">{error}</p>}
                </div>
              );
            }
            const selected = Array.isArray(values[key]) ? values[key] : [];
            return (
              <fieldset key={key} className="min-w-0 border-0 p-0 m-0">
                <legend className="field-label">
                  {field.label}
                  {!field.required && <span className="field-optional">Optional</span>}
                </legend>
                <div className="grid gap-2 mt-2">
                  {options.map((option) => {
                    const checked = selected.includes(option);
                    return (
                      <label key={option} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? selected.filter((item) => item !== option)
                              : [...selected, option];
                            setValue(key, next);
                          }}
                        />
                        <span>{option}</span>
                      </label>
                    );
                  })}
                </div>
                {error && <p className="field-help field-error">{error}</p>}
              </fieldset>
            );
          }

          const htmlType = field.type === 'email'
            ? 'email'
            : field.type === 'phone'
              ? 'tel'
              : field.type === 'number'
                ? 'number'
                : field.type === 'date'
                  ? 'date'
                  : 'text';

          return (
            <div key={key}>
              <label className="field-label" htmlFor={inputId}>
                {field.label}
                {!field.required && <span className="field-optional">Optional</span>}
              </label>
              <input
                id={inputId}
                type={htmlType}
                className="field-control form-input"
                value={values[key] ?? ''}
                aria-invalid={error ? true : undefined}
                onChange={(change) => setValue(key, change.target.value)}
              />
              {error && <p className="field-help field-error">{error}</p>}
            </div>
          );
        })}

        <button className="primary-button mt-2" type="submit" disabled={pending}>
          {pending ? 'Submitting…' : submitLabel}
        </button>
      </form>
    </div>
  );
}
