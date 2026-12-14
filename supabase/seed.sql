-- Seed Nurses
insert into public.nurses (id, full_name, credentials, specialty, service_area, rating, completed_visits, available, bio)
values
  (
    'nurse-maya',
    'Maya Santos, RN',
    'RN, BSN • Concierge Lead',
    'Home Peptide Injections & NAD+ Therapy',
    'Downtown, Financial District & Makati/BGC',
    4.98,
    312,
    true,
    '8+ years clinical concierge experience specializing in painless home/office peptide visits and first-time client injection coaching.'
  ),
  (
    'nurse-jordan',
    'Jordan Alvarez, RN',
    'RN • Metabolic Specialist',
    'Weekly GLP/GIP Visits & Lab Draws',
    'North Corridor, Uptown & Westside',
    4.95,
    218,
    true,
    'Focused on busy executive schedules with punctual morning and evening home visits and thorough vitals tracking.'
  ),
  (
    'nurse-claire',
    'Claire Bennett, NP',
    'MSN, APRN, FNP-C',
    'Clinical Onboarding & Protocol Coaching',
    'Telehealth & Southside Estates',
    4.99,
    405,
    true,
    'Guides newly approved clients through cold-chain handling, reconstitution safety, and baseline lab reviews.'
  )
on conflict (id) do nothing;

-- Seed Clients
insert into public.clients (
  id, full_name, email, phone, location, occupation, status,
  invite_code, primary_goals, schedule_style, allergies, current_medications,
  prefer_home_nurse, intake_notes, intake_submitted_at, provider_note, joined_at
)
values
  (
    'client-marcus',
    'Marcus Vance',
    'marcus@vancecapital.co',
    '+1 (415) 555-0194',
    'Financial District • Penthouse 14B',
    'Managing Partner',
    'active',
    'LARRY-VIP',
    array['Executive Energy', 'Recovery & Joints', 'Deep Sleep'],
    '60+ hr workweek, frequent flights',
    'None reported',
    'Vitamin D3, Omega-3',
    true,
    'Prefer early morning nurse visits before 8:30 AM at home or office.',
    '2026-11-18',
    'Responds great to morning NAD+. Keep nurse visits Mon/Thu 8 AM.',
    '2026-11-20'
  ),
  (
    'client-elena',
    'Elena Rostova',
    'elena@rostovadesign.com',
    '+1 (415) 555-0142',
    'Pacific Heights • Suite 402',
    'Creative Director',
    'approved_onboarding',
    'LARRY-VIP',
    array['Metabolic Reset', 'Sustained Energy'],
    'Busy studio schedule, travels twice a month',
    'Penicillin',
    'None',
    true,
    'First time using peptides — would love a nurse to guide my first injection.',
    '2026-12-08',
    'Approved for Core Foundation + Metabolic Reset review on kickoff call.',
    '2026-12-09'
  ),
  (
    'client-daniel',
    'Daniel Chen',
    'daniel@apexventures.io',
    '+1 (415) 555-0178',
    'SoMa • Tower 3, Unit 2104',
    'Tech Founder',
    'pending_review',
    'LARRY-VIP',
    array['Executive Energy', 'Deep Sleep', 'Longevity'],
    'Back-to-back meetings, low sleep quality',
    'None',
    'None',
    true,
    'Referred by Marcus. Ready for full executive concierge setup.',
    '2026-12-11',
    'Awaiting Sir Larry qualification review.',
    '2026-12-11'
  )
on conflict (id) do nothing;

