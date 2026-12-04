"use strict";

const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const COLS = 10;
const TOTAL_SEATS = ROWS.length * COLS;
const STORAGE_KEY = "cineverse.bookings.v3";
const SEAT_RE = /^[A-H](?:10|[1-9])$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const LANGUAGES = [
  { id: "hindi", label: "Hindi" },
  { id: "english", label: "English" }
];

const MOVIES = [
  {
    id: "dhurandhar",
    title: "Dhurandhar",
    price: 300,
    time: "6:00 PM",
    screen: "Screen 1",
    tagline: "High-stakes action thriller",
    languages: ["hindi", "english"],
    poster: "assets/dhurandhar.jpg",
    occupancy: [16, 28]
  },
  {
    id: "dark-knight",
    title: "The Dark Knight",
    price: 250,
    time: "7:00 PM",
    screen: "Screen 1",
    tagline: "Gotham's legend returns",
    languages: ["hindi", "english"],
    poster: "assets/dark-knight.jpg",
    occupancy: [13, 24]
  },
  {
    id: "joker",
    title: "Joker",
    price: 200,
    time: "9:30 PM",
    screen: "Screen 1",
    tagline: "Put on a happy face",
    languages: ["hindi", "english"],
    poster: "assets/joker.jpg",
    occupancy: [10, 22]
  },
  {
    id: "alan-walker",
    title: "Alan Walker Live",
    price: 999,
    time: "8:00 PM",
    screen: "Main Stage",
    tagline: "An immersive live experience",
    languages: ["english"],
    poster: "assets/alan-walker.jpg",
    occupancy: [18, 32]
  }
];

const scrollProgress = document.getElementById("scrollProgress");
const resetDemoBtn = document.getElementById("resetDemoBtn");
const seatMap = document.getElementById("seatMap");
const dateStrip = document.getElementById("dateStrip");
const languageOptions = document.getElementById("languageOptions");
const movieCards = document.getElementById("movieCards");
const activeShow = document.getElementById("activeShow");
const screenLabel = document.getElementById("screenLabel");
const seatPriceNote = document.getElementById("seatPriceNote");
const availabilityEl = document.getElementById("availability");
const finderForm = document.getElementById("finderForm");
const groupInput = document.getElementById("groupInput");
const noticeEl = document.getElementById("notice");
const selectedChips = document.getElementById("selectedChips");
const selectionLabel = document.getElementById("selectionLabel");
const totalPriceEl = document.getElementById("totalPrice");
const payBtn = document.getElementById("payBtn");
const paymentModal = document.getElementById("paymentModal");
const paymentView = document.getElementById("paymentView");
const successView = document.getElementById("successView");
const modalShow = document.getElementById("modalShow");
const modalSeatCount = document.getElementById("modalSeatCount");
const modalSeats = document.getElementById("modalSeats");
const modalTotal = document.getElementById("modalTotal");
const modalPayBtn = document.getElementById("modalPayBtn");
const successMovie = document.getElementById("successMovie");
const successShow = document.getElementById("successShow");
const successSeats = document.getElementById("successSeats");
const successMethod = document.getElementById("successMethod");
const successBookingId = document.getElementById("successBookingId");
const successTotal = document.getElementById("successTotal");
const downloadTicketBtn = document.getElementById("downloadTicketBtn");
const downloadTicketLabel = document.getElementById("downloadTicketLabel");
const doneBtn = document.getElementById("doneBtn");
const paymentError = document.getElementById("paymentError");
const cardNumber = document.getElementById("cardNumber");
const cardName = document.getElementById("cardName");
const cardExpiry = document.getElementById("cardExpiry");
const cardCvv = document.getElementById("cardCvv");
const upiQr = document.getElementById("upiQr");
const qrAmount = document.getElementById("qrAmount");
const qrFrame = document.getElementById("qrFrame");
const qrOverlay = document.getElementById("qrOverlay");
const qrOverlayTitle = document.getElementById("qrOverlayTitle");
const qrOverlaySub = document.getElementById("qrOverlaySub");
const seatCursor = document.getElementById("seatCursor");
const seatCursorEmoji = document.getElementById("seatCursorEmoji");
const seatCursorLabel = document.getElementById("seatCursorLabel");
const fxLayer = document.getElementById("fxLayer");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let bookings = {};
let activeMovieId = MOVIES[0].id;
let activeLanguage = MOVIES[0].languages[0];
let activeDate = "";
let showDates = [];
let selected = new Set();
let suggested = new Set();
let noticeTimer = null;
let paymentState = "idle";
let lastFocused = null;
let pageScrollHeight = 0;
let lastBooking = null;

const pad2 = (value) => String(value).padStart(2, "0");

function formatMoney(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function getMovie(movieId) {
  return MOVIES.find((movie) => movie.id === movieId) || MOVIES[0];
}

function getActiveMovie() {
  return getMovie(activeMovieId);
}

function getLanguage(languageId) {
  return LANGUAGES.find((language) => language.id === languageId) || LANGUAGES[0];
}

function languageLabel(languageId) {
  return getLanguage(languageId).label;
}

function activeBookedDates() {
  const movieBookings = bookings[activeMovieId] || {};
  return movieBookings[activeLanguage] || {};
}

function stringSeed(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let state = seed;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawUpiQr(amount) {
  const context = upiQr.getContext("2d");
  if (!context) return;

  const size = upiQr.width;
  const modules = 33;
  const quiet = 4;
  const cell = size / (modules + quiet * 2);
  const random = mulberry32(
    stringSeed(`cineverse|${activeMovieId}|${activeLanguage}|${activeDate}|${amount}|upi`)
  );

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#0a0b10";

  const fill = (x, y) => {
    context.fillRect(
      (quiet + x) * cell,
      (quiet + y) * cell,
      cell + 0.35,
      cell + 0.35
    );
  };

  const reserved = (x, y) => {
    const topLeft = x < 8 && y < 8;
    const topRight = x >= modules - 8 && y < 8;
    const bottomLeft = x < 8 && y >= modules - 8;
    const logo = x >= 13 && x <= 19 && y >= 13 && y <= 19;
    return topLeft || topRight || bottomLeft || logo;
  };

  const alignmentX = modules - 9;
  const alignmentY = modules - 9;
  const alignmentDark = (x, y) => {
    if (x < alignmentX || x > alignmentX + 4 || y < alignmentY || y > alignmentY + 4) {
      return false;
    }
    const dx = x - alignmentX;
    const dy = y - alignmentY;
    return dx === 0 || dx === 4 || dy === 0 || dy === 4 || (dx === 2 && dy === 2);
  };

  for (let y = 0; y < modules; y += 1) {
    for (let x = 0; x < modules; x += 1) {
      if (reserved(x, y)) continue;
      let dark;
      if (y === 6) {
        dark = x % 2 === 0;
      } else if (x === 6) {
        dark = y % 2 === 0;
      } else if (alignmentDark(x, y)) {
        dark = true;
      } else {
        dark = random() > 0.52;
      }
      if (dark) fill(x, y);
    }
  }

  const finder = (originX, originY) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const edge = x === 0 || x === 6 || y === 0 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        if (edge || core) fill(originX + x, originY + y);
      }
    }
  };

  finder(0, 0);
  finder(modules - 7, 0);
  finder(0, modules - 7);
}

