/* A small, dependency-free 2D LiDAR teaching model.
 * Distances are in metres. This is synthetic data, not a SLAM implementation.
 * The pose is known; obstacles are opaque; each ray produces one range return.
 * Noise is uniform in [-amplitude, amplitude], not Gaussian standard deviation.
 */
(function (root) {
  'use strict';
  const WIDTH = 12;
  const HEIGHT = 8;
  const ROBOT_RADIUS = 0.22;
  const OBSTACLES = Object.freeze([
    Object.freeze({ x: 5.2, y: 1.2, width: 1.5, height: 1.8 }),
    Object.freeze({ x: 7.9, y: 4.2, width: 2.2, height: 1.7 }),
    Object.freeze({ x: 2.0, y: 6.0, width: 1.6, height: 0.7 })
  ]);
  function rectangleSegments(x, y, width, height) {
    return [
      [x, y, x + width, y], [x + width, y, x + width, y + height],
      [x + width, y + height, x, y + height], [x, y + height, x, y]
    ];
  }
  const SEGMENTS = Object.freeze([
    ...rectangleSegments(0, 0, WIDTH, HEIGHT),
    ...OBSTACLES.flatMap(b => rectangleSegments(b.x, b.y, b.width, b.height))
  ].map(Object.freeze));

  // Intersection: origin + t * direction = segmentStart + u * segmentVector.
  // Only t >= 0 and 0 <= u <= 1 are valid intersections.
  function rayIntersection(x, y, dx, dy, segment) {
    const [ax, ay, bx, by] = segment;
    const sx = bx - ax, sy = by - ay;
    const denominator = dx * sy - dy * sx;
    if (Math.abs(denominator) < 1e-10) return Infinity;
    const qx = ax - x, qy = ay - y;
    const t = (qx * sy - qy * sx) / denominator;
    const u = (qx * dy - qy * dx) / denominator;
    return t >= 0 && u >= -1e-10 && u <= 1 + 1e-10 ? t : Infinity;
  }

  function isFree(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (x < ROBOT_RADIUS || y < ROBOT_RADIUS || x > WIDTH - ROBOT_RADIUS || y > HEIGHT - ROBOT_RADIUS) return false;
    return OBSTACLES.every(b => {
      const closestX = Math.max(b.x, Math.min(x, b.x + b.width));
      const closestY = Math.max(b.y, Math.min(y, b.y + b.height));
      return Math.hypot(x - closestX, y - closestY) > ROBOT_RADIUS;
    });
  }

  function randomGenerator(seed) {
    let value = seed >>> 0;
    return function () {
      value += 0x6D2B79F5;
      let n = value;
      n = Math.imul(n ^ n >>> 15, n | 1);
      n ^= n + Math.imul(n ^ n >>> 7, n | 61);
      return ((n ^ n >>> 14) >>> 0) / 4294967296;
    };
  }

  function scan({ x = 3, y = 4, count = 120, noise = 0.04, seed = 41 } = {}) {
    if (!isFree(x, y)) throw new RangeError('Robot must be in free space.');
    if (!Number.isInteger(count) || count < 1 || count > 4096) throw new RangeError('Invalid measurement count.');
    if (!Number.isFinite(noise) || noise < 0 || noise > 1) throw new RangeError('Invalid range noise.');
    const random = randomGenerator(seed);
    return Array.from({ length: count }, (_, i) => {
      const angle = 2 * Math.PI * i / count;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const distance = Math.min(...SEGMENTS.map(s => rayIntersection(x, y, dx, dy, s)));
      const error = (random() * 2 - 1) * noise;
      const measured = Math.max(0, distance + error);
      return { angle, distance, measured, error: measured - distance,
        x: x + measured * dx, y: y + measured * dy,
        trueX: x + distance * dx, trueY: y + distance * dy };
    });
  }

  root.LidarEngine = Object.freeze({ WIDTH, HEIGHT, ROBOT_RADIUS, OBSTACLES, SEGMENTS, isFree, rayIntersection, scan });
})(globalThis);
