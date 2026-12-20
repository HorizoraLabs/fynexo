export interface ContainerDef {
   id: 'work' | 'personal' | 'dev' | 'shopping';
   color: string;
   labelKey:
      | 'hud.containers.work'
      | 'hud.containers.personal'
      | 'hud.containers.dev'
      | 'hud.containers.shopping';
}

export const CONTAINERS: readonly ContainerDef[] = [
   { id: 'work', color: '#3b82f6', labelKey: 'hud.containers.work' },
   { id: 'personal', color: '#10b981', labelKey: 'hud.containers.personal' },
   { id: 'dev', color: '#a855f7', labelKey: 'hud.containers.dev' },
   { id: 'shopping', color: '#f59e0b', labelKey: 'hud.containers.shopping' },
];

export const CONTAINER_COLOR_MAP: Record<string, string> = {
   work: '#3b82f6',
   personal: '#10b981',
   dev: '#a855f7',
   shopping: '#f59e0b',
};
