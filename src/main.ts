import './style.css';
import { App } from './core/app';
import { DeviceSelectScene } from './scenes/deviceSelect';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const app = new App(canvas);
app.start(new DeviceSelectScene(app));
