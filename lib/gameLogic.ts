import { v4 as uuidv4 } from "uuid";

export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
const SUITS = ["S", "H", "D", "C"] as const;

export type Rank = (typeof RANKS)[number];
export type GameStatus = "waiting" | "playing" | "finished";

export type PlayerState = {
  id: string;
  name: string;
  hand: string[];
  sets: Rank[];
};

export type ActivityEvent =
  | "create_game"
  | "join_game"
  | "start_game"
  | "ask_card"
  | "transfer_card"
  | "go_fish"
  | "next_turn"
  | "complete_set"
  | "game_over";

export type ActivityLog = {
  id: string;
  type: ActivityEvent;
  message: string;
  createdAt: number;
};

export type GameState = {
  roomId: string;
  players: PlayerState[];
  deck: string[];
  currentTurn: string;
  selectedPlayer: string | null;
  selectedRank: Rank | null;
  gameStatus: GameStatus;
  winnerIds: string[];
  log: ActivityLog[];
};

export type RoomState = {
  roomId: string;
  hostId: string;
  state: GameState;
};

export type ActionResult = {
  events: ActivityLog[];
  state: GameState;
};

export type JoinResult = {
  room: RoomState;
  player: PlayerState;
  event: ActivityLog;
};

export function createDeck(): string[] {
  const deck: string[] = [];

  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${rank}-${suit}`);
    }
  }

  return shuffle(deck);
}

export function shuffle<T>(items: T[]): T[] {
  const next = [...items];

  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }

  return next;
}

export function buildWaitingRoom(roomId: string, hostName: string, hostId?: string): RoomState {
  const playerId = hostId ?? uuidv4();

  return {
    roomId,
    hostId: playerId,
    state: {
      roomId,
      players: [
        {
          id: playerId,
          name: hostName,
          hand: [],
          sets: [],
        },
      ],
      deck: [],
      currentTurn: playerId,
      selectedPlayer: null,
      selectedRank: null,
      gameStatus: "waiting",
      winnerIds: [],
      log: [createLog("create_game", `${hostName} opened room ${roomId}.`)],
    },
  };
}

export function createLog(type: ActivityEvent, message: string): ActivityLog {
  return {
    id: uuidv4(),
    type,
    message,
    createdAt: Date.now(),
  };
}

export function rankFromCard(card: string): Rank {
  return card.split("-")[0] as Rank;
}

export function pluralizeRank(rank: Rank): string {
  return `${rank}s`;
}

export function addPlayer(room: RoomState, name: string, playerId?: string): JoinResult {
  if (room.state.gameStatus !== "waiting") {
    throw new Error("Game already started. Rejoin with your original name if you already have a seat.");
  }

  const existing = playerId ? room.state.players.find((player) => player.id === playerId) : undefined;

  if (existing) {
    existing.name = name;
    const event = createLog("join_game", `${name} rejoined the room.`);
    room.state.log.unshift(event);
    return { room, player: existing, event };
  }

  if (room.state.players.length >= 8) {
    throw new Error("Room is full.");
  }

  if (room.state.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
    throw new Error("That name is already taken in this room.");
  }

  const nextPlayer: PlayerState = {
    id: playerId ?? uuidv4(),
    name,
    hand: [],
    sets: [],
  };

  room.state.players.push(nextPlayer);
  const event = createLog("join_game", `${name} joined the room.`);
  room.state.log.unshift(event);
  return { room, player: nextPlayer, event };
}

export function startGame(room: RoomState): ActionResult {
  if (room.state.players.length < 2) {
    throw new Error("At least 2 players are required.");
  }

  const deck = createDeck();
  const cardsPerPlayer = room.state.players.length <= 4 ? 7 : 5;

  room.state.players.forEach((player) => {
    player.hand = deck.splice(0, cardsPerPlayer).sort(compareCards);
    player.sets = [];
  });

  const turnStarter = room.state.players[Math.floor(Math.random() * room.state.players.length)];
  room.state.deck = deck;
  room.state.currentTurn = turnStarter.id;
  room.state.selectedPlayer = null;
  room.state.selectedRank = null;
  room.state.gameStatus = "playing";
  room.state.winnerIds = [];

  const events: ActivityLog[] = [createLog("start_game", `Game started. ${turnStarter.name} goes first.`)];

  room.state.players.forEach((player) => {
    const completed = extractCompletedSets(player);
    completed.forEach((rank) => {
      events.push(createLog("complete_set", `${player.name} completed a set of ${pluralizeRank(rank)}.`));
    });
  });

  refillEmptyHands(room.state, events);
  ensureTurnHasCards(room.state, events);
  maybeFinishGame(room.state, events);
  commitLogs(room.state, events);

  return { state: room.state, events };
}

export function askForRank(
  state: GameState,
  askingPlayerId: string,
  targetPlayerId: string,
  rank: Rank,
): ActionResult {
  if (state.gameStatus !== "playing") {
    throw new Error("The game is not active.");
  }

  const askingPlayer = findPlayer(state, askingPlayerId);
  const targetPlayer = findPlayer(state, targetPlayerId);

  if (state.currentTurn !== askingPlayerId) {
    throw new Error("It is not your turn.");
  }

  if (askingPlayerId === targetPlayerId) {
    throw new Error("Choose another player.");
  }

  if (!askingPlayer.hand.some((card) => rankFromCard(card) === rank)) {
    throw new Error("You can only ask for a rank that is already in your hand.");
  }

  state.selectedPlayer = targetPlayerId;
  state.selectedRank = rank;

  const events: ActivityLog[] = [
    createLog("ask_card", `${askingPlayer.name} is asking ${targetPlayer.name} for ${pluralizeRank(rank)}.`),
  ];

  const matchingCards = targetPlayer.hand.filter((card) => rankFromCard(card) === rank);

  if (matchingCards.length > 0) {
    targetPlayer.hand = targetPlayer.hand.filter((card) => rankFromCard(card) !== rank);
    askingPlayer.hand = [...askingPlayer.hand, ...matchingCards].sort(compareCards);
    events.push(
      createLog(
        "transfer_card",
        `${askingPlayer.name} received ${matchingCards.length} card${matchingCards.length === 1 ? "" : "s"} from ${targetPlayer.name}.`,
      ),
    );

    extractCompletedSets(askingPlayer).forEach((completedRank) => {
      events.push(createLog("complete_set", `${askingPlayer.name} completed a set of ${pluralizeRank(completedRank)}.`));
    });

    refillEmptyHands(state, events);
    ensurePlayersCanContinue(state, events, askingPlayerId);
  } else {
    events.push(createLog("go_fish", "Go Fish!"));

    if (state.deck.length > 0) {
      const drawnCard = state.deck.shift();
      if (drawnCard) {
        askingPlayer.hand.push(drawnCard);
        askingPlayer.hand.sort(compareCards);
        events.push(createLog("go_fish", `${askingPlayer.name} drew a card from the deck.`));

        extractCompletedSets(askingPlayer).forEach((completedRank) => {
          events.push(createLog("complete_set", `${askingPlayer.name} completed a set of ${pluralizeRank(completedRank)}.`));
        });
      }
    }

    refillEmptyHands(state, events);
    advanceTurn(state, events);
  }

  state.selectedPlayer = null;
  state.selectedRank = null;
  maybeFinishGame(state, events);
  commitLogs(state, events);

  return { state, events };
}

function ensurePlayersCanContinue(state: GameState, events: ActivityLog[], activePlayerId: string) {
  const activePlayer = findPlayer(state, activePlayerId);

  if (activePlayer.hand.length === 0 && state.deck.length > 0) {
    const drawnCard = state.deck.shift();
    if (drawnCard) {
      activePlayer.hand.push(drawnCard);
      activePlayer.hand.sort(compareCards);
      events.push(createLog("go_fish", `${activePlayer.name} had no cards and drew from the deck.`));

      extractCompletedSets(activePlayer).forEach((completedRank) => {
        events.push(createLog("complete_set", `${activePlayer.name} completed a set of ${pluralizeRank(completedRank)}.`));
      });
    }
  }

  if (activePlayer.hand.length === 0) {
    advanceTurn(state, events);
  }
}

function refillEmptyHands(state: GameState, events: ActivityLog[]) {
  state.players.forEach((player) => {
    if (player.hand.length === 0 && state.deck.length > 0 && state.gameStatus === "playing") {
      const drawnCard = state.deck.shift();
      if (drawnCard) {
        player.hand.push(drawnCard);
        player.hand.sort(compareCards);
        events.push(createLog("go_fish", `${player.name} drew a card after running out of cards.`));

        extractCompletedSets(player).forEach((completedRank) => {
          events.push(createLog("complete_set", `${player.name} completed a set of ${pluralizeRank(completedRank)}.`));
        });
      }
    }
  });
}

function ensureTurnHasCards(state: GameState, events: ActivityLog[]) {
  const current = findPlayer(state, state.currentTurn);

  if (current.hand.length === 0 && state.deck.length > 0) {
    const drawnCard = state.deck.shift();
    if (drawnCard) {
      current.hand.push(drawnCard);
      current.hand.sort(compareCards);
      events.push(createLog("go_fish", `${current.name} drew a card to re-enter play.`));
    }
  }
}

function advanceTurn(state: GameState, events: ActivityLog[]) {
  const currentIndex = state.players.findIndex((player) => player.id === state.currentTurn);
  const totalPlayers = state.players.length;

  for (let offset = 1; offset <= totalPlayers; offset += 1) {
    const candidate = state.players[(currentIndex + offset) % totalPlayers];

    if (candidate.hand.length > 0 || state.deck.length > 0) {
      state.currentTurn = candidate.id;
      ensureTurnHasCards(state, events);
      const current = findPlayer(state, state.currentTurn);
      events.push(createLog("next_turn", `It is now ${current.name}'s turn.`));
      return;
    }
  }
}

