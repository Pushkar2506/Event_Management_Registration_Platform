import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api.js';
import { DetailsFields, initialEvent, OrganizerFields, ScheduleFields, toSlug, useEventImage } from './EventFields.jsx';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const steps = [
  { title: 'Event details', fields: ['title', 'slug', 'category', 'description'] },
  { title: 'Schedule and location', fields: ['eventDate', 'timeZone', 'startTime', 'endTime', 'mode', 'venue', 'meetingUrl'] },
  { title: 'Organizer and media', fields: ['organizerName', 'contactEmail', 'contactPhone', 'promoVideoUrl', 'banner', 'logo'] },
];
const uploadFields = ['banner', 'logo'];

export function EventEditor({ organization, event, onUnauthorized }) {
  const [values, setValues] = useState(() => initialEvent(organization, event));
  const [slugTouched, setSlugTouched] = useState(() => Boolean(event));
  const [slugStatus, setSlugStatus] = useState('idle');
  const [removedImages, setRemovedImages] = useState({ banner: false, logo: false });
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [step, setStep] = useState(0);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const images = { banner: useEventImage(), logo: useEventImage() };
  const navigate = useNavigate();
  const requestRef = useRef(null);
  const formRef = useRef(null);
  const fields = error?.fields ?? {};

  useEffect(() => () => requestRef.current?.abort(), []);
  useEffect(() => {
    const first = Object.keys(error?.fields ?? {}).find((name) => steps[step].fields.includes(name));
    if (first) formRef.current?.querySelector(`#${first}`)?.focus();
  }, [error, step]);

  useEffect(() => {
    const slug = values.slug.trim();
    if (slug.length < 2 || !slugPattern.test(slug) || slug === event?.slug) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSlugStatus('checking');
      const params = new URLSearchParams({ slug });
      if (event?.id) params.set('excludeId', event.id);
      apiRequest(`/api/events/slug-available?${params}`, { signal: controller.signal })
        .then(({ available }) => setSlugStatus(available ? 'available' : 'taken'))
        .catch(() => {
          if (!controller.signal.aborted) setSlugStatus('idle');
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [values.slug, event?.id, event?.slug]);

  function field(name, label, { as: Control = 'input', children, ...props } = {}) {
    const message = fields[name];
    return (
      <div className="min-w-0">
        <label className="field-label" htmlFor={name}>{label}</label>
        <Control
          {...props}
          id={name}
          required={props.required !== false}
          className="field-control form-input"
          value={values[name]}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${name}-help` : undefined}
          onChange={(change) => {
            const nextValue = change.target.value;
            if (name === 'title' && !slugTouched) {
              setValues({ ...values, title: nextValue, slug: toSlug(nextValue) });
              setSlugStatus('idle');
            } else {
              setValues({ ...values, [name]: nextValue });
            }
          }}
        >
          {children}
        </Control>
        {message && <p className="field-help field-error" id={`${name}-help`}>{message}</p>}
      </div>
    );
  }

  function handleSlugChange(raw) {
    setSlugTouched(true);
    setSlugStatus('idle');
    setValues({ ...values, slug: raw.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '') });
  }

  function advance(next) {
    setError(null);
    setStep(next);
  }

  async function submit(submission) {
    submission.preventDefault();
    if (pending) return;

    const invalid = {};
    if (step === 0) {
      for (const name of steps[0].fields) {
        if (!values[name].trim()) invalid[name] = 'Enter a value for this field.';
      }
      const slug = values.slug.trim();
      if (!invalid.slug && (slug.length < 2 || slug.length > 100 || !slugPattern.test(slug))) {
        invalid.slug = 'Use 2 to 100 lowercase letters, numbers, and hyphens for the event URL.';
      } else if (!invalid.slug && slugStatus === 'taken') {
        invalid.slug = 'This event URL is already taken. Choose another.';
      }
    }
    if (step === 1) {
      if (values.endTime <= values.startTime) {
        invalid.endTime = 'End time must be later than the start time on the event date.';
      }
      if (values.mode === 'offline' && !values.venue.trim()) invalid.venue = 'Enter an event venue.';
      if (values.mode === 'online' && !/^https?:\/\/.+/.test(values.meetingUrl.trim())) {
        invalid.meetingUrl = 'Enter a meeting link beginning with http:// or https://.';
      }
    }
    if (step === 2) {
      if (!values.organizerName.trim()) invalid.organizerName = 'Enter the organizer name.';
      if (!emailPattern.test(values.contactEmail.trim())) {
        invalid.contactEmail = 'Enter a valid contact email.';
      }
      const digits = values.contactPhone.replace(/\D/g, '').length;
      if (!/^\+?[0-9().\s-]+$/.test(values.contactPhone.trim()) || digits < 7 || digits > 15) {
        invalid.contactPhone = 'Enter a contact phone number with 7 to 15 digits.';
      }
      for (const name of uploadFields) {
        if (images[name].error) invalid[name] = images[name].error;
      }
    }
    if (Object.keys(invalid).length) {
      setError({ message: 'Check the highlighted fields.', fields: invalid });
      return;
    }
    if (step < steps.length - 1) {
      advance(step + 1);
      return;
    }

    const payload = new FormData();
    for (const { fields: names } of steps) {
      for (const name of names) {
        if (!uploadFields.includes(name)) payload.append(name, values[name]);
        else if (images[name].file) payload.append(name, images[name].file);
      }
    }
    if (removedImages.banner && !images.banner.file) payload.append('removeBanner', 'true');
    if (removedImages.logo && !images.logo.file) payload.append('removeLogo', 'true');
    for (const file of galleryFiles) payload.append('gallery', file);

    const request = new AbortController();
    requestRef.current = request;
    setError(null);
    setPending(true);
    try {
      await apiRequest(event ? `/api/events/${event.id}` : '/api/events', {
        method: event ? 'PUT' : 'POST',
        body: payload,
        signal: request.signal,
      });
      navigate('/dashboard', { replace: true, state: { eventNotice: event ? 'Event updated.' : 'Draft created.' } });
    } catch (failure) {
      if (request.signal.aborted) return;
      if (failure.status === 401) {
        onUnauthorized();
        return;
      }
      const errorStep = steps.findIndex(({ fields: names }) => names.some((name) => failure.fields?.[name]));
      if (errorStep !== -1) setStep(errorStep);
      setError(failure);
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }

  return (
    <main className="dashboard-container event-editor">
      <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
      <h1 className="display-title dashboard-title mt-4">
        {event ? (event.status === 'draft' ? 'Edit event draft' : 'Edit event details') : 'Create an event'}
      </h1>
      {event && (
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <p className="field-help m-0">Event link: /event/{event.slug}</p>
          <Link className="text-link text-sm" to={`/events/${event.id}/builder`}>Open landing page builder</Link>
          <Link className="text-link text-sm" to={`/events/${event.id}/form`}>Open form builder</Link>
          <Link className="text-link text-sm" to={`/events/${event.id}/tickets`}>Tickets & capacity</Link>
        </div>
      )}
      <div className="event-editor-layout">
        <ol aria-label="Event setup steps" className="event-steps">
          {steps.map(({ title }, index) => (
            <li key={title} aria-current={index === step ? 'step' : undefined}>
              <span aria-hidden="true">{index + 1}</span>{title}
            </li>
          ))}
        </ol>
        <section className="event-form-card" aria-labelledby="step-heading">
          <h2 className="display-title text-3xl" id="step-heading">{steps[step].title}</h2>
          <form className="auth-form mt-5" aria-busy={pending} onSubmit={submit} ref={formRef}>
            {error && <p className="form-alert" role="alert">{error.message}</p>}
            {step === 0 && (
              <DetailsFields
                field={field}
                values={values}
                slugStatus={slugStatus}
                onSlugChange={handleSlugChange}
                slugError={fields.slug}
              />
            )}
            {step === 1 && <ScheduleFields field={field} values={values} />}
            {step === 2 && (
              <OrganizerFields
                field={field}
                event={event}
                images={images}
                removedImages={removedImages}
                onToggleRemove={(name, next) => setRemovedImages((current) => ({ ...current, [name]: next }))}
                galleryFiles={galleryFiles}
                onSelectGallery={setGalleryFiles}
                errors={fields}
              />
            )}
            <div className="event-form-actions">
              {step > 0 && <button className="quiet-button" type="button" disabled={pending} onClick={() => advance(step - 1)}>Back</button>}
              <button className="primary-button" type="submit" disabled={pending}>
                {pending ? 'Saving…' : step === steps.length - 1 ? (event && event.status !== 'draft' ? 'Save changes' : 'Save draft') : 'Continue'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

function EditDraft({ id, organization, onUnauthorized }) {
  const [result, setResult] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    apiRequest(`/api/events/${encodeURIComponent(id)}`, { signal: request.signal })
      .then(({ event }) => setResult(event.status === 'draft'
        ? { status: 'ready', event }
        : { status: 'error', message: 'Only drafts can be edited here.' }))
      .catch((failure) => {
        if (request.signal.aborted) return;
        if (failure.status === 401) onUnauthorized();
        else setResult({ status: 'error', message: failure.message, retry: failure.status !== 404 });
      });
    return () => request.abort();
  }, [id, attempt, onUnauthorized]);

  if (result.status === 'ready') return <EventEditor organization={organization} event={result.event} onUnauthorized={onUnauthorized} />;
  return (
    <main className="dashboard-container event-editor">
      <Link className="text-link text-sm" to="/dashboard">Back to dashboard</Link>
      <h1 className="display-title dashboard-title mt-4">Edit event draft</h1>
      <p className="event-placeholder" role={result.status === 'loading' ? 'status' : 'alert'}>
        {result.status === 'loading' ? 'Loading draft…' : result.message}
      </p>
      {result.retry && <button type="button" className="quiet-button mt-3" onClick={() => {
        setResult({ status: 'loading' });
        setAttempt((current) => current + 1);
      }}>Try again</button>}
    </main>
  );
}

export function EditEventPage(props) {
  const { id } = useParams();
  return <EditDraft key={id} id={id} {...props} />;
}
