import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const BASE = "https://e-next.in";
const SOURCES = [
  { programCode: "BSC_IT", schemeYear: "2016", schemeMatch: "2016", semMin: 1, semMax: 6, path: "/question-papers/mu/bsc-it/2016" },
  { programCode: "BSC_CS", schemeYear: "2016", schemeMatch: "2016", semMin: 1, semMax: 6, path: "/question-papers/mu/bsc-cs/2016" },
];

function norm(s) {
  return String(s || "").toLowerCase().replace(/&amp;/g, "&").replace(/[^a-z0-9]+/g, " ").trim();
}
function absUrl(href) {
  if (!href) return null;
  try { return new URL(href, BASE).toString(); } catch { return null; }
}
function stripTags(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function decodeEntities(s) {
  return String(s || "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ");
}

async function fetchHtml(urlStr) {
  const res = await fetch(urlStr, { headers: { "user-agent": "campus-mvp-ingest/1.0" } });
  if (!res.ok) throw new Error(`Fetch failed ${res.status} ${urlStr}`);
  return await res.text();
}

function extractSubjectLinks(semHtml) {
  const rows = [];
  const trRe = /<tr[\s\S]*?<\/tr>/gi;
  let m;
  while ((m = trRe.exec(semHtml))) {
    const tr = m[0];
    const hrefM = tr.match(/href=['"]([^'"]+)['"][^>]*>\s*Click Here\s*<\/a>/i);
    if (!hrefM) continue;
    const href = absUrl(hrefM[1]);
    if (!href || !href.includes("/question-papers/mu/")) continue;
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => stripTags(x[1]));
    const nameCell = tds.find((t) => /#\d+/.test(t) || (t && t !== "Click Here" && !/^No$/i.test(t) && !/Semester/i.test(t) && t.length > 2));
    let name = nameCell || "";
    name = decodeEntities(name).replace(/^#\d+\s*/, "").trim();
    if (!name) {
      const slug = href.split("/").filter(Boolean).pop() || "";
      name = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    rows.push({ name, url: href });
  }
  const seen = new Set();
  return rows.filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true)));
}

function extractMaterialRows(html) {
  const rows = [];
  const trRe = /<tr[\s\S]*?<\/tr>/gi;
  let m;
  while ((m = trRe.exec(html))) {
    const tr = m[0];
    if (!/<a\s/i.test(tr)) continue;
    const linkM = tr.match(/href=['"]([^'"]+)['"][^>]*>\s*(View|Click Here)\s*<\/a>/i);
    if (!linkM) continue;
    const href = absUrl(linkM[1]);
    if (!href) continue;
    const action = linkM[2].toLowerCase();
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => stripTags(x[1]));
    let name = tds.find((t, idx) => idx > 0 && t && !/^No$/i.test(t) && !/^(View|Click Here)$/i.test(t) && !/Action/i.test(t) && !/^Notes Name$/i.test(t)) || tds[1] || "";
    name = decodeEntities(name).replace(/^#\d+\s*/, "").trim();
    rows.push({ name, url: href, action });
  }
  return rows;
}

function splitSections(html) {
  const hRe = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  const heads = [];
  let m;
  while ((m = hRe.exec(html))) {
    heads.push({ title: stripTags(m[1]), index: m.index, after: hRe.lastIndex });
  }
  if (!heads.length) return [{ title: "Question Papers", html }];
  const sections = [];
  for (let i = 0; i < heads.length; i++) {
    const start = heads[i].after;
    const end = i + 1 < heads.length ? heads[i + 1].index : html.length;
    sections.push({ title: heads[i].title || "Question Papers", html: html.slice(start, end) });
  }
  return sections;
}

function parsePaperMeta(title = "") {
  const t = String(title || "").toUpperCase();
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  let examSession = null;
  let paperYear = null;
  for (const m of months) {
    const re = new RegExp(`\\b${m}\\s*([0-9]{2,4})\\b`);
    const mm = t.match(re);
    if (mm) {
      examSession = m;
      let y = parseInt(mm[1], 10);
      if (mm[1].length === 2) y = y >= 70 ? 1900 + y : 2000 + y;
      paperYear = Number.isFinite(y) ? y : null;
      break;
    }
  }
  if (!paperYear) {
    const y2 = t.match(/\b(20[0-9]{2}|19[0-9]{2})\b/);
    if (y2) paperYear = parseInt(y2[1], 10);
  }
  return { examSession, paperYear };
}

