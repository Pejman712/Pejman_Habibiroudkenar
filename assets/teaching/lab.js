(function () {
  'use strict';
  const engine = window.LidarEngine;
  const canvas = document.getElementById('lidar-canvas');
  const context = canvas.getContext('2d');
  const status = document.getElementById('lab-status');
  const form = document.querySelector('.lab-controls');
  if (!engine || !context) {
    form.hidden = false;
    status.textContent = 'Interactive rendering is unavailable. The static diagram shows an example scan.';
    form.querySelectorAll('input,button').forEach(element => { element.disabled = true; });
    return;
  }
  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  canvas.hidden = false;
  document.getElementById('lab-fallback').hidden = true;
  document.getElementById('canvas-help').hidden = false;
  const state = { x: 3, y: 4, count: 120, noise: 0.04, seed: 41, rays: true };
  const inputs = {
    count: document.getElementById('ray-count'), noise: document.getElementById('sensor-noise'),
    x: document.getElementById('robot-x'), y: document.getElementById('robot-y'),
    rays: document.getElementById('show-rays')
  };
  const outputs = { count: document.getElementById('ray-output'), noise: document.getElementById('noise-output'),
    x: document.getElementById('x-output'), y: document.getElementById('y-output') };
  const LOGICAL_WIDTH = 960, LOGICAL_HEIGHT = 640, SCALE = 71;
  const OFFSET_X = (LOGICAL_WIDTH - 12 * SCALE) / 2, OFFSET_Y = (LOGICAL_HEIGHT - 8 * SCALE) / 2;
  function point(x, y) { return [OFFSET_X + x * SCALE, LOGICAL_HEIGHT - OFFSET_Y - y * SCALE]; }
  function line(a, b) { context.beginPath(); context.moveTo(...a); context.lineTo(...b); context.stroke(); }
  function circle(x, y, radius, fill) {
    context.beginPath(); context.arc(x, y, radius, 0, Math.PI * 2); context.fillStyle = fill; context.fill();
  }
  function syncControls() {
    for (const key of ['count', 'noise', 'x', 'y']) inputs[key].value = state[key];
    inputs.rays.checked = state.rays;
    outputs.count.value = String(state.count);
    outputs.noise.value = state.noise.toFixed(2) + ' m';
    outputs.x.value = state.x.toFixed(1) + ' m';
    outputs.y.value = state.y.toFixed(1) + ' m';
    inputs.count.setAttribute('aria-valuetext', state.count + ' measurements per scan');
    inputs.noise.setAttribute('aria-valuetext', 'Up to ' + state.noise.toFixed(2) + ' metres of range error');
    inputs.x.setAttribute('aria-valuetext', state.x.toFixed(1) + ' metres');
    inputs.y.setAttribute('aria-valuetext', state.y.toFixed(1) + ' metres');
  }

  function render() {
    const samples = engine.scan(state);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== LOGICAL_WIDTH * dpr) {
      canvas.width = LOGICAL_WIDTH * dpr;
      canvas.height = LOGICAL_HEIGHT * dpr;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    context.fillStyle = '#0d1513'; context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    context.lineWidth = 1; context.strokeStyle = '#20342b';
    for (let x = 0; x <= 12; x++) line(point(x, 0), point(x, 8));
    for (let y = 0; y <= 8; y++) line(point(0, y), point(12, y));
    context.fillStyle = '#8fa89b'; context.font = '14px Consolas, monospace'; context.textAlign = 'center';
    for (let x = 0; x <= 12; x += 2) { const p = point(x, 0); context.fillText(String(x), p[0], p[1] + 21); }
    for (let y = 2; y <= 8; y += 2) { const p = point(0, y); context.fillText(String(y), p[0] - 22, p[1] + 5); }
    for (const obstacle of engine.OBSTACLES) {
      const p = point(obstacle.x, obstacle.y + obstacle.height);
      context.fillStyle = '#283b32'; context.fillRect(p[0], p[1], obstacle.width * SCALE, obstacle.height * SCALE);
    }
    context.lineWidth = 2; context.strokeStyle = '#81988b';
    engine.SEGMENTS.forEach(s => line(point(s[0], s[1]), point(s[2], s[3])));
    if (state.rays) {
      context.lineWidth = 1; context.strokeStyle = 'rgba(141,228,206,0.12)';
      samples.forEach(s => line(point(state.x, state.y), point(s.x, s.y)));
    }
    samples.forEach(s => { const p = point(s.x, s.y); circle(p[0], p[1], 2.8, '#8de4ce'); });
    const robot = point(state.x, state.y);
    circle(robot[0], robot[1], 22, 'rgba(141,228,206,0.12)');
    circle(robot[0], robot[1], engine.ROBOT_RADIUS * SCALE, '#effaf5');
    circle(robot[0], robot[1], 5, '#183a2c');
    context.strokeStyle = '#183a2c'; context.lineWidth = 2;
    line([robot[0] + 5, robot[1]], [robot[0] + 16, robot[1]]);
    const mae = samples.reduce((sum, s) => sum + Math.abs(s.error), 0) / samples.length;
    document.getElementById('return-count').textContent = samples.length;
    document.getElementById('noise-readout').textContent = mae.toFixed(3) + ' m';
    document.getElementById('coverage-readout').textContent = (360 / state.count).toFixed(1) + '°';
    document.getElementById('pose-label').textContent = 'Robot: x ' + state.x.toFixed(1) + ' m / y ' + state.y.toFixed(1) + ' m';
    canvas.setAttribute('aria-label', 'Simulated LiDAR scan: ' + samples.length + ' measurements; mean absolute range error ' + mae.toFixed(3) + ' metres. Robot at x ' + state.x.toFixed(1) + ', y ' + state.y.toFixed(1) + ' metres. Three obstacles cause occlusion. Use the labelled controls to explore.');
    syncControls();
  }

  function move(x, y) {
    if (!engine.isFree(x, y)) {
      status.textContent = 'That position overlaps a wall or obstacle. The robot stays at its last free position.';
      syncControls();
      return false;
    }
    state.x = x; state.y = y;
    status.textContent = 'Robot moved to x ' + x.toFixed(1) + ' m, y ' + y.toFixed(1) + ' m. Notice which surfaces are now visible.';
    render();
    return true;
  }
  inputs.count.addEventListener('input', () => {
    state.count = Number(inputs.count.value);
    status.textContent = 'Sampling changed. More measurements reduce angular gaps; individual returns remain noisy.';
    render();
  });
  inputs.noise.addEventListener('input', () => {
    state.noise = Number(inputs.noise.value);
    status.textContent = state.noise === 0 ? 'Ideal ranges: every return lies on the first surface hit.' : 'Range noise changed. Look at the spread of measured points around the surfaces.';
    render();
  });
  for (const key of ['x', 'y']) inputs[key].addEventListener('input', () => move(key === 'x' ? Number(inputs.x.value) : state.x, key === 'y' ? Number(inputs.y.value) : state.y));
  inputs.rays.addEventListener('change', () => {
    state.rays = inputs.rays.checked;
    status.textContent = state.rays ? 'Measurement rays are visible.' : 'Rays are hidden. The measured points show the scan outline.';
    render();
  });
  canvas.addEventListener('click', event => {
    const bounds = canvas.getBoundingClientRect();
    const pixelX = (event.clientX - bounds.left) / bounds.width * LOGICAL_WIDTH;
    const pixelY = (event.clientY - bounds.top) / bounds.height * LOGICAL_HEIGHT;
    const x = Math.round(((pixelX - OFFSET_X) / SCALE) * 10) / 10;
    const y = Math.round(((LOGICAL_HEIGHT - OFFSET_Y - pixelY) / SCALE) * 10) / 10;
    if (x < 0.4 || x > 11.6 || y < 0.4 || y > 7.6) {
      status.textContent = 'Choose a position inside the room, away from its walls.';
      return;
    }
    move(x, y);
  });
  document.getElementById('new-scan').addEventListener('click', () => {
    state.seed++;
    status.textContent = state.noise === 0 ? 'New ideal scan. With no noise and the same pose, the returns are unchanged.' : 'New noisy scan from the same pose. Compare the individual returns with the previous scan.';
    render();
  });
  document.getElementById('reset-lab').addEventListener('click', () => {
    Object.assign(state, { x: 3, y: 4, count: 120, noise: 0.04, seed: 41, rays: true });
    status.textContent = 'Reset to the initial position, 120 measurements and 0.04 m noise.';
    render();
  });
  render();
})();
