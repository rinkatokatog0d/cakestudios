// Supabase Edge Function: ticket-notify
// Sends instant Discord Webhook embeds AND/OR Resend email alerts when a new ticket is created.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ROLE_ID = "1557459667427532811";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const FROM_EMAIL = Deno.env.get("CAKE_FROM_EMAIL") ?? "Cake Studios Portal <onboarding@resend.dev>";

    const body = await req.json();
    const ticket = body.record ?? body.ticket ?? body;
    const { id, department, subject, preview_body } = ticket;

    if (!id || !department || !subject) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing ticket id, department, or subject." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const shortId = String(id).slice(0, 8).toUpperCase();

    // 1. Send Discord Webhook Alerts (stored in public.studio_settings)
    let discordSent = 0;
    let discordStatus = 0;
    const { data: settingsRows, error: settingsErr } = await adminClient
      .from("studio_settings")
      .select("key, value")
      .in("key", ["discord_webhook_all", "discord_webhook_gfx_motion"]);

    const settingsMap: Record<string, string> = {};
    for (const row of settingsRows ?? []) {
      settingsMap[row.key] = (row.value || "").trim();
    }

    const webhookTargets = new Set<string>();
    if (settingsMap.discord_webhook_all?.startsWith("https://")) {
      webhookTargets.add(settingsMap.discord_webhook_all);
    }
    if (
      (department === "Cake Graphics" || department === "Cake Motion") &&
      settingsMap.discord_webhook_gfx_motion?.startsWith("https://")
    ) {
      webhookTargets.add(settingsMap.discord_webhook_gfx_motion);
    }

    const discordEmbed = {
      username: "Cake Studios Portal",
      content: `<@&${ROLE_ID}>`,
      allowed_mentions: { roles: [ROLE_ID] },
      embeds: [
        {
          title: `New Ticket #${shortId}: ${subject}`,
          description: preview_body ? String(preview_body).slice(0, 1000) : "New project request submitted.",
          color: 16731533,
          fields: [
            { name: "Department", value: department, inline: true },
            { name: "Portal", value: "[Open Staff Inbox](https://cakestudios.pages.dev/portal.html)", inline: true },
          ],
          footer: { text: "Cake Studios — Make. Create. Deliver." },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    for (const url of webhookTargets) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "CakeStudios-Portal/1.0",
          },
          body: JSON.stringify(discordEmbed),
        });
        discordStatus = res.status;
        if (res.ok) discordSent++;
      } catch (_) {}
    }

    // 2. Send Resend Email Alerts (if RESEND_API_KEY is configured)
    let emailSent = 0;
    if (RESEND_API_KEY) {
      const { data: staffRows } = await adminClient
        .from("staff_members")
        .select("role, departments, notification_email");

      const recipients = new Set<string>();
      for (const member of staffRows ?? []) {
        const email = (member.notification_email || "").trim();
        if (!email) continue;
        const isAdmin = member.role === "admin";
        const hasDept = Array.isArray(member.departments) && member.departments.includes(department);
        if (isAdmin || hasDept) recipients.add(email);
      }

      if (recipients.size > 0) {
        const htmlContent = `
          <div style="font-family:Inter,Arial,sans-serif;background:#09090E;color:#FFF5F8;padding:28px;border-radius:14px;border:1px solid #FF8FB5;">
            <p style="color:#FF8FB5;font-size:11px;font-weight:700;letter-spacing:2px;margin:0 0 10px;">CAKE STUDIOS / NEW TICKET</p>
            <h2 style="margin:0 0 12px;font-size:20px;">${subject}</h2>
            <p style="margin:0 0 16px;color:#A69BA3;font-size:13px;">
              Department: <strong style="color:#FFF5F8;">${department}</strong> · Ticket #${shortId}
            </p>
            ${preview_body ? `<div style="background:#130F17;padding:14px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);color:#EADBE3;font-size:13px;line-height:1.6;margin-bottom:20px;">${String(preview_body).slice(0, 800)}</div>` : ""}
            <a href="https://cakestudios.pages.dev/portal.html" style="display:inline-block;background:#FF4D8D;color:#180A11;font-weight:800;font-size:13px;padding:12px 18px;border-radius:8px;text-decoration:none;">Open in Staff Inbox ↗</a>
          </div>
        `;
        const resendRes = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: FROM_EMAIL,
            to: Array.from(recipients),
            subject: `[${department}] New Ticket #${shortId}: ${subject}`,
            html: htmlContent,
          }),
        });
        if (resendRes.ok) emailSent = recipients.size;
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        discordSent,
        emailSent,
        webhooksFound: webhookTargets.size,
        discordStatus,
        settingsError: settingsErr ? settingsErr.message : null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
