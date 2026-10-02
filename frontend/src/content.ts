// Static content for all 6 modules. Educational only; not medical advice.

export type Ritual = { id: string; label: string };
export type Module = {
  id: number;
  title: string;
  subtitle: string;
  week: number;
  rituals: Ritual[];
  sections: { heading: string; body: string }[];
};

export const MODULES: Module[] = [
  {
    id: 1,
    title: "Understand Your Body",
    subtitle: "Week 1 · The three stages & your hormone map",
    week: 1,
    rituals: [
      { id: "hydrate", label: "Hydrate: 2L water today" },
      { id: "log-symptom", label: "Log today's symptoms" },
      { id: "stage-reflect", label: "Reflect on your current stage" },
      { id: "doctor-script", label: "Review doctor questions script" },
    ],
    sections: [
      {
        heading: "The three stages",
        body: "Perimenopause can last 4–10 years before your final period. Menopause is officially 12 months without a period. Postmenopause is every year after. Each stage brings different hormonal patterns and symptoms.",
      },
      {
        heading: "Your hormone map",
        body: "Estrogen falls unevenly in perimenopause, causing spikes and crashes that drive hot flashes, sleep loss, and mood swings. Progesterone drops first, which is why sleep often changes before periods do. FSH rises as the ovaries slow.",
      },
      {
        heading: "Common symptoms",
        body: "Hot flashes, night sweats, poor sleep, brain fog, joint aches, low mood, vaginal dryness, weight redistribution, hair thinning. Not everyone gets all of them — this is why we track yours.",
      },
      {
        heading: "Doctor questions script",
        body: "1) What is my current stage based on my symptoms and labs? 2) Which non-hormonal options fit me? 3) Am I a candidate for MHT (menopausal hormone therapy)? 4) What is my bone and heart risk profile? 5) When should we re-evaluate?",
      },
    ],
  },
  {
    id: 2,
    title: "The Cooling Protocol",
    subtitle: "Week 2 · Breathwork, triggers & night-sweat tactics",
    week: 2,
    rituals: [
      { id: "478-am", label: "Morning 4-7-8 breathwork (3 cycles)" },
      { id: "478-pm", label: "Evening 4-7-8 breathwork (3 cycles)" },
      { id: "trigger-audit", label: "Audit today's triggers" },
      { id: "cool-bedding", label: "Prep cooling bedding before bed" },
    ],
    sections: [
      {
        heading: "The 4-7-8 technique",
        body: "Inhale through your nose for 4, hold for 7, exhale through pursed lips for 8. Three cycles cools the nervous system and can shorten a hot flash by activating the parasympathetic response.",
      },
      {
        heading: "Trigger audit",
        body: "Common triggers: caffeine after noon, alcohol (especially red wine), spicy food, tight synthetic clothing, warm rooms, and emotional stress. Audit yours daily — patterns reveal themselves within a week.",
      },
      {
        heading: "Night-sweat toolkit",
        body: "Keep your bedroom at 18°C / 65°F. Layer breathable cotton. Cool-water bottle at bedside. Chilled gel pillow or wrist-cooling patch. Towel on the sheet to swap mid-night without changing bedding.",
      },
    ],
  },
  {
    id: 3,
    title: "The Menopause Plate",
    subtitle: "Week 3 · Nutrition that steadies your hormones",
    week: 3,
    rituals: [
      { id: "protein-breakfast", label: "25–30g protein at breakfast" },
      { id: "fiber-30g", label: "Hit 30g fiber today" },
      { id: "crucifers", label: "Eat one cruciferous veg" },
      { id: "no-late-sugar", label: "No added sugar after 7pm" },
    ],
    sections: [
      {
        heading: "The 5 nutrient pillars",
        body: "1) Protein (25–30g per meal) protects muscle and bone. 2) Fiber (30g+/day) steadies blood sugar and estrogen metabolism. 3) Omega-3s calm inflammation. 4) Calcium + Vitamin D for bones. 5) Phytoestrogens from flax, lentils, and whole soy (see safety note).",
      },
      {
        heading: "The blood-sugar rule",
        body: "Always pair carbs with protein and fat. A naked piece of toast will spike you; toast + avocado + eggs will steady you for hours. Blood-sugar roller coasters amplify hot flashes and mood swings.",
      },
      {
        heading: "Soy & isoflavone safety",
        body: "⚠ If you have a history of ER+ breast cancer, speak to your oncologist before using concentrated soy isoflavone supplements. Whole-food soy (edamame, tofu, tempeh) is generally considered safe in moderation, but personalise with your care team.",
      },
    ],
  },
  {
    id: 4,
    title: "Strength for Life",
    subtitle: "Week 4 · 3x weekly workouts & bone drills",
    week: 4,
    rituals: [
      { id: "strength-session", label: "Complete today's strength session" },
      { id: "bone-drill", label: "Do 2 min of bone-tapping drills" },
      { id: "walk-7k", label: "Walk 7,000 steps" },
      { id: "mobility", label: "5 min hip + shoulder mobility" },
    ],
    sections: [
      {
        heading: "Why strength matters now",
        body: "After 40, you lose 1% of muscle a year without resistance training — and bone density drops fastest in the first 5 years of menopause. Lifting slows both. Think of it as hormone replacement your muscles do for you.",
      },
      {
        heading: "The weekly plan",
        body: "Three 30-minute sessions. Day A: squat, press, row. Day B: deadlift, pull, carry. Day C: full body circuit. Progressive overload — add a rep or a kg each week.",
      },
      {
        heading: "Bone-tapping drills",
        body: "Short, impactful loading signals bone to rebuild. Try 10 heel drops, 20 stair stomps, or 20 small jumps — twice a day. Clear with your clinician if you have osteopenia.",
      },
    ],
  },
  {
    id: 5,
    title: "Sleep & Mind Rescue",
    subtitle: "Week 5 · CBT-I & brain-fog toolkit",
    week: 5,
    rituals: [
      { id: "wind-down", label: "Start wind-down 60 min before bed" },
      { id: "no-screens", label: "No screens in bed" },
      { id: "cbt-log", label: "Log sleep window honestly" },
      { id: "brain-game", label: "5 min brain-fog exercise" },
    ],
    sections: [
      {
        heading: "CBT-I in 5 steps",
        body: "1) Set a fixed wake time, 7 days a week. 2) Only use bed for sleep. 3) Get up if awake >20 min. 4) Delay caffeine 90 min after waking. 5) Keep a short sleep diary — the pattern itself is the medicine.",
      },
      {
        heading: "Night-sweat protocol",
        body: "Pre-cool the room, cotton layers, chilled water bedside, keep a dry change of top within arm's reach. One cool breath cycle (4-7-8) when you wake.",
      },
      {
        heading: "Brain-fog exercises",
        body: "Dual-task walking (walk + count backwards from 100 in 7s). Daily working-memory game. Omega-3-rich meal. Protect sleep — foggy days usually trace back to the night before.",
      },
      {
        heading: "Audio practice (placeholder)",
        body: "🎧 Guided body-scan and sleep-story audio will be added in a future update.",
      },
    ],
  },
  {
    id: 6,
    title: "Thrive Forward",
    subtitle: "Week 6 · Your 90-day longevity plan",
    week: 6,
    rituals: [
      { id: "longevity-checkin", label: "Weekly longevity check-in" },
      { id: "lift", label: "Lift something heavy" },
      { id: "connect", label: "Call a friend / connect" },
      { id: "reflect", label: "Reflect on the 6-week shift" },
    ],
    sections: [
      {
        heading: "The 90-day continuation",
        body: "Pick 3 non-negotiables from the first 6 weeks and commit to them for 90 more days. Track them in your symptom log. The pattern you build now carries you for the next decade.",
      },
      {
        heading: "Longevity pillars",
        body: "Strength twice a week. Protein every meal. 7+ hours sleep. Weekly connection. Yearly bone and heart check. Sun + Vitamin D in the morning. Keep the small things small — consistency wins.",
      },
      {
        heading: "Monthly Q&A (placeholder)",
        body: "💬 Live monthly Q&A session with the program creator will open after the paid tier launches.",
      },
    ],
  },
];

