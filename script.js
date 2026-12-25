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

  // Worker entities with idle, walking, working animations & assigned/unassigned states
  const WORKERS = [
    {
      id: 'sam',
      name: 'Sam',
      x: 56,
      y: 454,
      facing: 1,
      state: 'idle', // 'idle' | 'walking' | 'working'
      assigned: false,
      assignedTaskId: null,
      animTime: 0,
      helmetColor: '#ffd43b',
      vestColor: '#339af0',
      shirtColor: '#e9ecef',
      pantsColor: '#364fc7',
      skinColor: '#f1c27d',
      patrolMin: 56,
      patrolMax: 56,
      speed: 0,
    },
    {
      id: 'maya',
      name: 'Maya',
      x: 98,
      y: 454,
      facing: 1,
      state: 'idle',
      assigned: false,
      assignedTaskId: null,
      animTime: 1.4,
      helmetColor: '#f8f9fa',
      vestColor: '#ff922b',
      shirtColor: '#495057',
      pantsColor: '#2b303a',
      skinColor: '#e0ac69',
      patrolMin: 98,
      patrolMax: 98,
      speed: 0,
    },
    {
      id: 'leo',
      name: 'Leo',
      x: 140,
      y: 454,
      facing: 1,
      state: 'idle',
      assigned: false,
      assignedTaskId: null,
      animTime: 2.7,
      helmetColor: '#ffd43b',
      vestColor: '#51cf66',
      shirtColor: '#343a40',
      pantsColor: '#495057',
      skinColor: '#c68642',
      patrolMin: 140,
      patrolMax: 140,
      speed: 0,
    },
  ];
  window.GAME_WORKERS = WORKERS;

  // Construction material inventory system
  const MATERIAL_DEFS = {
    bricks: { name: 'Bricks', color: '#d95d39', icon: 'B' },
    cement: { name: 'Cement', color: '#adb5bd', icon: 'C' },
    steel: { name: 'Steel', color: '#74c0fc', icon: 'S' },
    wood: { name: 'Wooden Planks', color: '#deb887', icon: 'W' },
  };

  const inventory = {
    bricks: { available: 50, used: 0, remaining: 50 },
    cement: { available: 40, used: 0, remaining: 40 },
    steel: { available: 30, used: 0, remaining: 30 },
    wood: { available: 40, used: 0, remaining: 40 },
  };

  function syncRemaining(key) {
    const item = inventory[key];
    item.remaining = Math.max(0, item.available - item.used);
  }

  function hasRequiredMaterials(requirements) {
    const missing = {};
    let ok = true;
    for (const [key, qty] of Object.entries(requirements)) {
      const item = inventory[key];
      const rem = item ? item.remaining : 0;
      if (rem < qty) {
        ok = false;
        missing[key] = qty - rem;
      }
    }
    return { ok, missing };
  }

  // --- Synthesized Web Audio SFX (no external assets required) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  let soundEnabled = true;
  let showInstructions = false;

  function playTone(freq, duration = 0.1, type = 'sine', vol = 0.08, delay = 0) {
    if (!soundEnabled) return;
    const ac = getAudioCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const SFX = {
    assign: () => {
      playTone(440, 0.08, 'triangle', 0.08, 0);
      playTone(587, 0.1, 'triangle', 0.08, 0.06);
    },
    allocate: () => {
      playTone(523, 0.07, 'sine', 0.07, 0);
      playTone(659, 0.08, 'sine', 0.07, 0.05);
    },
    complete: () => {
      playTone(523, 0.12, 'triangle', 0.09, 0);
      playTone(659, 0.12, 'triangle', 0.09, 0.09);
      playTone(784, 0.2, 'triangle', 0.1, 0.18);
    },
    warning: () => {
      playTone(220, 0.11, 'square', 0.05, 0);
      playTone(185, 0.14, 'square', 0.05, 0.1);
    },
    victory: () => {
      playTone(523, 0.14, 'triangle', 0.1, 0);
      playTone(659, 0.14, 'triangle', 0.1, 0.12);
      playTone(784, 0.14, 'triangle', 0.1, 0.24);
      playTone(1047, 0.35, 'triangle', 0.11, 0.36);
    },
    failure: () => {
      playTone(330, 0.18, 'sawtooth', 0.06, 0);
      playTone(277, 0.18, 'sawtooth', 0.06, 0.16);
      playTone(220, 0.32, 'sawtooth', 0.06, 0.32);
    },
  };

  // --- Subtle particle effects for allocation & completion ---
  const particles = [];
  function spawnBurst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 35 + Math.random() * 75;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 3 + Math.random() * 3,
        color,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let statusBanner = { text: '', color: '#ffd43b', timer: 0 };
  function showStatus(text, color = '#ffd43b', duration = 3) {
    statusBanner = { text, color, timer: duration };
  }

  function startTaskWithMaterials(taskName, requirements) {
    const check = hasRequiredMaterials(requirements);
    if (!check.ok) {
      const missingText = Object.entries(check.missing)
        .map(([k, v]) => `${v} ${MATERIAL_DEFS[k]?.name || k}`)
        .join(', ');
      showStatus(`Cannot start "${taskName}": missing ${missingText}`, '#ff6b6b', 4);
      console.warn(`Task blocked ("${taskName}"): missing ${missingText}`);
      return false;
    }
    for (const [key, qty] of Object.entries(requirements)) {
      inventory[key].used += qty;
      syncRemaining(key);
    }
    showStatus(`Started "${taskName}" — materials allocated`, '#51cf66', 2.5);
    return true;
  }

  function addMaterial(key, qty) {
    if (!inventory[key] || qty <= 0) return;
    inventory[key].available += qty;
    syncRemaining(key);
  }

  function getTotalRemaining() {
    return Object.values(inventory).reduce((sum, item) => sum + item.remaining, 0);
  }

  window.MATERIAL_INVENTORY = {
    defs: MATERIAL_DEFS,
    state: inventory,
    hasRequiredMaterials,
    startTaskWithMaterials,
    addMaterial,
    getTotalRemaining,
  };

  // Level 1 beginner-friendly construction tasks (3 simple tasks)
  const TASKS = [
    {
      id: 'foundation',
      name: 'Foundation Work',
      requiredWorkers: 1,
      requiredMaterials: { cement: 8, steel: 4 },
      duration: 6,
      elapsed: 0,
      progress: 0,
      status: 'pending', // 'pending' | 'in_progress' | 'completed'
      assignedWorkerIds: [],
    },
    {
      id: 'brick_wall',
      name: 'Brick Wall Construction',
      requiredWorkers: 1,
      requiredMaterials: { bricks: 12, cement: 5 },
      duration: 7,
      elapsed: 0,
      progress: 0,
      status: 'pending',
      assignedWorkerIds: [],
    },
    {
      id: 'roof',
      name: 'Roof Completion',
      requiredWorkers: 1,
      requiredMaterials: { wood: 10, steel: 4 },
      duration: 7,
      elapsed: 0,
      progress: 0,
      status: 'pending',
      assignedWorkerIds: [],
    },
  ];

  let selectedWorkerId = null;
  let selectedTaskId = null;

  function getWorkerHomeX(workerId) {
    const idx = WORKERS.findIndex((w) => w.id === workerId);
    return 56 + Math.max(0, idx) * 42;
  }

  function areDependenciesMet(task) {
    if (!task.dependsOn || task.dependsOn.length === 0) return true;
    return task.dependsOn.every((depId) => {
      const dep = TASKS.find((t) => t.id === depId);
      return dep && dep.status === 'completed';
    });
  }

  function getMissingDependencyNames(task) {
    if (!task.dependsOn || task.dependsOn.length === 0) return '';
    return task.dependsOn
      .map((depId) => TASKS.find((t) => t.id === depId))
      .filter((dep) => dep && dep.status !== 'completed')
      .map((dep) => dep.name)
      .join(', ');
  }

  function assignWorkerToTask(workerId, taskId) {
    const worker = WORKERS.find((w) => w.id === workerId);
    const task = TASKS.find((t) => t.id === taskId);
    if (!worker || !task) return false;

    if (!areDependenciesMet(task)) {
      performanceStats.wastedActions += 1;
      SFX.warning();
      showStatus(`Locked! Complete first: ${getMissingDependencyNames(task)}`, '#ff6b6b', 3);
      return false;
    }

    if (task.status === 'completed') {
      showStatus(`"${task.name}" is already completed.`, '#ff6b6b', 2.5);
      return false;
    }
    if (task.assignedWorkerIds.includes(workerId)) {
      performanceStats.wastedActions += 1;
      showStatus(`${worker.name} is already assigned to "${task.name}".`, '#ffd43b', 2);
      return false;
    }
    if (task.assignedWorkerIds.length >= task.requiredWorkers) {
      performanceStats.wastedActions += 1;
      showStatus(`"${task.name}" already has ${task.requiredWorkers}/${task.requiredWorkers} workers.`, '#ff6b6b', 2.5);
      return false;
    }

    // Remove from any previous task first
    if (worker.assignedTaskId && worker.assignedTaskId !== taskId) {
      removeWorkerFromTask(workerId, worker.assignedTaskId, true);
    }

    task.assignedWorkerIds.push(workerId);
    worker.assigned = true;
    worker.assignedTaskId = taskId;
    worker.targetX = 460 + (task.assignedWorkerIds.length - 1) * 70;
    worker.targetY = 456;
    worker.arrived = false;
    worker.state = 'walking';
    worker.moveSpeed = 95;
    tutorial.workerAssigned = true;
    performanceStats.efficientAssignments += 1;
    SFX.assign();

    showStatus(`Assigned ${worker.name} to "${task.name}" (${task.assignedWorkerIds.length}/${task.requiredWorkers})`, '#51cf66', 2.5);

    // Auto-start when required workers are assigned
    if (task.status === 'pending' && task.assignedWorkerIds.length >= task.requiredWorkers) {
      startTask(task.id);
    }
    return true;
  }

  function removeWorkerFromTask(workerId, taskId, silent = false) {
    const worker = WORKERS.find((w) => w.id === workerId);
    const task = TASKS.find((t) => t.id === taskId);
    if (!worker) return false;

    if (task) {
      task.assignedWorkerIds = task.assignedWorkerIds.filter((id) => id !== workerId);
    }
    worker.assigned = false;
    worker.assignedTaskId = null;
    worker.targetX = getWorkerHomeX(workerId);
    worker.targetY = 454;
    worker.arrived = false;
    worker.state = 'walking';
    worker.moveSpeed = 95;

    if (!silent) {
      showStatus(`Removed ${worker.name} back to Waiting Area.`, '#74c0fc', 2);
    }
    return true;
  }

  function startTask(taskId) {
    const task = TASKS.find((t) => t.id === taskId);
    if (!task || task.status !== 'pending') return false;
    if (task.assignedWorkerIds.length < task.requiredWorkers) {
      showStatus(`Assign ${task.requiredWorkers - task.assignedWorkerIds.length} more worker(s) to "${task.name}".`, '#ffd43b', 2.5);
      return false;
    }
    if (!startTaskWithMaterials(task.name, task.requiredMaterials)) {
      return false;
    }
    task.status = 'in_progress';
    tutorial.taskStarted = true;
    return true;
  }

  function checkLevel1Victory() {
    const allTasksDone = TASKS.every((t) => t.status === 'completed');
    const allMaterialsAllocated = TASKS.every((t) => hasAllAllocatedMaterials(t));
    const objectivesMet = allTasksDone && allMaterialsAllocated;
    return {
      won: objectivesMet,
      allTasksDone,
      allMaterialsAllocated,
      completedCount: TASKS.filter((t) => t.status === 'completed').length,
      totalCount: TASKS.length,
    };
  }

  function updateTasks(dt) {
    if (gameState !== GAME_STATES.PLAYING) return;

    // Countdown shift timer only when level has a time limit
    if (levelTimer !== null) {
      const prevSec = Math.ceil(levelTimer);
      levelTimer = Math.max(0, levelTimer - dt);
      const currSec = Math.ceil(levelTimer);
      if (currSec === 20 && prevSec > 20) {
        showStatus('HURRY! Only 20 seconds remaining!', '#ff6b6b', 3);
      }
      if (levelTimer <= 0) {
        SFX.failure();
        setGameState(GAME_STATES.GAME_OVER);
        return;
      }
    }

    for (const task of TASKS) {
      if (task.status !== 'in_progress') continue;
      // Require correct worker allocation, arrival at task area, AND all required materials allocated
      const arrivedWorkers = task.assignedWorkerIds.filter((wid) => {
        const w = WORKERS.find((item) => item.id === wid);
        return w && w.arrived !== false;
      });
      if (arrivedWorkers.length < task.requiredWorkers) continue;
      if (!hasAllAllocatedMaterials(task)) continue;

      task.elapsed = Math.min(task.duration, task.elapsed + dt);
      task.progress = Math.round((task.elapsed / task.duration) * 100);
      if (task.elapsed >= task.duration) {
        task.progress = 100;
        task.status = 'completed';
        tutorial.objectiveCompleted = true;
        score += 250;
        SFX.complete();
        spawnBurst(558, 340, '#51cf66', 18);
        spawnBurst(558, 340, '#ffd43b', 12);
        const toRelease = [...task.assignedWorkerIds];
        for (const wid of toRelease) {
          removeWorkerFromTask(wid, task.id, true);
        }
        showStatus(`Completed: "${task.name}"! (+250 pts)`, '#51cf66', 3.5);
      }
    }

    if (checkLevel1Victory().won) {
      score = calculatePerformanceScore().total;
      SFX.victory();
      setGameState(GAME_STATES.LEVEL_COMPLETED);
    }
  }

  window.CONSTRUCTION_TASKS = {
    list: TASKS,
    startTask,
    assignWorkerToTask,
    removeWorkerFromTask,
  };

  // Layout bounds for Task Panel (shared by rendering & mouse hit-testing)
  const TASK_PANEL = {
    x: 16,
    y: HUD_HEIGHT + 44,
    w: 248,
    rowH: 38,
    headerH: 22,
  };

  // Layout bounds for Material Inventory Strip (shared by rendering & mouse hit-testing)
  const MATERIAL_KEYS = ['bricks', 'cement', 'steel', 'wood'];
  const MATERIAL_STRIP = {
    startX: 16,
    y: HUD_HEIGHT + 8,
    chipW: 226,
    chipH: 28,
    gap: 8,
  };
  let selectedMaterialKey = null;

  // Ensure each task tracks its allocated materials
  for (const task of TASKS) {
    task.allocatedMaterials = {};
    for (const key of Object.keys(task.requiredMaterials)) {
      task.allocatedMaterials[key] = 0;
    }
  }

  function hasAllAllocatedMaterials(task) {
    for (const [key, req] of Object.entries(task.requiredMaterials)) {
      if ((task.allocatedMaterials[key] || 0) < req) return false;
    }
    return true;
  }

  function allocateMaterialToTask(materialKey, taskId) {
    const task = TASKS.find((t) => t.id === taskId);
    const def = MATERIAL_DEFS[materialKey];
    const item = inventory[materialKey];
    if (!task || !def || !item) return false;

    if (!areDependenciesMet(task)) {
      performanceStats.wastedActions += 1;
      SFX.warning();
      showStatus(`Locked! Complete first: ${getMissingDependencyNames(task)}`, '#ff6b6b', 3);
      return false;
    }

    if (task.status === 'completed') {
      showStatus(`"${task.name}" is already completed.`, '#ff6b6b', 2.5);
      return false;
    }
    const req = task.requiredMaterials[materialKey] || 0;
    if (req <= 0) {
      performanceStats.wastedActions += 1;
      showStatus(`${def.name} is not required for "${task.name}".`, '#ffd43b', 2.5);
      return false;
    }
    const already = task.allocatedMaterials[materialKey] || 0;
    if (already >= req) {
      performanceStats.wastedActions += 1;
      showStatus(`${def.name} for "${task.name}" is already fully allocated (${already}/${req}).`, '#ffd43b', 2.5);
      return false;
    }
    if (item.remaining <= 0) {
      performanceStats.wastedActions += 1;
      showStatus(`Insufficient ${def.name}! 0 remaining in inventory.`, '#ff6b6b', 3.5);
      console.warn(`Insufficient ${def.name} for "${task.name}".`);
      return false;
    }

    const amountToAllocate = Math.min(item.remaining, req - already);
    item.used += amountToAllocate;
    syncRemaining(materialKey);
    task.allocatedMaterials[materialKey] = already + amountToAllocate;
    tutorial.materialAllocated = true;
    performanceStats.correctAllocations += 1;
    SFX.allocate();
    spawnBurst(TASK_PANEL.x + TASK_PANEL.w / 2, TASK_PANEL.y + 40, def.color, 10);

    showStatus(
      `Allocated ${amountToAllocate} ${def.name} to "${task.name}" (${task.allocatedMaterials[materialKey]}/${req})`,
      '#51cf66',
      2.5
    );

    if (
      task.status === 'pending' &&
      hasAllAllocatedMaterials(task) &&
      task.assignedWorkerIds.length >= task.requiredWorkers
    ) {
      task.status = 'in_progress';
      tutorial.taskStarted = true;
      showStatus(`Started "${task.name}"!`, '#51cf66', 2.5);
    }
    return true;
  }

  window.CONSTRUCTION_TASKS.allocateMaterialToTask = allocateMaterialToTask;

  function getLogicalPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
    };
  }

  function handleCanvasClick(event) {
    const pt = getLogicalPoint(event);

    // Check overlay buttons when not actively playing
    if (gameState !== GAME_STATES.PLAYING) {
      for (const btn of overlayButtons) {
        if (pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
          btn.onClick();
          return;
        }
      }
      return;
    }

    // Check HUD Pause button during PLAYING
    if (
      gameState === GAME_STATES.PLAYING &&
      pt.x >= 912 &&
      pt.x <= 948 &&
      pt.y >= 11 &&
      pt.y <= 49
    ) {
      setGameState(GAME_STATES.PAUSED);
      return;
    }

    // 0. Check material chips in Material Inventory Strip
    if (pt.y >= MATERIAL_STRIP.y && pt.y <= MATERIAL_STRIP.y + MATERIAL_STRIP.chipH) {
      for (let i = 0; i < MATERIAL_KEYS.length; i++) {
        const key = MATERIAL_KEYS[i];
        const x = MATERIAL_STRIP.startX + i * (MATERIAL_STRIP.chipW + MATERIAL_STRIP.gap);
        if (pt.x >= x && pt.x <= x + MATERIAL_STRIP.chipW) {
          if (selectedMaterialKey === key) {
            selectedMaterialKey = null;
          } else {
            selectedMaterialKey = key;
            selectedWorkerId = null;
            const item = inventory[key];
            if (item.remaining <= 0) {
              showStatus(`Insufficient ${MATERIAL_DEFS[key].name}! (0 remaining)`, '#ff6b6b', 3);
            } else {
              showStatus(`Selected ${MATERIAL_DEFS[key].name} — click a task to allocate`, '#ffe066', 2.5);
            }
          }
          return;
        }
      }
    }

    // 1. Check task rows in Task Panel
    if (pt.x >= TASK_PANEL.x && pt.x <= TASK_PANEL.x + TASK_PANEL.w) {
      for (let i = 0; i < TASKS.length; i++) {
        const ry = TASK_PANEL.y + TASK_PANEL.headerH + i * TASK_PANEL.rowH;
        if (pt.y >= ry && pt.y <= ry + TASK_PANEL.rowH) {
          const task = TASKS[i];
          selectedTaskId = task.id;
          if (selectedMaterialKey) {
            allocateMaterialToTask(selectedMaterialKey, task.id);
          } else if (selectedWorkerId) {
            const worker = WORKERS.find((w) => w.id === selectedWorkerId);
            if (worker && task.assignedWorkerIds.includes(selectedWorkerId)) {
              removeWorkerFromTask(selectedWorkerId, task.id);
            } else {
              assignWorkerToTask(selectedWorkerId, task.id);
            }
          } else {
            showStatus(`Selected task: "${task.name}" (${task.assignedWorkerIds.length}/${task.requiredWorkers} workers)`, '#ffd43b', 2);
          }
          return;
        }
      }
    }

    // 2. Check worker hitboxes
    for (let i = WORKERS.length - 1; i >= 0; i--) {
      const w = WORKERS[i];
      if (pt.x >= w.x - 20 && pt.x <= w.x + 20 && pt.y >= w.y - 68 && pt.y <= w.y + 12) {
        selectedMaterialKey = null;
        if (selectedWorkerId === w.id) {
          selectedWorkerId = null;
        } else {
          selectedWorkerId = w.id;
          tutorial.workerSelected = true;
          const status = w.assigned ? 'Click their task or right-click to remove' : 'Click a task to assign';
          showStatus(`Selected ${w.name} — ${status}`, '#74c0fc', 2.8);
        }
        return;
      }
    }

    // 3. Clicked empty space: clear selection
    selectedWorkerId = null;
    selectedTaskId = null;
    selectedMaterialKey = null;
    particles.length = 0;

    // Reset Level 2 blockers to initial positions
    if (LEVEL2_BLOCKERS[0]) {
      LEVEL2_BLOCKERS[0].x = 230;
      LEVEL2_BLOCKERS[0].dir = 1;
      LEVEL2_BLOCKERS[0].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[1]) {
      LEVEL2_BLOCKERS[1].x = 590;
      LEVEL2_BLOCKERS[1].dir = -1;
      LEVEL2_BLOCKERS[1].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[2]) {
      LEVEL2_BLOCKERS[2].cycleTimer = 0;
      LEVEL2_BLOCKERS[2].active = false;
    }
  }

  function handleCanvasContextMenu(event) {
    event.preventDefault();
    const pt = getLogicalPoint(event);
    for (let i = WORKERS.length - 1; i >= 0; i--) {
      const w = WORKERS[i];
      if (pt.x >= w.x - 20 && pt.x <= w.x + 20 && pt.y >= w.y - 68 && pt.y <= w.y + 12) {
        if (w.assigned) {
          removeWorkerFromTask(w.id, w.assignedTaskId);
        }
        return;
      }
    }
  }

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

  const GAME_STATES = {
    MAIN_MENU: 'MAIN_MENU',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETED: 'LEVEL_COMPLETED',
    GAME_OVER: 'GAME_OVER',
  };

  let gameState = GAME_STATES.MAIN_MENU;
  const LEVEL_DURATION = null; // No time pressure on Level 1
  let levelTimer = LEVEL_DURATION;
  let currentLevel = 1;
  let score = 0;
  let overlayButtons = [];
  let performanceStats = {
    efficientAssignments: 0,
    correctAllocations: 0,
    wastedActions: 0,
  };

  function calculatePerformanceScore() {
    const completedCount = TASKS.filter((t) => t.status === 'completed').length;
    const objectivesBonus = completedCount * 250;
    const workerBonus = Math.max(0, 150 - performanceStats.wastedActions * 25);
    const materialBonus = Math.max(0, performanceStats.correctAllocations * 25);
    const noWasteBonus = performanceStats.wastedActions === 0 ? 100 : 0;
    const timeBonus = levelTimer !== null ? Math.ceil(levelTimer) * 5 : 0;
    const total = objectivesBonus + workerBonus + materialBonus + noWasteBonus + timeBonus;

    let grade = 'C';
    let feedback = 'Good start! Try avoiding invalid assignments and allocations next time.';
    if (total >= 1100) {
      grade = 'S';
      feedback = 'Outstanding! Zero waste and super efficient site management!';
    } else if (total >= 950) {
      grade = 'A';
      feedback = 'Great job! Very clean worker and material management.';
    } else if (total >= 800) {
      grade = 'B';
      feedback = 'Solid work! All objectives completed with minor hiccups.';
    }

    return {
      objectivesBonus,
      workerBonus,
      materialBonus,
      noWasteBonus,
      timeBonus,
      total,
      grade,
      feedback,
    };
  }

  function setGameState(nextState) {
    if (!Object.values(GAME_STATES).includes(nextState)) return;
    gameState = nextState;
    selectedWorkerId = null;
    selectedTaskId = null;
    selectedMaterialKey = null;
    particles.length = 0;

    // Reset Level 2 blockers to initial positions
    if (LEVEL2_BLOCKERS[0]) {
      LEVEL2_BLOCKERS[0].x = 230;
      LEVEL2_BLOCKERS[0].dir = 1;
      LEVEL2_BLOCKERS[0].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[1]) {
      LEVEL2_BLOCKERS[1].x = 590;
      LEVEL2_BLOCKERS[1].dir = -1;
      LEVEL2_BLOCKERS[1].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[2]) {
      LEVEL2_BLOCKERS[2].cycleTimer = 0;
      LEVEL2_BLOCKERS[2].active = false;
    }
  }

  // Interactive tutorial state (each step disappears once its action is completed)
  let tutorial = {
    workerSelected: false,
    workerAssigned: false,
    materialAllocated: false,
    taskStarted: false,
    objectiveCompleted: false,
  };

  function getActiveTutorialMessage() {
    if (!tutorial.workerSelected) {
      return 'TUTORIAL 1/5: Click a worker (Sam, Maya, or Leo) in the blue Waiting Area to select them.';
    }
    if (!tutorial.workerAssigned) {
      return 'TUTORIAL 2/5: Click a task in CONSTRUCTION TASKS to assign your selected worker.';
    }
    if (!tutorial.materialAllocated) {
      return 'TUTORIAL 3/5: Click a material chip at the top, then click a task to allocate it.';
    }
    if (!tutorial.taskStarted) {
      return 'TUTORIAL 4/5: Assign required workers & materials to a task to start building!';
    }
    if (!tutorial.objectiveCompleted) {
      return 'TUTORIAL 5/5: Keep tasks active until they reach 100% to complete objectives!';
    }
    return '';
  }

  // Level definitions (Level 1 = beginner, Level 2 = complex & strategic)
  const LEVEL_CONFIGS = {
    1: {
      title: 'LEVEL 1: BEGINNER SITE',
      subtitle: 'No time limit! Complete 3 simple tasks: click worker → task, then material → task.',
      timeLimit: null,
      inventory: { bricks: 50, cement: 40, steel: 30, wood: 40 },
      tasks: [
        {
          id: 'foundation',
          name: 'Foundation Work',
          requiredWorkers: 1,
          requiredMaterials: { cement: 8, steel: 4 },
          duration: 6,
        },
        {
          id: 'brick_wall',
          name: 'Brick Wall Construction',
          requiredWorkers: 1,
          requiredMaterials: { bricks: 12, cement: 5 },
          duration: 7,
        },
        {
          id: 'roof',
          name: 'Roof Completion',
          requiredWorkers: 1,
          requiredMaterials: { wood: 10, steel: 4 },
          duration: 7,
        },
      ],
    },
    2: {
      title: 'LEVEL 2: COMMERCIAL COMPLEX',
      subtitle: '5 tasks, limited crew (3), tight materials & 120s deadline. Finish before time runs out!',
      timeLimit: 120,
      inventory: { bricks: 42, cement: 32, steel: 28, wood: 30 },
      tasks: [
        {
          id: 'foundation',
          name: 'Foundation Work',
          requiredWorkers: 1,
          requiredMaterials: { cement: 10, steel: 6 },
          duration: 8,
          dependsOn: [],
        },
        {
          id: 'brick_wall',
          name: 'Brick Wall Construction',
          requiredWorkers: 2,
          requiredMaterials: { bricks: 22, cement: 8 },
          duration: 10,
          dependsOn: ['foundation'],
        },
        {
          id: 'steel_frame',
          name: 'Steel Framework Install',
          requiredWorkers: 2,
          requiredMaterials: { steel: 14, wood: 8 },
          duration: 12,
          dependsOn: ['foundation'],
        },
        {
          id: 'utilities',
          name: 'Plumbing & Electrical',
          requiredWorkers: 1,
          requiredMaterials: { bricks: 16, cement: 6, steel: 6 },
          duration: 9,
          dependsOn: ['brick_wall'],
        },
        {
          id: 'roof',
          name: 'Roof Completion',
          requiredWorkers: 2,
          requiredMaterials: { wood: 20, cement: 6 },
          duration: 11,
          dependsOn: ['steel_frame', 'utilities'],
        },
      ],
    },
  };

  function loadLevel(levelNum) {
    currentLevel = LEVEL_CONFIGS[levelNum] ? levelNum : 1;
    const cfg = LEVEL_CONFIGS[currentLevel];
    levelTimer = cfg.timeLimit;
    score = 0;
    statusBanner = { text: '', color: '#ffd43b', timer: 0 };
    performanceStats = {
      efficientAssignments: 0,
      correctAllocations: 0,
      wastedActions: 0,
    };

    // Level 2 skips beginner tutorial
    const skipTut = currentLevel > 1;
    tutorial = {
      workerSelected: skipTut,
      workerAssigned: skipTut,
      materialAllocated: skipTut,
      taskStarted: skipTut,
      objectiveCompleted: skipTut,
    };

    // Apply level inventory
    for (const key of Object.keys(cfg.inventory)) {
      const qty = cfg.inventory[key];
      inventory[key] = { available: qty, used: 0, remaining: qty };
    }

    // Rebuild TASKS array in place
    TASKS.length = 0;
    for (const t of cfg.tasks) {
      const allocatedMaterials = {};
      for (const k of Object.keys(t.requiredMaterials)) {
        allocatedMaterials[k] = 0;
      }
      TASKS.push({
        id: t.id,
        name: t.name,
        requiredWorkers: t.requiredWorkers,
        requiredMaterials: { ...t.requiredMaterials },
        allocatedMaterials,
        duration: t.duration,
        dependsOn: Array.isArray(t.dependsOn) ? [...t.dependsOn] : [],
        elapsed: 0,
        progress: 0,
        status: 'pending',
        assignedWorkerIds: [],
      });
    }

    // Reset all 3 workers to Waiting Area
    const defaults = [
      { id: 'sam', x: 56, y: 454, facing: 1, state: 'idle', assigned: false },
      { id: 'maya', x: 98, y: 454, facing: 1, state: 'idle', assigned: false },
      { id: 'leo', x: 140, y: 454, facing: 1, state: 'idle', assigned: false },
    ];
    for (const d of defaults) {
      const w = WORKERS.find((item) => item.id === d.id);
      if (w) {
        w.x = d.x;
        w.y = d.y;
        w.facing = d.facing;
        w.state = d.state;
        w.assigned = d.assigned;
        w.assignedTaskId = null;
      }
    }
    selectedWorkerId = null;
    selectedTaskId = null;
    selectedMaterialKey = null;
    particles.length = 0;

    // Reset Level 2 blockers to initial positions
    if (LEVEL2_BLOCKERS[0]) {
      LEVEL2_BLOCKERS[0].x = 230;
      LEVEL2_BLOCKERS[0].dir = 1;
      LEVEL2_BLOCKERS[0].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[1]) {
      LEVEL2_BLOCKERS[1].x = 590;
      LEVEL2_BLOCKERS[1].dir = -1;
      LEVEL2_BLOCKERS[1].inWorkZone = false;
    }
    if (LEVEL2_BLOCKERS[2]) {
      LEVEL2_BLOCKERS[2].cycleTimer = 0;
      LEVEL2_BLOCKERS[2].active = false;
    }
  }

  function resetLevel() {
    loadLevel(currentLevel);
  }

  window.GAME_STATE = {
    STATES: GAME_STATES,
    get current() {
      return gameState;
    },
    setState: setGameState,
    resetLevel,
    loadLevel,
  };

  function preventScrollKeys(event) {
    if (BLOCKED_KEYS.has(event.key) || BLOCKED_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
      if (gameState === GAME_STATES.PLAYING) {
        setGameState(GAME_STATES.PAUSED);
      } else if (gameState === GAME_STATES.PAUSED) {
        setGameState(GAME_STATES.PLAYING);
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (gameState === GAME_STATES.MAIN_MENU) {
        resetLevel();
        setGameState(GAME_STATES.LEVEL_INTRO);
      } else if (gameState === GAME_STATES.LEVEL_INTRO) {
        setGameState(GAME_STATES.PLAYING);
      } else if (gameState === GAME_STATES.LEVEL_COMPLETED || gameState === GAME_STATES.GAME_OVER) {
        resetLevel();
        setGameState(GAME_STATES.LEVEL_INTRO);
      }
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
    ctx.fillStyle = fill;
    roundRect(zone.x, zone.y, zone.w, zone.h, 10);
    ctx.fill();

    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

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

    ctx.fillStyle = 'rgba(255, 224, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(870, 118, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(870, 118, 32, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = '#8cc79c';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(160, 315, 340, 360);
    ctx.quadraticCurveTo(560, 305, 760, 350);
    ctx.quadraticCurveTo(880, 325, LOGICAL_WIDTH, 350);
    ctx.lineTo(LOGICAL_WIDTH, GROUND_Y);
    ctx.closePath();
    ctx.fill();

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
    ctx.fillStyle = '#72b85e';
    ctx.fillRect(0, GROUND_Y - 6, LOGICAL_WIDTH, 12);

    const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_HEIGHT);
    dirt.addColorStop(0, '#d8a96c');
    dirt.addColorStop(0.6, '#c48f50');
    dirt.addColorStop(1, '#a9743c');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, GROUND_Y + 4, LOGICAL_WIDTH, LOGICAL_HEIGHT - GROUND_Y - 4);

    ctx.fillStyle = '#5c646d';
    ctx.fillRect(0, 494, LOGICAL_WIDTH, 46);
    ctx.fillStyle = '#3f464e';
    ctx.fillRect(0, 494, LOGICAL_WIDTH, 4);
    ctx.fillStyle = '#ffe066';
    for (let x = 22; x < LOGICAL_WIDTH; x += 68) {
      ctx.fillRect(x, 516, 36, 4);
    }

    drawZonePad(ZONES.workerWaiting, 'rgba(116, 192, 252, 0.36)', '#1971c2', '#d0ebff', '#1864ab');
    drawZonePad(ZONES.materialStorage, 'rgba(255, 224, 102, 0.36)', '#d97706', '#fff3bf', '#92400e');
    drawZonePad(ZONES.activeConstruction, 'rgba(255, 169, 77, 0.34)', '#e8590c', '#ffe8cc', '#9c3608');
    drawZonePad(ZONES.completedTask, 'rgba(140, 233, 154, 0.42)', '#2b8a3e', '#d3f9d8', '#1b5e20');
  }

  function drawWorkerWaitingArea() {
    outlinedRect(28, GROUND_Y - 62, 134, 14, '#1c7ed6', '#183153', 2, 4);
    ctx.strokeStyle = '#343a40';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, GROUND_Y - 48);
    ctx.lineTo(40, GROUND_Y + 26);
    ctx.moveTo(150, GROUND_Y - 48);
    ctx.lineTo(150, GROUND_Y + 26);
    ctx.stroke();

    outlinedRect(46, 424, 86, 12, '#c98a4b', '#2b303a', 2, 3);
    outlinedRect(52, 436, 8, 20, '#8d5b34', '#2b303a', 1.5);
    outlinedRect(118, 436, 8, 20, '#8d5b34', '#2b303a', 1.5);

    outlinedRect(148, 426, 20, 30, '#e9ecef', '#2b303a', 1.8, 3);
    outlinedRect(150, 408, 16, 18, '#74c0fc', '#1971c2', 1.5, 4);
    ctx.fillStyle = '#e03131';
    ctx.fillRect(152, 436, 4, 4);
    ctx.fillStyle = '#1971c2';
    ctx.fillRect(160, 436, 4, 4);

    outlinedRect(56, GROUND_Y - 44, 78, 24, '#e7f5ff', '#1971c2', 1.8, 4);
    ctx.fillStyle = '#1864ab';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CREW READY', 95, GROUND_Y - 32);
  }

  function drawMaterialStorageArea() {
    outlinedRect(204, GROUND_Y - 70, 120, 70, '#e67700', '#2b303a', 2.2, 4);
    ctx.fillStyle = '#d9480f';
    for (let rx = 216; rx < 314; rx += 14) {
      ctx.fillRect(rx, GROUND_Y - 64, 5, 58);
    }
    outlinedRect(200, GROUND_Y - 76, 128, 10, '#f59f00', '#2b303a', 2, 2);

    ctx.fillStyle = '#f2cc6b';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(318, GROUND_Y + 4);
    ctx.quadraticCurveTo(356, GROUND_Y - 46, 394, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    outlinedRect(208, 444, 56, 7, '#a47148', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        outlinedRect(212 + col * 16, 434 - row * 10, 14, 9, '#d95d39', '#2b303a', 1.4, 1);
      }
    }

    outlinedRect(274, 444, 54, 7, '#8d5b34', '#2b303a', 1.5);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        outlinedRect(278 + col * 15, 436 - row * 8, 13, 7, '#deb887', '#2b303a', 1.2, 1);
      }
    }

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

    const jibLeft = 412;
    const jibRight = 742;
    ctx.fillStyle = '#fcc419';
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 2;
    ctx.fillRect(jibLeft, topY - 7, jibRight - jibLeft, 14);
    ctx.strokeRect(jibLeft, topY - 7, jibRight - jibLeft, 14);

    outlinedRect(jibRight - 40, topY - 12, 36, 22, '#868e96', '#2b303a', 2, 3);
    outlinedRect(cx - 24, topY + 8, 24, 24, '#ffd43b', '#2b303a', 2, 3);
    outlinedRect(cx - 20, topY + 12, 16, 11, '#a5d8ff', '#2b303a', 1.4, 2);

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

    const foundationDone = TASKS.find((t) => t.id === 'foundation')?.status === 'completed';
    const brickDone = TASKS.find((t) => t.id === 'brick_wall')?.status === 'completed';
    const steelDone = TASKS.find((t) => t.id === 'steel_frame')?.status === 'completed';
    const roofDone = TASKS.find((t) => t.id === 'roof')?.status === 'completed';

    outlinedRect(fx - 10, fy, fw + 20, 20, foundationDone ? '#ced4da' : '#adb5bd', foundationDone ? '#2b8a3e' : '#2b303a', 2, 3);
    outlinedRect(fx + 10, fy - 108, 104, 108, '#e9ecef', '#2b303a', 2);
    outlinedRect(fx + 114, fy - 80, 90, brickDone ? 108 : 80, brickDone ? '#d95d39' : '#e07a5f', brickDone ? '#2b8a3e' : '#2b303a', 2);
    outlinedRect(fx + 28, fy - 80, 28, 32, '#74c0fc', '#2b303a', 1.8, 2);
    outlinedRect(fx + 70, fy - 80, 28, 32, '#74c0fc', '#2b303a', 1.8, 2);
    outlinedRect(fx + 144, fy - 56, 28, 28, '#74c0fc', '#2b303a', 1.8, 2);

    if (steelDone) {
      outlinedRect(fx + 8, fy - 116, 202, 10, '#74c0fc', '#1864ab', 2, 2);
      outlinedRect(fx + 204, fy - 116, 10, 116, '#74c0fc', '#1864ab', 2, 2);
    }

    if (roofDone) {
      ctx.fillStyle = '#2f9e44';
      ctx.strokeStyle = '#1b4332';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy - 108);
      ctx.lineTo(fx + 109, fy - 156);
      ctx.lineTo(fx + 222, fy - 108);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.strokeStyle = '#5c4033';
    ctx.lineWidth = 2;
    for (let rx = fx + 216; rx <= fx + 262; rx += 14) {
      ctx.beginPath();
      ctx.moveTo(rx, fy);
      ctx.lineTo(rx, fy - 30);
      ctx.stroke();
    }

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
    const hx = 768;
    const hy = GROUND_Y - 76;
    outlinedRect(hx, hy, 118, 76, '#f8f9fa', '#2b303a', 2.2, 4);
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
    outlinedRect(hx + 46, hy + 34, 26, 42, '#8d5b34', '#2b303a', 1.8, 2);
    outlinedRect(hx + 14, hy + 24, 22, 22, '#74c0fc', '#2b303a', 1.6, 2);
    outlinedRect(hx + 82, hy + 24, 22, 22, '#74c0fc', '#2b303a', 1.6, 2);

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

    outlinedRect(850, 424, 34, 28, '#51cf66', '#1b5e20', 2, 3);
    outlinedRect(888, 424, 34, 28, '#51cf66', '#1b5e20', 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', 867, 439);
    ctx.fillText('✓', 905, 439);
  }

  // --- Worker simulation & cartoon character rendering ---
  // Level 2 moving blockers (patrol within predefined paths)
  const LEVEL2_BLOCKERS = [
    {
      id: 'supply_cart',
      type: 'cart',
      x: 230,
      y: 472,
      minX: 215,
      maxX: 675,
      speed: 78,
      dir: 1,
      w: 58,
      h: 22,
    },
    {
      id: 'equipment_loader',
      type: 'equipment',
      x: 590,
      y: 454,
      minX: 430,
      maxX: 650,
      speed: 52,
      dir: -1,
      w: 44,
      h: 24,
    },
    {
      id: 'temp_barrier',
      type: 'barrier',
      x: 180,
      y: 422,
      w: 14,
      h: 52,
      cycleTimer: 0,
      cycleDuration: 8, // active for 3.5s every 8s
      active: false,
    },
  ];

  // Restricted danger areas (workers cannot pass through)
  const RESTRICTED_ZONES = [
    { id: 'crane_base', x: 652, y: 382, w: 50, h: 24, label: 'RESTRICTED' },
  ];

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function getWorkerRect(w) {
    return { x: w.x - 14, y: w.y - 36, w: 28, h: 40 };
  }

  function getBlockerRect(b) {
    if (b.type === 'barrier') {
      return { x: b.x, y: b.y, w: b.w, h: b.h };
    }
    return { x: b.x, y: b.y - b.h + 4, w: b.w, h: b.h };
  }

  function resolveWorkerObstacleCollisions() {
    for (const w of WORKERS) {
      w.colliding = false;
      const wRect = getWorkerRect(w);

      // 1. Workers vs active blockers (Level 2)
      if (currentLevel === 2) {
        for (const b of LEVEL2_BLOCKERS) {
          if (b.type === 'barrier' && !b.active) continue;
          const bRect = getBlockerRect(b);
          if (rectsOverlap(wRect, bRect)) {
            w.colliding = true;
            // Push worker out horizontally along the shorter overlap axis
            const wCenter = wRect.x + wRect.w / 2;
            const bCenter = bRect.x + bRect.w / 2;
            if (wCenter < bCenter) {
              w.x = bRect.x - 15;
            } else {
              w.x = bRect.x + bRect.w + 15;
            }
          }
        }
      }

      // 2. Workers vs restricted areas
      for (const rz of RESTRICTED_ZONES) {
        if (rectsOverlap(getWorkerRect(w), rz)) {
          w.colliding = true;
          const wCenter = w.x;
          const rCenter = rz.x + rz.w / 2;
          w.x = wCenter < rCenter ? rz.x - 15 : rz.x + rz.w + 15;
        }
      }
    }

    // 3. Moving objects vs work zones
    if (currentLevel === 2) {
      const workZones = [ZONES.materialStorage, ZONES.activeConstruction];
      for (const b of LEVEL2_BLOCKERS) {
        if (b.type === 'barrier') continue;
        const bRect = getBlockerRect(b);
        b.inWorkZone = workZones.some((z) => rectsOverlap(bRect, z));
      }
    }
  }

  window.COLLISION_SYSTEM = {
    rectsOverlap,
    getWorkerRect,
    getBlockerRect,
    restrictedZones: RESTRICTED_ZONES,
    resolveWorkerObstacleCollisions,
  };

  function updateBlockers(dt) {
    if (currentLevel !== 2) return;
    for (const b of LEVEL2_BLOCKERS) {
      if (b.type === 'cart' || b.type === 'equipment') {
        b.x += b.dir * b.speed * dt;
        if (b.x >= b.maxX) {
          b.x = b.maxX;
          b.dir = -1;
        } else if (b.x <= b.minX) {
          b.x = b.minX;
          b.dir = 1;
        }
      } else if (b.type === 'barrier') {
        b.cycleTimer = (b.cycleTimer + dt) % b.cycleDuration;
        b.active = b.cycleTimer < 3.5;
      }
    }
  }

  function drawLevel2Blockers() {
    if (currentLevel !== 2) return;

    for (const b of LEVEL2_BLOCKERS) {
      if (b.type === 'cart') {
        // Dashed track line showing predefined path
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(b.minX, b.y + 8);
        ctx.lineTo(b.maxX + b.w, b.y + 8);
        ctx.stroke();
        ctx.setLineDash([]);

        // Supply cart body
        outlinedRect(b.x, b.y - 12, b.w, 16, '#fd7e14', '#2b303a', 2, 3);
        // Brick load on cart
        outlinedRect(b.x + 8, b.y - 22, 24, 10, '#d95d39', '#2b303a', 1.5, 2);
        // Warning beacon
        ctx.fillStyle = Math.sin(performance.now() * 0.012) > 0 ? '#ffe066' : '#ffa94d';
        ctx.beginPath();
        ctx.arc(b.x + b.w - 10, b.y - 15, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Wheels
        ctx.fillStyle = '#2b303a';
        ctx.beginPath();
        ctx.arc(b.x + 12, b.y + 6, 6, 0, Math.PI * 2);
        ctx.arc(b.x + b.w - 12, b.y + 6, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'equipment') {
        // Mini-loader moving across active construction lane
        ctx.save();
        ctx.translate(b.x + b.w / 2, b.y);
        ctx.scale(b.dir, 1);
        outlinedRect(-20, -16, 40, 14, '#fcc419', '#2b303a', 2, 3);
        outlinedRect(-8, -26, 18, 12, '#ffd43b', '#2b303a', 1.6, 2);
        outlinedRect(18, -12, 10, 12, '#495057', '#2b303a', 1.6, 2);
        ctx.fillStyle = '#2b303a';
        ctx.beginPath();
        ctx.arc(-12, 0, 5.5, 0, Math.PI * 2);
        ctx.arc(12, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (b.type === 'barrier' && b.active) {
        // Temporary striped hazard barrier
        outlinedRect(b.x, b.y, b.w, b.h, '#ff922b', '#2b303a', 2, 3);
        ctx.fillStyle = '#ffffff';
        for (let sy = b.y + 6; sy < b.y + b.h - 6; sy += 12) {
          ctx.fillRect(b.x + 2, sy, b.w - 4, 5);
        }
        outlinedRect(b.x - 18, b.y - 16, 50, 13, '#e03131', '#ffffff', 1.2, 3);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('BLOCKED', b.x + 7, b.y - 9.5);
      }
    }
  }

  function updateWorkers(dt) {
    if (gameState !== GAME_STATES.PLAYING) return;
    if (statusBanner.timer > 0) {
      statusBanner.timer = Math.max(0, statusBanner.timer - dt);
    }
    updateTasks(dt);
    updateBlockers(dt);
    updateParticles(dt);
    for (const w of WORKERS) {
      w.animTime += dt;
      if (typeof w.targetX === 'number' && typeof w.targetY === 'number' && !w.arrived) {
        const dx = w.targetX - w.x;
        const dy = w.targetY - w.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 4) {
          w.x = w.targetX;
          w.y = w.targetY;
          w.arrived = true;
          w.state = w.assigned ? 'working' : 'idle';
          if (w.assigned) w.facing = 1;
        } else {
          const step = (w.moveSpeed || 95) * dt;
          const dirX = dx / dist;
          const dirY = dy / dist;
          w.facing = dirX >= 0 ? 1 : -1;

          // Obstacle avoidance / waiting behavior on Level 2
          const nextRect = {
            x: w.x + dirX * Math.max(12, step) - 14,
            y: w.y + dirY * step - 36,
            w: 28,
            h: 40,
          };
          let blocked = false;
          if (currentLevel === 2) {
            for (const b of LEVEL2_BLOCKERS) {
              if (b.type === 'barrier' && !b.active) continue;
              if (rectsOverlap(nextRect, getBlockerRect(b))) {
                blocked = true;
                break;
              }
            }
          }

          if (blocked) {
            // Wait patiently for the obstacle/barrier to clear
            w.state = 'idle';
          } else {
            w.state = 'walking';
            w.x += dirX * Math.min(step, dist);
            w.y += dirY * Math.min(step, dist);
          }
        }
      }
    }
    resolveWorkerObstacleCollisions();
  }

  function drawWorker(w) {
    const t = w.animTime;
    const isWalking = w.state === 'walking';
    const isWorking = w.state === 'working';

    // Animation offsets
    const idleBob = Math.sin(t * 2.8) * 1.3;
    const walkBob = Math.abs(Math.sin(t * 9.5)) * 3;
    const bodyBob = isWalking ? -walkBob : idleBob;
    const legSwing = isWalking ? Math.sin(t * 9.5) * 6 : 0;
    const armSwing = isWalking ? Math.cos(t * 9.5) * 0.65 : isWorking ? -0.9 + Math.sin(t * 14) * 0.85 : Math.sin(t * 2) * 0.08;

    ctx.save();
    ctx.translate(w.x, w.y);

    // Selection ring if this worker is selected
    if (selectedWorkerId === w.id) {
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, 18, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (w.colliding) {
      // Collision warning ring
      ctx.strokeStyle = '#ff6b6b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 17, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flip horizontally based on facing direction for character body
    ctx.save();
    ctx.scale(w.facing, 1);

    // Back leg
    ctx.save();
    ctx.translate(-3, -12 + bodyBob * 0.3);
    ctx.rotate(-legSwing * 0.08);
    outlinedRect(-4, 0, 7, 14, w.pantsColor, '#1d2228', 1.6, 2);
    outlinedRect(-4, 11, 9, 4, '#2b303a', '#1d2228', 1.2, 2);
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(3, -12 + bodyBob * 0.3);
    ctx.rotate(legSwing * 0.08);
    outlinedRect(-3, 0, 7, 14, w.pantsColor, '#1d2228', 1.6, 2);
    outlinedRect(-3, 11, 9, 4, '#2b303a', '#1d2228', 1.2, 2);
    ctx.restore();

    // Torso (shirt + safety vest)
    const torsoY = -30 + bodyBob;
    outlinedRect(-9, torsoY, 18, 19, w.shirtColor, '#1d2228', 1.8, 4);
    outlinedRect(-9, torsoY + 1, 18, 17, w.vestColor, '#1d2228', 1.6, 3);
    // Reflective vest stripes
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-8, torsoY + 10, 16, 3);
    ctx.fillRect(-4, torsoY + 2, 2.5, 14);
    ctx.fillRect(2.5, torsoY + 2, 2.5, 14);

    // Head
    const headY = -41 + bodyBob;
    ctx.fillStyle = w.skinColor;
    ctx.strokeStyle = '#1d2228';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, headY, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eye (with subtle blink during idle)
    const blinking = !isWalking && !isWorking && Math.sin(t * 1.4) > 0.96;
    ctx.fillStyle = '#1d2228';
    if (blinking) {
      ctx.fillRect(2, headY - 1, 4, 1.5);
    } else {
      ctx.beginPath();
      ctx.arc(4, headY - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hard hat
    ctx.fillStyle = w.helmetColor;
    ctx.strokeStyle = '#1d2228';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, headY - 3, 10.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    outlinedRect(-11, headY - 4, 24, 3.5, w.helmetColor, '#1d2228', 1.4, 2);

    // Front arm & optional tool
    ctx.save();
    ctx.translate(4, torsoY + 5);
    ctx.rotate(armSwing);
    outlinedRect(-3, 0, 6, 13, w.shirtColor, '#1d2228', 1.6, 3);
    ctx.fillStyle = w.skinColor;
    ctx.strokeStyle = '#1d2228';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 13, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isWorking) {
      // Hammer in hand
      outlinedRect(-1.5, 11, 3, 12, '#8d5b34', '#1d2228', 1.2, 1);
      outlinedRect(-5, 21, 10, 5, '#868e96', '#1d2228', 1.4, 1);
    }
    ctx.restore();

    // Working sparks effect on downward swing
    if (isWorking && Math.sin(t * 14) > 0.65) {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, torsoY + 12);
      ctx.lineTo(25, torsoY + 7);
      ctx.moveTo(21, torsoY + 14);
      ctx.lineTo(27, torsoY + 14);
      ctx.moveTo(20, torsoY + 16);
      ctx.lineTo(24, torsoY + 21);
      ctx.stroke();
    }

    ctx.restore(); // end facing flip

    // Name tag + Assigned/Unassigned state pill (unflipped)
    const pillColor = w.assigned ? '#2b8a3e' : '#495057';
    const stateText = w.assigned ? w.state.toUpperCase() : 'UNASSIGNED';
    const pillW = Math.max(46, stateText.length * 5.2 + 12);
    outlinedRect(-pillW / 2, -68 + bodyBob, pillW, 13, pillColor, '#ffffff', 1.2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stateText, 0, -61.5 + bodyBob);

    // Worker name below pill
    ctx.fillStyle = '#1e242b';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText(w.name, 0, -52 + bodyBob);

    ctx.restore();
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, '0')}`;
  }

  function drawHUD() {
    ctx.fillStyle = '#1e242b';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, HUD_HEIGHT);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(0, HUD_HEIGHT - 3, LOGICAL_WIDTH, 3);

    // Brand / Level badge
    outlinedRect(12, 11, 148, 38, '#2b333d', '#ffd43b', 2, 8);
    ctx.fillStyle = '#adb5bd';
    ctx.font = 'bold 8.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONSTRUCTION SITE', 22, 22);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`LEVEL ${currentLevel}`, 22, 38);

    const availableWorkers = WORKERS.filter((w) => !w.assigned).length;
    const completedCount = TASKS.filter((t) => t.status === 'completed').length;
    const pendingCount = TASKS.filter((t) => t.status === 'pending').length;
    const timeText = levelTimer === null ? 'NO LIMIT' : formatTime(levelTimer);
    const timeColor =
      levelTimer === null
        ? '#8ce99a'
        : levelTimer <= 20
        ? '#ff6b6b'
        : levelTimer <= 45
        ? '#ffa94d'
        : '#74c0fc';

    const stats = [
      { label: 'SCORE', value: `${score}`, color: '#ffe066', w: 112 },
      { label: 'TIME LEFT', value: timeText, color: timeColor, w: 116 },
      { label: 'COMPLETED', value: `${completedCount}/${TASKS.length}`, color: '#8ce99a', w: 120 },
      { label: 'PENDING', value: `${pendingCount}`, color: '#ffa94d', w: 104 },
      { label: 'AVAIL. CREW', value: `${availableWorkers}/${WORKERS.length}`, color: '#74c0fc', w: 122 },
      { label: 'MATERIALS', value: `${getTotalRemaining()}`, color: '#ffd43b', w: 118 },
    ];

    let sx = 172;
    for (const s of stats) {
      outlinedRect(sx, 11, s.w, 38, '#2b333d', s.color, 1.6, 8);
      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 8.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(s.label, sx + 10, 22);
      ctx.fillStyle = s.color;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(s.value, sx + 10, 38);

      // Visual countdown progress bar inside TIME LEFT pill when timed
      if (s.label === 'TIME LEFT' && levelTimer !== null && LEVEL_CONFIGS[currentLevel]?.timeLimit) {
        const ratio = Math.max(0, Math.min(1, levelTimer / LEVEL_CONFIGS[currentLevel].timeLimit));
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(sx + 6, 44, s.w - 12, 3);
        ctx.fillStyle = s.color;
        ctx.fillRect(sx + 6, 44, (s.w - 12) * ratio, 3);
      }

      sx += s.w + 10;
    }

    // Clickable Pause button in top-right HUD corner
    if (gameState === GAME_STATES.PLAYING) {
      outlinedRect(912, 11, 36, 38, '#2b333d', '#ffd43b', 1.8, 8);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(923, 21, 5, 18);
      ctx.fillRect(932, 21, 5, 18);
    }

    // Compact Material Inventory Strip (Available / Used / Remaining — clickable to select)
    MATERIAL_KEYS.forEach((key, idx) => {
      const def = MATERIAL_DEFS[key];
      const item = inventory[key];
      const x = MATERIAL_STRIP.startX + idx * (MATERIAL_STRIP.chipW + MATERIAL_STRIP.gap);
      const isSelected = selectedMaterialKey === key;
      const borderColor = isSelected ? '#ffd43b' : item.remaining <= 0 ? '#ff6b6b' : def.color;
      outlinedRect(
        x,
        MATERIAL_STRIP.y,
        MATERIAL_STRIP.chipW,
        MATERIAL_STRIP.chipH,
        isSelected ? 'rgba(52, 58, 64, 0.96)' : 'rgba(30, 36, 43, 0.86)',
        borderColor,
        isSelected ? 2.6 : 1.6,
        6
      );
      // Color dot
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(x + 13, MATERIAL_STRIP.y + 14, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Name + counts
      ctx.fillStyle = '#f8f9fa';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.name, x + 24, MATERIAL_STRIP.y + 14);
      ctx.fillStyle = item.remaining <= 0 ? '#ff6b6b' : '#ffe066';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`R:${item.remaining} U:${item.used} A:${item.available}`, x + MATERIAL_STRIP.chipW - 9, MATERIAL_STRIP.y + 14);
    });

    // Compact Task Progress Panel (upper-left)
    const panelX = TASK_PANEL.x;
    const panelY = TASK_PANEL.y;
    const panelW = TASK_PANEL.w;
    const rowH = TASK_PANEL.rowH;
    const panelH = TASK_PANEL.headerH + TASKS.length * rowH;
    outlinedRect(panelX, panelY, panelW, panelH, 'rgba(30, 36, 43, 0.84)', '#495057', 1.6, 8);
    ctx.fillStyle = '#ffd43b';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CONSTRUCTION TASKS', panelX + 10, panelY + 12);

    TASKS.forEach((task, i) => {
      const ry = panelY + TASK_PANEL.headerH + i * rowH;
      const isSelected = selectedTaskId === task.id;
      const isCompleted = task.status === 'completed';
      const isLocked = !isCompleted && !areDependenciesMet(task);
      const isPaused = task.status === 'in_progress' && task.assignedWorkerIds.length < task.requiredWorkers;

      if (isCompleted) {
        ctx.fillStyle = 'rgba(81, 207, 102, 0.16)';
        roundRect(panelX + 4, ry + 1, panelW - 8, rowH - 2, 5);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#ffd43b' : '#2b8a3e';
        ctx.lineWidth = isSelected ? 1.6 : 1.1;
        ctx.stroke();
      } else if (isLocked) {
        ctx.fillStyle = 'rgba(134, 142, 150, 0.14)';
        roundRect(panelX + 4, ry + 1, panelW - 8, rowH - 2, 5);
        ctx.fill();
      } else if (isSelected) {
        ctx.fillStyle = 'rgba(255, 212, 59, 0.16)';
        roundRect(panelX + 4, ry + 1, panelW - 8, rowH - 2, 5);
        ctx.fill();
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      const statusColor = isCompleted
        ? '#51cf66'
        : isLocked
        ? '#868e96'
        : isPaused
        ? '#ffd43b'
        : task.status === 'in_progress'
        ? '#ffa94d'
        : '#adb5bd';
      const reqMat = Object.entries(task.requiredMaterials)
        .map(([k, v]) => `${v}${MATERIAL_DEFS[k].icon}`)
        .join(' ');

      ctx.fillStyle = isCompleted ? '#b2f2bb' : isLocked ? '#868e96' : '#f8f9fa';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isCompleted ? `✓ ${task.name}` : isLocked ? `🔒 ${task.name}` : task.name, panelX + 10, ry + 8);

      ctx.fillStyle = statusColor;
      ctx.font = 'bold 8.5px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        `${task.assignedWorkerIds.length}/${task.requiredWorkers}W · ${reqMat} · ${task.duration}s`,
        panelX + panelW - 10,
        ry + 8
      );

      // Progress bar
      const barX = panelX + 10;
      const barY = ry + 18;
      const barW = panelW - 62;
      outlinedRect(barX, barY, barW, 10, '#181d23', isCompleted ? '#2b8a3e' : '#495057', 1, 3);
      if (task.progress > 0) {
        ctx.fillStyle = statusColor;
        roundRect(barX + 1, barY + 1, Math.max(4, ((barW - 2) * task.progress) / 100), 8, 2);
        ctx.fill();
      }
      ctx.fillStyle = statusColor;
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(
        isCompleted ? 'DONE' : isPaused ? 'PAUSED' : `${task.progress}%`,
        panelX + panelW - 10,
        barY + 5
      );
    });

    // Interactive tutorial banner (disappears step-by-step after each relevant action)
    if (gameState === GAME_STATES.PLAYING && statusBanner.timer <= 0) {
      const hint = getActiveTutorialMessage();
      if (hint) {
        const bw = Math.min(LOGICAL_WIDTH - 40, Math.max(320, hint.length * 6.5 + 28));
        const bx = (LOGICAL_WIDTH - bw) / 2;
        const by = HUD_HEIGHT + 44;
        outlinedRect(bx, by, bw, 24, 'rgba(24, 29, 35, 0.9)', '#74c0fc', 1.6, 6);
        ctx.fillStyle = '#e7f5ff';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hint, LOGICAL_WIDTH / 2, by + 12);
      }
    }

    // Status notification banner (for started or blocked tasks)
    if (statusBanner.timer > 0 && statusBanner.text) {
      const bw = Math.min(LOGICAL_WIDTH - 40, Math.max(260, statusBanner.text.length * 6.8 + 28));
      const bx = (LOGICAL_WIDTH - bw) / 2;
      const by = HUD_HEIGHT + 44;
      outlinedRect(bx, by, bw, 26, 'rgba(24, 29, 35, 0.92)', statusBanner.color, 2, 6);
      ctx.fillStyle = statusBanner.color;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusBanner.text, LOGICAL_WIDTH / 2, by + 13);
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
    drawLevel2Blockers();

    // Draw workers sorted by Y position for depth
    const sorted = [...WORKERS].sort((a, b) => a.y - b.y);
    for (const w of sorted) {
      drawWorker(w);
    }

    drawParticles();
    drawHUD();
    drawStateOverlay();
  }

  function drawStateOverlay() {
    overlayButtons = [];
    if (gameState === GAME_STATES.PLAYING) return;

    // Dim backdrop
    ctx.fillStyle = 'rgba(18, 22, 28, 0.72)';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const cardW = 460;
    const cardH = 260;
    const cx = (LOGICAL_WIDTH - cardW) / 2;
    const cy = (LOGICAL_HEIGHT - cardH) / 2;
    let accent = '#ffd43b';
    let title = '';
    let subtitle = '';
    let buttons = [];

    if (gameState === GAME_STATES.MAIN_MENU) {
      const mW = 540;
      const mH = showInstructions ? 380 : 320;
      const mx = (LOGICAL_WIDTH - mW) / 2;
      const my = (LOGICAL_HEIGHT - mH) / 2;

      outlinedRect(mx, my, mW, mH, '#1e242b', '#ffd43b', 3, 14);
      // Hazard stripe accent bar at top of card
      ctx.save();
      roundRect(mx + 4, my + 4, mW - 8, 12, 6);
      ctx.clip();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(mx, my, mW, 18);
      ctx.fillStyle = '#2b303a';
      for (let hx = mx - 16; hx < mx + mW + 16; hx += 24) {
        ctx.beginPath();
        ctx.moveTo(hx, my + 4);
        ctx.lineTo(hx + 12, my + 4);
        ctx.lineTo(hx + 4, my + 18);
        ctx.lineTo(hx - 8, my + 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#ffd43b';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CONSTRUCTION SITE', LOGICAL_WIDTH / 2, my + 56);

      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('2D RESOURCE & CREW MANAGEMENT SIMULATION', LOGICAL_WIDTH / 2, my + 82);

      // Level selector row
      const lvlBtn = (label, lvl, x) => {
        const active = currentLevel === lvl;
        outlinedRect(x, my + 104, 150, 34, active ? '#1971c2' : '#2b333d', active ? '#74c0fc' : '#495057', 2, 7);
        ctx.fillStyle = active ? '#ffffff' : '#ced4da';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText(label, x + 75, my + 121);
        overlayButtons.push({
          x,
          y: my + 104,
          w: 150,
          h: 34,
          onClick: () => {
            loadLevel(lvl);
            SFX.assign();
          },
        });
      };
      lvlBtn('LEVEL 1 (EASY)', 1, LOGICAL_WIDTH / 2 - 158);
      lvlBtn('LEVEL 2 (HARD)', 2, LOGICAL_WIDTH / 2 + 8);

      // Start Game button
      const sX = LOGICAL_WIDTH / 2 - 110;
      const sY = my + 150;
      outlinedRect(sX, sY, 220, 42, '#2b8a3e', '#8ce99a', 2.2, 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('START GAME', LOGICAL_WIDTH / 2, sY + 21);
      overlayButtons.push({
        x: sX,
        y: sY,
        w: 220,
        h: 42,
        onClick: () => {
          loadLevel(currentLevel);
          setGameState(GAME_STATES.LEVEL_INTRO);
        },
      });

      // Secondary row: Instructions | Sound Toggle | Restart
      const secBtns = [
        {
          label: showInstructions ? 'HIDE HELP' : 'INSTRUCTIONS',
          color: '#364fc7',
          onClick: () => {
            showInstructions = !showInstructions;
          },
        },
        {
          label: soundEnabled ? 'SOUND: ON' : 'SOUND: OFF',
          color: soundEnabled ? '#2b8a3e' : '#862e9c',
          onClick: () => {
            soundEnabled = !soundEnabled;
            if (soundEnabled) SFX.allocate();
          },
        },
        {
          label: 'RESTART',
          color: '#d97706',
          onClick: () => {
            resetLevel();
            SFX.assign();
          },
        },
      ];
      const sw = 136;
      const sg = 12;
      let sx = LOGICAL_WIDTH / 2 - (3 * sw + 2 * sg) / 2;
      const sy = my + 206;
      for (const b of secBtns) {
        outlinedRect(sx, sy, sw, 34, b.color, '#ffffff', 1.6, 7);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText(b.label, sx + sw / 2, sy + 17);
        overlayButtons.push({ x: sx, y: sy, w: sw, h: 34, onClick: b.onClick });
        sx += sw + sg;
      }

      if (showInstructions) {
        outlinedRect(mx + 28, my + 254, mW - 56, 102, '#14181d', '#495057', 1.5, 8);
        ctx.fillStyle = '#ffe066';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText('HOW TO PLAY', LOGICAL_WIDTH / 2, my + 272);
        ctx.fillStyle = '#dee2e6';
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText('1. Click a worker in the blue Waiting Area, then click a task to assign.', LOGICAL_WIDTH / 2, my + 294);
        ctx.fillText('2. Click a material chip at the top, then click a task to allocate.', LOGICAL_WIDTH / 2, my + 314);
        ctx.fillText('3. Right-click a worker to unassign. Press P or ESC to pause.', LOGICAL_WIDTH / 2, my + 334);
      } else {
        ctx.fillStyle = '#868e96';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText('Press Enter or click START GAME to begin your shift', LOGICAL_WIDTH / 2, my + 278);
      }
      return;
    } else if (gameState === GAME_STATES.LEVEL_INTRO) {
      const cfg = LEVEL_CONFIGS[currentLevel];
      accent = currentLevel === 1 ? '#74c0fc' : '#ffa94d';
      title = cfg.title;
      subtitle = cfg.subtitle;
      buttons = [
        {
          label: 'BEGIN SHIFT',
          color: '#1971c2',
          onClick: () => setGameState(GAME_STATES.PLAYING),
        },
        {
          label: 'MAIN MENU',
          color: '#495057',
          onClick: () => setGameState(GAME_STATES.MAIN_MENU),
        },
      ];
    } else if (gameState === GAME_STATES.PAUSED) {
      accent = '#ffd43b';
      title = 'PAUSED';
      subtitle = 'Press P or ESC to resume your construction shift.';
      buttons = [
        {
          label: 'RESUME',
          color: '#2b8a3e',
          onClick: () => setGameState(GAME_STATES.PLAYING),
        },
        {
          label: 'RESTART',
          color: '#d97706',
          onClick: () => {
            resetLevel();
            setGameState(GAME_STATES.LEVEL_INTRO);
          },
        },
        {
          label: 'MAIN MENU',
          color: '#495057',
          onClick: () => setGameState(GAME_STATES.MAIN_MENU),
        },
      ];
    } else if (gameState === GAME_STATES.LEVEL_COMPLETED) {
      const vW = 540;
      const vH = 310;
      const vx = (LOGICAL_WIDTH - vW) / 2;
      const vy = (LOGICAL_HEIGHT - vH) / 2;
      const perf = calculatePerformanceScore();
      const done = TASKS.filter((t) => t.status === 'completed').length;

      outlinedRect(vx, vy, vW, vH, '#1e242b', '#51cf66', 3, 14);
      ctx.fillStyle = '#51cf66';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`LEVEL ${currentLevel} COMPLETED!`, LOGICAL_WIDTH / 2, vy + 46);

      // Stats pills inside victory card
      outlinedRect(vx + 28, vy + 76, 150, 56, '#2b333d', '#ffe066', 1.8, 8);
      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillText('FINAL SCORE', vx + 103, vy + 94);
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`${perf.total}`, vx + 103, vy + 116);

      outlinedRect(vx + 195, vy + 76, 150, 56, '#2b333d', '#8ce99a', 1.8, 8);
      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillText('TASKS COMPLETED', vx + 270, vy + 94);
      ctx.fillStyle = '#8ce99a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`${done} / ${TASKS.length}`, vx + 270, vy + 116);

      outlinedRect(vx + 362, vy + 76, 150, 56, '#2b333d', '#74c0fc', 1.8, 8);
      ctx.fillStyle = '#adb5bd';
      ctx.font = 'bold 9.5px system-ui, sans-serif';
      ctx.fillText('EFFICIENCY RATING', vx + 437, vy + 94);
      ctx.fillStyle = '#74c0fc';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`GRADE ${perf.grade}`, vx + 437, vy + 116);

      ctx.fillStyle = '#dee2e6';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(perf.feedback, LOGICAL_WIDTH / 2, vy + 158);
      ctx.fillStyle = '#adb5bd';
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText(
        `Obj +${perf.objectivesBonus}  ·  Crew +${perf.workerBonus}  ·  Mat +${perf.materialBonus}  ·  No-Waste +${perf.noWasteBonus}` +
          (perf.timeBonus > 0 ? `  ·  Time +${perf.timeBonus}` : ''),
        LOGICAL_WIDTH / 2,
        vy + 182
      );

      const vBtns = [];
      if (LEVEL_CONFIGS[currentLevel + 1]) {
        vBtns.push({
          label: `NEXT: LEVEL ${currentLevel + 1}`,
          color: '#1971c2',
          onClick: () => {
            loadLevel(currentLevel + 1);
            setGameState(GAME_STATES.LEVEL_INTRO);
          },
        });
      }
      vBtns.push(
        {
          label: 'REPLAY LEVEL',
          color: '#2b8a3e',
          onClick: () => {
            resetLevel();
            setGameState(GAME_STATES.LEVEL_INTRO);
          },
        },
        {
          label: 'MAIN MENU',
          color: '#495057',
          onClick: () => setGameState(GAME_STATES.MAIN_MENU),
        }
      );

      const bw = 148;
      const bg = 14;
      let bx = (LOGICAL_WIDTH - (vBtns.length * bw + (vBtns.length - 1) * bg)) / 2;
      const by = vy + 228;
      for (const b of vBtns) {
        outlinedRect(bx, by, bw, 42, b.color, '#ffffff', 2, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12.5px system-ui, sans-serif';
        ctx.fillText(b.label, bx + bw / 2, by + 21);
        overlayButtons.push({ x: bx, y: by, w: bw, h: 42, onClick: b.onClick });
        bx += bw + bg;
      }
      return;
    } else if (gameState === GAME_STATES.GAME_OVER) {
      const fW = 500;
      const fH = 300;
      const fx = (LOGICAL_WIDTH - fW) / 2;
      const fy = (LOGICAL_HEIGHT - fH) / 2;
      const incomplete = TASKS.filter((t) => t.status !== 'completed');

      outlinedRect(fx, fy, fW, fH, '#1e242b', '#ff6b6b', 3, 14);
      ctx.fillStyle = '#ff6b6b';
      ctx.font = 'bold 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LEVEL FAILED', LOGICAL_WIDTH / 2, fy + 48);

      ctx.fillStyle = '#ffc9c9';
      ctx.font = 'bold 12.5px system-ui, sans-serif';
      ctx.fillText('Reason: Time limit expired before all tasks were finished.', LOGICAL_WIDTH / 2, fy + 82);

      // Incomplete tasks box
      outlinedRect(fx + 40, fy + 104, fW - 80, 108, '#14181d', '#495057', 1.5, 8);
      ctx.fillStyle = '#ffa94d';
      ctx.font = 'bold 10.5px system-ui, sans-serif';
      ctx.fillText(`INCOMPLETE TASKS (${incomplete.length}/${TASKS.length})`, LOGICAL_WIDTH / 2, fy + 122);
      ctx.fillStyle = '#dee2e6';
      ctx.font = '11px system-ui, sans-serif';
      incomplete.slice(0, 4).forEach((t, i) => {
        ctx.fillText(`✗  ${t.name} (${t.progress}%)`, LOGICAL_WIDTH / 2, fy + 144 + i * 18);
      });

      const fBtns = [
        {
          label: 'RESTART LEVEL',
          color: '#e03131',
          onClick: () => {
            resetLevel();
            setGameState(GAME_STATES.LEVEL_INTRO);
          },
        },
        {
          label: 'MAIN MENU',
          color: '#495057',
          onClick: () => setGameState(GAME_STATES.MAIN_MENU),
        },
      ];
      const bw = 160;
      const bg = 16;
      let bx = (LOGICAL_WIDTH - (fBtns.length * bw + bg)) / 2;
      const by = fy + 232;
      for (const b of fBtns) {
        outlinedRect(bx, by, bw, 42, b.color, '#ffffff', 2, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(b.label, bx + bw / 2, by + 21);
        overlayButtons.push({ x: bx, y: by, w: bw, h: 42, onClick: b.onClick });
        bx += bw + bg;
      }
      return;
    }

    outlinedRect(cx, cy, cardW, cardH, '#1e242b', accent, 3, 14);
    ctx.fillStyle = accent;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, LOGICAL_WIDTH / 2, cy + 68);

    ctx.fillStyle = '#dee2e6';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(subtitle, LOGICAL_WIDTH / 2, cy + 114);

    // Draw buttons horizontally centered
    const btnH = 40;
    const gap = 14;
    const btnW = buttons.length === 3 ? 124 : 156;
    const totalW = buttons.length * btnW + (buttons.length - 1) * gap;
    let bx = (LOGICAL_WIDTH - totalW) / 2;
    const by = cy + 168;

    for (const b of buttons) {
      outlinedRect(bx, by, btnW, btnH, b.color, '#ffffff', 2, 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(b.label, bx + btnW / 2, by + btnH / 2);
      overlayButtons.push({ x: bx, y: by, w: btnW, h: btnH, onClick: b.onClick });
      bx += btnW + gap;
    }
  }

  let lastTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    updateWorkers(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  function handleCanvasMouseMove(event) {
    const pt = getLogicalPoint(event);
    let hovering = false;

    if (gameState !== GAME_STATES.PLAYING) {
      hovering = overlayButtons.some(
        (b) => pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h
      );
    } else {
      // HUD pause button
      if (pt.x >= 912 && pt.x <= 948 && pt.y >= 11 && pt.y <= 49) {
        hovering = true;
      }
      // Material chips
      if (!hovering && pt.y >= MATERIAL_STRIP.y && pt.y <= MATERIAL_STRIP.y + MATERIAL_STRIP.chipH) {
        for (let i = 0; i < MATERIAL_KEYS.length; i++) {
          const x = MATERIAL_STRIP.startX + i * (MATERIAL_STRIP.chipW + MATERIAL_STRIP.gap);
          if (pt.x >= x && pt.x <= x + MATERIAL_STRIP.chipW) {
            hovering = true;
            break;
          }
        }
      }
      // Task rows
      if (!hovering && pt.x >= TASK_PANEL.x && pt.x <= TASK_PANEL.x + TASK_PANEL.w) {
        const panelBottom = TASK_PANEL.y + TASK_PANEL.headerH + TASKS.length * TASK_PANEL.rowH;
        if (pt.y >= TASK_PANEL.y + TASK_PANEL.headerH && pt.y <= panelBottom) {
          hovering = true;
        }
      }
      // Workers
      if (!hovering) {
        hovering = WORKERS.some(
          (w) => pt.x >= w.x - 20 && pt.x <= w.x + 20 && pt.y >= w.y - 68 && pt.y <= w.y + 12
        );
      }
    }

    canvas.style.cursor = hovering ? 'pointer' : 'default';
  }

  canvas.addEventListener('click', handleCanvasClick);
  canvas.addEventListener('mousemove', handleCanvasMouseMove);
  canvas.addEventListener('contextmenu', handleCanvasContextMenu);
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('keydown', preventScrollKeys, { passive: false });

  resizeCanvas();
  requestAnimationFrame(gameLoop);
})();
