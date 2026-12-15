/* GPL-3.0-only. Feiyu workshop skills use the existing noname trigger/AI engine. */
import { yjcmSkills, yjcmTranslations } from './yjcm-skills.js';
import { fishSkills, fishTranslations } from './fish-skills.js';
import { chibiSkills, chibiTranslations } from './chibi-skills.js';
export const skills = {
  ...yjcmSkills,
  ...fishSkills,
  ...chibiSkills,
};
export const translations = {
  ...yjcmTranslations,
  ...fishTranslations,
  ...chibiTranslations,
};