function resetQrOverlay() {
  qrOverlay.hidden = true;
  qrFrame.classList.remove("is-verifying");
  qrOverlayTitle.textContent = "Waiting for payment…";
  qrOverlaySub.textContent = "Scan the QR with your UPI app";
}

function toDateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function allSeatIds() {
  const ids = [];
  for (const row of ROWS) {
    for (let col = 1; col <= COLS; col += 1) {
      ids.push(`${row}${col}`);
    }
  }
  return ids;
}

function sortedSeats() {
  return [...selected].sort((a, b) => {
    if (a[0] !== b[0]) return a[0].localeCompare(b[0]);
    return Number(a.slice(1)) - Number(b.slice(1));
  });
}

function activeBookedSet() {
  return new Set(activeBookedDates()[activeDate] || []);
}

function isBooked(seatId) {
  return activeBookedSet().has(seatId);
}

function availableCount() {
  return TOTAL_SEATS - (activeBookedDates()[activeDate] || []).length;
}

function buildDates() {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  showDates = [];
  for (let i = 0; i < 6; i += 1) {
    const date = new Date(base);
    date.setDate(base.getDate() + i);
    const weekday = i === 0
      ? "Today"
      : date.toLocaleDateString("en-GB", { weekday: "short" });
    const day = date.getDate();
    const month = date.toLocaleDateString("en-GB", { month: "short" });
    const full = `${weekday}, ${day} ${month}`;
    showDates.push({
      key: toDateKey(date),
      week: weekday.toUpperCase(),
      md: `${day} ${month}`,
      full
    });
  }
}

function randomBookedSeats(occupancy) {
  const ids = allSeatIds();
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const [min, max] = occupancy;
  const target = min + Math.floor(Math.random() * (max - min + 1));
  return ids.slice(0, target);
}

function sanitizeSeatList(list) {
  const clean = [];
  const seen = new Set();
  let recovered = false;
  if (!Array.isArray(list)) return { clean, recovered: true };
  for (const seat of list) {
    if (typeof seat === "string" && SEAT_RE.test(seat)) {
      if (!seen.has(seat)) {
        seen.add(seat);
        clean.push(seat);
      }
    } else {
      recovered = true;
    }
  }
  return { clean, recovered };
}

function readBookings() {
  const result = { data: {}, recovered: false };
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return result;
  }
  if (!raw) return result;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { data: {}, recovered: true };
    }
    for (const movie of MOVIES) {
      const movieData = parsed[movie.id];
      if (movieData === undefined) continue;
      if (!movieData || typeof movieData !== "object" || Array.isArray(movieData)) {
        result.recovered = true;
        continue;
      }
      const cleanLanguages = {};
      for (const language of movie.languages) {
        const languageData = movieData[language];
        if (languageData === undefined) continue;
        if (!languageData || typeof languageData !== "object" || Array.isArray(languageData)) {
          result.recovered = true;
          continue;
        }
        const cleanDates = {};
        for (const dateKey of Object.keys(languageData)) {
          if (!DATE_RE.test(dateKey)) {
            result.recovered = true;
            continue;
          }
          const { clean, recovered } = sanitizeSeatList(languageData[dateKey]);
          if (recovered) result.recovered = true;
          cleanDates[dateKey] = clean;
        }
        cleanLanguages[language] = cleanDates;
      }
      for (const key of Object.keys(movieData)) {
        if (!movie.languages.includes(key)) result.recovered = true;
      }
      result.data[movie.id] = cleanLanguages;
    }
    for (const key of Object.keys(parsed)) {
      if (!MOVIES.some((movie) => movie.id === key)) result.recovered = true;
    }
    return result;
  } catch {
    return { data: {}, recovered: true };
  }
}

function writeBookings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
  } catch {
    showNotice("This browser blocked saving your booking for next time.", "error");
  }
}

function ensureDateBooked(movieId, languageId, dateKey) {
  if (!bookings[movieId]) bookings[movieId] = {};
  if (!bookings[movieId][languageId]) bookings[movieId][languageId] = {};
  if (!Object.prototype.hasOwnProperty.call(bookings[movieId][languageId], dateKey)) {
    bookings[movieId][languageId][dateKey] = randomBookedSeats(getMovie(movieId).occupancy);
    writeBookings();
  }
}

function renderDates() {
  dateStrip.innerHTML = "";
  const fragment = document.createDocumentFragment();
  for (const item of showDates) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "date-pill";
    button.dataset.date = item.key;
    button.setAttribute("aria-pressed", String(item.key === activeDate));
    const movie = getActiveMovie();
    button.setAttribute(
      "aria-label",
      `${item.full}, ${movie.title}, ${languageLabel(activeLanguage)}, ${movie.time}`
    );

    const week = document.createElement("span");
    week.className = "date-week";
    week.textContent = item.week;

    const md = document.createElement("span");
    md.className = "date-md";
    md.textContent = item.md;

    button.append(week, md);
    fragment.append(button);
  }
  dateStrip.append(fragment);
}

function syncDatePills() {
  const movie = getActiveMovie();
  for (const button of dateStrip.querySelectorAll(".date-pill")) {
    button.setAttribute("aria-pressed", String(button.dataset.date === activeDate));
    const item = showDates.find((date) => date.key === button.dataset.date);
    if (item) {
      button.setAttribute(
        "aria-label",
        `${item.full}, ${movie.title}, ${languageLabel(activeLanguage)}, ${movie.time}`
      );
    }
  }
}

