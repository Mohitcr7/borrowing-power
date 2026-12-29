import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

type Reply = { text: string; model?: string } | { tool: string; input: unknown } | { status: number } | { hang: true };

/** Stands in for the Anthropic API over HTTP, so tests run the real SDK and cost nothing. */
export async function startFakeAnthropic() {
  const replies: Reply[] = [];
  const requests: { messages: { role: string; content: unknown }[]; fallbacks?: unknown }[] = [];

  const server = createServer(async (request, response) => {
    requests.push(JSON.parse(await readBody(request)));
    const reply = replies.shift() ?? { status: 500 };
    if ('hang' in reply) return;
    if ('status' in reply) {
      response.writeHead(reply.status, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ type: 'error', error: { type: 'api_error', message: 'fake outage' } }));
      return;
    }
    const usesTool = 'tool' in reply;
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        id: 'msg_fake',
        type: 'message',
        role: 'assistant',
        model: ('model' in reply && reply.model) || 'claude-opus-5-6',
        content: usesTool
          ? [{ type: 'tool_use', id: `toolu_${requests.length}`, name: reply.tool, input: reply.input }]
          : [{ type: 'text', text: reply.text }],
        stop_reason: usesTool ? 'tool_use' : 'end_turn',
        stop_sequence: null,
        usage: { input_tokens: 1000, output_tokens: 100 },
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    /** Sets the next replies, and forgets everything before them. */
    script(...next: Reply[]) {
      replies.splice(0, replies.length, ...next);
      requests.length = 0;
    },
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

async function readBody(request: IncomingMessage) {
  let body = '';
  for await (const chunk of request) body += chunk;
  return body;
}
