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
      .getByText(`${leaderboards.mine.label}・${leaderboards.mine.unranked}`)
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
        new RegExp(`^${leaderboards.mine.label}・第 \\d+ 名・\\d+ 分$`),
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
      .getByRole("listitem")
      .filter({ hasText: leaderboards.board.game }),
  ).toContainText(/第 \d+ 名/);
});
