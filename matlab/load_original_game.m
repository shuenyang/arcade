function [g, ax, cleanup] = load_original_game(srcName)
%LOAD_ORIGINAL_GAME  Load an unmodified contest entry for trajectory logging.
%   [g, ax, cleanup] = LOAD_ORIGINAL_GAME('Lunar Lander - Tap to Burn.txt')
%   copies the entry (stored as .txt) to a temporary folder as game.m, puts
%   it first on the path and returns its handle struct g (g.init, g.update,
%   g.render) plus an axes in an invisible figure to pass to g.init.
%   Keep CLEANUP alive while using g; clearing it closes the figure and
%   removes the temporary folder from the path.
%
%   The original code is executed as-is: nothing is extracted or rewritten,
%   so the logged trajectory is exactly what the contest entry computes.

here = fileparts(mfilename('fullpath'));
src  = fullfile(here, srcName);
assert(isfile(src), 'Original entry not found: %s', src);

tmp = tempname;
mkdir(tmp);
copyfile(src, fullfile(tmp, 'game.m'));
addpath(tmp);
rehash;
clear game                          % drop any cached game() from another entry

fig = figure('Visible', 'off', 'Position', [100 100 640 480]);
ax  = axes(fig);
g   = game();
cleanup = onCleanup(@() tidy(fig, tmp));
end

function tidy(fig, tmp)
if isvalid(fig), close(fig); end
rmpath(tmp);
rmdir(tmp, 's');
clear game
end
