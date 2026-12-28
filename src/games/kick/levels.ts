/**
 * The 60 levels of Kick Flick: 6 worlds with 10 levels each, the 10th is a boss level.
 * Coordinates: x from 22 (left edge) to 428 (right edge), the goal line at y = 0, the start near y = length.
 * Every level has a stored solution (solutions.ts) that levels.test.ts replays.
 */
import { L, MID, R, makeLevel, type LevelBuilder, type LevelOptions } from './build';
import { SOLUTIONS } from './solutions';
import type { LevelSpec } from './types';
import { WORLDS } from './worlds';

const s = (n: number): string => SOLUTIONS[n] ?? '';
const P = Math.PI;

const out: LevelSpec[] = [];
function lv(world: number, name: string, o: LevelOptions, build: (b: LevelBuilder) => void): void {
  const n = out.length + 1;
  out.push(makeLevel(n, world, name, o, build, s(n)));
}
function boss(world: number, name: string, o: Omit<LevelOptions, 'boss'>, build: (b: LevelBuilder) => void): void {
  lv(world, name, { ...o, boss: WORLDS[world].boss }, build);
}

// ================================================================ World 1: Sonnenpark
lv(0, 'Erster Kick', { length: 1000, keeper: 0, goalW: 160, hint: 'first' }, (b) => {
  b.cone(140, 700).cone(310, 700).cone(MID, 480).cone(120, 300).cone(330, 300);
});
lv(0, 'Knöchelbrecher', { length: 1100, keeper: 0.05, goalW: 160, hint: 'break' }, (b) => {
  b.stand(MID, 760).stand(150, 480).stand(300, 300);
  b.cone(60, 620).cone(390, 620);
});
lv(0, 'Hütchen-Slalom', { length: 1300, keeper: 0.1, goalW: 150, hint: 'combo' }, (b) => {
  b.row(1060, [L + 40, 120, 330, R - 40]);
  b.cone(170, 960).cone(280, 960);
  b.patrol(100, 820, 350, 820).patrol(350, 560, 100, 560, 90);
  b.stand(MID, 360).stand(110, 250).stand(340, 250);
});
lv(0, 'Die Hecke', { length: 1500, keeper: 0.12, goalW: 150 }, (b) => {
  b.gapWall(1180, 160, 130);
  b.stand(MID, 1080);
  b.gapsWall(860, [[L + 20, 120], [R - 140, 120]]);
  b.stand(MID, 760).stand(100, 760);
  b.gapWall(520, 250, 140);
  b.stand(320, 420).stand(130, 330).stand(300, 220);
  b.cone(MID, 640).cone(MID, 980);
});
lv(0, 'Patrouille', { length: 1600, keeper: 0.15, goalW: 145 }, (b) => {
  b.patrol(60, 1280, 390, 1280, 110);
  b.patrol(390, 1060, 60, 1060, 80, 0.4);
  b.row(940, [90, 180, 270, 360]);
  b.patrol(60, 780, 390, 780, 130, 0.7);
  b.patrol(MID, 640, MID, 480, 60);
  b.stand(110, 560).stand(340, 560);
  b.patrol(390, 300, 60, 300, 120, 0.2);
  b.stand(MID, 180);
});
lv(0, 'Wachposten', { length: 1700, keeper: 0.18, goalW: 145, hint: 'Gelbes Blickfeld: Sieht er dich, rennt er los!' }, (b) => {
  b.watch(120, 1320, P / 2, 0.9, 3.2);
  b.watch(330, 1120, P / 2, 1.0, 2.6, 0.5);
  b.row(1000, [L + 30, R - 30]);
  b.stand(MID, 960);
  b.wall(L, 820, 130, 22).wall(R - 130, 820, 130, 22);
  b.watch(MID, 700, P / 2, 1.2, 3.0, 0.25);
  b.stand(110, 560).stand(340, 520);
  b.watch(MID, 360, P / 2, 0.8, 2.4);
  b.stand(130, 230).stand(320, 230);
});
lv(0, 'Verfolgungsjagd', { length: 1800, keeper: 0.2, goalW: 140, hint: 'Manche Rote rennen dir hinterher. Trickse sie aus!' }, (b) => {
  b.chase(MID, 1380, 140, 150);
  b.row(1240, [80, 370]);
  b.stand(130, 1120).stand(320, 1120);
  b.wall(170, 960, 110, 22);
  b.chase(100, 880, 130, 150).chase(350, 820, 130, 150);
  b.stand(MID, 640);
  b.cone(120, 560).cone(330, 560);
  b.chase(MID, 420, 140, 160);
  b.stand(120, 260).stand(330, 260);
});
lv(0, 'Grätsche!', { length: 1900, keeper: 0.22, goalW: 140, hint: 'Grätscher rutschen auf dich zu. Weich aus!' }, (b) => {
  b.slide(MID, 1450);
  b.stand(100, 1300).stand(350, 1300);
  b.gapWall(1150, 160, 130);
  b.slide(110, 1000).slide(340, 940);
  b.chase(MID, 780, 130, 150);
  b.row(660, [L + 30, 150, 300, R - 30]);
  b.slide(MID, 520);
  b.stand(120, 380).stand(330, 380);
  b.patrol(80, 230, 370, 230, 100);
});
lv(0, 'Ententeich', { length: 2200, keeper: 0.25, goalW: 135 }, (b) => {
  b.water(140, 1650, 170, 160, true);
  b.stand(80, 1720).stand(370, 1720).chase(MID, 1540, 120, 150);
  b.row(1420, [70, 380]);
  b.slide(MID, 1330);
  b.water(L, 1120, 150, 90, true);
  b.water(R - 150, 1060, 150, 90, true);
  b.patrol(100, 1000, 350, 1000, 110);
  b.chase(MID, 880, 140, 155);
  b.wall(150, 720, 150, 22);
  b.watch(80, 640, P / 2, 0.7, 2.6).watch(370, 640, P / 2, 0.7, 2.6, 0.5);
  b.slide(MID, 480);
  b.water(170, 330, 110, 70, true);
  b.stand(90, 300).stand(360, 300).chase(MID, 200, 120, 150);
});
boss(0, 'Bulli Brummer', { length: 2800, keeper: 0.32, goalW: 135 }, (b) => {
  b.stand(130, 2480).stand(320, 2480);
  b.patrol(60, 2330, 390, 2330, 120);
  b.chase(MID, 2200, 130, 150);
  b.row(2080, [L + 30, 160, 290, R - 30]);
  b.slide(110, 1960).slide(340, 1960);
  b.watch(MID, 1820, P / 2, 1.0, 2.8);
  b.gapsWall(1660, [[90, 110], [250, 110]]);
  b.stand(MID, 1560);
  b.chase(90, 1440, 130, 155).chase(360, 1440, 130, 155);
  b.boss(MID, 1000, 2, 185);
  b.cone(80, 1200).cone(370, 1200).cone(80, 800).cone(370, 800);
  b.patrol(60, 620, 390, 620, 130);
  b.slide(MID, 480);
  b.stand(120, 330).stand(330, 330);
  b.chase(MID, 220, 120, 155);
});

