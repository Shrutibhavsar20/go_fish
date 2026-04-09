import type { NextApiRequest } from "next";
import type { NextApiResponseServerIO } from "@/types/socket";
import { Server as NetServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import {
  ActivityLog,
  Rank,
  RoomState,
  addPlayer,
  askForRank,
  buildWaitingRoom,
  createLog,
  startGame,
} from "@/lib/gameLogic";

type ClientPayload = {
  roomId: string;
  playerId?: string;
  playerName?: string;
  targetPlayerId?: string;
  rank?: string;
};

const rooms = globalThis.__GO_FISH_ROOMS__ ?? new Map<string, RoomState>();
globalThis.__GO_FISH_ROOMS__ = rooms;

const emitState = (io: SocketIOServer, room: RoomState) => {
  io.to(room.roomId).emit("state_update", room.state);
};

const emitEvents = (io: SocketIOServer, roomId: string, events: ActivityLog[]) => {
  events.forEach((event) => {
    io.to(roomId).emit(event.type, event);
    io.to(roomId).emit("activity", event);
  });
};

export default function handler(req: NextApiRequest, res: NextApiResponseServerIO) {
  if (!res.socket.server.io) {
    const httpServer: NetServer = res.socket.server as never;
    const io = new SocketIOServer(httpServer, {
      path: "/api/socketio",
      addTrailingSlash: false,
    });

    res.socket.server.io = io;

    io.on("connection", (socket) => {
      socket.on("create_game", (payload: ClientPayload, callback?: (response: unknown) => void) => {
        try {
          const roomId = (payload.roomId || "").trim().toUpperCase();
          const playerName = (payload.playerName || "").trim();

          if (!roomId || !playerName) {
            throw new Error("Room ID and player name are required.");
          }

          if (rooms.has(roomId)) {
            throw new Error("Room already exists.");
          }

          const room = buildWaitingRoom(roomId, playerName, payload.playerId);
          rooms.set(roomId, room);
          socket.join(roomId);
          socket.data.roomId = roomId;
          socket.data.playerId = room.state.players[0].id;

          emitEvents(io, roomId, [createLog("create_game", `${playerName} created room ${roomId}.`)]);
          emitState(io, room);

          callback?.({ ok: true, room, playerId: room.state.players[0].id });
        } catch (error) {
          callback?.({ ok: false, error: error instanceof Error ? error.message : "Unable to create room." });
        }
      });

      socket.on("join_game", (payload: ClientPayload, callback?: (response: unknown) => void) => {
        try {
          const roomId = (payload.roomId || "").trim().toUpperCase();
          const playerName = (payload.playerName || "").trim();
          const room = rooms.get(roomId);

          if (!room) {
            throw new Error("Room not found.");
          }

          const result = addPlayer(room, playerName, payload.playerId);
          socket.join(roomId);
          socket.data.roomId = roomId;
          socket.data.playerId = result.player.id;

          emitEvents(io, roomId, [result.event]);
          emitState(io, room);

          callback?.({ ok: true, room, playerId: result.player.id });
        } catch (error) {
          callback?.({ ok: false, error: error instanceof Error ? error.message : "Unable to join room." });
        }
      });

      socket.on("start_game", (payload: ClientPayload, callback?: (response: unknown) => void) => {
        try {
          const room = rooms.get((payload.roomId || "").trim().toUpperCase());
          if (!room) {
            throw new Error("Room not found.");
          }

          if (payload.playerId !== room.hostId) {
            throw new Error("Only the host can start the game.");
          }

          const result = startGame(room);
          emitEvents(io, room.roomId, result.events);
          emitState(io, room);
          callback?.({ ok: true, room });
        } catch (error) {
          callback?.({ ok: false, error: error instanceof Error ? error.message : "Unable to start game." });
        }
      });

      socket.on("ask_card", (payload: ClientPayload, callback?: (response: unknown) => void) => {
        try {
          const room = rooms.get((payload.roomId || "").trim().toUpperCase());
          if (!room || !payload.playerId || !payload.targetPlayerId || !payload.rank) {
            throw new Error("Incomplete move payload.");
          }

          const result = askForRank(room.state, payload.playerId, payload.targetPlayerId, payload.rank as Rank);
          emitEvents(io, room.roomId, result.events);
          emitState(io, room);
          callback?.({ ok: true, room });
        } catch (error) {
          callback?.({ ok: false, error: error instanceof Error ? error.message : "Move failed." });
        }
      });

      socket.on("disconnect", () => {
        const roomId = socket.data.roomId as string | undefined;
        const playerId = socket.data.playerId as string | undefined;

        if (!roomId || !playerId) {
          return;
        }

        const room = rooms.get(roomId);
        if (!room) {
          return;
        }

        const player = room.state.players.find((entry) => entry.id === playerId);
        if (!player) {
          return;
        }

        const event = createLog("join_game", `${player.name} disconnected. Rejoin with the same name to continue.`);
        room.state.log.unshift(event);
        io.to(roomId).emit("activity", event);
        emitState(io, room);
      });
    });
  }

  res.end();
}
