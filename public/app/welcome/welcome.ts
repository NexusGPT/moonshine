/* Welcome: the sign-in page of Moonshine (design/welcome/index.html, version 1; the states are docs/surfaces/welcome.md "Built states").
   Plain script, no library, no file of the app's kit: it draws before any session exists.

   What it reads, all on this server:
     GET /api/welcome         which state: firstAccountOpen, signUpCode ("setup" | "invitation" | null), signIn.start.kind, signUpClosed,
                              resetMail (a forgotten password gets an e-mail; else a code of the team lead)
     GET /api/auth/get-session  a visitor who is signed in: to the app (here, in go() below), or to "Name your team" while the first team is missing
     GET /api/v3/boot/app     the brand of the settings file (name, logo)
     GET /api/healthz         the version of this installation
   What it sends: POST /api/auth/sign-in/email, POST /api/auth/sign-up/email, POST /api/welcome/first-team.
              POST /api/auth/request-password-reset (when welcome says resetMail), POST /api/auth/reset-password.
   After a success the browser loads the app's first page again (/app/ui/index.html), so the app starts with the person's session. */
(function () {
  "use strict";
  const APP = "/app/ui/index.html";
  /* the app with invented data that lives in the browser alone (ui/store.ts OFF) */
  const DEMO = APP + "?nostore=1";
  const NO_ANSWER = () => W.product + "'s server does not answer. Check that it runs, then try again.";
  const WRONG = "The e-mail or the password is wrong.";
  const DEAD = "This code is wrong or no longer works. Check it, or ask for a new one.";
  type Fault = { message?: string; code?: string; error?: { message?: string } } | null;
  type Reply = { status: number; body: Fault; retry?: string | null };
  type Answer = {
    firstAccountOpen?: boolean;
    signUpCode?: string | null;
    resetMail?: boolean;
    signIn?: { label?: string; way?: string; start?: { kind?: string; url?: string } };
    brand?: { name?: string; logo?: string; accent?: string };
    words?: { roles?: { lead?: string } };
    version?: string;
    user?: unknown;
  };
  type Field = { label: string; type: string; auto: string; ph: string; key?: string; help?: string };
  type State = {
    title: string;
    sub: string;
    fields: string[];
    button: string;
    note: string;
    /** a way to look around before anything is set up */
    demo?: boolean;
    /** the link under the button */
    under?: { link: string; to: string };
    top: { text: string; link: string; to: string } | null;
  };
  const RULES: { [key: string]: { ok(v: string): boolean; why(v: string): string } } = {
    name: { ok: (v: string) => v.trim().length > 1, why: () => "Type your name." },
    email: {
      ok: (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()),
      why: () => "Type a full e-mail address."
    },
    password: { ok: (v: string) => v.length >= 10, why: () => "Use at least 10 characters." },
    code: { ok: (v: string) => v.trim().length > 0, why: () => "Type the code." },
    /* the longest name the server takes (TEAM_NAME_MAX of routes/settings/welcome.ts) */
    team: {
      ok: (v: string) => v.trim().length > 0 && v.trim().length <= 120,
      why: (v: string) => (v.trim() ? "Use at most 120 characters." : "Type a team name.")
    }
  };
  const ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>',
    TURN = '<path d="M21 12a9 9 0 1 1-6.2-8.6"/>';
  const W: {
    state: string | null;
    info: Answer | null;
    busy: boolean;
    refusal: string;
    product: string;
    lead: string;
    /** the token of an e-mailed link (#reset=...), taken out of the address */
    token: string;
    saved: boolean;
  } = {
    state: null,
    info: null,
    busy: false,
    refusal: "",
    product: "Moonshine",
    lead: "team lead",
    token: "",
    saved: false
  };
  /* the lead's role word of the settings (words.roles.lead of the boot read), with its article: "a team lead", "an account lead" */
  const aLead = () => (/^[aeiou]/i.test(W.lead) ? "an " : "a ") + W.lead;
  Object.assign(window, { MSWELCOME: W }); /* read by the page test */
  const $ = (id: string) => document.getElementById(id);
  /* an element the page always holds (index.html), unlike $, which may find none */
  const need = (id: string) => {
    const el = document.getElementById(id);
    if (!el) throw new Error("#" + id + " is missing");
    return el;
  };
  const ENT: { [c: string]: string } = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (s: unknown) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ENT[c]);

  /* ---- the left half: as drawn ---- */
  const mark = (fill: string) =>
    '<svg viewBox="0 192 128 128" aria-hidden="true"><path d="M45 201.5a19 8 0 1 1 38 0a19 8 0 1 1-38 0ZM47.5 211Q64 219 80.5 211V215L112 230.7Q115 232.2 115 235.6V289.6Q115 293 112 294.5L66.8 317.1Q64 318.5 61.2 317.1L16 294.5Q13 293 13 289.6V235.6Q13 232.2 16 230.7L47.5 215ZM25 235L64 254.5L103 235L80.5 223.7V225C80.5 236.5 47.5 236.5 47.5 225V223.7ZM20.5 241.3V288.5L60.3 308.4V261.2ZM94.5 250.4C81.9 254.6 72 267.4 72 280.5C72 290.8 78 296.8 87 295.2C95.3 293.7 103.6 285.4 107.3 275.5C96.9 284.2 85.4 282.1 85.4 270.1C85.4 262.7 89.4 255.4 94.5 250.4Z" fill="' +
    fill +
    '"/></svg>';
  need("mark").innerHTML = mark("#ffffff");
  need("mark").style.display = "inline-flex";

  /* ---- the five states (STATES.md): title, sentence, fields, one button, one quiet line, one link top right ---- */
  const F: { [id: string]: Field } = {
    name: { label: "Your name", type: "text", auto: "name", ph: "Mara Lindqvist" },
    email: { label: "E-mail", type: "email", auto: "email", ph: "you@agency.example" },
    password: { label: "Password", type: "password", auto: "new-password", ph: "At least 10 characters" },
    signinPassword: { key: "password", label: "Password", type: "password", auto: "current-password", ph: "" },
    setup: {
      key: "code",
      label: "Setup code",
      type: "text",
      auto: "off",
      ph: "",
      help: "Shown once in the server's console when it started."
    },
    invite: {
      key: "code",
      label: "Invitation code",
      type: "text",
      auto: "off",
      ph: "",
      get help() {
        return "Your " + W.lead + " has it. It works once, for 7 days.";
      }
    },
    resetCode: { key: "code", label: "Code", type: "text", auto: "off", ph: "" },
    newPassword: {
      key: "password",
      label: "New password",
      type: "password",
      auto: "new-password",
      ph: "At least 10 characters"
    },
    team: { label: "Team name", type: "text", auto: "organization", ph: "" }
  };
  const BACK = { text: "Remember it?", link: "Sign in", to: "signin" };
  const STATES: { [state: string]: () => State } = {
    first: () => ({
      title: "Create the first account",
      sub: "You become the administrator and " + aLead() + ".",
      fields: ["name", "email", "password"].concat(W.info && W.info.signUpCode === "setup" ? ["setup"] : []),
      button: "Create the first account",
      note: "No API key needed to start.",
      top: null
    }),
    signin: () => ({
      title: "Sign in",
      sub: W.saved ? "Your new password is saved. Sign in with it." : "Welcome back.",
      fields: ["email", "signinPassword"],
      button: "Sign in",
      note: "",
      under: { link: "Forgot your password?", to: W.info?.resetMail ? "forgot" : "reset" },
      top: { text: "Invited by your " + W.lead + "?", link: "Create your account", to: "invited" }
    }),
    invited: () => ({
      title: "Create your account",
      sub: "Your " + W.lead + " invited this e-mail.",
      fields: ["name", "email", "password", "invite"],
      button: "Create my account",
      note: "",
      top: { text: "Already have an account?", link: "Sign in", to: "signin" }
    }),
    forgot: () => ({
      title: "Forgot your password?",
      sub: "We e-mail you a link to choose a new one.",
      fields: ["email"],
      button: "Send the link",
      note: "",
      under: { link: `I have a code from my ${W.lead}`, to: "reset" },
      top: BACK
    }),
    /* the same words whether the e-mail has an account or not */
    sent: () => ({
      title: "Look in your inbox",
      sub: "If this e-mail has an account, a link is on its way. It works once, for 1 hour.",
      fields: [],
      button: "Back to sign in",
      note: "",
      under: { link: `No e-mail? Ask your ${W.lead} for a code`, to: "reset" },
      top: null
    }),
    reset: () => ({
      title: "Choose a new password",
      sub: W.token
        ? "You are then signed out everywhere else."
        : `Your ${W.lead} makes a code for you on the Team screen.`,
      fields: W.token ? ["newPassword"] : ["resetCode", "newPassword"],
      button: "Save the new password",
      note: "",
      top: BACK
    }),
    team: () => ({
      title: "Name your team",
      sub: "You can change it later on the Team screen.",
      fields: ["team"],
      button: "Open " + W.product,
      note: "",
      demo: true,
      top: null
    }),
    elsewhere: () => ({
      title: "Sign in",
      sub: "Welcome back.",
      fields: [],
      button: "Continue with " + wayLabel(),
      note: "",
      top: null
    })
  };
  /* the sign-in's own declared label (signIn.label of GET /api/welcome) when the answer carries it, else the way's name with a capital */
  function wayLabel() {
    const lb = W.info && W.info.signIn && W.info.signIn.label;
    if (typeof lb === "string" && lb.trim()) return lb.trim();
    const w = String((W.info && W.info.signIn && W.info.signIn.way) || "")
      .replace(/[-_]+/g, " ")
      .trim();
    return w ? w.charAt(0).toUpperCase() + w.slice(1) : "your sign-in";
  }
  const keyOf = (f: string) => F[f].key || f;

  function field(f: string, i: number) {
    const d = F[f],
      k = keyOf(f),
      id = "x-" + k,
      pw = d.type === "password";
    const input =
      '<input id="' +
      id +
      '" name="' +
      k +
      '" type="' +
      d.type +
      '" autocomplete="' +
      d.auto +
      '"' +
      (d.ph ? ' placeholder="' + esc(d.ph) + '"' : "") +
      (d.help ? ' aria-describedby="' + id + '-help"' : "") +
      ' aria-errormessage="' +
      id +
      '-why" spellcheck="false">';
    return (
      '<label class="in" style="animation-delay:' +
      (0.44 + i * 0.06).toFixed(2) +
      's" id="l-' +
      k +
      '" for="' +
      id +
      '">' +
      esc(d.label) +
      (pw
        ? '<span class="pw">' +
          input +
          '<button type="button" class="show" tabindex="-1" aria-label="Show the password" data-show>Show</button></span>'
        : input) +
      (d.help ? '<span class="help" id="' + id + '-help">' + esc(d.help) + "</span>" : "") +
      '<span class="why" id="' +
      id +
      '-why" aria-live="polite">' +
      esc(RULES[k].why("")) +
      "</span></label>"
    );
  }

  function draw(state: string) {
    W.state = state;
    W.busy = false;
    const s = STATES[state](),
      f = form();
    document.body.dataset.state = state;
    f.innerHTML =
      '<h1 class="in" style="animation-delay:.3s" id="h">' +
      esc(s.title) +
      "</h1>" +
      (s.sub ? '<p class="sub in" style="animation-delay:.36s">' + esc(s.sub) + "</p>" : "") +
      s.fields.map(field).join("") +
      '<p class="refused" id="refused" role="alert" aria-live="assertive">' +
      esc(W.refusal) +
      "</p>" +
      '<button class="in" style="animation-delay:' +
      (0.5 + s.fields.length * 0.06).toFixed(2) +
      's" id="go" type="submit"><span>' +
      esc(s.button) +
      '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      ARROW +
      "</svg></button>" +
      (s.note
        ? '<div class="note in" style="animation-delay:' +
          (0.6 + s.fields.length * 0.06).toFixed(2) +
          's"><i></i>' +
          esc(s.note) +
          "</div>"
        : "") +
      (s.under
        ? `<p class="demo in" style="animation-delay:.62s"><a href="#${s.under.to}" data-to="${s.under.to}">${esc(s.under.link)}</a></p>`
        : "") +
      (s.demo
        ? `<p class="demo in" style="animation-delay:.62s"><a href="${DEMO}">Explore the demo</a> The people and clients in it are invented. Nothing is saved.</p>`
        : "");
    need("top").innerHTML = s.top
      ? esc(s.top.text) + '<a href="#' + s.top.to + '" data-to="' + s.top.to + '">' + esc(s.top.link) + "</a>"
      : "";
    W.refusal = "";
    W.saved = false;
  }

  /* ---- what the person types ---- */
  const form = () => {
    const f = document.getElementById("f");
    if (!(f instanceof HTMLFormElement)) throw new Error("the form #f is missing");
    return f;
  };
  function check(k: string, show: boolean) {
    const inp = form().elements.namedItem(k);
    if (!(inp instanceof HTMLInputElement) || !RULES[k]) return true;
    const good = RULES[k].ok(inp.value),
      lab = need("l-" + k);
    if (show || good) {
      lab.classList.toggle("bad", !good);
      inp.setAttribute("aria-invalid", good ? "false" : "true");
      if (!good) need("x-" + k + "-why").textContent = RULES[k].why(inp.value);
    }
    return good;
  }
  document.addEventListener("input", e => {
    const t = e.target;
    const k = t instanceof HTMLInputElement ? t.name : "";
    if (t instanceof HTMLInputElement && k && RULES[k] && RULES[k].ok(t.value)) check(k, false);
  });
  document.addEventListener("focusout", e => {
    const t = e.target;
    const k = t instanceof HTMLInputElement ? t.name : "";
    if (t instanceof HTMLInputElement && k && RULES[k] && t.value !== "") check(k, true);
  });
  document.addEventListener("click", e => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const sh = t.closest("[data-show]");
    if (sh) {
      e.preventDefault();
      if (W.busy) return;
      const inp = sh.parentNode && sh.parentNode.querySelector("input");
      if (!inp) return;
      const on = inp.type === "password";
      inp.type = on ? "text" : "password";
      sh.textContent = on ? "Hide" : "Show";
      sh.setAttribute("aria-label", on ? "Hide the password" : "Show the password");
      inp.focus();
      return;
    }
    const to = t.closest("[data-to]");
    if (to instanceof HTMLElement && to.dataset.to) {
      e.preventDefault();
      if (W.busy) return;
      history.replaceState(null, "", to.dataset.to === "invited" ? "#invited" : location.pathname);
      W.token = "";
      draw(to.dataset.to);
      focusFirst();
    }
  });
  function focusFirst() {
    const i = form().querySelector("input");
    (i || need("go")).focus();
  }

  function refuse(text: string) {
    W.refusal = "";
    const r = $("refused");
    if (r) r.textContent = text;
  }
  function busy(on: boolean) {
    W.busy = on;
    const go = $("go");
    if (!go) return;
    go.classList.toggle("busy", on);
    go.setAttribute("aria-busy", on ? "true" : "false");
    const svg = go.querySelector("svg");
    if (svg) svg.innerHTML = on ? TURN : ARROW;
    [...form().querySelectorAll("input")].forEach(i => {
      i.readOnly = on;
    });
  }

  async function post(url: string, body: { [field: string]: string }): Promise<Reply> {
    let r;
    try {
      r = await fetch(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(body)
      });
    } catch (e) {
      return { status: 0, body: null };
    }
    let j: Fault = null;
    try {
      j = await r.json();
    } catch (e) {
      j = null;
    }
    return { status: r.status, body: j, retry: r.headers.get("x-retry-after") || r.headers.get("retry-after") };
  }
  const message = (b: Fault) => (b && (b.message || (b.error && b.error.message))) || "";
  function later(retry: string | null | undefined) {
    const s = Number(retry);
    if (!(s > 0)) return "Try again in 15 minutes.";
    if (s < 60) return "Try again in " + Math.ceil(s) + (Math.ceil(s) === 1 ? " second." : " seconds.");
    const m = Math.ceil(s / 60);
    return "Try again in " + m + (m === 1 ? " minute." : " minutes.");
  }
  /* the sentence of a refusal or a fault, by the server's own words (STATES.md "What every state does") */
  function sentence(kind: string, a: Reply) {
    if (a.status === 0 || (a.status >= 500 && !message(a.body))) return NO_ANSWER();
    if (a.status === 429)
      return (message(a.body) || "Too many requests. Please try again later.") + " " + later(a.retry);
    if (kind === "signin" && a.status === 401) return WRONG;
    if (a.body?.code === "INVALID_TOKEN") return DEAD;
    return message(a.body) || NO_ANSWER();
  }

  form().addEventListener("submit", async e => {
    e.preventDefault();
    if (W.busy) return;
    const s = W.state;
    if (s === "elsewhere") {
      const u = W.info && W.info.signIn && W.info.signIn.start && W.info.signIn.start.url;
      if (u) {
        busy(true);
        location.assign(u);
      }
      return;
    }
    if (s === "sent") {
      draw("signin");
      return focusFirst();
    }
    if (s === "boot") {
      busy(true);
      return start();
    }
    const keys = [...form().querySelectorAll("input")].map(i => i.name);
    let first: string | null = null;
    for (const k of keys) {
      if (!check(k, true) && !first) first = k;
    }
    if (first) {
      const inp = form().elements.namedItem(first);
      if (inp instanceof HTMLElement) inp.focus();
      return;
    }
    const v = (k: string) => {
      const inp = form().elements.namedItem(k);
      return inp instanceof HTMLInputElement ? inp.value : "";
    };
    const body: { [field: string]: string } = {};
    refuse("");
    busy(true);
    let a: Reply | undefined;
    if (s === "signin")
      a = await post("/api/auth/sign-in/email", { email: v("email").trim(), password: v("password") });
    else if (s === "first" || s === "invited") {
      body.name = v("name").trim();
      body.email = v("email").trim();
      body.password = v("password");
      if (keys.indexOf("code") >= 0) body.code = v("code").trim();
      a = await post("/api/auth/sign-up/email", body);
    } else if (s === "forgot") a = await post("/api/auth/request-password-reset", { email: v("email").trim() });
    else if (s === "reset")
      a = await post("/api/auth/reset-password", {
        token:
          W.token ||
          v("code")
            .toUpperCase()
            .replace(/[\s-]+/g, ""),
        newPassword: v("password")
      });
    else if (s === "team") a = await post("/api/welcome/first-team", { teamName: v("team").trim() });
    if (!a) return;
    if (a.status === 200) {
      if (s === "first") {
        draw("team");
        focusFirst();
        return;
      }
      if (s === "forgot" || s === "reset") {
        W.token = "";
        W.saved = s === "reset";
        draw(s === "forgot" ? "sent" : "signin");
        return focusFirst();
      }
      return go();
    }
    busy(false);
    refuse(sentence(s === "signin" ? "signin" : "other", a));
    if (s === "team" && a.status === 409) return go(); /* the first team exists already: the app opens */
  });

  /* the one place where a signed-in visitor is sent to the app */
  function go() {
    location.replace(APP);
  }

  /* ---- which state: the server decides (GET /api/welcome), never a guess of the page ---- */
  async function read(url: string): Promise<{ status: number; body: Answer | null }> {
    try {
      const r = await fetch(url, { credentials: "same-origin", headers: { accept: "application/json" } });
      return { status: r.status, body: r.ok ? await r.json() : null };
    } catch (e) {
      return { status: 0, body: null };
    }
  }
  async function start() {
    const [wel, ses, app, hz] = await Promise.all([
      read("/api/welcome"),
      read("/api/auth/get-session"),
      read("/api/v3/boot/app"),
      read("/api/healthz")
    ]);
    const brand = app.body && app.body.brand;
    const lead = app.body && app.body.words && app.body.words.roles && app.body.words.roles.lead;
    if (lead) W.lead = String(lead).toLowerCase();
    if (brand && brand.name) {
      W.product = brand.name;
      need("pname").textContent = brand.name;
      document.title = brand.name + " · Welcome";
    }
    /* the accent of the settings file colours what the design draws in the moon colour (the dot of the quiet line) */
    if (brand && /^#[0-9a-fA-F]{6}$/.test(String(brand.accent || "")))
      document.documentElement.style.setProperty("--moon", String(brand.accent));
    if (brand?.logo) {
      need("mark").innerHTML = '<img src="' + esc(brand.logo) + '" alt="">';
      document.querySelector('link[rel="icon"]')?.setAttribute("href", brand.logo);
    }
    /* the product's own name with no logo of the settings: the whole logo of brand/lockup.svg (the mark and the word), white on the painting */
    if (brand && !brand.logo && brand.name === "Moonshine") {
      try {
        const r = await fetch("/brand/lockup.svg");
        if (r.ok) {
          need("mark").innerHTML = (await r.text()).split('fill="#000"').join('fill="#fff"');
          need("mark").classList.add("lockup");
          need("pname").hidden = true;
        }
      } catch (e) {
        /* the mark and the name stay */
      }
    }
    need("ver").textContent = hz.body && hz.body.version ? "Version " + hz.body.version : "Version";
    if (wel.status !== 200 || !wel.body) {
      W.info = null;
      W.refusal = NO_ANSWER();
      draw("signin");
      W.state = "boot";
      return;
    }
    W.info = wel.body;
    /* the link of the e-mail opens for a visitor who is still signed in here too */
    const link = /^#reset=(.+)$/.exec(location.hash);
    if (link) {
      W.token = link[1];
      history.replaceState(null, "", location.pathname);
      draw("reset");
      return focusFirst();
    }
    const signedIn = ses.status === 200 && ses.body && ses.body.user;
    /* a session with no team, sent here by the app's gate (#team): Name your team. Never back to the app from #team, so the two
       pages never send each other round; the server's own sentence answers a person who may not make the first team */
    if (signedIn) {
      if (wel.body.firstAccountOpen || location.hash === "#team") {
        draw("team");
        focusFirst();
        return;
      }
      return go();
    }
    const kind = wel.body.signIn && wel.body.signIn.start && wel.body.signIn.start.kind;
    if (kind && kind !== "form") return draw("elsewhere");
    if (wel.body.firstAccountOpen && wel.body.signUpCode !== "invitation") return draw("first");
    draw(location.hash === "#invited" ? "invited" : "signin");
  }
  /* the link opened in a tab that shows this page already: only the part after # changes, and nothing loads by itself */
  addEventListener("hashchange", () => {
    if (location.hash.startsWith("#reset=")) location.reload();
  });
  start();
})();
