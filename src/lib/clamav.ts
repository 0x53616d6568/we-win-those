import "server-only";
import { connect } from "node:net";

type Verdict = "clean" | "infected" | "scanner_unavailable";

// clamd zINSTREAM: 32-bit big-endian chunk sizes and a final zero length.
export async function scanUpload(bytes: Buffer): Promise<Verdict> {
  const port = Number(process.env.CLAMAV_PORT ?? 3310);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return "scanner_unavailable";
  return new Promise<Verdict>((resolve) => {
    const socket = connect(port, process.env.CLAMAV_HOST?.trim() || "127.0.0.1");
    let offset = 0;
    let reply = "";
    let complete = false;
    const timer = setTimeout(() => finish("scanner_unavailable"), 120_000);

    function finish(verdict: Verdict) {
      clearTimeout(timer);
      socket.destroy();
      resolve(verdict);
    }

    function sendChunks() {
      while (offset < bytes.length) {
        const chunk = bytes.subarray(offset, offset + 65536);
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length);
        socket.write(length);
        offset += chunk.length;
        if (!socket.write(chunk)) {
          socket.once("drain", sendChunks);
          return;
        }
      }
      complete = true;
      socket.write(Buffer.alloc(4));
    }

    socket.once("connect", () => {
      socket.write("zINSTREAM\0");
      sendChunks();
    });
    socket.once("error", () => finish("scanner_unavailable"));
    socket.once("close", () => finish("scanner_unavailable"));
    socket.on("data", chunk => {
      reply += chunk.toString("utf8");
      if (reply.length > 4096) return finish("scanner_unavailable");
      if (!reply.includes("\0")) return;
      if (complete && reply === "stream: OK\0") return finish("clean");
      if (/^stream: .+ FOUND\0$/.test(reply)) return finish("infected");
      finish("scanner_unavailable");
    });
  });
}
