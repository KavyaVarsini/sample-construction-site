(() => {
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const HUD_HEIGHT = 62;
  const GROUND_Y = 392;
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

  canvas.width = LOGICAL_WIDTH;
  canvas.height = LOGICAL_HEIGHT;

  // Functional zone bounds (exported on window for future gameplay logic)
  const ZONES = {
    hud: { x: 0, y: 0, w: LOGICAL_WIDTH, h: HUD_HEIGHT, label: 'HUD INFORMATION AREA' },
    workerWaiting: { x: 16, y: 398, w: 170, h: 86, label: 'WORKER WAITING' },
    materialStorage: { x: 196, y: 398, w: 196, h: 86, label: 'MATERIAL STORAGE' },
    activeConstruction: { x: 402, y: 398, w: 320, h: 86, label: 'ACTIVE CONSTRUCTION' },
    completedTask: { x: 732, y: 398, w: 212, h: 86, label: 'COMPLETED TASKS' },
  };
  window.GAME_ZONES = ZONES;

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

  // --- Drawing helpers ---
  function roundRect(x, y, w, h, r = 6) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function outlinedRect(x, y, w, h, fill, stroke = '#2b303a', lw = 2, r = 0) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    if (r > 0) {
      roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    }
  }

  function drawZonePad(zone, fill, border, badgeBg, textColor) {
    // Zone floor pad
    ctx.fillStyle = fill;
    roundRect(zone.x, zone.y, zone.w, zone.h, 10);
    ctx.fill();

    // Dashed border
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label badge along bottom edge
    const badgeW = Math.min(zone.w - 16, zone.label.length * 7.2 + 18);
    const badgeX = zone.x + (zone.w - badgeW) / 2;
    const badgeY = zone.y + zone.h - 20;
    outlinedRect(badgeX, badgeY, badgeW, 17, badgeBg, border, 1.5, 5);
    ctx.fillStyle = textColor;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(zone.label, zone.x + zone.w / 2, badgeY + 8.5);
  }

  function drawSkyAndBackdrop() {
    const sky = ctx.createLinearGradient(0, HUD_HEIGHT, 0, GROUND_Y);
    sky.addColorStop(0, '#5ec2f2');
    sky.addColorStop(0.65, '#a8e1fa');
    sky.addColorStop(1, '#e1f5fe');
    ctx.fillStyle = sky;
    ctx.fillRect(0, HUD_HEIGHT, LOGICAL_WIDTH, GROUND_Y - HUD_HEIGHT);

    // Sun
    ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(870, 118, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(870, 118, 32, 0, Math.PI * 2);
    ctx.fill();

    // Cartoon clouds
    const drawCloud = (x, y, s) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(x, y, 16 * s, 0, Math.PI * 2);
      ctx.arc(x + 18 * s, y - 7 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(x + 38 * s, y - 2 * s, 16 * s, 0, Math.PI * 2);
      ctx.arc(x + 20 * s, y + 6 * s, 14 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(110, 118, 0.95);
    drawCloud(310, 98, 0.8);
    drawCloud(670, 126, 1.0);

    // Rolling hills
    ctx.fillStyle = '#8cc79c';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(160, 315, 340, 360);
    ctx.quadraticCurveTo(560, 305, 760, 350);
    ctx.quadraticCurveTo(880, 325, LOGICAL_WIDTH, 350);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Distant city silhouettes
    ctx.fillStyle = '#7fa1b8';
    const buildings = [
      [25, 316, 42, 76],
      [74, 294, 48, 98],
      [790, 290, 52, 102],
      [852, 312, 44, 80],
      [902, 298, 46, 94],
    ];
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx, by, bw, bh);
    }

    // Back site fence
    ctx.strokeStyle = '#6c584c';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let x = 0; x < LOGICAL_WIDTH; x += 40) {
      ctx.fillRect(x + 2, GROUND_Y - 26, 36, 20);
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 28);
      ctx.lineTo(x, GROUND_Y + 4);
      ctx.stroke();
    }
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 26);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y - 26);
    ctx.moveTo(0, GROUND_Y - 13);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y - 13);
    ctx.stroke();
  }

  function drawGroundAndZones() {
    // Grass strip
    ctx.fillStyle = '#72b85e';
    ctx.fillRect(0, GROUND_Y - 6, LOGICAL_WIDTH, 12);

    // Sandy construction dirt
    const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_HEIGHT);
    dirt.addColorStop(0, '#d8a96c');
    dirt.addColorStop(0.6, '#c48f50');
    dirt.addColorStop(1, '#a9743c');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, GROUND_Y + 4, LOGICAL_WIDTH, LOGICAL_HEIGHT - GROUND_Y - 4);

    // Front paved access lane
    ctx.fillStyle = '#5c646d';
    ctx.fillRect(0, 494, LOGICAL_WIDTH, 46);
    ctx.fillStyle = '#3f464e';
    ctx.fillRect(0, 494, LOGICAL_WIDTH, 4);
    ctx.fillStyle = '#ffe066';
    for (let x = 22; x < LOGICAL_WIDTH; x += 68) {
      ctx.fillRect(x, 516, 36, 4);
    }

    // Visually distinct functional zones
    drawZonePad(
      ZONES.workerWaiting,
      'rgba(116, 192, 252, 0.36)',
      '#1971c2',
      '#d0ebff',
      '#1864ab'
    );
    drawZonePad(
      ZONES.materialStorage,
      'rgba(255, 224, 102, 0.36)',
      '#d97706',
      '#fff3bf',
      '#92400e'
    );
    drawZonePad(
      ZONES.activeConstruction,
      'rgba(255, 169, 77, 0.34)',
      '#e8590c',
      '#ffe8cc',
      '#9c3608'
    );
    drawZonePad(
      ZONES.completedTask,
      'rgba(140, 233, 154, 0.42)',
      '#2b8a3e',
      '#d3f9d8',
      '#1b5e20'
    );
  }

  function drawWorkerWaitingArea() {
    // Blue break-area shelter canopy
    outlinedRect(28, GROUND_Y - 62, 134, 14, '#1c7ed6', '#183153', 2, 4);
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, GROUND_Y - 48);
    ctx.lineTo(40, GROUND_Y + 26);
    ctx.moveTo(150, GROUND_Y - 48);
    ctx.lineTo(150, GROUND_Y + 26);
    ctx.stroke();

    // Wooden waiting bench
    outlinedRect(46, 424, 86, 12, '#c98a4b', '#2b303a', 2, 3);
    outlinedRect(52, 436, 8, 20, '#8d5b34', '#2b303a', 1.5);
    outlinedRect(118, 436, 8, 20, '#8d5b34', '#2b303a', 1.5);

    // Water cooler
    outlinedRect(148, 426, 20, 30, '#e9ecef', '#2b303a', 1.8, 3);
    outlinedRect(150, 408, 16, 18, '#74c0fc', '#1971c2', 1.5, 4);
    ctx.fillStyle = '#e03131';
    ctx.fillRect(152, 436, 4, 4);
    ctx.fillStyle = '#1971c2';
    ctx.fillRect(160, 436, 4, 4);

    // Hard-hat rack sign
    outlinedRect(56, GROUND_Y - 44, 78, 24, '#e7f5ff', '#1971c2', 1.8, 4);
    ctx.fillStyle = '#1864ab';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CREW READY', 95, GROUND_Y - 32);
  }

  function drawMaterialStorageArea() {
    // Storage container behind storage zone
    outlinedRect(204, GROUND_Y - 70, 120, 70, '#e67700', '#2b303a', 2.2, 4);
    ctx.fillStyle = '#d9480f';
    for (let rx = 216; rx < 314; rx += 14) {
      ctx.fillRect(rx, GROUND_Y - 64, 5, 58);
    }
    outlinedRect(200, GROUND_Y - 76, 128, 10, '#f59f00', '#2b303a', 2, 2);

    // Sand / gravel mound
    ctx.fillStyle = '#f2cc6b';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(318, GROUND_Y + 4);
    ctx.quadraticCurveTo(356, GROUND_Y - 46, 394, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brick pallet
    outlinedRect(208, 444, 56, 7, '#a47148', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        outlinedRect(212 + col * 16, 434 - row * 10, 14, 9, '#d95d39', '#2b303a', 1.4, 1);
      }
    }

    // Lumber stack
    outlinedRect(274, 444, 54, 7, '#8d5b34', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        outlinedRect(278 + col * 15, 436 - row * 8, 13, 7, '#deb887', '#2b303a', 1.2, 1);
      }
    }

    // Steel pipes
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 3 - row; i++) {
        const px = 342 + i * 12 + row * 6;
        const py = 442 - row * 10;
        ctx.fillStyle = '#adb5bd';
        ctx.strokeStyle = '#2b303a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawTowerCrane() {
    const cx = 678;
    const baseY = GROUND_Y + 4;
    const topY = 108;

    outlinedRect(cx - 22, baseY - 12, 44, 14, '#8f98a1', '#2b303a', 2, 3);

    // Mast
    ctx.strokeStyle = '#f59f00';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, baseY - 12);
    ctx.lineTo(cx - 10, topY);
    ctx.moveTo(cx + 10, baseY - 12);
    ctx.lineTo(cx + 10, topY);
    ctx.stroke();

    ctx.lineWidth = 1.8;
    for (let y = baseY - 12; y > topY; y -= 22) {
      ctx.beginPath();
      ctx.moveTo(cx - 10, y);
      ctx.lineTo(cx + 10, y - 22);
      ctx.moveTo(cx + 10, y);
      ctx.lineTo(cx - 10, y - 22);
      ctx.stroke();
    }

    // Jib
    const jibLeft = 412;
    const jibRight = 742;
    ctx.fillStyle = '#fcc419';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.fillRect(jibLeft, topY - 7, jibRight - jibLeft, 14);
    ctx.strokeRect(jibLeft, topY - 7, jibRight - jibLeft, 14);

    // Counterweight
    outlinedRect(jibRight - 40, topY - 12, 36, 22, '#868e96', '#2b303a', 2, 3);

    // Cab
    outlinedRect(cx - 24, topY + 8, 24, 24, '#ffd43b', '#2b303a', 2, 3);
    outlinedRect(cx - 20, topY + 12, 16, 11, '#a5d8ff', '#2b303a', 1.4, 2);

    // Cable & steel I-beam
    const tx = 508;
    outlinedRect(tx - 10, topY + 7, 20, 8, '#495057', '#2b303a', 1.8, 2);
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, topY + 15);
    ctx.lineTo(tx, 192);
    ctx.stroke();
    outlinedRect(tx - 6, 190, 12, 10, '#f59f00', '#2b303a', 1.5, 2);
    outlinedRect(tx - 44, 212, 88, 9, '#adb5bd', '#2b303a', 1.8, 2);
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tx, 200);
    ctx.lineTo(tx - 32, 212);
    ctx.moveTo(tx, 200);
    ctx.lineTo(tx + 32, 212);
    ctx.stroke();
  }

  function drawActiveConstructionArea() {
    const fx = 420;
    const fw = 276;
    const fy = GROUND_Y - 10;

    // Concrete foundation slab
    outlinedRect(fx - 10, fy, fw + 20, 20, '#adb5bd', '#2b303a', 2, 3);

    // Partial concrete & brick walls
    outlinedRect(fx + 10, fy - 108, 104, 108, '#e9ecef', '#2b303a', 2);
    outlinedRect(fx + 114, fy - 80, 90, 80, '#e07a5f', '#2b303a', 2);
    outlinedRect(fx + 28, fy - 80, 28, 32, '#74c0fc', '#2b303a', 1.8, 2);
    outlinedRect(fx + 70, fy - 80, 28, 32, '#74c0fc', '#2b303a', 1.8, 2);
    outlinedRect(fx + 144, fy - 56, 28, 28, '#74c0fc', '#2b303a', 1.8, 2);

    // Rebar rods
    ctx.strokeStyle = '#5c4033';
    ctx.lineWidth = 2;
    for (let rx = fx + 216; rx <= fx + 262; rx += 14) {
      ctx.beginPath();
      ctx.moveTo(rx, fy);
      ctx.lineTo(rx, fy - 30);
      ctx.stroke();
    }

    // Scaffolding
    const sx = fx + 4;
    const sw = 212;
    const levels = [fy - 44, fy - 92, fy - 134];
    const posts = [sx, sx + 70, sx + 140, sx + sw];

    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < posts.length - 1; i++) {
      for (let li = 0; li < levels.length; li++) {
        const yBottom = li === 0 ? fy + 4 : levels[li - 1];
        const yTop = levels[li];
        ctx.beginPath();
        ctx.moveTo(posts[i], yBottom);
        ctx.lineTo(posts[i + 1], yTop);
        ctx.moveTo(posts[i + 1], yBottom);
        ctx.lineTo(posts[i], yTop);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 3.5;
    for (const px of posts) {
      ctx.beginPath();
      ctx.moveTo(px, fy + 8);
      ctx.lineTo(px, fy - 148);
      ctx.stroke();
    }
    for (const ly of levels) {
      outlinedRect(sx - 5, ly - 4, sw + 10, 7, '#c98a4b', '#2b303a', 1.6, 2);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, ly - 18);
      ctx.lineTo(sx + sw, ly - 18);
      ctx.stroke();
    }

    // Mini excavator inside active zone foreground
    const ex = 468;
    const ey = 450;
    outlinedRect(ex - 26, ey - 14, 52, 14, '#343a40', '#1d2228', 2, 7);
    outlinedRect(ex - 22, ey - 30, 42, 18, '#fcc419', '#2b303a', 1.8, 3);
    outlinedRect(ex - 12, ey - 48, 24, 20, '#ffd43b', '#2b303a', 1.8, 3);
    outlinedRect(ex - 8, ey - 44, 16, 10, '#a5d8ff', '#2b303a', 1.4, 2);
    ctx.strokeStyle = '#fcc419';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex + 16, ey - 24);
    ctx.lineTo(ex + 42, ey - 50);
    ctx.lineTo(ex + 58, ey - 26);
    ctx.stroke();
    ctx.lineCap = 'butt';
    outlinedRect(ex + 52, ey - 26, 14, 12, '#495057', '#2b303a', 1.8, 2);

    // Cement mixer
    const mx = 626;
    const my = 448;
    outlinedRect(mx - 16, my - 8, 34, 7, '#495057', '#2b303a', 1.6, 2);
    ctx.fillStyle = '#343a40';
    ctx.beginPath();
    ctx.arc(mx - 8, my, 6.5, 0, Math.PI * 2);
    ctx.arc(mx + 12, my, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(mx + 2, my - 22);
    ctx.rotate(-0.45);
    outlinedRect(-14, -12, 28, 24, '#fd7e14', '#2b303a', 1.8, 8);
    outlinedRect(-6, -12, 8, 24, '#fff4e6', '#2b303a', 1.2);
    ctx.restore();

    // Traffic cones flanking active zone
    const drawCone = (x, y) => {
      ctx.fillStyle = '#ff6b00';
      ctx.strokeStyle = '#2b303a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 16);
      ctx.lineTo(x - 7, y);
      ctx.lineTo(x + 7, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 8, 6, 3);
    };
    drawCone(414, 456);
    drawCone(710, 456);
  }

  function drawCompletedTaskArea() {
    // Finished modular cabin / completed building preview
    const hx = 768;
    const hy = GROUND_Y - 76;
    outlinedRect(hx, hy, 118, 76, '#f8f9fa', '#2b303a', 2.2, 4);
    // Pitched green roof
    ctx.fillStyle = '#2f9e44';
    ctx.strokeStyle = '#1b4332';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hx - 10, hy + 2);
    ctx.lineTo(hx + 59, hy - 34);
    ctx.lineTo(hx + 128, hy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Door & windows
    outlinedRect(hx + 46, hy + 34, 26, 42, '#8d5b34', '#2b303a', 1.8, 2);
    outlinedRect(hx + 14, hy + 24, 22, 22, '#74c0fc', '#2b303a', 1.6, 2);
    outlinedRect(hx + 82, hy + 24, 22, 22, '#74c0fc', '#2b303a', 1.6, 2);

    // Checkmark badge above finished building
    ctx.fillStyle = '#2b8a3e';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx + 59, hy - 48, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx + 52, hy - 48);
    ctx.lineTo(hx + 57, hy - 43);
    ctx.lineTo(hx + 66, hy - 54);
    ctx.stroke();

    // Inspection clipboard stand inside completed zone
    const cx = 758;
    const cy = 414;
    outlinedRect(cx, cy, 46, 36, '#ffffff', '#2b8a3e', 2, 4);
    outlinedRect(cx + 12, cy - 5, 22, 8, '#2b8a3e', '#1b4332', 1.5, 2);
    ctx.strokeStyle = '#2b8a3e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy + 12);
    ctx.lineTo(cx + 36, cy + 12);
    ctx.moveTo(cx + 10, cy + 20);
    ctx.lineTo(cx + 32, cy + 20);
    ctx.moveTo(cx + 10, cy + 28);
    ctx.lineTo(cx + 28, cy + 28);
    ctx.stroke();

    // Completed crates
    outlinedRect(850, 424, 34, 28, '#51cf66', '#1b5e20', 2, 3);
    outlinedRect(888, 424, 34, 28, '#51cf66', '#1b5e20', 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', 867, 439);
    ctx.fillText('✓', 905, 439);
  }

  function drawHUD() {
    // Full-width top HUD bar
    ctx.fillStyle = '#1e242b';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, HUD_HEIGHT);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(0, HUD_HEIGHT - 3, LOGICAL_WIDTH, 3);

    // Game title badge
    outlinedRect(16, 11, 220, 38, '#2b333d', '#ffd43b', 2, 8);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONSTRUCTION SITE', 32, 30);

    // HUD Stat Pills
    const stats = [
      { label: 'WORKERS', value: '0 / 3', color: '#74c0fc', x: 260 },
      { label: 'MATERIALS', value: '0', color: '#ffe066', x: 425 },
      { label: 'ACTIVE', value: '0', color: '#ffa94d', x: 590 },
      { label: 'COMPLETED', value: '0', color: '#8ce99a', x: 755 },
    ];

    for (const s of stats) {
      outlinedRect(s.x, 11, 150, 38, '#2b333d', s.color, 1.8, 8);
      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(s.label, s.x + 12, 22);
      ctx.fillStyle = s.color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(s.value, s.x + 12, 38);
    }
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawSkyAndBackdrop();
    drawGroundAndZones();
    drawTowerCrane();
    drawWorkerWaitingArea();
    drawMaterialStorageArea();
    drawActiveConstructionArea();
    drawCompletedTaskArea();
    drawHUD();
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', preventScrollKeys, { passive: false });

  resizeCanvas();
  render();
})();