// ================================================================ World 2: Möwenklippen
const CLIFF = { sides: 'void' as const };
lv(1, 'Am Abgrund', { ...CLIFF, length: 1600, keeper: 0.3, goalW: 140, hint: 'Neben dem Weg geht es ins Meer!' }, (b) => {
  b.hole(L, 1100, 90, 200).hole(R - 90, 1100, 90, 200);
  b.stand(MID, 1250).stand(130, 980).stand(320, 980);
  b.thing(MID, 820);
  b.hole(L, 560, 120, 160).hole(R - 120, 640, 120, 160);
  b.patrol(150, 700, 300, 700, 80);
  b.stand(MID, 420).chase(MID, 250, 120, 150);
});
lv(1, 'Schmaler Pfad', { ...CLIFF, length: 1800, keeper: 0.32, goalW: 140 }, (b) => {
  b.hole(L, 1250, 130, 300).hole(R - 130, 1250, 130, 300);
  b.stand(MID, 1400).patrol(170, 1300, 280, 1300, 60);
  b.hole(L, 900, 200, 180);
  b.stand(330, 980).thing(380, 840);
  b.hole(R - 200, 640, 200, 180);
  b.stand(110, 720).patrol(80, 560, 240, 560, 70);
  b.hole(L, 330, 110, 140).hole(R - 110, 330, 110, 140);
  b.chase(MID, 280, 120, 150).stand(MID, 160);
});
lv(1, 'Windböen', { ...CLIFF, length: 1900, keeper: 0.34, goalW: 135, hint: 'Der Wind schiebt den Ball. Halte dagegen!' }, (b) => {
  b.wind(L, 1250, R - L, 260, 900);
  b.hole(R - 80, 1200, 80, 360);
  b.stand(150, 1380).stand(290, 1240);
  b.thing(120, 1150);
  b.wind(L, 800, R - L, 260, -1000);
  b.hole(L, 760, 80, 340);
  b.stand(300, 980).chase(MID, 860, 120, 150);
  b.patrol(120, 640, 330, 640, 90);
  b.wind(L, 300, R - L, 200, 800);
  b.hole(R - 70, 280, 70, 240);
  b.stand(160, 420).stand(300, 300).slide(MID, 200);
});
lv(1, 'Felsbrücken', { ...CLIFF, length: 2000, keeper: 0.36, goalW: 135 }, (b) => {
  b.river('void', 1400, 120, [[100, 100], [270, 100]]);
  b.stand(150, 1600).stand(320, 1600);
  b.chase(MID, 1300, 130, 155);
  b.river('void', 980, 130, [[170, 110]]);
  b.stand(110, 1160).stand(340, 1160);
  b.chase(225, 880, 130, 155);
  b.thing(100, 760).thing(350, 760);
  b.river('void', 520, 110, [[L, 110], [R - 110, 110]]);
  b.patrol(100, 660, 350, 660, 100);
  b.stand(MID, 400).chase(120, 280, 120, 150).chase(330, 280, 120, 150);
});
lv(1, 'Leuchtturm-Wache', { ...CLIFF, length: 2000, keeper: 0.38, goalW: 130 }, (b) => {
  b.hole(L, 1500, 100, 260).hole(R - 100, 1500, 100, 260);
  b.watch(MID, 1580, P / 2, 1.1, 2.8);
  b.thing(150, 1400).thing(300, 1400);
  b.watch(120, 1220, P / 2, 0.8, 2.4, 0.3).watch(330, 1220, P / 2, 0.8, 2.4, 0.8);
  b.hole(170, 1000, 110, 120, true);
  b.stand(80, 1000).stand(370, 1000);
  b.watch(MID, 800, P / 2, 1.2, 3.0);
  b.hole(L, 520, 140, 200).hole(R - 140, 520, 140, 200);
  b.slide(MID, 620).stand(MID, 400);
  b.watch(140, 240, P / 2, 0.8, 2.2).watch(310, 240, P / 2, 0.8, 2.2, 0.5);
});
lv(1, 'Zickzack', { ...CLIFF, length: 2200, keeper: 0.4, goalW: 130 }, (b) => {
  b.hole(L, 1700, 260, 110);
  b.stand(370, 1820).chase(360, 1640, 110, 150);
  b.hole(R - 260, 1430, 260, 110);
  b.slide(90, 1540);
  b.hole(L, 1160, 260, 110);
  b.patrol(310, 1300, 400, 1300, 60).slide(380, 1080);
  b.hole(R - 260, 890, 260, 110);
  b.chase(100, 1000, 120, 155);
  b.hole(L, 620, 260, 110);
  b.stand(370, 760).slide(370, 540);
  b.stand(130, 420).stand(320, 300).chase(MID, 180, 120, 150);
});
lv(1, 'Sturmküste', { ...CLIFF, length: 2300, keeper: 0.42, goalW: 130 }, (b) => {
  b.wind(L, 1600, R - L, 400, 1300);
  b.hole(R - 120, 1650, 120, 300);
  b.thing(140, 1850).stand(260, 1760).stand(120, 1580);
  b.wind(L, 1000, R - L, 400, -1300);
  b.hole(L, 1050, 120, 300);
  b.stand(300, 1300).chase(MID, 1150, 120, 150).stand(330, 1000);
  b.river('void', 760, 100, [[150, 150]]);
  b.patrol(100, 650, 350, 650, 110);
  b.wind(L, 280, R - L, 260, 900, -200);
  b.slide(MID, 480).stand(130, 330).stand(330, 300).chase(MID, 180, 120, 155);
});
lv(1, 'Möwennest', { ...CLIFF, length: 2300, keeper: 0.44, goalW: 125 }, (b) => {
  for (const [x, y] of [[90, 1900], [250, 1960], [360, 1830], [160, 1760], [300, 1660], [80, 1580], [210, 1520], [370, 1460]] as const) b.thing(x, y, 16);
  b.chase(MID, 1700, 120, 155).chase(120, 1400, 120, 155);
  b.hole(L, 1150, 120, 160).hole(R - 120, 1150, 120, 160);
  b.stand(MID, 1200).slide(160, 1050).slide(300, 1000);
  for (const [x, y] of [[100, 860], [350, 860], [225, 780], [130, 680], [320, 660]] as const) b.thing(x, y, 15);
  b.chase(MID, 600, 130, 160);
  b.watch(120, 440, P / 2, 0.8, 2.6).watch(330, 440, P / 2, 0.8, 2.6, 0.5);
  b.stand(MID, 280).chase(100, 200, 110, 150);
});
lv(1, 'Steilküste', { ...CLIFF, length: 2600, keeper: 0.46, goalW: 125 }, (b) => {
  b.hole(L, 2000, 130, 340).hole(R - 130, 2000, 130, 340);
  b.chase(MID, 2200, 120, 150).stand(MID, 2050);
  b.wind(L, 1750, R - L, 200, 1100);
  b.hole(R - 90, 1700, 90, 260);
  b.slide(130, 1820).stand(280, 1700);
  b.river('void', 1450, 110, [[90, 90], [280, 90]]);
  b.chase(130, 1340, 120, 155).chase(320, 1340, 120, 155);
  b.watch(MID, 1150, P / 2, 1.1, 2.6);
  b.hole(160, 980, 130, 110, true);
  b.slide(80, 980).slide(370, 960);
  b.patrol(80, 780, 370, 780, 120);
  b.hole(L, 520, 150, 180).hole(R - 150, 600, 150, 180);
  b.stand(MID, 640).chase(MID, 450, 130, 160);
  b.stand(130, 260).stand(320, 260).slide(MID, 180);
});
boss(1, 'Kapitän Klippe', { ...CLIFF, length: 3000, keeper: 0.5, goalW: 125 }, (b) => {
  b.hole(L, 2550, 120, 250).hole(R - 120, 2550, 120, 250);
  b.stand(MID, 2700).chase(MID, 2520, 120, 155);
  b.wind(L, 2250, R - L, 200, -1000);
  b.hole(L, 2200, 90, 260);
  b.slide(160, 2350).slide(320, 2300);
  b.river('void', 2000, 110, [[110, 100], [250, 100]]);
  b.stand(160, 2180).stand(300, 2180);
  b.chase(100, 1880, 120, 155).chase(350, 1880, 120, 155);
  b.watch(MID, 1760, P / 2, 1.0, 2.6);
  b.hole(L, 1100, 110, 560).hole(R - 110, 1100, 110, 560);
  b.boss(MID, 1350, 3, 190);
  b.thing(170, 1500, 15).thing(290, 1220, 15);
  b.patrol(110, 900, 340, 900, 120);
  b.slide(MID, 760);
  b.river('void', 560, 100, [[L, 130], [R - 130, 130]]);
  b.chase(120, 440, 120, 155).chase(330, 440, 120, 155);
  b.stand(MID, 300).stand(110, 200).stand(340, 200);
});

