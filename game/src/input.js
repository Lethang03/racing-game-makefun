// Keyboard + mouse, read fresh every frame. The game only ever sees this
// shape: { up, down, left, right, drift, nitro } plus one-shot actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_HELP = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    Space: ACTION_CONFIRM,
    KeyP: ACTION_PAUSE,
    Escape: ACTION_PAUSE,
    KeyR: ACTION_RESTART,
    KeyH: ACTION_HELP,
    KeyM: ACTION_MUTE,
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    const action = KEY_ACTIONS[e.code];
    if (action) actions |= action;
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // Mouse: clicking the canvas confirms (start / race again), like Enter.
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    actions |= ACTION_CONFIRM;
    canvas.focus();
  });

  return {
    /** Driving controls, read every frame. */
    driving() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        throttle: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0,
        brake: keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0,
        drift: keys.has('Space'),
        nitro: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };
    },
    /** One-shot actions since the last read; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
