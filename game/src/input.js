// Keyboard and mouse state, kept apart from the rules so the game loop reads
// one small object. Also translates a mouse position on the canvas into world
// coordinates through the camera.

export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: false, // consumed by the game loop once per click
    clickX: 0,
    clickY: 0,
  };
}

export function attachInput(input, canvas) {
  const down = (event) => {
    input.keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
  };
  const up = (event) => {
    input.keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  };
  const track = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (event) => {
    track(event);
    input.mouseDown = true;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
}

export function keyDown(input, key) {
  return input.keys.has(key);
}

/** The held movement direction from WASD or the arrow keys, normalised. */
export function moveDirection(input) {
  let dx = 0;
  let dy = 0;
  if (keyDown(input, 'a') || keyDown(input, 'ArrowLeft')) dx -= 1;
  if (keyDown(input, 'd') || keyDown(input, 'ArrowRight')) dx += 1;
  if (keyDown(input, 'w') || keyDown(input, 'ArrowUp')) dy -= 1;
  if (keyDown(input, 's') || keyDown(input, 'ArrowDown')) dy += 1;
  return { dx, dy };
}

/** Convert a canvas position to world coordinates with the camera offset. */
export function toWorld(x, y, camera) {
  return { x: x + camera.x, y: y + camera.y };
}
