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
    await page.getByLabel("Open sidebar").click();
    await page.getByText("Search library", { exact: true }).click();
    await page.getByLabel("Search passages").fill("train");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.locator(".passage summary").first().click();
    await expect(page.locator(".passage p").first()).toContainText(
      "arrives at noon",
    );
    await page.keyboard.press("Escape");
    await page.getByText("Search chats").click();
    await page
      .getByPlaceholder("Search commands and conversations…")
      .fill("noon");
    await expect(page.getByRole("dialog")).toContainText(
      "When does the train arrive?",
    );
    await page.keyboard.press("Escape");
    await page.getByLabel("Collapse sidebar").click();
    await page.getByLabel("Lock library").click();
    await expect(page.getByLabel("Access token")).toBeVisible();
    expect(
      await page.evaluate(() => JSON.stringify(localStorage)),
    ).not.toContain(token);
  } finally {
    server.kill();
  }
});

test.use({
  launchOptions: {
    executablePath: process.env.CHROME_BIN,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("record, review and receive a model voice reply", async ({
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
        TEST_AUDIO: "1",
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

    await page.goto(url);
    await page.getByLabel("Access token").fill(token);
    await page.getByText("Unlock library").click();
    await expect(page.getByLabel("Connected", { exact: true })).toBeVisible();
    await page.getByLabel("Voice mode", { exact: true }).click();
    await page.getByRole("button", { name: "Record", exact: true }).click();
    await expect(page.getByText("Recording", { exact: true })).toBeVisible();
    await page.waitForTimeout(900);
    await page.getByRole("button", { name: "Finish" }).click();
    await page.getByRole("button", { name: "Send audio" }).click();
    await expect(
      page.getByText("Audio received", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Replay", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => localStorage.chats)).not.toContain(
      "UklGR",
    );
  } finally {
    server.kill();
  }
});
