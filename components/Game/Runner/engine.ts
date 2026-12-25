import { GAME_HEIGHT, GAME_WIDTH } from "../constants";

const GROUND_Y = 172;
const GRAVITY = 1714;
const JUMP_VELOCITY = 600;
const START_SPEED = 260;
const MAX_SPEED = 520;
const ACCELERATION = 5;
const MAX_DELTA_SECONDS = 0.05;
// 和 biru-api 的 src/game-runs/game-rules.ts 一致，否則成績會被當成作弊擋下
const SCORE_PER_SECOND = 10;
const RESTART_DELAY_MS = 500;
const STRIDE_LENGTH = 30;

const BEST_SCORE_KEY = "gameBestScore";

const CAT = {
  frames: ["cat-idle", "cat-run1", "cat-run2", "cat-jump", "cat-hit"],
  height: 60,
  hitbox: { bottom: 7, left: 23, right: 12, top: 17 },
  width: 75,
  x: 24,
} as const;

const OBSTACLES = [
  { altitudes: [0], height: 24, name: "bean", width: 30 },
  { altitudes: [0], height: 50, name: "biru-coffee", width: 30 },
  { altitudes: [0], height: 58, name: "cream-soda", width: 32 },
  { altitudes: [0], height: 52, name: "cup", width: 34 },
  { altitudes: [0], height: 46, name: "cups-double", width: 62 },
  {
    altitudes: [30, 72],
    height: 26,
    insetLeft: 16,
    name: "bean-flying",
    width: 48,
  },
] as const;

const OBSTACLE_INSET = 4;

type SpriteName =
  | (typeof CAT.frames)[number]
  | (typeof OBSTACLES)[number]["name"];

interface Obstacle {
  height: number;
  insetLeft: number;
  name: SpriteName;
  width: number;
  x: number;
  y: number;
}

export type GameStatus = "idle" | "loading" | "over" | "paused" | "running";

export interface GameSnapshot {
  best: number;
  score: number;
  status: GameStatus;
}

interface GameListeners {
  onChange: (snapshot: GameSnapshot) => void;
  onOver: (score: number) => void;
  onStart: () => void;
}

const readBestScore = () => {
  try {
    const best = Number(localStorage.getItem(BEST_SCORE_KEY));

    return Number.isSafeInteger(best) && best > 0 ? best : 0;
  } catch {
    return 0;
  }
};

const saveBestScore = (best: number) => {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(best));
  } catch {}
};

const createObstacle = (): Obstacle => {
  const { altitudes, ...obstacle } =
    OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
  const altitude = altitudes[Math.floor(Math.random() * altitudes.length)];

  return {
    insetLeft: OBSTACLE_INSET,
    ...obstacle,
    x: GAME_WIDTH,
    y: GROUND_Y - altitude - obstacle.height,
  };
};

