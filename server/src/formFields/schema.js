export const FIELD_TYPES = [
  'short_text',
  'long_text',
  'email',
  'phone',
  'number',
  'dropdown',
  'radio',
  'checkbox',
  'date',
  'file',
];

const fieldTypeSet = new Set(FIELD_TYPES);
const optionTypes = new Set(['dropdown', 'radio', 'checkbox']);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9().\s-]+$/;

const text = (value, max = 120) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function normalizeFieldKey(label = '') {
  return String(label)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60)
    .replace(/_+$/, '') || 'field';
}

export function defaultFormFields() {
  return [
    {
      fieldKey: 'full_name',
      label: 'Full Name',
      type: 'short_text',
      required: true,
      options: [],
      validationRules: {},
    },
    {
      fieldKey: 'email',
      label: 'Email',
      type: 'email',
      required: true,
      options: [],
      validationRules: {},
    },
    {
      fieldKey: 'phone',
      label: 'Phone',
      type: 'phone',
      required: true,
      options: [],
      validationRules: {},
    },
  ];
}

export function serializeFormField(row) {
  return {
    id: row.id,
    fieldKey: row.field_key,
    label: row.label,
    type: row.type,
    required: row.required,
    options: Array.isArray(row.options) ? row.options : [],
    validationRules: row.validation_rules ?? {},
    order: row.sort_order,
  };
}

export function validateFormFieldsPayload(rawFields) {
  if (!Array.isArray(rawFields) || rawFields.length === 0) {
    return { error: 'Add at least one registration field.', fields: [] };
  }
  if (rawFields.length > 40) {
    return { error: 'A registration form can have at most 40 fields.', fields: [] };
  }

  const usedKeys = new Set();
  const fields = [];

  for (let index = 0; index < rawFields.length; index++) {
    const raw = rawFields[index];
    const label = text(raw?.label, 120);
    if (!label) {
      return { error: `Field #${index + 1} needs a label.`, fields: [] };
    }

    const type = typeof raw?.type === 'string' ? raw.type : '';
    if (!fieldTypeSet.has(type)) {
      return { error: `Field "${label}" has an unsupported type.`, fields: [] };
    }

    let key = normalizeFieldKey(raw?.fieldKey || label);
    if (usedKeys.has(key)) {
      let suffix = 2;
      while (usedKeys.has(`${key}_${suffix}`)) suffix += 1;
      key = `${key}_${suffix}`;
    }
    usedKeys.add(key);

    const options = optionTypes.has(type)
      ? [...new Set((Array.isArray(raw?.options) ? raw.options : []).map((opt) => text(opt, 120)).filter(Boolean))].slice(0, 40)
      : [];

    if ((type === 'dropdown' || type === 'radio') && options.length === 0) {
      return { error: `Field "${label}" requires at least one option.`, fields: [] };
    }

    const validationRules = {};
    const rawRules = raw?.validationRules ?? {};
    if (type === 'short_text' || type === 'long_text') {
      if (rawRules.minLength !== undefined && rawRules.minLength !== '' && Number.isInteger(Number(rawRules.minLength)) && Number(rawRules.minLength) >= 0) {
        validationRules.minLength = Number(rawRules.minLength);
      }
      if (rawRules.maxLength !== undefined && rawRules.maxLength !== '' && Number.isInteger(Number(rawRules.maxLength)) && Number(rawRules.maxLength) >= 1) {
        validationRules.maxLength = Number(rawRules.maxLength);
      }
    } else if (type === 'number') {
      if (rawRules.min !== undefined && rawRules.min !== '' && Number.isFinite(Number(rawRules.min))) {
        validationRules.min = Number(rawRules.min);
      }
      if (rawRules.max !== undefined && rawRules.max !== '' && Number.isFinite(Number(rawRules.max))) {
        validationRules.max = Number(rawRules.max);
      }
    }

    fields.push({
      label,
      fieldKey: key,
      type,
      required: Boolean(raw?.required),
      options,
      validationRules,
      order: index,
    });
  }

  return { error: null, fields };
}

