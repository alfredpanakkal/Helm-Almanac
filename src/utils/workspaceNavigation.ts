export type WorkspaceTab = 'almanac' | 'navigation' | 'myhelm' | 'help';

export function normalizeWorkspaceTab(tab: string | null | undefined): WorkspaceTab {
  switch (tab) {
    case 'compass':
    case 'sight':
      return 'navigation';
    case 'about':
    case 'accuracy':
      return 'help';
    case 'stars':
      return 'almanac';
    case 'almanac':
    case 'myhelm':
    case 'navigation':
    case 'help':
      return tab;
    default:
      return 'almanac';
  }
}
