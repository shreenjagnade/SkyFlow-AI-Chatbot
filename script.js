const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const chatMessages = $("#chatMessages");
let bookings = [];
let lastIntent = "greeting";
let toastTimer;

const sampleFlights = [
  {id:"SF101", airline:"SkyFlow Air", code:"SF 101", from:"Mumbai", to:"Delhi", depart:"08:15", arrive:"10:25", duration:"2h 10m", price:4299, status:"On time"},
  {id:"AI202", airline:"Aero India", code:"AI 202", from:"Mumbai", to:"Delhi", depart:"11:40", arrive:"13:50", duration:"2h 10m", price:4799, status:"On time"},
  {id:"WF308", airline:"WingsFly", code:"WF 308", from:"Mumbai", to:"Delhi", depart:"16:20", arrive:"18:35", duration:"2h 15m", price:3899, status:"Delayed by 20 min"},
  {id:"SF410", airline:"SkyFlow Air", code:"SF 410", from:"Mumbai", to:"Delhi", depart:"20:05", arrive:"22:15", duration:"2h 10m", price:5199, status:"On time"},
  {id:"SF121", airline:"SkyFlow Air", code:"SF 121", from:"Delhi", to:"Bengaluru", depart:"09:00", arrive:"11:50", duration:"2h 50m", price:5599, status:"On time"},
  {id:"AI245", airline:"Aero India", code:"AI 245", from:"Delhi", to:"Mumbai", depart:"14:10", arrive:"16:20", duration:"2h 10m", price:4499, status:"On time"},
  {id:"WF551", airline:"WingsFly", code:"WF 551", from:"Pune", to:"Bengaluru", depart:"07:35", arrive:"09:10", duration:"1h 35m", price:3299, status:"On time"},
  {id:"SF612", airline:"SkyFlow Air", code:"SF 612", from:"Hyderabad", to:"Mumbai", depart:"18:00", arrive:"19:30", duration:"1h 30m", price:3599, status:"On time"}
];
const cities = ["Mumbai","Delhi","Bengaluru","Hyderabad","Pune","Chennai","Kolkata","Goa","Jaipur","Ahmedabad"];
const intents = [
  {name:"book_flight", words:["book a flight","book flight","find flight","find flights","search flight","search flights","flight from","tickets from","ticket from","want to fly","cheap flight","under ₹","under rs","under rupees"]},
  {name:"flight_status", words:["flight status","is my flight","delayed","delay","status for","status of","departure time","arrival time"]},
  {name:"baggage_info", words:["baggage","luggage","suitcase","cabin bag","check-in bag","weight limit","extra bag"]},
  {name:"cancel_booking", words:["cancel","cancellation","cancel my","refund","money back"]},
  {name:"change_booking", words:["change my flight","reschedule","change booking","modify booking","change ticket"]},
  {name:"check_in", words:["check in","check-in","boarding pass","web check","seat selection"]},
  {name:"greeting", words:["hello","hi","hey","good morning","good afternoon","good evening","namaste"]},
  {name:"human_agent", words:["human","agent","real person","customer care","talk to someone","representative"]},
  {name:"fare_info", words:["price","fare","cost","cheap","cheapest","budget","offer","discount"]},
  {name:"help", words:["help","what can you do","services","options"]}
];

