// Room 3: Engineering archive (node, -Y). Sealed until the game is won (flag
// 'game-won', to be set by the bridge finale). Then it holds the engineer's
// notebook: every learning card, pinned up on the far wall.

import { hatch, thing } from '../helpers.js';

// The learning cards (story bible, "Card set"). The card art and full content come later.
const CARDS = [
  ['01', 'Reading a fault log', 'Sleep bay'],
  ['02', 'Angular momentum and the tumble', 'Central node'],
  ['03', 'Detumbling with thrusters', 'Central node'],
  ['04', 'From requirements to numbers', 'Archive'],
  ['05', 'System identification', 'Dynamics lab'],
  ['06', 'The rigid-body plant', 'Dynamics lab'],
  ['07', 'PID control', 'Control room'],
  ['08', 'Frequency response and margins', 'Control room'],
  ['09', 'Why the old gains failed', 'Control room'],
  ['10', 'Sampling and discretization', 'Avionics bay'],
  ['11', 'Saturation and windup', 'Avionics bay'],
  ['12', 'Hardware-in-the-loop testing', 'Simulation bench'],
  ['13', 'Mode logic and handover', 'Central node, Bridge'],
  ['14', 'Closing the loop', 'Bridge'],
];

export default {
  id: 'archive',
  name: 'Engineering archive',
  faces: {
    '-y': {
      image: 'assets/rooms/archive_-y.webp',
      placeholder: "Far wall: the engineer's notebook, every learning card pinned up; binders strapped in below.",
      hotspots: [
        { id: 'cards', label: 'Learning cards', rect: [11, 16, 78, 47], onClick: [{ zoom: 'card-index' }] },
        thing('binders', 'Binders', [0, 63, 100, 22], 'Design reviews, test reports, interface specs. Years of the voyage on paper.'),
      ],
    },
    '+y': {
      image: 'assets/rooms/archive_+y.webp',
      placeholder: 'Hatch back to the central node.',
      hotspots: [hatch('node', 'Hatch to the central node')],
    },
    '+x': {
      image: 'assets/rooms/archive_+x.webp',
      placeholder: 'An old document terminal with a cracked screen, a drink pouch strapped to the desk.',
      hotspots: [thing('terminal', 'Document terminal', [18, 23, 46, 39], 'The document system: every spec and design review since launch. The screen cracked years ago.')],
    },
    '-x': {
      image: 'assets/rooms/archive_-x.webp',
      placeholder: 'A cabinet labelled ACS GAIN RECORDS, binders beside it.',
      hotspots: [thing('records', 'Gain records cabinet', [18, 11, 38, 84], 'ACS GAIN RECORDS. The backup gains that looked like the quick fix, and nearly were not.')],
    },
    '+z': {
      image: 'assets/rooms/archive_+z.webp',
      placeholder: 'Ceiling: warm reading lights, all on now.',
      hotspots: [],
    },
    '-z': {
      image: 'assets/rooms/archive_-z.webp',
      placeholder: 'Floor: a box of loose printouts, pages drifting, and a small porthole looking down.',
      hotspots: [
        thing('printouts', 'Box of printouts', [19, 54, 27, 19], 'Printouts of old telemetry. In zero g the pages never stay in the box.'),
        thing(
          'porthole',
          'Floor porthole',
          [56, 33, 24, 24],
          'Below, the underside of the node. Where the cargo vehicle should be docked: a bare port ring, a torn seal, then stars.',
        ),
      ],
    },
  },
  zooms: {
    'card-index': {
      room: 'archive',
      title: 'Learning cards',
      placeholder: "The engineer's notebook: one card for each stage of the work.",
      screen: {
        rect: [8, 6, 84, 84],
        lines: ["ENGINEER'S NOTEBOOK // LEARNING CARDS  14 / 14", '', ...CARDS.map(([n, title, room]) => `${n}  ${title.padEnd(32)} ${room}`), '', '(Each card opens here later, with its full math.)'],
      },
      hotspots: [],
    },
  },
};
