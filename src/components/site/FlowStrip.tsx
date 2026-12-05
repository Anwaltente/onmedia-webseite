/** "So läuft es" kompakt: drei Schritte in einem Streifen, Details einklappbar. */
export default function FlowStrip({ steps, more }: { steps: { badge: string; title: string; text: string }[]; more: string }) {
  return (
    <>
      <ol className="flow-strip">
        {steps.map((s, i) => <li key={s.title}><b>{i + 1}</b><span>{s.title}</span></li>)}
      </ol>
      <details className="flow-more">
        <summary>{more}</summary>
        <ul>{steps.map((s) => <li key={s.title}><b>{s.title}.</b> {s.text}</li>)}</ul>
      </details>
    </>
  );
}