-- Seed Programs
insert into public.programs (
  id, title, subtitle, kind, target_audience, duration_weeks, summary,
  highlights, includes_nurse_support, peptides, products, assigned_client_id
)
values
  (
    'prog-core-foundation',
    'Core Peptide Starter Foundation',
    'Standard baseline template for newly approved clients',
    'basic_template',
    'All Newly Qualified Clients',
    8,
    'A clean, reliable foundation built by Sir Larry so every client starts with clear dosing, cellular recovery support, and structured check-ins.',
    array[
      'Gentle week-by-week ramp with zero guesswork',
      'Cold-chain travel pouch & alcohol prep kit included',
      'Bi-weekly clinical check-in reminders built in'
    ],
    true,
    '[{"name":"BPC-157","category":"Tissue & Gut Recovery","dosage":"250 mcg","frequency":"Daily (5 days on, 2 off)","timing":"Morning • Fasted","route":"SubQ Injection","administeredBy":"self","instructions":"Inject subcutaneously near the abdomen. Rotate injection sites daily."}]'::jsonb,
    '[{"id":"prod-1","name":"BPC-157 Starter Vial (5 mg)","category":"Peptide","cadence":"Month 1–2 supply"},{"id":"prod-2","name":"NovaLife Daily Electrolytes","category":"Supplement","cadence":"1 packet every morning"},{"id":"prod-3","name":"Insulated Cold-Chain Travel Kit","category":"Concierge Kit","cadence":"Included at onboarding"}]'::jsonb,
    null
  ),
  (
    'prog-sleep-baseline',
    'Sleep & Cellular Recovery Baseline',
    'Restorative evening protocol template',
    'basic_template',
    'Clients Seeking Deep Sleep & Recovery',
    10,
    'Pairs gentle growth-hormone secretagogue support with evening micronutrient timing for deeper restorative sleep and next-day clarity.',
    array[
      'Designed for easy 2-minute bedtime routine',
      'Supports deep REM sleep and overnight tissue repair',
      'Zero morning grogginess'
    ],
    false,
    '[{"name":"CJC-1295 / Ipamorelin","category":"Recovery & Sleep","dosage":"200 mcg","frequency":"5 nights / week","timing":"Evening • 90 min after dinner","route":"SubQ Injection","administeredBy":"self","instructions":"Administer at least 90 minutes after your last meal before sleep."}]'::jsonb,
    '[{"id":"prod-4","name":"CJC-1295 / Ipamorelin Blend","category":"Peptide","cadence":"Nightly Mon–Fri"},{"id":"prod-5","name":"Magnesium Glycinate + L-Theanine","category":"Supplement","cadence":"2 capsules 45 min pre-bed"}]'::jsonb,
    null
  ),
  (
    'prog-executive-lifestyle',
    'Executive Performance & Travel Protocol',
    'Full concierge lifestyle program for busy leaders',
    'open_lifestyle',
    'Busy Executives, Founders & Business Owners',
    12,
    'Built specifically for high-output schedules with frequent travel. Combines cellular energy peptides, on-demand home or hotel nurse visits, and a complete daily supplement & lab system in one place.',
    array[
      'Priority mobile RN dispatch to home or office',
      'Sustained cognitive energy without afternoon crashes',
      'TSA-ready peptide travel case & quarterly biomarker labs'
    ],
    true,
    '[{"name":"NAD+ Clinical Protocol","category":"Cellular Energy & Focus","dosage":"50 mg","frequency":"2× / week (Mon & Thu)","timing":"Morning • Before Deep Work","route":"SubQ Injection","administeredBy":"nurse","instructions":"Slow administration for maximum comfort. Available via mobile nurse visit."},{"name":"BPC-157","category":"Inflammation & Travel Recovery","dosage":"250 mcg","frequency":"Daily (Mon–Fri)","timing":"Morning • Fasted","route":"SubQ Injection","administeredBy":"self","instructions":"Supports jet-lag recovery, gut resilience, and joint health during heavy travel."}]'::jsonb,
    '[{"id":"prod-exec-1","name":"NAD+ Longevity Vial (500 mg)","category":"Peptide","cadence":"Mon & Thu morning"},{"id":"prod-exec-2","name":"Omega-3 EPA/DHA + CoQ10 Executive Pack","category":"Supplement","cadence":"Daily with first meal"},{"id":"prod-exec-3","name":"Comprehensive Executive Biomarker Panel","category":"Lab Panel","cadence":"Week 1 & Week 12"},{"id":"prod-exec-4","name":"TSA Cold-Chain Peptide Case","category":"Concierge Kit","cadence":"Included on enrollment"}]'::jsonb,
    null
  ),
  (
    'prog-metabolic-reset',
    'Metabolic Reset & Lean Vitality',
    'Guided metabolic titration with lifestyle nutrition support',
    'open_lifestyle',
    'Clients Focused on Weight & Metabolic Health',
    16,
    'Clinically supervised weekly GLP/GIP support paired with lean-muscle preservation habits, hydration packs, and optional nurse-assisted weekly injections.',
    array[
      'Structured low-and-slow titration for minimal side effects',
      'Optional weekly mobile nurse visit for effortless adherence',
      'Protein & micronutrient checklist to protect lean mass'
    ],
    true,
    '[{"name":"Tirzepatide","category":"Metabolic Optimization","dosage":"2.5 mg","frequency":"Once Weekly (Sundays)","timing":"Morning or Evening","route":"SubQ Injection","administeredBy":"nurse","instructions":"Consistent day each week. Hydrate with electrolytes on injection day."}]'::jsonb,
    '[{"id":"prod-met-1","name":"Tirzepatide Titration Protocol","category":"Peptide","cadence":"Weekly dosing"},{"id":"prod-met-2","name":"Clean Whey / Plant Protein + Electrolytes","category":"Supplement","cadence":"Daily lean-mass anchor"},{"id":"prod-met-3","name":"Metabolic & HbA1c Baseline Labs","category":"Lab Panel","cadence":"Week 1 & Week 12"}]'::jsonb,
    null
  ),
  (
    'prog-joint-longevity',
    'Active Recovery & Joint Longevity',
    'Accelerated recovery for active professionals & athletes',
    'open_lifestyle',
    'Active Professionals & Athletes',
    8,
    'Targets stubborn tendon, joint, and workout recovery with a synergistic dual-peptide cycle plus collagen and mobility rituals.',
    array[
      'Dual-action tissue recovery support',
      'Clear 8-week cycle calendar with rest weeks',
      'Direct check-ins with Sir Larry’s clinical team'
    ],
    false,
    '[{"name":"BPC-157","category":"Tendon & Tissue Repair","dosage":"250 mcg","frequency":"Daily (Mon–Fri)","timing":"Morning","route":"SubQ Injection","administeredBy":"self","instructions":"Subcutaneous injection; pair with light mobility work."},{"name":"TB-500 (Thymosin Beta-4)","category":"Systemic Recovery","dosage":"2.0 mg","frequency":"2× / week (Tue & Fri)","timing":"Evening","route":"SubQ Injection","administeredBy":"self","instructions":"Administer twice weekly alongside BPC-157 for full 8-week cycle."}]'::jsonb,
    '[{"id":"prod-rec-1","name":"BPC-157 + TB-500 Recovery Bundle","category":"Peptide","cadence":"8-week structured cycle"},{"id":"prod-rec-2","name":"Hydrolyzed Collagen + Vitamin C","category":"Supplement","cadence":"Daily 30 min pre-training"}]'::jsonb,
    null
  )
