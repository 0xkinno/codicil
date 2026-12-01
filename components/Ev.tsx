export function Ev({ kind, children }: { kind: "obs" | "rev" | "no"; children?: React.ReactNode }) {
  const label = kind === "obs" ? "OBSERVED" : kind === "rev" ? "REVIEW" : "NOT OBSERVED";
  return <span className={`ev ev-${kind}`} title={kind === "obs" ? "Read from the chain just now" : kind === "rev" ? "Needs a person to check" : "Absent from bounded reads; this does not mean false"}>{children ?? label}</span>;
}