async function collectSubjectMaterials(subjectPageUrl, context, depth = 0) {
  const html = await fetchHtml(subjectPageUrl);
  const out = [];
  const sections = splitSections(html);
  for (const sec of sections) {
    const secTitle = sec.title || "Question Papers";
    if (/join our group|adblock detected/i.test(secTitle)) continue;
    const rows = extractMaterialRows(sec.html);
    for (const row of rows) {
      if (!row.url) continue;
      if (/\/join-our-group/i.test(row.url)) continue;
      const isFolder = row.action === "click here" || (/\/question-papers\/mu\//.test(row.url) && !/\/view\//.test(row.url) && row.url !== subjectPageUrl);
      if (isFolder) {
        if (depth >= 1) {
          out.push({
            title: row.name || "Folder",
            source_url: row.url,
            access_reference: row.url,
            observed_section: { ...context, section: secTitle, kind: "folder" },
            observed_labels: { section: secTitle, name: row.name },
          });
        } else {
          try {
            const nested = await collectSubjectMaterials(row.url, { ...context, parent: row.name || "Folder" }, depth + 1);
            for (const n of nested) {
              out.push({
                ...n,
                observed_section: { ...(n.observed_section || {}), section: secTitle },
                observed_labels: { ...(n.observed_labels || {}), section: secTitle, folder: row.name },
              });
            }
          } catch (e) {
            console.warn("  nested fetch failed", row.url, e.message);
          }
        }
      } else {
        const meta = parsePaperMeta(row.name);
        out.push({
          title: row.name || "Question Paper",
          source_url: row.url,
          access_reference: row.url,
          paper_year: meta.paperYear,
          exam_session: meta.examSession,
          observed_section: { ...context, section: secTitle },
          observed_labels: { section: secTitle, name: row.name },
        });
      }
    }
  }
  const seen = new Set();
  return out.filter((r) => (seen.has(r.source_url) ? false : (seen.add(r.source_url), true)));
}

async function getProgramByCode(code) {
  const { data, error } = await supabase.from("programs").select("id, code, name").eq("code", code).maybeSingle();
  if (error) throw error;
  return data;
}
async function getTerm(programId, semesterNo) {
  const { data, error } = await supabase.from("academic_terms").select("id, semester_no").eq("program_id", programId).eq("semester_no", semesterNo).maybeSingle();
  if (error) throw error;
  return data;
}
async function getSubjectsWithVersion(programId, termId, schemeMatch) {
  const { data: subjects, error: sErr } = await supabase.from("subjects").select("id, name, code").eq("program_id", programId).eq("academic_term_id", termId);
  if (sErr) throw sErr;
  const out = [];
  const needle = String(schemeMatch || "").toLowerCase();
  for (const s of subjects || []) {
    const { data: svs, error: vErr } = await supabase
      .from("syllabus_versions")
      .select("id, version_label, is_current")
      .eq("subject_id", s.id);
    if (vErr) throw vErr;
    const sv = (svs || []).find((v) => String(v.version_label || "").toLowerCase().includes(needle));
    if (sv) out.push({ ...s, syllabus_version_id: sv.id, version_label: sv.version_label });
  }
  return out;
}

function scoreName(a, b) {
  const na = norm(a), nb = norm(b);
  if (!na || !nb) return 0;
  if (na === nb) return 100;
  if (na.includes(nb) || nb.includes(na)) return 80;
  const as = new Set(na.split(" ").filter((x) => x.length > 2));
  const bs = new Set(nb.split(" ").filter((x) => x.length > 2));
  let inter = 0;
  for (const x of as) if (bs.has(x)) inter++;
  const union = new Set([...as, ...bs]).size || 1;
  return Math.round((inter / union) * 70);
}

function matchSubject(dbSubjects, enextName) {
  let best = null, bestScore = 0;
  for (const s of dbSubjects) {
    const sc = Math.max(scoreName(s.name, enextName), scoreName(s.code || "", enextName));
    if (sc > bestScore) { best = s; bestScore = sc; }
  }
  return bestScore >= 45 ? { subject: best, score: bestScore } : { subject: null, score: bestScore };
}

async function upsertResource(row) {
  const payload = {
    subject_id: row.subject_id || null,
    applied_type: "PYQ",
    title: row.title || null,
    academic_year: row.academic_year || null,
    source_name: "e-next.in",
    source_url: row.source_url,
    observed_section: row.observed_section || null,
    observed_labels: row.observed_labels || null,
    access_reference: row.access_reference || row.source_url,
    content_hash: null,
    discovery_run_id: null,
    status: "active",
    last_seen_at: new Date().toISOString(),
    is_active: true,
  };
  const { data: existing, error: selErr } = await supabase
    .from("resources")
    .select("id")
    .eq("source_url", row.source_url)
    .maybeSingle();
  if (selErr) throw selErr;
  let resourceId = existing?.id || null;
  if (resourceId) {
    const { error } = await supabase.from("resources").update(payload).eq("id", resourceId);
    if (error) throw error;
  } else {
    const { data: inserted, error } = await supabase.from("resources").insert(payload).select("id").single();
    if (error) throw error;
    resourceId = inserted?.id || null;
  }
  return resourceId;
}

async function upsertPyqPaper({ resourceId, subjectId, paperYear, examSession, title }) {
  if (!resourceId) return;
  const payload = {
    resource_id: resourceId,
    subject_id: subjectId || null,
    paper_year: Number.isFinite(paperYear) ? paperYear : null,
    exam_session: examSession || null,
    file_hash: null,
    text_status: "pending",
    analysis_status: "pending",
    analysis_version: null,
    stale_reason: null,
    notes: title ? `Discovered from e-next: ${title}` : "Discovered from e-next",
  };
  const { data: existing, error: selErr } = await supabase
    .from("pyq_papers")
    .select("id")
    .eq("resource_id", resourceId)
    .maybeSingle();
  if (selErr) throw selErr;
  if (existing?.id) {
    const { error } = await supabase.from("pyq_papers").update({
      subject_id: payload.subject_id,
      paper_year: payload.paper_year,
      exam_session: payload.exam_session,
      notes: payload.notes,
      updated_at: new Date().toISOString(),
    }).eq("id", existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("pyq_papers").insert(payload);
    if (error) throw error;
  }
}

async function main() {
  let total = 0, matched = 0, unmatched = 0, papers = 0;
  for (const src of SOURCES) {
    const program = await getProgramByCode(src.programCode);
    if (!program) { console.warn("Program not found", src.programCode); continue; }
    for (let sem = src.semMin; sem <= src.semMax; sem++) {
      const term = await getTerm(program.id, sem);
      if (!term) { console.warn("Term missing", src.programCode, sem); continue; }
      const dbSubjects = await getSubjectsWithVersion(program.id, term.id, src.schemeMatch);
      const semUrl = `${BASE}${src.path}/sem${sem}`;
      console.log(`\n[${src.programCode} ${src.schemeYear} Sem ${sem}] ${semUrl}`);
      let semHtml;
      try { semHtml = await fetchHtml(semUrl); } catch (e) { console.warn("  sem fetch failed", e.message); continue; }
      const subjLinks = extractSubjectLinks(semHtml);
      console.log(`  subjects on page: ${subjLinks.length}, db subjects (2016): ${dbSubjects.length}`);
      for (const sj of subjLinks) {
        const match = matchSubject(dbSubjects, sj.name);
        if (!match.subject) {
          console.warn(`  UNMATCHED: ${sj.name}`);
        } else {
          console.log(`  matched: ${sj.name} -> ${match.subject.name} (${match.score})`);
        }
        let materials = [];
        try {
          materials = await collectSubjectMaterials(sj.url, {
            program: src.programCode,
            semester: sem,
            scheme: src.schemeYear,
            enext_subject: sj.name,
            enext_subject_url: sj.url,
          }, 0);
        } catch (e) {
          console.warn(`  subject fetch failed ${sj.url}`, e.message);
          continue;
        }
        for (const mat of materials) {
          try {
            const resourceId = await upsertResource({
              ...mat,
              subject_id: match.subject ? match.subject.id : null,
              academic_year: src.schemeYear,
              observed_labels: { ...(mat.observed_labels || {}), program: src.programCode, semester: sem, scheme: src.schemeYear, enext_subject: sj.name, db_subject: match.subject?.name || null, kind: "question-paper" },
            });
            if (resourceId) {
              await upsertPyqPaper({
                resourceId,
                subjectId: match.subject ? match.subject.id : null,
                paperYear: mat.paper_year,
                examSession: mat.exam_session,
                title: mat.title,
              });
              papers++;
            }
            total++;
            if (match.subject) matched++; else unmatched++;
          } catch (e) {
            console.warn("  upsert failed", mat.source_url, e.message);
          }
        }
      }
    }
  }
  console.log(`\nDone. upserted PYQ resources: ${total} (matched subject: ${matched}, unmatched: ${unmatched}, pyq_papers: ${papers})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
