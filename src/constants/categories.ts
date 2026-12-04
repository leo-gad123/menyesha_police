import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

import type { IncidentCategory, ReportPriority } from '@/types';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface CategoryMeta {
  key: IncidentCategory;
  label: string;
  labelRw: string;
  description: string;
  descriptionRw: string;
  labelSw: string;
  descriptionSw: string;
  icon: IconName;
  color: string;
  softColor: string;
  priority: ReportPriority;
}

export const INCIDENT_CATEGORIES: CategoryMeta[] = [
  {
    key: 'theft',
    label: 'Theft',
    labelRw: 'Ubusambanyi',
    description: 'Stolen property, pickpocketing, burglary',
    descriptionRw: 'Ibintu byibwe, ubusambanyi cyangwa kwiba mu nzu',
    labelSw: 'Wizi',
    descriptionSw: 'Mali iliyoibiwa, uporaji wa mifukoni au uvamizi wa nyumba',
    icon: 'lock-outline',
    color: '#0878C9',
    softColor: '#E4F1FB',
    priority: 'minor',
  },
  {
    key: 'robbery',
    label: 'Robbery',
    labelRw: 'Gusahura',
    description: 'Armed robbery or violent theft',
    descriptionRw: 'Gusahura cyangwa kwiba ukoresheje intwaro',
    labelSw: 'Unyang’anyi',
    descriptionSw: 'Unyang’anyi wa kutumia silaha au wizi wa nguvu',
    icon: 'shield-alert-outline',
    color: '#C62828',
    softColor: '#FDEAEA',
    priority: 'high',
  },
  {
    key: 'road_accident',
    label: 'Road accident',
    labelRw: 'Impanuka yo mu muhanda',
    description: 'Collision, injury or dangerous road incident',
    descriptionRw: 'Impanuka, ibikomere cyangwa akaga ku muhanda',
    labelSw: 'Ajali ya barabarani',
    descriptionSw: 'Mgongano, majeraha au tukio hatari barabarani',
    icon: 'car-emergency',
    color: '#D97706',
    softColor: '#FFF1DC',
    priority: 'important',
  },
  {
    key: 'violence',
    label: 'Violence & assault',
    labelRw: 'Ihohoterwa n’ihitana',
    description: 'Physical violence, threats or assault',
    descriptionRw: 'Ihohoterwa, iterabwoba cyangwa gukubitwa',
    labelSw: 'Vurugu na shambulio',
    descriptionSw: 'Vurugu za kimwili, vitisho au shambulio',
    icon: 'account-alert-outline',
    color: '#B91C1C',
    softColor: '#FDEAEA',
    priority: 'high',
  },
  {
    key: 'suspicious_activity',
    label: 'Suspicious activity',
    labelRw: 'Ibikorwa bishishikaje',
    description: 'Unusual behaviour or security concern',
    descriptionRw: 'Imyitwarire idasanzwe cyangwa impungenge z’umutekano',
    labelSw: 'Shughuli ya kutiliwa shaka',
    descriptionSw: 'Tabia isiyo ya kawaida au wasiwasi wa usalama',
    icon: 'eye-outline',
    color: '#7C3AED',
    softColor: '#F1EAFE',
    priority: 'important',
  },
  {
    key: 'missing_person',
    label: 'Missing person',
    labelRw: 'Umuntu wabuze',
    description: 'A person whose whereabouts are unknown',
    descriptionRw: 'Umuntu utazwi aho ari',
    labelSw: 'Mtu aliyepotea',
    descriptionSw: 'Mtu ambaye aliko hajulikani',
    icon: 'account-search-outline',
    color: '#0F766E',
    softColor: '#E1F6F3',
    priority: 'important',
  },
  {
    key: 'public_disturbance',
    label: 'Public disturbance',
    labelRw: 'Guhungabanya umutekano',
    description: 'Noise, disorder or disruptive behaviour',
    descriptionRw: 'Urusaku, akajagari cyangwa imyitwarire ihungabanya abaturage',
    labelSw: 'Usumbufu wa umma',
    descriptionSw: 'Kelele, fujo au tabia inayosumbua umma',
    icon: 'bullhorn-outline',
    color: '#B45309',
    softColor: '#FFF1DC',
    priority: 'minor',
  },
  {
    key: 'property_damage',
    label: 'Property damage',
    labelRw: 'Kwangiza ibintu',
    description: 'Vandalism or damage to property',
    descriptionRw: 'Kwangiza cyangwa gusenya ibintu',
    labelSw: 'Uharibifu wa mali',
    descriptionSw: 'Uharibifu wa makusudi au uharibifu wa mali',
    icon: 'home-alert-outline',
    color: '#475569',
    softColor: '#EDF2F7',
    priority: 'minor',
  },
  {
    key: 'other',
    label: 'Other',
    labelRw: 'Ibindi',
    description: 'Another security incident not listed',
    descriptionRw: 'Ikindi kintu cy’umutekano kitagarukanye',
    labelSw: 'Nyingine',
    descriptionSw: 'Tukio jingine la usalama ambalo halijaorodheshwa',
    icon: 'dots-horizontal-circle-outline',
    color: '#20396D',
    softColor: '#E8EDF6',
    priority: 'minor',
  },
];

export const CATEGORY_MAP: Record<IncidentCategory, CategoryMeta> = INCIDENT_CATEGORIES.reduce(
  (accumulator, item) => {
    accumulator[item.key] = item;
    return accumulator;
  },
  {} as Record<IncidentCategory, CategoryMeta>,
);

export function getCategoryMeta(category: IncidentCategory): CategoryMeta {
  return CATEGORY_MAP[category] ?? CATEGORY_MAP.other;
}

export function getCategoryLabel(category: IncidentCategory, language: 'en' | 'rw' | 'sw'): string {
  const meta = getCategoryMeta(category);
  if (language === 'rw') return meta.labelRw;
  if (language === 'sw') return meta.labelSw;
  return meta.label;
}
