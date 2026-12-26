import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

test("first launch, real index, loopback chat and citation preview", async ({
  page,
}) => {
  const dir = mkdtempSync(join(tmpdir(), "epictetus-"));
  writeFileSync(
    join(dir, "schedule.md"),
    "# Schedule\nThe train arrives at noon.",
  );
  let body = "";
  const server = createServer((req, res) => {
    if (req.method === "GET")
      res.end('{"models":[{"name":"local-test"},{"name":"other-model"}]}');
    else {
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () =>
        res.end(
          '{"message":{"content":"At **noon** [1]. $x^2$"}}\n{"done":true}\n',
        ),
      );
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const engine = spawn(
    process.env.ENGINE || "src-tauri/engine/engine",
    [join(dir, "data")],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.exposeFunction("bridge", (msg: any) => {
      engine.stdin.write(JSON.stringify(msg) + "\n");
    });
    createInterface({ input: engine.stdout }).on("line", (line) =>
      page
        .evaluate(
          (payload) => (window as any).receive({ payload }),
          JSON.parse(line),
        )
        .catch(() => {}),
    );
    await page.addInitScript((dir) => {
      const w = window as any;
      w.SpeechRecognition = class {
        processLocally = false;
        onresult: any;
        onend: any;
        start() {
          this.onresult({ results: [[{ transcript: "Dictated draft" }]] });
          this.onend();
        }
        abort() {}
      };
      w.speechSynthesis.getVoices = () => [
        { localService: true, lang: navigator.language },
      ];
      w.SpeechSynthesisUtterance = class {
        constructor(public text: string) {}
      };
      w.speechSynthesis.speak = (utterance: any) => {
        w.spoken = utterance.text;
      };

      w.__TAURI_INTERNALS__ = {
        transformCallback: (f: any) => {
          w.receive = f;
          return 1;
        },
        invoke: async (cmd: string, args: any) => {
          if (cmd === "request") return w.bridge(args.message);
          if (cmd === "plugin:dialog|open") return [dir];
          if (cmd === "plugin:event|listen") return 1;
          throw Error(cmd);
        },
      };
    }, dir);
    await page.goto("http://127.0.0.1:1420");
    await page.screenshot({ path: test.info().outputPath("welcome.png") });
    await page
      .getByLabel("Base URL")
      .fill("http://127.0.0.1:" + (server.address() as any).port);
    await page.getByText("Test & discover").click();
    await expect(page.getByLabel("Model ID")).toHaveValue("local-test", {
      timeout: 15000,
    });
    await page.getByText("Continue", { exact: true }).click();
    await page
      .getByRole("dialog")
      .getByText("Add folders", { exact: true })
      .click();
    await expect(page.getByText("1 indexed file")).toBeVisible();
    await page.getByText("Start chatting").click();
    await page.screenshot({ path: test.info().outputPath("library.png") });
    await page.getByLabel("Choose model · local-test").click();
    await page.getByPlaceholder("Search models").fill("other");
    await page.getByRole("button", { name: "other-model" }).click();
    await page.getByLabel("Thinking level", { exact: true }).click();
    await page.getByLabel("Reasoning effort").fill("3");
    await page.getByLabel("Close thinking controls").click();
    await page.getByLabel("Voice mode", { exact: true }).click();
    await page.getByLabel(/Allow browser speech/).check();
    await page.getByText("Dictate", { exact: true }).click();
    await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
      "Dictated draft",
    );
    expect(body).toBe("");

    await page.locator(".composer input[type=file]").setInputFiles([
      {
        name: "sample.png",
        mimeType: "image/png",
        buffer: await page.screenshot(),
      },
      {
        name: "notes.md",
        mimeType: "text/markdown",
        buffer: Buffer.from("special note"),
      },
    ]);
    await expect(page.getByText("sample.png")).toBeVisible();
    await page
      .getByLabel("Message", { exact: true })
      .fill("When does the train arrive?");
    await page.getByLabel("Send message").click();
    await expect
      .poll(() => page.evaluate(() => (window as any).spoken))
      .toContain("noon");
    await page.getByLabel("Exit voice mode").click();
    await page.getByRole("button", { name: "[1]", exact: true }).click();
    await expect(
      page.getByText("The train arrives at noon.", { exact: false }),
    ).toBeVisible();
    await expect(page.locator(".prose .katex")).toHaveCount(1);
    expect(body).toContain("train arrives at noon");
    expect(body).not.toContain(dir);
    expect(JSON.parse(body).messages.at(-1).images[0]).toMatch(/^\/9j/);
    expect(body).toContain("special note");
    expect(JSON.parse(body).model).toBe("other-model");
    expect(body).toContain("cross-check");
    expect(await page.evaluate(() => localStorage.chats)).not.toContain("/9j/");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+,");
    await page.getByText("Appearance").click();
    await page.getByText("Nord").click();
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => localStorage.theme)).toEqual('"Nord"');
    await page.setViewportSize({ width: 500, height: 600 });
    await expect(page.getByLabel("Open sidebar")).toBeVisible();
    await expect(page.locator(".prose strong")).toHaveText("noon");
    await page.screenshot({ path: test.info().outputPath("narrow.png") });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(errors).toEqual([]);
  } finally {
    engine.kill();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
