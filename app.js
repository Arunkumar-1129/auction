const state = {
  session: {
    id: null,
    name: null,
    purse: 0,
    timer: 60,
    isActive: false,
    currentPlayerId: null,
  },
  teams: [],
  players: [],
  bids: [],
  history: [],
  timer: {
    remaining: 0,
    interval: null,
  },
};

let idCounter = 1;
const nextId = () => idCounter++;

const dom = {
  sessionName: document.getElementById("session-name"),
  sessionPurse: document.getElementById("session-purse"),
  sessionState: document.getElementById("session-state"),
  teamList: document.getElementById("team-list"),
  playerQueue: document.getElementById("player-queue"),
  playerSelect: document.getElementById("player-select"),
  teamSelect: document.getElementById("team-select"),
  bidAmount: document.getElementById("bid-amount"),
  currentAuction: document.getElementById("current-auction"),
  bigScreen: document.getElementById("big-screen"),
  bidHistory: document.getElementById("bid-history"),
  apiReference: document.getElementById("api-reference"),
  playerPreview: document.getElementById("player-preview"),
  loadTopPlayersBtn: document.getElementById("load-top-players"),
};

const broadcastChannel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("auction-live-feed")
    : null;

const localBus = new EventTarget();

const broadcast = (payload) => {
  if (broadcastChannel) {
    broadcastChannel.postMessage(payload);
  }
  localBus.dispatchEvent(new CustomEvent("auction:update", { detail: payload }));
};

if (broadcastChannel) {
  broadcastChannel.onmessage = (ev) => {
    localBus.dispatchEvent(new CustomEvent("auction:update", { detail: ev.data }));
  };
}

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(value);

const resetTimer = () => {
  clearInterval(state.timer.interval);
  state.timer.remaining = state.session.timer;
  dom.currentAuction.dataset.timer = state.timer.remaining;
};

const startTimer = () => {
  resetTimer();
  state.timer.interval = setInterval(() => {
    state.timer.remaining -= 1;
    if (state.timer.remaining <= 0) {
      clearInterval(state.timer.interval);
      state.timer.remaining = 0;
    }
    renderCurrentAuction();
    renderBigScreen();
  }, 1000);
};

const updateSessionDisplay = () => {
  const { name, purse, isActive } = state.session;
  dom.sessionName.textContent = name || "No session";
  dom.sessionPurse.textContent = purse ? `Purse: ${formatCurrency(purse)}` : "Purse: --";
  dom.sessionState.textContent = isActive ? "active" : "inactive";
  dom.sessionState.className = `badge ${isActive ? "active" : "muted"}`;
};

