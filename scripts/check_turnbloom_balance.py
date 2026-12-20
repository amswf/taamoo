"""Bounded exact turn counts for the current color-group puzzles."""
from collections import deque
from pathlib import Path
import json
import re
source = Path("play/turnbloom/index.html").read_text()
levels = json.loads(re.search(r"const levels = (\[[\s\S]*?\]);", source).group(1))
limits = json.loads(re.search(r"const challengeLimits = (\[[\s\S]*?\]);", source).group(1))
goal = tuple((i // 4 // 2) * 2 + (i % 4 // 2) for i in range(16))
moves = [(r, c, d) for r in range(3) for c in range(3) for d in (-1, 1)]
def rotate(state, r, c, direction):
    a = r * 4 + c
    indices = (a, a + 1, a + 5, a + 4)
    out = list(state)
    for i, index in enumerate(indices):
        out[index] = state[indices[(i - direction) % 4]]
    return tuple(out)
def distances(start, radius):
    seen = {start: 0}
    queue = deque([start])
    while queue:
        state = queue.popleft()
        depth = seen[state]
        if depth == radius:
            continue
        for r, c, d in moves:
            nxt = rotate(state, r, c, d)
            if nxt not in seen:
                seen[nxt] = depth + 1
                queue.append(nxt)
    return seen
from_goal = distances(goal, 4)
for i, scramble in enumerate(levels):
    state = goal
    for r, c, d in scramble:
        state = rotate(state, r, c, d)
    from_start = distances(state, 3)
    candidates = [d + from_goal[s] for s, d in from_start.items() if s in from_goal]
    assert candidates and min(candidates) <= len(scramble) <= 7
    assert limits[i] == min(candidates) + 2
    print(f"Garden {i + 1}: minimum {min(candidates)}, scramble {len(scramble)}, challenge {limits[i]}")
