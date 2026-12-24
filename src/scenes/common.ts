import type { AppContext } from '../core/scene';
import { THEME, drawButton, type Button } from '../core/ui';

/** Two small toggle buttons: music and sound effects. */
export function audioButtons(app: AppContext, x: number, y: number): Button[] {
  const toggle = (label: string, on: boolean, dx: number, onClick: () => void): Button => {
    const b: Button = {
      x: x + dx,
      y,
      w: 52,
      h: 52,
      label,
      size: 22,
      color: on ? THEME.surface : THEME.surfaceOff,
      textColor: '#ffffff',
      onClick,
      draw: (ctx, self) => {
        drawButton(ctx, { ...self, draw: undefined });
        if (!on) {
          ctx.strokeStyle = '#ff5d73';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(self.x + 12, self.y + 12);
          ctx.lineTo(self.x + self.w - 12, self.y + self.h - 12);
          ctx.stroke();
        }
      },
    };
    return b;
  };
  return [
    toggle('🎵', app.save.musicOn, 0, () => {
      app.save.musicOn = !app.save.musicOn;
      app.audio.setMusicOn(app.save.musicOn);
      app.persist();
    }),
    toggle('🔊', app.save.sfxOn, 60, () => {
      app.save.sfxOn = !app.save.sfxOn;
      app.audio.setSfxOn(app.save.sfxOn);
      app.persist();
    }),
  ];
}