export const MEAL_PLAN = [
  { day: "Mon", breakfast: "Greek yogurt bowl with flax, berries, walnuts", lunch: "Lentil + roasted veg power bowl", dinner: "Salmon, quinoa, broccoli", snack: "Edamame + apple" },
  { day: "Tue", breakfast: "Veggie omelet + sourdough + avocado", lunch: "Chicken Caesar with chickpeas", dinner: "Tofu stir-fry with brown rice", snack: "Cottage cheese + berries" },
  { day: "Wed", breakfast: "Steel-cut oats with chia, almond butter", lunch: "Tuna + white bean salad", dinner: "Turkey chili with kale", snack: "Hummus + crudités" },
  { day: "Thu", breakfast: "Protein smoothie: whey, flax, spinach, berries", lunch: "Soba noodle + edamame bowl", dinner: "Grilled chicken, sweet potato, greens", snack: "Boiled eggs + olives" },
  { day: "Fri", breakfast: "Shakshuka with feta + whole-grain toast", lunch: "Mediterranean mezze plate", dinner: "Baked cod, farro, roasted veg", snack: "Greek yogurt + nuts" },
  { day: "Sat", breakfast: "Smoked salmon on rye + capers", lunch: "Quinoa tabbouleh + grilled halloumi", dinner: "Lamb kebabs, salad, tzatziki", snack: "Dark chocolate + almonds" },
  { day: "Sun", breakfast: "Pancakes made with cottage cheese + oats", lunch: "Roast chicken, root veg, slaw", dinner: "Tempeh + veggie curry, basmati", snack: "Fruit + walnuts" },
];

