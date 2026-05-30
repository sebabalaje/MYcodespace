const HUD = ({ score, health, survivalTime, activePowerups }) => {
  return (
    <div className="hud" data-testid="game-hud">
      <div className="hud-top">
        <div className="hud-score" data-testid="hud-score">
          <div className="hud-label">SCORE</div>
          <div className="hud-value">{score}</div>
        </div>

        <div className="hud-health" data-testid="hud-health">
          <div className="hud-label">HEALTH</div>
          <div className="health-bars">
            {[...Array(3)].map((_, i) => (
              <div 
                key={i} 
                className={`health-bar ${i >= health ? 'empty' : ''}`}
                data-testid={`health-bar-${i}`}
              />
            ))}
          </div>
        </div>
      </div>

      {activePowerups.length > 0 && (
        <div className="hud-bottom" data-testid="active-powerups">
          {activePowerups.map((powerup, index) => (
            <div key={index} className="powerup-indicator" data-testid={`powerup-${powerup.type}`}>
              {powerup.type.toUpperCase()}: {powerup.remaining.toFixed(1)}s
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HUD;