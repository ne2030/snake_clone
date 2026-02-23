'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GameClient } from '../lib/game/client/GameClient';
import { Renderer } from '../lib/game/client/Renderer';
import { vectorToAngle } from '../lib/game/shared/math';

export default function Game() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clientRef = useRef<GameClient | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'dead'>('menu');
  const gameStateRef = useRef(gameState);
  
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const [score, setScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [name, setName] = useState('');
  const [leaderboard, setLeaderboard] = useState<{ id: string; name: string; score: number }[]>([]);

  // Input state
  const mousePos = useRef({ x: 0, y: 0 });
  const isBoosting = useRef(false);

  const [myId, setMyId] = useState('');

  useEffect(() => {
    if (!canvasRef.current) return;

    const newClient = new GameClient();
    const newRenderer = new Renderer(canvasRef.current);

    newClient.onConnect = () => {
      setMyId(newClient.myId);
    };

    newClient.onDeath = (s: number) => {
      setGameState('dead');
      setFinalScore(s);
    };

    clientRef.current = newClient;
    rendererRef.current = newRenderer;

    let animationFrameId: number;

    const loop = () => {
      // We use the ref to get the latest gameState without adding it to dependencies
      if (gameStateRef.current === 'playing') {
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const dx = mousePos.current.x - centerX;
        const dy = mousePos.current.y - centerY;
        const heading = vectorToAngle({ x: dx, y: dy });
        
        newClient.updateInput(heading, isBoosting.current);
      }

      const snapshot = newClient.getInterpolatedState();
      if (snapshot) {
        newRenderer.render(snapshot, newClient.myId);
        
        if (Math.random() < 0.1) {
          const mySnake = snapshot.snakes.find(s => s.id === newClient.myId);
          if (mySnake) setScore(Math.floor(mySnake.score));
          setLeaderboard(snapshot.leaderboard);
        }
      }
      
      animationFrameId = requestAnimationFrame(loop);
    };

    loop();

    return () => {
      cancelAnimationFrame(animationFrameId);
      newClient.disconnect();
    };
  }, []); // Empty dependency array so it only runs once

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mousePos.current = { x: e.clientX, y: e.clientY };
    };
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) isBoosting.current = true;
    };
    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) isBoosting.current = false;
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') isBoosting.current = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') isBoosting.current = false;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientRef.current && name.trim()) {
      clientRef.current.join(name.trim());
      setGameState('playing');
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-900 text-slate-100 font-sans">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block"
      />

      {gameState === 'playing' && (
        <>
          {/* Score */}
          <div className="absolute top-4 left-4 bg-slate-800/80 backdrop-blur px-4 py-2 rounded-xl border border-slate-700 shadow-lg">
            <div className="text-sm text-slate-400 font-medium uppercase tracking-wider">Score</div>
            <div className="text-2xl font-bold font-mono">{score}</div>
          </div>

          {/* Leaderboard */}
          <div className="absolute top-4 right-4 bg-slate-800/80 backdrop-blur p-4 rounded-xl border border-slate-700 shadow-lg w-64">
            <div className="text-sm text-slate-400 font-medium uppercase tracking-wider mb-3">Leaderboard</div>
            <div className="space-y-2">
              {leaderboard.map((entry, i) => (
                <div key={entry.id} className={`flex justify-between items-center ${entry.id === myId ? 'text-emerald-400 font-bold' : 'text-slate-300'}`}>
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-slate-500 text-xs w-4">{i + 1}.</span>
                    <span className="truncate">{entry.name}</span>
                  </div>
                  <span className="font-mono text-sm">{entry.score}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Controls hint */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-slate-500 text-sm bg-slate-900/50 px-4 py-2 rounded-full backdrop-blur pointer-events-none">
            Mouse to steer • Click or Space to boost
          </div>
        </>
      )}

      {(gameState === 'menu' || gameState === 'dead') && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-slate-900 p-8 rounded-2xl border border-slate-800 shadow-2xl max-w-md w-full mx-4">
            <h1 className="text-4xl font-bold tracking-tight mb-2 text-center text-white">
              {gameState === 'dead' ? 'Game Over' : 'Snake.io'}
            </h1>
            
            {gameState === 'dead' && (
              <div className="text-center mb-8">
                <div className="text-slate-400 mb-1">Final Score</div>
                <div className="text-5xl font-mono font-bold text-emerald-400">{finalScore}</div>
              </div>
            )}

            <form onSubmit={handleJoin} className="space-y-4 mt-8">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-400 mb-1">
                  Nickname
                </label>
                <input
                  type="text"
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={15}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
                  placeholder="Enter your name..."
                  autoFocus
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-lg py-3 rounded-xl transition-colors shadow-lg shadow-emerald-500/20"
              >
                {gameState === 'dead' ? 'Play Again' : 'Play Now'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
