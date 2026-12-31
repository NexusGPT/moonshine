/* The pictures of the explanation cards: each plays once. Small SVG drawings, values made of fixed words only. */
const BL = "#2f5cf2",
  SK = "#7db4f5",
  IN = "#262b3a",
  PL = "#cdd8f8",
  GY = "#d9dee9",
  OR = "#dd7f16",
  W = 268,
  H = 112,
  n = (k: number, f: (i: number) => string) => Array.from({ length: k }, (_, i) => f(i)).join("");
/* parts of the pictures. a: the movement, d: when it starts (ms), x y: where it comes from */
const an = (a: string, d = 0, x = 0, y = 0) => `class="q9 ${a}" style="--d:${d}ms;--x:${x}px;--y:${y}px"`;
const g = (x: number, y: number, s: string, a = "") => `<g transform="translate(${x} ${y})"><g ${a}>${s}</g></g>`;
const man = (c = PL, s = 1) =>
  `<g transform="scale(${s})"><circle cy="-4.5" r="4.6" fill="${c}"/><path d="M-8.5 10.5c0-6 3.8-9 8.5-9s8.5 3 8.5 9z" fill="${c}"/></g>`;
const card = (c = PL, w = 46, h = 56) =>
  `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" fill="#fff" stroke="#dbe2f2"/><g transform="translate(0 ${-h / 2 + 18})">${man(c)}</g><rect x="${-w / 2 + 9}" y="${h / 2 - 19}" width="${w - 18}" height="4" rx="2" fill="#dfe5f1"/><rect x="${-w / 2 + 9}" y="${h / 2 - 11}" width="${w - 28}" height="4" rx="2" fill="#e8ecf5"/>`;
const tick = (c = BL) =>
    `<circle r="8.5" fill="${c}" stroke="#fff" stroke-width="2"/><path d="M-3.6.2 -1 2.8 3.8-2.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  cross = `<circle r="8.5" fill="#c3cada" stroke="#fff" stroke-width="2"/><path d="M-2.8-2.8 2.8 2.8M2.8-2.8-2.8 2.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>`;
const env = `<rect x="-11" y="-8" width="22" height="16" rx="3.5" fill="${BL}"/><path d="M-9-5.5 0 1.5 9-5.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;
const say9 = (c = BL, w = 44) =>
  `<path d="M${-w / 2 + 7}-13H${w / 2 - 7}a7 7 0 0 1 7 7V4a7 7 0 0 1-7 7H${-w / 2 + 13}l-7 6v-6a7 7 0 0 1-6-7V-6a7 7 0 0 1 7-7z" fill="${c}"/><rect x="${-w / 2 + 9}" y="-6" width="${w - 18}" height="3.4" rx="1.7" fill="#fff" opacity=".9"/><rect x="${-w / 2 + 9}" y="1" width="${w - 28}" height="3.4" rx="1.7" fill="#fff" opacity=".65"/>`;
const clock = (c = BL) =>
  `<circle r="11" fill="#fff" stroke="${c}" stroke-width="2"/><path d="M0 0V-6.5" stroke="${c}" stroke-width="2" stroke-linecap="round" class="q9 turn9"/><circle r="1.6" fill="${c}"/>`;
const box = (l: string, c: string, r = 26) =>
    `<rect x="${-r / 2}" y="${-r / 2}" width="${r}" height="${r}" rx="8" fill="${c}"/><text y="4.5" text-anchor="middle" class="wl">${l}</text>`,
  tx = (s: string | number, x: number, y: number, c = "", a = "middle") =>
    `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
const you = g(38, 58, `<circle r="17" fill="${IN}"/>${tx("You", 0, 4.5, "wl")}`);
const cal = (on: number[]) =>
  `<rect x="74" y="16" width="120" height="82" rx="10" fill="#fff" stroke="#dbe2f2"/><rect x="74" y="16" width="120" height="17" rx="10" fill="#eaf0ff"/>` +
  n(
    12,
    i =>
      `<rect x="${83 + (i % 4) * 27}" y="${40 + Math.floor(i / 4) * 18}" width="21" height="13" rx="4" fill="#f0f3f9"/>`
  ) +
  on
    .map((i: number, k: number) =>
      g(
        83 + (i % 4) * 27 + 10.5,
        40 + Math.floor(i / 4) * 18 + 6.5,
        `<rect x="-10.5" y="-6.5" width="21" height="13" rx="4" fill="${BL}"/>`,
        an("pop9", 500 + k * 350)
      )
    )
    .join("");
