const chatEl = document.getElementById("chat");
const usersEl = document.getElementById("users");
const userSelect = document.getElementById("userSelect");

const nameEl = document.getElementById("name");
const colorEl = document.getElementById("color");
const joinBtn = document.getElementById("joinBtn");

const msgEl = document.getElementById("msg");
const sendBtn = document.getElementById("sendBtn");

let joined = false;
let myName = "";

const wsUrl = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
const ws = new WebSocket(wsUrl);

function esc(s) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function addLine(html) {
  const div = document.createElement("div");
  div.className = "line";
  div.innerHTML = html;
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function addSystem(text, time) {
  addLine(`<span class="time">[${esc(time)}]</span> <span class="sys">${esc(text)}</span>`);
}

function addChat(from, color, text, time) {
  addLine(
    `<span class="time">[${esc(time)}]</span> <span class="name" style="color:${esc(
      color
    )}">${esc(from)}:</span> <span class="text">${esc(text)}</span>`
  );
}

function addDm(from, color, text, time, meta = "") {
  addLine(
    `<span class="time">[${esc(time)}]</span> <span class="dmTag">dm${meta}</span> <span class="name" style="color:${esc(
      color
    )}">${esc(from)}:</span> <span class="text">${esc(text)}</span>`
  );
}

function setUsers(users) {
    
  usersEl.innerHTML = "";
  for (const u of users) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="dot" style="background:${esc(u.color)}"></span>${esc(u.name)}`;
    usersEl.appendChild(li);
  }

  const current = userSelect.value;
  userSelect.innerHTML = `<option value="">всем</option>`;
  for (const u of users) {
    if (u.name === myName) continue;
    const opt = document.createElement("option");
    opt.value = u.name;
    opt.textContent = u.name;
    userSelect.appendChild(opt);
  }
  userSelect.value = current;
}

function send(obj) {
  ws.send(JSON.stringify(obj));
}

joinBtn.addEventListener("click", () => {
  const name = nameEl.value.trim();
  const color = colorEl.value;
  if (!name) {
    addSystem("введи имя", new Date().toTimeString().slice(0, 5));
    return;
  }
  send({ type: "join", name, color });
  joined = true;
  myName = name;
});

function doSend() {
  const text = msgEl.value.trim();
  if (!text) return;

  if (!joined) {
    addSystem("сначала нажми join", new Date().toTimeString().slice(0, 5));
    return;
  }

  const to = userSelect.value;

  if (to) {
    send({ type: "dm", to, text });
  } else {
    send({ type: "chat", text });
  }

  msgEl.value = "";
  msgEl.focus();
}

sendBtn.addEventListener("click", doSend);
msgEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doSend();
});

ws.addEventListener("open", () => {
  addSystem("соединение установлено", new Date().toTimeString().slice(0, 5));
});

ws.addEventListener("message", (e) => {
  const data = JSON.parse(e.data);

  if (data.type === "system") {
    addSystem(data.text, data.time);
    return;
  }

  if (data.type === "users") {
    setUsers(data.users ?? []);
    return;
  }

  if (data.type === "chat") {
    addChat(data.from, data.color, data.text, data.time);
    return;
  }

  if (data.type === "dm") {
    const meta = data.selfCopy ? ` (to ${data.to})` : "";
    addDm(data.from, data.color, data.text, data.time, meta);
    return;
  }
});

ws.addEventListener("close", () => {
  addSystem("соединение закрыто", new Date().toTimeString().slice(0, 5));
});
