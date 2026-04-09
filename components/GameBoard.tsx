"use client";

import { useEffect, useMemo, useState } from "react";
import { GameState, RANKS, rankFromCard } from "@/lib/gameLogic";
import { getSocket } from "@/lib/socket";
import Hand from "./Hand";
import PlayerCard from "./PlayerCard";

type GameBoardProps = {
  state: GameState;
  playerId: string;
  playerName: string;
  connected: boolean;
};

type AckResponse = {
  ok: boolean;
  error?: string;
};

export default function GameBoard({ state, playerId, playerName, connected }: GameBoardProps) {
  const socket = getSocket();
  const me = state.players.find((player) => player.id === playerId) || null;
  const isMyTurn = state.currentTurn === playerId && state.gameStatus === "playing";
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [selectedRank, setSelectedRank] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setSelectedPlayer(null);
    setSelectedRank(null);
  }, [state.currentTurn]);

  useEffect(() => {
    const handleActivity = (event: { message: string }) => {
      setNotice(event.message);
    };

    socket.on("activity", handleActivity);
    return () => {
      socket.off("activity", handleActivity);
    };
  }, [socket]);

  const opponents = useMemo(
    () => state.players.filter((player) => player.id !== playerId),
    [playerId, state.players],
  );

  const availableRanks = useMemo(() => {
    if (!me) {
      return [];
    }

    return [...new Set(me.hand.map((card) => rankFromCard(card)))].sort(
      (left, right) => RANKS.indexOf(left) - RANKS.indexOf(right),
    );
  }, [me]);

  const ask = () => {
    if (!selectedPlayer || !selectedRank || !isMyTurn) {
      return;
    }

    setPending(true);
    socket.emit(
      "ask_card",
      {
        roomId: state.roomId,
        playerId,
        playerName,
        targetPlayerId: selectedPlayer,
        rank: selectedRank,
      },
      (response: AckResponse) => {
        setPending(false);
        if (!response.ok) {
          setNotice(response.error || "That move was rejected.");
        } else {
          setSelectedPlayer(null);
          setSelectedRank(null);
        }
      },
    );
  };

  const startGame = () => {
    setPending(true);
    socket.emit("start_game", { roomId: state.roomId, playerId }, (response: AckResponse) => {
      setPending(false);
      if (!response.ok) {
        setNotice(response.error || "Unable to start the game.");
      }
    });
  };

  const winners = state.players.filter((player) => state.winnerIds.includes(player.id));
  const host = state.players[0];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-[2rem] border border-white/10 bg-black/15 p-4 shadow-2xl backdrop-blur sm:p-5">
          <div className="flex flex-col gap-3 border-b border-white/10 pb-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.35em] text-brass">Room {state.roomId}</p>
              <h1 className="mt-2 font-display text-4xl text-white">Go Fish Live Table</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge label={connected ? "Connected" : "Reconnecting"} accent={connected ? "brass" : "coral"} />
              <Badge label={`${state.deck.length} cards in deck`} />
              <Badge
                label={
                  state.gameStatus === "waiting"
                    ? "Waiting for players"
                    : state.gameStatus === "finished"
                      ? "Game finished"
                      : `${state.players.find((player) => player.id === state.currentTurn)?.name}'s turn`
                }
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {opponents.map((player) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  isCurrentTurn={state.currentTurn === player.id}
                  isSelf={false}
                  isSelected={selectedPlayer === player.id}
                  disabled={!isMyTurn || pending || state.gameStatus !== "playing"}
                  onSelect={() => setSelectedPlayer(player.id)}
                />
              ))}
            </div>

            <aside className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
              <div className="rounded-[1.5rem] border border-brass/20 bg-gradient-to-b from-brass/15 to-transparent p-4">
                <div className="text-xs uppercase tracking-[0.32em] text-brass">Deck pile</div>
                <div className="mt-4 flex items-center justify-center">
                  <div className="flex h-40 w-28 animate-float items-center justify-center rounded-2xl border border-white/15 bg-felt-900 text-center text-sm font-semibold uppercase tracking-[0.3em] text-white shadow-xl">
                    {state.deck.length > 0 ? `${state.deck.length} left` : "Empty"}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.32em] text-stone-400">Activity</div>
                <p className="mt-3 min-h-16 text-sm leading-6 text-stone-100">
                  {notice || state.log[0]?.message || "Waiting for the next move."}
                </p>
              </div>

              <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.32em] text-stone-400">Action panel</div>
                {state.gameStatus === "waiting" ? (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm text-stone-200">
                      {state.players.length}/8 players ready. Host {host.name === playerName ? "you can" : `${host.name} can`} start once at
                      least 2 players have joined.
                    </p>
                    <button
                      type="button"
                      disabled={pending || playerId !== host.id || state.players.length < 2}
                      onClick={startGame}
                      className="w-full rounded-2xl bg-brass px-4 py-3 font-semibold text-felt-950 transition disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Start game
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-4">
                    <div>
                      <div className="text-sm text-stone-300">Selected player</div>
                      <div className="mt-1 text-lg font-semibold text-white">
                        {state.players.find((player) => player.id === selectedPlayer)?.name || "None"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-stone-300">Selected rank</div>
                      <div className="mt-1 text-lg font-semibold text-white">{selectedRank ? `${selectedRank}s` : "None"}</div>
                    </div>
                    <button
                      type="button"
                      disabled={!isMyTurn || !selectedPlayer || !selectedRank || pending || state.gameStatus !== "playing"}
                      onClick={ask}
                      className="w-full rounded-2xl bg-coral px-4 py-3 font-semibold text-white transition hover:bg-[#ff9168] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Ask for card
                    </button>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>

        <section className="rounded-[2rem] border border-white/10 bg-black/15 p-4 shadow-2xl backdrop-blur sm:p-5">
          <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.35em] text-brass">Your seat</div>
                <h2 className="mt-2 font-display text-3xl text-white">{me?.name || playerName}</h2>
              </div>
              <div
                className={[
                  "rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]",
                  isMyTurn ? "border border-brass/40 bg-brass/10 text-brass" : "bg-white/8 text-stone-300",
                ].join(" ")}
              >
                {isMyTurn ? "Your turn" : "Waiting"}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <Stat title="Cards in hand" value={String(me?.hand.length ?? 0)} />
              <Stat title="Completed sets" value={String(me?.sets.length ?? 0)} />
            </div>

            <div className="mt-4">
              <div className="text-sm text-stone-400">Available ranks to ask for</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {availableRanks.map((rank) => (
                  <button
                    key={rank}
                    type="button"
                    disabled={!isMyTurn || pending || state.gameStatus !== "playing"}
                    onClick={() => setSelectedRank(rank)}
                    className={[
                      "rounded-full border px-3 py-2 text-sm font-semibold transition",
                      selectedRank === rank
                        ? "border-brass bg-brass/15 text-brass"
                        : "border-white/10 bg-white/5 text-stone-100 hover:bg-white/10",
                      !isMyTurn || pending ? "cursor-not-allowed opacity-60" : "",
                    ].join(" ")}
                  >
                    {rank}s
                  </button>
                ))}
                {availableRanks.length === 0 ? <span className="text-sm text-stone-400">No playable ranks yet.</span> : null}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-[0.35em] text-brass">Hand</div>
                <p className="mt-2 text-sm text-stone-300">Tap a rank from your cards, select any opponent, then send the ask.</p>
              </div>
            </div>
            <div className="mt-4">
              <Hand cards={me?.hand ?? []} selectedRank={selectedRank} disabled={!isMyTurn || pending} onSelectRank={setSelectedRank} />
            </div>
          </div>

          <div className="mt-4 rounded-[1.75rem] border border-white/10 bg-white/5 p-4">
            <div className="text-xs uppercase tracking-[0.35em] text-brass">Recent log</div>
            <div className="mt-4 space-y-2">
              {state.log.slice(0, 8).map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3 text-sm text-stone-200">
                  {entry.message}
                </div>
              ))}
            </div>
          </div>
        </section>
      </section>

      {state.gameStatus === "finished" ? (
        <section className="rounded-[2rem] border border-brass/30 bg-brass/10 p-5 text-center shadow-glow">
          <div className="text-xs uppercase tracking-[0.35em] text-brass">Game over</div>
          <h2 className="mt-2 font-display text-4xl text-white">
            {winners.length > 1 ? `${winners.map((player) => player.name).join(", ")} win` : `${winners[0]?.name} wins`}
          </h2>
          <p className="mt-2 text-stone-200">Most completed sets takes the table. Refresh or create a new room for another round.</p>
        </section>
      ) : null}
    </div>
  );
}

function Badge({ label, accent = "default" }: { label: string; accent?: "default" | "brass" | "coral" }) {
  const tones =
    accent === "brass"
      ? "border-brass/30 bg-brass/10 text-brass"
      : accent === "coral"
        ? "border-coral/30 bg-coral/10 text-coral"
        : "border-white/10 bg-white/5 text-stone-100";

  return <div className={`rounded-full border px-3 py-2 text-xs uppercase tracking-[0.2em] ${tones}`}>{label}</div>;
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/20 p-3">
      <div className="text-stone-400">{title}</div>
      <div className="mt-1 text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}