const renderTeamList = () => {
  dom.teamList.innerHTML = "";
  state.teams.forEach((team) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>${team.name}</strong>
      <span>${formatCurrency(team.purseRemaining)}</span>
    `;
    dom.teamList.appendChild(li);
  });
  dom.teamSelect.innerHTML =
    "<option value='' disabled selected>Select team</option>" +
    state.teams
      .map(
        (team) =>
          `<option value="${team.id}">${team.name} (${formatCurrency(
            team.purseRemaining
          )})</option>`
      )
      .join("");
};

const playerStatusLabel = (player) => {
  if (player.soldTo) {
    const team = state.teams.find((t) => t.id === player.soldTo);
    return `<span class="badge active">Sold to ${team?.name || "N/A"}</span>`;
  }
  if (state.session.currentPlayerId === player.id) {
    return `<span class="badge secondary">On Stage</span>`;
  }
  return `<span class="badge muted">Queued</span>`;
};

const renderPlayerQueue = () => {
  dom.playerQueue.innerHTML = "";
  const previousSelection = Number(dom.playerSelect.value) || "";
  state.players.forEach((player) => {
    const card = document.createElement("article");
    card.className = "player-card";
    card.innerHTML = `
      <strong>${player.name}</strong>
      <small>Base: ${formatCurrency(player.basePrice)}</small>
      ${playerStatusLabel(player)}
    `;
    dom.playerQueue.appendChild(card);
  });
  dom.playerSelect.innerHTML =
    "<option value='' disabled selected>Select player</option>" +
    state.players
      .filter((p) => !p.soldTo)
      .map((player) => `<option value="${player.id}">${player.name}</option>`)
      .join("");
  if (previousSelection) {
    dom.playerSelect.value = String(previousSelection);
  }
  renderPlayerPreview(Number(dom.playerSelect.value) || null);
};

const activeBid = () => state.bids.find((bid) => bid.active);

const renderCurrentAuction = () => {
  const bid = activeBid();
  const player = state.players.find((p) => p.id === state.session.currentPlayerId);
  if (!bid || !player) {
    dom.currentAuction.innerHTML = "<p>No player active.</p>";
    return;
  }
  const team = state.teams.find((t) => t.id === bid.teamId);
  const statLines = Object.entries(player.statistics || {})
    .map(([key, value]) => `<div class="stat-line"><strong>${key}:</strong> ${value}</div>`)
    .join("");
  dom.currentAuction.innerHTML = `
    <img src="${player.photoUrl}" alt="${player.name}" />
    <div class="current-details">
      <h3>${player.name}</h3>
      <p>Base price: ${formatCurrency(player.basePrice)}</p>
      ${statLines || "<p>No stats supplied.</p>"}
    </div>
    <div>
      <p>Highest Bid</p>
      <h2>${formatCurrency(bid.amount)}</h2>
      <p>${team ? team.name : "—"}</p>
      <p>Time left: ${state.timer.remaining}s</p>
    </div>
  `;
};

const renderBigScreen = () => {
  const bid = activeBid();
  const player = state.players.find((p) => p.id === state.session.currentPlayerId);
  if (!bid || !player) {
    dom.bigScreen.innerHTML = "<p>No player active.</p>";
    return;
  }
  const team = state.teams.find((t) => t.id === bid.teamId);
  dom.bigScreen.innerHTML = `
    <div>
      <img src="${player.photoUrl}" alt="${player.name}" />
      <h1>${player.name}</h1>
      <p>${JSON.stringify(player.statistics)}</p>
      <h2>${formatCurrency(bid.amount)}</h2>
      <p>Highest Bidder: ${team ? team.name : "Awaiting bid"}</p>
      <p>Timer: ${state.timer.remaining}s</p>
    </div>
  `;
};

const renderHistory = () => {
  dom.bidHistory.innerHTML = "";
  state.history.forEach((event) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>${event.player}</strong>
      <div>${formatCurrency(event.amount)} · ${event.team}</div>
      <small>${new Date(event.timestamp).toLocaleTimeString()}</small>
    `;
    dom.bidHistory.appendChild(li);
  });
};

const renderPlayerPreview = (playerId) => {
  if (!playerId) {
    dom.playerPreview.classList.remove("active");
    dom.playerPreview.innerHTML = "";
    return;
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    dom.playerPreview.classList.remove("active");
    dom.playerPreview.innerHTML = "";
    return;
  }
  const statsEntries = Object.entries(player.statistics || {});
  const statsHtml = statsEntries
    .map(([k, v]) => `<div class="stat-line"><strong>${k}:</strong> ${v}</div>`)
    .join("");
  dom.playerPreview.classList.add("active");
  dom.playerPreview.innerHTML = `
    <img src="${player.photoUrl}" alt="${player.name}" />
    <div>
      <h4>${player.name}</h4>
      <p>Base price: ${formatCurrency(player.basePrice)}</p>
      ${statsHtml || "<small>No statistics provided.</small>"}
    </div>
  `;
};

const renderApiReference = () => {
  const doc = `
[POST] /api/sessions
{
  "name": "${state.session.name || "IPL Session"}",
  "initial_purse": "${state.session.purse || 10000}",
  "countdown_seconds": ${state.session.timer}
}

[POST] /api/teams
{ "session": 1, "name": "Mumbai", "purse": "10000.00" }

[POST] /api/players
{ "session": 1, "name": "Player", "photo_url": "https://...", "statistics": {...}, "base_price": "500.00" }

[POST] /api/players/{id}/start-bidding
{ "countdown_override": 45 }

[PATCH] /api/bids/{id}
{ "amount": "750.00", "team": 3 }

[POST] /api/bids/{id}/finalize

WebSocket channel: ws://server/ws/auction/{session_id}/
Events: { "event": "bid_updated", "player_id": 12, "amount": "750.00", "team": "Mumbai", "time_remaining": 25 }

Security notes:
- Protect admin routes with JWT/session auth.
- Validate bid amount >= base and <= purse server-side.
- Use CSRF tokens for form POSTs if using cookies.
- Sanitize statistics JSON before rendering.

Concurrency:
- Wrap bid finalization inside DB transaction.
- Lock team + player rows using SELECT ... FOR UPDATE.
- Emit socket updates via transaction.on_commit to avoid ghost updates.
`;
  dom.apiReference.innerHTML = `<pre>${doc}</pre>`;
};

