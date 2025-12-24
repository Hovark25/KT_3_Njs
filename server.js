import express from "express";
import { WebSocketServer } from "ws";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const PORT = process.env.PORT ?? 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.static(path.join(__dirname, "public")));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const clients = new Map();

function nowTime() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function safeJsonParse(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function send(ws, obj) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
}

function broadcast(obj, exceptWs = null) {
  const msg = JSON.stringify(obj);
  for (const ws of wss.clients) {
    if (ws !== exceptWs && ws.readyState === ws.OPEN) ws.send(msg);
  }
}

function usersList() {
  return [...clients.values()].map((u) => ({ name: u.name, color: u.color }));
}

function broadcastUsers() {
  broadcast({ type: "users", users: usersList() });
}

function uniqueName(name) {
  let base = name.trim();
  if (!base) base = "user";
  let candidate = base;
  let i = 2;

  const taken = new Set([...clients.values()].map((u) => u.name));
  while (taken.has(candidate)) {
    candidate = `${base}_${i}`;
    i += 1;
  }
  return candidate;
}

wss.on("connection", (ws) => {
  send(ws, { type: "system", text: "представься: введи имя и нажми join", time: nowTime() });

  ws.on("message", (buf) => {
    const text = buf.toString();
    const data = safeJsonParse(text);
    if (!data || typeof data.type !== "string") return;

    if (data.type === "join") {
      if (clients.has(ws)) return;

      const rawName = typeof data.name === "string" ? data.name : "user";
      const rawColor = typeof data.color === "string" ? data.color : "#000000";

      const name = uniqueName(rawName);
      const color = rawColor;

      clients.set(ws, { name, color });

      const others = usersList().filter((u) => u.name !== name).map((u) => u.name);
      const welcome =
        others.length > 0
          ? `добро пожаловать, ${name}. в чате уже присутствуют: ${others.join(", ")}`
          : `добро пожаловать, ${name}. вы первый в чате.`;

      send(ws, { type: "system", text: welcome, time: nowTime() });

      broadcast({ type: "system", text: `к нам присоединился ${name}`, time: nowTime() }, ws);

      broadcastUsers();
      return;
    }

    const me = clients.get(ws);
    if (!me) {
      send(ws, { type: "system", text: "сначала нажми join (представься)", time: nowTime() });
      return;
    }

    if (data.type === "chat") {
      const msg = typeof data.text === "string" ? data.text.trim() : "";
      if (!msg) return;

      broadcast({
        type: "chat",
        from: me.name,
        color: me.color,
        text: msg,
        time: nowTime(),
      });
      return;
    }

    if (data.type === "dm") {
      const to = typeof data.to === "string" ? data.to : "";
      const msg = typeof data.text === "string" ? data.text.trim() : "";
      if (!to || !msg) return;

      let targetWs = null;
      for (const [w, info] of clients.entries()) {
        if (info.name === to) {
          targetWs = w;
          break;
        }
      }

      if (!targetWs) {
        send(ws, { type: "system", text: `пользователь ${to} не найден`, time: nowTime() });
        return;
      }

      send(targetWs, {
        type: "dm",
        from: me.name,
        color: me.color,
        text: msg,
        time: nowTime(),
      });

      send(ws, {
        type: "dm",
        from: me.name,
        color: me.color,
        text: msg,
        time: nowTime(),
        selfCopy: true,
        to,
      });

      return;
    }
  });

  ws.on("close", () => {
    const me = clients.get(ws);
    if (!me) return;

    clients.delete(ws);
    broadcast({ type: "system", text: `${me.name} нас покинул`, time: nowTime() });
    broadcastUsers();
  });
});

server.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
});
