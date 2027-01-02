export type Kind = 'storage' | 'temporary' | 'competition';
/** What is written on an area on a photo: its name, or the parts in it. */
export type AreaLabel = 'name' | 'content';
export type Position = 'member' | 'team_lead' | 'captain' | 'mentor';
export type ProfileStatus = 'pending' | 'active' | 'rejected' | 'archived';
export type PackingStatus = 'packing_out' | 'packed_out' | 'packing_home' | 'packed_home' | 'unpacking' | 'unpacked';

export interface Me {
  id: string; full_name: string; team: string | null; position: Position | null;
  is_admin: boolean; status: ProfileStatus; permissions: string[];
}
export interface Team { id: string; name: string; kind: 'team' | 'subteam'; sort: number; active: boolean }
export interface Person {
  id: string; full_name: string; team: string | null; position: Position | null; is_admin: boolean;
  status: ProfileStatus; invited: boolean; requested_team: string | null;
  email: string | null; decided_at: string | null; created_at: string;
}
export interface Permission { key: string; label: string; grp: string; sort: number; roles: string[] }
export interface State { id: number; name: string; counts_as_usable: boolean; is_default: boolean; color: string; active: boolean; sort: number }
export interface ItemType { id: number; name: string; quantity_mode: 'free_edit' | 'move_only'; active: boolean; sort: number }
/** What a new part of some kind is called, and what to fill for it (lib/itemTemplates.ts writes the name). */
export interface ItemTemplate { id: number; name: string; item_type_id: number | null; fields: TemplateField[]; active: boolean; sort: number }
export interface TemplateField {
  label: string; kind: 'text' | 'number' | 'choice';
  options: string[];   // the ready answers of a choice
  unit: string;        // a word after the answer
  in_name: boolean;    // the label is written in the name of the part too, before the answer
  required: boolean;
}
export interface Location {
  id: number; code: string; name: string; description: string | null; kind: Kind; parent_id: number | null;
  team_id: string | null; has_image: boolean; thumb: string | null; active: boolean; count_interval_days: number | null;
  last_counted_at: string | null; created_at: string; total_quantity: number; next_count_due: string | null; can_edit: boolean;
  image_rect: Rect | null;   // where it is on the parent's photo
  is_project: boolean;       // temporary, but stays when it empties
  area_label: AreaLabel | null;   // for it and the areas inside it; null = like the place around it
}
export interface Item {
  id: number; name: string; description: string | null; item_type_id: number; unit_weight_g: number | null;
  sku: string | null; unit_price: number | null; purchase_url: string | null; cad_url: string | null;
  notes: string | null; active: boolean; teams: string[]; can_edit: boolean; updated_at: string;
  count_interval_days: number | null; last_counted_at: string | null; next_count_due: string | null;
}
export interface Rect { x: number; y: number; w: number; h: number }
export interface ItemHome {
  item_id: number; location_id: number; image_rect: Rect | null; cell: string | null; notes: string | null;
  location_code: string; location_name: string;
}
export interface Stock {
  id: number; item_id: number; state_id: number; home_location_id: number | null; location_id: number;
  quantity: number; away_since: string | null; expected_return_at: string | null; away_reason: string | null;
  packing_list_id: number | null; notes: string | null; updated_at: string;
  item_name: string; unit_weight_g: number | null; state_name: string; counts_as_usable: boolean; state_color: string;
  location_code: string; location_name: string; location_kind: Kind;
  home_code: string | null; home_name: string | null; is_away: boolean; is_overdue: boolean;
}
export interface ItemSummary {
  id: number; name: string; item_type_id: number; active: boolean; sku: string | null; teams: string[];
  total: number; available: number; in_use: number; away_competition: number; not_usable: number;
  has_overdue: boolean | null; home_codes: string[]; location_ids: number[]; state_ids: number[];
  next_count_due: string | null;
  stock_location_ids: number[];   // where it is now (location_ids also has empty homes)
  unit_weight_g: number | null;
}
export interface Movement {
  id: number; at: string; actor: string | null; item_id: number; action: string; quantity: number;
  from_location_id: number | null; to_location_id: number | null; note: string | null;
  actor_name: string | null; item_name: string; from_code: string | null; to_code: string | null;
  from_state: string | null; to_state: string | null;
}
export interface PackingList {
  id: number; name: string; event_date: string | null; return_date: string | null; is_template: boolean;
  kind: 'event' | 'return';   // return = sending home what is in a temporary place
  status: PackingStatus; status_changed_at: string | null; item_count: number; checked_count: number;
}
export interface PackingItem {
  id: number; list_id: number; item_id: number; quantity: number; source_location_id: number | null;
  container_location_id: number | null; cell: string | null; checked: boolean; checked_at: string | null;
  item_name: string; source_code: string | null; container_code: string | null; container_name: string | null;
  lent: number;   // how many of these are lent out now
  missing: number;   // how many are not with us: ran out, we decided not to take them, or they got lost
  lost: number;      // how many of the missing went out and got lost
}
export interface PackingContainer {
  list_id: number; location_id: number; checked: boolean; code: string; name: string;
  stayed: boolean;   // did not go with us, so the later rounds don't ask for it
}
export interface Loan {
  id: number; list_id: number | null; item_id: number; quantity: number; borrower: string; note: string | null;
  lent_at: string; returned_at: string | null; item_name: string; packing_item_id: number | null;
}
/** Part of a checklist line that got lost on the way. It is out of the stock until it is found. */
export interface Loss {
  id: number; list_id: number | null; packing_item_id: number | null; item_id: number; item_name: string; quantity: number;
  note: string | null; lost_at: string; found_at: string | null;
}
/** Something we took from another team at a competition. Never part of our stock. */
export interface Borrowed {
  id: number; list_id: number; item_id: number | null; item_name: string; quantity: number; lender: string;
  note: string | null; borrowed_at: string; returned_at: string | null;
}
