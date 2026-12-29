// Room 6: Avionics bay (aft of the node, -X). Implementation.

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'avionics',
  name: 'Avionics bay',
  faces: {
    '-x': {
      image: 'assets/rooms/avionics_-x.webp',
      placeholder: 'Hatch aft to the service module, sealed.',
      hotspots: [thing('service-hatch', 'Hatch to the service module', [29, 27, 42, 47], 'SERVICE MODULE. Propellant tanks and thrusters. No crew access.')],
    },
    '+x': {
      image: 'assets/rooms/avionics_+x.webp',
      placeholder: 'Hatch back to the central node.',
      hotspots: [hatch('node', 'Hatch to the central node')],
    },
    '+y': {
      image: 'assets/rooms/avionics_+y.webp',
      placeholder: 'Hatch to the simulation bench.',
      hotspots: [hatch('sim', 'Hatch to the simulation bench')],
    },
    '-y': {
      image: 'assets/rooms/avionics_-y.webp',
      placeholder: 'Flight computer racks, status lights; one bank flashes amber.',
      hotspots: [station('flight-computer', 'Flight computer rack', [1, 4, 98, 92], 'Flight computer. Memory bank 2 flashes amber: where the upset hit.')],
    },
    '+z': {
      image: 'assets/rooms/avionics_+z.webp',
      placeholder: 'Overhead: a serial console on a fold-out arm.',
      hotspots: [station('serial', 'Serial console', [32, 37, 36, 27], 'Serial console: choose the sample rate and flash the new build.')],
    },
    '-z': {
      image: 'assets/rooms/avionics_-z.webp',
      placeholder: 'Floor: a logic analyzer clipped to a test port.',
      hotspots: [station('logic', 'Logic analyzer', [40, 35, 34, 23], 'Logic analyzer: does the control loop meet its sample period?')],
    },
  },
  zooms: {},
};