const setActiveBid = (playerId, options = {}) => {
  state.bids.forEach((bid) => {
    bid.active = false;
  });
  const bid = {
    id: nextId(),
    playerId,
    amount: options.amount ?? state.players.find((p) => p.id === playerId).basePrice,
    teamId: options.teamId ?? null,
    active: true,
    timestamp: Date.now(),
  };
  state.bids.push(bid);
};

const ensureSessionActive = () => {
  if (!state.session.isActive) {
    alert("Create a session first.");
    throw new Error("Session inactive");
  }
};

document.getElementById("session-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  state.session = {
    ...state.session,
    id: state.session.id ?? nextId(),
    name: data.get("name"),
    purse: Number(data.get("purse")),
    timer: Number(data.get("timer")),
    isActive: true,
  };
  state.teams = state.teams.map((team) => ({
    ...team,
    purseRemaining: state.session.purse - (team.spent || 0),
  }));
  updateSessionDisplay();
  renderTeamList();
  renderApiReference();
});

document.getElementById("team-form").addEventListener("submit", (event) => {
  event.preventDefault();
  ensureSessionActive();
  const name = new FormData(event.target).get("teamName");
  state.teams.push({
    id: nextId(),
    name,
    purseRemaining: state.session.purse,
    spent: 0,
  });
  event.target.reset();
  renderTeamList();
  renderApiReference();
});

document.getElementById("player-form").addEventListener("submit", (event) => {
  event.preventDefault();
  ensureSessionActive();
  const data = new FormData(event.target);
  try {
    const stats = JSON.parse(data.get("stats"));
    state.players.push({
      id: nextId(),
      name: data.get("playerName"),
      photoUrl: data.get("photoUrl"),
      basePrice: Number(data.get("basePrice")),
      statistics: stats,
      soldTo: null,
      soldPrice: null,
    });
    event.target.reset();
    renderPlayerQueue();
    renderApiReference();
  } catch (error) {
    alert("Invalid statistics JSON.");
  }
});

dom.playerSelect.addEventListener("change", (event) => {
  const playerId = Number(event.target.value);
  renderPlayerPreview(playerId || null);
});

document.getElementById("start-bidding").addEventListener("click", () => {
  ensureSessionActive();
  const playerId = Number(dom.playerSelect.value);
  if (!playerId) {
    alert("Select a player.");
    return;
  }
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.soldTo) {
    alert("Player already sold or missing.");
    return;
  }
  state.session.currentPlayerId = playerId;
  setActiveBid(playerId, { amount: player.basePrice });
  startTimer();
  renderCurrentAuction();
  renderBigScreen();
  renderPlayerQueue();
  renderPlayerPreview(playerId);
  broadcast({
    event: "bidding_started",
    player,
    amount: player.basePrice,
    team: null,
    time_remaining: state.timer.remaining,
  });
});

document.getElementById("update-bid").addEventListener("click", () => {
  ensureSessionActive();
  const bid = activeBid();
  if (!bid) {
    alert("Start bidding first.");
    return;
  }
  const teamId = Number(dom.teamSelect.value);
  const amount = Number(dom.bidAmount.value);
  if (!teamId || !amount) {
    alert("Select team and amount.");
    return;
  }
  const player = state.players.find((p) => p.id === bid.playerId);
  const team = state.teams.find((t) => t.id === teamId);
  if (!team) {
    alert("Team missing.");
    return;
  }
  if (amount < player.basePrice) {
    alert("Bid must be at least base price.");
    return;
  }
  if (amount <= bid.amount) {
    alert("Bid must exceed current highest.");
    return;
  }
  if (amount > team.purseRemaining) {
    alert("Team lacks purse for this bid.");
    return;
  }
  bid.amount = amount;
  bid.teamId = teamId;
  bid.timestamp = Date.now();
  renderCurrentAuction();
  renderBigScreen();
  renderHistory();
  broadcast({
    event: "bid_updated",
    player,
    amount,
    team: team.name,
    time_remaining: state.timer.remaining,
  });
});

