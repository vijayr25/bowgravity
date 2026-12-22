import { GROUND_Y } from '../config.js';

export default {
  id: 'desert',
  name: 'Desert Pyramids',
  tag: 'PYRAMIDS',
  dotColor: '#f59e0b',
  gravityScale: 1.0,
  windStrength: 1.55,
  outerBg: { dark: '#2a180a', light: '#fde68a' },
  desc: 'Stepped sandstone pyramid & ancient floating lintel.',
  obstacles: [
    { x: 560, y: GROUND_Y - 40, w: 160, h: 40, kind: 'sandstone' },
    { x: 590, y: GROUND_Y - 80, w: 100, h: 40, kind: 'sandstone' },
    { x: 620, y: GROUND_Y - 112, w: 40, h: 32, kind: 'goldcap' },
    { x: 545, y: 322, w: 190, h: 26, kind: 'sandlintel' }
  ]
};
