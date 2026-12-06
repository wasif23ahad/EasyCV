export function resolveMcpEndpoint(rawUrl?: string): string;

export function parseMcpHttpResponseFrames(
  contentType: string,
  bodyText: string,
): string[];

export function forwardJsonRpcLine(options: {
  endpoint: string;
  apiKey: string;
  rawLine: string;
  fetchImpl?: typeof fetch;
}): Promise<string[]>;

export function startStdioBridge(options: {
  endpoint: string;
  apiKey: string;
  input?: NodeJS.ReadableStream;
  output?: NodeJS.WritableStream;
  errorOutput?: NodeJS.WritableStream;
  fetchImpl?: typeof fetch;
}): {
  close: () => void;
  done: Promise<undefined>;
};