document.getElementById("finalize-bid").addEventListener("click", () => {
  ensureSessionActive();
  const bid = activeBid();
  if (!bid || !bid.teamId) {
    alert("Need a winning bid first.");
    return;
  }
  const player = state.players.find((p) => p.id === bid.playerId);
  const team = state.teams.find((t) => t.id === bid.teamId);
  if (bid.amount > team.purseRemaining) {
    alert("Team purse was depleted.");
    return;
  }
  team.purseRemaining -= bid.amount;
  team.spent = (team.spent || 0) + bid.amount;
  player.soldTo = team.id;
  player.soldPrice = bid.amount;
  state.history.unshift({
    player: player.name,
    amount: bid.amount,
    team: team.name,
    timestamp: Date.now(),
  });
  state.session.currentPlayerId = null;
  state.bids = state.bids.filter((b) => b.id !== bid.id);
  resetTimer();
  renderTeamList();
  renderPlayerQueue();
  renderCurrentAuction();
  renderBigScreen();
  renderHistory();
  renderPlayerPreview(null);
  broadcast({
    event: "bid_finalized",
    player,
    amount: bid.amount,
    team: team.name,
    purse_remaining: team.purseRemaining,
  });
});

document.getElementById("reset-bid").addEventListener("click", () => {
  if (!activeBid()) {
    alert("No active player.");
    return;
  }
  startTimer();
  broadcast({
    event: "timer_reset",
    time_remaining: state.timer.remaining,
  });
});

localBus.addEventListener("auction:update", (event) => {
  // This hook demonstrates how a separate big screen page would consume socket events.
  const data = event.detail;
  const info = document.createElement("div");
  info.textContent = `[${new Date().toLocaleTimeString()}] ${data.event}`;
  info.className = "event-log";
});

const parseCsv = (text) => {
  const [headerLine, ...rows] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(",");
  return rows
    .map((row) => {
      const values = row.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
      if (!values || values.length !== headers.length) return null;
      const record = {};
      headers.forEach((header, index) => {
        record[header.trim()] = values[index].replace(/^"|"$/g, "");
      });
      return record;
    })
    .filter(Boolean);
};

const importTopPlayers = async () => {
  try {
    const response = await fetch("top20_players.csv");
    if (!response.ok) {
      throw new Error("CSV not found");
    }
    const text = await response.text();
    const players = parseCsv(text);
    let importedCount = 0;
    players.forEach((p) => {
      const alreadyExists = state.players.some((existing) => existing.externalId === p.ID);
      if (alreadyExists) return;
      state.players.push({
        id: nextId(),
        externalId: p.ID,
        name: p.Name,
        photoUrl: p.imgUrl,
        basePrice: state.session.purse ? state.session.purse * 0.05 : 500,
        statistics: {
          batting: p.longBattingStyles,
          bowling: p.longBowlingStyles,
          role: p.playingRoles,
          dob: p.dob,
        },
        soldTo: null,
        soldPrice: null,
      });
      importedCount += 1;
    });
    if (!importedCount) {
      alert("All CSV players already imported.");
      return;
    }
    renderPlayerQueue();
    renderApiReference();
    alert(`Imported ${importedCount} players from CSV.`);
  } catch (error) {
    console.error(error);
    alert(
      "Unable to load CSV. Serve the project via http (e.g., `npx serve`) or check the file path."
    );
  }
};

dom.loadTopPlayersBtn?.addEventListener("click", importTopPlayers);

updateSessionDisplay();
renderTeamList();
renderPlayerQueue();
renderCurrentAuction();
renderBigScreen();
renderHistory();
renderApiReference();

