// Room 8: Bridge (fore end, +X). Close the loop live; make the call.

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'bridge',
  name: 'Bridge',
  faces: {
    '+x': {
      placeholder: 'The forward window dome. Stars wheel past; the Sun sweeps through every three minutes.',
      hotspots: [thing('window', 'Forward windows', [14, 14, 72, 72], 'Stars wheel past the dome. When the station is still, Earth will sit right there.')],
    },
    '-x': { placeholder: 'Hatch back to the control room.', hotspots: [hatch('control', 'Hatch to the control room')] },
    '+y': {
      placeholder: 'The antenna pointing console.',
      hotspots: [station('antenna', 'Antenna pointing console', [22, 26, 56, 44], 'Antenna pointing console: point home and make the call.')],
    },
    '-y': {
      placeholder: 'Main telemetry consoles: attitude, rates, wheel speeds, battery.',
      hotspots: [station('main-consoles', 'Main telemetry consoles', [12, 22, 76, 50], 'Main consoles: switch the new controller on and watch the station settle.')],
    },
    '+z': { placeholder: 'Upper windows. The solar array truss swings across the view.', hotspots: [] },
    '-z': { placeholder: 'Lower windows. Nothing but stars, sliding.', hotspots: [] },
  },
  zooms: {},
};
