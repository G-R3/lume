const { readFileSync, writeFileSync } = require("node:fs");

const { app, nativeImage } = require("electron");

app.dock?.hide();

void app.whenReady().then(async () => {
  const [inputPath, outputPath] = process.argv.slice(-2);
  const { parsePlaylistImage } = await import("../../electron/playlist-image.ts");
  const inputs = JSON.parse(readFileSync(inputPath, "utf8"));

  const results = inputs.map((input) => {
    try {
      const image = parsePlaylistImage(Buffer.from(input, "base64"));

      return {
        id: image.id,
        mediaType: image.mediaType,
        size: nativeImage.createFromBuffer(image.data).getSize(),
      };
    } catch (error) {
      return { error: error.message };
    }
  });

  writeFileSync(outputPath, JSON.stringify(results));
  app.exit(0);
});
