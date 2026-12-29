// Room 7: Simulation bench (off the avionics bay, +Y). Hardware-in-the-loop testing.

import { hatch, station, thing } from '../helpers.js';

export default {
  id: 'sim',
  name: 'Simulation bench',
  faces: {
    '+y': {
      image: 'assets/rooms/sim_+y.webp',
      placeholder: 'Far end: a scale model of the ship on a turntable, wired to a flight computer twin.',
      hotspots: [station('hil', 'Hardware-in-the-loop rig', [24, 26, 72, 49], 'HIL rig: the flight build drives the scale model.')],
    },
    '-y': {
      image: 'assets/rooms/sim_-y.webp',
      placeholder: 'Hatch back to the avionics bay.',
      hotspots: [hatch('avionics', 'Hatch to the avionics bay')],
    },
    '+x': {
      image: 'assets/rooms/sim_+x.webp',
      placeholder: 'The test PC, a printer with a curl of test reports.',
      hotspots: [station('test-pc', 'Test PC', [16, 25, 75, 38], 'Test PC: run the test cases, read pass or fail.')],
    },
    '-x': {
      image: 'assets/rooms/sim_-x.webp',
      placeholder: 'An oscilloscope showing commanded and measured rate.',
      hotspots: [station('sim-scope', 'Oscilloscope', [14, 26, 62, 40], 'Oscilloscope: commanded versus measured rate. Watch the signs.')],
    },
    '+z': {
      image: 'assets/rooms/sim_+z.webp',
      placeholder: 'Overhead: cable trays, a tangle of test leads, and a porthole.',
      hotspots: [thing('porthole', 'Porthole', [39, 39, 23, 23], 'The radiator truss sweeps past, its panels glowing dull red against the stars.')],
    },
    '-z': {
      image: 'assets/rooms/sim_-z.webp',
      placeholder: 'Floor: stowage with spare model parts.',
      hotspots: [thing('spare-parts', 'Spare model parts', [32, 43, 37, 22], 'A tiny cargo vehicle for the scale model. The real one is gone.')],
    },
  },
  zooms: {},
};
