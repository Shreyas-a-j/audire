"use client";
import { useState } from "react";
import { Plus, Search, UserRound } from "lucide-react";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  PageHeading,
  PreviewLabel,
  Select,
  StatusBadge,
} from "../ui/primitives";
import {
  languages,
  previewClassrooms,
  previewParents,
} from "../../lib/demo-data";
import { classNames } from "../../lib/format";
export default function Parents() {
  const [query, setQuery] = useState(""),
    [classroom, setClassroom] = useState("all"),
    [language, setLanguage] = useState("all"),
    [consent, setConsent] = useState("all"),
    [selected, setSelected] = useState<string | null>(null);
  const filtered = previewParents.filter(
    (parent) =>
      `${parent.name} ${parent.student}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (classroom === "all" || parent.classroomId === classroom) &&
      (language === "all" || parent.language === language) &&
      (consent === "all" || parent.consent === consent),
  );
  const parent = previewParents.find((p) => p.id === selected);
  function clear() {
    setQuery("");
    setClassroom("all");
    setLanguage("all");
    setConsent("all");
  }
  return (
    <>
      <PageHeading
        eyebrow="School workspace"
        title="Know the families you’re speaking to."
        description="Language, classroom and consent. The details that make communication personal."
        action={
          <div className="pending-action">
            <Button variant="secondary" disabled>
              <Plus size={17} aria-hidden="true" />
              Add parent · pending
            </Button>
            <span>Parent management API required</span>
          </div>
        }
      />
      <Notice title="Parent directory preview">
        All profiles are fictional local fixtures with no phone numbers. Consent
        shown here is demonstration data, not consent from real people.
      </Notice>
      <div className="toolbar toolbar-filters">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="parent-search">
            Search parent or student
          </label>
          <Input
            id="parent-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parent or student…"
          />
        </div>
        <Field label="Classroom" htmlFor="parent-classroom">
          <Select
            id="parent-classroom"
            value={classroom}
            onChange={(e) => setClassroom(e.target.value)}
          >
            <option value="all">All classrooms</option>
            {previewClassrooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Language" htmlFor="parent-language">
          <Select
            id="parent-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="all">All languages</option>
            {Object.entries(languages).map(([code, lang]) => (
              <option value={code} key={code}>
                {lang.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Consent" htmlFor="parent-consent">
          <Select
            id="parent-consent"
            value={consent}
            onChange={(e) => setConsent(e.target.value)}
          >
            <option value="all">All consent states</option>
            <option value="granted">Demo consent</option>
            <option value="unknown">Consent unknown</option>
          </Select>
        </Field>
      </div>
      <div className="table-header">
        <p>{filtered.length} of 30 profiles</p>
        <PreviewLabel>Local interface preview</PreviewLabel>
      </div>
      {filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">Fictional parent directory</caption>
            <thead>
              <tr>
                <th scope="col">Parent & student</th>
                <th scope="col">Classroom</th>
                <th scope="col">Language</th>
                <th scope="col">Consent</th>
                <th scope="col">
                  <span className="sr-only">Profile</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((parent) => (
                <tr key={parent.id}>
                  <td data-label="Parent & student">
                    <div className="person-cell">
                      <span className="person-avatar">
                        <UserRound size={17} aria-hidden="true" />
                      </span>
                      <span>
                        <strong>{parent.name}</strong>
                        <small>{parent.student}</small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Classroom">
                    {classNames([parent.classroomId])}
                  </td>
                  <td data-label="Language">
                    {languages[parent.language].name}
                  </td>
                  <td data-label="Consent">
                    <StatusBadge status={parent.consent} />
                  </td>
                  <td data-label="Profile">
                    <Button
                      variant="ghost"
                      onClick={() => setSelected(parent.id)}
                      aria-label={`View ${parent.name}`}
                    >
                      View profile
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No families match these filters"
          description="Try another language, class, consent state, or search term."
          action={
            <Button variant="secondary" onClick={clear}>
              Clear all filters
            </Button>
          }
        />
      )}
      <Dialog
        open={!!parent}
        onClose={() => setSelected(null)}
        title={parent?.name ?? "Parent profile"}
        description="Fictional local profile. Live contact editing is not connected."
      >
        {parent && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Student</dt>
                <dd>{parent.student}</dd>
              </div>
              <div>
                <dt>Classroom</dt>
                <dd>{classNames([parent.classroomId])}</dd>
              </div>
              <div>
                <dt>Preferred language</dt>
                <dd>
                  {languages[parent.language].native} ·{" "}
                  {languages[parent.language].name}
                </dd>
              </div>
              <div>
                <dt>Contact reference</dt>
                <dd>
                  <code>{parent.id}</code>
                </dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>None · non-dialable demonstration</dd>
              </div>
              <div>
                <dt>Consent</dt>
                <dd>
                  <StatusBadge status={parent.consent} />
                </dd>
              </div>
            </dl>
            <Notice variant="warning">
              Live delivery must check current consent. No consent is being
              collected or changed in this preview.
            </Notice>
            <div className="dialog-actions">
              <Button variant="secondary" disabled>
                Edit parent · pending API
              </Button>
              <Button onClick={() => setSelected(null)}>Done</Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
