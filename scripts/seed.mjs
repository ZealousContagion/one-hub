/**
 * One Hub · demo data seed
 *
 *   node --env-file=.env.local scripts/seed.mjs
 *
 * Creates 12 accounts and a realistic set of Hub data: rooms, equipment,
 * bookings, loans, visitors, events, notices and showcase projects.
 * It wipes the module tables first, so it is safe to re-run while developing.
 * Never run this against a production project.
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const allowDemoSeed = process.env.ALLOW_DEMO_SEED === "true";
const allowedProjectRef = process.env.SEED_ALLOWED_PROJECT_REF;

if (!url || !serviceKey) {
  console.error(
    "\nMissing environment variables.\nRun with: node --env-file=.env.local scripts/seed.mjs\n",
  );
  process.exit(1);
}

if (!allowDemoSeed || !allowedProjectRef) {
  console.error(
    "\nRefusing to seed: set ALLOW_DEMO_SEED=true and SEED_ALLOWED_PROJECT_REF to the disposable staging project ref.",
  );
  process.exit(1);
}

let seedProjectRef;
try {
  seedProjectRef = new URL(url).hostname.split(".")[0];
} catch {
  console.error("\nInvalid NEXT_PUBLIC_SUPABASE_URL.");
  process.exit(1);
}
if (seedProjectRef !== allowedProjectRef) {
  console.error(
    `\nRefusing to seed: ${url} does not match allowed staging project ref ${allowedProjectRef}.`,
  );
  process.exit(1);
}

const db = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PASSWORD = "OneHub2026!";
const HUB = "+02:00";

const hubDate = (offset = 0) => {
  const date = new Date(Date.now() + offset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Harare",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
};

const at = (dayOffset, time) => new Date(`${hubDate(dayOffset)}T${time}:00${HUB}`).toISOString();
const minutesFromNow = (mins) => new Date(Date.now() + mins * 60_000).toISOString();

async function ensureUser({ email, full_name, role, phone }) {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name, role, phone },
  });

  let id = data?.user?.id;

  if (error) {
    const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
    const existing = list?.users?.find((user) => user.email === email);
    if (!existing) throw new Error(`Could not create or find ${email}: ${error.message}`);
    id = existing.id;
    await db.auth.admin.updateUserById(id, {
      password: PASSWORD,
      user_metadata: { full_name, role, phone },
    });
  }

  // Keep the profile in sync on re-runs (the trigger only fires on insert).
  const { error: profileError } = await db
    .from("profiles")
    .upsert({ id, full_name, email, role, phone, is_blocked: false }, { onConflict: "id" });
  if (profileError) throw profileError;

  return id;
}

async function wipe() {
  const tables = [
    "event_rsvps",
    "bookings",
    "loans",
    "visitors",
    "staff_status",
    "notices",
    "events",
    "showcase_projects",
    "assets",
    "asset_categories",
    "resources",
  ];

  for (const table of tables) {
    const key = table === "staff_status"
      ? "user_id"
      : table === "event_rsvps"
        ? "event_id"
        : "id";
    const { error } = await db.from(table).delete().not(key, "is", null);
    if (error) {
      throw new Error(`Could not clear ${table}: ${error.message}`);
    }
  }
}

async function main() {
  console.log("\nOne Hub seed →", url);
  console.log("Wiping module tables…");
  await wipe();

  console.log("Creating accounts…");
  const admin = await ensureUser({
    email: "admin@innovhub.uz.ac.zw",
    full_name: "WT Chigwende",
    role: "admin",
    phone: "+263 772 000 001",
  });
  const rudo = await ensureUser({
    email: "rudo@innovhub.uz.ac.zw",
    full_name: "Rudo Chikafu",
    role: "staff",
    phone: "+263 772 000 002",
  });
  const tapiwa = await ensureUser({
    email: "tapiwa@innovhub.uz.ac.zw",
    full_name: "Tapiwa Ncube",
    role: "staff",
    phone: "+263 772 000 003",
  });
  const nyasha = await ensureUser({
    email: "nyasha@innovhub.uz.ac.zw",
    full_name: "Nyasha Dube",
    role: "staff",
    phone: "+263 772 000 004",
  });
  const students = {};
  for (const [index, name] of [
    "Tanaka Moyo",
    "Chiedza Banda",
    "Farai Mutasa",
    "Kudzai Sibanda",
    "Rutendo Mhaka",
    "Simba Chari",
  ].entries()) {
    const email = `${name.split(" ")[0].toLowerCase()}@students.uz.ac.zw`;
    students[name] = await ensureUser({
      email,
      full_name: name,
      role: "student",
      phone: `+263 77${index} 100 10${index}`,
    });
  }
  const studentIds = Object.values(students);

  console.log("Creating spaces…");
  const { data: resources, error: resourceError } = await db
    .from("resources")
    .insert([
      {
        name: "Meeting Room 1",
        slug: "meeting-room-1",
        kind: "room",
        capacity: 8,
        location: "First floor",
        amenities: ["TV", "Whiteboard", "Projector"],
        sort_order: 1,
      },
      {
        name: "Podcast Room",
        slug: "podcast-room",
        kind: "room",
        capacity: 3,
        location: "First floor",
        amenities: ["Microphones", "Acoustic panels", "Mixing desk"],
        sort_order: 2,
      },
      {
        name: "Maker Lab",
        slug: "maker-lab",
        kind: "room",
        capacity: 6,
        location: "Ground floor",
        amenities: ["3D printer", "Soldering station", "Power tools"],
        sort_order: 3,
      },
      {
        name: "Hot Desks",
        slug: "hot-desks",
        kind: "desk_pool",
        capacity: 5,
        location: "Open area",
        amenities: ["Power", "Monitor", "WiFi"],
        sort_order: 4,
      },
    ])
    .select("id, slug, name");

  if (resourceError) throw resourceError;
  const room = Object.fromEntries(resources.map((row) => [row.slug, row.id]));

  console.log("Creating categories and equipment…");
  const { data: categories, error: categoryError } = await db
    .from("asset_categories")
    .insert([
      { name: "Audio visual" },
      { name: "Cables" },
      { name: "Cameras" },
      { name: "Kits" },
      { name: "Tools" },
    ])
    .select("id, name");
  if (categoryError) throw categoryError;
  const category = Object.fromEntries(categories.map((row) => [row.name, row.id]));

  const assets = [
    ["Epson projector", "Audio visual", "V11H982040"],
    ["HDMI cable 2 m", "Cables", null],
    ["HDMI cable 5 m", "Cables", null],
    ["Canon EOS camera", "Cameras", "CN-2451-88"],
    ["Camera tripod", "Cameras", null],
    ["Meta Quest 3 headset", "Audio visual", "MQ3-77A1"],
    ["Arduino starter kit", "Kits", "ARD-KIT-01"],
    ["Arduino sensor kit", "Kits", "ARD-SEN-02"],
    ["Soldering iron", "Tools", "SLD-30W"],
    ["Label printer", "Tools", "LP-200"],
  ];

  const { data: assetRows, error: assetError } = await db
    .from("assets")
    .insert(
      assets.map(([name, cat, serial], index) => ({
        code: `IH-AST-${String(index + 1).padStart(4, "0")}`,
        name,
        category_id: category[cat],
        serial_no: serial,
      })),
    )
    .select("id, code, name");
  if (assetError) throw assetError;
  const assetByCode = Object.fromEntries(assetRows.map((row) => [row.code, row.id]));

  console.log("Creating bookings…");
  const { error: bookingError } = await db.from("bookings").insert([
    {
      resource_id: room["podcast-room"],
      user_id: rudo,
      starts_at: minutesFromNow(-20),
      ends_at: minutesFromNow(40),
      purpose: "Recording the heritage podcast intro",
      status: "checked_in",
      checked_in_at: minutesFromNow(-18),
      created_by: rudo,
    },
    {
      resource_id: room["meeting-room-1"],
      user_id: students["Tanaka Moyo"],
      starts_at: at(0, "09:00"),
      ends_at: at(0, "10:00"),
      purpose: "Heritage Lens sprint review",
      status: "booked",
      created_by: students["Tanaka Moyo"],
    },
    {
      resource_id: room["meeting-room-1"],
      user_id: tapiwa,
      starts_at: at(0, "11:00"),
      ends_at: at(0, "12:00"),
      purpose: "Funder briefing — grant milestones",
      status: "booked",
      created_by: tapiwa,
    },
    {
      resource_id: room["maker-lab"],
      user_id: students["Farai Mutasa"],
      starts_at: at(0, "13:00"),
      ends_at: at(0, "16:00"),
      purpose: "3D printing the sculpture mounts",
      status: "booked",
      created_by: students["Farai Mutasa"],
    },
    {
      resource_id: room["hot-desks"],
      user_id: students["Chiedza Banda"],
      starts_at: at(0, "08:00"),
      ends_at: at(0, "12:00"),
      purpose: "Deep work: thesis chapter",
      status: "booked",
      created_by: students["Chiedza Banda"],
    },
    {
      resource_id: room["meeting-room-1"],
      user_id: students["Kudzai Sibanda"],
      starts_at: at(1, "10:00"),
      ends_at: at(1, "11:00"),
      purpose: "Ecology app user testing",
      status: "booked",
      created_by: students["Kudzai Sibanda"],
    },
    {
      resource_id: room["maker-lab"],
      user_id: nyasha,
      starts_at: at(1, "09:00"),
      ends_at: at(1, "12:00"),
      purpose: "E-waste repair workshop prep",
      status: "booked",
      created_by: nyasha,
    },
    {
      resource_id: room["podcast-room"],
      user_id: students["Rutendo Mhaka"],
      starts_at: at(2, "14:00"),
      ends_at: at(2, "15:30"),
      purpose: "Recording the student founder series",
      status: "booked",
      created_by: students["Rutendo Mhaka"],
    },
  ]);
  if (bookingError) throw bookingError;

  console.log("Creating loans…");
  const { error: loanError } = await db.from("loans").insert([
    {
      asset_id: assetByCode["IH-AST-0001"],
      borrower_user_id: tapiwa,
      issued_by: rudo,
      due_at: at(2, "17:00"),
      time_out: at(-1, "09:00"),
      condition_out: "Good, with case",
      status: "open",
    },
    {
      asset_id: assetByCode["IH-AST-0004"],
      borrower_user_id: students["Farai Mutasa"],
      issued_by: rudo,
      due_at: at(-3, "17:00"),
      time_out: at(-8, "10:30"),
      condition_out: "Good",
      status: "overdue",
    },
    {
      asset_id: assetByCode["IH-AST-0007"],
      borrower_user_id: students["Simba Chari"],
      issued_by: nyasha,
      due_at: at(5, "17:00"),
      time_out: at(-1, "13:15"),
      condition_out: "Sealed box",
      status: "open",
    },
    {
      asset_id: assetByCode["IH-AST-0002"],
      borrower_user_id: students["Tanaka Moyo"],
      issued_by: rudo,
      due_at: at(-6, "17:00"),
      time_out: at(-8, "10:15"),
      time_in: at(-6, "15:40"),
      condition_out: "Good",
      condition_in: "Good",
      status: "returned",
    },
    {
      asset_id: assetByCode["IH-AST-0009"],
      borrower_user_id: nyasha,
      issued_by: rudo,
      due_at: at(-10, "17:00"),
      time_out: at(-12, "09:00"),
      time_in: at(-10, "16:20"),
      condition_out: "Good",
      condition_in: "Tip worn",
      status: "returned",
    },
  ]);
  if (loanError) throw loanError;

  console.log("Creating staff status…");
  const { error: statusError } = await db.from("staff_status").insert([
    { user_id: rudo, state: "in_office", free_until: at(0, "11:00"), note: "At the front desk" },
    { user_id: tapiwa, state: "in_meeting", busy_until: at(0, "14:00"), note: "Funder briefing" },
    { user_id: nyasha, state: "wfh", note: "Working on the workshop plan" },
    { user_id: admin, state: "out", note: "At the Directorate" },
  ]);
  if (statusError) throw statusError;

  console.log("Creating visitors…");
  const { error: visitorError } = await db.from("visitors").insert([
    {
      full_name: "Tendai Moyo",
      phone: "+263 771 555 010",
      host_user_id: rudo,
      purpose: "Meeting about the heritage app",
      checked_in_by: rudo,
      notified_at: minutesFromNow(-25),
      badge_code: "VIS-A1B2C3",
      time_in: minutesFromNow(-25),
    },
    {
      full_name: "Grace Nyamupfukudza",
      phone: "+263 772 555 011",
      host_user_id: tapiwa,
      purpose: "Grant site visit",
      checked_in_by: rudo,
      notified_at: minutesFromNow(-70),
      badge_code: "VIS-D4E5F6",
      time_in: minutesFromNow(-70),
    },
    {
      full_name: "Blessing Mabika",
      phone: "+263 773 555 012",
      host_user_id: admin,
      purpose: "Demo of the One Hub platform",
      checked_in_by: rudo,
      notified_at: minutesFromNow(-120),
      badge_code: "VIS-G7H8I9",
      time_in: minutesFromNow(-120),
    },
    {
      full_name: "Peter Chigumba",
      host_user_id: nyasha,
      purpose: "Delivering 3D printer filament",
      checked_in_by: rudo,
      badge_code: "VIS-J1K2L3",
      time_in: at(-1, "09:10"),
      time_out: at(-1, "09:35"),
    },
    {
      full_name: "Memory Zhou",
      host_user_id: rudo,
      purpose: "Interview for the podcast",
      checked_in_by: rudo,
      badge_code: "VIS-M4N5O6",
      time_in: at(-1, "14:00"),
      time_out: at(-1, "15:20"),
    },
  ]);
  if (visitorError) throw visitorError;

  console.log("Creating events…");
  const { data: events, error: eventError } = await db
    .from("events")
    .insert([
      {
        title: "Induction for the new cohort",
        description: "Orientation, safety briefing and a tour of the Maker Lab.",
        starts_at: at(-4, "10:00"),
        ends_at: at(-4, "12:00"),
        venue: "Maker Lab",
        category: "Community",
        created_by: rudo,
      },
      {
        title: "Pitch practice: Demo Day prep",
        description: "Five-minute pitches with feedback from staff.",
        starts_at: at(-2, "14:00"),
        ends_at: at(-2, "16:00"),
        venue: "Meeting Room 1",
        category: "Workshop",
        created_by: tapiwa,
      },
      {
        title: "Design review: Heritage Lens",
        description: "Walk through the sculpture recognition flow and the offline mode.",
        starts_at: at(0, "10:00"),
        ends_at: at(0, "11:00"),
        venue: "Meeting Room 1",
        category: "Talk",
        created_by: rudo,
      },
      {
        title: "Maker Lab open hours",
        description: "Printing, soldering and repairs. Bring your own filament.",
        starts_at: at(0, "14:00"),
        ends_at: at(0, "16:00"),
        venue: "Maker Lab",
        category: "Community",
        created_by: nyasha,
      },
      {
        title: "AI for Heritage Hackathon",
        description: "Two days building tools for museums, archives and heritage sites. Teams of three.",
        starts_at: at(2, "09:00"),
        ends_at: at(2, "17:00"),
        venue: "Maker Lab",
        category: "Hackathon",
        created_by: admin,
      },
      {
        title: "Funder briefing and site visit",
        description: "Progress on the five Hub projects, with a live demo of One Hub.",
        starts_at: at(3, "11:00"),
        ends_at: at(3, "13:00"),
        venue: "Meeting Room 1",
        category: "Talk",
        created_by: admin,
      },
      {
        title: "Grant writing clinic",
        description: "Bring a draft. Leave with a reviewed budget and a stronger problem statement.",
        starts_at: at(7, "10:00"),
        ends_at: at(7, "12:00"),
        venue: "Meeting Room 1",
        category: "Workshop",
        created_by: tapiwa,
      },
      {
        title: "E-waste repair workshop",
        description: "Fix a laptop, revive a router, learn to solder safely.",
        starts_at: at(10, "09:00"),
        ends_at: at(10, "13:00"),
        venue: "Maker Lab",
        category: "Workshop",
        created_by: nyasha,
      },
      {
        title: "Demo Day",
        description: "Every team presents. Funders, staff and the Directorate attend.",
        starts_at: at(14, "09:00"),
        ends_at: at(14, "15:00"),
        venue: "Meeting Room 1",
        category: "Demo day",
        created_by: admin,
      },
      {
        title: "Podcast: student founders",
        description: "Recording three short interviews for the Hub podcast.",
        starts_at: at(21, "14:00"),
        ends_at: at(21, "16:00"),
        venue: "Podcast Room",
        category: "Community",
        created_by: rudo,
      },
    ])
    .select("id, title, starts_at");

  if (eventError) throw eventError;

  const upcoming = events.filter((event) => new Date(event.starts_at) > new Date());
  const rsvpRows = [];
  for (const [index, event] of upcoming.slice(0, 4).entries()) {
    for (const student of studentIds.slice(0, 3 + index)) {
      rsvpRows.push({ event_id: event.id, user_id: student, status: "going" });
    }
  }
  if (rsvpRows.length) {
    const { error } = await db.from("event_rsvps").insert(rsvpRows);
    if (error) throw error;
  }

  console.log("Creating notices…");
  const { error: noticeError } = await db.from("notices").insert([
    {
      title: "WiFi maintenance on the first floor",
      body: "The access point is being replaced. Use the ground-floor network until 14:00.",
      severity: "warning",
      starts_at: minutesFromNow(-90),
      expires_at: at(0, "23:59"),
      created_by: tapiwa,
    },
    {
      title: "Printer toner is finished",
      body: "Printing is unavailable until Monday. Ask at reception for urgent copies.",
      severity: "info",
      starts_at: minutesFromNow(-300),
      expires_at: at(3, "23:59"),
      created_by: rudo,
    },
  ]);
  if (noticeError) throw noticeError;

  console.log("Creating showcase projects…");
  const projects = [
    {
      title: "Heritage Lens",
      team_name: "Team Shona AI",
      summary:
        "A phone app that identifies Shona stone sculptures from a photo and tells the story behind each piece, offline.",
      problem_solved:
        "Visitors to the sculpture park had no way to learn the history of each piece, and guidebooks are out of print.",
      description:
        "A small on-device model trained on 1,200 labelled photographs. The app works without data, which matters at rural heritage sites.",
      category: "Heritage",
      year: 2026,
      status: "approved",
      featured: true,
      owner_id: students["Tanaka Moyo"],
    },
    {
      title: "AgriSense",
      team_name: "Team Munda",
      summary:
        "A low-cost soil moisture probe built from an Arduino and a recycled antenna, reporting to a phone over SMS.",
      problem_solved: "Smallholder farmers irrigate on a schedule, not on evidence, and waste water.",
      category: "Hardware",
      year: 2026,
      status: "approved",
      owner_id: students["Farai Mutasa"],
    },
    {
      title: "Chiedza Study Planner",
      team_name: "Team Chiedza",
      summary:
        "A timetable app that builds realistic study blocks around load-shedding schedules and campus WiFi coverage.",
      problem_solved: "Students plan study time that the power grid quietly deletes.",
      category: "App",
      year: 2025,
      status: "approved",
      owner_id: students["Chiedza Banda"],
    },
    {
      title: "Wetland Watch",
      team_name: "Team Matoro",
      summary:
        "Satellite imagery plus a citizen-reporting form to track illegal dumping in Harare's wetlands.",
      problem_solved: "Environmental officers hear about dumping weeks after the damage is done.",
      category: "Ecology",
      year: 2026,
      status: "approved",
      owner_id: students["Kudzai Sibanda"],
    },
    {
      title: "Shona Sign Language Tutor",
      team_name: "Team Hwindo",
      summary:
        "Short video lessons with a practice mode that uses the phone camera to check hand shapes.",
      problem_solved: "There are fewer than 40 sign language interpreters in the country.",
      category: "AI",
      year: 2025,
      status: "approved",
      owner_id: students["Rutendo Mhaka"],
    },
    {
      title: "Maker Lab Inventory Bot",
      team_name: "Team Simba",
      summary:
        "A Telegram bot that tells you whether the 3D printer is free and which filament is in stock.",
      problem_solved: "Students walk across campus to find the printer already running.",
      category: "App",
      year: 2026,
      status: "approved",
      owner_id: students["Simba Chari"],
    },
    {
      title: "Mbira Tuner",
      team_name: "Team Nhaka",
      summary:
        "A pitch-accurate tuner for the mbira dzavadzimu, with the four common tunings built in.",
      problem_solved: "Generic tuners cannot handle the mbira's interleaved keys.",
      category: "Heritage",
      year: 2025,
      status: "approved",
      owner_id: students["Tanaka Moyo"],
    },
    {
      title: "Clinic Queue SMS",
      team_name: "Team Utano",
      summary:
        "Lets a rural clinic queue patients by SMS so people wait at home instead of in the corridor.",
      problem_solved: "Patients lose a working day to a queue that moves unpredictably.",
      category: "App",
      year: 2026,
      status: "pending",
      owner_id: students["Chiedza Banda"],
    },
    {
      title: "Solar Dryer Controller",
      team_name: "Team Zuva",
      summary:
        "A thermostat and humidity controller for small-scale solar food dryers.",
      problem_solved: "Over-drying destroys the crop; under-drying causes mould.",
      category: "Hardware",
      year: 2026,
      status: "pending",
      owner_id: students["Farai Mutasa"],
    },
    {
      title: "Campus Nav (draft)",
      team_name: "Team Nzira",
      summary: "Indoor navigation for the faculty buildings using QR landmarks.",
      problem_solved: "New students cannot find the labs.",
      category: "App",
      year: 2026,
      status: "rejected",
      owner_id: students["Simba Chari"],
    },
  ];

  const { error: projectError } = await db.from("showcase_projects").insert(
    projects.map((project) => ({
      ...project,
      featured: project.featured ?? false,
      reviewed_by: project.status === "pending" ? null : admin,
      reviewed_at: project.status === "pending" ? null : minutesFromNow(-60 * 24 * 3),
      rejection_reason:
        project.status === "rejected"
          ? "Add screenshots and explain what makes this different from Google Maps."
          : null,
    })),
  );
  if (projectError) throw projectError;

  console.log("\nDone.");
  console.log("  Admin   admin@innovhub.uz.ac.zw");
  console.log("  Staff   rudo@innovhub.uz.ac.zw");
  console.log("  Student tanaka@students.uz.ac.zw");
  console.log(`  Password for all: ${PASSWORD}\n`);
}

main().catch((error) => {
  console.error("\nSeed failed:", error.message ?? error);
  process.exit(1);
});
