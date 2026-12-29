// Room 5: Control room (fore of the node, +X). Design and analysis.

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'control',
  name: 'Control room',
  faces: {
    '+x': {
      image: 'assets/rooms/control_+x.webp',
      placeholder: 'Hatch forward to the bridge.',
      hotspots: [hatch('bridge', 'Hatch to the bridge')],
    },
    '-x': {
      image: 'assets/rooms/control_-x.webp',
      placeholder: 'Hatch back to the central node.',
      hotspots: [hatch('node', 'Hatch to the central node')],
    },
    '+y': {
      image: 'assets/rooms/control_+y.webp',
      placeholder: 'The design workstation: big plotting display, step response and Bode plots.',
      hotspots: [station('design-pc', 'Design workstation', [16, 19, 71, 43], 'Design workstation: tune the PID gains against the new model.')],
    },
    '-y': {
      image: 'assets/rooms/control_-y.webp',
      placeholder: 'A wall of telemetry: attitude, body rates, course error, reactor and drive.',
      hotspots: [thing('telemetry', 'Telemetry wall', [11, 20, 77, 48], 'Body rate 2.0 deg/s, yaw. The drive is thrusting off-axis and the course error keeps growing. Reactor at 18 %, emergency output.')],
    },
    '+z': {
      image: 'assets/rooms/control_+z.webp',
      placeholder: 'Ceiling: light panels, an access panel to the antenna mount, and a porthole.',
      hotspots: [
        thing('antenna-panel', 'Antenna access panel', [23, 38, 21, 21], 'Access to the high-gain antenna mount. The drive motors are parked.'),
        thing('porthole', 'Porthole', [57, 36, 24, 24], 'The antenna dish just outside, pointing at nothing as the stars wheel behind it.'),
      ],
    },
    '-z': {
      image: 'assets/rooms/control_-z.webp',
      placeholder: 'A whiteboard fixed to the floor panel, covered in your handwriting.',
      hotspots: [thing('whiteboard', 'Whiteboard', [24, 30, 52, 34], 'Your handwriting: "Re-identify the plant after ANY docking change."')],
    },
  },
  zooms: {},
};
