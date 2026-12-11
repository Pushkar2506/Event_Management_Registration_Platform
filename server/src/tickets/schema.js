const text = (value, max = 80) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function defaultTicketCategories() {
  return [
    {
      id: 'default-general',
      name: 'General',
      quantity: 100,
      order: 0,
    },
  ];
}

export function serializeTicketCategory(row) {
  return {
    id: row.id,
    name: row.name,
    quantity: Number(row.quantity),
    order: row.sort_order,
  };
}

function parseOptionalTimestamp(raw) {
  if (raw === null || raw === undefined || raw === '') return { value: null, valid: true };
  if (typeof raw !== 'string') return { value: null, valid: false };
  const date = new Date(raw);
  if (Number.isNaN(date.valueOf())) return { value: null, valid: false };
  return { value: date.toISOString(), valid: true };
}

function parseOptionalPositiveInt(raw) {
  if (raw === null || raw === undefined || raw === '') return { value: null, valid: true };
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 1_000_000) return { value: null, valid: false };
  return { value: num, valid: true };
}

export function validateTicketsPayload(body = {}) {
  const rawCategories = body.categories;
  if (!Array.isArray(rawCategories) || rawCategories.length === 0) {
    return { error: 'Add at least one ticket category.' };
  }
  if (rawCategories.length > 20) {
    return { error: 'An event can have at most 20 ticket categories.' };
  }

  const categories = [];
  const seenNames = new Set();

  for (let index = 0; index < rawCategories.length; index++) {
    const raw = rawCategories[index];
    const name = text(raw?.name, 80);
    if (!name) {
      return { error: `Ticket category #${index + 1} needs a name.` };
    }
    const lower = name.toLowerCase();
    if (seenNames.has(lower)) {
      return { error: `Duplicate ticket category name "${name}".` };
    }
    seenNames.add(lower);

    const quantity = Number(raw?.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) {
      return { error: `Ticket "${name}" needs a whole-number quantity of at least 1.` };
    }

    categories.push({
      id: typeof raw?.id === 'string' ? raw.id : null,
      name,
      quantity,
      order: index,
    });
  }

  const maxReg = parseOptionalPositiveInt(body.maxRegistrations);
  if (!maxReg.valid) {
    return { error: 'Maximum registrations must be a whole number of at least 1.' };
  }

  const start = parseOptionalTimestamp(body.registrationStart);
  if (!start.valid) {
    return { error: 'Enter a valid registration start date and time.' };
  }

  const end = parseOptionalTimestamp(body.registrationEnd);
  if (!end.valid) {
    return { error: 'Enter a valid registration end date and time.' };
  }

  if (start.value && end.value && new Date(end.value) <= new Date(start.value)) {
    return { error: 'Registration end time must be later than the registration start time.' };
  }

  return {
    error: null,
    value: {
      categories,
      maxRegistrations: maxReg.value,
      registrationStart: start.value,
      registrationEnd: end.value,
    },
  };
}

export function computeTicketAvailability(event, categories, countsByCategoryId = {}, now = new Date()) {
  const sumQuantities = categories.reduce((sum, category) => sum + Number(category.quantity || 0), 0);
  const totalBooked = Object.values(countsByCategoryId).reduce((sum, count) => sum + Number(count || 0), 0);
  const effectiveCapacity = event.maxRegistrations
    ? Math.min(sumQuantities, Number(event.maxRegistrations))
    : sumQuantities;
  const overallRemaining = Math.max(0, effectiveCapacity - totalBooked);

  const enrichedCategories = categories.map((category) => {
    const booked = Number(countsByCategoryId[category.id] || 0);
    const categoryRemaining = Math.max(0, Number(category.quantity) - booked);
    const remaining = Math.min(categoryRemaining, overallRemaining);
    return {
      ...category,
      booked,
      remaining,
      soldOut: remaining <= 0,
    };
  });

  let registrationState = 'open';
  if (event.status === 'cancelled') {
    registrationState = 'cancelled';
  } else if (event.status === 'closed') {
    registrationState = 'closed';
  } else if (event.registrationStart && now < new Date(event.registrationStart)) {
    registrationState = 'not_started';
  } else if (event.registrationEnd && now >= new Date(event.registrationEnd)) {
    registrationState = 'ended';
  } else if (overallRemaining <= 0) {
    registrationState = 'sold_out';
  }

  return {
    categories: enrichedCategories,
    totalCapacity: effectiveCapacity,
    totalBooked,
    overallRemaining,
    registrationState,
    canRegister: registrationState === 'open',
  };
}
