(() => {
  const canvas = document.getElementById("stars");
  const button = document.getElementById("motion");
  const label = button?.querySelector("[data-motion-label]");
  const sky = canvas?.getContext("2d");
  if (!sky) {
    if (button) button.hidden = true;
    return;
  }
  if (button) button.hidden = false;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const colors = ["#e0e6ff", "#d0c9fa", "#fff1e0"];
  const constellation = [
    [0.703, 0.302], [0.758, 0.251], [0.795, 0.267], [0.830, 0.199],
    [0.886, 0.226], [0.909, 0.172], [0.821, 0.342]
  ];
  const constellationLines = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]];
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, glow: 0, active: false };
  let width = 0;
  let height = 0;
  let stars = [];
  let motion = !reducedMotion.matches;
  let overridePreference = false;
  let frame = 0;
  let lastFrame = 0;
  let time = 0;
  let releaseTouch;

  function sizeSky() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    sky.setTransform(ratio, 0, 0, ratio, 0, 0);

    // Fixed seed keeps the sky in place when browser chrome changes its height.
    let seed = 57121;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    stars = [];
    const cell = width < 600 ? 69 : 83;
    for (let top = 0; top < height; top += cell) {
      for (let left = 0; left < width; left += cell) {
        const x = left + (0.1 + random() * 0.8) * cell;
        const y = top + (0.1 + random() * 0.8) * cell;
        const brightness = random();
        const phase = random() * 2 * Math.PI;
        const color = colors[Math.floor(random() * colors.length)];
        if (random() < 0.28 * y / height || x > width || y > height) continue;
        stars.push({ x, y, phase, color, radius: 0.44 + brightness * 0.9, bright: brightness > 0.94 });
      }
    }
    for (const [index, [x, y]] of constellation.entries()) {
      const anchorY = width < 600 && height > width ? y + 0.27 : y;
      stars.push({
        x: x * width, y: anchorY * height, phase: index, color: "#f3eafc",
        radius: index === 3 ? 2.05 : 1.48, bright: index === 3 || index === 0,
        constellationIndex: index
      });
    }
    draw();
  }

  function sparkle(x, y, length) {
    const tip = length * 0.16;
    sky.beginPath();
    sky.moveTo(x, y - length);
    sky.lineTo(x + tip, y - tip);
    sky.lineTo(x + length, y);
    sky.lineTo(x + tip, y + tip);
    sky.lineTo(x, y + length);
    sky.lineTo(x - tip, y + tip);
    sky.lineTo(x - length, y);
    sky.lineTo(x - tip, y - tip);
    sky.closePath();
    sky.fill();
  }

  function draw() {
    sky.clearRect(0, 0, width, height);
    const nearby = [];
    const anchors = [];
    const reach = width < 600 ? 126 : 164;
    for (const star of stars) {
      const dx = pointer.x - star.x;
      const dy = pointer.y - star.y;
      const distance = Math.hypot(dx, dy);
      const strength = pointer.glow * Math.max(0, 1 - distance / reach);
      const x = star.x + dx * strength * 0.15;
      const y = star.y + dy * strength * 0.15;
      if (strength > 0.02) nearby.push({ x, y, distance, strength });
      if (star.constellationIndex !== undefined) {
        anchors[star.constellationIndex] = { x, y, strength };
      }

      const pulse = 0.1 * Math.sin(star.phase + time * 0.65);
      sky.globalAlpha = Math.min(1, 0.29 + star.radius * 0.28 + pulse + strength * 0.6);
      sky.fillStyle = star.color;
      sky.beginPath();
      sky.arc(x, y, star.radius + strength, 0, Math.PI * 2);
      sky.fill();
      if (star.bright) sparkle(x, y, star.radius * 2.2 + strength * 3);
    }

    sky.strokeStyle = "#d9cef5";
    sky.lineWidth = 0.8;
    for (const [from, to] of constellationLines) {
      const a = anchors[from];
      const b = anchors[to];
      if (!a || !b) continue;
      sky.globalAlpha = 0.35 + Math.max(a.strength, b.strength) * 0.25;
      sky.beginPath();
      sky.moveTo(a.x, a.y);
      sky.lineTo(b.x, b.y);
      sky.stroke();
    }

    if (pointer.glow > 0.015) {
      nearby.sort((a, b) => a.distance - b.distance);
      sky.strokeStyle = "#d4d7ff";
      sky.lineWidth = 0.85;
      for (const point of nearby.slice(0, 5)) {
        sky.globalAlpha = 0.52 * point.strength;
        sky.beginPath();
        sky.moveTo(pointer.x, pointer.y);
        sky.lineTo(point.x, point.y);
        sky.stroke();
      }
      const halo = sky.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, reach * 0.66);
      halo.addColorStop(0, "rgba(192, 181, 251, .13)");
      halo.addColorStop(1, "rgba(192, 181, 251, 0)");
      sky.globalAlpha = pointer.glow;
      sky.fillStyle = halo;
      sky.fillRect(pointer.x - reach, pointer.y - reach, reach * 2, reach * 2);
      sky.fillStyle = "#f4edff";
      sparkle(pointer.x, pointer.y, 3.7);
    }
    sky.globalAlpha = 1;
  }

  function animate(now) {
    const elapsed = now - lastFrame;
    if (elapsed >= 1000 / 35) {
      const seconds = Math.min(elapsed / 1000, 0.08);
      const ease = 1 - Math.exp(-seconds * 17);
      lastFrame = now;
      time += seconds;
      pointer.x += (pointer.targetX - pointer.x) * ease;
      pointer.y += (pointer.targetY - pointer.y) * ease;
      pointer.glow += ((pointer.active ? 1 : 0) - pointer.glow) * ease;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function applyMotion() {
    cancelAnimationFrame(frame);
    clearTimeout(releaseTouch);
    pointer.active = false;
    pointer.glow = 0;
    if (label) label.textContent = motion ? "Motion on" : "Motion off";
    if (button) button.setAttribute("aria-pressed", String(motion));
    if (document.hidden) return;
    draw();
    if (motion) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  function pointAt(event) {
    if (!motion || event.isPrimary === false) return;
    if (event.pointerType === "touch" && event.type === "pointermove" && !event.buttons) return;
    clearTimeout(releaseTouch);
    pointer.targetX = event.clientX;
    pointer.targetY = event.clientY;
    if (pointer.glow < 0.02) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.active = true;
  }

  function leaveSky() { pointer.active = false; }
  window.addEventListener("pointermove", pointAt, { passive: true });
  window.addEventListener("pointerdown", pointAt, { passive: true });
  window.addEventListener("pointerup", event => {
    if (event.pointerType === "touch") releaseTouch = setTimeout(leaveSky, 360);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") leaveSky();
  });
  window.addEventListener("pointercancel", leaveSky);
  window.addEventListener("blur", leaveSky);
  window.addEventListener("resize", sizeSky);
  document.addEventListener("visibilitychange", applyMotion);
  button?.addEventListener("click", () => {
    overridePreference = true;
    motion = !motion;
    applyMotion();
  });
  reducedMotion.addEventListener("change", () => {
    if (!overridePreference) {
      motion = !reducedMotion.matches;
      applyMotion();
    }
  });
  sizeSky();
  applyMotion();
})();
