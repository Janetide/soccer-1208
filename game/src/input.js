// Pocket Cup: keyboard and mouse, read once per frame. Arrows or WASD move,
// Space passes, X or K shoots, Shift sprints, Enter starts or restarts,
// P pauses, M mutes, Tab changes the controlled player. Clicking the pitch
// passes toward that spot (or runs there when you do not have the ball).

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false, // true only on the frame the key/click went down
    shootPressed: false,
    enterPressed: false,
    pausePressed: false,
    mutePressed: false,
    switchPressed: false,
    click: null, // {x, y} in canvas pixels, consumed by the game
    clickRight: false,
  };

  function axis() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function keyDown(e) {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') state.passPressed = true;
    if (e.code === 'KeyX' || e.code === 'KeyK') state.shootPressed = true;
    if (e.code === 'Enter') state.enterPressed = true;
    if (e.code === 'KeyP' || e.code === 'Escape') state.pausePressed = true;
    if (e.code === 'KeyM') state.mutePressed = true;
    if (e.code === 'Tab') {
      e.preventDefault();
      state.switchPressed = true;
    }
    axis();
  }

  function keyUp(e) {
    keys.delete(e.code);
    axis();
  }

  function pointer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    if (e.button === 2) {
      state.clickRight = true;
      return;
    }
    state.click = { x, y };
    state.passPressed = true;
  }

  function contextMenu(e) {
    e.preventDefault();
  }

  function blur() {
    keys.clear();
    axis();
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', pointer);
  canvas.addEventListener('contextmenu', contextMenu);

  return {
    state,
    // Called at the end of each frame: one-shot presses live for one frame.
    endFrame() {
      state.passPressed = false;
      state.shootPressed = false;
      state.enterPressed = false;
      state.pausePressed = false;
      state.mutePressed = false;
      state.switchPressed = false;
      state.click = null;
      state.clickRight = false;
    },
  };
}
