// Supabase Edge Function: ticket-notify
// Sends email alerts via Resend when a new ticket is created:
// - Admins receive emails for ALL orders
// - Department staff (e.g. Graphics & Clipping) receive emails for their assigned departments

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const FROM_EMAIL = Deno.env.get("CAKE_FROM_EMAIL") ?? "Cake Studios Portal <onboarding@resend.dev>";

    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({ ok: false, reason: "RESEND_API_KEY secret is not configured." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    // Supports both Supabase Database Webhook payload ({ record: {...} }) and direct client invocation
    const ticket = body.record ?? body.ticket ?? body;
    const { id, department, subject, preview_body } = ticket;

    if (!id || !department || !subject) {
      return new Response(
        JSON.stringify({ ok: false, error: "Missing ticket id, department, or subject." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: staffRows, error: staffErr } = await adminClient
      .from("staff_members")
      .select("role, departments, display_name, notification_email");

    if (staffErr) throw staffErr;

    const recipients = new Set<string>();
    for (const member of staffRows ?? []) {
      const email = (member.notification_email || "").trim();
      if (!email) continue;
      const isAdmin = member.role === "admin";
      const hasDept = Array.isArray(member.departments) && member.departments.includes(department);
      if (isAdmin || hasDept) {
        recipients.add(email);
      }
    }

    if (recipients.size === 0) {
      return new Response(
        JSON.stringify({ ok: true, sent: 0, reason: "No matching notification emails configured." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const shortId = String(id).slice(0, 8).toUpperCase();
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

    const resendData = await resendRes.json();
    return new Response(
      JSON.stringify({ ok: resendRes.ok, sent: recipients.size, recipients: Array.from(recipients), resend: resendData }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