const flow = () => {
  const h = [88, 62, 56, 40, 20, 12],
    x = (i: number) => 18 + i * 39,
    p = () => {
      let t = `M${x(0)} ${56 - h[0] / 2}`,
        u = `L${x(5) + 38} ${56 + h[5] / 2}`;
      h.forEach((v: number, i: number) => {
        t += `H${x(i) + 24}`;
        if (i < 5)
          t += `C${x(i) + 34} ${56 - v / 2} ${x(i) + 30} ${56 - h[i + 1] / 2} ${x(i + 1)} ${56 - h[i + 1] / 2}`;
        else t += `H${x(i) + 38}`;
      });
      [...h].reverse().forEach((v: number, k: number) => {
        const i = 5 - k;
        if (k) u += `C${x(i) + 30} ${56 + h[i + 1] / 2} ${x(i) + 34} ${56 + v / 2} ${x(i) + 24} ${56 + v / 2}`;
        u += `H${x(i)}`;
      });
      return `${t + u}Z`;
    };
  return (
    `<defs><clipPath id="tq"><rect class="q9 wide9" x="0" y="0" width="${W}" height="${H}"/></clipPath></defs><path d="${p()}" fill="${BL}" clip-path="url(#tq)"/>` +
    (n(6, i => `<path d="M${x(i) - 1} 10V102" stroke="#fff" stroke-width="1.5" opacity=".7"/>`) +
      n(3, i => g(24, 56, `<circle r="4" fill="#fff"/>`, an("run9", 700 + i * 160))))
  );
};
const list = (rows: [string, number, string?][], d = 120) =>
  rows
    .map((r, i) =>
      g(
        134,
        24 + i * 25,
        `<rect x="-100" y="-10.5" width="200" height="21" rx="8" fill="#fff" stroke="#e2e7f2"/><circle cx="-87" r="6.5" fill="${r[0]}"/><rect x="-74" y="-2" width="${r[1]}" height="4" rx="2" fill="#d5dceb"/>${r[2] || ""}`,
        an("up9", i * d)
      )
    )
    .join("");
const cols = (h: number[], c: string | ((i: number) => string), w = 17, g0 = 10, x0 = 30, y = 96, d = 60) =>
  h
    .map(
      (v: number, i: number) =>
        `<rect class="q9 grow9" style="--d:${i * d}ms" x="${x0 + i * (w + g0)}" y="${y - v}" width="${w}" height="${v}" rx="4" fill="${typeof c === "function" ? c(i) : c}"/>`
    )
    .join("");
const track = (k: number) =>
  n(
    6,
    i =>
      `<rect x="${18 + i * 39.5}" y="18" width="35" height="78" rx="9" fill="${i === k ? "#dfe8ff" : "#fff"}" stroke="${i === k ? "#b9caff" : "#e4e9f4"}"/>`
  );
