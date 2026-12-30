export type MasjidStatus = "pending" | "active" | "suspended" | "archived";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "expired";
export type LanguageCode = "en" | "ar" | "kn" | "ml";
export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          auth_user_id: string | null;
          full_name: string;
          phone: string | null;
          email: string | null;
          avatar_url: string | null;
          designation: string | null;
          address: string | null;
          preferred_language: LanguageCode;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          auth_user_id?: string | null;
          full_name: string;
          phone?: string | null;
          email?: string | null;
          avatar_url?: string | null;
          designation?: string | null;
          address?: string | null;
          preferred_language?: LanguageCode;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      platform_admins: {
        Row: {
          id: string;
          auth_user_id: string;
          role: "platform_super_admin" | "platform_support";
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          auth_user_id: string;
          role?: "platform_super_admin" | "platform_support";
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["platform_admins"]["Insert"]>;
        Relationships: [];
      };
      subscription_plans: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          monthly_price_inr: number;
          annual_price_inr: number;
          max_households: number | null;
          max_committee_members: number | null;
          features: Json;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          code: string;
          name: string;
          description?: string | null;
          monthly_price_inr?: number;
          annual_price_inr?: number;
          max_households?: number | null;
          max_committee_members?: number | null;
          features?: Json;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["subscription_plans"]["Insert"]>;
        Relationships: [];
      };
      masjids: {
        Row: {
          id: string;
          masjid_code: string;
          name: string;
          slug: string;
          registration_number: string | null;
          registration_details: string | null;
          logo_url: string | null;
          address: string;
          village_town: string;
          district: string;
          state: string;
          pin_code: string;
          country: string;
          contact_number: string;
          email: string | null;
          default_language: LanguageCode;
          status: MasjidStatus;
          created_by: string | null;
          approved_by: string | null;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          masjid_code: string;
          name: string;
          slug: string;
          registration_number?: string | null;
          registration_details?: string | null;
          logo_url?: string | null;
          address: string;
          village_town: string;
          district: string;
          state: string;
          pin_code: string;
          country?: string;
          contact_number: string;
          email?: string | null;
          default_language?: LanguageCode;
          status?: MasjidStatus;
          created_by?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["masjids"]["Insert"]>;
        Relationships: [];
      };
      masjid_settings: {
        Row: {
          masjid_id: string;
          timezone: string;
          currency: string;
          prayer_calculation_method: string;
          hijri_offset_days: number;
          enabled_languages: LanguageCode[];
          allow_public_prayer_times: boolean;
          allow_public_announcements: boolean;
          receipt_prefix: string;
          household_id_prefix: string;
          notification_preferences: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          masjid_id: string;
          timezone?: string;
          currency?: string;
          prayer_calculation_method?: string;
          hijri_offset_days?: number;
          enabled_languages?: LanguageCode[];
          allow_public_prayer_times?: boolean;
          allow_public_announcements?: boolean;
          receipt_prefix?: string;
          household_id_prefix?: string;
          notification_preferences?: Json;
        };
        Update: Partial<Database["public"]["Tables"]["masjid_settings"]["Insert"]>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          masjid_id: string;
          plan_id: string;
          status: SubscriptionStatus;
          trial_ends_at: string | null;
          current_period_start: string;
          current_period_end: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          masjid_id: string;
          plan_id: string;
          status?: SubscriptionStatus;
          trial_ends_at?: string | null;
          current_period_start?: string;
          current_period_end?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Insert"]>;
        Relationships: [];
      };
      roles: {
        Row: {
          id: string;
          code: string;
          name: string;
          description: string | null;
          masjid_id: string | null;
          is_system: boolean;
          created_at: string;
        };
        Insert: {
          code: string;
          name: string;
          description?: string | null;
          masjid_id?: string | null;
          is_system?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["roles"]["Insert"]>;
        Relationships: [];
      };
      permissions: {
        Row: {
          id: string;
          code: string;
          category: string;
          description: string | null;
        };
        Insert: {
          code: string;
          category: string;
          description?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["permissions"]["Insert"]>;
        Relationships: [];
      };
      role_permissions: {
        Row: {
          role_id: string;
          permission_id: string;
        };
        Insert: {
          role_id: string;
          permission_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["role_permissions"]["Insert"]>;
        Relationships: [];
      };
      user_masjid_roles: {
        Row: {
          id: string;
          user_id: string;
          profile_id: string | null;
          masjid_id: string;
          role_id: string;
          designation: string | null;
          responsibilities: string | null;
          custom_grant_permissions: string[];
          custom_deny_permissions: string[];
          is_active: boolean;
          assigned_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          profile_id?: string | null;
          masjid_id: string;
          role_id: string;
          designation?: string | null;
          responsibilities?: string | null;
          custom_grant_permissions?: string[];
          custom_deny_permissions?: string[];
          is_active?: boolean;
          assigned_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["user_masjid_roles"]["Insert"]>;
        Relationships: [];
      };
      committee_invitations: {
        Row: {
          id: string;
          masjid_id: string;
          full_name: string;
          phone: string;
          role_id: string;
          designation: string | null;
          address: string | null;
          responsibilities: string | null;
          custom_grant_permissions: string[];
          status: InvitationStatus;
          invited_by: string | null;
          accepted_by: string | null;
          expires_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          masjid_id: string;
          full_name: string;
          phone: string;
          role_id: string;
          designation?: string | null;
          address?: string | null;
          responsibilities?: string | null;
          custom_grant_permissions?: string[];
          status?: InvitationStatus;
          invited_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["committee_invitations"]["Insert"]>;
        Relationships: [];
      };
      support_access_grants: {
        Row: {
          id: string;
          masjid_id: string;
          granted_by: string;
          platform_admin_user_id: string;
          reason: string;
          expires_at: string;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          masjid_id: string;
          granted_by: string;
          platform_admin_user_id: string;
          reason: string;
          expires_at: string;
          revoked_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["support_access_grants"]["Insert"]>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          masjid_id: string | null;
          actor_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          masjid_id?: string | null;
          actor_user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      masjid_status: MasjidStatus;
      subscription_status: SubscriptionStatus;
      language_code: LanguageCode;
      invitation_status: InvitationStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
