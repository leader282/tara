export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      account_deletion_requests: {
        Row: {
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          processing_started_at: string | null
          reason: string | null
          requested_at: string
          scheduled_for: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          failed_at?: string | null
          failure_message?: string | null
          id?: string
          processing_started_at?: string | null
          reason?: string | null
          requested_at?: string
          scheduled_for?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          canceled_at?: string | null
          completed_at?: string | null
          created_at?: string
          failed_at?: string | null
          failure_message?: string | null
          id?: string
          processing_started_at?: string | null
          reason?: string | null
          requested_at?: string
          scheduled_for?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      couple_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          couple_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          invite_code: string
          status: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          couple_id: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          invite_code: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          couple_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          invite_code?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_invites_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_members: {
        Row: {
          couple_id: string
          id: string
          joined_at: string
          role: string
          status: string
          user_id: string
        }
        Insert: {
          couple_id: string
          id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          couple_id?: string
          id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_members_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_rituals: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          ritual_template_id: string
          scheduled_for: string
          status: string
          updated_at: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          ritual_template_id: string
          scheduled_for: string
          status?: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          ritual_template_id?: string
          scheduled_for?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_rituals_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couple_rituals_ritual_template_id_fkey"
            columns: ["ritual_template_id"]
            isOneToOne: false
            referencedRelation: "ritual_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_settings: {
        Row: {
          couple_id: string
          created_at: string
          privacy_level: string
          ritual_frequency: string
          theme: string | null
          updated_at: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          privacy_level?: string
          ritual_frequency?: string
          theme?: string | null
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          privacy_level?: string
          ritual_frequency?: string
          theme?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_settings_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          anniversary_date: string | null
          created_at: string
          created_by: string
          id: string
          next_meetup_at: string | null
          next_meetup_location: string | null
          status: string
          updated_at: string
        }
        Insert: {
          anniversary_date?: string | null
          created_at?: string
          created_by: string
          id?: string
          next_meetup_at?: string | null
          next_meetup_location?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          anniversary_date?: string | null
          created_at?: string
          created_by?: string
          id?: string
          next_meetup_at?: string | null
          next_meetup_location?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          failed_at?: string | null
          failure_message?: string | null
          id?: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          failed_at?: string | null
          failure_message?: string | null
          id?: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      game_answers: {
        Row: {
          answer: Json
          created_at: string
          game_session_id: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          answer: Json
          created_at?: string
          game_session_id: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: Json
          created_at?: string
          game_session_id?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_answers_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_sessions: {
        Row: {
          couple_id: string
          created_at: string
          created_by: string | null
          current_turn_user_id: string | null
          finished_at: string | null
          game_type: string
          id: string
          last_move_at: string | null
          move_count: number
          state: Json
          status: string
          submitted_user_ids: string[]
          updated_at: string
          winner_user_id: string | null
        }
        Insert: {
          couple_id: string
          created_at?: string
          created_by?: string | null
          current_turn_user_id?: string | null
          finished_at?: string | null
          game_type: string
          id?: string
          last_move_at?: string | null
          move_count?: number
          state?: Json
          status?: string
          submitted_user_ids?: string[]
          updated_at?: string
          winner_user_id?: string | null
        }
        Update: {
          couple_id?: string
          created_at?: string
          created_by?: string | null
          current_turn_user_id?: string | null
          finished_at?: string | null
          game_type?: string
          id?: string
          last_move_at?: string | null
          move_count?: number
          state?: Json
          status?: string
          submitted_user_ids?: string[]
          updated_at?: string
          winner_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_sessions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      location_notes: {
        Row: {
          body: string
          couple_id: string
          created_at: string
          id: string
          latitude: number
          longitude: number
          place_label: string | null
          user_id: string
        }
        Insert: {
          body: string
          couple_id: string
          created_at?: string
          id?: string
          latitude: number
          longitude: number
          place_label?: string | null
          user_id: string
        }
        Update: {
          body?: string
          couple_id?: string
          created_at?: string
          id?: string
          latitude?: number
          longitude?: number
          place_label?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_notes_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      location_places: {
        Row: {
          arrived_at: string
          couple_id: string
          id: string
          latitude: number
          longitude: number
          place_label: string | null
          share_id: string
          user_id: string
        }
        Insert: {
          arrived_at?: string
          couple_id: string
          id?: string
          latitude: number
          longitude: number
          place_label?: string | null
          share_id: string
          user_id: string
        }
        Update: {
          arrived_at?: string
          couple_id?: string
          id?: string
          latitude?: number
          longitude?: number
          place_label?: string | null
          share_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_places_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_places_share_id_fkey"
            columns: ["share_id"]
            isOneToOne: false
            referencedRelation: "location_shares"
            referencedColumns: ["id"]
          },
        ]
      }
      location_shares: {
        Row: {
          couple_id: string
          created_at: string
          ends_at: string | null
          id: string
          started_at: string
          user_id: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          ends_at?: string | null
          id?: string
          started_at?: string
          user_id: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_shares_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          couple_id: string
          created_at: string
          duration_ms: number | null
          height: number | null
          id: string
          media_type: string
          memory_capsule_id: string | null
          mime_type: string
          owner_id: string
          purpose: string
          ritual_completion_id: string | null
          size_bytes: number | null
          sort_order: number | null
          storage_path: string
          upload_status: string
          uploaded_at: string | null
          width: number | null
        }
        Insert: {
          couple_id: string
          created_at?: string
          duration_ms?: number | null
          height?: number | null
          id?: string
          media_type: string
          memory_capsule_id?: string | null
          mime_type: string
          owner_id: string
          purpose?: string
          ritual_completion_id?: string | null
          size_bytes?: number | null
          sort_order?: number | null
          storage_path: string
          upload_status?: string
          uploaded_at?: string | null
          width?: number | null
        }
        Update: {
          couple_id?: string
          created_at?: string
          duration_ms?: number | null
          height?: number | null
          id?: string
          media_type?: string
          memory_capsule_id?: string | null
          mime_type?: string
          owner_id?: string
          purpose?: string
          ritual_completion_id?: string | null
          size_bytes?: number | null
          sort_order?: number | null
          storage_path?: string
          upload_status?: string
          uploaded_at?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_memory_capsule_id_fkey"
            columns: ["memory_capsule_id"]
            isOneToOne: false
            referencedRelation: "memory_capsules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_ritual_completion_id_fkey"
            columns: ["ritual_completion_id"]
            isOneToOne: false
            referencedRelation: "ritual_completions"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_capsule_contents: {
        Row: {
          capsule_id: string
          created_at: string
          media_asset_id: string | null
          note: string | null
          updated_at: string
        }
        Insert: {
          capsule_id: string
          created_at?: string
          media_asset_id?: string | null
          note?: string | null
          updated_at?: string
        }
        Update: {
          capsule_id?: string
          created_at?: string
          media_asset_id?: string | null
          note?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_capsule_contents_capsule_id_fkey"
            columns: ["capsule_id"]
            isOneToOne: true
            referencedRelation: "memory_capsules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_capsule_contents_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_capsules: {
        Row: {
          couple_id: string
          created_at: string
          creator_id: string
          emotional_context: string | null
          id: string
          opened_at: string | null
          opened_by: string | null
          title: string
          unlock_at: string
          unlock_type: string
          updated_at: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          creator_id: string
          emotional_context?: string | null
          id?: string
          opened_at?: string | null
          opened_by?: string | null
          title: string
          unlock_at: string
          unlock_type?: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          creator_id?: string
          emotional_context?: string | null
          id?: string
          opened_at?: string | null
          opened_by?: string | null
          title?: string
          unlock_at?: string
          unlock_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_capsules_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          created_at: string
          expo_ticket_id: string | null
          id: string
          notification_id: string
          push_token_id: string
          receipt_checked_at: string | null
          receipt_details: Json | null
          receipt_message: string | null
          receipt_status: string | null
          ticket_details: Json | null
          ticket_message: string | null
          ticket_status: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          expo_ticket_id?: string | null
          id?: string
          notification_id: string
          push_token_id: string
          receipt_checked_at?: string | null
          receipt_details?: Json | null
          receipt_message?: string | null
          receipt_status?: string | null
          ticket_details?: Json | null
          ticket_message?: string | null
          ticket_status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          expo_ticket_id?: string | null
          id?: string
          notification_id?: string
          push_token_id?: string
          receipt_checked_at?: string | null
          receipt_details?: Json | null
          receipt_message?: string | null
          receipt_status?: string | null
          ticket_details?: Json | null
          ticket_message?: string | null
          ticket_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notification_queue"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_push_token_id_fkey"
            columns: ["push_token_id"]
            isOneToOne: false
            referencedRelation: "push_tokens"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          capsules_enabled: boolean
          countdown_enabled: boolean
          created_at: string
          games_enabled: boolean
          location_enabled: boolean
          presence_enabled: boolean
          quiet_hours_enabled: boolean
          rituals_enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          capsules_enabled?: boolean
          countdown_enabled?: boolean
          created_at?: string
          games_enabled?: boolean
          location_enabled?: boolean
          presence_enabled?: boolean
          quiet_hours_enabled?: boolean
          rituals_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          capsules_enabled?: boolean
          countdown_enabled?: boolean
          created_at?: string
          games_enabled?: boolean
          location_enabled?: boolean
          presence_enabled?: boolean
          quiet_hours_enabled?: boolean
          rituals_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_queue: {
        Row: {
          attempts: number
          body: string
          couple_id: string | null
          created_at: string
          data: Json
          dedupe_key: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          last_attempt_at: string | null
          max_attempts: number
          recipient_user_id: string
          scheduled_for: string
          sent_at: string | null
          skipped_at: string | null
          source_id: string | null
          source_table: string | null
          status: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          body: string
          couple_id?: string | null
          created_at?: string
          data?: Json
          dedupe_key?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          recipient_user_id: string
          scheduled_for?: string
          sent_at?: string | null
          skipped_at?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          body?: string
          couple_id?: string | null
          created_at?: string
          data?: Json
          dedupe_key?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          last_attempt_at?: string | null
          max_attempts?: number
          recipient_user_id?: string
          scheduled_for?: string
          sent_at?: string | null
          skipped_at?: string | null
          source_id?: string | null
          source_table?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_queue_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      presence_events: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          optional_message: string | null
          sender_id: string
          type: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          optional_message?: string | null
          sender_id: string
          type: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          optional_message?: string | null
          sender_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "presence_events_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_safety_events: {
        Row: {
          couple_id: string | null
          created_at: string
          id: string
          metadata: Json
          type: string
          user_id: string | null
        }
        Insert: {
          couple_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          type: string
          user_id?: string | null
        }
        Update: {
          couple_id?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "privacy_safety_events_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          birthday: string | null
          city: string | null
          country: string | null
          created_at: string
          display_name: string
          id: string
          onboarding_completed: boolean
          timezone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          birthday?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name: string
          id: string
          onboarding_completed?: boolean
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          birthday?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          display_name?: string
          id?: string
          onboarding_completed?: boolean
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          app_version: string | null
          created_at: string
          device_id: string | null
          id: string
          last_seen_at: string
          native_token: string | null
          platform: string
          project_id: string | null
          revoked_at: string | null
          status: string
          token: string
          token_type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          native_token?: string | null
          platform: string
          project_id?: string | null
          revoked_at?: string | null
          status?: string
          token: string
          token_type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          device_id?: string | null
          id?: string
          last_seen_at?: string
          native_token?: string | null
          platform?: string
          project_id?: string | null
          revoked_at?: string | null
          status?: string
          token?: string
          token_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ritual_completions: {
        Row: {
          couple_ritual_id: string
          created_at: string
          id: string
          media_asset_id: string | null
          text_response: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          couple_ritual_id: string
          created_at?: string
          id?: string
          media_asset_id?: string | null
          text_response?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          couple_ritual_id?: string
          created_at?: string
          id?: string
          media_asset_id?: string | null
          text_response?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ritual_completions_couple_ritual_id_fkey"
            columns: ["couple_ritual_id"]
            isOneToOne: false
            referencedRelation: "couple_rituals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ritual_completions_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      ritual_templates: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          input_type: string
          is_active: boolean
          prompt: string
          title: string
        }
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          input_type: string
          is_active?: boolean
          prompt: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          input_type?: string
          is_active?: boolean
          prompt?: string
          title?: string
        }
        Relationships: []
      }
      song_picks: {
        Row: {
          channel: string | null
          couple_id: string
          created_at: string
          id: string
          note: string | null
          picked_on: string
          title: string
          updated_at: string
          user_id: string
          video_id: string
        }
        Insert: {
          channel?: string | null
          couple_id: string
          created_at?: string
          id?: string
          note?: string | null
          picked_on: string
          title: string
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          channel?: string | null
          couple_id?: string
          created_at?: string
          id?: string
          note?: string | null
          picked_on?: string
          title?: string
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_picks_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      timeline_items: {
        Row: {
          actor_id: string | null
          couple_id: string
          created_at: string
          id: string
          payload: Json
          subtitle: string | null
          title: string
          type: string
        }
        Insert: {
          actor_id?: string | null
          couple_id: string
          created_at?: string
          id?: string
          payload?: Json
          subtitle?: string | null
          title: string
          type: string
        }
        Update: {
          actor_id?: string | null
          couple_id?: string
          created_at?: string
          id?: string
          payload?: Json
          subtitle?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "timeline_items_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocked_name: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocked_name: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocked_name?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          couple_id: string | null
          created_at: string
          details: string | null
          id: string
          reason: string
          reported_id: string | null
          reporter_id: string | null
        }
        Insert: {
          couple_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reported_id?: string | null
          reporter_id?: string | null
        }
        Update: {
          couple_id?: string | null
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reported_id?: string | null
          reporter_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_reports_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          created_at: string
          emotional_tone: string | null
          notification_tone: string | null
          preferred_love_signals: string[]
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emotional_tone?: string | null
          notification_tone?: string | null
          preferred_love_signals?: string[]
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          emotional_tone?: string | null
          notification_tone?: string | null
          preferred_love_signals?: string[]
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_couple_invite: {
        Args: { p_invite_code: string }
        Returns: {
          couple_id: string
        }[]
      }
      build_my_data_export: { Args: never; Returns: Json }
      cancel_account_deletion_request: {
        Args: { p_request_id: string }
        Returns: {
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          processing_started_at: string | null
          reason: string | null
          requested_at: string
          scheduled_for: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "account_deletion_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_game_session: {
        Args: { p_game_session_id: string }
        Returns: string
      }
      claim_storage_cleanup_batch: {
        Args: { p_limit?: number }
        Returns: {
          storage_path: string
        }[]
      }
      complete_data_export_request: {
        Args: { p_request_id: string }
        Returns: {
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "data_export_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_ritual: {
        Args: {
          p_couple_ritual_id: string
          p_media_asset_id?: string
          p_media_asset_ids?: string[]
          p_text_response?: string
        }
        Returns: {
          completed_count: number
          couple_ritual_id: string
          is_revealed: boolean
          status: string
        }[]
      }
      complete_storage_cleanup: {
        Args: { p_storage_paths: string[] }
        Returns: number
      }
      create_couple_with_invite: {
        Args: {
          p_anniversary_date?: string
          p_next_meetup_at?: string
          p_next_meetup_location?: string
        }
        Returns: {
          couple_id: string
          expires_at: string
          invite_code: string
          invite_id: string
        }[]
      }
      create_memory_capsule: {
        Args: {
          p_emotional_context?: string
          p_media_asset_id?: string
          p_media_asset_ids?: string[]
          p_note?: string
          p_title: string
          p_unlock_at?: string
        }
        Returns: {
          couple_id: string
          created_at: string
          creator_id: string
          emotional_context: string
          id: string
          opened_at: string
          opened_by: string
          title: string
          unlock_at: string
          unlock_type: string
          updated_at: string
        }[]
      }
      delete_location_note: { Args: { p_note_id: string }; Returns: string }
      delete_memory_capsule: { Args: { p_capsule_id: string }; Returns: string }
      drop_location_note: {
        Args: {
          p_body: string
          p_latitude: number
          p_longitude: number
          p_place_label?: string
        }
        Returns: string
      }
      enqueue_due_capsule_unlock_notifications: { Args: never; Returns: number }
      enqueue_due_ritual_reminders: { Args: never; Returns: number }
      ensure_daily_ritual: {
        Args: { p_scheduled_for?: string }
        Returns: {
          couple_ritual_id: string
        }[]
      }
      expire_doodle_round: {
        Args: { p_game_session_id: string }
        Returns: string
      }
      fail_data_export_request: {
        Args: { p_message?: string; p_request_id: string }
        Returns: {
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "data_export_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      invite_partner_to_listen: { Args: { p_title?: string }; Returns: string }
      invite_partner_to_tap_together: { Args: never; Returns: string }
      invite_partner_to_watch_doodle: { Args: never; Returns: string }
      leave_current_couple: {
        Args: { p_confirmation: string }
        Returns: {
          archived: boolean
          couple_id: string
        }[]
      }
      mark_media_asset_failed: {
        Args: { p_media_asset_id: string }
        Returns: {
          id: string
          upload_status: string
        }[]
      }
      mark_media_asset_uploaded: {
        Args: {
          p_height?: number
          p_media_asset_id: string
          p_size_bytes: number
          p_width?: number
        }
        Returns: {
          couple_id: string
          created_at: string
          duration_ms: number | null
          height: number | null
          id: string
          media_type: string
          memory_capsule_id: string | null
          mime_type: string
          owner_id: string
          purpose: string
          ritual_completion_id: string | null
          size_bytes: number | null
          sort_order: number | null
          storage_path: string
          upload_status: string
          uploaded_at: string | null
          width: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "media_assets"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      open_doodle_round: {
        Args: { p_game_session_id: string }
        Returns: string
      }
      open_memory_capsule: {
        Args: { p_capsule_id: string }
        Returns: {
          couple_id: string
          created_at: string
          creator_id: string
          emotional_context: string
          id: string
          opened_at: string
          opened_by: string
          title: string
          unlock_at: string
          unlock_type: string
          updated_at: string
        }[]
      }
      play_game_move: {
        Args: { p_game_session_id: string; p_move: Json }
        Returns: {
          current_turn_user_id: string
          game_session_id: string
          move_count: number
          status: string
          winner_user_id: string
        }[]
      }
      prune_couple_history: {
        Args: {
          p_previous_rituals_to_keep?: number
          p_timeline_days_to_keep?: number
        }
        Returns: {
          deleted_media: number
          deleted_rituals: number
          deleted_timeline_items: number
          queued_files: number
        }[]
      }
      purge_expired_location_shares: { Args: never; Returns: undefined }
      queue_user_media_cleanup: { Args: { p_user_id: string }; Returns: number }
      rate_finish_sentence: {
        Args: { p_game_session_id: string; p_ratings: Json }
        Returns: Json
      }
      record_location_place: {
        Args: {
          p_latitude: number
          p_longitude: number
          p_place_label?: string
          p_share_id: string
        }
        Returns: string
      }
      record_tap_together: {
        Args: { p_held_seconds: number }
        Returns: boolean
      }
      register_push_token: {
        Args: {
          p_app_version?: string
          p_device_id?: string
          p_native_token?: string
          p_platform: string
          p_project_id?: string
          p_token: string
          p_token_type?: string
        }
        Returns: {
          app_version: string | null
          created_at: string
          device_id: string | null
          id: string
          last_seen_at: string
          native_token: string | null
          platform: string
          project_id: string | null
          revoked_at: string | null
          status: string
          token: string
          token_type: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "push_tokens"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      report_partner: {
        Args: { p_block?: boolean; p_details?: string; p_reason: string }
        Returns: boolean
      }
      request_account_deletion: {
        Args: { p_confirmation: string; p_reason?: string }
        Returns: {
          canceled_at: string | null
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          processing_started_at: string | null
          reason: string | null
          requested_at: string
          scheduled_for: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "account_deletion_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      request_data_export: {
        Args: never
        Returns: {
          completed_at: string | null
          created_at: string
          failed_at: string | null
          failure_message: string | null
          id: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "data_export_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reserve_media_asset: {
        Args: {
          p_duration_ms?: number
          p_height?: number
          p_mime_type: string
          p_purpose?: string
          p_size_bytes?: number
          p_width?: number
        }
        Returns: {
          couple_id: string
          duration_ms: number
          height: number
          id: string
          media_type: string
          mime_type: string
          owner_id: string
          purpose: string
          size_bytes: number
          storage_path: string
          upload_status: string
          width: number
        }[]
      }
      send_presence_pulse: {
        Args: { p_optional_message?: string; p_type: string }
        Returns: {
          couple_id: string
          created_at: string
          id: string
          optional_message: string
          sender_id: string
          type: string
        }[]
      }
      share_song_of_the_day: {
        Args: {
          p_channel?: string
          p_note?: string
          p_title: string
          p_video_id: string
        }
        Returns: string
      }
      start_doodle_round: {
        Args: { p_options?: Json; p_strokes: Json; p_word: string }
        Returns: {
          game_session_id: string
        }[]
      }
      start_game_session: {
        Args: { p_content?: Json; p_game_type: string }
        Returns: {
          created: boolean
          game_session_id: string
        }[]
      }
      start_location_share: {
        Args: { p_duration_minutes: number }
        Returns: {
          ends_at: string
          share_id: string
        }[]
      }
      start_secret_round: {
        Args: { p_content: Json; p_game_type: string }
        Returns: {
          game_session_id: string
        }[]
      }
      stop_location_share: { Args: { p_share_id: string }; Returns: string }
      submit_doodle_guess: {
        Args: { p_game_session_id: string; p_guess: string }
        Returns: {
          game_session_id: string
          guesses_left: number
          is_correct: boolean
          status: string
        }[]
      }
      submit_game_answer: {
        Args: { p_answer: Json; p_game_session_id: string }
        Returns: {
          game_session_id: string
          status: string
          submitted_count: number
        }[]
      }
      submit_secret_guess: {
        Args: { p_game_session_id: string; p_guess: Json }
        Returns: {
          game_session_id: string
          is_correct: boolean
          status: string
        }[]
      }
      unregister_push_token: { Args: { p_token: string }; Returns: boolean }
      update_couple_shared_settings: {
        Args: {
          p_anniversary_date?: string
          p_ritual_frequency?: string
          p_theme?: string
        }
        Returns: {
          anniversary_date: string
          couple_id: string
          couple_settings_updated_at: string
          couple_updated_at: string
          ritual_frequency: string
          theme: string
        }[]
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
