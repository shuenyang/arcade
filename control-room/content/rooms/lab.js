// Room 4: Dynamics lab (node, +Z). System identification on the spare wheel.

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'lab',
  name: 'Dynamics lab',
  faces: {
    '+z': {
      image: 'assets/rooms/lab_+z.webp',
      placeholder: 'Far end: a spare reaction wheel clamped in a test rig, cables to a breakout box.',
      hotspots: [station('wheel-rig', 'Reaction wheel test rig', [27, 33, 46, 45], 'Spare reaction wheel on its test rig. Pulse it and record the response.')],
    },
    '-z': {
      image: 'assets/rooms/lab_-z.webp',
      placeholder: 'Hatch back down to the central node.',
      hotspots: [hatch('node', 'Hatch to the central node')],
    },
    '+x': {
      image: 'assets/rooms/lab_+x.webp',
      placeholder: 'An oscilloscope and a signal generator on a rack.',
      hotspots: [station('scope', 'Oscilloscope', [10, 30, 42, 28], 'Oscilloscope: wheel speed and gyro rate traces.'), thing('siggen', 'Signal generator', [60, 38, 28, 18], 'Signal generator. Step, pulse, sine.')],
    },
    '-x': {
      image: 'assets/rooms/lab_-x.webp',
      placeholder: 'A modeling workstation, two monitors, a keyboard strapped down.',
      hotspots: [station('model-pc', 'Modeling workstation', [19, 26, 62, 32], 'Modeling workstation: fit inertia and time constant to the recorded data.')],
    },
    '+y': {
      image: 'assets/rooms/lab_+y.webp',
      placeholder: 'Instrument racks: power supplies, a data logger.',
      hotspots: [],
    },
    '-y': {
      image: 'assets/rooms/lab_-y.webp',
      placeholder: 'A porthole. A radiator panel swings past.',
      hotspots: [thing('porthole', 'Porthole', [33, 26, 33, 33], 'Stars sliding past. A radiator panel swings into view, glowing dull red, and out again.')],
    },
  },
  zooms: {},
};
