import { Injectable, inject, signal } from '@angular/core';
import { MotionService } from './motion.service';

@Injectable({
  providedIn: 'root'
})
export class EasterEggService {
  private motion = inject(MotionService);

  isUnlocked = signal<boolean>(false);

  unlock() {
    this.isUnlocked.set(true);
    setTimeout(() => {
      const game = typeof document !== 'undefined' ? document.getElementById('game') : null;
      if (game) {
        this.motion.scrollTo(game);
      }
    }, 200);
  }
}
