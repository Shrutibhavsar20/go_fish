"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import GameBoard from "@/components/GameBoard";
import { GameState } from "@/lib/gameLogic";
import { getSocket } from "@/lib/socket";

type AckResponse = {
  ok: boolean;
  error?: string;
  playerId?: string;
  room?: {
    state: GameState;
  };
};

const STORAGE_KEY = "go-fish-player";

export default function GameRoomPage() {
  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mode = searchParams?.get("mode") || "join";
  const roomId = String(params?.roomId || "").toUpperCase();

  const [state, setState] = useState<GameState | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const rawIdentity = window.localStorage.getItem(STORAGE_KEY);
    if (!rawIdentity) {
      router.replace("/");
      return;
    }

    const identity = JSON.parse(rawIdentity) as { playerId: string; name: string };
    setPlayerId(identity.playerId);
    setPlayerName(identity.name);
  }, [router]);

  useEffect(() => {
    if (!playerId || !playerName) {
      return;
    }

    const socket = getSocket();
    let mounted = true;

    const handleConnect = () => mounted && setConnected(true);
    const handleDisconnect = () => mounted && setConnected(false);
    const handleState = (nextState: GameState) => {
      if (!mounted) {
        return;
      }
      setError("");
      setState(nextState);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("state_update", handleState);

    const join = async () => {
      await fetch("/api/socket");

      if (!socket.connected) {
        socket.connect();
      }

      const eventName = mode === "create" ? "create_game" : "join_game";
      socket.emit(
        eventName,
        { roomId, playerId, playerName },
        (response: AckResponse) => {
          if (!mounted) {
            return;
          }

          if (!response.ok) {
            setError(response.error || "Unable to enter room.");
            return;
          }

          if (response.playerId && response.playerId !== playerId) {
            const nextIdentity = { playerId: response.playerId, name: playerName };
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIdentity));
            setPlayerId(response.playerId);
          }

          if (response.room?.state) {
            setState(response.room.state);
          }
        },
      );
    };

    void join();

    return () => {
      mounted = false;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("state_update", handleState);
    };
  }, [mode, playerId, playerName, roomId]);

  return (
    <main className="min-h-screen px-3 py-4 sm:px-6 sm:py-6">
      {state ? (
        <GameBoard state={state} playerId={playerId} playerName={playerName} connected={connected} />
      ) : (
        <div className="mx-auto flex min-h-[80vh] max-w-3xl flex-col items-center justify-center rounded-[2rem] border border-white/10 bg-black/20 p-8 text-center shadow-2xl">
          <div className="animate-soft-pulse rounded-full border border-brass/30 bg-brass/10 px-4 py-1 text-xs uppercase tracking-[0.35em] text-brass">
            Joining room
          </div>
          <h1 className="mt-5 font-display text-4xl text-white">Room {roomId}</h1>
          <p className="mt-3 max-w-xl text-stone-300">
            {error || `Connecting ${playerName ? `as ${playerName}` : ""} and syncing the live game table.`}
          </p>
          {!error ? (
            <div className="mt-6 h-2 w-52 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-soft-pulse rounded-full bg-brass" />
            </div>
          ) : null}
          {error ? (
            <button
              className="mt-6 rounded-2xl bg-brass px-4 py-3 font-semibold text-felt-950"
              onClick={() => router.push("/")}
            >
              Back to lobby
            </button>
          ) : null}
        </div>
      )}
    </main>
  );
}
