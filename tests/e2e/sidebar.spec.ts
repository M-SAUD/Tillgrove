import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, test, expect } from "@playwright/test";
test("compact sidebar, offline profile, practice return and workspace search", async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "tillgrove-sidebar-"));
  const app = await electron.launch({
    executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'),
    args: ["--user-data-dir=" + data],
  });
  try {
    const p = await app.firstWindow();
    const button = (name: string | RegExp) =>
      p.getByRole("button", { name, exact: typeof name === "string" });
    const click = (name: string | RegExp) => button(name).click();
    const switcher = button(/^Switch workspace/);
    await p.getByLabel(/^PIN/).fill("2468");
    await p.getByLabel("Confirm PIN").fill("2468");
    await click("Create PIN");
    await click("Personal Practice");
    await p.getByRole("button",{name:"Last 6 months",exact:true}).click();await expect(p.getByText("Monthly salary", { exact: true })).toBeVisible();
    await expect(p.locator(".practice-notice")).toBeVisible();
    await expect(p.locator(".titlebar-mark")).toHaveCount(1);
    await expect(p.locator(".tg-sidebar img")).toHaveCount(0);
    await switcher.focus();
    await p.keyboard.press("Enter");
    await expect(
      p.getByRole("dialog", { name: "Your workspaces" }),
    ).toBeVisible();
    await p.keyboard.press("Escape");
    await expect(switcher).toBeFocused();
    await click(/^User profile, Local user, Free plan/);
    await click("Edit display name");
    await p.getByLabel("Display name", { exact: true }).fill("Alex River");
    await click("Save name");
    await expect(button(/^User profile, Alex River, Free plan/)).toBeVisible();
    await click("Cloud features");
    await expect(
      p.getByRole("heading", { name: "Cloud features" }),
    ).toBeVisible();
    await expect(p.getByText("Coming soon", { exact: true })).toHaveCount(2);
    const footer = p.locator('[data-sidebar="footer"]');
    expect(await footer.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(
      120,
    );
    await expect(footer.getByText("Tillgrove Guide")).toHaveCount(0);
    const setPlan = (status: unknown) =>
      p.evaluate(
        (detail) =>
          window.dispatchEvent(new CustomEvent("tillgrove-cloud", { detail })),
        status,
      );
    for (const plan of ["business", "individual", undefined]) {
      await setPlan({
        configured: true,
        connected: true,
        account: plan ? { plan, cloudBackupAvailable: true } : undefined,
      });
      await expect(button("Cloud features")).toHaveCount(0);
      await click(/^User profile/);
      await expect(button("View plans")).toHaveCount(0);
      await expect(button("Tillgrove Guide")).toBeVisible();
      await p.keyboard.press("Escape");
    }
    await setPlan({
      configured: true,
      connected: true,
      account: { plan: null, cloudBackupAvailable: false },
    });
    await expect(button("Cloud features")).toBeVisible();
    await click(/^User profile/);
    await expect(button("View plans")).toBeVisible();
    await click("Tillgrove Guide");
    await expect(
      p.getByRole("dialog", { name: "Tillgrove Guide" }),
    ).toBeVisible();
    await p.keyboard.press("Escape");
    await click("Create real workspace");
    await click("Resume setup");await p.getByText("Business finances",{exact:true}).click();
    await click("Continue");await click("Continue");
    const name = "Oakwood Studio International Design and Architecture";
    await p.getByLabel("Workspace name").fill(name);
    await click("Continue");await click("Continue");
    await click("Create workspace");
    await expect(switcher).toContainText("Business");
    await expect(p.locator(".practice-notice")).toHaveCount(0);
    await switcher.click();
    await click("Customize workspace");
    await click("Rose");
    await p.getByLabel("Search icons").fill("rocket");
    await click("Rocket");
    await click("Save appearance");
    await expect(switcher.locator('[data-color="Rose"]')).toBeVisible();
    await switcher.click();
    await click("Explore practice mode");
    await click("Last 6 months");
    await expect(p.getByText("Design services", { exact: true })).toBeVisible();
    await click("Return to finances");
    await expect(switcher).toContainText(name);
    await expect(p.getByText("Monthly salary", { exact: true })).toHaveCount(0);
    await p.evaluate(async () => {
      for (let i = 0; i < 4; i++) {
        const result = await window.ledgerApi.workspaces.create({
          name: "Studio " + i,
          locale: "en-US",
          currency: "USD",
          timezone: "UTC",
          fiscalYearStartMonth: 1,
        });
        if (!result.ok) throw Error(result.error.message);
      }
    });
    await click("Collapse sidebar");
    await p.reload();
    await expect(button("Expand sidebar")).toBeVisible();
    await expect(button(/^User profile, Alex River, Free plan/)).toBeVisible();
    await switcher.click();
    await p.getByLabel("Search workspaces").fill("Studio 3");
    await click(/^Studio 3/);
    await expect(switcher).toContainText("Studio 3");
    await p.keyboard.press("Control+b");
    await expect(button("Collapse sidebar")).toBeVisible();
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.setSize(960, 650),
    );
    await expect(button("Expand sidebar")).toBeVisible();
    await click("Cloud features");
    await expect
      .poll(() =>
        p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    // Simulate a platform credential on the isolated test profile only.
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await click("Settings");await click("Appearance & security");
    const feedback = p.locator(".hello-feedback");
    await p.evaluate(() => {
      Object.defineProperty(navigator.credentials, "create", {
        configurable: true,
        value: async () => {
          throw new DOMException("Enrollment cancelled", "NotAllowedError");
        },
      });
    });
    await click("Enroll");
    await expect(feedback).toHaveAttribute("role", "alert");
    await expect(feedback).toContainText("Enrollment cancelled");
    await p.evaluate(() =>
      Reflect.deleteProperty(navigator.credentials, "create"),
    );
    await click("Enroll");
    await expect(feedback).toHaveText("Windows Hello enrolled successfully.");
    await expect(feedback).toHaveAttribute("role", "status");
    for (const theme of [
      "charcoal",
      "vercel",
      "midnight",
      "dark",
      "pink",
      "peach",
      "citrus",
    ]) {
      await click(theme);
      const ratios = await feedback.locator("span").evaluate((span) => {
        const context = document.createElement("canvas").getContext("2d")!;
        const luminance = (color: string) => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const channels = Array.from(
            context.getImageData(0, 0, 1, 1).data.slice(0, 3),
          )
            .map((n) => n / 255)
            .map((n) =>
              n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4,
            );
          return (
            0.2126 * channels[0]! +
            0.7152 * channels[1]! +
            0.0722 * channels[2]!
          );
        };
        const contrast = (a: string, b: string) => {
          const l = luminance(a),
            r = luminance(b);
          return (Math.max(l, r) + 0.05) / (Math.min(l, r) + 0.05);
        };
        const selection = getComputedStyle(span, "::selection");
        return [
          contrast(
            getComputedStyle(span).color,
            getComputedStyle(span.parentElement!).backgroundColor,
          ),
          contrast(selection.color, selection.backgroundColor),
        ];
      });
      expect(Math.min(...ratios), theme).toBeGreaterThanOrEqual(4.5);
    }
    await cdp.detach();
    await expect(button("Settings")).toHaveAttribute("aria-current", "page");
    const maximized = () =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0]!.isMaximized(),
      );
    await click("Maximize");
    await expect.poll(maximized).toBe(true);
    await expect(button("Restore")).toHaveAttribute("title", "Restore");
    await p.reload();
    await expect(button("Restore")).toBeVisible();
    await click("Restore");
    await expect.poll(maximized).toBe(false);
    await expect(button("Maximize")).toBeVisible();
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.maximize(),
    );
    await expect(button("Restore")).toBeVisible();
    await click("Minimize");
    await expect
      .poll(() =>
        app.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0]!.isMinimized(),
        ),
      )
      .toBe(true);
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.restore(),
    );
    await expect.poll(maximized).toBe(true);
    await expect(button("Restore")).toBeVisible();
  } finally {
    await app.close();
    fs.rmSync(data, { recursive: true, force: true });
  }
});
