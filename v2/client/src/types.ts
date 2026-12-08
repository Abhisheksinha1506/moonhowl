export interface Phrase {
  text: string;
  color?: string;
  backgroundColor?: string;
  italic?: boolean;
}

export type ChatMessage = Phrase[];

export interface ChatItem {
  id: number;
  msg: ChatMessage;
  backgroundColor?: string;
}

export interface LobbyPlayer {
  username: string;
  color: string;
}

export interface LobbyGame {
  name: string;
  type: string;
  uid: string;
  inPlay: boolean;
  status: string;
  players: LobbyPlayer[];
}

export interface GamePlayer {
  username: string;
  color: string;
  dead: boolean;
  hanged: boolean;
  gone: boolean;
}

export interface GameState {
  name: string;
  uid: string;
  inPlay: boolean;
  ended: boolean;
  players: GamePlayer[];
  leftMessages: ChatItem[];
  chatMessages: ChatItem[];
  banners: ChatMessage[];
  timeLeft: number;
  warnAt: number;
  canVote: boolean;
  votedFor: string;
  showVerdict: boolean;
  ownInfo: { username: string; role: string; color: string } | null;
}

export function initialGameState(): GameState {
  return {
    name: "",
    uid: "",
    inPlay: false,
    ended: false,
    players: [],
    leftMessages: [],
    chatMessages: [],
    banners: [],
    timeLeft: 0,
    warnAt: -1,
    canVote: false,
    votedFor: "",
    showVerdict: false,
    ownInfo: null,
  };
}
