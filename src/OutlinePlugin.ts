import type { Cursor, CursorPlugin } from '@cursor.js/core';

export interface OutlinePluginOptions {
  /** Duration to complete the drawing in milliseconds. Default is 1000. */
  duration?: number;
  /** Number of points/steps used to smoothly draw the shape. Default is 50. */
  resolution?: number;
  /** Number of times the cursor loops over the shape. Default is 1.0. */
  loopCount?: number;
  /** The type of shape to draw. */
  type?: 'circle' | 'underline';
}

export class OutlinePlugin implements CursorPlugin {
  name = 'outline';
  private options: OutlinePluginOptions;
  private cursor!: Cursor;
  private isDestroyed = false;

  constructor(options: OutlinePluginOptions = {}) {
    this.options = {
      duration: 1000,
      resolution: 50, // Hareketteki adım sayısı
      loopCount: 1.0,
      type: 'circle',
      ...options,
    };
  }

  install(cursor: Cursor) {
    this.cursor = cursor;

    (cursor as any).outlineCircle = (selector: string, opts?: OutlinePluginOptions) => {
      return this.outline(selector, { ...opts, type: 'circle' });
    };

    (cursor as any).outlineUnderline = (selector: string, opts?: OutlinePluginOptions) => {
      return this.outline(selector, { ...opts, type: 'underline' });
    };
  }

  onDestroy() {
    this.isDestroyed = true;
  }

  private outline(selector: string, opts?: OutlinePluginOptions): Cursor {
    const config = { ...this.options, ...opts };

    // 1. Önce hedefin merkezine normal pointer hareketini yap
    this.cursor.move(selector);

    // 2. Ardından yörünge hareketini gerçek cursor kuyruğuna (event queue) adım olarak ekle
    this.cursor.addStep(async () => {
      const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
      if (!el || !(el instanceof Element)) return;

      const rect = el.getBoundingClientRect();
      const points: { x: number; y: number }[] = [];
      const loopCount = config.loopCount || 1;
      // Tur sayısına göre adım sayısını (çözünürlüğü) artırıyoruz ki pürüzsüzlük bozulmasın
      const steps = (config.resolution || 50) * Math.ceil(loopCount);

      if (config.type === 'circle') {
        const paddingX = 20;
        const paddingY = 20;
        const radiusX = rect.width / 2 + paddingX;
        const radiusY = rect.height / 2 + paddingY;

        const centerX = rect.left + window.scrollX + rect.width / 2;
        const centerY = rect.top + window.scrollY + rect.height / 2;

        const totalAngle = Math.PI * 2 * loopCount;

        for (let i = 0; i <= steps; i++) {
          const angle = (i / steps) * totalAngle;
          const startAngleOffset = -Math.PI / 2;

          points.push({
            x: centerX + Math.cos(angle + startAngleOffset) * radiusX,
            y: centerY + Math.sin(angle + startAngleOffset) * radiusY,
          });
        }
      } else if (config.type === 'underline') {
        const startX = rect.left + window.scrollX;
        const startY = rect.bottom + window.scrollY + 5;
        const endX = rect.right + window.scrollX;

        for (let i = 0; i <= steps; i++) {
          const rawProgress = (i / steps) * loopCount;
          const currentLoopX = rawProgress % 1; // 0 ile 1 arasına sıkıştır
          const direction = Math.floor(rawProgress) % 2; // Çift turda soldan sağa, tek turda sağdan sola

          let progress = currentLoopX;
          if (direction === 1) {
            progress = 1 - currentLoopX; // Ters yön
          }

          // Çok hafif smooth geçiş
          const smoothedProgress = Math.sin(progress * (Math.PI / 2));

          points.push({
            x: startX + (endX - startX) * smoothedProgress,
            y: startY,
          });
        }
      }

      // 3. Hesaplanan noktaları Cursor motorunun doğal hareketiyle simüle et
      // Her hareket arasında animasyon süresine bağlı olarak "delay" uyguluyoruz.
      const delayPerStep = (config.duration || 1000) / steps;
      const speedMultiplier = (this.cursor as any).options?.speed ?? 0.5;

      for (const point of points) {
        if (this.isDestroyed) break;

        // Eğer pause edildiyse sistemin bekleme mekanizmasını kullanıyoruz
        await (this.cursor as any).delay(delayPerStep / speedMultiplier);

        // Ghost Cursor'u oraya gerçekte (fiziksel UI üzerinde) sürükle
        this.cursor.cursor.moveTo(point.x, point.y);

        // Herhangi bir plugin vs dinliyorsa onMove ateşle
        (this.cursor as any).plugins?.forEach((p: any) => p.onMove?.(point.x, point.y));
      }
    });

    return this.cursor; // Zincirlemeye (chaining) devam
  }
}
