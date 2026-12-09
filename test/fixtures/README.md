# MATLAB reference trajectories

Generated in MATLAB by `matlab/log_trajectory_<game>.m`, which runs the
unmodified original entry (`matlab/*.txt`) with a scripted input sequence.
`test/compare.test.mjs` replays each file through the JS physics.

| File | Script |
| --- | --- |
| `lunar-lander.csv`, `lunar-lander--*.csv` | `matlab/log_trajectory_lunar_lander.m` |
| `orbital-rendezvous.csv`, `orbital-rendezvous--*.csv` | `matlab/log_trajectory_orbital_rendezvous.m` |
| `rw-detumble.csv`, `rw-detumble--*.csv` | `matlab/log_trajectory_rw_detumble.m` |
| `rw-tracking.csv`, `rw-tracking--*.csv` | `matlab/log_trajectory_rw_tracking.m` |

Values are written with `%.17g` (round-trip double precision). Missing files
make the corresponding test skip, not fail.
