import { DurableObject } from "cloudflare:workers";

const GUILD_ID = "1338461153847672856";
const WELCOME_CHANNEL = "1545353296355659807";
const AUTO_ROLE = "1338530901566427217";
const API = "https://discord.com/api/v10";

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
          console.error("Configuration Discord à vérifier", event.code);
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

    // Message de bienvenue
    await this.discordRequest(
      `/channels/${WELCOME_CHANNEL}/messages`,
      "POST",
      {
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
      }
    );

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
