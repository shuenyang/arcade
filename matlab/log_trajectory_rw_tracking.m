%LOG_TRAJECTORY_RW_TRACKING  Reference trajectories for the JS port.
%   Runs the ORIGINAL update function of 'Single-Wheel Target Tracking.txt'
%   (unmodified, via load_original_game) with scripted button holds at the
%   harness frame rate and writes one CSV per scenario to test/fixtures/.
%
%   Inputs are emulated the way the figure callbacks deliver them: a press
%   is update(..., pressed = true); a release sets appdata 'up' = 1 on the
%   figure before that frame's update (KeyReleaseFcn / WindowButtonUpFcn).
%
%   The initial attitude is random in the original (N: be = al +/- 60..150
%   deg). For repeatable scenarios this script sets be = al + 100 deg after
%   init and refreshes er with the same formula as the original G() (a local
%   function, so it is restated here). Nothing else is touched.
%
%     rw-tracking.csv          hold 20..59 (spin toward the station), release,
%                              hold 65..103 (brake): pointing error < 3 deg
%                              for 30 s game time -> TARGET LOCKED
%     rw-tracking--latch.csv   press AND release in frame 20: the original
%                              clears 'up' on press, so the motor latches on
%                              -> WHEEL SATURATED
%
%   Columns: frame, t [s since flight start], press, release, w [rad/s],
%   Wr [rad/s], be [rad], tc (game time [s]), wv, L0 [rad], lk [s], ar
%   [rad/s], er [rad], acc, on, d, nx, st (1 flight, 2 end), win.
%   Row 0 is the state after leaving the title screen, before any flight frame.
%
%   Run from anywhere:  >> run('matlab/log_trajectory_rw_tracking.m')

here = fileparts(mfilename('fullpath'));
outDir = fullfile(here, '..', 'test', 'fixtures');
if ~isfolder(outDir), mkdir(outDir); end

dt = 1/30;   % minihackContest.play frame time
scenarios = {   % name, press frames, release frames
  'rw-tracking',        [20 65], [59 103]
  'rw-tracking--latch', 20,      20
};

for i = 1:size(scenarios, 1)
  [g, ax, cleanup] = load_original_game('Single-Wheel Target Tracking.txt'); %#ok<ASGLU>
  fig = ancestor(ax, 'figure');
  s = g.init(ax);
  s.be = s.al + deg2rad(100);                      % fixed initial pointing error
  s.er = mod(s.be - s.al + pi, 2*pi) - pi;         % = G(s) in the original
  s = g.update(s, dt, true);                       % tap on the title screen -> flight
  assert(s.st == 1);

  presses = scenarios{i, 2};  releases = scenarios{i, 3};
  fname = fullfile(outDir, [scenarios{i, 1} '.csv']);
  fid = fopen(fname, 'w');
  fprintf(fid, 'frame,t,press,release,w,Wr,be,tc,wv,L0,lk,ar,er,acc,on,d,nx,st,win\n');
  writeRow(fid, 0, dt, 0, 0, s);
  for k = 1:5000
    p = any(presses == k);  r = any(releases == k);
    if r, setappdata(fig, 'up', 1); end
    s = g.update(s, dt, p);
    writeRow(fid, k, dt, p, r, s);
    if s.st == 2, break; end
  end
  fclose(fid);
  fprintf('%-22s %5d frames  win=%d  t=%.2f s  er=%.3f deg\n', scenarios{i, 1}, k, s.win, s.t, s.er*180/pi);
  clear cleanup
end

function writeRow(fid, k, dt, p, r, s)
fprintf(fid, ['%d,%.17g,%d,%d,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,' ...
              '%.17g,%.17g,%d,%d,%d,%d,%d\n'], ...
        k, k*dt, p, r, s.w, s.Wr, s.be, s.t, s.wv, s.L0, s.lk, s.ar, s.er, s.acc, ...
        s.on, s.d, s.nx, s.st, s.win);
end
