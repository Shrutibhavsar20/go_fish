"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";

const ROOM_STORAGE_KEY = "go-fish-player";

function normalizeRoomId(value: string) {
  return value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
}

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roomId, setRoomId] = useState("");

  const previewRoom = useMemo(() => normalizeRoomId(roomId || uuidv4().slice(0, 6)), [roomId]);

  const persistIdentity = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      return null;
    }

    const existingRaw = typeof window !== "undefined" ? window.localStorage.getItem(ROOM_STORAGE_KEY) : null;
    const existing = existingRaw ? JSON.parse(existingRaw) : null;
    const identity = {
      name: trimmedName,
      playerId: existing?.name === trimmedName ? existing.playerId : uuidv4(),
    };

    window.localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(identity));
    return identity;
  };

  const createRoom = (event: FormEvent) => {
    event.preventDefault();
    const identity = persistIdentity();
    if (!identity) {
      return;
    }

    router.push(`/game/${previewRoom}?mode=create`);
  };

  const joinRoom = (event: FormEvent) => {
    event.preventDefault();
    const identity = persistIdentity();
    const nextRoom = normalizeRoomId(roomId);
    if (!identity || !nextRoom) {
      return;
    }

    router.push(`/game/${nextRoom}?mode=join`);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-4 py-10 sm:px-6 lg:px-8">
      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-[2rem] border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/20 backdrop-blur md:p-10">
          <div className="inline-flex rounded-full border border-brass/40 bg-brass/10 px-4 py-1 text-xs uppercase tracking-[0.35em] text-brass">
            Real-time multiplayer
          </div>
          <h1 className="mt-5 font-display text-5xl leading-none text-white sm:text-6xl">
            Go Fish with live rooms, dramatic turns, and clean card-table UX.
          </h1>
          <p className="mt-5 max-w-2xl text-base text-stone-300 sm:text-lg">
            Create a room, invite 2 to 8 players, and play a full synchronized Go Fish match with instant turn updates,
            set tracking, and responsive controls.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              "Ask any player, not just neighbors",
              "Automatic set completion and turn enforcement",
              "Mobile-friendly table with live activity feed",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-black/15 p-4 text-sm text-stone-200">
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-stone-950/40 p-6 shadow-glow backdrop-blur">
          <h2 className="font-display text-3xl text-white">Enter the lobby</h2>
          <p className="mt-2 text-sm text-stone-300">Use the same name later to reconnect to your existing player slot.</p>

          <form className="mt-6 space-y-4" onSubmit={createRoom}>
            <label className="block text-sm text-stone-200">
              Display name
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-brass/60 focus:bg-white/10"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Captain Minnow"
                maxLength={20}
              />
            </label>

            <label className="block text-sm text-stone-200">
              Room code
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 uppercase tracking-[0.3em] text-white outline-none transition focus:border-brass/60 focus:bg-white/10"
                value={roomId}
                onChange={(event) => setRoomId(normalizeRoomId(event.target.value))}
                placeholder={previewRoom}
                maxLength={6}
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="submit"
                className="rounded-2xl bg-brass px-4 py-3 font-semibold text-felt-950 transition hover:scale-[1.01] hover:bg-[#ffd78f]"
              >
                Create room
              </button>
              <button
                type="button"
                onClick={(event) => joinRoom(event)}
                className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 font-semibold text-white transition hover:scale-[1.01] hover:bg-white/10"
              >
                Join room
              </button>
            </div>
          </form>

          <div className="mt-6 rounded-2xl border border-coral/25 bg-coral/10 p-4 text-sm text-stone-100">
            Room preview: <span className="font-semibold tracking-[0.28em]">{previewRoom}</span>
          </div>
        </div>
      </section>
    </main>
  );
}
