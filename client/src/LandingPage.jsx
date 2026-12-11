import { Link } from 'react-router-dom';
import { WorkspaceBrand } from './WorkspaceBrand.jsx';

const CORE_MODULES = [
  {
    tag: 'Accounts & Security',
    title: 'Multi-tenant organization workspaces',
    description: 'Dedicated organization sign-up, salted password hashing, HTTP-only cookie sessions, and strict server-side tenant isolation.',
  },
  {
    tag: 'Dashboard',
    title: 'Real-time overview & event tracking',
    description: 'Monitor total events, active published events, upcoming vs. past schedules, and recent participant registrations from one console.',
  },
  {
    tag: 'Event Setup',
    title: 'Step-by-step creation & media',
    description: 'Configure online or in-person formats, time zones, custom URL slugs with uniqueness checks, and resized banner/logo uploads.',
  },
  {
    tag: 'Landing Page Builder',
    title: 'No-code split-screen page builder',
    description: 'Customize headlines, highlights, colors, fonts, and all 7 event sections (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact) with live preview.',
  },
  {
    tag: 'Form Builder',
    title: 'Dynamic registration forms',
    description: 'Build custom participant forms using 11 quick-add presets and 9 field types with options, required toggles, and client/server validation.',
  },
  {
    tag: 'Ticketing & Capacity',
    title: 'Free ticket tiers & seat limits',
    description: 'Create General, Student, or VIP free passes with per-tier quantities, registration windows, and atomic overbooking protection.',
  },
  {
    tag: 'Public Sharing',
    title: 'Custom /event/[slug] pages',
    description: 'Publish clean, shareable event URLs with live remaining seat counts and automatic Draft, Closed, Sold Out, and Cancelled states.',
  },
  {
    tag: 'Registrations',
    title: 'Instant confirmation IDs & emails',
    description: 'Generate human-readable Registration IDs (e.g., REG-2026-8F4A2), show confirmation summaries, and send confirmation emails automatically.',
  },
  {
    tag: 'Analytics & Export',
    title: 'Participant management & CSV export',
    description: 'Search attendees by name, email, or phone, filter by ticket category or date, inspect full form responses, and export to CSV.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create your organization',
    detail: 'Sign up with your organization profile and logo to unlock your isolated organizer workspace.',
  },
  {
    step: '02',
    title: 'Design page & form',
    detail: 'Use the no-code landing page builder and dynamic form builder to craft your event experience.',
  },
  {
    step: '03',
    title: 'Set tickets & publish',
    detail: 'Configure free ticket categories, capacity limits, and registration dates, then publish your /event/[slug] link.',
  },
  {
    step: '04',
    title: 'Manage & export',
    detail: 'Track live sign-ups, send instant confirmation IDs, and export participant data to CSV anytime.',
  },
];

const BONUS_CAPABILITIES = [
  'Downloadable QR code tickets on confirmation & email',
  'Multiple landing page templates with drag-and-drop reordering',
  'Registrations-over-time analytics charts',
  'Platform admin console for organization & event moderation',
];

