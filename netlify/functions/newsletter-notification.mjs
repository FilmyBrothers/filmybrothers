function respond(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export default async function newsletterNotification(request) {
  if (request.method !== "POST") {
    return respond(405, { error: "Method not allowed." });
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return respond(403, { error: "Invalid request origin." });
      }
    } catch {
      return respond(403, { error: "Invalid request origin." });
    }
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: "Invalid JSON body." });
  }

  const email = typeof payload?.email === "string" ? payload.email.trim() : "";
  if (email.length < 3 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return respond(400, { error: "Please provide a valid email address." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  const to = process.env.CONTACT_NOTIFICATION_TO || "filmybrothersofficial@gmail.com";
  if (!apiKey || !from) {
    console.error("Newsletter email is not configured. Set RESEND_API_KEY and CONTACT_FROM_EMAIL.");
    return respond(503, { error: "Newsletter email notifications are not configured." });
  }

  let providerResponse;
  try {
    providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject: "New website newsletter sign-up",
        text: `A new email address signed up for the Filmy Brothers newsletter:\n\n${email}`,
      }),
    });
  } catch (error) {
    console.error("Resend request for the newsletter notification failed.", error);
    return respond(502, { error: "The email provider could not be reached." });
  }

  if (!providerResponse.ok) {
    console.error("Resend rejected the newsletter notification.", {
      status: providerResponse.status,
      details: await providerResponse.text(),
    });
    return respond(502, { error: "The email provider rejected the notification." });
  }

  return respond(200, { sent: true });
}
