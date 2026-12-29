// Room 2: Central node. Six hatches, one per face. Detumble puzzle (thrusters)
// goes on the fore wall; the nadir hatch is the twist's first clue. The archive
// hatch (port) stays sealed until the game is won (flag 'game-won').

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'node',
  name: 'Central node',
  faces: {
    '+x': {
      image: 'assets/rooms/node_+x.webp',
      placeholder: 'Hatch to the control room. Beside it, the emergency thruster panel with a propellant gauge.',
      hotspots: [
        hatch('control', 'Hatch to the control room'),
        station('rcs', 'Thruster panel', [73, 26, 19, 37], 'Emergency thruster panel. Pulse the thrusters to damp the spin. Propellant 64 %.'),
      ],
    },
    '-x': {
      image: 'assets/rooms/node_-x.webp',
      placeholder: 'Hatch to the avionics bay. Beside it, a rate gyro display.',
      hotspots: [
        hatch('avionics', 'Hatch to the avionics bay'),
        thing('gyro', 'Rate gyro display', [8, 33, 19, 24], 'Body rates: roll 0.1, pitch -0.3, yaw 2.0 deg/s. A flat spin about the yaw axis.'),
      ],
    },
    '+y': {
      image: 'assets/rooms/node_+y.webp',
      placeholder: 'Hatch to the sleep bay.',
      hotspots: [hatch('sleep', 'Hatch to the sleep bay')],
    },
    '-y': {
      image: 'assets/rooms/node_-y.webp',
      placeholder: 'Hatch to the engineering archive, sealed, an amber sign above it.',
      variants: [{ when: 'game-won', image: 'assets/rooms/node_-y_open.webp', placeholder: 'Hatch to the engineering archive, open.' }],
      hotspots: [
        { ...thing('archive-sealed', 'Hatch to the engineering archive', [29, 27, 42, 47], 'ARCHIVE SEALED. Opens once the ship is back under control.'), when: '!game-won' },
        hatch('archive', 'Hatch to the engineering archive', { when: 'game-won' }),
      ],
    },
    '+z': {
      image: 'assets/rooms/node_+z.webp',
      placeholder: 'Hatch overhead to the dynamics lab.',
      hotspots: [hatch('lab', 'Hatch to the dynamics lab')],
    },
    '-z': {
      image: 'assets/rooms/node_-z.webp',
      placeholder: 'The nadir hatch to the cargo port, sealed, a status strip glowing amber.',
      hotspots: [
        thing(
          'cargo-hatch',
          'Hatch to the cargo port',
          [29, 27, 42, 47],
          'Status: NO PRESSURE BEYOND HATCH. VESTA: "The cargo vehicle is docked and nominal."',
        ),
      ],
    },
  },
  zooms: {},
};