export const GROCERY_LIST = [
  "Wild salmon fillets", "Chicken breast", "Lean ground turkey", "Firm tofu", "Tempeh",
  "Greek yogurt (plain, full-fat)", "Cottage cheese", "Feta", "Eggs (dozen)",
  "Lentils (dry)", "Chickpeas (canned)", "White beans (canned)", "Quinoa", "Steel-cut oats", "Farro", "Brown rice",
  "Spinach", "Kale", "Broccoli", "Cauliflower", "Sweet potatoes", "Avocados",
  "Berries (mixed)", "Apples", "Lemons",
  "Flaxseed (ground)", "Chia seeds", "Walnuts", "Almonds",
  "Extra-virgin olive oil", "Tahini", "Hummus",
  "Edamame (frozen)", "Dark chocolate 70%+",
];

export const WORKOUTS = [
  {
    name: "Day A · Push + Squat",
    duration: "30 min",
    steps: [
      "Warm up: 2 min march in place",
      "Goblet squat — 3 × 10",
      "Dumbbell shoulder press — 3 × 10",
      "Bent-over row — 3 × 10",
      "Dead bug — 3 × 8/side",
      "Cool down: 2 min stretch",
    ],
  },
  {
    name: "Day B · Pull + Hinge",
    duration: "30 min",
    steps: [
      "Warm up: hip circles 10/side",
      "Romanian deadlift — 3 × 8",
      "Lat pulldown or band pull — 3 × 10",
      "Suitcase carry — 3 × 30s/side",
      "Glute bridge — 3 × 12",
      "Cool down: hamstring stretch",
    ],
  },
  {
    name: "Day C · Full-body Circuit",
    duration: "30 min",
    steps: [
      "4 rounds, 40s on / 20s rest:",
      "Squat to press",
      "Push-up (knees ok)",
      "Reverse lunge",
      "Plank hold",
      "Bone drill: 20 heel drops to finish",
    ],
  },
];

export const DISCLAIMER = "Educational only, not medical advice. Consult your clinician.";
