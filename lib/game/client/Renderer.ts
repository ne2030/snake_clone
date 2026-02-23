import { GameSnapshot, Vector2 } from '../shared/types';
import { WORLD_SIZE, SNAKE_RADIUS, FOOD_RADIUS } from '../shared/constants';

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  camera: Vector2 = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
  width: number = 0;
  height: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  render(snapshot: GameSnapshot, myId: string) {
    this.ctx.fillStyle = '#0f172a'; // slate-900
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Find my snake to center camera
    const mySnake = snapshot.snakes.find(s => s.id === myId);
    if (mySnake && mySnake.segments.length > 0) {
      // Smooth camera follow
      this.camera.x += (mySnake.segments[0].x - this.camera.x) * 0.1;
      this.camera.y += (mySnake.segments[0].y - this.camera.y) * 0.1;
    }

    this.ctx.save();
    
    // Center camera
    this.ctx.translate(this.width / 2 - this.camera.x, this.height / 2 - this.camera.y);

    this.drawGrid();
    this.drawBounds();
    this.drawFoods(snapshot);
    this.drawSnakes(snapshot, myId);

    this.ctx.restore();
  }

  private drawGrid() {
    this.ctx.strokeStyle = '#1e293b'; // slate-800
    this.ctx.lineWidth = 2;
    const gridSize = 100;

    const startX = Math.floor((this.camera.x - this.width / 2) / gridSize) * gridSize;
    const endX = startX + this.width + gridSize;
    const startY = Math.floor((this.camera.y - this.height / 2) / gridSize) * gridSize;
    const endY = startY + this.height + gridSize;

    this.ctx.beginPath();
    for (let x = startX; x <= endX; x += gridSize) {
      if (x >= 0 && x <= WORLD_SIZE) {
        this.ctx.moveTo(x, Math.max(0, startY));
        this.ctx.lineTo(x, Math.min(WORLD_SIZE, endY));
      }
    }
    for (let y = startY; y <= endY; y += gridSize) {
      if (y >= 0 && y <= WORLD_SIZE) {
        this.ctx.moveTo(Math.max(0, startX), y);
        this.ctx.lineTo(Math.min(WORLD_SIZE, endX), y);
      }
    }
    this.ctx.stroke();
  }

  private drawBounds() {
    this.ctx.strokeStyle = '#ef4444'; // red-500
    this.ctx.lineWidth = 10;
    this.ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  }

  private drawFoods(snapshot: GameSnapshot) {
    for (const food of snapshot.foods) {
      // Only draw if on screen
      if (
        food.position.x < this.camera.x - this.width / 2 - FOOD_RADIUS ||
        food.position.x > this.camera.x + this.width / 2 + FOOD_RADIUS ||
        food.position.y < this.camera.y - this.height / 2 - FOOD_RADIUS ||
        food.position.y > this.camera.y + this.height / 2 + FOOD_RADIUS
      ) {
        continue;
      }

      this.ctx.beginPath();
      this.ctx.arc(food.position.x, food.position.y, FOOD_RADIUS, 0, Math.PI * 2);
      this.ctx.fillStyle = food.color;
      this.ctx.fill();
      
      // Glow
      this.ctx.shadowBlur = 10;
      this.ctx.shadowColor = food.color;
      this.ctx.fill();
      this.ctx.shadowBlur = 0;
    }
  }

  private drawSnakes(snapshot: GameSnapshot, myId: string) {
    for (const snake of snapshot.snakes) {
      if (snake.segments.length === 0) continue;

      const isMe = snake.id === myId;

      // Draw body
      this.ctx.beginPath();
      this.ctx.moveTo(snake.segments[0].x, snake.segments[0].y);
      for (let i = 1; i < snake.segments.length; i++) {
        this.ctx.lineTo(snake.segments[i].x, snake.segments[i].y);
      }
      this.ctx.strokeStyle = snake.color;
      this.ctx.lineWidth = SNAKE_RADIUS * 2;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.stroke();

      // Draw head
      const head = snake.segments[0];
      this.ctx.beginPath();
      this.ctx.arc(head.x, head.y, SNAKE_RADIUS + 2, 0, Math.PI * 2);
      this.ctx.fillStyle = '#ffffff';
      this.ctx.fill();
      
      // Draw name
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      this.ctx.font = '14px Inter, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.fillText(snake.name, head.x, head.y - SNAKE_RADIUS - 10);
    }
  }
}
