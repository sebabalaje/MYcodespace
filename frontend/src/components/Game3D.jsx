import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GameEngine3D from '@/utils/GameEngine3D';
import audioManager from '@/utils/AudioManager';
import Menu from '@/components/Menu';
import HUD from '@/components/HUD';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Game3D = () => {
  const containerRef = useRef(null);
  const engineRef = useRef(null);
  const navigate = useNavigate();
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

  const fetchLeaderboard = async () => {
    try {
      const res = await axios.get(`${API}/leaderboard?limit=10`);
      setLeaderboard(res.data);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (gameState === 'menu' || gameState === 'gameover') fetchLeaderboard();
  }, [gameState]);

  const submitScore = async (playerName) => {
    try {
      await axios.post(`${API}/scores`, {
        player_name: `${playerName} [3D]`,
        score: gameStats.score,
        survival_time: gameStats.survivalTime,
        enemies_killed: gameStats.enemiesKilled
      });
      await fetchLeaderboard();
    } catch (e) { console.error(e); }
  };

  const startGame = () => {
    if (!containerRef.current) return;
    audioManager.init();
    audioManager.resume();
    audioManager.uiClick();
    setGameState('playing');

    const engine = new GameEngine3D(containerRef.current, (stats) => setGameStats(stats));
    engine.onGameOver = (final) => {
      setGameStats(final);
      setGameState('gameover');
    };
    engine.onPause = (isPaused) => setPaused(isPaused);
    engineRef.current = engine;
    engine.start();
  };

  const togglePauseFromUI = () => engineRef.current?.togglePause();

  const toggleMute = () => {
    audioManager.init();
    setMuted(audioManager.toggleMute());
  };

  const restartGame = () => {
    engineRef.current?.cleanup();
    setPaused(false);
    setGameStats({
      score: 0, health: 3, survivalTime: 0, enemiesKilled: 0,
      activePowerups: [], combo: 0, comboMultiplier: 1, comboTimeLeft: 0, wave: 1
    });
    startGame();
  };

  const returnToMenu = () => {
    engineRef.current?.cleanup();
    setPaused(false);
    setGameState('menu');
  };

  const exitTo2D = () => {
    engineRef.current?.cleanup();
    navigate('/');
  };

  useEffect(() => {
    return () => engineRef.current?.cleanup();
  }, []);

  return (
    <div className="game-container" data-testid="game-container-3d">
      <div 
        ref={containerRef} 
        className="game-canvas-3d"
        data-testid="game-canvas-3d"
      />

      <div className="crt-overlay" style={{ pointerEvents: 'none' }}></div>

      <button
        className="sound-toggle"
        onClick={toggleMute}
        data-testid="sound-toggle-button"
      >
        {muted ? 'SOUND: OFF' : 'SOUND: ON'}
      </button>

      <button
        className="mode-toggle"
        onClick={exitTo2D}
        data-testid="exit-3d-button"
      >
        EXIT 3D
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
              <button className="arcade-button" onClick={togglePauseFromUI} data-testid="resume-game-button">RESUME</button>
              <button className="arcade-button secondary" onClick={returnToMenu} data-testid="quit-to-menu-button">QUIT TO MENU</button>
            </div>
          </div>
        </div>
      )}

      {gameState === 'playing' && (
        <HUD 
          score={gameStats.score}
          health={gameStats.health}
          activePowerups={gameStats.activePowerups}
          combo={gameStats.combo}
          comboMultiplier={gameStats.comboMultiplier}
          comboTimeLeft={gameStats.comboTimeLeft}
          wave={gameStats.wave}
        />
      )}

      {gameState === 'menu' && (
        <Menu type="start" onStart={startGame} leaderboard={leaderboard} mode3D />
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

export default Game3D;
