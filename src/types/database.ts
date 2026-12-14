export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          client_id: string
          client_name: string
          clinical_visit_note: string | null
          created_at: string
          date_label: string
          dosage: string | null
          enrollment_id: string | null
          id: string
          location_or_link: string
          milestone_block_id: string | null
          notes: string | null
          nurse_id: string | null
          nurse_name: string | null
          peptide_name: string | null
          status: string
          time_slot: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          client_name: string
          clinical_visit_note?: string | null
          created_at?: string
          date_label: string
          dosage?: string | null
          enrollment_id?: string | null
          id: string
          location_or_link: string
          milestone_block_id?: string | null
          notes?: string | null
          nurse_id?: string | null
          nurse_name?: string | null
          peptide_name?: string | null
          status?: string
          time_slot: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_name?: string
          clinical_visit_note?: string | null
          created_at?: string
          date_label?: string
          dosage?: string | null
          enrollment_id?: string | null
          id?: string
          location_or_link?: string
          milestone_block_id?: string | null
          notes?: string | null
          nurse_id?: string | null
          nurse_name?: string | null
          peptide_name?: string | null
          status?: string
          time_slot?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_milestone_block_id_fkey"
            columns: ["milestone_block_id"]
            isOneToOne: false
            referencedRelation: "program_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_nurse_id_fkey"
            columns: ["nurse_id"]
            isOneToOne: false
            referencedRelation: "nurses"
            referencedColumns: ["id"]
          },
        ]
      }
      client_onboarding_steps: {
        Row: {
          client_id: string
          completed: boolean
          created_at: string
          description: string
          id: number
          sort_order: number
          step_key: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          completed?: boolean
          created_at?: string
          description: string
          id?: never
          sort_order?: number
          step_key: string
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          completed?: boolean
          created_at?: string
          description?: string
          id?: never
          sort_order?: number
          step_key?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_peptides: {
        Row: {
          administered_by: string
          category: string
          client_id: string
          created_at: string
          dosage: string
          frequency: string
          id: string
          instructions: string
          last_taken_at: string | null
          name: string
          route: string
          status: string
          taken_today: boolean
          timing: string
          updated_at: string
          vial_remaining_pct: number
        }
        ComputedFields: never
        Insert: {
          administered_by: string
          category: string
          client_id: string
          created_at?: string
          dosage: string
          frequency: string
          id: string
          instructions?: string
          last_taken_at?: string | null
          name: string
          route: string
          status?: string
          taken_today?: boolean
          timing: string
          updated_at?: string
          vial_remaining_pct?: number
        }
        Update: {
          administered_by?: string
          category?: string
          client_id?: string
          created_at?: string
          dosage?: string
          frequency?: string
          id?: string
          instructions?: string
          last_taken_at?: string | null
          name?: string
          route?: string
          status?: string
          taken_today?: boolean
          timing?: string
          updated_at?: string
          vial_remaining_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_peptides_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_program_logs: {
        Row: {
          block_id: string
          block_type: string
          client_id: string
          created_at: string
          enrollment_id: string
          entry: NonNullable<Json>
          id: string
          log_date: string
          logged_at: string
          logged_by: string
          metric_value: number | null
          pillar: string
          program_day: number
          status: string
        }
        ComputedFields: never
        Insert: {
          block_id: string
          block_type: string
          client_id: string
          created_at?: string
          enrollment_id: string
          entry?: NonNullable<Json>
          id: string
          log_date: string
          logged_at?: string
          logged_by?: string
          metric_value?: number | null
          pillar: string
          program_day: number
          status: string
        }
        Update: {
          block_id?: string
          block_type?: string
          client_id?: string
          created_at?: string
          enrollment_id?: string
          entry?: NonNullable<Json>
          id?: string
          log_date?: string
          logged_at?: string
          logged_by?: string
          metric_value?: number | null
          pillar?: string
          program_day?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_program_logs_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "program_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_program_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_program_logs_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "program_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      client_programs: {
        Row: {
          assigned_at: string
          client_id: string
          program_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          client_id: string
          program_id: string
        }
        Update: {
          assigned_at?: string
          client_id?: string
          program_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_programs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_programs_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          allergies: string
          auth_user_id: string | null
          created_at: string
          current_medications: string
          email: string
          full_name: string
          id: string
          intake_notes: string
          intake_payload: Json
          intake_submitted_at: string
          invite_code: string
          joined_at: string
          location: string
          occupation: string
          phone: string
          prefer_home_nurse: boolean
          primary_goals: string[]
          provider_note: string
          schedule_style: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string
          auth_user_id?: string | null
          created_at?: string
          current_medications?: string
          email: string
          full_name: string
          id: string
          intake_notes?: string
          intake_payload?: Json
          intake_submitted_at: string
          invite_code?: string
          joined_at: string
          location?: string
          occupation?: string
          phone?: string
          prefer_home_nurse?: boolean
          primary_goals?: string[]
          provider_note?: string
          schedule_style?: string
          status?: string
          updated_at?: string
        }
        Update: {
          allergies?: string
          auth_user_id?: string | null
          created_at?: string
          current_medications?: string
          email?: string
          full_name?: string
          id?: string
          intake_notes?: string
          intake_payload?: Json
          intake_submitted_at?: string
          invite_code?: string
          joined_at?: string
          location?: string
          occupation?: string
          phone?: string
          prefer_home_nurse?: boolean
          primary_goals?: string[]
          provider_note?: string
          schedule_style?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      enrollment_block_overrides: {
        Row: {
          action: string
          block_id: string
          created_at: string
          created_by: string
          enrollment_id: string
          id: string
          override_payload: Json | null
          override_schedule: Json | null
          override_title: string | null
          reason: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          block_id: string
          created_at?: string
          created_by?: string
          enrollment_id: string
          id: string
          override_payload?: Json | null
          override_schedule?: Json | null
          override_title?: string | null
          reason?: string
          updated_at?: string
        }
        Update: {
          action?: string
          block_id?: string
          created_at?: string
          created_by?: string
          enrollment_id?: string
          id?: string
          override_payload?: Json | null
          override_schedule?: Json | null
          override_title?: string | null
          reason?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_block_overrides_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "program_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_block_overrides_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "program_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      nurses: {
        Row: {
          auth_user_id: string | null
          available: boolean
          bio: string
          completed_visits: number
          created_at: string
          credentials: string
          full_name: string
          id: string
          rating: number
          service_area: string
          specialty: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          available?: boolean
          bio?: string
          completed_visits?: number
          created_at?: string
          credentials: string
          full_name: string
          id: string
          rating?: number
          service_area: string
          specialty: string
          updated_at?: string
        }
        Update: {
          auth_user_id?: string | null
          available?: boolean
          bio?: string
          completed_visits?: number
          created_at?: string
          credentials?: string
          full_name?: string
          id?: string
          rating?: number
          service_area?: string
          specialty?: string
          updated_at?: string
        }
        Relationships: []
      }
      program_blocks: {
        Row: {
          authority: string
          block_type: string
          created_at: string
          id: string
          is_required: boolean
          payload: NonNullable<Json>
          phase_id: string | null
          pillar: string
          program_version_id: string
          schedule: NonNullable<Json>
          sort_order: number
          subtitle: string
          tab_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authority: string
          block_type: string
          created_at?: string
          id: string
          is_required?: boolean
          payload: NonNullable<Json>
          phase_id?: string | null
          pillar: string
          program_version_id: string
          schedule: NonNullable<Json>
          sort_order?: number
          subtitle?: string
          tab_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          authority?: string
          block_type?: string
          created_at?: string
          id?: string
          is_required?: boolean
          payload?: NonNullable<Json>
          phase_id?: string | null
          pillar?: string
          program_version_id?: string
          schedule?: NonNullable<Json>
          sort_order?: number
          subtitle?: string
          tab_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_blocks_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "program_phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_blocks_program_version_id_fkey"
            columns: ["program_version_id"]
            isOneToOne: false
            referencedRelation: "program_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_blocks_tab_id_fkey"
            columns: ["tab_id"]
            isOneToOne: false
            referencedRelation: "program_tabs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_enrollments: {
        Row: {
          assigned_by: string
          client_id: string
          clinician_notes: string
          created_at: string
          id: string
          paused_at: string | null
          paused_days_total: number
          program_id: string
          program_version_id: string
          start_date: string
          status: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string
          client_id: string
          clinician_notes?: string
          created_at?: string
          id: string
          paused_at?: string | null
          paused_days_total?: number
          program_id: string
          program_version_id: string
          start_date?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string
          client_id?: string
          clinician_notes?: string
          created_at?: string
          id?: string
          paused_at?: string | null
          paused_days_total?: number
          program_id?: string
          program_version_id?: string
          start_date?: string
          status?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_enrollments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_enrollments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_enrollments_program_version_id_fkey"
            columns: ["program_version_id"]
            isOneToOne: false
            referencedRelation: "program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      program_phases: {
        Row: {
          created_at: string
          end_day: number
          goal: string
          id: string
          phase_index: number
          program_version_id: string
          start_day: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_day: number
          goal?: string
          id: string
          phase_index: number
          program_version_id: string
          start_day: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_day?: number
          goal?: string
          id?: string
          phase_index?: number
          program_version_id?: string
          start_day?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_phases_program_version_id_fkey"
            columns: ["program_version_id"]
            isOneToOne: false
            referencedRelation: "program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      program_tabs: {
        Row: {
          created_at: string
          id: string
          layout: string
          program_version_id: string
          sort_order: number
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          layout?: string
          program_version_id: string
          sort_order?: number
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          layout?: string
          program_version_id?: string
          sort_order?: number
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_tabs_program_version_id_fkey"
            columns: ["program_version_id"]
            isOneToOne: false
            referencedRelation: "program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      program_versions: {
        Row: {
          changelog: string
          created_at: string
          duration_days: number
          id: string
          program_id: string
          published_at: string | null
          status: string
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          changelog?: string
          created_at?: string
          duration_days?: number
          id: string
          program_id: string
          published_at?: string | null
          status?: string
          updated_at?: string
          version_number: number
        }
        Update: {
          changelog?: string
          created_at?: string
          duration_days?: number
          id?: string
          program_id?: string
          published_at?: string | null
          status?: string
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "program_versions_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          assigned_client_id: string | null
          category: string
          cover_accent: string
          created_at: string
          duration_weeks: number
          highlights: string[]
          id: string
          includes_nurse_support: boolean
          kind: string
          latest_version_id: string | null
          peptides: NonNullable<Json>
          products: NonNullable<Json>
          qualification_flow_id: string | null
          requires_qualification: boolean
          status: string
          subtitle: string
          summary: string
          target_audience: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_client_id?: string | null
          category?: string
          cover_accent?: string
          created_at?: string
          duration_weeks?: number
          highlights?: string[]
          id: string
          includes_nurse_support?: boolean
          kind: string
          latest_version_id?: string | null
          peptides?: NonNullable<Json>
          products?: NonNullable<Json>
          qualification_flow_id?: string | null
          requires_qualification?: boolean
          status?: string
          subtitle?: string
          summary?: string
          target_audience?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_client_id?: string | null
          category?: string
          cover_accent?: string
          created_at?: string
          duration_weeks?: number
          highlights?: string[]
          id?: string
          includes_nurse_support?: boolean
          kind?: string
          latest_version_id?: string | null
          peptides?: NonNullable<Json>
          products?: NonNullable<Json>
          qualification_flow_id?: string | null
          requires_qualification?: boolean
          status?: string
          subtitle?: string
          summary?: string
          target_audience?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programs_assigned_client_id_fkey"
            columns: ["assigned_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programs_latest_version_id_fkey"
            columns: ["latest_version_id"]
            isOneToOne: false
            referencedRelation: "program_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      qualification_flows: {
        Row: {
          accent_color: string
          category: string
          config: NonNullable<Json>
          created_at: string
          default_recommended_program_id: string | null
          estimated_minutes: number
          id: string
          linked_medications: string[]
          linked_program_ids: string[]
          slug: string
          status: string
          steps: NonNullable<Json>
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          category?: string
          config?: NonNullable<Json>
          created_at?: string
          default_recommended_program_id?: string | null
          estimated_minutes?: number
          id: string
          linked_medications?: string[]
          linked_program_ids?: string[]
          slug: string
          status?: string
          steps?: NonNullable<Json>
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          category?: string
          config?: NonNullable<Json>
          created_at?: string
          default_recommended_program_id?: string | null
          estimated_minutes?: number
          id?: string
          linked_medications?: string[]
          linked_program_ids?: string[]
          slug?: string
          status?: string
          steps?: NonNullable<Json>
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qualification_flows_default_recommended_program_id_fkey"
            columns: ["default_recommended_program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      qualification_invites: {
        Row: {
          client_id: string | null
          completed_at: string | null
          created_at: string
          flow_id: string
          id: string
          personal_note: string | null
          program_id: string | null
          recipient_email: string | null
          recipient_name: string | null
          recipient_phone: string | null
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          flow_id: string
          id: string
          personal_note?: string | null
          program_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          status?: string
          token: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          completed_at?: string | null
          created_at?: string
          flow_id?: string
          id?: string
          personal_note?: string | null
          program_id?: string | null
          recipient_email?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qualification_invites_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualification_invites_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "qualification_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qualification_invites_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          appointment_id: string | null
          client_id: string
          created_at: string
          id: string
          last_message_at: string | null
          last_message_preview: string
          last_sender_role: string | null
          nurse_id: string | null
          subject: string
          thread_kind: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          client_id: string
          created_at?: string
          id: string
          last_message_at?: string | null
          last_message_preview?: string
          last_sender_role?: string | null
          nurse_id?: string | null
          subject?: string
          thread_kind: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          client_id?: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          last_message_preview?: string
          last_sender_role?: string | null
          nurse_id?: string | null
          subject?: string
          thread_kind?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_threads_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_threads_nurse_id_fkey"
            columns: ["nurse_id"]
            isOneToOne: false
            referencedRelation: "nurses"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          appointment_id: string | null
          body: string
          client_message_id: string
          created_at: string
          id: string
          sender_id: string
          sender_name: string
          sender_role: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          body: string
          client_message_id: string
          created_at?: string
          id: string
          sender_id: string
          sender_name: string
          sender_role: string
          thread_id: string
        }
        Update: {
          appointment_id?: string | null
          body?: string
          client_message_id?: string
          created_at?: string
          id?: string
          sender_id?: string
          sender_name?: string
          sender_role?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      thread_read_states: {
        Row: {
          last_read_at: string
          reader_id: string
          reader_role: string
          thread_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          last_read_at?: string
          reader_id: string
          reader_role: string
          thread_id: string
          updated_at?: string
        }
        Update: {
          last_read_at?: string
          reader_id?: string
          reader_role?: string
          thread_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_read_states_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          client_id: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          nurse_id: string | null
          onboarding_goals: string[]
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          email: string
          full_name?: string
          id: string
          nurse_id?: string | null
          onboarding_goals?: string[]
          role?: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          nurse_id?: string | null
          onboarding_goals?: string[]
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_profiles_nurse_id_fkey"
            columns: ["nurse_id"]
            isOneToOne: false
            referencedRelation: "nurses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
