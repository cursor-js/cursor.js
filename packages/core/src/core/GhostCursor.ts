export interface GhostCursorOptions {
  initialX?: number;
  initialY?: number;
  position?: 'absolute' | 'fixed';
  zIndex?: number;
}

/** Draws the cursor. `x` and `y` are page coordinates, also when it is fixed to the screen. */

export class GhostCursor {
  public el: HTMLDivElement;
  public scale: number = 1;
  private readonly isFixed: boolean;
  /** Where the element is, measured from the page or, when it is fixed, from the window. */
  private left = 0;
  private top = 0;

  constructor(options: GhostCursorOptions = {}) {
    const { initialX = 0, initialY = 0, position = 'absolute', zIndex = 999999 } = options;
    this.isFixed = position === 'fixed';

    this.el = document.createElement('div');
    this.el.style.cssText = `
      position: ${position};
      top: 0; left: 0;
      margin-top: -8px;
      margin-left: -8px;
      width: 16px; height: 16px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.5);
      pointer-events: none;
      z-index: ${zIndex};
      transform-origin: center center;
      transition: transform 0.05s linear, opacity 0.16s ease-out;
      opacity: 0;
    `;

    this.moveTo(initialX, initialY);

    document.body.appendChild(this.el);

    const reveal = () => {
      if (this.el.isConnected) {
        this.el.style.opacity = '1';
      }
    };

    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
      window.requestAnimationFrame(() => reveal());
    } else {
      setTimeout(reveal, 16);
    }
  }

  get x(): number {
    return this.left + this.scrolled.x;
  }

  set x(pageX: number) {
    this.left = pageX - this.scrolled.x;
  }

  get y(): number {
    return this.top + this.scrolled.y;
  }

  set y(pageY: number) {
    this.top = pageY - this.scrolled.y;
  }

  setSize(scale: number) {
    this.scale = scale;
    this.render();
  }

  moveTo(pageX: number, pageY: number) {
    this.x = pageX;
    this.y = pageY;
    this.render();
  }

  /** Plugin-facing helper: places an element at a position on the page, in the way of the cursor. */
  place(element: HTMLElement | SVGElement, pageX: number, pageY: number) {
    element.style.position = this.isFixed ? 'fixed' : 'absolute';
    element.style.left = `${pageX - this.scrolled.x}px`;
    element.style.top = `${pageY - this.scrolled.y}px`;
  }

  /** How far the page has moved under a fixed cursor. */
  private get scrolled() {
    return this.isFixed ? { x: window.scrollX, y: window.scrollY } : { x: 0, y: 0 };
  }

  private render() {
    this.el.style.transform = `translate(${this.left}px, ${this.top}px) scale(${this.scale})`;
  }

  destroy() {
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
  }
}