function renderMovieCards() {
  movieCards.innerHTML = "";
  const fragment = document.createDocumentFragment();

  for (const movie of MOVIES) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "movie-card";
    card.dataset.movie = movie.id;
    card.setAttribute("aria-pressed", String(movie.id === activeMovieId));
    card.setAttribute(
      "aria-label",
      `${movie.title}, ${movie.time}, ${formatMoney(movie.price)}, available in ${movie.languages
        .map((language) => languageLabel(language))
        .join(" and ")}`
    );

    const poster = document.createElement("span");
    poster.className = "movie-card-poster";
    const image = document.createElement("img");
    image.src = movie.poster;
    image.alt = `${movie.title} poster`;
    image.decoding = "async";
    poster.append(image);

    const copy = document.createElement("span");
    copy.className = "movie-card-copy";

    const titleRow = document.createElement("span");
    titleRow.className = "movie-card-title-row";
    const title = document.createElement("strong");
    title.className = "movie-card-title";
    title.textContent = movie.title;
    const price = document.createElement("span");
    price.className = "movie-card-price";
    price.textContent = formatMoney(movie.price);
    titleRow.append(title, price);

    const tagline = document.createElement("span");
    tagline.className = "movie-card-tagline";
    tagline.textContent = movie.tagline;

    const meta = document.createElement("span");
    meta.className = "movie-card-meta";
    const time = document.createElement("span");
    time.textContent = movie.time;
    meta.append(time);

    copy.append(titleRow, tagline, meta);

    const check = document.createElement("span");
    check.className = "movie-card-check";
    check.textContent = "✓";
    check.setAttribute("aria-hidden", "true");

    card.append(poster, copy, check);
    fragment.append(card);
  }

  movieCards.append(fragment);
}

function syncMovieCards() {
  for (const card of movieCards.querySelectorAll(".movie-card")) {
    card.setAttribute("aria-pressed", String(card.dataset.movie === activeMovieId));
  }
}

function renderLanguageOptions() {
  languageOptions.innerHTML = "";
  const movie = getActiveMovie();
  const fragment = document.createDocumentFragment();

  for (const language of LANGUAGES) {
    if (!movie.languages.includes(language.id)) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "language-pill";
    button.dataset.language = language.id;
    button.textContent = language.label;
    button.setAttribute("aria-pressed", String(language.id === activeLanguage));
    button.setAttribute("aria-label", `${language.label} show`);
    fragment.append(button);
  }

  languageOptions.append(fragment);
}

function syncLanguageOptions() {
  for (const button of languageOptions.querySelectorAll(".language-pill")) {
    button.setAttribute("aria-pressed", String(button.dataset.language === activeLanguage));
  }
}

function setActiveMovie(movieId) {
  if (!MOVIES.some((movie) => movie.id === movieId)) return;
  if (movieId === activeMovieId) return;
  activeMovieId = movieId;
  const movie = getActiveMovie();
  if (!movie.languages.includes(activeLanguage)) {
    activeLanguage = movie.languages[0];
  }
  selected.clear();
  suggested.clear();
  hideNotice();
  hideSeatCursor();
  ensureDateBooked(activeMovieId, activeLanguage, activeDate);
  syncMovieCards();
  renderLanguageOptions();
  syncDatePills();
  renderSeats();
  updateUI();
  if (availableCount() === 0) {
    showNotice("House full — every seat is booked for this show. Try another date.", "error");
  }
}

function setActiveLanguage(languageId) {
  const movie = getActiveMovie();
  if (!movie.languages.includes(languageId) || languageId === activeLanguage) return;
  activeLanguage = languageId;
  selected.clear();
  suggested.clear();
  hideNotice();
  hideSeatCursor();
  ensureDateBooked(activeMovieId, activeLanguage, activeDate);
  syncLanguageOptions();
  syncDatePills();
  renderSeats();
  updateUI();
  if (availableCount() === 0) {
    showNotice("House full — every seat is booked for this show. Try another date.", "error");
  }
}

function renderSeats() {
  const booked = activeBookedSet();
  const fragment = document.createDocumentFragment();
  let rovingAssigned = false;

  for (const row of ROWS) {
    const rowEl = document.createElement("div");
    rowEl.className = "seat-row";
    rowEl.setAttribute("role", "row");

    const leftLabel = document.createElement("span");
    leftLabel.className = "row-label";
    leftLabel.textContent = row;
    leftLabel.setAttribute("aria-hidden", "true");
    rowEl.append(leftLabel);

    for (let col = 1; col <= COLS; col += 1) {
      const id = `${row}${col}`;
      const seat = document.createElement("button");
      seat.type = "button";
      seat.className = "seat";
      seat.dataset.seat = id;
      seat.textContent = String(col);

      if (booked.has(id)) {
        seat.classList.add("booked");
        seat.disabled = true;
        seat.setAttribute("aria-label", `Seat ${id}, booked`);
      } else {
        seat.tabIndex = rovingAssigned ? -1 : 0;
        rovingAssigned = true;
        const isSelected = selected.has(id);
        seat.classList.toggle("selected", isSelected);
        seat.classList.toggle("suggested", isSelected && suggested.has(id));
        seat.setAttribute("aria-pressed", String(isSelected));
        seat.setAttribute(
          "aria-label",
          `Seat ${id}, ${isSelected ? "selected" : "available"}`
        );
      }
      rowEl.append(seat);
    }

    const rightLabel = document.createElement("span");
    rightLabel.className = "row-label";
    rightLabel.textContent = row;
    rightLabel.setAttribute("aria-hidden", "true");
    rowEl.append(rightLabel);

    fragment.append(rowEl);
  }

  seatMap.replaceChildren(fragment);
}

function paintSeat(seatId) {
  const seat = seatMap.querySelector(`.seat[data-seat="${seatId}"]`);
  if (!seat || seat.classList.contains("booked")) return;
  const isSelected = selected.has(seatId);
  seat.classList.toggle("selected", isSelected);
  seat.classList.toggle("suggested", isSelected && suggested.has(seatId));
  seat.setAttribute("aria-pressed", String(isSelected));
  seat.setAttribute(
    "aria-label",
    `Seat ${seatId}, ${isSelected ? "selected" : "available"}`
  );
}

function setSeatTabStop(seat) {
  for (const button of seatMap.querySelectorAll(".seat:not(.booked)")) {
    button.tabIndex = button === seat ? 0 : -1;
  }
}

