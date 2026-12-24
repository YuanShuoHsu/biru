import { test } from "@playwright/test";

for (const variant of ["interval", "interval-cpu", "raf", "raf-cpu"])
  for (const delay of [0, 1_000, 3_000])
    test(`camera probe ${variant} ${delay}`, async ({ page }) => {
      await page.goto("/zh-TW/auth/sign-in");
      await page.waitForTimeout(2_000);
      const states = await page.evaluate(
        async ({ delay, variant }) => {
          const canvas = document.createElement("canvas");
          canvas.width = 640;
          canvas.height = 480;
          const drawing = canvas.getContext("2d", {
            willReadFrequently: variant.endsWith("cpu"),
          });
          let count = 0;
          const draw = () => {
            if (!drawing) return;
            drawing.fillStyle = count++ % 2 ? "white" : "black";
            drawing.fillRect(0, 0, 640, 480);
            if (variant.startsWith("raf")) requestAnimationFrame(draw);
          };
          draw();
          if (variant.startsWith("interval")) setInterval(draw, 100);
          const stream = canvas.captureStream(10);
          const wait = (ms: number) =>
            new Promise((resolve) => setTimeout(resolve, ms));
          await wait(delay);
          const video = document.createElement("video");
          video.muted = true;
          video.playsInline = true;
          document.body.append(video);
          video.srcObject = stream;
          let played = "pending";
          video.play().then(
            () => (played = "resolved"),
            (error) => (played = String(error)),
          );
          const states = [];
          for (let i = 0; i < 6; i++) {
            await wait(500);
            const probe = document.createElement("canvas");
            probe.width = probe.height = 1;
            const context = probe.getContext("2d");
            context?.drawImage(video, 0, 0, 1, 1);
            states.push([
              video.readyState,
              video.videoWidth,
              played,
              context?.getImageData(0, 0, 1, 1).data[0],
            ]);
          }

          return states;
        },
        { delay, variant },
      );
      console.log(
        "PROBE",
        test.info().project.name,
        variant,
        delay,
        JSON.stringify(states),
      );
    });
