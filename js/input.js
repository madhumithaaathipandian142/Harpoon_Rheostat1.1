// Unified mouse & keyboard input manager mapped to 1280x720 logical coordinates.

export const WORLD_W = 1280;
export const WORLD_H = 720;

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseWorld = { x: WORLD_W * 0.5, y: WORLD_H * 0.5 };
    this.mouseInside = false;
    this.onCanvasClick = null;
    this.onKeyAction = null;
    this.hudButtonsHeld = {
      winchIn: false,
      winchOut: false,
    };

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      const relevant = [
        "KeyW", "KeyS", "KeyA", "KeyD", "KeyR", "KeyF",
        "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
        "Space", "Escape", "Digit1", "Digit2", "Digit3"
      ];
      if (relevant.includes(code)) {
        // Avoid scrolling page or triggering focused buttons with Space
        if (code === "Space" || code.startsWith("Arrow")) {
          e.preventDefault();
        }
      }

      const isFresh = !this.keys.has(code);
      this.keys.add(code);

      if (isFresh && this.onKeyAction) {
        this.onKeyAction(code, e);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.hudButtonsHeld.winchIn = false;
      this.hudButtonsHeld.winchOut = false;
    });

    const updateMousePos = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      this.mouseWorld.x = Math.max(0, Math.min(WORLD_W, nx * WORLD_W));
      this.mouseWorld.y = Math.max(0, Math.min(WORLD_H, ny * WORLD_H));
    };

    this.canvas.addEventListener("mousemove", (e) => {
      this.mouseInside = true;
      updateMousePos(e.clientX, e.clientY);
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.mouseInside = false;
    });

    this.canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      updateMousePos(e.clientX, e.clientY);
      if (this.onCanvasClick) {
        this.onCanvasClick(this.mouseWorld.x, this.mouseWorld.y);
      }
    });

    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      if (this.onKeyAction) {
        this.onKeyAction("MouseRight", e);
      }
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  isWinchIn() {
    return this.keys.has("KeyW") || this.hudButtonsHeld.winchIn;
  }

  isWinchOut() {
    return this.keys.has("KeyS") || this.hudButtonsHeld.winchOut;
  }
}
