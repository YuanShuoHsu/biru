// 測試用的儲存空間：只有 biru-api 上傳影片與 3D 模型用得到的 PUT、GET（含 Range）
// https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html
import { createServer } from "node:http";
import { buffer } from "node:stream/consumers";

const objects = new Map<string, { body: Buffer; type?: string }>();

createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  const { pathname } = new URL(request.url!, "http://localhost");

  if (request.method === "PUT") {
    objects.set(pathname, {
      body: await buffer(request),
      type: request.headers["content-type"],
    });
    response.end();

    return;
  }

  const object = objects.get(pathname);
  if (!object) {
    response.writeHead(pathname === "/" ? 200 : 404).end();

    return;
  }

  const { body, type } = object;
  const [, from, to] =
    /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "") ?? [];
  const start = Number(from ?? 0);
  const end = Math.min(to ? Number(to) : Infinity, body.length - 1);
  response
    .writeHead(from ? 206 : 200, {
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      ...(from && { "Content-Range": `bytes ${start}-${end}/${body.length}` }),
      ...(type && { "Content-Type": type }),
    })
    .end(body.subarray(start, end + 1));
}).listen(3003);
