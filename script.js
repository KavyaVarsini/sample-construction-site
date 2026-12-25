(() => {
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const BLOCKED_KEYS = new Set([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
    ' ',
  ]);

  const container = document.getElementById('game-container');
  const canvas = document.getElementById('game-canvas');
  if (!container || !canvas) {
    console.error('Game container or canvas element not found.');
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Unable to initialize 2D rendering context.');
    return;
  }

  // Set fixed logical resolution
  canvas.width = LOGICAL_WIDTH;
  canvas.height = LOGICAL_HEIGHT;

  function resizeCanvas() {
    const aspect = LOGICAL_WIDTH / LOGICAL_HEIGHT;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let displayWidth = vw;
    let displayHeight = vw / aspect;

    if (displayHeight > vh) {
      displayHeight = vh;
      displayWidth = vh * aspect;
    }

    container.style.width = `${Math.floor(displayWidth)}px`;
    container.style.height = `${Math.floor(displayHeight)}px`;
  }

  function preventScrollKeys(event) {
    if (BLOCKED_KEYS.has(event.key) || BLOCKED_KEYS.has(event.code)) {
      event.preventDefault();
    }
  }

  function drawScene() {
    // Sky background
    ctx.fillStyle = '#87ceeb';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Sun
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(820, 90, 42, 0, Math.PI * 2);
    ctx.fill();

    // Distant horizon silhouette
    ctx.fillStyle = '#6c8aa3';
    ctx.fillRect(0, 320, LOGICAL_WIDTH, 100);
    ctx.fillStyle = '#5c7890';
    ctx.fillRect(80, 260, 70, 160);
    ctx.fillRect(190, 285, 90, 135);
    ctx.fillRect(680, 250, 80, 170);
    ctx.fillRect(790, 290, 110, 130);

    // Dirt / ground base
    const groundY = 420;
    ctx.fillStyle = '#7c5c43';
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, LOGICAL_HEIGHT - groundY);

    // Ground top strip
    ctx.fillStyle = '#9c7858';
    ctx.fillRect(0, groundY, LOGICAL_WIDTH, 12);

    // Basic build area outline
    ctx.fillStyle = 'rgba(255, 212, 59, 0.14)';
    ctx.fillRect(220, 180, 520, groundY - 180);
    ctx.strokeStyle = '#ffd43b';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(220, 180, 520, groundY - 180);
    ctx.setLineDash([]);

    // Top HUD bar placeholder
    ctx.fillStyle = 'rgba(24, 29, 35, 0.72)';
    ctx.fillRect(16, 16, 260, 44);
    ctx.fillStyle = '#f8f9fa';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Construction Site', 32, 38);

    // Center label
    ctx.fillStyle = '#1e242b';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('960 × 540 Logical Scene', LOGICAL_WIDTH / 2, 295);
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', preventScrollKeys, { passive: false });

  resizeCanvas();
  drawScene();
})();
