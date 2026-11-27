import {
  ArrowRight,
  AudioLines,
  CheckCheck,
  ClipboardCheck,
  Languages,
  PenLine,
  ShieldCheck,
} from "lucide-react";
import { Brand } from "../components/app-shell";
import { ButtonLink, Notice } from "../components/ui/primitives";
import { getSnapshot } from "../lib/server";

export const dynamic = "force-dynamic";
export default async function Welcome() {
  const { summary } = await getSnapshot();
  return (
    <div className="welcome-page">
      <a className="skip-link" href="#welcome-main">
        Skip to main content
      </a>
      <header className="welcome-header">
        <Brand />
        <nav aria-label="Welcome navigation">
          <a href="#how-it-works">How it works</a>
          <ButtonLink href="/dashboard" variant="secondary">
            Explore the demo <ArrowRight size={16} aria-hidden="true" />
          </ButtonLink>
        </nav>
      </header>
      <main id="welcome-main" className="welcome-main">
        <div className="welcome-copy">
          <p className="eyebrow">
            <span className="small-rule" /> A little closer to every home
          </p>
          <h1>
            School updates.
            <br />A familiar voice.
            <br />
            <em>Every parent included.</em>
          </h1>
          <p className="welcome-description">
            Turn a teacher’s words into a clearer connection between school and
            home. In the language each family understands.
          </p>
          <div className="entry-panel">
            <div className="entry-avatar">A</div>
            <div>
              <span className="eyebrow">Your demonstration teacher</span>
              <strong>
                {summary?.teacher_name ?? "Explore as a demo teacher"}
              </strong>
              <span>
                {summary?.school.name ?? "School summary currently unavailable"}
              </span>
            </div>
            <ButtonLink href="/dashboard">
              Enter teacher demo <ArrowRight size={17} aria-hidden="true" />
            </ButtonLink>
          </div>
          <p className="welcome-reassurance">
            <ShieldCheck size={16} aria-hidden="true" />
            No sign-in needed. Fictional profiles. No real calls.
          </p>
        </div>
        <div
          className="welcome-preview"
          aria-label="The AUDIRE communication journey"
        >
          <div className="preview-note-top">
            <AudioLines size={20} aria-hidden="true" />
            <span>
              From a thought
              <br />
              <strong>to a shared understanding.</strong>
            </span>
          </div>
          <div className="paper-note">
            <p className="note-date">A NOTE FROM YOUR TEACHER</p>
            <p className="handwritten-note">
              “Dear parents,
              <br />
              let’s meet on Monday
              <br />
              at 10 in the morning.”
            </p>
            <div className="note-lines" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="paper-note-footer">
              <span className="mini-avatar">A</span>
              <span>Spoken with care.</span>
              <PenLine size={17} aria-hidden="true" />
            </div>
          </div>
          <div className="language-slips">
            <span>English</span>
            <span lang="hi">हिन्दी</span>
            <span lang="kn">ಕನ್ನಡ</span>
          </div>
          <div className="preview-ack">
            <CheckCheck size={18} aria-hidden="true" />
            <span>Heard. Understood. Acknowledged.</span>
          </div>
          <p className="preview-caption">
            An illustration of the journey. Live services are not connected.
          </p>
        </div>
      </main>
      <section id="how-it-works" className="welcome-steps">
        <div>
          <p className="eyebrow">A thoughtful way to stay connected</p>
          <h2>A simple rhythm for every announcement.</h2>
        </div>
        <ol>
          <li>
            <span className="step-number">01</span>
            <PenLine size={20} aria-hidden="true" />
            <h3>Put it into words</h3>
            <p>
              Type, paste, or dictate into the announcement studio with your
              installed Wispr Flow app.
            </p>
          </li>
          <li>
            <span className="step-number">02</span>
            <ClipboardCheck size={20} aria-hidden="true" />
            <h3>Make the details clear</h3>
            <p>
              Review dates, numbers, recipients and languages before giving
              teacher approval.
            </p>
          </li>
          <li>
            <span className="step-number">03</span>
            <Languages size={20} aria-hidden="true" />
            <h3>Follow the understanding</h3>
            <p>
              Explore separate call and acknowledgement states. Live delivery is
              a later-phase integration.
            </p>
          </li>
        </ol>
      </section>
      <section className="welcome-foundation">
        <div>
          <p className="eyebrow">Connected to the Phase 1 foundation</p>
          <h2>A real foundation. A safe demonstration.</h2>
        </div>
        {summary ? (
          <dl>
            <div>
              <dt>Classrooms</dt>
              <dd>{summary.classrooms}</dd>
            </div>
            <div>
              <dt>Fictional parent profiles</dt>
              <dd>{summary.parent_contacts}</dd>
            </div>
            <div>
              <dt>Sample announcements acknowledged</dt>
              <dd>{summary.acknowledged_deliveries}</dd>
            </div>
          </dl>
        ) : (
          <Notice variant="warning">
            Backend summary unavailable. You can still explore the interface
            preview.
          </Notice>
        )}
      </section>
      <footer className="welcome-footer">
        <span>AUDIRE · Listen. Understand. Connect.</span>
        <span>Phase 02 / 09 · Interface demonstration</span>
        <a href="/settings">
          Integration status <ArrowRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
}
