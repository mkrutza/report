/**
 * GRANTED Weekly Output Log — Full System v3
 * Brand: #364e38 (deep green), #a9af92 (sage), #a5a85e (olive gold), #d7d7b7 (warm neutral)
 * Includes: Output Index, Activity Breakdown, Auto Data, Brand Styling
 *
 * SETUP: Add the following keys to Apps Script Project Settings > Script Properties:
 *   ANTHROPIC_API_KEY, BOSS_DOC_ID, PERSONAL_DOC_ID, SHEET_ID
 */

const ANTHROPIC_API_KEY = PropertiesService.getScriptProperties().getProperty("ANTHROPIC_API_KEY");
const BOSS_DOC_ID       = PropertiesService.getScriptProperties().getProperty("BOSS_DOC_ID");
const PERSONAL_DOC_ID   = PropertiesService.getScriptProperties().getProperty("PERSONAL_DOC_ID");
const SHEET_ID          = PropertiesService.getScriptProperties().getProperty("SHEET_ID");

const C = {
  DEEP_GREEN:   "#364e38",
  SAGE:         "#a9af92",
  OLIVE_GOLD:   "#a5a85e",
  WARM_NEUTRAL: "#d7d7b7",
  DARK_TEXT:    "#2b2b2b",
  MID_TEXT:     "#555555",
  LIGHT_TEXT:   "#888888",
  WHITE:        "#ffffff",
  ALERT:        "#8b0000",
};

const COL = {
  TIMESTAMP:   0,
  EXPLORE:     1,
  DECISIONS:   2,
  KILLED:      3,
  HIGHLIGHT:   4,
  FOCUS:       5,
  ACTIVITIES:  6,
  PRODUCTIVE:  7,
  PROGRESS:    8,
  UPLOAD:      9,
  CONFIDENCE:  10,
  INHIBITORS:  11,
  ENERGY:      12,
};

const RATING_LABELS = {
  "1": "Low confidence, uncertain direction",
  "2": "Some progress, more questions than answers",
  "3": "Solid week, moved things forward",
  "4": "High output, clear value delivered",
  "5": "Exceptional week, strong signal"
};

const ENERGY_LABELS = {
  "1": "Burnt out",
  "2": "Running low",
  "3": "Steady",
  "4": "Strong",
  "5": "On fire"
};

const ACTIVITY_TYPES = [
  "Stakeholder Meeting or Feedback",
  "Deliverable Development",
  "Technical Tasks or Admin",
  "Networking and Outreach",
  "Publication or Current Event Review",
  "Brainstorming Session (Internal)",
  "Media Creation",
  "Creative Assets and Design",
  "Branding and Marketing Research",
  "Platform Research",
  "Continuing Education",
  "Governmental Relations Research",
  "Competitor Review and Analysis",
  "Legal"
];

// ─────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────

function onFormSubmit(e) {
  if (!ANTHROPIC_API_KEY) { Logger.log("API key not set."); return; }

  const r         = e.values;
  const timestamp = new Date(r[COL.TIMESTAMP]);
  const weekOf    = getWeekRange(timestamp);

  const s1 = {
    explore:    r[COL.EXPLORE]    || "",
    decisions:  r[COL.DECISIONS]  || "",
    killed:     r[COL.KILLED]     || "",
    highlight:  r[COL.HIGHLIGHT]  || "",
    focus:      r[COL.FOCUS]      || "",
    activities: r[COL.ACTIVITIES] || "",
    productive: r[COL.PRODUCTIVE] || "",
    progress:   r[COL.PROGRESS]   || "",
  };

  const s2 = {
    confidence: r[COL.CONFIDENCE] || "",
    inhibitors: r[COL.INHIBITORS] || "",
    energy:     r[COL.ENERGY]     || "",
  };

  const bossContent     = generateBossContent(s1, s2, weekOf);
  const personalContent = generatePersonalContent(s2, weekOf);

  writeBossDoc(bossContent, s1, s2, weekOf);
  writePersonalDoc(personalContent, s2, weekOf);

  if (isFirstWeekOfMonth(timestamp)) {
    writeMonthlyTrend();
  }

  Logger.log("Weekly log complete for " + weekOf);
}

// ─────────────────────────────────────────────
// CLAUDE — Boss Doc
// ─────────────────────────────────────────────

