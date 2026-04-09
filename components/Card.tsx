type CardProps = {
  card: string;
  interactive?: boolean;
  selected?: boolean;
  onClick?: () => void;
};

const SUIT_SYMBOLS: Record<string, string> = {
  S: "?",
  H: "?",
  D: "?",
  C: "?",
};

export default function Card({ card, interactive = false, selected = false, onClick }: CardProps) {
  const [rank, suit] = card.split("-");
  const isRed = suit === "H" || suit === "D";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className={[
        "group relative h-36 w-24 rounded-2xl border bg-stone-50 p-3 text-left shadow-lg transition duration-200 sm:h-40 sm:w-28",
        interactive ? "hover:-translate-y-1 hover:shadow-xl" : "cursor-default",
        selected ? "border-brass ring-2 ring-brass/70" : "border-stone-200/80",
        !interactive ? "opacity-95" : "",
      ].join(" ")}
    >
      <div className={`text-xl font-bold ${isRed ? "text-rose-600" : "text-slate-900"}`}>{rank}</div>
      <div className={`mt-1 text-lg ${isRed ? "text-rose-500" : "text-slate-700"}`}>{SUIT_SYMBOLS[suit]}</div>
      <div className="absolute bottom-3 right-3 text-4xl opacity-15">{SUIT_SYMBOLS[suit]}</div>
      {selected ? <div className="absolute inset-x-3 bottom-2 h-1 rounded-full bg-brass" /> : null}
    </button>
  );
}
