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

    if (field.type === 'file') {
      if (field.required && (!raw || !raw.dataUrl)) {
        errors[key] = `Upload a file for ${field.label}.`;
      }
      continue;
    }

    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!value) {
      if (field.required) errors[key] = `${field.label} is required.`;
      continue;
    }

    const rules = field.validationRules ?? {};
    if (field.type === 'email' && !emailPattern.test(value)) {
      errors[key] = 'Enter a valid email address.';
    } else if (field.type === 'phone') {
      const digits = value.replace(/\D/g, '').length;
      if (!phonePattern.test(value) || digits < 7 || digits > 15) {
        errors[key] = 'Enter a valid phone number (7 to 15 digits).';
      }
    } else if (field.type === 'number') {
      const num = Number(value);
      if (!Number.isFinite(num)) {
        errors[key] = 'Enter a valid number.';
      } else if (rules.min !== undefined && rules.min !== '' && num < Number(rules.min)) {
        errors[key] = `${field.label} must be at least ${rules.min}.`;
      } else if (rules.max !== undefined && rules.max !== '' && num > Number(rules.max)) {
        errors[key] = `${field.label} must be at most ${rules.max}.`;
      }
    } else if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      errors[key] = 'Choose a valid date.';
    } else if ((field.type === 'short_text' || field.type === 'long_text')) {
      if (rules.minLength !== undefined && rules.minLength !== '' && value.length < Number(rules.minLength)) {
        errors[key] = `${field.label} must be at least ${rules.minLength} characters.`;
      } else if (rules.maxLength !== undefined && rules.maxLength !== '' && value.length > Number(rules.maxLength)) {
        errors[key] = `${field.label} must be at most ${rules.maxLength} characters.`;
      }
    }
  }

  return errors;
}

export function DynamicRegistrationForm({
  fields = [],
  ticketSummary = null,
  previewMode = false,
  onSubmit,
  pending = false,
  submitLabel = 'Complete registration',
  serverErrors = {},
}) {
  const categories = ticketSummary?.categories ?? [];
  const availability = ticketSummary?.availability ?? null;
  const firstAvailable = categories.find((item) => !item.soldOut)?.id ?? '';

  const [selectedTicketId, setSelectedTicketId] = useState(firstAvailable);
  const [values, setValues] = useState({});
  const [clientErrors, setClientErrors] = useState({});
  const [previewNotice, setPreviewNotice] = useState('');

  const effectiveTicketId = categories.some((item) => item.id === selectedTicketId && !item.soldOut)
    ? selectedTicketId
    : firstAvailable;

  const errors = { ...clientErrors, ...serverErrors };
  const blockedState = availability && !availability.canRegister ? availability.registrationState : null;

  const blockedMessage = blockedState === 'not_started'
    ? 'Registrations have not opened yet.'
    : blockedState === 'ended'
      ? 'The registration window has ended.'
      : blockedState === 'sold_out'
        ? 'All tickets are sold out.'
        : blockedState === 'closed'
          ? 'Registrations are closed by the organizer.'
          : blockedState === 'cancelled'
            ? 'This event has been cancelled.'
            : null;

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
    if (blockedMessage) return;

    const validationErrors = validateResponsesClient(fields, values);
    if (categories.length > 0 && !effectiveTicketId) {
      validationErrors._ticket = 'Select an available ticket category.';
    }
    if (Object.keys(validationErrors).length) {
      setClientErrors(validationErrors);
      return;
    }
    setClientErrors({});
    if (previewMode) {
      setPreviewNotice('All fields validated (preview mode).');
      return;
    }
    onSubmit?.({ ticketCategoryId: effectiveTicketId || null, responses: values });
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
      {blockedMessage && <p className="form-alert mt-3" role="status">{blockedMessage}</p>}
      {previewNotice && <p className="event-notice mt-3" role="status">{previewNotice}</p>}

      <form className="auth-form mt-4" noValidate onSubmit={handleSubmit}>
        {categories.length > 0 && (
          <fieldset className="min-w-0 border-0 p-0 m-0" disabled={Boolean(blockedMessage)}>
            <legend className="field-label">Select ticket category</legend>
            <div className="grid gap-2 mt-2">
              {categories.map((category) => (
                <label
                  key={category.id}
                  className="builder-item-box flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="radio"
                      name="ticketCategoryId"
                      value={category.id}
                      disabled={category.soldOut || Boolean(blockedMessage)}
                      checked={effectiveTicketId === category.id}
                      onChange={() => setSelectedTicketId(category.id)}
                    />
                    <span>{category.name} · Free</span>
                  </span>
                  <span className={`event-status ${category.soldOut ? 'event-status-closed' : 'event-status-published'}`}>
                    {category.soldOut ? 'Sold out' : `${category.remaining} left`}
                  </span>
                </label>
              ))}
            </div>
            {errors._ticket && <p className="field-help field-error">{errors._ticket}</p>}
          </fieldset>
        )}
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

          if (field.type === 'file') {
            return (
              <div key={key}>
                <label className="field-label" htmlFor={inputId}>
                  {field.label}
                  {!field.required && <span className="field-optional">Optional</span>}
                </label>
                <input
                  id={inputId}
                  type="file"
                  className="field-control form-input"
                  aria-invalid={error ? true : undefined}
                  onChange={(change) => {
                    const file = change.target.files?.[0];
                    if (!file) {
                      setValue(key, null);
                      return;
                    }
                    if (file.size > 500 * 1024) {
                      setClientErrors((current) => ({ ...current, [key]: 'File must be under 500 KB.' }));
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      setValue(key, {
                        name: file.name,
                        type: file.type,
                        size: file.size,
                        dataUrl: String(reader.result || ''),
                      });
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                {values[key]?.name && <p className="field-help">Selected: {values[key].name}</p>}
                {error && <p className="field-help field-error">{error}</p>}
              </div>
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

        <button className="primary-button mt-2" type="submit" disabled={pending || Boolean(blockedMessage)}>
          {blockedMessage ? 'Registration unavailable' : (pending ? 'Submitting…' : submitLabel)}
        </button>
      </form>
    </div>
  );
}
