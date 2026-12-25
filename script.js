(() => {
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const GROUND_Y = 395;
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

  function drawSkyAndBackdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#5ec2f2');
    sky.addColorStop(0.65, '#a8e1fa');
    sky.addColorStop(1, '#e1f5fe');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, GROUND_Y);

    // Sun with soft glow
    ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(845, 76, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(845, 76, 36, 0, Math.PI * 2);
    ctx.fill();

    // Cartoon clouds
    const drawCloud = (x, y, s) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(x, y, 18 * s, 0, Math.PI * 2);
      ctx.arc(x + 20 * s, y - 8 * s, 22 * s, 0, Math.PI * 2);
      ctx.arc(x + 42 * s, y - 2 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(x + 22 * s, y + 6 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(120, 74, 1.0);
    drawCloud(360, 58, 0.85);
    drawCloud(610, 86, 1.1);

    // Distant rolling hills
    ctx.fillStyle = '#8cc79c';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(160, 300, 340, 355);
    ctx.quadraticCurveTo(560, 290, 760, 345);
    ctx.quadraticCurveTo(880, 315, LOGICAL_WIDTH, 345);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Distant city silhouettes
    ctx.fillStyle = '#7fa1b8';
    const buildings = [
      [25, 312, 42, 83],
      [74, 286, 48, 109],
      [130, 324, 38, 71],
      [720, 300, 52, 95],
      [780, 272, 58, 123],
      [848, 308, 44, 87],
      [900, 292, 48, 103],
    ];
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx, by, bw, bh);
    }

    // Distant green tree line
    ctx.fillStyle = '#5fa36c';
    for (let x = 15; x < LOGICAL_WIDTH; x += 58) {
      if (x > 250 && x < 690) continue;
      ctx.beginPath();
      ctx.arc(x, GROUND_Y - 12, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGroundAndZones() {
    // Grass edge strip
    ctx.fillStyle = '#72b85e';
    ctx.fillRect(0, GROUND_Y - 6, LOGICAL_WIDTH, 14);

    // Main sandy construction dirt
    const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_HEIGHT);
    dirt.addColorStop(0, '#d8a96c');
    dirt.addColorStop(0.55, '#c48f50');
    dirt.addColorStop(1, '#a9743c');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, GROUND_Y + 6, LOGICAL_WIDTH, LOGICAL_HEIGHT - GROUND_Y - 6);

    // Subtle dirt texture pebbles
    ctx.fillStyle = 'rgba(110, 68, 28, 0.22)';
    const pebbles = [
      [48, 430, 6], [118, 458, 4], [240, 446, 5], [312, 466, 6],
      [510, 452, 5], [648, 436, 4], [790, 458, 6], [888, 434, 5],
      [420, 470, 4], [580, 476, 5], [176, 478, 4], [712, 472, 5],
    ];
    for (const [px, py, pr] of pebbles) {
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.4, pr * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front access road / concrete lane
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(0, 488, LOGICAL_WIDTH, 52);
    ctx.fillStyle = '#495057';
    ctx.fillRect(0, 488, LOGICAL_WIDTH, 4);
    // Dashed road markings
    ctx.fillStyle = '#ffe066';
    for (let x = 20; x < LOGICAL_WIDTH; x += 68) {
      ctx.fillRect(x, 513, 36, 5);
    }

    // Back site fence
    ctx.strokeStyle = '#6c584c';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (let x = 0; x < LOGICAL_WIDTH; x += 40) {
      ctx.fillRect(x + 2, GROUND_Y - 28, 36, 22);
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y - 30);
      ctx.lineTo(x, GROUND_Y + 6);
      ctx.stroke();
    }
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 28);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y - 28);
    ctx.moveTo(0, GROUND_Y - 14);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y - 14);
    ctx.stroke();

    // Subtle zone pads
    const drawZonePad = (x, y, w, h, label, tint, border) => {
      ctx.fillStyle = tint;
      roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(30, 36, 43, 0.72)';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + w / 2, y + h - 8);
    };

    drawZonePad(22, 408, 226, 72, 'STORAGE ZONE', 'rgba(255, 243, 191, 0.28)', '#e6a817');
    drawZonePad(282, 408, 396, 72, 'MAIN BUILD ZONE', 'rgba(220, 232, 242, 0.28)', '#495057');
    drawZonePad(710, 408, 228, 72, 'WORKSTATIONS', 'rgba(211, 249, 216, 0.28)', '#2f9e44');
  }

  function drawTowerCrane() {
    const cx = 636;
    const baseY = GROUND_Y + 6;
    const topY = 82;

    // Concrete crane base
    outlinedRect(cx - 26, baseY - 14, 52, 16, '#8f98a1', '#2b303a', 2, 3);

    // Lattice mast
    ctx.strokeStyle = '#f59f00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 12, baseY - 14);
    ctx.lineTo(cx - 12, topY);
    ctx.moveTo(cx + 12, baseY - 14);
    ctx.lineTo(cx + 12, topY);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let y = baseY - 14; y > topY; y -= 24) {
      ctx.beginPath();
      ctx.moveTo(cx - 12, y);
      ctx.lineTo(cx + 12, y - 24);
      ctx.moveTo(cx + 12, y);
      ctx.lineTo(cx - 12, y - 24);
      ctx.moveTo(cx - 12, y);
      ctx.lineTo(cx + 12, y);
      ctx.stroke();
    }

    // Horizontal jib arm
    const jibLeft = 310;
    const jibRight = 720;
    ctx.fillStyle = '#fcc419';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.fillRect(jibLeft, topY - 8, jibRight - jibLeft, 16);
    ctx.strokeRect(jibLeft, topY - 8, jibRight - jibLeft, 16);

    // Jib trusses
    ctx.strokeStyle = '#d9480f';
    ctx.lineWidth = 1.5;
    for (let x = jibLeft; x < jibRight - 18; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, topY + 8);
      ctx.lineTo(x + 11, topY - 8);
      ctx.lineTo(x + 22, topY + 8);
      ctx.stroke();
    }

    // Tower peak & support cables
    ctx.strokeStyle = '#f59f00';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 10, topY - 8);
    ctx.lineTo(cx, topY - 40);
    ctx.lineTo(cx + 10, topY - 8);
    ctx.stroke();

    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, topY - 40);
    ctx.lineTo(jibLeft + 40, topY - 8);
    ctx.moveTo(cx, topY - 40);
    ctx.lineTo(jibRight - 22, topY - 8);
    ctx.stroke();

    // Counterweight
    outlinedRect(jibRight - 46, topY - 14, 42, 26, '#868e96', '#2b303a', 2, 3);
    outlinedRect(jibRight - 46, topY - 6, 42, 8, '#dee2e6', '#2b303a', 1);

    // Operator cab
    outlinedRect(cx - 28, topY + 10, 28, 28, '#ffd43b', '#2b303a', 2, 4);
    outlinedRect(cx - 24, topY + 14, 18, 13, '#a5d8ff', '#2b303a', 1.5, 2);

    // Trolley & hanging steel beam
    const tx = 418;
    outlinedRect(tx - 12, topY + 8, 24, 10, '#495057', '#2b303a', 2, 2);
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, topY + 18);
    ctx.lineTo(tx, 178);
    ctx.stroke();

    // Hook block
    outlinedRect(tx - 7, 176, 14, 12, '#f59f00', '#2b303a', 1.5, 2);
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tx, 193, 5, 0, Math.PI * 1.2);
    ctx.stroke();

    // Slings & lifted steel I-beam
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, 195);
    ctx.lineTo(tx - 38, 214);
    ctx.moveTo(tx, 195);
    ctx.lineTo(tx + 38, 214);
    ctx.stroke();

    outlinedRect(tx - 52, 212, 104, 10, '#adb5bd', '#2b303a', 2, 2);
    ctx.fillStyle = '#dee2e6';
    ctx.fillRect(tx - 50, 214, 100, 3);
  }

  function drawFoundationAndScaffolding() {
    const fx = 296;
    const fw = 368;
    const fy = GROUND_Y - 12;

    // Concrete foundation slab
    outlinedRect(fx - 12, fy, fw + 24, 24, '#adb5bd', '#2b303a', 2, 3);
    ctx.fillStyle = '#ced4da';
    ctx.fillRect(fx - 10, fy + 2, fw + 20, 6);

    // Partial concrete core & brick walls
    outlinedRect(fx + 14, fy - 120, 128, 120, '#e9ecef', '#2b303a', 2);
    outlinedRect(fx + 142, fy - 88, 106, 88, '#e07a5f', '#2b303a', 2);

    // Brick pattern on right wall
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let by = fy - 76; by < fy; by += 14) {
      ctx.beginPath();
      ctx.moveTo(fx + 142, by);
      ctx.lineTo(fx + 248, by);
      ctx.stroke();
      const offset = ((by / 14) % 2) * 12;
      for (let bx = fx + 154 + offset; bx < fx + 244; bx += 24) {
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx, by + 14);
        ctx.stroke();
      }
    }

    // Window cutouts
    outlinedRect(fx + 38, fy - 88, 34, 38, '#74c0fc', '#2b303a', 2, 2);
    outlinedRect(fx + 88, fy - 88, 34, 38, '#74c0fc', '#2b303a', 2, 2);
    outlinedRect(fx + 178, fy - 62, 34, 34, '#74c0fc', '#2b303a', 2, 2);

    // Steel columns extending upward
    const cols = [fx + 14, fx + 140, fx + 246, fx + 344];
    for (const cx of cols) {
      outlinedRect(cx - 5, fy - 165, 10, 165, '#868e96', '#2b303a', 1.8);
    }

    // Rebar rods sticking out of unbuilt right section
    ctx.strokeStyle = '#5c4033';
    ctx.lineWidth = 2;
    for (let rx = fx + 266; rx <= fx + 328; rx += 15) {
      ctx.beginPath();
      ctx.moveTo(rx, fy);
      ctx.lineTo(rx, fy - 34);
      ctx.stroke();
    }

    // Scaffolding in front of building
    const sx = fx + 4;
    const sw = 266;
    const levels = [fy - 48, fy - 102, fy - 152];

    // Cross braces
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 2;
    const posts = [sx, sx + 88, sx + 176, sx + sw];
    for (let i = 0; i < posts.length - 1; i++) {
      for (let li = 0; li < levels.length; li++) {
        const yBottom = li === 0 ? fy + 6 : levels[li - 1];
        const yTop = levels[li];
        ctx.beginPath();
        ctx.moveTo(posts[i], yBottom);
        ctx.lineTo(posts[i + 1], yTop);
        ctx.moveTo(posts[i + 1], yBottom);
        ctx.lineTo(posts[i], yTop);
        ctx.stroke();
      }
    }

    // Vertical scaffold poles
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 4;
    for (const px of posts) {
      ctx.beginPath();
      ctx.moveTo(px, fy + 10);
      ctx.lineTo(px, fy - 166);
      ctx.stroke();
    }

    // Wooden scaffold planks
    for (const ly of levels) {
      outlinedRect(sx - 6, ly - 4, sw + 12, 8, '#c98a4b', '#2b303a', 1.8, 2);
      // Safety rail
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, ly - 22);
      ctx.lineTo(sx + sw, ly - 22);
      ctx.stroke();
    }

    // Ladder on left side of scaffolding
    const lx = sx + 14;
    ctx.strokeStyle = '#e07a5f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx, fy + 8);
    ctx.lineTo(lx, levels[2] - 12);
    ctx.moveTo(lx + 18, fy + 8);
    ctx.lineTo(lx + 18, levels[2] - 12);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let ry = fy - 4; ry > levels[2] - 10; ry -= 14) {
      ctx.beginPath();
      ctx.moveTo(lx, ry);
      ctx.lineTo(lx + 18, ry);
      ctx.stroke();
    }
  }

  function drawStorageAreas() {
    // Shipping container / tool shed (left background)
    outlinedRect(28, GROUND_Y - 78, 128, 78, '#2b8a3e', '#2b303a', 2.5, 4);
    ctx.fillStyle = '#237032';
    for (let rx = 40; rx < 146; rx += 14) {
      ctx.fillRect(rx, GROUND_Y - 72, 6, 66);
    }
    outlinedRect(24, GROUND_Y - 84, 136, 10, '#37b24d', '#2b303a', 2, 2);
    // Door
    outlinedRect(114, GROUND_Y - 56, 30, 56, '#40c057', '#2b303a', 2, 2);
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(121, GROUND_Y - 28, 3, 0, Math.PI * 2);
    ctx.fill();

    // Sand / gravel mound
    ctx.fillStyle = '#e9c46a';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(168, GROUND_Y + 4);
    ctx.quadraticCurveTo(212, GROUND_Y - 54, 256, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pallet stack of bricks (storage zone foreground)
    outlinedRect(34, 444, 68, 8, '#a47148', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        outlinedRect(38 + col * 20, 432 - row * 11, 18, 10, '#d95d39', '#2b303a', 1.5, 1);
      }
    }

    // Lumber stack
    outlinedRect(116, 444, 64, 8, '#8d5b34', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        outlinedRect(120 + col * 14, 435 - row * 8, 12, 7, '#deb887', '#2b303a', 1.2, 1);
      }
    }

    // Steel pipes
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 3 - row; i++) {
        const px = 200 + i * 13 + row * 6.5;
        const py = 442 - row * 11;
        ctx.fillStyle = '#adb5bd';
        ctx.strokeStyle = '#2b303a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawExcavator() {
    const ex = 212;
    const ey = GROUND_Y + 6;

    // Tracks
    outlinedRect(ex - 36, ey - 18, 72, 20, '#343a40', '#1d2228', 2.5, 9);
    for (let wx = ex - 24; wx <= ex + 24; wx += 16) {
      ctx.fillStyle = '#868e96';
      ctx.beginPath();
      ctx.arc(wx, ey - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Yellow body & cab
    outlinedRect(ex - 30, ey - 40, 56, 24, '#fcc419', '#2b303a', 2, 4);
    outlinedRect(ex - 16, ey - 64, 34, 26, '#ffd43b', '#2b303a', 2, 4);
    outlinedRect(ex - 10, ey - 58, 22, 14, '#a5d8ff', '#2b303a', 1.5, 2);

    // Boom arm
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex + 22, ey - 32);
    ctx.lineTo(ex + 56, ey - 70);
    ctx.lineTo(ex + 82, ey - 36);
    ctx.stroke();

    ctx.strokeStyle = '#fcc419';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(ex + 22, ey - 32);
    ctx.lineTo(ex + 56, ey - 70);
    ctx.lineTo(ex + 82, ey - 36);
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Bucket
    outlinedRect(ex + 74, ey - 36, 18, 16, '#495057', '#2b303a', 2, 3);
  }

  function drawCementMixer() {
    const mx = 682;
    const my = GROUND_Y + 4;

    // Frame & wheels
    outlinedRect(mx - 18, my - 10, 42, 8, '#495057', '#2b303a', 1.8, 2);
    ctx.fillStyle = '#343a40';
    ctx.strokeStyle = '#1d2228';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx - 10, my - 2, 8, 0, Math.PI * 2);
    ctx.arc(mx + 16, my - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tilted orange drum
    ctx.save();
    ctx.translate(mx + 4, my - 28);
    ctx.rotate(-0.45);
    outlinedRect(-18, -16, 36, 32, '#fd7e14', '#2b303a', 2, 10);
    outlinedRect(-10, -16, 10, 32, '#fff4e6', '#2b303a', 1.5);
    ctx.restore();
  }

  function drawWorkstations() {
    // Back blueprint / planning board
    const bx = 738;
    const by = GROUND_Y - 70;
    ctx.strokeStyle = '#6c584c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + 40);
    ctx.lineTo(bx + 4, GROUND_Y + 4);
    ctx.moveTo(bx + 68, by + 40);
    ctx.lineTo(bx + 76, GROUND_Y + 4);
    ctx.stroke();
    outlinedRect(bx, by, 80, 50, '#ffffff', '#2b303a', 2, 4);
    outlinedRect(bx + 6, by + 6, 68, 38, '#228be6', '#1c7ed6', 1.5, 2);
    // Blueprint lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 14, by + 14, 24, 22);
    ctx.beginPath();
    ctx.moveTo(bx + 46, by + 16);
    ctx.lineTo(bx + 66, by + 16);
    ctx.moveTo(bx + 46, by + 24);
    ctx.lineTo(bx + 62, by + 24);
    ctx.moveTo(bx + 46, by + 32);
    ctx.lineTo(bx + 66, by + 32);
    ctx.stroke();

    // Woodworking saw bench (foreground left of workstation zone)
    const wx = 724;
    const wy = 432;
    outlinedRect(wx, wy, 72, 10, '#c98a4b', '#2b303a', 2, 2);
    outlinedRect(wx + 6, wy + 10, 8, 22, '#8d5b34', '#2b303a', 1.5);
    outlinedRect(wx + 58, wy + 10, 8, 22, '#8d5b34', '#2b303a', 1.5);
    // Saw blade icon
    ctx.fillStyle = '#dee2e6';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx + 36, wy, 10, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Metalwork / tool bench (foreground right)
    const tx = 832;
    const ty = 430;
    outlinedRect(tx, ty, 78, 10, '#495057', '#2b303a', 2, 2);
    outlinedRect(tx + 8, ty + 10, 8, 24, '#343a40', '#2b303a', 1.5);
    outlinedRect(tx + 62, ty + 10, 8, 24, '#343a40', '#2b303a', 1.5);
    // Red toolbox
    outlinedRect(tx + 16, ty - 14, 28, 14, '#e03131', '#2b303a', 1.8, 2);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(tx + 26, ty - 9, 8, 4);
  }

  function drawSafetyProps() {
    // Safety barrier near build zone
    const drawBarrier = (x, y) => {
      outlinedRect(x, y, 52, 12, '#ff922b', '#2b303a', 1.8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 8, y + 1, 10, 10);
      ctx.fillRect(x + 32, y + 1, 10, 10);
      ctx.strokeStyle = '#495057';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 12);
      ctx.lineTo(x + 4, y + 26);
      ctx.moveTo(x + 44, y + 12);
      ctx.lineTo(x + 48, y + 26);
      ctx.stroke();
    };
    drawBarrier(274, 456);
    drawBarrier(644, 456);

    // Traffic cones
    const drawCone = (x, y) => {
      ctx.fillStyle = '#ff6b00';
      ctx.strokeStyle = '#2b303a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x - 9, y);
      ctx.lineTo(x + 9, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 4, y - 10, 8, 4);
      outlinedRect(x - 11, y - 2, 22, 4, '#ff6b00', '#2b303a', 1.5, 1);
    };
    drawCone(258, 476);
    drawCone(698, 476);
  }

  function drawHUD() {
    outlinedRect(16, 14, 240, 44, 'rgba(33, 37, 41, 0.85)', '#ffd43b', 2, 8);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONSTRUCTION SITE', 32, 36);
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawSkyAndBackdrop();
    drawGroundAndZones();
    drawTowerCrane();
    drawFoundationAndScaffolding();
    drawStorageAreas();
    drawExcavator();
    drawCementMixer();
    drawWorkstations();
    drawSafetyProps();
    drawHUD();
  }

  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', preventScrollKeys, { passive: false });

  resizeCanvas();
  render();
})();