export function validateFormResponses(fields, rawResponses = {}) {
  const errors = {};
  const sanitized = {};

  for (const field of fields) {
    const raw = rawResponses?.[field.fieldKey];

    if (field.type === 'checkbox') {
      const options = Array.isArray(field.options) ? field.options : [];
      if (options.length > 0) {
        const selected = Array.isArray(raw)
          ? raw.filter((item) => typeof item === 'string' && options.includes(item))
          : [];
        if (field.required && selected.length === 0) {
          errors[field.fieldKey] = `Select at least one option for ${field.label}.`;
        }
        sanitized[field.fieldKey] = selected;
      } else {
        const checked = raw === true || raw === 'true' || raw === 'on';
        if (field.required && !checked) {
          errors[field.fieldKey] = `${field.label} is required.`;
        }
        sanitized[field.fieldKey] = checked;
      }
      continue;
    }

    if (field.type === 'file') {
      if (!raw || typeof raw !== 'object' || !raw.name || !raw.dataUrl) {
        if (field.required) errors[field.fieldKey] = `Upload a file for ${field.label}.`;
        sanitized[field.fieldKey] = null;
      } else {
        sanitized[field.fieldKey] = {
          name: text(raw.name, 120),
          type: text(raw.type, 80),
          size: Number(raw.size) || 0,
          dataUrl: typeof raw.dataUrl === 'string' && raw.dataUrl.length <= 750_000 ? raw.dataUrl : '',
        };
      }
      continue;
    }

    const value = typeof raw === 'string' ? raw.trim() : (typeof raw === 'number' ? String(raw) : '');
    if (!value) {
      if (field.required) {
        errors[field.fieldKey] = `${field.label} is required.`;
      }
      sanitized[field.fieldKey] = '';
      continue;
    }

    if (field.type === 'email') {
      const normalized = value.toLowerCase();
      if (normalized.length > 254 || !emailPattern.test(normalized)) {
        errors[field.fieldKey] = 'Enter a valid email address.';
      }
      sanitized[field.fieldKey] = normalized;
      continue;
    }

    if (field.type === 'phone') {
      const digits = value.replace(/\D/g, '').length;
      if (value.length > 32 || !phonePattern.test(value) || digits < 7 || digits > 15) {
        errors[field.fieldKey] = 'Enter a valid phone number (7 to 15 digits).';
      }
      sanitized[field.fieldKey] = value;
      continue;
    }

    if (field.type === 'number') {
      const num = Number(value);
      if (!Number.isFinite(num)) {
        errors[field.fieldKey] = 'Enter a valid number.';
      } else {
        const rules = field.validationRules ?? {};
        if (rules.min !== undefined && num < rules.min) {
          errors[field.fieldKey] = `${field.label} must be at least ${rules.min}.`;
        } else if (rules.max !== undefined && num > rules.max) {
          errors[field.fieldKey] = `${field.label} must be at most ${rules.max}.`;
        }
      }
      sanitized[field.fieldKey] = value;
      continue;
    }

    if (field.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(`${value}T00:00:00Z`).valueOf())) {
        errors[field.fieldKey] = 'Choose a valid date.';
      }
      sanitized[field.fieldKey] = value;
      continue;
    }

    if (field.type === 'dropdown' || field.type === 'radio') {
      const options = Array.isArray(field.options) ? field.options : [];
      if (!options.includes(value)) {
        errors[field.fieldKey] = `Choose a valid option for ${field.label}.`;
      }
      sanitized[field.fieldKey] = value;
      continue;
    }

    const rules = field.validationRules ?? {};
    if (rules.minLength !== undefined && value.length < rules.minLength) {
      errors[field.fieldKey] = `${field.label} must be at least ${rules.minLength} characters.`;
    } else if (rules.maxLength !== undefined && value.length > rules.maxLength) {
      errors[field.fieldKey] = `${field.label} must be at most ${rules.maxLength} characters.`;
    }

    sanitized[field.fieldKey] = value.slice(0, field.type === 'long_text' ? 2000 : 300);
  }

  return { errors, sanitized };
}
