import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

if (!window.__CAKE_PORTAL_BOOTED__) {
  window.__CAKE_PORTAL_BOOTED__ = true;

  // Connected to active Phase 2 Supabase project (usgkusrzrroeupvkpbue.supabase.co)
  const SUPABASE_URL = window.CAKE_SUPABASE_URL || "https://usgkusrzrroeupvkpbue.supabase.co";
  const SUPABASE_ANON_KEY = window.CAKE_SUPABASE_ANON_KEY || "sb_publishable_pujopcTM-Sic3V-mXVKRxQ_16EhsEue";

  const ready =
    typeof SUPABASE_URL === "string" &&
    SUPABASE_URL.startsWith("https://") &&
    typeof SUPABASE_ANON_KEY === "string" &&
    SUPABASE_ANON_KEY.length > 15 &&
    !SUPABASE_ANON_KEY.startsWith("YOUR_");

  const supabase = ready ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
  const $ = (s) => document.querySelector(s);
  const show = (s, on = true) => {
    const el = typeof s === "string" ? $(s) : s;
    if (el) el.classList.toggle("hidden", !on);
  };

  const state = {
    user: null,
    staff: false,
    role: "client",
    departments: [],
    staffMembers: [],
    realtimeChannel: null,
    staffViewingAsClient: false,
    mode: "login",
    demoMode: false,
    activeTicketId: null,
    clientTickets: [],
    staffTickets: [],
    demoTickets: [
      {
        id: "demo-tkt-101",
        user_id: "demo-client-uuid",
        department: "Cake Developments",
        subject: "Custom SaaS Dashboard + Automated Webhook Pipeline",
        status: "in_progress",
        created_at: "2026-12-03T11:20:00Z",
        updated_at: "2026-12-05T09:45:00Z"
      },
      {
        id: "demo-tkt-102",
        user_id: "demo-client-uuid",
        department: "Cake Graphics",
        subject: "Season Launch Branding Pack (Logo + YouTube Banner + 4 Thumbnails)",
        status: "open",
        created_at: "2026-12-04T15:10:00Z",
        updated_at: "2026-12-04T16:30:00Z"
      },
      {
        id: "demo-tkt-103",
        user_id: "demo-client-2",
        department: "Cake Motion",
        subject: "60s Product Launch Trailer with Custom Sound Design",
        status: "open",
        created_at: "2026-12-05T08:00:00Z",
        updated_at: "2026-12-05T08:00:00Z"
      },
      {
        id: "demo-tkt-104",
        user_id: "demo-client-uuid",
        department: "Cake Digital",
        subject: "Creator Portfolio & Commission Landing Page",
        status: "closed",
        created_at: "2026-11-28T14:00:00Z",
        updated_at: "2026-12-01T19:15:00Z"
      }
    ],
    demoMessages: {
      "demo-tkt-101": [
        {
          id: "m-1",
          ticket_id: "demo-tkt-101",
          author_id: "demo-client-uuid",
          body: "Hey Cake Developments team! We need a custom client dashboard with role-based access and an automated status webhook for our platform. Target launch is next Friday.",
          created_at: "2026-12-03T11:20:00Z"
        },
        {
          id: "m-2",
          ticket_id: "demo-tkt-101",
          author_id: "demo-staff-uuid",
          body: "Welcome! We reviewed your brief and scoped the Supabase RLS schema + REST webhook endpoint. Milestone 1 build is underway and we'll share a staging link here tomorrow.",
          created_at: "2026-12-05T09:45:00Z"
        }
      ],
      "demo-tkt-102": [
        {
          id: "m-3",
          ticket_id: "demo-tkt-102",
          author_id: "demo-client-uuid",
          body: "Looking for an obsidian-and-strawberry pink branding suite matching our new emblem. Need 4 high-contrast thumbnail templates and an animated-style static banner.",
          created_at: "2026-12-04T15:10:00Z"
        }
      ],
      "demo-tkt-103": [
        {
          id: "m-4",
          ticket_id: "demo-tkt-103",
          author_id: "demo-client-2",
          body: "We have raw 4K product captures and voiceover stems ready. Looking for a tight 60-second launch trailer cut for YouTube Shorts and Reels.",
          created_at: "2026-12-05T08:00:00Z"
        }
      ],
      "demo-tkt-104": [
        {
          id: "m-5",
          ticket_id: "demo-tkt-104",
          author_id: "demo-client-uuid",
          body: "Need a fast, dark-themed portfolio page hosted on Cloudflare Pages.",
          created_at: "2026-11-28T14:00:00Z"
        },
        {
          id: "m-6",
          ticket_id: "demo-tkt-104",
          author_id: "demo-staff-uuid",
          body: "All files delivered and deployed live! Marking this ticket complete — open a new ticket anytime you want additions.",
          created_at: "2026-12-01T19:15:00Z"
        }
      ]
    }
  };

  async function uploadAttachments(fileInput, ticketId) {
    if (!fileInput || !fileInput.files || !fileInput.files.length) return [];
    const uploaded = [];
    for (const file of Array.from(fileInput.files)) {
      if (file.size > 10 * 1024 * 1024) {
        notify(`Skipped ${file.name}: file exceeds 10MB limit.`, "error");
        continue;
      }
      if (state.demoMode || !supabase) {
        uploaded.push({
          name: file.name,
          type: file.type || "application/octet-stream",
          url: URL.createObjectURL(file)
        });
        continue;
      }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${ticketId}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("ticket-attachments")
        .upload(path, file, { upsert: false });
      if (upErr) {
        notify(`Could not upload ${file.name}: ${upErr.message}`, "error");
        continue;
      }
      const { data: pub } = supabase.storage.from("ticket-attachments").getPublicUrl(path);
      uploaded.push({
        name: file.name,
        type: file.type || "application/octet-stream",
        url: pub.publicUrl
      });
    }
    return uploaded;
  }

  function renderAttachmentsHtml(attachments) {
    if (!Array.isArray(attachments) || !attachments.length) return "";
    return `<div class="attach-list">${attachments.map((a) => {
      const isImg = (a.type || "").startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(a.name || "");
      if (isImg) {
        return `<a href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(a.name)}"><img class="attach-img" src="${escapeHtml(a.url)}" alt="${escapeHtml(a.name)}"></a>`;
      }
      return `<a class="attach-pill" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">📎 ${escapeHtml(a.name)}</a>`;
    }).join("")}</div>`;
  }

  function renderQuoteHtml(m, isStaffView) {
    const q = m.quote_data || {};
    const status = q.status || "pending";
    const statusBadge = status === "approved"
      ? '<span class="status closed">APPROVED</span>'
      : status === "changes_requested"
        ? '<span class="status in_progress">CHANGES REQUESTED</span>'
        : '<span class="status open">PENDING APPROVAL</span>';
    const items = Array.isArray(q.items) ? q.items : [];
    const canRespond = !isStaffView && status === "pending";
    return `
      <div class="quote-card">
        <div class="quote-top">
          <div>
            <div class="eyebrow" style="margin-bottom:4px;">OFFICIAL STUDIO QUOTE</div>
            <div class="quote-price">${escapeHtml(q.price || "TBD")}</div>
          </div>
          <div style="text-align:right;">
            ${statusBadge}
            <div class="quote-eta" style="margin-top:6px;">ETA: ${escapeHtml(q.eta || "Agreed scope")}</div>
          </div>
        </div>
        ${items.length ? `<ul class="quote-items">${items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>` : ""}
        ${canRespond ? `
          <div class="quote-actions">
            <button type="button" class="btn-primary small" data-quote-act="approved" data-msg-id="${escapeHtml(m.id)}">Approve Quote ✓</button>
            <button type="button" class="btn-secondary" data-quote-act="changes_requested" data-msg-id="${escapeHtml(m.id)}">Request Changes</button>
          </div>
        ` : ""}
      </div>
    `;
  }

  const escapeHtml = (v = "") =>
    String(v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const dateText = (v) => {
    try {
      return new Date(v).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch {
      return String(v || "");
    }
  };

  const statusLabel = (s = "open") => {
    if (s === "in_progress") return "IN PROGRESS";
    if (s === "closed") return "CLOSED";
    return "OPEN";
  };

  const statusTag = (s = "open") =>
    `<span class="status ${escapeHtml(s)}">${escapeHtml(statusLabel(s))}</span>`;

  const brandLogo = $("#brand-logo");
  const brandFallback = $("#brand-fallback");
  if (brandLogo && brandFallback) {
    brandLogo.addEventListener("error", () => {
      show(brandLogo, false);
      show(brandFallback, true);
    });
  }

  if ($("#year")) $("#year").textContent = new Date().getFullYear();
  if (!ready) show("#config-warning", true);

  function notify(msg, type = "info") {
    const banner = $("#toast-banner");
    const text = $("#toast-text");
    if (!banner || !text) {
      if ($("#auth-message")) $("#auth-message").textContent = msg;
      return;
    }
    banner.classList.remove("error", "success", "hidden");
    if (type === "error") banner.classList.add("error");
    if (type === "success") banner.classList.add("success");
    text.textContent = msg;
  }

  $("#toast-close")?.addEventListener("click", () => show("#toast-banner", false));

  function authMode(mode) {
    state.mode = mode;
    const isSignup = mode === "signup";
    const isForgot = mode === "forgot";

    $("#login-tab")?.classList.toggle("active", mode === "login");
    $("#signup-tab")?.classList.toggle("active", isSignup);
    $("#login-tab")?.setAttribute("aria-selected", String(mode === "login"));
    $("#signup-tab")?.setAttribute("aria-selected", String(isSignup));

    show("#name-wrap", isSignup);
    if ($("#full-name")) $("#full-name").required = isSignup;

    show("#password-wrap", !isForgot);
    if ($("#password")) $("#password").required = !isForgot;

    if (isForgot) {
      $("#auth-title").textContent = "Reset your password";
      $("#auth-subtitle").textContent = "Enter your account email and we'll send a recovery link.";
      $("#auth-submit").textContent = "Send reset link ↗";
    } else if (isSignup) {
      $("#auth-title").textContent = "Create your client account";
      $("#auth-subtitle").textContent = "Start and track projects across all four Cake Studios departments.";
      $("#auth-submit").textContent = "Create account ↗";
    } else {
      $("#auth-title").textContent = "Sign in to your portal";
      $("#auth-subtitle").textContent = "Pick up where your project conversation left off.";
      $("#auth-submit").textContent = "Sign in ↗";
    }

    show("#forgot", mode === "login");
    show("#back-to-login", isForgot);
    if ($("#auth-message")) $("#auth-message").textContent = "";
  }

  $("#login-tab")?.addEventListener("click", () => authMode("login"));
  $("#signup-tab")?.addEventListener("click", () => authMode("signup"));
  $("#forgot")?.addEventListener("click", () => authMode("forgot"));
  $("#back-to-login")?.addEventListener("click", () => authMode("login"));

  $("#auth-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!supabase) {
      notify("Supabase client is not configured.", "error");
      return;
    }
    const btn = $("#auth-submit");
    btn.disabled = true;
    if ($("#auth-message")) $("#auth-message").textContent = "";
    show("#toast-banner", false);

    try {
      const email = $("#email").value.trim();
      const password = $("#password").value;
      const redirectUrl = location.origin.startsWith("http")
        ? location.origin + location.pathname
        : "https://cakestudios.pages.dev/portal.html";

      if (state.mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: redirectUrl
        });
        if (error) throw error;
        notify("If an account exists for " + email + ", a password reset link has been sent.", "success");
        authMode("login");
      } else if (state.mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: $("#full-name").value.trim() },
            emailRedirectTo: redirectUrl
          }
        });
        if (error) throw error;
        if (!data.session) {
          notify("Account created! Check your email inbox for the confirmation link, then sign in.", "success");
        } else {
          await loadSession();
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await loadSession();
      }
    } catch (err) {
      if ($("#auth-message")) {
        $("#auth-message").textContent = err.message || "Authentication failed. Please verify your credentials.";
      }
    } finally {
      btn.disabled = false;
    }
  });

  $("#recovery-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!supabase) return;
    const btn = $("#recovery-submit");
    btn.disabled = true;
    try {
      const newPassword = $("#recovery-password").value;
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      show("#recovery-form", false);
      show("#auth-form", true);
      notify("Your password has been updated. Welcome back!", "success");
      await loadSession();
    } catch (err) {
      notify(err.message || "Could not update password.", "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#preview-client-btn")?.addEventListener("click", () => startDemoSession(false));
  $("#preview-staff-btn")?.addEventListener("click", () => startDemoSession(true));

  function startDemoSession(asStaff) {
    state.demoMode = true;
    state.staff = asStaff;
    state.role = asStaff ? "admin" : "client";
    state.departments = asStaff ? ["Cake Developments", "Cake Graphics", "Cake Motion", "Cake Digital", "General"] : [];
    state.staffMembers = [
      { user_id: "demo-staff-uuid", display_name: "RIN G0D", role: "admin", departments: ["Cake Developments", "Cake Graphics", "Cake Motion", "Cake Digital", "General"], notification_email: "cake.studioshq@gmail.com" },
      { user_id: "demo-gfx-uuid", display_name: "Graphics & Clipping Lead", role: "staff", departments: ["Cake Graphics", "Cake Motion"], notification_email: "gfx.clipping@example.com" }
    ];
    state.staffViewingAsClient = false;
    state.user = {
      id: asStaff ? "demo-staff-uuid" : "demo-client-uuid",
      email: asStaff ? "staff@cakestudios.pages.dev" : "client@example.com",
      user_metadata: { full_name: asStaff ? "RIN G0D (Studio Lead)" : "Alex Rivera" }
    };
    $("#connection-dot")?.classList.add("demo");
    if ($("#connection-label")) {
      $("#connection-label").textContent = asStaff ? "Preview Mode (Staff Inbox)" : "Preview Mode (Client Portal)";
    }
    renderWorkspaceShell();
    notify(
      asStaff
        ? "Previewing Private Staff View. Try filtering by department, changing ticket status, or sending a staff reply."
        : "Previewing Client Dashboard. Try creating a ticket for any of the 4 departments or replying in a thread.",
      "info"
    );
  }

  $("#signout")?.addEventListener("click", async () => {
    if (state.demoMode) {
      state.demoMode = false;
      state.user = null;
      state.staff = false;
      $("#connection-dot")?.classList.remove("demo");
      if ($("#connection-label")) $("#connection-label").textContent = "Supabase Connected";
    } else if (supabase) {
      await supabase.auth.signOut();
      state.user = null;
      state.staff = false;
    }
    $("#portal-shell")?.classList.remove("expanded-app");
    show("#app-view", false);
    show("#auth-view", true);
    show("#toast-banner", false);
  });

  $("#toggle-role-view")?.addEventListener("click", () => {
    if (!state.staff) return;
    state.staffViewingAsClient = !state.staffViewingAsClient;
    updateRoleViewVisibility();
    startRealtime();
  });

  function updateRoleViewVisibility() {
    const showStaff = state.staff && !state.staffViewingAsClient;
    show("#staff-view", showStaff);
    show("#customer-view", !showStaff);
    show("#toggle-role-view", state.staff);
    $("#portal-shell")?.classList.toggle("expanded-app", showStaff);
    if ($("#workspace-eyebrow")) {
      $("#workspace-eyebrow").textContent = showStaff
        ? "CAKE STUDIOS / PRIVATE STAFF WORKSPACE"
        : "CAKE STUDIOS / CLIENT WORKSPACE";
    }
    if ($("#role-badge")) {
      $("#role-badge").textContent = state.staff
        ? (showStaff ? (state.role === "admin" ? "ADMIN" : "STAFF") : "STAFF (CLIENT VIEW)")
        : "CLIENT ACCOUNT";
    }
    renderDiscordRolePills(showStaff);
    show("#staff-subtabs", showStaff && state.role === "admin");
    if (showStaff && state.role !== "admin") {
      show("#staff-inbox-panel", true);
      show("#staff-roles-panel", false);
    }
    if ($("#toggle-role-view")) {
      $("#toggle-role-view").textContent = showStaff
        ? "Switch to Client View"
        : "Switch to Staff Inbox";
    }

    if (showStaff) {
      loadStaffTickets();
    } else {
      loadCustomerTickets();
    }
  }

  function renderWorkspaceShell() {
    if (!state.user) return;
    if ($("#account-email")) $("#account-email").textContent = state.user.email || "";
    const fullName = state.user.user_metadata?.full_name?.trim() || "";
    const first = fullName.split(/\s+/)[0];
    if ($("#welcome")) $("#welcome").textContent = first ? `Welcome, ${first}.` : "Welcome back.";
    show("#auth-view", false);
    show("#app-view", true);
    updateRoleViewVisibility();
    startRealtime();
  }

  async function loadSession() {
    if (!supabase || state.demoMode) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      $("#portal-shell")?.classList.remove("expanded-app");
      show("#auth-view", true);
      show("#app-view", false);
      return;
    }
    state.user = session.user;
    const { data: profile, error: profErr } = await supabase.rpc("get_my_staff_profile");
    if (!profErr && profile && typeof profile.is_staff === "boolean") {
      state.staff = profile.is_staff;
      state.role = profile.role || (profile.is_staff ? "admin" : "client");
      state.departments = Array.isArray(profile.departments) ? profile.departments : [];
    } else {
      const { data: isStaff, error } = await supabase.rpc("is_cake_staff");
      state.staff = !error && isStaff === true;
      state.role = state.staff ? "admin" : "client";
      state.departments = state.staff ? ["Cake Developments", "Cake Graphics", "Cake Motion", "Cake Digital", "General"] : [];
    }
    state.staffViewingAsClient = false;
    renderWorkspaceShell();
  }

  const deptCards = document.querySelectorAll("#dept-cards .dept-option");
  const deptSelect = $("#department");

  deptCards.forEach((card) => {
    card.addEventListener("click", () => {
      deptCards.forEach((c) => c.classList.remove("selected"));
      card.classList.add("selected");
      if (deptSelect) deptSelect.value = card.dataset.dept;
    });
  });

  deptSelect?.addEventListener("change", () => {
    deptCards.forEach((c) => {
      c.classList.toggle("selected", c.dataset.dept === deptSelect.value);
    });
  });

  $("#new-ticket")?.addEventListener("click", () => {
    show("#customer-list-section", false);
    show("#ticket-detail", false);
    show("#new-ticket-panel", true);
  });

  $("#cancel-ticket")?.addEventListener("click", () => {
    show("#new-ticket-panel", false);
    show("#customer-list-section", true);
  });

  function updateKpis(prefix, tickets) {
    const total = tickets.length;
    const open = tickets.filter((t) => t.status === "open").length;
    const prog = tickets.filter((t) => t.status === "in_progress").length;
    const closed = tickets.filter((t) => t.status === "closed").length;
    if ($(`#${prefix}-kpi-total`)) $(`#${prefix}-kpi-total`).textContent = String(total);
    if ($(`#${prefix}-kpi-open`)) $(`#${prefix}-kpi-open`).textContent = String(open);
    if ($(`#${prefix}-kpi-progress`)) $(`#${prefix}-kpi-progress`).textContent = String(prog);
    if ($(`#${prefix}-kpi-closed`)) $(`#${prefix}-kpi-closed`).textContent = String(closed);
  }

  function renderTicketCard(t, isActive = false) {
    const shortId = String(t.id).slice(0, 8).toUpperCase();
    return `
      <button class="ticket-card ${isActive ? "active-card" : ""}" type="button" data-ticket="${escapeHtml(t.id)}">
        <div class="ticket-top">
          <strong>${escapeHtml(t.subject)}</strong>
          ${statusTag(t.status)}
        </div>
        <div class="ticket-meta">
          <span class="dept-pill">${escapeHtml(t.department)}</span>
          <span>#${escapeHtml(shortId)}</span>
          <span>· Updated ${escapeHtml(dateText(t.updated_at))}</span>
        </div>
      </button>
    `;
  }

  async function loadCustomerTickets() {
    if (state.demoMode) {
      state.clientTickets = state.demoTickets
        .filter((t) => t.user_id === "demo-client-uuid")
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
      updateKpis("client", state.clientTickets);
      renderFilteredClientTickets();
      return;
    }
    if (!supabase) return;
    const { data, error } = await supabase
      .from("tickets")
      .select("id,user_id,subject,department,status,created_at,updated_at")
      .order("updated_at", { ascending: false });

    if (error) {
      $("#ticket-list").innerHTML = `<div class="empty-state">Could not load your tickets (${escapeHtml(error.message)}). Please refresh.</div>`;
      return;
    }
    state.clientTickets = data || [];
    updateKpis("client", state.clientTickets);
    renderFilteredClientTickets();
  }

  function renderFilteredClientTickets() {
    const query = ($("#client-search")?.value || "").trim().toLowerCase();
    const statusFilter = $("#client-status-filter")?.value || "all";
    const deptFilter = $("#client-dept-filter")?.value || "all";

    const filtered = state.clientTickets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (deptFilter !== "all" && t.department !== deptFilter) return false;
      if (query) {
        const hay = `${t.subject} ${t.department} ${t.id}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      $("#ticket-list").innerHTML = state.clientTickets.length
        ? `<div class="empty-state">No tickets match your current filters.</div>`
        : `<div class="empty-state">You haven't opened any tickets yet.<br>Click <strong>New ticket +</strong> to start a project with any of our 4 departments.</div>`;
      return;
    }

    $("#ticket-list").innerHTML = filtered
      .map((t) => renderTicketCard(t, t.id === state.activeTicketId))
      .join("");

    $("#ticket-list").querySelectorAll("[data-ticket]").forEach((btn) => {
      btn.addEventListener("click", () => openTicket(btn.dataset.ticket, false));
    });
  }

  $("#client-search")?.addEventListener("input", renderFilteredClientTickets);
  $("#client-status-filter")?.addEventListener("change", renderFilteredClientTickets);
  $("#client-dept-filter")?.addEventListener("change", renderFilteredClientTickets);
  $("#client-refresh")?.addEventListener("click", loadCustomerTickets);

  $("#ticket-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#submit-ticket-btn") || e.submitter;
    if (btn) btn.disabled = true;

    const department = $("#department").value;
    const subject = $("#subject").value.trim();
    const body = $("#ticket-body").value.trim();

    if (subject.length < 3) {
      notify("Subject must be at least 3 characters long.", "error");
      if (btn) btn.disabled = false;
      return;
    }

    try {
      if (state.demoMode) {
        const now = new Date().toISOString();
        const newId = "demo-tkt-" + Math.floor(200 + Math.random() * 799);
        const newTicket = {
          id: newId,
          user_id: "demo-client-uuid",
          department,
          subject,
          status: "open",
          created_at: now,
          updated_at: now
        };
        state.demoTickets.unshift(newTicket);
        const atts = await uploadAttachments($("#ticket-files"), newId);
        state.demoMessages[newId] = [
          {
            id: "m-" + Date.now(),
            ticket_id: newId,
            author_id: state.user.id,
            body,
            attachments: atts,
            msg_type: "message",
            created_at: now
          }
        ];
        $("#ticket-form").reset();
        show("#new-ticket-panel", false);
        show("#customer-list-section", true);
        notify(`Ticket routed to ${department}!`, "success");
        await loadCustomerTickets();
        await openTicket(newId, false);
        return;
      }

      const { data, error } = await supabase
        .from("tickets")
        .insert({
          user_id: state.user.id,
          department,
          subject
        })
        .select("id")
        .single();

      if (error) throw error;

      const atts = await uploadAttachments($("#ticket-files"), data.id);
      const { error: msgError } = await supabase
        .from("ticket_messages")
        .insert({
          ticket_id: data.id,
          author_id: state.user.id,
          body,
          attachments: atts
        });

      if (msgError) throw msgError;

      try {
        await supabase.functions.invoke("ticket-notify", {
          body: { id: data.id, department, subject, preview_body: body }
        });
      } catch (_notifyErr) {}
      $("#ticket-form").reset();
      show("#new-ticket-panel", false);
      show("#customer-list-section", true);
      notify(`Ticket submitted to ${department}.`, "success");
      await loadCustomerTickets();
      await openTicket(data.id, false);
    } catch (err) {
      notify("Couldn't submit ticket: " + (err.message || "Unknown error"), "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  async function openTicket(id, isStaffView) {
    state.activeTicketId = id;
    let ticket = null;
    let msgs = [];

    if (state.demoMode) {
      ticket = state.demoTickets.find((x) => x.id === id);
      msgs = state.demoMessages[id] || [];
      if (!ticket) {
        notify("Ticket not found.", "error");
        return;
      }
    } else {
      const { data: tData, error: tErr } = await supabase
        .from("tickets")
        .select("*")
        .eq("id", id)
        .single();

      if (tErr) {
        notify("Couldn't open ticket: " + tErr.message, "error");
        return;
      }
      ticket = tData;

      const { data: mData, error: mErr } = await supabase
        .from("ticket_messages")
        .select("id,author_id,body,attachments,msg_type,quote_data,created_at")
        .eq("ticket_id", id)
        .order("created_at", { ascending: true });

      if (mErr) {
        notify("Couldn't load messages: " + mErr.message, "error");
        return;
      }
      msgs = mData || [];
    }

    if (isStaffView) {
      renderFilteredStaffTickets();
    }

    const targetSelector = isStaffView ? "#staff-detail" : "#ticket-detail";
    const target = $(targetSelector);
    const shortId = String(ticket.id).slice(0, 8).toUpperCase();

    const messagesHtml = msgs.length
      ? msgs.map((m) => {
          const isOwnMessage = m.author_id === state.user.id;
          const isStaffAuthor = isStaffView ? isOwnMessage : !isOwnMessage;
          const authorLabel = isStaffView
            ? (isOwnMessage ? "Cake Studios Staff (You)" : "Client")
            : (isOwnMessage ? "You" : "Cake Studios Staff");

          const extraHtml = m.msg_type === "quote"
            ? renderQuoteHtml(m, isStaffView)
            : renderAttachmentsHtml(m.attachments);
          return `
            <article class="msg ${isStaffAuthor ? "staff-msg" : ""}">
              <div class="msg-head">
                <span class="msg-author">${isStaffAuthor ? "✳ " : ""}${escapeHtml(authorLabel)}</span>
                <time>${escapeHtml(dateText(m.created_at))}</time>
              </div>
              <p>${escapeHtml(m.body)}</p>
              ${extraHtml}
            </article>
          `;
        }).join("")
      : `<div class="empty-state">No messages in this thread yet.</div>`;

    const canReply = isStaffView || ticket.status !== "closed";

    target.innerHTML = `
      <div class="detail-box">
        <div class="detail-head">
          <button type="button" class="btn-link" data-back>
            ← ${isStaffView ? "Close thread" : "Back to all tickets"}
          </button>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="live-badge"><i></i>LIVE</span><span class="dept-pill">${escapeHtml(ticket.department)}</span>
            ${statusTag(ticket.status)}
          </div>
        </div>

        <div class="detail-title-area">
          <h3>${escapeHtml(ticket.subject)}</h3>
          <p class="muted">
            Ticket #${escapeHtml(shortId)} · Opened ${escapeHtml(dateText(ticket.created_at))}
            ${isStaffView ? ` · Client ID: <code>${escapeHtml(String(ticket.user_id).slice(0, 12))}…</code>` : ""}
          </p>
        </div>

        ${isStaffView ? `
          <div class="staff-status-bar">
            <label for="ticket-status">Workflow Status</label>
            <div class="staff-status-controls">
              <select id="ticket-status" class="select">
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="closed">Closed</option>
              </select>
              <button type="button" class="btn-primary small" id="save-status">Update status</button>
            </div>
          </div>
        ` : ""}

        <div class="messages-list" id="messages-scroll">
          ${messagesHtml}
        </div>

        ${canReply ? `
          ${isStaffView ? `
            <div style="margin-bottom:10px;">
              <button type="button" id="toggle-quote-btn" class="btn-secondary" style="padding:7px 12px;font-size:11px;">+ Attach Official Studio Quote</button>
            </div>
            <form id="quote-drawer" class="quote-drawer hidden">
              <div class="quote-row-2">
                <label class="field-label">Quote Price<input id="q-price" class="input" required placeholder="e.g. $120 or ₹4,500"></label>
                <label class="field-label">Turnaround ETA<input id="q-eta" class="input" required placeholder="e.g. 3–5 Days"></label>
              </div>
              <label class="field-label">Deliverables (one per line)<textarea id="q-items" class="textarea" rows="3" required placeholder="Custom Logo Suite&#10;Source SVG &amp; Transparent PNG&#10;2 Revision Rounds"></textarea></label>
              <button type="submit" class="btn-primary small" id="send-quote-btn">Send Official Quote Card ↗</button>
            </form>
          ` : ""}
          <form class="form-grid" id="reply-form">
            <label class="field-label">
              ${isStaffView ? "Send official Cake Studios reply" : "Add a reply or project update"}
              <textarea id="reply-body" class="textarea" required minlength="1" maxlength="5000" rows="3" placeholder="${isStaffView ? "Write a studio update, share milestone links, or answer the client…" : "Write a reply, share feedback, or paste reference links…"}"></textarea>
            </label>
            <div class="file-drop">
              <input type="file" id="reply-files" multiple accept="image/*,.pdf,.zip,.txt,.mp4">
              <span class="muted">Attach files (max 10MB)</span>
            </div>
            <button type="submit" class="btn-primary">${isStaffView ? "Send staff reply ↗" : "Send reply ↗"}</button>
          </form>
        ` : `
          <p class="muted" style="padding: 12px 0 0;">This ticket is marked closed. Open a new ticket anytime you need follow-up work.</p>
        `}
      </div>
    `;

    const msgContainer = target.querySelector("#messages-scroll");
    if (msgContainer) {
      msgContainer.scrollTop = msgContainer.scrollHeight;
    }

    target.querySelector("[data-back]").addEventListener("click", () => {
      state.activeTicketId = null;
      if (isStaffView) {
        target.innerHTML = `<div class="empty-state">Select a ticket from the queue to inspect the brief, update its status, or send an official Cake Studios reply.</div>`;
        renderFilteredStaffTickets();
      } else {
        show("#ticket-detail", false);
        show("#customer-list-section", true);
      }
    });

    if (isStaffView) {
      const statusSelect = target.querySelector("#ticket-status");
      const saveStatusBtn = target.querySelector("#save-status");
      if (statusSelect) statusSelect.value = ticket.status;
      if (saveStatusBtn) {
        saveStatusBtn.addEventListener("click", async () => {
          saveStatusBtn.disabled = true;
          const newStatus = statusSelect.value;
          try {
            if (state.demoMode) {
              ticket.status = newStatus;
              ticket.updated_at = new Date().toISOString();
            } else {
              const { error } = await supabase
                .from("tickets")
                .update({ status: newStatus, updated_at: new Date().toISOString() })
                .eq("id", id);
              if (error) throw error;
            }
            notify(`Ticket status updated to ${statusLabel(newStatus)}.`, "success");
            await loadStaffTickets();
            await openTicket(id, true);
          } catch (err) {
            notify("Couldn't update status: " + err.message, "error");
          } finally {
            saveStatusBtn.disabled = false;
          }
        });
      }
    }

    const replyForm = target.querySelector("#reply-form");
    if (replyForm) {
      replyForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const submitBtn = replyForm.querySelector("button[type='submit']");
        const replyBodyEl = target.querySelector("#reply-body");
        const bodyText = replyBodyEl.value.trim();
        if (!bodyText) return;

        submitBtn.disabled = true;
        try {
          const atts = await uploadAttachments(target.querySelector("#reply-files"), id);
          if (state.demoMode) {
            const now = new Date().toISOString();
            if (!state.demoMessages[id]) state.demoMessages[id] = [];
            state.demoMessages[id].push({
              id: "m-" + Date.now(),
              ticket_id: id,
              author_id: state.user.id,
              body: bodyText,
              attachments: atts,
              msg_type: "message",
              created_at: now
            });
            ticket.updated_at = now;
          } else {
            const { error } = await supabase
              .from("ticket_messages")
              .insert({
                ticket_id: id,
                author_id: state.user.id,
                body: bodyText,
                attachments: atts
              });
            if (error) throw error;
          }

          if (isStaffView) {
            await loadStaffTickets();
          } else {
            await loadCustomerTickets();
          }
          await openTicket(id, isStaffView);
        } catch (err) {
          notify("Couldn't send reply: " + err.message, "error");
        } finally {
          submitBtn.disabled = false;
        }
      });
    }


    target.querySelectorAll("[data-quote-act]").forEach((qBtn) => {
      qBtn.addEventListener("click", async () => {
        const msgId = qBtn.dataset.msgId;
        const decision = qBtn.dataset.quoteAct;
        qBtn.disabled = true;
        try {
          if (state.demoMode) {
            const msg = (state.demoMessages[id] || []).find((x) => x.id === msgId);
            if (msg && msg.quote_data) msg.quote_data.status = decision;
          } else {
            const { error } = await supabase.rpc("respond_to_quote", { p_message_id: msgId, p_decision: decision });
            if (error) throw error;
          }
          notify(decision === "approved" ? "Quote approved!" : "Requested changes on quote.", "success");
          await openTicket(id, isStaffView);
        } catch (err) {
          notify("Could not update quote: " + err.message, "error");
        } finally {
          qBtn.disabled = false;
        }
      });
    });

    const toggleQuoteBtn = target.querySelector("#toggle-quote-btn");
    const quoteDrawer = target.querySelector("#quote-drawer");
    if (toggleQuoteBtn && quoteDrawer) {
      toggleQuoteBtn.addEventListener("click", () => quoteDrawer.classList.toggle("hidden"));
      quoteDrawer.addEventListener("submit", async (e) => {
        e.preventDefault();
        const qBtn = target.querySelector("#send-quote-btn");
        qBtn.disabled = true;
        const price = target.querySelector("#q-price").value.trim();
        const eta = target.querySelector("#q-eta").value.trim();
        const items = target.querySelector("#q-items").value.split("\n").map((s) => s.trim()).filter(Boolean);
        const quotePayload = { price, eta, items, status: "pending" };
        try {
          if (state.demoMode) {
            const now = new Date().toISOString();
            if (!state.demoMessages[id]) state.demoMessages[id] = [];
            state.demoMessages[id].push({
              id: "m-" + Date.now(),
              ticket_id: id,
              author_id: state.user.id,
              body: `Official quote sent: ${price} (${eta})`,
              msg_type: "quote",
              quote_data: quotePayload,
              created_at: now
            });
            ticket.updated_at = now;
          } else {
            const { error } = await supabase.from("ticket_messages").insert({
              ticket_id: id,
              author_id: state.user.id,
              body: `Official quote sent: ${price} (${eta})`,
              msg_type: "quote",
              quote_data: quotePayload
            });
            if (error) throw error;
          }
          notify("Official quote card sent to client!", "success");
          if (isStaffView) await loadStaffTickets();
          await openTicket(id, isStaffView);
        } catch (err) {
          notify("Couldn't send quote: " + err.message, "error");
        } finally {
          qBtn.disabled = false;
        }
      });
    }

    if (!isStaffView) {
      show("#customer-list-section", false);
      show("#new-ticket-panel", false);
      show("#ticket-detail", true);
    }
  }

  async function loadStaffTickets() {
    if (state.demoMode) {
      state.staffTickets = [...state.demoTickets].sort(
        (a, b) => new Date(b.updated_at) - new Date(a.updated_at)
      );
      updateKpis("staff", state.staffTickets);
      renderFilteredStaffTickets();
      return;
    }
    if (!supabase) return;
    const { data, error } = await supabase
      .from("tickets")
      .select("id,user_id,subject,department,status,created_at,updated_at")
      .order("updated_at", { ascending: false });

    if (error) {
      $("#staff-list").innerHTML = `<div class="empty-state">Could not load staff inbox (${escapeHtml(error.message)}). Verify your user UUID is in <code>public.staff_members</code>.</div>`;
      return;
    }
    state.staffTickets = data || [];
    updateKpis("staff", state.staffTickets);
    renderFilteredStaffTickets();
  }

  function renderFilteredStaffTickets() {
    const query = ($("#staff-search")?.value || "").trim().toLowerCase();
    const deptFilter = $("#staff-dept-filter")?.value || "all";
    const statusFilter = $("#staff-status-filter")?.value || "all";

    const filtered = state.staffTickets.filter((t) => {
      if (deptFilter !== "all" && t.department !== deptFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (query) {
        const hay = `${t.subject} ${t.department} ${t.id} ${t.user_id}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      $("#staff-list").innerHTML = `<div class="empty-state">No client tickets match the current filter.</div>`;
      return;
    }

    $("#staff-list").innerHTML = filtered
      .map((t) => renderTicketCard(t, t.id === state.activeTicketId))
      .join("");

    $("#staff-list").querySelectorAll("[data-ticket]").forEach((btn) => {
      btn.addEventListener("click", () => openTicket(btn.dataset.ticket, true));
    });
  }

  $("#staff-search")?.addEventListener("input", renderFilteredStaffTickets);
  $("#staff-dept-filter")?.addEventListener("change", renderFilteredStaffTickets);
  $("#staff-status-filter")?.addEventListener("change", renderFilteredStaffTickets);
  $("#refresh")?.addEventListener("click", loadStaffTickets);

  // Corner Muted-by-Default BGM Synthesizer
  const bgmState = { ctx: null, playing: false, timer: null };
  const bgmBtn = $("#bgm-toggle");
  const bgmLabel = $("#bgm-label");

  function playAmbientChord(ctx) {
    const now = ctx.currentTime;
    const notes = [220.0, 277.18, 329.63, 415.3];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.015, now + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 4.3);
    });
  }

  bgmBtn?.addEventListener("click", () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!bgmState.playing) {
      if (!bgmState.ctx) bgmState.ctx = new AudioCtx();
      if (bgmState.ctx.state === "suspended") bgmState.ctx.resume();
      bgmState.playing = true;
      playAmbientChord(bgmState.ctx);
      bgmState.timer = setInterval(() => {
        if (bgmState.playing && bgmState.ctx) playAmbientChord(bgmState.ctx);
      }, 4400);
      bgmBtn.classList.add("playing");
      bgmBtn.setAttribute("aria-pressed", "true");
      if (bgmLabel) bgmLabel.textContent = "BGM: ON";
    } else {
      bgmState.playing = false;
      if (bgmState.timer) {
        clearInterval(bgmState.timer);
        bgmState.timer = null;
      }
      bgmBtn.classList.remove("playing");
      bgmBtn.setAttribute("aria-pressed", "false");
      if (bgmLabel) bgmLabel.textContent = "BGM: MUTED";
    }
  });

  supabase?.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      show("#auth-view", true);
      show("#app-view", false);
      show("#auth-form", false);
      show("#recovery-form", true);
      if ($("#auth-title")) $("#auth-title").textContent = "Choose a new password";
      if ($("#auth-subtitle")) $("#auth-subtitle").textContent = "Enter a new password for your Cake Studios account.";
      return;
    }
    if (session?.user && !state.user && !state.demoMode) {
      setTimeout(loadSession, 0);
    }
    if (!session && !state.demoMode) {
      state.user = null;
      state.staff = false;
      $("#portal-shell")?.classList.remove("expanded-app");
      show("#app-view", false);
      show("#auth-view", true);
    }
  });

  if (supabase) loadSession();

  function deptClass(d) {
    if (d === "Cake Graphics") return "dept-gfx";
    if (d === "Cake Motion") return "dept-motion";
    if (d === "Cake Developments") return "dept-dev";
    if (d === "Cake Digital") return "dept-digital";
    return "";
  }

  function renderDiscordRolePills(showStaff) {
    const box = $("#staff-role-pills");
    if (!box) return;
    if (!state.staff || !showStaff) {
      show(box, false);
      return;
    }
    const pills = [];
    if (state.role === "admin") {
      pills.push('<span class="d-role admin"><i></i>ADMIN · ALL ORDERS</span>');
    } else {
      state.departments.forEach((d) => {
        pills.push(`<span class="d-role ${deptClass(d)}"><i></i>${escapeHtml(d.toUpperCase())}</span>`);
      });
    }
    if (state.user?.id) {
      pills.push(`<span class="d-role" title="Your User UUID">UUID: ${escapeHtml(String(state.user.id).slice(0, 8))}…</span>`);
    }
    box.innerHTML = pills.join("");
    show(box, true);
    if ($("#staff-scope-desc")) {
      $("#staff-scope-desc").textContent = state.role === "admin"
        ? "Admin access: viewing all client orders across all 4 departments."
        : `Department access: viewing ${state.departments.join(", ") || "assigned"} tickets.`;
    }
  }

  $("#tab-inbox")?.addEventListener("click", () => {
    $("#tab-inbox").classList.add("active");
    $("#tab-roles")?.classList.remove("active");
    show("#staff-inbox-panel", true);
    show("#staff-roles-panel", false);
  });

  $("#tab-roles")?.addEventListener("click", async () => {
    $("#tab-roles").classList.add("active");
    $("#tab-inbox")?.classList.remove("active");
    show("#staff-inbox-panel", false);
    show("#staff-roles-panel", true);
    await loadTeamRoles();
    await loadWebhookSettings();
  });

  $("#preset-gfx-motion")?.addEventListener("click", () => {
    if ($("#role-level")) $("#role-level").value = "staff";
    if ($("#role-display-name") && !$("#role-display-name").value) {
      $("#role-display-name").value = "Graphics & Clipping Lead";
    }
    document.querySelectorAll("#role-dept-checks input[type='checkbox']").forEach((cb) => {
      cb.checked = cb.value === "Cake Graphics" || cb.value === "Cake Motion";
    });
  });

  async function loadTeamRoles() {
    const list = $("#team-list");
    if (!list) return;
    let members = [];
    if (state.demoMode) {
      members = state.staffMembers;
    } else if (supabase) {
      const { data, error } = await supabase
        .from("staff_members")
        .select("user_id,role,departments,display_name,notification_email,created_at")
        .order("created_at", { ascending: true });
      if (error) {
        list.innerHTML = `<div class="empty-state">Run the updated <code>supabase/schema.sql</code> in Supabase SQL Editor to enable Team &amp; Roles management (${escapeHtml(error.message)}).</div>`;
        return;
      }
      members = data || [];
    }

    if (!members.length) {
      list.innerHTML = `<div class="empty-state">No staff roles configured yet.</div>`;
      return;
    }

    list.innerHTML = members.map((m) => {
      const rolesHtml = m.role === "admin"
        ? '<span class="d-role admin"><i></i>ADMIN</span>'
        : (m.departments || []).map((d) => `<span class="d-role ${deptClass(d)}"><i></i>${escapeHtml(d)}</span>`).join("");
      return `
        <div class="team-card">
          <div>
            <strong>${escapeHtml(m.display_name || "Team Member")}</strong>
            <small>UUID: <code>${escapeHtml(m.user_id)}</code></small>
            <small>Alerts: ${escapeHtml(m.notification_email || "No notification email set")}</small>
            <div class="discord-roles">${rolesHtml}</div>
          </div>
          <div class="app-head-controls">
            <button type="button" class="btn-secondary" data-edit-role="${escapeHtml(m.user_id)}" style="padding:6px 10px;font-size:11px;">Edit</button>
            ${m.user_id !== state.user?.id ? `<button type="button" class="btn-secondary" data-del-role="${escapeHtml(m.user_id)}" style="padding:6px 10px;font-size:11px;color:#fda4af;">Remove</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-edit-role]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = members.find((x) => x.user_id === btn.dataset.editRole);
        if (!m) return;
        $("#role-user-id").value = m.user_id;
        $("#role-display-name").value = m.display_name || "";
        $("#role-email").value = m.notification_email || "";
        $("#role-level").value = m.role || "staff";
        document.querySelectorAll("#role-dept-checks input[type='checkbox']").forEach((cb) => {
          cb.checked = Array.isArray(m.departments) && m.departments.includes(cb.value);
        });
      });
    });

    list.querySelectorAll("[data-del-role]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const uid = btn.dataset.delRole;
        if (state.demoMode) {
          state.staffMembers = state.staffMembers.filter((x) => x.user_id !== uid);
          await loadTeamRoles();
    await loadWebhookSettings();
          return;
        }
        const { error } = await supabase.from("staff_members").delete().eq("user_id", uid);
        if (error) notify("Could not remove role: " + error.message, "error");
        else { notify("Staff role removed.", "success"); await loadTeamRoles();
    await loadWebhookSettings(); }
      });
    });
  }

  $("#role-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#save-role-btn");
    btn.disabled = true;
    const user_id = $("#role-user-id").value.trim();
    const display_name = $("#role-display-name").value.trim();
    const notification_email = $("#role-email").value.trim();
    const role = $("#role-level").value;
    const departments = Array.from(document.querySelectorAll("#role-dept-checks input[type='checkbox']:checked")).map((cb) => cb.value);

    try {
      if (state.demoMode) {
        const idx = state.staffMembers.findIndex((x) => x.user_id === user_id);
        const rec = { user_id, display_name, notification_email, role, departments };
        if (idx >= 0) state.staffMembers[idx] = rec;
        else state.staffMembers.push(rec);
        notify("Role saved in preview mode.", "success");
        await loadTeamRoles();
    await loadWebhookSettings();
      } else {
        const { error } = await supabase
          .from("staff_members")
          .upsert({ user_id, display_name, notification_email, role, departments }, { onConflict: "user_id" });
        if (error) throw error;
        notify("Team role & email notifications saved!", "success");
        await loadTeamRoles();
    await loadWebhookSettings();
      }
      $("#role-form").reset();
    } catch (err) {
      notify("Couldn't save role: " + err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });


  function startRealtime() {
    if (!supabase || state.demoMode || state.realtimeChannel) return;
    state.realtimeChannel = supabase
      .channel("cake-portal-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        if (state.staff && !state.staffViewingAsClient) loadStaffTickets();
        else loadCustomerTickets();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "ticket_messages" }, (payload) => {
        const msg = payload.new;
        if (msg && msg.ticket_id === state.activeTicketId && msg.author_id !== state.user?.id) {
          const isStaffView = state.staff && !state.staffViewingAsClient;
          const draft = document.querySelector("#reply-body")?.value || "";
          openTicket(state.activeTicketId, isStaffView).then(() => {
            const rb = document.querySelector("#reply-body");
            if (rb && draft) rb.value = draft;
          });
        }
      })
      .subscribe();
  }

  async function loadWebhookSettings() {
    if (state.demoMode || !supabase) return;
    const { data, error } = await supabase
      .from("studio_settings")
      .select("key, value")
      .in("key", ["discord_webhook_all", "discord_webhook_gfx_motion"]);
    if (error || !data) return;
    for (const row of data) {
      if (row.key === "discord_webhook_all" && $("#webhook-all")) $("#webhook-all").value = row.value || "";
      if (row.key === "discord_webhook_gfx_motion" && $("#webhook-gfx")) $("#webhook-gfx").value = row.value || "";
    }
  }

  $("#webhook-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#save-webhooks-btn");
    btn.disabled = true;
    const allUrl = ($("#webhook-all")?.value || "").trim();
    const gfxUrl = ($("#webhook-gfx")?.value || "").trim();
    try {
      if (!state.demoMode && supabase) {
        const rows = [
          { key: "discord_webhook_all", value: allUrl },
          { key: "discord_webhook_gfx_motion", value: gfxUrl }
        ];
        const { error } = await supabase.from("studio_settings").upsert(rows, { onConflict: "key" });
        if (error) throw error;
      }
      notify("Discord webhook alerts saved!", "success");
    } catch (err) {
      notify("Couldn't save webhooks: " + err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#test-webhooks-btn")?.addEventListener("click", async () => {
    const btn = $("#test-webhooks-btn");
    btn.disabled = true;
    const allUrl = ($("#webhook-all")?.value || "").trim();
    const gfxUrl = ($("#webhook-gfx")?.value || "").trim();

    if (!allUrl && !gfxUrl) {
      notify("Paste at least one Discord Webhook URL first.", "error");
      btn.disabled = false;
      return;
    }

    if (!supabase || state.demoMode) {
      notify("Preview mode: test ping simulated!", "info");
      btn.disabled = false;
      return;
    }

    try {
      // Auto-save entered URLs first so studio_settings is up to date
      const { error: saveErr } = await supabase.from("studio_settings").upsert([
        { key: "discord_webhook_all", value: allUrl },
        { key: "discord_webhook_gfx_motion", value: gfxUrl }
      ], { onConflict: "key" });
      if (saveErr) throw saveErr;

      const { data, error } = await supabase.functions.invoke("ticket-notify", {
        body: {
          id: "TEST-0000",
          department: "Cake Graphics",
          subject: "Test Order Alert from Cake Studios Portal",
          preview_body: "Your Discord Webhook integration is active!"
        }
      });

      if (!error && data && data.discordSent > 0) {
        notify(`Test ping delivered to ${data.discordSent} Discord webhook(s) via Edge Function!`, "success");
      } else {
        // Fallback: test Discord webhook directly from browser if Edge Function isn't deployed yet
        let directCount = 0;
        const targets = [allUrl, gfxUrl].filter((u) => u.startsWith("https://"));
        for (const u of targets) {
          const res = await fetch(u, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: "Cake Studios Portal",
              embeds: [{
                title: "Test Order Alert from Cake Studios Portal",
                description: "Your Discord Webhook URL works! Deploy `ticket-notify` in Supabase Edge Functions so client tickets trigger this automatically.",
                color: 16731533
              }]
            })
          });
          if (res.ok) directCount++;
        }
        if (directCount > 0) {
          notify(`Direct test ping sent to Discord (${directCount} webhook)! Note: deploy 'ticket-notify' in Supabase Edge Functions so client tickets trigger it automatically.`, "success");
        } else {
          notify("Test ping failed: " + (error?.message || "Check that your Webhook URL is valid."), "error");
        }
      }
    } catch (err) {
      notify("Test ping error: " + (err.message || "Make sure you ran the updated supabase/schema.sql first."), "error");
    } finally {
      btn.disabled = false;
    }
  });

}