// ================================================================ World 3: Frostgipfel
lv(2, 'Glatteis', { length: 1700, keeper: 0.45, goalW: 135, hint: 'Auf Eis rutscht der Ball weiter. Früh lenken!' }, (b) => {
  b.ice(L, 1000, R - L, 420);
  b.stand(130, 1300).stand(320, 1200).thing(MID, 1100);
  b.stand(MID, 900);
  b.ice(90, 480, 270, 260, true);
  b.patrol(100, 600, 350, 600, 80);
  b.stand(110, 360).stand(340, 360).chase(MID, 220, 120, 150);
});
lv(2, 'Schneemann-Slalom', { length: 1900, keeper: 0.47, goalW: 135 }, (b) => {
  b.row(1500, [70, 225, 380]);
  b.row(1360, [150, 300]);
  b.patrol(70, 1430, 380, 1430, 100);
  b.ice(L, 1050, R - L, 220);
  b.row(1160, [100, 350]);
  b.stand(MID, 1120);
  b.patrol(380, 960, 70, 960, 110);
  b.row(820, [80, 225, 370]);
  b.chase(150, 700, 120, 150).chase(300, 640, 120, 150);
  b.ice(120, 330, 210, 200, true);
  b.row(520, [150, 300]);
  b.stand(80, 400).stand(370, 400).slide(MID, 220);
});
lv(2, 'Eislöcher', { length: 2000, keeper: 0.49, goalW: 130 }, (b) => {
  b.ice(L, 900, R - L, 800);
  b.water(70, 1450, 100, 80, true).water(270, 1380, 110, 90, true);
  b.stand(MID, 1500).stand(110, 1280);
  b.water(150, 1150, 150, 70, true);
  b.stand(80, 1080).stand(370, 1080);
  b.water(L, 960, 110, 80, true).water(R - 110, 960, 110, 80, true);
  b.chase(MID, 900, 120, 150);
  b.patrol(80, 700, 370, 700, 90);
  b.water(160, 420, 130, 90, true);
  b.stand(90, 450).stand(360, 450).chase(MID, 250, 120, 150);
});
lv(2, 'Eisblock-Festung', { length: 2100, keeper: 0.51, goalW: 130 }, (b) => {
  b.gapWall(1650, 180, 100, 30);
  b.chase(MID, 1540, 120, 150);
  b.wall(L, 1380, 120, 30).wall(R - 120, 1380, 120, 30).wall(180, 1300, 90, 30);
  b.stand(130, 1240).stand(320, 1240);
  b.ice(L, 1000, R - L, 180);
  b.gapsWall(1000, [[60, 100], [290, 100]], 30);
  b.chase(100, 880, 120, 155).chase(350, 880, 120, 155);
  b.wall(150, 700, 150, 30);
  b.slide(MID, 600);
  b.gapWall(460, 175, 100, 30);
  b.stand(110, 330).stand(340, 330).chase(MID, 200, 120, 150);
});
lv(2, 'Zugefrorener See', { length: 2200, keeper: 0.53, goalW: 125 }, (b) => {
  b.ice(L + 10, 700, R - L - 20, 1100, true);
  b.water(200, 1450, 60, 60, true).water(100, 1150, 70, 60, true).water(290, 1050, 70, 70, true).water(190, 850, 70, 50, true);
  b.watch(MID, 1600, P / 2, 1.2, 3.0);
  b.watch(110, 1300, P / 2, 0.8, 2.6, 0.4).watch(340, 1300, P / 2, 0.8, 2.6, 0.9);
  b.stand(MID, 1180);
  b.watch(MID, 950, P / 2, 1.3, 2.6, 0.2);
  b.chase(110, 800, 120, 150).chase(340, 800, 120, 150);
  b.thing(100, 560).thing(350, 560);
  b.slide(MID, 480);
  b.watch(140, 250, P / 2, 0.8, 2.4).watch(310, 250, P / 2, 0.8, 2.4, 0.5);
});
lv(2, 'Kristallhöhle', { length: 2200, keeper: 0.55, goalW: 125 }, (b) => {
  for (const [x, y] of [[80, 1800], [370, 1800], [160, 1700], [290, 1660], [225, 1540], [70, 1500], [380, 1460]] as const) b.prop('crystal', x, y, 14);
  b.slide(MID, 1780).slide(120, 1360).slide(330, 1320);
  b.ice(L, 1050, R - L, 200);
  b.stand(MID, 1150);
  for (const [x, y] of [[110, 980], [340, 980], [225, 900], [90, 820], [360, 800]] as const) b.prop('crystal', x, y, 15);
  b.chase(MID, 760, 120, 155);
  b.slide(110, 600).slide(340, 560);
  b.water(170, 420, 110, 60, true);
  b.stand(90, 400).stand(360, 400).chase(MID, 230, 120, 155);
});
lv(2, 'Lawinenpfad', { length: 2300, keeper: 0.57, goalW: 125 }, (b) => {
  b.mover(L, 1800, 150, 30, 256, 0, 3.2);
  b.stand(MID, 1880).chase(MID, 1660, 110, 150);
  b.mover(R - 150, 1500, 150, 30, -256, 0, 2.8);
  b.ice(L, 1250, R - L, 160);
  b.stand(110, 1380).stand(340, 1380);
  b.mover(L, 1200, 120, 30, 286, 0, 2.4, 0.5);
  b.slide(MID, 1080);
  b.mover(150, 900, 150, 30, 0, -120, 2.6);
  b.chase(90, 860, 120, 150).chase(360, 860, 120, 150);
  b.mover(L, 600, 140, 30, 266, 0, 3.0, 0.3);
  b.stand(MID, 500);
  b.mover(R - 140, 380, 140, 30, -266, 0, 2.6);
  b.stand(100, 260).stand(350, 260).slide(MID, 180);
});
lv(2, 'Rutschpartie', { length: 2400, keeper: 0.59, goalW: 120 }, (b) => {
  b.ice(L, 400, R - L, 1700);
  b.wall(L, 1800, 140, 30).wall(R - 140, 1800, 140, 30);
  b.patrol(70, 1680, 380, 1680, 80);
  b.thing(120, 1600).thing(330, 1560);
  b.wall(130, 1400, 190, 30);
  b.patrol(80, 1250, 370, 1250, 90);
  b.water(L, 1100, 120, 100, true).water(R - 120, 1100, 120, 100, true);
  b.stand(MID, 1150);
  b.slide(MID, 950);
  b.wall(L, 780, 120, 30).wall(R - 120, 780, 120, 30);
  b.watch(MID, 680, P / 2, 1.0, 2.6);
  b.thing(110, 560).thing(340, 560);
  b.stand(MID, 440).chase(100, 300, 110, 150).chase(350, 300, 110, 150);
});
lv(2, 'Gipfelsturm', { length: 2500, keeper: 0.61, goalW: 120 }, (b) => {
  b.ice(L, 1600, R - L, 500);
  b.wind(L, 1650, R - L, 400, 700);
  b.water(R - 110, 1700, 110, 260, true);
  b.stand(120, 1950).stand(250, 1800).chase(130, 1650, 110, 150);
  b.gapWall(1450, 170, 110, 30);
  b.slide(MID, 1360);
  b.wind(L, 1000, R - L, 300, -800);
  b.ice(L, 950, R - L, 350);
  b.water(L, 1020, 100, 220, true);
  b.chase(300, 1180, 120, 155).stand(330, 1000);
  b.watch(MID, 820, P / 2, 1.1, 2.6);
  b.wall(L, 640, 130, 30).wall(R - 130, 640, 130, 30);
  b.slide(MID, 540);
  b.water(180, 340, 90, 70, true);
  b.chase(100, 330, 110, 155).chase(350, 330, 110, 155).stand(MID, 190);
});
boss(2, 'Frosti Fridolin', { length: 3000, keeper: 0.65, goalW: 120 }, (b) => {
  b.ice(L, 2300, R - L, 400);
  b.stand(120, 2650).stand(330, 2650).chase(MID, 2500, 120, 150);
  b.water(80, 2380, 80, 70, true).water(290, 2380, 80, 70, true);
  b.slide(MID, 2330);
  b.gapsWall(2150, [[60, 100], [290, 100]], 30);
  b.chase(100, 2020, 120, 155).chase(350, 2020, 120, 155);
  b.watch(MID, 1900, P / 2, 1.1, 2.6);
  b.ice(L, 1000, R - L, 700);
  b.boss(MID, 1350, 3, 195);
  b.thing(90, 1500).thing(360, 1500).thing(90, 1150).thing(360, 1150);
  b.water(195, 1000, 60, 50, true);
  b.patrol(70, 880, 380, 880, 120);
  b.slide(120, 760).slide(330, 760);
  b.gapWall(600, 175, 100, 30);
  b.chase(MID, 500, 120, 155);
  b.stand(100, 360).stand(350, 360);
  b.chase(130, 220, 110, 150).chase(320, 220, 110, 150);
});

