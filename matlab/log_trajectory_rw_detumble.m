%LOG_TRAJECTORY_RW_DETUMBLE  Reference trajectories for the JS port.
%   Runs the ORIGINAL update function of 'Single-Wheel Detumble.txt'
%   (unmodified, via load_original_game) with scripted button holds at the
%   harness frame rate and writes one CSV per scenario to test/fixtures/.
%
%   Inputs are emulated the way the figure callbacks deliver them: a press
%   is update(..., pressed = true); a release sets appdata 'up' = 1 on the
%   figure before that frame's update (KeyReleaseFcn / WindowButtonUpFcn).
%
%   Initial conditions are random in the original (newGame). For repeatable
%   scenarios this script overwrites, after init: w = 15 deg/s, gb = w,
%   wm = w, dq = 2e-3 N m, be = 0.5 rad. Nothing else is touched.
%
%   Gyro noise: update draws one randn per flight frame. To record it, the
%   script saves the generator state, draws randn, and restores the state
%   just before each update, so the logged value is exactly the sample the
%   original consumes. rng(1) makes the run repeatable.
%
%     rw-detumble.csv          hold from frame 20, release at frame 127:
%                              cancels the tumble -> DETUMBLED
%     rw-detumble--latch.csv   press AND release in frame 20: the original
%                              clears 'up' on press, so the motor latches on
%                              -> WHEEL SATURATED
%
%   Columns: frame, t [s since flight start], press, release, noise (randn),
%   w [rad/s], Wr [rad/s], be [rad], tc (game time [s]), wv, wm [rad/s],
%   k (time warp), acc, hd [s], on, d, nx, st (1 flight, 2 end), win, dq [N m].
%   Row 0 is the state after leaving the title screen, before any flight frame.
%
%   Run from anywhere:  >> run('matlab/log_trajectory_rw_detumble.m')

here = fileparts(mfilename('fullpath'));
outDir = fullfile(here, '..', 'test', 'fixtures');
if ~isfolder(outDir), mkdir(outDir); end

dt = 1/30;   % minihackContest.play frame time
scenarios = {   % name, press frames, release frames
  'rw-detumble',        20, 127
  'rw-detumble--latch', 20, 20
};

for i = 1:size(scenarios, 1)
  [g, ax, cleanup] = load_original_game('Single-Wheel Detumble.txt'); %#ok<ASGLU>
  fig = ancestor(ax, 'figure');
  s = g.init(ax);
  s.w = 15*pi/180;  s.gb = s.w + zeros(1, 15);  s.wm = s.w;  % fixed initial tumble
  s.dq = 2e-3;  s.be = 0.5;
  s = g.update(s, dt, true);              % tap on the title screen -> flight
  assert(s.st == 1);
  rng(1);

  presses = scenarios{i, 2};  releases = scenarios{i, 3};
  fname = fullfile(outDir, [scenarios{i, 1} '.csv']);
  fid = fopen(fname, 'w');
  fprintf(fid, 'frame,t,press,release,noise,w,Wr,be,tc,wv,wm,k,acc,hd,on,d,nx,st,win,dq\n');
  writeRow(fid, 0, dt, 0, 0, 0, s);
  for k = 1:5000
    p = any(presses == k);  r = any(releases == k);
    if r, setappdata(fig, 'up', 1); end
    gs = rng;  nz = randn;  rng(gs);      % the randn this update will draw
    s = g.update(s, dt, p);
    writeRow(fid, k, dt, p, r, nz, s);
    if s.st == 2, break; end
  end
  fclose(fid);
  fprintf('%-22s %5d frames  win=%d  t=%.2f s  w=%.3f deg/s\n', scenarios{i, 1}, k, s.win, s.t, s.w*180/pi);
  clear cleanup
end

function writeRow(fid, k, dt, p, r, nz, s)
fprintf(fid, ['%d,%.17g,%d,%d,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,%.17g,' ...
              '%.17g,%.17g,%d,%d,%d,%d,%d,%.17g\n'], ...
        k, k*dt, p, r, nz, s.w, s.Wr, s.be, s.t, s.wv, s.wm, s.k, s.acc, s.hd, ...
        s.on, s.d, s.nx, s.st, s.win, s.dq);
end
