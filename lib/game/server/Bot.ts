import { GameServer } from './GameServer';
import { Snake } from './Snake';
import { WORLD_SIZE } from '../shared/constants';
import { distance, vectorToAngle } from '../shared/math';

export class Bot {
  id: string;
  name: string;
  server: GameServer;
  snake!: Snake;
  
  private targetAngle: number = 0;
  private changeDirTimer: number = 0;

  constructor(id: string, name: string, server: GameServer) {
    this.id = id;
    this.name = name;
    this.server = server;
    this.respawn();
  }

  respawn() {
    const x = Math.random() * (WORLD_SIZE - 200) + 100;
    const y = Math.random() * (WORLD_SIZE - 200) + 100;
    const color = `hsl(${Math.random() * 360}, 60%, 50%)`;
    this.snake = new Snake(this.id, this.name, x, y, color);
    this.server.getSnakes().set(this.id, this.snake);
    this.targetAngle = this.snake.heading;
  }

  update(dt: number) {
    if (this.snake.isDead) return;

    this.changeDirTimer -= dt;

    const head = this.snake.segments[0];
    
    // 1. Avoid walls
    const margin = 200;
    let avoidWall = false;
    let wallAvoidAngle = 0;
    
    if (head.x < margin) { avoidWall = true; wallAvoidAngle = 0; }
    else if (head.x > WORLD_SIZE - margin) { avoidWall = true; wallAvoidAngle = Math.PI; }
    else if (head.y < margin) { avoidWall = true; wallAvoidAngle = Math.PI / 2; }
    else if (head.y > WORLD_SIZE - margin) { avoidWall = true; wallAvoidAngle = -Math.PI / 2; }

    if (avoidWall) {
      this.targetAngle = wallAvoidAngle;
      this.snake.heading = this.lerpAngle(this.snake.heading, this.targetAngle, dt * 5);
      return;
    }

    // 2. Avoid other snakes
    const snakes = Array.from(this.server.getSnakes().values());
    let closestThreatDist = 300;
    let threatAngle = null;

    for (const other of snakes) {
      if (other.id === this.id || other.isDead) continue;
      
      for (const seg of other.segments) {
        const dist = distance(head, seg);
        if (dist < closestThreatDist) {
          closestThreatDist = dist;
          threatAngle = vectorToAngle({ x: seg.x - head.x, y: seg.y - head.y });
        }
      }
    }

    if (threatAngle !== null) {
      // Steer away from threat
      this.targetAngle = threatAngle + Math.PI; // opposite direction
      this.snake.heading = this.lerpAngle(this.snake.heading, this.targetAngle, dt * 8);
      this.snake.boost = closestThreatDist < 150 && this.snake.score > 10;
      return;
    }

    // 3. Seek food
    if (this.changeDirTimer <= 0) {
      this.changeDirTimer = 0.5 + Math.random();
      
      const foods = Array.from(this.server.getFoods().values());
      let closestFoodDist = 800;
      let closestFood = null;

      for (const food of foods) {
        const dist = distance(head, food.position);
        if (dist < closestFoodDist) {
          closestFoodDist = dist;
          closestFood = food;
        }
      }

      if (closestFood) {
        this.targetAngle = vectorToAngle({ x: closestFood.position.x - head.x, y: closestFood.position.y - head.y });
      } else {
        // Random wander
        this.targetAngle += (Math.random() - 0.5) * Math.PI;
      }
    }

    this.snake.heading = this.lerpAngle(this.snake.heading, this.targetAngle, dt * 3);
    this.snake.boost = false;
  }

  private lerpAngle(a: number, b: number, t: number): number {
    // Shortest path angle interpolation
    let diff = b - a;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    return a + diff * t;
  }
}