// ================================================================ World 4: Kaktus-Canyon
lv(3, 'Wüstensand', { length: 1800, keeper: 0.6, goalW: 130, hint: 'Sand bremst den Ball.' }, (b) => {
  b.sand(L, 1200, R - L, 260);
  b.stand(130, 1350).stand(320, 1260);
  b.thing(MID, 1100).thing(80, 980).thing(370, 980);
  b.sand(110, 640, 230, 230, true);
  b.stand(MID, 760).patrol(70, 900, 380, 900, 90);
  b.chase(100, 500, 120, 150).chase(350, 500, 120, 150);
  b.stand(MID, 260);
});
lv(3, 'Kaktusfeld', { length: 2000, keeper: 0.62, goalW: 130 }, (b) => {
  for (const [x, y] of [[90, 1650], [225, 1700], [360, 1650], [150, 1550], [300, 1550], [80, 1430], [370, 1430], [225, 1400]] as const) b.thing(x, y);
  b.patrol(70, 1490, 380, 1490, 100);
  b.stand(MID, 1250).chase(110, 1150, 120, 150).chase(340, 1150, 120, 150);
  b.sand(L, 900, R - L, 160);
  for (const [x, y] of [[120, 860], [330, 860], [225, 780], [70, 700], [380, 700]] as const) b.thing(x, y);
  b.slide(MID, 640);
  b.patrol(380, 500, 70, 500, 110);
  b.thing(150, 380).thing(300, 380);
  b.stand(MID, 280).chase(100, 200, 110, 150);
});
lv(3, 'Steppenläufer', { length: 2100, keeper: 0.64, goalW: 125, hint: 'Rollende Büsche schubsen den Ball weg.' }, (b) => {
  b.tumble(1650, 3.2).tumble(1450, 2.6, 0.5);
  b.stand(130, 1550).stand(320, 1550);
  b.sand(L, 1200, R - L, 140);
  b.tumble(1250, 2.2, 0.2);
  b.chase(MID, 1100, 120, 150);
  b.thing(90, 1000).thing(360, 1000);
  b.tumble(850, 2.8, 0.7).tumble(700, 2.4);
  b.stand(MID, 780).slide(110, 600).slide(340, 600);
  b.tumble(420, 2.0, 0.4);
  b.stand(130, 300).stand(320, 300).chase(MID, 200, 110, 150);
});
lv(3, 'Treibsand', { length: 2200, keeper: 0.66, goalW: 125 }, (b) => {
  b.mud(120, 1600, 210, 200, true);
  b.chase(70, 1720, 110, 150).chase(380, 1720, 110, 150);
  b.stand(MID, 1520);
  b.mud(L, 1250, 180, 160, true).mud(R - 180, 1180, 180, 160, true);
  b.chase(MID, 1150, 130, 155);
  b.thing(MID, 1000);
  b.sand(L, 820, R - L, 120);
  b.slide(110, 780).slide(340, 760);
  b.mud(140, 480, 170, 150, true);
  b.chase(80, 560, 110, 155).chase(370, 560, 110, 155);
  b.stand(MID, 300).stand(100, 220).stand(350, 220);
});
lv(3, 'Canyon-Mauern', { length: 2300, keeper: 0.68, goalW: 120 }, (b) => {
  b.gapsWall(1800, [[60, 110], [290, 110]], 26);
  b.slide(MID, 1700).stand(MID, 1900);
  b.wall(L, 1500, 150, 26).wall(R - 150, 1500, 150, 26);
  b.slide(110, 1380).slide(340, 1360);
  b.sand(140, 1150, 170, 140, true);
  b.gapWall(1050, 170, 110, 26);
  b.chase(100, 950, 120, 155).chase(350, 950, 120, 155);
  b.wall(L, 700, 120, 26).wall(R - 120, 700, 120, 26).wall(190, 640, 70, 26);
  b.slide(110, 560).slide(340, 540);
  b.gapsWall(400, [[60, 110], [280, 110]], 26);
  b.stand(MID, 300).chase(MID, 180, 110, 155);
});
lv(3, 'Sandsturm', { length: 2400, keeper: 0.7, goalW: 120 }, (b) => {
  b.wind(L, 1500, R - L, 600, 900);
  b.sand(L, 1700, 200, 300);
  b.tumble(1900, 2.4).tumble(1650, 2.0, 0.5).tumble(1400, 2.2, 0.2);
  b.stand(300, 1800).chase(130, 1550, 120, 150).stand(330, 1450);
  b.thing(250, 1300).thing(100, 1250);
  b.wind(L, 800, R - L, 500, -900);
  b.sand(R - 200, 900, 200, 300);
  b.tumble(1050, 2.0, 0.6).tumble(800, 1.8, 0.1);
  b.chase(MID, 1100, 120, 155).slide(120, 920).slide(330, 900);
  b.thing(MID, 600);
  b.stand(100, 480).stand(350, 480).chase(MID, 300, 120, 155);
  b.tumble(220, 2.2, 0.3);
});
lv(3, 'Die Schlucht', { length: 2500, keeper: 0.72, goalW: 120 }, (b) => {
  b.river('void', 1900, 140, [[160, 130]]);
  b.watch(MID, 2100, P / 2, 1.1, 2.6);
  b.stand(100, 2150).stand(350, 2150);
  b.watch(110, 1750, P / 2, 0.8, 2.4, 0.3).watch(340, 1750, P / 2, 0.8, 2.4, 0.8);
  b.river('void', 1400, 140, [[L, 110], [R - 110, 110]]);
  b.chase(MID, 1620, 130, 155);
  b.thing(MID, 1300);
  b.watch(MID, 1180, P / 2, 1.2, 2.6);
  b.sand(L, 950, R - L, 120);
  b.slide(110, 1000).slide(340, 1000);
  b.river('void', 700, 130, [[100, 100], [250, 100]]);
  b.chase(MID, 600, 120, 155);
  b.watch(120, 400, P / 2, 0.8, 2.4).watch(330, 400, P / 2, 0.8, 2.4, 0.5);
  b.stand(MID, 220);
});
lv(3, 'Hitzeflimmern', { length: 2500, keeper: 0.74, goalW: 115 }, (b) => {
  b.chase(MID, 2150, 130, 170).chase(100, 1950, 120, 170).chase(350, 1950, 120, 170);
  b.thing(MID, 1830);
  b.sand(L, 1600, R - L, 150);
  b.chase(MID, 1500, 130, 175);
  b.thing(90, 1380).thing(360, 1380);
  b.slide(110, 1250).slide(340, 1250);
  b.chase(100, 1050, 120, 175).chase(350, 1050, 120, 175);
  b.mud(160, 840, 130, 120, true);
  b.chase(MID, 700, 130, 180);
  b.thing(120, 560).thing(330, 560);
  b.chase(100, 420, 120, 175).chase(350, 420, 120, 175);
  b.stand(MID, 240);
});
lv(3, 'Goldgräber', { length: 2700, keeper: 0.76, goalW: 115 }, (b) => {
  b.prop('barrel', 80, 2300, 14).prop('barrel', 370, 2300, 14);
  b.stand(MID, 2350).chase(MID, 2150, 120, 160);
  b.tumble(2000, 2.0).tumble(1850, 2.4, 0.5);
  b.mud(L, 1550, 160, 180, true).mud(R - 160, 1550, 160, 180, true);
  b.slide(MID, 1650);
  b.gapWall(1400, 170, 110, 26);
  b.chase(100, 1280, 120, 165).chase(350, 1280, 120, 165);
  b.watch(MID, 1100, P / 2, 1.1, 2.4);
  b.river('void', 880, 120, [[90, 100], [260, 100]]);
  b.slide(140, 760).slide(310, 760);
  b.sand(L, 520, R - L, 140);
  b.chase(MID, 560, 130, 165);
  b.stand(100, 360).stand(350, 360);
  b.chase(130, 220, 110, 160).chase(320, 220, 110, 160);
});
boss(3, 'Sheriff Staubsturm', { length: 3100, keeper: 0.8, goalW: 115 }, (b) => {
  b.stand(120, 2780).stand(330, 2780).chase(MID, 2620, 120, 160);
  b.tumble(2480, 2.2).tumble(2330, 2.6, 0.4);
  b.slide(110, 2400).slide(340, 2380);
  b.sand(L, 2100, R - L, 150);
  b.chase(100, 2050, 120, 165).chase(350, 2050, 120, 165);
  b.gapsWall(1880, [[60, 100], [290, 100]], 26);
  b.watch(MID, 1780, P / 2, 1.1, 2.6);
  b.boss(MID, 1350, 3, 205);
  b.thing(90, 1550).thing(360, 1550).thing(90, 1150).thing(360, 1150);
  b.mud(180, 1100, 90, 70, true);
  b.tumble(960, 2.0, 0.2);
  b.patrol(70, 880, 380, 880, 130);
  b.slide(MID, 760);
  b.chase(110, 620, 120, 165).chase(340, 620, 120, 165);
  b.river('void', 470, 90, [[150, 150]]);
  b.stand(100, 330).stand(350, 330).chase(MID, 230, 110, 165);
  b.slide(110, 180).slide(340, 180);
});

