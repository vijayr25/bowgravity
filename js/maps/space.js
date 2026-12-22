import { GROUND_Y } from '../config.js';

export default {
  id: 'space',
  name: 'Lunar Space',
  tag: 'LOW-G 0.56×',
  dotColor: '#a78bfa',
  gravityScale: 0.56,
  windStrength: 0.25,
  outerBg: { dark: '#050816', light: '#050816' },
  desc: 'Low-gravity trick shots, soaring arcs & dual solar decks.',
  obstacles: [
    { x: 608, y: GROUND_Y - 68, w: 64, h: 68, kind: 'scificrate' },
    { x: 465, y: 345, w: 135, h: 22, kind: 'solar' },
    { x: 680, y: 395, w: 135, h: 22, kind: 'solar' }
  ]
};