export function LandingPage({ signedIn }) {
  return (
    <div className="marketing-shell">
      <header className="marketing-header">
        <div className="dashboard-container marketing-header-inner">
          <Link to="/" aria-label="EventFlow home">
            <WorkspaceBrand />
          </Link>
          <nav className="marketing-nav" aria-label="Primary">
            <a className="text-link text-sm" href="#features">Features</a>
            <a className="text-link text-sm" href="#workflow">Workflow</a>
            <a className="text-link text-sm" href="#roadmap">Capabilities</a>
            {signedIn ? (
              <Link className="primary-button" to="/dashboard">Open Dashboard</Link>
            ) : (
              <>
                <Link className="quiet-button" to="/login">Sign in</Link>
                <Link className="primary-button" to="/signup">Get started free</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="marketing-hero">
          <div className="dashboard-container marketing-hero-grid">
            <div>
              <span className="marketing-badge">All-in-one free event & registration platform</span>
              <h1 className="marketing-hero-title">
                Build event pages, collect registrations, and manage attendees in one place.
              </h1>
              <p className="marketing-hero-subtitle">
                From organization setup and no-code landing pages to dynamic forms, free ticket tiers,
                confirmation emails, and CSV exports — everything you need to run events without payment friction.
              </p>
              <div className="marketing-hero-actions">
                {signedIn ? (
                  <Link className="primary-button" to="/dashboard">Go to Organizer Dashboard</Link>
                ) : (
                  <>
                    <Link className="primary-button" to="/signup">Create organization account</Link>
                    <Link className="quiet-button" to="/login">Sign in to workspace</Link>
                  </>
                )}
              </div>
            </div>

            <div className="marketing-hero-card" aria-hidden="true">
              <div className="marketing-preview-top">
                <span className="marketing-dot" />
                <span className="marketing-dot" />
                <span className="marketing-dot" />
                <span className="marketing-preview-url">eventflow.app/event/techfest-2027</span>
              </div>
              <div className="marketing-preview-body">
                <p className="marketing-preview-label">Live Platform Stack</p>
                <div className="marketing-stat-row">
                  <div>
                    <p className="marketing-stat-num">7</p>
                    <p className="marketing-stat-text">Page sections</p>
                  </div>
                  <div>
                    <p className="marketing-stat-num">9</p>
                    <p className="marketing-stat-text">Form field types</p>
                  </div>
                  <div>
                    <p className="marketing-stat-num">100%</p>
                    <p className="marketing-stat-text">Free ticketing</p>
                  </div>
                </div>
                <ul className="marketing-check-list">
                  <li>Tenant-isolated organizer dashboards</li>
                  <li>Split-screen no-code landing page builder</li>
                  <li>Atomic seat capacity & registration windows</li>
                  <li>Instant Registration IDs & CSV exports</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="marketing-section marketing-section-alt">
          <div className="dashboard-container">
            <div className="marketing-section-head">
              <p className="marketing-eyebrow">End-to-end flow</p>
              <h2 className="marketing-section-title">From draft to live registrations in four steps</h2>
            </div>
            <div className="marketing-workflow-grid">
              {WORKFLOW_STEPS.map((item) => (
                <article className="marketing-card" key={item.step}>
                  <span className="marketing-step-num">{item.step}</span>
                  <h3 className="marketing-card-title">{item.title}</h3>
                  <p className="marketing-card-desc">{item.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="marketing-section">
          <div className="dashboard-container">
            <div className="marketing-section-head">
              <p className="marketing-eyebrow">Core platform modules</p>
              <h2 className="marketing-section-title">Everything built for modern event organizers</h2>
            </div>
            <div className="marketing-feature-grid">
              {CORE_MODULES.map((feature) => (
                <article className="marketing-card" key={feature.title}>
                  <span className="marketing-tag">{feature.tag}</span>
                  <h3 className="marketing-card-title">{feature.title}</h3>
                  <p className="marketing-card-desc">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="roadmap" className="marketing-section marketing-section-alt">
          <div className="dashboard-container marketing-roadmap-box">
            <div>
              <p className="marketing-eyebrow">Extended capabilities</p>
              <h2 className="marketing-section-title">Built to scale with advanced organizer tools</h2>
              <p className="marketing-card-desc mt-2">
                Beyond the core registration workflow, the platform architecture supports QR ticketing,
                multi-template layouts, visual analytics, and platform-wide moderation.
              </p>
            </div>
            <ul className="marketing-bonus-list">
              {BONUS_CAPABILITIES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="marketing-footer">
        <div className="dashboard-container marketing-footer-inner">
          <WorkspaceBrand />
          <div className="marketing-footer-links">
            <Link className="text-link text-sm" to="/login">Sign in</Link>
            <Link className="text-link text-sm" to="/signup">Create account</Link>
            <Link className="text-link text-sm" to="/status">System status</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
