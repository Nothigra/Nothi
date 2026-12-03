/* The last word of a title in blue italic (chrome in dark): the Nothi signature */
export default function emLast(text) {
  const t = String(text);
  const i = t.lastIndexOf(' ');
  if (i < 0) return <span className="f-em">{t}</span>;
  return <>{t.slice(0, i + 1)}<span className="f-em">{t.slice(i + 1)}</span></>;
}
