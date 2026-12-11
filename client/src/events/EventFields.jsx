import { useEffect, useState } from 'react';

const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const timeZones = [...new Set(['UTC', localTimeZone, ...Intl.supportedValuesOf('timeZone')])];
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function toSlug(value = '') {
  return String(value)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{Mark}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '');
}

export function initialEvent(organization, event) {
  return {
    title: '', slug: '', description: '', category: '', eventDate: '', startTime: '', endTime: '',
    timeZone: localTimeZone, mode: 'offline', venue: '', meetingUrl: '', promoVideoUrl: '',
    organizerName: organization.name, contactEmail: organization.email, contactPhone: organization.phone,
    ...event,
  };
}

export function useEventImage() {
  const [selection, setSelection] = useState(null);
  useEffect(() => () => {
    if (selection?.preview) URL.revokeObjectURL(selection.preview);
  }, [selection]);

  function select(file) {
    if (!file) {
      setSelection(null);
      return;
    }
    const valid = imageTypes.includes(file.type) && file.size <= 2 * 1024 * 1024;
    setSelection({
      file,
      preview: valid ? URL.createObjectURL(file) : null,
      error: valid ? '' : 'Choose a JPG, PNG, or WebP image up to 2 MB.',
    });
  }
  return { ...selection, select };
}

export function DetailsFields({ field, values, slugStatus, onSlugChange, slugError }) {
  const previewSlug = values.slug || 'your-event-slug';
  let slugHelp = `Public link: /event/${previewSlug}`;
  let slugHelpClass = 'field-help';

  if (slugError) {
    slugHelp = slugError;
    slugHelpClass = 'field-help field-error';
  } else if (slugStatus === 'checking') {
    slugHelp = `Checking availability for /event/${previewSlug}…`;
  } else if (slugStatus === 'available') {
    slugHelp = `Available: /event/${previewSlug}`;
  } else if (slugStatus === 'taken') {
    slugHelp = `Already taken: /event/${previewSlug} — choose another slug.`;
    slugHelpClass = 'field-help field-error';
  }

  return (
    <>
      {field('title', 'Event name', { maxLength: 120 })}
      <div className="min-w-0">
        <label className="field-label" htmlFor="slug">Event URL slug</label>
        <input
          id="slug"
          required
          maxLength={100}
          className="field-control form-input"
          value={values.slug}
          placeholder="techfest-2027"
          aria-invalid={slugError || slugStatus === 'taken' ? true : undefined}
          aria-describedby="slug-help"
          onChange={(change) => onSlugChange(change.target.value)}
        />
        <p id="slug-help" className={slugHelpClass}>{slugHelp}</p>
      </div>
      {field('category', 'Category', { maxLength: 80, placeholder: 'For example, Workshop' })}
      {field('description', 'Event description', { as: 'textarea', rows: 5, maxLength: 4000 })}
    </>
  );
}

export function ScheduleFields({ field, values }) {
  const zones = timeZones.includes(values.timeZone) ? timeZones : [...timeZones, values.timeZone];
  return (
    <>
      <div className="event-field-row">
        {field('eventDate', 'Event date', { type: 'date', min: '0001-01-01', max: '9999-12-31' })}
        {field('timeZone', 'Time zone', {
          as: 'select',
          children: zones.map((zone) => <option key={zone} value={zone}>{zone}</option>),
        })}
      </div>
      <div className="event-field-row">
        {field('startTime', 'Start time', { type: 'time' })}
        {field('endTime', 'End time', { type: 'time' })}
      </div>
      {field('mode', 'Event format', {
        as: 'select',
        children: <><option value="offline">In person</option><option value="online">Online</option></>,
      })}
      {values.mode === 'online'
        ? field('meetingUrl', 'Meeting link', { type: 'url', maxLength: 2048, pattern: 'https?://.+', placeholder: 'https://' })
        : field('venue', 'Venue or location', { maxLength: 240 })}
    </>
  );
}

function ImageField({ name, label, image, existing, removed, onToggleRemove, error }) {
  const preview = image.preview || (!removed ? existing : null);
  const message = image.error || error;
  return (
    <div>
      <label className="field-label" htmlFor={name}>{label}<span className="field-optional">Optional</span></label>
      {preview && <img className={`event-image-preview event-image-${name}`} src={preview} alt={`${label} preview`} />}
      <div className="field-control">
        <input
          className="form-input"
          type="file"
          id={name}
          accept={imageTypes.join(',')}
          aria-invalid={message ? true : undefined}
          aria-describedby={`${name}-help`}
          onChange={(event) => {
            if (removed && event.target.files[0]) onToggleRemove(false);
            image.select(event.target.files[0]);
          }}
        />
      </div>
      {image.file && (
        <div className="event-file-selection">
          <span>{image.file.name}</span>
          <button className="text-link" type="button" onClick={(event) => {
            const input = event.currentTarget.closest('form').querySelector(`#${name}`);
            input.value = '';
            image.select(null);
            input.focus();
          }}>Clear selection</button>
        </div>
      )}
      {existing && !image.file && (
        <div className="event-file-selection">
          <span>{removed ? 'Saved image will be removed on save.' : 'Saved image active.'}</span>
          <button className="text-link" type="button" onClick={() => onToggleRemove(!removed)}>
            {removed ? 'Keep saved image' : `Remove saved ${name}`}
          </button>
        </div>
      )}
      <p id={`${name}-help`} className={`field-help${message ? ' field-error' : ''}`}>
        {message || (existing && !removed ? 'Choose a new image to replace the saved one.' : 'JPG, PNG, or WebP up to 2 MB.')}
      </p>
    </div>
  );
}

export function OrganizerFields({ field, event, images, removedImages, onToggleRemove, galleryFiles, onSelectGallery, errors }) {
  return (
    <>
      {field('organizerName', 'Organizer name', { maxLength: 120 })}
      <div className="event-field-row">
        {field('contactEmail', 'Contact email', { type: 'email', maxLength: 254 })}
        {field('contactPhone', 'Contact phone', { type: 'tel', maxLength: 32 })}
      </div>
      {field('promoVideoUrl', 'Promotional video link (optional)', {
        type: 'url',
        required: false,
        maxLength: 2048,
        placeholder: 'https://www.youtube.com/watch?v=...',
      })}
      <ImageField
        name="banner"
        label="Event banner"
        image={images.banner}
        existing={event?.bannerUrl}
        removed={removedImages.banner}
        onToggleRemove={(next) => onToggleRemove('banner', next)}
        error={errors.banner}
      />
      <ImageField
        name="logo"
        label="Event logo"
        image={images.logo}
        existing={event?.logoUrl}
        removed={removedImages.logo}
        onToggleRemove={(next) => onToggleRemove('logo', next)}
        error={errors.logo}
      />
      <div>
        <label className="field-label" htmlFor="gallery">
          Additional event photos
          <span className="field-optional">Optional (up to 4)</span>
        </label>
        <input
          id="gallery"
          type="file"
          multiple
          accept={imageTypes.join(',')}
          className="field-control form-input"
          onChange={(change) => onSelectGallery(Array.from(change.target.files ?? []).slice(0, 4))}
        />
        {galleryFiles.length > 0 && (
          <p className="field-help">{galleryFiles.length} gallery photo(s) selected to upload.</p>
        )}
        {event?.galleryImages?.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {event.galleryImages.map((img) => (
              <img key={img.id} src={img.url} alt="" className="w-20 h-14 object-cover rounded border border-slate-200" />
            ))}
          </div>
        )}
        {errors.gallery && <p className="field-help field-error">{errors.gallery}</p>}
      </div>
    </>
  );
}
