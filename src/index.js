import { DurableObject } from "cloudflare:workers";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm";

import welcomeBackground from "../welcome.png";
import welcomeFont from "../BarlowCondensed-Bold.ttf";

const GUILD_ID = "1338461153847672856";
const WELCOME_CHANNEL = "1545353296355659807";
const AUTO_ROLE = "1338530901566427217";
const API = "https://discord.com/api/v10";

let wasmReady;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + 8192)
    );
  }

  return btoa(binary);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function generateWelcomeImage(member) {
  if (!wasmReady) {
    wasmReady = initWasm(resvgWasm);
  }

  await wasmReady;

  const user = member.user;

  const username = Array.from(
    member.nick ||
    user.global_name ||
    user.username
  ).slice(0, 32).join("");

  let avatarUrl;

  if (member.avatar) {
    avatarUrl =
      `https://cdn.discordapp.com/guilds/${GUILD_ID}` +
      `/users/${user.id}/avatars/${member.avatar}.png?size=256`;
  } else if (user.avatar) {
    avatarUrl =
      `https://cdn.discordapp.com/avatars/` +
      `${user.id}/${user.avatar}.png?size=256`;
  } else {
    const index =
      user.discriminator && user.discriminator !== "0"
        ? Number(user.discriminator) % 5
        : Number((BigInt(user.id) >> 22n) % 6n);

    avatarUrl =
      `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  }

  const avatarResponse = await fetch(avatarUrl);

  if (!avatarResponse.ok) {
    throw new Error("Avatar Discord indisponible");
  }

  const avatarBuffer = await avatarResponse.arrayBuffer();

  const background = toBase64(welcomeBackground);
  const avatar = toBase64(avatarBuffer);

  const fontSize = Math.min(
    64,
    1050 / Math.max(Array.from(username).length, 1)
  );

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg"
         xmlns:xlink="http://www.w3.org/1999/xlink"
         width="2080" height="734"
         viewBox="0 0 2080 734">

      <defs>
        <clipPath id="avatarClip">
          <circle cx="706" cy="503" r="73"/>
        </clipPath>

        <linearGradient id="gold"
                        x1="0" y1="0"
                        x2="0" y2="1">
          <stop offset="0%" stop-color="#FFF1C2"/>
          <stop offset="50%" stop-color="#E9C36B"/>
          <stop offset="100%" stop-color="#B88632"/>
        </linearGradient>
      </defs>

      <image
        x="0" y="0"
        width="2080" height="734"
        preserveAspectRatio="none"
        xlink:href="data:image/png;base64,${background}"
      />

      <rect
        x="855" y="443"
        width="610" height="69"
        rx="5"
        fill="#090909"
      />

      <image
        x="633" y="430"
        width="146" height="146"
        preserveAspectRatio="xMidYMid slice"
        clip-path="url(#avatarClip)"
        xlink:href="data:image/png;base64,${avatar}"
      />

      <circle
        cx="706" cy="503" r="76"
        fill="none"
        stroke="#E8B94F"
        stroke-width="5"
      />

      <text
        x="1160"
        y="493"
        text-anchor="middle"
        font-family="Barlow Condensed"
        font-weight="700"
        font-size="${fontSize}"
        fill="url(#gold)"
      >${escapeXml(username)}</text>

    </svg>
  `;

  const renderer = new Resvg(svg, {
    font: {
      fontBuffers: [
        new Uint8Array(welcomeFont)
      ],
      loadSystemFonts: false,
      defaultFontFamily: "Barlow Condensed"
    },
    fitTo: {
      mode: "width",
      value: 1040
    }
  });

  return renderer.render().asPng();
}

export class DiscordBot extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);

    this.ctx = ctx;
    this.env = env;
    this.ws = null;
    this.connecting = false;
    this.heartbeat = null;
    this.sequence = null;
    this.sessionId = null;
    this.resumeUrl = null;
    this.ack = true;
    this.ready = false;
    this.retryAt = 0;
  }

  async start() {
    await this.ctx.storage.setAlarm(Date.now() + 30000);
    await this.connect();
    return { ready: this.ready };
  }

  async alarm() {
    await this.ctx.storage.setAlarm(Date.now() + 30000);
    await this.connect();
  }

  async connect() {
    if (
      this.connecting ||
      Date.now() < this.retryAt ||
      this.ws?.readyState === 1
    ) return;

    this.connecting = true;

    try {
      const session = await this.ctx.storage.get("session");

      if (session) {
        this.sessionId = session.id;
        this.resumeUrl = session.url;
        this.sequence = session.seq;
      }

      const gateway = new URL(
        this.resumeUrl || "https://gateway.discord.gg"
      );

      gateway.protocol = "https:";
      gateway.searchParams.set("v", "10");
      gateway.searchParams.set("encoding", "json");

      const response = await fetch(
        gateway.toString(),
        {
          headers: { Upgrade: "websocket" }
        }
      );

      const ws = response.webSocket;

      if (!ws) {
        throw new Error("Connexion Discord impossible");
      }

      this.ws = ws;
      ws.accept();

      ws.addEventListener("message", async (event) => {
        if (this.ws !== ws) return;

        try {
          await this.handleMessage(JSON.parse(event.data));
        } catch (error) {
          console.error("Erreur Gateway", error.message);
        }
      });

      ws.addEventListener("close", async (event) => {
        if (this.ws !== ws) return;

        this.cleanup();

        if ([4007, 4009].includes(event.code)) {
          await this.resetSession();
        }

        if ([4004, 4010, 4011, 4012, 4013, 4014]
          .includes(event.code)) {
          this.retryAt = Date.now() + 600000;
          console.error(
            "Configuration Discord à vérifier",
            event.code
          );
        } else {
          this.retryAt = Date.now() + 5000;
        }
      });

      ws.addEventListener("error", () => {
        if (this.ws === ws) this.disconnect();
      });

    } catch (error) {
      this.cleanup();
      this.retryAt = Date.now() + 30000;
      console.error("Connexion", error.message);
    } finally {
      this.connecting = false;
    }
  }

  send(payload) {
    if (this.ws?.readyState === 1) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  cleanup() {
    clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.ws = null;
    this.ready = false;
  }

  disconnect() {
    const ws = this.ws;
    this.cleanup();
    this.retryAt = Date.now() + 5000;

    try {
      ws?.close(4000, "Reconnect");
    } catch {}
  }

  async resetSession() {
    this.sessionId = null;
    this.resumeUrl = null;
    this.sequence = null;
    await this.ctx.storage.delete("session");
  }

  async saveSession() {
    if (!this.sessionId) return;

    await this.ctx.storage.put("session", {
      id: this.sessionId,
      url: this.resumeUrl,
      seq: this.sequence
    });
  }

  async handleMessage(payload) {
    const { op, t, s, d } = payload;

    if (s !== null && s !== undefined) {
      this.sequence = s;
    }

    // HELLO
    if (op === 10) {
      clearInterval(this.heartbeat);
      this.ack = true;

      this.heartbeat = setInterval(() => {
        if (!this.ack) {
          this.disconnect();
          return;
        }

        this.ack = false;
        this.send({
          op: 1,
          d: this.sequence
        });
      }, d.heartbeat_interval);

      if (this.sessionId && this.sequence !== null) {
        this.send({
          op: 6,
          d: {
            token: this.env.DISCORD_TOKEN,
            session_id: this.sessionId,
            seq: this.sequence
          }
        });
      } else {
        this.send({
          op: 2,
          d: {
            token: this.env.DISCORD_TOKEN,
            intents: 3,
            properties: {
              os: "linux",
              browser: "INTF",
              device: "INTF"
            },
            presence: {
              activities: [{
                name: "Les opérations de l'INTF",
                type: 3
              }],
              status: "online",
              afk: false
            }
          }
        });
      }

      return;
    }

    // HEARTBEAT ACK
    if (op === 11) {
      this.ack = true;
      return;
    }

    if (op === 1) {
      this.send({ op: 1, d: this.sequence });
      return;
    }

    // RECONNEXION
    if (op === 7) {
      this.disconnect();
      return;
    }

    // SESSION INVALIDE
    if (op === 9) {
      if (!d) await this.resetSession();
      this.disconnect();
      return;
    }

    if (t === "READY") {
      this.sessionId = d.session_id;
      this.resumeUrl = d.resume_gateway_url;
      this.ready = true;

      console.log("INTF connecté à Discord");
    }

    if (t === "RESUMED") {
      this.ready = true;
      console.log("Session Discord reprise");
    }

    if (
      t === "GUILD_MEMBER_ADD" &&
      d.guild_id === GUILD_ID &&
      !d.user.bot
    ) {
      await this.welcomeMember(d);
    }

    if (op === 0) {
      await this.saveSession();
    }
  }

  async discordRequest(path, method, body) {
    const response = await fetch(API + path, {
      method,
      headers: {
        Authorization: `Bot ${this.env.DISCORD_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      throw new Error(
        `Discord API : ${response.status} ${path}`
      );
    }
  }

  async welcomeMember(member) {
    const userId = member.user.id;

    // Attribution automatique du rôle
    try {
      await this.discordRequest(
        `/guilds/${GUILD_ID}/members/${userId}/roles/${AUTO_ROLE}`,
        "PUT"
      );
    } catch (error) {
      console.error("Attribution du rôle", error.message);
    }

    // Préparation du message
    const message = {
      content: `Bienvenue <@${userId}> !`,

      allowed_mentions: {
        parse: [],
        users: [userId]
      },

      embeds: [{
        title: "🎖️ BIENVENUE AU SEIN DE L'INTF",

        description:
          "L'International Task Force est heureuse de " +
          "t'accueillir au sein de sa communauté " +
          "Arma Reforger.\n\n" +

          "🛡️ **ALPHA — Les Gardiens**\n" +
          "🐺 **BRAVO — Les Loups**\n" +
          "🎓 **U0 — Centre de formation**\n\n" +

          "Prends connaissance du règlement et " +
          "rapproche-toi du service de recrutement " +
          "pour commencer ton aventure.\n\n" +

          "🌐 **[Site officiel de l'INTF]" +
          "(https://www.intf-rp-officiel.com/)**",

        color: 0xC6A04B,

        footer: {
          text: "INTF — Service des ressources humaines"
        },

        timestamp: new Date().toISOString()
      }]
    };

    let imageSent = false;

    // Génération de l'image personnalisée
    try {
      const png = await generateWelcomeImage(member);

      message.embeds[0].image = {
        url: "attachment://welcome.png"
      };

      message.attachments = [{
        id: 0,
        filename: "welcome.png"
      }];

      const form = new FormData();

      form.append(
        "payload_json",
        JSON.stringify(message)
      );

      form.append(
        "files[0]",
        new Blob([png], { type: "image/png" }),
        "welcome.png"
      );

      const response = await fetch(
        `${API}/channels/${WELCOME_CHANNEL}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bot ${this.env.DISCORD_TOKEN}`
          },
          body: form
        }
      );

      if (!response.ok) {
        throw new Error(
          `Envoi image Discord : ${response.status}`
        );
      }

      imageSent = true;

      console.log(
        "Image de bienvenue envoyée :",
        userId
      );

    } catch (error) {
      console.error(
        "Erreur image de bienvenue :",
        error.message
      );
    }

    // Message classique en cas d'erreur graphique
    if (!imageSent) {
      delete message.embeds[0].image;
      delete message.attachments;

      await this.discordRequest(
        `/channels/${WELCOME_CHANNEL}/messages`,
        "POST",
        message
      );
    }

    console.log("Nouveau membre accueilli :", userId);
  }
}

export default {
  async fetch() {
    return new Response(
      "INTF — Service Discord actif. " +
      "Consulter les logs pour vérifier la connexion.",
      {
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  },

  async scheduled(event, env, ctx) {
    const id = env.DISCORD_BOT.idFromName("INTF");
    const bot = env.DISCORD_BOT.get(id);

    ctx.waitUntil(bot.start());
  }
};