on conflict (id) do nothing;

-- Seed Client Onboarding Steps
insert into public.client_onboarding_steps (client_id, step_key, title, description, completed, sort_order)
values
  ('client-marcus', 'step-protocol', 'Review Your Approved Protocol', 'Understand your peptide schedule, expected milestones in Weeks 1–4, and what to track daily.', true, 1),
  ('client-marcus', 'step-storage', 'Cold-Chain Storage & Prep Guide', 'Keep reconstituted vials refrigerated (2–8 °C), sanitize tops before draw, and follow nurse guidance.', true, 2),
  ('client-marcus', 'step-consent', 'Confirm Telehealth Consent & Safety', 'Acknowledge clinical check-in guidelines and emergency contact details with Sir Larry’s care team.', true, 3),
  ('client-marcus', 'step-kickoff', 'Book Your Kickoff Consult or First Nurse Visit', 'Schedule a 15-min onboarding call or have a registered nurse visit you for your first injection.', true, 4),
  ('client-elena', 'step-protocol', 'Review Your Approved Protocol', 'Understand your peptide schedule, expected milestones in Weeks 1–4, and what to track daily.', true, 1),
  ('client-elena', 'step-storage', 'Cold-Chain Storage & Prep Guide', 'Keep reconstituted vials refrigerated (2–8 °C), sanitize tops before draw, and follow nurse guidance.', false, 2),
  ('client-elena', 'step-consent', 'Confirm Telehealth Consent & Safety', 'Acknowledge clinical check-in guidelines and emergency contact details with Sir Larry’s care team.', false, 3),
  ('client-elena', 'step-kickoff', 'Book Your Kickoff Consult or First Nurse Visit', 'Schedule a 15-min onboarding call or have a registered nurse visit you for your first injection.', false, 4),
  ('client-daniel', 'step-protocol', 'Review Your Approved Protocol', 'Understand your peptide schedule, expected milestones in Weeks 1–4, and what to track daily.', false, 1),
  ('client-daniel', 'step-storage', 'Cold-Chain Storage & Prep Guide', 'Keep reconstituted vials refrigerated (2–8 °C), sanitize tops before draw, and follow nurse guidance.', false, 2),
  ('client-daniel', 'step-consent', 'Confirm Telehealth Consent & Safety', 'Acknowledge clinical check-in guidelines and emergency contact details with Sir Larry’s care team.', false, 3),
  ('client-daniel', 'step-kickoff', 'Book Your Kickoff Consult or First Nurse Visit', 'Schedule a 15-min onboarding call or have a registered nurse visit you for your first injection.', false, 4)