function detectIntent(text) {
  const t = text.toLowerCase();
  let best = {name:"fallback", score:0};
  for (const intent of intents) {
    let score = 0;
    for (const word of intent.words) if (t.includes(word)) score += word.includes(" ") ? 2 : 1;
    if (score > best.score) best = {name:intent.name, score};
  }
  const confidence = best.score === 0 ? 54 : Math.min(98, 72 + best.score * 7);
  return {intent:best.name, confidence};
}
function extractEntities(text) {
  const found = [];
  const lower = text.toLowerCase();
  const foundCities = cities.filter(c => new RegExp("\\b"+c.toLowerCase()+"\\b","i").test(text));
  if (foundCities.length) found.push("Cities: " + foundCities.join(" → "));
  const money = text.match(/(?:₹|rs\.?\s?|rupees?\s*)([\d,]+)/i) || text.match(/under\s+([\d,]+)/i);
  if (money) found.push("Budget: ₹" + money[1]);
  const flight = text.match(/\b[A-Z]{1,3}\s?\d{2,4}\b/i);
  if (flight) found.push("Flight: " + flight[0].toUpperCase());
  const date = text.match(/\b(today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i) || text.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/);
  if (date) found.push("Date: " + date[0]);
  const people = text.match(/\b(\d+)\s*(passengers?|people|adults?|tickets?)\b/i);
  if (people) found.push("Passengers: " + people[1]);
  return found;
}
function sentiment(text) {
  const t = text.toLowerCase();
  if (["angry","terrible","worst","upset","frustrated","bad","complaint","annoyed","hate"].some(w=>t.includes(w))) return "Needs empathy";
  if (["thank","great","good","awesome","happy","love","excellent"].some(w=>t.includes(w))) return "Positive";
  return "Neutral";
}
function updateNlp(text, result) {
  $("#intentValue").textContent = result.intent;
  $("#confidenceValue").textContent = result.confidence + "%";
  $("#entitiesValue").textContent = extractEntities(text).join(" · ") || "None detected";
  $("#sentimentValue").textContent = sentiment(text);
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function addMessage(text, who="bot", html=false) {
  const wrap = document.createElement("div");
  wrap.className = "message " + (who==="user" ? "user-message" : "bot-message");
  const safe = html ? text : escapeHtml(text).replace(/\n/g,"<br>");
  wrap.innerHTML = `<div class="message-avatar">${who==="user"?"SJ":"✦"}</div><div class="message-body"><div class="message-name">${who==="user"?"You":"SkyFlow AI"} <span>JUST NOW</span></div><div class="bubble">${safe}</div><div class="message-time">${who==="user"?"Message sent":"SkyFlow · Travel support"}</div></div>`;
  chatMessages.appendChild(wrap);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return wrap;
}
function money(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
function findRoute(text) {
  const hits = cities.filter(c => new RegExp("\\b"+c+"\\b","i").test(text));
  return hits.length >= 2 ? {from:hits[0],to:hits[1]} : null;
}
function findBudget(text) {
  const m = text.match(/(?:₹|rs\.?\s?|rupees?\s*)([\d,]+)/i) || text.match(/under\s+([\d,]+)/i) || text.match(/budget(?:\s+of)?\s+([\d,]+)/i);
  return m ? Number(m[1].replace(/,/g,"")) : null;
}
function flightCards(flights) {
  if (!flights.length) return `<p>Sorry, I couldn't find a matching sample flight for that route. Try Mumbai to Delhi, Delhi to Bengaluru, Pune to Bengaluru, or Hyderabad to Mumbai.</p>`;
  return `<div class="flight-inline">${flights.map(f=>`<div class="mini-flight"><div><strong>${f.code} · ${escapeHtml(f.airline)}</strong><small>${f.from} ${f.depart} → ${f.to} ${f.arrive} · ${f.duration}</small></div><div style="text-align:right"><strong>${money(f.price)}</strong><br><button data-book="${f.id}">Select flight</button></div></div>`).join("")}</div><p style="font-size:10px;color:#999;margin-top:8px">Sample fares only · no real ticket will be issued.</p>`;
}
function responseFor(text, result) {
  const t = text.toLowerCase();
  if (result.intent === "greeting") return "Hello! 👋 Welcome to SkyFlow AI. I can help you find flights, check a sample flight status, answer baggage questions, or explain cancellations and refunds. Try: “Find flights from Mumbai to Delhi under 5000.”";
  if (result.intent === "book_flight" || result.intent === "fare_info") {
    const route = findRoute(text), budget = findBudget(text);
    if (!route) return "Absolutely! ✈️ I can help you find a flight. Which city are you travelling from, and where would you like to go? For example: “Mumbai to Delhi under 5000.”";
    let matches = sampleFlights.filter(f=>f.from.toLowerCase()===route.from.toLowerCase() && f.to.toLowerCase()===route.to.toLowerCase());
    if (!matches.length) matches = sampleFlights.filter(f=>f.from.toLowerCase()===route.to.toLowerCase() && f.to.toLowerCase()===route.from.toLowerCase());
    if (budget) matches = matches.filter(f=>f.price<=budget);
    return `I understood your request: <b>${route.from} → ${route.to}</b>${budget?` with a budget of <b>${money(budget)}</b>`:""}. Here are your matching sample flights:` + flightCards(matches.sort((a,b)=>a.price-b.price));
  }
  if (result.intent === "flight_status") {
    const code = text.match(/\b[A-Z]{1,3}\s?\d{2,4}\b/i);
    const flight = code ? sampleFlights.find(f=>f.id.toLowerCase()===code[0].replace(/\s/g,"").toLowerCase() || f.code.replace(/\s/g,"").toLowerCase()===code[0].replace(/\s/g,"").toLowerCase()) : null;
    if (!flight) return "I can check the status in our sample dataset. Please share a flight number, such as <b>AI202</b> or <b>SF101</b>. Note: this is demo status data, not live airline information.";
    return `Here is the sample status for <b>${flight.code}</b>:<br><br>✈️ <b>${flight.from} → ${flight.to}</b><br>Departure: ${flight.depart} · Arrival: ${flight.arrive}<br>Status: <b style="color:${flight.status==="On time"?"#21966f":"#c47c30"}">${flight.status}</b><br><br>This is simulated project data, not a live airport feed.`;
  }
  if (result.intent === "baggage_info") return "🧳 <b>Baggage support</b><br><br>• Cabin baggage: a common demo allowance is up to 7 kg.<br>• Check-in baggage: use 15 kg as the sample domestic allowance in this demo.<br>• Extra baggage: charges depend on the airline and ticket.<br><br>These are illustrative values for the college project. Always check the operating airline’s official policy before travelling.";
  if (result.intent === "cancel_booking") return "I can guide you through cancellation. First, open <b>My bookings</b> and choose a demo booking to cancel. Refund eligibility usually depends on fare rules, airline policy and cancellation time. This project simulates cancellation; it does not contact a real airline or process a real refund.";
  if (result.intent === "change_booking") return "I can help with a flight change. Please open <b>My bookings</b> to review your demo reservations. In a real system, the airline would validate your booking, seat availability and any fare difference before confirming a change.";
  if (result.intent === "check_in") return "🛫 <b>Online check-in guide</b><br><br>1. Open the airline’s official website or app.<br>2. Enter your booking reference and passenger details.<br>3. Choose a seat if available.<br>4. Download your boarding pass.<br><br>This demo does not generate a valid boarding pass or check you in.";
  if (result.intent === "human_agent") return "I understand you may want extra help. This student demo does not have a live agent connection, but I can answer common travel questions. For a real booking, contact the airline through its official website or customer-care channel.";
  if (result.intent === "help") return "Here’s what I can do:<br>✈️ <b>Find flights</b> — “Mumbai to Delhi under 5000”<br>◷ <b>Flight status</b> — “Check AI202”<br>🧳 <b>Baggage</b> — “What is the baggage allowance?”<br>↺ <b>Cancellation</b> — “How do I cancel my booking?”<br>☑ <b>Check-in</b> — “How do I get a boarding pass?”";
  if (result.intent === "fallback") return "I want to help with that. I’m best at flight search, flight status, baggage, cancellation, refunds and check-in. Could you try asking in another way? You can also type <b>help</b> to see example questions.";
  return "I can help with that travel question. Type <b>help</b> to see the supported services.";
}
function showToast(message) {
  const toast = $("#toast"); toast.textContent=message; toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);
}
function sendMessage(text) {
  text = text.trim(); if (!text) return;
  addMessage(text,"user");
  $("#userInput").value = "";
  const result = detectIntent(text); lastIntent=result.intent; updateNlp(text,result);
  const typing = document.createElement("div"); typing.className="message bot-message"; typing.innerHTML='<div class="message-avatar">✦</div><div class="message-body"><div class="bubble typing"><i></i><i></i><i></i></div></div>';
  chatMessages.appendChild(typing); chatMessages.scrollTop=chatMessages.scrollHeight;
  setTimeout(()=>{typing.remove();addMessage(responseFor(text,result),"bot",true);},420);
}
function bookFlight(id) {
  const flight = sampleFlights.find(f=>f.id===id); if(!flight) return;
  const booking = {...flight, bookingId:"SF"+Math.random().toString(36).slice(2,7).toUpperCase(), date:$("#travelDate").value || "Demo date", state:"Confirmed (demo)"};
  bookings.push(booking); renderBookings(); showToast("Demo booking created: "+booking.bookingId);
  addMessage(`Your demo reservation is created! 🎉<br><br><b>Booking reference:</b> ${booking.bookingId}<br><b>Flight:</b> ${flight.code} · ${flight.from} → ${flight.to}<br><b>Fare:</b> ${money(flight.price)}<br><br>This is a simulated booking only. No payment was taken and no real ticket was issued.`,"bot",true);
}
function createDemoRouteFlights(from, to) {
  // Generate clearly labelled demo schedules when a selected route is not
  // already present in the small sample dataset. These are NOT live flights.
  const fromCode = from.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase();
  const toCode = to.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase();
  const routeKey = `${fromCode}-${toCode}`;
  const hash = [...routeKey].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const basePrice = 3200 + (hash % 2600);
  const durationMinutes = 75 + (hash % 145);
  const formatTime = (minutes) =>
    `${String(Math.floor((minutes % 1440) / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const formatDuration = (minutes) =>
    `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  const idBase = `DM-${routeKey}`;

  const generated = [
    {
      id: `${idBase}-1`,
      airline: "SkyFlow Air",
      code: `SF ${700 + (hash % 200)}`,
      from, to,
      depart: formatTime(6 * 60 + (hash % 180)),
      arrive: formatTime(6 * 60 + (hash % 180) + durationMinutes),
      duration: formatDuration(durationMinutes),
      price: basePrice,
      status: "Sample schedule"
    },
    {
      id: `${idBase}-2`,
      airline: "Aero India",
      code: `AI ${300 + (hash % 600)}`,
      from, to,
      depart: formatTime(13 * 60 + (hash % 180)),
      arrive: formatTime(13 * 60 + (hash % 180) + durationMinutes + 15),
      duration: formatDuration(durationMinutes + 15),
      price: basePrice + 650,
      status: "Sample schedule"
    }
  ];

  // Keep generated options in the in-memory demo dataset so Select Flight
  // and the booking preview can find the selected flight.
  generated.forEach(flight => {
    if (!sampleFlights.some(existing => existing.id === flight.id)) {
      sampleFlights.push(flight);
    }
  });
  return generated;
}

function renderFlights(from, to, budget=null) {
  const normalizedFrom = from.trim().toLowerCase();
  const normalizedTo = to.trim().toLowerCase();

  let flights = sampleFlights.filter(
    f => f.from.toLowerCase() === normalizedFrom &&
         f.to.toLowerCase() === normalizedTo
  );

  // If the chosen direction is not in the original examples, create
  // illustrative demo options for that exact direction (not the reverse).
  if (!flights.length) {
    flights = createDemoRouteFlights(from, to);
  }

  if (budget) flights = flights.filter(f => f.price <= budget);

  const selectedDate = $("#travelDate").value;
  const dateLabel = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric"
      })
    : "selected date";

  $("#flightCount").textContent =
    flights.length + " option" + (flights.length === 1 ? "" : "s");

  $("#flightResults").innerHTML = flights.length
    ? `<p class="flight-search-note" style="font-size:12px;color:var(--muted);margin:0 0 12px">Showing illustrative sample schedules for <strong>${from} → ${to}</strong> on <strong>${dateLabel}</strong>. These are demo flights, not live airline availability.</p>` +
      flights.map(f => `<article class="flight-card">
        <div class="airline-name">
          <div class="airline-logo">✈</div>
          <div><strong>${f.airline}</strong><small>${f.code} · Economy</small></div>
        </div>
        <div class="flight-times">
          <div class="time-block"><strong>${f.depart}</strong><small>${f.from}</small></div>
          <div class="route-line">${f.duration}<div class="line"></div><span>Non-stop · Demo</span></div>
          <div class="time-block"><strong>${f.arrive}</strong><small>${f.to}</small></div>
        </div>
        <div class="flight-price"><strong>${money(f.price)}</strong><small>per passenger · demo fare</small></div>
        <button class="book-btn" data-book="${f.id}">Select flight ↗</button>
      </article>`).join("")
    : `<div class="empty-state">No sample flights match this search. Try increasing your budget.</div>`;
}
function renderBookings() {
  const el=$("#bookingList");
  if(!bookings.length){el.innerHTML='<div class="empty-state"><div style="font-size:28px;margin-bottom:12px">✈</div><strong>No bookings yet</strong><p style="font-size:12px">Search for a flight and select one to create a demo reservation.</p><button class="primary-btn" style="margin-top:12px" data-view="flights">Explore flights ↗</button></div>';return;}
  el.innerHTML=bookings.map(b=>`<article class="booking-card"><div><strong>${b.from} → ${b.to}</strong><p>${b.code} · ${b.airline} · ${b.depart}–${b.arrive} · ${money(b.price)}</p><p>${b.date} · ${b.state}</p></div><span class="booking-code">${b.bookingId}</span><div class="booking-actions"><button class="ticket-preview-btn" data-ticket="${b.bookingId}">View ticket</button><button class="cancel-booking" data-cancel="${b.bookingId}">Cancel demo</button></div></article>`).join("");
}
function switchView(name) {
  $$(".view").forEach(v=>v.classList.remove("active-view"));
  const map={assistant:"assistantView",flights:"flightsView",bookings:"bookingsView"};
  $("#"+map[name]).classList.add("active-view");
  $$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  $("#topTitle").textContent={assistant:"AI Assistant",flights:"Explore flights",bookings:"My bookings"}[name];
  if(name==="bookings")renderBookings();
}
document.addEventListener("click",e=>{
  const prompt=e.target.closest("[data-prompt]"); if(prompt){switchView("assistant");sendMessage(prompt.dataset.prompt);return;}
  const book=e.target.closest("[data-book]");if(book){bookFlight(book.dataset.book);return;}
  const nav=e.target.closest("[data-view]");if(nav){switchView(nav.dataset.view);return;}
  const ticket=e.target.closest("[data-ticket]");if(ticket){openTicketPreview(ticket.dataset.ticket);return;}
  const feedback=e.target.closest("[data-open-feedback]");if(feedback){openFeedbackModal();return;}
  const cancel=e.target.closest("[data-cancel]");if(cancel){bookings=bookings.filter(b=>b.bookingId!==cancel.dataset.cancel);renderBookings();showToast("Demo booking cancelled.");}
});
$("#chatForm").addEventListener("submit",e=>{e.preventDefault();sendMessage($("#userInput").value);});
$("#clearChat").addEventListener("click",()=>{chatMessages.innerHTML="";addMessage("Conversation cleared. 👋 How can I help with your travel today?");$("#intentValue").textContent="greeting";$("#confidenceValue").textContent="98%";$("#entitiesValue").textContent="None yet";$("#sentimentValue").textContent="Positive";});
$("#swapCities").addEventListener("click",()=>{const a=$("#fromCity"),b=$("#toCity"),v=a.value;a.value=b.value;b.value=v;});
$("#searchFlights").addEventListener("click",()=>{
  const from=$("#fromCity").value.trim(), to=$("#toCity").value.trim();
  const travelDate=$("#travelDate").value;
  if(!from || !to){showToast("Please select both departure and destination cities.");return;}
  if(from===to){showToast("Choose two different cities.");return;}
  if(!travelDate){showToast("Please select your travel date.");return;}
  renderFlights(from,to);
});
$("#voiceBtn").addEventListener("click",()=>{
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){showToast("Voice input is not supported in this browser. Try Chrome.");return;}
  const rec=new SpeechRecognition();rec.lang="en-IN";rec.interimResults=false;rec.maxAlternatives=1;
  $("#voiceBtn").textContent="●";showToast("Listening… speak your request.");
  rec.onresult=e=>{$("#userInput").value=e.results[0][0].transcript;sendMessage($("#userInput").value);};
  rec.onerror=()=>showToast("Could not hear clearly. Please try again.");
  rec.onend=()=>$("#voiceBtn").textContent="♩";rec.start();
});
const today=new Date();$("#travelDate").value=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
renderFlights("Mumbai","Delhi");renderBookings();


