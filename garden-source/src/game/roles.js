// ============================================================================
// PLAYABLE CHARACTERS — what the menu, skills, names and network need to know about each role.
// `kit` is the skill set it plays with: only 'girl' and 'boy' are ever sent with a spell, so a
// friend whose page is still an older version understands it. Ids: 8 characters at most (database rules).
// ============================================================================
export const ROLES = {
  girl: { kit: 'girl', name: 'Traveler', title: 'Hanbok Girl 🌸', skills: 'Petal gusts & blossom storms' },
  boy: { kit: 'boy', name: 'Prince', title: 'Korean Prince 👑', skills: 'Royal lantern sparks & starfall' },
  herbal: { kit: 'girl', name: 'Herbalist', title: 'Noblewoman Herbalist 🌿', skills: 'Petal gusts & blossom storms' },
  seonbi: { kit: 'boy', name: 'Scholar', title: 'Seonbi Scholar 📜', skills: 'Royal lantern sparks & starfall' },
  maiden: { kit: 'girl', name: 'Maiden', title: 'Royal Maiden 🌺', skills: 'Petal gusts & blossom storms' },
  seonnyeo: { kit: 'girl', name: 'Seonnyeo', title: 'Celestial Maiden 🌙', skills: 'Petal gusts & blossom storms' },
  hwarang: { kit: 'boy', name: 'Hwarang', title: 'Hwarang Guard 🍃', skills: 'Royal lantern sparks & starfall' },
  gonryong: { kit: 'boy', name: 'Crown Prince', title: 'Crown Prince 🐉', skills: 'Royal lantern sparks & starfall' }
};

/** Unknown roles (a newer page on the other side) count as the girl. */
export const roleInfo = (role) => (Object.hasOwn(ROLES, role) ? ROLES[role] : ROLES.girl);
