import { chmod, copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import ffmpeg from "ffmpeg-static";

if (!ffmpeg) throw new Error("FFmpeg is unavailable on the build platform");
const target = "dist/server-bin/ffmpeg";
await mkdir(path.dirname(target), { recursive: true });
await copyFile(ffmpeg, target);
await chmod(target, 0o755);