function handleSeatKeydown(event) {
  const seat = event.target.closest(".seat");
  if (!seat || !seatMap.contains(seat) || seat.disabled) return;
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
    return;
  }

  const rowIndex = ROWS.indexOf(seat.dataset.seat[0]);
  const col = Number(seat.dataset.seat.slice(1));
  const available = [...seatMap.querySelectorAll(".seat:not(.booked)")];
  const findSeat = (targetRow, targetCol) =>
    available.find((button) => button.dataset.seat === `${ROWS[targetRow]}${targetCol}`);
  let next = null;

  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    const step = event.key === "ArrowLeft" ? -1 : 1;
    for (let nextCol = col + step; nextCol >= 1 && nextCol <= COLS; nextCol += step) {
      next = findSeat(rowIndex, nextCol);
      if (next) break;
    }
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const step = event.key === "ArrowUp" ? -1 : 1;
    for (let nextRow = rowIndex + step; nextRow >= 0 && nextRow < ROWS.length; nextRow += step) {
      next = findSeat(nextRow, col);
      if (next) break;
    }
  } else {
    const columns = event.key === "Home"
      ? Array.from({ length: COLS }, (_, index) => index + 1)
      : Array.from({ length: COLS }, (_, index) => COLS - index);
    for (const nextCol of columns) {
      next = findSeat(rowIndex, nextCol);
      if (next) break;
    }
  }

  if (!next) return;
  event.preventDefault();
  setSeatTabStop(next);
  next.focus();
}

function clearSuggestedHighlight() {
  if (suggested.size === 0) return;
  suggested.clear();
  for (const seat of seatMap.querySelectorAll(".seat.suggested")) {
    seat.classList.remove("suggested");
  }
}

function toggleSeat(seatId) {
  if (isBooked(seatId)) return;
  hideNotice();
  clearSuggestedHighlight();
  if (selected.has(seatId)) {
    selected.delete(seatId);
  } else {
    selected.add(seatId);
  }
  paintSeat(seatId);
  updateUI();
}

function clearSelection() {
  selected.clear();
  suggested.clear();
  renderSeats();
  updateUI();
}

function updateUI() {
  const movie = getActiveMovie();
  const seats = sortedSeats();
  const total = seats.length * movie.price;

  selectedChips.innerHTML = "";
  if (seats.length === 0) {
    const empty = document.createElement("span");
    empty.className = "chips-empty";
    empty.textContent = "No seats selected yet";
    selectedChips.append(empty);
  } else {
    for (const id of seats) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = id;
      selectedChips.append(chip);
    }
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "chips-clear";
    clear.textContent = "Clear";
    selectedChips.append(clear);
  }

  selectionLabel.textContent = seats.length === 0
    ? "Your seats"
    : `${seats.length} seat${seats.length === 1 ? "" : "s"} selected`;
  totalPriceEl.textContent = formatMoney(total);
  payBtn.disabled = seats.length === 0;
  payBtn.textContent = "Pay";

  const available = availableCount();
  availabilityEl.textContent = available === 0
    ? `House full · all ${TOTAL_SEATS} seats booked`
    : `${available} of ${TOTAL_SEATS} seats available · ${formatMoney(movie.price)} each`;

  activeShow.textContent = `${movie.title} · ${languageLabel(activeLanguage)} · ${movie.time}`;
  screenLabel.textContent = movie.screen;
  seatPriceNote.textContent = `${formatMoney(movie.price)} per seat · taxes included`;
  document.title = `${movie.title} · Cineverse`;
}

function showNotice(message, type = "info", autoHide = 6500) {
  clearTimeout(noticeTimer);
  noticeEl.textContent = message;
  noticeEl.dataset.type = type;
  noticeEl.setAttribute("aria-live", type === "error" ? "assertive" : "polite");
  noticeEl.classList.add("show");
  noticeTimer = setTimeout(hideNotice, autoHide);
}

function hideNotice() {
  clearTimeout(noticeTimer);
  noticeEl.classList.remove("show");
}

function findSeats(count) {
  const amount = Number(count);
  if (!Number.isInteger(amount) || amount < 1 || amount > COLS) return null;
  if (availableCount() === 0) return null;

  const booked = activeBookedSet();
  const rowCenter = (COLS - 1) / 2;
  let best = null;
  let bestScore = Infinity;

  for (const row of ROWS) {
    let start = 0;
    while (start <= COLS - amount) {
      let runLength = 0;
      while (start + runLength < COLS && !booked.has(`${row}${start + runLength + 1}`)) {
        runLength += 1;
        if (runLength === amount) break;
      }

      if (runLength >= amount) {
        const windowCenter = start + (amount - 1) / 2;
        const score = Math.abs(windowCenter - rowCenter);
        if (score < bestScore) {
          bestScore = score;
          best = [];
          for (let i = 0; i < amount; i += 1) {
            best.push(`${row}${start + i + 1}`);
          }
        }
        start += 1;
      } else {
        start += Math.max(1, runLength + 1);
      }
    }
  }

  return best;
}

function handleFind(event) {
  event.preventDefault();
  const raw = groupInput.value.trim();

  if (!raw) {
    showNotice("Please enter how many seats you need.", "error");
    groupInput.focus();
    return;
  }
  if (!/^\d+$/.test(raw)) {
    showNotice(`“${raw}” isn't a valid number. Try 2, 3 or 4.`, "error");
    groupInput.focus();
    groupInput.select();
    return;
  }

  const amount = Number(raw);
  if (amount === 0) {
    showNotice("Please choose at least 1 seat.", "error");
    groupInput.focus();
    return;
  }
  if (amount > COLS) {
    showNotice(`You can book up to ${COLS} seats at a time.`, "error");
    groupInput.focus();
    return;
  }

  const available = availableCount();
  if (available === 0) {
    showNotice("House full — every seat is booked for this show. Try another date.", "error");
    return;
  }
  if (amount > available) {
    showNotice(`Only ${available} seat${available === 1 ? "" : "s"} left for this show.`, "error");
    return;
  }

  const seats = findSeats(amount);
  if (!seats) {
    showNotice(`No ${amount} seats together in any row. Try a smaller group or another date.`, "error");
    return;
  }

  selected.clear();
  suggested.clear();
  for (const id of seats) {
    selected.add(id);
    suggested.add(id);
  }
  renderSeats();
  updateUI();
  groupInput.blur();
  showNotice(`Found ${amount} seats together in row ${seats[0][0]} — they're glowing for you.`, "success");
  seatMap.scrollIntoView({ behavior: "smooth", block: "center" });
}

function setActiveDate(dateKey) {
  if (dateKey === activeDate) return;
  activeDate = dateKey;
  selected.clear();
  suggested.clear();
  hideNotice();
  hideSeatCursor();
  ensureDateBooked(activeMovieId, activeLanguage, activeDate);
  syncDatePills();
  renderSeats();
  updateUI();

  if (availableCount() === 0) {
    showNotice("House full — every seat is booked for this show. Try another date.", "error");
  }
}

