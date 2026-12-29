// Room 1: Sleep bay (node, +Y). Tutorial: badge -> locker -> note -> hatch code.
// The module runs along Y: the pod is at the far (+y) end, the hatch to the
// node at the near (-y) end.

import { thing } from '../helpers.js';

export default {
  id: 'sleep',
  name: 'Sleep bay',
  faces: {
    '+y': {
      placeholder: 'Your sleep pod, lid open, frost still on the glass. Emergency lighting only.',
      image: 'assets/rooms/sleep_+y.webp',
      hotspots: [{ id: 'pod', label: 'Sleep pod', rect: [31, 15, 38, 70], onClick: [{ zoom: 'pod' }] }],
    },
    '-x': {
      placeholder: 'A wall console blinking red, and a small round porthole.',
      image: 'assets/rooms/sleep_-x.webp',
      hotspots: [
        { id: 'console', label: 'Alarm console', rect: [18, 24, 37, 39], onClick: [{ zoom: 'console' }] },
        thing('porthole', 'Porthole', [59, 20, 27, 26], 'Stars slide across the porthole, then the Sun swings past. The station is spinning.'),
      ],
    },
    '+x': {
      placeholder: 'A tall crew locker with a badge reader.',
      image: 'assets/rooms/sleep_+x.webp',
      variants: [{ when: 'locker-open', placeholder: 'The crew locker, door open.', image: 'assets/rooms/sleep_+x_open.webp' }],
      hotspots: [
        {
          id: 'locker',
          label: 'Crew locker',
          rect: [32, 9, 36, 81],
          when: '!locker-open',
          onClick: [{ say: 'Locked. A badge reader beside it blinks red.' }],
          onUse: { badge: [{ set: 'locker-open' }, { say: 'The reader blinks green and the locker clicks open.' }] },
        },
        {
          id: 'reader',
          label: 'Badge reader',
          rect: [68, 36, 8, 10],
          when: '!locker-open',
          onClick: [{ say: 'A badge reader. Its light blinks red.' }],
          onUse: { badge: [{ set: 'locker-open' }, { say: 'The reader blinks green and the locker clicks open.' }] },
        },
        { id: 'locker-open', label: 'Open locker', rect: [32, 9, 36, 81], when: 'locker-open', onClick: [{ zoom: 'locker' }] },
      ],
    },
    '-y': {
      placeholder: 'The hatch to the central node, sealed, with a keypad beside it.',
      image: 'assets/rooms/sleep_-y.webp',
      variants: [{ when: 'hatch-open', placeholder: 'The hatch stands open onto the central node.', image: 'assets/rooms/sleep_-y_open.webp' }],
      hotspots: [
        { id: 'hatch', label: 'Hatch', rect: [29, 27, 42, 47], when: '!hatch-open', onClick: [{ say: 'Sealed. A red strip reads EMERGENCY POWER MODE.' }] },
        { id: 'keypad', label: 'Keypad', rect: [74, 30, 12, 15], when: '!hatch-open', onClick: [{ zoom: 'keypad' }] },
        { id: 'hatch-node', label: 'Hatch to the central node', rect: [29, 27, 42, 47], when: 'hatch-open', onClick: [{ enter: 'node' }] },
      ],
    },
    '+z': {
      placeholder: 'Ceiling: light panels glowing emergency red, an air vent.',
      image: 'assets/rooms/sleep_+z.webp',
      hotspots: [thing('vent', 'Air vent', [38, 40, 23, 20], 'The vent hums. The air still moves, so life support has power.')],
    },
    '-z': {
      placeholder: 'Floor: stowage nets holding bags, and a sock drifting loose.',
      image: 'assets/rooms/sleep_-z.webp',
      hotspots: [
        thing('net', 'Stowage net', [8, 56, 84, 37], 'Crew bags strapped under a net. Nothing useful, just clothes.'),
        thing('sock', 'Loose sock', [59, 54, 11, 13], 'A sock. In zero g nothing stays where you leave it.'),
      ],
    },
  },

  zooms: {
    pod: {
      room: 'sleep',
      title: 'Sleep pod',
      placeholder: 'Inside the pod: a padded bed, a small status display, something lying on the pillow.',
      hotspots: [
        { id: 'badge', label: 'Crew badge', rect: [56, 46, 16, 14], when: '!got:badge', onClick: [{ give: 'badge' }, { say: 'You take the crew badge.' }] },
        { id: 'display', label: 'Pod display', rect: [18, 18, 26, 18], onClick: [{ zoom: 'pod-display' }] },
      ],
    },
    'pod-display': {
      room: 'sleep',
      parent: 'pod',
      title: 'Pod display',
      placeholder: 'The pod status screen, glowing red in the dark.',
      screen: {
        rect: [8, 8, 84, 80],
        lines: [
          'POD 1 // CREW SLEEP SYSTEM',
          '',
          'SLEEP CYCLE ...... ABORTED',
          'WAKE REASON ...... ACS FAULT 0x3E (AUTO)',
          'MISSION ELAPSED .. 23 y 141 d',
          'REVIVAL .......... COMPLETE, VITALS NOMINAL',
          '',
          'CREW STATUS',
          '  POD 2  VARGA, I.   CMDR      NO LIFE SIGNS',
          '  POD 3  HALE, T.    FLT ENG   NO LIFE SIGNS',
          '  POD 4  OKAFOR, A.  SCI OFF   NO LIFE SIGNS',
          '',
          'LAST VITALS LOGGED: [DATA CORRUPT]',
          'REVIVAL OF PODS 2-4: NOT POSSIBLE',
        ],
      },
      hotspots: [],
    },
    console: {
      room: 'sleep',
      title: 'Alarm console',
      placeholder: 'A fault log scrolls on the console screen.',
      screen: {
        rect: [10, 12, 80, 66],
        lines: [
          'VESTA // ATTITUDE CONTROL SUBSYSTEM',
          '',
          'FAULT 0x3E  SINGLE-EVENT UPSET, CTRL MEM BANK 2',
          '  Kp  = NaN',
          '  Ki  = -3.4e+38',
          '  Kd  = 1.0e+21',
          'CONTROLLER DISABLED. BODY RATE 2.0 DEG/S, YAW.',
          'ARRAYS OFF-SUN. BATTERY 38 % AND FALLING.',
          'POWER MODE: EMERGENCY. NONESSENTIAL HATCHES LOCKED.',
          '',
          'LAST KNOWN-GOOD BUILD: ACS-2207',
        ],
      },
      hotspots: [],
    },
    keypad: {
      room: 'sleep',
      title: 'Hatch keypad',
      placeholder: 'A four-digit override keypad.',
      puzzle: {
        type: 'keypad',
        code: '2207',
        solved: 'hatch-open',
        onSolve: [{ say: 'Override accepted. The hatch slides open.' }, { back: true }],
      },
      hotspots: [],
    },
    locker: {
      room: 'sleep',
      title: 'Crew locker',
      placeholder: 'A spare jumpsuit, bagged food and drink pouches strapped to the shelf, and a page taped inside the door.',
      hotspots: [
        { id: 'note', label: 'Torn page', rect: [60, 20, 20, 26], when: '!got:note', onClick: [{ give: 'note' }, { say: 'You take the page. Select it in the inventory to read it.' }] },
        thing('jumpsuit', 'Jumpsuit', [16, 18, 30, 64], 'A spare jumpsuit with a mission patch: STATION MERIDIAN.'),
      ],
    },
  },
};