// ================================================================ World 5: Tempel-Dschungel
lv(4, 'Matschweg', { length: 2000, keeper: 0.72, goalW: 125 }, (b) => {
  b.mud(L, 1450, R - L, 200);
  b.stand(130, 1550).stand(320, 1550).patrol(70, 1350, 380, 1350, 90);
  b.thing(110, 1250).thing(340, 1250);
  b.mud(120, 900, 210, 200, true);
  b.chase(80, 1000, 110, 155).chase(370, 1000, 110, 155);
  b.slide(MID, 780);
  b.wall(L, 600, 130, 28).wall(R - 130, 600, 130, 28);
  b.stand(MID, 480).chase(100, 330, 110, 155).chase(350, 330, 110, 155);
  b.stand(MID, 200);
});
lv(4, 'Der Fluss', { length: 2100, keeper: 0.74, goalW: 120 }, (b) => {
  b.river('water', 1500, 130, [[90, 90], [270, 90]]);
  b.stand(150, 1700).stand(300, 1700);
  b.patrol(70, 1400, 380, 1400, 120);
  b.chase(MID, 1250, 120, 155);
  b.river('water', 950, 140, [[175, 100]]);
  b.stand(100, 1150).stand(350, 1150);
  b.patrol(380, 850, 70, 850, 120);
  b.mud(L, 600, 150, 140, true).mud(R - 150, 600, 150, 140, true);
  b.slide(MID, 650);
  b.river('water', 380, 100, [[L, 120], [R - 120, 120]]);
  b.chase(MID, 280, 120, 155).stand(100, 200).stand(350, 200);
});
lv(4, 'Schwingende Stämme', { length: 2200, keeper: 0.76, goalW: 120, hint: 'Pass auf die schwingenden Stämme auf!' }, (b) => {
  b.swing('log', MID, 1700, 150, 0.9, 3.0);
  b.stand(100, 1850).stand(350, 1850);
  b.chase(MID, 1550, 110, 150);
  b.swing('log', MID, 1300, 160, 1.0, 2.6, 0);
  b.thing(80, 1150).thing(370, 1150);
  b.mud(140, 1000, 170, 120, true);
  b.slide(110, 1050).slide(340, 1050);
  b.swing('log', 130, 800, 110, 0.8, 2.2).swing('log', 320, 800, 110, 0.8, 2.2);
  b.chase(MID, 650, 120, 155);
  b.swing('log', MID, 450, 150, 1.1, 3.2);
  b.stand(100, 300).stand(350, 300).chase(MID, 200, 110, 155);
});
lv(4, 'Tempeltore', { length: 2300, keeper: 0.78, goalW: 120 }, (b) => {
  b.gapWall(1850, 170, 110, 30);
  b.watch(MID, 1760, P / 2, 1.0, 2.6);
  b.prop('pillar', 120, 1650, 17).prop('pillar', 330, 1650, 17);
  b.watch(100, 1500, P / 2, 0.8, 2.4, 0.3).watch(350, 1500, P / 2, 0.8, 2.4, 0.8);
  b.gapsWall(1350, [[60, 110], [280, 110]], 30);
  b.stand(MID, 1220);
  b.mud(L, 1000, R - L, 120);
  b.watch(MID, 900, P / 2, 1.2, 2.6, 0.2);
  b.gapWall(750, 170, 110, 30);
  b.slide(110, 640).slide(340, 640);
  b.prop('pillar', MID, 520, 17);
  b.watch(120, 380, P / 2, 0.8, 2.4).watch(330, 380, P / 2, 0.8, 2.4, 0.5);
  b.chase(MID, 220, 110, 155);
});
lv(4, 'Lianen-Pfad', { length: 2400, keeper: 0.8, goalW: 115 }, (b) => {
  for (const [x, y] of [[80, 2000], [225, 2050], [370, 2000], [150, 1880], [300, 1880], [80, 1760], [370, 1760]] as const) b.thing(x, y);
  b.stand(MID, 1920).chase(MID, 1660, 110, 150);
  b.mud(L, 1450, R - L, 150);
  b.chase(100, 1450, 110, 160).chase(350, 1450, 110, 160);
  for (const [x, y] of [[130, 1250], [320, 1250], [225, 1150], [90, 1050], [360, 1050]] as const) b.thing(x, y);
  b.slide(MID, 980);
  b.swing('log', MID, 820, 140, 0.9, 2.6);
  b.chase(110, 650, 120, 160).chase(340, 650, 120, 160);
  b.thing(MID, 520);
  b.stand(100, 380).stand(350, 380).chase(MID, 250, 120, 160);
});
lv(4, 'Fallgruben', { length: 2500, keeper: 0.82, goalW: 115 }, (b) => {
  b.hole(60, 1950, 90, 90).hole(300, 1950, 90, 90);
  b.slide(MID, 2050);
  b.hole(180, 1720, 90, 90);
  b.slide(80, 1750).slide(370, 1750);
  b.stand(MID, 1580);
  b.hole(L, 1380, 120, 120).hole(R - 120, 1380, 120, 120);
  b.chase(MID, 1300, 120, 160);
  b.mud(150, 1100, 150, 110, true);
  b.slide(90, 1100).slide(360, 1080);
  b.hole(150, 850, 150, 100);
  b.chase(80, 800, 110, 160).chase(370, 800, 110, 160);
  b.hole(60, 580, 100, 90).hole(290, 580, 100, 90);
  b.slide(MID, 560);
  b.stand(110, 330).stand(340, 330).slide(MID, 200);
});
lv(4, 'Drehstamm', { length: 2500, keeper: 0.84, goalW: 115 }, (b) => {
  b.spinner('log', MID, 2000, 120, 1.3);
  b.stand(130, 2230).stand(320, 2230);
  b.mud(L, 1720, R - L, 120);
  b.patrol(70, 1640, 380, 1640, 90);
  b.spinner('log', 120, 1450, 85, -1.6).spinner('log', 330, 1450, 85, 1.6);
  b.slide(MID, 1300);
  b.river('water', 1100, 110, [[170, 110]]);
  b.chase(90, 1000, 110, 160).chase(360, 1000, 110, 160);
  b.spinner('log', MID, 780, 130, 1.1, 0.5);
  b.stand(80, 620).stand(370, 620);
  b.mud(150, 420, 150, 120, true);
  b.chase(MID, 340, 120, 160).slide(110, 200).slide(340, 200);
});
lv(4, 'Wasserfall', { length: 2600, keeper: 0.86, goalW: 110 }, (b) => {
  b.river('water', 2000, 140, [[150, 150]]);
  b.swing('log', MID, 2070, 70, 0.9, 2.4, P / 2);
  b.stand(100, 2250).stand(350, 2250);
  b.chase(MID, 1880, 120, 160);
  b.sand(L, 1690, R - L, 90);
  b.slide(90, 1600).slide(360, 1600);
  b.river('water', 1350, 140, [[L, 120], [R - 120, 120]]);
  b.chase(MID, 1500, 130, 165);
  b.watch(MID, 1200, P / 2, 1.2, 2.6);
  b.spinner('log', MID, 1000, 110, 1.4);
  b.chase(90, 880, 110, 165).chase(360, 880, 110, 165);
  b.river('water', 620, 120, [[100, 100], [250, 100]]);
  b.slide(MID, 520);
  b.stand(100, 360).stand(350, 360).chase(MID, 220, 120, 165);
});
lv(4, 'Goldener Pfad', { length: 2800, keeper: 0.88, goalW: 110 }, (b) => {
  b.gapWall(2350, 170, 110, 30);
  b.chase(MID, 2250, 120, 160);
  b.swing('log', MID, 2080, 150, 1.0, 2.8);
  b.slide(100, 1950).slide(350, 1950);
  b.mud(L, 1700, 170, 160, true).mud(R - 170, 1700, 170, 160, true);
  b.watch(MID, 1780, P / 2, 1.1, 2.4);
  b.hole(160, 1500, 130, 90);
  b.chase(80, 1450, 110, 165).chase(370, 1450, 110, 165);
  b.spinner('log', MID, 1250, 120, -1.3);
  b.river('water', 1000, 120, [[80, 100], [270, 100]]);
  b.slide(MID, 900);
  b.prop('pillar', 110, 760, 17).prop('pillar', 340, 760, 17);
  b.chase(MID, 650, 130, 170);
  b.gapsWall(480, [[60, 110], [280, 110]], 30);
  b.stand(100, 330).stand(350, 330);
  b.chase(130, 210, 110, 165).chase(320, 210, 110, 165);
});
boss(4, 'Wächter Tonko', { length: 3200, keeper: 0.9, goalW: 110 }, (b) => {
  b.stand(100, 2900).stand(350, 2900).chase(MID, 2750, 120, 160);
  b.river('water', 2550, 120, [[90, 100], [260, 100]]);
  b.slide(140, 2450).slide(310, 2450);
  b.swing('log', MID, 2280, 150, 1.0, 2.6);
  b.patrol(60, 2160, 390, 2160, 110).stand(MID, 2060);
  b.mud(L, 1960, 130, 100, true).mud(R - 130, 1960, 130, 100, true);
  b.watch(MID, 1880, P / 2, 1.1, 2.4);
  b.gapWall(1760, 170, 110, 30);
  b.boss(MID, 1350, 3, 210);
  b.prop('pillar', 90, 1550, 17).prop('pillar', 360, 1550, 17).prop('pillar', 90, 1150, 17).prop('pillar', 360, 1150, 17);
  b.mud(175, 1100, 100, 70, true);
  b.spinner('log', MID, 950, 110, 1.2);
  b.chase(100, 820, 110, 165).chase(350, 820, 110, 165);
  b.river('water', 640, 100, [[170, 110]]);
  b.slide(110, 540).slide(340, 540);
  b.watch(MID, 430, P / 2, 1.1, 2.4);
  b.stand(100, 300).stand(350, 300).chase(MID, 200, 110, 165);
});

