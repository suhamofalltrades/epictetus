import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

test("self-hosted onboarding, indexing, citations and locking", async ({
  page,
  request,
}) => {
  const token = randomUUID();
  const server = spawn(
    process.env.WEB_PYTHON || "python",
    ["tests/web_fixture.py"],
    {
      env: {
        ...process.env,
        PYTHONPATH: resolve("backend"),
        TEST_TOKEN: token,
      },
      stdio: "inherit",
    },
  );
  const url = "http://127.0.0.1:1421";
  try {
    await expect
      .poll(
        async () => {
          try {
            return (await request.get(url + "/health")).ok();
          } catch {
            return false;
          }
        },
        { timeout: 15000 },
      )
      .toBe(true);
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto(url);
    const unlock = async (value: string) => {
      await page.getByLabel("Access token").fill(value);
      await page.getByText("Unlock library").click();
    };
    await unlock("wrong");
    await expect(page.getByRole("alert")).toContainText("Invalid access token");
    await unlock(token);
    await expect(page.getByLabel("Model ID")).toHaveValue("local-test");
    await page.getByText("Continue", { exact: true }).click();
    await page
      .getByLabel("Message", { exact: true })
      .fill("When does the train arrive?");
    await page.getByLabel("Send message").click();
    await expect(page.locator(".prose strong")).toHaveText("noon");
    await page.screenshot({ path: test.info().outputPath("server.png") });
    await page.getByRole("button", { name: "[1]", exact: true }).click();
    await expect(page.getByText("The train arrives at noon.")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByLabel("Lock library").click();
    await expect(page.getByLabel("Access token")).toBeVisible();
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(token);
  } finally {
    server.kill();
  }
});
