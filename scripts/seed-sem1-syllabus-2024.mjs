import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}
const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const VERSION_LABEL = "2024-25 NEP (Sem I)";
const SOURCE_REF_IT = "e-next.in MU BSc IT Sem I 2024 NEP syllabus (FY-BSC-IT Syllabus EF-2024-25 NEP). Source: https://e-next.in/view/1_lMWlyxO0Bg4_owCIMp4gj0UYkTRvRwQ";
const SOURCE_REF_CS = "e-next.in MU BSc CS Sem I 2024 NEP syllabus (FY-BSC-CS Syllabus EF-2024-25 NEP). Source: https://e-next.in/view/1F5KkgtP_StyWInl2_Ht4qqOQ3A3m56rm";

function norm(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const data = {
  BSC_IT: {
    sourceRef: SOURCE_REF_IT,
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
    sourceRef: SOURCE_REF_CS,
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

async function getProgramAndTerm(programCode) {
  const { data: prog, error: pErr } = await supabase.from("programs").select("id,code").eq("code", programCode).single();
  if (pErr || !prog) throw new Error(`Program ${programCode} not found: ${pErr?.message}`);
  const { data: term, error: tErr } = await supabase.from("academic_terms").select("id,semester_no").eq("program_id", prog.id).eq("semester_no", 1).single();
  if (tErr || !term) throw new Error(`Sem 1 term for ${programCode} not found: ${tErr?.message}`);
  return { program: prog, term };
}

async function ensureSubject(termId, programId, subject) {
  const { data: existing } = await supabase.from("subjects").select("id,name,code").eq("academic_term_id", termId).eq("name", subject.name).maybeSingle();
  if (existing) return existing.id;
  const { data: inserted, error } = await supabase.from("subjects").insert({
    program_id: programId, academic_term_id: termId, code: subject.code || null, name: subject.name,
  }).select("id").single();
  if (error) throw new Error(`Insert subject ${subject.name}: ${error.message}`);
  return inserted.id;
}

async function ensureVersion(subjectId, sourceRef) {
  await supabase.from("syllabus_versions").update({ is_current: false }).eq("subject_id", subjectId).eq("is_current", true).neq("version_label", VERSION_LABEL);
  const { data: existing } = await supabase.from("syllabus_versions").select("id").eq("subject_id", subjectId).eq("version_label", VERSION_LABEL).maybeSingle();
  if (existing) {
    await supabase.from("syllabus_versions").update({ source_ref: sourceRef, status: "active", is_current: true }).eq("id", existing.id);
    return existing.id;
  }
  const { data: inserted, error } = await supabase.from("syllabus_versions").insert({
    subject_id: subjectId, version_label: VERSION_LABEL, source_ref: sourceRef, status: "active", is_current: true,
  }).select("id").single();
  if (error) throw new Error(`Insert version for subject ${subjectId}: ${error.message}`);
  return inserted.id;
}

async function replaceUnitsAndTopics(subjectId, versionId, units) {
  const { error: delTopicsErr } = await supabase.from("syllabus_topics").delete().eq("syllabus_version_id", versionId);
  if (delTopicsErr) throw new Error(`Delete topics: ${delTopicsErr.message}`);
  const { error: delUnitsErr } = await supabase.from("syllabus_units").delete().eq("syllabus_version_id", versionId);
  if (delUnitsErr) throw new Error(`Delete units: ${delUnitsErr.message}`);

  for (const unit of units) {
    const { data: u, error: uErr } = await supabase.from("syllabus_units").insert({
      syllabus_version_id: versionId, unit_no: unit.unit_no, title: unit.title,
    }).select("id").single();
    if (uErr) throw new Error(`Insert unit ${unit.unit_no} (${unit.title}): ${uErr.message}`);
    const topics = (unit.topics || []).map((name, idx) => ({
      syllabus_unit_id: u.id, syllabus_version_id: versionId, subject_id: subjectId,
      name, normalized_name: norm(name), sequence_no: idx + 1,
    }));
    const seen = new Set();
    for (const t of topics) {
      let key = t.normalized_name; let suffix = 2;
      while (seen.has(key)) { key = `${t.normalized_name} ${suffix++}`; }
      seen.add(key); t.normalized_name = key;
    }
    if (topics.length) {
      const { error: tErr } = await supabase.from("syllabus_topics").insert(topics);
      if (tErr) throw new Error(`Insert topics for unit ${unit.title}: ${tErr.message}`);
    }
  }
}

async function seedProgram(programCode) {
  const { program, term } = await getProgramAndTerm(programCode);
  const conf = data[programCode];
  let subjectCount = 0, topicCount = 0;
  for (const subj of conf.subjects) {
    const subjectId = await ensureSubject(term.id, program.id, subj);
    const versionId = await ensureVersion(subjectId, conf.sourceRef);
    await replaceUnitsAndTopics(subjectId, versionId, subj.units);
    subjectCount++;
    topicCount += subj.units.reduce((n,u)=>n+(u.topics?.length||0),0);
    console.log(`  seeded: ${subj.name} (${subj.units.length} units)`);
  }
  return { subjectCount, topicCount };
}

async function main() {
  console.log(`Seeding Sem 1 syllabus (${VERSION_LABEL})...`);
  for (const code of ["BSC_IT", "BSC_CS"]) {
    console.log(`Program ${code}:`);
    const r = await seedProgram(code);
    console.log(`  => ${r.subjectCount} subjects, ${r.topicCount} topics`);
  }
  console.log("Done.");
}

main().catch((e) => { console.error(e); process.exit(1); });
