// EMBERHOLD — input: keyboard and mouse, kept as one plain object the
// simulation reads each step. Keys are tracked by code so the layout does
// not matter; clicks carry their position in world coordinates, worked out
// by main.js from the canvas and the camera.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    gather: false,
    clickX: 0, clickY: 0, clicked: false,
    usePressed: false,
    selectIndex: -1,
  };
}

const KEY_DIRECTIONS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function keyDown(input, code) {
  if (KEY_DIRECTIONS[code]) input[KEY_DIRECTIONS[code]] = true;
  if (code === 'KeyE') input.gather = true;
}

export function keyUp(input, code) {
  if (KEY_DIRECTIONS[code]) input[KEY_DIRECTIONS[code]] = false;
  if (code === 'KeyE') input.gather = false;
}

export function selectKeyIndex(code) {
  const order = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
  return order.indexOf(code);
}
