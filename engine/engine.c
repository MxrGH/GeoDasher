// GeoDasher physics, compiled to WebAssembly (see tools/build-engine.sh). No libc.
#define EXPORT(n) __attribute__((export_name(#n)))
#define IMPORT(n) __attribute__((import_module("env"), import_name(#n)))
IMPORT(used) int js_used(int id);
IMPORT(use) void js_use(int id);
IMPORT(coin) void js_coin(int id);

#define MAX 6000
#define DT (1.0 / 240)
#define CEIL 10.0
enum { BLOCK, SLAB, SPIKE, SPIKED, SAW, COIN, END, DECO,
  ORB_YELLOW, ORB_PINK, ORB_RED, ORB_BLUE, ORB_GREEN, ORB_DASH,
  PAD_YELLOW, PAD_PINK, PAD_RED, PAD_BLUE, GRAV_DOWN, GRAV_UP, SIZE_NORMAL, SIZE_MINI,
  MODE_CUBE, MODE_SPEED0 = MODE_CUBE + 8 };
enum { CUBE, SHIP, BALL, UFO, WAVE, ROBOT, SPIDER, SWING };
static const double SPEEDS[5] = { 8.4, 10.4, 12.9, 15.6, 19.2 };

typedef struct { int t, id; double x0, y0, x1, y1; } Obj;
static Obj obj[MAX];
static int count, platformer;
static double level_end;
// Shared with JavaScript; the order must match FIELDS in js/engine.js.
typedef struct {
  double x, y, vx, vy, mode, grav, mini, speed, ground, dead, won, held, buffer, dash, robot, time, angle, face, late, coyote;
} State;
static State S;
EXPORT(state) State *state(void) { return &S; }

EXPORT(reset) void reset(int is_platformer, double end) { count = 0; platformer = is_platformer; level_end = end; }

// Objects must arrive sorted by the left edge of their box.
EXPORT(add) void add(int t, int id, double x0, double y0, double x1, double y1) {
  if (count < MAX) obj[count++] = (Obj){ t, id, x0, y0, x1, y1 };
}

static double mn(double a, double b) { return a < b ? a : b; }
static double mx(double a, double b) { return a > b ? a : b; }
static double clamp(double v, double lim) { return v > lim ? lim : v < -lim ? -lim : v; }
static int over(double ax0, double ay0, double ax1, double ay1, const Obj *b) {
  return ax0 < b->x1 && ax1 > b->x0 && ay0 < b->y1 && ay1 > b->y0;
}
static int first_from(double x) { // first object that could reach x (no box is wider than 1.3)
  int lo = 0, hi = count;
  while (lo < hi) { int m = (lo + hi) / 2; if (obj[m].x0 < x - 1.5) lo = m + 1; else hi = m; }
  return lo;
}

static void teleport(double w) { // spider: snap to the next surface, hazards on the way kill
  double dir = -S.grav, target = dir > 0 ? CEIL - w : 0;
  int from = first_from(S.x);
  for (int i = from; i < count && obj[i].x0 < S.x + w; i++) {
    const Obj *o = &obj[i];
    if ((o->t != BLOCK && o->t != SLAB) || o->x1 <= S.x) continue;
    if (dir > 0 && o->y0 >= S.y + w - 0.01) target = mn(target, o->y0 - w);
    if (dir < 0 && o->y1 <= S.y + 0.01) target = mx(target, o->y1);
  }
  double y0 = mn(S.y, target), y1 = mx(S.y, target) + w;
  for (int i = from; i < count && obj[i].x0 < S.x + w; i++)
    if ((obj[i].t == SPIKE || obj[i].t == SPIKED || obj[i].t == SAW) && over(S.x, y0, S.x + w, y1, &obj[i])) S.dead = 1;
  S.y = target; S.grav = -S.grav; S.vy = 0; S.ground = 1;
}

