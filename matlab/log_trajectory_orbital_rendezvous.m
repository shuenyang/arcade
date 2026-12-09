%LOG_TRAJECTORY_ORBITAL_RENDEZVOUS  Reference trajectories for the JS port.
%   Runs the ORIGINAL update function of 'Orbital Rendezvous.txt'
%   (unmodified, via load_original_game) with scripted taps at the harness
%   frame rate and writes one CSV per scenario to test/fixtures/.
%
%   The station's start phase is random in the original (newGame: rand).
%   For repeatable scenarios this script overwrites s.ph0 after init with a
%   40 deg lead and refreshes s.ph/s.dR/s.dV with the same formula as the
%   original tgt() (a local function, so it is restated here). Nothing else
%   in the state is touched.
%
%     orbital-rendezvous.csv           taps at frames 30, 50 (20-frame retro
%                                      burn), 1228, 1246 (18-frame prograde
%                                      burn near apoapsis) -> docking gate
%     orbital-rendezvous--budget.csv   tap at 30: retro burn until the 600 m/s
%                                      budget auto-cuts it; tap at 258 with the
%                                      budget empty (on -> immediately cut,
%                                      direction flips); then burns up
%     orbital-rendezvous--timeout.csv  no taps: 20 circular orbits, out of time
%
%   Columns: frame, t [s since flight start], input (tap 0/1), x, y, vx, vy
%   (canonical: R0 = 7178 km, mu = 1), tc (canonical time), dvU, on, d, nx,
%   u, acc, ph0, dR, dV, st (1 flight, 2 end).
%   Row 0 is the state after leaving the title screen, before any flight frame.
%
%   Run from anywhere:  >> run('matlab/log_trajectory_orbital_rendezvous.m')

here = fileparts(mfilename('fullpath'));
outDir = fullfile(here, '..', 'test', 'fixtures');
if ~isfolder(outDir), mkdir(outDir); end

dt = 1/30;   % minihackContest.play frame time
scenarios = {
  'orbital-rendezvous',          [30 50 1228 1246]
  'orbital-rendezvous--budget',  [30 258]
  'orbital-rendezvous--timeout', []
};

for i = 1:size(scenarios, 1)
  [g, ax, cleanup] = load_original_game('Orbital Rendezvous.txt'); %#ok<ASGLU>
  s = g.init(ax);
  s.ph0 = -pi/2 + deg2rad(40);                 % fixed 40 deg station lead
  s.ph  = s.ph0 + s.t;                         % = tgt(s) in the original
  s.dR  = norm(s.s(1:2) - [cos(s.ph); sin(s.ph)]);
  s.dV  = norm(s.s(3:4) - [-sin(s.ph); cos(s.ph)]);
  s = g.update(s, dt, true);                   % tap on the title screen -> flight
  assert(s.st == 1);

  taps = scenarios{i, 2};
  fname = fullfile(outDir, [scenarios{i, 1} '.csv']);
  fid = fopen(fname, 'w');
  fprintf(fid, 'frame,t,input,x,y,vx,vy,tc,dvU,on,d,nx,u,acc,ph0,dR,dV,st\n');
  writeRow(fid, 0, dt, 0, s);
  for k = 1:10000
    p = any(taps == k);
    s = g.update(s, dt, p);
    writeRow(fid, k, dt, p, s);
    if s.st == 2, break; end
  end
  fclose(fid);
  fprintf('%-30s %5d frames  %s  dV used %.2f m/s\n', scenarios{i, 1}, k, s.res, s.dvU*s.V0*1e3);
  clear cleanup
end

function writeRow(fid, k, dt, p, s)
fprintf(fid, ['%d,%.17g,%d,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%d,%d,%d,%d,' ...
              '%.17g,%.17g,%.17g,%.17g,%d\n'], ...
        k, k*dt, p, s.s(1), s.s(2), s.s(3), s.s(4), s.t, s.dvU, s.on, s.d, s.nx, ...
        s.u, s.acc, s.ph0, s.dR, s.dV, s.st);
end
