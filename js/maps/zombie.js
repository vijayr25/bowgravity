import { GROUND_Y } from '../config.js';

export default {
  id: 'zombie',
  name: 'Zombie Land',
  tag: 'SPOOKY',
  dotColor: '#4ade80',
  gravityScale: 1.0,
  windStrength: 0.75,
  outerBg: { dark: '#0f0b1a', light: '#0f0b1a' },
  desc: 'Haunted crypt tombstone, ankle graves & iron arch.',
  obstacles: [
    { x: 606, y: GROUND_Y - 94, w: 68, h: 94, kind: 'tombstone' },
    { x: 515, y: GROUND_Y - 42, w: 32, h: 42, kind: 'grave' },
    { x: 733, y: GROUND_Y - 42, w: 32, h: 42, kind: 'grave' },
    { x: 540, y: 335, w: 200, h: 24, kind: 'ironbar' }
  ]
};
