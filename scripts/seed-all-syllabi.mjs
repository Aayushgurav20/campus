import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const SYLLABI_DIR = "/tmp/opencode/syllabi";

function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function cleanText(s) {
  return String(s || "").replace(/\r/g, "").replace(/https:\/\/e-next\.in/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
function normLine(l) { return String(l || "").replace(/\s+/g, " ").trim(); }
function romanToInt(r) {
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  let n = 0, prev = 0;
  for (const ch of String(r).toUpperCase().split("").reverse()) {
    const v = map[ch] || 0;
    if (v < prev) n -= v; else { n += v; prev = v; }
  }
  return n;
}
function semFromRoman(r) { const m = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 }; return m[String(r).toUpperCase()] || null; }

function extractTopicsFromText(text, cap = 40) {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean).filter((l) => !/^\d{1,3}$/.test(l));
  const topics = [];
  for (let l of lines) {
    l = l.replace(/^[-•*]\s*/, "").trim();
    if (!l || l.length < 4) continue;
    if (/^\d+\s*\|\s*P\s*a\s*g\s*e$/i.test(l)) continue;
    if (/^(Books? and References|Books:|Reference Books?|Textbooks?|Text book:|Evaluation System|Practical List|List of Practical|Additional References|Tutorials\s*:)/i.test(l)) break;
    if (/^https?:\/\//i.test(l)) continue;
    if (/^\d+\s*L\.?$/i.test(l) || /^\d+\s*Lectures?/i.test(l)) continue;
    if (l.length > 220) {
      const parts = l.split(/;\s+|(?<=\.)\s+(?=[A-Z])/).map((x) => x.trim()).filter((x) => x.length > 15 && x.length < 220);
      if (parts.length > 1 && parts.length <= 8) { for (const p of parts) topics.push(p.replace(/\.$/, "")); continue; }
    }
    topics.push(l.replace(/\.$/, ""));
    if (topics.length >= cap) break;
  }
  const out = []; const seen = new Set();
  for (const t of topics) {
    const k = norm(t); if (!k || seen.has(k)) continue; seen.add(k); out.push(t);
  }
  return out.length ? out.slice(0, cap) : [cleaned.slice(0, 240)];
}

function parse2016(text) {
  const lines = String(text).replace(/\r/g, "").split("\n");
  const courses = []; let sem = null;
  for (let i = 0; i < lines.length; i++) {
    const line = normLine(lines[i]);
    const ms = line.match(/^SEMESTER\s+([IVX]+)$/i);
    if (ms) { sem = semFromRoman(ms[1]); continue; }
    if (!/^Course Name:/i.test(line)) continue;
    let namePart = line.replace(/^Course Name:\s*/i, "").trim();
    let code = null;
    const cm = namePart.match(/^(.*?)(?:\s{2,}|\s)Course Code:\s*(\S+)\s*$/i);
    if (cm) { namePart = cm[1].trim(); code = cm[2].trim(); }
    else {
      const cm2 = namePart.match(/^(.*)Course Code:\s*(\S+)\s*$/i);
      if (cm2) { namePart = cm2[1].trim(); code = cm2[2].trim(); }
    }
    let j = i + 1; let inUnits = false; let unitStart = -1; let end = j;
    while (j < lines.length) {
      const l = normLine(lines[j]);
      if (/^Course Name:/i.test(l) || /^SEMESTER\s+[IVX]+$/i.test(l)) { end = j; break; }
      if (/^Unit\s+Details\s+Lectures/i.test(l)) { inUnits = true; unitStart = j + 1; }
      if (inUnits && /^(Books and References|Books:|Reference Books|Evaluation System)/i.test(l)) { end = j; break; }
      j++;
    }
    if (end === i + 1) end = j;
    let units = [];
    if (inUnits && unitStart >= 0) {
      const block = lines.slice(unitStart, end).join("\n");
      const parts = block.split(/\n(?=(?:I|II|III|IV|V)\s*(?:\n|[A-Z(]))/g);
      for (const part of parts) {
        const p = part.replace(/^\s+/, "");
        const m = p.match(/^([IVX]{1,3})\s*([\s\S]*)$/);
        if (!m) continue;
        const n = romanToInt(m[1]); if (n < 1 || n > 6) continue;
        let rest = m[2] || "";
        const rlines = rest.replace(/\r/g, "").split("\n");
        let title = ""; let bodyLines = []; let seenTitle = false;
        for (const rl of rlines) {
          const t = rl.trim();
          if (!t) { if (seenTitle) bodyLines.push(""); continue; }
          if (/^\d{1,3}$/.test(t)) continue;
          if (!seenTitle) {
            if (t.length > 90) { title = `Unit ${n}`; bodyLines.push(t); }
            else { title = t; }
            seenTitle = true;
          } else bodyLines.push(t);
        }
        if (!title) title = `Unit ${n}`;
        const topics = extractTopicsFromText(bodyLines.join("\n"));
        if (topics.length) units.push({ unit_no: n, title, topics });
      }
      if (units.length === 0) {
        const topics = extractTopicsFromText(block);
        if (topics.length) units = [{ unit_no: 1, title: "Syllabus", topics }];
      }
    }
    const name = namePart.replace(/\s+/g, " ").trim();
    if (name && sem) courses.push({ sem, name, code, units });
    i = end - 1;
  }
  const byKey = new Map();
  for (const c of courses) {
    const k = `${c.sem}::${norm(c.name)}::${c.code || ""}`;
    const prev = byKey.get(k);
    if (!prev || (c.units?.length || 0) > (prev.units?.length || 0)) byKey.set(k, c);
  }
  return Array.from(byKey.values());
}

function parseBsccs2016(text, allowedSems) {
  const lines = String(text).replace(/\r/g, "").split("\n");
  // map course code -> {name, sem} from semester tables
  const codeInfo = new Map();
  let tableSem = null;
  for (let i = 0; i < lines.length; i++) {
    const line = normLine(lines[i]);
    const ms = line.match(/^SEMESTER\s+[–\-—]?\s*([IVX]+)$/i) || line.match(/^SEMESTER\s+([IVX]+)$/i);
    if (ms) { tableSem = semFromRoman(ms[1]); continue; }
    if (!tableSem || (allowedSems && !allowedSems.includes(tableSem))) continue;
    // table rows like: USCS301 Theory of Computation 2 3
    const m = line.match(/^(USCS\d{3}[A-Z]?|USCSP\d{3}|USCSP\d{2}|USCS\d{3})\s+(.*)$/i);
    if (m) {
      const code = m[1].toUpperCase();
      let rest = m[2].trim();
      // remove trailing credit/lecture numbers
      rest = rest.replace(/\s+\d+(?:\s+\d+)*\s*$/, "").trim();
      rest = rest.replace(/^(Core Subject|Ability Enhancement Course \d+|Skill Enhancement:?|Elective.*|Practical of.*)\s*/i, (s) => rest.toLowerCase().startsWith("practical") ? s : s);
      // better: if starts with known type tokens keep title after
      let name = rest;
      const typeStrip = name.match(/^(?:Core Subject|Ability Enhancement Course\s*\d*|Skill Enhancement:?\s*|Elective[-\s]*I+|Elective[-\s]*II|Practical)\s+(.*)$/i);
      if (typeStrip) name = typeStrip[1].trim();
      name = name.replace(/\s+/g, " ").trim();
      if (name && !/^USCS/i.test(name) && name.length > 2) codeInfo.set(code, { name, sem: tableSem, code });
    }
  }

  // parse detailed "Course:" blocks
  const courses = [];
  let sem = null;
  for (let i = 0; i < lines.length; i++) {
    const line = normLine(lines[i]);
    const ms = line.match(/^SEMESTER\s+[–\-—]?\s*([IVX]+)$/i) || line.match(/^SEMESTER\s+([IVX]+)$/i) || line.match(/^Semester\s+([IVX]+)\s*[–\-]/i);
    if (ms) { sem = semFromRoman(ms[1]); }
    if (line !== "Course:") continue;
    // next non-empty line(s): code, title
    let j = i + 1;
    while (j < lines.length && !normLine(lines[j])) j++;
    const codeLine = normLine(lines[j] || "");
    const codeMatch = codeLine.match(/^(USCS\d{3}[A-Z]?|USCSP\d{3}|USCSP\d{2})$/i);
    if (!codeMatch) continue;
    const code = codeMatch[1].toUpperCase();
    j++;
    while (j < lines.length && !normLine(lines[j])) j++;
    let titleLine = normLine(lines[j] || "");
    // sometimes title is on same conceptual block but line may be "(Credits..." skip those
    if (/^\(Credits/i.test(titleLine)) { j++; while (j < lines.length && !normLine(lines[j])) j++; titleLine = normLine(lines[j] || ""); }
    let name = titleLine;
    // if title line contains credits/lectures meta, next is real title? handle common cases
    if (/^\(Credits/i.test(name) || /Lectures\/Week/i.test(name)) {
      j++; while (j < lines.length && !normLine(lines[j])) j++; name = normLine(lines[j] || name);
    }
    name = name.replace(/\s*\(Credits.*$/i, "").replace(/\s+TOPICS.*$/i, "").trim();
    const info = codeInfo.get(code);
    const courseSem = (info && info.sem) || sem;
    if (allowedSems && courseSem && !allowedSems.includes(courseSem)) { i = j; continue; }
    const finalSem = courseSem || (allowedSems ? allowedSems[0] : null);
    const finalName = (info && info.name && info.name.length > 2 ? info.name : name) || code;
    // parse units until next Course:/Semester marker/Practical section header cluster
    let k = j + 1; let end = k;
    while (k < lines.length) {
      const l = normLine(lines[k]);
      if (l === "Course:" || /^SEMESTER\s+[IVX]+/i.test(l) || /^Semester\s+[IVX]+\s*[–\-]/i.test(l)) { end = k; break; }
      // stop at obvious next-course code header not in unit text
      if (/^(USCSP\d{3}|USCSP\d{2})\s*$/.test(l) && k > j + 10) { end = k; break; }
      k++;
    }
    if (end === j + 1) end = k;
    const block = lines.slice(j + 1, end).join("\n");
    let units = [];
    const unitRe = /\n\s*Unit\s+([IVX]+)\s*([\s\S]*?)(?=\n\s*Unit\s+[IVX]+|\n\s*(?:Text\s*books?|Textbook|Additional References|References|Tutorials\s*:|Practicals?\s*:|Course:)|$)/gi;
    let um;
    while ((um = unitRe.exec("\n" + block))) {
      const n = romanToInt(um[1]); if (!n || n > 6) continue;
      const body = um[2] || "";
      const blines = body.replace(/\r/g, "").split("\n");
      let title = `Unit ${n}`; let bodyLines = []; let seenTitle = false;
      for (const rl of blines) {
        const t = rl.trim();
        if (!t) { if (seenTitle) bodyLines.push(""); continue; }
        if (/^\d+\s*L\.?$/i.test(t) || /^\d{1,3}$/.test(t)) continue;
        if (/^(Objectives|Expected Learning Outcomes?)\s*[:.]?/i.test(t) && !seenTitle) continue;
        if (!seenTitle) {
          if (t.length > 90) { bodyLines.push(t); }
          else { title = t.replace(/:$/, "") || title; }
          seenTitle = true;
        } else bodyLines.push(t);
      }
      const topics = extractTopicsFromText(bodyLines.join("\n"));
      if (topics.length) units.push({ unit_no: n, title, topics });
    }
    if (units.length === 0) {
      const topics = extractTopicsFromText(block.slice(0, 4000), 30);
      if (topics.length > 1) units.push({ unit_no: 1, title: "Syllabus", topics });
      else units.push({ unit_no: 1, title: "Syllabus / Practical", topics: ["Refer to official syllabus for details."] });
    }
    if (finalSem && allowedSems && allowedSems.includes(finalSem)) {
      courses.push({ sem: finalSem, name: String(finalName).replace(/\s+/g, " ").trim(), code, units });
    }
    i = end - 1;
  }

  const byKey = new Map();
  for (const c of courses) {
    const k = `${c.sem}::${c.code || norm(c.name)}`;
    const prev = byKey.get(k);
    if (!prev || (c.units?.length || 0) > (prev.units?.length || 0) || (c.units?.[0]?.topics?.length || 0) > (prev.units?.[0]?.topics?.length || 0)) byKey.set(k, c);
  }
  return Array.from(byKey.values());
}

function allSemMarkers(text) {
  const markers = [];
  const re = /Semester\s*[–\-—]?\s*(I{1,3}V?|V?I{0,3})\b|SEMESTER\s+([IVX]+)\b|Sem\.?\s*[–\-—]?\s*([IVX]+)\b|\(Sem\.?\s*[–\-—]?\s*([IVX]+)\)/gi;
  let m;
  while ((m = re.exec(text))) {
    const r = (m[1] || m[2] || m[3] || m[4] || "").replace(/[^IVX]/gi, "").toUpperCase();
    const sem = semFromRoman(r);
    if (sem) markers.push({ idx: m.index, sem });
  }
  markers.sort((a, b) => a.idx - b.idx);
  return markers;
}

function semAtIndex(markers, idx, allowedSems) {
  let found = null;
  for (const mk of markers) {
    if (mk.idx <= idx) found = mk.sem; else break;
  }
  if (found && (!allowedSems || allowedSems.includes(found))) return found;
  if (allowedSems && allowedSems.length === 2) {
    // fallback: split by position of higher-sem marker if exists
    const m2 = markers.find((x) => x.sem === allowedSems[1]);
    if (m2) return idx >= m2.idx ? allowedSems[1] : allowedSems[0];
    const m1 = markers.find((x) => x.sem === allowedSems[0]);
    if (m1) return allowedSems[0];
  }
  return (allowedSems && allowedSems[0]) || null;
}

function extractModuleTopics(body) {
  const topics = [];
  const lines = cleanText(body).split("\n").map((l) => l.trim()).filter(Boolean);
  for (let l of lines) {
    if (/^\d+\s*Hrs\.?$/i.test(l)) continue;
    if (/^Module\s*\d+/i.test(l)) continue;
    if (/^(10|11|12|13|14|15)\s+(Books|Internal|Continuous|Format|Question|Reference)/i.test(l)) break;
    if (/^(Books and References|Reference Books|Textbooks?|Evaluation System)/i.test(l)) break;
    if (l.length < 4) continue;
    if (/^\d+\s*\|\s*P\s*a\s*g\s*e$/i.test(l)) continue;
    topics.push(l.replace(/\.$/, ""));
    if (topics.length >= 35) break;
  }
  const out = []; const seen = new Set();
  for (const t of topics) { const k = norm(t); if (!k || seen.has(k)) continue; seen.add(k); out.push(t); }
  return out.length ? out : ["See syllabus module details"];
}

function parse2024(text, allowedSems) {
  const courses = [];
  const markers = allSemMarkers(text);
  const re = /(?:^|\n)\s*(?:Name of the Course:|Title of Paper\s*:?)\s*([^\n]+)/g;
  let m;
  while ((m = re.exec(text))) {
    const idx = m.index;
    let name = normLine(m[1]).replace(/Course Code\s*:.*$/i, "").trim();
    name = name.replace(/\s{2,}.*/, "").trim();
    name = name.replace(/\s*[\-–—]\s*\d+\s*credits?.*$/i, "").trim();
    if (!name || name.length < 3) continue;
    if (/^(including but not limited to|introduction)$/i.test(name)) continue;
    let sem = semAtIndex(markers, idx, allowedSems);
    if (allowedSems && sem && !allowedSems.includes(sem)) sem = allowedSems[0] || null;
    if (!sem && allowedSems && allowedSems.length) sem = allowedSems[0];

    const rest = text.slice(idx + m[0].length);
    const nextIdx = rest.search(/\n\s*(?:Name of the Course:|Title of Paper\s*:?)/);
    const section = nextIdx >= 0 ? rest.slice(0, nextIdx) : rest.slice(0, 12000);
    const units = [];
    const modRe = /Module\s*(\d+)\s*:\s*([\s\S]*?)(?=\n\s*Module\s*\d+\s*:|\n\s*(?:10|11|12)\s+(?:Books|Internal|Continuous|Reference)|\n\s*Books and References|\n\s*Reference Books|$)/gi;
    let mm; const seenMod = new Set();
    while ((mm = modRe.exec(section))) {
      const no = Number(mm[1]); if (seenMod.has(no)) continue; seenMod.add(no);
      let body = mm[2] || "";
      const blines = body.split("\n").map((x) => x.trim()).filter(Boolean);
      let title = `Module ${no}`; let contentBody = body;
      if (blines[0] && blines[0].length < 80) {
        title = blines[0].replace(/:$/, "");
        contentBody = blines.slice(1).join("\n");
      }
      const topics = extractModuleTopics(contentBody || body);
      units.push({ unit_no: no, title, topics });
      if (units.length >= 4) break;
    }
    if (units.length === 0) {
      const unitRe = /\n\s*(I{1,3}|IV|V)\s+([\s\S]*?)(?=\n\s*(?:I{1,3}|IV|V)\s+|\n\s*(?:Books and References|Reference Books|10\s+Books)|$)/g;
      let um; const seenU = new Set();
      while ((um = unitRe.exec("\n" + section.slice(0, 8000)))) {
        const n = romanToInt(um[1]); if (!n || n > 6 || seenU.has(n)) continue; seenU.add(n);
        const body = um[2] || "";
        const blines = body.split("\n").map((x) => x.trim()).filter(Boolean).filter((x) => !/^\d{1,3}$/.test(x));
        const title = (blines[0] && blines[0].length < 90 ? blines[0] : `Unit ${n}`);
        const topics = extractTopicsFromText(blines.slice(title === blines[0] ? 1 : 0).join("\n"));
        if (topics.length) units.push({ unit_no: n, title, topics });
      }
    }
    if (units.length === 0) {
      const topics = extractTopicsFromText(section.slice(0, 3500), 25);
      if (topics.length > 1) units.push({ unit_no: 1, title: "Syllabus", topics });
    }
    if (units.length === 0) units.push({ unit_no: 1, title: "Practical / Coursework", topics: ["Refer to official syllabus/practical list for this course."] });
    courses.push({ sem, name, code: null, units });
  }
  const byKey = new Map();
  for (const c of courses) {
    const k = `${c.sem || 0}::${norm(c.name)}`;
    const prev = byKey.get(k);
    if (!prev || (c.units?.length || 0) > (prev.units?.length || 0) || (c.units?.[0]?.topics?.length || 0) > (prev.units?.[0]?.topics?.length || 0)) byKey.set(k, c);
  }
  return Array.from(byKey.values());
}

// Curated Sem 1 2024 NEP data (kept intact from existing seed)
const SEM1_2024 = {
  BSC_IT: {
    sourceRef: "e-next.in MU BSc IT Sem I 2024 NEP syllabus (FY-BSC-IT Syllabus EF-2024-25 NEP). Source: https://e-next.in/view/1_lMWlyxO0Bg4_owCIMp4gj0UYkTRvRwQ",
    subjects: [
      { name: "Programming with C", code: "IT-MJ-C", units: [
        { unit_no: 1, title: "Introduction, Operators and Fundamentals", topics: [
          "Algorithms, history of C, and structure of a C program",
          "Program characteristics, compiler, linker, preprocessor, pseudocode statements and flowchart symbols",
          "Compilation and execution of a program; C character set, identifiers and keywords",
          "Data types and sizes; constants and its types; variables",
          "Character and character strings, typedef, typecasting",
          "Arithmetic, relational and logical operators",
          "Increment/decrement, assignment and conditional operators; expressions",
          "Precedence and order of evaluation, block structure, initialization, C preprocessor",
        ]},
        { unit_no: 2, title: "Control Flow, Functions, Pointers and User-defined Types", topics: [
          "Statements and blocks; if-else, else-if, switch",
          "Loops: while, for, do-while; break, continue, goto and labels",
          "Basics of functions; user-defined and library functions",
          "Pointers and addresses; pointers and function arguments; pointers and arrays",
          "User-defined data types: structure and union",
        ]},
      ]},
      { name: "Database Management System", code: "IT-MJ-DBMS", units: [
        { unit_no: 1, title: "Databases, Data Models, ER Design and Relational Model", topics: [
          "Introduction to databases and transactions: purpose, view of data, relational databases, database architecture, transaction management",
          "Data models: importance, basic building blocks, business rules, evolution of data models, degrees of data abstraction",
          "Database design and ER model: overview, constraints, ER diagrams, ERD issues, Codd's rules, relational schemas",
          "Relational database model: logical view of data, keys, integrity rules",
        ]},
        { unit_no: 2, title: "Normalization, SQL/Indexing and Transaction/Recovery", topics: [
          "Database design theory and normalization: functional dependencies and normalization for relational databases; further dependencies",
          "SQL and indexing: introduction to SQL, complex queries, triggers, views, joining tables and schema modification",
          "Query processing and optimization; file structure, hashing and indexing",
          "Transaction management, concurrency control and recovery: concepts and theory, concurrency control techniques, database recovery techniques",
        ]},
      ]},
      { name: "Major Practical 1 (Programming with C and DBMS)", code: "IT-MJP1", units: [
        { unit_no: 1, title: "Programming with C Practicals", topics: [
          "Simple interest, greatest of three (conditional operator), leap year (algorithm/flowchart/program)",
          "Quadratic equation roots; menu-driven calculator using switch-case; asterisk patterns",
          "Reverse digits using while loop; factorial; Fibonacci series",
          "Area of square using function; recursion; sqrt/abs using functions; goto statement",
          "Store and print roll numbers and names using arrays; sort array elements",
          "String operations: extract substring, palindrome check, strlen/strcmp",
          "Swap numbers using functions (call-by-value and call-by-reference)",
          "Matrix input and matrix multiplication using functions",
          "Structures: store and print details (e.g. book/student records)",
          "Mini project: menu-driven bank management system",
        ]},
        { unit_no: 2, title: "Database Management System Practicals", topics: [
          "Conceptual designing using ER diagrams (entities, attributes, keys, relationships, cardinalities, generalization/specialization)",
          "Basic DB operations: view/create databases and tables; create tables with/without constraints; insert/update/delete records",
          "Table and database administration: alter/drop/truncate/rename tables; backup and restore database",
          "Simple queries and aggregate functions",
          "Queries using date, string and math functions",
          "Join queries: inner join and outer join",
          "Subqueries using IN and EXISTS clauses",
          "ER model to relational model conversion and normalization up to 3NF",
          "Views: create (with/without check option), drop, and select from views",
          "DCL and transactions: grant/revoke permissions; commit and rollback",
        ]},
      ]},
      { name: "Combinational and Sequential Design", code: "IT-VSC-CSD", units: [
        { unit_no: 1, title: "Logic Gates, Boolean Expressions, Combinational and Arithmetic Circuits", topics: [
          "Study of logic gates and ICs (AND, OR, NOT, XOR, XNOR, NAND, NOR; IC 7400/7402/7404/7408/7432/7486/74266) and universal gate implementations",
          "Boolean expressions using minimum gates/ICs and verification of De Morgan's laws",
          "Combinational circuit design and minimization using K-maps (SOP/POS)",
          "Code converters: binary-gray, gray-binary, binary-BCD, binary-XS-3",
          "Adder and subtractor circuits: half/full adder, BCD/XS-3 adders, binary/BCD/XS-3 subtractors",
        ]},
        { unit_no: 2, title: "Arithmetic, Encoders/Decoders, Multiplexers, Flip-flops and Counters", topics: [
          "Arithmetic circuits: 2-bit by 2-bit multiplier and 2-bit comparator",
          "Encoder/decoder and multiplexer/demultiplexer: 8:3 encoder, 3:8 decoder (IC 74138), 4:1 mux (IC 74153/74157), 1:4 demux (IC 74139), implement expressions using IC 74151",
          "Flip-flops and conversions; study of IC 7473, 7474, 7476",
          "Counters: 3-bit synchronous and ripple counters using 7473 and gates",
          "Mod-N counters using IC 7490/7492/7493 and using 7473/7400",
          "Shift registers and shift register counters: SISO/SIPO/PISO/PIPO/bidirectional using IC 7474; study of IC 7495; seven-segment display implementation",
        ]},
      ]},
      { name: "Office Tools for Data Management", code: "IT-SEC-OTDM", units: [
        { unit_no: 1, title: "MS Access Basics, Tables, Forms and Queries", topics: [
          "MS Access interface and ribbon; create databases/tables with data types and integrity constraints; table wizard and design/datasheet views; input masks and validation rules",
          "Input masks and data entry (datasheet, form, SQL); record operations (delete/update/replace)",
          "Database modification tasks (add/change/delete records); queries on tables (filters, conditions, aggregate-style selections as applicable); forms and controls",
          "Modify tables and forms (lookup/combo box, inheritance, command buttons); query wizards, parameter/user-input queries, expression builder",
          "Reports: report wizard, modify controls, calculated controls, sorting/grouping with headers/footers; action queries and crosstab queries",
        ]},
        { unit_no: 2, title: "Relationships, Import/Export, Macros and Database Utilities", topics: [
          "Multi-table databases and relationships (one-to-many, one-to-one, many-to-many) with reports",
          "Lookup tables and advanced report design (grouping, sorting, layout)",
          "Import from Excel and create relationships/multiple-table queries; export data to various formats",
          "Relationships and referential integrity; subforms; switchboards; link tables across databases",
          "AutoExec/Close Database macros; practical queries/reports; split database and create executable-only database",
        ]},
      ]},
      { name: "Fundamentals of Telecommunication Systems", code: "IT-SEC-FTS", units: [
        { unit_no: 1, title: "Signals and Systems", topics: [
          "Signals and systems: introduction, preliminaries, sets, mappings, functions, sequences, system operators, basic signal properties",
          "Continuous-time signals and systems: transformations of independent/dependent variables, properties of functions, elementary functions, representation of arbitrary functions, systems and properties",
          "Discrete-time signals and systems: transformations, properties of sequences, elementary sequences, representation of arbitrary sequences, discrete-time systems and properties",
        ]},
        { unit_no: 2, title: "Fundamentals of 5G Networks", topics: [
          "Drivers for 5G: evolution from LTE/beyond 4G, 5G roadmap, 10 pillars of 5G, 5G architecture and regional perspectives",
          "The 5G Internet: IoT and context-awareness, networking reconfiguration and virtualization support, mobility, QoS control, resource over-provisioning approaches",
          "Small cells for 5G mobile networks: concept, capacity limits and gains with densification, demand vs capacity, challenges and future directions",
        ]},
      ]},
    ],
  },
  BSC_CS: {
    sourceRef: "e-next.in MU BSc CS Sem I 2024 NEP syllabus (FY-BSC-CS Syllabus EF-2024-25 NEP). Source: https://e-next.in/view/1F5KkgtP_StyWInl2_Ht4qqOQ3A3m56rm",
    subjects: [
      { name: "Digital Systems & Architecture", code: "CS-MJ-DSA", units: [
        { unit_no: 1, title: "Digital Logic, Combinational/Sequential Circuits and Computer System", topics: [
          "Fundamentals of digital logic: Boolean algebra, logic gates, simplification of logic circuits (algebraic and Karnaugh maps)",
          "Combinational circuits: adders, subtractors, multiplexer, de-multiplexer",
          "Sequential circuits: flip-flops (SR, JK, D), synchronous and asynchronous counters",
          "Computer system: organization vs architecture, components and functions, interconnection structures and bus interconnections",
          "Input/Output: I/O module, programmed I/O, interrupt-driven I/O, direct memory access (DMA)",
        ]},
        { unit_no: 2, title: "Memory, Instructions and Processor Organization", topics: [
          "Memory system organization: classification/design parameters, memory hierarchy, internal memory (RAM/SRAM/DRAM), interleaved and associative memory",
          "Cache memory: design principles, mappings, replacement algorithms, performance, coherence; virtual memory",
          "External memory: magnetic discs, optical memory, flash memories, RAID levels",
          "Instructions: formats, instruction sets, addressing modes and examples (8085/8086)",
          "Processor organization: structure/function, register organization (8085/8086), basic microprocessor operations (data transfer, arithmetic/logical)",
          "Instruction cycle and pipelining; introduction to RISC and CISC, instruction-level parallelism and superscalar processors, design issues",
        ]},
      ]},
      { name: "Fundamentals of Database Systems", code: "CS-MJ-FDBS", units: [
        { unit_no: 1, title: "DBMS Concepts, Data Models, ER Design and SQL Basics", topics: [
          "Introduction to DBMS: definition, overview, advantages, levels of abstraction, data independence, DBMS architecture",
          "Data models: client/server architecture, object-based logical model, record-based logical models (relational, hierarchical, network)",
          "Entity Relationship model and ER to table: entities, attributes, keys, relationships, constraints, conceptual design considerations, mapping ER to tables",
          "DDL statements: creating/using databases, datatypes, creating/altering/renaming/dropping/truncating tables with integrity constraints",
          "DML statements: insert/update/delete/select, conditions, IN/between/limit, aggregate functions, group by and having",
        ]},
        { unit_no: 2, title: "Relational Model, Functions/Joins, Normalization, Security and Views", topics: [
          "Relational data model: domains, attributes, tuples/relations, notation, characteristics, relational constraints (PK, referential integrity, unique, null, check)",
          "Functions: string, math and date functions",
          "Joining tables and subqueries: inner/outer joins, subqueries with IN/EXISTS, nested/correlated subqueries, ANY/ALL",
          "Normalization: functional dependencies and 1NF/2NF/3NF/BCNF, lossless join decomposition",
          "Database protection and DCL: security issues/mechanisms, role of DBA, discretionary access control, backup/restore, users/privileges, commit/rollback",
          "Views: creating, altering, dropping, renaming and manipulating views",
        ]},
      ]},
      { name: "Computer Science Practical 1", code: "CS-MJP1", units: [
        { unit_no: 1, title: "Digital Systems & Architecture Practicals", topics: [
          "Logic gates truth table verification (NOT, AND, OR, NAND, NOR, EX-OR, EX-NOR) using a simulator (e.g. Logisim)",
          "Boolean expression simplification and realization",
          "Design and verification of half/full adder and half/full subtractor",
          "Design of 4-bit magnitude comparator using combinational circuits",
          "Flip-flop implementation and verification (e.g. D, JK)",
          "Counter operation verification and 4-bit shift register operation",
          "Multiplexer/demultiplexer design and implementation of expressions",
          "Design and implement a 3-bit binary ripple counter using JK flip-flops",
        ]},
        { unit_no: 2, title: "Fundamentals of Database Systems Practicals", topics: [
          "Conceptual design using ER diagrams (entities, attributes, keys, relationships, generalization/specialization)",
          "Database management operations: create/view databases and tables, CRUD operations, constraints",
          "Table management: alter/drop/truncate/rename; backup/restore",
          "Basic queries and aggregate functions",
          "Advanced queries using date, string and math functions",
          "Join queries (inner and outer) and subqueries (IN, EXISTS)",
          "ER model to relational model conversion and normalization up to 3NF",
          "Views and DCL statements (grant/revoke, commit/rollback)",
        ]},
      ]},
      { name: "Introduction to Programming with Python", code: "CS-VSC-PY", units: [
        { unit_no: 1, title: "Python Basics, Control Flow, Arrays, Functions and Strings", topics: [
          "Overview and basic elements: features, execution, Python interpreter/IDLE, comments/docstrings, data types, variables, input/output, command line arguments, operators and precedence",
          "Control statements: if/elif/else, loops (while/for), break/continue/pass/assert/return, nested and infinite loops",
          "Arrays and NumPy basics: creating arrays, indexing/slicing, operations, aliasing, dimensions/attributes",
          "Functions and modules: definition/call, return values, parameters/arguments, recursion, lambda/anonymous functions, modules",
          "Strings: creating and working with strings, formatting, common string operations and manipulations",
        ]},
        { unit_no: 2, title: "Collections, Files, Regular Expressions and Date/Time", topics: [
          "Lists and tuples: operations, functions/methods, slicing, nested lists, tuple functions",
          "Dictionaries: creating, operators/methods, iteration and operations",
          "Files in Python: text/binary files, with statement, pickle, seek/tell, random access, zip/unzip, directories",
          "Regular expressions: sequence/special characters, using regex on files, extracting information (e.g. from HTML)",
          "Date and time: time/date objects, formatting, comparing/sorting dates, measuring execution time, calendar module",
        ]},
      ]},
      { name: "Statistics with R Programming", code: "CS-SEC-RSTATS", units: [
        { unit_no: 1, title: "R Environment, Expressions, Data Structures and Strings", topics: [
          "Exploring R and setting up environment: R/RStudio/R Commander, customizing, data management, R GUI and scripts",
          "Expressions and control flow: expressions, assignment, decision making, loops, date and time options in R",
          "Essential data structures: vectors, matrices, arrays, lists, data frames, functions",
          "Strings in R: character strings, string manipulation and operations",
        ]},
        { unit_no: 2, title: "Statistical Functions, Regression, Distributions and Visualization", topics: [
          "Built-in statistical functions: mean, median, standard deviation and other functions",
          "Regression analysis: linear and multiple regression",
          "Distributions and time series: normal (dnorm/pnorm/qnorm/rnorm), binomial (dbinom/pbinom/qbinom/rbinom), time series analysis",
          "Data visualization and analysis: tabulation/contingency tables, complex tables, plots (single/two/multiple variables), special plots, storing graphics",
        ]},
      ]},
      { name: "LINUX Operating System", code: "CS-SEC-LINUX", units: [
        { unit_no: 1, title: "Linux Basics, File System and Permissions", topics: [
          "Introduction and basics: history, distributions, Unix/Linux architecture and features, shell basics and documentation (man/help)",
          "Installation and environment: Ubuntu installation basics, software management, terminal and system/user settings",
          "File system and directory commands: pwd, cd, ls, mkdir, rmdir, find, touch, etc.",
          "File handling and utilities: cat, cp, mv, rm, wc, diff/comm, compression/archiving (gzip/tar/zip), links, umask, general utilities (date/cal/echo/who/script/tty/stty/uname)",
          "Linux file permissions and groups: decoding and changing permissions (chmod/chown/chgrp)",
        ]},
        { unit_no: 2, title: "Security, Networking, Editors, Scripting and Processes", topics: [
          "Linux security: root/sudo, passwords, ssh basics",
          "Networking commands: who/whoami, ping, telnet, ftp, ssh",
          "Editors and text processing: vi, sed, awk; filters and redirection (head/tail/cut/paste/sort/grep/tee/uniq/tr)",
          "Shell scripting: variables, user input, conditionals and loops, test/expr, arithmetic, redirection in scripts",
          "Processes and job scheduling: process management (ps/kill/nice/renice), at/batch/cron; compiler installation and basic C/Python programming on Linux",
        ]},
      ]},
    ],
  },
};

const FILE_SPECS = [
  { file: "bscit-2016-fy.txt", program: "BSC_IT", scheme: "2016", sems: [1, 2], source: "e-next.in MU BSc IT 2016 syllabus (FY EF-2016-17). Source: https://e-next.in/view/1QuNzw1DSD-_PvPsiuXJiAHsEfV2oNGCv", versionBase: "2016-17" },
  { file: "bscit-2016-sy.txt", program: "BSC_IT", scheme: "2016", sems: [3, 4], source: "e-next.in MU BSc IT 2016 syllabus (SY EF-2017-18). Source: https://e-next.in/view/1DnllYe-pCUT9FWVEouxfaLahZUQ-xBJU", versionBase: "2017-18" },
  { file: "bscit-2016-ty.txt", program: "BSC_IT", scheme: "2016", sems: [5, 6], source: "e-next.in MU BSc IT 2016 syllabus (TY EF-2018-19). Source: https://e-next.in/view/1TGP7o93g1Z2s9vjSqhOJOXwqL_WKNe0J", versionBase: "2018-19" },
  { file: "bsccs-2016-fy.txt", program: "BSC_CS", scheme: "2016", sems: [1, 2], source: "e-next.in MU BSc CS 2016 syllabus (FY EF-2016-17). Source: https://e-next.in/view/1XrKSorm0lLU2yMFpn5oqslwTuPam6eGu", versionBase: "2016-17" },
  { file: "bsccs-2016-sy.txt", program: "BSC_CS", scheme: "2016", sems: [3, 4], source: "e-next.in MU BSc CS 2016 syllabus (SY EF-2017-18). Source: https://e-next.in/view/1vRWLtM2BVXU5mRQvSvHSBhB-Mzu0vgQN", versionBase: "2017-18" },
  { file: "bsccs-2016-ty.txt", program: "BSC_CS", scheme: "2016", sems: [5, 6], source: "e-next.in MU BSc CS 2016 syllabus (TY EF-2018-19). Source: https://e-next.in/view/1x9hhtaab78-w2XcQhi8Srok3oJYy8ien", versionBase: "2018-19" },
  { file: "bscit-2024-fy.txt", program: "BSC_IT", scheme: "2024-nep", sems: [1, 2], source: "e-next.in MU BSc IT 2024 NEP syllabus (FY EF-2024-25 NEP). Source: https://e-next.in/view/1_lMWlyxO0Bg4_owCIMp4gj0UYkTRvRwQ", versionBase: "2024-25 NEP" },
  { file: "bscit-2024-sy.txt", program: "BSC_IT", scheme: "2024-nep", sems: [3, 4], source: "e-next.in MU BSc IT 2024 NEP syllabus (SY). Source: https://e-next.in/view/1HBOtRVNXLUewmSRmzzM-sreYM5H7Rda3", versionBase: "2024-25 NEP" },
  { file: "bsccs-2024-fy.txt", program: "BSC_CS", scheme: "2024-nep", sems: [1, 2], source: "e-next.in MU BSc CS 2024 NEP syllabus (FY EF-2024-25 NEP). Source: https://e-next.in/view/1F5KkgtP_StyWInl2_Ht4qqOQ3A3m56rm", versionBase: "2024-25 NEP" },
  { file: "bsccs-2024-sy.txt", program: "BSC_CS", scheme: "2024-nep", sems: [3, 4], source: "e-next.in MU BSc CS 2024 NEP syllabus (SY). Source: https://e-next.in/view/1K3LHHc3cYxGGMSSX7aW9jzJWeuDMOLsQ", versionBase: "2024-25 NEP" },
];

async function ensureProgram(code) {
  const names = { BSC_IT: "B.Sc. Information Technology", BSC_CS: "B.Sc. Computer Science" };
  const { data: existing, error } = await supabase.from("programs").select("id,code").eq("code", code).maybeSingle();
  if (error) throw new Error(`Program lookup ${code}: ${error.message}`);
  if (existing) return existing;
  const { data: inserted, error: insErr } = await supabase.from("programs").insert({ code, name: names[code] || code, university: "University of Mumbai", is_active: true }).select("id,code").single();
  if (insErr) throw new Error(`Insert program ${code}: ${insErr.message}`);
  return inserted;
}

async function ensureTerm(programId, sem) {
  const { data: existing, error } = await supabase.from("academic_terms").select("id,semester_no").eq("program_id", programId).eq("semester_no", sem).maybeSingle();
  if (error) throw new Error(`Term lookup sem ${sem}: ${error.message}`);
  if (existing) return existing;
  const label = `Semester ${sem}`;
  const { data: inserted, error: insErr } = await supabase.from("academic_terms").insert({ program_id: programId, semester_no: sem, label, sequence_no: sem }).select("id,semester_no").single();
  if (insErr) throw new Error(`Insert term sem ${sem}: ${insErr.message}`);
  return inserted;
}

async function ensureSubject(termId, programId, name, code, schemeTagForCollision) {
  let { data: existing, error } = await supabase.from("subjects").select("id,name,code").eq("academic_term_id", termId).eq("name", name).maybeSingle();
  if (error) throw new Error(`Subject lookup ${name}: ${error.message}`);
  if (existing) return { id: existing.id, name: existing.name, reused: true };
  // try suffixed if we want to avoid collision logic issues? no, collision would have returned existing
  const { data: inserted, error: insErr } = await supabase.from("subjects").insert({
    program_id: programId, academic_term_id: termId, code: code || null, name,
  }).select("id,name").single();
  if (insErr) {
    // collision race or name taken - try with scheme tag
    if (schemeTagForCollision) {
      const alt = `${name} (${schemeTagForCollision})`;
      const { data: ex2 } = await supabase.from("subjects").select("id,name").eq("academic_term_id", termId).eq("name", alt).maybeSingle();
      if (ex2) return { id: ex2.id, name: ex2.name, reused: true };
      const { data: ins2, error: insErr2 } = await supabase.from("subjects").insert({ program_id: programId, academic_term_id: termId, code: code || null, name: alt }).select("id,name").single();
      if (insErr2) throw new Error(`Insert subject ${name}/${alt}: ${insErr2.message}`);
      return { id: ins2.id, name: ins2.name, reused: false };
    }
    throw new Error(`Insert subject ${name}: ${insErr.message}`);
  }
  return { id: inserted.id, name: inserted.name, reused: false };
}

async function ensureVersion(subjectId, versionLabel, sourceRef, makeCurrent = false) {
  const { data: existing, error } = await supabase.from("syllabus_versions").select("id,is_current").eq("subject_id", subjectId).eq("version_label", versionLabel).maybeSingle();
  if (error) throw new Error(`Version lookup ${versionLabel}: ${error.message}`);
  if (existing) {
    const patch = { source_ref: sourceRef, status: "active" };
    if (makeCurrent) patch.is_current = true;
    const { error: upErr } = await supabase.from("syllabus_versions").update(patch).eq("id", existing.id);
    if (upErr) throw new Error(`Update version ${versionLabel}: ${upErr.message}`);
    if (makeCurrent) {
      await supabase.from("syllabus_versions").update({ is_current: false }).eq("subject_id", subjectId).neq("id", existing.id);
    }
    return existing.id;
  }
  if (makeCurrent) {
    await supabase.from("syllabus_versions").update({ is_current: false }).eq("subject_id", subjectId).eq("is_current", true);
  }
  const { data: inserted, error: insErr } = await supabase.from("syllabus_versions").insert({
    subject_id: subjectId, version_label: versionLabel, source_ref: sourceRef, status: "active", is_current: !!makeCurrent,
  }).select("id").single();
  if (insErr) throw new Error(`Insert version ${versionLabel}: ${insErr.message}`);
  return inserted.id;
}

async function replaceUnitsAndTopics(subjectId, versionId, units) {
  const { error: delTopicsErr } = await supabase.from("syllabus_topics").delete().eq("syllabus_version_id", versionId);
  if (delTopicsErr) throw new Error(`Delete topics: ${delTopicsErr.message}`);
  const { error: delUnitsErr } = await supabase.from("syllabus_units").delete().eq("syllabus_version_id", versionId);
  if (delUnitsErr) throw new Error(`Delete units: ${delUnitsErr.message}`);

  // Coalesce units with duplicate unit_no (parser can produce duplicates)
  const byNo = new Map();
  for (const unit of (units || [])) {
    const unitNo = Number(unit.unit_no) || 1;
    const title = String(unit.title || `Unit ${unitNo}`).slice(0, 300);
    const topics = Array.isArray(unit.topics) ? unit.topics.filter(Boolean) : [];
    if (!byNo.has(unitNo)) byNo.set(unitNo, { unit_no: unitNo, title, topics: [...topics] });
    else {
      const ex = byNo.get(unitNo);
      if ((!ex.title || /^Unit \d+$/.test(ex.title)) && title && !/^Unit \d+$/.test(title)) ex.title = title;
      for (const t of topics) ex.topics.push(t);
    }
  }
  let normalizedUnits = Array.from(byNo.values()).sort((a, b) => a.unit_no - b.unit_no);
  if (!normalizedUnits.length) normalizedUnits = [{ unit_no: 1, title: "Syllabus", topics: ["Refer to official syllabus."] }];
  // ensure unique sequential-ish unit_no in case of gaps/zeros oddities
  const used = new Set();
  for (let i = 0; i < normalizedUnits.length; i++) {
    let n = Number(normalizedUnits[i].unit_no) || (i + 1);
    if (n < 1) n = i + 1;
    while (used.has(n)) n++;
    used.add(n);
    normalizedUnits[i].unit_no = n;
  }
  normalizedUnits.sort((a, b) => a.unit_no - b.unit_no);

  let topicCount = 0;
  const seenGlobal = new Set();
  for (const unit of normalizedUnits) {
    const title = String(unit.title || `Unit ${unit.unit_no}`).slice(0, 300);
    const unitNo = unit.unit_no;
    const { data: u, error: uErr } = await supabase.from("syllabus_units").insert({
      syllabus_version_id: versionId, unit_no: unitNo, title,
    }).select("id").single();
    if (uErr) throw new Error(`Insert unit ${unitNo} (${title}): ${uErr.message}`);
    const topicsIn = Array.isArray(unit.topics) && unit.topics.length ? unit.topics : [title];
    const rows = topicsIn.map((name, idx) => ({
      syllabus_unit_id: u.id, syllabus_version_id: versionId, subject_id: subjectId,
      name: String(name).slice(0, 1000), normalized_name: norm(name), sequence_no: idx + 1,
    })).filter((r) => r.normalized_name);
    const uniqueRows = [];
    for (const r of rows) {
      let key = r.normalized_name; let sfx = 2;
      while (seenGlobal.has(key)) key = `${r.normalized_name} ${sfx++}`;
      seenGlobal.add(key);
      r.normalized_name = key.slice(0, 500);
      uniqueRows.push(r);
    }
    if (uniqueRows.length) {
      const { error: tErr } = await supabase.from("syllabus_topics").insert(uniqueRows);
      if (tErr) throw new Error(`Insert topics for unit ${title}: ${tErr.message}`);
      topicCount += uniqueRows.length;
    }
  }
  return topicCount;
}

async function seedSem1Curated() {
  console.log("Seeding curated Sem 1 2024 NEP (keeping existing intact)...");
  const versionLabel = "2024-25 NEP (Sem I)";
  for (const progCode of ["BSC_IT", "BSC_CS"]) {
    const prog = await ensureProgram(progCode);
    const term = await ensureTerm(prog.id, 1);
    const conf = SEM1_2024[progCode];
    let sc = 0, tc = 0;
    for (const subj of conf.subjects) {
      const s = await ensureSubject(term.id, prog.id, subj.name, subj.code, "2024 NEP");
      const vId = await ensureVersion(s.id, versionLabel, conf.sourceRef, true);
      tc += await replaceUnitsAndTopics(s.id, vId, subj.units);
      sc++;
      console.log(`  [${progCode} Sem1] ${s.name}`);
    }
    console.log(`  => ${sc} subjects, ${tc} topics`);
  }
}

async function seedFromFiles() {
  const cache = new Map();
  const readFile = (file) => {
    if (cache.has(file)) return cache.get(file);
    const p = path.join(SYLLABI_DIR, file);
    if (!fs.existsSync(p)) { cache.set(file, null); return null; }
    const txt = fs.readFileSync(p, "utf8");
    cache.set(file, txt);
    return txt;
  };

  for (const spec of FILE_SPECS) {
    const txt = readFile(spec.file);
    if (!txt) { console.warn(`Skip missing ${spec.file}`); continue; }
    console.log(`Parsing ${spec.file} (${spec.program} ${spec.scheme} sems ${spec.sems.join(",")})...`);
    let courses;
    if (spec.scheme === "2016") {
      const isBsccs2016 = spec.program === "BSC_CS";
      courses = isBsccs2016 ? parseBsccs2016(txt, spec.sems) : parse2016(txt);
    } else {
      courses = parse2024(txt, spec.sems);
    }
    // keep only target semesters
    courses = courses.filter((c) => c.sem && spec.sems.includes(c.sem));
    // for 2024-nep, skip sem 1 (curated) to avoid overriding curated quality/labels
    if (spec.scheme === "2024-nep") courses = courses.filter((c) => c.sem !== 1);

    const prog = await ensureProgram(spec.program);
    for (const sem of spec.sems) await ensureTerm(prog.id, sem);

    const bySem = new Map();
    for (const c of courses) {
      if (!bySem.has(c.sem)) bySem.set(c.sem, []);
      bySem.get(c.sem).push(c);
    }

    for (const sem of spec.sems) {
      if (spec.scheme === "2024-nep" && sem === 1) continue; // curated
      const list = bySem.get(sem) || [];
      if (!list.length) { console.log(`  No parsed courses for ${spec.program} sem ${sem} in ${spec.file}`); continue; }
      const term = await ensureTerm(prog.id, sem);
      let sc = 0, tc = 0;
      for (const course of list) {
        const versionLabel = spec.scheme === "2016"
          ? `2016 Syllabus (Sem ${sem})`
          : `2024-25 NEP (Sem ${sem})`;
        // Determine if making current: prefer 2024 NEP as current when available, else 2016
        const makeCurrent = spec.scheme === "2024-nep" ? true : false; // we'll adjust: if 2024 exists for subject later, fine; for sem 5-6 2016 becomes current below
        const schemeTag = spec.scheme === "2016" ? "2016" : "2024 NEP";
        const subjectRes = await ensureSubject(term.id, prog.id, course.name, course.code, schemeTag);
        // if we reused an existing subject and this is 2016 but existing was likely 2024-named context? hard to know; still safe to add version
        const vId = await ensureVersion(subjectRes.id, versionLabel, spec.source, makeCurrent);
        // if 2016 and no current version set at all, make current
        if (spec.scheme === "2016") {
          const { data: cur } = await supabase.from("syllabus_versions").select("id").eq("subject_id", subjectRes.id).eq("is_current", true).maybeSingle();
          if (!cur) await supabase.from("syllabus_versions").update({ is_current: true }).eq("id", vId);
        }
        if (spec.scheme === "2024-nep") {
          // ensure this 2024 version is current over any 2016
          await supabase.from("syllabus_versions").update({ is_current: false }).eq("subject_id", subjectRes.id).neq("id", vId);
          await supabase.from("syllabus_versions").update({ is_current: true }).eq("id", vId);
        }
        tc += await replaceUnitsAndTopics(subjectRes.id, vId, course.units || []);
        sc++;
      }
      console.log(`  [${spec.program} Sem ${sem} ${spec.scheme}] seeded ${sc} subjects, ${tc} topics`);
    }
  }
}

async function summary() {
  for (const progCode of ["BSC_IT", "BSC_CS"]) {
    const prog = await ensureProgram(progCode);
    const { data: terms } = await supabase.from("academic_terms").select("id,semester_no").eq("program_id", prog.id).order("semester_no");
    console.log(`\nSummary ${progCode}:`);
    for (const t of terms || []) {
      const { count } = await supabase.from("subjects").select("id", { count: "exact", head: true }).eq("academic_term_id", t.id);
      console.log(`  Sem ${t.semester_no}: ${count || 0} subjects`);
    }
  }
}

async function main() {
  console.log("Seeding all syllabi (BSc CS/IT, Sem 1-6, 2024 NEP + 2016 where available)...\n");
  await seedSem1Curated();
  await seedFromFiles();
  await summary();
  console.log("\nDone. Note: 2024 NEP Sem 5-6 not found on e-next (TY 2024 not listed) and were not seeded.");
}

main().catch((e) => { console.error(e); process.exit(1); });
