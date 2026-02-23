import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents, GameSnapshot, PlayerInput, Vector2 } from '../shared/types';
import { TICK_MS } from '../shared/constants';
import { lerpVector } from '../shared/math';

export class GameClient {
  socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  
  // State
  currentSnapshot: GameSnapshot | null = null;
  nextSnapshot: GameSnapshot | null = null;
  lastSnapshotTime: number = 0;
  
  myId: string = '';
  myName: string = '';
  
  // Input state
  input: PlayerInput = { heading: 0, boost: false };
  
  // Callbacks
  onDeath?: (score: number) => void;
  onConnect?: () => void;

  constructor() {
    // Connect to the same origin
    this.socket = io({
      transports: ['websocket'],
    });

    this.socket.on('connect', () => {
      this.myId = this.socket.id || '';
      if (this.onConnect) this.onConnect();
    });

    this.socket.on('snapshot', (snapshot) => {
      if (!this.currentSnapshot) {
        this.currentSnapshot = snapshot;
        this.nextSnapshot = snapshot;
      } else {
        this.currentSnapshot = this.nextSnapshot;
        this.nextSnapshot = snapshot;
      }
      this.lastSnapshotTime = Date.now();
    });

    this.socket.on('death', (score) => {
      if (this.onDeath) this.onDeath(score);
    });
  }

  join(name: string) {
    this.myName = name;
    this.socket.emit('join', name);
  }

  updateInput(heading: number, boost: boolean) {
    this.input.heading = heading;
    this.input.boost = boost;
    this.socket.emit('input', this.input);
  }

  getInterpolatedState(): GameSnapshot | null {
    if (!this.currentSnapshot || !this.nextSnapshot) return null;

    const now = Date.now();
    let t = (now - this.lastSnapshotTime) / TICK_MS;
    if (t > 1) t = 1;
    if (t < 0) t = 0;

    // We interpolate snakes
    const interpolatedSnakes = this.nextSnapshot.snakes.map(nextSnake => {
      const currSnake = this.currentSnapshot!.snakes.find(s => s.id === nextSnake.id);
      if (!currSnake) return nextSnake; // New snake

      const segments: Vector2[] = [];
      for (let i = 0; i < nextSnake.segments.length; i++) {
        if (i < currSnake.segments.length) {
          segments.push(lerpVector(currSnake.segments[i], nextSnake.segments[i], t));
        } else {
          segments.push(nextSnake.segments[i]);
        }
      }

      return {
        ...nextSnake,
        segments,
      };
    });

    return {
      snakes: interpolatedSnakes,
      foods: this.nextSnapshot.foods, // Food doesn't need interpolation
      leaderboard: this.nextSnapshot.leaderboard,
    };
  }

  disconnect() {
    this.socket.disconnect();
  }
}