EXPORT(step) void step(int jump, int left, int right) {
  if (S.dead || S.won) return;
  int press = jump && !S.held;
  if (press) S.buffer = 1;
  if (!jump) { S.buffer = 0; S.dash = 0; S.robot = 0; }
  S.held = jump;
  S.time += DT;

  double sp = SPEEDS[(int)S.speed];
  S.vx = platformer ? (right - left) * 7.5 : sp;
  if (S.vx) S.face = S.vx > 0 ? 1 : -1;

  int m = (int)S.mode;
  double gd = S.grav, k = S.mini ? 1.25 : 1;
  if (S.dash) S.vy = 0;
  else if (m == CUBE) {
    if (press) S.late = S.coyote > 0;
    if (jump && (S.ground || (S.late && S.coyote > 0))) { S.coyote = 0; S.late = 0; S.vy = 20 * gd * (S.mini ? 0.82 : 1); S.ground = 0; S.buffer = 0; }
    S.vy -= 93 * gd * DT;
  } else if (m == SHIP) {
    double push = (jump ? 34 : -30) * gd * k; // even thrust and fall, quicker to reverse
    S.vy += push * (S.vy * push < 0 ? 1.35 : 1) * DT;
    S.vy = clamp(S.vy, 9.5);
  } else if (m == BALL) {
    if (S.buffer && S.ground) { S.grav = -gd; S.vy = -9 * gd; S.ground = 0; S.buffer = 0; }
    S.vy -= 64 * S.grav * DT;
  } else if (m == UFO) {
    if (press) { S.vy = 11.8 * gd; S.buffer = 0; }
    S.vy -= 45 * gd * k * DT;
    S.vy = clamp(S.vy, 14);
  } else if (m == WAVE) {
    S.vy = (jump ? 1 : -1) * gd * (platformer ? 9 : sp) * (S.mini ? 1.8 : 1);
  } else if (m == ROBOT) { // tap for a hop, hold for height
    if (press && S.ground) { S.robot = 0.24; S.ground = 0; S.buffer = 0; }
    if (S.robot > 0) { S.vy = 11 * gd; S.robot = mx(0, S.robot - DT); }
    else S.vy -= 78 * gd * DT;
  } else if (m == SPIDER) {
    if (S.buffer && S.ground) { S.buffer = 0; teleport(S.mini ? 0.55 : 0.9); }
    S.vy -= 93 * S.grav * DT;
  } else if (m == SWING) {
    if (press) { S.grav = -gd; S.buffer = 0; S.vy *= 0.35; }
    S.vy -= 52 * S.grav * DT;
    S.vy = clamp(S.vy, 10.5);
  }
  if (m != WAVE && !S.dash) S.vy = clamp(S.vy, 26);

  double w = S.mini ? 0.55 : 0.9;
  int flying = m == SHIP || m == UFO || m == SWING, sticky = flying || m == BALL || m == SPIDER;
  double prevY = S.y;
  S.x = mx(0, S.x + S.vx * DT);
  S.y += S.vy * DT;
  if (S.ground && ((S.vy <= 0 && S.grav > 0) || (S.vy >= 0 && S.grav < 0))) S.coyote = 0.05;
  else S.coyote = mx(0, S.coyote - DT);
  S.ground = 0;

  if (S.y <= 0) {
    S.y = 0;
    if (S.grav > 0) { S.ground = 1; if (S.vy < 0) S.vy = 0; }
    else if (m == CUBE || m == ROBOT) S.dead = 1;
    else if (S.vy < 0) S.vy = 0;
  }
  if (m != CUBE && m != ROBOT) {
    if (S.y + w >= CEIL) { S.y = CEIL - w; if (S.grav < 0) S.ground = 1; if (S.vy > 0) S.vy = 0; }
  } else if (S.y > 30) S.dead = 1;

  int from = first_from(S.x - 0.3);
  double far = S.x + w + 0.3;
  for (int i = from; i < count && obj[i].x0 < far; i++) {
    const Obj *b = &obj[i];
    if ((b->t != BLOCK && b->t != SLAB) || !over(S.x, S.y, S.x + w, S.y + w, b)) continue;
    if (m == WAVE) { S.dead = 1; break; }
    double tol = 0.24 + __builtin_fabs(S.y - prevY);
    int fromTop = prevY >= b->y1 - tol, fromBelow = prevY + w <= b->y0 + tol;
    if (fromTop && (S.grav > 0 || sticky)) { S.y = b->y1; if (S.vy < 0) S.vy = 0; if (S.grav > 0) S.ground = 1; }
    else if (fromBelow && (S.grav < 0 || sticky)) { S.y = b->y0 - w; if (S.vy > 0) S.vy = 0; if (S.grav < 0) S.ground = 1; }
    else if (platformer && S.vx != 0) S.x = S.vx > 0 ? b->x0 - w : b->x1;
    else {
      double in = w * 0.24;
      if (over(S.x + in, S.y + in, S.x + w - in, S.y + w - in, b)) { S.dead = 1; break; }
    }
  }

  for (int i = from; i < count && obj[i].x0 < far && !S.dead; i++) {
    const Obj *o = &obj[i];
    int t = o->t;
    if (t == BLOCK || t == SLAB || !over(S.x, S.y, S.x + w, S.y + w, o)) continue;
    if (t == SPIKE || t == SPIKED || t == SAW) { S.dead = 1; continue; }
    if (t == END) { S.won = 1; continue; }
    if (t == COIN) { js_coin(o->id); continue; }
    if (js_used(o->id)) continue;
    double g = S.grav;
    if (t >= ORB_YELLOW && t <= ORB_DASH) {
      if (!S.buffer) continue;
      S.buffer = 0; S.ground = 0; S.robot = 0;
      if (t == ORB_YELLOW) S.vy = 20 * g;
      else if (t == ORB_PINK) S.vy = 15 * g;
      else if (t == ORB_RED) S.vy = 25 * g;
      else if (t == ORB_BLUE) { S.grav = -g; S.vy = -8 * g; }
      else if (t == ORB_GREEN) { S.grav = -g; S.vy = -20 * g; }
      else { S.dash = 1; S.vy = 0; }
    } else if (t >= PAD_YELLOW && t <= PAD_BLUE) {
      S.ground = 0;
      if (t == PAD_YELLOW) S.vy = 24 * g;
      else if (t == PAD_PINK) S.vy = 16 * g;
      else if (t == PAD_RED) S.vy = 26 * g;
      else { S.grav = -g; S.vy = -10 * g; }
    } else if (t == GRAV_DOWN) S.grav = 1;
    else if (t == GRAV_UP) S.grav = -1;
    else if (t == SIZE_MINI) S.mini = 1;
    else if (t == SIZE_NORMAL) S.mini = 0;
    else if (t >= MODE_CUBE && t < MODE_SPEED0) { S.mode = t - MODE_CUBE; S.vy *= 0.4; S.robot = 0; S.dash = 0; }
    else if (t >= MODE_SPEED0 && t < MODE_SPEED0 + 5) S.speed = t - MODE_SPEED0;
    js_use(o->id);
  }

  if (!platformer && S.x >= level_end) S.won = 1;
  if (S.mode == CUBE) { // half a turn per jump, eases flat on landing
    if (!S.ground) S.angle += 415 * DT * S.grav * S.face;
    else S.angle += (__builtin_floor(S.angle / 90 + 0.5) * 90 - S.angle) * mn(1, DT * 28);
  }
}
