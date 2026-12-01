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
      activity_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: number
          sensitive: boolean
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: never
          sensitive?: boolean
          summary: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: never
          sensitive?: boolean
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_categories: {
        Row: {
          archived: boolean
          created_at: string
          icon: string | null
          id: string
          name: string
          parent_id: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          parent_id?: string | null
          sort_order?: number
        }
        Update: {
          archived?: boolean
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "article_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "article_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      article_costs: {
        Row: {
          article_id: string
          purchase_price_ore: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          purchase_price_ore?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          article_id?: string
          purchase_price_ore?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_costs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_costs_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_documents: {
        Row: {
          article_id: string
          created_at: string
          doc_type: string
          id: string
          name: string
          storage_path: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          doc_type?: string
          id?: string
          name: string
          storage_path?: string | null
          url?: string | null
        }
        Update: {
          article_id?: string
          created_at?: string
          doc_type?: string
          id?: string
          name?: string
          storage_path?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_documents_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_vehicle_compatibility: {
        Row: {
          article_id: string
          brand_id: string
          created_at: string
          generation_id: string | null
          id: string
          is_test_data: boolean
          model_id: string | null
          note: string | null
          status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          article_id: string
          brand_id: string
          created_at?: string
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          note?: string | null
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          article_id?: string
          brand_id?: string
          created_at?: string
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          note?: string | null
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "article_vehicle_compatibility_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_vehicle_compatibility_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_vehicle_compatibility_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_vehicle_compatibility_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_vehicle_compatibility_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          archived: boolean
          article_number: string
          category_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          est_install_minutes: number
          external_ref: string | null
          id: string
          image_url: string | null
          internal_notes: string | null
          is_labor: boolean
          is_test_data: boolean
          is_universal: boolean
          name: string
          product_url: string | null
          sale_price_ore: number
          subcategory_id: string | null
          supplier_article_number: string | null
          supplier_id: string | null
          unit: string
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          article_number: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          est_install_minutes?: number
          external_ref?: string | null
          id?: string
          image_url?: string | null
          internal_notes?: string | null
          is_labor?: boolean
          is_test_data?: boolean
          is_universal?: boolean
          name: string
          product_url?: string | null
          sale_price_ore?: number
          subcategory_id?: string | null
          supplier_article_number?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          archived?: boolean
          article_number?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          est_install_minutes?: number
          external_ref?: string | null
          id?: string
          image_url?: string | null
          internal_notes?: string | null
          is_labor?: boolean
          is_test_data?: boolean
          is_universal?: boolean
          name?: string
          product_url?: string | null
          sale_price_ore?: number
          subcategory_id?: string | null
          supplier_article_number?: string | null
          supplier_id?: string | null
          unit?: string
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "article_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "article_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      build_documents: {
        Row: {
          build_id: string
          created_at: string
          doc_type: string
          id: string
          name: string
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          build_id: string
          created_at?: string
          doc_type?: string
          id?: string
          name: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          build_id?: string
          created_at?: string
          doc_type?: string
          id?: string
          name?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "build_documents_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      build_images: {
        Row: {
          build_id: string
          caption: string | null
          category: string
          created_at: string
          id: string
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          build_id: string
          caption?: string | null
          category?: string
          created_at?: string
          id?: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          build_id?: string
          caption?: string | null
          category?: string
          created_at?: string
          id?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "build_images_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_images_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      build_item_costs: {
        Row: {
          build_item_id: string
          unit_cost_ore: number
        }
        ComputedFields: never
        Insert: {
          build_item_id: string
          unit_cost_ore?: number
        }
        Update: {
          build_item_id?: string
          unit_cost_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "build_item_costs_build_item_id_fkey"
            columns: ["build_item_id"]
            isOneToOne: true
            referencedRelation: "build_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_item_costs_build_item_id_fkey"
            columns: ["build_item_id"]
            isOneToOne: true
            referencedRelation: "vehicle_installed_items"
            referencedColumns: ["id"]
          },
        ]
      }
      build_items: {
        Row: {
          article_id: string | null
          article_number: string | null
          build_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          install_minutes: number
          item_type: string
          kind: string
          name: string
          notes: string | null
          position: number
          quantity: number
          unit: string
          unit_price_ore: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          article_number?: string | null
          build_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          install_minutes?: number
          item_type?: string
          kind: string
          name: string
          notes?: string | null
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
        }
        Update: {
          article_id?: string | null
          article_number?: string | null
          build_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          install_minutes?: number
          item_type?: string
          kind?: string
          name?: string
          notes?: string | null
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "build_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_items_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      builds: {
        Row: {
          actual_minutes: number | null
          brand_id: string | null
          build_number: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_snapshot: NonNullable<Json>
          end_date: string | null
          estimated_minutes: number
          generation_id: string | null
          id: string
          install_notes: string | null
          is_test_data: boolean
          mechanic_id: string | null
          model_id: string | null
          model_year: number | null
          registration_number: string | null
          sale_price_ore: number
          source_build_id: string | null
          source_quote_id: string | null
          source_quote_version_id: string | null
          source_standard_quote_version_id: string | null
          source_type: string
          start_date: string | null
          status: string
          title: string | null
          updated_at: string
          variant_id: string | null
          vehicle_snapshot: NonNullable<Json>
          vin: string | null
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          brand_id?: string | null
          build_number: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          end_date?: string | null
          estimated_minutes?: number
          generation_id?: string | null
          id?: string
          install_notes?: string | null
          is_test_data?: boolean
          mechanic_id?: string | null
          model_id?: string | null
          model_year?: number | null
          registration_number?: string | null
          sale_price_ore?: number
          source_build_id?: string | null
          source_quote_id?: string | null
          source_quote_version_id?: string | null
          source_standard_quote_version_id?: string | null
          source_type?: string
          start_date?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          variant_id?: string | null
          vehicle_snapshot?: NonNullable<Json>
          vin?: string | null
        }
        Update: {
          actual_minutes?: number | null
          brand_id?: string | null
          build_number?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          end_date?: string | null
          estimated_minutes?: number
          generation_id?: string | null
          id?: string
          install_notes?: string | null
          is_test_data?: boolean
          mechanic_id?: string | null
          model_id?: string | null
          model_year?: number | null
          registration_number?: string | null
          sale_price_ore?: number
          source_build_id?: string | null
          source_quote_id?: string | null
          source_quote_version_id?: string | null
          source_standard_quote_version_id?: string | null
          source_type?: string
          start_date?: string | null
          status?: string
          title?: string | null
          updated_at?: string
          variant_id?: string | null
          vehicle_snapshot?: NonNullable<Json>
          vin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "builds_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_mechanic_id_fkey"
            columns: ["mechanic_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_source_build_id_fkey"
            columns: ["source_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_source_quote_id_fkey"
            columns: ["source_quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_source_quote_version_id_fkey"
            columns: ["source_quote_version_id"]
            isOneToOne: false
            referencedRelation: "quote_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_source_standard_quote_version_id_fkey"
            columns: ["source_standard_quote_version_id"]
            isOneToOne: false
            referencedRelation: "standard_quote_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "vehicle_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          accent_color: string
          address: string | null
          bankgiro: string | null
          city: string | null
          company_name: string
          default_vat_rate: number
          delivery_terms: string
          email: string | null
          id: number
          labor_cost_ore: number
          labor_rate_ore: number
          logo_url: string | null
          org_number: string | null
          other_terms: string | null
          payment_terms: string
          phone: string | null
          postal_code: string | null
          primary_color: string
          quote_footer: string | null
          quote_intro: string | null
          quote_validity_days: number
          show_product_images: boolean
          show_vehicle_image: boolean
          updated_at: string
          updated_by: string | null
          vat_number: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          address?: string | null
          bankgiro?: string | null
          city?: string | null
          company_name?: string
          default_vat_rate?: number
          delivery_terms?: string
          email?: string | null
          id?: number
          labor_cost_ore?: number
          labor_rate_ore?: number
          logo_url?: string | null
          org_number?: string | null
          other_terms?: string | null
          payment_terms?: string
          phone?: string | null
          postal_code?: string | null
          primary_color?: string
          quote_footer?: string | null
          quote_intro?: string | null
          quote_validity_days?: number
          show_product_images?: boolean
          show_vehicle_image?: boolean
          updated_at?: string
          updated_by?: string | null
          vat_number?: string | null
          website?: string | null
        }
        Update: {
          accent_color?: string
          address?: string | null
          bankgiro?: string | null
          city?: string | null
          company_name?: string
          default_vat_rate?: number
          delivery_terms?: string
          email?: string | null
          id?: number
          labor_cost_ore?: number
          labor_rate_ore?: number
          logo_url?: string | null
          org_number?: string | null
          other_terms?: string | null
          payment_terms?: string
          phone?: string | null
          postal_code?: string | null
          primary_color?: string
          quote_footer?: string | null
          quote_intro?: string | null
          quote_validity_days?: number
          show_product_images?: boolean
          show_vehicle_image?: boolean
          updated_at?: string
          updated_by?: string | null
          vat_number?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_article_prices: {
        Row: {
          article_id: string
          customer_id: string
          note: string | null
          price_ore: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          customer_id: string
          note?: string | null
          price_ore: number
          updated_at?: string
        }
        Update: {
          article_id?: string
          customer_id?: string
          note?: string | null
          price_ore?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_article_prices_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_article_prices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_contacts: {
        Row: {
          created_at: string
          customer_id: string
          email: string | null
          id: string
          is_primary: boolean
          name: string
          phone: string | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name: string
          phone?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          name?: string
          phone?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_contacts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          archived: boolean
          city: string | null
          created_at: string
          customer_type: string
          default_discount_percent: number
          email: string | null
          external_ref: string | null
          id: string
          internal_notes: string | null
          is_test_data: boolean
          name: string
          org_number: string | null
          phone: string | null
          postal_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archived?: boolean
          city?: string | null
          created_at?: string
          customer_type?: string
          default_discount_percent?: number
          email?: string | null
          external_ref?: string | null
          id?: string
          internal_notes?: string | null
          is_test_data?: boolean
          name: string
          org_number?: string | null
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          archived?: boolean
          city?: string | null
          created_at?: string
          customer_type?: string
          default_discount_percent?: number
          email?: string | null
          external_ref?: string | null
          id?: string
          internal_notes?: string | null
          is_test_data?: boolean
          name?: string
          org_number?: string | null
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      document_counters: {
        Row: {
          kind: string
          last: number
          year: number
        }
        ComputedFields: never
        Insert: {
          kind: string
          last?: number
          year: number
        }
        Update: {
          kind?: string
          last?: number
          year?: number
        }
        Relationships: []
      }
      integration_connections: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          enabled: boolean
          id: string
          provider: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          provider: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          id?: string
          provider?: string
        }
        Relationships: []
      }
      permissions: {
        Row: {
          description: string
          key: string
        }
        ComputedFields: never
        Insert: {
          description: string
          key: string
        }
        Update: {
          description?: string
          key?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          can_view_costs: boolean | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          role_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          can_view_costs?: boolean | null
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          role_id?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          can_view_costs?: boolean | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          role_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_item_costs: {
        Row: {
          quote_item_id: string
          unit_cost_ore: number
        }
        ComputedFields: never
        Insert: {
          quote_item_id: string
          unit_cost_ore?: number
        }
        Update: {
          quote_item_id?: string
          unit_cost_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_item_costs_quote_item_id_fkey"
            columns: ["quote_item_id"]
            isOneToOne: true
            referencedRelation: "quote_items"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_items: {
        Row: {
          article_id: string | null
          article_number: string | null
          created_at: string
          description: string | null
          discount_percent: number
          id: string
          image_url: string | null
          install_minutes: number
          item_type: string
          line_total_ore: number
          name: string
          position: number
          quantity: number
          unit: string
          unit_price_ore: number
          vat_rate: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          article_number?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          install_minutes?: number
          item_type: string
          line_total_ore?: number
          name: string
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
          version_id: string
        }
        Update: {
          article_id?: string | null
          article_number?: string | null
          created_at?: string
          description?: string | null
          discount_percent?: number
          id?: string
          image_url?: string | null
          install_minutes?: number
          item_type?: string
          line_total_ore?: number
          name?: string
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "quote_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_recipients: {
        Row: {
          channel: string
          contact_id: string | null
          customer_id: string
          derived_quote_id: string | null
          id: string
          is_test_data: boolean
          note: string | null
          sent_at: string
          sent_by: string | null
          share_link_id: string | null
          standard_quote_version_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          contact_id?: string | null
          customer_id: string
          derived_quote_id?: string | null
          id?: string
          is_test_data?: boolean
          note?: string | null
          sent_at?: string
          sent_by?: string | null
          share_link_id?: string | null
          standard_quote_version_id: string
        }
        Update: {
          channel?: string
          contact_id?: string | null
          customer_id?: string
          derived_quote_id?: string | null
          id?: string
          is_test_data?: boolean
          note?: string | null
          sent_at?: string
          sent_by?: string | null
          share_link_id?: string | null
          standard_quote_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quote_recipients_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_recipients_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_recipients_derived_quote_id_fkey"
            columns: ["derived_quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_recipients_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_recipients_share_link_id_fkey"
            columns: ["share_link_id"]
            isOneToOne: false
            referencedRelation: "quote_share_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_recipients_standard_quote_version_id_fkey"
            columns: ["standard_quote_version_id"]
            isOneToOne: false
            referencedRelation: "standard_quote_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_share_links: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string | null
          expires_at: string | null
          id: string
          last_viewed_at: string | null
          quote_version_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          standard_quote_version_id: string | null
          token: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          expires_at?: string | null
          id?: string
          last_viewed_at?: string | null
          quote_version_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          standard_quote_version_id?: string | null
          token: string
          view_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          expires_at?: string | null
          id?: string
          last_viewed_at?: string | null
          quote_version_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          standard_quote_version_id?: string | null
          token?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_share_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_share_links_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_share_links_quote_version_id_fkey"
            columns: ["quote_version_id"]
            isOneToOne: false
            referencedRelation: "quote_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_share_links_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_share_links_standard_quote_version_id_fkey"
            columns: ["standard_quote_version_id"]
            isOneToOne: false
            referencedRelation: "standard_quote_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_versions: {
        Row: {
          company_snapshot: NonNullable<Json>
          created_at: string
          created_by: string | null
          customer_message: string | null
          customer_snapshot: NonNullable<Json>
          delivery_terms: string | null
          discount_ore: number
          discount_type: string
          discount_value: number
          id: string
          internal_notes: string | null
          labor_minutes: number
          labor_total_ore: number
          locked: boolean
          locked_at: string | null
          material_total_ore: number
          net_ore: number
          other_terms: string | null
          package_price_ore: number | null
          payment_terms: string | null
          price_display: string
          quote_id: string
          subtotal_ore: number
          total_ore: number
          valid_until: string | null
          vat_ore: number
          vehicle_snapshot: NonNullable<Json>
          version_no: number
        }
        ComputedFields: never
        Insert: {
          company_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          customer_message?: string | null
          customer_snapshot?: NonNullable<Json>
          delivery_terms?: string | null
          discount_ore?: number
          discount_type?: string
          discount_value?: number
          id?: string
          internal_notes?: string | null
          labor_minutes?: number
          labor_total_ore?: number
          locked?: boolean
          locked_at?: string | null
          material_total_ore?: number
          net_ore?: number
          other_terms?: string | null
          package_price_ore?: number | null
          payment_terms?: string | null
          price_display?: string
          quote_id: string
          subtotal_ore?: number
          total_ore?: number
          valid_until?: string | null
          vat_ore?: number
          vehicle_snapshot?: NonNullable<Json>
          version_no: number
        }
        Update: {
          company_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          customer_message?: string | null
          customer_snapshot?: NonNullable<Json>
          delivery_terms?: string | null
          discount_ore?: number
          discount_type?: string
          discount_value?: number
          id?: string
          internal_notes?: string | null
          labor_minutes?: number
          labor_total_ore?: number
          locked?: boolean
          locked_at?: string | null
          material_total_ore?: number
          net_ore?: number
          other_terms?: string | null
          package_price_ore?: number | null
          payment_terms?: string | null
          price_display?: string
          quote_id?: string
          subtotal_ore?: number
          total_ore?: number
          valid_until?: string | null
          vat_ore?: number
          vehicle_snapshot?: NonNullable<Json>
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_versions_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          accepted_at: string | null
          brand_id: string | null
          contact_id: string | null
          created_at: string
          current_version_id: string | null
          customer_id: string | null
          generation_id: string | null
          id: string
          is_test_data: boolean
          model_id: string | null
          model_year: number | null
          owner_id: string | null
          quote_number: string
          registration_number: string | null
          sent_at: string | null
          source_build_id: string | null
          source_quote_id: string | null
          source_standard_quote_version_id: string | null
          source_type: string
          status: string
          title: string | null
          updated_at: string
          valid_until: string | null
          variant_id: string | null
          vin: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          brand_id?: string | null
          contact_id?: string | null
          created_at?: string
          current_version_id?: string | null
          customer_id?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          model_year?: number | null
          owner_id?: string | null
          quote_number: string
          registration_number?: string | null
          sent_at?: string | null
          source_build_id?: string | null
          source_quote_id?: string | null
          source_standard_quote_version_id?: string | null
          source_type?: string
          status?: string
          title?: string | null
          updated_at?: string
          valid_until?: string | null
          variant_id?: string | null
          vin?: string | null
        }
        Update: {
          accepted_at?: string | null
          brand_id?: string | null
          contact_id?: string | null
          created_at?: string
          current_version_id?: string | null
          customer_id?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          model_year?: number | null
          owner_id?: string | null
          quote_number?: string
          registration_number?: string | null
          sent_at?: string | null
          source_build_id?: string | null
          source_quote_id?: string | null
          source_standard_quote_version_id?: string | null
          source_type?: string
          status?: string
          title?: string | null
          updated_at?: string
          valid_until?: string | null
          variant_id?: string | null
          vin?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "customer_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_current_version_fk"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "quote_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_source_build_fk"
            columns: ["source_build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_source_quote_id_fkey"
            columns: ["source_quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_source_sqv_fk"
            columns: ["source_standard_quote_version_id"]
            isOneToOne: false
            referencedRelation: "standard_quote_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "vehicle_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_key: string
          role_id: number
        }
        ComputedFields: never
        Insert: {
          permission_key: string
          role_id: number
        }
        Update: {
          permission_key?: string
          role_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          description: string | null
          id: number
          key: string
          name: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id: number
          key: string
          name: string
        }
        Update: {
          description?: string | null
          id?: number
          key?: string
          name?: string
        }
        Relationships: []
      }
      standard_quote_item_costs: {
        Row: {
          standard_quote_item_id: string
          unit_cost_ore: number
        }
        ComputedFields: never
        Insert: {
          standard_quote_item_id: string
          unit_cost_ore?: number
        }
        Update: {
          standard_quote_item_id?: string
          unit_cost_ore?: number
        }
        Relationships: [
          {
            foreignKeyName: "standard_quote_item_costs_standard_quote_item_id_fkey"
            columns: ["standard_quote_item_id"]
            isOneToOne: true
            referencedRelation: "standard_quote_items"
            referencedColumns: ["id"]
          },
        ]
      }
      standard_quote_items: {
        Row: {
          article_id: string | null
          article_number: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          install_minutes: number
          item_type: string
          line_total_ore: number
          name: string
          position: number
          quantity: number
          unit: string
          unit_price_ore: number
          vat_rate: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          article_number?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          install_minutes?: number
          item_type: string
          line_total_ore?: number
          name: string
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
          version_id: string
        }
        Update: {
          article_id?: string | null
          article_number?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          install_minutes?: number
          item_type?: string
          line_total_ore?: number
          name?: string
          position?: number
          quantity?: number
          unit?: string
          unit_price_ore?: number
          vat_rate?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "standard_quote_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quote_items_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "standard_quote_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      standard_quote_versions: {
        Row: {
          archived_at: string | null
          company_snapshot: NonNullable<Json>
          created_at: string
          created_by: string | null
          description: string | null
          fixed_price_ore: number
          id: string
          images: string[]
          items_total_ore: number
          labor_minutes: number
          published_at: string | null
          published_by: string | null
          show_item_prices: boolean
          standard_quote_id: string
          status: string
          terms: string | null
          title: string
          updated_at: string
          valid_until: string | null
          validity_days: number
          vat_rate: number
          vehicle_snapshot: NonNullable<Json>
          version_no: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          company_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          fixed_price_ore?: number
          id?: string
          images?: string[]
          items_total_ore?: number
          labor_minutes?: number
          published_at?: string | null
          published_by?: string | null
          show_item_prices?: boolean
          standard_quote_id: string
          status?: string
          terms?: string | null
          title: string
          updated_at?: string
          valid_until?: string | null
          validity_days?: number
          vat_rate?: number
          vehicle_snapshot?: NonNullable<Json>
          version_no: number
        }
        Update: {
          archived_at?: string | null
          company_snapshot?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          description?: string | null
          fixed_price_ore?: number
          id?: string
          images?: string[]
          items_total_ore?: number
          labor_minutes?: number
          published_at?: string | null
          published_by?: string | null
          show_item_prices?: boolean
          standard_quote_id?: string
          status?: string
          terms?: string | null
          title?: string
          updated_at?: string
          valid_until?: string | null
          validity_days?: number
          vat_rate?: number
          vehicle_snapshot?: NonNullable<Json>
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "standard_quote_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quote_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quote_versions_standard_quote_id_fkey"
            columns: ["standard_quote_id"]
            isOneToOne: false
            referencedRelation: "standard_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      standard_quotes: {
        Row: {
          archived: boolean
          brand_id: string | null
          created_at: string
          created_by: string | null
          generation_id: string | null
          id: string
          is_test_data: boolean
          model_id: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          model_id?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "standard_quotes_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quotes_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standard_quotes_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          archived: boolean
          contact_person: string | null
          created_at: string
          customer_number: string | null
          email: string | null
          id: string
          internal_notes: string | null
          is_test_data: boolean
          name: string
          phone: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          archived?: boolean
          contact_person?: string | null
          created_at?: string
          customer_number?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          is_test_data?: boolean
          name: string
          phone?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          archived?: boolean
          contact_person?: string | null
          created_at?: string
          customer_number?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          is_test_data?: boolean
          name?: string
          phone?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      vehicle_brands: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          is_test_data: boolean
          logo_url: string | null
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          is_test_data?: boolean
          logo_url?: string | null
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          is_test_data?: boolean
          logo_url?: string | null
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      vehicle_generations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          image_url: string | null
          is_test_data: boolean
          model_id: string
          name: string
          notes: string | null
          updated_at: string
          year_from: number | null
          year_to: number | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          image_url?: string | null
          is_test_data?: boolean
          model_id: string
          name: string
          notes?: string | null
          updated_at?: string
          year_from?: number | null
          year_to?: number | null
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          image_url?: string | null
          is_test_data?: boolean
          model_id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          year_from?: number | null
          year_to?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_generations_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_knowledge_entries: {
        Row: {
          attachment_path: string | null
          body: string | null
          created_at: string
          created_by: string | null
          generation_id: string | null
          id: string
          is_test_data: boolean
          kind: string
          model_id: string
          solution: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          created_by?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          kind: string
          model_id: string
          solution?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          attachment_path?: string | null
          body?: string | null
          created_at?: string
          created_by?: string | null
          generation_id?: string | null
          id?: string
          is_test_data?: boolean
          kind?: string
          model_id?: string
          solution?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_knowledge_entries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_knowledge_entries_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_knowledge_entries_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_models: {
        Row: {
          archived: boolean
          brand_id: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_test_data: boolean
          name: string
          updated_at: string
          vehicle_type: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          brand_id: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_test_data?: boolean
          name: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Update: {
          archived?: boolean
          brand_id?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_test_data?: boolean
          name?: string
          updated_at?: string
          vehicle_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_models_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_variants: {
        Row: {
          archived: boolean
          body_type: string | null
          created_at: string
          generation_id: string
          id: string
          is_test_data: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          body_type?: string | null
          created_at?: string
          generation_id: string
          id?: string
          is_test_data?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          archived?: boolean
          body_type?: string | null
          created_at?: string
          generation_id?: string
          id?: string
          is_test_data?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_variants_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      vehicle_installed_items: {
        Row: {
          actual_minutes: number | null
          article_id: string | null
          article_number: string | null
          brand_id: string | null
          build_id: string | null
          build_number: string | null
          completed_at: string | null
          customer_id: string | null
          description: string | null
          generation_id: string | null
          id: string | null
          install_minutes: number | null
          item_type: string | null
          model_id: string | null
          model_year: number | null
          name: string | null
          notes: string | null
          quantity: number | null
          unit: string | null
          unit_price_ore: number | null
          variant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "build_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "build_items_build_id_fkey"
            columns: ["build_id"]
            isOneToOne: false
            referencedRelation: "builds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "vehicle_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_generation_id_fkey"
            columns: ["generation_id"]
            isOneToOne: false
            referencedRelation: "vehicle_generations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_model_id_fkey"
            columns: ["model_id"]
            isOneToOne: false
            referencedRelation: "vehicle_models"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "builds_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "vehicle_variants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      archive_standard_quote_version: {
        Args: { p_version_id: string }
        Returns: undefined
      }
      create_build: { Args: { p: Json }; Returns: Json }
      create_build_from_build: {
        Args: { p_build_id: string; p_customer_id?: string }
        Returns: Json
      }
      create_build_from_quote: { Args: { p_quote_id: string }; Returns: Json }
      create_build_from_standard: {
        Args: { p_customer_id?: string; p_version_id: string }
        Returns: Json
      }
      create_quote_from_build: {
        Args: {
          p_build_id: string
          p_customer_id?: string
          p_price_mode?: string
        }
        Returns: Json
      }
      create_quote_from_standard: {
        Args: {
          p_contact_id?: string
          p_customer_id: string
          p_version_id: string
        }
        Returns: Json
      }
      create_quote_share_link: {
        Args: { p_expires_at?: string; p_quote_id: string }
        Returns: Json
      }
      dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      delete_test_data: { Args: Record<PropertyKey, never>; Returns: Json }
      duplicate_quote: { Args: { p_quote_id: string }; Returns: Json }
      duplicate_standard_quote: {
        Args: { p_name?: string; p_standard_quote_id: string }
        Returns: string
      }
      get_labor_cost: { Args: never; Returns: number }
      get_quote_document: { Args: { p_version_id: string }; Returns: Json }
      get_shared_document: { Args: { p_token: string }; Returns: Json }
      get_standard_quote_document: {
        Args: { p_customer_id?: string; p_version_id: string }
        Returns: Json
      }
      my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      new_quote_version: { Args: { p_quote_id: string }; Returns: string }
      new_standard_quote_version: {
        Args: {
          p_from_version_id?: string
          p_refresh_prices?: boolean
          p_standard_quote_id: string
        }
        Returns: string
      }
      publish_standard_quote_version: {
        Args: { p_archive_previous?: boolean; p_version_id: string }
        Returns: undefined
      }
      revoke_share_link: { Args: { p_link_id: string }; Returns: undefined }
      save_build_items: {
        Args: { p_build_id: string; p_items: Json; p_kind: string }
        Returns: undefined
      }
      save_quote: { Args: { p: Json }; Returns: Json }
      save_standard_quote: { Args: { p: Json }; Returns: Json }
      send_quote: { Args: { p_quote_id: string }; Returns: Json }
      set_build_status: {
        Args: { p_build_id: string; p_status: string }
        Returns: undefined
      }
      set_quote_status: {
        Args: { p_quote_id: string; p_status: string }
        Returns: undefined
      }
      share_standard_quote: {
        Args: {
          p_customer_ids: string[]
          p_expires_at?: string
          p_note?: string
          p_version_id: string
        }
        Returns: Json
      }
      update_build: {
        Args: { p: Json; p_build_id: string }
        Returns: undefined
      }
      vehicle_article_combinations: {
        Args: { p_generation_id?: string; p_model_id: string }
        Returns: {
          article_a: string
          article_b: string
          name_a: string
          name_b: string
          together_count: number
        }[]
      }
      vehicle_article_stats: {
        Args: {
          p_generation_id?: string
          p_model_id: string
          p_model_year?: number
        }
        Returns: {
          article_id: string
          article_number: string
          avg_install_minutes: number
          build_count: number
          last_installed: string
          name: string
          total_quantity: number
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
