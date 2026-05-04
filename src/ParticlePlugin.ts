import type { CursorPlugin, Cursor } from '@cursor.js/core';

export interface ParticlePluginOptions {
  /** Size of each particle in pixels */
  size?: number;
  /** Background color of the particles */
  color?: string;
  /** Duration of the particle animation in milliseconds */
  duration?: number;
  /** Number of particles to spawn per click */
  particleCount?: number;
  /** Maximum scatter distance in pixels */
  scatterDistance?: number;
}

export class ParticlePlugin implements CursorPlugin {
  name = 'particle';
  private options: Required<ParticlePluginOptions>;
  private cursor: Cursor | null = null;

  constructor(options: ParticlePluginOptions = {}) {
    this.options = {
      size: options.size ?? 6,
      color: options.color ?? '#0099ff',
      duration: options.duration ?? 600,
      particleCount: options.particleCount ?? 5,
      scatterDistance: options.scatterDistance ?? 30,
    };
  }

  install(cursor: Cursor): void {
    this.cursor = cursor;
  }

  onDestroy(): void {
    this.cursor = null;
  }

  onStateChange(newState: Record<string, any>) {
    if (newState.particle?.color !== undefined) {
      this.options.color = newState.particle.color;
    }
    if (newState.particle?.duration !== undefined) {
      this.options.duration = newState.particle.duration;
    }
    if (newState.particle?.size !== undefined) {
      this.options.size = newState.particle.size;
    }
    if (newState.particle?.particleCount !== undefined) {
      this.options.particleCount = newState.particle.particleCount;
    }
    if (newState.particle?.scatterDistance !== undefined) {
      this.options.scatterDistance = newState.particle.scatterDistance;
    }
  }

  onClickStart(_target: Element): void {
    if (!this.cursor || typeof window === 'undefined') return;

    const { x, y } = this.cursor.cursor;
    const angleOffset = Math.random() * Math.PI;

    for (let i = 0; i < this.options.particleCount; i++) {
      const angle = (i * (Math.PI * 2)) / this.options.particleCount + angleOffset;
      this.createParticle(x, y, angle);
    }
  }

  private createParticle(x: number, y: number, angle: number): void {
    const el = document.createElement('div');
    el.className = 'cursor-js-particle';
    el.style.position = 'fixed'; // Use fixed to avoid scroll issues like absolute
    el.style.top = `${y}px`;
    el.style.left = `${x}px`;
    el.style.width = `${this.options.size * 2.5}px`; // Elongated spark
    el.style.height = `${this.options.size}px`;
    el.style.backgroundColor = this.options.color;
    el.style.borderRadius = '50%';
    el.style.pointerEvents = 'none';
    el.style.zIndex = '99999';

    document.body.appendChild(el);

    const startDistance = this.options.size * 1.5;
    const endDistance = this.options.scatterDistance;

    // Use Web Animations API to create the Lottie-like burst scaling
    el.animate(
      [
        {
          transform: `translate(-50%, -50%) rotate(${angle}rad) translateX(${startDistance}px) scale(0)`,
          opacity: 0,
        },
        {
          transform: `translate(-50%, -50%) rotate(${angle}rad) translateX(${endDistance * 0.4}px) scale(1)`,
          opacity: 1,
          offset: 0.3,
        },
        {
          transform: `translate(-50%, -50%) rotate(${angle}rad) translateX(${endDistance}px) scale(0)`,
          opacity: 0,
        },
      ],
      {
        duration: this.options.duration,
        easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
        fill: 'forwards',
      },
    );

    // Cleanup
    setTimeout(() => {
      if (document.body.contains(el)) {
        document.body.removeChild(el);
      }
    }, this.options.duration);
  }
}
