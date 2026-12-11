import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { DynamicRegistrationForm } from './DynamicRegistrationForm.jsx';

const FIELD_TYPE_OPTIONS = [
  { value: 'short_text', label: 'Short text' },
  { value: 'long_text', label: 'Long text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'number', label: 'Number' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'date', label: 'Date' },
  { value: 'file', label: 'File upload' },
];

const OPTION_TYPES = new Set(['dropdown', 'radio', 'checkbox']);

const PRESETS = [
  { label: 'Full Name', fieldKey: 'full_name', type: 'short_text', required: true, options: [] },
  { label: 'Email', fieldKey: 'email', type: 'email', required: true, options: [] },
  { label: 'Phone', fieldKey: 'phone', type: 'phone', required: true, options: [] },
  { label: 'College/University', fieldKey: 'college_university', type: 'short_text', required: false, options: [] },
  { label: 'Course/Branch', fieldKey: 'course_branch', type: 'short_text', required: false, options: [] },
  { label: 'Year of Study', fieldKey: 'year_of_study', type: 'dropdown', required: false, options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'] },
  { label: 'Company', fieldKey: 'company', type: 'short_text', required: false, options: [] },
  { label: 'Designation', fieldKey: 'designation', type: 'short_text', required: false, options: [] },
  { label: 'Age', fieldKey: 'age', type: 'number', required: false, options: [] },
  { label: 'Gender', fieldKey: 'gender', type: 'radio', required: false, options: ['Female', 'Male', 'Non-binary', 'Prefer not to say'] },
  { label: 'Address', fieldKey: 'address', type: 'long_text', required: false, options: [] },
];

function makeUniqueKey(base, fields) {
  const clean = base.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
  const existing = new Set(fields.map((field) => field.fieldKey));
  if (!existing.has(clean)) return clean;
  let suffix = 2;
  while (existing.has(`${clean}_${suffix}`)) suffix += 1;
  return `${clean}_${suffix}`;
}

export function FormBuilder({ onUnauthorized }) {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [fields, setFields] = useState([]);
  const [mobilePane, setMobilePane] = useState('editor');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    apiRequest(`/api/events/${id}/form-fields`, { signal: request.signal })
      .then(({ event, fields: loadedFields }) => {
        setState({ status: 'ready', event });
        setFields(loadedFields);
      })
      .catch((error) => {
        if (request.signal.aborted) return;
        if (error.status === 401) onUnauthorized();
        else setState({ status: 'error', message: error.message });
      });
    return () => request.abort();
  }, [id, attempt, onUnauthorized]);

  if (state.status === 'loading') {
    return (
      <main className="dashboard-container builder-page">
        <p className="event-placeholder" role="status">Loading registration form builder…</p>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="dashboard-container builder-page">
        <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
        <div className="event-placeholder mt-4">
          <p role="alert">{state.message}</p>
          <button
            type="button"
            className="quiet-button mt-3"
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { event } = state;

  function addPreset(preset) {
    setSaveNotice('');
    setFields((current) => [
      ...current,
      {
        ...preset,
        fieldKey: makeUniqueKey(preset.fieldKey, current),
        options: [...preset.options],
      },
    ]);
  }

  function addCustomField() {
    setSaveNotice('');
    setFields((current) => [
      ...current,
      {
        label: `Custom Field ${current.length + 1}`,
        fieldKey: makeUniqueKey(`custom_field_${current.length + 1}`, current),
        type: 'short_text',
        required: false,
        options: [],
      },
    ]);
  }

  function updateField(index, patch) {
    setSaveNotice('');
    setFields((current) => current.map((field, idx) => {
      if (idx !== index) return field;
      const updated = { ...field, ...patch };
      if ((patch.type === 'dropdown' || patch.type === 'radio') && (!updated.options || updated.options.length === 0)) {
        updated.options = ['Option 1', 'Option 2'];
      }
      return updated;
    }));
  }

  function moveField(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    setSaveNotice('');
    const next = [...fields];
    [next[index], next[target]] = [next[target], next[index]];
    setFields(next);
  }

  function removeField(index) {
    setSaveNotice('');
    setFields((current) => current.filter((_, idx) => idx !== index));
  }

  async function saveForm() {
    if (saving) return;
    setSaving(true);
    setSaveNotice('');
    setSaveError('');

    try {
      const { fields: savedFields } = await apiRequest(`/api/events/${event.id}/form-fields`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      });
      setFields(savedFields);
      setSaveNotice('Registration form saved.');
    } catch (failure) {
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      setSaveError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="dashboard-container builder-page">
      <div className="builder-toolbar">
        <div>
          <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
          <h1 className="display-title text-3xl mt-1">Registration form builder</h1>
          <p className="field-help">
            {event.title} · <Link className="text-link" to={`/events/${event.id}/builder`}>Landing page</Link> ·{' '}
            <Link className="text-link" to={`/events/${event.id}/tickets`}>Tickets & capacity</Link>
          </p>
        </div>

        <div className="builder-toolbar-actions">
          <button type="button" className="quiet-button" onClick={addCustomField}>
            + Add custom field
          </button>
          <button type="button" className="primary-button" onClick={saveForm} disabled={saving}>
            {saving ? 'Saving…' : 'Save form'}
          </button>
        </div>
      </div>

      {saveNotice && <p className="event-notice" role="status">{saveNotice}</p>}
      {saveError && <p className="form-alert mb-4" role="alert">{saveError}</p>}

      <div className="auth-switch builder-mobile-switch" role="tablist" aria-label="Form builder view">
        <button
          type="button"
          className={mobilePane === 'editor' ? 'builder-tab builder-tab-active' : 'builder-tab'}
          onClick={() => setMobilePane('editor')}
        >
          Editor
        </button>
        <button
          type="button"
          className={mobilePane === 'preview' ? 'builder-tab builder-tab-active' : 'builder-tab'}
          onClick={() => setMobilePane('preview')}
        >
          Live preview
        </button>
      </div>

      <div className="builder-grid">
        <section
          className={mobilePane === 'preview' ? 'builder-controls builder-pane-hidden' : 'builder-controls'}
          aria-label="Form fields editor"
        >
          <div className="builder-panel">
            <div className="builder-section-card">
              <span className="field-label">Quick-add presets</span>
              <div className="builder-section-actions">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.fieldKey}
                    type="button"
                    className="builder-mini-btn"
                    onClick={() => addPreset(preset)}
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {fields.length === 0 ? (
              <p className="event-placeholder">No fields yet. Use a preset above or add a custom field.</p>
            ) : (
              fields.map((field, index) => (
                <div className="builder-section-card" key={`${field.fieldKey}-${index}`}>
                  <div className="builder-section-header">
                    <strong>#{index + 1} · {field.label || 'Untitled field'}</strong>
                    <div className="builder-section-actions">
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === 0}
                        onClick={() => moveField(index, -1)}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        disabled={index === fields.length - 1}
                        onClick={() => moveField(index, 1)}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="builder-mini-btn"
                        onClick={() => removeField(index)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="event-field-row">
                    <div>
                      <label className="field-label" htmlFor={`field-label-${index}`}>Label</label>
                      <input
                        id={`field-label-${index}`}
                        className="field-control form-input"
                        maxLength={120}
                        value={field.label}
                        onChange={(change) => updateField(index, { label: change.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`field-type-${index}`}>Field type</label>
                      <select
                        id={`field-type-${index}`}
                        className="field-control form-input"
                        value={field.type}
                        onChange={(change) => updateField(index, { type: change.target.value })}
                      >
                        {FIELD_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(field.required)}
                      onChange={(change) => updateField(index, { required: change.target.checked })}
                    />
                    <span>Required field</span>
                  </label>

                  {(field.type === 'short_text' || field.type === 'long_text') && (
                    <div className="event-field-row">
                      <div>
                        <label className="field-label" htmlFor={`rule-minlen-${index}`}>Min length</label>
                        <input
                          id={`rule-minlen-${index}`}
                          type="number"
                          min={0}
                          className="field-control form-input"
                          value={field.validationRules?.minLength ?? ''}
                          onChange={(change) => updateField(index, {
                            validationRules: { ...field.validationRules, minLength: change.target.value },
                          })}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor={`rule-maxlen-${index}`}>Max length</label>
                        <input
                          id={`rule-maxlen-${index}`}
                          type="number"
                          min={1}
                          className="field-control form-input"
                          value={field.validationRules?.maxLength ?? ''}
                          onChange={(change) => updateField(index, {
                            validationRules: { ...field.validationRules, maxLength: change.target.value },
                          })}
                        />
                      </div>
                    </div>
                  )}

                  {field.type === 'number' && (
                    <div className="event-field-row">
                      <div>
                        <label className="field-label" htmlFor={`rule-min-${index}`}>Min value</label>
                        <input
                          id={`rule-min-${index}`}
                          type="number"
                          className="field-control form-input"
                          value={field.validationRules?.min ?? ''}
                          onChange={(change) => updateField(index, {
                            validationRules: { ...field.validationRules, min: change.target.value },
                          })}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor={`rule-max-${index}`}>Max value</label>
                        <input
                          id={`rule-max-${index}`}
                          type="number"
                          className="field-control form-input"
                          value={field.validationRules?.max ?? ''}
                          onChange={(change) => updateField(index, {
                            validationRules: { ...field.validationRules, max: change.target.value },
                          })}
                        />
                      </div>
                    </div>
                  )}

                  {OPTION_TYPES.has(field.type) && (
                    <div className="builder-item-box">
                      <span className="field-label">
                        Options
                        {field.type === 'checkbox' && <span className="field-optional">Leave empty for single checkbox</span>}
                      </span>
                      {(field.options ?? []).map((option, optIndex) => (
                        <div className="flex gap-2 items-center" key={optIndex}>
                          <input
                            className="form-input"
                            maxLength={120}
                            value={option}
                            onChange={(change) => {
                              const nextOptions = field.options.map((opt, idx) => (idx === optIndex ? change.target.value : opt));
                              updateField(index, { options: nextOptions });
                            }}
                          />
                          <button
                            type="button"
                            className="builder-mini-btn"
                            onClick={() => updateField(index, {
                              options: field.options.filter((_, idx) => idx !== optIndex),
                            })}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="builder-mini-btn justify-self-start"
                        onClick={() => updateField(index, {
                          options: [...(field.options ?? []), `Option ${(field.options?.length ?? 0) + 1}`],
                        })}
                      >
                        + Add option
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        <section
          className={mobilePane === 'editor' ? 'builder-preview-frame p-4 builder-pane-hidden' : 'builder-preview-frame p-4'}
          aria-label="Live registration form preview"
        >
          <DynamicRegistrationForm
            fields={fields}
            previewMode
            submitLabel="Test validation (preview)"
          />
        </section>
      </div>
    </main>
  );
}