on conflict (client_id, step_key) do nothing;

-- Seed Client Peptides
insert into public.client_peptides (
  id, client_id, name, category, dosage, frequency, timing, route,
  administered_by, status, vial_remaining_pct, instructions, taken_today, last_taken_at
)
values
  (
    'pep-m-1', 'client-marcus', 'NAD+ Clinical Protocol', 'Cellular Energy & Focus',
    '50 mg', 'Mon & Thu', '7:30 AM • Nurse Visit', 'SubQ Injection',
    'nurse', 'active', 72,
    'Administered slowly by your concierge nurse for sustained focus.', false, null
  ),
  (
    'pep-m-2', 'client-marcus', 'BPC-157', 'Tissue & Gut Recovery',
    '250 mcg', 'Daily (Mon–Fri)', 'Morning • Fasted', 'SubQ Injection',
    'self', 'active', 58,
    'Inject subcutaneously in abdomen; rotate left/right side daily.', true, 'Today, 7:15 AM'
  ),
  (
    'pep-m-3', 'client-marcus', 'CJC-1295 / Ipamorelin', 'Recovery & Sleep',
    '200 mcg', '5 nights / week', '10:00 PM • Fasted', 'SubQ Injection',
    'self', 'active', 84,
    'Take at least 90 min after dinner before bed.', false, null
  ),
  (
    'pep-e-1', 'client-elena', 'BPC-157', 'Tissue & Gut Recovery',
    '250 mcg', 'Daily (5 on, 2 off)', 'Morning • Fasted', 'SubQ Injection',
    'self', 'active', 100,
    'Start after kickoff nurse walkthrough.', false, null
  )
on conflict (id) do nothing;

-- Seed Client Programs
insert into public.client_programs (client_id, program_id)
values
  ('client-marcus', 'prog-executive-lifestyle'),
  ('client-marcus', 'prog-sleep-baseline'),
  ('client-elena', 'prog-core-foundation')
on conflict (client_id, program_id) do nothing;

-- Seed Appointments
insert into public.appointments (
  id, client_id, client_name, type, title, date_label, time_slot,
  location_or_link, nurse_id, nurse_name, peptide_name, dosage, status, notes
)
values
  (
    'appt-1',
    'client-marcus',
    'Marcus Vance',
    'home_nurse_injection',
    'Home Nurse Visit • NAD+ 50 mg',
    'Today',
    '8:00 AM – 8:30 AM',
    'Financial District • Penthouse 14B',
    'nurse-maya',
    'Maya Santos, RN',
    'NAD+ Clinical Protocol',
    '50 mg',
    'scheduled',
    'Ring concierge desk on arrival; access code 4412.'
  ),
  (
    'appt-2',
    'client-elena',
    'Elena Rostova',
    'home_nurse_injection',
    'First-Time Onboarding Injection Walkthrough',
    'Tomorrow',
    '10:30 AM – 11:15 AM',
    'Pacific Heights • Suite 402',
    'nurse-maya',
    'Maya Santos, RN',
    'BPC-157',
    '250 mcg',
    'scheduled',
    'Walkthrough cold storage, reconstitution check, and first dose.'
  ),
  (
    'appt-3',
    'client-marcus',
    'Marcus Vance',
    'telehealth_consult',
    'Monthly Optimization Review w/ Sir Larry',
    'Fri, Dec 18',
    '4:00 PM – 4:20 PM',
    'NovaLife Secure Video Room',
    null,
    null,
    null,
    null,
    'scheduled',
    'Review sleep score trends & Q1 biomarker panel.'
  )
on conflict (id) do nothing;
