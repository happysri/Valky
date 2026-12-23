import { Config } from "@remotion/cli/config";

// Audio lives in assets/ (assets/music, assets/sfx, assets/generated), so that is the static folder.
Config.setPublicDir("assets");
Config.setEntryPoint("src/index.ts");
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
