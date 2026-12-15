/* GPL-3.0-only. Q-meng fan characters: 16 families, 31 redesigned definitions (62 main skills). */
import { chibiCardSkills, chibiCardTranslations } from './chibi-cards.js';
import { buildSharedTempSkills } from './chibi-skills-helpers.js';
import { buildAiGirlSkills } from './chibi-skills-ai.js';
import { buildGuestAndMygoSkills } from './chibi-skills-guests.js';

const shared = buildSharedTempSkills();
const aiGroup = buildAiGirlSkills();
const guestGroup = buildGuestAndMygoSkills();

export const chibiSkills = {
  ...chibiCardSkills,
  ...shared.skills,
  ...aiGroup.skills,
  ...guestGroup.skills,
};

export const chibiTranslations = {
  ...chibiCardTranslations,
  ...shared.translations,
  ...aiGroup.translations,
  ...guestGroup.translations,
};
