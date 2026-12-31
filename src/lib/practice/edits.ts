import type { Location } from '../types';
import { Refused, type Actions } from './refused';
import { now, put, take } from './stock';
import type { World } from './world';

// New parts and places, people and permissions. Only what the guide shows.

const placeOf = (w: World, id: number) => {
  const place = w.places.find((p) => p.id === id);
  if (!place) throw new Refused('המקום לא נמצא');
  return place;
};

export const editActions: Actions = {
  save_item(w, a) {
    const id = w.nextId++;
    w.items.push({
      id, name: a.p_name.trim(), description: a.p_description, item_type_id: a.p_item_type_id, unit_weight_g: a.p_unit_weight_g, sku: a.p_sku,
      unit_price: a.p_unit_price, purchase_url: a.p_purchase_url, cad_url: a.p_cad_url, notes: a.p_notes, active: true, teams: a.p_teams,
      updated_at: now(), count_interval_days: null, last_counted_at: null,
    });
    return id;
  },
  set_item_home(w, a) {
    w.homes = w.homes.filter((h) => h.item_id !== a.p_item || h.location_id !== a.p_location);
    w.homes.push({ item_id: a.p_item, location_id: a.p_location, image_rect: a.p_image_rect, cell: a.p_cell, notes: a.p_notes });
  },
  move_item_home(w, a) {
    const isAtHome = (at: number | null) => at === a.p_from;
    const old = w.homes.find((h) => h.item_id === a.p_item && isAtHome(h.location_id));
    if (!old) throw new Refused('המקום הזה הוא לא בית של החלק');
    w.homes = w.homes.filter((h) => h.item_id !== a.p_item || (h !== old && h.location_id !== a.p_to));
    w.homes.push({ ...old, location_id: a.p_to, image_rect: null, cell: a.p_cell });
    for (const s of w.stock.filter((x) => x.item_id === a.p_item && (isAtHome(x.home_location_id) || (x.home_location_id === null && isAtHome(x.location_id))))) {
      const { quantity } = s;
      take(w, s.id, quantity);
      put(w, s.item_id, s.state_id, a.p_to, isAtHome(s.location_id) ? a.p_to : s.location_id, quantity, s);
    }
    for (const l of w.lines) if (l.item_id === a.p_item && l.source_location_id === a.p_from) l.source_location_id = a.p_to;
  },
  save_location(w, a) {
    const fields = {
      name: a.p_name.trim(), description: a.p_description, kind: a.p_kind as Location['kind'], parent_id: a.p_parent_id, team_id: a.p_team_id,
      active: a.p_active, count_interval_days: a.p_count_interval_days,
    };
    if (a.p_id) return Object.assign(placeOf(w, a.p_id), fields).id;
    const id = w.nextId++;
    w.places.push({ id, code: `P${id}`, thumb: null, last_counted_at: null, created_at: now(), image_rect: null, is_project: false, area_label: null, ...fields });
    return id;
  },
  set_location_rect(w, a) { placeOf(w, a.p_id).image_rect = a.p_rect; },

  decide_user(w, a) {
    const person = w.people.find((p) => p.id === a.p_user);
    if (!person) throw new Refused('הבקשה כבר טופלה או לא קיימת');
    Object.assign(person, { status: a.p_approve ? 'active' : 'rejected', team: a.p_team, position: a.p_position, decided_at: now() });
  },
  invite_user(w, a) {
    const id = `invited-${w.nextId++}`;
    w.people.push({
      id, full_name: a.p_full_name, email: a.p_email, team: a.p_team, position: a.p_position, is_admin: false, status: 'active', invited: true,
      requested_team: null, decided_at: now(), created_at: now(),
    });
    return id;
  },
  set_role_permission(w, a) {
    const right = w.roles.find((p) => p.key === a.p_perm);
    if (right) right.roles = a.p_on ? [...right.roles, a.p_role] : right.roles.filter((r) => r !== a.p_role);
  },
  send_feedback: () => 1,   // nothing is sent
};
