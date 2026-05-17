import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RefreshCcw, MousePointer2, Zap } from 'lucide-react';

// --- Constants ---
const WORLD_SIZE = 4000;
const INITIAL_SPEED = 3;
const BOOST_SPEED = 6;
const SEGMENT_DISTANCE = 5; // Distance between segments in the segment list
const FOOD_COUNT = 400;
const BOT_COUNT = 15;
const COLORS = [
  '#FF3E3E', '#3EABFF', '#3EFF4B', '#FFD43E', '#FF3ED4', '#3EFFF3', '#A03EFF', '#FFA03E'
];
const BOT_NAMES = [
  'Slytherin', 'NeonViper', 'AlphaSnake', 'Zenith', 'Shadow',
  'Phantom', 'Bolt', 'Hydra', 'Vortex', 'Krait', 'Asp', 'Python',
  'Mamba', 'Cobra', 'Anaconda', 'Rattler', 'Copperhead', 'Sidewinder'
];

interface Point {
  x: number;
  y: number;
}

interface Food {
  x: number;
  y: number;
  value: number;
  color: string;
  size: number;
}

class Snake {
  id: string;
  name: string;
  points: Point[]; // trail of core points for logic
  segments: Point[]; // subset of points for rendering
  angle: number;
  targetAngle: number;
  speed: number;
  color: string;
  isBoosting: boolean;
  length: number;
  score: number;
  dead: boolean;

  constructor(id: string, name: string, x: number, y: number, color: string) {
    this.id = id;
    this.name = name;
    this.points = [];
    // Initialize points
    for (let i = 0; i < 20; i++) {
       this.points.push({ x: x - i * INITIAL_SPEED, y });
    }
    this.angle = 0;
    this.targetAngle = 0;
    this.speed = INITIAL_SPEED;
    this.color = color;
    this.isBoosting = false;
    this.length = 20;
    this.score = 20;
    this.dead = false;
  }

  update(targetX: number, targetY: number, worldWidth: number, worldHeight: number) {
    if (this.dead) return;

    // Smooth angle adjustment
    const dx = targetX - this.points[0].x;
    const dy = targetY - this.points[0].y;
    this.targetAngle = Math.atan2(dy, dx);

    let diff = this.targetAngle - this.angle;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.angle += diff * 0.1;

    this.speed = this.isBoosting && this.score > 20 ? BOOST_SPEED : INITIAL_SPEED;

    // Movement
    const head = this.points[0];
    const newHead = {
      x: head.x + Math.cos(this.angle) * this.speed,
      y: head.y + Math.sin(this.angle) * this.speed,
    };

    // Bounding Box (Circular/Wrap or Bounce? User said bounded game arena)
    // We'll keep them inside the bounds
    newHead.x = Math.max(0, Math.min(worldWidth, newHead.x));
    newHead.y = Math.max(0, Math.min(worldHeight, newHead.y));

    this.points.unshift(newHead);

    // Maintain length based on score
    const targetPointCount = Math.floor(this.score * 1.5);
    if (this.points.length > targetPointCount) {
      const removed = this.points.pop();
      // If boosting, shed mass
      if (this.isBoosting && this.score > 20) {
        this.score -= 0.1;
        // Return removed point as possible food location handled by game loop
        return removed; 
      }
    }
    
    return null;
  }

  getHead() {
    return this.points[0];
  }

  getBody() {
    return this.points.slice(1);
  }
}

