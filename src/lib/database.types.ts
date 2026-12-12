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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      buildings: {
        Row: {
          area: string
          description: string
          icon: string
          id: string
          image_path: string
          name: string
        }
        Insert: {
          area?: string
          description?: string
          icon?: string
          id: string
          image_path?: string
          name: string
        }
        Update: {
          area?: string
          description?: string
          icon?: string
          id?: string
          image_path?: string
          name?: string
        }
        Relationships: []
      }
      correction_reports: {
        Row: {
          building_id: string
          entrance_id: string
          feature_key: string
          feature_label: string
          id: string
          message: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          source_description: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["correction_state"]
          submitted_at: string
          submitted_by: string | null
          suggested_value: Database["public"]["Enums"]["access_value"]
          superseded_by: string | null
          verification_note: string | null
          verification_url: string | null
        }
        Insert: {
          building_id: string
          entrance_id: string
          feature_key: string
          feature_label?: string
          id?: string
          message: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          source_description?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["correction_state"]
          submitted_at?: string
          submitted_by?: string | null
          suggested_value: Database["public"]["Enums"]["access_value"]
          superseded_by?: string | null
          verification_note?: string | null
          verification_url?: string | null
        }
        Update: {
          building_id?: string
          entrance_id?: string
          feature_key?: string
          feature_label?: string
          id?: string
          message?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          source_description?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["correction_state"]
          submitted_at?: string
          submitted_by?: string | null
          suggested_value?: Database["public"]["Enums"]["access_value"]
          superseded_by?: string | null
          verification_note?: string | null
          verification_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "correction_entrance_matches_building"
            columns: ["entrance_id", "building_id"]
            isOneToOne: false
            referencedRelation: "entrances"
            referencedColumns: ["id", "building_id"]
          },
          {
            foreignKeyName: "correction_feature_exists"
            columns: ["entrance_id", "feature_key"]
            isOneToOne: false
            referencedRelation: "entrance_features"
            referencedColumns: ["entrance_id", "feature_key"]
          },
          {
            foreignKeyName: "correction_reports_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "correction_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correction_reports_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
        ]
      }
      entrance_feature_history: {
        Row: {
          access_value: Database["public"]["Enums"]["access_value"]
          changed_at: string
          changed_by: string | null
          checked_at: string | null
          checked_by: string | null
          entrance_id: string
          evidence_status: Database["public"]["Enums"]["evidence_state"]
          feature_id: string
          feature_key: string
          id: number
          last_reviewed_at: string | null
          observation: string | null
          report_id: string | null
          reported_at: string | null
          source_description: string | null
          source_url: string | null
          updated_at: string | null
          verification_note: string | null
          verification_url: string | null
        }
        Insert: {
          access_value: Database["public"]["Enums"]["access_value"]
          changed_at?: string
          changed_by?: string | null
          checked_at?: string | null
          checked_by?: string | null
          entrance_id: string
          evidence_status: Database["public"]["Enums"]["evidence_state"]
          feature_id: string
          feature_key: string
          id?: never
          last_reviewed_at?: string | null
          observation?: string | null
          report_id?: string | null
          reported_at?: string | null
          source_description?: string | null
          source_url?: string | null
          updated_at?: string | null
          verification_note?: string | null
          verification_url?: string | null
        }
        Update: {
          access_value?: Database["public"]["Enums"]["access_value"]
          changed_at?: string
          changed_by?: string | null
          checked_at?: string | null
          checked_by?: string | null
          entrance_id?: string
          evidence_status?: Database["public"]["Enums"]["evidence_state"]
          feature_id?: string
          feature_key?: string
          id?: never
          last_reviewed_at?: string | null
          observation?: string | null
          report_id?: string | null
          reported_at?: string | null
          source_description?: string | null
          source_url?: string | null
          updated_at?: string | null
          verification_note?: string | null
          verification_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entrance_feature_history_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "correction_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      entrance_features: {
        Row: {
          access_value: Database["public"]["Enums"]["access_value"]
          checked_at: string | null
          checked_by: string | null
          display_order: number
          entrance_id: string
          evidence_status: Database["public"]["Enums"]["evidence_state"]
          feature_key: string
          feature_label: string
          id: string
          last_reviewed_at: string | null
          observation: string | null
          reported_at: string | null
          source_description: string | null
          source_url: string | null
          updated_at: string
          verification_note: string | null
          verification_url: string | null
        }
        Insert: {
          access_value?: Database["public"]["Enums"]["access_value"]
          checked_at?: string | null
          checked_by?: string | null
          display_order?: number
          entrance_id: string
          evidence_status?: Database["public"]["Enums"]["evidence_state"]
          feature_key: string
          feature_label: string
          id?: string
          last_reviewed_at?: string | null
          observation?: string | null
          reported_at?: string | null
          source_description?: string | null
          source_url?: string | null
          updated_at?: string
          verification_note?: string | null
          verification_url?: string | null
        }
        Update: {
          access_value?: Database["public"]["Enums"]["access_value"]
          checked_at?: string | null
          checked_by?: string | null
          display_order?: number
          entrance_id?: string
          evidence_status?: Database["public"]["Enums"]["evidence_state"]
          feature_key?: string
          feature_label?: string
          id?: string
          last_reviewed_at?: string | null
          observation?: string | null
          reported_at?: string | null
          source_description?: string | null
          source_url?: string | null
          updated_at?: string
          verification_note?: string | null
          verification_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entrance_features_entrance_id_fkey"
            columns: ["entrance_id"]
            isOneToOne: false
            referencedRelation: "entrances"
            referencedColumns: ["id"]
          },
        ]
      }
      entrances: {
        Row: {
          building_id: string
          created_at: string
          id: string
          label: string
          location_description: string
        }
        Insert: {
          building_id: string
          created_at?: string
          id: string
          label: string
          location_description?: string
        }
        Update: {
          building_id?: string
          created_at?: string
          id?: string
          label?: string
          location_description?: string
        }
        Relationships: [
          {
            foreignKeyName: "entrances_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
        ]
      }
      reviewer_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_entryatlas_reviewer: { Args: never; Returns: boolean }
      review_correction: {
        Args: {
          decision: Database["public"]["Enums"]["correction_state"]
          rejection_reason?: string
          report_id: string
          verification_note?: string
          verification_url?: string
        }
        Returns: {
          building_id: string
          entrance_id: string
          feature_key: string
          feature_label: string
          id: string
          message: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          source_description: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["correction_state"]
          submitted_at: string
          submitted_by: string | null
          suggested_value: Database["public"]["Enums"]["access_value"]
          superseded_by: string | null
          verification_note: string | null
          verification_url: string | null
        }
        SetofOptions: {
          from: "*"
          to: "correction_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      access_value: "yes" | "no" | "limited" | "unknown"
      correction_state:
        | "pending"
        | "reported"
        | "verified"
        | "rejected"
        | "superseded"
      evidence_state: "unknown" | "reported" | "verified"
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
    Enums: {
      access_value: ["yes", "no", "limited", "unknown"],
      correction_state: ["pending", "reported", "verified", "rejected", "superseded"],
      evidence_state: ["unknown", "reported", "verified"],
    },
  },
} as const

