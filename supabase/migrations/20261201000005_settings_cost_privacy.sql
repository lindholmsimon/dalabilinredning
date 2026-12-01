-- Intern timkostnad (labor_cost_ore) är en inköpskostnad och ska endast vara läsbar
-- för användare med kostnadsbehörighet. Kolumnrättigheter + RPC.
revoke select on public.company_settings from authenticated;
grant select (id, company_name, org_number, vat_number, address, postal_code, city, phone, email, website, bankgiro,
  logo_url, primary_color, accent_color, quote_intro, payment_terms, delivery_terms, other_terms, quote_footer,
  quote_validity_days, default_vat_rate, labor_rate_ore, show_product_images, show_vehicle_image, updated_at, updated_by)
  on public.company_settings to authenticated;

create or replace function public.get_labor_cost()
returns bigint language sql stable security definer set search_path = ''
as $$
  select case when private.can_view_costs() then (select labor_cost_ore from public.company_settings where id = 1) end
$$;
revoke execute on function public.get_labor_cost() from public, anon;
grant execute on function public.get_labor_cost() to authenticated;
