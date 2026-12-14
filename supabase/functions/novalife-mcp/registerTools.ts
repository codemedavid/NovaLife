import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { NovaLifeService } from './novalifeService.ts';

function jsonResult(data: unknown) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: `Error: ${message}`,
      },
    ],
  };
}

const blockTypeEnum = z.enum([
  'medication_protocol',
  'peptide_intro',
  'video_briefing',
  'resource_guide',
  'meal_prep_nutrition',
  'daily_lifestyle_task',
  'structured_checkin_log',
  'nurse_or_lab_milestone',
]);

const pillarEnum = z.enum(['clinical', 'nutrition', 'lifestyle', 'education', 'telemetry']);
const timeWindowEnum = z.enum(['morning_fasted', 'midday', 'afternoon', 'evening', 'anytime']);
const recurrenceEnum = z.enum([
  'once_on_day',
  'daily',
  'weekly_days',
  'cycle_on_off',
  'phase_always',
]);

const customBlockSchema = z.object({
  blockType: blockTypeEnum.describe('Type of Program OS block'),
  title: z.string().min(1).describe('Block title shown to the client'),
  subtitle: z.string().optional().describe('Short subtitle or summary'),
  pillar: pillarEnum.optional().describe('Optional pillar override'),
  timeWindow: timeWindowEnum.optional().describe('Time of day window'),
  recurrence: recurrenceEnum.optional().describe('Recurrence pattern'),
  startDay: z.number().int().min(1).optional().describe('1-indexed start day'),
  endDay: z.number().int().min(1).optional().describe('1-indexed inclusive end day'),
  weekdays: z.array(z.number().int().min(0).max(6)).optional().describe('Weekdays 0=Sun..6=Sat'),
  isRequired: z.boolean().optional().describe('Whether block is required'),
  payload: z.record(z.unknown()).optional().describe('Optional custom block payload JSON'),
});

