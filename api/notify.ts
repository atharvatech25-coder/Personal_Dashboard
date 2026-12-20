// Vercel Serverless Function: /api/notify
// Relays ntfy.sh mobile push payloads server-to-server so UTF-8 emojis work safely
// and browser Origin headers do not trigger ntfy.sh 403 anti-abuse blocks.

const TOPIC_RE = /^[a-zA-Z0-9_-]{6,80}$/;

export async function POST(request: Request): Promise<Response> {
  try {
    const raw = await request.text();
    if (raw.length > 8192) {
      return Response.json({ ok: false, error: 'Payload too large' }, { status: 413 });
    }

    const body = JSON.parse(raw || '{}') as {
      topic?: unknown;
      title?: unknown;
      message?: unknown;
      priority?: unknown;
      tags?: unknown;
    };

    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    if (!TOPIC_RE.test(topic)) {
      return Response.json({ ok: false, error: 'Invalid ntfy topic' }, { status: 400 });
    }

    const title = typeof body.title === 'string' ? body.title.slice(0, 140) : 'Roadmap 2027 Alert';
    const message = typeof body.message === 'string' ? body.message.slice(0, 1000) : '';
    if (!message) {
      return Response.json({ ok: false, error: 'Message is required' }, { status: 400 });
    }

    const priority = body.priority === 4 || body.priority === 'high' ? 4 : 3;
    const tags = Array.isArray(body.tags)
      ? body.tags.filter((t): t is string => typeof t === 'string').slice(0, 5)
      : ['rocket', 'bell'];

    const upstream = await fetch('https://ntfy.sh/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, title, message, priority, tags }),
    });

    if (!upstream.ok) {
      return Response.json(
        { ok: false, error: `Push server returned HTTP ${upstream.status}` },
        { status: upstream.status }
      );
    }

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Relay failed' },
      { status: 500 }
    );
  }
}