function resetDemo() {
  if (paymentState === "processing") {
    showNotice("Payment is in progress — wait a moment before resetting.", "error");
    return;
  }

  let storageCleared = true;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    storageCleared = false;
  }

  bookings = {};
  activeMovieId = MOVIES[0].id;
  activeLanguage = MOVIES[0].languages[0];
  activeDate = showDates[0] ? showDates[0].key : activeDate;
  selected.clear();
  suggested.clear();
  lastBooking = null;
  hideNotice();
  hideSeatCursor();

  ensureDateBooked(activeMovieId, activeLanguage, activeDate);
  renderMovieCards();
  renderLanguageOptions();
  renderDates();
  renderSeats();
  updateUI();
  measureScrollProgress();
  showNotice(
    storageCleared
      ? "Demo reset — fresh bookings and seats are ready."
      : "Demo reset for this session, but the browser blocked clearing saved data.",
    storageCleared ? "success" : "error"
  );
}

function updateModalOrder() {
  const movie = getActiveMovie();
  const seats = sortedSeats();
  const total = seats.length * movie.price;
  const date = showDates.find((item) => item.key === activeDate);
  const label = date ? date.full : "";
  modalShow.textContent = `${movie.title} · ${languageLabel(activeLanguage)} · ${label} · ${movie.time}`;
  modalSeatCount.textContent = `${seats.length} seat${seats.length === 1 ? "" : "s"}`;
  modalSeats.textContent = seats.join(" · ");
  modalTotal.textContent = formatMoney(total);
  qrAmount.textContent = formatMoney(total);
  modalPayBtn.textContent = `Pay ${formatMoney(total)}`;
  drawUpiQr(total);
}

function showPaymentView() {
  paymentState = "idle";
  paymentView.hidden = false;
  successView.hidden = true;
  modalPayBtn.disabled = false;
  downloadTicketBtn.classList.remove("is-downloaded");
  downloadTicketLabel.textContent = "Download ticket";
  clearPaymentError();
  resetQrOverlay();
  for (const tab of paymentModal.querySelectorAll(".tab")) tab.disabled = false;
}

function activateTab(name, moveFocus = false) {
  if (paymentState === "processing") return;
  clearPaymentError();
  const tabs = [...paymentModal.querySelectorAll(".tab")];
  for (const tab of tabs) {
    const active = tab.dataset.tab === name;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && moveFocus) tab.focus();
  }
  for (const panel of paymentModal.querySelectorAll(".tab-panel")) {
    panel.hidden = panel.dataset.panel !== name;
  }
}

function openModal() {
  if (selected.size === 0) {
    showNotice("Select at least one seat to continue.", "error");
    return;
  }
  hideNotice();
  hideSeatCursor();
  lastFocused = document.activeElement;
  showPaymentView();
  updateModalOrder();
  activateTab("upi");
  paymentModal.classList.add("open");
  paymentModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  setTimeout(() => {
    if (!paymentModal.classList.contains("open")) return;
    const tab = paymentModal.querySelector('.tab[aria-selected="true"]');
    if (tab) tab.focus();
  }, 80);
}

function closeModal() {
  if (paymentState === "processing") return;
  paymentModal.classList.remove("open");
  paymentModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  paymentState = "idle";
  if (lastFocused && typeof lastFocused.focus === "function") {
    lastFocused.focus();
  }
}

function createBookingId() {
  const stamp = Date.now().toString(36).slice(-5).toUpperCase();
  const random = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `CV-${stamp}${random}`;
}

function renderSuccess(booking) {
  successMovie.textContent = booking.movie;
  successShow.textContent = `${languageLabel(booking.language)} · ${booking.dateLabel} · ${booking.time}`;
  successSeats.textContent = booking.seats.join(" · ");
  successMethod.textContent = booking.method;
  successBookingId.textContent = booking.id;
  successTotal.textContent = formatMoney(booking.total);
  paymentView.hidden = true;
  successView.hidden = false;
  setTimeout(() => {
    if (paymentState === "success") doneBtn.focus();
  }, 450);
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);

  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    visible[maxLines - 1] = `${visible[maxLines - 1].replace(/…$/, "")}…`;
  }
  for (let i = 0; i < visible.length; i += 1) {
    ctx.fillText(visible[i], x, y + i * lineHeight);
  }
  return y + visible.length * lineHeight;
}

function drawTicketQr(ctx, value, x, y, size) {
  ctx.save();
  roundedRect(ctx, x, y, size, size, 10);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  if (typeof qrcode !== "function") {
    ctx.fillStyle = "#21123a";
    ctx.font = '700 14px "Inter", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("QR UNAVAILABLE", x + size / 2, y + size / 2);
    ctx.restore();
    return;
  }

  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  const quiet = 4;
  const cell = size / (count + quiet * 2);
  ctx.fillStyle = "#08060f";
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!qr.isDark(row, col)) continue;
      ctx.fillRect(
        x + (quiet + col) * cell,
        y + (quiet + row) * cell,
        cell + 0.35,
        cell + 0.35
      );
    }
  }
  ctx.restore();
}

