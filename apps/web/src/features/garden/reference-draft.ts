import type { LinkKind } from '@segundo-cerebro/shared';
import type { ThemeChoice } from '@/features/themes/theme-picker';

/** What the garden's form holds while it is being filled. */
export interface ReferenceDraft extends ThemeChoice {
  what: 'link' | 'print';
  /** The file itself cannot be a draft; its name marks the form as changed. */
  imageName: string;
  url: string;
  kind: LinkKind;
  title: string;
  whyKeep: string;
}

export const newReferenceDraft: ReferenceDraft = {
  what: 'link',
  imageName: '',
  url: '',
  kind: 'ARTICLE',
  title: '',
  whyKeep: '',
  themeIds: [],
  newTheme: '',
};
