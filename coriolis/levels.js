// Coriolis Catch: level list.
//
// Station levels: angles are in the crew's (rotating) frame, radians,
// counterclockwise from +x; the station spins counterclockwise, like Earth
// seen from above the North Pole. `g` is the spin gravity at the floor in g.
// Earth levels: launch site and target in degrees; `catch` is the target
// radius [m]; `view` is where the camera looks down from.
//
// `intro` is shown before the first throw, `hint` after the second miss.

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

export const LEVELS = [
  {
    kind: 'station',
    name: 'HUB TOSS',
    g: 0.3,
    thrower: { at: 'hub' },
    target: { at: 'rim', ang: UP },
    intro: 'You float at the hub. Throw the ball to your crewmate on the rim.',
    hint: 'Watch the outside view: the ball flies straight. Your crewmate moves while it is in the air.',
  },
  {
    kind: 'station',
    name: 'TO THE HUB',
    g: 0.3,
    thrower: { at: 'rim', ang: DOWN },
    target: { at: 'hub' },
    intro: 'Now you stand on the rim. Throw to the crewmate floating at the hub, who does not move.',
    hint: 'The floor carries you spinward at 10 m/s, and the ball keeps that speed when it leaves your hand.',
  },
  {
    kind: 'station',
    name: 'QUARTER TURN',
    g: 0.3,
    thrower: { at: 'rim', ang: DOWN },
    target: { at: 'rim', ang: 0 },
    intro: 'Your crewmate is a quarter of the way round the ring.',
    hint: 'Both effects at once: you move, and so does your crewmate. Lead them and throw harder.',
  },
  {
    kind: 'station',
    name: 'ACROSS THE RING',
    g: 0.2,
    thrower: { at: 'rim', ang: DOWN },
    target: { at: 'rim', ang: UP },
    intro: 'The classic: straight across, 77 m. Spin is down to 0.2 g. Still not easy.',
    hint: 'Aim well to the left of your crewmate. In the outside view, find the throw that cancels your floor speed.',
  },
  {
    kind: 'station',
    name: 'BOOMERANG',
    g: 0.3,
    thrower: { at: 'rim', ang: DOWN },
    target: { at: 'self', via: 6, reach: 3 }, // you may take a step to catch your own ball
    intro: 'Throw the ball through the hub ring and catch it yourself on the other side of the station.',
    hint: 'Throw backward hard enough that the ball stands still in the outside view, then add some speed toward the hub.',
  },
  {
    kind: 'earth',
    name: 'OVER THE POLE',
    site: { lat: 60, lon: 0 },
    target: { lat: 60, lon: 150 },
    catch: 200e3,
    view: { lat: 90, lon: 75, span: 14.4e6 },
    intro: 'Same physics, bigger wheel, and now a rocket instead of a ball. From above the North Pole, Earth spins counterclockwise like the station. Hit the target 6,400 km away.',
    hint: 'In the Northern Hemisphere everything drifts to the right. Aim left.',
  },
  {
    kind: 'earth',
    name: 'DUE EAST',
    site: { lat: 0, lon: 0 },
    target: { lat: 0, lon: 50 },
    catch: 200e3,
    view: { lat: 10, lon: 25, span: 14.4e6 },
    intro: 'A straight shot east along the equator. No sideways drift here, but something is still off.',
    hint: 'The ground already carries you east at 465 m/s. You need less speed. This is why rockets launch east.',
  },
  {
    kind: 'earth',
    name: 'DOWN UNDER',
    site: { lat: -30, lon: 20 },
    target: { lat: -55, lon: 90 },
    catch: 200e3,
    view: { lat: -90, lon: 55, span: 14.4e6 },
    intro: 'Southern Hemisphere. From below the South Pole, Earth spins clockwise.',
    hint: 'South of the equator the drift flips: everything bends to the left. Aim right.',
  },
];
