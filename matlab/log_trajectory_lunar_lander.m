%LOG_TRAJECTORY_LUNAR_LANDER  Reference trajectories for the JS port.
%   Runs the ORIGINAL update function of 'Lunar Lander - Tap to Burn.txt'
%   (unmodified, via load_original_game) with scripted tap sequences at the
%   harness frame rate, and writes one CSV per scenario to test/fixtures/:
%
%     lunar-lander.csv          taps at frames 30, 75, 478, 889 (t = 1.0 s,
%                               2.5 s, 15.93 s, 29.63 s): short burn, coast,
%                               late suicide burn -> perfect touchdown
%     lunar-lander--crash.csv   no taps -> free fall into the surface
%     lunar-lander--fuelout.csv tap every 60 frames (2 s): burns the tank dry,
%                               later taps are ignored (F = 0), then crashes
%
%   Columns: frame, t [s since flight start], input (tap this frame 0/1),
%   y [m], v [m/s], F [kg], T [N], eng (0/1), acc [s], st (1 flight, 2 end).
%   Row 0 is the state right after leaving the title screen, before any
%   flight frame. g.render is never called; update's own drawScene (pixel
%   compositing, uses rand) runs but does not touch the physics state.
%
%   Run from anywhere:  >> run('matlab/log_trajectory_lunar_lander.m')

here = fileparts(mfilename('fullpath'));
outDir = fullfile(here, '..', 'test', 'fixtures');
if ~isfolder(outDir), mkdir(outDir); end

dt = 1/30;   % minihackContest.play frame time
scenarios = {
  'lunar-lander',          [30 75 478 889]
  'lunar-lander--crash',   []
  'lunar-lander--fuelout', 60:60:6000
};

for i = 1:size(scenarios, 1)
  [g, ax, cleanup] = load_original_game('Lunar Lander - Tap to Burn.txt'); %#ok<ASGLU>
  s = g.init(ax);
  s = g.update(s, dt, true);              % tap on the title screen -> flight
  assert(s.st == 1);

  taps = scenarios{i, 2};
  fname = fullfile(outDir, [scenarios{i, 1} '.csv']);
  fid = fopen(fname, 'w');
  fprintf(fid, 'frame,t,input,y,v,F,T,eng,acc,st\n');
  writeRow(fid, 0, dt, 0, s);
  for k = 1:20000
    p = any(taps == k);
    s = g.update(s, dt, p);
    writeRow(fid, k, dt, p, s);
    if s.st == 2, break; end
  end
  fclose(fid);
  fprintf('%-26s %5d frames  y=%.3f  v=%.4f  F=%.3f\n', scenarios{i, 1}, k, s.y, s.v, s.F);
  clear cleanup
end

function writeRow(fid, k, dt, p, s)
fprintf(fid, '%d,%.17g,%d,%.17g,%.17g,%.17g,%.17g,%d,%.17g,%d\n', ...
        k, k*dt, p, s.y, s.v, s.F, s.T, double(s.eng), s.acc, s.st);
end