// ================================================================ World 6: Neon-Arena
lv(5, 'Lichtschranke', { length: 2000, keeper: 0.82, goalW: 120, hint: 'Laser blinken kurz vorher. Dann warten!' }, (b) => {
  b.laserRow(1600, L, R, 2.4, 0.5);
  b.stand(130, 1700).stand(320, 1700);
  b.laserRow(1350, L, R, 2.0, 0.45, 0.5);
  b.chase(MID, 1250, 120, 155);
  b.wall(L, 1100, 140, 26).wall(R - 140, 1100, 140, 26);
  b.laserRow(1110, 162, 288, 1.8, 0.5);
  b.stand(100, 950).stand(350, 950);
  b.laserRow(800, L, R, 2.2, 0.4, 0.3);
  b.slide(MID, 680);
  b.laserRow(500, L, R, 2.0, 0.5, 0.7);
  b.stand(110, 380).stand(340, 380).chase(MID, 230, 120, 155);
});
lv(5, 'Flipper', { length: 2100, keeper: 0.84, goalW: 120 }, (b) => {
  b.bumper(100, 1700).bumper(MID, 1640).bumper(350, 1700);
  b.stand(160, 1550).stand(290, 1550);
  b.bumper(70, 1400).bumper(380, 1400).bumper(MID, 1330, 20);
  b.chase(100, 1220, 110, 155).chase(350, 1220, 110, 155);
  b.bumper(160, 1050).bumper(290, 1050);
  b.slide(MID, 920);
  b.bumper(MID, 760, 22, { dx: 140, dy: 0, period: 2.4 });
  b.bumper(MID - 140, 600, 18, { dx: 280, dy: 0, period: 3.0 });
  b.stand(100, 480).stand(350, 480);
  b.bumper(MID, 360);
  b.chase(110, 250, 110, 155).chase(340, 250, 110, 155);
});
lv(5, 'Schiebewände', { length: 2200, keeper: 0.86, goalW: 115 }, (b) => {
  b.mover(L, 1750, 170, 26, 236, 0, 2.6);
  b.patrol(70, 1850, 380, 1850, 110);
  b.mover(R - 170, 1550, 170, 26, -236, 0, 2.2);
  b.stand(MID, 1450);
  b.mover(L, 1300, 140, 26, 0, 0, 1).mover(R - 140, 1300, 140, 26, 0, 0, 1);
  b.mover(170, 1180, 110, 26, 0, 110, 2.4);
  b.patrol(70, 1050, 380, 1050, 130);
  b.mover(L, 850, 120, 26, 286, 0, 2.0, 0.5);
  b.chase(MID, 720, 120, 160);
  b.mover(R - 160, 560, 160, 26, -246, 0, 2.4);
  b.patrol(380, 420, 70, 420, 130);
  b.stand(100, 260).stand(350, 260);
});
lv(5, 'Laser-Rotor', { length: 2300, keeper: 0.88, goalW: 115 }, (b) => {
  b.spinner('laser', MID, 1850, 120, 1.0);
  b.stand(80, 2000).stand(370, 2000);
  b.chase(MID, 1650, 110, 155);
  b.spinner('laser', 120, 1400, 80, -1.4).spinner('laser', 330, 1400, 80, 1.4);
  b.slide(MID, 1250);
  b.bumper(80, 1100).bumper(370, 1100);
  b.spinner('laser', MID, 950, 130, 0.9, P / 2);
  b.chase(90, 780, 110, 160).chase(360, 780, 110, 160);
  b.laserRow(620, L, R, 2.2, 0.45);
  b.spinner('laser', MID, 450, 100, -1.2);
  b.stand(80, 300).stand(370, 300).chase(MID, 200, 110, 160);
});
lv(5, 'Glasboden', { length: 2400, keeper: 0.9, goalW: 115 }, (b) => {
  b.ice(L, 1500, R - L, 600);
  b.hole(60, 1850, 110, 110).hole(280, 1800, 110, 110);
  b.watch(MID, 2000, P / 2, 1.1, 2.6);
  b.watch(100, 1650, P / 2, 0.8, 2.4, 0.4).watch(350, 1650, P / 2, 0.8, 2.4, 0.9);
  b.hole(170, 1550, 110, 90);
  b.chase(MID, 1420, 120, 160);
  b.ice(L, 800, R - L, 450);
  b.hole(L, 1100, 120, 100).hole(R - 120, 1050, 120, 100);
  b.watch(MID, 1150, P / 2, 1.2, 2.6, 0.2);
  b.hole(180, 820, 90, 80);
  b.patrol(70, 740, 380, 740, 90);
  b.watch(120, 560, P / 2, 0.8, 2.4).watch(330, 560, P / 2, 0.8, 2.4, 0.5);
  b.stand(MID, 400).chase(100, 250, 110, 160).chase(350, 250, 110, 160);
});
lv(5, 'Neon-Jagd', { length: 2500, keeper: 0.92, goalW: 110 }, (b) => {
  b.chase(MID, 2150, 130, 175).chase(100, 1980, 120, 175).chase(350, 1980, 120, 175);
  b.bumper(MID, 1850);
  b.laserRow(1700, L, R, 2.0, 0.4);
  b.chase(MID, 1550, 130, 180);
  b.bumper(90, 1420).bumper(360, 1420);
  b.slide(110, 1280).slide(340, 1280);
  b.mover(L, 1100, 140, 26, 266, 0, 2.4);
  b.chase(100, 1000, 120, 180).chase(350, 1000, 120, 180);
  b.bumper(MID, 840, 20);
  b.chase(MID, 700, 130, 185);
  b.laserRow(560, L, R, 2.2, 0.45, 0.5);
  b.chase(100, 420, 120, 180).chase(350, 420, 120, 180);
  b.stand(MID, 240);
});
lv(5, 'Laser-Labyrinth', { length: 2600, keeper: 0.94, goalW: 110 }, (b) => {
  b.gapsWall(2150, [[60, 110], [280, 110]], 26);
  b.laserRow(2163, 60, 170, 1.8, 0.5).laserRow(2163, 280, 390, 1.8, 0.5, 0.5);
  b.stand(MID, 2280);
  b.wall(L, 1900, 160, 26).wall(R - 160, 1900, 160, 26);
  b.laserRow(1912, 182, 268, 2.0, 0.45, 0.4);
  b.chase(MID, 1780, 120, 165);
  b.wall(130, 1600, 26, 160).wall(294, 1600, 26, 160);
  b.laser(156, 1680, 138, 8, 2.2, 0.4, 0.2);
  b.slide(70, 1640).slide(380, 1640);
  b.gapWall(1380, 170, 110, 26);
  b.chase(100, 1260, 110, 170).chase(350, 1260, 110, 170);
  b.spinner('laser', MID, 1050, 110, 1.1);
  b.wall(L, 820, 130, 26).wall(R - 130, 820, 130, 26);
  b.laserRow(832, 152, 298, 2.4, 0.4, 0.6);
  b.watch(MID, 700, P / 2, 1.1, 2.4);
  b.gapsWall(520, [[60, 110], [280, 110]], 26);
  b.stand(100, 360).stand(350, 360).chase(MID, 230, 110, 170);
});
lv(5, 'Turbo-Wind', { length: 2700, keeper: 0.96, goalW: 110 }, (b) => {
  b.wind(L, 1900, R - L, 400, 1300);
  b.hole(R - 120, 1950, 120, 260);
  b.stand(100, 2150).chase(200, 1950, 110, 165);
  b.bumper(120, 1850);
  b.wind(L, 1350, R - L, 400, -1300);
  b.hole(L, 1400, 120, 260);
  b.chase(320, 1600, 110, 170).slide(300, 1400);
  b.ice(L, 900, R - L, 300);
  b.laserRow(1100, L, R, 2.2, 0.4);
  b.wind(L, 900, R - L, 300, 0, 600);
  b.chase(MID, 1000, 120, 170);
  b.hole(170, 780, 110, 90);
  b.slide(90, 760).slide(360, 760);
  b.wind(L, 350, R - L, 260, 900);
  b.hole(R - 90, 330, 90, 260);
  b.chase(130, 500, 110, 170).stand(250, 380).chase(150, 230, 110, 170);
});
lv(5, 'Finale Furioso', { length: 2900, keeper: 0.98, goalW: 105 }, (b) => {
  b.laserRow(2500, L, R, 2.2, 0.45);
  b.chase(MID, 2400, 120, 170);
  b.bumper(90, 2280).bumper(360, 2280);
  b.slide(MID, 2180);
  b.mover(L, 2000, 150, 26, 256, 0, 2.4);
  b.chase(100, 1880, 110, 175).chase(350, 1880, 110, 175);
  b.spinner('laser', MID, 1680, 110, 1.2);
  b.ice(L, 1350, R - L, 200);
  b.hole(160, 1420, 130, 70);
  b.watch(100, 1350, P / 2, 0.8, 2.4).watch(350, 1350, P / 2, 0.8, 2.4, 0.5);
  b.wind(L, 1100, R - L, 160, 1000);
  b.hole(R - 80, 1080, 80, 200);
  b.slide(130, 1000).slide(300, 1000);
  b.gapWall(820, 170, 110, 26);
  b.laserRow(832, 192, 258, 1.8, 0.4);
  b.chase(MID, 700, 130, 180);
  b.bumper(MID, 560, 20, { dx: 120, dy: 0, period: 2.2, phase: 0.25 });
  b.chase(100, 420, 120, 180).chase(350, 420, 120, 180);
  b.stand(MID, 260).slide(110, 180).slide(340, 180);
});
boss(5, 'Mega-Max 3000', { length: 3300, keeper: 1, goalW: 105 }, (b) => {
  b.stand(100, 3000).stand(350, 3000).chase(MID, 2850, 120, 170);
  b.laserRow(2700, L, R, 2.2, 0.45);
  b.slide(110, 2580).slide(340, 2580);
  b.bumper(MID, 2450, 20);
  b.chase(90, 2330, 110, 175).chase(360, 2330, 110, 175);
  b.spinner('laser', MID, 2120, 100, 1.1);
  b.watch(100, 1960, P / 2, 0.8, 2.4).watch(350, 1960, P / 2, 0.8, 2.4, 0.5);
  b.gapWall(1820, 170, 110, 26);
  b.boss(MID, 1350, 4, 220);
  b.bumper(80, 1580).bumper(370, 1580).bumper(80, 1120).bumper(370, 1120);
  b.hole(185, 1060, 80, 50);
  b.mover(L, 900, 130, 26, 276, 0, 2.4);
  b.chase(100, 800, 110, 175).chase(350, 800, 110, 175);
  b.laserRow(650, L, R, 2.0, 0.4, 0.5);
  b.slide(110, 540).slide(340, 540);
  b.chase(MID, 430, 120, 180);
  b.stand(100, 300).stand(350, 300);
  b.chase(130, 200, 110, 175).chase(320, 200, 110, 175);
});

export const LEVELS: readonly LevelSpec[] = out;

export function getLevel(n: number): LevelSpec {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, n - 1))];
}
