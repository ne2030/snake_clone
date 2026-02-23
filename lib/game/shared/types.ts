export interface Vector2 {
  x: number;
  y: number;
}

export interface PlayerInput {
  heading: number; // angle in radians
  boost: boolean;
}

export interface SnakeData {
  id: string;
  name: string;
  segments: Vector2[]; // [0] is head
  score: number;
  isDead: boolean;
  color: string;
}

export interface FoodData {
  id: string;
  position: Vector2;
  color: string;
  value: number;
}

export interface GameSnapshot {
  snakes: SnakeData[];
  foods: FoodData[];
  leaderboard: { id: string; name: string; score: number }[];
}

// Socket events
export interface ServerToClientEvents {
  snapshot: (snapshot: GameSnapshot) => void;
  death: (score: number) => void;
}

export interface ClientToServerEvents {
  join: (name: string) => void;
  input: (input: PlayerInput) => void;
}
