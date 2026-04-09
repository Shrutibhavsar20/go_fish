import type { Server as HTTPServer } from "http";
import type { NextApiResponse } from "next";
import type { Server as IOServer } from "socket.io";
import type { Socket as NetSocket } from "net";
import type { RoomState } from "@/lib/gameLogic";

export type NextApiResponseServerIO = NextApiResponse & {
  socket: NetSocket & {
    server: HTTPServer & {
      io?: IOServer;
    };
  };
};

declare global {
  var __GO_FISH_ROOMS__: Map<string, RoomState> | undefined;
}

export {};