function buildTicketCanvas(booking) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  const background = ctx.createLinearGradient(0, 0, 900, 1280);
  background.addColorStop(0, "#150b29");
  background.addColorStop(0.48, "#090710");
  background.addColorStop(1, "#1b0b30");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 900, 1280);

  const glow = ctx.createRadialGradient(760, 100, 0, 760, 100, 400);
  glow.addColorStop(0, "rgba(168, 85, 247, 0.36)");
  glow.addColorStop(1, "rgba(168, 85, 247, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 900, 560);

  const bottomGlow = ctx.createRadialGradient(100, 1180, 0, 100, 1180, 360);
  bottomGlow.addColorStop(0, "rgba(124, 58, 237, 0.22)");
  bottomGlow.addColorStop(1, "rgba(124, 58, 237, 0)");
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 820, 700, 460);

  const accent = ctx.createLinearGradient(60, 0, 840, 0);
  accent.addColorStop(0, "#7c3aed");
  accent.addColorStop(0.5, "#d8b4fe");
  accent.addColorStop(1, "#8b5cf6");
  ctx.fillStyle = accent;
  roundedRect(ctx, 60, 56, 780, 4, 2);
  ctx.fill();

  const mark = ctx.createLinearGradient(60, 96, 132, 168);
  mark.addColorStop(0, "#4c1d95");
  mark.addColorStop(0.5, "#7c3aed");
  mark.addColorStop(1, "#c4b5fd");
  ctx.fillStyle = mark;
  roundedRect(ctx, 60, 96, 72, 72, 22);
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(96, 132, 18, Math.PI * 0.3, Math.PI * 1.7);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(100, 122);
  ctx.lineTo(112, 132);
  ctx.lineTo(100, 142);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f8f5ff";
  ctx.font = '800 27px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("CINEVERSE", 154, 132);
  ctx.fillStyle = "#c4b5fd";
  ctx.font = '700 12px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("E-TICKET  ·  ADMIT ONE", 154, 156);

  ctx.fillStyle = "rgba(196, 181, 253, 0.14)";
  roundedRect(ctx, 712, 104, 128, 34, 17);
  ctx.fill();
  ctx.fillStyle = "#ddd6fe";
  ctx.font = '700 11px "Inter", "SF Pro Display", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("DEMO TICKET", 776, 125);
  ctx.textAlign = "left";

  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(60, 206);
  ctx.lineTo(840, 206);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#a78bfa";
  ctx.font = '700 12px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("YOUR SHOW", 60, 254);

  ctx.fillStyle = "#ffffff";
  ctx.font = '800 48px "Inter", "SF Pro Display", sans-serif';
  const movieEnd = wrapCanvasText(ctx, booking.movie, 60, 310, 780, 52, 2);

  ctx.fillStyle = "#aab1c2";
  ctx.font = '500 20px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText(`${booking.dateLabel}  ·  ${booking.time}`, 60, movieEnd + 24);

  const infoY = movieEnd + 92;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.beginPath();
  ctx.moveTo(60, infoY - 36);
  ctx.lineTo(840, infoY - 36);
  ctx.stroke();

  const info = [
    ["DATE", booking.dateLabel],
    ["TIME", booking.time],
    ["LANGUAGE", languageLabel(booking.language)],
    ["SCREEN", booking.screen]
  ];
  info.forEach(([label, value], index) => {
    const x = 60 + index * 195;
    ctx.fillStyle = "#7e879a";
    ctx.font = '700 10px "Inter", "SF Pro Display", sans-serif';
    ctx.fillText(label, x, infoY);
    ctx.fillStyle = "#f4f6fb";
    ctx.font = '700 17px "Inter", "SF Pro Display", sans-serif';
    ctx.fillText(value, x, infoY + 27);
  });

  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(60, infoY + 76);
  ctx.lineTo(840, infoY + 76);
  ctx.stroke();
  ctx.setLineDash([]);

  const seatsY = infoY + 124;
  ctx.fillStyle = "#a78bfa";
  ctx.font = '700 12px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("SEATS", 60, seatsY);
  ctx.fillStyle = "#ffffff";
  ctx.font = '800 27px "Inter", "SF Pro Display", sans-serif';
  wrapCanvasText(ctx, booking.seats.join("  ·  "), 60, seatsY + 38, 780, 35, 3);

  const stubY = 774;
  ctx.strokeStyle = "rgba(196, 181, 253, 0.28)";
  ctx.setLineDash([9, 10]);
  ctx.beginPath();
  ctx.moveTo(60, stubY);
  ctx.lineTo(840, stubY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#7e879a";
  ctx.font = '700 10px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("BOOKING ID", 60, stubY + 58);
  ctx.fillStyle = "#f4f6fb";
  ctx.font = '800 24px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText(booking.id, 60, stubY + 90);

  ctx.fillStyle = "#7e879a";
  ctx.font = '700 10px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("TOTAL PAID", 60, stubY + 146);
  ctx.fillStyle = "#c4b5fd";
  ctx.font = '800 36px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText(formatMoney(booking.total), 60, stubY + 184);

  ctx.fillStyle = "#7e879a";
  ctx.font = '700 10px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText("PAYMENT", 60, stubY + 232);
  ctx.fillStyle = "#d7dbe5";
  ctx.font = '500 15px "Inter", "SF Pro Display", sans-serif';
  ctx.fillText(booking.method, 60, stubY + 257);

  drawTicketQr(ctx, [
    "CINEVERSE",
    `Booking:${booking.id}`,
    `Movie:${booking.movie}`,
    `Date:${booking.dateLabel}`,
    `Time:${booking.time}`,
    `Language:${languageLabel(booking.language)}`,
    `Screen:${booking.screen}`,
    `Seats:${booking.seats.join(",")}`,
    `Total:INR ${booking.total}`
  ].join("|"), 574, stubY + 44, 242);

  ctx.fillStyle = "#8b93a7";
  ctx.font = '600 10px "Inter", "SF Pro Display", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("SCAN AT ENTRY", 695, stubY + 306);
  ctx.fillText(booking.id, 695, stubY + 323);
  ctx.textAlign = "left";

  ctx.fillStyle = "rgba(196, 181, 253, 0.14)";
  roundedRect(ctx, 60, 1180, 780, 52, 14);
  ctx.fill();
  ctx.fillStyle = "#b9a8e8";
  ctx.font = '500 12px "Inter", "SF Pro Display", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("Demo booking · not valid for entry · bring this ticket to the Cineverse desk", 450, 1212);
  ctx.textAlign = "left";

  return canvas;
}

function downloadTicket() {
  if (!lastBooking) {
    showNotice("No ticket is ready yet. Complete a booking first.", "error");
    return;
  }

  const canvas = buildTicketCanvas(lastBooking);
  if (!canvas) {
    showNotice("This browser couldn't create the ticket image.", "error");
    return;
  }

  const filename = `Cineverse-${lastBooking.id}.png`;
  const triggerDownload = (url) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
  };

  triggerDownload(canvas.toDataURL("image/png"));

  downloadTicketBtn.classList.add("is-downloaded");
  downloadTicketLabel.textContent = "Ticket downloaded";
  setTimeout(() => {
    downloadTicketBtn.classList.remove("is-downloaded");
    downloadTicketLabel.textContent = "Download ticket";
  }, 2600);
}

function clearPaymentError() {
  paymentError.hidden = true;
  paymentError.textContent = "";
  for (const field of [cardNumber, cardName, cardExpiry, cardCvv]) {
    field.removeAttribute("aria-invalid");
  }
}

