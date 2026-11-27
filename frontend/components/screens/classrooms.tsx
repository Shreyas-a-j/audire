"use client";
import { useState } from "react";
import { ArrowRight, BookOpen, Plus, Search, Users } from "lucide-react";
import {
  Button,
  ButtonLink,
  Dialog,
  EmptyState,
  Input,
  Notice,
  PageHeading,
  PreviewLabel,
  StatusBadge,
} from "../ui/primitives";
import {
  languages,
  previewClassrooms,
  previewParents,
} from "../../lib/demo-data";
export default function Classrooms() {
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string | null>(null);
  const filtered = previewClassrooms.filter((room) =>
    room.name.toLowerCase().includes(query.toLowerCase()),
  );
  const classroom = previewClassrooms.find((room) => room.id === selected);
  const parents = previewParents.filter(
    (parent) => parent.classroomId === selected,
  );
  return (
    <>
      <PageHeading
        eyebrow="School workspace"
        title="A place for every classroom."
        description="Find a class, understand its families, and start a thoughtful update."
        action={
          <div className="pending-action">
            <Button disabled variant="secondary">
              <Plus size={17} aria-hidden="true" />
              Add classroom · pending
            </Button>
            <span>Classroom management API required</span>
          </div>
        }
      />
      <Notice title="Classroom interface preview">
        These three classrooms are isolated development fixtures. Live roster
        reading, creation and editing are pending API integration.
      </Notice>
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="classroom-search">
            Search classrooms
          </label>
          <Input
            id="classroom-search"
            placeholder="Search classrooms…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <PreviewLabel>3 fictional classrooms</PreviewLabel>
      </div>
      {filtered.length ? (
        <div className="classroom-grid">
          {filtered.map((room) => {
            const group = previewParents.filter(
              (p) => p.classroomId === room.id,
            );
            return (
              <section className="classroom-card" key={room.id}>
                <div className="classroom-card-top">
                  <span className={`classroom-symbol symbol-${room.colour}`}>
                    <BookOpen size={22} aria-hidden="true" />
                  </span>
                  <span className="small-label">2026 – 27</span>
                </div>
                <h2>{room.name}</h2>
                <p>{room.room} · Demonstration teacher</p>
                <div className="classroom-card-meta">
                  <span>
                    <Users size={15} aria-hidden="true" />
                    {group.length} parents
                  </span>
                  <span>3 languages</span>
                </div>
                <div className="classroom-languages">
                  <span>English</span>
                  <span lang="hi">हिन्दी</span>
                  <span lang="kn">ಕನ್ನಡ</span>
                </div>
                <div className="classroom-card-actions">
                  <Button variant="ghost" onClick={() => setSelected(room.id)}>
                    View classroom <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                  <ButtonLink
                    href={`/studio?classroom=${room.id}`}
                    variant="secondary"
                  >
                    Compose
                  </ButtonLink>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No classrooms match"
          description="Try a grade number or clear the search."
          action={
            <Button variant="secondary" onClick={() => setQuery("")}>
              Clear search
            </Button>
          }
        />
      )}
      <Dialog
        open={!!classroom}
        onClose={() => setSelected(null)}
        title={classroom?.name ?? "Classroom"}
        description="Fictional local roster · no live school records are edited."
      >
        <dl className="detail-list">
          <div>
            <dt>Location</dt>
            <dd>{classroom?.room}</dd>
          </div>
          <div>
            <dt>Academic year</dt>
            <dd>2026–27</dd>
          </div>
          <div>
            <dt>Parent profiles</dt>
            <dd>{parents.length}</dd>
          </div>
        </dl>
        <div className="compact-roster">
          {parents.map((parent) => (
            <div key={parent.id}>
              <span>
                <strong>{parent.student}</strong>
                <small>
                  {parent.name} · {languages[parent.language].name}
                </small>
              </span>
              <StatusBadge status={parent.consent} />
            </div>
          ))}
        </div>
        <div className="dialog-actions">
          <ButtonLink href={`/studio?classroom=${selected}`}>
            <BookOpen size={16} aria-hidden="true" />
            Compose for this class
          </ButtonLink>
        </div>
      </Dialog>
    </>
  );
}
