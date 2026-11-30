/** Rendert den einfachen Rechtstext aus dem Admin: Leerzeile = Absatz, "## " = Überschrift, Zeilenumbruch bleibt. URLs werden Links. */
export default function Legal({ text }: { text: string }) {
  const link = (s: string) =>
    s.split(/(https?:\/\/[^\s]+)/g).map((part, i) => (/^https?:\/\//.test(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a> : part));
  return (
    <>
      {text.split(/\n{2,}/).map((blk, i) =>
        blk.startsWith("## ") ? <h2 key={i}>{blk.slice(3)}</h2> : <p key={i} style={{ whiteSpace: "pre-line" }}>{link(blk)}</p>,
      )}
    </>
  );
}
