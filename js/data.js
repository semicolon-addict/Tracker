window.WT = window.WT || {};

// Default routine + quotes. Edit freely — the in-app "Edit routine" panel
// overrides these per device/account once you save it.
// t = start time (HH:MM), n = task, d = why it's there, p = points,
// c = 1 for non-negotiable, apps = applications counted when ticked.

WT.DEF = {
  weekday: [
    { id: "w-wake",   t: "05:30", n: "Up at 5:30. Feet on the floor in 60 seconds", d: "No phone for the first 15 minutes. Water, face wash, done.", p: 1, c: 1 },
    { id: "w-move",   t: "05:45", n: "Move — 30 min", d: "Run, push-ups, skipping. Sweat counts, intentions don't.", p: 2, c: 1 },
    { id: "w-dsa",    t: "06:20", n: "DSA — 2 problems", d: "Java or C++. At least one medium. Write the complexity before you write the code.", p: 3, c: 1 },
    { id: "w-cpp",    t: "07:10", n: "Linux / C++ deep dive — 30 min", d: "Rotate: syscalls, memory, STL internals, threads, OpenGL ES. This is the gap between you and the Linux/C++ offer.", p: 2, c: 0 },
    { id: "w-ready",  t: "07:45", n: "Shower, breakfast, out the door", d: "", p: 1, c: 0 },
    { id: "w-in",     t: "08:30", n: "Commute in — CDS GK / current affairs audio", d: "Earbuds in, reels out.", p: 1, c: 0 },
    { id: "w-office", t: "09:00", n: "Office — 8.5 hours of real work", d: "One deep-focus block before lunch with notifications off. Ship something someone can see.", p: 3, c: 1 },
    { id: "w-learn",  t: "12:30", n: "Log one thing you learned at work", d: "An RCA insight, a protocol quirk, a cleaner way. Write it in the logbook.", p: 1, c: 0 },
    { id: "w-apply",  t: "13:15", n: "Apply to 2 Linux / C++ roles", d: "Red Hat, Qualcomm, Dassault, Visteon… tailored, not spray-and-pray.", p: 2, c: 1, apps: 2 },
    { id: "w-mkt",    t: "15:30", n: "Market close — log Nifty + one observation", d: "Paper trades only. Why did it move today?", p: 1, c: 0 },
    { id: "w-out",    t: "17:30", n: "Commute back — CDS English: 20 words or 1 passage", d: "", p: 1, c: 0 },
    { id: "w-build",  t: "19:00", n: "Build block — 90 min", d: "Portfolio site, OpenGL ES project or DS Demo. Commit before you close the laptop.", p: 3, c: 1 },
    { id: "w-fam",    t: "20:30", n: "Dinner with family, phone face-down", d: "", p: 1, c: 0 },
    { id: "w-cds",    t: "21:15", n: "CDS OTA — 45 min", d: "English + GK. A timed section every other day.", p: 2, c: 1 },
    { id: "w-xen",    t: "22:00", n: "Xenovate — 2 bids or outreach mails", d: "Fiverr, Upwork, follow-ups due today. The pipeline doesn't fill itself.", p: 2, c: 0 },
    { id: "w-rev",    t: "22:45", n: "Close the day here, honestly", d: "Tick what's real. Decide tomorrow's build task.", p: 1, c: 1 },
    { id: "w-sleep",  t: "23:15", n: "Lights out by 23:15", d: "Six hours is the target. Five is the floor, not the goal.", p: 1, c: 0 },
  ],
  weekend: [
    { id: "e-wake",  t: "07:00", n: "Up by 7. Weekend isn't a coma", d: "", p: 1, c: 1 },
    { id: "e-move",  t: "07:15", n: "Long workout — 60 min", d: "", p: 2, c: 1 },
    { id: "e-dsa",   t: "08:30", n: "Timed DSA set — 3 problems in 90 min", d: "Contest conditions. No hints until the timer ends.", p: 3, c: 1 },
    { id: "e-build", t: "10:30", n: "Deep build — 3 hours, one project only", d: "Portfolio, OpenGL ES or DS Demo. Pick one and ship a visible piece.", p: 4, c: 1 },
    { id: "e-rest",  t: "13:30", n: "Lunch + 30 min real rest", d: "Rest is part of the plan. Scrolling isn't rest.", p: 1, c: 0 },
    { id: "e-sd",    t: "14:30", n: "System design — 1 topic, end to end", d: "Draw it: rate limiter, MQTT broker at scale, URL shortener, OTA update service…", p: 2, c: 0 },
    { id: "e-cds",   t: "15:30", n: "CDS OTA — mock section (full paper on alternate weekends)", d: "", p: 2, c: 1 },
    { id: "e-mkt",   t: "16:45", n: "Market school — 1 Varsity chapter + weekly paper-portfolio review", d: "Learn what P/E, market cap and an index actually are before a single rupee goes in.", p: 2, c: 0 },
    { id: "e-xen",   t: "17:30", n: "Xenovate — pipeline review, 3 bids, follow-ups", d: "", p: 2, c: 0 },
    { id: "e-class", t: "19:00", n: "Weekend class — show up, notes in hand", d: "Arrive early, sit in front, ask at least one question. Set the real time in Edit routine.", p: 3, c: 1 },
    { id: "e-rev",   t: "22:30", n: "Review: plan tomorrow (Sat) / plan the week (Sun)", d: "", p: 1, c: 1 },
    { id: "e-sleep", t: "23:30", n: "Lights out", d: "", p: 1, c: 0 },
  ],
};

WT.SHAME = [
  "You want 24 LPA but you're working like it's an unpaid internship.",
  "Red Hat doesn't hire intentions, Rugved.",
  "Somewhere a guy with half your talent just finished his DSA. He's getting the offer.",
  "You debug other people's firmware all day and can't debug your own evening?",
  "Thembu crossed a galaxy to see Earth. You couldn't cross the room to your laptop.",
  "AIR 7 at Innerve. Tonight's rank: professional reel scroller.",
  "\"I'll do double tomorrow\" — said everyone who stayed exactly where they are.",
  "That excuse sounded great in your head. Read it back.",
  "Comfort is the most expensive thing you'll ever buy. You pay in years.",
  "The salary you want is a receipt for work you haven't done yet.",
  "You don't have a time problem. You have a phone problem.",
  "\"Tell me about a time you were consistent.\" Today won't be your answer.",
  "If your gateway firmware failed this often, you'd write an RCA. Write one on today.",
  "Tired is real. So is the version of you who did it anyway.",
];

WT.HYPE = [
  "This is how 24 LPA people are made. Not hired — made.",
  "Boring, repeated, daily. That's the whole secret, and you're doing it.",
  "Deep is your default. Point it at the right thing and nobody keeps up.",
  "Every ticked box is a resume line nobody can fake.",
  "The offer letter is just a lagging indicator of days like this.",
  "You once cleared five companies at the same time. This is that guy.",
  "सांगण्यापेक्षा दाखवलं तर — and today, you showed.",
  "Consistency beats intensity. Today you brought both.",
  "Ship it. Log it. Sleep. Repeat.",
  "The gap between you and the job closed a little today.",
];

WT.OPEN = "The day hasn't started judging you yet. Give it a reason to be proud.";
