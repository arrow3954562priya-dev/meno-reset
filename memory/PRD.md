# The Menopause Reset Kit — PRD

## What it is
A dark-themed, 6-week guided wellness mobile app for perimenopausal / menopausal / postmenopausal women. Fully interactive, no paywall in MVP.

## Users
Women navigating menopause who want a structured daily program for symptoms, nutrition, strength, sleep, and long-term thriving.

## Core flows
1. Sign up or sign in (email+password OR Google via Emergent OAuth).
2. Land on **Home**: personalised greeting ("Good evening, Sara"), day/streak counter, animated circular progress ring, Today's Rituals checklist, Quick Log, 6-week plan.
3. Tap any ritual → saves per user per date → ring + streak update live.
4. **Track** tab: slider logging for hot flashes, sleep, mood, energy + weight input. Save → appears in 5 line charts covering last 14 days.
5. **Meals**: 7-day plan selector, meal cards, 5 nutrient pillars, weekly tick-off grocery list, blood-sugar rule and ER+ soy safety note.
6. **Move**: 3 strength workouts with follow-along tickable steps + bone-tapping drill.
7. **Sleep**: Live 4-7-8 breathwork animation, CBT-I essentials, night-sweat toolkit, audio placeholder.
8. **Module 1–6 detail**: Hero image, rituals, educational sections, "Mark module complete".
9. Medical disclaimer visible throughout.

## Stack
- Expo SDK 57 (React Native 0.86, Expo Router 57), react-native-svg + Reanimated for ring + breathwork, phosphor-react-native icons, @react-native-community/slider.
- FastAPI + Motor + MongoDB. JWT (bcrypt-hashed passwords) + Emergent Google OAuth via `/api/auth/session`.
- Theme tokens in `src/theme.ts`, dark palette from design guidelines.

## Seeded demo
- `sara@example.com` / `password123`, 3 completed days, 5-day symptom history (see `/app/memory/test_credentials.md`).

## Non-goals (MVP)
- No paywall (post-MVP).
- No live video — workouts are text steps.
- No real audio — placeholder only.
- Educational only, not medical advice.

## Updates

### 2026-10-02 · Feel-good image
- Bundled `assets/images/calm-woman.png`. Used as encouragement card on Home ("You're doing beautifully, Sara") and hero on Sleep tab.

### 2026-10-02 · Security audit fixes (35/35 tests pass)
- JWT_SECRET now env-only; backend refuses to boot without it. Old weak-secret tokens rejected (401).
- /api/chat rate limited: 6/min + 40/day per user (429 with friendly message).
- SymptomLog input validation: hot_flashes 0-50, sleep/mood/energy 1-10, weight 20-400kg, notes ≤1000 chars.

### 2026-10-02 · AI Doctor Q&A ("Ask Maya")
- New `/chat` full-screen screen, opened via floating "Ask Maya" button on Home.
- Backend `POST /api/chat` streams GPT (`gpt-5.6-terra` via EMERGENT_LLM_KEY through emergentintegrations) over SSE; `GET /api/chat/history` and `DELETE /api/chat/history` manage persistence in `chat_messages` (Mongo).
- System prompt grounds Maya in all 6 module contents; she greets by first name, redirects medical decisions to clinician, and keeps the educational-not-medical stance.
- Chat history persists across sessions; suggestion chips on empty state; bold markdown segments render in coral.
