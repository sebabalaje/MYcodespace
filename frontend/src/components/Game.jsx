import { useEffect, useRef, useState } from 'react';
import GameEngine from '@/utils/GameEngine';
import audioManager from '@/utils/AudioManager';
import Menu from '@/components/Menu';
import HUD from '@/components/HUD';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Game = () => {
  const canvasRef = useRef(null);
  const gameEngineRef = useRef(null);
  const [gameState, setGameState] = useState('menu');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameStats, setGameStats] = useState({
    score: 0,
    health: 3,
    survivalTime: 0,
    enemiesKilled: 0,
    activePowerups: [],
    combo: 0,
    comboMultiplier: 1,
    comboTimeLeft: 0,
    wave: 1
  });
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    if (gameState === 'menu' || gameState === 'gameover') {
      fetchLeaderboard();
    }
  }, [gameState]);

  const fetchLeaderboard = async () => {
    try {
      const response = await axios.get(`${API}/leaderboard?limit=10`);
      setLeaderboard(response.data);
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
    }
  };

  const submitScore = async (playerName) => {
    try {
      await axios.post(`${API}/scores`, {
        player_name: playerName,
        score: gameStats.score,
        survival_time: gameStats.survivalTime,
        enemies_killed: gameStats.enemiesKilled
      });
      await fetchLeaderboard();
    } catch (error) {
      console.error('Failed to submit score:', error);
    }
  };

  const startGame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    audioManager.init();
    audioManager.resume();
    audioManager.uiClick();

    setGameState('playing');
    
    const engine = new GameEngine(canvas, (stats) => {
      setGameStats(stats);
    });

    engine.onGameOver = (finalStats) => {
      setGameStats(finalStats);
      setGameState('gameover');
    };

    engine.onPause = (isPaused) => {
      setPaused(isPaused);
    };

    gameEngineRef.current = engine;
    engine.start();
  };

  const togglePauseFromUI = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.togglePause();
    }
  };

  const toggleMute = () => {
    audioManager.init();
    const isMuted = audioManager.toggleMute();
    setMuted(isMuted);
    if (isMuted) {
      audioManager.stopMenuMusic();
    } else if (gameState !== 'playing') {
      audioManager.startMenuMusic();
    }
  };

  const restartGame = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.cleanup();
    }
    setPaused(false);
    setGameStats({
      score: 0,
      health: 3,
      survivalTime: 0,
      enemiesKilled: 0,
      activePowerups: [],
      combo: 0,
      comboMultiplier: 1,
      comboTimeLeft: 0,
      wave: 1
    });
    startGame();
  };

  const returnToMenu = () => {
    if (gameEngineRef.current) {
      gameEngineRef.current.cleanup();
    }
    setPaused(false);
    setGameState('menu');
  };

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && gameEngineRef.current && gameState === 'playing') {
        gameEngineRef.current.forcePause();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [gameState]);

  useEffect(() => {
    const handleFirstInteraction = () => {
      audioManager.init();
      audioManager.resume();
      if (gameState !== 'playing' && !muted) {
        audioManager.startMenuMusic();
      }
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    window.addEventListener('pointerdown', handleFirstInteraction);
    window.addEventListener('keydown', handleFirstInteraction);
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gameState === 'playing') {
      audioManager.stopMenuMusic();
    } else if (audioManager.initialized && !muted) {
      audioManager.startMenuMusic();
    }
  }, [gameState, muted]);

  useEffect(() => {
    return () => {
      if (gameEngineRef.current) {
        gameEngineRef.current.cleanup();
      }
      audioManager.stopMenuMusic();
    };
  }, []);

  return (
    <div className="game-container" data-testid="game-container">
      <canvas 
        ref={canvasRef} 
        className="game-canvas"
        width={800}
        height={600}
        data-testid="game-canvas"
      />
      
      <div className="crt-overlay"></div>

      <button
        className="sound-toggle"
        onClick={toggleMute}
        data-testid="sound-toggle-button"
        aria-label={muted ? 'Unmute' : 'Mute'}
      >
        {muted ? 'SOUND: OFF' : 'SOUND: ON'}
      </button>

      {gameState === 'playing' && (
        <button
          className="pause-toggle"
          onClick={togglePauseFromUI}
          data-testid="pause-toggle-button"
        >
          {paused ? 'RESUME' : 'PAUSE'}
        </button>
      )}

      {gameState === 'playing' && paused && (
        <div className="pause-menu" data-testid="pause-menu">
          <div className="pause-content">
            <h2 className="pause-title">PAUSED</h2>
            <p className="pause-hint">PRESS ESC OR P TO RESUME</p>
            <div className="pause-actions">
              <button 
                className="arcade-button" 
                onClick={togglePauseFromUI}
                data-testid="resume-game-button"
              >
                RESUME
              </button>
              <button 
                className="arcade-button secondary" 
                onClick={returnToMenu}
                data-testid="quit-to-menu-button"
              >
                QUIT TO MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {gameState === 'playing' && (
        <HUD 
          score={gameStats.score}
          health={gameStats.health}
          survivalTime={gameStats.survivalTime}
          activePowerups={gameStats.activePowerups}
          combo={gameStats.combo}
          comboMultiplier={gameStats.comboMultiplier}
          comboTimeLeft={gameStats.comboTimeLeft}
          wave={gameStats.wave}
        />
      )}

      {gameState === 'menu' && (
        <Menu 
          type="start"
          onStart={startGame}
          leaderboard={leaderboard}
        />
      )}

      {gameState === 'gameover' && (
        <Menu 
          type="gameover"
          stats={gameStats}
          onRestart={restartGame}
          onMenu={returnToMenu}
          onSubmitScore={submitScore}
          leaderboard={leaderboard}
        />
      )}
    </div>
  );
};

export default Game;