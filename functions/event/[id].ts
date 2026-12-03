interface EventContext {
  params: { id?: string | string[] };
  request: Request;
}

export async function onRequestGet(context: EventContext): Promise<Response> {
  const rawId = context.params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!id) {
    return new Response("Event not found", { status: 404 });
  }
  const upstream = `https://ticketing-back.onrender.com/api/gatewav2/events/${encodeURIComponent(id)}/share`;
  const res = await fetch(upstream, {
    headers: {
      accept: context.request.headers.get("accept") || "text/html",
      "user-agent": context.request.headers.get("user-agent") || "GateWav-Edge",
    },
  });
  const headers = new Headers(res.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  return new Response(res.body, { status: res.status, headers });
}
