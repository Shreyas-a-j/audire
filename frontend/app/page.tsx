export const dynamic = "force-dynamic";

type Summary = {
  school: { name: string; timezone: string };
  teacher_name: string;
  classrooms: number;
  parent_contacts: number;
  deliveries: number;
  answered_calls: number;
  acknowledged_deliveries: number;
  language_preferences: Record<string, number>;
  announcements: { title: string; classroom: string; status: string }[];
};

async function getSummary(): Promise<Summary | null> {
  try {
    const response = await fetch(`${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/v1/demo/summary`, {
      cache: "no-store", signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    return await response.json() as Summary;
  } catch {
    return null;
  }
}

export default async function Home() {
  const summary = await getSummary();
  return (
    <main>
      <header><a className="wordmark" href="/" aria-label="AUDIRE home">audire<span aria-hidden="true">.</span></a><span className="badge">Phase 1 · Foundation</span></header>
      <section className="intro" aria-labelledby="welcome">
        <p className="eyebrow">A little closer to every home</p>
        <h1 id="welcome">One voice.<br />Every parent included.</h1>
        <p className="lead">School updates, spoken with care. A foundation for teacher announcements, multilingual phone calls, and clear parent acknowledgements.</p>
      </section>
      <aside className="notice" aria-label="Demonstration information">
        <strong>Demonstration environment</strong>
        <p>All profiles and delivery records are fictional. No real phone numbers, AI services, or outbound calls are connected.</p>
      </aside>
      {summary ? <>
        <section aria-labelledby="school-title" className="school">
          <div><p className="eyebrow">Your demonstration school</p><h2 id="school-title">{summary.school.name}</h2><p>{summary.teacher_name} · {summary.school.timezone}</p></div>
          <dl className="stats">
            <div><dt>Classrooms</dt><dd>{summary.classrooms}</dd></div>
            <div><dt>Parent profiles</dt><dd>{summary.parent_contacts}</dd></div>
            <div><dt>Sample deliveries</dt><dd>{summary.deliveries}</dd></div>
          </dl>
        </section>
        <div className="columns">
          <section className="panel" aria-labelledby="announcements-title"><h2 id="announcements-title">Sample announcements</h2><ul className="announcements">{summary.announcements.map(item => <li key={`${item.classroom}-${item.title}`}><div><strong>{item.title}</strong><p>{item.classroom}</p></div><span className="status">{item.status}</span></li>)}</ul></section>
          <section className="panel" aria-labelledby="languages-title"><h2 id="languages-title">Three languages. One community.</h2><ul className="languages">{Object.entries(summary.language_preferences).sort().map(([code, count]) => <li key={code}><span>{({en: "English", hi: "हिन्दी · Hindi", kn: "ಕನ್ನಡ · Kannada"} as Record<string, string>)[code] ?? code}</span><span>{count} parents</span></li>)}</ul><p className="caption">Language preferences are stored for each parent.</p></section>
        </div>
        <section className="acknowledgements" aria-labelledby="ack-title"><h2 id="ack-title">An answer is only the beginning.</h2><p><strong>{summary.answered_calls}</strong> sample calls answered · <strong>{summary.acknowledged_deliveries}</strong> announcements acknowledged</p><p>Answering a call and acknowledging an announcement are tracked separately.</p></section>
      </> : <section className="panel" role="status"><h2>Foundation is running</h2><p>The demo summary is unavailable. Demo mode may be disabled, data may be unseeded, or the backend may be temporarily unreachable.</p></section>}
      <footer><span>AUDIRE · Listen. Understand. Connect.</span><span>Phase 1 / 9 · Infrastructure & database</span></footer>
    </main>
  );
}
