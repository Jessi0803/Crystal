import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { promisify } from "node:util";
import { TRPCError } from "@trpc/server";
import { PRODUCT_VIDEO_MAX_BYTES, PRODUCT_VIDEO_MAX_MB, PRODUCT_VIDEO_UPLOAD_FORMATS } from "@shared/productVideo";

const run = promisify(execFile);
const SCALE = "scale=w='min(1080,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2";
const HDR_FILTERS = [
  "zscale=transfer=linear:npl=100",
  "format=gbrpf32le",
  "zscale=primaries=bt709",
  "tonemap=mobius",
  "zscale=transfer=bt709:matrix=bt709:range=limited",
].join(",");

async function runFfmpeg(args: string[], workingDirectory: string, signal: AbortSignal) {
  const binary = process.env.VERCEL === "1"
    ? path.resolve("dist/server-bin/ffmpeg")
    : path.resolve("node_modules/ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  try {
    return await run(binary, args, {
      cwd: workingDirectory,
      env: { LANG: "C", PATH: process.env.PATH },
      signal,
      killSignal: "SIGKILL",
      maxBuffer: 256 * 1024,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    if (error instanceof Error && "code" in error && ["ENOENT", "EACCES", "ENOEXEC"].includes(String(error.code))) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "此環境尚未安裝 MOV 轉檔工具" });
    }
    throw new TRPCError({ code: "BAD_REQUEST", message: "無法讀取或轉換這支 MOV 影片，請確認檔案可正常播放" });
  }
}

export async function transcodeProductMov(
  source: ReadableStream<Uint8Array>,
  sourceSize: number,
  signal: AbortSignal,
): Promise<Buffer> {
  const directory = await mkdtemp(path.join(tmpdir(), "crystal-product-mov-"));
  try {
    const inputStream = Readable.fromWeb(source as Parameters<typeof Readable.fromWeb>[0]);
    let bytesRead = 0;
    await pipeline(inputStream, async function* (chunks: AsyncIterable<Buffer>) {
      for await (const chunk of chunks) {
        bytesRead += chunk.length;
        if (bytesRead > sourceSize || bytesRead > PRODUCT_VIDEO_UPLOAD_FORMATS.mov.maxBytes) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "MOV 檔案大小超出上傳記錄，請重新上傳" });
        }
        yield chunk;
      }
    }, createWriteStream(path.join(directory, "input.mov")), { signal });
    if (!bytesRead || bytesRead !== sourceSize) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "MOV 下載不完整，請重新上傳" });
    }

    const inputArgs = [
      "-hide_banner", "-nostdin", "-protocol_whitelist", "file,pipe", "-f", "mov",
      "-enable_drefs", "0", "-max_pixels", "16777216", "-threads", "2", "-i", "input.mov",
      "-filter_threads", "2", "-map", "0:V:0",
    ];
    // iPhone 的 HDR MOV 先轉成 SDR 色彩，避免在一般螢幕上失去高光細節。
    const { stderr } = await runFfmpeg([
      "-loglevel", "info", ...inputArgs, "-vf", "showinfo", "-frames:v", "1", "-f", "null", "-",
    ], directory, signal);
    const isHdr = /color_trc:(?:arib-std-b67|smpte2084)\b/.test(stderr);
    const filters = isHdr ? `${SCALE},${HDR_FILTERS},format=yuv420p,setsar=1` : `${SCALE},setsar=1`;

    await runFfmpeg([
      "-loglevel", "error", "-xerror", ...inputArgs, "-map", "0:a:0?",
      "-map_metadata", "-1", "-map_metadata:s", "-1", "-map_chapters", "-1",
      "-vf", filters, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-threads", "2", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
      // 讓超過成品上限的暫存檔提前停止寫入，接著以完整檔案大小拒絕超限結果。
      "-fs", String(PRODUCT_VIDEO_MAX_BYTES + 1024 * 1024), "output.mp4",
    ], directory, signal);

    const outputPath = path.join(directory, "output.mp4");
    const output = await stat(outputPath);
    if (!output.size || output.size > PRODUCT_VIDEO_MAX_BYTES) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `轉檔後影片超過 ${PRODUCT_VIDEO_MAX_MB} MB，請先縮短影片再上傳` });
    }
    return await readFile(outputPath, { signal });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
