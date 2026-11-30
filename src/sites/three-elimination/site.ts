import catalog from '../catalog.json' with { type: 'json' };

export const site = catalog.find((entry) => entry.id === 'three-elimination')!;