function maybeFinishGame(state: GameState, events: ActivityLog[]) {
  const allSets = state.players.reduce((count, player) => count + player.sets.length, 0);
  const playersWithCards = state.players.filter((player) => player.hand.length > 0).length;

  if (allSets === 13 || (state.deck.length === 0 && playersWithCards < 2)) {
    state.gameStatus = "finished";

    const maxSets = Math.max(...state.players.map((player) => player.sets.length));
    state.winnerIds = state.players.filter((player) => player.sets.length === maxSets).map((player) => player.id);

    const winnerNames = state.players
      .filter((player) => state.winnerIds.includes(player.id))
      .map((player) => player.name)
      .join(", ");

    events.push(createLog("game_over", `Game over. Winner${state.winnerIds.length > 1 ? "s" : ""}: ${winnerNames}.`));
  }
}

function extractCompletedSets(player: PlayerState): Rank[] {
  const grouped = new Map<Rank, string[]>();

  player.hand.forEach((card) => {
    const rank = rankFromCard(card);
    const cards = grouped.get(rank) ?? [];
    cards.push(card);
    grouped.set(rank, cards);
  });

  const completed: Rank[] = [];

  grouped.forEach((cards, rank) => {
    if (cards.length === 4) {
      player.hand = player.hand.filter((card) => rankFromCard(card) !== rank);
      if (!player.sets.includes(rank)) {
        player.sets.push(rank);
        player.sets.sort(compareRanks);
      }
      completed.push(rank);
    }
  });

  return completed;
}

function commitLogs(state: GameState, events: ActivityLog[]) {
  state.log = [...events.slice().reverse(), ...state.log].slice(0, 30);
}

function findPlayer(state: GameState, playerId: string): PlayerState {
  const player = state.players.find((entry) => entry.id === playerId);

  if (!player) {
    throw new Error("Player not found.");
  }

  return player;
}

function compareCards(left: string, right: string) {
  return compareRanks(rankFromCard(left), rankFromCard(right));
}

function compareRanks(left: Rank, right: Rank) {
  return RANKS.indexOf(left) - RANKS.indexOf(right);
}
