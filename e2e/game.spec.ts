import { expect, test } from "@playwright/test";

import game from "../messages/zh-TW/game.json";
import leaderboards from "../messages/zh-TW/leaderboards.json";

import { registerMember } from "./accounts";

test("puts a signed-in member's mini game score on the leaderboard", async ({
  page,
}) => {
  await page.goto("/zh-TW/game");
  await expect(page.getByText(game.leaderboard.signIn).visible()).toBeVisible();

  await registerMember(page);
  await page.goto("/zh-TW/game");
  await expect(
    page
      .getByText(`${game.leaderboard.mine}・${leaderboards.mine.unranked}`)
      .visible(),
  ).toBeVisible();

  await page.getByRole("button", { name: game.action.idle }).click();
  // 不跳就會撞到第一個障礙物
  await expect(
    page.getByRole("button", { name: game.action.over }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    page
      .getByText(
        new RegExp(
          `^${game.leaderboard.mine}・第 \\d+ 名・\\d+ 分・共 \\d+ 人上榜$`,
        ),
      )
      .visible(),
  ).toBeVisible();

  await page.getByRole("link", { name: game.leaderboard.view }).click();
  await expect(
    page.getByRole("tab", { name: leaderboards.board.game }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page
      .locator(".MuiCard-root")
      .filter({ hasText: leaderboards.mine.label })
      .getByRole("listitem"),
  ).toContainText(/第 \d+ 名/);
  await expect(page.getByText(leaderboards.gameHint).visible()).toBeVisible();

  const scope = page.getByRole("combobox", {
    name: leaderboards.filter.scope,
  });
  await expect(scope).toBeHidden();
  await page.getByRole("tab", { name: leaderboards.board.visits }).click();
  await expect(scope).toBeVisible();
});
