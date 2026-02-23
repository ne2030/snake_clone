import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, PlayerInput, GameSnapshot, FoodData, SnakeData, Vector2 } from '../shared/types';
import { WORLD_SIZE, TICK_RATE, TICK_MS, SNAKE_SPEED, SNAKE_BOOST_SPEED, SNAKE_RADIUS, FOOD_RADIUS, INITIAL_LENGTH, FOOD_SPAWN_RATE, MAX_FOOD, FOOD_VALUE, SEGMENT_DISTANCE } from '../shared/constants';
import { distance, angleToVector } from '../shared/math';
import { Bot } from './Bot';
import { Snake } from './Snake';

export class GameServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents>;
  private snakes: Map<string, Snake> = new Map();
  private foods: Map<string, FoodData> = new Map();
  private bots: Bot[] = [];
  private foodIdCounter = 0;
  private lastTickTime: number = Date.now();
  private foodSpawnAccumulator = 0;

  constructor(io: Server) {
    this.io = io;
    this.setupSocket();
    this.initBots(15);
  }

  private initBots(count: number) {
    for (let i = 0; i < count; i++) {
      const bot = new Bot(`bot-${i}`, `Bot ${i}`, this);
      this.bots.push(bot);
      this.snakes.set(bot.id, bot.snake);
    }
  }

  private setupSocket() {
    this.io.on('connection', (socket: Socket) => {
      console.log('Client connected:', socket.id);

      socket.on('join', (name: string) => {
        const x = Math.random() * (WORLD_SIZE - 200) + 100;
        const y = Math.random() * (WORLD_SIZE - 200) + 100;
        const color = `hsl(${Math.random() * 360}, 80%, 60%)`;
        const snake = new Snake(socket.id, name.slice(0, 15) || 'Player', x, y, color);
        this.snakes.set(socket.id, snake);
      });

      socket.on('input', (input: PlayerInput) => {
        const snake = this.snakes.get(socket.id);
        if (snake && !snake.isDead) {
          snake.heading = input.heading;
          snake.boost = input.boost;
        }
      });

      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        this.snakes.delete(socket.id);
      });
    });
  }

  public start() {
    setInterval(() => {
      this.tick();
    }, TICK_MS);
  }

  private tick() {
    const now = Date.now();
    const dt = (now - this.lastTickTime) / 1000;
    this.lastTickTime = now;

    // Update bots
    for (const bot of this.bots) {
      bot.update(dt);
    }

    // Update snakes
    for (const snake of this.snakes.values()) {
      snake.update(dt);
    }

    // Check collisions
    this.checkCollisions();

    // Spawn food
    this.spawnFood(dt);

    // Broadcast snapshot
    this.broadcastSnapshot();
  }

  private checkCollisions() {
    const snakesArr = Array.from(this.snakes.values()).filter(s => !s.isDead);

    for (const snake of snakesArr) {
      const head = snake.segments[0];

      // Check food collisions
      for (const [foodId, food] of this.foods.entries()) {
        if (distance(head, food.position) < SNAKE_RADIUS + FOOD_RADIUS) {
          snake.eat(food.value);
          this.foods.delete(foodId);
        }
      }

      // Check snake collisions
      for (const other of snakesArr) {
        if (snake.id === other.id) continue;

        // Check head against other's body
        for (let i = 0; i < other.segments.length; i++) {
          // Skip first few segments to avoid immediate self-collision if turning tight
          if (snake.id === other.id && i < 5) continue; 
          
          if (distance(head, other.segments[i]) < SNAKE_RADIUS * 2) {
            snake.isDead = true;
            break;
          }
        }
      }
    }

    // Handle deaths
    for (const [id, snake] of this.snakes.entries()) {
      if (snake.isDead) {
        // Drop food
        const dropInterval = Math.max(1, Math.floor(snake.segments.length / 10));
        for (let i = 0; i < snake.segments.length; i += dropInterval) {
          this.addFood(snake.segments[i].x, snake.segments[i].y, snake.color, FOOD_VALUE * 2);
        }

        // Notify client or respawn bot
        if (id.startsWith('bot-')) {
          const bot = this.bots.find(b => b.id === id);
          if (bot) bot.respawn();
        } else {
          this.io.to(id).emit('death', Math.floor(snake.score));
          this.snakes.delete(id);
        }
      }
    }
  }

  private spawnFood(dt: number) {
    this.foodSpawnAccumulator += dt * FOOD_SPAWN_RATE;
    while (this.foodSpawnAccumulator >= 1 && this.foods.size < MAX_FOOD) {
      this.foodSpawnAccumulator -= 1;
      const x = Math.random() * WORLD_SIZE;
      const y = Math.random() * WORLD_SIZE;
      const color = `hsl(${Math.random() * 360}, 80%, 60%)`;
      this.addFood(x, y, color, FOOD_VALUE);
    }
  }

  private addFood(x: number, y: number, color: string, value: number) {
    const id = `f${this.foodIdCounter++}`;
    // Add some scatter
    const scatterX = x + (Math.random() - 0.5) * 40;
    const scatterY = y + (Math.random() - 0.5) * 40;
    
    // Clamp to world
    const clampedX = Math.max(FOOD_RADIUS, Math.min(WORLD_SIZE - FOOD_RADIUS, scatterX));
    const clampedY = Math.max(FOOD_RADIUS, Math.min(WORLD_SIZE - FOOD_RADIUS, scatterY));

    this.foods.set(id, { id, position: { x: clampedX, y: clampedY }, color, value });
  }

  private broadcastSnapshot() {
    const snakesData: SnakeData[] = Array.from(this.snakes.values())
      .filter(s => !s.isDead)
      .map(s => ({
        id: s.id,
        name: s.name,
        segments: s.segments,
        score: s.score,
        isDead: s.isDead,
        color: s.color,
      }));

    const foodsData: FoodData[] = Array.from(this.foods.values());

    const leaderboard = [...snakesData]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(s => ({ id: s.id, name: s.name, score: Math.floor(s.score) }));

    const snapshot: GameSnapshot = {
      snakes: snakesData,
      foods: foodsData,
      leaderboard,
    };

    this.io.emit('snapshot', snapshot);
  }

  public getFoods() {
    return this.foods;
  }

  public getSnakes() {
    return this.snakes;
  }
}
