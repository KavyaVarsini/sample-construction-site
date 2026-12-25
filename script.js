(() => {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('Game canvas element not found.');
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('Unable to initialize 2D rendering context.');
    return;
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = '#87ceeb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground
    ctx.fillStyle = '#6b5344';
    ctx.fillRect(0, canvas.height - 80, canvas.width, 80);

    // Title placeholder
    ctx.fillStyle = '#1e242b';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Construction Site', canvas.width / 2, canvas.height / 2);
  }

  window.addEventListener('DOMContentLoaded', render);
})();