export const createGame = (
  canvas: HTMLCanvasElement,
  { onChange, onOver, onStart }: GameListeners,
) => {
  const context = canvas.getContext("2d")!;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sprites = new Map<SpriteName, HTMLImageElement>();

  let best = readBestScore();
  let score = 0;
  let status: GameStatus = "loading";

  let altitude = 0;
  let distance = 0;
  let elapsed = 0;
  let nextObstacleIn = 0;
  let obstacles: Obstacle[] = [];
  let velocity = 0;

  let destroyed = false;
  let frameId = 0;
  let lastTime: number | null = null;
  let overAt = 0;

  const emit = () => onChange({ best, score, status });

  const setStatus = (nextStatus: GameStatus) => {
    status = nextStatus;
    emit();
  };

  const recordBestScore = () => {
    best = Math.max(best, score, readBestScore());
    saveBestScore(best);
  };

  const schedule = (callback: FrameRequestCallback) => {
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(callback);
  };

  const drawSprite = (
    name: SpriteName,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    const image = sprites.get(name);

    if (image?.naturalWidth) context.drawImage(image, x, y, width, height);
    else context.fillRect(x, y, width, height);
  };

  const drawDashes = (y: number, dash: number[], offset: number) => {
    context.setLineDash(dash);
    context.lineDashOffset = offset;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(GAME_WIDTH, y);
    context.stroke();
  };

  const getCatFrame = (): SpriteName => {
    if (status === "over") return "cat-hit";
    if (status === "idle") return "cat-idle";
    if (altitude > 0) return "cat-jump";

    return Math.floor(distance / STRIDE_LENGTH) % 2 ? "cat-run2" : "cat-run1";
  };

  const draw = () => {
    const { color } = getComputedStyle(canvas);

    context.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    context.fillStyle = color;
    context.strokeStyle = color;
    context.lineWidth = 2;
    drawDashes(GROUND_Y, [16, 8, 6, 10], distance);

    if (status === "running" && !reducedMotion.matches) {
      context.globalAlpha = 0.3;
      drawDashes(36, [40, 260], distance * 0.5);
      drawDashes(64, [24, 210], distance * 0.8);
      context.globalAlpha = 1;
    }

    obstacles.forEach(({ height, name, width, x, y }) =>
      drawSprite(name, x, y, width, height),
    );
    drawSprite(
      getCatFrame(),
      CAT.x,
      GROUND_Y - altitude - CAT.height + 4,
      CAT.width,
      CAT.height,
    );
  };

  // https://developer.mozilla.org/en-US/docs/Games/Techniques/2D_collision_detection
  const hasCollision = () => {
    const catTop = GROUND_Y - altitude - CAT.height;

    return obstacles.some(
      ({ height, insetLeft, width, x, y }) =>
        CAT.x + CAT.hitbox.left < x + width - OBSTACLE_INSET &&
        CAT.x + CAT.width - CAT.hitbox.right > x + insetLeft &&
        catTop + CAT.hitbox.top < y + height - OBSTACLE_INSET &&
        catTop + CAT.height - CAT.hitbox.bottom > y + OBSTACLE_INSET,
    );
  };

  const update = (delta: number) => {
    elapsed += delta;

    const speed = Math.min(MAX_SPEED, START_SPEED + ACCELERATION * elapsed);
    const step = speed * delta;
    distance += step;

    altitude = Math.max(
      0,
      altitude + velocity * delta - (GRAVITY * delta ** 2) / 2,
    );
    if (altitude > 0) velocity -= GRAVITY * delta;
    else if (velocity < 0) velocity = 0;

    obstacles = obstacles
      .map((obstacle) => ({ ...obstacle, x: obstacle.x - step }))
      .filter(({ width, x }) => x + width > 0);
    nextObstacleIn -= step;

    if (nextObstacleIn <= 0) {
      const obstacle = createObstacle();
      obstacles.push(obstacle);
      nextObstacleIn = obstacle.width + speed * (1 + Math.random() * 0.9);
    }

    const nextScore = Math.floor(elapsed * SCORE_PER_SECOND);
    const scoreChanged = nextScore !== score;
    score = nextScore;

    if (hasCollision()) {
      overAt = performance.now();
      recordBestScore();
      setStatus("over");
      onOver(score);
    } else if (scoreChanged) emit();
  };

  // https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame
  const tick = (time: number) => {
    const delta = (time - (lastTime ?? time)) / 1000;
    lastTime = time;

    update(Math.min(delta, MAX_DELTA_SECONDS));
    draw();

    if (status === "running") schedule(tick);
  };

  const start = () => {
    if (status === "loading" || status === "running") return;
    if (status === "over" && performance.now() - overAt < RESTART_DELAY_MS)
      return;

    if (status !== "paused") {
      altitude = 0;
      distance = 0;
      elapsed = 0;
      nextObstacleIn = GAME_WIDTH / 2;
      obstacles = [];
      score = 0;
      velocity = 0;
      onStart();
    }

    lastTime = null;
    setStatus("running");
    schedule(tick);
  };

  const jump = () => {
    if (status === "running" && altitude === 0) velocity = JUMP_VELOCITY;
  };

  const redraw = () => {
    if (status !== "loading" && status !== "running") schedule(draw);
  };

  // https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
  const handleVisibilityChange = () => {
    if (!document.hidden || status !== "running") return;

    cancelAnimationFrame(frameId);
    setStatus("paused");
  };

  // https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio#correcting_resolution_in_a_canvas
  const resizeObserver = new ResizeObserver(() => {
    const ratio = window.devicePixelRatio;
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    context.setTransform(
      canvas.width / GAME_WIDTH,
      0,
      0,
      canvas.height / GAME_HEIGHT,
      0,
      0,
    );

    if (status !== "loading") draw();
  });

  const loadSprites = async () => {
    await Promise.allSettled(
      [...CAT.frames, ...OBSTACLES.map(({ name }) => name)].map((name) => {
        const image = new Image();
        image.src = `/game/${name}.svg`;
        sprites.set(name, image);

        return image.decode();
      }),
    );
    if (destroyed) return;

    setStatus("idle");
    draw();
  };

  resizeObserver.observe(canvas);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  emit();
  void loadSprites();

  return {
    act: () => (status === "running" ? jump() : start()),
    destroy: () => {
      if (status === "paused" || status === "running") recordBestScore();
      destroyed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    },
    getStatus: () => status,
    jump,
    redraw,
    start,
  };
};

export type GameEngine = ReturnType<typeof createGame>;
