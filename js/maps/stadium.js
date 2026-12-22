import { GROUND_Y } from '../config.js';

export default {
  id: 'stadium',
  name: 'Stunt Arena',
  tag: 'CLASSIC',
  dotColor: '#38bdf8',
  gravityScale: 1.0,
  windStrength: 1.0,
  outerBg: { dark: '#0b1120', light: '#dbeafe' },
  desc: 'Balanced crate cover & elevated mid-field platform.',
  obstacles: [
    { x: 604, y: GROUND_Y - 76, w: 72, h: 76, kind: 'crate', label: 'BARRIER' },
    { x: 525, y: 360, w: 230, h: 24, kind: 'platform', label: 'PLATFORM' }
  ]
};