/* ================= SKYFLOW AI: TICKET PREVIEW + CUSTOMER FEEDBACK ================= */
function featureEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}
function ensureFeatureModal() {
  if ($("#skyflowFeatureModal")) return;
  const modal = document.createElement("div");
  modal.id = "skyflowFeatureModal";
  modal.className = "sf-modal";
  modal.setAttribute("aria-hidden", "true");
  modal.innerHTML = `
    <div class="sf-modal-backdrop" data-close-feature></div>
    <section class="sf-modal-card" role="dialog" aria-modal="true" aria-labelledby="sfModalTitle">
      <button class="sf-modal-close" type="button" aria-label="Close" data-close-feature>×</button>
      <div id="sfModalContent"></div>
    </section>`;
  document.body.appendChild(modal);
  modal.addEventListener("click", e => {
    if (e.target.closest("[data-close-feature]")) closeFeatureModal();
  });
}
function openFeatureModal(content) {
  ensureFeatureModal();
  $("#sfModalContent").innerHTML = content;
  $("#skyflowFeatureModal").classList.add("is-open");
  $("#skyflowFeatureModal").setAttribute("aria-hidden", "false");
  document.body.classList.add("sf-modal-open");
}
function closeFeatureModal() {
  const modal = $("#skyflowFeatureModal");
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("sf-modal-open");
}
function openTicketPreview(bookingId) {
  const b = bookings.find(item => item.bookingId === bookingId);
  if (!b) { showToast("This demo booking is no longer available."); return; }
  const travelDate = b.date === "Demo date" ? "Demo date" : new Date(b.date + "T00:00:00").toLocaleDateString("en-IN", {day:"2-digit",month:"short",year:"numeric"});
  const seatNumber = `${12 + (bookingId.charCodeAt(2) % 8)}A`;
  openFeatureModal(`
    <div class="ticket-modal-heading">
      <span class="sf-eyebrow">SKYFLOW AIR · DIGITAL TICKET</span>
      <h2 id="sfModalTitle">Your flight ticket</h2>
      <p>Preview your sample reservation details below.</p>
    </div>
    <label class="sf-field-label" for="ticketPassengerName">Passenger name</label>
    <input class="sf-text-input" id="ticketPassengerName" maxlength="50" placeholder="Enter passenger name" value="Demo Passenger">
    <article class="sf-ticket" id="printableTicket">
      <div class="sf-ticket-top">
        <div><span class="sf-ticket-brand">✈ SKYFLOW AIR</span><small>BOARDING PASS · DEMO</small></div>
        <span class="sf-ticket-status">CONFIRMED (DEMO)</span>
      </div>
      <div class="sf-ticket-route">
        <div><small>FROM</small><strong>${featureEscape(b.from)}</strong><span>${featureEscape(b.depart)}</span></div>
        <div class="sf-ticket-plane">✈<small>${featureEscape(b.code)}</small></div>
        <div class="sf-ticket-destination"><small>TO</small><strong>${featureEscape(b.to)}</strong><span>${featureEscape(b.arrive)}</span></div>
      </div>
      <div class="sf-ticket-divider"></div>
      <div class="sf-ticket-details">
        <div><small>PASSENGER</small><strong id="ticketPassengerDisplay">Demo Passenger</strong></div>
        <div><small>DATE</small><strong>${featureEscape(travelDate)}</strong></div>
        <div><small>BOOKING REF.</small><strong>${featureEscape(b.bookingId)}</strong></div>
        <div><small>SEAT</small><strong>${seatNumber}</strong></div>
        <div><small>GATE</small><strong>A12</strong></div>
        <div><small>FARE</small><strong>${money(b.price)}</strong></div>
      </div>
      <div class="sf-ticket-bottom"><span>Sample ticket for college project demonstration</span><span>NOT VALID FOR TRAVEL</span></div>
    </article>
    <p class="sf-demo-note">This is a simulated ticket. It is not an airline-issued boarding pass and cannot be used for travel.</p>
    <div class="sf-modal-actions">
      <button class="sf-secondary-btn" type="button" data-close-feature>Close</button>
      <button class="sf-primary-btn" type="button" id="printDemoTicket">Print ticket</button>
    </div>
  `);
  $("#ticketPassengerName").addEventListener("input", e => {
    $("#ticketPassengerDisplay").textContent = e.target.value.trim() || "Passenger";
  });
  $("#printDemoTicket").addEventListener("click", () => {
    const passenger = $("#ticketPassengerName").value.trim() || "Demo Passenger";
    $("#ticketPassengerDisplay").textContent = passenger;
    document.body.classList.add("sf-printing-ticket");
    window.print();
    document.body.classList.remove("sf-printing-ticket");
  });
}
function getSavedFeedback() {
  try { return JSON.parse(localStorage.getItem("skyflowDemoFeedback") || "[]"); }
  catch { return []; }
}
function openFeedbackModal() {
  openFeatureModal(`
    <div class="ticket-modal-heading">
      <span class="sf-eyebrow">YOUR EXPERIENCE MATTERS</span>
      <h2 id="sfModalTitle">Rate SkyFlow AI</h2>
      <p>Tell us how helpful the flight support chatbot was.</p>
    </div>
    <form id="skyflowFeedbackForm" class="sf-feedback-form">
      <div class="sf-rating-label">How would you rate your experience?</div>
      <div class="sf-stars" role="group" aria-label="Choose a rating">
        ${[1,2,3,4,5].map(n=>`<button type="button" class="sf-star" data-star="${n}" aria-label="${n} star${n>1?"s":""}" aria-pressed="false">★</button>`).join("")}
      </div>
      <p class="sf-rating-hint" id="sfRatingHint">Select a star rating</p>
      <label class="sf-field-label" for="sfFeedbackTopic">What is your feedback about?</label>
      <select class="sf-text-input" id="sfFeedbackTopic">
        <option>Chatbot response</option>
        <option>Flight search</option>
        <option>Ticket preview</option>
        <option>Website design</option>
        <option>Other</option>
      </select>
      <label class="sf-field-label" for="sfFeedbackComment">Your suggestions (optional)</label>
      <textarea class="sf-text-input sf-feedback-textarea" id="sfFeedbackComment" maxlength="500" placeholder="Share your experience or suggestion..."></textarea>
      <button class="sf-primary-btn sf-submit-feedback" type="submit">Submit feedback</button>
      <p class="sf-local-note">Demo privacy note: feedback is saved only in this browser on this device. It is not sent to a server.</p>
    </form>
  `);
  let selectedRating = 0;
  const labels = ["Poor", "Fair", "Average", "Good", "Excellent"];
  $$(".sf-star").forEach(star => {
    star.addEventListener("click", () => {
      selectedRating = Number(star.dataset.star);
      $$(".sf-star").forEach(item => {
        const active = Number(item.dataset.star) <= selectedRating;
        item.classList.toggle("selected", active);
        item.setAttribute("aria-pressed", String(Number(item.dataset.star) === selectedRating));
      });
      $("#sfRatingHint").textContent = `${selectedRating}/5 · ${labels[selectedRating-1]}`;
    });
  });
  $("#skyflowFeedbackForm").addEventListener("submit", e => {
    e.preventDefault();
    if (!selectedRating) { showToast("Please select a star rating first."); return; }
    const feedback = {
      rating: selectedRating,
      topic: $("#sfFeedbackTopic").value,
      comment: $("#sfFeedbackComment").value.trim(),
      submittedAt: new Date().toISOString()
    };
    const saved = getSavedFeedback();
    saved.push(feedback);
    try {
      localStorage.setItem("skyflowDemoFeedback", JSON.stringify(saved));
    } catch {
      showToast("Browser storage is unavailable. Feedback could not be saved.");
      return;
    }
    openFeatureModal(`
      <div class="sf-thank-you">
        <div class="sf-thank-icon">✓</div>
        <span class="sf-eyebrow">FEEDBACK RECEIVED</span>
        <h2 id="sfModalTitle">Thank you!</h2>
        <p>Your ${selectedRating}-star feedback has been saved in this browser. Your response helps demonstrate the customer-feedback feature.</p>
        <button class="sf-primary-btn" type="button" data-close-feature>Done</button>
      </div>
    `);
    showToast("Thank you for your feedback!");
  });
}
function addFeedbackEntryPoint() {
  if ($("[data-open-feedback]")) return;
  const footer = $(".footer");
  const target = footer || $(".main-area");
  if (!target) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sf-feedback-launch";
  button.dataset.openFeedback = "true";
  button.textContent = "★ Give feedback";
  if (footer) {
    button.style.marginLeft = "auto";
    footer.appendChild(button);
  } else {
    button.style.position = "fixed";
    button.style.right = "22px";
    button.style.bottom = "22px";
    button.style.zIndex = "5";
    document.body.appendChild(button);
  }
}
addFeedbackEntryPoint();