function generateBossContent(s1, s2, weekOf) {
  const prompt = `You are writing a professional weekly report for GRANTED, a technology-enabled grant solutions company.
Written from the perspective of the Chief of Staff (Michelle) for her direct supervisor.

INSTRUCTIONS:
- Polish language and flow but DO NOT rewrite substance or add assumptions
- Keep Michelle's voice and intent intact
- Frame operational context (energy, inhibitors) professionally and constructively
- Write in clean prose paragraphs, no bullet points
- Tone: confident, strategic, professional
- GRANTED must always be written in all caps
- Never use em-dashes

SECTION 1 — Main report:
Explored/Experimented: ${s1.explore}
Decisions Made or Supported: ${s1.decisions}
Killed/Paused/Deprioritized: ${s1.killed}
Leadership Highlight: ${s1.highlight}
Focus Next Week: ${s1.focus}
Activities Conducted: ${s1.activities}
Most Productive Activity: ${s1.productive}
Progress Rating: ${s1.progress}/5

SECTION 2 — Operational context:
Overall Confidence: ${s2.confidence}/5
Inhibitors: ${s2.inhibitors}
Energy Level: ${s2.energy}/5

Return ONLY a JSON object with these exact keys, no markdown, no preamble:
{
  "summary": "2-3 sentence executive summary of the week",
  "exploration": "polished version of explore",
  "decisions": "polished version of decisions",
  "killed": "polished version of killed/paused",
  "highlight": "polished version of leadership highlight",
  "focus": "polished version of next week focus",
  "operationalContext": "professional 2-3 sentence framing of energy, confidence, and inhibitors"
}`;

  return callClaude(prompt);
}

// ─────────────────────────────────────────────
// CLAUDE — Personal Reflection
// ─────────────────────────────────────────────

function generatePersonalContent(s2, weekOf) {
  const prompt = `You are generating a private personal weekly reflection for Michelle, Chief of Staff at GRANTED.
This is for her eyes only. Be honest, warm, and direct. Do not sugarcoat but be constructive.
Never use em-dashes.

DATA:
Overall Confidence: ${s2.confidence}/5
What inhibited quality work: ${s2.inhibitors}
Energy/Stress Level: ${s2.energy}/5 (1=burnt out, 5=on fire)

Write a 3-4 sentence personal reflection that:
- Acknowledges honestly how the week felt
- Names any patterns or themes worth paying attention to
- Ends with one grounding thought or question for the week ahead

Return ONLY the reflection text, no labels, no JSON, no preamble.`;

  return callClaude(prompt);
}

// ─────────────────────────────────────────────
// CLAUDE API
// ─────────────────────────────────────────────