export default function SnakeGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [player, setPlayer] = useState<Snake | null>(null);
  const [bots, setBots] = useState<Snake[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [gameState, setGameState] = useState<'IDLE' | 'PLAYING' | 'GAMEOVER'>('IDLE');
  const [highScores, setHighScores] = useState<{name: string, score: number}[]>([]);
  const [playerScore, setPlayerScore] = useState(0);

  const requestRef = useRef<number>(null);
  const mouseRef = useRef<Point>({ x: 0, y: 0 });
  const isMouseDownRef = useRef(false);

  // Helper for spawning food
  const createFood = (x?: number, y?: number, isBig = false): Food => {
    const val = isBig ? 5 + Math.random() * 10 : 1;
    return {
      x: x ?? Math.random() * WORLD_SIZE,
      y: y ?? Math.random() * WORLD_SIZE,
      value: val,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      size: isBig ? 6 + Math.random() * 4 : 2 + Math.random() * 3
    };
  };

  const spawnBot = () => {
     const x = Math.random() * WORLD_SIZE;
     const y = Math.random() * WORLD_SIZE;
     const color = COLORS[Math.floor(Math.random() * COLORS.length)];
     const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
     const bot = new Snake(Math.random().toString(36).substr(2, 9), name, x, y, color);
     bot.score = 20 + Math.random() * 100;
     return bot;
  };

  const initGame = useCallback(() => {
    const p = new Snake('player', 'You', WORLD_SIZE / 2, WORLD_SIZE / 2, '#FFFFFF');
    const initialBots = [];
    for (let i = 0; i < BOT_COUNT; i++) {
      initialBots.push(spawnBot());
    }
    const initialFoods = [];
    for (let i = 0; i < FOOD_COUNT; i++) {
      initialFoods.push(createFood());
    }

    setPlayer(p);
    setBots(initialBots);
    setFoods(initialFoods);
    setGameState('PLAYING');
    setPlayerScore(20);
  }, []);

  const handleRestart = () => {
    initGame();
  };

  useEffect(() => {
    const observeTarget = containerRef.current;
    if (!observeTarget) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        });
      }
    });

    resizeObserver.observe(observeTarget);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (gameState !== 'PLAYING' || !player) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let localBots = [...bots];
    let localFoods = [...foods];
    let localPlayer = player;

    const animate = (time: number) => {
      // 1. Update Game State
      // Player
      localPlayer.isBoosting = isMouseDownRef.current;
      const shed = localPlayer.update(
        localPlayer.points[0].x + (mouseRef.current.x - dimensions.width / 2),
        localPlayer.points[0].y + (mouseRef.current.y - dimensions.height / 2),
        WORLD_SIZE,
        WORLD_SIZE
      );
      if (shed && Math.random() > 0.8) localFoods.push(createFood(shed.x, shed.y));

      // Bots
      localBots.forEach(bot => {
        // AI Logic: Wander or Chase
        // Randomly change target angle slightly
        if (Math.random() > 0.95) {
          bot.targetAngle += (Math.random() - 0.5) * 2;
        }

        // Avoidance: Check ahead
        const head = bot.points[0];
        const aheadX = head.x + Math.cos(bot.angle) * 100;
        const aheadY = head.y + Math.sin(bot.angle) * 100;
        
        // Simple wall avoidance
        if (aheadX < 0 || aheadX > WORLD_SIZE || aheadY < 0 || aheadY > WORLD_SIZE) {
           bot.targetAngle += Math.PI / 2;
        }

        const bShed = bot.update(
          head.x + Math.cos(bot.targetAngle) * 100,
          head.y + Math.sin(bot.targetAngle) * 100,
          WORLD_SIZE,
          WORLD_SIZE
        );
        if (bShed && Math.random() > 0.9) localFoods.push(createFood(bShed.x, bShed.y));
      });

      // Food Collision & Growth
      const checkFood = (snake: Snake) => {
        const head = snake.points[0];
        for (let i = localFoods.length - 1; i >= 0; i--) {
          const f = localFoods[i];
          const dist = Math.hypot(head.x - f.x, head.y - f.y);
          if (dist < 15 + f.size) {
            snake.score += f.value;
            localFoods.splice(i, 1);
            if (localFoods.length < FOOD_COUNT) {
               localFoods.push(createFood());
            }
          }
        }
      };
      
      checkFood(localPlayer);
      localBots.forEach(checkFood);

      // Snake Collision
      const snakes = [localPlayer, ...localBots];
      snakes.forEach(s => {
        if (s.dead) return;
        const head = s.points[0];
        
        snakes.forEach(other => {
          if (s === other) return; // Don't collide with self
          
          // Check collision with other snake's body
          // We check every Nth point for performance and smoothness
          for (let i = 0; i < other.points.length; i += 5) {
            const p = other.points[i];
            const dist = Math.hypot(head.x - p.x, head.y - p.y);
            const bodyRadius = Math.min(15, 8 + other.score / 20);
            if (dist < bodyRadius + 5) {
              s.dead = true;
              // Explode into food
              for (let j = 0; j < s.points.length; j += 10) {
                 localFoods.push(createFood(s.points[j].x, s.points[j].y, true));
              }
            }
          }
        });
      });

      // Cleanup dead bots and spawn new ones
      localBots = localBots.filter(b => !b.dead);
      while (localBots.length < BOT_COUNT) {
        localBots.push(spawnBot());
      }

      // Check if player died
      if (localPlayer.dead) {
        setGameState('GAMEOVER');
        return;
      }

      // 2. Render
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, dimensions.width, dimensions.height);

      ctx.save();
      // Camera Transform
      const camX = -localPlayer.points[0].x + dimensions.width / 2;
      const camY = -localPlayer.points[0].y + dimensions.height / 2;
      ctx.translate(camX, camY);

      // Draw Grid
      ctx.strokeStyle = '#1a1a20';
      ctx.lineWidth = 1;
      const gridSize = 100;
      const startX = Math.floor(localPlayer.points[0].x / gridSize) * gridSize - 1000;
      const endX = startX + 2000;
      const startY = Math.floor(localPlayer.points[0].y / gridSize) * gridSize - 1000;
      const endY = startY + 2000;

      for (let x = startX; x <= endX; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
      for (let y = startY; y <= endY; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }

      // Draw World Borders
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 5;
      ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);

      // Draw Food
      localFoods.forEach(f => {
        ctx.shadowBlur = 10;
        ctx.shadowColor = f.color;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Draw Snakes
      const drawSnake = (s: Snake) => {
        const radius = Math.min(20, 10 + s.score / 25);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        // Draw Shadow/Glow
        ctx.shadowBlur = 15;
        ctx.shadowColor = s.color;
        
        // Draw connection/body
        ctx.strokeStyle = s.color;
        ctx.lineWidth = radius * 2;
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        // We skip some points for drawing performance/smoothness if needed, 
        // but for short lengths it's fine. 
        // Using quadratic curves for ultra smooth look.
        for (let i = 1; i < s.points.length - 2; i++) {
          const xc = (s.points[i].x + s.points[i + 1].x) / 2;
          const yc = (s.points[i].y + s.points[i + 1].y) / 2;
          ctx.quadraticCurveTo(s.points[i].x, s.points[i].y, xc, yc);
        }
        ctx.stroke();
        
        // Draw Head
        ctx.shadowBlur = 0;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.points[0].x, s.points[0].y, radius * 1.2, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = 'white';
        const eyeOffset = radius * 0.5;
        const eyeSize = radius * 0.3;
        const angle = s.angle;
        
        ctx.beginPath();
        ctx.arc(
          s.points[0].x + Math.cos(angle + 0.5) * eyeOffset,
          s.points[0].y + Math.sin(angle + 0.5) * eyeOffset,
          eyeSize, 0, Math.PI * 2
        );
        ctx.arc(
          s.points[0].x + Math.cos(angle - 0.5) * eyeOffset,
          s.points[0].y + Math.sin(angle - 0.5) * eyeOffset,
          eyeSize, 0, Math.PI * 2
        );
        ctx.fill();
        
        // Name
        ctx.fillStyle = 'white';
        ctx.font = '12px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(s.name, s.points[0].x, s.points[0].y - radius - 10);
      };

      localBots.forEach(drawSnake);
      drawSnake(localPlayer);

      ctx.restore();

      // Update High Scores and Player Score state for UI
      setPlayerScore(Math.floor(localPlayer.score));
      const allSnakes = [localPlayer, ...localBots].map(s => ({ name: s.name, score: Math.floor(s.score) }));
      allSnakes.sort((a, b) => b.score - a.score);
      setHighScores(allSnakes.slice(0, 5));

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState, player, bots, foods, dimensions]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const handleInteractionStart = () => {
    isMouseDownRef.current = true;
  };

  const handleInteractionEnd = () => {
    isMouseDownRef.current = false;
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isMouseDownRef.current = true;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isMouseDownRef.current = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full bg-[#0a0a0c] overflow-hidden select-none cursor-crosshair"
      onMouseMove={handleMouseMove}
      onMouseDown={handleInteractionStart}
      onMouseUp={handleInteractionEnd}
      onTouchStart={handleInteractionStart}
      onTouchEnd={handleInteractionEnd}
      onTouchMove={(e) => {
        const touch = e.touches[0];
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          mouseRef.current = {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
          };
        }
      }}
    >
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="block"
      />

      {/* --- HUD --- */}
      <AnimatePresence>
        {gameState === 'PLAYING' && (
          <>
            {/* Leaderboard */}
            <motion.div 
              initial={{ x: 20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 20, opacity: 0 }}
              className="absolute top-[20px] right-[20px] w-[200px] p-[15px] glass pointer-events-auto"
            >
              <h3 className="text-[12px] uppercase tracking-[1px] text-[#888] mb-[10px] border-b border-white/10 pb-[5px] font-sans font-bold">
                Leaderboard
              </h3>
              <div className="space-y-1">
                {highScores.map((s, i) => (
                  <div key={i} className={`flex justify-between items-center text-[13px] ${s.name === 'You' ? 'text-[#00ffcc] font-bold' : 'text-white'}`}>
                    <span className="truncate w-32">{i + 1}. {s.name}</span>
                    <span>{s.score}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Stats */}
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="absolute bottom-[20px] left-[20px] px-[20px] py-[10px] glass font-mono text-[12px] text-[#aaa] pointer-events-auto flex items-center gap-4"
            >
              <div className="flex items-center gap-4">
                <span><strong className="text-white">#{highScores.findIndex(s => s.name === 'You') + 1}</strong></span>
                <span>LENGTH: <strong className="text-white">{playerScore}</strong></span>
                <span>POS: <strong className="text-white">{player ? `${Math.floor(player.points[0].x)}, ${Math.floor(player.points[0].y)}` : '0, 0'}</strong></span>
              </div>
            </motion.div>

            {/* Minimap (Added as per Immersive theme) */}
            <div className="absolute bottom-[20px] right-[20px] w-[120px] height-[120px] bg-white/5 border border-white/20 rounded-[4px] overflow-hidden pointer-events-none" style={{ height: '120px' }}>
              {player && (
                <div 
                  className="absolute w-1 h-1 bg-[#00ffcc] rounded-full shadow-[0_0_5px_#00ffcc]"
                  style={{ 
                    left: `${(player.points[0].x / WORLD_SIZE) * 100}%`,
                    top: `${(player.points[0].y / WORLD_SIZE) * 100}%`
                  }}
                />
              )}
              {bots.map(b => (
                <div 
                  key={b.id}
                  className="absolute w-1 h-1 bg-white/40 rounded-full"
                  style={{ 
                    left: `${(b.points[0].x / WORLD_SIZE) * 100}%`,
                    top: `${(b.points[0].y / WORLD_SIZE) * 100}%`
                  }}
                />
              ))}
            </div>

            {/* Instruction / Boost hint */}
            <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-6 text-white/30 text-[10px] uppercase font-bold tracking-[0.2em] pointer-events-none">
              <div className="flex items-center gap-2 italic">
                <MousePointer2 className="w-3 h-3" />
                <span>Move Mouse to Steer</span>
              </div>
              <div className="flex items-center gap-2 italic">
                <Zap className="w-3 h-3" />
                <span>Hold Click to Boost</span>
              </div>
            </div>
          </>
        )}

        {gameState === 'IDLE' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-[#050505] z-50 pointer-events-auto"
          >
            <motion.h1 
              initial={{ y: -20 }}
              animate={{ y: 0 }}
              className="text-6xl font-black text-white italic tracking-tighter mb-2"
            >
              NEON<span className="text-[#00ffcc]">VIPER</span>.IO
            </motion.h1>
            <p className="text-white/40 text-sm mb-8 tracking-[10px] uppercase">A SLITHER CLONE</p>
            <button 
              onClick={initGame}
              className="px-12 py-4 bg-white hover:bg-[#00ffcc] text-black font-bold tracking-[2px] uppercase rounded-[2px] transition-all hover:scale-105 active:scale-95"
            >
              Enter Arena
            </button>
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-50 pointer-events-auto"
          >
            <h2 className="text-[48px] font-bold text-[#ff3333] uppercase tracking-[10px] mb-[10px]">WASTED</h2>
            <p className="text-[18px] text-[#888] mb-[30px]">Your length: <span className="text-[#fff]">{playerScore}</span></p>
            <button 
              onClick={handleRestart}
              className="px-[40px] py-[12px] bg-white text-black font-bold uppercase tracking-[2px] rounded-[2px] transition-all hover:bg-[#00ffcc] hover:scale-105"
            >
              Respawn
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
