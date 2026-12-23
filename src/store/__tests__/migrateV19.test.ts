jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { useStore } from '..';

describe('store v18 → v19', () => {
  it('adds the demo chef, the agency kitchen skills and the catering kit, keeping everything else', () => {
    const fresh = useStore.getState();
    const old = {
      ...fresh,
      artisans: fresh.artisans.filter((a) => a.id !== 'art_bayo').map((a) => (a.id === 'art_eventhub' ? { ...a, skills: a.skills.filter((s) => s.categoryId !== 'chef' && s.categoryId !== 'culinary') } : a)),
      products: fresh.products.filter((p) => !['r_burners', 'r_pots', 'r_coolers', 'p_food_packs'].includes(p.id)),
    };
    const migrate = useStore.persist.getOptions().migrate!;
    const next = migrate(old, 18) as ReturnType<typeof useStore.getState>;
    expect(next.artisans.filter((a) => a.id === 'art_bayo')).toHaveLength(1);
    expect(next.artisans.find((a) => a.id === 'art_eventhub')!.skills.map((s) => s.categoryId)).toEqual(expect.arrayContaining(['chef', 'culinary']));
    for (const id of ['r_burners', 'r_pots', 'r_coolers', 'p_food_packs']) expect(next.products.filter((p) => p.id === id)).toHaveLength(1);
    expect(next.artisans.length).toBe(old.artisans.length + 1);
  });
});
