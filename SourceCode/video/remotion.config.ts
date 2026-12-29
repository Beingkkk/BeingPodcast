/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import fs from "node:fs";
import path from "node:path";
import { Config } from "@remotion/cli/config";
import { enableTailwind } from "@remotion/tailwind-v4";

// 将 Remotion CLI 临时目录固定到仓库根目录 .tmp/remotion-tmp（F 盘），避免写入 C 盘 Temp
const cwd = process.cwd();
const repoRoot = fs.existsSync(path.join(cwd, "SourceCode", "video"))
  ? cwd
  : path.resolve(cwd, "..", "..");
const workspaceTmpDir = path.join(repoRoot, ".tmp", "remotion-tmp");
const currentTemp = process.env.TEMP ? path.resolve(process.env.TEMP).toLowerCase() : "";
if (!currentTemp || !currentTemp.startsWith(workspaceTmpDir.toLowerCase())) {
  fs.mkdirSync(workspaceTmpDir, { recursive: true });
  process.env.TEMP = workspaceTmpDir;
  process.env.TMP = workspaceTmpDir;
}

Config.setRspack(true);
// Three.js / WebGL 在无头 Chrome 渲染需要 ANGLE（见 remotion.dev/docs/three）
Config.setChromiumOpenGlRenderer("angle");
// 本机 3000–3226 端口段被 Windows（Hyper-V）整段排除，默认端口会报 No available ports found
Config.setPort(3300);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.overrideWebpackConfig(enableTailwind);
