import { useState } from 'react';

const Menu = ({ type, onStart, onRestart, onMenu, stats, onSubmitScore, leaderboard }) => {
  const [playerName, setPlayerName] = useState('');
  const [scoreSubmitted, setScoreSubmitted] = useState(false);

  const handleSubmitScore = () => {
    if (playerName.trim()) {
      onSubmitScore(playerName);
      setScoreSubmitted(true);
    }
  };

  if (type === 'start') {
    return (
      <div className="menu-overlay" data-testid="start-menu">
        <div style={{ textAlign: 'center' }}>
          <h1 className="menu-title" data-testid="game-title">SPACE SHOOTER</h1>
          
          <div style={{ marginBottom: '48px' }}>
            <button 
              className="arcade-button" 
              onClick={onStart}
              data-testid="start-game-button"
            >
              START GAME
            </button>
          </div>

          <div style={{ 
            background: 'rgba(0, 0, 0, 0.7)', 
            border: '2px solid #00F3FF',
            padding: '32px',
            maxWidth: '600px',
            margin: '0 auto'
          }}>
            <h2 style={{ 
              fontFamily: 'Press Start 2P, cursive',
              fontSize: '20px',
              color: '#00F3FF',
              marginBottom: '24px'
            }}>CONTROLS</h2>
            <div style={{ 
              textAlign: 'left',
              fontSize: '14px',
              letterSpacing: '1px',
              lineHeight: '2'
            }}>
              <p>ARROW KEYS or MOUSE - Move</p>
              <p>AUTO-FIRE ENABLED</p>
              <p>COLLECT POWER-UPS</p>
            </div>
          </div>

          {leaderboard && leaderboard.length > 0 && (
            <div style={{ marginTop: '32px' }}>
              <h3 style={{ 
                fontFamily: 'Press Start 2P, cursive',
                fontSize: '16px',
                color: '#FF003C',
                marginBottom: '16px'
              }}>TOP SCORES</h3>
              <table className="leaderboard-table" style={{ width: '500px', margin: '0 auto' }} data-testid="leaderboard-table">
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>PLAYER</th>
                    <th>SCORE</th>
                    <th>KILLS</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.slice(0, 5).map((entry, index) => (
                    <tr key={entry.id} className={`rank-${index + 1}`} data-testid={`leaderboard-row-${index}`}>
                      <td>#{index + 1}</td>
                      <td>{entry.player_name}</td>
                      <td>{entry.score}</td>
                      <td>{entry.enemies_killed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (type === 'gameover') {
    return (
      <div className="menu-overlay" data-testid="gameover-menu">
        <div style={{ textAlign: 'center' }}>
          <h1 className="menu-title" style={{ color: '#FF003C' }} data-testid="gameover-title">GAME OVER</h1>
          
          <div style={{ 
            background: 'rgba(0, 0, 0, 0.7)',
            border: '2px solid #FF003C',
            padding: '32px',
            marginBottom: '32px',
            maxWidth: '500px',
            margin: '0 auto 32px'
          }}>
            <div style={{ fontSize: '16px', letterSpacing: '2px', lineHeight: '2.5' }}>
              <p data-testid="final-score">SCORE: <span style={{ color: '#00F3FF', fontWeight: 'bold' }}>{stats.score}</span></p>
              <p data-testid="enemies-killed">ENEMIES KILLED: <span style={{ color: '#00F3FF', fontWeight: 'bold' }}>{stats.enemiesKilled}</span></p>
              <p data-testid="survival-time">SURVIVAL TIME: <span style={{ color: '#00F3FF', fontWeight: 'bold' }}>{stats.survivalTime.toFixed(1)}s</span></p>
              <p data-testid="max-combo">
                MAX COMBO: <span style={{ 
                  color: (stats.maxCombo || 0) >= 20 ? '#FF00FF' : 
                          (stats.maxCombo || 0) >= 10 ? '#FFEA00' : 
                          (stats.maxCombo || 0) >= 5 ? '#39FF14' : '#00F3FF',
                  fontWeight: 'bold',
                  textShadow: (stats.maxCombo || 0) >= 5 ? `0 0 10px currentColor` : 'none'
                }}>
                  {stats.maxCombo || 0}{(stats.maxCombo || 0) >= 5 ? ` (x${(stats.maxCombo || 0) >= 20 ? 5 : (stats.maxCombo || 0) >= 10 ? 3 : 2})` : ''}
                </span>
              </p>
              {stats.wave && (
                <p data-testid="wave-reached">
                  WAVE REACHED: <span style={{ color: '#FFEA00', fontWeight: 'bold' }}>{stats.wave}</span>
                </p>
              )}
            </div>
          </div>

          {!scoreSubmitted ? (
            <div style={{ marginBottom: '32px' }}>
              <input 
                type="text"
                className="arcade-input"
                placeholder="ENTER NAME"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.slice(0, 10))}
                maxLength={10}
                style={{ marginRight: '16px', width: '200px' }}
                data-testid="player-name-input"
              />
              <button 
                className="arcade-button"
                onClick={handleSubmitScore}
                disabled={!playerName.trim()}
                data-testid="submit-score-button"
              >
                SUBMIT
              </button>
            </div>
          ) : (
            <p style={{ 
              color: '#39FF14', 
              fontSize: '16px', 
              marginBottom: '32px',
              letterSpacing: '2px'
            }} data-testid="score-submitted-message">SCORE SUBMITTED!</p>
          )}

          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
            <button 
              className="arcade-button" 
              onClick={onRestart}
              data-testid="restart-game-button"
            >
              PLAY AGAIN
            </button>
            <button 
              className="arcade-button secondary" 
              onClick={onMenu}
              data-testid="return-menu-button"
            >
              MAIN MENU
            </button>
          </div>

          {leaderboard && leaderboard.length > 0 && (
            <div style={{ marginTop: '48px' }}>
              <h3 style={{ 
                fontFamily: 'Press Start 2P, cursive',
                fontSize: '16px',
                color: '#FF003C',
                marginBottom: '16px'
              }}>LEADERBOARD</h3>
              <table className="leaderboard-table" style={{ width: '600px', margin: '0 auto' }}>
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>PLAYER</th>
                    <th>SCORE</th>
                    <th>KILLS</th>
                    <th>TIME</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, index) => (
                    <tr key={entry.id} className={`rank-${index + 1}`}>
                      <td>#{index + 1}</td>
                      <td>{entry.player_name}</td>
                      <td>{entry.score}</td>
                      <td>{entry.enemies_killed}</td>
                      <td>{entry.survival_time.toFixed(1)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};

export default Menu;