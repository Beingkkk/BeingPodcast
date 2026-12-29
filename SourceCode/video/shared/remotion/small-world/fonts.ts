import { useEffect } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

export const FONT_SERIF =
  '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", serif';
export const FONT_SERIF_VF =
  '"Noto Serif SC VF", "Noto Serif SC", "Source Han Serif SC", "Songti SC", serif';
export const FONT_KAI =
  '"LXGW WenKai", "STKaiti", "KaiTi", "Noto Serif SC", serif';
export const FONT_CALLIGRAPHY =
  '"STXingkai", "华文行楷", "LXGW WenKai", "STKaiti", cursive, serif';
export const FONT_EDITORIAL_ITALIC =
  '"Baskerville Editorial", "Baskerville Old Face", "Georgia", "Constantia", "Times New Roman", serif';
export const FONT_SANS =
  '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "Helvetica Neue", "Microsoft YaHei", sans-serif';
export const FONT_MONO =
  '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

let fontsLoaded = false;

export function usePodcastFonts() {
  useEffect(() => {
    if (fontsLoaded || typeof document === "undefined") return;
    const handle = delayRender("BeingSmallWorld:load-fonts");
    const faces = [
      new FontFace(
        "Noto Serif SC",
        `url(${staticFile("being-small-world/fonts/noto-serif-sc.41f081cc.woff2")}) format("woff2")`,
        { weight: "200 900", style: "normal" },
      ),
      new FontFace(
        "Noto Serif SC VF",
        `url(${staticFile("being-small-world/fonts/noto-serif-sc-vf.ttf")}) format("truetype")`,
        { weight: "200 900", style: "normal" },
      ),
      new FontFace(
        "Baskerville Editorial",
        `url(${staticFile("being-small-world/fonts/baskerville-editorial.ttf")}) format("truetype")`,
        { weight: "400", style: "normal" },
      ),
      new FontFace(
        "LXGW WenKai",
        `url(${staticFile("being-small-world/fonts/lxgw-wenkai-regular.ttf")}) format("truetype")`,
        { weight: "400", style: "normal" },
      ),
      new FontFace(
        "IBM Plex Mono",
        `url(${staticFile("being-small-world/fonts/ibm-plex-mono-400.7ced5342.woff2")}) format("woff2")`,
        { weight: "400", style: "normal" },
      ),
      new FontFace(
        "IBM Plex Mono",
        `url(${staticFile("being-small-world/fonts/ibm-plex-mono-500.6e618344.woff2")}) format("woff2")`,
        { weight: "500", style: "normal" },
      ),
    ];

    Promise.all(
      faces.map(async (f) => {
        const loaded = await f.load();
        document.fonts.add(loaded);
      }),
    )
      .then(() => document.fonts.ready)
      .then(() => {
        fontsLoaded = true;
        continueRender(handle);
      })
      .catch((err) => {
        console.warn("[fonts] fallback to system serif/mono", err);
        continueRender(handle);
      });
  }, []);
}
