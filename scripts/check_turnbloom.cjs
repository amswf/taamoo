const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const html = fs.readFileSync("play/turnbloom/index.html", "utf8");
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const levels = JSON.parse(code.match(/const levels = (\[[\s\S]*?\]);/)[1]);
const limits = JSON.parse(code.match(/const challengeLimits = (\[[\s\S]*?\]);/)[1]);
function boot(storage, defer = false) {
  class Element {
    constructor() { this.children = []; this.style = {}; this.classList = {toggle() {}, add() {}, remove() {}}; this.handlers = {}; this.disabled = false; this.hidden = false; this.value = ""; this.textContent = ""; }
    appendChild(child) { this.children.push(child); }
    setAttribute(key, value) { this[key] = value; }
    addEventListener(type, fn) { this.handlers[type] = fn; }
    dispatch(type) { if (!this.disabled && this.handlers[type]) this.handlers[type](); }
    focus() {}
    click() { this.dispatch("click"); }
    querySelector() { return this.icon ||= new Element(); }
    showModal() { this.open = true; }
    close() { this.open = false; }
    get options() { return this.children; }
  }
  const nodes = Object.fromEntries(["board", "goals", "level", "moves", "message", "direction", "undo", "reset", "next", "garden-dialog", "garden-grid", "open-gardens", "close-gardens", "best-label", "challenge", "leave-challenge", "challenge-label", "result-dialog", "result-title", "result-detail", "result-next", "result-undo", "result-retry", "result-exit", "result-close"].map(id => [id, new Element()]));
  const document = {getElementById: id => nodes[id], createElement: () => new Element()};
  const timers = []; vm.runInNewContext(code, {document, localStorage: storage, window: {matchMedia: () => ({matches: false})}, setTimeout: (fn, delay) => defer ? timers.push({fn, delay}) : fn()}); nodes.timers = timers; nodes.flush = () => timers.splice(0).forEach(t => t.fn());
  nodes.gardens = nodes["garden-grid"].children;
  nodes.pivots = nodes.board.children.filter(el => el.className === "pivot");
  return nodes;
}
let saved = null;
const storage = {getItem: () => saved, setItem: (_, value) => { saved = value; }};
let game = boot(storage);
assert.equal(game.pivots.length, 9);
for (let i = 0; i < levels.length; i++) {
  game.gardens[i].dispatch("click");
  assert.equal(game.next.hidden, true, `garden ${i + 1} starts unsolved`);
  let direction = 1;
  for (const [row, col, scrambleDirection] of [...levels[i]].reverse()) {
    if (!game.next.hidden) break;
    const desired = -scrambleDirection;
    if (direction !== desired) { game.direction.dispatch("click"); direction = desired; }
    game.pivots[row * 3 + col].dispatch("click");
  }
  assert.equal(game.next.hidden, false, `garden ${i + 1} solves`);
  assert.ok(JSON.parse(saved).best[i] > 0);
}
const before = JSON.parse(saved);
game = boot(storage);
assert.equal(JSON.parse(saved).level, levels.length - 1);
assert.equal(game.next.hidden, false);
assert.deepEqual(JSON.parse(saved).states[levels.length - 1].tiles, before.states[levels.length - 1].tiles);
game.undo.dispatch("click"); assert.equal(game.next.hidden, true);
game.reset.dispatch("click"); assert.equal(JSON.parse(saved).states[levels.length - 1].turns, 0);
game.gardens[2].dispatch("click"); game.reset.dispatch("click"); game.pivots[0].dispatch("click");
const partial = JSON.parse(saved).states[2];
game.gardens[0].dispatch("click"); game.gardens[2].dispatch("click");
assert.deepEqual(JSON.parse(saved).states[2], partial);
game["open-gardens"].dispatch("click"); assert.equal(game["garden-dialog"].open, true); game["close-gardens"].dispatch("click"); assert.equal(game["garden-dialog"].open, false);
const blocked = {getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }};
assert.doesNotThrow(() => boot(blocked));
console.log(`PASS: ${levels.length} gardens, inverse moves, bests, reload, per-garden resume, picker, undo, reset, blocked storage`);
game.gardens[2].dispatch("click"); game.reset.dispatch("click"); game.pivots[0].dispatch("click");
const freeBeforeChallenge = JSON.parse(saved).states[2];
game.challenge.dispatch("click");
for (let i = 0; i < levels[2].length + 2; i++) game.pivots[0].dispatch("click");
assert.equal(game["result-dialog"].open, true); assert.equal(game["result-title"].textContent, "Challenge missed");
assert.deepEqual(JSON.parse(saved).states[2], freeBeforeChallenge);
game["result-undo"].dispatch("click"); assert.equal(game["result-dialog"].open, false);
assert.match(game["challenge-label"].textContent, /1 turn left/);
const refreshedDuringChallenge = boot(storage);
assert.deepEqual(JSON.parse(saved).states[2], freeBeforeChallenge);
game["leave-challenge"].dispatch("click"); assert.deepEqual(JSON.parse(saved).states[2], freeBeforeChallenge);
game.gardens[0].dispatch("click"); game.challenge.dispatch("click"); game.pivots[4].dispatch("click");
assert.equal(game["result-title"].textContent, "Garden in bloom!"); assert.equal(game["result-dialog"].open, true);
game["result-next"].dispatch("click"); assert.match(game.level.textContent, /Garden 2/);
console.log("PASS: challenge loss, undo, saved garden, reload, win and next");
for (let i = 0; i < levels.length; i++) {
  let snapshot = null;
  const local = {getItem: () => snapshot, setItem: (_, value) => { snapshot = value; }};
  const trial = boot(local);
  trial.gardens[i].dispatch("click");
  trial.challenge.dispatch("click");
  assert.match(trial["challenge-label"].textContent, new RegExp(`^${limits[i]} turns left`));
  let direction = 1;
  for (const [row, col, scrambleDirection] of [...levels[i]].reverse()) {
    if (trial["result-dialog"].open) break;
    const desired = -scrambleDirection;
    if (direction !== desired) { trial.direction.dispatch("click"); direction = desired; }
    trial.pivots[row * 3 + col].dispatch("click");
  }
  assert.equal(trial["result-title"].textContent, "Garden in bloom!", `challenge ${i + 1} solvable`);
  assert.match(trial["result-detail"].textContent, /Challenge complete/);
}
console.log(`PASS: all ${levels.length} challenge budgets admit a solution`);
const timing = boot({getItem: () => null, setItem: () => {}}, true);
timing.pivots[4].dispatch("click");
assert.equal(timing.timers[0].delay, 350);
assert.ok(!timing["result-dialog"].open);
timing.undo.dispatch("click"); timing.flush();
assert.ok(!timing["result-dialog"].open);
timing.pivots[4].dispatch("click"); timing.flush();
assert.equal(timing["result-dialog"].open, true);
const failTiming = boot({getItem: () => null, setItem: () => {}}, true);
failTiming.challenge.dispatch("click");
for (let i = 0; i < 3; i++) failTiming.pivots[0].dispatch("click");
assert.match(failTiming.message.textContent, /Challenge missed/);
failTiming.undo.dispatch("click"); failTiming.flush();
assert.ok(!failTiming["result-dialog"].open);
console.log("PASS: delayed result and stale win/loss cancellation");
