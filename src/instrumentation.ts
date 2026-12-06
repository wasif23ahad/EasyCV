import { ensurePdfJsNodeGlobals } from "@/lib/import/pdf-globals";

/**
 * Next.js server startup hook. Installs pure-TS DOMMatrix/ImageData/Path2D
 * polyfills before any route or preloaded `pdfjs-dist` module evaluates in
 * standalone Node/Docker runtimes where `@napi-rs/canvas` is not bundled.
 */
export function register(): void {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    ensurePdfJsNodeGlobals();
  }
}
