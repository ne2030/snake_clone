import { Vector2 } from '../shared/types';
import { WORLD_SIZE, SNAKE_SPEED, SNAKE_BOOST_SPEED, INITIAL_LENGTH, FOOD_VALUE, SEGMENT_DISTANCE } from '../shared/constants';
import { angleToVector } from '../shared/math';

export class Snake {
  id: string;
  name: string;
  color: string;
  segments: Vector2[] = [];
  score: number = 0;
  heading: number = 0;
  boost: boolean = false;
  isDead: boolean = false;
  targetLength: number = INITIAL_LENGTH;
  
  // For smooth movement
  distanceTraveled: number = 0;

  constructor(id: string, name: string, x: number, y: number, color: string) {
    this.id = id;
    this.name = name;
    this.color = color;
    this.heading = Math.random() * Math.PI * 2;
    for (let i = 0; i < INITIAL_LENGTH; i++) {
      this.segments.push({ x, y });
    }
  }

  update(dt: number) {
    if (this.isDead) return;

    const speed = this.boost && this.score > 0 ? SNAKE_BOOST_SPEED : SNAKE_SPEED;
    if (this.boost && this.score > 0) {
      this.score -= dt * 10; // Lose score while boosting
      if (this.score < 0) this.score = 0;
      this.targetLength = Math.max(INITIAL_LENGTH, Math.floor(this.score / FOOD_VALUE) + INITIAL_LENGTH);
    }

    const moveDist = speed * dt;
    this.distanceTraveled += moveDist;

    const dir = angleToVector(this.heading);
    const newHead = {
      x: this.segments[0].x + dir.x * moveDist,
      y: this.segments[0].y + dir.y * moveDist,
    };

    // Wall collision
    if (newHead.x < 0 || newHead.x > WORLD_SIZE || newHead.y < 0 || newHead.y > WORLD_SIZE) {
      this.isDead = true;
      return;
    }

    // Move segments
    if (this.distanceTraveled >= SEGMENT_DISTANCE) {
      this.distanceTraveled -= SEGMENT_DISTANCE;
      this.segments.unshift(newHead);
      
      // Trim tail if longer than target
      while (this.segments.length > this.targetLength) {
        this.segments.pop();
      }
    } else {
      // Just update head position for smooth interpolation
      this.segments[0] = newHead;
    }
  }

  eat(value: number) {
    this.score += value;
    this.targetLength = Math.floor(this.score / FOOD_VALUE) + INITIAL_LENGTH;
  }
}