function setPaymentError(message, field) {
  paymentError.textContent = message;
  paymentError.hidden = false;
  for (const input of [cardNumber, cardName, cardExpiry, cardCvv]) {
    input.removeAttribute("aria-invalid");
  }
  if (field) {
    field.setAttribute("aria-invalid", "true");
    field.focus();
    if (typeof field.select === "function") field.select();
  }
}

function passesLuhn(digits) {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function validateCardPayment() {
  const digits = cardNumber.value.replace(/\D/g, "");
  if (digits.length !== 16) {
    return { message: "Enter a 16-digit card number.", field: cardNumber };
  }
  if (!passesLuhn(digits)) {
    return { message: "That card number doesn't look right. Try the demo card 4242 4242 4242 4242.", field: cardNumber };
  }
  if (cardName.value.trim().length < 2) {
    return { message: "Enter the name printed on the card.", field: cardName };
  }

  const expiryMatch = /^(\d{2})\/(\d{2})$/.exec(cardExpiry.value.trim());
  if (!expiryMatch) {
    return { message: "Enter the expiry date as MM/YY.", field: cardExpiry };
  }
  const month = Number(expiryMatch[1]);
  const year = 2000 + Number(expiryMatch[2]);
  if (month < 1 || month > 12) {
    return { message: "Expiry month must be between 01 and 12.", field: cardExpiry };
  }
  if (new Date(year, month, 1) <= new Date()) {
    return { message: "That card has expired. Use a future expiry date.", field: cardExpiry };
  }

  const cvv = cardCvv.value.replace(/\D/g, "");
  if (cvv.length < 3 || cvv.length > 4) {
    return { message: "Enter the 3 or 4 digit CVV from the back of the card.", field: cardCvv };
  }

  return null;
}

function processPayment() {
  if (paymentState !== "idle" || selected.size === 0) return;

  const activeTab = paymentModal.querySelector('.tab[aria-selected="true"]');
  const method = activeTab ? activeTab.dataset.tab : "upi";

  if (method === "card") {
    const issue = validateCardPayment();
    if (issue) {
      setPaymentError(issue.message, issue.field);
      return;
    }
  }

  clearPaymentError();
  paymentState = "processing";
  const cardDigits = cardNumber.value.replace(/\D/g, "");
  const methodLabel = method === "upi"
    ? "UPI · QR"
    : cardDigits.length >= 4
      ? `Card •••• ${cardDigits.slice(-4)}`
      : "Card";

  modalPayBtn.disabled = true;
  modalPayBtn.innerHTML = method === "upi"
    ? '<span class="spinner" aria-hidden="true"></span> Waiting for payment…'
    : '<span class="spinner" aria-hidden="true"></span> Contacting bank…';
  for (const tab of paymentModal.querySelectorAll(".tab")) tab.disabled = true;

  if (method === "upi") {
    qrOverlay.hidden = false;
    qrOverlayTitle.textContent = "Waiting for payment…";
    qrOverlaySub.textContent = "Scan the QR with your UPI app";
    qrFrame.classList.add("is-verifying");
    setTimeout(() => {
      if (paymentState !== "processing") return;
      qrOverlayTitle.textContent = "Verifying payment…";
      qrOverlaySub.textContent = "Payment request received";
    }, 900);
  }

  const movie = getActiveMovie();
  const paidSeats = sortedSeats();
  const paidTotal = paidSeats.length * movie.price;
  const paymentMovieId = activeMovieId;
  const paymentLanguage = activeLanguage;
  const paymentDate = activeDate;
  const dateInfo = showDates.find((item) => item.key === paymentDate);
  const showLabel = dateInfo ? dateInfo.full : "";

  setTimeout(() => {
    if (paymentState !== "processing") return;

    if (!bookings[paymentMovieId]) bookings[paymentMovieId] = {};
    if (!bookings[paymentMovieId][paymentLanguage]) bookings[paymentMovieId][paymentLanguage] = {};
    const merged = new Set(bookings[paymentMovieId][paymentLanguage][paymentDate] || []);
    for (const id of paidSeats) merged.add(id);
    bookings[paymentMovieId][paymentLanguage][paymentDate] = [...merged];
    writeBookings();

    selected.clear();
    suggested.clear();

    if (
      paymentMovieId === activeMovieId &&
      paymentLanguage === activeLanguage &&
      paymentDate === activeDate
    ) {
      renderSeats();
      updateUI();
    }

    paymentState = "success";
    lastBooking = {
      id: createBookingId(),
      movie: movie.title,
      movieId: paymentMovieId,
      language: paymentLanguage,
      date: paymentDate,
      dateLabel: showLabel,
      time: movie.time,
      screen: movie.screen,
      seats: [...paidSeats],
      total: paidTotal,
      method: methodLabel
    };
    renderSuccess(lastBooking);

  }, 2000);
}

function moveSeatCursor(x, y) {
  seatCursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  seatCursor.classList.toggle("flip-label", x > window.innerWidth - 150);
}

function hideSeatCursor() {
  seatCursor.classList.remove("is-visible");
}

function updateSeatCursor(seat, x, y) {
  const booked = seat.classList.contains("booked");
  const isSelected = seat.classList.contains("selected");
  moveSeatCursor(x, y);
  seatCursor.classList.toggle("is-booked", booked);
  seatCursor.classList.toggle("is-selected", isSelected);
  seatCursorEmoji.textContent = booked ? "🚫" : isSelected ? "🎟️" : "🍿";
  seatCursorLabel.textContent = booked
    ? `${seat.dataset.seat} · booked`
    : isSelected
      ? `${seat.dataset.seat} · click to remove`
      : `${seat.dataset.seat} · ${formatMoney(getActiveMovie().price)}`;
  seatCursorLabel.classList.remove("is-hidden");
  seatCursor.classList.add("is-visible");
}

function handleSeatCursorMove(event) {
  if (!finePointer || event.pointerType === "touch") return;
  const pointed = document.elementFromPoint(event.clientX, event.clientY);
  const seat = pointed ? pointed.closest(".seat") : null;
  if (!seat || !seatMap.contains(seat)) {
    hideSeatCursor();
    return;
  }
  updateSeatCursor(seat, event.clientX, event.clientY);
}

function pulseSeatCursor() {
  if (!finePointer) return;
  seatCursor.classList.add("is-clicking");
  setTimeout(() => seatCursor.classList.remove("is-clicking"), 260);
}

function spawnSeatBurst(point, selecting) {
  if (reduceMotion) return;
  const ring = document.createElement("span");
  ring.className = `fx-ring${selecting ? "" : " remove"}`;
  ring.style.left = `${point.x}px`;
  ring.style.top = `${point.y}px`;
  fxLayer.append(ring);
  setTimeout(() => ring.remove(), 650);

  const emojis = selecting ? ["🍿", "✨", "🎟️", "⭐"] : ["💨", "✨", "👋"];
  const count = 7 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i += 1) {
    const particle = document.createElement("span");
    const angle = Math.random() * Math.PI * 2;
    const distance = 26 + Math.random() * 54;
    particle.className = "fx-particle";
    particle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    particle.style.left = `${point.x}px`;
    particle.style.top = `${point.y}px`;
    particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * distance - 12}px`);
    particle.style.setProperty("--rot", `${(Math.random() * 2 - 1) * 120}deg`);
    particle.style.setProperty("--scale", `${0.85 + Math.random() * 0.5}`);
    particle.style.setProperty("--size", `${12 + Math.random() * 12}px`);
    particle.style.animationDelay = `${i * 14}ms`;
    fxLayer.append(particle);
    setTimeout(() => particle.remove(), 950);
  }
}

function updateScrollProgress() {
  const progress = pageScrollHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / pageScrollHeight)) : 0;
  scrollProgress.style.transform = `scaleX(${progress})`;
  scrollProgress.classList.toggle("is-active", window.scrollY > 8);
}

function measureScrollProgress() {
  pageScrollHeight = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  updateScrollProgress();
}

function handleMovieCardPointer(event) {
  if (event.pointerType === "touch") return;
  const card = event.target.closest(".movie-card");
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  card.style.setProperty("--my", `${event.clientY - rect.top}px`);
}

function bindEvents() {
  if (finePointer) document.body.classList.add("has-seat-cursor");

  movieCards.addEventListener("pointermove", handleMovieCardPointer);
  resetDemoBtn.addEventListener("click", resetDemo);

  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  window.addEventListener("resize", measureScrollProgress, { passive: true });
  window.addEventListener("load", measureScrollProgress);

  movieCards.addEventListener("click", (event) => {
    const card = event.target.closest(".movie-card");
    if (!card) return;
    setActiveMovie(card.dataset.movie);
  });

  languageOptions.addEventListener("click", (event) => {
    const button = event.target.closest(".language-pill");
    if (!button) return;
    setActiveLanguage(button.dataset.language);
  });

  dateStrip.addEventListener("click", (event) => {
    const button = event.target.closest(".date-pill");
    if (!button) return;
    setActiveDate(button.dataset.date);
  });

  seatMap.addEventListener("click", (event) => {
    const seat = event.target.closest(".seat");
    if (!seat || seat.disabled) return;
    const willSelect = !selected.has(seat.dataset.seat);
    const rect = seat.getBoundingClientRect();
    const hasPointer = event.detail > 0 && (event.clientX !== 0 || event.clientY !== 0);
    const point = hasPointer
      ? { x: event.clientX, y: event.clientY }
      : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };

    toggleSeat(seat.dataset.seat);
    spawnSeatBurst(point, willSelect);

    if (finePointer && hasPointer) {
      updateSeatCursor(seat, point.x, point.y);
      pulseSeatCursor();
    }
  });

  seatMap.addEventListener("keydown", handleSeatKeydown);
  seatMap.addEventListener("focusin", (event) => {
    const seat = event.target.closest(".seat");
    if (seat && !seat.disabled) setSeatTabStop(seat);
  });
  seatMap.addEventListener("pointermove", handleSeatCursorMove);
  seatMap.addEventListener("pointerleave", hideSeatCursor);
  seatMap.addEventListener("pointercancel", hideSeatCursor);
  window.addEventListener("scroll", hideSeatCursor, { passive: true });
  window.addEventListener("blur", hideSeatCursor);

  selectedChips.addEventListener("click", (event) => {
    if (!event.target.closest(".chips-clear")) return;
    clearSelection();
    hideNotice();
  });

  finderForm.addEventListener("submit", handleFind);

  groupInput.addEventListener("input", hideNotice);

  payBtn.addEventListener("click", openModal);

  paymentModal.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) closeModal();
  });

  modalPayBtn.addEventListener("click", processPayment);
  downloadTicketBtn.addEventListener("click", downloadTicket);
  doneBtn.addEventListener("click", closeModal);

  const tabList = paymentModal.querySelector(".tabs");
  tabList.addEventListener("click", (event) => {
    const tab = event.target.closest(".tab");
    if (!tab) return;
    activateTab(tab.dataset.tab);
  });

  tabList.addEventListener("keydown", (event) => {
    const tabs = [...tabList.querySelectorAll(".tab")];
    const current = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    if (current === -1) return;
    let next = current;

    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;

    event.preventDefault();
    activateTab(tabs[next].dataset.tab, true);
  });

  paymentModal.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusables = [...paymentModal.querySelectorAll("button:not([disabled]), input:not([disabled])")]
      .filter((element) => element.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && paymentModal.classList.contains("open")) {
      closeModal();
    }
  });

  for (const input of [cardNumber, cardName, cardExpiry, cardCvv]) {
    input.addEventListener("input", clearPaymentError);
  }

  cardNumber.addEventListener("input", () => {
    const digits = cardNumber.value.replace(/\D/g, "").slice(0, 16);
    cardNumber.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  });

  cardExpiry.addEventListener("input", () => {
    const digits = cardExpiry.value.replace(/\D/g, "").slice(0, 4);
    cardExpiry.value = digits.length > 2
      ? `${digits.slice(0, 2)}/${digits.slice(2)}`
      : digits;
  });

  cardCvv.addEventListener("input", () => {
    cardCvv.value = cardCvv.value.replace(/\D/g, "").slice(0, 4);
  });

  paymentView.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || paymentState !== "idle") return;
    if (event.target === cardNumber || event.target === cardName || event.target === cardExpiry || event.target === cardCvv) {
      event.preventDefault();
      processPayment();
    }
  });
}

function init() {
  const loaded = readBookings();
  bookings = loaded.data;
  buildDates();
  activeDate = showDates[0].key;
  ensureDateBooked(activeMovieId, activeLanguage, activeDate);
  renderMovieCards();
  renderLanguageOptions();
  renderDates();
  renderSeats();
  updateUI();
  bindEvents();
  measureScrollProgress();

  if (loaded.recovered) {
    showNotice("Some saved bookings couldn't be read, so those entries were reset safely.", "info");
  } else if (availableCount() === 0) {
    showNotice("House full — every seat is booked for this show. Try another date.", "error");
  }
}

init();
