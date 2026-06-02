const POWERUP_LABELS = {
  shield: 'SHIELD',
  weapon: 'TRIPLE',
  speed: 'SPEED',
  mega: '5-WAY MEGA'
};

const POWERUP_COLORS = {
  shield: '#39FF14',
  weapon: '#00F3FF',
  speed: '#FFEA00',
  mega: '#FF00FF'
};

const getComboColor = (mult) => {
  if (mult >= 5) return '#FF00FF';
  if (mult >= 3) return '#FFEA00';
  if (mult >= 2) return '#39FF14';
  return '#FFFFFF';
};

const HUD = ({ score, health, activePowerups, combo, comboMultiplier, comboTimeLeft, wave }) => {
  const showCombo = combo > 1;
  const comboColor = getComboColor(comboMultiplier);
  const comboPercent = Math.max(0, Math.min(100, (comboTimeLeft / 2) * 100));

  return (
    <div className="hud" data-testid="game-hud">
      <div className="hud-top">
        <div className="hud-score" data-testid="hud-score">
          <div className="hud-label">SCORE · WAVE {wave || 1}</div>
          <div className="hud-value">{score}</div>
        </div>

        {showCombo && (
          <div 
            className="hud-combo" 
            data-testid="hud-combo"
            style={{ borderColor: comboColor, color: comboColor }}
          >
            <div className="combo-row">
              <span className="combo-count">{combo} HITS</span>
              <span 
                className="combo-mult"
                style={{ 
                  textShadow: `0 0 12px ${comboColor}`,
                  fontSize: comboMultiplier >= 3 ? '28px' : '22px'
                }}
              >
                x{comboMultiplier}
              </span>
            </div>
            <div className="combo-bar-bg">
              <div 
                className="combo-bar-fill" 
                style={{ 
                  width: `${comboPercent}%`,
                  background: comboColor,
                  boxShadow: `0 0 8px ${comboColor}`
                }}
              />
            </div>
          </div>
        )}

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
            <div 
              key={index} 
              className="powerup-indicator" 
              data-testid={`powerup-${powerup.type}`}
              style={{
                borderColor: POWERUP_COLORS[powerup.type],
                color: POWERUP_COLORS[powerup.type]
              }}
            >
              {POWERUP_LABELS[powerup.type] || powerup.type.toUpperCase()}: {powerup.remaining.toFixed(1)}s
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HUD;