function callClaude(prompt) {
  const payload = {
    model: "claude-opus-4-5",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }]
  };

  const options = {
    method: "post",
    contentType: "application/json",
    headers: {
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01"
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const response = UrlFetchApp.fetch("https://api.anthropic.com/v1/messages", options);
  const data     = JSON.parse(response.getContentText());

  if (data.error) {
    Logger.log("Claude API error: " + JSON.stringify(data.error));
    return null;
  }

  return data.content[0].text;
}

// ─────────────────────────────────────────────
// BOSS DOC
// ─────────────────────────────────────────────

function writeBossDoc(claudeResponse, s1, s2, weekOf) {
  let content;
  try {
    const clean = (claudeResponse || "").replace(/```json|```/g, "").trim();
    content = JSON.parse(clean);
  } catch(e) {
    Logger.log("Could not parse Claude boss response: " + e);
    content = null;
  }

  const doc  = DocumentApp.openById(BOSS_DOC_ID);
  const body = doc.getBody();

  body.setMarginTop(72);
  body.setMarginBottom(72);
  body.setMarginLeft(72);
  body.setMarginRight(72);

  // ── Header ──
  const brandLine = body.appendParagraph("GRANTED");
  brandLine.editAsText()
    .setForegroundColor(C.DEEP_GREEN)
    .setFontSize(30)
    .setBold(true);
  brandLine.setSpacingAfter(2);

  const subLine = body.appendParagraph("Weekly Output Report");
  subLine.editAsText()
    .setForegroundColor(C.SAGE)
    .setFontSize(13)
    .setBold(false);
  subLine.setSpacingAfter(2);

  const weekLine = body.appendParagraph("Week of " + weekOf);
  weekLine.editAsText()
    .setForegroundColor(C.OLIVE_GOLD)
    .setFontSize(11)
    .setBold(false);
  weekLine.setSpacingAfter(10);

  appendDivider(body);

  // ── Output Index ──
  const progressScore   = parseFloat(s1.progress)   || 0;
  const confidenceScore = parseFloat(s2.confidence) || 0;
  const energyScore     = parseFloat(s2.energy)     || 0;
  const outputIndex     = Math.round(((progressScore * 0.5) + (confidenceScore * 0.3) + (energyScore * 0.2)) * 20);
  const outputLabel     = outputIndex >= 80 ? "Exceptional" :
                          outputIndex >= 60 ? "Strong" :
                          outputIndex >= 40 ? "Steady" : "Building";
  const outputColor     = outputIndex >= 60 ? C.DEEP_GREEN : C.OLIVE_GOLD;

  appendSectionHeader(body, "OUTPUT INDEX", C.DEEP_GREEN);
  const indexLine = body.appendParagraph(outputIndex + " / 100     " + outputLabel);
  indexLine.editAsText()
    .setForegroundColor(outputColor)
    .setFontSize(24)
    .setBold(true);
  indexLine.setSpacingAfter(12);

  // ── KPI Scorecard ──
  appendSectionHeader(body, "KPIs AT A GLANCE", C.DEEP_GREEN);
  const activityList = (s1.activities || "").split(",").map(a => a.trim()).filter(Boolean);

  const autoData = getWeekAutoData();

  const kpiRows = [
    ["Progress Rating",      s1.progress + " / 5     " + (RATING_LABELS[s1.progress] || "")],
    ["Confidence",           s2.confidence + " / 5     " + (RATING_LABELS[s2.confidence] || "")],
    ["Energy",               s2.energy + " / 5     " + (ENERGY_LABELS[s2.energy] || "")],
    ["Output Index",         outputIndex + " / 100     " + outputLabel],
    ["Activities Conducted", activityList.length + " this week"],
    ["Highest Value",        s1.productive || "—"],
  ];

  if (autoData) {
    kpiRows.push(["Emails Sent",     autoData.totalSent.toString()]);
    kpiRows.push(["Emails Received", autoData.totalReceived.toString()]);
    kpiRows.push(["Meeting Hours",   autoData.meetingHours + " hrs"]);
    kpiRows.push(["Busiest Day",     autoData.busiestDay || "—"]);
  }

  const kpiTable = body.appendTable(kpiRows);
  styleTable(kpiTable);
  body.appendParagraph("");

  // ── Activity Breakdown ──
  appendSectionHeader(body, "ACTIVITY BREAKDOWN", C.DEEP_GREEN);

  const selectedTypes  = activityList.map(a => a.toLowerCase().trim());
  const productiveType = (s1.productive || "").toLowerCase().trim();

  const matchedTypes = ACTIVITY_TYPES.filter(t =>
    selectedTypes.some(s => t.toLowerCase().includes(s) || s.includes(t.toLowerCase()))
  );

  if (matchedTypes.length) {
    const breakdownRows = matchedTypes.map(t => {
      const isTop = t.toLowerCase().includes(productiveType) || productiveType.includes(t.toLowerCase());
      return [isTop ? "★  " + t : t, isTop ? "Highest Value" : "Conducted"];
    });

    const breakdownTable = body.appendTable(breakdownRows);
    breakdownTable.setBorderColor(C.WARM_NEUTRAL);

    for (let i = 0; i < breakdownTable.getNumRows(); i++) {
      const row   = breakdownTable.getRow(i);
      const isTop = breakdownRows[i][1] === "Highest Value";
      const bg    = isTop ? C.DEEP_GREEN : (i % 2 === 0 ? C.WARM_NEUTRAL : C.WHITE);
      const fg    = isTop ? C.WHITE : C.DARK_TEXT;
      const vg    = isTop ? C.WARM_NEUTRAL : C.SAGE;
      row.getCell(0).setBackgroundColor(bg);
      row.getCell(1).setBackgroundColor(bg);
      row.getCell(0).editAsText().setForegroundColor(fg).setFontSize(10).setBold(isTop);
      row.getCell(1).editAsText().setForegroundColor(vg).setFontSize(10).setBold(isTop);
    }
  }
  body.appendParagraph("");

  appendDivider(body);

  // ── Main narrative sections ──
  appendBossSection(body, "Executive Summary",                content ? content.summary     : s1.highlight);
  appendBossSection(body, "Exploration and Experiments",      content ? content.exploration : s1.explore);
  appendBossSection(body, "Decisions Made or Supported",      content ? content.decisions   : s1.decisions);
  appendBossSection(body, "Killed, Paused, or Deprioritized", content ? content.killed      : s1.killed);
  appendBossSection(body, "Leadership Highlight",             content ? content.highlight   : s1.highlight);
  appendBossSection(body, "Focus Next Week",                  content ? content.focus       : s1.focus);

  // ── Time audit ──
  if (autoData) {
    appendDivider(body);
    appendSectionHeader(body, "TIME AND COMMUNICATION AUDIT", C.DEEP_GREEN);
    const auditTable = body.appendTable([
      ["Emails Sent",     autoData.totalSent.toString()],
      ["Emails Received", autoData.totalReceived.toString()],
      ["Meeting Hours",   autoData.meetingHours + " hrs"],
      ["Active Days",     autoData.activeDays.toString()],
      ["Busiest Day",     autoData.busiestDay || "—"],
    ]);
    styleTable(auditTable);
    body.appendParagraph("");
  }

  // ── Operational Context ──
  appendDivider(body);
  appendSectionHeader(body, "Operational Context", C.SAGE);
  const opText = body.appendParagraph(
    content ? content.operationalContext : "Energy: " + s2.energy + "/5     Confidence: " + s2.confidence + "/5"
  );
  opText.editAsText()
    .setForegroundColor(C.MID_TEXT)
    .setItalic(true)
    .setFontSize(11);
  body.appendParagraph("");

  // ── Charts ──
  embedChartsInBossDoc(body);

  // ── Footer ──
  appendDivider(body);
  const footer = body.appendParagraph("GRANTED     Weekly Output Report     Confidential");
  footer.editAsText()
    .setForegroundColor(C.SAGE)
    .setFontSize(9)
    .setItalic(true);
  footer.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendParagraph("");

  doc.saveAndClose();
  Logger.log("Boss doc updated.");
}

// ─────────────────────────────────────────────
// HELPERS — Boss Doc
// ─────────────────────────────────────────────

function appendBossSection(body, title, text) {
  appendSectionHeader(body, title, C.DEEP_GREEN);
  const p = body.appendParagraph(text || "—");
  p.editAsText()
    .setForegroundColor(C.DARK_TEXT)
    .setFontSize(11)
    .setBold(false)
    .setItalic(false);
  p.setSpacingAfter(6);
  body.appendParagraph("");
}

function appendSectionHeader(body, title, color) {
  const h = body.appendParagraph(title);
  h.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  h.editAsText()
    .setForegroundColor(color || C.DEEP_GREEN)
    .setFontSize(11)
    .setBold(true);
  h.setSpacingBefore(14);
  h.setSpacingAfter(4);
}

function appendDivider(body) {
  const line = body.appendParagraph("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  line.editAsText().setForegroundColor(C.WARM_NEUTRAL).setFontSize(9);
  line.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  line.setSpacingBefore(10);
  line.setSpacingAfter(10);
}

function styleTable(table) {
  table.setBorderColor(C.WARM_NEUTRAL);
  for (let i = 0; i < table.getNumRows(); i++) {
    const row = table.getRow(i);
    const bg  = i % 2 === 0 ? C.WARM_NEUTRAL : C.WHITE;
    row.getCell(0).setBackgroundColor(bg);
    row.getCell(1).setBackgroundColor(bg);
    row.getCell(0).editAsText()
      .setForegroundColor(C.DEEP_GREEN)
      .setBold(true)
      .setFontSize(10);
    row.getCell(1).editAsText()
      .setForegroundColor(C.DARK_TEXT)
      .setBold(false)
      .setFontSize(10);
  }
}

// ─────────────────────────────────────────────
// CHARTS
// ─────────────────────────────────────────────

function embedChartsInBossDoc(body) {
  try {
    const ss     = SpreadsheetApp.openById(SHEET_ID);
    const sheet  = ss.getSheets()[0];
    const charts = sheet.getCharts();

    if (!charts.length) {
      createChartsInSheet(sheet);
      Utilities.sleep(2000);
    }

    const updatedCharts = sheet.getCharts();
    if (!updatedCharts.length) return;

    appendDivider(body);
    appendSectionHeader(body, "DATA TRENDS", C.DEEP_GREEN);

    updatedCharts.forEach(chart => {
      body.appendImage(chart.getAs("image/png"));
      body.appendParagraph("");
    });

  } catch(err) {
    Logger.log("Chart embed error: " + err);
  }
}

function createChartsInSheet(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  sheet.insertChart(sheet.newChart()
    .setChartType(Charts.ChartType.LINE)
    .addRange(sheet.getRange(1, 1, lastRow, 1))
    .addRange(sheet.getRange(1, COL.PROGRESS + 1, lastRow, 1))
    .setOption("title", "Progress Rating Over Time")
    .setOption("colors", [C.DEEP_GREEN])
    .setPosition(5, 12, 0, 0).build());

  sheet.insertChart(sheet.newChart()
    .setChartType(Charts.ChartType.LINE)
    .addRange(sheet.getRange(1, 1, lastRow, 1))
    .addRange(sheet.getRange(1, COL.CONFIDENCE + 1, lastRow, 1))
    .addRange(sheet.getRange(1, COL.ENERGY + 1, lastRow, 1))
    .setOption("title", "Confidence and Energy Over Time")
    .setOption("colors", [C.DEEP_GREEN, C.OLIVE_GOLD])
    .setPosition(20, 12, 0, 0).build());
}

// ─────────────────────────────────────────────
// PERSONAL DOC
// ─────────────────────────────────────────────

function writePersonalDoc(reflection, s2, weekOf) {
  const doc  = DocumentApp.openById(PERSONAL_DOC_ID);
  const body = doc.getBody();

  body.setMarginTop(72);
  body.setMarginBottom(72);
  body.setMarginLeft(72);
  body.setMarginRight(72);

  // ── Header ──
  const brandLine = body.appendParagraph("GRANTED");
  brandLine.editAsText()
    .setForegroundColor(C.DEEP_GREEN)
    .setFontSize(24)
    .setBold(true);
  brandLine.setSpacingAfter(2);

  const subLine = body.appendParagraph("Personal Weekly Tracker");
  subLine.editAsText()
    .setForegroundColor(C.SAGE)
    .setFontSize(12);
  subLine.setSpacingAfter(2);

  const weekLine = body.appendParagraph("Week of " + weekOf);
  weekLine.editAsText()
    .setForegroundColor(C.OLIVE_GOLD)
    .setFontSize(11);
  weekLine.setSpacingAfter(2);

  const privLine = body.appendParagraph("Private — not for distribution");
  privLine.editAsText()
    .setForegroundColor(C.LIGHT_TEXT)
    .setFontSize(9)
    .setItalic(true);
  privLine.setSpacingAfter(10);

  appendDivider(body);

  // ── Ratings ──
  appendSectionHeader(body, "THIS WEEK'S RATINGS", C.DEEP_GREEN);
  const ratingsTable = body.appendTable([
    ["Overall Confidence", s2.confidence + " / 5     " + (RATING_LABELS[s2.confidence] || "")],
    ["Energy / Stress",    s2.energy     + " / 5     " + (ENERGY_LABELS[s2.energy]     || "")],
  ]);
  styleTable(ratingsTable);
  body.appendParagraph("");

  // ── Output Index (personal) ──
  const progressScore   = 3;
  const confidenceScore = parseFloat(s2.confidence) || 0;
  const energyScore     = parseFloat(s2.energy)     || 0;
  const outputIndex     = Math.round(((confidenceScore * 0.6) + (energyScore * 0.4)) * 20);
  const outputLabel     = outputIndex >= 80 ? "Exceptional" :
                          outputIndex >= 60 ? "Strong" :
                          outputIndex >= 40 ? "Steady" : "Building";

  appendSectionHeader(body, "PERSONAL OUTPUT INDEX", C.DEEP_GREEN);
  const indexLine = body.appendParagraph(outputIndex + " / 100     " + outputLabel);
  indexLine.editAsText()
    .setForegroundColor(outputIndex >= 60 ? C.DEEP_GREEN : C.OLIVE_GOLD)
    .setFontSize(20)
    .setBold(true);
  indexLine.setSpacingAfter(10);

  appendDivider(body);

  // ── Inhibitors ──
  appendSectionHeader(body, "WHAT GOT IN THE WAY", C.DEEP_GREEN);
  const inhibText = body.appendParagraph(s2.inhibitors || "Nothing noted.");
  inhibText.editAsText()
    .setForegroundColor(C.DARK_TEXT)
    .setFontSize(11);
  body.appendParagraph("");

  // ── Cold threads (private only) ──
  const autoData = getWeekAutoData();
  if (autoData && autoData.coldSummary !== "None") {
    appendSectionHeader(body, "FOLLOW UP — COLD THREADS", C.OLIVE_GOLD);
    const coldText = body.appendParagraph(autoData.coldSummary);
    coldText.editAsText()
      .setForegroundColor(C.ALERT)
      .setFontSize(11);
    body.appendParagraph("");
  }

  appendDivider(body);

  // ── Reflection ──
  appendSectionHeader(body, "REFLECTION", C.DEEP_GREEN);
  const reflText = body.appendParagraph(reflection || "—");
  reflText.editAsText()
    .setForegroundColor(C.MID_TEXT)
    .setItalic(true)
    .setFontSize(11);
  body.appendParagraph("");

  // ── Footer ──
  appendDivider(body);
  const footer = body.appendParagraph("GRANTED     Personal Tracker     Private");
  footer.editAsText()
    .setForegroundColor(C.SAGE)
    .setFontSize(9)
    .setItalic(true);
  footer.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendParagraph("");

  doc.saveAndClose();
  Logger.log("Personal doc updated.");
}

// ─────────────────────────────────────────────
// MONTHLY TREND
// ─────────────────────────────────────────────

function writeMonthlyTrend() {
  try {
    const sheet  = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
    const data   = sheet.getDataRange().getValues();
    const recent = data.slice(-4);
    if (recent.length < 2) return;

    const avg = key => (recent.reduce((a, r) => a + (parseFloat(r[COL[key]]) || 0), 0) / recent.length).toFixed(1);

    const prompt = `Private monthly trend reflection for Michelle, Chief of Staff at GRANTED.

Last 4 weeks averages:
Confidence: ${avg("CONFIDENCE")} / 5
Energy: ${avg("ENERGY")} / 5
Progress: ${avg("PROGRESS")} / 5

Individual weeks:
${recent.map((r, i) => `Week ${i+1}: Confidence ${r[COL.CONFIDENCE]}, Energy ${r[COL.ENERGY]}, Progress ${r[COL.PROGRESS]}`).join("\n")}

Write a 4-5 sentence honest, warm monthly trend summary. Note patterns, flag anything worth watching, end with one forward-looking thought. Never use em-dashes. Return ONLY the summary text.`;

    const summary = callClaude(prompt);
    if (!summary) return;

    const doc   = DocumentApp.openById(PERSONAL_DOC_ID);
    const body  = doc.getBody();
    const month = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "MMMM yyyy");

    body.insertParagraph(0, "");
    body.insertParagraph(0, summary)
      .editAsText()
      .setForegroundColor(C.MID_TEXT)
      .setItalic(true)
      .setFontSize(11);
    body.insertParagraph(0, "Monthly Trend — " + month)
      .setHeading(DocumentApp.ParagraphHeading.HEADING1)
      .editAsText()
      .setForegroundColor(C.OLIVE_GOLD)
      .setFontSize(18);

    doc.saveAndClose();
    Logger.log("Monthly trend written.");
  } catch(err) {
    Logger.log("Monthly trend error: " + err);
  }
}

// ─────────────────────────────────────────────
// UTILITIES
// ─────────────────────────────────────────────

function getWeekRange(date) {
  const day  = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  const mon  = new Date(date); mon.setDate(diff);
  const fri  = new Date(mon);  fri.setDate(mon.getDate() + 4);
  const fmt  = d => (d.getMonth() + 1) + "/" + d.getDate() + "/" + String(d.getFullYear()).slice(2);
  return fmt(mon) + " — " + fmt(fri);
}

function isFirstWeekOfMonth(date) {
  return date.getDate() <= 7;
}

// ─────────────────────────────────────────────
// SETUP
// ─────────────────────────────────────────────

function setup() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === "onFormSubmit") ScriptApp.deleteTrigger(t);
  });

  ScriptApp.newTrigger("onFormSubmit")
    .forSpreadsheet(SpreadsheetApp.openById(SHEET_ID))
    .onFormSubmit()
    .create();

  Logger.log("Setup complete. System is live.");
}

function testClaude() {
  const response = callClaude("Say exactly this and nothing else: Claude is working.");
  Logger.log("Claude response: " + response);
}

function testWithLastRow() {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
  const data  = sheet.getDataRange().getValues();
  const last  = data[data.length - 1];
  onFormSubmit({ values: last });
}