export function registerNovaLifeTools(server: McpServer, service: NovaLifeService) {
  // ---------------------------------------------------------------------------
  // 1. Clinic Briefing & Operations
  // ---------------------------------------------------------------------------

  server.tool(
    'get_clinic_briefing',
    'Get an executive overview of what is happening across NovaLife right now: prioritized to-do action items, clients pending intake review, unread client/nurse messages, upcoming/active appointments, onboarding progress, low peptide vial alerts, and flagged logs. Call this first when asked "what do I need to do?" or "what is happening?".',
    {},
    async () => {
      try {
        return jsonResult(await service.getClinicBriefing());
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'list_clients',
    'List or search NovaLife clients. Optionally filter by status (pending_review, approved_onboarding, active) or search by name, email, or location.',
    {
      status: z.enum(['pending_review', 'approved_onboarding', 'active']).optional(),
      search: z.string().optional().describe('Search by client name, email, or location'),
    },
    async ({ status, search }: { status?: 'pending_review' | 'approved_onboarding' | 'active'; search?: string }) => {
      try {
        return jsonResult(await service.listClients({ status, search }));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'get_client_details',
    'Get a full dossier for a specific client (by client ID or partial name/email): intake answers, onboarding steps, active peptides, enrolled programs, appointments, recent logs, and message threads.',
    {
      client: z.string().min(1).describe('Client ID, full name, partial name, or email'),
    },
    async ({ client }: { client: string }) => {
      try {
        return jsonResult(await service.getClientDetails(client));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'approve_client',
    'Approve a client who is pending intake review, moving them to approved_onboarding or active status and completing their intake/review onboarding steps.',
    {
      client: z.string().min(1).describe('Client ID or name'),
      nextStatus: z.enum(['approved_onboarding', 'active']).optional().default('approved_onboarding'),
      providerNote: z.string().optional().describe('Optional updated clinical provider note'),
    },
    async ({ client, nextStatus, providerNote }: { client: string; nextStatus?: 'approved_onboarding' | 'active'; providerNote?: string }) => {
      try {
        return jsonResult(await service.approveClient(client, { nextStatus, providerNote }));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'update_client_note',
    'Update the clinical provider note on a client profile.',
    {
      client: z.string().min(1).describe('Client ID or name'),
      providerNote: z.string().describe('New provider note text'),
    },
    async ({ client, providerNote }: { client: string; providerNote: string }) => {
      try {
        return jsonResult(await service.updateClientNote(client, providerNote));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // 2. Calendar & Appointments
  // ---------------------------------------------------------------------------

  server.tool(
    'list_appointments',
    'Check the clinic calendar and list appointments. Supports filtering by status (use "upcoming" for scheduled + en_route), appointment type, client, nurse, or date text.',
    {
      status: z.enum(['upcoming', 'scheduled', 'en_route', 'completed', 'cancelled']).optional(),
      type: z.enum(['home_nurse_injection', 'telehealth_consult', 'lab_baseline']).optional(),
      client: z.string().optional().describe('Filter by client ID or name'),
      nurse: z.string().optional().describe('Filter by nurse ID or name'),
      dateQuery: z.string().optional().describe('Substring match against dateLabel (e.g., "Today", "Tomorrow", "Dec")'),
    },
    async (filters: Parameters<NovaLifeService['listAppointments']>[0]) => {
      try {
        return jsonResult(await service.listAppointments(filters));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'list_nurses',
    'List NovaLife clinical nurses, their specialties, service areas, ratings, and availability.',
    {
      availableOnly: z.boolean().optional().describe('Only return currently available nurses'),
    },
    async ({ availableOnly }: { availableOnly?: boolean }) => {
      try {
        return jsonResult(await service.listNurses(availableOnly));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'schedule_appointment',
    'Book a new appointment on the calendar (home nurse injection, telehealth consult, or lab baseline) for a client, with optional nurse assignment and client chat notification.',
    {
      client: z.string().min(1).describe('Client ID or name'),
      type: z.enum(['home_nurse_injection', 'telehealth_consult', 'lab_baseline']),
      title: z.string().min(1).describe('Appointment title (e.g., "NAD+ Home Nurse Injection")'),
      dateLabel: z.string().min(1).describe('Date label shown in calendar (e.g., "Tomorrow · Dec 15" or "Thu, Dec 17")'),
      timeSlot: z.string().min(1).describe('Time slot (e.g., "10:00 AM")'),
      locationOrLink: z.string().optional().describe('Home address, clinic location, or video link'),
      nurse: z.string().optional().describe('Optional nurse ID or name'),
      peptideName: z.string().optional().describe('Optional peptide name for injection visits'),
      dosage: z.string().optional().describe('Optional dosage for injection visits'),
      notes: z.string().optional().describe('Optional visit prep or clinical notes'),
      notifyClient: z.boolean().optional().default(false).describe('Send a confirmation message in the client chat thread'),
    },
    async (input: Parameters<NovaLifeService['scheduleAppointment']>[0]) => {
      try {
        return jsonResult(await service.scheduleAppointment(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'update_appointment',
    'Update an existing appointment: change status (scheduled, en_route, completed, cancelled), reschedule date/time, reassign nurse, or add clinical visit notes.',
    {
      appointmentId: z.string().min(1).describe('Appointment ID'),
      status: z.enum(['scheduled', 'en_route', 'completed', 'cancelled']).optional(),
      dateLabel: z.string().optional(),
      timeSlot: z.string().optional(),
      locationOrLink: z.string().optional(),
      nurse: z.string().optional().describe('Nurse ID or name (pass empty string to unassign)'),
      notes: z.string().optional(),
      clinicalVisitNote: z.string().optional(),
    },
    async (input: Parameters<NovaLifeService['updateAppointment']>[0]) => {
      try {
        return jsonResult(await service.updateAppointment(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // 3. Programs & Sending Programs to Clients
  // ---------------------------------------------------------------------------

  server.tool(
    'list_programs',
    'List NovaLife programs (templates, open lifestyle programs, and custom client programs) with enrollment counts and durations.',
    {
      kind: z.enum(['basic_template', 'open_lifestyle', 'custom']).optional(),
      status: z.enum(['draft', 'published', 'archived']).optional(),
      search: z.string().optional().describe('Search by title, subtitle, or category'),
    },
    async (filters: Parameters<NovaLifeService['listPrograms']>[0]) => {
      try {
        return jsonResult(await service.listPrograms(filters));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'get_program_details',
    'Get full details of a program (by ID or title), including its published version, tabs, phases, blocks, peptide blueprints, and active enrollments.',
    {
      program: z.string().min(1).describe('Program ID or title'),
    },
    async ({ program }: { program: string }) => {
      try {
        return jsonResult(await service.getProgramDetails(program));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'create_program',
    'Create a new published NovaLife program complete with Program OS version, tabs, phase, peptide protocol blocks, and optional lifestyle/nutrition/check-in blocks. Optionally assign it directly to a client and send them a welcome message.',
    {
      title: z.string().min(1).describe('Program title'),
      subtitle: z.string().optional().describe('Short subtitle'),
      kind: z.enum(['basic_template', 'open_lifestyle', 'custom']).optional(),
      category: z.string().optional().describe('Category (e.g., "Executive Longevity", "Metabolic Reset", "Custom Concierge")'),
      targetAudience: z.string().optional(),
      durationWeeks: z.number().int().min(1).max(52).optional().default(8),
      summary: z.string().min(1).describe('Program clinical summary and goal'),
      highlights: z.array(z.string()).optional().describe('Bullet highlights'),
      includesNurseSupport: z.boolean().optional().default(false),
      requiresQualification: z.boolean().optional().default(false),
      qualificationFlowId: z.string().optional(),
      peptides: z
        .array(
          z.object({
            name: z.string().min(1),
            category: z.string().optional(),
            dosage: z.string().min(1),
            frequency: z.string().optional(),
            timing: z.string().optional(),
            route: z.enum(['SubQ Injection', 'IM Injection', 'Oral / Sublingual']).optional(),
            administeredBy: z.enum(['self', 'nurse']).optional(),
            instructions: z.string().optional(),
          }),
        )
        .optional()
        .describe('Peptide blueprints to include in the program (automatically creates medication_protocol blocks)'),
      products: z
        .array(
          z.object({
            name: z.string().min(1),
            category: z.enum(['Peptide', 'Supplement', 'Lab Panel', 'Concierge Kit']),
            cadence: z.string().min(1),
          }),
        )
        .optional(),
      blocks: z
        .array(customBlockSchema)
        .optional()
        .describe('Additional Program OS blocks (lifestyle, nutrition, video, resource, check-in, nurse/lab milestone)'),
      assignToClient: z.string().optional().describe('Optional client ID or name to immediately enroll in this program'),
      welcomeMessage: z.string().optional().describe('Optional message to send the assigned client in chat'),
    },
    async (input: Parameters<NovaLifeService['createProgram']>[0]) => {
      try {
        return jsonResult(await service.createProgram(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'add_program_block',
    'Add a new block (medication protocol, peptide intro, lifestyle habit, meal prep, video briefing, resource guide, check-in, or nurse/lab milestone) to an existing program.',
    {
      program: z.string().min(1).describe('Program ID or title'),
      block: customBlockSchema,
      phaseIndex: z.number().int().min(1).optional().default(1),
    },
    async (input: Parameters<NovaLifeService['addProgramBlock']>[0]) => {
      try {
        return jsonResult(await service.addProgramBlock(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'assign_program_to_client',
    'Send and assign an existing program to a client: creates an active enrollment, links the program to the client, adds any new peptides from the program to the client, and optionally sends them a chat message notifying them.',
    {
      client: z.string().min(1).describe('Client ID or name'),
      program: z.string().min(1).describe('Program ID or title'),
      clinicianNotes: z.string().optional().describe('Clinician notes for this enrollment'),
      startDate: z.string().optional().describe('YYYY-MM-DD start date (defaults to today)'),
      notifyClient: z.boolean().optional().default(true).describe('Send a message to the client notifying them of the assigned program'),
      messageBody: z.string().optional().describe('Optional custom message to send instead of the default program assignment note'),
    },
    async (input: Parameters<NovaLifeService['assignProgramToClient']>[0]) => {
      try {
        return jsonResult(await service.assignProgramToClient(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'unassign_program_from_client',
    'Archive an active enrollment and unassign a program from a client.',
    {
      client: z.string().min(1).describe('Client ID or name'),
      program: z.string().min(1).describe('Program ID or title'),
    },
    async ({ client, program }: { client: string; program: string }) => {
      try {
        return jsonResult(await service.unassignProgramFromClient(client, program));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // 4. Messaging & Sending Items to Clients
  // ---------------------------------------------------------------------------

  server.tool(
    'list_message_threads',
    'List message threads across the clinic (provider-client threads and nurse oversight threads) with unread counts and latest previews.',
    {
      unreadOnly: z.boolean().optional().describe('Only show threads with unread messages'),
      client: z.string().optional().describe('Filter by client ID or name'),
    },
    async (filters: Parameters<NovaLifeService['listMessageThreads']>[0]) => {
      try {
        return jsonResult(await service.listMessageThreads(filters));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'get_thread_messages',
    'Read messages in a conversation thread (by threadId or client ID/name). Optionally mark the thread as read for the provider.',
    {
      threadId: z.string().optional().describe('Specific thread ID'),
      client: z.string().optional().describe('Client ID or name (resolves their provider thread)'),
      limit: z.number().int().min(1).max(100).optional().default(50),
      markAsRead: z.boolean().optional().default(false),
    },
    async (input: Parameters<NovaLifeService['getThreadMessages']>[0]) => {
      try {
        return jsonResult(await service.getThreadMessages(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'send_message_to_client',
    'Send a real-time message as Sir Larry, NP (Provider) to a client. Automatically resolves or creates the canonical provider-client thread and delivers live to the NovaLife app.',
    {
      client: z.string().optional().describe('Client ID or name (required unless threadId is provided)'),
      threadId: z.string().optional().describe('Optional explicit threadId (e.g., to post into a nurse oversight thread)'),
      body: z.string().min(1).describe('Message text to send'),
      appointmentId: z.string().optional().describe('Optional related appointment ID'),
      subject: z.string().optional().describe('Optional subject if creating a brand-new thread'),
    },
    async (input: Parameters<NovaLifeService['sendMessageToClient']>[0]) => {
      try {
        return jsonResult(await service.sendMessageToClient(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'send_qualification_invite',
    'Create and send a trackable clinical qualification / intake invite link (with unique token) for a prospect or existing client, optionally tied to a specific program.',
    {
      recipientName: z.string().min(1).describe('Name of the recipient'),
      recipientEmail: z.string().optional(),
      recipientPhone: z.string().optional(),
      flowId: z.string().optional().describe('Optional qualification flow ID (defaults to first published flow)'),
      program: z.string().optional().describe('Optional program ID or title the invite is for'),
      client: z.string().optional().describe('Optional existing client ID or name to link & message'),
      personalNote: z.string().optional().describe('Personal note included with the invite'),
      notifyClient: z.boolean().optional().default(true).describe('If an existing client is specified, also send the invite code in their chat thread'),
    },
    async (input: Parameters<NovaLifeService['sendQualificationInvite']>[0]) => {
      try {
        return jsonResult(await service.sendQualificationInvite(input));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  // ---------------------------------------------------------------------------
  // 5. MCP Prompts (reusable operator workflows)
  // ---------------------------------------------------------------------------

  server.prompt(
    'daily-clinic-briefing',
    'Generate a concise executive daily briefing for Sir Larry, NP covering pending intakes, unread messages, today\'s appointments, and urgent client alerts.',
    {},
    async () => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: 'Call get_clinic_briefing and list_appointments(status="upcoming"), then give me a clear, prioritized summary of what I need to do today, which clients need replies or intake approval, and what appointments are on the calendar.',
          },
        },
      ],
    }),
  );

  server.prompt(
    'design-and-send-program',
    'Design a tailored NovaLife longevity or peptide program for a client and assign it to them with a personalized welcome message.',
    {
      clientName: z.string().describe('Name of the client'),
      goal: z.string().describe('Primary health or longevity goal'),
    },
    async ({ clientName, goal }: { clientName: string; goal: string }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Look up ${clientName} using get_client_details so we respect their allergies, medications, and preferences. Then propose a custom NovaLife program focused on "${goal}" (with peptides, daily lifestyle habits, and check-ins). Once confirmed, create it with create_program and assign it to ${clientName}.`,
          },
        },
      ],
    }),
  );
}
