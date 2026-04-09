import { PlayerState } from "@/lib/gameLogic";

type PlayerCardProps = {
  player: PlayerState;
  isCurrentTurn: boolean;
  isSelf: boolean;
  isSelected: boolean;
  disabled: boolean;
  onSelect: () => void;
};

export default function PlayerCard({
  player,
  isCurrentTurn,
  isSelf,
  isSelected,
  disabled,
  onSelect,
}: PlayerCardProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={[
        "rounded-[1.5rem] border p-4 text-left transition duration-200",
        isSelected ? "border-brass bg-brass/10 shadow-glow" : "border-white/10 bg-white/5 hover:bg-white/10",
        isCurrentTurn ? "animate-soft-pulse" : "",
        disabled ? "cursor-not-allowed opacity-60" : "hover:-translate-y-1",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-display text-2xl text-white">{player.name}</div>
          <div className="mt-1 text-xs uppercase tracking-[0.28em] text-stone-400">
            {isSelf ? "You" : "Opponent"}
          </div>
        </div>
        {isCurrentTurn ? (
          <div className="rounded-full border border-brass/40 bg-brass/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-brass">
            Active turn
          </div>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-sm text-stone-200">
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-stone-400">Cards in hand</div>
          <div className="mt-1 text-2xl font-semibold text-white">{player.hand.length}</div>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <div className="text-stone-400">Completed sets</div>
          <div className="mt-1 text-2xl font-semibold text-white">{player.sets.length}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {player.sets.length > 0 ? (
          player.sets.map((setRank) => (
            <span key={setRank} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-stone-100">
              {setRank}s
            </span>
          ))
        ) : (
          <span className="text-sm text-stone-400">No books yet</span>
        )}
      </div>
    </button>
  );
}