export const SC: { [k: string]: string } = {
  s0:
    n(27, i => g(48 + (i % 9) * 21.5, 28 + Math.floor(i / 9) * 29, man(GY, 0.9))) +
    n(27, i =>
      [2, 7, 10, 13, 17, 21, 24].includes(i)
        ? g(48 + (i % 9) * 21.5, 28 + Math.floor(i / 9) * 29, man(BL, 0.9), an("fade9", 250 + (i % 9) * 120))
        : ""
    ) +
    `<g class="q9 sweep9"><circle cx="30" cy="54" r="22" fill="#2f5cf214" stroke="${BL}" stroke-width="3"/><path d="M46 70 57 81" stroke="${BL}" stroke-width="5" stroke-linecap="round"/></g>`,
  s1:
    [60, 134, 208].map((x: number, i: number) => g(x, 56, card(i === 2 ? GY : PL), an("up9", i * 90))).join("") +
    [60, 134]
      .map((x, i) => g(x, 46, man(BL), an("fade9", 620 + i * 320)) + g(x + 20, 30, tick(), an("pop9", 560 + i * 320)))
      .join("") +
    g(228, 30, cross, an("pop9", 1250)),
  s2:
    you +
    [24, 56, 88]
      .map(
        (y, i) =>
          `<path d="M60 58C110 ${58} 130 ${y} 196 ${y}" fill="none" stroke="#b9c8f5" stroke-width="1.6" stroke-dasharray="3 4" class="q9 fade9" style="--d:${i * 120}ms"/>` +
          g(218, y, man(i === 2 ? PL : PL))
      )
      .join("") +
    [24, 56, 88]
      .map(
        (y, i) =>
          g(188, y, env, an("fly9", 220 + i * 200, -128, 58 - y)) + g(218, y, man(BL), an("fade9", 900 + i * 200))
      )
      .join(""),
  s3:
    you +
    [24, 56, 88].map((y, i) => g(222, y, man(i === 1 ? BL : PL))).join("") +
    `<path d="M60 58H196" stroke="#b9c8f5" stroke-width="1.6" stroke-dasharray="3 4"/>` +
    g(98, 48, say9(), an("fly9", 350, 92, 6)),
  s4:
    cal([6]) +
    g(144, 64, man(BL), an("drop9", 120, 0, -40)).replace('class="q9 drop9"', 'class="q9 drop9 gone9"') +
    g(210, 70, man(IN), an("up9", 800)) +
    g(58, 70, man(BL), an("up9", 800)),
  s5:
    g(
      220,
      56,
      `<rect x="-24" y="-30" width="48" height="60" rx="10" fill="${SK}"/>` +
        n(
          6,
          i =>
            `<rect x="${-14 + (i % 2) * 17}" y="${-20 + Math.floor(i / 2) * 15}" width="11" height="8" rx="2.5" fill="#fff" opacity=".85"/>`
        ) +
        tx("Client", 0, 42, "sl")
    ) +
    `<path d="M92 56H186" stroke="#b9c8f5" stroke-width="1.6" stroke-dasharray="3 4"/>` +
    g(158, 56, card(BL, 40, 52), an("fly9", 250, -104, 0)) +
    g(176, 34, tick(), an("pop9", 1050)),
  need: (
    [
      ["N", BL],
      ["N", BL],
      ["H", SK],
      ["F", IN],
      ["H", SK]
    ] as const
  )
    .map(([l, c], i) =>
      g(
        46 + i * 44,
        54,
        `<rect x="-19" y="-27" width="38" height="54" rx="9" fill="#fff" stroke="#dbe2f2"/><g transform="translate(0 -9)">${box(l, c, 22)}</g><rect x="-11" y="11" width="22" height="4" rx="2" fill="#d9e0ee"/>${i === 4 ? `<g class="q9 fade9" style="--d:900ms"><rect x="-19" y="-27" width="38" height="54" rx="9" fill="#f6f8fc" opacity=".82"/><path d="M-4-7V7M4-7V7" stroke="#7a8397" stroke-width="3.4" stroke-linecap="round"/></g>` : ""}`,
        an("up9", i * 90)
      )
    )
    .join(""),
  rev:
    g(134, 60, card(PL, 54, 66)).replace("<g>", '<g transform="rotate(6)">') +
    g(134, 58, card(PL, 54, 66)).replace("<g>", '<g transform="rotate(-4)">') +
    g(134, 54, `${card(BL, 54, 66)}<g transform="translate(22 -26)">${tick()}</g>`, an("yes9", 500)) +
    g(214, 56, tick(), an("fade9", 0)) +
    g(54, 56, cross, an("fade9", 0)) +
    tx("Select", 214, 82, "sl") +
    tx("Not now", 54, 82, "sl"),
  rep:
    (
      [
        ["#dd7f16", 0],
        [BL, 1],
        [BL, 2]
      ] as const
    )
      .map(([c, i]) => g(150, 24 + i * 31, say9(c, 96).replace("<path", `<path`), an("fly9", i * 160, 60, 0)))
      .join("") +
    g(70, 24, clock(OR), an("pop9", 620)) +
    g(70, 55, clock(BL), an("pop9", 760)) +
    g(70, 86, clock(BL), an("pop9", 900)),
  late:
    g(76, 56, `<g transform="scale(2.3)">${clock(OR)}</g>`) +
    g(178, 56, say9(PL, 104)) +
    g(178, 56, say9(OR, 104), an("fade9", 900)),
  int: cal([5, 7]) + g(48, 62, man(BL), an("up9", 500)) + g(220, 62, man(BL), an("up9", 850)),
  funnel: flow(),
  reach:
    track(3) +
    n(7, i =>
      g(
        35 + Math.min(5, 3 + Number(i > 3) + Number(i > 5)) * 39.5,
        30 + [0, 1, 2, 3, 0, 1, 0][i] * 18,
        man(i > 3 ? PL : PL, 0.72)
      )
    ) +
    n(7, i =>
      g(
        35.5 + Math.min(5, 3 + Number(i > 3) + Number(i > 5)) * 39.5,
        30 + [0, 1, 2, 3, 0, 1, 0][i] * 18,
        man(BL, 0.72),
        an("fade9", 300 + i * 110)
      )
    ) +
    n(4, i => g(35.5, 30 + i * 18, man(GY, 0.72))),
  now:
    track(2) +
    [4, 2, 3, 2, 1, 1]
      .map((v, k) =>
        n(v, i =>
          g(
            35.5 + k * 39.5,
            32 + i * 18,
            man(k === 2 ? BL : GY, 0.72),
            k === 2 ? an("drop9", 300 + i * 140, -39, 0) : ""
          )
        )
      )
      .join(""),
  rate:
    n(10, i => g(26 + i * 24, 40, man(PL))) +
    n(10, i => (i < 8 ? g(26 + i * 24, 40, man(BL), an("fade9", 150 + i * 90)) : "")) +
    g(
      134,
      86,
      `<rect x="-108" y="-5" width="216" height="10" rx="5" fill="#e6ebf6"/><rect x="-108" y="-5" width="173" height="10" rx="5" fill="${BL}" class="q9 growx9"/>`
    ) +
    g(214, 74, "", ""),
  sel: [4, 6, 3, 7, 5, 8, 7, 9]
    .map((v, k) =>
      n(
        v,
        i =>
          `<rect class="q9 drop9" style="--d:${k * 70 + i * 35}ms;--x:0px;--y:-26px" x="${38 + k * 25}" y="${95 - i * 9.6}" width="18" height="7.6" rx="2.4" fill="${k > 3 ? BL : PL}"/>`
      )
    )
    .join(""),
  diff:
    cols(
      [20, 30, 15, 35].map(v => v * 1.5),
      PL,
      16,
      6,
      40
    ) +
    cols(
      [25, 40, 35, 45].map(v => v * 1.5),
      BL,
      16,
      6,
      142,
      96,
      60
    ) +
    g(84, 104, `<rect x="-44" width="88" height="3" rx="1.5" fill="${PL}"/>`, an("fade9", 400)) +
    g(186, 104, `<rect x="-44" width="88" height="3" rx="1.5" fill="${BL}"/>`, an("fade9", 550)) +
    g(
      118,
      24,
      `<rect x="-24" y="-11" width="48" height="22" rx="11" fill="#e3f4eb"/>${tx("+45%", 0, 4, "gl9")}`,
      an("pop9", 800)
    ),
  score:
    g(
      134,
      40,
      n(
        4,
        i =>
          `<rect x="${-100 + i * 51}" y="-16" width="46" height="26" rx="8" fill="#fff" stroke="#dbe2f2"/><rect x="${-92 + i * 51}" y="-5" width="20" height="4" rx="2" fill="#d5dceb"/>`
      ) +
        [0, 1, 3]
          .map(
            (i, k) => `<g transform="translate(${-64 + i * 51} -3)"><g ${an("pop9", 200 + k * 200)}>${tick()}</g></g>`
          )
          .join("")
    ) +
    g(
      134,
      82,
      `<rect x="-100" y="-6" width="200" height="12" rx="6" fill="#e6ebf6"/><rect x="-100" y="-6" width="144" height="12" rx="6" fill="${BL}" class="q9 growx9" style="--d:300ms"/>`
    ) +
    g(44 + 134, 82, `<circle r="9" fill="#fff" stroke="${BL}" stroke-width="3"/>`, an("slide9", 300, -144, 0)),
  years:
    g(
      134,
      62,
      `<path d="M-104 0H104" stroke="#d5dceb" stroke-width="4" stroke-linecap="round"/><path d="M-104 0H60" stroke="${BL}" stroke-width="4" stroke-linecap="round" pathLength="1" class="q9 dash9"/>` +
        n(
          4,
          i =>
            `<circle cx="${-104 + i * 54.6}" r="6.5" fill="#fff" stroke="${BL}" stroke-width="2.6" ${an("pop9", i * 230)}/>`
        )
    ) + g(194, 38, man(BL), an("pop9", 850)),
  task: list(
    (
      [
        [BL, 96, `<g transform="translate(82 0)"><g ${an("pop9", 620)}>${tick()}</g></g>`],
        [PL, 76, `<g transform="translate(82 0)"><g ${an("pop9", 900)}>${tick()}</g></g>`],
        [PL, 104, `<circle cx="82" r="7.5" fill="#fff" stroke="#cdd5e6" stroke-width="2"/>`]
      ] as const
    )
      .map(([c, w, extra]): [string, number, string] => [c, w, extra])
      .map(r => r)
  ),
  left:
    `<rect x="30" y="20" width="62" height="70" rx="10" fill="#fff" stroke="#dbe2f2"/><rect x="30" y="20" width="62" height="19" rx="10" fill="${OR}"/>` +
    tx("9", 61, 70, "nl") +
    n(
      10,
      i =>
        `<rect x="${112 + i * 13.4}" y="46" width="10" height="20" rx="3" fill="${i < 3 ? "#e6ebf6" : "#e6ebf6"}"/><rect class="q9 ${i < 3 ? "away9" : "fade9"}" style="--d:${i < 3 ? 700 + i * 220 : 0}ms" x="${112 + i * 13.4}" y="46" width="10" height="20" rx="3" fill="${OR}"/>`
    ),
  crm:
    g(
      54,
      56,
      `<path d="M-24-22v44c0 6 11 10 24 10s24-4 24-10v-44" fill="${SK}"/><ellipse cy="-22" rx="24" ry="9" fill="#a9d0fb"/><path d="M-24-6c0 6 11 9 24 9s24-3 24-9M-24 9c0 6 11 9 24 9s24-3 24-9" fill="none" stroke="#fff" stroke-width="1.6"/>`
    ) +
    [22, 56, 90]
      .map((y, i) =>
        g(
          178,
          y,
          `<rect x="-62" y="-13" width="124" height="26" rx="8" fill="#fff" stroke="${BL}" stroke-dasharray="4 3"/><rect x="-50" y="-2" width="${70 - i * 12}" height="4" rx="2" fill="#cfd8ea"/><g transform="translate(46 0)"><path d="M-4 0H4M0-4V4" stroke="${BL}" stroke-width="2" stroke-linecap="round"/></g>`,
          an("fly9", 200 + i * 170, -92, 56 - y)
        )
      )
      .join(""),
  rel: (
    [
      ["Strong", 3, BL],
      ["Average", 2, SK],
      ["No request", 1, GY]
    ] as const
  )
    .map(([s, k, c], i) =>
      g(
        60 + i * 74,
        46,
        box("", c, 38) +
          n(
            3,
            j =>
              `<rect x="${-15 + j * 11}" y="28" width="8" height="8" rx="2.6" fill="${j < k ? c : "#e6ebf6"}" ${an("pop9", i * 160 + j * 120)}/>`
          ) +
          tx(s, 0, 56, "sl"),
        ""
      )
    )
    .join(""),
  turn:
    you +
    (
      [
        ["#ffe1d3", 22],
        ["#d9f1e4", 56],
        ["#dbe6ff", 90]
      ] as const
    )
      .map(([c, y], i) =>
        g(
          160,
          y,
          `<rect x="-82" y="-13" width="164" height="26" rx="9" fill="#fff" stroke="${i ? "#dbe2f2" : "#b9caff"}"/><circle cx="-66" r="7.5" fill="${c}"/><rect x="-52" y="-5" width="60" height="4" rx="2" fill="#cfd8ea"/><rect x="-52" y="3" width="86" height="4" rx="2" fill="#e4e9f3"/>`,
          an("fly9", i * 170, 110, 0)
        )
      )
      .join("") +
    g(50, 43, `<circle r="9" fill="${OR}" stroke="#fff" stroke-width="2"/>${tx("8", 0, 4, "wl")}`, an("pop9", 800)),
  con:
    g(
      74,
      56,
      `<rect x="-38" y="-20" width="56" height="40" rx="10" fill="${IN}"/><rect x="18" y="-11" width="13" height="5" rx="2" fill="${IN}"/><rect x="18" y="6" width="13" height="5" rx="2" fill="${IN}"/>` +
        tx("CRM", -10, 4.5, "wl"),
      an("slide9", 0, -34, 0)
    ) +
    g(
      194,
      56,
      `<rect x="-28" y="-20" width="56" height="40" rx="10" fill="${BL}"/>${tx("App", 0, 4.5, "wl")}`,
      an("slide9", 0, 34, 0)
    ) +
    `<path d="M110 56H164" stroke="${OR}" stroke-width="2" stroke-dasharray="4 5"/>` +
    g(
      136,
      56,
      `<path d="M0-12 12 9H-12z" fill="#fff" stroke="${OR}" stroke-width="2.4" stroke-linejoin="round"/><path d="M0-4V2M0 5.4v.2" stroke="${OR}" stroke-width="2.4" stroke-linecap="round"/>`,
      an("pop9", 520)
    ),
  client: [
    ["N", BL, 40],
    ["F", IN, 16],
    ["H", SK, 26]
  ]
    .map(
      ([l, c, _h], i) =>
        g(44, 26 + i * 30, box(String(l), String(c), 22)) +
        `<rect class="q9 growx9" style="--d:${i * 130}ms" x="68" y="${16 + i * 30}" width="${[166, 92, 128][i]}" height="20" rx="6" fill="${c}"/>` +
        (i
          ? `<rect class="q9 fade9" style="--d:1000ms" x="28" y="${12 + i * 30}" width="222" height="28" fill="#f3f6ff" opacity=".78"/>`
          : "")
    )
    .join(""),
  who: list([
    [BL, 90, tx("Aline", 78, 4, "sl")],
    [
      GY,
      70,
      tx("Other", 78, 4, "sl") +
        `<rect class="q9 fade9" style="--d:800ms" x="-101" y="-12" width="202" height="24" fill="#f3f6ff" opacity=".8"/>`
    ],
    [BL, 106, tx("Aline", 78, 4, "sl")]
  ]),
  edit:
    `<rect x="28" y="14" width="96" height="38" rx="9" fill="#fff" stroke="#dbe2f2"/><rect x="28" y="60" width="96" height="38" rx="9" fill="#fff" stroke="#dbe2f2"/><rect x="134" y="14" width="106" height="84" rx="9" fill="none" stroke="#a9bdf8" stroke-width="1.6" stroke-dasharray="4 4"/>` +
    g(
      187,
      56,
      `<rect x="-53" y="-42" width="106" height="84" rx="9" fill="#fff" stroke="${BL}"/>` +
        cols([26, 40, 32, 50], BL, 14, 8, -39, 30),
      an("lift9", 150, -60, 18)
    ),
  fresh:
    g(
      134,
      56,
      `<circle r="24" fill="${IN}"/><path d="M-8 0H8M0-8V8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
    ) +
    (
      [
        ["N", BL, 46, 30],
        ["", SK, 46, 82],
        ["", PL, 222, 56]
      ] as const
    )
      .map(([_l, c, x, y], i) =>
        g(
          x,
          y,
          i === 2
            ? card(BL, 38, 48)
            : i
              ? `<rect x="-15" y="-15" width="30" height="30" rx="8" fill="${c}"/>` +
                n(
                  4,
                  j =>
                    `<rect x="${-8 + (j % 2) * 10}" y="${-8 + Math.floor(j / 2) * 9}" width="6" height="5" rx="1.5" fill="#fff"/>`
                )
              : `<rect x="-15" y="-12" width="30" height="24" rx="6" fill="${c}"/><path d="M-6-12v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" fill="none" stroke="${c}" stroke-width="2.6"/>`,
          an("fly9", 200 + i * 150, 134 - x, 56 - y)
        )
      )
      .join(""),
  here:
    track(2) +
    n(3, i => g(114.5, 34 + i * 20, man(BL, 0.8), an("up9", i * 120))) +
    g(153, 54, man(PL, 0.8), an("away9", 700)),
  mini: n(
    6,
    i =>
      `<rect class="q9 grow9" style="--d:${i * 90}ms;transform-origin:50% 50%" x="${30 + i * 36}" y="${56 - [42, 31, 28, 19, 9, 5][i]}" width="28" height="${[84, 62, 56, 38, 18, 10][i]}" rx="5" fill="${i === 2 ? BL : PL}"/>`
  ),
  interested: you + g(160, 56, say9(BL, 120)) + g(222, 38, tick("#0f7a4a"), an("pop9", 500)),
  applied:
    g(
      214,
      56,
      `<rect x="-26" y="-32" width="52" height="64" rx="9" fill="${PL}"/>` +
        n(3, i => `<rect x="-17" y="${-20 + i * 13}" width="34" height="6" rx="3" fill="#fff"/>`) +
        tx("Your post", 0, 45, "sl")
    ) +
    g(56, 56, man(BL, 1.5)) +
    g(158, 56, card(BL, 34, 44), an("fly9", 250, -84, 0)),
  later: you + g(140, 56, say9(PL, 84)) + g(214, 56, `<g transform="scale(1.7)">${clock(BL)}</g>`),
  age: g(76, 56, `<g transform="scale(2.3)">${clock(BL)}</g>`) + g(178, 56, say9(BL, 104)),
  state:
    g(88, 56, box("N", BL, 44)) +
    g(88, 56, `<circle r="6" cx="20" cy="-20" fill="#0f7a4a" stroke="#fff" stroke-width="2"/>`, an("pop9", 200)) +
    g(180, 56, box("H", SK, 44)) +
    g(
      180,
      56,
      `<rect x="-22" y="-22" width="44" height="44" rx="8" fill="#f3f6ff" opacity=".75"/><path d="M-6-9V9M6-9V9" stroke="#5e677b" stroke-width="4.5" stroke-linecap="round"/>`,
      an("fade9", 600)
    ) +
    tx("Active", 88, 96, "sl") +
    tx("Paused", 180, 96, "sl"),
  seq: (
    [
      [44, "1"],
      [134, "2"],
      [224, "3"]
    ] as const
  )
    .map(
      ([x, _t], i) =>
        (i
          ? `<path d="M${x - 68} 56H${x - 22}" stroke="${BL}" stroke-width="2" pathLength="1" class="q9 dash9" style="--d:${i * 420 - 160}ms"/>`
          : "") +
        g(x, 56, `<circle r="21" fill="#fff" stroke="#dbe2f2"/>${env}`, an("pop9", i * 420)) +
        tx(["Day 1", "Day 4", "Day 9"][i], x, 96, "sl")
    )
    .join(""),
  home: `<rect x="34" y="14" width="200" height="18" rx="6" fill="${PL}" ${an("up9", 0)}/><rect x="34" y="39" width="128" height="60" rx="8" fill="${BL}" ${an("up9", 120)}/><rect x="170" y="39" width="64" height="60" rx="8" fill="${SK}" ${an("up9", 240)}/>`,
  undo:
    `<rect x="52" y="34" width="52" height="44" rx="9" fill="none" stroke="#b9c8f5" stroke-dasharray="4 4"/>` +
    g(78, 56, `<rect x="-26" y="-22" width="52" height="44" rx="9" fill="${BL}"/>`, an("slide9", 250, 112, 0)) +
    `<path d="M190 28C170 8 110 8 92 24M92 24V12M92 24H104" fill="none" stroke="${IN}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" class="q9 dash9"/>`,
  copy:
    g(
      104,
      56,
      `<rect x="-34" y="-28" width="68" height="56" rx="10" fill="#fff" stroke="#b9caff"/>` +
        cols([18, 30, 24], BL, 12, 6, -24, 20)
    ) +
    g(
      164,
      56,
      `<rect x="-34" y="-28" width="68" height="56" rx="10" fill="#fff" stroke="#b9caff"/>` +
        cols([18, 30, 24], BL, 12, 6, -24, 20),
      an("fly9", 250, -60, 0)
    ),
  kill:
    g(
      134,
      56,
      `<rect x="-34" y="-28" width="68" height="56" rx="10" fill="#fff" stroke="#b9caff"/>` +
        cols([18, 30, 24], SK, 12, 6, -24, 20),
      an("away9", 350)
    ) +
    `<rect x="28" y="28" width="62" height="56" rx="10" fill="${PL}"/><rect x="178" y="28" width="62" height="56" rx="10" fill="${PL}"/>`,
  quick:
    you +
    (
      [
        ["Call", 24],
        ["Description", 56],
        ["Later", 88]
      ] as const
    )
      .map(([s, y], i) =>
        g(
          172,
          y,
          `<rect x="-50" y="-12" width="100" height="24" rx="12" fill="${i ? "#e6ecfb" : BL}"/>` +
            tx(s, 0, 4, i ? "sl" : "wl"),
          an("fly9", i * 120, 70, 0)
        )
      )
      .join("")
};
SC.people = SC.now;
SC.needs = SC.need;
SC.blocked = SC.con;
SC.before = SC.diff;
SC.weeks = SC.sel;
SC.reset = SC.undo;
SC.opts = SC.who;
SC.chart = SC.edit;
/* name, text, and one line with today's figures */
