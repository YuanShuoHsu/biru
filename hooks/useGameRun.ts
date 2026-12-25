import { useRef, useState } from "react";
import { useSWRConfig } from "swr";

import {
  GAME_LEADERBOARD_URL,
  MY_LEADERBOARDS_URL,
} from "@/components/Game/constants";

import { useAuthStore } from "@/providers/auth-store-provider";

import type { Session } from "@/types/auth";
import type { GameRun, SubmitGameRunDto } from "@/types/gameRuns";

import { sendRequest } from "@/utils/fetcher";

const GAME_RUNS_URL = "/api/users/me/game-runs";

interface StartedRun extends GameRun {
  userId: string;
}

const startRun = async (
  session: Session | null | Promise<Session | null>,
): Promise<StartedRun | null> => {
  const signedIn = await Promise.resolve(session).catch(() => null);
  if (!signedIn) return null;

  const { id } = await sendRequest<GameRun>()(GAME_RUNS_URL);

  return { id, userId: signedIn.user.id };
};

export const useGameRun = () => {
  const { session, sessionPromise } = useAuthStore((state) => state);

  const { mutate } = useSWRConfig();

  const runRef = useRef<Promise<StartedRun | null>>(null);

  const [hasFailed, setHasFailed] = useState(false);

  const start = () => {
    const run = startRun(session === undefined ? sessionPromise : session);
    run.catch(() => undefined);

    runRef.current = run;
    setHasFailed(false);
  };

  const submit = async (score: number) => {
    const run = runRef.current;

    try {
      const started = await run;
      if (!started) return;

      await sendRequest<null, SubmitGameRunDto>({ method: "PATCH" })(
        `${GAME_RUNS_URL}/${started.id}`,
        { arg: { score } },
      );

      void mutate(GAME_LEADERBOARD_URL);
      void mutate([MY_LEADERBOARDS_URL, started.userId]);
    } catch {
      if (run === runRef.current) setHasFailed(true);
    }
  };

  return { hasFailed, start, submit };
};
